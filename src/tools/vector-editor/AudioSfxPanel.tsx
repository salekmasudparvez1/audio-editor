import { Download, Plus, Trash2, Volume2, VolumeX } from 'lucide-react';
import { encodeWavBlob, type SynthesizedAudio } from '../../audioEngine.ts';
import { auditionVectorSfx } from './vectorAudio.ts';
import {
  VECTOR_SFX_OPTIONS,
  makeId,
  type VectorProject,
  type VectorSfxKind,
  type VectorSfxTrigger,
} from './types.ts';

interface AudioSfxPanelProps {
  project: VectorProject;
  currentTime: number;
  selectedLayerId: string | null;
  synthesizedAudio: SynthesizedAudio;
  onUpdateProject: (patch: Partial<VectorProject>, pushHistory?: boolean) => void;
  onAddTrigger: (trigger: VectorSfxTrigger) => void;
  onUpdateTrigger: (id: string, patch: Partial<VectorSfxTrigger>) => void;
  onDeleteTrigger: (id: string) => void;
  onToast: (msg: string) => void;
}

export function AudioSfxPanel({
  project,
  currentTime,
  selectedLayerId,
  synthesizedAudio,
  onUpdateProject,
  onAddTrigger,
  onUpdateTrigger,
  onDeleteTrigger,
  onToast,
}: AudioSfxPanelProps) {
  const handleAdd = (kind: VectorSfxKind) => {
    const layerId = selectedLayerId || project.layers[0]?.id || 'stage';
    onAddTrigger({
      id: makeId('sfx'),
      layerId,
      time: Number(currentTime.toFixed(2)),
      kind,
      volume: 0.8,
      muted: false,
    });
    auditionVectorSfx(kind, 0.8 * project.masterVolume);
    onToast(`Added ${kind} SFX at ${currentTime.toFixed(2)}s`);
  };

  const handleDownloadWav = () => {
    const wav = encodeWavBlob(synthesizedAudio);
    const url = URL.createObjectURL(wav);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(project.title || 'vector-sfx').toLowerCase().replace(/[^\w-]+/g, '_')}_stem.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onToast('Downloaded stereo WAV audio stem.');
  };

  const sortedTriggers = [...project.sfxTriggers].sort((a, b) => a.time - b.time);

  return (
    <div className="space-y-4 text-xs text-[#E6E9EF]">
      {/* Master Volume */}
      <div className="p-3 rounded-lg bg-[#171A22] border border-[#252A36] space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">Master SFX</span>
          <button
            type="button"
            onClick={() => onUpdateProject({ masterMuted: !project.masterMuted })}
            className={`px-2 py-1 rounded text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer ${
              project.masterMuted
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                : 'bg-[#222734] text-[#D7DCE5]'
            }`}
          >
            {project.masterMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
            {project.masterMuted ? 'Muted' : 'Active'}
          </button>
        </div>
        <label className="block space-y-1">
          <div className="flex justify-between text-[10px] text-[#9CA3B0]">
            <span>Output volume</span>
            <span className="font-mono text-white">{Math.round(project.masterVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={project.masterVolume}
            onChange={(e) => onUpdateProject({ masterVolume: Number(e.target.value) }, false)}
            className="w-full accent-orange-500"
          />
        </label>
        <label className="flex items-center justify-between text-[11px] cursor-pointer pt-1">
          <span className="text-[#C8CFD9]">Mix SFX into exported video</span>
          <input
            type="checkbox"
            checked={project.includeSfxInExport}
            onChange={(e) => onUpdateProject({ includeSfxInExport: e.target.checked })}
            className="accent-orange-500"
          />
        </label>
      </div>

      {/* Quick Soundboard */}
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7] mb-2">
          Add SFX at {currentTime.toFixed(2)}s
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {VECTOR_SFX_OPTIONS.map((sfx) => (
            <div
              key={sfx.id}
              className="rounded-md bg-[#171A22] border border-[#262B38] p-2 flex items-center justify-between gap-1"
            >
              <button
                type="button"
                onClick={() => auditionVectorSfx(sfx.id, project.masterVolume)}
                className="text-left min-w-0 flex-1 cursor-pointer group"
                title={`Preview ${sfx.label}`}
              >
                <div className="font-medium text-[#E6E9EF] group-hover:text-orange-300 truncate">{sfx.label}</div>
                <div className="text-[10px] text-[#7D8594] truncate">{sfx.desc}</div>
              </button>
              <button
                type="button"
                onClick={() => handleAdd(sfx.id)}
                aria-label={`Add ${sfx.label} at playhead`}
                className="w-6 h-6 shrink-0 rounded bg-[#232836] hover:bg-orange-500 text-[#D7DCE5] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Timeline Triggers List */}
      <div className="pt-3 border-t border-[#232732] space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">
          Keyframe Sounds ({sortedTriggers.length})
        </div>
        {sortedTriggers.length === 0 ? (
          <div className="p-3 rounded-lg bg-[#151820] border border-[#232732] text-[#8B95A7] text-[11px]">
            No sounds yet. Tap + on any sound above to pin it at the playhead.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-56 overflow-y-auto studio-scroll pr-0.5">
            {sortedTriggers.map((trig) => (
              <div
                key={trig.id}
                className="p-2 rounded-lg bg-[#171A22] border border-[#252A36] space-y-1.5"
              >
                <div className="flex items-center gap-1.5">
                  <select
                    value={trig.kind}
                    onChange={(e) => {
                      const k = e.target.value as VectorSfxKind;
                      onUpdateTrigger(trig.id, { kind: k });
                      auditionVectorSfx(k, trig.volume * project.masterVolume);
                    }}
                    className="flex-1 min-w-0 px-1.5 py-1 rounded bg-[#0F1116] border border-[#2C3140] text-[11px]"
                  >
                    {VECTOR_SFX_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step={0.05}
                    min={0}
                    max={project.duration}
                    value={trig.time}
                    onChange={(e) =>
                      onUpdateTrigger(trig.id, {
                        time: Math.max(0, Math.min(project.duration, Number(e.target.value) || 0)),
                      })
                    }
                    className="w-16 px-1.5 py-1 rounded bg-[#0F1116] border border-[#2C3140] font-mono text-[10px]"
                  />
                  <button
                    type="button"
                    onClick={() => onUpdateTrigger(trig.id, { muted: !trig.muted })}
                    className="p-1 rounded hover:bg-[#232836] text-[#9CA3B0] cursor-pointer"
                  >
                    {trig.muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTrigger(trig.id)}
                    className="p-1 rounded hover:bg-rose-500/20 text-[#9CA3B0] hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={trig.volume}
                  onChange={(e) => onUpdateTrigger(trig.id, { volume: Number(e.target.value) })}
                  className="w-full accent-orange-500"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Standalone WAV Stem */}
      <button
        type="button"
        onClick={handleDownloadWav}
        className="w-full py-2.5 rounded-lg bg-[#1F2430] hover:bg-[#292F3F] border border-[#303647] text-[12px] font-medium text-[#F1F3F7] inline-flex items-center justify-center gap-2 cursor-pointer"
      >
        <Download className="w-4 h-4 text-orange-400" />
        Download Stereo WAV Stem
      </button>
    </div>
  );
}
