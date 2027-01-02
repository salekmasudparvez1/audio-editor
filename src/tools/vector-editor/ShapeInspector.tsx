import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowUp,
  ClipboardPaste,
  Copy,
  Crosshair,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  ImagePlus,
  Lock,
  MousePointerClick,
  Plus,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { evaluateLayerProps, findKeyframeAtTime } from './easingEngine.ts';
import {
  createLayerFromFile,
  createLayerFromImageUrl,
  isSvgString,
  readOptimizedImageForReplace,
} from './mediaImport.ts';
import {
  nodesToPathData,
  parsePathToNodes,
  reversePathData,
  smoothExistingNodes,
} from './pathUtils.ts';
import {
  MORPH_TARGETS,
  SHAPE_PALETTE,
  VECTOR_TEMPLATES,
  sanitizeAndParseSvg,
} from './templates.ts';
import {
  VECTOR_EASING_PRESETS,
  VECTOR_MOTION_PRESETS,
  VECTOR_SCREEN_PRESETS,
  type CubicBezierPoints,
  type VectorBgMode,
  type VectorBrandKit,
  type VectorEasingId,
  type VectorInspectorTab,
  type VectorKeyframeProps,
  type VectorLayer,
  type VectorMotionPresetId,
  type VectorProject,
  type VectorShapeKind,
  type VectorStrokeCap,
  type VectorStrokeDash,
  type VectorStrokeJoin,
} from './types.ts';

interface ShapeInspectorProps {
  project: VectorProject;
  currentTime: number;
  selectedIds: string[];
  activeTab: VectorInspectorTab;
  brandKit: VectorBrandKit;
  onUpdateProject: (patch: Partial<VectorProject>, pushHistory?: boolean) => void;
  onSelect: (id: string | null, additive?: boolean) => void;
  onAddShape: (kind: VectorShapeKind) => void;
  onImportLayer: (layer: VectorLayer) => void;
  onUpdateLayerMeta: (layerId: string, patch: Partial<VectorLayer>, pushHistory?: boolean) => void;
  onUpdateLayerProps: (layerId: string, patch: Partial<VectorKeyframeProps>, pushHistory?: boolean) => void;
  onUpdateKeyframeEasing: (layerId: string, kfId: string, easing: VectorEasingId, bezier?: CubicBezierPoints) => void;
  onApplyMotionPreset: (layerId: string, preset: VectorMotionPresetId) => void;
  onReorderLayer: (layerId: string, dir: 'up' | 'down') => void;
  onDuplicateLayer: (layerId: string) => void;
  onDeleteLayer: (layerId: string) => void;
  onAlignSelected: (mode: 'left' | 'center-x' | 'right' | 'top' | 'center-y' | 'bottom') => void;
  onApplyTemplate: (templateId: string) => void;
  onUpdateBrandKit: (next: VectorBrandKit) => void;
  onEditNodes?: () => void;
  onCenterLayer?: (layerId: string) => void;
  onFlipLayer?: (layerId: string, axis: 'x' | 'y') => void;
  onCopyStyle?: (layerId: string) => void;
  onPasteStyle?: (layerId: string) => void;
  hasCopiedStyle?: boolean;
  onToast: (msg: string) => void;
}

const BG_OPTIONS: Array<{ id: VectorBgMode; label: string }> = [
  { id: 'solid', label: 'Solid' },
  { id: 'gradient', label: 'Gradient' },
  { id: 'grid', label: 'Grid' },
  { id: 'dots', label: 'Dots' },
  { id: 'transparent', label: 'Alpha' },
  { id: 'chroma-green', label: 'Chroma G' },
  { id: 'chroma-blue', label: 'Chroma B' },
];

const FONT_OPTIONS = ['Plus Jakarta Sans', 'JetBrains Mono', 'Inter', 'Space Grotesk', 'Georgia'];

function CubicBezierEditor({
  value,
  onChange,
}: {
  value: CubicBezierPoints;
  onChange: (next: CubicBezierPoints) => void;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState<'p1' | 'p2' | null>(null);
  const [x1, y1, x2, y2] = value;

  const size = 148;
  const pad = 20;
  const inner = size - pad * 2;
  const toSvgX = (v: number) => pad + v * inner;
  const toSvgY = (v: number) => pad + (1 - v) * inner;

  const handleMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, ((e.clientX - rect.left) / rect.width * size - pad) / inner));
    const ny = Math.max(-0.4, Math.min(1.4, 1 - ((e.clientY - rect.top) / rect.height * size - pad) / inner));
    if (dragging === 'p1') {
      onChange([Number(nx.toFixed(2)), Number(ny.toFixed(2)), x2, y2]);
    } else {
      onChange([x1, y1, Number(nx.toFixed(2)), Number(ny.toFixed(2))]);
    }
  };

  return (
    <div className="bg-[#0F1116] border border-[#232732] rounded-lg p-2.5 flex items-center gap-3">
      <svg
        ref={svgRef}
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="shrink-0 bg-[#151821] rounded border border-[#262B38] touch-none select-none cursor-crosshair"
        onPointerMove={handleMove}
        onPointerUp={() => setDragging(null)}
        onPointerCancel={() => setDragging(null)}
      >
        <rect x={pad} y={pad} width={inner} height={inner} fill="none" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
        <line x1={toSvgX(0)} y1={toSvgY(0)} x2={toSvgX(1)} y2={toSvgY(1)} stroke="rgba(255,255,255,0.12)" strokeWidth={1} />
        <line x1={toSvgX(0)} y1={toSvgY(0)} x2={toSvgX(x1)} y2={toSvgY(y1)} stroke="rgba(249,115,22,0.55)" strokeWidth={1.5} />
        <line x1={toSvgX(1)} y1={toSvgY(1)} x2={toSvgX(x2)} y2={toSvgY(y2)} stroke="rgba(56,189,248,0.55)" strokeWidth={1.5} />
        <path
          d={`M ${toSvgX(0)} ${toSvgY(0)} C ${toSvgX(x1)} ${toSvgY(y1)}, ${toSvgX(x2)} ${toSvgY(y2)}, ${toSvgX(1)} ${toSvgY(1)}`}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={2.5}
        />
        <circle
          cx={toSvgX(x1)}
          cy={toSvgY(y1)}
          r={6}
          fill="#F97316"
          stroke="#FFFFFF"
          strokeWidth={1.5}
          onPointerDown={(e) => {
            e.stopPropagation();
            svgRef.current?.setPointerCapture(e.pointerId);
            setDragging('p1');
          }}
        />
        <circle
          cx={toSvgX(x2)}
          cy={toSvgY(y2)}
          r={6}
          fill="#38BDF8"
          stroke="#FFFFFF"
          strokeWidth={1.5}
          onPointerDown={(e) => {
            e.stopPropagation();
            svgRef.current?.setPointerCapture(e.pointerId);
            setDragging('p2');
          }}
        />
      </svg>
      <div className="min-w-0 flex-1 space-y-1.5 text-[11px]">
        <div className="text-[#E6E9EF] font-medium">Custom Bézier</div>
        <div className="font-mono text-[10px] text-[#9CA3B0] break-all">
          ({x1}, {y1}, {x2}, {y2})
        </div>
        <p className="text-[10px] text-[#7D8594] leading-snug">Drag the orange and blue handles to tune the motion curve.</p>
      </div>
    </div>
  );
}

export function ShapeInspector({
  project,
  currentTime,
  selectedIds,
  activeTab,
  brandKit,
  onUpdateProject,
  onSelect,
  onAddShape,
  onImportLayer,
  onUpdateLayerMeta,
  onUpdateLayerProps,
  onUpdateKeyframeEasing,
  onApplyMotionPreset,
  onReorderLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onAlignSelected,
  onApplyTemplate,
  onUpdateBrandKit,
  onEditNodes,
  onCenterLayer,
  onFlipLayer,
  onCopyStyle,
  onPasteStyle,
  hasCopiedStyle,
  onToast,
}: ShapeInspectorProps) {
  const [svgModalOpen, setSvgModalOpen] = useState(false);
  const [rawSvgText, setRawSvgText] = useState('');
  const [showRawPath, setShowRawPath] = useState(false);
  const [newSwatch, setNewSwatch] = useState('#F97316');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const primaryId = selectedIds[selectedIds.length - 1] ?? null;
  const selectedLayer = project.layers.find((l) => l.id === primaryId) ?? null;
  const activeProps = selectedLayer ? evaluateLayerProps(selectedLayer, currentTime) : null;
  const sortedKfs = selectedLayer ? [...selectedLayer.keyframes].sort((a, b) => a.time - b.time) : [];
  const rawActiveKf = selectedLayer ? findKeyframeAtTime(selectedLayer, currentTime, 0.12) : undefined;
  // Easing on keyframe k controls the transition ending at k. If at keyframe 0, target keyframe 1 so edits show visually.
  const activeKf =
    rawActiveKf && sortedKfs.length >= 2 && rawActiveKf.id === sortedKfs[0].id
      ? sortedKfs[1]
      : rawActiveKf ?? sortedKfs[sortedKfs.length - 1];

  const replaceImgRef = useRef<HTMLInputElement | null>(null);

  const handleImportMarkup = async () => {
    const val = rawSvgText.trim();
    if (!val) return;
    if (isSvgString(val)) {
      const { layer, error } = sanitizeAndParseSvg(val, project.width / 2, project.height / 2, project.duration);
      if (error || !layer) {
        onToast(error || 'Could not parse SVG markup.');
        return;
      }
      onImportLayer(layer);
      setRawSvgText('');
      setSvgModalOpen(false);
      onToast('SVG added onto stage.');
      return;
    }
    if (/^(data:image\/|https?:\/\/)/i.test(val)) {
      const { layer, error } = await createLayerFromImageUrl(val, 'Imported Image', project.width, project.height, project.duration);
      if (error || !layer) {
        onToast(error || 'Could not load image URL.');
        return;
      }
      onImportLayer(layer);
      setRawSvgText('');
      setSvgModalOpen(false);
      onToast('Photo added onto stage.');
      return;
    }
    onToast('Paste valid <svg> markup or an image URL.');
  };

  const handleUploadSvgFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    let added = 0;
    let lastErr: string | undefined;
    for (const file of files.slice(0, 6)) {
      const { layer, error } = await createLayerFromFile(file, project.width, project.height, project.duration);
      if (layer) {
        onImportLayer(layer);
        added++;
      } else if (error) {
        lastErr = error;
      }
    }
    if (added > 0) {
      setSvgModalOpen(false);
      onToast(added === 1 ? 'Added onto stage' : `Added ${added} items onto stage`);
    } else {
      onToast(lastErr || 'Choose any PNG, JPG, WebP, GIF, or SVG file.');
    }
  };

  const currentBezier: CubicBezierPoints =
    activeKf?.bezier ??
    VECTOR_EASING_PRESETS.find((e) => e.id === activeKf?.easing)?.bezier ??
    [0.2, 0, 0, 1];

  return (
    <div className="space-y-4 text-xs text-[#E6E9EF]">
      {/* TEMPLATES TAB */}
      {activeTab === 'templates' ? (
        <div className="space-y-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7] mb-2">
              Creator Templates
            </div>
            <div className="space-y-2">
              {VECTOR_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onApplyTemplate(tpl.id)}
                  className="w-full text-left p-3 rounded-lg bg-[#191C24] hover:bg-[#202430] border border-[#262B38] hover:border-orange-500/50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#F1F3F7]">{tpl.name}</span>
                    <Sparkles className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                  </div>
                  <p className="text-[11px] text-[#9CA3B0] mt-0.5">{tpl.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#232732]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">Quick Add Shapes</span>
              <button
                type="button"
                onClick={() => setSvgModalOpen(true)}
                className="text-[11px] text-orange-400 hover:text-orange-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                Photo / SVG
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {SHAPE_PALETTE.map((s) => (
                <button
                  key={s.kind}
                  type="button"
                  onClick={() => onAddShape(s.kind)}
                  className="px-2.5 py-2 rounded-md bg-[#191C24] hover:bg-[#232836] border border-[#262B38] text-[11px] text-left text-[#D7DCE5] cursor-pointer truncate"
                >
                  + {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* LAYERS & STAGE TAB */}
      {activeTab === 'layers' ? (
        <div className="space-y-4">
          {/* Layer Stack */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">
                Layers ({project.layers.length})
              </span>
              <button
                type="button"
                onClick={() => setSvgModalOpen(true)}
                className="px-2 py-1 rounded bg-[#1D212B] hover:bg-[#262B38] border border-[#2C3140] text-[11px] text-orange-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <Upload className="w-3 h-3" />
                SVG
              </button>
            </div>

            {selectedIds.length >= 2 ? (
              <div className="mb-2 p-2 rounded-lg bg-[#191C24] border border-orange-500/35 flex items-center justify-between gap-1">
                <span className="text-[10px] text-orange-300 font-medium pl-1">Align</span>
                <div className="flex items-center gap-0.5">
                  {[
                    { id: 'left' as const, icon: AlignStartVertical, title: 'Align left' },
                    { id: 'center-x' as const, icon: AlignCenterHorizontal, title: 'Center horizontally' },
                    { id: 'right' as const, icon: AlignEndVertical, title: 'Align right' },
                    { id: 'top' as const, icon: AlignStartHorizontal, title: 'Align top' },
                    { id: 'center-y' as const, icon: AlignCenterVertical, title: 'Center vertically' },
                    { id: 'bottom' as const, icon: AlignEndHorizontal, title: 'Align bottom' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      title={item.title}
                      onClick={() => onAlignSelected(item.id)}
                      className="p-1.5 rounded hover:bg-[#282D3B] text-[#C8CFD9] hover:text-white cursor-pointer"
                    >
                      <item.icon className="w-3.5 h-3.5" />
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="space-y-1 max-h-56 overflow-y-auto studio-scroll pr-0.5">
              {[...project.layers].reverse().map((layer) => {
                const isSel = selectedIds.includes(layer.id);
                return (
                  <div
                    key={layer.id}
                    onClick={(e) => onSelect(layer.id, e.shiftKey || e.metaKey || e.ctrlKey)}
                    className={`group flex items-center gap-1.5 px-2.5 py-2 rounded-md border cursor-pointer transition-colors ${
                      isSel
                        ? 'bg-orange-500/15 border-orange-500/50 text-white'
                        : 'bg-[#171A22] border-[#242834] text-[#B8C0CE] hover:bg-[#1E222D]'
                    }`}
                  >
                    <span className="flex-1 truncate text-[11px] font-medium">{layer.name}</span>
                    <button
                      type="button"
                      title="Bring forward"
                      onClick={(e) => {
                        e.stopPropagation();
                        onReorderLayer(layer.id, 'up');
                      }}
                      className="p-1 rounded hover:bg-black/30 text-[#8B95A7] hover:text-white cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title="Send backward"
                      onClick={(e) => {
                        e.stopPropagation();
                        onReorderLayer(layer.id, 'down');
                      }}
                      className="p-1 rounded hover:bg-black/30 text-[#8B95A7] hover:text-white cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title={layer.hidden ? 'Show' : 'Hide'}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateLayerMeta(layer.id, { hidden: !layer.hidden });
                      }}
                      className="p-1 rounded hover:bg-black/30 text-[#8B95A7] hover:text-white cursor-pointer"
                    >
                      {layer.hidden ? <EyeOff className="w-3 h-3 text-rose-400" /> : <Eye className="w-3 h-3" />}
                    </button>
                    <button
                      type="button"
                      title={layer.locked ? 'Unlock' : 'Lock'}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateLayerMeta(layer.id, { locked: !layer.locked });
                      }}
                      className="p-1 rounded hover:bg-black/30 text-[#8B95A7] hover:text-white cursor-pointer"
                    >
                      {layer.locked ? <Lock className="w-3 h-3 text-amber-400" /> : <Unlock className="w-3 h-3" />}
                    </button>
                  </div>
                );
              })}
            </div>
            {selectedLayer ? (
              <div className="mt-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onDuplicateLayer(selectedLayer.id)}
                  className="flex-1 py-1.5 rounded-md bg-[#1B1F29] hover:bg-[#252A38] border border-[#2A2F3D] text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteLayer(selectedLayer.id)}
                  className="flex-1 py-1.5 rounded-md bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  Delete
                </button>
              </div>
            ) : null}
          </div>

          {/* Stage / Canvas Settings */}
          <div className="pt-3 border-t border-[#232732] space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">Stage &amp; Safe Zones</div>

            <div className="grid grid-cols-2 gap-1.5">
              {VECTOR_SCREEN_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    onUpdateProject(
                      p.id === 'custom'
                        ? { screenPreset: p.id }
                        : { screenPreset: p.id, width: p.width, height: p.height }
                    )
                  }
                  className={`px-2 py-1.5 rounded-md border text-[11px] text-left cursor-pointer ${
                    project.screenPreset === p.id
                      ? 'bg-orange-500/15 border-orange-500/60 text-orange-200'
                      : 'bg-[#171A22] border-[#262B38] text-[#B8C0CE] hover:bg-[#1E222D]'
                  }`}
                >
                  <span className="font-semibold">{p.aspect}</span> · {p.label}
                </button>
              ))}
            </div>

            {project.screenPreset === 'custom' ? (
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[10px] text-[#8B95A7]">Width (px)</span>
                  <input
                    type="number"
                    min={320}
                    max={3840}
                    value={project.width}
                    onChange={(e) => onUpdateProject({ width: Math.max(320, Number(e.target.value) || 1280) })}
                    className="w-full px-2 py-1.5 rounded bg-[#0F1116] border border-[#262B38] font-mono text-[11px]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[#8B95A7]">Height (px)</span>
                  <input
                    type="number"
                    min={320}
                    max={3840}
                    value={project.height}
                    onChange={(e) => onUpdateProject({ height: Math.max(320, Number(e.target.value) || 720) })}
                    className="w-full px-2 py-1.5 rounded bg-[#0F1116] border border-[#262B38] font-mono text-[11px]"
                  />
                </label>
              </div>
            ) : null}

            {/* Background Mode */}
            <div className="space-y-1.5">
              <span className="text-[10px] text-[#8B95A7]">Background</span>
              <div className="grid grid-cols-4 gap-1">
                {BG_OPTIONS.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => onUpdateProject({ bgMode: bg.id })}
                    className={`px-1.5 py-1.5 rounded border text-[10px] cursor-pointer ${
                      project.bgMode === bg.id
                        ? 'bg-orange-500/15 border-orange-500/60 text-orange-200'
                        : 'bg-[#171A22] border-[#262B38] text-[#9CA3B0] hover:bg-[#1E222D]'
                    }`}
                  >
                    {bg.label}
                  </button>
                ))}
              </div>
              {project.bgMode === 'solid' || project.bgMode === 'grid' || project.bgMode === 'dots' || project.bgMode === 'gradient' ? (
                <div className="flex items-center gap-2 pt-1">
                  <label className="flex items-center gap-1.5 text-[10px] text-[#9CA3B0]">
                    <input
                      type="color"
                      value={project.bgColor}
                      onChange={(e) => onUpdateProject({ bgColor: e.target.value }, false)}
                      className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                    />
                    Base
                  </label>
                  {project.bgMode === 'gradient' ? (
                    <label className="flex items-center gap-1.5 text-[10px] text-[#9CA3B0]">
                      <input
                        type="color"
                        value={project.bgGradientEnd}
                        onChange={(e) => onUpdateProject({ bgGradientEnd: e.target.value }, false)}
                        className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                      />
                      End
                    </label>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Safe zones & snapping */}
            <div className="space-y-2 pt-1">
              <label className="flex items-center justify-between text-[11px] cursor-pointer">
                <span className="text-[#C8CFD9]">Safe-zone overlay</span>
                <input
                  type="checkbox"
                  checked={project.showSafeZones}
                  onChange={(e) => onUpdateProject({ showSafeZones: e.target.checked })}
                  className="accent-orange-500"
                />
              </label>
              {project.showSafeZones ? (
                <div className="flex gap-1">
                  {(['reels', 'shorts', 'tiktok'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onUpdateProject({ safeZoneStyle: st })}
                      className={`flex-1 py-1 rounded border text-[10px] capitalize cursor-pointer ${
                        project.safeZoneStyle === st
                          ? 'bg-rose-500/20 border-rose-500/50 text-rose-200'
                          : 'bg-[#171A22] border-[#262B38] text-[#9CA3B0]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              ) : null}
              <label className="flex items-center justify-between text-[11px] cursor-pointer">
                <span className="text-[#C8CFD9]">Snap to grid</span>
                <input
                  type="checkbox"
                  checked={project.snapToGrid}
                  onChange={(e) => onUpdateProject({ snapToGrid: e.target.checked })}
                  className="accent-orange-500"
                />
              </label>
              <label className="flex items-center justify-between text-[11px] cursor-pointer">
                <span className="text-[#C8CFD9]">Snap to beat markers</span>
                <input
                  type="checkbox"
                  checked={project.snapToBeats}
                  onChange={(e) => onUpdateProject({ snapToBeats: e.target.checked })}
                  className="accent-orange-500"
                />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-[10px] text-[#9CA3B0]">
                  <span>Clip duration</span>
                  <span className="font-mono text-white">{project.duration.toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min={1.5}
                  max={12}
                  step={0.1}
                  value={project.duration}
                  onChange={(e) => onUpdateProject({ duration: Number(e.target.value) }, false)}
                  className="w-full accent-orange-500"
                />
              </label>
            </div>
          </div>
        </div>
      ) : null}

      {/* PROPERTIES TAB */}
      {activeTab === 'properties' ? (
        !selectedLayer || !activeProps ? (
          <div className="p-4 rounded-lg bg-[#171A22] border border-[#242834] text-center text-[#8B95A7]">
            Select a shape on the canvas or in Layers to edit its properties.
          </div>
        ) : (
          <div className="space-y-4">
            {/* Pro Quick Actions */}
            {onCenterLayer || onFlipLayer || onCopyStyle || onPasteStyle ? (
              <div className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-[#0F1116] border border-[#232732]">
                {onCenterLayer ? (
                  <button
                    type="button"
                    title="Center on stage"
                    onClick={() => onCenterLayer(selectedLayer.id)}
                    className="py-1.5 rounded bg-[#181B24] hover:bg-[#232836] text-[#C8CFD9] hover:text-white flex flex-col items-center gap-0.5 text-[9px] cursor-pointer"
                  >
                    <Crosshair className="w-3 h-3 text-orange-400" />
                    Center
                  </button>
                ) : null}
                {onFlipLayer ? (
                  <>
                    <button
                      type="button"
                      title="Flip horizontally"
                      onClick={() => onFlipLayer(selectedLayer.id, 'x')}
                      className="py-1.5 rounded bg-[#181B24] hover:bg-[#232836] text-[#C8CFD9] hover:text-white flex flex-col items-center gap-0.5 text-[9px] cursor-pointer"
                    >
                      <FlipHorizontal2 className="w-3 h-3" />
                      Flip H
                    </button>
                    <button
                      type="button"
                      title="Flip vertically"
                      onClick={() => onFlipLayer(selectedLayer.id, 'y')}
                      className="py-1.5 rounded bg-[#181B24] hover:bg-[#232836] text-[#C8CFD9] hover:text-white flex flex-col items-center gap-0.5 text-[9px] cursor-pointer"
                    >
                      <FlipVertical2 className="w-3 h-3" />
                      Flip V
                    </button>
                  </>
                ) : null}
                {onCopyStyle ? (
                  <button
                    type="button"
                    title="Copy layer style"
                    onClick={() => onCopyStyle(selectedLayer.id)}
                    className="py-1.5 rounded bg-[#181B24] hover:bg-[#232836] text-[#C8CFD9] hover:text-white flex flex-col items-center gap-0.5 text-[9px] cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    Copy
                  </button>
                ) : null}
                {onPasteStyle ? (
                  <button
                    type="button"
                    title={hasCopiedStyle ? 'Paste copied style' : 'Copy a layer style first'}
                    disabled={!hasCopiedStyle}
                    onClick={() => onPasteStyle(selectedLayer.id)}
                    className="py-1.5 rounded bg-[#181B24] hover:bg-[#232836] disabled:opacity-35 text-[#C8CFD9] hover:text-white flex flex-col items-center gap-0.5 text-[9px] cursor-pointer"
                  >
                    <ClipboardPaste className="w-3 h-3 text-orange-400" />
                    Paste
                  </button>
                ) : null}
              </div>
            ) : null}

            {/* Name & Text */}
            <div className="space-y-2">
              <label className="block space-y-1">
                <span className="text-[10px] text-[#8B95A7]">Layer Name</span>
                <input
                  type="text"
                  value={selectedLayer.name}
                  onChange={(e) => onUpdateLayerMeta(selectedLayer.id, { name: e.target.value }, false)}
                  className="w-full px-2.5 py-1.5 rounded bg-[#0F1116] border border-[#262B38] text-[12px]"
                />
              </label>
              {(selectedLayer.kind === 'text' || selectedLayer.kind === 'badge') ? (
                <>
                  <label className="block space-y-1">
                    <span className="text-[10px] text-[#8B95A7]">Text</span>
                    <input
                      type="text"
                      value={selectedLayer.text || ''}
                      onChange={(e) => onUpdateLayerMeta(selectedLayer.id, { text: e.target.value }, false)}
                      className="w-full px-2.5 py-1.5 rounded bg-[#0F1116] border border-[#262B38] text-[12px]"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10px] text-[#8B95A7]">Font</span>
                      <select
                        value={selectedLayer.fontFamily || 'Plus Jakarta Sans'}
                        onChange={(e) => onUpdateLayerMeta(selectedLayer.id, { fontFamily: e.target.value })}
                        className="w-full px-2 py-1.5 rounded bg-[#0F1116] border border-[#262B38] text-[11px]"
                      >
                        {FONT_OPTIONS.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-[#8B95A7]">Font size</span>
                      <input
                        type="number"
                        min={12}
                        max={180}
                        value={selectedLayer.fontSize || 28}
                        onChange={(e) => onUpdateLayerMeta(selectedLayer.id, { fontSize: Number(e.target.value) || 28 })}
                        className="w-full px-2 py-1.5 rounded bg-[#0F1116] border border-[#262B38] font-mono text-[11px]"
                      />
                    </label>
                  </div>
                </>
              ) : null}
              {selectedLayer.kind === 'image' && selectedLayer.imageUrl ? (
                <div className="p-2.5 rounded-lg bg-[#0F1116] border border-[#232732] space-y-2">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={selectedLayer.imageUrl}
                      alt={selectedLayer.name}
                      className="w-11 h-11 rounded-md object-cover border border-[#2A303E] bg-[#161922] shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-[10px] text-[#9CA3B0] font-mono">
                        {selectedLayer.width}×{selectedLayer.height}px
                      </div>
                      <button
                        type="button"
                        onClick={() => replaceImgRef.current?.click()}
                        className="px-2 py-1 rounded bg-[#1C202B] hover:bg-[#272D3D] border border-[#2E3446] text-[10px] text-orange-200 font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Upload className="w-3 h-3" />
                        Replace Photo
                      </button>
                      <input
                        ref={replaceImgRef}
                        type="file"
                        accept="image/*,.png,.jpg,.jpeg,.webp,.gif,.avif,.bmp"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          const next = await readOptimizedImageForReplace(file);
                          if (!next) {
                            onToast('Could not read replacement image.');
                            return;
                          }
                          const newH = Math.max(40, Math.round(selectedLayer.width / Math.max(0.2, next.aspect)));
                          onUpdateLayerMeta(selectedLayer.id, { imageUrl: next.imageUrl, height: newH }, true);
                          onToast('Replaced photo (keyframes kept)');
                        }}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { label: 'Sharp', r: 0 },
                      { label: 'Card', r: 24 },
                      { label: 'Circle', r: 999 },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => onUpdateLayerMeta(selectedLayer.id, { cornerRadius: opt.r }, true)}
                        className={`py-1 rounded text-[10px] border cursor-pointer ${
                          selectedLayer.cornerRadius === opt.r
                            ? 'bg-orange-500/20 border-orange-500/50 text-orange-200'
                            : 'bg-[#171A23] border-[#262B38] text-[#9CA3B0] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Transform */}
            <div className="pt-3 border-t border-[#232732] space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">Transform</div>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[10px] text-[#8B95A7]">X</span>
                  <input
                    type="number"
                    value={Math.round(activeProps.x)}
                    onChange={(e) => onUpdateLayerProps(selectedLayer.id, { x: Number(e.target.value) || 0 }, false)}
                    className="w-full px-2 py-1 rounded bg-[#0F1116] border border-[#262B38] font-mono text-[11px]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[#8B95A7]">Y</span>
                  <input
                    type="number"
                    value={Math.round(activeProps.y)}
                    onChange={(e) => onUpdateLayerProps(selectedLayer.id, { y: Number(e.target.value) || 0 }, false)}
                    className="w-full px-2 py-1 rounded bg-[#0F1116] border border-[#262B38] font-mono text-[11px]"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <div className="flex justify-between text-[10px] text-[#9CA3B0]">
                  <span>Scale</span>
                  <span className="font-mono text-white">{activeProps.scaleX.toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={2.6}
                  step={0.05}
                  value={activeProps.scaleX}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    onUpdateLayerProps(selectedLayer.id, { scaleX: v, scaleY: v }, false);
                  }}
                  className="w-full accent-orange-500"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <div className="flex justify-between text-[10px] text-[#9CA3B0]">
                    <span>Rotate</span>
                    <span className="font-mono text-white">{Math.round(activeProps.rotation)}°</span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={activeProps.rotation}
                    onChange={(e) => onUpdateLayerProps(selectedLayer.id, { rotation: Number(e.target.value) }, false)}
                    className="w-full accent-orange-500"
                  />
                </label>
                <label className="block space-y-1">
                  <div className="flex justify-between text-[10px] text-[#9CA3B0]">
                    <span>Skew X</span>
                    <span className="font-mono text-white">{Math.round(activeProps.skewX)}°</span>
                  </div>
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    value={activeProps.skewX}
                    onChange={(e) => onUpdateLayerProps(selectedLayer.id, { skewX: Number(e.target.value) }, false)}
                    className="w-full accent-orange-500"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <div className="flex justify-between text-[10px] text-[#9CA3B0]">
                  <span>Opacity</span>
                  <span className="font-mono text-white">{Math.round(activeProps.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={activeProps.opacity}
                  onChange={(e) => onUpdateLayerProps(selectedLayer.id, { opacity: Number(e.target.value) }, false)}
                  className="w-full accent-orange-500"
                />
              </label>
            </div>

            {/* Colors, Stroke & Shadow */}
            <div className="pt-3 border-t border-[#232732] space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">Style &amp; Shadow</div>
              <div className="grid grid-cols-3 gap-2">
                <div className="flex flex-col gap-1 text-[10px] text-[#9CA3B0]">
                  <div className="flex items-center justify-between">
                    <span>Fill</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLayerProps(
                          selectedLayer.id,
                          { fill: activeProps.fill === 'none' ? '#F97316' : 'none' },
                          true
                        )
                      }
                      className={`text-[9px] px-1 rounded cursor-pointer ${
                        activeProps.fill === 'none' ? 'bg-orange-500/20 text-orange-300' : 'text-[#7D8594] hover:text-white'
                      }`}
                    >
                      {activeProps.fill === 'none' ? 'Off' : 'None'}
                    </button>
                  </div>
                  <input
                    type="color"
                    value={activeProps.fill === 'none' ? '#000000' : activeProps.fill}
                    onChange={(e) => onUpdateLayerProps(selectedLayer.id, { fill: e.target.value }, false)}
                    className={`w-full h-7 rounded bg-transparent border border-[#2C3140] cursor-pointer ${
                      activeProps.fill === 'none' ? 'opacity-40' : ''
                    }`}
                  />
                </div>
                <div className="flex flex-col gap-1 text-[10px] text-[#9CA3B0]">
                  <div className="flex items-center justify-between">
                    <span>Stroke</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLayerProps(
                          selectedLayer.id,
                          { strokeOpacity: activeProps.strokeOpacity > 0.05 ? 0 : 1 },
                          true
                        )
                      }
                      className={`text-[9px] px-1 rounded cursor-pointer ${
                        activeProps.strokeOpacity <= 0.05 ? 'bg-orange-500/20 text-orange-300' : 'text-[#7D8594] hover:text-white'
                      }`}
                    >
                      {activeProps.strokeOpacity <= 0.05 ? 'Off' : 'None'}
                    </button>
                  </div>
                  <input
                    type="color"
                    value={activeProps.stroke === 'none' ? '#FFFFFF' : activeProps.stroke}
                    onChange={(e) =>
                      onUpdateLayerProps(
                        selectedLayer.id,
                        { stroke: e.target.value, strokeOpacity: Math.max(0.4, activeProps.strokeOpacity) },
                        false
                      )
                    }
                    className={`w-full h-7 rounded bg-transparent border border-[#2C3140] cursor-pointer ${
                      activeProps.strokeOpacity <= 0.05 ? 'opacity-40' : ''
                    }`}
                  />
                </div>
                <label className="flex flex-col gap-1 text-[10px] text-[#9CA3B0]">
                  Shadow
                  <input
                    type="color"
                    value={activeProps.shadowColor}
                    onChange={(e) => onUpdateLayerProps(selectedLayer.id, { shadowColor: e.target.value }, false)}
                    className="w-full h-7 rounded bg-transparent border border-[#2C3140] cursor-pointer"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <div className="flex justify-between text-[10px] text-[#9CA3B0]">
                    <span>Stroke W</span>
                    <span className="font-mono text-white">{selectedLayer.strokeWidth}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={24}
                    value={selectedLayer.strokeWidth}
                    onChange={(e) => onUpdateLayerMeta(selectedLayer.id, { strokeWidth: Number(e.target.value) }, false)}
                    className="w-full accent-orange-500"
                  />
                </label>
                <label className="block space-y-1">
                  <div className="flex justify-between text-[10px] text-[#9CA3B0]">
                    <span>Radius</span>
                    <span className="font-mono text-white">{selectedLayer.cornerRadius}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={120}
                    value={Math.min(120, selectedLayer.cornerRadius)}
                    onChange={(e) => onUpdateLayerMeta(selectedLayer.id, { cornerRadius: Number(e.target.value) }, false)}
                    className="w-full accent-orange-500"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <div className="flex justify-between text-[10px] text-[#9CA3B0]">
                    <span>Shadow Blur</span>
                    <span className="font-mono text-white">{selectedLayer.shadowBlur}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    value={selectedLayer.shadowBlur}
                    onChange={(e) => onUpdateLayerMeta(selectedLayer.id, { shadowBlur: Number(e.target.value) }, false)}
                    className="w-full accent-orange-500"
                  />
                </label>
                <label className="block space-y-1">
                  <div className="flex justify-between text-[10px] text-[#9CA3B0]">
                    <span>Shadow Alpha</span>
                    <span className="font-mono text-white">{Math.round(activeProps.shadowOpacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={activeProps.shadowOpacity}
                    onChange={(e) =>
                      onUpdateLayerProps(selectedLayer.id, { shadowOpacity: Number(e.target.value) }, false)
                    }
                    className="w-full accent-orange-500"
                  />
                </label>
              </div>
            </div>

            {/* Pen & Stroke Style */}
            <div className="pt-3 border-t border-[#232732] space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">
                Stroke &amp; Pen Style
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="text-[10px] text-[#8B95A7]">Line Cap</span>
                  <div className="grid grid-cols-3 gap-0.5 bg-[#0F1116] p-0.5 rounded border border-[#262B38]">
                    {(['round', 'butt', 'square'] as VectorStrokeCap[]).map((cap) => (
                      <button
                        key={cap}
                        type="button"
                        onClick={() => onUpdateLayerMeta(selectedLayer.id, { strokeCap: cap })}
                        className={`py-1 rounded text-[9px] capitalize cursor-pointer ${
                          (selectedLayer.strokeCap || 'round') === cap
                            ? 'bg-orange-500/25 text-orange-200 font-semibold'
                            : 'text-[#8B95A7] hover:text-white'
                        }`}
                      >
                        {cap}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-[#8B95A7]">Corner Join</span>
                  <div className="grid grid-cols-3 gap-0.5 bg-[#0F1116] p-0.5 rounded border border-[#262B38]">
                    {(['round', 'miter', 'bevel'] as VectorStrokeJoin[]).map((join) => (
                      <button
                        key={join}
                        type="button"
                        onClick={() => onUpdateLayerMeta(selectedLayer.id, { strokeJoin: join })}
                        className={`py-1 rounded text-[9px] capitalize cursor-pointer ${
                          (selectedLayer.strokeJoin || 'round') === join
                            ? 'bg-orange-500/25 text-orange-200 font-semibold'
                            : 'text-[#8B95A7] hover:text-white'
                        }`}
                      >
                        {join}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-[#8B95A7]">Dash Pattern</span>
                <div className="grid grid-cols-4 gap-1">
                  {(['solid', 'dashed', 'dotted', 'sketch'] as VectorStrokeDash[]).map((dash) => (
                    <button
                      key={dash}
                      type="button"
                      onClick={() => onUpdateLayerMeta(selectedLayer.id, { strokeDash: dash })}
                      className={`py-1.5 rounded border text-[10px] capitalize cursor-pointer ${
                        (selectedLayer.strokeDash || 'solid') === dash
                          ? 'bg-orange-500/15 border-orange-500/60 text-orange-200'
                          : 'bg-[#171A22] border-[#262B38] text-[#9CA3B0] hover:text-white'
                      }`}
                    >
                      {dash}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Stroke Draw & Path Morphing */}
            {(selectedLayer.pathData || selectedLayer.kind === 'rect' || selectedLayer.kind === 'circle') ? (
              <div className="pt-3 border-t border-[#232732] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">
                    Draw, Path &amp; Morph
                  </span>
                  {selectedLayer.pathData && onEditNodes ? (
                    <button
                      type="button"
                      onClick={onEditNodes}
                      className="px-2 py-0.5 rounded bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-200 text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <MousePointerClick className="w-3 h-3" />
                      Edit Nodes
                    </button>
                  ) : null}
                </div>
                <label className="block space-y-1">
                  <div className="flex justify-between text-[10px] text-[#9CA3B0]">
                    <span>Stroke draw reveal</span>
                    <span className="font-mono text-white">{Math.round(activeProps.drawProgress * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={activeProps.drawProgress}
                    onChange={(e) =>
                      onUpdateLayerProps(selectedLayer.id, { drawProgress: Number(e.target.value) }, false)
                    }
                    className="w-full accent-orange-500"
                  />
                </label>
                {selectedLayer.pathData ? (
                  <>
                    <div className="space-y-1">
                      <span className="text-[10px] text-[#8B95A7]">Morph target shape</span>
                      <select
                        value={MORPH_TARGETS.find((m) => m.d === selectedLayer.morphTargetPath)?.id || ''}
                        onChange={(e) => {
                          const target = MORPH_TARGETS.find((m) => m.id === e.target.value);
                          onUpdateLayerMeta(selectedLayer.id, { morphTargetPath: target?.d });
                        }}
                        className="w-full px-2 py-1.5 rounded bg-[#0F1116] border border-[#262B38] text-[11px]"
                      >
                        <option value="">None</option>
                        {MORPH_TARGETS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    {selectedLayer.morphTargetPath ? (
                      <label className="block space-y-1">
                        <div className="flex justify-between text-[10px] text-[#9CA3B0]">
                          <span>Morph amount</span>
                          <span className="font-mono text-white">{Math.round(activeProps.morphAmount * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.02}
                          value={activeProps.morphAmount}
                          onChange={(e) =>
                            onUpdateLayerProps(selectedLayer.id, { morphAmount: Number(e.target.value) }, false)
                          }
                          className="w-full accent-orange-500"
                        />
                      </label>
                    ) : null}
                    <div className="grid grid-cols-3 gap-1 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (!selectedLayer.pathData) return;
                          onUpdateLayerMeta(selectedLayer.id, { pathData: reversePathData(selectedLayer.pathData) });
                          onToast('Reversed draw direction');
                        }}
                        className="px-1.5 py-1.5 rounded bg-[#171A22] hover:bg-[#232836] border border-[#262B38] text-[10px] text-[#CFD4DF] cursor-pointer"
                      >
                        Reverse
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!selectedLayer.pathData) return;
                          const parsed = parsePathToNodes(selectedLayer.pathData);
                          if (parsed.nodes.length < 3 || parsed.multiSubpath) {
                            onToast('Smooth works on single open/closed paths');
                            return;
                          }
                          const smoothed = smoothExistingNodes(parsed.nodes, parsed.closed, 0.24);
                          onUpdateLayerMeta(selectedLayer.id, { pathData: nodesToPathData(smoothed, parsed.closed) });
                          onToast('Smoothed path curves');
                        }}
                        className="px-1.5 py-1.5 rounded bg-[#171A22] hover:bg-[#232836] border border-[#262B38] text-[10px] text-[#CFD4DF] cursor-pointer"
                      >
                        Smooth
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!selectedLayer.pathData) return;
                          const parsed = parsePathToNodes(selectedLayer.pathData);
                          if (parsed.nodes.length < 3 || parsed.multiSubpath) {
                            onToast('Open/Close works on single paths');
                            return;
                          }
                          onUpdateLayerMeta(selectedLayer.id, { pathData: nodesToPathData(parsed.nodes, !parsed.closed) });
                          onToast(parsed.closed ? 'Path opened' : 'Path closed');
                        }}
                        className="px-1.5 py-1.5 rounded bg-[#171A22] hover:bg-[#232836] border border-[#262B38] text-[10px] text-[#CFD4DF] cursor-pointer"
                      >
                        Open/Close
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowRawPath((v) => !v)}
                      className="text-[10px] text-[#8B95A7] hover:text-orange-300 cursor-pointer"
                    >
                      {showRawPath ? 'Hide raw SVG path (d)' : 'Edit raw SVG path (d)'}
                    </button>
                    {showRawPath ? (
                      <textarea
                        rows={3}
                        value={selectedLayer.pathData}
                        onChange={(e) => onUpdateLayerMeta(selectedLayer.id, { pathData: e.target.value }, false)}
                        className="w-full px-2 py-1.5 rounded bg-[#0F1116] border border-[#262B38] font-mono text-[10px] text-[#D8DEE9] resize-y"
                      />
                    ) : null}
                  </>
                ) : null}
              </div>
            ) : null}

            {/* Quick Brand Kit */}
            <div className="pt-3 border-t border-[#232732] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">Brand Kit</span>
                <div className="flex items-center gap-1">
                  <input
                    type="color"
                    value={newSwatch}
                    onChange={(e) => setNewSwatch(e.target.value)}
                    className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (brandKit.colors.includes(newSwatch)) return;
                      onUpdateBrandKit({ ...brandKit, colors: [...brandKit.colors, newSwatch].slice(-12) });
                    }}
                    className="px-1.5 py-0.5 rounded bg-[#1E222D] hover:bg-[#282D3B] text-[10px] inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Save
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {brandKit.colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    title={`Apply ${c} (right-click to remove)`}
                    onClick={() => onUpdateLayerProps(selectedLayer.id, { fill: c }, true)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      onUpdateBrandKit({ ...brandKit, colors: brandKit.colors.filter((x) => x !== c) });
                    }}
                    className="w-6 h-6 rounded-md border border-white/15 cursor-pointer hover:scale-110 transition-transform"
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-[9px] text-[#7D8594] mr-1">Stroke:</span>
                  {brandKit.strokeWeights.map((sw) => (
                    <button
                      key={sw}
                      type="button"
                      onClick={() => onUpdateLayerMeta(selectedLayer.id, { strokeWidth: sw })}
                      className="px-2 py-1 rounded bg-[#171A22] hover:bg-[#242937] border border-[#262B38] text-[10px] font-mono cursor-pointer"
                    >
                      {sw}px
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-[9px] text-[#7D8594] mr-1">Radius:</span>
                  {brandKit.cornerRadii.map((cr) => (
                    <button
                      key={cr}
                      type="button"
                      onClick={() => onUpdateLayerMeta(selectedLayer.id, { cornerRadius: cr })}
                      className="px-2 py-1 rounded bg-[#171A22] hover:bg-[#242937] border border-[#262B38] text-[10px] font-mono cursor-pointer"
                    >
                      {cr >= 999 ? 'Pill' : `${cr}px`}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )
      ) : null}

      {/* ANIMATE TAB */}
      {activeTab === 'animate' ? (
        !selectedLayer ? (
          <div className="p-4 rounded-lg bg-[#171A22] border border-[#242834] text-center text-[#8B95A7]">
            Pick a layer to apply smart motion presets or tweak easing curves.
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7] mb-2">
                1-Click Smart Motion
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {VECTOR_MOTION_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onApplyMotionPreset(selectedLayer.id, preset.id)}
                    className="p-2.5 rounded-lg bg-[#171A22] hover:bg-[#222735] border border-[#262B38] hover:border-orange-500/50 text-left cursor-pointer"
                  >
                    <div className="font-semibold text-[#F1F3F7] text-[11px]">{preset.label}</div>
                    <div className="text-[10px] text-[#8B95A7] mt-0.5">{preset.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {activeKf ? (
              <div className="pt-3 border-t border-[#232732] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">
                    Easing &amp; Physics
                  </span>
                  <span className="font-mono text-[10px] text-orange-300">@ {activeKf.time.toFixed(2)}s</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {VECTOR_EASING_PRESETS.map((ez) => (
                    <button
                      key={ez.id}
                      type="button"
                      onClick={() =>
                        onUpdateKeyframeEasing(
                          selectedLayer.id,
                          activeKf.id,
                          ez.id,
                          ez.id === 'custom' ? currentBezier : ez.bezier
                        )
                      }
                      className={`px-2 py-1.5 rounded border text-[10px] text-left cursor-pointer ${
                        activeKf.easing === ez.id
                          ? 'bg-orange-500/15 border-orange-500/60 text-orange-200 font-medium'
                          : 'bg-[#171A22] border-[#262B38] text-[#A3AAB8] hover:bg-[#202533]'
                      }`}
                    >
                      {ez.label}
                    </button>
                  ))}
                </div>
                <CubicBezierEditor
                  value={currentBezier}
                  onChange={(next) => onUpdateKeyframeEasing(selectedLayer.id, activeKf.id, 'custom', next)}
                />
              </div>
            ) : null}
          </div>
        )
      ) : null}

      {/* Photo & SVG Import Modal */}
      {svgModalOpen ? (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#15171C] border border-[#2A2F3D] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Import Photo, Image URL, or SVG</h3>
              <button
                type="button"
                onClick={() => setSvgModalOpen(false)}
                className="p-1 rounded hover:bg-[#232732] text-[#9CA3B0] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-[#9CA3B0]">
              Paste <code className="text-orange-300">&lt;svg&gt;</code> markup, an image URL, press <code className="text-orange-300">Ctrl+V</code> on the stage to paste any screenshot/photo, or choose local files.
            </p>
            <textarea
              rows={5}
              value={rawSvgText}
              onChange={(e) => setRawSvgText(e.target.value)}
              placeholder='<svg viewBox="0 0 100 100">...</svg>  or  https://example.com/photo.png'
              className="w-full p-2.5 rounded-lg bg-[#0E0F12] border border-[#2A2F3D] font-mono text-[11px] text-[#E6E9EF] focus:outline-none focus:border-orange-500"
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/*,.svg,.png,.jpg,.jpeg,.webp,.gif,.avif,.bmp"
              multiple
              className="hidden"
              onChange={handleUploadSvgFile}
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-3 py-2 rounded-lg bg-[#1F2430] hover:bg-[#292F3F] border border-[#303647] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Choose Photo / SVG
              </button>
              <button
                type="button"
                onClick={handleImportMarkup}
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white text-xs font-semibold cursor-pointer"
              >
                Add to Stage
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
