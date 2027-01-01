import type { VectorStrokeCap, VectorStrokeDash, VectorStrokeJoin } from './types.ts';

export interface Point2D {
  x: number;
  y: number;
}

export interface PenNode {
  x: number;
  y: number;
  /** Absolute coordinates of incoming cubic Bézier control handle */
  inX: number;
  inY: number;
  /** Absolute coordinates of outgoing cubic Bézier control handle */
  outX: number;
  outY: number;
  smooth: boolean;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export function hasHandle(node: PenNode, side: 'in' | 'out'): boolean {
  const hx = side === 'in' ? node.inX : node.outX;
  const hy = side === 'in' ? node.inY : node.outY;
  return Math.hypot(hx - node.x, hy - node.y) > 0.75;
}

/**
 * Serializes anchor nodes into a compact SVG path `d` string.
 * Emits `L` for sharp straight segments and `C` when either side has a control handle.
 */
export function nodesToPathData(nodes: PenNode[], closed = false): string {
  if (nodes.length === 0) return '';
  if (nodes.length === 1) {
    return `M ${r1(nodes[0].x)} ${r1(nodes[0].y)}`;
  }

  const parts: string[] = [`M ${r1(nodes[0].x)} ${r1(nodes[0].y)}`];
  const segCount = closed ? nodes.length : nodes.length - 1;

  for (let i = 0; i < segCount; i++) {
    const a = nodes[i];
    const b = nodes[(i + 1) % nodes.length];
    if (hasHandle(a, 'out') || hasHandle(b, 'in')) {
      parts.push(
        `C ${r1(a.outX)} ${r1(a.outY)}, ${r1(b.inX)} ${r1(b.inY)}, ${r1(b.x)} ${r1(b.y)}`
      );
    } else {
      parts.push(`L ${r1(b.x)} ${r1(b.y)}`);
    }
  }

  if (closed && nodes.length >= 2) {
    parts.push('Z');
  }
  return parts.join(' ');
}

/**
 * Parses a single-subpath SVG `d` attribute (M, L, H, V, C, Q, Z) into editable PenNodes.
 * Returns null if the path contains multiple subpaths (`M` appearing more than once) so
 * multi-stroke icons like arrows aren't accidentally flattened into one connected loop.
 */
export function parsePathToNodes(d: string): { nodes: PenNode[]; closed: boolean; multiSubpath: boolean } {
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g);
  if (!tokens || tokens.length === 0) {
    return { nodes: [], closed: false, multiSubpath: false };
  }

  let mCount = 0;
  for (const tok of tokens) {
    if (tok === 'M' || tok === 'm') mCount++;
  }
  const multiSubpath = mCount > 1;

  const nodes: PenNode[] = [];
  let closed = false;
  let cmd = '';
  let i = 0;
  let cx = 0;
  let cy = 0;

  const isCmd = (s: string) => /^[a-zA-Z]$/.test(s);
  const nextNum = () => {
    const v = parseFloat(tokens[i++]);
    return Number.isFinite(v) ? v : 0;
  };

  while (i < tokens.length) {
    if (isCmd(tokens[i])) {
      cmd = tokens[i++];
    }

    if (cmd === 'Z' || cmd === 'z') {
      closed = true;
      break;
    }

    if (cmd === 'M' || cmd === 'm') {
      if (nodes.length > 0) {
        // Stop at second subpath to keep single-path node editing safe & accurate
        break;
      }
      const x = nextNum();
      const y = nextNum();
      cx = cmd === 'm' ? cx + x : x;
      cy = cmd === 'm' ? cy + y : y;
      nodes.push({ x: cx, y: cy, inX: cx, inY: cy, outX: cx, outY: cy, smooth: false });
      cmd = cmd === 'm' ? 'l' : 'L';
      continue;
    }

    if (cmd === 'L' || cmd === 'l') {
      const x = nextNum();
      const y = nextNum();
      cx = cmd === 'l' ? cx + x : x;
      cy = cmd === 'l' ? cy + y : y;
      nodes.push({ x: cx, y: cy, inX: cx, inY: cy, outX: cx, outY: cy, smooth: false });
      continue;
    }

    if (cmd === 'H' || cmd === 'h') {
      const x = nextNum();
      cx = cmd === 'h' ? cx + x : x;
      nodes.push({ x: cx, y: cy, inX: cx, inY: cy, outX: cx, outY: cy, smooth: false });
      continue;
    }

    if (cmd === 'V' || cmd === 'v') {
      const y = nextNum();
      cy = cmd === 'v' ? cy + y : y;
      nodes.push({ x: cx, y: cy, inX: cx, inY: cy, outX: cx, outY: cy, smooth: false });
      continue;
    }

    if (cmd === 'C' || cmd === 'c') {
      const x1 = nextNum();
      const y1 = nextNum();
      const x2 = nextNum();
      const y2 = nextNum();
      const x = nextNum();
      const y = nextNum();
      const c1x = cmd === 'c' ? cx + x1 : x1;
      const c1y = cmd === 'c' ? cy + y1 : y1;
      const c2x = cmd === 'c' ? cx + x2 : x2;
      const c2y = cmd === 'c' ? cy + y2 : y2;
      const nx = cmd === 'c' ? cx + x : x;
      const ny = cmd === 'c' ? cy + y : y;
      if (nodes.length > 0) {
        const prev = nodes[nodes.length - 1];
        prev.outX = c1x;
        prev.outY = c1y;
        prev.smooth = hasHandle(prev, 'in') && hasHandle(prev, 'out');
      }
      nodes.push({ x: nx, y: ny, inX: c2x, inY: c2y, outX: nx, outY: ny, smooth: false });
      cx = nx;
      cy = ny;
      continue;
    }

    if (cmd === 'Q' || cmd === 'q') {
      const qx = nextNum();
      const qy = nextNum();
      const x = nextNum();
      const y = nextNum();
      const ctrlX = cmd === 'q' ? cx + qx : qx;
      const ctrlY = cmd === 'q' ? cy + qy : qy;
      const nx = cmd === 'q' ? cx + x : x;
      const ny = cmd === 'q' ? cy + y : y;
      // Elevate quadratic Bézier to equivalent cubic Bézier
      const c1x = cx + (2 / 3) * (ctrlX - cx);
      const c1y = cy + (2 / 3) * (ctrlY - cy);
      const c2x = nx + (2 / 3) * (ctrlX - nx);
      const c2y = ny + (2 / 3) * (ctrlY - ny);
      if (nodes.length > 0) {
        const prev = nodes[nodes.length - 1];
        prev.outX = c1x;
        prev.outY = c1y;
      }
      nodes.push({ x: nx, y: ny, inX: c2x, inY: c2y, outX: nx, outY: ny, smooth: false });
      cx = nx;
      cy = ny;
      continue;
    }

    // Unknown command token — skip safely
    i++;
  }

  // If closed and last node duplicates first node, merge incoming handle
  if (closed && nodes.length >= 3) {
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) < 1.5) {
      first.inX = last.inX;
      first.inY = last.inY;
      nodes.pop();
    }
  }

  return { nodes, closed, multiSubpath };
}

/**
 * Reverses a path's draw direction (so Draw On animates from end → start).
 * Safely handles multi-subpath `d` strings by reversing each subpath independently.
 */
export function reversePathData(d: string): string {
  const subpaths = d
    .split(/(?=[Mm])/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (subpaths.length === 0) return d;

  const reversedSubs = subpaths.reverse().map((sub) => {
    const parsed = parsePathToNodes(sub);
    if (parsed.nodes.length < 2) return sub;
    const rev = [...parsed.nodes].reverse().map((n) => ({
      x: n.x,
      y: n.y,
      inX: n.outX,
      inY: n.outY,
      outX: n.inX,
      outY: n.inY,
      smooth: n.smooth,
    }));
    return nodesToPathData(rev, parsed.closed);
  });

  return reversedSubs.join(' ');
}

/**
 * Computes perpendicular distance from point p to segment a-b.
 */
function perpDist(p: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * Ramer–Douglas–Peucker polyline simplification for crisp, lightweight freehand strokes.
 */
export function simplifyPoints(points: Point2D[], epsilon: number): Point2D[] {
  if (points.length <= 2 || epsilon <= 0.1) return points;
  let maxDist = 0;
  let index = 0;
  const end = points.length - 1;
  for (let i = 1; i < end; i++) {
    const d = perpDist(points[i], points[0], points[end]);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }
  if (maxDist > epsilon) {
    const left = simplifyPoints(points.slice(0, index + 1), epsilon);
    const right = simplifyPoints(points.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [points[0], points[end]];
}

/**
 * Converts ordered anchor points into smooth Catmull-Rom cubic Bézier PenNodes.
 */
export function pointsToSmoothNodes(points: Point2D[], closed = false, tension = 0.22): PenNode[] {
  const n = points.length;
  if (n === 0) return [];
  if (n === 1) {
    return [{ x: points[0].x, y: points[0].y, inX: points[0].x, inY: points[0].y, outX: points[0].x, outY: points[0].y, smooth: true }];
  }

  return points.map((pt, i) => {
    const prev = i === 0 ? (closed ? points[n - 1] : pt) : points[i - 1];
    const next = i === n - 1 ? (closed ? points[0] : pt) : points[i + 1];
    const tx = (next.x - prev.x) * tension;
    const ty = (next.y - prev.y) * tension;
    return {
      x: pt.x,
      y: pt.y,
      inX: pt.x - tx,
      inY: pt.y - ty,
      outX: pt.x + tx,
      outY: pt.y + ty,
      smooth: i > 0 && i < n - 1 ? true : closed,
    };
  });
}

export function smoothExistingNodes(nodes: PenNode[], closed = false, tension = 0.22): PenNode[] {
  const pts = nodes.map((n) => ({ x: n.x, y: n.y }));
  return pointsToSmoothNodes(pts, closed, tension);
}

/**
 * Toggles a node between smooth tangent handles and sharp corner point.
 */
export function toggleNodeSmooth(nodes: PenNode[], index: number, closed = false): PenNode[] {
  if (index < 0 || index >= nodes.length) return nodes;
  return nodes.map((node, i) => {
    if (i !== index) return node;
    if (node.smooth || hasHandle(node, 'in') || hasHandle(node, 'out')) {
      return { ...node, inX: node.x, inY: node.y, outX: node.x, outY: node.y, smooth: false };
    }
    const prev = i === 0 ? (closed ? nodes[nodes.length - 1] : node) : nodes[i - 1];
    const next = i === nodes.length - 1 ? (closed ? nodes[0] : node) : nodes[i + 1];
    const dx = (next.x - prev.x) * 0.22;
    const dy = (next.y - prev.y) * 0.22;
    return {
      ...node,
      inX: node.x - dx,
      inY: node.y - dy,
      outX: node.x + dx,
      outY: node.y + dy,
      smooth: true,
    };
  });
}

/**
 * Computes tight bounding box with stroke padding and shifts all node coords into local
 * layer space `(0..width, 0..height)`, returning the canvas center `(cx, cy)`.
 */
export function normalizeNodesToLayerBounds(
  nodes: PenNode[],
  closed: boolean,
  strokeWidth: number
): { cx: number; cy: number; width: number; height: number; pathData: string } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const expand = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  for (const n of nodes) {
    expand(n.x, n.y);
    // Include control handles lightly weighted (or fully) so curved arcs stay inside box
    expand(n.x + (n.inX - n.x) * 0.75, n.y + (n.inY - n.y) * 0.75);
    expand(n.x + (n.outX - n.x) * 0.75, n.y + (n.outY - n.y) * 0.75);
  }

  const pad = Math.max(18, Math.ceil(strokeWidth * 1.6));
  minX -= pad;
  minY -= pad;
  maxX += pad;
  maxY += pad;

  const width = Math.max(48, Math.round(maxX - minX));
  const height = Math.max(48, Math.round(maxY - minY));
  const cx = Math.round(minX + width / 2);
  const cy = Math.round(minY + height / 2);

  const localNodes: PenNode[] = nodes.map((n) => ({
    x: n.x - minX,
    y: n.y - minY,
    inX: n.inX - minX,
    inY: n.inY - minY,
    outX: n.outX - minX,
    outY: n.outY - minY,
    smooth: n.smooth,
  }));

  return {
    cx,
    cy,
    width,
    height,
    pathData: nodesToPathData(localNodes, closed),
  };
}

/**
 * Splits a single open/closed path by inserting a midpoint node on segment `segIndex`.
 */
export function insertNodeOnSegment(nodes: PenNode[], segIndex: number, closed: boolean): PenNode[] {
  if (nodes.length < 2) return nodes;
  const a = nodes[segIndex];
  const b = nodes[(segIndex + 1) % nodes.length];
  if (!a || !b) return nodes;
  // De Casteljau subdivision at t = 0.5
  const m01x = (a.x + a.outX) / 2;
  const m01y = (a.y + a.outY) / 2;
  const m12x = (a.outX + b.inX) / 2;
  const m12y = (a.outY + b.inY) / 2;
  const m23x = (b.inX + b.x) / 2;
  const m23y = (b.inY + b.y) / 2;
  const m012x = (m01x + m12x) / 2;
  const m012y = (m01y + m12y) / 2;
  const m123x = (m12x + m23x) / 2;
  const m123y = (m12y + m23y) / 2;
  const midX = (m012x + m123x) / 2;
  const midY = (m012y + m123y) / 2;

  const updated = nodes.map((n, i) => {
    if (i === segIndex) return { ...n, outX: m01x, outY: m01y };
    if (i === (segIndex + 1) % nodes.length) return { ...n, inX: m23x, inY: m23y };
    return n;
  });

  const newNode: PenNode = {
    x: midX,
    y: midY,
    inX: m012x,
    inY: m012y,
    outX: m123x,
    outY: m123y,
    smooth: a.smooth || b.smooth,
  };

  if (segIndex === nodes.length - 1 && closed) {
    return [...updated, newNode];
  }
  return [...updated.slice(0, segIndex + 1), newNode, ...updated.slice(segIndex + 1)];
}

export function getStrokeDashArray(
  style: VectorStrokeDash | undefined,
  strokeWidth: number
): string | undefined {
  const sw = Math.max(2, strokeWidth);
  if (style === 'dashed') return `${sw * 2.4} ${sw * 1.7}`;
  if (style === 'dotted') return `0.5 ${sw * 2.0}`;
  if (style === 'sketch') return `${sw * 3.4} ${sw * 1.1} ${sw * 0.9} ${sw * 1.3}`;
  return undefined;
}

export function getDefaultCap(cap: VectorStrokeCap | undefined, kind: string): VectorStrokeCap {
  if (cap) return cap;
  if (kind === 'arrow' || kind === 'curved-pointer' || kind === 'highlight-circle' || kind === 'underline' || kind === 'path') {
    return 'round';
  }
  return 'round';
}

export function getDefaultJoin(join: VectorStrokeJoin | undefined): VectorStrokeJoin {
  return join || 'round';
}
