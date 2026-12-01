import fs from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';
import { createApiRouter, type ApiRouterDeps } from './routes/api.js';

export interface AppOptions {
  apiDeps?: ApiRouterDeps;
  serveClientDist?: boolean;
}

export function createApp(options: AppOptions = {}): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  app.use('/api', createApiRouter(options.apiDeps));

  if (options.serveClientDist) {
    const clientDistDir = path.resolve(process.cwd(), 'client', 'dist');
    if (fs.existsSync(clientDistDir)) {
      app.use(express.static(clientDistDir));
      app.get('/{*splat}', (_req, res) => {
        res.sendFile(path.join(clientDistDir, 'index.html'));
      });
    }
  }

  return app;
}
