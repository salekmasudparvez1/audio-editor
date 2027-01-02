export type VectorShapeKind =
  | 'rect'
  | 'rounded-card'
  | 'circle'
  | 'arrow'
  | 'curved-pointer'
  | 'star'
  | 'badge'
  | 'highlight-circle'
  | 'underline'
  | 'path'
  | 'text'
  | 'imported-svg'
  | 'image';

export type VectorCanvasTool = 'select' | 'pen' | 'brush' | 'eraser' | 'node';

export type VectorEraserMode = 'cut' | 'object';

export type VectorStrokeCap = 'round' | 'butt' | 'square';
export type VectorStrokeJoin = 'round' | 'miter' | 'bevel';
export type VectorStrokeDash = 'solid' | 'dashed' | 'dotted' | 'sketch';

export type VectorEasingId =
  | 'linear'
  | 'ease-in-out'
  | 'fast-out-slow-in'
  | 'spring-bounce'
  | 'elastic-snap'
  | 'anticipation'
  | 'custom';

export type VectorMotionPresetId =
  | 'pop-in'
  | 'float'
  | 'slide-fade'
  | 'pulse'
  | 'draw-on'
  | 'wiggle'
  | 'morph-loop';

export type VectorBgMode =
  | 'solid'
  | 'gradient'
  | 'grid'
  | 'dots'
  | 'transparent'
  | 'chroma-green'
  | 'chroma-blue';

export type VectorScreenPresetId =
  | 'reels-9-16'
  | 'youtube-16-9'
  | 'square-1-1'
  | 'portrait-4-5'
  | 'custom';

export type VectorPerfMode = 'eco' | 'balanced' | 'studio';

export type VectorSfxKind =
  | 'whoosh'
  | 'pop'
  | 'click'
  | 'tick'
  | 'chime'
  | 'impact'
  | 'marker-swoosh';

export type CubicBezierPoints = [number, number, number, number]; // x1, y1, x2, y2

export interface VectorKeyframeProps {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number; // degrees
  skewX: number; // degrees
  opacity: number; // 0..1
  fill: string;
  stroke: string;
  strokeOpacity: number; // 0..1
  shadowColor: string;
  shadowOpacity: number; // 0..1
  drawProgress: number; // 0..1 (stroke draw / pathLength)
  morphAmount: number; // 0..1 (0 = pathData, 1 = morphTargetPath)
}

export type VectorPenDrawMode = 'shape' | 'reveal';

export interface VectorKeyframe {
  id: string;
  time: number; // seconds
  easing: VectorEasingId;
  bezier?: CubicBezierPoints;
  pathData?: string; // Optional pose shape for real keyframe-by-keyframe vector morphing
  props: VectorKeyframeProps;
}

export interface VectorSfxTrigger {
  id: string;
  layerId: string;
  time: number; // seconds
  kind: VectorSfxKind;
  volume: number; // 0..1
  muted: boolean;
}

export interface VectorLayer {
  id: string;
  name: string;
  kind: VectorShapeKind;
  width: number;
  height: number;
  strokeWidth: number;
  strokeCap?: VectorStrokeCap;
  strokeJoin?: VectorStrokeJoin;
  strokeDash?: VectorStrokeDash;
  cornerRadius: number;
  shadowBlur: number;
  shadowOffsetY: number;
  pathData?: string; // SVG d attribute in local normalized space (0..width, 0..height)
  morphTargetPath?: string; // Optional morph target d attribute
  svgContent?: string; // Sanitized inner SVG markup for imported SVGs (viewBox normalized)
  svgViewBox?: string; // e.g. "0 0 100 100"
  imageUrl?: string; // Embedded data URL or image URL for photo/image layers
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  locked: boolean;
  hidden: boolean;
  keyframes: VectorKeyframe[];
}

export interface VectorBrandKit {
  colors: string[];
  strokeWeights: number[];
  cornerRadii: number[];
}

export interface VectorProject {
  title: string;
  screenPreset: VectorScreenPresetId;
  width: number;
  height: number;
  duration: number; // seconds (1.5..15)
  fps: 24 | 30 | 60;
  bgMode: VectorBgMode;
  bgColor: string;
  bgGradientEnd: string;
  showSafeZones: boolean;
  safeZoneStyle: 'reels' | 'shorts' | 'tiktok';
  snapToGrid: boolean;
  gridSize: number;
  beatMarkers: number[]; // seconds
  snapToBeats: boolean;
  perfMode: VectorPerfMode;
  masterVolume: number;
  masterMuted: boolean;
  includeSfxInExport: boolean;
  exportAlphaWebm: boolean;
  layers: VectorLayer[];
  sfxTriggers: VectorSfxTrigger[];
}

export type VectorInspectorTab = 'layers' | 'properties' | 'templates' | 'animate' | 'sound' | 'export';

export type VectorMobileTab = 'templates' | 'shapes' | 'animate' | 'sound' | 'export';

export const VECTOR_SCREEN_PRESETS: Array<{
  id: VectorScreenPresetId;
  label: string;
  aspect: string;
  width: number;
  height: number;
}> = [
  { id: 'reels-9-16', label: 'Reels / Shorts', aspect: '9:16', width: 1080, height: 1920 },
  { id: 'youtube-16-9', label: 'YouTube HD', aspect: '16:9', width: 1920, height: 1080 },
  { id: 'square-1-1', label: 'Square Post', aspect: '1:1', width: 1080, height: 1080 },
  { id: 'portrait-4-5', label: 'LinkedIn / IG', aspect: '4:5', width: 1080, height: 1350 },
  { id: 'custom', label: 'Custom', aspect: 'Any', width: 1280, height: 720 },
];

export const VECTOR_EASING_PRESETS: Array<{
  id: VectorEasingId;
  label: string;
  bezier?: CubicBezierPoints;
}> = [
  { id: 'linear', label: 'Linear', bezier: [0, 0, 1, 1] },
  { id: 'ease-in-out', label: 'Ease In/Out', bezier: [0.42, 0, 0.58, 1] },
  { id: 'fast-out-slow-in', label: 'Fast-Out Slow-In', bezier: [0.2, 0, 0, 1] },
  { id: 'spring-bounce', label: 'Spring Bounce', bezier: [0.34, 1.56, 0.64, 1] },
  { id: 'elastic-snap', label: 'Elastic Snap', bezier: [0.18, 0.89, 0.32, 1.28] },
  { id: 'anticipation', label: 'Anticipation', bezier: [0.36, -0.35, 0.25, 1.22] },
  { id: 'custom', label: 'Custom Bézier' },
];

export const VECTOR_SFX_OPTIONS: Array<{ id: VectorSfxKind; label: string; desc: string }> = [
  { id: 'whoosh', label: 'Whoosh', desc: 'Smooth air sweep' },
  { id: 'pop', label: 'Pop', desc: 'Crisp UI bubble' },
  { id: 'click', label: 'Click', desc: 'Tight tactile snap' },
  { id: 'tick', label: 'Tick', desc: 'Subtle beat marker' },
  { id: 'chime', label: 'Chime', desc: 'Clean bright bell' },
  { id: 'impact', label: 'Impact', desc: 'Warm low thump' },
  { id: 'marker-swoosh', label: 'Marker Swoosh', desc: 'Pen stroke draw SFX' },
];

export const VECTOR_MOTION_PRESETS: Array<{
  id: VectorMotionPresetId;
  label: string;
  desc: string;
  defaultSfx: VectorSfxKind;
}> = [
  { id: 'pop-in', label: 'Pop In', desc: 'Scale bounce entrance', defaultSfx: 'pop' },
  { id: 'float', label: 'Float', desc: 'Gentle vertical drift', defaultSfx: 'whoosh' },
  { id: 'slide-fade', label: 'Slide & Fade', desc: 'Smooth lateral glide', defaultSfx: 'whoosh' },
  { id: 'pulse', label: 'Pulse', desc: 'Rhythmic beat emphasis', defaultSfx: 'tick' },
  { id: 'draw-on', label: 'Draw On', desc: 'Stroke path reveal', defaultSfx: 'marker-swoosh' },
  { id: 'wiggle', label: 'Wiggle', desc: 'Attention shake loop', defaultSfx: 'click' },
  { id: 'morph-loop', label: 'Morph Loop', desc: 'Smooth path morph cycle', defaultSfx: 'chime' },
];

export const DEFAULT_BRAND_KIT: VectorBrandKit = {
  colors: ['#F97316', '#EF4444', '#38BDF8', '#10B981', '#FACC15', '#A855F7', '#FFFFFF', '#15171C'],
  strokeWeights: [0, 2, 4, 6, 10],
  cornerRadii: [0, 8, 16, 28, 999],
};

export const PERF_MODE_SETTINGS: Record<
  VectorPerfMode,
  { label: string; fps: 24 | 30 | 60; previewScale: number; bitrateMbps: number; desc: string }
> = {
  eco: { label: 'Eco', fps: 24, previewScale: 0.6, bitrateMbps: 2.5, desc: '24 fps · light on battery' },
  balanced: { label: 'Balanced', fps: 30, previewScale: 0.85, bitrateMbps: 6, desc: '30 fps · smooth & crisp' },
  studio: { label: 'Studio', fps: 60, previewScale: 1, bitrateMbps: 12, desc: '60 fps · sharp master' },
};

export function makeId(prefix = 'v'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}
