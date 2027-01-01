import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Code2,
  Cpu,
  Download,
  FileText,
  Film,
  FolderOpen,
  Maximize2,
  MoreHorizontal,
  Music,
  RotateCcw,
  Save,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  encodeWavBlob,
  synthesizeTimelineAudio,
  toAudioBuffer,
} from '../../audioEngine.ts';
import { ExportModal } from '../../components/ExportModal.tsx';
import { InspectorPanels } from '../../components/InspectorPanels.tsx';
import { TimelineBar } from '../../components/TimelineBar.tsx';
import {
  exportCodeVideo,
  exportSnapshotPng,
  type ExportProgress,
  type ExportResult,
} from '../../exporter.ts';
import { CodeCanvasRenderer } from '../../renderer.ts';
import {
  decodeCustomAudioFile,
  loadDefaultTypingSample,
  synthesizeFromRecordedSample,
  type RecordedSample,
} from '../../sampleEngine.ts';
import { buildTimeline } from '../../timeline.ts';
import {
  DEFAULT_CONFIG,
  type InspectorTab,
  type StudioConfig,
} from '../../types.ts';
import { BRAND } from '../registry.ts';

const STORAGE_KEY = 'code_reel_studio_config_v2';

function loadInitialConfig(): StudioConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<StudioConfig>;
    return { ...DEFAULT_CONFIG, ...parsed };
  } catch {
    return DEFAULT_CONFIG;
  }
}

const TABS: Array<{ id: InspectorTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'code', label: 'Code', icon: Code2 },
  { id: 'stage', label: 'Stage', icon: Maximize2 },
  { id: 'motion', label: 'Motion', icon: Sparkles },
  { id: 'audio', label: 'Audio', icon: Volume2 },
  { id: 'cpu', label: 'CPU', icon: Cpu },
];

interface AudioEditorToolProps {
  onBackHome: () => void;
  onOpenMotionEditor: () => void;
  onOpenVectorEditor?: () => void;
  onOpenPdfConverter?: () => void;
}

export function AudioEditorTool({ onBackHome, onOpenMotionEditor, onOpenVectorEditor, onOpenPdfConverter }: AudioEditorToolProps) {
  const [config, setConfig] = useState<StudioConfig>(loadInitialConfig);
  const [activeTab, setActiveTab] = useState<InspectorTab>('code');
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loop, setLoop] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [avgFrameMs, setAvgFrameMs] = useState(2.4);
  const [fontsReady, setFontsReady] = useState(false);

  const [recordedSample, setRecordedSample] = useState<RecordedSample | null>(null);
  const [sampleStatus, setSampleStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<'split' | 'expanded' | 'collapsed'>('split');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<CodeCanvasRenderer>(new CodeCanvasRenderer());
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const currentTimeRef = useRef(0);
  const slowFramesRef = useRef(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioSrcRef = useRef<AudioBufferSourceNode | null>(null);
  const configRef = useRef(config);
  configRef.current = config;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const updateConfig = useCallback((patch: Partial<StudioConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
      } catch {
        // ignore quota errors
      }
    }, 300);
    return () => window.clearTimeout(id);
  }, [config]);

  useEffect(() => {
    let active = true;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (active) setFontsReady(true);
      });
    } else {
      setFontsReady(true);
    }
    return () => {
      active = false;
    };
  }, []);

  const timeline = useMemo(() => buildTimeline(config), [
    config.code,
    config.animationStyle,
    config.secondsPerLine,
    config.pauseBetweenLines,
    config.introDuration,
    config.outroHold,
    config.humanizeTiming,
    config.seed,
  ]);

  useEffect(() => {
    let alive = true;
    setSampleStatus('loading');
    loadDefaultTypingSample()
      .then((sample) => {
        if (!alive) return;
        setRecordedSample(sample);
        setSampleStatus('ready');
      })
      .catch(() => {
        if (!alive) return;
        setSampleStatus('error');
      });
    return () => {
      alive = false;
    };
  }, []);

  const handleUploadAudio = useCallback(
    async (file: File) => {
      setSampleStatus('loading');
      try {
        const sample = await decodeCustomAudioFile(file);
        setRecordedSample(sample);
        setSampleStatus('ready');
        updateConfig({ soundProfile: 'real-sample' });
        showToast(`Loaded ${file.name} (${sample.slices.length} keystrokes detected)`);
      } catch {
        setSampleStatus('error');
        showToast('Could not decode that audio file.');
      }
    },
    [showToast, updateConfig]
  );

  const handleResetSample = useCallback(() => {
    setSampleStatus('loading');
    loadDefaultTypingSample()
      .then((sample) => {
        setRecordedSample(sample);
        setSampleStatus('ready');
        showToast('Switched back to typing.mp3');
      })
      .catch(() => setSampleStatus('error'));
  }, [showToast]);

  const [debouncedAudioConfig, setDebouncedAudioConfig] = useState(config);
  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedAudioConfig(config), 140);
    return () => window.clearTimeout(id);
  }, [
    config.code,
    config.animationStyle,
    config.secondsPerLine,
    config.pauseBetweenLines,
    config.introDuration,
    config.outroHold,
    config.humanizeTiming,
    config.seed,
    config.soundProfile,
    config.samplePlaybackMode,
    config.masterVolume,
    config.keyVolume,
    config.enterVolume,
    config.enableEnterKey,
    config.enableIntroPop,
    config.enableOutroChime,
    config.enableAmbientPad,
    config.ambientVolume,
    config.pitchVariance,
    config.sampleRate,
  ]);

  const synthesizedAudio = useMemo(() => {
    const audioTimeline = buildTimeline(debouncedAudioConfig);
    if (debouncedAudioConfig.soundProfile === 'real-sample' && recordedSample) {
      return synthesizeFromRecordedSample(recordedSample, audioTimeline, debouncedAudioConfig, 128);
    }
    if (debouncedAudioConfig.soundProfile === 'real-sample') {
      const len = Math.max(1, Math.floor(debouncedAudioConfig.sampleRate * audioTimeline.totalDuration));
      return {
        left: new Float32Array(len),
        right: new Float32Array(len),
        sampleRate: debouncedAudioConfig.sampleRate,
        duration: audioTimeline.totalDuration,
        peaks: new Array(128).fill(0),
      };
    }
    return synthesizeTimelineAudio(audioTimeline, debouncedAudioConfig, 128);
  }, [debouncedAudioConfig, recordedSample]);

  const stopPreviewAudio = useCallback(() => {
    if (audioSrcRef.current) {
      try {
        audioSrcRef.current.stop();
        audioSrcRef.current.disconnect();
      } catch {
        // ignore already stopped
      }
      audioSrcRef.current = null;
    }
  }, []);

  const startPreviewAudioAt = useCallback(
    (offsetSec: number, speed: number) => {
      stopPreviewAudio();
      if (configRef.current.soundProfile === 'silent') return;
      if (offsetSec >= synthesizedAudio.duration - 0.05) return;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const src = ctx.createBufferSource();
      src.buffer = toAudioBuffer(ctx, synthesizedAudio);
      src.playbackRate.value = speed;
      src.connect(ctx.destination);
      src.start(0, Math.max(0, offsetSec));
      audioSrcRef.current = src;
    },
    [stopPreviewAudio, synthesizedAudio]
  );

  useEffect(() => {
    return () => {
      stopPreviewAudio();
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [stopPreviewAudio]);

  useEffect(() => {
    return () => {
      if (exportResult?.url) {
        URL.revokeObjectURL(exportResult.url);
      }
    };
  }, [exportResult]);

  const drawAtTime = useCallback(
    (t: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return 0;
      return rendererRef.current.renderFrame(canvas, config, timeline, t, {
        drawSafeZones: config.showSafeZones,
        scale: config.previewScale,
      });
    },
    [config, timeline]
  );

  useEffect(() => {
    const ms = drawAtTime(currentTimeRef.current);
    if (ms > 0) {
      setAvgFrameMs((prev) => prev * 0.75 + ms * 0.25);
    }
  }, [drawAtTime, fontsReady]);

  useEffect(() => {
    if (currentTimeRef.current > timeline.totalDuration) {
      currentTimeRef.current = 0;
      setCurrentTime(0);
      rendererRef.current.resetScroll();
    }
  }, [timeline.totalDuration]);

  useEffect(() => {
    if (!isPlaying) {
      stopPreviewAudio();
      return;
    }

    startPreviewAudioAt(currentTimeRef.current, playbackSpeed);

    let rafId = 0;
    let lastWall = performance.now();
    let lastDrawWall = 0;
    let rollingMs = avgFrameMs;
    slowFramesRef.current = 0;
    const minIntervalMs = 1000 / configRef.current.fps;

    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - lastWall) / 1000) * playbackSpeed;
      lastWall = now;

      let nextTime = currentTimeRef.current + dt;
      if (nextTime >= timeline.totalDuration) {
        if (loop) {
          nextTime = 0;
          rendererRef.current.resetScroll();
          startPreviewAudioAt(0, playbackSpeed);
        } else {
          nextTime = timeline.totalDuration;
          currentTimeRef.current = nextTime;
          setCurrentTime(nextTime);
          drawAtTime(nextTime);
          setIsPlaying(false);
          return;
        }
      }

      currentTimeRef.current = nextTime;

      if (now - lastDrawWall >= minIntervalMs - 1) {
        lastDrawWall = now;
        const ms = drawAtTime(nextTime);
        rollingMs = rollingMs * 0.8 + ms * 0.2;
        setAvgFrameMs(rollingMs);
        setCurrentTime(nextTime);

        if (configRef.current.autoThrottlePreview && ms > minIntervalMs * 1.15) {
          slowFramesRef.current++;
          if (slowFramesRef.current >= 14 && configRef.current.previewScale > 0.5) {
            slowFramesRef.current = 0;
            const nextScale = configRef.current.previewScale === 1 ? 0.75 : 0.5;
            updateConfig({ previewScale: nextScale });
            showToast(`CPU guard adjusted preview scale to ${nextScale}× for smoother playback.`);
          }
        } else {
          slowFramesRef.current = Math.max(0, slowFramesRef.current - 1);
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      stopPreviewAudio();
    };
  }, [isPlaying, loop, playbackSpeed, timeline.totalDuration, drawAtTime, startPreviewAudioAt, stopPreviewAudio, updateConfig, showToast]);

  const handleTogglePlay = useCallback(() => {
    if (!isPlaying && currentTimeRef.current >= timeline.totalDuration - 0.05) {
      currentTimeRef.current = 0;
      setCurrentTime(0);
      rendererRef.current.resetScroll();
    }
    setIsPlaying((p) => !p);
  }, [isPlaying, timeline.totalDuration]);

  const handleSeek = useCallback(
    (timeSec: number) => {
      const clamped = Math.max(0, Math.min(timeline.totalDuration, timeSec));
      currentTimeRef.current = clamped;
      setCurrentTime(clamped);
      if (clamped === 0) rendererRef.current.resetScroll();
      drawAtTime(clamped);
      if (isPlaying) {
        startPreviewAudioAt(clamped, playbackSpeed);
      }
    },
    [timeline.totalDuration, drawAtTime, isPlaying, startPreviewAudioAt, playbackSpeed]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const inInput = tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT';
      if (e.key === 'Escape' && exportOpen && !exporting) {
        setExportOpen(false);
        return;
      }
      if (inInput || exportOpen) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        handleSeek(0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exportOpen, exporting, handleTogglePlay, handleSeek]);

  const handleDownloadWav = useCallback(() => {
    const wavBlob = encodeWavBlob(synthesizedAudio);
    const base = (config.filename || 'code-reel').replace(/[^\w-]+/g, '_');
    const filename = `${base}_sfx.wav`;
    const url = URL.createObjectURL(wavBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${filename}`);
  }, [synthesizedAudio, config.filename, showToast]);

  const handleSnapshotPng = useCallback(() => {
    exportSnapshotPng(config, timeline, currentTimeRef.current);
    showToast('Saved current frame as PNG');
  }, [config, timeline, showToast]);

  const handleSaveProjectJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(config.filename || 'code-reel').replace(/[^\w-]+/g, '_')}_project.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Project configuration saved');
  }, [config, showToast]);

  const handleLoadProjectJson = useCallback(
    (file: File | undefined) => {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result)) as Partial<StudioConfig>;
          setConfig({ ...DEFAULT_CONFIG, ...parsed });
          currentTimeRef.current = 0;
          setCurrentTime(0);
          rendererRef.current.resetScroll();
          showToast(`Loaded ${file.name}`);
        } catch {
          showToast('Invalid project JSON file');
        }
      };
      reader.readAsText(file);
    },
    [showToast]
  );

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setConfig(DEFAULT_CONFIG);
    currentTimeRef.current = 0;
    setCurrentTime(0);
    rendererRef.current.resetScroll();
    showToast('Workspace reset to defaults');
  }, [showToast]);

  const handleStartExport = useCallback(async () => {
    setIsPlaying(false);
    stopPreviewAudio();
    setExportError(null);
    if (exportResult?.url) {
      URL.revokeObjectURL(exportResult.url);
      setExportResult(null);
    }
    setExporting(true);
    setExportProgress({
      progress: 0,
      currentTime: 0,
      totalDuration: timeline.totalDuration,
      framesRendered: 0,
    });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const freshAudio =
        config.soundProfile === 'real-sample' && recordedSample
          ? synthesizeFromRecordedSample(recordedSample, timeline, config, 128)
          : synthesizeTimelineAudio(timeline, config, 128);
      const res = await exportCodeVideo(
        config,
        timeline,
        freshAudio,
        (p) => setExportProgress(p),
        controller.signal
      );
      setExportResult(res);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Export failed.';
      if (message !== 'Export cancelled.') {
        setExportError(message);
      }
    } finally {
      setExporting(false);
      abortRef.current = null;
    }
  }, [config, timeline, recordedSample, exportResult, stopPreviewAudio]);

  const handleCancelExport = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const budgetMs = 1000 / config.fps;
  const cpuLabel =
    avgFrameMs < budgetMs * 0.45
      ? 'Low CPU'
      : avgFrameMs < budgetMs * 0.8
      ? 'Balanced CPU'
      : 'Heavy CPU';

  const mobileSheetHeightClass =
    mobileSheet === 'collapsed'
      ? 'h-0 lg:h-auto overflow-hidden border-t-0'
      : mobileSheet === 'expanded'
      ? 'h-[58dvh] lg:h-auto'
      : 'h-[38dvh] lg:h-auto';

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[#0C0E12] text-[#E6E9EF] overflow-hidden">
      {/* Top Bar Contract: 3 zones */}
      <header className="shrink-0 h-14 px-3 sm:px-5 pt-safe bg-[#13161C] border-b border-[#242A36] flex items-center justify-between gap-3 sm:gap-8 relative z-30">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              stopPreviewAudio();
              setIsPlaying(false);
              onBackHome();
            }}
            className="flex items-center gap-2 text-white hover:opacity-85 transition-opacity whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            title="Back to Parvez Studio home"
          >
            <img
              src={BRAND.logoPath}
              alt={BRAND.name}
              className="w-7 h-7 object-contain"
            />
            <span className="text-sm font-bold tracking-tight hidden sm:inline">{BRAND.name}</span>
            <span className="text-sm font-bold tracking-tight sm:hidden">Code Reel</span>
          </button>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#9BA5B7]">
          <button
            type="button"
            onClick={() => {
              stopPreviewAudio();
              setIsPlaying(false);
              onBackHome();
            }}
            className="inline-flex items-center gap-1 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Home
          </button>
          <button
            type="button"
            onClick={() => {
              stopPreviewAudio();
              setIsPlaying(false);
              onOpenMotionEditor();
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Motion UI
          </button>
          {onOpenVectorEditor ? (
            <button
              type="button"
              onClick={() => {
                stopPreviewAudio();
                setIsPlaying(false);
                onOpenVectorEditor();
              }}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Vector Motion
            </button>
          ) : null}
          {onOpenPdfConverter ? (
            <button
              type="button"
              onClick={() => {
                stopPreviewAudio();
                setIsPlaying(false);
                onOpenPdfConverter();
              }}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              PDF Tool
            </button>
          ) : null}
          <button
            type="button"
            onClick={handleDownloadWav}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Audio WAV
          </button>
          <button
            type="button"
            onClick={handleSnapshotPng}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Save PNG
          </button>
          <button
            type="button"
            onClick={handleSaveProjectJson}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Save Project
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Project
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reset
          </button>
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="More actions"
            className="md:hidden w-10 h-10 rounded-md flex items-center justify-center text-[#B8C1D1] hover:text-white hover:bg-[#202633] cursor-pointer"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setExportError(null);
              setExportOpen(true);
            }}
            className="px-3 sm:px-4 h-10 sm:h-9 rounded-md bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
        </div>

        {/* Mobile dropdown actions menu */}
        {mobileMenuOpen ? (
          <div className="md:hidden absolute right-3 top-14 w-52 rounded-xl bg-[#161A23] border border-[#2A3242] shadow-2xl p-1.5 z-50">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                stopPreviewAudio();
                setIsPlaying(false);
                onBackHome();
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-xs text-[#E6E9EF] hover:bg-[#222836] flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-sky-400" /> Home
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                stopPreviewAudio();
                setIsPlaying(false);
                onOpenMotionEditor();
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-xs text-[#E6E9EF] hover:bg-[#222836] flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-orange-400" /> Motion UI Editor
            </button>
            {onOpenPdfConverter ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  stopPreviewAudio();
                  setIsPlaying(false);
                  onOpenPdfConverter();
                }}
                className="w-full text-left px-3 py-2.5 rounded-lg text-xs text-[#E6E9EF] hover:bg-[#222836] flex items-center gap-2 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-orange-400" /> PDF to Image Tool
              </button>
            ) : null}
            {onOpenVectorEditor ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  stopPreviewAudio();
                  setIsPlaying(false);
                  onOpenVectorEditor();
                }}
                className="w-full text-left px-3 py-2.5 rounded-lg text-xs text-[#E6E9EF] hover:bg-[#222836] flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-orange-400" /> Vector Motion Editor
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handleDownloadWav();
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-xs text-[#E6E9EF] hover:bg-[#222836] flex items-center gap-2 cursor-pointer"
            >
              <Music className="w-3.5 h-3.5 text-sky-400" /> Audio WAV
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handleSnapshotPng();
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-xs text-[#E6E9EF] hover:bg-[#222836] flex items-center gap-2 cursor-pointer"
            >
              <Film className="w-3.5 h-3.5 text-sky-400" /> Save Frame PNG
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handleSaveProjectJson();
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-xs text-[#E6E9EF] hover:bg-[#222836] flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-sky-400" /> Save Project
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                fileInputRef.current?.click();
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-xs text-[#E6E9EF] hover:bg-[#222836] flex items-center gap-2 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-sky-400" /> Open Project
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handleReset();
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-xs text-rose-300 hover:bg-[#222836] flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Defaults
            </button>
          </div>
        ) : null}
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          handleLoadProjectJson(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Inspector Panel (left on desktop, bottom expandable sheet on mobile) */}
        <aside
          className={`order-2 lg:order-1 w-full lg:w-[368px] shrink-0 bg-[#13161C] border-t lg:border-t-0 lg:border-r border-[#242A36] flex flex-col min-h-0 transition-[height] duration-200 ${mobileSheetHeightClass}`}
        >
          {/* Mobile sheet resize header */}
          <div className="lg:hidden shrink-0 flex items-center justify-between px-4 py-1.5 bg-[#101319] border-b border-[#1E2430]">
            <span className="text-[11px] font-semibold text-[#C8D0DC] capitalize">{activeTab} Inspector</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMobileSheet((m) => (m === 'expanded' ? 'split' : 'expanded'))}
                className="w-8 h-7 rounded flex items-center justify-center text-[#9BA5B7] hover:text-white cursor-pointer"
                aria-label="Expand inspector"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setMobileSheet((m) => (m === 'collapsed' ? 'split' : 'collapsed'))}
                className="w-8 h-7 rounded flex items-center justify-center text-[#9BA5B7] hover:text-white cursor-pointer"
                aria-label="Collapse inspector"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Desktop tab strip */}
          <div className="hidden lg:grid shrink-0 grid-cols-5 border-b border-[#242A36] bg-[#101319]">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors border-b-2 cursor-pointer whitespace-nowrap ${
                    active
                      ? 'border-orange-500 text-orange-300 bg-[#151A24]'
                      : 'border-transparent text-[#8B95A7] hover:text-[#D6DCE6]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto studio-scroll p-4">
            <InspectorPanels
              activeTab={activeTab}
              config={config}
              timeline={timeline}
              avgFrameMs={avgFrameMs}
              recordedSample={recordedSample}
              sampleStatus={sampleStatus}
              onUploadAudio={handleUploadAudio}
              onResetSample={handleResetSample}
              onChange={updateConfig}
              onDownloadWav={handleDownloadWav}
              onSnapshotPng={handleSnapshotPng}
            />
          </div>
        </aside>

        {/* Live Stage + Timeline (Top on mobile, Right on desktop) */}
        <main className="order-1 lg:order-2 flex-1 min-w-0 min-h-0 flex flex-col bg-[#0C0E12]">
          <div className="shrink-0 px-3 sm:px-5 py-2 border-b border-[#1A1F29] flex items-center justify-between gap-2 text-[11px] sm:text-xs text-[#8B95A7] font-mono tabular-nums">
            <div className="flex items-center gap-1.5 sm:gap-2 truncate">
              <span>{config.width}×{config.height}</span>
              <span aria-hidden="true">·</span>
              <span>{config.fps}fps</span>
              <span className="hidden sm:inline" aria-hidden="true">·</span>
              <span className="hidden sm:inline">{timeline.totalDuration.toFixed(1)}s</span>
              <span className="hidden md:inline" aria-hidden="true">·</span>
              <span className="hidden md:inline capitalize">{config.animationStyle.replace('-', ' ')}</span>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <span className="hidden sm:inline">Preview {config.previewScale}×</span>
              <span className="hidden sm:inline" aria-hidden="true">·</span>
              <span>{avgFrameMs.toFixed(1)} ms/f</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  cpuLabel === 'Low CPU'
                    ? 'text-emerald-400'
                    : cpuLabel === 'Balanced CPU'
                    ? 'text-amber-400'
                    : 'text-rose-400'
                }
              >
                {cpuLabel}
              </span>
            </div>
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center p-2.5 sm:p-4 lg:p-8 overflow-hidden relative">
            <canvas
              ref={canvasRef}
              onClick={handleTogglePlay}
              title="Click to play or pause"
              className="max-w-full max-h-full w-auto h-auto rounded-md shadow-2xl border border-[#242A36] cursor-pointer bg-[#090B0F]"
              style={{ aspectRatio: `${config.width} / ${config.height}` }}
            />
          </div>

          <TimelineBar
            currentTime={currentTime}
            timeline={timeline}
            peaks={synthesizedAudio.peaks}
            isPlaying={isPlaying}
            loop={loop}
            playbackSpeed={playbackSpeed}
            onTogglePlay={handleTogglePlay}
            onSeek={handleSeek}
            onToggleLoop={() => setLoop((l) => !l)}
            onChangeSpeed={(sp) => {
              setPlaybackSpeed(sp);
              if (isPlaying) {
                startPreviewAudioAt(currentTimeRef.current, sp);
              }
            }}
          />
        </main>
      </div>

      {/* Mobile App Bottom Tab Bar */}
      <nav className="lg:hidden shrink-0 grid grid-cols-5 bg-[#101319] border-t border-[#242A36] pb-safe z-30">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id && mobileSheet !== 'collapsed';
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (activeTab === tab.id && mobileSheet !== 'collapsed') {
                  setMobileSheet('collapsed');
                } else {
                  setActiveTab(tab.id);
                  if (mobileSheet === 'collapsed') setMobileSheet('split');
                }
              }}
              className={`min-h-[52px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                active ? 'text-orange-400' : 'text-[#8B95A7] active:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <ExportModal
        open={exportOpen}
        config={config}
        timeline={timeline}
        exporting={exporting}
        progress={exportProgress}
        result={exportResult}
        error={exportError}
        onStartExport={handleStartExport}
        onCancelExport={handleCancelExport}
        onDownloadWav={handleDownloadWav}
        onClose={() => setExportOpen(false)}
      />

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[#1D2432] border border-[#323E54] text-xs font-medium text-[#E6E9EF] shadow-xl whitespace-nowrap"
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}
