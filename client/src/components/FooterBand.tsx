import { ArrowUp, Film, Link2, Music, ShieldCheck } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { LogoMark } from './LogoMark';

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

export function FooterBand() {
  const shouldReduceMotion = useReducedMotion();

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: shouldReduceMotion ? 'auto' : 'smooth',
    });
  };

  return (
    <footer className="w-full border-t border-white/10 bg-[var(--footer-bg)] py-14 text-white md:py-16">
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{
          duration: shouldReduceMotion ? 0 : 0.4,
          ease: EASE_OUT_EXPO,
        }}
        className="mx-auto max-w-[1140px] px-4 sm:px-6"
      >
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12 md:gap-8">
          {/* Brand summary & back to top */}
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <LogoMark className="h-9 w-9 shrink-0" />
              <span className="text-xl font-bold tracking-[-0.02em] text-white">
                ClipFetch
              </span>
            </div>
            <p className="mt-4 max-w-[340px] text-sm leading-relaxed text-white/75">
              Fast, private local YouTube video and audio downloads powered by
              directly on your machine.
            </p>
            <div className="mt-6">
              <motion.button
                type="button"
                whileHover={shouldReduceMotion ? undefined : { y: -1 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                onClick={scrollToTop}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-sm font-medium text-white transition-colors hover:border-white/35 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer"
              >
                <ArrowUp className="h-4 w-4 text-white" aria-hidden="true" />
                <span>Back to top</span>
              </motion.button>
            </div>
          </div>

          {/* Formats */}
          <div className="md:col-span-4">
            <h2 className="text-sm font-semibold text-white">
              Supported formats
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-white/75">
              <li className="flex items-start gap-2.5">
                <Film
                  className="mt-0.5 h-4 w-4 shrink-0 text-white/90"
                  aria-hidden="true"
                />
                <span>
                  MP4 video in 2160p, 1440p, 1080p, 720p, 480p, and 360p
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Music
                  className="mt-0.5 h-4 w-4 shrink-0 text-white/90"
                  aria-hidden="true"
                />
                <span>MP3 (320 kbps, 192 kbps), M4A, and OPUS audio</span>
              </li>
            </ul>
          </div>

          {/* Supported links & privacy */}
          <div className="md:col-span-3">
            <h2 className="text-sm font-semibold text-white">
              Links &amp; local runs
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-white/75">
              <li className="flex items-start gap-2.5">
                <Link2
                  className="mt-0.5 h-4 w-4 shrink-0 text-white/90"
                  aria-hidden="true"
                />
                <span>Watch pages, youtu.be, Shorts, and playlists</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-white/90"
                  aria-hidden="true"
                />
                <span>Temporary files auto-clean after download</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/15 pt-6 text-sm text-white/65 sm:flex-row sm:items-center sm:justify-between">
          <p> Created by KMBHSS</p>
          <p>Streamed directly to your Downloads</p>
        </div>
      </motion.div>
    </footer>
  );
}
