import { useCallback, useEffect, useRef, useState } from 'react';
import { buildApiUrl } from '../lib/api';
import { parseYouTubeUrlClient } from '../lib/url';
import type { MediaInfo } from '../types/media';

export type FetchMode = 'auto' | 'single' | 'playlist';

const infoCache = new Map<string, MediaInfo>();

export function useVideoInfo(
  urlInput: string,
  mode: FetchMode = 'auto',
  onResolved?: (info: MediaInfo) => void,
  apiBaseUrl = ''
) {
  const [info, setInfo] = useState<MediaInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preloadedThumb, setPreloadedThumb] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<number | null>(null);
  const onResolvedRef = useRef(onResolved);
  useEffect(() => {
    onResolvedRef.current = onResolved;
  }, [onResolved]);

  const fetchNow = useCallback(
    async (rawUrl: string, requestedMode: FetchMode) => {
      const trimmed = rawUrl.trim();
      if (!trimmed) {
        setInfo(null);
        setError(null);
        setLoading(false);
        setPreloadedThumb(null);
        return;
      }

      const parsed = parseYouTubeUrlClient(trimmed);
      if (!parsed) {
        setInfo(null);
        setPreloadedThumb(null);
        setLoading(false);
        setError(
          'Paste a valid YouTube link (youtube.com/watch, youtu.be, Shorts, or playlist).'
        );
        return;
      }

      const cacheKey = `${apiBaseUrl}::${parsed.normalizedUrl}::${requestedMode}`;
      const cached = infoCache.get(cacheKey);
      if (cached) {
        setError(null);
        setLoading(false);
        setInfo(cached);
        setPreloadedThumb(cached.thumbnail ?? parsed.quickThumbnail);
        onResolvedRef.current?.(cached);
        return;
      }

      // Parallel thumbnail preload while metadata fetches
      if (parsed.quickThumbnail) {
        setPreloadedThumb(parsed.quickThumbnail);
        const img = new window.Image();
        img.referrerPolicy = 'no-referrer';
        img.src = parsed.quickThumbnail;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);

      try {
        const response = await fetch(buildApiUrl('/api/info', apiBaseUrl), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: parsed.normalizedUrl,
            mode: requestedMode,
          }),
          signal: controller.signal,
        });

        const data = (await response.json()) as MediaInfo & { error?: string };
        if (!response.ok) {
          throw new Error(
            data.error || 'Could not fetch details for this YouTube link.'
          );
        }

        infoCache.set(cacheKey, data);
        setInfo(data);
        setError(null);
        onResolvedRef.current?.(data);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setInfo(null);
        setError(
          err instanceof Error
            ? err.message
            : 'Could not fetch details for this YouTube link.'
        );
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      }
    },
    [apiBaseUrl]
  );

  // Debounce auto-detection by 300ms when the user types or edits the URL
  useEffect(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
    }

    const trimmed = urlInput.trim();
    if (!trimmed) {
      abortRef.current?.abort();
      return;
    }

    timerRef.current = window.setTimeout(() => {
      void fetchNow(trimmed, mode);
    }, 300);

    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, [urlInput, mode, fetchNow]);

  const triggerImmediateFetch = useCallback(
    (rawUrl: string, requestedMode: FetchMode = mode) => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
      void fetchNow(rawUrl, requestedMode);
    },
    [fetchNow, mode]
  );

  const resetInfo = useCallback(() => {
    abortRef.current?.abort();
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
    }
    setInfo(null);
    setError(null);
    setLoading(false);
    setPreloadedThumb(null);
  }, []);

  return {
    info,
    loading,
    error,
    preloadedThumb,
    triggerImmediateFetch,
    resetInfo,
  };
}
