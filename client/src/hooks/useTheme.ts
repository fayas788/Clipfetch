import { useCallback, useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ThemePalette = 'ocean' | 'ember' | 'pine';

const MODE_STORAGE_KEY = 'clipfetch-theme';
const PALETTE_STORAGE_KEY = 'clipfetch-palette';

function getSystemDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function getInitialMode(): ThemeMode {
  if (typeof window === 'undefined') return 'system';
  try {
    const saved = window.localStorage.getItem(MODE_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'system';
}

function getInitialPalette(): ThemePalette {
  if (typeof window === 'undefined') return 'ember';
  try {
    const saved = window.localStorage.getItem(PALETTE_STORAGE_KEY);
    if (saved === 'ocean' || saved === 'ember' || saved === 'pine') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'ember';
}

export function useTheme() {
  const [mode, setModeState] = useState<ThemeMode>(() => getInitialMode());
  const [palette, setPaletteState] = useState<ThemePalette>(() =>
    getInitialPalette()
  );
  const [systemDark, setSystemDark] = useState<boolean>(() => getSystemDark());

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => {
      setSystemDark(event.matches);
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.setAttribute('data-theme', palette);

    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, mode);
      window.localStorage.setItem(PALETTE_STORAGE_KEY, palette);
    } catch {
      // ignore storage errors
    }
  }, [mode, palette, resolvedTheme]);

  const setMode = useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
  }, []);

  const setPalette = useCallback((nextPalette: ThemePalette) => {
    setPaletteState(nextPalette);
  }, []);

  return { mode, resolvedTheme, palette, setMode, setPalette };
}
