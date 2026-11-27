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
      contentSecurityPolicy: false,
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
  });
  app.use('/api/', limiter);

  app.use('/api/v1', apiRouter);

  // Serve built frontend PWA if present
  const frontendDist = path.join(config.repoRoot, 'frontend', 'dist');
  if (fs.existsSync(frontendDist)) {
    app.use(express.static(frontendDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      return res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }

  // Redacted error handler — never leak keys, stack traces, or citizen text
  app.use((err, _req, res, _next) => {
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
