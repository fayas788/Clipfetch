import { useState } from 'react';
import { Check, Film, ListVideo, Music, Video } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { formatBytes } from '../lib/url';
import type {
  AudioPresetId,
  MediaInfo,
  MediaKind,
  VideoQualityLabel,
} from '../types/media';

interface PreviewSectionProps {
  info: MediaInfo | null;
  loading: boolean;
  preloadedThumb: string | null;
  kind: MediaKind;
  selectedVideoQuality: VideoQualityLabel;
  selectedAudioPreset: AudioPresetId;
  playlistScope: 'single' | 'playlist';
  selectedEntryUrl: string | null;
  disabled: boolean;
  embedded?: boolean;
  onKindChange: (nextKind: MediaKind) => void;
  onSelectVideoQuality: (q: VideoQualityLabel) => void;
  onSelectAudioPreset: (id: AudioPresetId) => void;
  onPlaylistScopeChange: (scope: 'single' | 'playlist') => void;
  onSelectEntryUrl: (url: string) => void;
  onStartDownload: () => void;
}

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

export function PreviewSection({
  info,
  loading,
  preloadedThumb,
  kind,
  selectedVideoQuality,
  selectedAudioPreset,
  playlistScope,
  selectedEntryUrl,
  disabled,
  embedded = false,
  onKindChange,
  onSelectVideoQuality,
  onSelectAudioPreset,
  onPlaylistScopeChange,
  onSelectEntryUrl,
  onStartDownload,
}: PreviewSectionProps) {
  const [thumbFailed, setThumbFailed] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  if (!loading && !info) {
    return null;
  }

  const activeEntry =
    info?.isPlaylist && playlistScope === 'single' && info.entries.length > 0
      ? info.entries.find((e) => e.url === selectedEntryUrl) ?? info.entries[0]
      : null;

  const displayThumb =
    activeEntry?.thumbnail ?? info?.thumbnail ?? preloadedThumb ?? null;
  const displayTitle = activeEntry?.title ?? info?.title ?? 'Loading video details';
  const displayDuration = activeEntry?.durationText ?? info?.durationText ?? '';

  return (
    <section
      aria-label="Video preview and format selection"
      className={embedded ? 'w-full' : 'w-full bg-[var(--bg)] pb-14 md:pb-24'}
    >
      <motion.div
        key="preview-section"
        initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
        transition={{
          duration: shouldReduceMotion ? 0 : 0.32,
          ease: EASE_OUT_EXPO,
        }}
        className={embedded ? 'w-full' : 'mx-auto max-w-[1140px] px-4 sm:px-6'}
      >
        <div className={embedded ? 'w-full' : 'mx-auto max-w-[640px]'}>
          <motion.div
            animate={shouldReduceMotion ? undefined : { y: [0, -5, 0] }}
            transition={
              shouldReduceMotion
                ? undefined
                : {
                    duration: 5.4,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }
            }
            className="card-elevated border border-[var(--line)] p-5 sm:p-7"
          >
            {/* Video / Playlist summary row */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
              <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-[12px] bg-[var(--peach)] sm:w-48">
                {displayThumb && !thumbFailed ? (
                  <img
                    src={displayThumb}
                    alt={displayTitle}
                    referrerPolicy="no-referrer"
                    onError={() => setThumbFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[var(--peach)] to-[var(--line)]">
                    <Video
                      className="h-8 w-8 text-[var(--brand)]"
                      aria-hidden="true"
                    />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                {loading && !info ? (
                  <div className="space-y-2.5" aria-busy="true">
                    <div className="h-5 w-4/5 animate-pulse rounded bg-[var(--peach)]" />
                    <div className="h-4 w-1/2 animate-pulse rounded bg-[var(--peach)]" />
                  </div>
                ) : info ? (
                  <>
                    <h2 className="line-clamp-2 text-lg leading-snug font-bold text-[var(--ink)] sm:text-xl">
                      {displayTitle}
                    </h2>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-[var(--muted)] tabular-nums">
                      <span className="max-w-[240px] truncate">{info.channel}</span>
                      {displayDuration && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{displayDuration}</span>
                        </>
                      )}
                    </p>
                  </>
                ) : null}
              </div>
            </div>

            {/* Playlist scope switch & item selector when applicable */}
            {info && info.hasPlaylist && (
              <div className="mt-5 border-t border-[var(--line)] pt-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2.5 text-sm font-medium text-[var(--ink)]">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px]"
                      style={{ backgroundColor: 'var(--brand-tint)' }}
                    >
                      <ListVideo
                        className="h-4 w-4 text-[var(--brand-text)]"
                        aria-hidden="true"
                      />
                    </div>
                    <span>
                      Playlist detected
                      {info.isPlaylist ? ` (${info.itemCount} items)` : ''}
                    </span>
                  </div>

                  <div className="inline-flex rounded-full border border-[var(--line)] bg-[var(--bg)] p-1">
                    <button
                      type="button"
                      onClick={() => onPlaylistScopeChange('single')}
                      className={`min-h-[36px] rounded-full px-3.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        playlistScope === 'single'
                          ? 'bg-[var(--brand)] text-white'
                          : 'text-[var(--muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      Single item
                    </button>
                    <button
                      type="button"
                      onClick={() => onPlaylistScopeChange('playlist')}
                      className={`min-h-[36px] rounded-full px-3.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        playlistScope === 'playlist'
                          ? 'bg-[var(--brand)] text-white'
                          : 'text-[var(--muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      Full playlist
                    </button>
                  </div>
                </div>

                {info.isPlaylist &&
                  playlistScope === 'single' &&
                  info.entries.length > 0 && (
                    <div className="mt-3">
                      <label
                        htmlFor="playlist-item-select"
                        className="mb-1.5 block text-sm font-medium text-[var(--muted)]"
                      >
                        Choose an item from the playlist
                      </label>
                      <select
                        id="playlist-item-select"
                        value={activeEntry?.url ?? info.entries[0].url}
                        onChange={(e) => onSelectEntryUrl(e.target.value)}
                        className="min-h-[44px] w-full rounded-[12px] border border-[var(--line)] bg-[var(--bg)] px-3.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                      >
                        {info.entries.map((entry, idx) => (
                          <option key={entry.id} value={entry.url}>
                            {idx + 1}. {entry.title} ({entry.durationText})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
              </div>
            )}

            {/* Format segmented pill toggle + quality cards */}
            {info && (
              <>
                <div className="mt-6 border-t border-[var(--line)] pt-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-sm font-semibold text-[var(--ink)]">
                      Format
                    </span>

                    <div
                      role="tablist"
                      aria-label="Output format"
                      className="relative grid w-full grid-cols-2 rounded-full border border-[var(--line)] bg-[var(--bg)] p-1 sm:w-64"
                    >
                      {(['video', 'audio'] as const).map((option) => {
                        const isActive = kind === option;
                        const activeColor =
                          option === 'video' ? 'var(--video)' : 'var(--audio)';
                        return (
                          <button
                            key={option}
                            role="tab"
                            aria-selected={isActive}
                            type="button"
                            onClick={() => onKindChange(option)}
                            className={`relative z-10 flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] ${
                              isActive
                                ? 'text-white'
                                : 'text-[var(--muted)] hover:text-[var(--ink)]'
                            }`}
                          >
                            {isActive && (
                              <motion.span
                                layoutId="format-active-pill"
                                transition={{
                                  type: 'spring',
                                  stiffness: 440,
                                  damping: 32,
                                }}
                                style={{ backgroundColor: activeColor }}
                                className="absolute inset-0 -z-10 rounded-full"
                              />
                            )}
                            {option === 'video' ? (
                              <Film className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Music className="h-4 w-4" aria-hidden="true" />
                            )}
                            <span>{option === 'video' ? 'Video' : 'Audio'}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-5">
                    <p className="mb-3 text-sm font-semibold text-[var(--ink)]">
                      {kind === 'video' ? 'Video resolution' : 'Audio quality'}
                    </p>

                    <AnimatePresence mode="wait">
                      {kind === 'video' ? (
                        <motion.div
                          key="video-options"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                          className="grid grid-cols-2 gap-3 sm:grid-cols-3"
                        >
                          {info.videoQualities.map((option) => {
                            const selected =
                              selectedVideoQuality === option.quality;
                            return (
                              <motion.button
                                key={option.quality}
                                type="button"
                                whileHover={{ y: -2 }}
                                whileTap={{ scale: 0.98 }}
                                transition={{ duration: 0.14 }}
                                onClick={() =>
                                  onSelectVideoQuality(option.quality)
                                }
                                aria-pressed={selected}
                                className={`flex min-h-[68px] items-center gap-3 rounded-[16px] bg-[var(--bg)] p-3 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] ${
                                  selected
                                    ? 'border-2 border-[var(--brand)]'
                                    : 'border border-[var(--line)] hover:border-[var(--brand)]/50'
                                }`}
                              >
                                <div
                                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px]"
                                  style={{
                                    backgroundColor: 'var(--video-tint)',
                                  }}
                                >
                                  {selected ? (
                                    <motion.div
                                      initial={{ scale: 0.7 }}
                                      animate={{ scale: 1 }}
                                      transition={{
                                        type: 'spring',
                                        stiffness: 500,
                                        damping: 26,
                                      }}
                                    >
                                      <Check
                                        className="h-4 w-4 text-[var(--video)]"
                                        aria-hidden="true"
                                      />
                                    </motion.div>
                                  ) : (
                                    <Film
                                      className="h-4 w-4 text-[var(--video)]"
                                      aria-hidden="true"
                                    />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-sm font-bold text-[var(--ink)] tabular-nums">
                                    {option.quality}
                                  </div>
                                  <div className="text-xs text-[var(--muted)] tabular-nums">
                                    {playlistScope === 'playlist' && info.isPlaylist
                                      ? 'MP4 zip'
                                      : formatBytes(option.estimatedBytes)}
                                  </div>
                                </div>
                              </motion.button>
                            );
                          })}
                        </motion.div>
                      ) : (
                        <motion.div
                          key="audio-options"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                        >
                          {info.audioFormats.map((option) => {
                            const selected = selectedAudioPreset === option.id;
                            return (
                              <motion.button
                                key={option.id}
                                type="button"
                                whileHover={{ y: -2 }}
                                whileTap={{ scale: 0.98 }}
                                transition={{ duration: 0.14 }}
                                onClick={() => onSelectAudioPreset(option.id)}
                                aria-pressed={selected}
                                className={`flex min-h-[68px] items-center gap-3 rounded-[16px] bg-[var(--bg)] p-3.5 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] ${
                                  selected
                                    ? 'border-2 border-[var(--brand)]'
                                    : 'border border-[var(--line)] hover:border-[var(--brand)]/50'
                                }`}
                              >
                                <div
                                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px]"
                                  style={{
                                    backgroundColor: 'var(--audio-tint)',
                                  }}
                                >
                                  {selected ? (
                                    <motion.div
                                      initial={{ scale: 0.7 }}
                                      animate={{ scale: 1 }}
                                      transition={{
                                        type: 'spring',
                                        stiffness: 500,
                                        damping: 26,
                                      }}
                                    >
                                      <Check
                                        className="h-4 w-4 text-[var(--audio)]"
                                        aria-hidden="true"
                                      />
                                    </motion.div>
                                  ) : (
                                    <Music
                                      className="h-4 w-4 text-[var(--audio)]"
                                      aria-hidden="true"
                                    />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-sm font-bold text-[var(--ink)]">
                                    {option.label}
                                  </div>
                                  <div className="text-xs text-[var(--muted)] tabular-nums">
                                    {playlistScope === 'playlist' && info.isPlaylist
                                      ? `${option.format.toUpperCase()} zip`
                                      : formatBytes(option.estimatedBytes)}
                                  </div>
                                </div>
                              </motion.button>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                <div className="mt-6">
                  <motion.button
                    type="button"
                    whileHover={disabled ? undefined : { scale: 1.01 }}
                    whileTap={disabled ? undefined : { scale: 0.99 }}
                    transition={{ duration: 0.15 }}
                    disabled={disabled}
                    onClick={onStartDownload}
                    className="flex min-h-[48px] w-full items-center justify-center rounded-full bg-[var(--brand)] px-6 text-base font-semibold text-white transition-colors duration-150 hover:bg-[var(--brand-deep)] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] cursor-pointer"
                  >
                    Download
                  </motion.button>
                </div>
              </>
            )}
          </motion.div>
        </div>
      </motion.div>
    </section>
  );
}
