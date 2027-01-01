import {
  makeId,
  type VectorKeyframe,
  type VectorKeyframeProps,
  type VectorLayer,
  type VectorMotionPresetId,
  type VectorProject,
  type VectorSfxTrigger,
  type VectorShapeKind,
} from './types.ts';

function baseProps(overrides: Partial<VectorKeyframeProps> = {}): VectorKeyframeProps {
  return {
    x: 540,
    y: 540,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    skewX: 0,
    opacity: 1,
    fill: '#F97316',
    stroke: '#FFFFFF',
    strokeOpacity: 0,
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    drawProgress: 1,
    morphAmount: 0,
    ...overrides,
  };
}

function kf(time: number, props: VectorKeyframeProps, easing: VectorKeyframe['easing'] = 'fast-out-slow-in'): VectorKeyframe {
  return { id: makeId('kf'), time: Number(time.toFixed(2)), easing, props };
}

export const MORPH_TARGETS: Array<{ id: string; label: string; d: string }> = [
  { id: 'blob', label: 'Soft Blob', d: 'M 100 18 C 158 14, 188 64, 178 118 C 168 172, 114 190, 62 174 C 12 158, 12 88, 34 46 C 52 14, 72 20, 100 18 Z' },
  { id: 'diamond', label: 'Diamond', d: 'M 100 10 L 188 100 L 100 190 L 12 100 Z' },
  { id: 'star', label: 'Starburst', d: 'M 100 10 L 126 70 L 190 74 L 140 116 L 156 180 L 100 146 L 44 180 L 60 116 L 10 74 L 74 70 Z' },
  { id: 'heart', label: 'Heart', d: 'M 100 176 C 36 130, 12 88, 18 54 C 24 22, 68 18, 100 56 C 132 18, 176 22, 182 54 C 188 88, 164 130, 100 176 Z' },
  { id: 'hex', label: 'Hexagon', d: 'M 100 12 L 178 56 L 178 144 L 100 188 L 22 144 L 22 56 Z' },
];

export const SHAPE_PALETTE: Array<{ kind: VectorShapeKind; label: string }> = [
  { kind: 'rect', label: 'Rectangle' },
  { kind: 'rounded-card', label: 'Rounded Card' },
  { kind: 'circle', label: 'Circle' },
  { kind: 'arrow', label: 'Arrow' },
  { kind: 'curved-pointer', label: 'Curved Pointer' },
  { kind: 'star', label: 'Star' },
  { kind: 'badge', label: 'Badge Pill' },
  { kind: 'highlight-circle', label: 'Highlight Ring' },
  { kind: 'underline', label: 'Underline' },
  { kind: 'path', label: 'Bézier Path' },
  { kind: 'text', label: 'Text Callout' },
];

export function createDefaultLayer(
  kind: VectorShapeKind,
  cx: number,
  cy: number,
  duration: number
): VectorLayer {
  const id = makeId('lyr');
  const end = Math.max(1.2, duration);

  const common = {
    id,
    locked: false,
    hidden: false,
    shadowBlur: 18,
    shadowOffsetY: 10,
  };

  switch (kind) {
    case 'rect':
      return {
        ...common,
        name: 'Rectangle',
        kind,
        width: 240,
        height: 150,
        strokeWidth: 4,
        cornerRadius: 8,
        keyframes: [
          kf(0, baseProps({ x: cx, y: cy + 30, scaleX: 0.7, scaleY: 0.7, opacity: 0, fill: '#F97316', stroke: '#FFFFFF', strokeOpacity: 0.25 })),
          kf(0.65, baseProps({ x: cx, y: cy, opacity: 1, fill: '#F97316', stroke: '#FFFFFF', strokeOpacity: 0.25 }), 'spring-bounce'),
          kf(end, baseProps({ x: cx, y: cy, opacity: 1, fill: '#F97316', stroke: '#FFFFFF', strokeOpacity: 0.25 }), 'ease-in-out'),
        ],
      };
    case 'rounded-card':
      return {
        ...common,
        name: 'Rounded Card',
        kind,
        width: 340,
        height: 180,
        strokeWidth: 2,
        cornerRadius: 28,
        keyframes: [
          kf(0, baseProps({ x: cx, y: cy + 60, scaleX: 0.85, scaleY: 0.85, opacity: 0, fill: '#191C24', stroke: '#F97316', strokeOpacity: 0.55 })),
          kf(0.7, baseProps({ x: cx, y: cy, opacity: 1, fill: '#191C24', stroke: '#F97316', strokeOpacity: 0.55 }), 'spring-bounce'),
          kf(end, baseProps({ x: cx, y: cy, opacity: 1, fill: '#191C24', stroke: '#F97316', strokeOpacity: 0.55 })),
        ],
      };
    case 'circle':
      return {
        ...common,
        name: 'Circle',
        kind,
        width: 190,
        height: 190,
        strokeWidth: 4,
        cornerRadius: 999,
        keyframes: [
          kf(0, baseProps({ x: cx, y: cy, scaleX: 0.2, scaleY: 0.2, opacity: 0, fill: '#38BDF8', stroke: '#E0F2FE', strokeOpacity: 0.4 })),
          kf(0.6, baseProps({ x: cx, y: cy, opacity: 1, fill: '#38BDF8', stroke: '#E0F2FE', strokeOpacity: 0.4 }), 'spring-bounce'),
          kf(end, baseProps({ x: cx, y: cy, opacity: 1, fill: '#38BDF8', stroke: '#E0F2FE', strokeOpacity: 0.4 })),
        ],
      };
    case 'arrow':
      return {
        ...common,
        name: 'Arrow',
        kind,
        width: 240,
        height: 90,
        strokeWidth: 10,
        cornerRadius: 0,
        pathData: 'M 14 45 L 208 45 M 168 12 L 214 45 L 168 78',
        keyframes: [
          kf(0, baseProps({ x: cx, y: cy, fill: 'none', stroke: '#F97316', strokeOpacity: 1, drawProgress: 0, shadowOpacity: 0.25 })),
          kf(0.85, baseProps({ x: cx, y: cy, fill: 'none', stroke: '#F97316', strokeOpacity: 1, drawProgress: 1, shadowOpacity: 0.25 }), 'fast-out-slow-in'),
          kf(end, baseProps({ x: cx, y: cy, fill: 'none', stroke: '#F97316', strokeOpacity: 1, drawProgress: 1, shadowOpacity: 0.25 })),
        ],
      };
    case 'curved-pointer':
      return {
        ...common,
        name: 'Curved Pointer',
        kind,
        width: 230,
        height: 160,
        strokeWidth: 9,
        cornerRadius: 0,
        pathData: 'M 18 140 C 32 38, 128 18, 206 56 M 176 26 L 210 58 L 164 74',
        keyframes: [
          kf(0, baseProps({ x: cx, y: cy, fill: 'none', stroke: '#FACC15', strokeOpacity: 1, drawProgress: 0, shadowOpacity: 0.2 })),
          kf(0.95, baseProps({ x: cx, y: cy, fill: 'none', stroke: '#FACC15', strokeOpacity: 1, drawProgress: 1, shadowOpacity: 0.2 }), 'ease-in-out'),
          kf(end, baseProps({ x: cx, y: cy, fill: 'none', stroke: '#FACC15', strokeOpacity: 1, drawProgress: 1, shadowOpacity: 0.2 })),
        ],
      };
    case 'star':
      return {
        ...common,
        name: 'Star',
        kind,
        width: 190,
        height: 190,
        strokeWidth: 4,
        cornerRadius: 0,
        pathData: 'M 95 10 L 120 66 L 182 72 L 135 112 L 150 174 L 95 142 L 40 174 L 55 112 L 8 72 L 70 66 Z',
        morphTargetPath: 'M 95 12 C 150 12, 180 56, 178 106 C 176 154, 134 180, 95 178 C 52 176, 12 146, 14 96 C 16 46, 52 12, 95 12 Z',
        keyframes: [
          kf(0, baseProps({ x: cx, y: cy, scaleX: 0.3, scaleY: 0.3, rotation: -35, opacity: 0, fill: '#FACC15', stroke: '#FFFFFF', strokeOpacity: 0.2 })),
          kf(0.75, baseProps({ x: cx, y: cy, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1, fill: '#FACC15', stroke: '#FFFFFF', strokeOpacity: 0.2 }), 'elastic-snap'),
          kf(end, baseProps({ x: cx, y: cy, scaleX: 1, scaleY: 1, rotation: 15, opacity: 1, fill: '#FACC15', stroke: '#FFFFFF', strokeOpacity: 0.2 })),
        ],
      };
    case 'badge':
      return {
        ...common,
        name: 'Badge Pill',
        kind,
        width: 280,
        height: 76,
        strokeWidth: 2,
        cornerRadius: 999,
        text: 'NEW FEATURE',
        fontSize: 24,
        fontFamily: 'Plus Jakarta Sans',
        keyframes: [
          kf(0, baseProps({ x: cx, y: cy + 40, scaleX: 0.65, scaleY: 0.65, opacity: 0, fill: '#EF4444', stroke: '#FCA5A5', strokeOpacity: 0.4 })),
          kf(0.55, baseProps({ x: cx, y: cy, opacity: 1, fill: '#EF4444', stroke: '#FCA5A5', strokeOpacity: 0.4 }), 'spring-bounce'),
          kf(end, baseProps({ x: cx, y: cy, opacity: 1, fill: '#EF4444', stroke: '#FCA5A5', strokeOpacity: 0.4 })),
        ],
      };
    case 'highlight-circle':
      return {
        ...common,
        name: 'Highlight Ring',
        kind,
        width: 250,
        height: 120,
        strokeWidth: 9,
        cornerRadius: 0,
        pathData: 'M 22 64 C 20 14, 232 10, 230 62 C 228 110, 28 112, 24 58 C 22 30, 128 16, 198 30',
        keyframes: [
          kf(0, baseProps({ x: cx, y: cy, fill: 'none', stroke: '#EF4444', strokeOpacity: 1, drawProgress: 0, shadowOpacity: 0.15 })),
          kf(0.85, baseProps({ x: cx, y: cy, fill: 'none', stroke: '#EF4444', strokeOpacity: 1, drawProgress: 1, shadowOpacity: 0.15 }), 'fast-out-slow-in'),
          kf(end, baseProps({ x: cx, y: cy, fill: 'none', stroke: '#EF4444', strokeOpacity: 1, drawProgress: 1, shadowOpacity: 0.15 })),
        ],
      };
    case 'underline':
      return {
        ...common,
        name: 'Underline Sweep',
        kind,
        width: 340,
        height: 36,
        strokeWidth: 10,
        cornerRadius: 0,
        pathData: 'M 10 22 Q 170 6, 330 20',
        keyframes: [
          kf(0, baseProps({ x: cx, y: cy, fill: 'none', stroke: '#10B981', strokeOpacity: 1, drawProgress: 0, shadowOpacity: 0.15 })),
          kf(0.7, baseProps({ x: cx, y: cy, fill: 'none', stroke: '#10B981', strokeOpacity: 1, drawProgress: 1, shadowOpacity: 0.15 }), 'fast-out-slow-in'),
          kf(end, baseProps({ x: cx, y: cy, fill: 'none', stroke: '#10B981', strokeOpacity: 1, drawProgress: 1, shadowOpacity: 0.15 })),
        ],
      };
    case 'path':
      return {
        ...common,
        name: 'Morph Shape',
        kind,
        width: 200,
        height: 200,
        strokeWidth: 4,
        cornerRadius: 0,
        pathData: MORPH_TARGETS[0].d,
        morphTargetPath: MORPH_TARGETS[2].d,
        keyframes: [
          kf(0, baseProps({ x: cx, y: cy, fill: '#A855F7', stroke: '#FFFFFF', strokeOpacity: 0.3, morphAmount: 0 })),
          kf(end * 0.5, baseProps({ x: cx, y: cy, fill: '#F97316', stroke: '#FFFFFF', strokeOpacity: 0.3, morphAmount: 1, rotation: 30 }), 'ease-in-out'),
          kf(end, baseProps({ x: cx, y: cy, fill: '#A855F7', stroke: '#FFFFFF', strokeOpacity: 0.3, morphAmount: 0, rotation: 0 }), 'ease-in-out'),
        ],
      };
    case 'text':
    default:
      return {
        ...common,
        name: 'Text Callout',
        kind: 'text',
        width: 420,
        height: 84,
        strokeWidth: 0,
        cornerRadius: 0,
        text: 'Watch this step',
        fontSize: 48,
        fontFamily: 'Plus Jakarta Sans',
        keyframes: [
          kf(0, baseProps({ x: cx, y: cy + 32, opacity: 0, fill: '#FFFFFF', stroke: '#000000', strokeOpacity: 0 })),
          kf(0.6, baseProps({ x: cx, y: cy, opacity: 1, fill: '#FFFFFF', stroke: '#000000', strokeOpacity: 0 }), 'fast-out-slow-in'),
          kf(end, baseProps({ x: cx, y: cy, opacity: 1, fill: '#FFFFFF', stroke: '#000000', strokeOpacity: 0 })),
        ],
      };
  }
}

export function applySmartMotionPreset(
  layer: VectorLayer,
  preset: VectorMotionPresetId,
  duration: number,
  currentTime: number
): VectorLayer {
  const cur = layer.keyframes.length > 0 ? layer.keyframes[Math.min(1, layer.keyframes.length - 1)].props : baseProps();
  const baseX = cur.x;
  const baseY = cur.y;
  const end = Math.max(1.5, duration);

  let nextKfs: VectorKeyframe[];
  switch (preset) {
    case 'pop-in':
      nextKfs = [
        kf(0, { ...cur, scaleX: 0.15, scaleY: 0.15, opacity: 0 }),
        kf(0.55, { ...cur, scaleX: 1, scaleY: 1, opacity: 1 }, 'spring-bounce'),
        kf(end, { ...cur, scaleX: 1, scaleY: 1, opacity: 1 }),
      ];
      break;
    case 'float':
      nextKfs = [
        kf(0, { ...cur, y: baseY + 14 }),
        kf(end * 0.5, { ...cur, y: baseY - 22 }, 'ease-in-out'),
        kf(end, { ...cur, y: baseY + 14 }, 'ease-in-out'),
      ];
      break;
    case 'slide-fade':
      nextKfs = [
        kf(0, { ...cur, x: baseX - 180, opacity: 0 }),
        kf(0.65, { ...cur, x: baseX, opacity: 1 }, 'fast-out-slow-in'),
        kf(end - 0.55, { ...cur, x: baseX, opacity: 1 }),
        kf(end, { ...cur, x: baseX + 120, opacity: 0 }, 'ease-in-out'),
      ];
      break;
    case 'pulse':
      nextKfs = [
        kf(0, { ...cur, scaleX: 1, scaleY: 1 }),
        kf(end * 0.25, { ...cur, scaleX: 1.14, scaleY: 1.14 }, 'ease-in-out'),
        kf(end * 0.5, { ...cur, scaleX: 1, scaleY: 1 }, 'ease-in-out'),
        kf(end * 0.75, { ...cur, scaleX: 1.14, scaleY: 1.14 }, 'ease-in-out'),
        kf(end, { ...cur, scaleX: 1, scaleY: 1 }, 'ease-in-out'),
      ];
      break;
    case 'draw-on':
      nextKfs = [
        kf(0, { ...cur, drawProgress: 0, opacity: 1 }),
        kf(Math.min(end * 0.6, Math.max(0.6, currentTime + 0.8)), { ...cur, drawProgress: 1, opacity: 1 }, 'fast-out-slow-in'),
        kf(end, { ...cur, drawProgress: 1, opacity: 1 }),
      ];
      break;
    case 'wiggle':
      nextKfs = [
        kf(0, { ...cur, rotation: 0 }),
        kf(end * 0.15, { ...cur, rotation: -12 }, 'ease-in-out'),
        kf(end * 0.3, { ...cur, rotation: 10 }, 'ease-in-out'),
        kf(end * 0.45, { ...cur, rotation: -7 }, 'ease-in-out'),
        kf(end * 0.6, { ...cur, rotation: 4 }, 'ease-in-out'),
        kf(end * 0.75, { ...cur, rotation: 0 }, 'ease-in-out'),
        kf(end, { ...cur, rotation: 0 }),
      ];
      break;
    case 'morph-loop':
      nextKfs = [
        kf(0, { ...cur, morphAmount: 0 }),
        kf(end * 0.5, { ...cur, morphAmount: 1, rotation: cur.rotation + 18 }, 'ease-in-out'),
        kf(end, { ...cur, morphAmount: 0, rotation: cur.rotation }, 'ease-in-out'),
      ];
      break;
  }

  return {
    ...layer,
    morphTargetPath: preset === 'morph-loop' && !layer.morphTargetPath ? MORPH_TARGETS[2].d : layer.morphTargetPath,
    keyframes: nextKfs,
  };
}

export interface VectorTemplateMeta {
  id: string;
  name: string;
  desc: string;
  build: (w: number, h: number) => { layers: VectorLayer[]; sfxTriggers: VectorSfxTrigger[]; duration: number; beatMarkers: number[] };
}

export const VECTOR_TEMPLATES: VectorTemplateMeta[] = [
  {
    id: 'pointer-callout',
    name: 'Animated Arrow Callout',
    desc: 'Curved pointer + bold label for tutorials',
    build: (w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const arrow: VectorLayer = {
        id: makeId('lyr'),
        name: 'Pointer Arrow',
        kind: 'curved-pointer',
        width: 260,
        height: 170,
        strokeWidth: 11,
        cornerRadius: 0,
        shadowBlur: 18,
        shadowOffsetY: 8,
        pathData: 'M 22 148 C 44 38, 136 16, 232 54 M 198 20 L 238 56 L 186 78',
        locked: false,
        hidden: false,
        keyframes: [
          kf(0.1, baseProps({ x: cx - 70, y: cy + 20, fill: 'none', stroke: '#F97316', strokeOpacity: 1, drawProgress: 0 })),
          kf(1.0, baseProps({ x: cx - 70, y: cy + 20, fill: 'none', stroke: '#F97316', strokeOpacity: 1, drawProgress: 1 }), 'fast-out-slow-in'),
          kf(4.0, baseProps({ x: cx - 70, y: cy + 20, fill: 'none', stroke: '#F97316', strokeOpacity: 1, drawProgress: 1 })),
        ],
      };
      const label: VectorLayer = {
        id: makeId('lyr'),
        name: 'Callout Pill',
        kind: 'badge',
        width: 290,
        height: 78,
        strokeWidth: 2,
        cornerRadius: 999,
        shadowBlur: 24,
        shadowOffsetY: 12,
        text: 'CLICK HERE',
        fontSize: 26,
        fontFamily: 'Plus Jakarta Sans',
        locked: false,
        hidden: false,
        keyframes: [
          kf(0.35, baseProps({ x: cx + 110, y: cy - 88, scaleX: 0.4, scaleY: 0.4, opacity: 0, fill: '#191C24', stroke: '#F97316', strokeOpacity: 0.9 })),
          kf(1.05, baseProps({ x: cx + 110, y: cy - 88, scaleX: 1, scaleY: 1, opacity: 1, fill: '#191C24', stroke: '#F97316', strokeOpacity: 0.9 }), 'spring-bounce'),
          kf(2.4, baseProps({ x: cx + 110, y: cy - 98, scaleX: 1.05, scaleY: 1.05, opacity: 1, fill: '#191C24', stroke: '#F97316', strokeOpacity: 0.9 }), 'ease-in-out'),
          kf(4.0, baseProps({ x: cx + 110, y: cy - 88, scaleX: 1, scaleY: 1, opacity: 1, fill: '#191C24', stroke: '#F97316', strokeOpacity: 0.9 }), 'ease-in-out'),
        ],
      };
      return {
        duration: 4,
        beatMarkers: [0.5, 1.0, 2.4],
        layers: [arrow, label],
        sfxTriggers: [
          { id: makeId('sfx'), layerId: arrow.id, time: 0.15, kind: 'marker-swoosh', volume: 0.8, muted: false },
          { id: makeId('sfx'), layerId: label.id, time: 0.55, kind: 'pop', volume: 0.85, muted: false },
        ],
      };
    },
  },
  {
    id: 'hand-drawn-highlight',
    name: 'Hand-Drawn Circle & Underline',
    desc: 'Self-drawing highlight strokes',
    build: (w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const title: VectorLayer = {
        id: makeId('lyr'),
        name: 'Key Word',
        kind: 'text',
        width: 480,
        height: 90,
        strokeWidth: 0,
        cornerRadius: 0,
        shadowBlur: 12,
        shadowOffsetY: 6,
        text: '60 fps crisp',
        fontSize: 64,
        fontFamily: 'Plus Jakarta Sans',
        locked: false,
        hidden: false,
        keyframes: [
          kf(0, baseProps({ x: cx, y: cy + 20, opacity: 0, fill: '#FFFFFF' })),
          kf(0.55, baseProps({ x: cx, y: cy, opacity: 1, fill: '#FFFFFF' }), 'fast-out-slow-in'),
          kf(4.2, baseProps({ x: cx, y: cy, opacity: 1, fill: '#FFFFFF' })),
        ],
      };
      const ring: VectorLayer = {
        id: makeId('lyr'),
        name: 'Marker Circle',
        kind: 'highlight-circle',
        width: 440,
        height: 155,
        strokeWidth: 10,
        cornerRadius: 0,
        shadowBlur: 14,
        shadowOffsetY: 4,
        pathData: 'M 32 82 C 24 14, 412 10, 416 78 C 420 142, 34 146, 26 76 C 22 44, 178 16, 316 26',
        locked: false,
        hidden: false,
        keyframes: [
          kf(0.45, baseProps({ x: cx, y: cy, fill: 'none', stroke: '#F97316', strokeOpacity: 1, drawProgress: 0 })),
          kf(1.45, baseProps({ x: cx, y: cy, fill: 'none', stroke: '#F97316', strokeOpacity: 1, drawProgress: 1 }), 'ease-in-out'),
          kf(4.2, baseProps({ x: cx, y: cy, fill: 'none', stroke: '#F97316', strokeOpacity: 1, drawProgress: 1 })),
        ],
      };
      const line: VectorLayer = {
        id: makeId('lyr'),
        name: 'Underline Sweep',
        kind: 'underline',
        width: 390,
        height: 36,
        strokeWidth: 10,
        cornerRadius: 0,
        shadowBlur: 10,
        shadowOffsetY: 4,
        pathData: 'M 10 22 Q 195 4, 380 22',
        locked: false,
        hidden: false,
        keyframes: [
          kf(1.25, baseProps({ x: cx, y: cy + 92, fill: 'none', stroke: '#10B981', strokeOpacity: 1, drawProgress: 0 })),
          kf(2.05, baseProps({ x: cx, y: cy + 92, fill: 'none', stroke: '#10B981', strokeOpacity: 1, drawProgress: 1 }), 'fast-out-slow-in'),
          kf(4.2, baseProps({ x: cx, y: cy + 92, fill: 'none', stroke: '#10B981', strokeOpacity: 1, drawProgress: 1 })),
        ],
      };
      return {
        duration: 4.2,
        beatMarkers: [0.5, 1.3, 2.05],
        layers: [title, ring, line],
        sfxTriggers: [
          { id: makeId('sfx'), layerId: title.id, time: 0.08, kind: 'whoosh', volume: 0.6, muted: false },
          { id: makeId('sfx'), layerId: ring.id, time: 0.5, kind: 'marker-swoosh', volume: 0.85, muted: false },
          { id: makeId('sfx'), layerId: line.id, time: 1.28, kind: 'marker-swoosh', volume: 0.75, muted: false },
        ],
      };
    },
  },
  {
    id: 'lower-third',
    name: 'Clean Lower Third',
    desc: 'Minimal creator name badge',
    build: (w, h) => {
      const cx = w * 0.42;
      const cy = h * 0.76;
      const card: VectorLayer = {
        id: makeId('lyr'),
        name: 'Name Card',
        kind: 'rounded-card',
        width: 480,
        height: 118,
        strokeWidth: 2,
        cornerRadius: 22,
        shadowBlur: 32,
        shadowOffsetY: 14,
        locked: false,
        hidden: false,
        keyframes: [
          kf(0, baseProps({ x: cx - 180, y: cy, opacity: 0, fill: '#15171C', stroke: '#2F3442', strokeOpacity: 0.9 })),
          kf(0.65, baseProps({ x: cx, y: cy, opacity: 1, fill: '#15171C', stroke: '#2F3442', strokeOpacity: 0.9 }), 'fast-out-slow-in'),
          kf(3.6, baseProps({ x: cx, y: cy, opacity: 1, fill: '#15171C', stroke: '#2F3442', strokeOpacity: 0.9 })),
          kf(4.2, baseProps({ x: cx - 140, y: cy, opacity: 0, fill: '#15171C', stroke: '#2F3442', strokeOpacity: 0.9 }), 'ease-in-out'),
        ],
      };
      const accent: VectorLayer = {
        id: makeId('lyr'),
        name: 'Accent Bar',
        kind: 'rect',
        width: 10,
        height: 66,
        strokeWidth: 0,
        cornerRadius: 6,
        shadowBlur: 12,
        shadowOffsetY: 4,
        locked: false,
        hidden: false,
        keyframes: [
          kf(0.25, baseProps({ x: cx - 208, y: cy, scaleY: 0.1, opacity: 0, fill: '#F97316' })),
          kf(0.85, baseProps({ x: cx - 208, y: cy, scaleY: 1, opacity: 1, fill: '#F97316' }), 'spring-bounce'),
          kf(3.6, baseProps({ x: cx - 208, y: cy, scaleY: 1, opacity: 1, fill: '#F97316' })),
          kf(4.2, baseProps({ x: cx - 208, y: cy, scaleY: 0.1, opacity: 0, fill: '#F97316' })),
        ],
      };
      const name: VectorLayer = {
        id: makeId('lyr'),
        name: 'Creator Name',
        kind: 'text',
        width: 390,
        height: 54,
        strokeWidth: 0,
        cornerRadius: 0,
        shadowBlur: 0,
        shadowOffsetY: 0,
        text: 'Salek Masud Parvez',
        fontSize: 34,
        fontFamily: 'Plus Jakarta Sans',
        locked: false,
        hidden: false,
        keyframes: [
          kf(0.35, baseProps({ x: cx + 10, y: cy - 12, opacity: 0, fill: '#FFFFFF' })),
          kf(0.9, baseProps({ x: cx + 10, y: cy - 12, opacity: 1, fill: '#FFFFFF' }), 'fast-out-slow-in'),
          kf(3.6, baseProps({ x: cx + 10, y: cy - 12, opacity: 1, fill: '#FFFFFF' })),
          kf(4.2, baseProps({ x: cx + 10, y: cy - 12, opacity: 0, fill: '#FFFFFF' })),
        ],
      };
      const role: VectorLayer = {
        id: makeId('lyr'),
        name: 'Role Subtitle',
        kind: 'text',
        width: 360,
        height: 36,
        strokeWidth: 0,
        cornerRadius: 0,
        shadowBlur: 0,
        shadowOffsetY: 0,
        text: 'Parvez Studio · Creator',
        fontSize: 20,
        fontFamily: 'JetBrains Mono',
        locked: false,
        hidden: false,
        keyframes: [
          kf(0.55, baseProps({ x: cx + 10, y: cy + 22, opacity: 0, fill: '#FB923C' })),
          kf(1.05, baseProps({ x: cx + 10, y: cy + 22, opacity: 1, fill: '#FB923C' }), 'fast-out-slow-in'),
          kf(3.6, baseProps({ x: cx + 10, y: cy + 22, opacity: 1, fill: '#FB923C' })),
          kf(4.2, baseProps({ x: cx + 10, y: cy + 22, opacity: 0, fill: '#FB923C' })),
        ],
      };
      return {
        duration: 4.2,
        beatMarkers: [0.65, 3.6],
        layers: [card, accent, name, role],
        sfxTriggers: [
          { id: makeId('sfx'), layerId: card.id, time: 0.08, kind: 'whoosh', volume: 0.72, muted: false },
          { id: makeId('sfx'), layerId: accent.id, time: 0.45, kind: 'click', volume: 0.65, muted: false },
        ],
      };
    },
  },
  {
    id: 'flow-diagram',
    name: 'Step-by-Step Flow',
    desc: 'Connected nodes with drawing arrow',
    build: (w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const spread = Math.min(240, w * 0.22);
      const n1: VectorLayer = {
        id: makeId('lyr'),
        name: 'Step 1 Node',
        kind: 'badge',
        width: 190,
        height: 88,
        strokeWidth: 3,
        cornerRadius: 20,
        shadowBlur: 20,
        shadowOffsetY: 10,
        text: '1. Paste',
        fontSize: 26,
        fontFamily: 'Plus Jakarta Sans',
        locked: false,
        hidden: false,
        keyframes: [
          kf(0.1, baseProps({ x: cx - spread, y: cy, scaleX: 0.4, scaleY: 0.4, opacity: 0, fill: '#191C24', stroke: '#38BDF8', strokeOpacity: 0.9 })),
          kf(0.65, baseProps({ x: cx - spread, y: cy, opacity: 1, fill: '#191C24', stroke: '#38BDF8', strokeOpacity: 0.9 }), 'spring-bounce'),
          kf(4.5, baseProps({ x: cx - spread, y: cy, opacity: 1, fill: '#191C24', stroke: '#38BDF8', strokeOpacity: 0.9 })),
        ],
      };
      const conn: VectorLayer = {
        id: makeId('lyr'),
        name: 'Connector Arrow',
        kind: 'arrow',
        width: Math.max(120, spread * 1.1),
        height: 60,
        strokeWidth: 8,
        cornerRadius: 0,
        shadowBlur: 10,
        shadowOffsetY: 4,
        pathData: `M 8 30 L ${Math.max(110, spread * 1.1 - 14)} 30 M ${Math.max(84, spread * 1.1 - 40)} 10 L ${Math.max(110, spread * 1.1 - 10)} 30 L ${Math.max(84, spread * 1.1 - 40)} 50`,
        locked: false,
        hidden: false,
        keyframes: [
          kf(0.65, baseProps({ x: cx, y: cy, fill: 'none', stroke: '#F97316', strokeOpacity: 1, drawProgress: 0 })),
          kf(1.35, baseProps({ x: cx, y: cy, fill: 'none', stroke: '#F97316', strokeOpacity: 1, drawProgress: 1 }), 'fast-out-slow-in'),
          kf(4.5, baseProps({ x: cx, y: cy, fill: 'none', stroke: '#F97316', strokeOpacity: 1, drawProgress: 1 })),
        ],
      };
      const n2: VectorLayer = {
        id: makeId('lyr'),
        name: 'Step 2 Node',
        kind: 'badge',
        width: 190,
        height: 88,
        strokeWidth: 3,
        cornerRadius: 20,
        shadowBlur: 20,
        shadowOffsetY: 10,
        text: '2. Export',
        fontSize: 26,
        fontFamily: 'Plus Jakarta Sans',
        locked: false,
        hidden: false,
        keyframes: [
          kf(1.15, baseProps({ x: cx + spread, y: cy, scaleX: 0.4, scaleY: 0.4, opacity: 0, fill: '#F97316', stroke: '#FED7AA', strokeOpacity: 0.8 })),
          kf(1.75, baseProps({ x: cx + spread, y: cy, opacity: 1, fill: '#F97316', stroke: '#FED7AA', strokeOpacity: 0.8 }), 'spring-bounce'),
          kf(4.5, baseProps({ x: cx + spread, y: cy, opacity: 1, fill: '#F97316', stroke: '#FED7AA', strokeOpacity: 0.8 })),
        ],
      };
      return {
        duration: 4.5,
        beatMarkers: [0.65, 1.35, 1.75],
        layers: [n1, conn, n2],
        sfxTriggers: [
          { id: makeId('sfx'), layerId: n1.id, time: 0.15, kind: 'pop', volume: 0.8, muted: false },
          { id: makeId('sfx'), layerId: conn.id, time: 0.7, kind: 'marker-swoosh', volume: 0.75, muted: false },
          { id: makeId('sfx'), layerId: n2.id, time: 1.2, kind: 'chime', volume: 0.78, muted: false },
        ],
      };
    },
  },
  {
    id: 'subscribe-pill',
    name: 'Subscribe / Follow Pill',
    desc: 'Crisp bouncing call-to-action pill',
    build: (w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const pill: VectorLayer = {
        id: makeId('lyr'),
        name: 'Follow Pill',
        kind: 'badge',
        width: 340,
        height: 98,
        strokeWidth: 3,
        cornerRadius: 999,
        shadowBlur: 32,
        shadowOffsetY: 14,
        text: 'SUBSCRIBE',
        fontSize: 32,
        fontFamily: 'Plus Jakarta Sans',
        locked: false,
        hidden: false,
        keyframes: [
          kf(0, baseProps({ x: cx, y: cy + 70, scaleX: 0.35, scaleY: 0.35, opacity: 0, fill: '#EF4444', stroke: '#FFFFFF', strokeOpacity: 0.25 })),
          kf(0.6, baseProps({ x: cx, y: cy, scaleX: 1, scaleY: 1, opacity: 1, fill: '#EF4444', stroke: '#FFFFFF', strokeOpacity: 0.25 }), 'elastic-snap'),
          kf(1.8, baseProps({ x: cx, y: cy, scaleX: 0.92, scaleY: 0.92, opacity: 1, fill: '#EF4444', stroke: '#FFFFFF', strokeOpacity: 0.25 }), 'ease-in-out'),
          kf(2.15, baseProps({ x: cx, y: cy, scaleX: 1.08, scaleY: 1.08, opacity: 1, fill: '#10B981', stroke: '#FFFFFF', strokeOpacity: 0.4 }), 'spring-bounce'),
          kf(3.8, baseProps({ x: cx, y: cy, scaleX: 1, scaleY: 1, opacity: 1, fill: '#10B981', stroke: '#FFFFFF', strokeOpacity: 0.4 }), 'ease-in-out'),
        ],
      };
      const ring: VectorLayer = {
        id: makeId('lyr'),
        name: 'Click Ring',
        kind: 'circle',
        width: 120,
        height: 120,
        strokeWidth: 6,
        cornerRadius: 999,
        shadowBlur: 0,
        shadowOffsetY: 0,
        locked: false,
        hidden: false,
        keyframes: [
          kf(1.78, baseProps({ x: cx, y: cy, scaleX: 0.2, scaleY: 0.2, opacity: 0, fill: 'none', stroke: '#FFFFFF', strokeOpacity: 0.9 })),
          kf(1.85, baseProps({ x: cx, y: cy, scaleX: 0.6, scaleY: 0.6, opacity: 0.85, fill: 'none', stroke: '#FFFFFF', strokeOpacity: 0.9 })),
          kf(2.45, baseProps({ x: cx, y: cy, scaleX: 2.3, scaleY: 2.3, opacity: 0, fill: 'none', stroke: '#10B981', strokeOpacity: 0.8 }), 'fast-out-slow-in'),
        ],
      };
      return {
        duration: 3.8,
        beatMarkers: [0.6, 1.85, 2.15],
        layers: [ring, pill],
        sfxTriggers: [
          { id: makeId('sfx'), layerId: pill.id, time: 0.1, kind: 'pop', volume: 0.85, muted: false },
          { id: makeId('sfx'), layerId: pill.id, time: 1.82, kind: 'click', volume: 0.9, muted: false },
          { id: makeId('sfx'), layerId: pill.id, time: 2.0, kind: 'chime', volume: 0.72, muted: false },
        ],
      };
    },
  },
];

export function createInitialVectorProject(): VectorProject {
  const tpl = VECTOR_TEMPLATES[0].build(1280, 720);
  return {
    title: 'Vector Callout Reel',
    screenPreset: 'youtube-16-9',
    width: 1280,
    height: 720,
    duration: tpl.duration,
    fps: 60,
    bgMode: 'grid',
    bgColor: '#0E0F12',
    bgGradientEnd: '#1E1410',
    showSafeZones: false,
    safeZoneStyle: 'reels',
    snapToGrid: true,
    gridSize: 20,
    beatMarkers: tpl.beatMarkers,
    snapToBeats: true,
    perfMode: 'balanced',
    masterVolume: 0.9,
    masterMuted: false,
    includeSfxInExport: true,
    exportAlphaWebm: false,
    layers: tpl.layers,
    sfxTriggers: tpl.sfxTriggers,
  };
}

/**
 * Safely sanitizes imported SVG markup using DOMParser so scripts, event handlers,
 * foreignObject, and unsafe URLs are completely stripped before rendering.
 */
export function sanitizeAndParseSvg(
  rawSvg: string,
  cx: number,
  cy: number,
  duration: number
): { layer: VectorLayer | null; error?: string } {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawSvg, 'image/svg+xml');
    const parseError = doc.querySelector('parsererror');
    const svgEl = doc.querySelector('svg');
    if (parseError || !svgEl) {
      return { layer: null, error: 'Could not read valid SVG markup.' };
    }

    // Remove disallowed tags completely
    svgEl.querySelectorAll('script, foreignObject, iframe, object, embed, style').forEach((el) => el.remove());

    // Strip all on* handlers and javascript: hrefs
    svgEl.querySelectorAll('*').forEach((el) => {
      for (const attr of Array.from(el.attributes)) {
        const lower = attr.name.toLowerCase();
        const val = attr.value.trim().toLowerCase();
        if (lower.startsWith('on') || val.startsWith('javascript:') || (lower === 'href' && val.startsWith('data:'))) {
          el.removeAttribute(attr.name);
        }
      }
    });

    // Normalize viewBox
    let viewBox = svgEl.getAttribute('viewBox') || '';
    const wAttr = parseFloat(svgEl.getAttribute('width') || '0');
    const hAttr = parseFloat(svgEl.getAttribute('height') || '0');
    let vbW = wAttr > 0 ? wAttr : 200;
    let vbH = hAttr > 0 ? hAttr : 200;
    if (viewBox) {
      const parts = viewBox.split(/[\s,]+/).map(Number);
      if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
        vbW = parts[2];
        vbH = parts[3];
      } else {
        viewBox = `0 0 ${vbW} ${vbH}`;
      }
    } else {
      viewBox = `0 0 ${vbW} ${vbH}`;
    }

    const scaleNorm = Math.min(280 / vbW, 280 / vbH);
    const width = Math.max(40, Math.round(vbW * scaleNorm));
    const height = Math.max(40, Math.round(vbH * scaleNorm));

    // If single simple <path> exists, store pathData for stroke-draw & morphing too
    const paths = svgEl.querySelectorAll('path');
    const firstD = paths.length === 1 ? paths[0].getAttribute('d') || undefined : undefined;

    const layer: VectorLayer = {
      id: makeId('svg'),
      name: 'Imported SVG',
      kind: 'imported-svg',
      width,
      height,
      strokeWidth: 2,
      cornerRadius: 0,
      shadowBlur: 12,
      shadowOffsetY: 6,
      svgViewBox: viewBox,
      svgContent: svgEl.innerHTML,
      pathData: firstD,
      locked: false,
      hidden: false,
      keyframes: [
        kf(0, baseProps({ x: cx, y: cy, scaleX: 0.5, scaleY: 0.5, opacity: 0, fill: '#FFFFFF', stroke: '#F97316', strokeOpacity: 0 })),
        kf(0.65, baseProps({ x: cx, y: cy, scaleX: 1, scaleY: 1, opacity: 1, fill: '#FFFFFF', stroke: '#F97316', strokeOpacity: 0 }), 'spring-bounce'),
        kf(Math.max(1.5, duration), baseProps({ x: cx, y: cy, scaleX: 1, scaleY: 1, opacity: 1, fill: '#FFFFFF', stroke: '#F97316', strokeOpacity: 0 })),
      ],
    };
    return { layer };
  } catch {
    return { layer: null, error: 'Invalid SVG file or markup.' };
  }
}
