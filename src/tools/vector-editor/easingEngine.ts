import type {
  CubicBezierPoints,
  VectorEasingId,
  VectorKeyframe,
  VectorKeyframeProps,
  VectorLayer,
} from './types.ts';

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function solveCubicBezier(t: number, x1: number, y1: number, x2: number, y2: number): number {
  const u = clamp(t, 0, 1);
  if (x1 === y1 && x2 === y2) return u;
  // Newton-Raphson solver for cubic bezier x(s) = u
  const sampleX = (s: number) => ((1 - 3 * x2 + 3 * x1) * s + (3 * x2 - 6 * x1)) * s * s + 3 * x1 * s;
  const sampleDX = (s: number) => (3 * (1 - 3 * x2 + 3 * x1) * s + 2 * (3 * x2 - 6 * x1)) * s + 3 * x1;
  const sampleY = (s: number) => ((1 - 3 * y2 + 3 * y1) * s + (3 * y2 - 6 * y1)) * s * s + 3 * y1 * s;

  let s = u;
  for (let i = 0; i < 6; i++) {
    const err = sampleX(s) - u;
    if (Math.abs(err) < 1e-4) break;
    const dx = sampleDX(s);
    if (Math.abs(dx) < 1e-5) break;
    s = clamp(s - err / dx, 0, 1);
  }
  return sampleY(s);
}

export function evaluateEasing(t: number, easing: VectorEasingId, customBezier?: CubicBezierPoints): number {
  const x = clamp(t, 0, 1);
  switch (easing) {
    case 'linear':
      return x;
    case 'ease-in-out':
      return solveCubicBezier(x, 0.42, 0, 0.58, 1);
    case 'fast-out-slow-in':
      return solveCubicBezier(x, 0.2, 0, 0, 1);
    case 'spring-bounce': {
      if (x === 0 || x === 1) return x;
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -9.5 * x) * Math.sin((x * 8.2 - 0.75) * c4) + 1;
    }
    case 'elastic-snap': {
      if (x === 0 || x === 1) return x;
      const c4 = (2 * Math.PI) / 2.6;
      return Math.pow(2, -10.5 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
    }
    case 'anticipation': {
      const c1 = 2.1;
      const c3 = c1 + 1;
      return x < 0.5
        ? (Math.pow(2 * x, 2) * ((c3 + 1) * 2 * x - c3)) / 2
        : (Math.pow(2 * x - 2, 2) * ((c3 + 1) * (x * 2 - 2) + c3) + 2) / 2;
    }
    case 'custom': {
      const [x1, y1, x2, y2] = customBezier ?? [0.25, 0.1, 0.25, 1];
      return solveCubicBezier(x, x1, y1, x2, y2);
    }
    default:
      return x;
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || '#ffffff').trim().replace('#', '');
  if (clean === 'transparent' || clean === 'none') return [0, 0, 0];
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [255, 255, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toH = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toH(r)}${toH(g)}${toH(b)}`;
}

export function lerpColor(a: string, b: string, t: number): string {
  if (a === 'none' || a === 'transparent') return t < 0.5 ? a : b;
  if (b === 'none' || b === 'transparent') return t < 0.5 ? a : b;
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function interpolateProps(
  a: VectorKeyframeProps,
  b: VectorKeyframeProps,
  t: number
): VectorKeyframeProps {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    scaleX: lerp(a.scaleX, b.scaleX, t),
    scaleY: lerp(a.scaleY, b.scaleY, t),
    rotation: lerp(a.rotation, b.rotation, t),
    skewX: lerp(a.skewX, b.skewX, t),
    opacity: clamp(lerp(a.opacity, b.opacity, t), 0, 1),
    fill: lerpColor(a.fill, b.fill, t),
    stroke: lerpColor(a.stroke, b.stroke, t),
    strokeOpacity: clamp(lerp(a.strokeOpacity, b.strokeOpacity, t), 0, 1),
    shadowColor: lerpColor(a.shadowColor, b.shadowColor, t),
    shadowOpacity: clamp(lerp(a.shadowOpacity, b.shadowOpacity, t), 0, 1),
    drawProgress: clamp(lerp(a.drawProgress, b.drawProgress, t), 0, 1),
    morphAmount: clamp(lerp(a.morphAmount, b.morphAmount, t), 0, 1),
  };
}

function getSortedKeyframes(keyframes: VectorKeyframe[]): VectorKeyframe[] {
  if (keyframes.length <= 1) return keyframes;
  for (let i = 1; i < keyframes.length; i++) {
    if (keyframes[i].time < keyframes[i - 1].time) {
      return [...keyframes].sort((a, b) => a.time - b.time);
    }
  }
  return keyframes;
}

export function evaluateLayerProps(layer: VectorLayer, timeSec: number): VectorKeyframeProps {
  const kfs = getSortedKeyframes(layer.keyframes);
  if (kfs.length === 0) {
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
      shadowOpacity: 0.3,
      drawProgress: 1,
      morphAmount: 0,
    };
  }
  if (timeSec <= kfs[0].time) return { ...kfs[0].props };
  if (timeSec >= kfs[kfs.length - 1].time) return { ...kfs[kfs.length - 1].props };

  for (let i = 0; i < kfs.length - 1; i++) {
    const start = kfs[i];
    const end = kfs[i + 1];
    if (timeSec >= start.time && timeSec <= end.time) {
      const span = Math.max(0.0001, end.time - start.time);
      const rawT = (timeSec - start.time) / span;
      const easedT = evaluateEasing(rawT, end.easing, end.bezier);
      return interpolateProps(start.props, end.props, easedT);
    }
  }
  return { ...kfs[kfs.length - 1].props };
}

/**
 * Pure client-side SVG Path morphing via polyline vertex sampling.
 * Resamples two arbitrary SVG path `d` strings into `samples` evenly spaced points and interpolates cleanly.
 */
const pathSampleCache = new Map<string, Array<[number, number]>>();

function samplePathPoints(d: string, samples = 48): Array<[number, number]> {
  const key = `${samples}:${d}`;
  const cached = pathSampleCache.get(key);
  if (cached) return cached;

  if (typeof document !== 'undefined') {
    try {
      const svgNS = 'http://www.w3.org/2000/svg';
      const svgEl = document.createElementNS(svgNS, 'svg');
      const pathEl = document.createElementNS(svgNS, 'path');
      pathEl.setAttribute('d', d);
      svgEl.appendChild(pathEl);
      const total = pathEl.getTotalLength();
      if (total > 0 && Number.isFinite(total)) {
        const pts: Array<[number, number]> = [];
        for (let i = 0; i < samples; i++) {
          const p = pathEl.getPointAtLength((i / (samples - 1)) * total);
          pts.push([p.x, p.y]);
        }
        if (pathSampleCache.size > 160) pathSampleCache.clear();
        pathSampleCache.set(key, pts);
        return pts;
      }
    } catch {
      // fall through to regex fallback
    }
  }

  // Fallback coordinate extraction if DOM SVG path measurement unavailable
  const nums = (d.match(/-?\d*\.?\d+/g) || []).map(Number);
  const raw: Array<[number, number]> = [];
  for (let i = 0; i + 1 < nums.length; i += 2) raw.push([nums[i], nums[i + 1]]);
  if (raw.length === 0) return Array.from({ length: samples }, () => [50, 50]);
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < samples; i++) {
    const idx = Math.min(raw.length - 1, Math.floor((i / Math.max(1, samples - 1)) * (raw.length - 1)));
    pts.push(raw[idx]);
  }
  return pts;
}

export function morphPathData(
  fromD: string,
  toD: string | undefined,
  morphAmount: number,
  closed = false
): string {
  if (!toD || morphAmount <= 0.002) return fromD;
  if (morphAmount >= 0.998) return toD;

  const pA = samplePathPoints(fromD, 48);
  const pB = samplePathPoints(toD, 48);
  const cmds: string[] = [];
  for (let i = 0; i < pA.length; i++) {
    const x = pA[i][0] + (pB[i][0] - pA[i][0]) * morphAmount;
    const y = pA[i][1] + (pB[i][1] - pA[i][1]) * morphAmount;
    cmds.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  if (closed || fromD.trim().toUpperCase().endsWith('Z') || toD.trim().toUpperCase().endsWith('Z')) {
    cmds.push('Z');
  }
  return cmds.join(' ');
}

export function findKeyframeAtTime(layer: VectorLayer, timeSec: number, tol = 0.06): VectorKeyframe | undefined {
  return layer.keyframes.find((kf) => Math.abs(kf.time - timeSec) <= tol);
}

export function upsertKeyframe(
  layer: VectorLayer,
  timeSec: number,
  patch: Partial<VectorKeyframeProps>,
  easing: VectorEasingId = 'fast-out-slow-in'
): VectorLayer {
  const existingIdx = layer.keyframes.findIndex((k) => Math.abs(k.time - timeSec) <= 0.06);
  const baseProps = evaluateLayerProps(layer, timeSec);
  const nextProps: VectorKeyframeProps = { ...baseProps, ...patch };
  let nextKfs: VectorKeyframe[];

  if (existingIdx >= 0) {
    nextKfs = layer.keyframes.map((k, i) =>
      i === existingIdx ? { ...k, props: nextProps, easing: k.easing } : k
    );
  } else {
    nextKfs = [
      ...layer.keyframes,
      {
        id: `kf_${Math.random().toString(36).slice(2, 9)}`,
        time: Number(timeSec.toFixed(2)),
        easing,
        props: nextProps,
      },
    ].sort((a, b) => a.time - b.time);
  }
  return { ...layer, keyframes: nextKfs };
}

/**
 * Samples the animated (x, y) motion trajectory for the live Motion Path overlay.
 * Returns null when the layer doesn't move meaningfully across keyframes.
 */
export function buildMotionPathPreview(
  layer: VectorLayer,
  duration: number,
  steps = 28
): { d: string; points: Array<{ x: number; y: number; time: number }> } | null {
  const kfs = getSortedKeyframes(layer.keyframes);
  if (kfs.length < 2) return null;

  const first = kfs[0].props;
  const moves = kfs.some(
    (k) => Math.hypot(k.props.x - first.x, k.props.y - first.y) > 4
  );
  if (!moves) return null;

  const startT = Math.max(0, kfs[0].time);
  const endT = Math.min(Math.max(duration, kfs[kfs.length - 1].time), kfs[kfs.length - 1].time);
  const span = Math.max(0.01, endT - startT);

  const coords: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = startT + (i / steps) * span;
    const p = evaluateLayerProps(layer, t);
    coords.push(`${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
  }

  return {
    d: coords.join(' '),
    points: kfs.map((k) => ({ x: k.props.x, y: k.props.y, time: k.time })),
  };
}

/**
 * Evaluates a layer's active SVG path `d` at `timeSec`.
 * Supports true keyframe-by-keyframe pose morphing (when keyframes carry `pathData`)
 * as well as legacy `morphTargetPath` + `morphAmount` blending.
 */
export function evaluateLayerPath(
  layer: VectorLayer,
  timeSec: number,
  morphAmount?: number
): string {
  const base = layer.pathData || '';
  if (!base) return '';

  const kfs = getSortedKeyframes(layer.keyframes);
  const pathKfs = kfs.filter((k) => Boolean(k.pathData));

  if (pathKfs.length > 0) {
    if (timeSec <= pathKfs[0].time) return pathKfs[0].pathData || base;
    const last = pathKfs[pathKfs.length - 1];
    if (timeSec >= last.time) return last.pathData || base;
    for (let i = 0; i < pathKfs.length - 1; i++) {
      const start = pathKfs[i];
      const end = pathKfs[i + 1];
      if (timeSec >= start.time && timeSec <= end.time) {
        const startD = start.pathData || base;
        const endD = end.pathData || base;
        if (startD === endD) return startD;
        const span = Math.max(0.0001, end.time - start.time);
        const rawT = (timeSec - start.time) / span;
        const easedT = evaluateEasing(rawT, end.easing, end.bezier);
        return morphPathData(startD, endD, easedT);
      }
    }
  }

  const amt = morphAmount ?? evaluateLayerProps(layer, timeSec).morphAmount;
  return morphPathData(base, layer.morphTargetPath, amt);
}

/**
 * Upserts a pose shape `pathData` onto the keyframe at `timeSec` so reshaping
 * anchor points at a later time creates a real animated shape morph.
 */
export function upsertKeyframePath(
  layer: VectorLayer,
  timeSec: number,
  pathData: string,
  easing: VectorEasingId = 'fast-out-slow-in'
): VectorLayer {
  const existingIdx = layer.keyframes.findIndex((k) => Math.abs(k.time - timeSec) <= 0.06);
  const baseProps = evaluateLayerProps(layer, timeSec);
  let nextKfs: VectorKeyframe[];

  if (existingIdx >= 0) {
    nextKfs = layer.keyframes.map((k, i) =>
      i === existingIdx ? { ...k, pathData } : k
    );
  } else {
    nextKfs = [
      ...layer.keyframes,
      {
        id: `kf_${Math.random().toString(36).slice(2, 9)}`,
        time: Number(timeSec.toFixed(2)),
        easing,
        pathData,
        props: baseProps,
      },
    ].sort((a, b) => a.time - b.time);
  }
  return { ...layer, keyframes: nextKfs };
}

/**
 * Returns previous & next keyframe times for Onion Skinning ghost overlays.
 */
export function getOnionSkinTimes(
  layer: VectorLayer,
  currentTime: number
): { prev: number | null; next: number | null } {
  const kfs = getSortedKeyframes(layer.keyframes);
  let prev: number | null = null;
  let next: number | null = null;

  for (const k of kfs) {
    if (k.time < currentTime - 0.06) {
      prev = k.time;
    } else if (k.time > currentTime + 0.06 && next === null) {
      next = k.time;
    }
  }
  return { prev, next };
}

