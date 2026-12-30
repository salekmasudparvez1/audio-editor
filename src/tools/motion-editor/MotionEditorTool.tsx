import {
  ArrowLeft,
  Cpu,
  Download,
  Film,
  Layers,
  Maximize2,
  Music,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { encodeWavBlob, toAudioBuffer } from '../../audioEngine.ts';
import type { ExportProgress, ExportResult } from '../../exporter.ts';
import { BRAND } from '../registry.ts';
import {
  buildMotionCues,
  playMotionSfxCue,
  synthesizeMotionAudio,
} from './motionAudio.ts';
import { exportMotionSnapshotPng, exportMotionVideo } from './motionExporter.ts';
import { MotionCanvasRenderer } from './motionRenderer.ts';
import {
  DEFAULT_MOTION_CONFIG,
  MOTION_ACCENTS,
  MOTION_SCENES,
  MOTION_SCREEN_PRESETS,
  type MotionBackdropId,
  type MotionConfig,
  type MotionEasingId,
  type MotionInspectorTab,
  type MotionShadowQuality,
  type MotionSoundPalette,
  type MotionThemeId,
} from './types.ts';

const STORAGE_KEY = 'parvez_motion_editor_v1';

function loadConfig(): MotionConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_MOTION_CONFIG;
    return { ...DEFAULT_MOTION_CONFIG, ...(JSON.parse(raw) as Partial<MotionConfig>) };
  } catch {
    return DEFAULT_MOTION_CONFIG;
  }
}

const TABS: Array<{ id: MotionInspectorTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'scene', label: 'Scene', icon: Layers },
  { id: 'stage', label: 'Stage', icon: Maximize2 },
  { id: 'motion', label: 'Motion', icon: Sparkles },
  { id: 'audio', label: 'Audio', icon: Volume2 },
  { id: 'cpu', label: 'CPU', icon: Cpu },
];

const SOUND_PALETTES: Array<{ id: MotionSoundPalette; label: string; desc: string }> = [
  { id: 'apple-clean', label: 'Apple Clean', desc: 'Soft pops & silk whooshes' },
  { id: 'cinematic-tech', label: 'Cinematic Tech', desc: 'Deep sub whoosh & chime' },
  { id: 'playful-pop', label: 'Playful Pop', desc: 'Bouncy bright UI snaps' },
  { id: 'minimal-studio', label: 'Minimal Studio', desc: 'Dry subtle tactile clicks' },
  { id: 'silent', label: 'Silent', desc: 'Mute audio track' },
];

const THEMES: Array<{ id: MotionThemeId; label: string; swatch: string }> = [
  { id: 'obsidian', label: 'Obsidian', swatch: '#13161E' },
  { id: 'carbon', label: 'Carbon', swatch: '#1A1A1D' },
  { id: 'ocean', label: 'Ocean', swatch: '#0F1B2B' },
  { id: 'ember', label: 'Ember', swatch: '#191314' },
  { id: 'light', label: 'Light', swatch: '#FFFFFF' },
];

const BACKDROPS: Array<{ id: MotionBackdropId; label: string; swatch: string }> = [
  { id: 'ember-glow', label: 'Ember', swatch: 'linear-gradient(135deg, #1E110E, #0B0B0F)' },
  { id: 'slate-glow', label: 'Slate', swatch: 'linear-gradient(135deg, #0F172A, #0B111B)' },
  { id: 'grid', label: 'Grid', swatch: '#0C0F15' },
  { id: 'obsidian-solid', label: 'Solid', swatch: '#090B0E' },
  { id: 'paper-light', label: 'Paper', swatch: 'linear-gradient(135deg, #F1F5F9, #DFE5ED)' },
];

function RangeRow({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[#B8C1D1]">{label}</span>
        <span className="font-mono tabular-nums text-[#8B95A7]">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="studio-range w-full"
      />
    </div>
  );
}

interface MotionEditorToolProps {
  onBackHome: () => void;
  onOpenCodeEditor: () => void;
}

export function MotionEditorTool({ onBackHome, onOpenCodeEditor }: MotionEditorToolProps) {
  const [config, setConfig] = useState<MotionConfig>(loadConfig);
  const [activeTab, setActiveTab] = useState<MotionInspectorTab>('scene');
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loop, setLoop] = useState(true);
  const [avgFrameMs, setAvgFrameMs] = useState(1.8);
  const [toast, setToast] = useState<string | null>(null);

  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef(new MotionCanvasRenderer());
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const timeRef = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioSrcRef = useRef<AudioBufferSourceNode | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const configRef = useRef(config);
  configRef.current = config;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const updateConfig = useCallback((patch: Partial<MotionConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
      } catch { /* ignore */ }
    }, 250);
    return () => window.clearTimeout(id);
  }, [config]);

  const cues = useMemo(() => buildMotionCues(config), [config.scene, config.duration]);

  const synthesizedAudio = useMemo(
    () => synthesizeMotionAudio(config, cues, 128),
    [
      config.scene,
      config.duration,
      config.soundPalette,
      config.masterVolume,
      config.whooshVolume,
      config.uiClickVolume,
      config.chimeVolume,
      config.sampleRate,
      cues,
    ]
  );

  const stopAudio = useCallback(() => {
    if (audioSrcRef.current) {
      try {
        audioSrcRef.current.stop();
        audioSrcRef.current.disconnect();
      } catch { /* ignore */ }
      audioSrcRef.current = null;
    }
  }, []);

  const startAudioAt = useCallback(
    (offsetSec: number) => {
      stopAudio();
      if (configRef.current.soundPalette === 'silent') return;
      if (offsetSec >= synthesizedAudio.duration - 0.04) return;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const src = ctx.createBufferSource();
      src.buffer = toAudioBuffer(ctx, synthesizedAudio);
      src.connect(ctx.destination);
      src.start(0, Math.max(0, offsetSec));
      audioSrcRef.current = src;
    },
    [stopAudio, synthesizedAudio]
  );

  useEffect(() => {
    return () => {
      stopAudio();
      audioCtxRef.current?.close().catch(() => {});
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [stopAudio]);

  useEffect(() => {
    return () => {
      if (exportResult?.url) URL.revokeObjectURL(exportResult.url);
    };
  }, [exportResult]);

  const drawAt = useCallback(
    (t: number) => {
      const c = canvasRef.current;
      if (!c) return 0;
      return rendererRef.current.renderFrame(c, config, t, {
        drawSafeZones: config.showSafeZones,
        scale: config.previewScale,
      });
    },
    [config]
  );

  useEffect(() => {
    const ms = drawAt(timeRef.current);
    if (ms > 0) setAvgFrameMs((prev) => prev * 0.7 + ms * 0.3);
  }, [drawAt]);

  useEffect(() => {
    if (!isPlaying) {
      stopAudio();
      return;
    }
    startAudioAt(timeRef.current);
    let rafId = 0;
    let lastWall = performance.now();
    let lastDraw = 0;
    let rolling = avgFrameMs;
    const minInterval = 1000 / configRef.current.fps;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastWall) / 1000);
      lastWall = now;
      let next = timeRef.current + dt;
      if (next >= config.duration) {
        if (loop) {
          next = 0;
          startAudioAt(0);
        } else {
          next = config.duration;
          timeRef.current = next;
          setCurrentTime(next);
          drawAt(next);
          setIsPlaying(false);
          return;
        }
      }
      timeRef.current = next;
      if (now - lastDraw >= minInterval - 1) {
        lastDraw = now;
        const ms = drawAt(next);
        rolling = rolling * 0.8 + ms * 0.2;
        setAvgFrameMs(rolling);
        setCurrentTime(next);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      stopAudio();
    };
  }, [isPlaying, loop, config.duration, drawAt, startAudioAt, stopAudio]);

  const handleTogglePlay = useCallback(() => {
    if (!isPlaying && timeRef.current >= config.duration - 0.05) {
      timeRef.current = 0;
      setCurrentTime(0);
    }
    setIsPlaying((p) => !p);
  }, [isPlaying, config.duration]);

  const handleSeek = useCallback(
    (t: number) => {
      const clamped = Math.max(0, Math.min(config.duration, t));
      timeRef.current = clamped;
      setCurrentTime(clamped);
      drawAt(clamped);
      if (isPlaying) startAudioAt(clamped);
    },
    [config.duration, drawAt, isPlaying, startAudioAt]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || exportOpen) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key.toLowerCase() === 'r') {
        handleSeek(0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [exportOpen, handleTogglePlay, handleSeek]);

  const handleDownloadWav = () => {
    const blob = encodeWavBlob(synthesizedAudio);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `motion_${config.scene}_sfx.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Downloaded motion_${config.scene}_sfx.wav`);
  };

  const handleSnapshot = () => {
    exportMotionSnapshotPng(config, timeRef.current);
    showToast('Saved current frame as PNG');
  };

  const handleStartExport = async () => {
    setIsPlaying(false);
    stopAudio();
    setExportError(null);
    if (exportResult?.url) {
      URL.revokeObjectURL(exportResult.url);
      setExportResult(null);
    }
    setExporting(true);
    setExportProgress({ progress: 0, currentTime: 0, totalDuration: config.duration, framesRendered: 0 });
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const freshAudio = synthesizeMotionAudio(config, cues, 128);
      const res = await exportMotionVideo(config, freshAudio, (p) => setExportProgress(p), controller.signal);
      setExportResult(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Export failed.';
      if (msg !== 'Export cancelled.') setExportError(msg);
    } finally {
      setExporting(false);
      abortRef.current = null;
    }
  };

  const seekFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    handleSeek(((clientX - rect.left) / Math.max(1, rect.width)) * config.duration);
  };

  const progressPct = Math.max(0, Math.min(100, (currentTime / Math.max(0.1, config.duration)) * 100));
  const budgetMs = 1000 / config.fps;
  const cpuLabel = avgFrameMs < budgetMs * 0.45 ? 'Low CPU' : avgFrameMs < budgetMs * 0.8 ? 'Balanced CPU' : 'Heavy CPU';
  const estMb = ((config.videoBitrateMbps * 1_000_000 * config.duration) / 8 + (config.soundPalette === 'silent' ? 0 : (128_000 * config.duration) / 8)) / (1024 * 1024);

  return (
    <div className="h-screen w-full flex flex-col bg-[#0C0E12] text-[#E6E9EF] overflow-hidden">
      {/* Top Bar Contract: 3 zones */}
      <header className="shrink-0 h-14 px-5 bg-[#13161C] border-b border-[#242A36] flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => {
            stopAudio();
            setIsPlaying(false);
            onBackHome();
          }}
          className="flex items-center gap-2 text-white hover:opacity-85 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
        >
          <img src={BRAND.logoPath} alt={BRAND.name} className="w-7 h-7 object-contain" />
          <span className="text-sm font-bold tracking-tight">{BRAND.name}</span>
        </button>

        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#9BA5B7]">
          <button
            type="button"
            onClick={() => {
              stopAudio();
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
              stopAudio();
              setIsPlaying(false);
              onOpenCodeEditor();
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Code &amp; Audio Editor
          </button>
          <button
            type="button"
            onClick={handleDownloadWav}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Audio WAV
          </button>
          <button
            type="button"
            onClick={handleSnapshot}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Save PNG
          </button>
        </nav>

        <button
          type="button"
          onClick={() => {
            setExportError(null);
            setExportOpen(true);
          }}
          className="px-4 py-2 rounded-md bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export Video
        </button>
      </header>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Inspector */}
        <aside className="w-full lg:w-[360px] shrink-0 bg-[#13161C] border-b lg:border-b-0 lg:border-r border-[#242A36] flex flex-col min-h-0 max-h-[45vh] lg:max-h-none">
          <div className="shrink-0 grid grid-cols-5 border-b border-[#242A36] bg-[#101319]">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                    active ? 'border-orange-500 text-orange-300 bg-[#151A24]' : 'border-transparent text-[#8B95A7] hover:text-[#D6DCE6]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5">
            {activeTab === 'scene' ? (
              <>
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-[#C8D0DC] mb-2">UI Motion Scene</div>
                  {MOTION_SCENES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        updateConfig({ scene: s.id });
                        handleSeek(0);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-md border flex items-center justify-between transition-colors cursor-pointer ${
                        config.scene === s.id
                          ? 'bg-orange-500/15 border-orange-500 text-orange-100'
                          : 'bg-[#191D26] border-[#242A36] text-[#C8D0DC] hover:bg-[#222836]'
                      }`}
                    >
                      <span className="text-xs font-medium">{s.label}</span>
                      <span className="text-[11px] text-[#8B95A7]">{s.desc}</span>
                    </button>
                  ))}
                </div>

                <div className="border-t border-[#242A36] pt-4 space-y-3">
                  <div className="text-xs font-semibold text-[#C8D0DC]">Scene Copy</div>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#8B95A7]">Headline</span>
                    <input
                      type="text"
                      value={config.headline}
                      onChange={(e) => updateConfig({ headline: e.target.value })}
                      className="w-full rounded-md bg-[#0E1117] border border-[#262D3B] px-2.5 py-2 text-xs text-white focus:border-orange-500 focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#8B95A7]">Subtitle</span>
                    <input
                      type="text"
                      value={config.subtitle}
                      onChange={(e) => updateConfig({ subtitle: e.target.value })}
                      className="w-full rounded-md bg-[#0E1117] border border-[#262D3B] px-2.5 py-2 text-xs text-white focus:border-orange-500 focus:outline-none"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#8B95A7]">Metric / Value</span>
                      <input
                        type="text"
                        value={config.metricValue}
                        onChange={(e) => updateConfig({ metricValue: e.target.value })}
                        className="w-full rounded-md bg-[#0E1117] border border-[#262D3B] px-2.5 py-1.5 text-xs font-mono text-white focus:border-orange-500 focus:outline-none"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#8B95A7]">Growth / Delta</span>
                      <input
                        type="text"
                        value={config.metricDelta}
                        onChange={(e) => updateConfig({ metricDelta: e.target.value })}
                        className="w-full rounded-md bg-[#0E1117] border border-[#262D3B] px-2.5 py-1.5 text-xs font-mono text-white focus:border-orange-500 focus:outline-none"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#8B95A7]">Button / Query</span>
                      <input
                        type="text"
                        value={config.ctaText}
                        onChange={(e) => updateConfig({ ctaText: e.target.value })}
                        className="w-full rounded-md bg-[#0E1117] border border-[#262D3B] px-2.5 py-1.5 text-xs text-white focus:border-orange-500 focus:outline-none"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#8B95A7]">Label / Brand</span>
                      <input
                        type="text"
                        value={config.tagText}
                        onChange={(e) => updateConfig({ tagText: e.target.value })}
                        className="w-full rounded-md bg-[#0E1117] border border-[#262D3B] px-2.5 py-1.5 text-xs text-white focus:border-orange-500 focus:outline-none"
                      />
                    </label>
                  </div>
                </div>

                <div className="border-t border-[#242A36] pt-4 space-y-3">
                  <div className="text-xs font-semibold text-[#C8D0DC]">Card Theme &amp; Accent</div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => updateConfig({ theme: t.id })}
                        className={`p-1.5 rounded-md border flex flex-col items-center gap-1 cursor-pointer ${
                          config.theme === t.id ? 'border-orange-500 bg-orange-500/10' : 'border-[#242A36] bg-[#191D26]'
                        }`}
                      >
                        <span className="w-full h-5 rounded-sm border border-white/15" style={{ backgroundColor: t.swatch }} />
                        <span className="text-[10px] text-[#C8D0DC]">{t.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {MOTION_ACCENTS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        title={a.label}
                        onClick={() => updateConfig({ accentColor: a.id })}
                        className={`h-7 rounded-md border-2 transition-transform cursor-pointer ${
                          config.accentColor === a.id ? 'border-white scale-105' : 'border-transparent opacity-80 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: a.id }}
                      />
                    ))}
                  </div>
                </div>
              </>
            ) : null}

            {activeTab === 'stage' ? (
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-1.5">
                  {MOTION_SCREEN_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        updateConfig({
                          screenPreset: p.id,
                          ...(p.id !== 'custom' ? { width: p.width, height: p.height } : {}),
                        })
                      }
                      className={`text-left px-2.5 py-2 rounded-md border cursor-pointer ${
                        config.screenPreset === p.id
                          ? 'bg-orange-500/15 border-orange-500 text-orange-100'
                          : 'bg-[#191D26] border-[#242A36] text-[#C8D0DC] hover:bg-[#222836]'
                      }`}
                    >
                      <div className="flex justify-between text-xs font-medium">
                        <span>{p.label}</span>
                        <span className="text-[11px] font-mono text-[#8B95A7]">{p.aspect}</span>
                      </div>
                      <div className="text-[11px] font-mono text-[#7D8799] mt-0.5">
                        {p.id === 'custom' ? 'Manual px' : `${p.width}×${p.height}`}
                      </div>
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    min={320}
                    max={2560}
                    value={config.width}
                    onChange={(e) => updateConfig({ screenPreset: 'custom', width: Math.max(320, Math.min(2560, Number(e.target.value) || 1280)) })}
                    className="rounded-md bg-[#191D26] border border-[#262D3B] px-2.5 py-1.5 text-xs font-mono text-white"
                  />
                  <input
                    type="number"
                    min={320}
                    max={2560}
                    value={config.height}
                    onChange={(e) => updateConfig({ screenPreset: 'custom', height: Math.max(320, Math.min(2560, Number(e.target.value) || 720)) })}
                    className="rounded-md bg-[#191D26] border border-[#262D3B] px-2.5 py-1.5 text-xs font-mono text-white"
                  />
                </div>
                <div className="border-t border-[#242A36] pt-4 space-y-3">
                  <div className="text-xs font-semibold text-[#C8D0DC]">Backdrop</div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {BACKDROPS.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => updateConfig({ backdrop: b.id })}
                        className={`p-1 rounded-md border flex flex-col items-center gap-1 cursor-pointer ${
                          config.backdrop === b.id ? 'border-orange-500 bg-orange-500/10' : 'border-[#242A36] bg-[#191D26]'
                        }`}
                      >
                        <span className="w-full h-6 rounded-sm border border-white/10" style={{ background: b.swatch }} />
                        <span className="text-[10px] text-[#C8D0DC]">{b.label}</span>
                      </button>
                    ))}
                  </div>
                  <RangeRow label="Scene scale" value={config.scale} min={0.65} max={1.25} step={0.05} display={`${Math.round(config.scale * 100)}%`} onChange={(v) => updateConfig({ scale: v })} />
                  <RangeRow label="Corner radius" value={config.cornerRadius} min={0} max={44} step={2} display={`${config.cornerRadius} px`} onChange={(v) => updateConfig({ cornerRadius: v })} />
                  <label className="flex items-center justify-between text-xs cursor-pointer py-1">
                    <span className="text-[#D6DCE6]">Show safe-zone guides</span>
                    <input type="checkbox" checked={config.showSafeZones} onChange={(e) => updateConfig({ showSafeZones: e.target.checked })} className="accent-orange-500" />
                  </label>
                </div>
              </div>
            ) : null}

            {activeTab === 'motion' ? (
              <div className="space-y-5">
                <RangeRow label="Duration" value={config.duration} min={2.5} max={10} step={0.1} display={`${config.duration.toFixed(1)}s`} onChange={(v) => updateConfig({ duration: v })} />
                <div>
                  <div className="text-xs text-[#B8C1D1] mb-1.5">Easing physics</div>
                  <div className="grid grid-cols-4 gap-1 p-1 bg-[#101319] rounded-md border border-[#242A36]">
                    {(['spring', 'bouncy', 'smooth', 'linear'] as MotionEasingId[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => updateConfig({ easing: m })}
                        className={`py-1.5 text-xs rounded capitalize cursor-pointer ${
                          config.easing === m ? 'bg-[#252C3B] text-white font-medium' : 'text-[#8B95A7] hover:text-white'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#B8C1D1] mb-1.5">Motion energy</div>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-[#101319] rounded-md border border-[#242A36]">
                    {([
                      { id: 0.6 as const, label: 'Subtle' },
                      { id: 1 as const, label: 'Balanced' },
                      { id: 1.3 as const, label: 'Punchy' },
                    ]).map((e) => (
                      <button
                        key={e.id}
                        type="button"
                        onClick={() => updateConfig({ energy: e.id })}
                        className={`py-1.5 text-xs rounded cursor-pointer ${
                          config.energy === e.id ? 'bg-[#252C3B] text-white font-medium' : 'text-[#8B95A7] hover:text-white'
                        }`}
                      >
                        {e.label}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="flex items-center justify-between text-xs cursor-pointer py-1">
                  <span className="text-[#D6DCE6]">Subtle ambient particles</span>
                  <input type="checkbox" checked={config.showAmbientParticles} onChange={(e) => updateConfig({ showAmbientParticles: e.target.checked })} className="accent-orange-500" />
                </label>
              </div>
            ) : null}

            {activeTab === 'audio' ? (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs mb-2">
                    <span className="font-semibold text-[#C8D0DC]">Motion SFX Palette</span>
                    <span className="font-mono text-[#8B95A7]">{cues.length} cues</span>
                  </div>
                  {SOUND_PALETTES.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        updateConfig({ soundPalette: p.id });
                        if (p.id !== 'silent') playMotionSfxCue('pop', { ...config, soundPalette: p.id });
                      }}
                      className={`w-full text-left px-3 py-2 rounded-md border flex items-center justify-between cursor-pointer ${
                        config.soundPalette === p.id
                          ? 'bg-orange-500/15 border-orange-500 text-orange-100'
                          : 'bg-[#191D26] border-[#242A36] text-[#C8D0DC] hover:bg-[#222836]'
                      }`}
                    >
                      <span className="text-xs font-medium">{p.label}</span>
                      <span className="text-[11px] text-[#8B95A7]">{p.desc}</span>
                    </button>
                  ))}
                </div>

                <div className="border-t border-[#242A36] pt-4 space-y-2">
                  <div className="text-xs font-semibold text-[#C8D0DC]">Audition Motion SFX</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['whoosh', 'pop', 'click', 'toggle', 'impact', 'chime'] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        disabled={config.soundPalette === 'silent'}
                        onClick={() => playMotionSfxCue(k, config)}
                        className="py-1.5 rounded-md bg-[#191D26] hover:bg-[#242B3A] disabled:opacity-40 border border-[#242A36] text-xs text-[#D6DCE6] capitalize cursor-pointer"
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-[#242A36] pt-4 space-y-3">
                  <RangeRow label="Master volume" value={config.masterVolume} min={0} max={1} step={0.02} display={`${Math.round(config.masterVolume * 100)}%`} onChange={(v) => updateConfig({ masterVolume: v })} />
                  <RangeRow label="Whoosh / Swoosh" value={config.whooshVolume} min={0} max={1} step={0.02} display={`${Math.round(config.whooshVolume * 100)}%`} onChange={(v) => updateConfig({ whooshVolume: v })} />
                  <RangeRow label="UI clicks & pops" value={config.uiClickVolume} min={0} max={1} step={0.02} display={`${Math.round(config.uiClickVolume * 100)}%`} onChange={(v) => updateConfig({ uiClickVolume: v })} />
                  <RangeRow label="Impacts & chimes" value={config.chimeVolume} min={0} max={1} step={0.02} display={`${Math.round(config.chimeVolume * 100)}%`} onChange={(v) => updateConfig({ chimeVolume: v })} />
                </div>

                <button
                  type="button"
                  onClick={handleDownloadWav}
                  className="w-full py-2.5 rounded-md bg-[#191D26] hover:bg-[#232938] border border-[#2A3242] text-xs font-semibold text-orange-300 cursor-pointer"
                >
                  Download Synced SFX (.WAV)
                </button>
              </div>
            ) : null}

            {activeTab === 'cpu' ? (
              <div className="space-y-5">
                <div className="p-3.5 rounded-md bg-[#101319] border border-[#242A36] space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#D6DCE6]">Live Frame Budget</span>
                    <span className={cpuLabel === 'Low CPU' ? 'text-emerald-400' : cpuLabel === 'Balanced CPU' ? 'text-amber-400' : 'text-rose-400'}>{cpuLabel}</span>
                  </div>
                  <div className="flex justify-between text-[11px] font-mono tabular-nums text-[#8B95A7]">
                    <span>Draw: {avgFrameMs.toFixed(1)} ms</span>
                    <span>Target: {budgetMs.toFixed(1)} ms ({config.fps} fps)</span>
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[#8B95A7]">
                    Est. size: {estMb.toFixed(1)} MB
                  </div>
                </div>
                <div className="space-y-1.5">
                  <button type="button" onClick={() => updateConfig({ fps: 24, previewScale: 0.5, shadowQuality: 'off', videoBitrateMbps: 2.5 })} className="w-full text-left px-3 py-2 rounded-md bg-[#191D26] border border-[#242A36] hover:bg-[#222836] cursor-pointer">
                    <div className="text-xs font-semibold text-white">Eco Draft</div>
                    <div className="text-[11px] font-mono text-[#8B95A7]">0.5× · 24 fps · Shadow off</div>
                  </button>
                  <button type="button" onClick={() => updateConfig({ fps: 30, previewScale: 0.75, shadowQuality: 'fast', videoBitrateMbps: 5 })} className="w-full text-left px-3 py-2 rounded-md bg-[#191D26] border border-[#242A36] hover:bg-[#222836] cursor-pointer">
                    <div className="text-xs font-semibold text-white">Balanced</div>
                    <div className="text-[11px] font-mono text-[#8B95A7]">0.75× · 30 fps · Fast shadow</div>
                  </button>
                  <button type="button" onClick={() => updateConfig({ fps: 60, previewScale: 1, shadowQuality: 'high', videoBitrateMbps: 10 })} className="w-full text-left px-3 py-2 rounded-md bg-[#191D26] border border-[#242A36] hover:bg-[#222836] cursor-pointer">
                    <div className="text-xs font-semibold text-white">Studio Pro</div>
                    <div className="text-[11px] font-mono text-[#8B95A7]">1.0× · 60 fps · High shadow</div>
                  </button>
                </div>
                <div>
                  <div className="text-xs text-[#B8C1D1] mb-1.5">Shadow quality</div>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-[#101319] rounded-md border border-[#242A36]">
                    {(['off', 'fast', 'high'] as MotionShadowQuality[]).map((s) => (
                      <button key={s} type="button" onClick={() => updateConfig({ shadowQuality: s })} className={`py-1.5 text-xs capitalize rounded cursor-pointer ${config.shadowQuality === s ? 'bg-[#252C3B] text-white' : 'text-[#8B95A7]'}`}>
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span className="text-[#D6DCE6]">Cache static backdrop</span>
                  <input type="checkbox" checked={config.cacheBackdrop} onChange={(e) => updateConfig({ cacheBackdrop: e.target.checked })} className="accent-orange-500" />
                </label>
              </div>
            ) : null}
          </div>
        </aside>

        {/* Live Stage + Timeline */}
        <main className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#0C0E12]">
          <div className="shrink-0 px-5 py-2.5 border-b border-[#1A1F29] flex flex-wrap items-center justify-between gap-2 text-xs text-[#8B95A7] font-mono tabular-nums">
            <div className="flex items-center gap-2">
              <span>{config.width}×{config.height}</span>
              <span aria-hidden="true">·</span>
              <span>{config.fps} fps</span>
              <span aria-hidden="true">·</span>
              <span>{config.duration.toFixed(1)}s</span>
              <span aria-hidden="true">·</span>
              <span>{cues.length} SFX cues</span>
            </div>
            <div className="flex items-center gap-2">
              <span>{avgFrameMs.toFixed(1)} ms/f</span>
              <span aria-hidden="true">·</span>
              <span className={cpuLabel === 'Low CPU' ? 'text-emerald-400' : cpuLabel === 'Balanced CPU' ? 'text-amber-400' : 'text-rose-400'}>{cpuLabel}</span>
            </div>
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center p-4 lg:p-8 overflow-hidden">
            <canvas
              ref={canvasRef}
              onClick={handleTogglePlay}
              className="max-w-full max-h-full w-auto h-auto rounded-md shadow-2xl border border-[#242A36] cursor-pointer"
              style={{ aspectRatio: `${config.width} / ${config.height}` }}
            />
          </div>

          {/* Cue-locked Timeline Bar */}
          <div className="shrink-0 bg-[#13161C] border-t border-[#242A36] px-4 py-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => handleSeek(0)} className="w-8 h-8 rounded-md flex items-center justify-center text-[#9BA5B7] hover:text-white hover:bg-[#202633] cursor-pointer">
                  <SkipBack className="w-4 h-4" />
                </button>
                <button type="button" onClick={handleTogglePlay} className="w-9 h-9 rounded-md flex items-center justify-center bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white cursor-pointer">
                  {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                </button>
                <button type="button" onClick={() => handleSeek(config.duration)} className="w-8 h-8 rounded-md flex items-center justify-center text-[#9BA5B7] hover:text-white hover:bg-[#202633] cursor-pointer">
                  <SkipForward className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => setLoop((l) => !l)} className={`w-8 h-8 rounded-md flex items-center justify-center cursor-pointer ${loop ? 'text-orange-400 bg-orange-500/15' : 'text-[#8B95A7] hover:bg-[#202633]'}`}>
                  <Repeat className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="text-xs font-mono tabular-nums text-[#8B95A7]">
                <span className="text-white font-medium">{currentTime.toFixed(2)}s</span> / {config.duration.toFixed(2)}s
              </div>
            </div>

            <div
              ref={trackRef}
              onPointerDown={(e) => {
                draggingRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                seekFromClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (draggingRef.current) seekFromClientX(e.clientX);
              }}
              onPointerUp={() => {
                draggingRef.current = false;
              }}
              className="relative h-12 w-full rounded-md bg-[#0E1117] border border-[#242A36] overflow-hidden cursor-ew-resize select-none"
            >
              <div className="absolute inset-0 flex items-center gap-[2px] px-1">
                {synthesizedAudio.peaks.map((pk, idx) => {
                  const pct = (idx / Math.max(1, synthesizedAudio.peaks.length - 1)) * 100;
                  return (
                    <div
                      key={idx}
                      className="flex-1 rounded-full"
                      style={{
                        height: `${Math.max(8, Math.round(pk * 86))}%`,
                        backgroundColor: pct <= progressPct ? 'rgba(249, 115, 22, 0.8)' : 'rgba(139, 149, 167, 0.25)',
                      }}
                    />
                  );
                })}
              </div>
              {/* SFX Cue markers */}
              {cues.map((c, idx) => (
                <div
                  key={idx}
                  title={`${c.kind} @ ${c.time.toFixed(2)}s`}
                  className="absolute top-0 bottom-0 w-px bg-white/25 pointer-events-none"
                  style={{ left: `${(c.time / config.duration) * 100}%` }}
                />
              ))}
              <div className="absolute top-0 bottom-0 w-0.5 bg-orange-300 pointer-events-none" style={{ left: `${progressPct}%` }} />
            </div>
          </div>
        </main>
      </div>

      {/* Export Modal */}
      {exportOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-lg bg-[#13161C] border border-[#2A3242] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#242A36]">
              <h2 className="text-base font-semibold text-white">Export Motion Graphics Video</h2>
              <button type="button" onClick={() => (exporting ? abortRef.current?.abort() : setExportOpen(false))} className="w-8 h-8 rounded-md flex items-center justify-center text-[#8B95A7] hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs font-mono tabular-nums border-b border-[#242A36] pb-3">
                <div className="flex justify-between"><span className="text-[#8B95A7]">Resolution</span><span>{config.width}×{config.height}</span></div>
                <div className="flex justify-between"><span className="text-[#8B95A7]">Frame rate</span><span>{config.fps} fps</span></div>
                <div className="flex justify-between"><span className="text-[#8B95A7]">Duration</span><span>{config.duration.toFixed(1)}s</span></div>
                <div className="flex justify-between"><span className="text-[#8B95A7]">Est. size</span><span>~{estMb.toFixed(1)} MB</span></div>
              </div>
              {exportError ? <div className="p-3 rounded-md bg-rose-500/10 text-xs text-rose-200">{exportError}</div> : null}
              {exporting && exportProgress ? (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span>Rendering animation &amp; SFX...</span>
                    <span className="font-mono text-orange-400">{Math.round(exportProgress.progress * 100)}%</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#1F2531] overflow-hidden">
                    <div className="h-full bg-orange-500 transition-all" style={{ width: `${Math.max(2, exportProgress.progress * 100)}%` }} />
                  </div>
                </div>
              ) : null}
              {exportResult && !exporting ? (
                <div className="space-y-2">
                  <video src={exportResult.url} controls className="w-full max-h-60 rounded-md bg-black" />
                  <div className="text-xs font-mono text-[#8B95A7] flex justify-between">
                    <span className="truncate">{exportResult.filename}</span>
                    <span>{(exportResult.sizeBytes / (1024 * 1024)).toFixed(2)} MB</span>
                  </div>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-3 pt-1">
                <button type="button" onClick={handleDownloadWav} className="px-3.5 py-2.5 rounded-md bg-[#191D26] border border-[#2A3242] text-xs font-medium text-[#D6DCE6] inline-flex items-center gap-2 cursor-pointer">
                  <Music className="w-3.5 h-3.5 text-orange-400" />
                  SFX .WAV only
                </button>
                {exporting ? (
                  <button type="button" onClick={() => abortRef.current?.abort()} className="px-4 py-2.5 rounded-md bg-rose-600 text-white text-xs font-semibold cursor-pointer">Cancel</button>
                ) : exportResult ? (
                  <a href={exportResult.url} download={exportResult.filename} className="px-4 py-2.5 rounded-md bg-gradient-to-r from-red-500 to-orange-500 text-white text-xs font-semibold inline-flex items-center gap-2">
                    <Download className="w-3.5 h-3.5" />
                    Download .{exportResult.extension.toUpperCase()}
                  </a>
                ) : (
                  <button type="button" onClick={handleStartExport} className="px-5 py-2.5 rounded-md bg-gradient-to-r from-red-500 to-orange-500 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
                    <Film className="w-3.5 h-3.5" />
                    Render &amp; Export
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div role="status" className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-md bg-[#1D2432] border border-[#323E54] text-xs font-medium text-white shadow-xl">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
