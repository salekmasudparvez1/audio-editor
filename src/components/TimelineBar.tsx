import { Pause, Play, Repeat, SkipBack, SkipForward } from 'lucide-react';
import { useRef } from 'react';
import type { AnimationTimeline } from '../timeline.ts';

interface TimelineBarProps {
  currentTime: number;
  timeline: AnimationTimeline;
  peaks: number[];
  isPlaying: boolean;
  loop: boolean;
  playbackSpeed: number;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onToggleLoop: () => void;
  onChangeSpeed: (speed: number) => void;
}

function formatTime(sec: number): string {
  const clamped = Math.max(0, sec);
  const mins = Math.floor(clamped / 60);
  const rem = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(2).padStart(5, '0')}`;
}

export function TimelineBar({
  currentTime,
  timeline,
  peaks,
  isPlaying,
  loop,
  playbackSpeed,
  onTogglePlay,
  onSeek,
  onToggleLoop,
  onChangeSpeed,
}: TimelineBarProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const seekFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    onSeek(ratio * timeline.totalDuration);
  };

  const progressPct = Math.max(0, Math.min(100, (currentTime / Math.max(0.01, timeline.totalDuration)) * 100));

  return (
    <div className="shrink-0 bg-[#13161C] border-t border-[#242A36] px-3 sm:px-4 py-2 sm:py-3 flex flex-col gap-2">
      {/* Transport controls */}
      <div className="flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            title="Jump to start"
            onClick={() => onSeek(0)}
            className="w-9 h-9 sm:w-8 sm:h-8 rounded-md flex items-center justify-center text-[#9BA5B7] hover:text-white hover:bg-[#202633] transition-colors cursor-pointer"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            onClick={onTogglePlay}
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-md flex items-center justify-center bg-sky-500 hover:bg-sky-400 text-[#071018] transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>
          <button
            type="button"
            title="Jump to end"
            onClick={() => onSeek(timeline.totalDuration)}
            className="w-9 h-9 sm:w-8 sm:h-8 rounded-md flex items-center justify-center text-[#9BA5B7] hover:text-white hover:bg-[#202633] transition-colors cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Toggle loop"
            onClick={onToggleLoop}
            className={`w-9 h-9 sm:w-8 sm:h-8 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
              loop
                ? 'text-sky-400 bg-sky-500/15'
                : 'text-[#8B95A7] hover:text-white hover:bg-[#202633]'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3 text-[11px] sm:text-xs font-mono tabular-nums">
          <span className="text-white font-medium">{formatTime(currentTime)}</span>
          <span className="text-[#4F5A6E]">/</span>
          <span className="text-[#8B95A7]">{formatTime(timeline.totalDuration)}</span>
        </div>

        <div className="hidden xs:flex sm:flex items-center gap-0.5 sm:gap-1 p-0.5 bg-[#0E1117] rounded-md border border-[#242A36]">
          {[0.5, 1, 1.5, 2].map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => onChangeSpeed(sp)}
              className={`px-1.5 sm:px-2 py-1 text-[10px] sm:text-[11px] font-mono tabular-nums rounded transition-colors cursor-pointer ${
                playbackSpeed === sp
                  ? 'bg-[#252C3B] text-white font-medium'
                  : 'text-[#8B95A7] hover:text-[#E6E9EF]'
              }`}
            >
              {sp}×
            </button>
          ))}
        </div>
      </div>

      {/* Interactive waveform & line marker scrubber */}
      <div
        ref={trackRef}
        role="slider"
        aria-label="Animation timeline scrubber"
        aria-valuemin={0}
        aria-valuemax={Number(timeline.totalDuration.toFixed(2))}
        aria-valuenow={Number(currentTime.toFixed(2))}
        tabIndex={0}
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          seekFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) {
            seekFromClientX(e.clientX);
          }
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') onSeek(Math.min(timeline.totalDuration, currentTime + 0.25));
          if (e.key === 'ArrowLeft') onSeek(Math.max(0, currentTime - 0.25));
        }}
        className="relative h-10 sm:h-12 w-full rounded-md bg-[#0E1117] border border-[#242A36] overflow-hidden cursor-ew-resize select-none touch-none"
      >
        {/* Line start ticks */}
        {timeline.lines.map((line) => {
          if (line.isBlank) return null;
          const pct = (line.startTime / Math.max(0.01, timeline.totalDuration)) * 100;
          return (
            <div
              key={line.lineIndex}
              className="absolute top-0 bottom-0 w-px bg-[#242D3E]"
              style={{ left: `${pct}%` }}
            />
          );
        })}

        {/* Audio waveform bars */}
        <div className="absolute inset-0 flex items-center gap-[2px] px-1">
          {peaks.map((peak, idx) => {
            const barPct = (idx / Math.max(1, peaks.length - 1)) * 100;
            const passed = barPct <= progressPct;
            const h = Math.max(8, Math.round(peak * 86));
            return (
              <div
                key={idx}
                className="flex-1 rounded-full transition-colors duration-75"
                style={{
                  height: `${h}%`,
                  backgroundColor: passed ? 'rgba(56, 189, 248, 0.72)' : 'rgba(139, 149, 167, 0.28)',
                }}
              />
            );
          })}
        </div>

        {/* Completion chime marker */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-amber-400/70"
          style={{ left: `${(timeline.chimeTime / Math.max(0.01, timeline.totalDuration)) * 100}%` }}
          title="Outro chime"
        />

        {/* Playhead */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-sky-300 pointer-events-none"
          style={{ left: `${progressPct}%` }}
        >
          <div className="w-2.5 h-2.5 -ml-[4px] bg-sky-300 rotate-45 -mt-1 rounded-[1px]" />
        </div>
      </div>
    </div>
  );
}
