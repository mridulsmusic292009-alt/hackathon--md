import http from 'node:http';

/**
 * Starts an isolated ephemeral Express server on `127.0.0.1:0` unless `E2E_BASE_URL` is set.
 *
 * Rate-limit note (`E2E_BASE_URL`):
 * Each `createApp()` instance enforces `express-rate-limit` at 60 req/min. Ephemeral mode gives
 * each test block its own fresh limiter, whereas setting `E2E_BASE_URL` routes all specs against
 * a single external server (131 API requests across Tiers 1–3 will trigger HTTP 429 unless
 * the target server raises/disables rate limiting or specs are run with `--filter=` >60s apart).
 */
export async function startE2EServer({ liveAi = process.env.E2E_LIVE_AI === 'true' } = {}) {
  const externalBase = process.env.E2E_BASE_URL?.trim();
  if (externalBase) {
    const baseUrl = externalBase.replace(/\/+$/, '');
    return {
      baseUrl,
      external: true,
      close: async () => {},
    };
  }

  if (!liveAi) {
    process.env.HAQ_DISABLE_LIVE_AI = 'true';
  }
  process.env.HAQ_SILENT_LOGS = 'true';
  process.env.AUTH_SESSION_SECRET ||= 'haq-e2e-test-session-secret-0123456789';

  const { createApp } = await import('../../../backend/server.js');
  const app = createApp();
  const server = http.createServer(app);
  const sockets = new Set();

  server.on('connection', (socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.off('error', reject);
      resolve();
    });
  });

  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    external: false,
    close: async () => {
      for (const s of sockets) {
        s.destroy();
      }
      sockets.clear();
      await new Promise((resolve) => server.close(() => resolve()));
    },
  };
}

export async function requestJson(baseUrl, path, { method = 'GET', body, headers = {} } = {}) {
  const init = {
    method,
    headers: { ...headers },
  };
  if (body !== undefined) {
    if (typeof body === 'string') {
      init.body = body;
      if (!init.headers['Content-Type']) {
        init.headers['Content-Type'] = 'application/json';
      }
    } else {
      init.body = JSON.stringify(body);
      init.headers['Content-Type'] = 'application/json';
    }
  }
  const res = await fetch(`${baseUrl}${path}`, init);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return {
    status: res.status,
    headers: res.headers,
    text,
    json,
  };
}
