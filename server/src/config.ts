import os from 'node:os';
import path from 'node:path';

export const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
]);

export const VIDEO_HEIGHTS = [2160, 1440, 1080, 720, 480, 360] as const;
export type VideoHeight = (typeof VIDEO_HEIGHTS)[number];

export const VIDEO_QUALITY_LABELS = [
  '2160p',
  '1440p',
  '1080p',
  '720p',
  '480p',
  '360p',
] as const;
export type VideoQualityLabel = (typeof VIDEO_QUALITY_LABELS)[number];

export const AUDIO_PRESET_IDS = ['mp3-320', 'mp3-192', 'm4a', 'opus'] as const;
export type AudioPresetId = (typeof AUDIO_PRESET_IDS)[number];

export const MAX_CONCURRENT_JOBS = 3;

export const TEMP_ROOT_DIR = path.resolve(os.tmpdir(), 'clipfetch');

export function getDownloadTtlMs(): number {
  const raw = Number(process.env.DOWNLOAD_TTL_MINUTES);
  const minutes = Number.isFinite(raw) && raw > 0 ? Math.min(raw, 1440) : 30;
  return minutes * 60 * 1000;
}

export function isDevApi(): boolean {
  return process.env.DEV_API === '1' || process.argv.includes('--dev-api');
}

export function getServerPort(): number {
  if (isDevApi()) {
    const apiPort = Number(process.env.API_PORT);
    return Number.isFinite(apiPort) && apiPort > 0 ? apiPort : 3001;
  }
  const port = Number(process.env.PORT);
  return Number.isFinite(port) && port > 0 ? port : 3000;
}
