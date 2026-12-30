import { Download, Film, Music, X } from 'lucide-react';
import { estimateVideoSizeMb, type ExportProgress, type ExportResult } from '../exporter.ts';
import type { AnimationTimeline } from '../timeline.ts';
import type { StudioConfig } from '../types.ts';

interface ExportModalProps {
  open: boolean;
  config: StudioConfig;
  timeline: AnimationTimeline;
  exporting: boolean;
  progress: ExportProgress | null;
  result: ExportResult | null;
  error: string | null;
  onStartExport: () => void;
  onCancelExport: () => void;
  onDownloadWav: () => void;
  onClose: () => void;
}

export function ExportModal({
  open,
  config,
  timeline,
  exporting,
  progress,
  result,
  error,
  onStartExport,
  onCancelExport,
  onDownloadWav,
  onClose,
}: ExportModalProps) {
  if (!open) return null;

  const estMb = estimateVideoSizeMb(config, timeline.totalDuration);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-lg bg-[#13161C] border border-[#2A3242] shadow-2xl pb-safe">
        <div className="w-10 h-1 rounded-full bg-[#303848] mx-auto mt-2.5 sm:hidden" />
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#242A36]">
          <h2 id="export-modal-title" className="text-base font-semibold text-white">
            Export Code Animation Video
          </h2>
          <button
            type="button"
            onClick={exporting ? onCancelExport : onClose}
            className="w-8 h-8 rounded-md flex items-center justify-center text-[#8B95A7] hover:text-white hover:bg-[#222836] transition-colors cursor-pointer"
            aria-label="Close export modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Summary readout */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-xs border-b border-[#242A36] pb-4">
            <div className="flex justify-between">
              <span className="text-[#8B95A7]">Resolution</span>
              <span className="font-mono tabular-nums text-[#E6E9EF]">{config.width}×{config.height}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8B95A7]">Frame rate</span>
              <span className="font-mono tabular-nums text-[#E6E9EF]">{config.fps} fps</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8B95A7]">Duration</span>
              <span className="font-mono tabular-nums text-[#E6E9EF]">{timeline.totalDuration.toFixed(1)}s</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8B95A7]">Est. size</span>
              <span className="font-mono tabular-nums text-[#E6E9EF]">~{estMb.toFixed(1)} MB</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8B95A7]">Audio</span>
              <span className="font-mono tabular-nums text-[#E6E9EF] capitalize">
                {config.soundProfile === 'silent' ? 'Muted' : `${config.soundProfile} · ${config.sampleRate / 1000} kHz`}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8B95A7]">Bitrate</span>
              <span className="font-mono tabular-nums text-[#E6E9EF]">{config.videoBitrateMbps} Mbps</span>
            </div>
          </div>

          {error ? (
            <div className="p-3 rounded-md bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
              {error}
            </div>
          ) : null}

          {exporting && progress ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#D6DCE6] font-medium">Recording video & muxing audio...</span>
                <span className="font-mono tabular-nums text-sky-400">
                  {Math.round(progress.progress * 100)}%
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#1F2531] overflow-hidden">
                <div
                  className="h-full bg-sky-500 transition-all duration-100"
                  style={{ width: `${Math.max(2, progress.progress * 100)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#8B95A7]">
                <span>
                  {progress.currentTime.toFixed(1)}s / {progress.totalDuration.toFixed(1)}s
                </span>
                <span>{progress.framesRendered} frames rendered</span>
              </div>
            </div>
          ) : null}

          {result && !exporting ? (
            <div className="space-y-3">
              <div className="rounded-md overflow-hidden bg-black border border-[#242A36] flex items-center justify-center max-h-64">
                <video
                  src={result.url}
                  controls
                  className="max-h-64 w-auto object-contain"
                />
              </div>
              <div className="flex items-center justify-between text-xs text-[#8B95A7] font-mono tabular-nums">
                <span className="truncate pr-3 text-[#D6DCE6]">{result.filename}</span>
                <span className="shrink-0">{(result.sizeBytes / (1024 * 1024)).toFixed(2)} MB</span>
              </div>
            </div>
          ) : null}

          {!exporting && !result ? (
            <p className="text-xs text-[#8B95A7] leading-relaxed">
              Rendering runs locally in your browser using hardware-friendly canvas capture and synthesized Web Audio. Keep this tab active until finished.
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={onDownloadWav}
              className="px-3.5 py-2.5 rounded-md bg-[#191D26] hover:bg-[#232938] border border-[#2A3242] text-xs font-medium text-[#D6DCE6] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Music className="w-3.5 h-3.5 text-sky-400" />
              Audio .WAV only
            </button>

            {exporting ? (
              <button
                type="button"
                onClick={onCancelExport}
                className="px-4 py-2.5 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancel Export
              </button>
            ) : result ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onStartExport}
                  className="px-3 py-2.5 rounded-md bg-[#191D26] hover:bg-[#232938] text-xs text-[#D6DCE6] border border-[#2A3242] cursor-pointer whitespace-nowrap"
                >
                  Re-render
                </button>
                <a
                  href={result.url}
                  download={result.filename}
                  className="px-4 py-2.5 rounded-md bg-sky-500 hover:bg-sky-400 text-[#071018] text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download .{result.extension.toUpperCase()}
                </a>
              </div>
            ) : (
              <button
                type="button"
                onClick={onStartExport}
                className="px-5 py-2.5 rounded-md bg-sky-500 hover:bg-sky-400 text-[#071018] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Film className="w-3.5 h-3.5" />
                Render &amp; Export Video
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
