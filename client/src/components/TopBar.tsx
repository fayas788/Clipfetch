import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Monitor,
  Moon,
  Palette,
  Server,
  Sun,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { ThemeMode, ThemePalette } from '../hooks/useTheme';
import { normalizeApiBaseUrl } from '../lib/api';
import { LogoMark } from './LogoMark';

export type ServerConnectionState = 'checking' | 'connected' | 'unreachable';

interface TopBarProps {
  mode: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  palette: ThemePalette;
  apiBaseUrl: string;
  serverState: ServerConnectionState;
  toolsReady: boolean;
  canInstallPwa: boolean;
  onChangeMode: (mode: ThemeMode) => void;
  onChangePalette: (palette: ThemePalette) => void;
  onSaveApiBaseUrl: (nextUrl: string) => void;
  onInstallPwa: () => void;
}

const PALETTES: ReadonlyArray<{
  id: ThemePalette;
  label: string;
  swatch: string;
}> = [
  { id: 'ember', label: 'Ember', swatch: '#C8430A' },
  { id: 'ocean', label: 'Ocean', swatch: '#2563EB' },
  { id: 'pine', label: 'Pine', swatch: '#0F766E' },
];

const MODES: ReadonlyArray<{
  id: ThemeMode;
  label: string;
  Icon: typeof Sun;
}> = [
  { id: 'light', label: 'Light', Icon: Sun },
  { id: 'dark', label: 'Dark', Icon: Moon },
  { id: 'system', label: 'System', Icon: Monitor },
];

export function TopBar({
  mode,
  resolvedTheme,
  palette,
  apiBaseUrl,
  serverState,
  toolsReady,
  canInstallPwa,
  onChangeMode,
  onChangePalette,
  onSaveApiBaseUrl,
  onInstallPwa,
}: TopBarProps) {
  const [openMenu, setOpenMenu] = useState<'theme' | 'server' | null>(null);
  const [draftApiUrl, setDraftApiUrl] = useState(apiBaseUrl);
  const [urlError, setUrlError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!openMenu) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenu(null);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  const handleSubmitServerUrl = (event: React.FormEvent) => {
    event.preventDefault();
    const normalized = normalizeApiBaseUrl(draftApiUrl);
    if (normalized === null) {
      setUrlError('Enter a valid http:// or https:// URL, or leave blank.');
      return;
    }
    setUrlError(null);
    onSaveApiBaseUrl(normalized);
    setOpenMenu(null);
  };

  const ModeIcon =
    mode === 'system' ? Monitor : resolvedTheme === 'dark' ? Moon : Sun;

  const statusDotColor =
    serverState === 'connected'
      ? toolsReady
        ? 'bg-[var(--audio)]'
        : 'bg-amber-500'
      : serverState === 'unreachable'
        ? 'bg-red-500'
        : 'bg-[var(--muted)]';

  return (
    <header className="w-full border-b border-[var(--line)] bg-[var(--bg)]">
      <div className="mx-auto flex max-w-[1140px] items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <a
          href="/"
          className="flex shrink-0 items-center gap-3 whitespace-nowrap rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand)]"
        >
          <LogoMark className="h-9 w-9 shrink-0" />
          <span className="text-xl font-bold tracking-[-0.02em] text-[var(--ink)]">
            ClipFetch
          </span>
        </a>

        <div ref={menuRef} className="relative flex items-center gap-2">
          {canInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              aria-label="Install ClipFetch app"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--brand)] px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[var(--brand-deep)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] cursor-pointer"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Install</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setUrlError(null);
              setDraftApiUrl(apiBaseUrl);
              setOpenMenu((prev) => (prev === 'server' ? null : 'server'));
            }}
            aria-expanded={openMenu === 'server'}
            aria-haspopup="dialog"
            aria-label="Configure local or remote server URL"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--ink)] transition-colors duration-150 hover:border-[var(--brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] cursor-pointer"
          >
            <Server
              className="h-4 w-4 text-[var(--brand-text)]"
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Server</span>
            <span
              className={`h-2 w-2 rounded-full ${statusDotColor}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() =>
              setOpenMenu((prev) => (prev === 'theme' ? null : 'theme'))
            }
            aria-expanded={openMenu === 'theme'}
            aria-haspopup="dialog"
            aria-label="Customize appearance and theme"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--ink)] transition-colors duration-150 hover:border-[var(--brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] cursor-pointer"
          >
            <ModeIcon
              className="h-4 w-4 text-[var(--brand-text)]"
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Theme</span>
          </button>

          <AnimatePresence>
            {openMenu === 'server' && (
              <motion.form
                key="server-dialog"
                role="dialog"
                aria-label="Server connection settings"
                onSubmit={handleSubmitServerUrl}
                initial={
                  shouldReduceMotion ? false : { opacity: 0, y: 6, scale: 0.98 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  shouldReduceMotion
                    ? undefined
                    : { opacity: 0, y: 4, scale: 0.98 }
                }
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.16,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="card-elevated absolute right-0 top-full z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] border border-[var(--line)] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--muted)]">
                    Downloader API URL
                  </p>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
                    <span
                      className={`h-2 w-2 rounded-full ${statusDotColor}`}
                      aria-hidden="true"
                    />
                    {serverState === 'connected'
                      ? toolsReady
                        ? 'Connected'
                        : 'Missing tools'
                      : serverState === 'unreachable'
                        ? 'Unreachable'
                        : 'Checking'}
                  </span>
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
                  Point the PWA to your local ClipFetch server (e.g.{' '}
                  <code>http://localhost:3001</code>) or leave blank for same
                  origin.
                </p>

                <input
                  type="url"
                  value={draftApiUrl}
                  onChange={(e) => {
                    setDraftApiUrl(e.target.value);
                    setUrlError(null);
                  }}
                  placeholder="http://localhost:3001"
                  aria-label="Server API URL"
                  className="mt-3 w-full rounded-[12px] border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--muted)]/60 focus:border-[var(--brand)] focus:outline-none"
                />

                {urlError && (
                  <p className="mt-1.5 text-xs text-red-500">{urlError}</p>
                )}

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftApiUrl('http://localhost:3001');
                      setUrlError(null);
                    }}
                    className="rounded-full border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-xs font-medium text-[var(--ink)] hover:border-[var(--brand)] cursor-pointer"
                  >
                    localhost:3001
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftApiUrl('');
                      setUrlError(null);
                    }}
                    className="rounded-full border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    Same origin
                  </button>
                </div>

                <div className="mt-4 flex items-center justify-end gap-2 border-t border-[var(--line)] pt-3">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(null)}
                    className="min-h-[36px] rounded-full px-3 text-xs font-semibold text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[36px] rounded-full bg-[var(--brand)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-deep)] cursor-pointer"
                  >
                    Save &amp; check
                  </button>
                </div>
              </motion.form>
            )}

            {openMenu === 'theme' && (
              <motion.div
                key="theme-dialog"
                role="dialog"
                aria-label="Theme settings"
                initial={
                  shouldReduceMotion ? false : { opacity: 0, y: 6, scale: 0.98 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  shouldReduceMotion
                    ? undefined
                    : { opacity: 0, y: 4, scale: 0.98 }
                }
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.16,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="card-elevated absolute right-0 top-full z-40 mt-2 w-72 border border-[var(--line)] p-4"
              >
                <div>
                  <p className="text-xs font-semibold text-[var(--muted)]">
                    Appearance
                  </p>
                  <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-full border border-[var(--line)] bg-[var(--bg)] p-1">
                    {MODES.map(({ id, label, Icon }) => {
                      const active = mode === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onChangeMode(id)}
                          aria-pressed={active}
                          className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full px-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-[var(--brand)] text-white'
                              : 'text-[var(--muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 border-t border-[var(--line)] pt-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)]">
                    <Palette className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Color palette</span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-2">
                    {PALETTES.map((item) => {
                      const active = palette === item.id;
                      return (
                        <motion.button
                          key={item.id}
                          type="button"
                          whileTap={
                            shouldReduceMotion ? undefined : { scale: 0.96 }
                          }
                          onClick={() => onChangePalette(item.id)}
                          aria-pressed={active}
                          className={`relative flex min-h-[44px] flex-col items-center justify-center gap-1.5 rounded-[12px] px-2 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'text-[var(--ink)]'
                              : 'border border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="palette-active-ring"
                              transition={
                                shouldReduceMotion
                                  ? { duration: 0 }
                                  : {
                                      type: 'spring',
                                      stiffness: 420,
                                      damping: 30,
                                    }
                              }
                              className="absolute inset-0 rounded-[12px] border-2 border-[var(--brand)] bg-[var(--peach)]"
                            />
                          )}
                          <span
                            className="relative z-10 flex h-5 w-5 items-center justify-center rounded-full text-white"
                            style={{ backgroundColor: item.swatch }}
                          >
                            {active && (
                              <motion.span
                                initial={
                                  shouldReduceMotion ? false : { scale: 0.6 }
                                }
                                animate={{ scale: 1 }}
                                transition={{
                                  type: 'spring',
                                  stiffness: 500,
                                  damping: 26,
                                }}
                              >
                                <Check className="h-3 w-3" aria-hidden="true" />
                              </motion.span>
                            )}
                          </span>
                          <span className="relative z-10">{item.label}</span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
