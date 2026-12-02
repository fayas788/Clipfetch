import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Server } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { FooterBand } from './components/FooterBand';
import { HeroSection } from './components/HeroSection';
import { HowItWorks } from './components/HowItWorks';
import { PreviewSection } from './components/PreviewSection';
import { ProgressPanel } from './components/ProgressPanel';
import { RecentDownloadsSection } from './components/RecentDownloadsSection';
import { SystemCheckBanner } from './components/SystemCheckBanner';
import { Toast } from './components/Toast';
import { type ServerConnectionState, TopBar } from './components/TopBar';
import { usePwaInstall } from './hooks/usePwaInstall';
import { useRecentDownloads } from './hooks/useRecentDownloads';
import { useTheme } from './hooks/useTheme';
import { type FetchMode, useVideoInfo } from './hooks/useVideoInfo';
import {
  buildApiUrl,
  getApiBaseUrl,
  hasStoredApiBaseUrl,
  isLocalBrowserHost,
  saveApiBaseUrl,
} from './lib/api';
import type {
  AudioPresetId,
  JobProgressPayload,
  MediaInfo,
  MediaKind,
  SystemHealth,
  VideoQualityLabel,
} from './types/media';

export function App() {
  const { mode, resolvedTheme, palette, setMode, setPalette } = useTheme();
  const { canInstall, promptInstall } = usePwaInstall();
  const shouldReduceMotion = useReducedMotion();

  const [apiBaseUrl, setApiBaseUrl] = useState<string>(() => getApiBaseUrl());
  const [serverState, setServerState] =
    useState<ServerConnectionState>('checking');
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const [urlInput, setUrlInput] = useState('');
  const [fetchMode, setFetchMode] = useState<FetchMode>('auto');
  const [playlistScope, setPlaylistScope] = useState<'single' | 'playlist'>(
    'single'
  );
  const [selectedEntryUrl, setSelectedEntryUrl] = useState<string | null>(null);

  const [kind, setKind] = useState<MediaKind>('video');
  const [selectedVideoQuality, setSelectedVideoQuality] =
    useState<VideoQualityLabel>('1080p');
  const [selectedAudioPreset, setSelectedAudioPreset] =
    useState<AudioPresetId>('mp3-320');

  const [activeJob, setActiveJob] = useState<JobProgressPayload | null>(null);
  const [activeJobTitle, setActiveJobTitle] = useState('');
  const [startingJob, setStartingJob] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const recordedJobsRef = useRef<Set<string>>(new Set());

  const {
    recentDownloads,
    addRecentDownload,
    removeRecentDownload,
    clearRecentDownloads,
  } = useRecentDownloads();

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  const checkHealth = useCallback(
    async (targetBaseUrl = apiBaseUrl) => {
      setCheckingHealth(true);
      setServerState('checking');
      try {
        const res = await fetch(buildApiUrl('/api/health', targetBaseUrl));
        const contentType = res.headers.get('content-type') ?? '';
        if (res.ok && contentType.includes('application/json')) {
          const data = (await res.json()) as SystemHealth;
          setHealth(data);
          setServerState('connected');
          return;
        }
        setHealth(null);
        setServerState('unreachable');
      } catch {
        setHealth(null);
        setServerState('unreachable');
      } finally {
        setCheckingHealth(false);
      }
    },
    [apiBaseUrl]
  );

  useEffect(() => {
    let active = true;

    async function fetchHealthAt(baseUrl: string): Promise<SystemHealth | null> {
      try {
        const res = await fetch(buildApiUrl('/api/health', baseUrl));
        const contentType = res.headers.get('content-type') ?? '';
        if (res.ok && contentType.includes('application/json')) {
          return (await res.json()) as SystemHealth;
        }
      } catch {
        // ignore unreachable host
      }
      return null;
    }

    async function verifyConnection() {
      const data = await fetchHealthAt(apiBaseUrl);
      if (!active) return;

      if (data) {
        setHealth(data);
        setServerState('connected');
        return;
      }

      // If running remotely (e.g. Vercel) without a user-saved URL and :3001
      // is down, fall back to probing :3000 (`npm start`).
      if (
        !isLocalBrowserHost() &&
        !hasStoredApiBaseUrl() &&
        apiBaseUrl === 'http://localhost:3001'
      ) {
        const fallbackData = await fetchHealthAt('http://localhost:3000');
        if (!active) return;
        if (fallbackData) {
          setApiBaseUrl('http://localhost:3000');
          setHealth(fallbackData);
          setServerState('connected');
          return;
        }
      }

      setHealth(null);
      setServerState('unreachable');
    }

    void verifyConnection();

    return () => {
      active = false;
    };
  }, [apiBaseUrl]);

  useEffect(() => {
    return () => {
      eventSourceRef.current?.close();
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleSaveApiBaseUrl = useCallback(
    (nextUrl: string) => {
      const saved = saveApiBaseUrl(nextUrl);
      if (saved === null) return;
      if (saved === apiBaseUrl) {
        void checkHealth(saved);
      } else {
        setApiBaseUrl(saved);
      }
      showToast(
        saved ? `Server set to ${saved}` : 'Using same-origin server API'
      );
    },
    [apiBaseUrl, checkHealth, showToast]
  );

  const handleInfoResolved = useCallback((resolvedInfo: MediaInfo) => {
    const preferred1080 = resolvedInfo.videoQualities.find(
      (q) => q.quality === '1080p'
    );
    const fallbackQuality = resolvedInfo.videoQualities[0]?.quality ?? '1080p';
    setSelectedVideoQuality(preferred1080 ? '1080p' : fallbackQuality);
    setSelectedAudioPreset('mp3-320');

    if (resolvedInfo.isPlaylist) {
      setPlaylistScope('playlist');
      setSelectedEntryUrl(resolvedInfo.entries[0]?.url ?? null);
    } else {
      setPlaylistScope('single');
      setSelectedEntryUrl(null);
    }
  }, []);

  const {
    info,
    loading,
    error,
    preloadedThumb,
    triggerImmediateFetch,
    resetInfo,
  } = useVideoInfo(urlInput, fetchMode, handleInfoResolved, apiBaseUrl);

  const triggerBrowserDownload = useCallback(
    (jobId: string, filename?: string) => {
      const anchor = document.createElement('a');
      anchor.href = buildApiUrl(`/api/file/${jobId}`, apiBaseUrl);
      if (filename) {
        anchor.download = filename;
      }
      anchor.rel = 'noopener';
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    },
    [apiBaseUrl]
  );

  const handleChangeUrl = useCallback(
    (nextUrl: string) => {
      setFetchMode('auto');
      setUrlInput(nextUrl);
      if (!nextUrl.trim()) {
        resetInfo();
      }
    },
    [resetInfo]
  );

  const handlePasteUrl = useCallback(
    (pastedUrl: string) => {
      setFetchMode('auto');
      setUrlInput(pastedUrl);
      triggerImmediateFetch(pastedUrl, 'auto');
      showToast('Link pasted');
    },
    [triggerImmediateFetch, showToast]
  );

  const handleClearUrl = useCallback(() => {
    setUrlInput('');
    setFetchMode('auto');
    setSelectedEntryUrl(null);
    resetInfo();
  }, [resetInfo]);

  const handlePlaylistScopeChange = useCallback(
    (scope: 'single' | 'playlist') => {
      setPlaylistScope(scope);
      if (scope === 'playlist' && info && !info.isPlaylist && info.playlistUrl) {
        setFetchMode('playlist');
      }
    },
    [info]
  );

  const handleStartDownload = useCallback(async () => {
    if (!info || startingJob) return;

    const isSingleFromPlaylist =
      info.isPlaylist && playlistScope === 'single' && selectedEntryUrl;

    const selectedEntry = isSingleFromPlaylist
      ? info.entries.find((e) => e.url === selectedEntryUrl) ?? info.entries[0]
      : null;

    const targetUrl = selectedEntry?.url ?? info.webpageUrl;
    const jobTitle = selectedEntry?.title ?? info.title;

    const selectedAudio = info.audioFormats.find(
      (f) => f.id === selectedAudioPreset
    );

    const requestBody =
      kind === 'video'
        ? {
            url: targetUrl,
            kind: 'video',
            quality: selectedVideoQuality,
            format: 'mp4',
            title: jobTitle,
            scope: playlistScope,
          }
        : {
            url: targetUrl,
            kind: 'audio',
            quality: selectedAudioPreset,
            format: selectedAudio?.format ?? 'mp3',
            title: jobTitle,
            scope: playlistScope,
          };

    setStartingJob(true);
    try {
      const response = await fetch(buildApiUrl('/api/jobs', apiBaseUrl), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      const data = (await response.json()) as { jobId?: string; error?: string };
      if (!response.ok || !data.jobId) {
        showToast(data.error || 'Could not start the download');
        return;
      }

      const jobId = data.jobId;
      const formatLabel =
        kind === 'video'
          ? playlistScope === 'playlist' && info.isPlaylist
            ? `${selectedVideoQuality} MP4 ZIP`
            : `${selectedVideoQuality} MP4`
          : playlistScope === 'playlist' && info.isPlaylist
            ? `${selectedAudio?.label ?? 'Audio'} ZIP`
            : (selectedAudio?.label ?? 'Audio');

      setActiveJobTitle(jobTitle);
      setActiveJob({
        jobId,
        phase: 'Queued',
        percent: 0,
        speed: null,
        eta: null,
        status: 'queued',
      });

      eventSourceRef.current?.close();
      const source = new EventSource(
        buildApiUrl(`/api/jobs/${jobId}/events`, apiBaseUrl)
      );
      eventSourceRef.current = source;

      source.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data) as JobProgressPayload;
          setActiveJob(payload);

          if (payload.status === 'completed') {
            source.close();
            if (eventSourceRef.current === source) {
              eventSourceRef.current = null;
            }
            if (!recordedJobsRef.current.has(payload.jobId)) {
              recordedJobsRef.current.add(payload.jobId);
              addRecentDownload({
                id: payload.jobId,
                title: jobTitle,
                url: targetUrl,
                kind,
                formatLabel,
                downloadedAt: new Date().toISOString(),
              });
            }
            triggerBrowserDownload(payload.jobId, payload.filename);
          } else if (
            payload.status === 'error' ||
            payload.status === 'cancelled'
          ) {
            source.close();
            if (eventSourceRef.current === source) {
              eventSourceRef.current = null;
            }
          }
        } catch {
          // ignore malformed event frames
        }
      };

      source.onerror = () => {
        source.close();
        if (eventSourceRef.current === source) {
          eventSourceRef.current = null;
        }
        setActiveJob((prev) =>
          prev && (prev.status === 'queued' || prev.status === 'running')
            ? {
                ...prev,
                status: 'error',
                phase: 'Error',
                error: 'Lost connection to the download progress stream.',
              }
            : prev
        );
      };
    } catch {
      showToast('Could not connect to the local server');
    } finally {
      setStartingJob(false);
    }
  }, [
    apiBaseUrl,
    info,
    startingJob,
    playlistScope,
    selectedEntryUrl,
    kind,
    selectedVideoQuality,
    selectedAudioPreset,
    addRecentDownload,
    showToast,
    triggerBrowserDownload,
  ]);

  const handleCancelJob = useCallback(async () => {
    if (!activeJob) return;
    const jobId = activeJob.jobId;
    eventSourceRef.current?.close();
    eventSourceRef.current = null;
    setActiveJob(null);

    try {
      await fetch(buildApiUrl(`/api/jobs/${jobId}`, apiBaseUrl), {
        method: 'DELETE',
      });
    } catch {
      // ignore network error on cancel
    }
    showToast('Download cancelled');
  }, [activeJob, apiBaseUrl, showToast]);

  const handleResetAfterJob = useCallback(() => {
    eventSourceRef.current?.close();
    eventSourceRef.current = null;
    setActiveJob(null);
    setActiveJobTitle('');
    setUrlInput('');
    setFetchMode('auto');
    setSelectedEntryUrl(null);
    resetInfo();
  }, [resetInfo]);

  const handleReloadRecentUrl = useCallback(
    (recentUrl: string) => {
      eventSourceRef.current?.close();
      eventSourceRef.current = null;
      setActiveJob(null);
      setActiveJobTitle('');
      setFetchMode('auto');
      setUrlInput(recentUrl);
      triggerImmediateFetch(recentUrl, 'auto');
      window.scrollTo({
        top: 0,
        behavior: shouldReduceMotion ? 'auto' : 'smooth',
      });
    },
    [shouldReduceMotion, triggerImmediateFetch]
  );

  const systemMissing = Boolean(health && !health.ok);
  const hasActiveWorkspace = Boolean(activeJob || info || loading);

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: shouldReduceMotion ? 0 : 0.35,
          ease: [0.16, 1, 0.3, 1],
        }}
        className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--ink)]"
      >
        <TopBar
          mode={mode}
          resolvedTheme={resolvedTheme}
          palette={palette}
          apiBaseUrl={apiBaseUrl}
          serverState={serverState}
          toolsReady={Boolean(health?.ok)}
          canInstallPwa={canInstall}
          onChangeMode={setMode}
          onChangePalette={setPalette}
          onSaveApiBaseUrl={handleSaveApiBaseUrl}
          onInstallPwa={() => {
            void promptInstall();
          }}
        />

        <main className="flex-1">
          {serverState === 'unreachable' && (
            <div className="mx-auto mt-6 max-w-[640px] px-4 sm:px-0">
              <div
                role="status"
                className="card-elevated border border-[var(--line)] p-5 sm:p-6"
              >
                <div className="flex items-start gap-3">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px]"
                    style={{ backgroundColor: 'var(--brand-tint)' }}
                  >
                    <Server
                      className="h-5 w-5 text-[var(--brand-text)]"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-bold text-[var(--ink)]">
                      Local downloader server not connected
                    </h2>
                    <p className="mt-1 text-sm text-[var(--muted)]">
                      Start ClipFetch locally (<code>npm run dev</code> for port{' '}
                      <code>3001</code> or <code>npm start</code> for port{' '}
                      <code>3000</code>) so <code>yt-dlp</code> and{' '}
                      <code>ffmpeg</code> can run on your device, then connect
                      to <code>{apiBaseUrl || 'http://localhost:3001'}</code>.
                      If it is already running, allow Local Network Access in
                      your browser for this site.
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-2.5">
                      {apiBaseUrl !== 'http://localhost:3001' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleSaveApiBaseUrl('http://localhost:3001')
                          }
                          className="inline-flex min-h-[40px] items-center rounded-full bg-[var(--brand)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-deep)] cursor-pointer"
                        >
                          Use localhost:3001
                        </button>
                      )}
                      {apiBaseUrl !== 'http://localhost:3000' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleSaveApiBaseUrl('http://localhost:3000')
                          }
                          className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--line)] bg-[var(--bg)] px-4 text-sm font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)] cursor-pointer"
                        >
                          Use localhost:3000
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void checkHealth(apiBaseUrl)}
                        disabled={checkingHealth}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--bg)] px-4 text-sm font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)] disabled:opacity-60 cursor-pointer"
                      >
                        <RefreshCw
                          className={`h-4 w-4 ${checkingHealth ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>{checkingHealth ? 'Checking' : 'Retry'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {health && !health.ok && (
            <SystemCheckBanner
              health={health}
              checking={checkingHealth}
              onRecheck={() => void checkHealth(apiBaseUrl)}
              onCopied={showToast}
            />
          )}

          <HeroSection
            url={urlInput}
            loading={loading}
            error={error}
            compact={hasActiveWorkspace}
            onChangeUrl={handleChangeUrl}
            onPasteUrl={handlePasteUrl}
            onSubmitUrl={() => triggerImmediateFetch(urlInput, fetchMode)}
            onClearUrl={handleClearUrl}
            onToast={showToast}
          />

          {hasActiveWorkspace ? (
            <div className="mx-auto grid max-w-[1140px] grid-cols-1 items-start gap-8 px-4 pb-14 sm:px-6 md:pb-24 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <AnimatePresence mode="wait">
                  {activeJob ? (
                    <ProgressPanel
                      key="progress-panel"
                      job={activeJob}
                      title={activeJobTitle}
                      apiBaseUrl={apiBaseUrl}
                      embedded
                      onCancel={() => void handleCancelJob()}
                      onReset={handleResetAfterJob}
                    />
                  ) : (
                    <PreviewSection
                      key="preview-panel"
                      info={info}
                      loading={loading}
                      preloadedThumb={preloadedThumb}
                      kind={kind}
                      selectedVideoQuality={selectedVideoQuality}
                      selectedAudioPreset={selectedAudioPreset}
                      playlistScope={playlistScope}
                      selectedEntryUrl={selectedEntryUrl}
                      disabled={startingJob || systemMissing}
                      embedded
                      onKindChange={setKind}
                      onSelectVideoQuality={setSelectedVideoQuality}
                      onSelectAudioPreset={setSelectedAudioPreset}
                      onPlaylistScopeChange={handlePlaylistScopeChange}
                      onSelectEntryUrl={setSelectedEntryUrl}
                      onStartDownload={() => void handleStartDownload()}
                    />
                  )}
                </AnimatePresence>
              </div>

              <div className="lg:col-span-5">
                <RecentDownloadsSection
                  items={recentDownloads}
                  layout="sidebar"
                  onReloadUrl={handleReloadRecentUrl}
                  onRemoveItem={removeRecentDownload}
                  onClearAll={() => {
                    clearRecentDownloads();
                    showToast('Recent downloads cleared');
                  }}
                />
              </div>
            </div>
          ) : (
            <RecentDownloadsSection
              items={recentDownloads}
              layout="wide"
              onReloadUrl={handleReloadRecentUrl}
              onRemoveItem={removeRecentDownload}
              onClearAll={() => {
                clearRecentDownloads();
                showToast('Recent downloads cleared');
              }}
            />
          )}

          <HowItWorks />
        </main>

        <FooterBand />
        <Toast message={toastMessage} />
      </motion.div>
    </MotionConfig>
  );
}

export default App;
