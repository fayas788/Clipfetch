import { spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { type Response } from 'express';
import {
  getDownloadTtlMs,
  MAX_CONCURRENT_JOBS,
  TEMP_ROOT_DIR,
} from '../config.js';
import {
  mapQualityToYtDlpArgs,
  redactUrlForLog,
  resolveSafeTempPath,
  sanitizeFilename,
  validateYouTubeUrl,
} from '../utils/validation.js';
import { createZipArchiveFromFiles } from '../utils/zip.js';
import { mapYtDlpError } from './ytdlp.js';

export type JobPhase =
  | 'Queued'
  | 'Fetching'
  | 'Downloading'
  | 'Merging'
  | 'Converting'
  | 'Completed'
  | 'Cancelled'
  | 'Error';

export type JobStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'cancelled'
  | 'error';

export interface JobProgressPayload {
  jobId: string;
  phase: JobPhase;
  percent: number;
  speed: string | null;
  eta: string | null;
  status: JobStatus;
  error?: string;
  filename?: string;
}

interface InternalJob {
  id: string;
  targetUrl: string;
  isPlaylist: boolean;
  title: string;
  ytDlpArgs: string[];
  extension: string;
  mimeType: string;
  tempDir: string;
  outputFilePath: string | null;
  downloadFilename: string;
  phase: JobPhase;
  percent: number;
  speed: string | null;
  eta: string | null;
  status: JobStatus;
  error?: string;
  process: ChildProcess | null;
  subscribers: Set<Response>;
  cleanupTimer: NodeJS.Timeout | null;
  createdAt: number;
}

const PROGRESS_REGEX =
  /\[download\]\s+(\d+(?:\.\d+)?)%(?:\s+of\s+[^\s]+)?(?:\s+at\s+([^\s]+))?(?:\s+ETA\s+([^\s]+))?/i;
const PLAYLIST_ITEM_REGEX = /\[download\]\s+Downloading item\s+(\d+)\s+of\s+(\d+)/i;

class JobManager {
  private jobs = new Map<string, InternalJob>();
  private queue: string[] = [];
  private activeCount = 0;
  private exitHandlersBound = false;

  constructor() {
    this.ensureTempRoot();
    this.bindProcessExitCleanup();
  }

  private ensureTempRoot(): void {
    fs.mkdirSync(TEMP_ROOT_DIR, { recursive: true });
  }

  private bindProcessExitCleanup(): void {
    if (this.exitHandlersBound) return;
    this.exitHandlersBound = true;

    const cleanupAllSync = () => {
      for (const job of this.jobs.values()) {
        if (job.process && !job.process.killed) {
          try {
            job.process.kill('SIGKILL');
          } catch {
            // ignore
          }
        }
        if (job.cleanupTimer) {
          clearTimeout(job.cleanupTimer);
        }
      }
      try {
        fs.rmSync(TEMP_ROOT_DIR, { recursive: true, force: true });
      } catch {
        // ignore
      }
    };

    process.once('SIGINT', () => {
      cleanupAllSync();
      process.exit(0);
    });
    process.once('SIGTERM', () => {
      cleanupAllSync();
      process.exit(0);
    });
    process.once('exit', cleanupAllSync);
  }

  createJob(input: {
    url: unknown;
    kind: unknown;
    quality: unknown;
    format?: unknown;
    title?: unknown;
    scope?: unknown;
  }): { jobId: string } {
    const validated = validateYouTubeUrl(input.url);
    const mapped = mapQualityToYtDlpArgs({
      kind: input.kind,
      quality: input.quality,
      format: input.format,
    });

    const isPlaylist =
      validated.isPlaylistOnly ||
      (input.scope === 'playlist' && Boolean(validated.playlistId));

    const targetUrl =
      isPlaylist && validated.playlistId
        ? `https://www.youtube.com/playlist?list=${validated.playlistId}`
        : validated.videoId
          ? `https://www.youtube.com/watch?v=${validated.videoId}`
          : validated.normalizedUrl;

    const jobId = crypto.randomUUID();
    const tempDir = resolveSafeTempPath(TEMP_ROOT_DIR, jobId);
    fs.mkdirSync(tempDir, { recursive: true });

    const safeTitle = sanitizeFilename(
      typeof input.title === 'string' && input.title.trim()
        ? input.title
        : isPlaylist
          ? 'youtube-playlist'
          : 'youtube-video'
    );

    const downloadExt = isPlaylist ? 'zip' : mapped.extension;
    const downloadMime = isPlaylist ? 'application/zip' : mapped.mimeType;

    const job: InternalJob = {
      id: jobId,
      targetUrl,
      isPlaylist,
      title: safeTitle,
      ytDlpArgs: mapped.args,
      extension: downloadExt,
      mimeType: downloadMime,
      tempDir,
      outputFilePath: null,
      downloadFilename: `${safeTitle}.${downloadExt}`,
      phase: 'Queued',
      percent: 0,
      speed: null,
      eta: null,
      status: 'queued',
      process: null,
      subscribers: new Set(),
      cleanupTimer: null,
      createdAt: Date.now(),
    };

    this.jobs.set(jobId, job);
    this.queue.push(jobId);

    console.info(
      `[job:${jobId}] phase=Queued target=${redactUrlForLog(targetUrl)}`
    );

    this.scheduleNext();
    return { jobId };
  }

  private scheduleNext(): void {
    while (this.activeCount < MAX_CONCURRENT_JOBS && this.queue.length > 0) {
      const nextId = this.queue.shift();
      if (!nextId) continue;
      const job = this.jobs.get(nextId);
      if (!job || job.status !== 'queued') continue;
      this.activeCount++;
      void this.runJob(job);
    }
  }

  private emit(job: InternalJob): void {
    const payload: JobProgressPayload = {
      jobId: job.id,
      phase: job.phase,
      percent: Math.round(job.percent * 10) / 10,
      speed: job.speed,
      eta: job.eta,
      status: job.status,
      ...(job.error ? { error: job.error } : {}),
      ...(job.status === 'completed' ? { filename: job.downloadFilename } : {}),
    };
    const serialized = `data: ${JSON.stringify(payload)}\n\n`;
    for (const res of job.subscribers) {
      if (!res.writableEnded) {
        res.write(serialized);
      }
    }
  }

  private closeSubscribers(job: InternalJob): void {
    for (const res of job.subscribers) {
      if (!res.writableEnded) {
        res.end();
      }
    }
    job.subscribers.clear();
  }

  subscribe(jobId: string, res: Response): boolean {
    const job = this.jobs.get(jobId);
    if (!job) return false;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    job.subscribers.add(res);

    const initialPayload: JobProgressPayload = {
      jobId: job.id,
      phase: job.phase,
      percent: Math.round(job.percent * 10) / 10,
      speed: job.speed,
      eta: job.eta,
      status: job.status,
      ...(job.error ? { error: job.error } : {}),
      ...(job.status === 'completed' ? { filename: job.downloadFilename } : {}),
    };
    res.write(`data: ${JSON.stringify(initialPayload)}\n\n`);

    if (
      job.status === 'completed' ||
      job.status === 'cancelled' ||
      job.status === 'error'
    ) {
      res.end();
      job.subscribers.delete(res);
      return true;
    }

    const heartbeat = setInterval(() => {
      if (!res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, 15000);

    res.on('close', () => {
      clearInterval(heartbeat);
      job.subscribers.delete(res);
    });

    return true;
  }

  private async runJob(job: InternalJob): Promise<void> {
    if (job.status === 'cancelled') {
      this.activeCount = Math.max(0, this.activeCount - 1);
      this.scheduleNext();
      return;
    }

    job.status = 'running';
    job.phase = 'Fetching';
    job.percent = 0;
    console.info(`[job:${job.id}] phase=Fetching`);
    this.emit(job);

    const itemsDir = job.isPlaylist
      ? resolveSafeTempPath(job.tempDir, 'items')
      : job.tempDir;
    fs.mkdirSync(itemsDir, { recursive: true });

    const outputTemplate = job.isPlaylist
      ? path.join(itemsDir, '%(playlist_index|0)03d - %(title).80s.%(ext)s')
      : path.join(itemsDir, 'media.%(ext)s');

    const playlistFlag = job.isPlaylist ? ['--yes-playlist'] : ['--no-playlist'];

    const args = [
      '--newline',
      '--progress',
      '--no-warnings',
      '--no-overwrites',
      '--restrict-filenames',
      ...playlistFlag,
      ...job.ytDlpArgs,
      '-o',
      outputTemplate,
      '--',
      job.targetUrl,
    ];

    let playlistItemIndex = 1;
    let playlistItemTotal = 1;
    let stderrBuffer = '';
    let lineRemainder = '';

    await new Promise<void>((resolve) => {
      const child = spawn('yt-dlp', args, {
        shell: false,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      job.process = child;

      const handleLine = (line: string) => {
        if (job.status !== 'running') return;
        const trimmed = line.trim();
        if (!trimmed) return;

        const itemMatch = trimmed.match(PLAYLIST_ITEM_REGEX);
        if (itemMatch) {
          playlistItemIndex = Math.max(1, Number(itemMatch[1]));
          playlistItemTotal = Math.max(1, Number(itemMatch[2]));
          return;
        }

        const progressMatch = trimmed.match(PROGRESS_REGEX);
        if (progressMatch) {
          const itemPercent = Number(progressMatch[1]);
          const speed = progressMatch[2] || null;
          const eta = progressMatch[3] || null;

          const overallPercent = job.isPlaylist
            ? ((playlistItemIndex - 1 + itemPercent / 100) / playlistItemTotal) * 95
            : Math.min(98, itemPercent);

          if (job.phase !== 'Downloading') {
            console.info(`[job:${job.id}] phase=Downloading`);
          }
          job.phase = 'Downloading';
          job.percent = Math.max(job.percent, overallPercent);
          job.speed = speed && speed !== 'Unknown' ? speed : job.speed;
          job.eta = eta && eta !== 'Unknown' ? eta : null;
          this.emit(job);
          return;
        }

        if (trimmed.includes('[Merger]') || trimmed.includes('Merging formats')) {
          job.phase = 'Merging';
          job.percent = Math.max(job.percent, 96);
          job.speed = null;
          job.eta = null;
          console.info(`[job:${job.id}] phase=Merging`);
          this.emit(job);
          return;
        }

        if (
          trimmed.includes('[ExtractAudio]') ||
          trimmed.includes('[ffmpeg]') ||
          trimmed.includes('[VideoConvertor]')
        ) {
          job.phase = 'Converting';
          job.percent = Math.max(job.percent, 96);
          job.speed = null;
          job.eta = null;
          console.info(`[job:${job.id}] phase=Converting`);
          this.emit(job);
        }
      };

      child.stdout.on('data', (chunk: Buffer) => {
        const text = lineRemainder + chunk.toString('utf8');
        const parts = text.split(/\r?\n|\r/);
        lineRemainder = parts.pop() ?? '';
        for (const part of parts) {
          handleLine(part);
        }
      });

      child.stderr.on('data', (chunk: Buffer) => {
        if (stderrBuffer.length < 16384) {
          stderrBuffer += chunk.toString('utf8');
        }
      });

      child.on('error', (err: NodeJS.ErrnoException) => {
        job.process = null;
        if (job.status === 'cancelled') {
          resolve();
          return;
        }
        job.status = 'error';
        job.phase = 'Error';
        job.error = mapYtDlpError('', err.code);
        console.info(`[job:${job.id}] phase=Error`);
        this.emit(job);
        this.closeSubscribers(job);
        this.cleanupJobFiles(job);
        resolve();
      });

      child.on('close', async (code) => {
        if (lineRemainder) {
          handleLine(lineRemainder);
        }
        job.process = null;

        if (job.status === 'cancelled') {
          resolve();
          return;
        }

        if (code !== 0) {
          job.status = 'error';
          job.phase = 'Error';
          job.error = mapYtDlpError(stderrBuffer);
          console.info(`[job:${job.id}] phase=Error`);
          this.emit(job);
          this.closeSubscribers(job);
          this.cleanupJobFiles(job);
          resolve();
          return;
        }

        try {
          const producedFiles = fs
            .readdirSync(itemsDir)
            .filter((name) => !name.endsWith('.part') && !name.endsWith('.ytdl'))
            .map((name) => resolveSafeTempPath(itemsDir, name))
            .filter((full) => fs.statSync(full).isFile());

          if (producedFiles.length === 0) {
            throw new Error('No output file produced');
          }

          if (job.isPlaylist) {
            job.phase = 'Converting';
            job.percent = 98;
            this.emit(job);
            const zipPath = resolveSafeTempPath(job.tempDir, 'playlist.zip');
            await createZipArchiveFromFiles(producedFiles, zipPath);
            job.outputFilePath = zipPath;
          } else {
            job.outputFilePath = producedFiles[0];
          }

          job.status = 'completed';
          job.phase = 'Completed';
          job.percent = 100;
          job.speed = null;
          job.eta = null;
          console.info(`[job:${job.id}] phase=Completed`);
          this.emit(job);
          this.closeSubscribers(job);
          this.scheduleTtlCleanup(job);
        } catch {
          job.status = 'error';
          job.phase = 'Error';
          job.error = 'The download finished, but preparing your file failed.';
          console.info(`[job:${job.id}] phase=Error`);
          this.emit(job);
          this.closeSubscribers(job);
          this.cleanupJobFiles(job);
        }

        resolve();
      });
    });

    this.activeCount = Math.max(0, this.activeCount - 1);
    this.scheduleNext();
  }

  cancelJob(jobId: string): boolean {
    const job = this.jobs.get(jobId);
    if (!job) return false;

    if (job.status === 'completed' || job.status === 'error') {
      this.cleanupJobFiles(job);
      this.jobs.delete(jobId);
      return true;
    }

    job.status = 'cancelled';
    job.phase = 'Cancelled';
    job.speed = null;
    job.eta = null;
    console.info(`[job:${job.id}] phase=Cancelled`);

    // Remove from pending queue if queued
    const idx = this.queue.indexOf(jobId);
    if (idx !== -1) {
      this.queue.splice(idx, 1);
    }

    if (job.process && !job.process.killed) {
      try {
        job.process.kill('SIGTERM');
        setTimeout(() => {
          if (job.process && !job.process.killed) {
            job.process.kill('SIGKILL');
          }
        }, 1500);
      } catch {
        // ignore
      }
    }

    this.emit(job);
    this.closeSubscribers(job);
    this.cleanupJobFiles(job);
    this.jobs.delete(jobId);
    return true;
  }

  getFileForJob(jobId: string): {
    filePath: string;
    filename: string;
    mimeType: string;
    size: number;
  } | null {
    const job = this.jobs.get(jobId);
    if (!job || job.status !== 'completed' || !job.outputFilePath) {
      return null;
    }
    const safePath = resolveSafeTempPath(job.tempDir, path.relative(job.tempDir, job.outputFilePath));
    if (!fs.existsSync(safePath)) {
      return null;
    }
    const stat = fs.statSync(safePath);
    return {
      filePath: safePath,
      filename: job.downloadFilename,
      mimeType: job.mimeType,
      size: stat.size,
    };
  }

  markServedAndCleanup(jobId: string): void {
    const job = this.jobs.get(jobId);
    if (!job) return;
    if (job.cleanupTimer) {
      clearTimeout(job.cleanupTimer);
    }
    // Delete temp directory shortly after stream completes
    job.cleanupTimer = setTimeout(() => {
      this.cleanupJobFiles(job);
      this.jobs.delete(jobId);
    }, 5000);
  }

  private scheduleTtlCleanup(job: InternalJob): void {
    if (job.cleanupTimer) {
      clearTimeout(job.cleanupTimer);
    }
    job.cleanupTimer = setTimeout(() => {
      this.cleanupJobFiles(job);
      this.jobs.delete(job.id);
    }, getDownloadTtlMs());
  }

  private cleanupJobFiles(job: InternalJob): void {
    if (job.cleanupTimer) {
      clearTimeout(job.cleanupTimer);
      job.cleanupTimer = null;
    }
    try {
      const safeDir = resolveSafeTempPath(TEMP_ROOT_DIR, job.id);
      fs.rmSync(safeDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}

export const jobManager = new JobManager();
