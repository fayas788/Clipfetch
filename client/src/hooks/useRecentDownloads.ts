import { useCallback, useState } from 'react';
import { parseYouTubeUrlClient } from '../lib/url';
import type { RecentDownloadItem } from '../types/media';

const STORAGE_KEY = 'clipfetch-recent-downloads';
const MAX_RECENT_ITEMS = 12;

function isValidRecentItem(value: unknown): value is RecentDownloadItem {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    record.id.length > 0 &&
    typeof record.title === 'string' &&
    record.title.length > 0 &&
    typeof record.url === 'string' &&
    parseYouTubeUrlClient(record.url) !== null &&
    (record.kind === 'video' || record.kind === 'audio') &&
    typeof record.formatLabel === 'string' &&
    typeof record.downloadedAt === 'string' &&
    !Number.isNaN(Date.parse(record.downloadedAt))
  );
}

function readStoredDownloads(): RecentDownloadItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidRecentItem).slice(0, MAX_RECENT_ITEMS);
  } catch {
    return [];
  }
}

function writeStoredDownloads(items: RecentDownloadItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export function useRecentDownloads() {
  const [recentDownloads, setRecentDownloads] = useState<RecentDownloadItem[]>(
    () => readStoredDownloads()
  );

  const addRecentDownload = useCallback((item: RecentDownloadItem) => {
    const parsedUrl = parseYouTubeUrlClient(item.url);
    if (!parsedUrl) return;

    const cleanItem: RecentDownloadItem = {
      ...item,
      url: parsedUrl.normalizedUrl,
      title: item.title.trim() || 'Untitled download',
    };

    setRecentDownloads((prev) => {
      const next = [
        cleanItem,
        ...prev.filter((existing) => existing.id !== cleanItem.id),
      ].slice(0, MAX_RECENT_ITEMS);
      writeStoredDownloads(next);
      return next;
    });
  }, []);

  const removeRecentDownload = useCallback((id: string) => {
    setRecentDownloads((prev) => {
      const next = prev.filter((item) => item.id !== id);
      writeStoredDownloads(next);
      return next;
    });
  }, []);

  const clearRecentDownloads = useCallback(() => {
    setRecentDownloads([]);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  return {
    recentDownloads,
    addRecentDownload,
    removeRecentDownload,
    clearRecentDownloads,
  };
}
