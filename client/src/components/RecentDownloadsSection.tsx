import { Clock, Film, Music, RotateCcw, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { RecentDownloadItem } from '../types/media';

interface RecentDownloadsSectionProps {
  items: RecentDownloadItem[];
  layout?: 'wide' | 'sidebar';
  onReloadUrl: (url: string) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
}

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

function formatDownloadDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function RecentDownloadsSection({
  items,
  layout = 'wide',
  onReloadUrl,
  onRemoveItem,
  onClearAll,
}: RecentDownloadsSectionProps) {
  const shouldReduceMotion = useReducedMotion();
  const isSidebar = layout === 'sidebar';
  const useTwoColGrid = !isSidebar && items.length >= 2;

  return (
    <section
      aria-labelledby="recent-downloads-heading"
      className={isSidebar ? 'w-full' : 'w-full bg-[var(--bg)] pb-14 md:pb-24'}
    >
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: shouldReduceMotion ? 0 : 0.35,
          ease: EASE_OUT_EXPO,
        }}
        className={isSidebar ? 'w-full' : 'mx-auto max-w-[1140px] px-4 sm:px-6'}
      >
        <div className={isSidebar ? 'w-full' : 'mx-auto max-w-[760px]'}>
          <div className="card-elevated border border-[var(--line)] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
                  style={{ backgroundColor: 'var(--brand-tint)' }}
                >
                  <Clock
                    className="h-4 w-4 text-[var(--brand-text)]"
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <h2
                    id="recent-downloads-heading"
                    className="text-base font-bold text-[var(--ink)] sm:text-lg"
                  >
                    Recent downloads
                  </h2>
                  <p className="text-xs text-[var(--muted)] tabular-nums">
                    {items.length === 0
                      ? 'Saved locally in this browser'
                      : `${items.length} ${items.length === 1 ? 'item' : 'items'} saved locally`}
                  </p>
                </div>
              </div>

              {items.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAll}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--line)] bg-[var(--bg)] px-4 text-sm font-medium text-[var(--muted)] transition-colors hover:border-[var(--brand)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear all</span>
                </button>
              )}
            </div>

            {items.length === 0 ? (
              <p className="mt-4 border-t border-[var(--line)] pt-4 text-sm text-[var(--muted)]">
                No downloads yet. Completed videos and audio files will appear
                here with their titles and dates.
              </p>
            ) : (
              <ul
                className={
                  useTwoColGrid
                    ? 'mt-4 grid grid-cols-1 gap-3 border-t border-[var(--line)] pt-4 sm:grid-cols-2'
                    : 'mt-4 divide-y divide-[var(--line)] border-t border-[var(--line)]'
                }
              >
                <AnimatePresence initial={false}>
                  {items.map((item) => {
                    const isVideo = item.kind === 'video';
                    return (
                      <motion.li
                        key={item.id}
                        initial={
                          shouldReduceMotion ? false : { opacity: 0, y: 8 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        exit={
                          shouldReduceMotion
                            ? undefined
                            : { opacity: 0, y: -6 }
                        }
                        transition={{
                          duration: shouldReduceMotion ? 0 : 0.22,
                          ease: EASE_OUT_EXPO,
                        }}
                        className={
                          useTwoColGrid
                            ? 'flex items-center justify-between gap-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--bg)] p-3'
                            : 'flex items-center justify-between gap-3 py-3.5 first:pt-4 last:pb-0'
                        }
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px]"
                            style={{
                              backgroundColor: isVideo
                                ? 'var(--video-tint)'
                                : 'var(--audio-tint)',
                            }}
                          >
                            {isVideo ? (
                              <Film
                                className="h-4 w-4 text-[var(--video)]"
                                aria-hidden="true"
                              />
                            ) : (
                              <Music
                                className="h-4 w-4 text-[var(--audio)]"
                                aria-hidden="true"
                              />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-[var(--ink)]">
                              {item.title}
                            </p>
                            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--muted)] tabular-nums">
                              <span>{item.formatLabel}</span>
                              <span aria-hidden="true">·</span>
                              <time dateTime={item.downloadedAt}>
                                {formatDownloadDate(item.downloadedAt)}
                              </time>
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onReloadUrl(item.url)}
                            aria-label={`Load ${item.title} again`}
                            className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] cursor-pointer"
                          >
                            <RotateCcw
                              className="h-3.5 w-3.5 text-[var(--brand-text)]"
                              aria-hidden="true"
                            />
                            <span>Load</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.id)}
                            aria-label={`Remove ${item.title} from recent downloads`}
                            className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-full text-[var(--muted)] transition-colors hover:bg-[var(--peach)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] cursor-pointer"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            )}
          </div>
        </div>
      </motion.div>
    </section>
  );
}
