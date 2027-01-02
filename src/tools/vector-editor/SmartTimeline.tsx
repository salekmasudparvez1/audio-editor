import {
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Flag,
  Ghost,
  Lock,
  Pause,
  Play,
  Plus,
  Repeat,
  SkipBack,
  SkipForward,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { memo, useMemo, useRef, useState } from 'react';
import type { VectorProject } from './types.ts';

interface SmartTimelineProps {
  project: VectorProject;
  currentTime: number;
  isPlaying: boolean;
  loop: boolean;
  playbackSpeed: number;
  autoKey: boolean;
  onionSkin: boolean;
  selectedLayerId: string | null;
  waveformPeaks: number[];
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onToggleLoop: () => void;
  onPlaybackSpeedChange: (speed: number) => void;
  onToggleAutoKey: () => void;
  onToggleOnionSkin: () => void;
  onSelectLayer: (id: string) => void;
  onAddKeyframe: () => void;
  onMoveKeyframe: (layerId: string, kfId: string, nextTime: number, pushHistory?: boolean) => void;
  onBeforeKeyframeDrag: () => void;
  onAddBeatMarker: () => void;
  onRemoveBeatMarker: (timeSec: number) => void;
  onDeleteKeyframe: (layerId: string, kfId: string) => void;
}

const SPEED_OPTIONS = [0.5, 1, 1.5, 2];

export const SmartTimeline = memo(function SmartTimeline({
  project,
  currentTime,
  isPlaying,
  loop,
  playbackSpeed,
  autoKey,
  onionSkin,
  selectedLayerId,
  waveformPeaks,
  onTogglePlay,
  onSeek,
  onToggleLoop,
  onPlaybackSpeedChange,
  onToggleAutoKey,
  onToggleOnionSkin,
  onSelectLayer,
  onAddKeyframe,
  onMoveKeyframe,
  onBeforeKeyframeDrag,
  onAddBeatMarker,
  onRemoveBeatMarker,
  onDeleteKeyframe,
}: SmartTimelineProps) {
  const [zoom, setZoom] = useState(1);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingPlayheadRef = useRef(false);
  const draggingKfRef = useRef<{ layerId: string; kfId: string } | null>(null);

  const timeFromClientX = (clientX: number): number => {
    const el = trackRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    let t = Math.max(0, Math.min(project.duration, ((clientX - rect.left) / Math.max(1, rect.width)) * project.duration));
    if (project.snapToBeats && project.beatMarkers.length > 0) {
      for (const bm of project.beatMarkers) {
        if (Math.abs(t - bm) < 0.08) {
          t = bm;
          break;
        }
      }
    }
    return Number(t.toFixed(2));
  };

  const pct = (t: number) => `${Math.max(0, Math.min(100, (t / Math.max(0.1, project.duration)) * 100))}%`;

  const frameStep = 1 / Math.max(12, project.fps);

  const rulerTicks = useMemo(() => {
    const dur = Math.max(0.5, project.duration);
    const step = dur <= 3 ? 0.5 : dur <= 7 ? 1 : 2;
    const ticks: Array<{ t: number; major: boolean }> = [];
    for (let t = 0; t <= dur + 0.001; t += step / 2) {
      const rounded = Number(t.toFixed(2));
      if (rounded > dur + 0.001) break;
      const isMajor = Math.abs(rounded % step) < 0.01 || Math.abs((rounded % step) - step) < 0.01;
      ticks.push({ t: rounded, major: isMajor });
    }
    return ticks;
  }, [project.duration]);

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(playbackSpeed);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    onPlaybackSpeedChange(next);
  };

  return (
    <div className="shrink-0 bg-[#13151B] border-t border-[#232732] flex flex-col">
      {/* Transport Row */}
      <div className="px-3 sm:px-4 py-2 border-b border-[#1E222C] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={() => onSeek(0)}
            aria-label="Jump to start"
            title="Start (R)"
            className="w-8 h-8 rounded-md flex items-center justify-center text-[#9CA3B0] hover:text-white hover:bg-[#202430] cursor-pointer"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSeek(Math.max(0, Number((currentTime - frameStep).toFixed(3))))}
            aria-label="Previous frame"
            title="Previous frame (,)"
            className="hidden sm:flex w-7 h-8 rounded-md items-center justify-center text-[#9CA3B0] hover:text-white hover:bg-[#202430] cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            title="Play / Pause (Space)"
            className="w-9 h-9 rounded-md flex items-center justify-center bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white cursor-pointer"
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={() => onSeek(Math.min(project.duration, Number((currentTime + frameStep).toFixed(3))))}
            aria-label="Next frame"
            title="Next frame (.)"
            className="hidden sm:flex w-7 h-8 rounded-md items-center justify-center text-[#9CA3B0] hover:text-white hover:bg-[#202430] cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSeek(project.duration)}
            aria-label="Jump to end"
            title="End"
            className="w-8 h-8 rounded-md flex items-center justify-center text-[#9CA3B0] hover:text-white hover:bg-[#202430] cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleLoop}
            title="Toggle loop"
            className={`w-8 h-8 rounded-md flex items-center justify-center cursor-pointer ${
              loop ? 'text-orange-400 bg-orange-500/15' : 'text-[#8B95A7] hover:bg-[#202430]'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={cycleSpeed}
            title="Cycle playback speed"
            className="px-2 h-7 rounded-md bg-[#1B1F29] hover:bg-[#262B38] border border-[#2A303E] text-[10px] font-mono tabular-nums text-[#E6E9EF] cursor-pointer"
          >
            {playbackSpeed}×
          </button>
          <span className="ml-1.5 text-xs font-mono tabular-nums text-[#9CA3B0]">
            <span className="text-white font-semibold">{currentTime.toFixed(2)}s</span>
            <span className="hidden sm:inline"> / {project.duration.toFixed(1)}s</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleAutoKey}
            title={autoKey ? 'Auto-Key ON — edits record pose keyframes automatically' : 'Auto-Key OFF — edits update base shape'}
            className={`px-2 h-8 rounded-md border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
              autoKey
                ? 'bg-orange-500/20 border-orange-500/50 text-orange-200'
                : 'bg-[#1C202B] border-[#2C3140] text-[#8B95A7] hover:text-white'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${autoKey ? 'bg-orange-400' : 'bg-[#5A6272]'}`} />
            <span className="hidden sm:inline">Auto-Key</span>
            <span className="sm:hidden">Key</span>
          </button>
          <button
            type="button"
            onClick={onToggleOnionSkin}
            title={onionSkin ? 'Onion Skin ON — showing previous & next poses' : 'Onion Skin OFF — click to preview ghost frames'}
            className={`px-2 h-8 rounded-md border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
              onionSkin
                ? 'bg-sky-500/20 border-sky-500/50 text-sky-200'
                : 'bg-[#1C202B] border-[#2C3140] text-[#8B95A7] hover:text-white'
            }`}
          >
            <Ghost className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Onion</span>
          </button>
          <button
            type="button"
            onClick={onAddKeyframe}
            disabled={!selectedLayerId}
            className="px-2.5 h-8 rounded-md bg-[#1C202B] hover:bg-[#262B39] disabled:opacity-40 border border-[#2C3140] text-[11px] font-medium text-[#E6E9EF] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3 h-3 text-orange-400" />
            <span className="hidden sm:inline">Keyframe</span>
            <span className="sm:hidden">KF</span>
          </button>
          <button
            type="button"
            onClick={onAddBeatMarker}
            title="Drop beat marker at playhead"
            className="px-2.5 h-8 rounded-md bg-[#1C202B] hover:bg-[#262B39] border border-[#2C3140] text-[11px] font-medium text-[#E6E9EF] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Flag className="w-3 h-3 text-amber-300" />
            <span className="hidden sm:inline">Beat</span>
          </button>
          <div className="hidden sm:flex items-center gap-0.5 pl-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
              aria-label="Zoom out timeline"
              className="w-7 h-7 rounded flex items-center justify-center text-[#8B95A7] hover:text-white cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] font-mono text-[#7D8594] w-8 text-center">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
              aria-label="Zoom in timeline"
              className="w-7 h-7 rounded flex items-center justify-center text-[#8B95A7] hover:text-white cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Multi-layer Track Area */}
      <div className="flex max-h-36 sm:max-h-40 overflow-y-auto studio-scroll">
        {/* Layer labels column */}
        <div className="w-24 sm:w-40 shrink-0 bg-[#101217] border-r border-[#232732] flex flex-col">
          <div className="h-5 px-2.5 border-b border-[#1E222C] text-[9px] font-mono uppercase tracking-wider text-[#6D7584] flex items-center">
            Timecode
          </div>
          <div className="h-6 px-2.5 border-b border-[#1E222C] text-[10px] font-mono text-[#7D8594] flex items-center">
            SFX / Beats
          </div>
          {project.layers.map((layer) => (
            <button
              key={layer.id}
              type="button"
              onClick={() => onSelectLayer(layer.id)}
              className={`h-7 px-2.5 text-left text-[11px] flex items-center justify-between gap-1 border-b border-[#1A1E27] cursor-pointer transition-colors ${
                selectedLayerId === layer.id
                  ? 'bg-orange-500/15 text-orange-200 font-medium'
                  : 'text-[#A3AAB8] hover:bg-[#191C24]'
              }`}
            >
              <span className="truncate">{layer.name}</span>
              <span className="flex items-center gap-0.5 shrink-0">
                {layer.hidden ? <EyeOff className="w-2.5 h-2.5 text-rose-400" /> : null}
                {layer.locked ? <Lock className="w-2.5 h-2.5 text-amber-400" /> : null}
              </span>
            </button>
          ))}
        </div>

        {/* Scrollable zoomed timeline tracks */}
        <div className="flex-1 overflow-x-auto studio-scroll">
          <div
            ref={trackRef}
            className="relative select-none touch-none"
            style={{ width: `${zoom * 100}%`, minWidth: '100%' }}
            onPointerDown={(e) => {
              if (e.button !== 0) {
                e.preventDefault();
                return;
              }
              draggingPlayheadRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              onSeek(timeFromClientX(e.clientX));
            }}
            onPointerMove={(e) => {
              if (draggingKfRef.current) {
                const t = timeFromClientX(e.clientX);
                onMoveKeyframe(draggingKfRef.current.layerId, draggingKfRef.current.kfId, t, false);
                onSeek(t);
                return;
              }
              if (draggingPlayheadRef.current) {
                onSeek(timeFromClientX(e.clientX));
              }
            }}
            onPointerUp={() => {
              draggingPlayheadRef.current = false;
              draggingKfRef.current = null;
            }}
            onPointerCancel={() => {
              draggingPlayheadRef.current = false;
              draggingKfRef.current = null;
            }}
          >
            {/* Time Ruler */}
            <div className="relative h-5 border-b border-[#1E222C] bg-[#0B0D12] overflow-hidden">
              {rulerTicks.map((tick) => (
                <div
                  key={tick.t}
                  className="absolute bottom-0 flex flex-col items-start pointer-events-none"
                  style={{ left: pct(tick.t) }}
                >
                  {tick.major ? (
                    <span className="text-[9px] font-mono tabular-nums text-[#7D8594] pl-0.5 leading-none mb-0.5">
                      {tick.t}s
                    </span>
                  ) : null}
                  <span
                    className={`w-px ${tick.major ? 'h-2 bg-[#4A5264]' : 'h-1 bg-[#2A303E]'}`}
                  />
                </div>
              ))}
            </div>

            {/* Beat + SFX Waveform Strip */}
            <div className="relative h-6 border-b border-[#1E222C] bg-[#0D0F14] flex items-center gap-[1px] px-1">
              {waveformPeaks.map((pk, idx) => (
                <div
                  key={idx}
                  className="flex-1 rounded-full"
                  style={{
                    height: `${Math.max(10, Math.round(pk * 85))}%`,
                    backgroundColor: 'rgba(249, 115, 22, 0.35)',
                  }}
                />
              ))}
              {project.beatMarkers.map((bm, i) => (
                <button
                  key={`${bm}_${i}`}
                  type="button"
                  title={`Beat @ ${bm.toFixed(2)}s (click to remove)`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveBeatMarker(bm);
                  }}
                  className="absolute top-0 bottom-0 w-1 -ml-0.5 bg-amber-300/90 hover:bg-rose-400 cursor-pointer"
                  style={{ left: pct(bm) }}
                />
              ))}
              {project.sfxTriggers
                .filter((s) => !s.muted && s.time <= project.duration)
                .map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    title={`SFX: ${s.kind} @ ${s.time.toFixed(2)}s (click to seek)`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSeek(s.time);
                    }}
                    className="absolute bottom-0.5 -translate-x-1/2 w-2 h-2 rounded-full bg-orange-400 hover:bg-white cursor-pointer"
                    style={{ left: pct(s.time) }}
                  />
                ))}
            </div>

            {/* Per-layer Keyframe Rows */}
            {project.layers.map((layer) => {
              let minT = Infinity;
              let maxT = -Infinity;
              for (const k of layer.keyframes) {
                const ct = Math.max(0, Math.min(project.duration, k.time));
                if (ct < minT) minT = ct;
                if (ct > maxT) maxT = ct;
              }
              const hasSpan = layer.keyframes.length >= 2 && maxT > minT;
              const spanLeft = hasSpan ? (minT / Math.max(0.1, project.duration)) * 100 : 0;
              const spanWidth = hasSpan ? ((maxT - minT) / Math.max(0.1, project.duration)) * 100 : 0;
              return (
                <div
                  key={layer.id}
                  className={`relative h-7 border-b border-[#1A1E27] ${
                    selectedLayerId === layer.id ? 'bg-[#191D27]' : 'bg-[#12141A]'
                  }`}
                >
                  {hasSpan ? (
                    <div
                      className="absolute top-2 bottom-2 rounded-full bg-orange-500/20 border border-orange-500/35 pointer-events-none"
                      style={{
                        left: `${spanLeft}%`,
                        width: `${spanWidth}%`,
                      }}
                    />
                  ) : null}

                  {/* Draggable Diamond Keyframe Markers */}
                  {layer.keyframes.map((kf) => (
                    <button
                      key={kf.id}
                      type="button"
                      title={`Keyframe @ ${kf.time.toFixed(2)}s (${kf.easing}) — drag to retime, double-click to remove`}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.stopPropagation();
                        onBeforeKeyframeDrag();
                        onSelectLayer(layer.id);
                        onSeek(kf.time);
                        draggingKfRef.current = { layerId: layer.id, kfId: kf.id };
                        trackRef.current?.setPointerCapture(e.pointerId);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        onDeleteKeyframe(layer.id, kf.id);
                      }}
                      className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rotate-45 border cursor-ew-resize transition-transform hover:scale-125 ${
                        Math.abs(kf.time - currentTime) < 0.08
                          ? 'bg-orange-300 border-white'
                          : 'bg-orange-500 border-[#0E0F12]'
                      }`}
                      style={{ left: pct(kf.time) }}
                    />
                  ))}
                </div>
              );
            })}

            {/* Playhead */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-orange-300 pointer-events-none z-10"
              style={{ left: pct(currentTime) }}
            >
              <div className="w-2.5 h-2.5 -ml-1 rounded-b-sm bg-orange-400" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
