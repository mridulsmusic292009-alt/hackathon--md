import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './src/config.js';
import { apiRouter } from './src/routes/api.js';
import { getAIMode } from './src/ai/provider.js';
import { getStoreMode } from './src/rag/store.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          baseUri: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          scriptSrc: ["'self'", 'https://apis.google.com', 'https://www.gstatic.com', 'https://www.google.com'],
          scriptSrcAttr: ["'unsafe-inline'"], // Google Fonts async <link onload="this.media='all'">
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https://lh3.googleusercontent.com', 'https://*.googleusercontent.com'],
          connectSrc: [
            "'self'",
            'https://*.googleapis.com',
            'https://*.firebaseio.com',
            'https://*.firebaseapp.com',
            'https://identitytoolkit.googleapis.com',
            'https://securetoken.googleapis.com',
          ],
          frameSrc: ["'self'", 'https://*.firebaseapp.com', 'https://accounts.google.com'],
        },
      },
    })
  );

  app.use(
    cors({
      origin: config.nodeEnv === 'production' ? config.corsOrigin : true,
    })
  );

  app.use(express.json({ limit: '64kb' }));

  // Redacted operational request logger: logs method, path (without query string), status, and duration only.
  // NEVER logs citizen message bodies, query parameters, or secrets.
  if (config.nodeEnv !== 'test' && process.env.HAQ_DISABLE_LIVE_AI !== 'true') {
    app.use('/api/', (req, res, next) => {
      const start = Date.now();
      res.on('finish', () => {
        if (process.env.HAQ_SILENT_LOGS !== 'true') {
          console.log(
            `[haq-api] ${req.method} ${req.baseUrl}${req.path} -> ${res.statusCode} (${Date.now() - start}ms)`
          );
        }
      });
      next();
    });
  }

  const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.method === 'GET' && req.path === '/v1/auth/me',
  });
  app.use('/api/', limiter);

  const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use(
    ['/api/v1/guide', '/api/v1/decision/analyze', '/api/v1/knowledge/discover', '/api/v1/retrieval/research'],
    aiLimiter
  );

  app.use('/api/v1', apiRouter);

  // Serve built frontend PWA if present
  const frontendDist = path.join(config.repoRoot, 'frontend', 'dist');
  if (fs.existsSync(frontendDist)) {
    app.use(
      express.static(frontendDist, {
        setHeaders(res, filePath) {
          const base = path.basename(filePath);
          if (
            base === 'index.html' ||
            base === 'sw.js' ||
            base === 'registerSW.js' ||
            base === 'manifest.webmanifest' ||
            base.startsWith('workbox-')
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      return res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }

  // Redacted error handler — never leak keys, stack traces, or citizen text
  app.use((err, _req, res, _next) => {
    if (err?.status === 413 || err?.type === 'entity.too.large') {
      return res.status(413).json({
        error: 'Request payload too large (max 64KB).',
      });
    }
    if (err?.type === 'entity.parse.failed' || err?.status === 400) {
      return res.status(400).json({
        error: 'Invalid JSON request body.',
      });
    }
    return res.status(500).json({
      error: 'Internal server error. In an emergency, call 112 or 181 directly.',
    });
  });

  return app;
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));

if (isDirectRun) {
  const app = createApp();
  app.listen(config.port, () => {
    console.log(
      `Haq backend listening on http://localhost:${config.port} [ai=${getAIMode()}, rag=${getStoreMode()}]`
    );
  });
}
