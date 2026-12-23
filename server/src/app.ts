import express, { type ErrorRequestHandler } from 'express';
import compression from 'compression';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { config } from './config.js';
import type { Repo } from './db/repo.js';
import { apiRouter } from './routes/api.js';

export function createApp(repo: Repo) {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);

  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'"],      // GSAP / React inline transforms
        'img-src': ["'self'", 'data:', 'blob:'],
        'font-src': ["'self'", 'data:'],
        'connect-src': ["'self'"],
        'frame-ancestors': ["'none'"],
        'upgrade-insecure-requests': null,                 // HTTPS is enforced at the reverse proxy
      },
    },
    crossOriginEmbedderPolicy: false,
  }));
  app.use(compression());
  app.use(express.json({ limit: '20kb' }));

  // tiny access log for API calls
  app.use('/api', (req, res, next) => {
    const t = performance.now();
    res.on('finish', () => console.log(`[api] ${req.method} ${req.originalUrl} ${res.statusCode} ${(performance.now() - t).toFixed(1)}ms`));
    next();
  });
  app.use('/api', apiRouter(repo));

  /* Built website (client/dist). Hashed bundles are immutable; the logo frame
     sequence changes rarely; index.html must always revalidate. */
  if (existsSync(config.clientDist)) {
    app.use(express.static(config.clientDist, {
      index: false,
      setHeaders(res, file) {
        if (/[\\/]assets[\\/]/.test(file)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        else if (/[\\/](seq|img|fonts)[\\/]/.test(file)) res.setHeader('Cache-Control', 'public, max-age=2592000');
        else res.setHeader('Cache-Control', 'no-cache');
      },
    }));
    const indexHtml = join(config.clientDist, 'index.html');
    app.get('*', (_req, res) => { res.setHeader('Cache-Control', 'no-cache'); res.sendFile(indexHtml); });
  } else {
    app.get('/', (_req, res) => res.type('text').send('API running. Build the client (npm run build) or use the Vite dev server on :5173.'));
  }

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    const status = (err as { status?: number }).status || 500;
    if (status >= 500) console.error('[error]', err);
    const msg = status >= 500 ? 'Something went wrong. Please try again.'
      : (err as { type?: string }).type === 'entity.parse.failed' ? 'Invalid request body.'
      : (err as { type?: string }).type === 'entity.too.large' ? 'Request too large.'
      : 'Bad request.';
    res.status(status).json({ error: msg });
  };
  app.use(onError);
  return app;
}
