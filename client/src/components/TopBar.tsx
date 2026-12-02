import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Monitor,
  Moon,
  Palette,
  Sun,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { ThemeMode, ThemePalette } from '../hooks/useTheme';
import { LogoMark } from './LogoMark';

interface TopBarProps {
  mode: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  palette: ThemePalette;
  canInstallPwa: boolean;
  onChangeMode: (mode: ThemeMode) => void;
  onChangePalette: (palette: ThemePalette) => void;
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
  canInstallPwa,
  onChangeMode,
  onChangePalette,
  onInstallPwa,
}: TopBarProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const ModeIcon =
    mode === 'system' ? Monitor : resolvedTheme === 'dark' ? Moon : Sun;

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
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            aria-haspopup="dialog"
            aria-label="Customize appearance and theme"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--ink)] transition-colors duration-150 hover:border-[var(--brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] cursor-pointer"
          >
            <ModeIcon
              className="h-4 w-4 text-[var(--brand-text)]"
              aria-hidden="true"
            />
            <span>Theme</span>
          </button>

          <AnimatePresence>
            {open && (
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
                          className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full px-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${active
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
                          className={`relative flex min-h-[44px] flex-col items-center justify-center gap-1.5 rounded-[12px] px-2 py-2 text-xs font-semibold transition-colors cursor-pointer ${active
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
