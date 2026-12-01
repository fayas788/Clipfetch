import fs from 'node:fs';
import { Router, type Request, type Response } from 'express';
import { jobManager } from '../services/jobManager.js';
import { fetchMediaInfo, type YtDlpRawInfo } from '../services/ytdlp.js';
import { checkSystemBinaries } from '../utils/systemCheck.js';
import { ValidationError } from '../utils/validation.js';

export interface ApiRouterDeps {
  infoExecutor?: (args: string[]) => Promise<YtDlpRawInfo>;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createApiRouter(deps: ApiRouterDeps = {}): Router {
  const router = Router();

  router.get('/health', async (_req: Request, res: Response) => {
    const health = await checkSystemBinaries();
    res.json(health);
  });

  router.post('/info', async (req: Request, res: Response) => {
    try {
      const { url, mode } = req.body ?? {};
      const resolvedMode =
        mode === 'playlist' || mode === 'single' ? mode : 'auto';
      const info = await fetchMediaInfo(url, resolvedMode, deps.infoExecutor);
      res.json(info);
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({
        error: 'Could not read details for this YouTube link. Try again.',
      });
    }
  });

  router.post('/jobs', async (req: Request, res: Response) => {
    try {
      const health = await checkSystemBinaries();
      if (!health.ytDlp.installed || !health.ffmpeg.installed) {
        res.status(503).json({
          error:
            'yt-dlp and ffmpeg must both be installed on this computer before downloading.',
        });
        return;
      }

      const { url, kind, quality, format, title, scope } = req.body ?? {};
      const { jobId } = jobManager.createJob({
        url,
        kind,
        quality,
        format,
        title,
        scope,
      });
      res.status(201).json({ jobId });
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({
        error: 'Could not start the download. Try again.',
      });
    }
  });

  router.get('/jobs/:id/events', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '');
    if (!UUID_REGEX.test(id)) {
      res.status(400).json({ error: 'Invalid download job ID.' });
      return;
    }

    const subscribed = jobManager.subscribe(id, res);
    if (!subscribed) {
      res.status(404).json({ error: 'Download job was not found or expired.' });
    }
  });

  router.delete('/jobs/:id', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '');
    if (!UUID_REGEX.test(id)) {
      res.status(400).json({ error: 'Invalid download job ID.' });
      return;
    }

    const cancelled = jobManager.cancelJob(id);
    if (!cancelled) {
      res.status(404).json({ error: 'Download job was not found.' });
      return;
    }
    res.json({ cancelled: true });
  });

  router.get('/file/:id', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '');
    if (!UUID_REGEX.test(id)) {
      res.status(400).json({ error: 'Invalid download job ID.' });
      return;
    }

    const file = jobManager.getFileForJob(id);
    if (!file) {
      res.status(404).json({
        error: 'This file has expired or was already removed.',
      });
      return;
    }

    const asciiFallback = file.filename.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, "'");
    const encodedUtf8 = encodeURIComponent(file.filename);

    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Length', String(file.size));
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedUtf8}`
    );
    res.setHeader('Cache-Control', 'no-store');

    const stream = fs.createReadStream(file.filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(500).json({ error: 'Could not read the finished file.' });
      } else {
        res.destroy();
      }
    });

    res.on('finish', () => {
      jobManager.markServedAndCleanup(id);
    });

    stream.pipe(res);
  });

  return router;
}
