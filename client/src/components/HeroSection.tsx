import { useRef } from 'react';
import { ClipboardPaste, Loader2, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

interface HeroSectionProps {
  url: string;
  loading: boolean;
  error: string | null;
  compact?: boolean;
  onChangeUrl: (nextUrl: string) => void;
  onPasteUrl: (pastedUrl: string) => void;
  onSubmitUrl: () => void;
  onClearUrl: () => void;
  onToast: (message: string) => void;
}

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

export function HeroSection({
  url,
  loading,
  error,
  compact = false,
  onChangeUrl,
  onPasteUrl,
  onSubmitUrl,
  onClearUrl,
  onToast,
}: HeroSectionProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const handlePasteClick = async () => {
    try {
      if (!navigator.clipboard?.readText) {
        inputRef.current?.focus();
        onToast('Press Ctrl+V or Cmd+V inside the link box');
        return;
      }
      const clipText = await navigator.clipboard.readText();
      const cleaned = clipText.trim();
      if (!cleaned) {
        inputRef.current?.focus();
        onToast('Your clipboard is empty');
        return;
      }
      onPasteUrl(cleaned);
    } catch {
      inputRef.current?.focus();
      onToast('Clipboard access was blocked — paste directly in the box');
    }
  };

  return (
    <section
      className={`relative w-full overflow-hidden bg-[var(--bg)] transition-[padding] duration-300 ${compact ? 'py-10 md:py-14' : 'py-14 md:py-24'
        }`}
    >
      {/* Subtle ambient radial highlight */}
      <motion.div
        aria-hidden="true"
        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.94 }}
        animate={
          shouldReduceMotion
            ? { opacity: 0.6, scale: 1 }
            : { opacity: [0.5, 0.72, 0.5], scale: [1, 1.04, 1] }
        }
        transition={
          shouldReduceMotion
            ? { duration: 0 }
            : { duration: 7, repeat: Infinity, ease: 'easeInOut' }
        }
        className="pointer-events-none absolute top-0 left-1/2 h-[340px] w-[720px] -translate-x-1/2 rounded-full blur-3xl dark:opacity-25"
        style={{
          background:
            'radial-gradient(circle, var(--glow-primary) 0%, var(--glow-secondary) 55%, transparent 75%)',
        }}
      />

      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: shouldReduceMotion ? 0 : 0.42,
          ease: EASE_OUT_EXPO,
        }}
        className="relative mx-auto max-w-[1140px] px-4 sm:px-6"
      >
        <div className="mx-auto max-w-[640px] text-center">
          <motion.h1
            initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.45,
              ease: EASE_OUT_EXPO,
            }}
            className="text-[clamp(2.25rem,5vw,3.5rem)] leading-[1.12] font-extrabold tracking-[-0.02em] text-[var(--ink)] [text-wrap:balance]"
          >
            Paste a link,{' '}
            <span className="text-[var(--brand-text)]">get your clip</span>
          </motion.h1>

          <motion.p
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.45,
              delay: shouldReduceMotion ? 0 : 0.08,
              ease: EASE_OUT_EXPO,
            }}
            className="mx-auto mt-4 max-w-[520px] text-base leading-relaxed text-[var(--muted)] sm:text-lg"
          >
            Save YouTube videos in crisp MP4 or extract clean MP3, M4A, and OPUS
            audio directly on your computer.
          </motion.p>

          <motion.form
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.45,
              delay: shouldReduceMotion ? 0 : 0.16,
              ease: EASE_OUT_EXPO,
            }}
            onSubmit={(e) => {
              e.preventDefault();
              onSubmitUrl();
            }}
            className="mt-8"
          >
            <motion.div
              animate={shouldReduceMotion ? undefined : { y: [0, -4, 0] }}
              transition={
                shouldReduceMotion
                  ? undefined
                  : {
                    duration: 4.8,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }
              }
              className="flex min-h-[58px] items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] p-1.5 pl-4 shadow-[var(--card-shadow)] transition-all duration-200 focus-within:border-[var(--brand)] focus-within:ring-3 focus-within:ring-[var(--brand)]/20 sm:pl-5"
            >
              <label htmlFor="youtube-url-input" className="sr-only">
                YouTube link
              </label>
              <input
                ref={inputRef}
                id="youtube-url-input"
                type="url"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                value={url}
                onChange={(e) => onChangeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="min-h-[44px] min-w-0 flex-1 bg-transparent text-base text-[var(--ink)] placeholder:text-[var(--muted)]/70 focus:outline-none"
              />

              <AnimatePresence>
                {url.length > 0 && (
                  <motion.button
                    type="button"
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.15 }}
                    onClick={onClearUrl}
                    aria-label="Clear link"
                    className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full text-[var(--muted)] transition-colors hover:bg-[var(--peach)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </motion.button>
                )}
              </AnimatePresence>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                transition={{ duration: 0.15 }}
                onClick={handlePasteClick}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[var(--brand)] px-5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[var(--brand-deep)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] cursor-pointer sm:px-6"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Paste</span>
              </motion.button>
            </motion.div>
          </motion.form>

          <motion.p
            initial={shouldReduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.4,
              delay: shouldReduceMotion ? 0 : 0.24,
            }}
            className="mt-3.5 text-sm text-[var(--muted)]"
          >
            Supports youtube.com/watch · youtu.be · Shorts · Playlists
          </motion.p>

          <AnimatePresence>
            {error && (
              <motion.div
                role="alert"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                className="mt-5 rounded-[16px] border border-[var(--brand)]/30 bg-[var(--peach)] px-4 py-3 text-left text-sm font-medium text-[var(--ink)]"
              >
                {error}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </section>
  );
}
