import { useState } from 'react';
import { AlertTriangle, Check, Copy, RefreshCw } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { SystemHealth } from '../types/media';

interface SystemCheckBannerProps {
  health: SystemHealth;
  checking: boolean;
  onRecheck: () => void;
  onCopied: (message: string) => void;
}

type OsPlatform = 'mac' | 'windows' | 'linux';

export function SystemCheckBanner({
  health,
  checking,
  onRecheck,
  onCopied,
}: SystemCheckBannerProps) {
  const [os, setOs] = useState<OsPlatform>('mac');
  const [copied, setCopied] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  if (health.ok) return null;

  const missing: string[] = [];
  if (!health.ytDlp.installed) missing.push('yt-dlp');
  if (!health.ffmpeg.installed) missing.push('ffmpeg');

  const commands: Record<OsPlatform, string> = {
    mac: 'brew install yt-dlp ffmpeg',
    windows: 'winget install yt-dlp.yt-dlp Gyan.FFmpeg',
    linux: 'sudo apt update && sudo apt install -y ffmpeg python3-pip && pip install -U yt-dlp',
  };

  const activeCommand = commands[os];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeCommand);
      setCopied(true);
      onCopied('Install command copied');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onCopied('Copy the command manually from the box');
    }
  };

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: shouldReduceMotion ? 0 : 0.35,
        ease: [0.16, 1, 0.3, 1],
      }}
      className="mx-auto mt-6 max-w-[640px] px-4 sm:px-0"
    >
      <div
        role="alert"
        className="card-elevated border border-[var(--brand)]/35 p-5 sm:p-6"
      >
        <div className="flex items-start gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px]"
            style={{ backgroundColor: 'var(--brand-tint)' }}
          >
            <AlertTriangle
              className="h-5 w-5 text-[var(--brand-text)]"
              aria-hidden="true"
            />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-[var(--ink)]">
              Missing required local tool{missing.length > 1 ? 's' : ''}:{' '}
              {missing.join(' and ')}
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              ClipFetch runs locally using yt-dlp and ffmpeg on your computer.
              Install {missing.join(' and ')} and check again to start
              downloading.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'mac', label: 'macOS' },
                  { id: 'windows', label: 'Windows' },
                  { id: 'linux', label: 'Linux' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setOs(tab.id)}
                  className={`min-h-[36px] rounded-full px-3.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    os === tab.id
                      ? 'bg-[var(--brand)] text-white'
                      : 'bg-[var(--peach)] text-[var(--ink)] hover:opacity-85'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 rounded-[12px] border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5">
              <code className="overflow-x-auto text-sm text-[var(--ink)] whitespace-nowrap">
                {activeCommand}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy install command"
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--peach)] px-3 text-sm font-medium text-[var(--ink)] transition-colors hover:opacity-85 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-[var(--audio)]" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-[var(--brand-text)]" aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <div className="mt-4">
              <button
                type="button"
                onClick={onRecheck}
                disabled={checking}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--brand)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-deep)] disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw
                  className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{checking ? 'Checking' : 'Check again'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
