import { spawn } from 'node:child_process';
import {
  AUDIO_PRESET_IDS,
  VIDEO_HEIGHTS,
  type AudioPresetId,
  type VideoQualityLabel,
} from '../config.js';
import {
  validateYouTubeUrl,
  ValidationError,
} from '../utils/validation.js';

export interface VideoQualityOption {
  quality: VideoQualityLabel;
  height: number;
  estimatedBytes: number | null;
  available: boolean;
}

export interface AudioFormatOption {
  id: AudioPresetId;
  label: string;
  format: 'mp3' | 'm4a' | 'opus';
  bitrate: string;
  estimatedBytes: number | null;
}

export interface PlaylistEntryInfo {
  id: string;
  title: string;
  duration: number | null;
  durationText: string;
  url: string;
  thumbnail: string | null;
}

export interface MediaInfo {
  id: string;
  title: string;
  channel: string;
  duration: number | null;
  durationText: string;
  thumbnail: string | null;
  webpageUrl: string;
  isPlaylist: boolean;
  hasPlaylist: boolean;
  playlistUrl: string | null;
  itemCount: number;
  entries: PlaylistEntryInfo[];
  videoQualities: VideoQualityOption[];
  audioFormats: AudioFormatOption[];
}

export interface YtDlpFormatEntry {
  format_id?: string;
  ext?: string;
  height?: number | null;
  vcodec?: string;
  acodec?: string;
  filesize?: number | null;
  filesize_approx?: number | null;
  tbr?: number | null;
  abr?: number | null;
}

export interface YtDlpRawInfo {
  id?: string;
  _type?: string;
  title?: string;
  uploader?: string;
  channel?: string;
  duration?: number | null;
  thumbnail?: string;
  thumbnails?: Array<{ url?: string; width?: number; height?: number }>;
  webpage_url?: string;
  playlist_count?: number | null;
  formats?: YtDlpFormatEntry[];
  entries?: Array<{
    id?: string;
    title?: string;
    duration?: number | null;
    url?: string;
    webpage_url?: string;
    thumbnail?: string;
    thumbnails?: Array<{ url?: string }>;
  }>;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
    return '0:00';
  }
  const whole = Math.floor(seconds);
  const hrs = Math.floor(whole / 3600);
  const mins = Math.floor((whole % 3600) / 60);
  const secs = whole % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function mapYtDlpError(stderr: string, code?: string): string {
  if (code === 'ENOENT') {
    return 'yt-dlp is not installed on this computer yet. Follow the setup command above to install it.';
  }

  const lower = stderr.toLowerCase();
  if (lower.includes('private video') || lower.includes('this video is private')) {
    return "This video is private, so it can't be downloaded.";
  }
  if (lower.includes('sign in to confirm your age') || lower.includes('age-restricted')) {
    return "This video is age-restricted, so it can't be downloaded without signing in.";
  }
  if (lower.includes('members-only') || lower.includes('join this channel')) {
    return "This video is for channel members only, so it can't be downloaded.";
  }
  if (lower.includes('copyright') || lower.includes('blocked it')) {
    return 'This video is unavailable due to a copyright or regional restriction.';
  }
  if (
    lower.includes('video unavailable') ||
    lower.includes('this video is not available') ||
    lower.includes('has been removed')
  ) {
    return 'This video is unavailable or has been removed.';
  }
  if (lower.includes('this live event will begin') || lower.includes('is live')) {
    return 'Active or upcoming livestreams cannot be downloaded until they finish.';
  }
  if (lower.includes('playlist does not exist') || lower.includes('unrecognized playlist')) {
    return 'This playlist is private or does not exist.';
  }
  if (lower.includes('unable to resolve') || lower.includes('network') || lower.includes('timed out')) {
    return 'Could not reach YouTube. Check your internet connection and try again.';
  }
  return 'Could not fetch details for this YouTube link. Check the URL and try again.';
}

function sanitizeImageUrl(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function pickBestThumbnail(raw: YtDlpRawInfo, videoId: string | null): string | null {
  const direct = sanitizeImageUrl(raw.thumbnail);
  if (direct) return direct;
  if (Array.isArray(raw.thumbnails) && raw.thumbnails.length > 0) {
    const sorted = [...raw.thumbnails]
      .filter((t) => typeof t.url === 'string')
      .sort((a, b) => (b.width ?? 0) - (a.width ?? 0));
    const best = sanitizeImageUrl(sorted[0]?.url);
    if (best) return best;
  }
  if (videoId) {
    return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  }
  return null;
}

function buildAudioFormats(duration: number | null): AudioFormatOption[] {
  const estimateForBitrate = (kbps: number): number | null => {
    if (typeof duration !== 'number' || !Number.isFinite(duration) || duration <= 0) {
      return null;
    }
    return Math.round((duration * kbps * 1000) / 8);
  };

  const map: Record<AudioPresetId, AudioFormatOption> = {
    'mp3-320': {
      id: 'mp3-320',
      label: 'MP3 320 kbps',
      format: 'mp3',
      bitrate: '320 kbps',
      estimatedBytes: estimateForBitrate(320),
    },
    'mp3-192': {
      id: 'mp3-192',
      label: 'MP3 192 kbps',
      format: 'mp3',
      bitrate: '192 kbps',
      estimatedBytes: estimateForBitrate(192),
    },
    m4a: {
      id: 'm4a',
      label: 'M4A (AAC)',
      format: 'm4a',
      bitrate: '256 kbps',
      estimatedBytes: estimateForBitrate(256),
    },
    opus: {
      id: 'opus',
      label: 'OPUS',
      format: 'opus',
      bitrate: '160 kbps',
      estimatedBytes: estimateForBitrate(160),
    },
  };

  return AUDIO_PRESET_IDS.map((id) => map[id]);
}

function buildVideoQualities(
  formats: YtDlpFormatEntry[] | undefined,
  duration: number | null,
  isPlaylist: boolean
): VideoQualityOption[] {
  if (isPlaylist || !Array.isArray(formats) || formats.length === 0) {
    return VIDEO_HEIGHTS.map((height) => ({
      quality: `${height}p` as VideoQualityLabel,
      height,
      estimatedBytes: null,
      available: true,
    }));
  }

  const audioStreams = formats.filter(
    (f) => f.acodec && f.acodec !== 'none' && (!f.vcodec || f.vcodec === 'none')
  );
  const bestAudioBytes = audioStreams.reduce<number>((max, f) => {
    const size = f.filesize ?? f.filesize_approx ?? 0;
    return size > max ? size : max;
  }, 0);
  const fallbackAudioBytes =
    bestAudioBytes > 0
      ? bestAudioBytes
      : duration && duration > 0
        ? Math.round((duration * 128 * 1000) / 8)
        : 0;

  const videoStreams = formats.filter(
    (f) => f.vcodec && f.vcodec !== 'none' && typeof f.height === 'number' && f.height > 0
  );

  const availableHeights = new Set<number>();
  for (const stream of videoStreams) {
    if (typeof stream.height === 'number') {
      availableHeights.add(stream.height);
    }
  }

  const maxAvailableHeight = videoStreams.reduce(
    (max, f) => Math.max(max, f.height ?? 0),
    0
  );

  const options = VIDEO_HEIGHTS.map((height) => {
    // Match exact height or closest stream within tolerance (e.g. vertical Shorts 1080x1920 have height 1920 or 1080)
    const matching = videoStreams.filter((f) => {
      const h = f.height ?? 0;
      return h === height || (h <= height && h > height * 0.75);
    });

    const exactOrClose = matching.sort((a, b) => {
      const aSize = a.filesize ?? a.filesize_approx ?? 0;
      const bSize = b.filesize ?? b.filesize_approx ?? 0;
      return bSize - aSize;
    })[0];

    const hasStream =
      matching.length > 0 ||
      availableHeights.has(height) ||
      (maxAvailableHeight > 0 && height <= maxAvailableHeight);

    let estimatedBytes: number | null = null;
    if (exactOrClose) {
      const videoBytes = exactOrClose.filesize ?? exactOrClose.filesize_approx ?? null;
      if (videoBytes && videoBytes > 0) {
        const needsAudio = !exactOrClose.acodec || exactOrClose.acodec === 'none';
        estimatedBytes = needsAudio ? videoBytes + fallbackAudioBytes : videoBytes;
      } else if (exactOrClose.tbr && duration && duration > 0) {
        estimatedBytes = Math.round((duration * exactOrClose.tbr * 1000) / 8) + fallbackAudioBytes;
      }
    }

    return {
      quality: `${height}p` as VideoQualityLabel,
      height,
      estimatedBytes,
      available: hasStream,
    };
  });

  // Always keep at least available ones; if yt-dlp returned no height matches (e.g., unusual aspect ratio), keep standard defaults
  const anyAvailable = options.some((o) => o.available);
  if (!anyAvailable) {
    return options.map((o) => ({ ...o, available: o.height <= 1080 }));
  }
  return options.filter((o) => o.available);
}

export function normalizeYtDlpInfo(
  raw: YtDlpRawInfo,
  options: {
    webpageUrl: string;
    videoId: string | null;
    hasPlaylist: boolean;
    playlistUrl: string | null;
  }
): MediaInfo {
  const isPlaylist =
    raw._type === 'playlist' || (Array.isArray(raw.entries) && raw.entries.length > 0);

  const entries: PlaylistEntryInfo[] = isPlaylist && Array.isArray(raw.entries)
    ? raw.entries
        .filter((e) => e && (e.id || e.url || e.webpage_url))
        .slice(0, 200)
        .map((entry, idx) => {
          const entryId = entry.id || `item-${idx + 1}`;
          const entryUrl =
            sanitizeImageUrl(entry.webpage_url) ??
            sanitizeImageUrl(entry.url) ??
            `https://www.youtube.com/watch?v=${entryId}`;
          const entryThumb =
            sanitizeImageUrl(entry.thumbnail) ??
            sanitizeImageUrl(entry.thumbnails?.[entry.thumbnails.length - 1]?.url) ??
            (entry.id ? `https://i.ytimg.com/vi/${entry.id}/hqdefault.jpg` : null);
          return {
            id: entryId,
            title: entry.title?.trim() || `Video ${idx + 1}`,
            duration: entry.duration ?? null,
            durationText: formatDuration(entry.duration),
            url: entryUrl,
            thumbnail: entryThumb,
          };
        })
    : [];

  const duration = isPlaylist
    ? entries.reduce((acc, item) => acc + (item.duration ?? 0), 0) || null
    : (raw.duration ?? null);

  const firstEntryThumb = entries[0]?.thumbnail ?? null;
  const thumbnail = pickBestThumbnail(raw, options.videoId) ?? firstEntryThumb;

  return {
    id: raw.id || options.videoId || 'youtube-media',
    title: raw.title?.trim() || 'Untitled YouTube Video',
    channel: raw.channel?.trim() || raw.uploader?.trim() || 'YouTube',
    duration,
    durationText: isPlaylist
      ? `${raw.playlist_count ?? entries.length} items`
      : formatDuration(duration),
    thumbnail,
    webpageUrl: options.webpageUrl,
    isPlaylist,
    hasPlaylist: options.hasPlaylist || isPlaylist,
    playlistUrl: options.playlistUrl,
    itemCount: isPlaylist ? (raw.playlist_count ?? entries.length) : 1,
    entries,
    videoQualities: buildVideoQualities(raw.formats, duration, isPlaylist),
    audioFormats: buildAudioFormats(isPlaylist ? null : duration),
  };
}

export async function runYtDlpJson(args: string[]): Promise<YtDlpRawInfo> {
  return new Promise((resolve, reject) => {
    const child = spawn('yt-dlp', args, {
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let totalStdout = 0;
    const MAX_STDOUT = 15 * 1024 * 1024; // 15 MiB safety cap

    const timeout = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new ValidationError('Fetching video details timed out. Try again.', 504));
    }, 30000);

    child.stdout.on('data', (chunk: Buffer) => {
      totalStdout += chunk.length;
      if (totalStdout <= MAX_STDOUT) {
        stdoutChunks.push(chunk);
      }
    });

    child.stderr.on('data', (chunk: Buffer) => {
      if (stderrChunks.reduce((s, b) => s + b.length, 0) < 32768) {
        stderrChunks.push(chunk);
      }
    });

    child.on('error', (err: NodeJS.ErrnoException) => {
      clearTimeout(timeout);
      reject(new ValidationError(mapYtDlpError('', err.code), err.code === 'ENOENT' ? 503 : 500));
    });

    child.on('close', (code) => {
      clearTimeout(timeout);
      const stderr = Buffer.concat(stderrChunks).toString('utf8');
      if (code !== 0) {
        reject(new ValidationError(mapYtDlpError(stderr), 422));
        return;
      }

      const rawText = Buffer.concat(stdoutChunks).toString('utf8').trim();
      if (!rawText) {
        reject(new ValidationError('YouTube returned empty details for this link.', 422));
        return;
      }

      try {
        const parsed = JSON.parse(rawText) as YtDlpRawInfo;
        resolve(parsed);
      } catch {
        reject(new ValidationError('Could not read video details from YouTube.', 422));
      }
    });
  });
}

export async function fetchMediaInfo(
  rawUrl: unknown,
  mode: 'auto' | 'single' | 'playlist' = 'auto',
  executor: (args: string[]) => Promise<YtDlpRawInfo> = runYtDlpJson
): Promise<MediaInfo> {
  const validated = validateYouTubeUrl(rawUrl);

  const usePlaylist =
    validated.isPlaylistOnly || (mode === 'playlist' && Boolean(validated.playlistId));

  const playlistUrl = validated.playlistId
    ? `https://www.youtube.com/playlist?list=${validated.playlistId}`
    : null;

  const targetUrl =
    usePlaylist && playlistUrl
      ? playlistUrl
      : validated.videoId
        ? `https://www.youtube.com/watch?v=${validated.videoId}`
        : validated.normalizedUrl;

  const args = usePlaylist
    ? ['-J', '--flat-playlist', '--no-warnings', '--', targetUrl]
    : ['-J', '--no-playlist', '--no-warnings', '--', targetUrl];

  const raw = await executor(args);

  return normalizeYtDlpInfo(raw, {
    webpageUrl: targetUrl,
    videoId: validated.videoId,
    hasPlaylist: validated.hasPlaylist,
    playlistUrl,
  });
}
