import {
  Check,
  MousePointer2,
  MousePointerClick,
  PenTool,
  Pencil,
  Undo2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { evaluateLayerProps, morphPathData } from './easingEngine.ts';
import {
  getDefaultCap,
  getDefaultJoin,
  getStrokeDashArray,
  hasHandle,
  insertNodeOnSegment,
  nodesToPathData,
  normalizeNodesToLayerBounds,
  parsePathToNodes,
  pointsToSmoothNodes,
  simplifyPoints,
  toggleNodeSmooth,
  type PenNode,
  type Point2D,
} from './pathUtils.ts';
import { sanitizeAndParseSvg } from './templates.ts';
import type {
  VectorCanvasTool,
  VectorKeyframeProps,
  VectorLayer,
  VectorProject,
} from './types.ts';

function SvgSafeGroup({ content, width, height, viewBox }: { content: string; width: number; height: number; viewBox: string }) {
  const ref = useRef<SVGGElement | null>(null);
  useEffect(() => {
    const g = ref.current;
    if (!g) return;
    while (g.firstChild) g.removeChild(g.firstChild);
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${content}</svg>`, 'image/svg+xml');
      const root = doc.querySelector('svg');
      if (!root) return;
      root.querySelectorAll('script, foreignObject, iframe, object, embed, style').forEach((el) => el.remove());
      const wrapper = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      wrapper.setAttribute('x', String(-width / 2));
      wrapper.setAttribute('y', String(-height / 2));
      wrapper.setAttribute('width', String(width));
      wrapper.setAttribute('height', String(height));
      wrapper.setAttribute('viewBox', viewBox);
      for (const node of Array.from(root.childNodes)) {
        const imported = document.importNode(node, true);
        if (imported instanceof Element) {
          const targets = [imported, ...Array.from(imported.querySelectorAll('*'))];
          targets.forEach((el) => {
            for (const attr of Array.from(el.attributes)) {
              const lower = attr.name.toLowerCase();
              const val = attr.value.trim().toLowerCase();
              if (lower.startsWith('on') || val.startsWith('javascript:') || (lower === 'href' && val.startsWith('data:'))) {
                el.removeAttribute(attr.name);
              }
            }
          });
        }
        wrapper.appendChild(imported);
      }
      g.appendChild(wrapper);
    } catch {
      // ignore invalid SVG
    }
  }, [content, width, height, viewBox]);

  return <g ref={ref} />;
}

interface VectorCanvasProps {
  project: VectorProject;
  currentTime: number;
  selectedIds: string[];
  activeTool: VectorCanvasTool;
  penColor: string;
  penWidth: number;
  brushSmoothing: number;
  onToolChange: (tool: VectorCanvasTool) => void;
  onPenColorChange: (color: string) => void;
  onPenWidthChange: (width: number) => void;
  onBrushSmoothingChange: (val: number) => void;
  onSelect: (id: string | null, additive?: boolean) => void;
  onBeforeDrag?: () => void;
  onUpdateLayerProps: (layerId: string, patch: Partial<VectorKeyframeProps>, pushHistory?: boolean) => void;
  onUpdateLayerMeta: (layerId: string, patch: Partial<VectorLayer>, pushHistory?: boolean) => void;
  onCreatePathLayer: (params: {
    name: string;
    cx: number;
    cy: number;
    width: number;
    height: number;
    pathData: string;
    stroke: string;
    strokeWidth: number;
    closed: boolean;
  }) => void;
  onImportLayer: (layer: VectorLayer) => void;
  onToast: (msg: string) => void;
  onTogglePlay: () => void;
}

type DragAction =
  | { mode: 'move'; layerId: string; startSvgX: number; startSvgY: number; origX: number; origY: number }
  | { mode: 'scale'; layerId: string; cx: number; cy: number; startDist: number; origScaleX: number; origScaleY: number }
  | { mode: 'rotate'; layerId: string; cx: number; cy: number; startAngle: number; origRot: number }
  | { mode: 'pen-handle'; nodeIndex: number }
  | { mode: 'brush' }
  | { mode: 'node-anchor'; layerId: string; nodeIndex: number }
  | { mode: 'node-handle'; layerId: string; nodeIndex: number; side: 'in' | 'out' };

function snapAnglePoint(anchor: Point2D, cursor: Point2D): Point2D {
  const dx = cursor.x - anchor.x;
  const dy = cursor.y - anchor.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return cursor;
  const angle = Math.atan2(dy, dx);
  const snapped = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
  return {
    x: anchor.x + Math.cos(snapped) * dist,
    y: anchor.y + Math.sin(snapped) * dist,
  };
}

export function VectorCanvas({
  project,
  currentTime,
  selectedIds,
  activeTool,
  penColor,
  penWidth,
  brushSmoothing,
  onToolChange,
  onPenColorChange,
  onPenWidthChange,
  onBrushSmoothingChange,
  onSelect,
  onBeforeDrag,
  onUpdateLayerProps,
  onUpdateLayerMeta,
  onCreatePathLayer,
  onImportLayer,
  onToast,
  onTogglePlay,
}: VectorCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<DragAction | null>(null);
  const [guides, setGuides] = useState<{ x: number | null; y: number | null }>({ x: null, y: null });
  const [dragOverFile, setDragOverFile] = useState(false);

  // Pen & freehand drawing state (stage SVG coordinates)
  const [penNodes, setPenNodes] = useState<PenNode[]>([]);
  const [penCursor, setPenCursor] = useState<Point2D | null>(null);
  const [brushPoints, setBrushPoints] = useState<Point2D[]>([]);
  const [activeNodeIndex, setActiveNodeIndex] = useState<number | null>(null);
  const brushPointsRef = useRef<Point2D[]>([]);
  const penNodesRef = useRef<PenNode[]>(penNodes);
  penNodesRef.current = penNodes;

  const { width: W, height: H, bgMode, bgColor, bgGradientEnd } = project;
  const primaryId = selectedIds[selectedIds.length - 1] ?? null;
  const primaryLayer = project.layers.find((l) => l.id === primaryId) ?? null;

  const evaluatedMap = useMemo(
    () => new Map(project.layers.map((l) => [l.id, evaluateLayerProps(l, currentTime)])),
    [project.layers, currentTime]
  );

  // Parse active path layer for Node Edit mode
  const parsedPrimaryPath = useMemo(() => {
    if (activeTool !== 'node' || !primaryLayer?.pathData) return null;
    return parsePathToNodes(primaryLayer.pathData);
  }, [activeTool, primaryLayer?.pathData]);

  // Clear in-progress draft when leaving pen/brush mode
  useEffect(() => {
    if (activeTool !== 'pen') {
      setPenNodes([]);
      setPenCursor(null);
    }
    if (activeTool !== 'brush') {
      setBrushPoints([]);
      brushPointsRef.current = [];
    }
    if (activeTool !== 'node') {
      setActiveNodeIndex(null);
    }
  }, [activeTool]);

  const finishPenPath = useCallback(
    (closed: boolean) => {
      const nodes = penNodesRef.current;
      if (nodes.length < 2) {
        setPenNodes([]);
        setPenCursor(null);
        return;
      }
      const norm = normalizeNodesToLayerBounds(nodes, closed, penWidth);
      onCreatePathLayer({
        name: closed ? 'Pen Shape' : 'Pen Path',
        cx: norm.cx,
        cy: norm.cy,
        width: norm.width,
        height: norm.height,
        pathData: norm.pathData,
        stroke: penColor,
        strokeWidth: penWidth,
        closed,
      });
      setPenNodes([]);
      setPenCursor(null);
      onToast(closed ? 'Closed pen shape created' : 'Pen path created with Draw On');
    },
    [onCreatePathLayer, onToast, penColor, penWidth]
  );

  const cancelPenPath = useCallback(() => {
    setPenNodes([]);
    setPenCursor(null);
  }, []);

  const undoPenNode = useCallback(() => {
    setPenNodes((prev) => prev.slice(0, -1));
  }, []);

  // Pen keyboard shortcuts (Enter finish, Backspace undo node, Escape cancel)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;

      if (activeTool === 'pen' && penNodesRef.current.length > 0) {
        if (e.key === 'Enter') {
          e.preventDefault();
          finishPenPath(false);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          cancelPenPath();
        } else if (e.key === 'Backspace' || e.key === 'Delete') {
          e.preventDefault();
          undoPenNode();
        }
      } else if (activeTool === 'node' && primaryLayer && parsedPrimaryPath && activeNodeIndex !== null) {
        if ((e.key === 'Backspace' || e.key === 'Delete') && parsedPrimaryPath.nodes.length > 2) {
          e.preventDefault();
          const next = parsedPrimaryPath.nodes.filter((_, idx) => idx !== activeNodeIndex);
          onUpdateLayerMeta(primaryLayer.id, { pathData: nodesToPathData(next, parsedPrimaryPath.closed) }, true);
          setActiveNodeIndex(null);
          onToast('Node deleted');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTool, activeNodeIndex, cancelPenPath, finishPenPath, onToast, onUpdateLayerMeta, parsedPrimaryPath, primaryLayer, undoPenNode]);

  const clientToSvg = (clientX: number, clientY: number): Point2D => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * project.width,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * project.height,
    };
  };

  /** Maps a canvas SVG coordinate into a layer's local pathData space (0..width, 0..height). */
  const svgToLayerLocal = (pt: Point2D, layer: VectorLayer): Point2D => {
    const p = evaluatedMap.get(layer.id);
    if (!p) return pt;
    const dx = pt.x - p.x;
    const dy = pt.y - p.y;
    const rad = (-p.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const rx = dx * cos - dy * sin;
    const ry = dx * sin + dy * cos;
    const sx = rx / (Math.abs(p.scaleX) < 0.05 ? 0.05 : p.scaleX);
    const sy = ry / (Math.abs(p.scaleY) < 0.05 ? 0.05 : p.scaleY);
    const skewRad = (p.skewX * Math.PI) / 180;
    const unskewX = sx - Math.tan(skewRad) * sy;
    return {
      x: unskewX + layer.width / 2,
      y: sy + layer.height / 2,
    };
  };

  const applyEditedNodes = (layer: VectorLayer, nodes: PenNode[], closed: boolean, pushHistory = false) => {
    onUpdateLayerMeta(layer.id, { pathData: nodesToPathData(nodes, closed) }, pushHistory);
  };

  const handleStagePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const rawPt = clientToSvg(e.clientX, e.clientY);

    if (activeTool === 'pen') {
      e.stopPropagation();
      const current = penNodesRef.current;
      // Close path if clicking near first node
      if (current.length >= 2) {
        const first = current[0];
        const snapDist = Math.max(18, W * 0.022);
        if (Math.hypot(rawPt.x - first.x, rawPt.y - first.y) <= snapDist) {
          finishPenPath(true);
          return;
        }
      }
      const pt =
        e.shiftKey && current.length > 0
          ? snapAnglePoint(current[current.length - 1], rawPt)
          : rawPt;
      const sx = project.snapToGrid ? Math.round(pt.x / project.gridSize) * project.gridSize : pt.x;
      const sy = project.snapToGrid ? Math.round(pt.y / project.gridSize) * project.gridSize : pt.y;

      const newNode: PenNode = { x: sx, y: sy, inX: sx, inY: sy, outX: sx, outY: sy, smooth: false };
      const idx = current.length;
      setPenNodes([...current, newNode]);
      setPenCursor({ x: sx, y: sy });
      svgRef.current?.setPointerCapture(e.pointerId);
      setDrag({ mode: 'pen-handle', nodeIndex: idx });
      return;
    }

    if (activeTool === 'brush') {
      e.stopPropagation();
      brushPointsRef.current = [rawPt];
      setBrushPoints([rawPt]);
      svgRef.current?.setPointerCapture(e.pointerId);
      setDrag({ mode: 'brush' });
      return;
    }

    if (e.target === svgRef.current || (e.target as Element).getAttribute('data-bg') === 'true') {
      onSelect(null, false);
      setActiveNodeIndex(null);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rawPt = clientToSvg(e.clientX, e.clientY);

    if (activeTool === 'pen') {
      const current = penNodesRef.current;
      const nextPt =
        e.shiftKey && current.length > 0 && drag?.mode !== 'pen-handle'
          ? snapAnglePoint(current[current.length - 1], rawPt)
          : rawPt;
      setPenCursor(nextPt);
    }

    if (!drag) return;

    if (drag.mode === 'pen-handle') {
      setPenNodes((prev) =>
        prev.map((n, i) => {
          if (i !== drag.nodeIndex) return n;
          const dx = rawPt.x - n.x;
          const dy = rawPt.y - n.y;
          if (Math.hypot(dx, dy) < 3) return n;
          return {
            ...n,
            outX: n.x + dx,
            outY: n.y + dy,
            inX: n.x - dx,
            inY: n.y - dy,
            smooth: true,
          };
        })
      );
      return;
    }

    if (drag.mode === 'brush') {
      const pts = brushPointsRef.current;
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(rawPt.x - last.x, rawPt.y - last.y) >= 4) {
        const next = [...pts, rawPt];
        brushPointsRef.current = next;
        setBrushPoints(next);
      }
      return;
    }

    if (drag.mode === 'node-anchor' && primaryLayer && parsedPrimaryPath) {
      const local = svgToLayerLocal(rawPt, primaryLayer);
      const nextNodes = parsedPrimaryPath.nodes.map((n, i) => {
        if (i !== drag.nodeIndex) return n;
        const dx = local.x - n.x;
        const dy = local.y - n.y;
        return {
          ...n,
          x: local.x,
          y: local.y,
          inX: n.inX + dx,
          inY: n.inY + dy,
          outX: n.outX + dx,
          outY: n.outY + dy,
        };
      });
      applyEditedNodes(primaryLayer, nextNodes, parsedPrimaryPath.closed, false);
      return;
    }

    if (drag.mode === 'node-handle' && primaryLayer && parsedPrimaryPath) {
      const local = svgToLayerLocal(rawPt, primaryLayer);
      const nextNodes = parsedPrimaryPath.nodes.map((n, i) => {
        if (i !== drag.nodeIndex) return n;
        const dx = local.x - n.x;
        const dy = local.y - n.y;
        const breakTangent = e.altKey;
        if (drag.side === 'out') {
          return {
            ...n,
            outX: local.x,
            outY: local.y,
            inX: breakTangent || !n.smooth ? n.inX : n.x - dx,
            inY: breakTangent || !n.smooth ? n.inY : n.y - dy,
            smooth: breakTangent ? false : n.smooth,
          };
        }
        return {
          ...n,
          inX: local.x,
          inY: local.y,
          outX: breakTangent || !n.smooth ? n.outX : n.x - dx,
          outY: breakTangent || !n.smooth ? n.outY : n.y - dy,
          smooth: breakTangent ? false : n.smooth,
        };
      });
      applyEditedNodes(primaryLayer, nextNodes, parsedPrimaryPath.closed, false);
      return;
    }

    if (drag.mode === 'move') {
      let nextX = drag.origX + (rawPt.x - drag.startSvgX);
      let nextY = drag.origY + (rawPt.y - drag.startSvgY);
      let gx: number | null = null;
      let gy: number | null = null;

      if (Math.abs(nextX - W / 2) < 16) {
        nextX = W / 2;
        gx = W / 2;
      }
      if (Math.abs(nextY - H / 2) < 16) {
        nextY = H / 2;
        gy = H / 2;
      }

      if (gx === null || gy === null) {
        for (const other of project.layers) {
          if (other.id === drag.layerId || other.hidden) continue;
          const op = evaluatedMap.get(other.id);
          if (!op) continue;
          if (gx === null && Math.abs(nextX - op.x) < 14) {
            nextX = op.x;
            gx = op.x;
          }
          if (gy === null && Math.abs(nextY - op.y) < 14) {
            nextY = op.y;
            gy = op.y;
          }
        }
      }

      if (project.snapToGrid && gx === null) {
        nextX = Math.round(nextX / project.gridSize) * project.gridSize;
      }
      if (project.snapToGrid && gy === null) {
        nextY = Math.round(nextY / project.gridSize) * project.gridSize;
      }

      setGuides({ x: gx, y: gy });
      onUpdateLayerProps(drag.layerId, { x: Math.round(nextX), y: Math.round(nextY) }, false);
    } else if (drag.mode === 'scale') {
      const dist = Math.hypot(rawPt.x - drag.cx, rawPt.y - drag.cy);
      const ratio = Math.max(0.15, Math.min(4, dist / Math.max(12, drag.startDist)));
      onUpdateLayerProps(
        drag.layerId,
        {
          scaleX: Number((drag.origScaleX * ratio).toFixed(2)),
          scaleY: Number((drag.origScaleY * ratio).toFixed(2)),
        },
        false
      );
    } else if (drag.mode === 'rotate') {
      const ang = (Math.atan2(rawPt.y - drag.cy, rawPt.x - drag.cx) * 180) / Math.PI;
      let nextRot = drag.origRot + (ang - drag.startAngle);
      if (Math.abs(nextRot % 90) < 4) nextRot = Math.round(nextRot / 90) * 90;
      onUpdateLayerProps(drag.layerId, { rotation: Math.round(nextRot) }, false);
    }
  };

  const handlePointerUp = () => {
    if (drag?.mode === 'brush') {
      const pts = brushPointsRef.current;
      brushPointsRef.current = [];
      setBrushPoints([]);
      setDrag(null);
      if (pts.length >= 2) {
        const epsilon = 1.5 + brushSmoothing * 1.6;
        const simplified = simplifyPoints(pts, epsilon);
        if (simplified.length >= 2) {
          const smoothNodes = pointsToSmoothNodes(simplified, false, 0.22);
          const norm = normalizeNodesToLayerBounds(smoothNodes, false, penWidth);
          onCreatePathLayer({
            name: 'Freehand Stroke',
            cx: norm.cx,
            cy: norm.cy,
            width: norm.width,
            height: norm.height,
            pathData: norm.pathData,
            stroke: penColor,
            strokeWidth: penWidth,
            closed: false,
          });
          onToast('Freehand stroke added with Draw On');
        }
      }
      return;
    }

    if (drag) {
      setDrag(null);
      setGuides({ x: null, y: null });
    }
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverFile(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.svg') && file.type !== 'image/svg+xml') {
      onToast('Drop a valid .svg file onto the stage.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const { layer, error } = sanitizeAndParseSvg(String(reader.result || ''), W / 2, H / 2, project.duration);
      if (error || !layer) {
        onToast(error || 'Could not parse SVG file.');
        return;
      }
      layer.name = file.name.replace(/\.svg$/i, '').slice(0, 24) || 'Imported SVG';
      onImportLayer(layer);
      onToast(`Imported ${file.name}`);
    };
    reader.readAsText(file);
  };

  const bgCheckerClass =
    bgMode === 'transparent'
      ? 'bg-[linear-gradient(45deg,#222630_25%,transparent_25%),linear-gradient(-45deg,#222630_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#222630_75%),linear-gradient(-45deg,transparent_75%,#222630_75%)] bg-[length:24px_24px] bg-[position:0_0,0_12px,12px_-12px,-12px_0] bg-[#161920]'
      : '';

  const cursorClass =
    activeTool === 'pen' || activeTool === 'brush'
      ? 'cursor-crosshair'
      : activeTool === 'node'
      ? 'cursor-default'
      : '';

  // Live rubber-band preview for Pen tool
  const penDraftD = useMemo(() => {
    if (penNodes.length === 0) return '';
    return nodesToPathData(penNodes, false);
  }, [penNodes]);

  const penPreviewSegD = useMemo(() => {
    if (penNodes.length === 0 || !penCursor || drag?.mode === 'pen-handle') return '';
    const last = penNodes[penNodes.length - 1];
    if (hasHandle(last, 'out')) {
      return `M ${last.x} ${last.y} C ${last.outX} ${last.outY}, ${penCursor.x} ${penCursor.y}, ${penCursor.x} ${penCursor.y}`;
    }
    return `M ${last.x} ${last.y} L ${penCursor.x} ${penCursor.y}`;
  }, [drag?.mode, penCursor, penNodes]);

  const nearFirstPenNode = useMemo(() => {
    if (penNodes.length < 2 || !penCursor) return false;
    const snapDist = Math.max(18, W * 0.022);
    return Math.hypot(penCursor.x - penNodes[0].x, penCursor.y - penNodes[0].y) <= snapDist;
  }, [W, penCursor, penNodes]);

  const brushPreviewD = useMemo(() => {
    if (brushPoints.length < 2) return '';
    return `M ${brushPoints.map((pt) => `${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' L ')}`;
  }, [brushPoints]);

  const uiScale = Math.max(0.75, Math.min(2.4, Math.min(W, H) / 900));

  return (
    <div
      className="relative flex-1 min-h-0 flex items-center justify-center p-2.5 sm:p-5 lg:p-8 pt-12 sm:pt-14 overflow-hidden select-none"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOverFile(true);
      }}
      onDragLeave={() => setDragOverFile(false)}
      onDrop={handleFileDrop}
    >
      {/* Floating Canvas Tool Mode Bar */}
      <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-1.5 max-w-[calc(100%-1rem)]">
        <div className="flex items-center gap-0.5 p-1 rounded-lg bg-[#141720]/95 backdrop-blur-md border border-[#282E3C] shadow-xl">
          {(
            [
              { id: 'select' as const, label: 'Select', key: 'V', icon: MousePointer2 },
              { id: 'pen' as const, label: 'Pen', key: 'P', icon: PenTool },
              { id: 'brush' as const, label: 'Brush', key: 'B', icon: Pencil },
              { id: 'node' as const, label: 'Nodes', key: 'A', icon: MousePointerClick },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                title={`${t.label} (${t.key})`}
                onClick={() => onToolChange(t.id)}
                className={`px-2 sm:px-2.5 h-7 rounded-md text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'text-[#A3AAB8] hover:text-white hover:bg-[#222734]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Contextual Pen / Brush bar */}
        {activeTool === 'pen' || activeTool === 'brush' ? (
          <div className="flex items-center gap-2 px-2.5 h-9 rounded-lg bg-[#141720]/95 backdrop-blur-md border border-[#282E3C] shadow-xl text-[11px]">
            <input
              type="color"
              aria-label="Pen stroke color"
              value={penColor}
              onChange={(e) => onPenColorChange(e.target.value)}
              className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer shrink-0"
            />
            <label className="flex items-center gap-1.5 text-[#9CA3B0]">
              <span className="font-mono text-white w-6 text-right">{penWidth}</span>
              <input
                type="range"
                min={2}
                max={24}
                value={penWidth}
                onChange={(e) => onPenWidthChange(Number(e.target.value))}
                className="w-14 accent-orange-500"
              />
            </label>
            {activeTool === 'brush' ? (
              <label className="hidden sm:flex items-center gap-1.5 text-[#9CA3B0] border-l border-[#282E3C] pl-2">
                <span>Smooth</span>
                <input
                  type="range"
                  min={0}
                  max={8}
                  step={0.5}
                  value={brushSmoothing}
                  onChange={(e) => onBrushSmoothingChange(Number(e.target.value))}
                  className="w-14 accent-orange-500"
                />
              </label>
            ) : null}
            {activeTool === 'pen' && penNodes.length > 0 ? (
              <div className="flex items-center gap-1 border-l border-[#282E3C] pl-2">
                <button
                  type="button"
                  title="Undo last point (Backspace)"
                  onClick={undoPenNode}
                  className="p-1 rounded hover:bg-[#232836] text-[#C5CCD9] cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                {penNodes.length >= 2 ? (
                  <button
                    type="button"
                    onClick={() => finishPenPath(false)}
                    className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    Done
                  </button>
                ) : null}
                {penNodes.length >= 3 ? (
                  <button
                    type="button"
                    onClick={() => finishPenPath(true)}
                    className="px-2 py-0.5 rounded bg-orange-500/20 hover:bg-orange-500/30 border border-orange-500/40 text-orange-200 font-medium cursor-pointer"
                  >
                    Close
                  </button>
                ) : null}
                <button
                  type="button"
                  title="Cancel path (Esc)"
                  onClick={cancelPenPath}
                  className="p-1 rounded hover:bg-rose-500/20 text-[#9CA3B0] hover:text-rose-300 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Subtle contextual hint for drawing modes */}
      {(activeTool === 'pen' && penNodes.length === 0) || (activeTool === 'node' && (!primaryLayer?.pathData || parsedPrimaryPath?.multiSubpath)) ? (
        <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-[#141720]/90 border border-[#282E3C] text-[10px] text-[#A3AAB8] pointer-events-none whitespace-nowrap max-w-[calc(100%-2rem)] truncate">
          {activeTool === 'pen'
            ? 'Click to place points · Drag to curve · Double-click or Enter to finish'
            : !primaryLayer?.pathData
            ? 'Select a Path, Arrow, Star, or Pen layer to edit anchor nodes'
            : 'Multi-stroke shape detected — edits primary stroke cleanly'}
        </div>
      ) : null}

      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={() => {
          if (activeTool === 'pen') {
            finishPenPath(false);
          } else if (activeTool === 'select') {
            onTogglePlay();
          }
        }}
        className={`max-w-full max-h-full w-auto h-auto rounded-lg shadow-2xl border touch-none transition-colors ${cursorClass} ${
          dragOverFile ? 'border-orange-500 ring-2 ring-orange-500/40' : 'border-[#252935]'
        } ${bgCheckerClass}`}
        style={{ aspectRatio: `${W} / ${H}` }}
      >
        <defs>
          {bgMode === 'gradient' ? (
            <linearGradient id="stageBgGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={bgColor} />
              <stop offset="100%" stopColor={bgGradientEnd} />
            </linearGradient>
          ) : null}
          {bgMode === 'grid' ? (
            <pattern id="stageGrid" width={Math.max(24, project.gridSize * 2)} height={Math.max(24, project.gridSize * 2)} patternUnits="userSpaceOnUse">
              <path
                d={`M ${Math.max(24, project.gridSize * 2)} 0 L 0 0 0 ${Math.max(24, project.gridSize * 2)}`}
                fill="none"
                stroke="rgba(255,255,255,0.065)"
                strokeWidth="1"
              />
            </pattern>
          ) : null}
          {bgMode === 'dots' ? (
            <pattern id="stageDots" width={Math.max(24, project.gridSize * 2)} height={Math.max(24, project.gridSize * 2)} patternUnits="userSpaceOnUse">
              <circle cx={Math.max(24, project.gridSize * 2) / 2} cy={Math.max(24, project.gridSize * 2) / 2} r="2" fill="rgba(255,255,255,0.13)" />
            </pattern>
          ) : null}

          {project.layers.map((layer) => {
            const lp = evaluatedMap.get(layer.id)!;
            const dashPattern = getStrokeDashArray(layer.strokeDash, layer.strokeWidth);
            const isDrawing = lp.drawProgress < 0.999;
            return (
              <g key={`defs_${layer.id}`}>
                <filter id={`flt_${layer.id}`} x="-40%" y="-40%" width="180%" height="180%">
                  <feDropShadow
                    dx="0"
                    dy={layer.shadowOffsetY}
                    stdDeviation={Math.max(0.5, layer.shadowBlur * 0.45)}
                    floodColor={lp.shadowColor}
                    floodOpacity={lp.shadowOpacity}
                  />
                </filter>
                {layer.pathData && dashPattern && isDrawing ? (
                  <mask
                    id={`dmsk_${layer.id}`}
                    maskUnits="userSpaceOnUse"
                    x={-layer.width}
                    y={-layer.height}
                    width={layer.width * 3}
                    height={layer.height * 3}
                  >
                    <path
                      d={morphPathData(layer.pathData, layer.morphTargetPath, lp.morphAmount)}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth={Math.max(4, layer.strokeWidth + 8)}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      pathLength={1}
                      strokeDasharray="1"
                      strokeDashoffset={1 - lp.drawProgress}
                    />
                  </mask>
                ) : null}
              </g>
            );
          })}
        </defs>

        {/* Background */}
        {bgMode === 'solid' ? <rect data-bg="true" width={W} height={H} fill={bgColor} /> : null}
        {bgMode === 'gradient' ? <rect data-bg="true" width={W} height={H} fill="url(#stageBgGrad)" /> : null}
        {bgMode === 'chroma-green' ? <rect data-bg="true" width={W} height={H} fill="#00FF00" /> : null}
        {bgMode === 'chroma-blue' ? <rect data-bg="true" width={W} height={H} fill="#0000FF" /> : null}
        {bgMode === 'grid' ? (
          <>
            <rect data-bg="true" width={W} height={H} fill={bgColor} />
            <rect data-bg="true" width={W} height={H} fill="url(#stageGrid)" />
          </>
        ) : null}
        {bgMode === 'dots' ? (
          <>
            <rect data-bg="true" width={W} height={H} fill={bgColor} />
            <rect data-bg="true" width={W} height={H} fill="url(#stageDots)" />
          </>
        ) : null}
        {bgMode === 'transparent' ? <rect data-bg="true" width={W} height={H} fill="transparent" /> : null}

        {/* Vector Layers */}
        {project.layers.map((layer) => {
          if (layer.hidden) return null;
          const p = evaluatedMap.get(layer.id)!;
          const hw = layer.width / 2;
          const hh = layer.height / 2;
          const isSelected = selectedIds.includes(layer.id);
          const isPrimary = primaryId === layer.id;
          const handleDenom = Math.max(0.45, Math.abs(Math.min(p.scaleX, p.scaleY)));
          const capStyle = getDefaultCap(layer.strokeCap, layer.kind);
          const joinStyle = getDefaultJoin(layer.strokeJoin);
          const dashPattern = getStrokeDashArray(layer.strokeDash, layer.strokeWidth);
          const isDrawing = p.drawProgress < 0.999;
          const strokeCol = layer.strokeWidth > 0 && p.strokeOpacity > 0.01 ? p.stroke : 'none';
          const dashProps = isDrawing
            ? {
                pathLength: 1,
                strokeDasharray: '1',
                strokeDashoffset: 1 - p.drawProgress,
                strokeLinecap: capStyle,
                strokeLinejoin: joinStyle,
              }
            : dashPattern
            ? {
                strokeDasharray: dashPattern,
                strokeLinecap: capStyle,
                strokeLinejoin: joinStyle,
              }
            : {
                strokeLinecap: capStyle,
                strokeLinejoin: joinStyle,
              };
          const filterAttr = layer.shadowBlur > 0 && p.shadowOpacity > 0.02 ? `url(#flt_${layer.id})` : undefined;
          const showTransformHandles = activeTool === 'select' && isPrimary && !layer.locked;
          const showNodeOverlay = activeTool === 'node' && isPrimary && !layer.locked && parsedPrimaryPath && parsedPrimaryPath.nodes.length > 0;
          const drawOnlyMode = activeTool === 'pen' || activeTool === 'brush';

          return (
            <g
              key={layer.id}
              transform={`translate(${p.x}, ${p.y}) rotate(${p.rotation}) skewX(${p.skewX}) scale(${p.scaleX}, ${p.scaleY})`}
              opacity={p.opacity}
              filter={filterAttr}
              style={{
                cursor: drawOnlyMode
                  ? 'crosshair'
                  : layer.locked
                  ? 'not-allowed'
                  : activeTool === 'node'
                  ? 'default'
                  : 'move',
                pointerEvents: drawOnlyMode ? 'none' : 'auto',
              }}
              onPointerDown={(e) => {
                if (drawOnlyMode) return;
                e.stopPropagation();
                const additive = e.shiftKey || e.metaKey || e.ctrlKey;
                onSelect(layer.id, additive);
                if (layer.locked || activeTool === 'node') return;
                onBeforeDrag?.();
                const pt = clientToSvg(e.clientX, e.clientY);
                svgRef.current?.setPointerCapture(e.pointerId);
                setDrag({
                  mode: 'move',
                  layerId: layer.id,
                  startSvgX: pt.x,
                  startSvgY: pt.y,
                  origX: p.x,
                  origY: p.y,
                });
              }}
            >
              {layer.kind === 'rect' || layer.kind === 'rounded-card' ? (
                <rect
                  x={-hw}
                  y={-hh}
                  width={layer.width}
                  height={layer.height}
                  rx={Math.min(layer.cornerRadius, hw, hh)}
                  fill={p.fill}
                  stroke={strokeCol}
                  strokeWidth={layer.strokeWidth}
                  strokeOpacity={p.strokeOpacity}
                  {...dashProps}
                />
              ) : layer.kind === 'circle' ? (
                <ellipse
                  cx={0}
                  cy={0}
                  rx={hw}
                  ry={hh}
                  fill={p.fill}
                  stroke={strokeCol}
                  strokeWidth={layer.strokeWidth}
                  strokeOpacity={p.strokeOpacity}
                  {...dashProps}
                />
              ) : layer.kind === 'badge' ? (
                <>
                  <rect
                    x={-hw}
                    y={-hh}
                    width={layer.width}
                    height={layer.height}
                    rx={Math.min(layer.cornerRadius, hh)}
                    fill={p.fill}
                    stroke={strokeCol}
                    strokeWidth={layer.strokeWidth}
                    strokeOpacity={p.strokeOpacity}
                  />
                  <text
                    x={0}
                    y={2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="#FFFFFF"
                    fontFamily={`"${layer.fontFamily || 'Plus Jakarta Sans'}", sans-serif`}
                    fontWeight={700}
                    fontSize={layer.fontSize || 24}
                  >
                    {layer.text || ''}
                  </text>
                </>
              ) : layer.kind === 'text' ? (
                <text
                  x={0}
                  y={4}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={p.fill}
                  fontFamily={`"${layer.fontFamily || 'Plus Jakarta Sans'}", sans-serif`}
                  fontWeight={700}
                  fontSize={layer.fontSize || 42}
                >
                  {layer.text || ''}
                </text>
              ) : layer.kind === 'imported-svg' && layer.svgContent ? (
                <SvgSafeGroup
                  content={layer.svgContent}
                  width={layer.width}
                  height={layer.height}
                  viewBox={layer.svgViewBox || `0 0 ${layer.width} ${layer.height}`}
                />
              ) : layer.pathData ? (
                <g transform={`translate(${-hw}, ${-hh})`}>
                  {dashPattern && isDrawing ? (
                    <path
                      d={morphPathData(layer.pathData, layer.morphTargetPath, p.morphAmount)}
                      fill={p.fill}
                      stroke={strokeCol}
                      strokeWidth={layer.strokeWidth}
                      strokeOpacity={p.strokeOpacity}
                      strokeDasharray={dashPattern}
                      strokeLinecap={capStyle}
                      strokeLinejoin={joinStyle}
                      mask={`url(#dmsk_${layer.id})`}
                    />
                  ) : (
                    <path
                      d={morphPathData(layer.pathData, layer.morphTargetPath, p.morphAmount)}
                      fill={p.fill}
                      stroke={strokeCol}
                      strokeWidth={layer.strokeWidth}
                      strokeOpacity={p.strokeOpacity}
                      {...dashProps}
                    />
                  )}
                </g>
              ) : null}

              {/* Selection Bounds */}
              {isSelected && !drawOnlyMode ? (
                <g className="pointer-events-none">
                  <rect
                    x={-hw - 8}
                    y={-hh - 8}
                    width={layer.width + 16}
                    height={layer.height + 16}
                    fill="none"
                    stroke={activeTool === 'node' ? '#38BDF8' : '#F97316'}
                    strokeWidth={1.6 / handleDenom}
                    strokeDasharray="6 4"
                    rx={6}
                  />
                </g>
              ) : null}

              {/* Transform Handles (Select mode) */}
              {showTransformHandles ? (
                <>
                  <circle
                    cx={hw + 8}
                    cy={hh + 8}
                    r={10 / handleDenom}
                    fill="#F97316"
                    stroke="#FFFFFF"
                    strokeWidth={2 / handleDenom}
                    style={{ cursor: 'nwse-resize' }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onBeforeDrag?.();
                      const pt = clientToSvg(e.clientX, e.clientY);
                      svgRef.current?.setPointerCapture(e.pointerId);
                      setDrag({
                        mode: 'scale',
                        layerId: layer.id,
                        cx: p.x,
                        cy: p.y,
                        startDist: Math.hypot(pt.x - p.x, pt.y - p.y),
                        origScaleX: p.scaleX,
                        origScaleY: p.scaleY,
                      });
                    }}
                  />
                  <line
                    x1={0}
                    y1={-hh - 8}
                    x2={0}
                    y2={-hh - 34}
                    stroke="#F97316"
                    strokeWidth={2 / handleDenom}
                  />
                  <circle
                    cx={0}
                    cy={-hh - 34}
                    r={9 / handleDenom}
                    fill="#15171C"
                    stroke="#F97316"
                    strokeWidth={2.5 / handleDenom}
                    style={{ cursor: 'grab' }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onBeforeDrag?.();
                      const pt = clientToSvg(e.clientX, e.clientY);
                      svgRef.current?.setPointerCapture(e.pointerId);
                      setDrag({
                        mode: 'rotate',
                        layerId: layer.id,
                        cx: p.x,
                        cy: p.y,
                        startAngle: (Math.atan2(pt.y - p.y, pt.x - p.x) * 180) / Math.PI,
                        origRot: p.rotation,
                      });
                    }}
                  />
                </>
              ) : null}

              {/* Interactive Node & Bézier Handle Editor */}
              {showNodeOverlay && parsedPrimaryPath ? (
                <g transform={`translate(${-hw}, ${-hh})`}>
                  {/* Path skeleton outline */}
                  <path
                    d={nodesToPathData(parsedPrimaryPath.nodes, parsedPrimaryPath.closed)}
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth={1.6 / handleDenom}
                    strokeOpacity={0.8}
                    className="pointer-events-none"
                  />

                  {/* Segment midpoint "+" buttons to insert new nodes */}
                  {parsedPrimaryPath.nodes.map((node, i) => {
                    const segCount = parsedPrimaryPath.closed ? parsedPrimaryPath.nodes.length : parsedPrimaryPath.nodes.length - 1;
                    if (i >= segCount) return null;
                    const next = parsedPrimaryPath.nodes[(i + 1) % parsedPrimaryPath.nodes.length];
                    const mx = (node.x + node.outX + next.inX + next.x) / 4;
                    const my = (node.y + node.outY + next.inY + next.y) / 4;
                    return (
                      <circle
                        key={`mid_${i}`}
                        cx={mx}
                        cy={my}
                        r={5 / handleDenom}
                        fill="#0E0F12"
                        stroke="#38BDF8"
                        strokeWidth={1.5 / handleDenom}
                        opacity={0.7}
                        style={{ cursor: 'copy' }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onBeforeDrag?.();
                          const nextNodes = insertNodeOnSegment(parsedPrimaryPath.nodes, i, parsedPrimaryPath.closed);
                          applyEditedNodes(layer, nextNodes, parsedPrimaryPath.closed, true);
                          setActiveNodeIndex(i + 1);
                          onToast('Added anchor point');
                        }}
                      />
                    );
                  })}

                  {/* Bézier tangent lines & handles */}
                  {parsedPrimaryPath.nodes.map((node, i) => (
                    <g key={`hdl_${i}`}>
                      {hasHandle(node, 'in') ? (
                        <>
                          <line
                            x1={node.x}
                            y1={node.y}
                            x2={node.inX}
                            y2={node.inY}
                            stroke="#F97316"
                            strokeWidth={1.4 / handleDenom}
                          />
                          <circle
                            cx={node.inX}
                            cy={node.inY}
                            r={5.5 / handleDenom}
                            fill="#F97316"
                            stroke="#FFFFFF"
                            strokeWidth={1.2 / handleDenom}
                            style={{ cursor: 'pointer' }}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              onBeforeDrag?.();
                              setActiveNodeIndex(i);
                              svgRef.current?.setPointerCapture(e.pointerId);
                              setDrag({ mode: 'node-handle', layerId: layer.id, nodeIndex: i, side: 'in' });
                            }}
                          />
                        </>
                      ) : null}
                      {hasHandle(node, 'out') ? (
                        <>
                          <line
                            x1={node.x}
                            y1={node.y}
                            x2={node.outX}
                            y2={node.outY}
                            stroke="#38BDF8"
                            strokeWidth={1.4 / handleDenom}
                          />
                          <circle
                            cx={node.outX}
                            cy={node.outY}
                            r={5.5 / handleDenom}
                            fill="#38BDF8"
                            stroke="#FFFFFF"
                            strokeWidth={1.2 / handleDenom}
                            style={{ cursor: 'pointer' }}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              onBeforeDrag?.();
                              setActiveNodeIndex(i);
                              svgRef.current?.setPointerCapture(e.pointerId);
                              setDrag({ mode: 'node-handle', layerId: layer.id, nodeIndex: i, side: 'out' });
                            }}
                          />
                        </>
                      ) : null}
                    </g>
                  ))}

                  {/* Anchor points */}
                  {parsedPrimaryPath.nodes.map((node, i) => {
                    const isActive = activeNodeIndex === i;
                    const s = (isActive ? 8 : 6.5) / handleDenom;
                    return node.smooth ? (
                      <circle
                        key={`pt_${i}`}
                        cx={node.x}
                        cy={node.y}
                        r={s}
                        fill={isActive ? '#F97316' : '#FFFFFF'}
                        stroke="#0E0F12"
                        strokeWidth={2 / handleDenom}
                        style={{ cursor: 'move' }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onBeforeDrag?.();
                          setActiveNodeIndex(i);
                          svgRef.current?.setPointerCapture(e.pointerId);
                          setDrag({ mode: 'node-anchor', layerId: layer.id, nodeIndex: i });
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          onBeforeDrag?.();
                          const nextNodes = toggleNodeSmooth(parsedPrimaryPath.nodes, i, parsedPrimaryPath.closed);
                          applyEditedNodes(layer, nextNodes, parsedPrimaryPath.closed, true);
                        }}
                      />
                    ) : (
                      <rect
                        key={`pt_${i}`}
                        x={node.x - s}
                        y={node.y - s}
                        width={s * 2}
                        height={s * 2}
                        fill={isActive ? '#F97316' : '#FFFFFF'}
                        stroke="#0E0F12"
                        strokeWidth={2 / handleDenom}
                        rx={1.5 / handleDenom}
                        style={{ cursor: 'move' }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onBeforeDrag?.();
                          setActiveNodeIndex(i);
                          svgRef.current?.setPointerCapture(e.pointerId);
                          setDrag({ mode: 'node-anchor', layerId: layer.id, nodeIndex: i });
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          onBeforeDrag?.();
                          const nextNodes = toggleNodeSmooth(parsedPrimaryPath.nodes, i, parsedPrimaryPath.closed);
                          applyEditedNodes(layer, nextNodes, parsedPrimaryPath.closed, true);
                        }}
                      />
                    );
                  })}
                </g>
              ) : null}
            </g>
          );
        })}

        {/* Active Pen Tool Draft Overlay */}
        {activeTool === 'pen' && penNodes.length > 0 ? (
          <g className="pointer-events-none">
            <path
              d={penDraftD}
              fill="none"
              stroke={penColor}
              strokeWidth={penWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.95}
            />
            {penPreviewSegD ? (
              <path
                d={penPreviewSegD}
                fill="none"
                stroke={penColor}
                strokeWidth={Math.max(2, penWidth * 0.55)}
                strokeDasharray="10 8"
                strokeLinecap="round"
                opacity={0.65}
              />
            ) : null}
            {penNodes.map((n, i) => (
              <g key={`draft_${i}`}>
                {hasHandle(n, 'in') ? (
                  <>
                    <line x1={n.x} y1={n.y} x2={n.inX} y2={n.inY} stroke="#F97316" strokeWidth={2 * uiScale} />
                    <circle cx={n.inX} cy={n.inY} r={5 * uiScale} fill="#F97316" />
                  </>
                ) : null}
                {hasHandle(n, 'out') ? (
                  <>
                    <line x1={n.x} y1={n.y} x2={n.outX} y2={n.outY} stroke="#38BDF8" strokeWidth={2 * uiScale} />
                    <circle cx={n.outX} cy={n.outY} r={5 * uiScale} fill="#38BDF8" />
                  </>
                ) : null}
                {i === 0 && nearFirstPenNode ? (
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={16 * uiScale}
                    fill="rgba(249,115,22,0.22)"
                    stroke="#F97316"
                    strokeWidth={2.5 * uiScale}
                  />
                ) : null}
                <circle
                  cx={n.x}
                  cy={n.y}
                  r={7 * uiScale}
                  fill={i === 0 ? '#10B981' : '#FFFFFF'}
                  stroke="#0E0F12"
                  strokeWidth={2 * uiScale}
                />
              </g>
            ))}
          </g>
        ) : null}

        {/* Active Freehand Brush Stroke Overlay */}
        {activeTool === 'brush' && brushPreviewD ? (
          <path
            d={brushPreviewD}
            fill="none"
            stroke={penColor}
            strokeWidth={penWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.9}
            className="pointer-events-none"
          />
        ) : null}

        {/* Active Snap Guides */}
        {guides.x !== null ? (
          <line x1={guides.x} y1={0} x2={guides.x} y2={H} stroke="#F97316" strokeWidth={1.5} strokeDasharray="6 6" />
        ) : null}
        {guides.y !== null ? (
          <line x1={0} y1={guides.y} x2={W} y2={guides.y} stroke="#F97316" strokeWidth={1.5} strokeDasharray="6 6" />
        ) : null}

        {/* Creator Safe-Zone Overlays (TikTok / Reels / Shorts) */}
        {project.showSafeZones ? (
          <g className="pointer-events-none">
            <rect
              x={W * 0.06}
              y={H * 0.1}
              width={W * 0.78}
              height={H * 0.68}
              fill="none"
              stroke="rgba(244, 63, 94, 0.7)"
              strokeWidth={2.5}
              strokeDasharray="10 8"
              rx={12}
            />
            <rect
              x={W * 0.86}
              y={H * 0.42}
              width={W * 0.11}
              height={H * 0.36}
              fill="rgba(244, 63, 94, 0.12)"
              stroke="rgba(244, 63, 94, 0.45)"
              strokeWidth={1.5}
              rx={16}
            />
            <rect
              x={W * 0.04}
              y={H * 0.8}
              width={W * 0.92}
              height={H * 0.16}
              fill="rgba(244, 63, 94, 0.12)"
              stroke="rgba(244, 63, 94, 0.45)"
              strokeWidth={1.5}
              rx={12}
            />
            <text x={W * 0.07} y={H * 0.135} fill="rgba(244, 63, 94, 0.9)" fontSize={Math.max(18, Math.round(W * 0.02))} fontFamily="JetBrains Mono, monospace">
              {project.safeZoneStyle.toUpperCase()} SAFE ZONE
            </text>
          </g>
        ) : null}
      </svg>

      {dragOverFile ? (
        <div className="absolute inset-4 rounded-xl border-2 border-dashed border-orange-500 bg-black/55 backdrop-blur-sm flex items-center justify-center pointer-events-none">
          <span className="text-sm font-semibold text-orange-200">Drop .svg file to import onto stage</span>
        </div>
      ) : null}
    </div>
  );
}
