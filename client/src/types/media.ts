export type MediaKind = 'video' | 'audio';

export type VideoQualityLabel =
  | '2160p'
  | '1440p'
  | '1080p'
  | '720p'
  | '480p'
  | '360p';

export type AudioPresetId = 'mp3-320' | 'mp3-192' | 'm4a' | 'opus';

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

export interface BinaryStatus {
  installed: boolean;
  version: string | null;
}

export interface SystemHealth {
  ok: boolean;
  ytDlp: BinaryStatus;
  ffmpeg: BinaryStatus;
}

export interface RecentDownloadItem {
  id: string;
  title: string;
  url: string;
  kind: MediaKind;
  formatLabel: string;
  downloadedAt: string;
}

