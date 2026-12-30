import { Upload, Volume2, Wand2 } from 'lucide-react';
import { useRef } from 'react';
import { playSfxPreview } from '../audioEngine.ts';
import { playRecordedSamplePreview, type RecordedSample } from '../sampleEngine.ts';
import { CODE_THEMES, detectLanguage, getExtensionForLanguage } from '../syntax.ts';
import type { AnimationTimeline } from '../timeline.ts';
import { estimateVideoSizeMb } from '../exporter.ts';
import {
  CODE_PRESETS,
  CPU_PRESETS,
  FONT_OPTIONS,
  SCREEN_PRESETS,
  type AnimationStyle,
  type BackdropStyle,
  type CodeThemeId,
  type CursorStyle,
  type EasingStyle,
  type InspectorTab,
  type SamplePlaybackMode,
  type ShadowQuality,
  type SoundProfile,
  type StudioConfig,
  type SupportedLanguage,
  type WindowChromeStyle,
} from '../types.ts';

interface InspectorPanelsProps {
  activeTab: InspectorTab;
  config: StudioConfig;
  timeline: AnimationTimeline;
  avgFrameMs: number;
  recordedSample: RecordedSample | null;
  sampleStatus: 'loading' | 'ready' | 'error';
  onUploadAudio: (file: File) => void;
  onResetSample: () => void;
  onChange: (patch: Partial<StudioConfig>) => void;
  onDownloadWav: () => void;
  onSnapshotPng: () => void;
}

function SectionLabel({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 mb-2">
      <span className="text-xs font-semibold text-[#C8D0DC]">{children}</span>
      {right ? <span className="text-xs font-mono tabular-nums text-[#8B95A7]">{right}</span> : null}
    </div>
  );
}

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 py-1.5 cursor-pointer select-none">
      <div className="min-w-0">
        <div className="text-xs font-medium text-[#D6DCE6]">{label}</div>
        {hint ? <div className="text-[11px] text-[#7D8799] leading-snug">{hint}</div> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative shrink-0 w-9 h-5 rounded-full transition-colors cursor-pointer ${
          checked ? 'bg-sky-500' : 'bg-[#2A3140]'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </label>
  );
}

function RangeField({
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
  onChange: (val: number) => void;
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

const LANGUAGES: Array<{ id: SupportedLanguage; label: string }> = [
  { id: 'python', label: 'Python' },
  { id: 'typescript', label: 'TypeScript' },
  { id: 'javascript', label: 'JavaScript' },
  { id: 'rust', label: 'Rust' },
  { id: 'go', label: 'Go' },
  { id: 'bash', label: 'Bash' },
  { id: 'json', label: 'JSON' },
];

const BACKDROPS: Array<{ id: BackdropStyle; label: string; swatch: string }> = [
  { id: 'slate-gradient', label: 'Slate Glow', swatch: 'linear-gradient(135deg, #0F172A, #1B2C47)' },
  { id: 'midnight-mesh', label: 'Midnight Mesh', swatch: 'linear-gradient(135deg, #0B1221, #27325C)' },
  { id: 'aurora-subtle', label: 'Aurora', swatch: 'linear-gradient(135deg, #07111A, #103335)' },
  { id: 'blueprint-grid', label: 'Grid', swatch: 'linear-gradient(135deg, #0D131F, #1E293B)' },
  { id: 'obsidian-solid', label: 'Obsidian', swatch: '#0A0D12' },
  { id: 'paper-light', label: 'Paper Light', swatch: 'linear-gradient(135deg, #EEF2F6, #CBD5E1)' },
];

const ANIMATIONS: Array<{ id: AnimationStyle; label: string; desc: string }> = [
  { id: 'typewriter', label: 'Typewriter', desc: 'Character by character' },
  { id: 'word-burst', label: 'Word Burst', desc: 'Fast reel pacing' },
  { id: 'line-reveal', label: 'Line Reveal', desc: 'Smooth slide & fade' },
  { id: 'token-cascade', label: 'Token Cascade', desc: 'Syntax tokens wave in' },
  { id: 'fade-wipe', label: 'Fade Wipe', desc: 'Horizontal clip reveal' },
];

const CURSORS: Array<{ id: CursorStyle; label: string }> = [
  { id: 'beam', label: 'Beam' },
  { id: 'block', label: 'Block' },
  { id: 'underline', label: 'Line' },
  { id: 'none', label: 'None' },
];

const EASINGS: Array<{ id: EasingStyle; label: string }> = [
  { id: 'spring', label: 'Spring' },
  { id: 'ease-out', label: 'Ease Out' },
  { id: 'linear', label: 'Linear' },
];

const CHROMES: Array<{ id: WindowChromeStyle; label: string }> = [
  { id: 'macos', label: 'macOS' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'terminal', label: 'Terminal' },
  { id: 'none', label: 'None' },
];

const SOUND_PROFILES: Array<{ id: SoundProfile; label: string; desc: string }> = [
  { id: 'real-sample', label: 'Real Typing Sample', desc: 'Your typing.mp3 recording' },
  { id: 'thocky', label: 'Thocky Linear (Synth)', desc: 'Lubed PBT gasket board' },
  { id: 'mechanical', label: 'Mechanical Tactile', desc: 'Crisp close-mic click' },
  { id: 'laptop', label: 'Laptop Scissor', desc: 'Dry modern MacBook taps' },
  { id: 'typewriter', label: 'Vintage Typewriter', desc: 'Hammer strike + bell' },
  { id: 'synth-pulse', label: 'Soft Glass Pluck', desc: 'Minimal muted marimba' },
  { id: 'silent', label: 'Silent', desc: 'No audio track' },
];

export function InspectorPanels({
  activeTab,
  config,
  timeline,
  avgFrameMs,
  recordedSample,
  sampleStatus,
  onUploadAudio,
  onResetSample,
  onChange,
  onDownloadWav,
  onSnapshotPng,
}: InspectorPanelsProps) {
  const audioUploadRef = useRef<HTMLInputElement | null>(null);
  if (activeTab === 'code') {
    const lineCount = config.code.split('\n').length;
    return (
      <div className="space-y-5">
        <div>
          <SectionLabel right={`${lineCount} lines · ${timeline.totalChars} chars`}>
            Starter Presets
          </SectionLabel>
          <div className="grid grid-cols-2 gap-1.5">
            {CODE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onChange({
                    code: preset.code,
                    language: preset.language,
                    filename: preset.filename,
                  })
                }
                className="text-left px-2.5 py-2 rounded-md bg-[#191D26] hover:bg-[#222836] text-xs text-[#D6DCE6] transition-colors cursor-pointer truncate border border-[#242A36]"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-[#242A36] pt-4">
          <SectionLabel
            right={
              <button
                type="button"
                onClick={() => {
                  const detected = detectLanguage(config.filename, config.code);
                  onChange({
                    language: detected,
                    filename: config.filename || getExtensionForLanguage(detected),
                  });
                }}
                className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 font-sans cursor-pointer"
              >
                <Wand2 className="w-3 h-3" />
                Auto-detect
              </button>
            }
          >
            Paste Code
          </SectionLabel>
          <textarea
            value={config.code}
            onChange={(e) => onChange({ code: e.target.value })}
            rows={12}
            spellCheck={false}
            placeholder="Paste your code here..."
            className="w-full rounded-md bg-[#0E1117] border border-[#262D3B] px-3 py-2.5 font-mono text-xs leading-relaxed text-[#E2E8F0] focus:border-sky-500 focus:outline-none resize-y studio-scroll"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <SectionLabel>Language</SectionLabel>
            <select
              value={config.language}
              onChange={(e) => {
                const lang = e.target.value as SupportedLanguage;
                onChange({ language: lang });
              }}
              className="w-full rounded-md bg-[#191D26] border border-[#262D3B] px-2.5 py-2 text-xs text-[#E6E9EF] focus:border-sky-500 focus:outline-none"
            >
              {LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <SectionLabel>Tab Label</SectionLabel>
            <input
              type="text"
              value={config.filename}
              onChange={(e) => onChange({ filename: e.target.value })}
              placeholder="main.py"
              className="w-full rounded-md bg-[#191D26] border border-[#262D3B] px-2.5 py-2 text-xs font-mono text-[#E6E9EF] focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="border-t border-[#242A36] pt-4">
          <SectionLabel>Editor Color Theme</SectionLabel>
          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(CODE_THEMES) as CodeThemeId[]).map((id) => {
              const t = CODE_THEMES[id];
              const active = config.theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChange({ theme: id })}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-md text-xs text-left transition-colors cursor-pointer border ${
                    active
                      ? 'bg-sky-500/15 border-sky-500 text-sky-200'
                      : 'bg-[#191D26] border-[#242A36] text-[#C8D0DC] hover:bg-[#222836]'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-sm shrink-0 border border-white/15"
                    style={{ backgroundColor: t.windowBg }}
                  />
                  <span className="truncate">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-[#242A36] pt-4">
          <SectionLabel>Window Style</SectionLabel>
          <div className="grid grid-cols-4 gap-1 p-1 bg-[#101319] rounded-md border border-[#242A36]">
            {CHROMES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onChange({ chrome: c.id })}
                className={`py-1.5 text-xs rounded transition-colors cursor-pointer whitespace-nowrap ${
                  config.chrome === c.id
                    ? 'bg-[#252C3B] text-white font-medium'
                    : 'text-[#8B95A7] hover:text-[#E6E9EF]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="mt-3 space-y-0.5">
            <ToggleRow
              label="Line numbers"
              checked={config.showLineNumbers}
              onChange={(v) => onChange({ showLineNumbers: v })}
            />
            <ToggleRow
              label="Soft word wrap"
              hint="Prevents long lines from clipping"
              checked={config.wordWrap}
              onChange={(v) => onChange({ wordWrap: v })}
            />
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'stage') {
    return (
      <div className="space-y-5">
        <div>
          <SectionLabel right={`${config.width}×${config.height}`}>
            Screen Size Preset
          </SectionLabel>
          <div className="grid grid-cols-2 gap-1.5">
            {SCREEN_PRESETS.map((p) => {
              const active = config.screenPreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      screenPreset: p.id,
                      ...(p.id !== 'custom' ? { width: p.width, height: p.height } : {}),
                    })
                  }
                  className={`text-left px-2.5 py-2 rounded-md border transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500/15 border-sky-500 text-sky-100'
                      : 'bg-[#191D26] border-[#242A36] text-[#C8D0DC] hover:bg-[#222836]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-medium truncate">{p.label}</span>
                    <span className="text-[11px] font-mono tabular-nums text-[#8B95A7] shrink-0">
                      {p.aspect}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#7D8799] mt-0.5 font-mono tabular-nums">
                    {p.id === 'custom' ? p.hint : `${p.width}×${p.height}`}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 mt-3">
            <div>
              <div className="text-[11px] text-[#8B95A7] mb-1">Width (px)</div>
              <input
                type="number"
                min={320}
                max={2560}
                step={10}
                value={config.width}
                onChange={(e) => {
                  const v = Math.max(320, Math.min(2560, Number(e.target.value) || 1080));
                  onChange({ screenPreset: 'custom', width: v });
                }}
                className="w-full rounded-md bg-[#191D26] border border-[#262D3B] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#E6E9EF] focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <div className="text-[11px] text-[#8B95A7] mb-1">Height (px)</div>
              <input
                type="number"
                min={320}
                max={2560}
                step={10}
                value={config.height}
                onChange={(e) => {
                  const v = Math.max(320, Math.min(2560, Number(e.target.value) || 1920));
                  onChange({ screenPreset: 'custom', height: v });
                }}
                className="w-full rounded-md bg-[#191D26] border border-[#262D3B] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#E6E9EF] focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-[#242A36] pt-4 space-y-3">
          <SectionLabel>Font & Typography</SectionLabel>
          <select
            value={config.fontFamily}
            onChange={(e) => onChange({ fontFamily: e.target.value })}
            className="w-full rounded-md bg-[#191D26] border border-[#262D3B] px-2.5 py-2 text-xs text-[#E6E9EF] focus:border-sky-500 focus:outline-none"
          >
            {FONT_OPTIONS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label} — {f.styleNote}
              </option>
            ))}
          </select>

          <RangeField
            label="Font size"
            value={config.fontSize}
            min={14}
            max={56}
            step={1}
            display={`${config.fontSize} px`}
            onChange={(v) => onChange({ fontSize: v })}
          />
          <RangeField
            label="Line height"
            value={config.lineHeight}
            min={1.2}
            max={2.2}
            step={0.05}
            display={`${config.lineHeight.toFixed(2)}`}
            onChange={(v) => onChange({ lineHeight: v })}
          />
          <RangeField
            label="Letter spacing"
            value={config.letterSpacing}
            min={-1}
            max={4}
            step={0.25}
            display={`${config.letterSpacing > 0 ? '+' : ''}${config.letterSpacing} px`}
            onChange={(v) => onChange({ letterSpacing: v })}
          />

          <div>
            <div className="text-xs text-[#B8C1D1] mb-1.5">Font weight</div>
            <div className="grid grid-cols-4 gap-1 p-1 bg-[#101319] rounded-md border border-[#242A36]">
              {([400, 500, 600, 700] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => onChange({ fontWeight: w })}
                  className={`py-1.5 text-xs font-mono tabular-nums rounded transition-colors cursor-pointer ${
                    config.fontWeight === w
                      ? 'bg-[#252C3B] text-white font-medium'
                      : 'text-[#8B95A7] hover:text-[#E6E9EF]'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="border-t border-[#242A36] pt-4 space-y-3">
          <SectionLabel>Backdrop & Framing</SectionLabel>
          <div className="grid grid-cols-3 gap-1.5">
            {BACKDROPS.map((b) => {
              const active = config.backdrop === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onChange({ backdrop: b.id })}
                  className={`flex flex-col gap-1 p-1.5 rounded-md border transition-colors cursor-pointer ${
                    active
                      ? 'border-sky-500 bg-sky-500/10'
                      : 'border-[#242A36] bg-[#191D26] hover:bg-[#222836]'
                  }`}
                >
                  <span
                    className="w-full h-7 rounded-sm border border-white/10"
                    style={{ background: b.swatch }}
                  />
                  <span className="text-[11px] text-[#C8D0DC] truncate">{b.label}</span>
                </button>
              );
            })}
          </div>

          <RangeField
            label="Side padding"
            value={config.paddingX}
            min={24}
            max={220}
            step={4}
            display={`${config.paddingX} px`}
            onChange={(v) => onChange({ paddingX: v })}
          />
          <RangeField
            label="Vertical margin"
            value={config.paddingY}
            min={40}
            max={340}
            step={8}
            display={`${config.paddingY} px`}
            onChange={(v) => onChange({ paddingY: v })}
          />
          <RangeField
            label="Corner radius"
            value={config.windowRadius}
            min={0}
            max={44}
            step={2}
            display={`${config.windowRadius} px`}
            onChange={(v) => onChange({ windowRadius: v })}
          />
          <div>
            <div className="text-xs text-[#B8C1D1] mb-1">Footer caption (optional)</div>
            <input
              type="text"
              value={config.watermarkText}
              onChange={(e) => onChange({ watermarkText: e.target.value })}
              placeholder="@yourhandle"
              className="w-full rounded-md bg-[#191D26] border border-[#262D3B] px-2.5 py-1.5 text-xs text-[#E6E9EF] focus:border-sky-500 focus:outline-none"
            />
          </div>
          <ToggleRow
            label="Show safe-zone overlay"
            hint="Preview-only guide for Shorts & Reels UI"
            checked={config.showSafeZones}
            onChange={(v) => onChange({ showSafeZones: v })}
          />

          <button
            type="button"
            onClick={onSnapshotPng}
            className="w-full mt-2 py-2 px-3 rounded-md bg-[#191D26] hover:bg-[#232938] border border-[#2A3242] text-xs font-medium text-[#D6DCE6] transition-colors cursor-pointer"
          >
            Save Current Frame as PNG
          </button>
        </div>
      </div>
    );
  }

  if (activeTab === 'motion') {
    return (
      <div className="space-y-5">
        <div>
          <SectionLabel right={`~${timeline.estimatedWpm} WPM`}>
            Animation Style
          </SectionLabel>
          <div className="space-y-1.5">
            {ANIMATIONS.map((a) => {
              const active = config.animationStyle === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onChange({ animationStyle: a.id })}
                  className={`w-full text-left px-3 py-2 rounded-md border flex items-center justify-between transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500/15 border-sky-500 text-sky-100'
                      : 'bg-[#191D26] border-[#242A36] text-[#C8D0DC] hover:bg-[#222836]'
                  }`}
                >
                  <span className="text-xs font-medium">{a.label}</span>
                  <span className="text-[11px] text-[#8B95A7]">{a.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-[#242A36] pt-4 space-y-3">
          <SectionLabel right={`${timeline.totalDuration.toFixed(1)}s total`}>
            Timing & Pacing
          </SectionLabel>
          <RangeField
            label="Seconds per line"
            value={config.secondsPerLine}
            min={0.15}
            max={3.0}
            step={0.05}
            display={`${config.secondsPerLine.toFixed(2)}s`}
            onChange={(v) => onChange({ secondsPerLine: v })}
          />
          <RangeField
            label="Pause between lines"
            value={config.pauseBetweenLines}
            min={0}
            max={1.8}
            step={0.05}
            display={`${config.pauseBetweenLines.toFixed(2)}s`}
            onChange={(v) => onChange({ pauseBetweenLines: v })}
          />
          <RangeField
            label="Humanize rhythm"
            value={config.humanizeTiming}
            min={0}
            max={1}
            step={0.05}
            display={`${Math.round(config.humanizeTiming * 100)}%`}
            onChange={(v) => onChange({ humanizeTiming: v })}
          />
          <RangeField
            label="Intro pop-in"
            value={config.introDuration}
            min={0}
            max={1.2}
            step={0.05}
            display={`${config.introDuration.toFixed(2)}s`}
            onChange={(v) => onChange({ introDuration: v })}
          />
          <RangeField
            label="Outro hold"
            value={config.outroHold}
            min={0.4}
            max={4.0}
            step={0.1}
            display={`${config.outroHold.toFixed(1)}s`}
            onChange={(v) => onChange({ outroHold: v })}
          />
        </div>

        <div className="border-t border-[#242A36] pt-4 space-y-3">
          <SectionLabel>Cursor & Easing</SectionLabel>
          <div className="grid grid-cols-4 gap-1 p-1 bg-[#101319] rounded-md border border-[#242A36]">
            {CURSORS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onChange({ cursorStyle: c.id })}
                className={`py-1.5 text-xs rounded transition-colors cursor-pointer ${
                  config.cursorStyle === c.id
                    ? 'bg-[#252C3B] text-white font-medium'
                    : 'text-[#8B95A7] hover:text-[#E6E9EF]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#101319] rounded-md border border-[#242A36]">
            {EASINGS.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => onChange({ easing: e.id })}
                className={`py-1.5 text-xs rounded transition-colors cursor-pointer ${
                  config.easing === e.id
                    ? 'bg-[#252C3B] text-white font-medium'
                    : 'text-[#8B95A7] hover:text-[#E6E9EF]'
                }`}
              >
                {e.label}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-[#242A36] pt-4 space-y-0.5">
          <ToggleRow
            label="Auto-scroll long code"
            hint="Smoothly follows the active line"
            checked={config.autoScroll}
            onChange={(v) => onChange({ autoScroll: v })}
          />
          <ToggleRow
            label="Highlight active line"
            checked={config.highlightActiveLine}
            onChange={(v) => onChange({ highlightActiveLine: v })}
          />
          <ToggleRow
            label="Dim inactive lines"
            hint="Spotlight focus on current line"
            checked={config.dimInactiveLines}
            onChange={(v) => onChange({ dimInactiveLines: v })}
          />
        </div>
      </div>
    );
  }

  if (activeTab === 'audio') {
    const isReal = config.soundProfile === 'real-sample';
    return (
      <div className="space-y-5">
        <div>
          <SectionLabel right={`${config.sampleRate / 1000} kHz`}>
            Sound Source
          </SectionLabel>
          <div className="space-y-1.5">
            {SOUND_PROFILES.map((s) => {
              const active = config.soundProfile === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onChange({ soundProfile: s.id });
                    if (s.id === 'real-sample') {
                      if (recordedSample) {
                        playRecordedSamplePreview(
                          recordedSample,
                          config.samplePlaybackMode === 'loop' ? 'raw' : 'burst',
                          { ...config, soundProfile: s.id }
                        );
                      }
                    } else if (s.id !== 'silent') {
                      playSfxPreview('burst', { ...config, soundProfile: s.id });
                    }
                  }}
                  className={`w-full text-left px-3 py-2 rounded-md border flex items-center justify-between transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500/15 border-sky-500 text-sky-100'
                      : 'bg-[#191D26] border-[#242A36] text-[#C8D0DC] hover:bg-[#222836]'
                  }`}
                >
                  <span className="text-xs font-medium">{s.label}</span>
                  <span className="text-[11px] text-[#8B95A7] truncate ml-2">
                    {s.id === 'real-sample' && recordedSample ? recordedSample.name : s.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {isReal ? (
          <div className="border-t border-[#242A36] pt-4 space-y-3">
            <SectionLabel
              right={
                sampleStatus === 'loading'
                  ? 'Loading...'
                  : sampleStatus === 'error'
                  ? 'Load failed'
                  : recordedSample
                  ? `${recordedSample.duration.toFixed(1)}s · ${recordedSample.slices.length} keys`
                  : ''
              }
            >
              Recording Playback Mode
            </SectionLabel>

            <div className="grid grid-cols-2 gap-1 p-1 bg-[#101319] rounded-md border border-[#242A36]">
              {([
                { id: 'slices', label: 'Matched Keystrokes' },
                { id: 'loop', label: 'Original Loop' },
              ] as Array<{ id: SamplePlaybackMode; label: string }>).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChange({ samplePlaybackMode: m.id })}
                  className={`py-1.5 text-xs rounded transition-colors cursor-pointer whitespace-nowrap ${
                    config.samplePlaybackMode === m.id
                      ? 'bg-[#252C3B] text-white font-medium'
                      : 'text-[#8B95A7] hover:text-[#E6E9EF]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="text-[11px] text-[#8B95A7] leading-relaxed">
              {config.samplePlaybackMode === 'slices'
                ? 'Triggers real keystroke hits extracted from your recording at every animated character.'
                : 'Plays your unmodified recording seamlessly during active typing windows and pauses between lines.'}
            </div>

            <input
              ref={audioUploadRef}
              type="file"
              accept="audio/*,.mp3,.wav,.ogg,.m4a"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadAudio(file);
                e.target.value = '';
              }}
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => audioUploadRef.current?.click()}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-[#191D26] hover:bg-[#232938] border border-[#2A3242] text-xs font-medium text-[#D6DCE6] transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-sky-400" />
                Upload Your Audio
              </button>
              {recordedSample && recordedSample.name !== 'typing.mp3' ? (
                <button
                  type="button"
                  onClick={onResetSample}
                  className="px-3 py-2 rounded-md bg-[#191D26] hover:bg-[#232938] border border-[#2A3242] text-xs text-[#9BA5B7] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  Use default
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="border-t border-[#242A36] pt-4 space-y-2">
          <SectionLabel right={isReal ? 'Real recording' : 'Stereo foley'}>
            Audition Sounds
          </SectionLabel>
          {isReal ? (
            <div className="space-y-1.5">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={!recordedSample}
                  onClick={() => recordedSample && playRecordedSamplePreview(recordedSample, 'raw', config)}
                  className="flex items-center justify-center gap-1.5 py-2 rounded-md bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 border border-sky-500/40 text-xs font-medium text-sky-200 transition-colors cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5 text-sky-300" />
                  Original Clip
                </button>
                <button
                  type="button"
                  disabled={!recordedSample}
                  onClick={() => recordedSample && playRecordedSamplePreview(recordedSample, 'burst', config)}
                  className="flex items-center justify-center gap-1.5 py-2 rounded-md bg-[#191D26] hover:bg-[#242B3A] disabled:opacity-40 border border-[#2A3242] text-xs font-medium text-[#D6DCE6] transition-colors cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                  Synced Phrase
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['key', 'space', 'enter'] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    disabled={!recordedSample}
                    onClick={() => recordedSample && playRecordedSamplePreview(recordedSample, kind, config)}
                    className="flex items-center justify-center py-1.5 rounded-md bg-[#191D26] hover:bg-[#242B3A] disabled:opacity-40 border border-[#242A36] text-[11px] text-[#D6DCE6] capitalize transition-colors cursor-pointer"
                  >
                    {kind}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                disabled={config.soundProfile === 'silent'}
                onClick={() => playSfxPreview('burst', config)}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-md bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 border border-sky-500/40 text-xs font-medium text-sky-200 transition-colors cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-sky-300" />
                Play Typing Phrase Preview
              </button>
              <div className="grid grid-cols-5 gap-1">
                {(['key', 'space', 'enter', 'pop', 'chime'] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    disabled={config.soundProfile === 'silent'}
                    onClick={() => playSfxPreview(kind, config)}
                    className="flex items-center justify-center py-1.5 rounded-md bg-[#191D26] hover:bg-[#242B3A] disabled:opacity-40 border border-[#242A36] text-[11px] text-[#D6DCE6] capitalize transition-colors cursor-pointer"
                  >
                    {kind}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="border-t border-[#242A36] pt-4 space-y-3">
          <SectionLabel>Mixer Levels</SectionLabel>
          <RangeField
            label="Master volume"
            value={config.masterVolume}
            min={0}
            max={1}
            step={0.02}
            display={`${Math.round(config.masterVolume * 100)}%`}
            onChange={(v) => onChange({ masterVolume: v })}
          />
          <RangeField
            label="Keystroke volume"
            value={config.keyVolume}
            min={0}
            max={1}
            step={0.02}
            display={`${Math.round(config.keyVolume * 100)}%`}
            onChange={(v) => onChange({ keyVolume: v })}
          />
          <RangeField
            label="Pitch variation"
            value={config.pitchVariance}
            min={0}
            max={1}
            step={0.05}
            display={`${Math.round(config.pitchVariance * 100)}%`}
            onChange={(v) => onChange({ pitchVariance: v })}
          />
          <RangeField
            label="Enter key volume"
            value={config.enterVolume}
            min={0}
            max={1}
            step={0.02}
            display={`${Math.round(config.enterVolume * 100)}%`}
            onChange={(v) => onChange({ enterVolume: v })}
          />
        </div>

        <div className="border-t border-[#242A36] pt-4 space-y-1">
          <ToggleRow
            label="Enter return key"
            checked={config.enableEnterKey}
            onChange={(v) => onChange({ enableEnterKey: v })}
          />
          <ToggleRow
            label="Window intro pop"
            checked={config.enableIntroPop}
            onChange={(v) => onChange({ enableIntroPop: v })}
          />
          <ToggleRow
            label="Completion chime"
            checked={config.enableOutroChime}
            onChange={(v) => onChange({ enableOutroChime: v })}
          />
          <ToggleRow
            label="Ambient chord pad"
            hint="Subtle warm harmonic bed beneath keys"
            checked={config.enableAmbientPad}
            onChange={(v) => onChange({ enableAmbientPad: v })}
          />
          {config.enableAmbientPad ? (
            <div className="pt-2">
              <RangeField
                label="Ambient pad level"
                value={config.ambientVolume}
                min={0.05}
                max={0.8}
                step={0.05}
                display={`${Math.round(config.ambientVolume * 100)}%`}
                onChange={(v) => onChange({ ambientVolume: v })}
              />
            </div>
          ) : null}
        </div>

        <div className="border-t border-[#242A36] pt-4 space-y-3">
          <div>
            <SectionLabel>Audio Sample Rate (CPU / Size)</SectionLabel>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#101319] rounded-md border border-[#242A36]">
              {([22050, 44100, 48000] as const).map((sr) => (
                <button
                  key={sr}
                  type="button"
                  onClick={() => onChange({ sampleRate: sr })}
                  className={`py-1.5 text-xs font-mono tabular-nums rounded transition-colors cursor-pointer ${
                    config.sampleRate === sr
                      ? 'bg-[#252C3B] text-white font-medium'
                      : 'text-[#8B95A7] hover:text-[#E6E9EF]'
                  }`}
                >
                  {(sr / 1000).toFixed(sr === 44100 ? 1 : 0)} kHz
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onDownloadWav}
            className="w-full py-2.5 px-3 rounded-md bg-[#191D26] hover:bg-[#232938] border border-[#2A3242] text-xs font-semibold text-sky-300 transition-colors cursor-pointer"
          >
            Download Synced Audio (.WAV)
          </button>
        </div>
      </div>
    );
  }

  // CPU & Performance Trade-off Manager
  const budgetMs = 1000 / config.fps;
  const loadPct = Math.min(100, (avgFrameMs / budgetMs) * 100);
  const loadLabel = loadPct < 45 ? 'Low Load' : loadPct < 80 ? 'Balanced' : 'Heavy Load';
  const loadColor = loadPct < 45 ? 'bg-emerald-500' : loadPct < 80 ? 'bg-amber-500' : 'bg-rose-500';
  const loadText = loadPct < 45 ? 'text-emerald-400' : loadPct < 80 ? 'text-amber-400' : 'text-rose-400';
  const estSizeMb = estimateVideoSizeMb(config, timeline.totalDuration);

  return (
    <div className="space-y-5">
      <div className="p-3.5 rounded-md bg-[#101319] border border-[#242A36] space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#D6DCE6]">Live Frame Budget</span>
          <span className={`font-medium ${loadText}`}>{loadLabel}</span>
        </div>
        <div className="h-2 w-full rounded-full bg-[#1F2531] overflow-hidden">
          <div
            className={`h-full transition-all duration-200 ${loadColor}`}
            style={{ width: `${Math.max(4, loadPct)}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#8B95A7]">
          <span>Draw: {avgFrameMs.toFixed(1)} ms / frame</span>
          <span>Target: {budgetMs.toFixed(1)} ms ({config.fps} fps)</span>
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#8B95A7] pt-1 border-t border-[#1D222D]">
          <span>Est. Video Size: {estSizeMb.toFixed(1)} MB</span>
          <span>Export: {config.width}×{config.height}</span>
        </div>
      </div>

      <div>
        <SectionLabel>Performance Profile</SectionLabel>
        <div className="space-y-1.5">
          {CPU_PRESETS.map((p) => {
            const active = config.cpuPreset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onChange(p.apply)}
                className={`w-full text-left px-3 py-2.5 rounded-md border transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-500/15 border-sky-500 text-sky-100'
                    : 'bg-[#191D26] border-[#242A36] text-[#C8D0DC] hover:bg-[#222836]'
                }`}
              >
                <div className="text-xs font-semibold">{p.label}</div>
                <div className="text-[11px] text-[#8B95A7] mt-0.5 font-mono tabular-nums">
                  {p.summary}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-t border-[#242A36] pt-4 space-y-3">
        <SectionLabel>Fine-Grained Trade-offs</SectionLabel>

        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-[#B8C1D1]">Preview scale</span>
            <span className="text-[11px] text-[#7D8799]">Export stays full res</span>
          </div>
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#101319] rounded-md border border-[#242A36]">
            {([0.5, 0.75, 1] as const).map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => onChange({ previewScale: sc })}
                className={`py-1.5 text-xs font-mono tabular-nums rounded transition-colors cursor-pointer ${
                  config.previewScale === sc
                    ? 'bg-[#252C3B] text-white font-medium'
                    : 'text-[#8B95A7] hover:text-[#E6E9EF]'
                }`}
              >
                {sc}×
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs text-[#B8C1D1] mb-1.5">Frame rate (FPS)</div>
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#101319] rounded-md border border-[#242A36]">
            {([24, 30, 60] as const).map((fps) => (
              <button
                key={fps}
                type="button"
                onClick={() => onChange({ fps })}
                className={`py-1.5 text-xs font-mono tabular-nums rounded transition-colors cursor-pointer ${
                  config.fps === fps
                    ? 'bg-[#252C3B] text-white font-medium'
                    : 'text-[#8B95A7] hover:text-[#E6E9EF]'
                }`}
              >
                {fps} fps
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs text-[#B8C1D1] mb-1.5">Window shadow quality</div>
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#101319] rounded-md border border-[#242A36]">
            {([
              { id: 'off', label: 'Off' },
              { id: 'fast', label: 'Fast' },
              { id: 'high', label: 'High' },
            ] as Array<{ id: ShadowQuality; label: string }>).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onChange({ shadowQuality: s.id })}
                className={`py-1.5 text-xs rounded transition-colors cursor-pointer ${
                  config.shadowQuality === s.id
                    ? 'bg-[#252C3B] text-white font-medium'
                    : 'text-[#8B95A7] hover:text-[#E6E9EF]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs text-[#B8C1D1] mb-1.5">Export bitrate</div>
          <div className="grid grid-cols-4 gap-1 p-1 bg-[#101319] rounded-md border border-[#242A36]">
            {([2.5, 5, 10, 18] as const).map((mbps) => (
              <button
                key={mbps}
                type="button"
                onClick={() => onChange({ videoBitrateMbps: mbps })}
                className={`py-1.5 text-xs font-mono tabular-nums rounded transition-colors cursor-pointer ${
                  config.videoBitrateMbps === mbps
                    ? 'bg-[#252C3B] text-white font-medium'
                    : 'text-[#8B95A7] hover:text-[#E6E9EF]'
                }`}
              >
                {mbps}M
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="border-t border-[#242A36] pt-4 space-y-1">
        <ToggleRow
          label="Cache static backdrop"
          hint="Reuses offscreen canvas — major CPU win"
          checked={config.cacheBackdrop}
          onChange={(v) => onChange({ cacheBackdrop: v })}
        />
        <ToggleRow
          label="Cache syntax tokens"
          hint="Tokenizes only when code changes"
          checked={config.cacheTokens}
          onChange={(v) => onChange({ cacheTokens: v })}
        />
        <ToggleRow
          label="Auto-throttle preview"
          hint="Drops preview scale if frames run slow"
          checked={config.autoThrottlePreview}
          onChange={(v) => onChange({ autoThrottlePreview: v })}
        />
      </div>
    </div>
  );
}
