import path from 'node:path';
import {
  ALLOWED_YOUTUBE_HOSTS,
  AUDIO_PRESET_IDS,
  VIDEO_QUALITY_LABELS,
  type AudioPresetId,
  type VideoQualityLabel,
} from '../config.js';

export type MediaKind = 'video' | 'audio';

export interface ValidatedYouTubeUrl {
  normalizedUrl: string;
  hostname: string;
  videoId: string | null;
  playlistId: string | null;
  isPlaylistOnly: boolean;
  hasPlaylist: boolean;
}

export interface MappedYtDlpFormat {
  args: string[];
  extension: 'mp4' | 'mp3' | 'm4a' | 'opus';
  mimeType: string;
  label: string;
}

export class ValidationError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = statusCode;
  }
}

const VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{6,20}$/;
const PLAYLIST_ID_REGEX = /^[A-Za-z0-9_-]{8,64}$/;

export function validateYouTubeUrl(rawInput: unknown): ValidatedYouTubeUrl {
  if (typeof rawInput !== 'string') {
    throw new ValidationError('Enter a YouTube link to get started.');
  }

  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new ValidationError('Enter a YouTube link to get started.');
  }
  if (trimmed.length > 2048) {
    throw new ValidationError('That link is too long to be a valid YouTube URL.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ValidationError('That does not look like a valid URL.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new ValidationError('Only http and https YouTube links are supported.');
  }

  if (parsed.username || parsed.password) {
    throw new ValidationError('Links containing credentials are not allowed.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(hostname)) {
    throw new ValidationError(
      'Only YouTube links (youtube.com and youtu.be) are supported.'
    );
  }

  let videoId: string | null = null;
  let playlistId: string | null = null;

  const rawList = parsed.searchParams.get('list');
  if (rawList && PLAYLIST_ID_REGEX.test(rawList)) {
    playlistId = rawList;
  }

  if (hostname === 'youtu.be') {
    const slug = parsed.pathname.replace(/^\/+/, '').split('/')[0] ?? '';
    if (!VIDEO_ID_REGEX.test(slug)) {
      throw new ValidationError(
        'That youtu.be link is missing a valid video ID.'
      );
    }
    videoId = slug;
  } else {
    const pathname = parsed.pathname;
    if (pathname === '/watch') {
      const v = parsed.searchParams.get('v') ?? '';
      if (VIDEO_ID_REGEX.test(v)) {
        videoId = v;
      }
    } else if (pathname.startsWith('/shorts/')) {
      const slug = pathname.slice('/shorts/'.length).split('/')[0] ?? '';
      if (VIDEO_ID_REGEX.test(slug)) {
        videoId = slug;
      }
    } else if (pathname.startsWith('/live/')) {
      const slug = pathname.slice('/live/'.length).split('/')[0] ?? '';
      if (VIDEO_ID_REGEX.test(slug)) {
        videoId = slug;
      }
    } else if (pathname.startsWith('/embed/')) {
      const slug = pathname.slice('/embed/'.length).split('/')[0] ?? '';
      if (VIDEO_ID_REGEX.test(slug)) {
        videoId = slug;
      }
    } else if (pathname === '/playlist') {
      if (!playlistId) {
        throw new ValidationError('That playlist link is missing a playlist ID.');
      }
    }
  }

  const isPlaylistOnly = Boolean(playlistId && !videoId);
  const hasPlaylist = Boolean(playlistId);

  if (!videoId && !playlistId) {
    throw new ValidationError(
      'Paste a link to a YouTube video, Short, or playlist.'
    );
  }

  // Canonicalize the URL safely without forwarding unexpected parameters
  let normalizedUrl: string;
  if (isPlaylistOnly && playlistId) {
    normalizedUrl = `https://www.youtube.com/playlist?list=${playlistId}`;
  } else if (videoId && playlistId) {
    normalizedUrl = `https://www.youtube.com/watch?v=${videoId}&list=${playlistId}`;
  } else {
    normalizedUrl = `https://www.youtube.com/watch?v=${videoId}`;
  }

  return {
    normalizedUrl,
    hostname,
    videoId,
    playlistId,
    isPlaylistOnly,
    hasPlaylist,
  };
}

export function sanitizeFilename(rawTitle: string, maxLength = 120): string {
  if (typeof rawTitle !== 'string') {
    return 'youtube-download';
  }

  // Strip control characters, path separators, traversal sequences, and unsafe filename characters
  let cleaned = rawTitle
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[/\\]+/g, ' ')
    .replace(/\.\.+/g, '.')
    .replace(/[<>:"|?*]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Remove leading or trailing dots/spaces so filenames stay clean across OSes
  cleaned = cleaned.replace(/^[.\s]+|[.\s]+$/g, '');

  if (cleaned.length > maxLength) {
    cleaned = cleaned.slice(0, maxLength).replace(/[.\s]+$/g, '');
  }

  return cleaned || 'youtube-download';
}

export function mapQualityToYtDlpArgs(options: {
  kind: unknown;
  quality: unknown;
  format?: unknown;
}): MappedYtDlpFormat {
  const { kind, quality, format } = options;

  if (kind !== 'video' && kind !== 'audio') {
    throw new ValidationError('Format type must be either video or audio.');
  }

  if (kind === 'video') {
    if (
      typeof quality !== 'string' ||
      !(VIDEO_QUALITY_LABELS as readonly string[]).includes(quality)
    ) {
      throw new ValidationError('Selected video resolution is not supported.');
    }
    if (format !== undefined && format !== 'mp4') {
      throw new ValidationError('Video downloads only support MP4 output.');
    }

    const validQuality = quality as VideoQualityLabel;
    const height = Number(validQuality.replace('p', ''));

    return {
      args: [
        '-f',
        `bv*[height<=${height}]+ba/b[height<=${height}]`,
        '--merge-output-format',
        'mp4',
      ],
      extension: 'mp4',
      mimeType: 'video/mp4',
      label: `${validQuality} MP4`,
    };
  }

  // Audio mapping: supports preset IDs ('mp3-320', 'mp3-192', 'm4a', 'opus')
  // as well as explicit quality+format pairs ('320' + 'mp3', '192' + 'mp3', etc.)
  let resolvedPreset: AudioPresetId | null = null;

  if (
    typeof quality === 'string' &&
    (AUDIO_PRESET_IDS as readonly string[]).includes(quality)
  ) {
    resolvedPreset = quality as AudioPresetId;
  } else if (format === 'mp3' && (quality === '320' || quality === '320kbps')) {
    resolvedPreset = 'mp3-320';
  } else if (format === 'mp3' && (quality === '192' || quality === '192kbps')) {
    resolvedPreset = 'mp3-192';
  } else if (format === 'm4a' && (quality === 'best' || quality === 'm4a')) {
    resolvedPreset = 'm4a';
  } else if (format === 'opus' && (quality === 'best' || quality === 'opus')) {
    resolvedPreset = 'opus';
  }

  if (!resolvedPreset) {
    throw new ValidationError('Selected audio quality or format is not supported.');
  }

  switch (resolvedPreset) {
    case 'mp3-320':
      return {
        args: ['-x', '--audio-format', 'mp3', '--audio-quality', '0'],
        extension: 'mp3',
        mimeType: 'audio/mpeg',
        label: 'MP3 320 kbps',
      };
    case 'mp3-192':
      return {
        args: ['-x', '--audio-format', 'mp3', '--audio-quality', '192K'],
        extension: 'mp3',
        mimeType: 'audio/mpeg',
        label: 'MP3 192 kbps',
      };
    case 'm4a':
      return {
        args: ['-x', '--audio-format', 'm4a', '--audio-quality', '0'],
        extension: 'm4a',
        mimeType: 'audio/mp4',
        label: 'M4A',
      };
    case 'opus':
      return {
        args: ['-x', '--audio-format', 'opus', '--audio-quality', '0'],
        extension: 'opus',
        mimeType: 'audio/opus',
        label: 'OPUS',
      };
  }
}

export function resolveSafeTempPath(baseDir: string, ...segments: string[]): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, ...segments);
  if (
    resolvedTarget !== resolvedBase &&
    !resolvedTarget.startsWith(resolvedBase + path.sep)
  ) {
    throw new ValidationError('Invalid file path.', 400);
  }
  return resolvedTarget;
}

export function redactUrlForLog(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.hostname}${parsed.pathname}`;
  } catch {
    return '[invalid-url]';
  }
}
