const ALLOWED_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
]);

const VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{6,20}$/;
const PLAYLIST_ID_REGEX = /^[A-Za-z0-9_-]{8,64}$/;

export interface ClientParsedUrl {
  normalizedUrl: string;
  videoId: string | null;
  playlistId: string | null;
  isPlaylistOnly: boolean;
  quickThumbnail: string | null;
}

export function parseYouTubeUrlClient(rawInput: string): ClientParsedUrl | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }
  if (parsed.username || parsed.password) {
    return null;
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_HOSTS.has(hostname)) {
    return null;
  }

  let videoId: string | null = null;
  let playlistId: string | null = null;

  const rawList = parsed.searchParams.get('list');
  if (rawList && PLAYLIST_ID_REGEX.test(rawList)) {
    playlistId = rawList;
  }

  if (hostname === 'youtu.be') {
    const slug = parsed.pathname.replace(/^\/+/, '').split('/')[0] ?? '';
    if (VIDEO_ID_REGEX.test(slug)) {
      videoId = slug;
    }
  } else {
    const p = parsed.pathname;
    if (p === '/watch') {
      const v = parsed.searchParams.get('v') ?? '';
      if (VIDEO_ID_REGEX.test(v)) videoId = v;
    } else if (p.startsWith('/shorts/')) {
      const slug = p.slice('/shorts/'.length).split('/')[0] ?? '';
      if (VIDEO_ID_REGEX.test(slug)) videoId = slug;
    } else if (p.startsWith('/live/')) {
      const slug = p.slice('/live/'.length).split('/')[0] ?? '';
      if (VIDEO_ID_REGEX.test(slug)) videoId = slug;
    } else if (p.startsWith('/embed/')) {
      const slug = p.slice('/embed/'.length).split('/')[0] ?? '';
      if (VIDEO_ID_REGEX.test(slug)) videoId = slug;
    }
  }

  if (!videoId && !playlistId) {
    return null;
  }

  const isPlaylistOnly = Boolean(playlistId && !videoId);
  const normalizedUrl = isPlaylistOnly
    ? `https://www.youtube.com/playlist?list=${playlistId}`
    : videoId && playlistId
      ? `https://www.youtube.com/watch?v=${videoId}&list=${playlistId}`
      : `https://www.youtube.com/watch?v=${videoId}`;

  return {
    normalizedUrl,
    videoId,
    playlistId,
    isPlaylistOnly,
    quickThumbnail: videoId
      ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
      : null,
  };
}

export function formatBytes(bytes: number | null): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
    return 'Size varies';
  }
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx++;
  }
  const precision = idx >= 2 ? 1 : 0;
  return `~${value.toFixed(precision)} ${units[idx]}`;
}
