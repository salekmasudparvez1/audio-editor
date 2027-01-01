import {
  Flag,
  Pause,
  Play,
  Plus,
  Repeat,
  SkipBack,
  SkipForward,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { VectorProject } from './types.ts';

interface SmartTimelineProps {
  project: VectorProject;
  currentTime: number;
  isPlaying: boolean;
  loop: boolean;
  selectedLayerId: string | null;
  waveformPeaks: number[];
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onToggleLoop: () => void;
  onSelectLayer: (id: string) => void;
  onAddKeyframe: () => void;
  onAddBeatMarker: () => void;
  onRemoveBeatMarker: (timeSec: number) => void;
  onDeleteKeyframe: (layerId: string, kfId: string) => void;
}

export function SmartTimeline({
  project,
  currentTime,
  isPlaying,
  loop,
  selectedLayerId,
  waveformPeaks,
  onTogglePlay,
  onSeek,
  onToggleLoop,
  onSelectLayer,
  onAddKeyframe,
  onAddBeatMarker,
  onRemoveBeatMarker,
  onDeleteKeyframe,
}: SmartTimelineProps) {
  const [zoom, setZoom] = useState(1);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const seekFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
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
    onSeek(Number(t.toFixed(2)));
  };

  const pct = (t: number) => `${Math.max(0, Math.min(100, (t / Math.max(0.1, project.duration)) * 100))}%`;

  return (
    <div className="shrink-0 bg-[#13151B] border-t border-[#232732] flex flex-col">
      {/* Transport Row */}
      <div className="px-3 sm:px-4 py-2 border-b border-[#1E222C] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={() => onSeek(0)}
            aria-label="Jump to start"
            className="w-8 h-8 rounded-md flex items-center justify-center text-[#9CA3B0] hover:text-white hover:bg-[#202430] cursor-pointer"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-9 h-9 rounded-md flex items-center justify-center bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white cursor-pointer"
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={() => onSeek(project.duration)}
            aria-label="Jump to end"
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
          <span className="ml-2 text-xs font-mono tabular-nums text-[#9CA3B0]">
            <span className="text-white font-semibold">{currentTime.toFixed(2)}s</span> / {project.duration.toFixed(1)}s
          </span>
        </div>

        <div className="flex items-center gap-1.5">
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
          <div className="hidden sm:flex items-center gap-1 pl-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
              aria-label="Zoom out timeline"
              className="w-7 h-7 rounded flex items-center justify-center text-[#8B95A7] hover:text-white cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
              aria-label="Zoom in timeline"
              className="w-7 h-7 rounded flex items-center justify-center text-[#8B95A7] hover:text-white cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Multi-layer Track Area */}
      <div className="flex max-h-32 sm:max-h-36 overflow-y-auto studio-scroll">
        {/* Layer labels column */}
        <div className="w-24 sm:w-36 shrink-0 bg-[#101217] border-r border-[#232732] flex flex-col">
          <div className="h-6 px-2.5 border-b border-[#1E222C] text-[10px] font-mono text-[#7D8594] flex items-center">
            Audio / Beats
          </div>
          {project.layers.map((layer) => (
            <button
              key={layer.id}
              type="button"
              onClick={() => onSelectLayer(layer.id)}
              className={`h-7 px-2.5 text-left text-[11px] truncate border-b border-[#1A1E27] cursor-pointer transition-colors ${
                selectedLayerId === layer.id ? 'bg-orange-500/15 text-orange-200 font-medium' : 'text-[#A3AAB8] hover:bg-[#191C24]'
              }`}
            >
              {layer.name}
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
          >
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
                  <span
                    key={s.id}
                    title={`SFX: ${s.kind} @ ${s.time.toFixed(2)}s`}
                    className="absolute bottom-0.5 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-orange-400 pointer-events-none"
                    style={{ left: pct(s.time) }}
                  />
                ))}
            </div>

            {/* Per-layer Keyframe Rows */}
            {project.layers.map((layer) => {
              const sortedTimes = layer.keyframes.map((k) => Math.max(0, Math.min(project.duration, k.time))).sort((a, b) => a - b);
              const spanLeft = sortedTimes.length >= 2 ? (sortedTimes[0] / Math.max(0.1, project.duration)) * 100 : 0;
              const spanWidth = sortedTimes.length >= 2 ? ((sortedTimes[sortedTimes.length - 1] - sortedTimes[0]) / Math.max(0.1, project.duration)) * 100 : 0;
              return (
              <div
                key={layer.id}
                className={`relative h-7 border-b border-[#1A1E27] ${
                  selectedLayerId === layer.id ? 'bg-[#191D27]' : 'bg-[#12141A]'
                }`}
              >
                {/* Keyframe tween span bar */}
                {sortedTimes.length >= 2 && spanWidth > 0 ? (
                  <div
                    className="absolute top-2 bottom-2 rounded-full bg-orange-500/20 border border-orange-500/35 pointer-events-none"
                    style={{
                      left: `${spanLeft}%`,
                      width: `${spanWidth}%`,
                    }}
                  />
                ) : null}

                {/* Diamond Keyframe Markers */}
                {layer.keyframes.map((kf) => (
                  <button
                    key={kf.id}
                    type="button"
                    title={`Keyframe @ ${kf.time.toFixed(2)}s (${kf.easing}) — double-click to remove`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onSelectLayer(layer.id);
                      onSeek(kf.time);
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      onDeleteKeyframe(layer.id, kf.id);
                    }}
                    className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rotate-45 border cursor-pointer transition-transform hover:scale-125 ${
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
            />
          </div>
        </div>
      </div>
    </div>
  );
}
