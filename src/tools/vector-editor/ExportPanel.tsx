import { Camera, Download, FileCode2, Film, FolderOpen, Save, Square } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { SynthesizedAudio } from '../../audioEngine.ts';
import {
  PERF_MODE_SETTINGS,
  type VectorPerfMode,
  type VectorProject,
} from './types.ts';
import {
  buildAnimatedSvgString,
  buildStaticSvgString,
  downloadTextFile,
  exportVectorSnapshotPng,
  exportVectorVideo,
  getSupportedVideoFormats,
  type VectorExportResult,
} from './vectorExporter.ts';

interface ExportPanelProps {
  project: VectorProject;
  currentTime: number;
  synthesizedAudio: SynthesizedAudio;
  onUpdateProject: (patch: Partial<VectorProject>, pushHistory?: boolean) => void;
  onLoadProject: (loaded: VectorProject) => void;
  onToast: (msg: string) => void;
}

export function ExportPanel({
  project,
  currentTime,
  synthesizedAudio,
  onUpdateProject,
  onLoadProject,
  onToast,
}: ExportPanelProps) {
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<VectorExportResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const loadRef = useRef<HTMLInputElement | null>(null);
  const lastUrlRef = useRef<string | null>(null);
  const codecSupport = useMemo(() => getSupportedVideoFormats(), []);

  useEffect(() => {
    return () => {
      if (lastUrlRef.current) URL.revokeObjectURL(lastUrlRef.current);
      abortRef.current?.abort();
    };
  }, []);

  const runVideoExport = async (format: 'webm' | 'mp4') => {
    setErrorMsg(null);
    if (lastUrlRef.current) {
      URL.revokeObjectURL(lastUrlRef.current);
      lastUrlRef.current = null;
    }
    setResult(null);
    setProgress(0);
    setExporting(true);
    const ac = new AbortController();
    abortRef.current = ac;

    try {
      const res = await exportVectorVideo(project, synthesizedAudio, format, setProgress, ac.signal);
      lastUrlRef.current = res.url;
      setResult(res);
      const fellBack = format === 'mp4' && res.extension === 'webm';
      onToast(
        fellBack
          ? 'Browser lacks native MP4 recording — exported WebM instead.'
          : `Ready: ${res.filename}`
      );
    } catch (err) {
      if (!ac.signal.aborted) {
        setErrorMsg(err instanceof Error ? err.message : 'Export failed.');
      }
    } finally {
      setExporting(false);
      abortRef.current = null;
    }
  };

  const handleAnimatedSvg = () => {
    const svg = buildAnimatedSvgString(project, project.exportAlphaWebm || project.bgMode === 'transparent');
    const name = `${(project.title || 'vector-motion').toLowerCase().replace(/[^\w-]+/g, '_')}.svg`;
    downloadTextFile(svg, name, 'image/svg+xml;charset=utf-8');
    onToast('Downloaded looping Animated SVG.');
  };

  const handleStaticSvg = () => {
    const svg = buildStaticSvgString(project, currentTime, project.exportAlphaWebm || project.bgMode === 'transparent');
    const name = `${(project.title || 'vector-frame').toLowerCase().replace(/[^\w-]+/g, '_')}_frame.svg`;
    downloadTextFile(svg, name, 'image/svg+xml;charset=utf-8');
    onToast('Downloaded SVG snapshot.');
  };

  const handlePngSnapshot = async () => {
    await exportVectorSnapshotPng(project, currentTime, project.exportAlphaWebm || project.bgMode === 'transparent');
    onToast('Downloaded PNG frame.');
  };

  const handleSaveJson = () => {
    const name = `${(project.title || 'vector-project').toLowerCase().replace(/[^\w-]+/g, '_')}.json`;
    downloadTextFile(JSON.stringify(project, null, 2), name, 'application/json');
    onToast('Saved project JSON locally.');
  };

  const handleLoadJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '')) as VectorProject;
        if (!Array.isArray(parsed.layers) || typeof parsed.width !== 'number') {
          onToast('That JSON file is not a Vector Motion project.');
          return;
        }
        onLoadProject(parsed);
        onToast(`Loaded ${file.name}`);
      } catch {
        onToast('Could not read project JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-4 text-xs text-[#E6E9EF]">
      {/* Performance Mode */}
      <div className="space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">
          Performance &amp; Quality
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {(['eco', 'balanced', 'studio'] as VectorPerfMode[]).map((mode) => {
            const info = PERF_MODE_SETTINGS[mode];
            const active = project.perfMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdateProject({ perfMode: mode, fps: info.fps })}
                className={`p-2 rounded-lg border text-left cursor-pointer ${
                  active
                    ? 'bg-orange-500/15 border-orange-500/60 text-orange-200'
                    : 'bg-[#171A22] border-[#262B38] text-[#A3AAB8] hover:bg-[#1E2330]'
                }`}
              >
                <div className="font-semibold text-[11px]">{info.label}</div>
                <div className="text-[9px] text-[#8B95A7] mt-0.5">{info.fps} fps</div>
              </button>
            );
          })}
        </div>
        <p className="text-[10px] text-[#7D8594]">
          {PERF_MODE_SETTINGS[project.perfMode].desc} · {project.width}×{project.height}px
        </p>
      </div>

      {/* Transparency & Audio options */}
      <div className="p-3 rounded-lg bg-[#171A22] border border-[#252A36] space-y-2">
        <label className="flex items-center justify-between text-[11px] cursor-pointer">
          <span className="text-[#C8CFD9]">Transparent background (Alpha)</span>
          <input
            type="checkbox"
            checked={project.exportAlphaWebm}
            onChange={(e) => onUpdateProject({ exportAlphaWebm: e.target.checked })}
            className="accent-orange-500"
          />
        </label>
        <label className="flex items-center justify-between text-[11px] cursor-pointer">
          <span className="text-[#C8CFD9]">Include motion SFX</span>
          <input
            type="checkbox"
            checked={project.includeSfxInExport}
            onChange={(e) => onUpdateProject({ includeSfxInExport: e.target.checked })}
            className="accent-orange-500"
          />
        </label>
      </div>

      {/* Video Export Buttons */}
      <div className="space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">Video Render (Local)</div>
        {exporting ? (
          <div className="p-3 rounded-lg bg-[#171A22] border border-orange-500/40 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-orange-200 font-medium">Rendering locally…</span>
              <span className="font-mono text-white">{Math.round(progress * 100)}%</span>
            </div>
            <div className="h-2 rounded-full bg-[#0E0F12] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-red-500 to-orange-500 transition-all"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="w-full py-1.5 rounded bg-[#232732] hover:bg-[#2F3443] text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" />
              Cancel
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => runVideoExport('webm')}
              className="py-2.5 rounded-lg bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Film className="w-3.5 h-3.5" />
              WebM Video
            </button>
            <button
              type="button"
              onClick={() => runVideoExport('mp4')}
              className="py-2.5 rounded-lg bg-[#1F2430] hover:bg-[#2A3040] border border-[#303647] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Film className="w-3.5 h-3.5 text-orange-400" />
              MP4 Video
            </button>
          </div>
        )}
        <p className="text-[10px] text-[#7D8594]">
          {codecSupport.mp4
            ? 'Native MP4 and WebM recording supported in this browser.'
            : 'MP4 recording falls back to WebM in this browser.'}
        </p>
        {errorMsg ? <p className="text-[11px] text-rose-400">{errorMsg}</p> : null}
        {result ? (
          <div className="p-2.5 rounded-lg bg-[#14171F] border border-emerald-500/40 space-y-2">
            <video src={result.url} controls loop className="w-full rounded bg-black/50 max-h-40" />
            <a
              href={result.url}
              download={result.filename}
              className="w-full py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Download {result.filename} ({(result.sizeBytes / 1024 / 1024).toFixed(2)} MB)
            </a>
          </div>
        ) : null}
      </div>

      {/* Vector & Frame Snapshots */}
      <div className="pt-3 border-t border-[#232732] space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">Vector &amp; Stills</div>
        <button
          type="button"
          onClick={handleAnimatedSvg}
          className="w-full py-2 rounded-lg bg-[#1F2430] hover:bg-[#2A3040] border border-[#303647] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <FileCode2 className="w-3.5 h-3.5 text-orange-300" />
          Export Animated SVG (Looping)
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handlePngSnapshot}
            className="py-2 rounded-lg bg-[#171A22] hover:bg-[#212633] border border-[#262B38] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5 text-orange-400" />
            PNG Frame
          </button>
          <button
            type="button"
            onClick={handleStaticSvg}
            className="py-2 rounded-lg bg-[#171A22] hover:bg-[#212633] border border-[#262B38] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <FileCode2 className="w-3.5 h-3.5 text-orange-400" />
            SVG Frame
          </button>
        </div>
      </div>

      {/* Project JSON Save / Load */}
      <div className="pt-3 border-t border-[#232732] space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">Project File</div>
        <input ref={loadRef} type="file" accept=".json,application/json" className="hidden" onChange={handleLoadJson} />
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleSaveJson}
            className="py-2 rounded-lg bg-[#171A22] hover:bg-[#212633] border border-[#262B38] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save .json
          </button>
          <button
            type="button"
            onClick={() => loadRef.current?.click()}
            className="py-2 rounded-lg bg-[#171A22] hover:bg-[#212633] border border-[#262B38] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            Load .json
          </button>
        </div>
      </div>
    </div>
  );
}
