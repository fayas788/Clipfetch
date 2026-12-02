import fs from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';
import { createApiRouter, type ApiRouterDeps } from './routes/api.js';

export interface AppOptions {
  apiDeps?: ApiRouterDeps;
  serveClientDist?: boolean;
}

function resolveAllowedOrigin(originHeader: string | undefined): string | null {
  const configured = process.env.CORS_ORIGIN?.trim();
  if (!configured || configured === '*') {
    return originHeader || '*';
  }
  if (!originHeader) return null;

  let originHostname = '';
  try {
    originHostname = new URL(originHeader).hostname;
  } catch {
    return null;
  }

  const allowed = configured
    .split(',')
    .map((entry) => entry.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return allowed.some(
    (entry) => entry === originHeader || entry === originHostname
  )
    ? originHeader
    : null;
}

export function createApp(options: AppOptions = {}): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  app.use('/api', (req, res, next) => {
    const originHeader = req.headers.origin;
    const allowedOrigin = resolveAllowedOrigin(originHeader);
    if (allowedOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
      if (originHeader) {
        res.setHeader('Vary', 'Origin');
      }
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      if (req.headers['access-control-request-private-network'] === 'true') {
        res.setHeader('Access-Control-Allow-Private-Network', 'true');
      }
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  });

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
