import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { FooterBand } from './components/FooterBand';
import { HeroSection } from './components/HeroSection';
import { HowItWorks } from './components/HowItWorks';
import { PreviewSection } from './components/PreviewSection';
import { ProgressPanel } from './components/ProgressPanel';
import { RecentDownloadsSection } from './components/RecentDownloadsSection';
import { SystemCheckBanner } from './components/SystemCheckBanner';
import { Toast } from './components/Toast';
import { TopBar } from './components/TopBar';
import { useRecentDownloads } from './hooks/useRecentDownloads';
import { useTheme } from './hooks/useTheme';
import { type FetchMode, useVideoInfo } from './hooks/useVideoInfo';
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
  const shouldReduceMotion = useReducedMotion();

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

  const checkHealth = useCallback(async () => {
    setCheckingHealth(true);
    try {
      const res = await fetch('/api/health');
      if (res.ok) {
        const data = (await res.json()) as SystemHealth;
        setHealth(data);
      }
    } catch {
      // ignore transient startup check errors
    } finally {
      setCheckingHealth(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => (res.ok ? (res.json() as Promise<SystemHealth>) : null))
      .then((data) => {
        if (active && data) {
          setHealth(data);
        }
      })
      .catch(() => {
        // ignore startup check network failure
      });

    return () => {
      active = false;
      eventSourceRef.current?.close();
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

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
  } = useVideoInfo(urlInput, fetchMode, handleInfoResolved);

  const triggerBrowserDownload = useCallback(
    (jobId: string, filename?: string) => {
      const anchor = document.createElement('a');
      anchor.href = `/api/file/${jobId}`;
      if (filename) {
        anchor.download = filename;
      }
      anchor.rel = 'noopener';
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    },
    []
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
      const response = await fetch('/api/jobs', {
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
      const source = new EventSource(`/api/jobs/${jobId}/events`);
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
      await fetch(`/api/jobs/${jobId}`, { method: 'DELETE' });
    } catch {
      // ignore network error on cancel
    }
    showToast('Download cancelled');
  }, [activeJob, showToast]);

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
          onChangeMode={setMode}
          onChangePalette={setPalette}
        />

        <main className="flex-1">
          {health && !health.ok && (
            <SystemCheckBanner
              health={health}
              checking={checkingHealth}
              onRecheck={() => void checkHealth()}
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
