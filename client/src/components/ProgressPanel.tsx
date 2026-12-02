import { CheckCircle2, Download, XCircle } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { buildApiUrl } from '../lib/api';
import type { JobProgressPayload } from '../types/media';

interface ProgressPanelProps {
  job: JobProgressPayload;
  title: string;
  apiBaseUrl?: string;
  embedded?: boolean;
  onCancel: () => void;
  onReset: () => void;
}

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

export function ProgressPanel({
  job,
  title,
  apiBaseUrl = '',
  embedded = false,
  onCancel,
  onReset,
}: ProgressPanelProps) {
  const isCompleted = job.status === 'completed';
  const isError = job.status === 'error';
  const isActive = job.status === 'queued' || job.status === 'running';
  const fileUrl = buildApiUrl(`/api/file/${job.jobId}`, apiBaseUrl);
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      aria-live="polite"
      aria-label="Download progress"
      className={embedded ? 'w-full' : 'w-full bg-[var(--bg)] pb-14 md:pb-24'}
    >
      <motion.div
        key="progress-section"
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
          <div className="card-elevated border border-[var(--line)] p-6 sm:p-7">
            <AnimatePresence mode="wait">
              {isCompleted ? (
                <motion.div
                  key="completed-state"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                  className="flex flex-col items-center text-center"
                >
                  <motion.div
                    initial={{ scale: 0.7 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                    className="flex h-12 w-12 items-center justify-center rounded-[12px]"
                    style={{ backgroundColor: 'var(--audio-tint)' }}
                  >
                    <CheckCircle2
                      className="h-6 w-6 text-[var(--audio)]"
                      aria-hidden="true"
                    />
                  </motion.div>
                  <h2 className="mt-4 text-xl font-bold text-[var(--ink)]">
                    Saved
                  </h2>
                  <p className="mt-1.5 max-w-[440px] text-sm text-[var(--muted)]">
                    {job.filename || title} has been sent to your Downloads
                    folder.
                  </p>

                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={onReset}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--brand)] px-6 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-deep)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] cursor-pointer"
                    >
                      Download another
                    </motion.button>

                    <a
                      href={fileUrl}
                      download={job.filename}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--bg)] px-5 text-sm font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
                    >
                      <Download
                        className="h-4 w-4 text-[var(--brand-text)]"
                        aria-hidden="true"
                      />
                      <span>Save this clip</span>
                    </a>
                  </div>
                </motion.div>
              ) : isError ? (
                <motion.div
                  key="error-state"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                  className="flex flex-col items-center text-center"
                >
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-[12px]"
                    style={{ backgroundColor: 'var(--brand-tint)' }}
                  >
                    <XCircle
                      className="h-6 w-6 text-[var(--brand-text)]"
                      aria-hidden="true"
                    />
                  </div>
                  <h2 className="mt-4 text-lg font-bold text-[var(--ink)]">
                    Download could not finish
                  </h2>
                  <p className="mt-1.5 max-w-[460px] text-sm text-[var(--muted)]">
                    {job.error ||
                      'Something stopped the download before it finished.'}
                  </p>
                  <div className="mt-6">
                    <button
                      type="button"
                      onClick={onReset}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--brand)] px-6 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-deep)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] cursor-pointer"
                    >
                      Download another
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="active-state"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-bold text-[var(--ink)]">
                        {title}
                      </h2>
                      <p className="mt-1 text-sm font-medium text-[var(--muted)]">
                        {job.phase}
                      </p>
                    </div>
                    <span className="shrink-0 text-lg font-bold text-[var(--brand-text)] tabular-nums">
                      {Math.round(job.percent)}%
                    </span>
                  </div>

                  {/* Progress bar: cobalt fill on ice-blue track */}
                  <div
                    role="progressbar"
                    aria-valuenow={Math.round(job.percent)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="mt-4 h-3 w-full overflow-hidden rounded-full bg-[var(--peach)]"
                  >
                    <motion.div
                      className="h-full rounded-full bg-[var(--brand)]"
                      initial={{ width: 0 }}
                      animate={{
                        width: `${Math.max(4, Math.min(100, job.percent))}%`,
                      }}
                      transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 text-sm text-[var(--muted)] tabular-nums">
                      {job.speed && <span>{job.speed}</span>}
                      {job.speed && job.eta && <span aria-hidden="true">·</span>}
                      {job.eta && <span>ETA {job.eta}</span>}
                      {!job.speed && !job.eta && (
                        <span>
                          {job.phase === 'Queued'
                            ? 'Waiting for an open download slot'
                            : 'Preparing your file'}
                        </span>
                      )}
                    </div>

                    {isActive && (
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={onCancel}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[var(--line)] bg-[var(--bg)] px-5 text-sm font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] cursor-pointer"
                      >
                        Cancel
                      </motion.button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
