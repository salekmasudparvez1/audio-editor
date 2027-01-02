import {
  Check,
  Eraser,
  Maximize2,
  MousePointer2,
  MousePointerClick,
  PenTool,
  Pencil,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildMotionPathPreview,
  evaluateLayerPath,
  evaluateLayerProps,
  getOnionSkinTimes,
} from './easingEngine.ts';
import {
  erasePathWithCircle,
  getDefaultCap,
  getDefaultJoin,
  getStrokeDashArray,
  hasHandle,
  insertNodeOnSegment,
  nodesToPathData,
  normalizeNodesToLayerBounds,
  parsePathToNodes,
  pathNearLocalPoint,
  pointsToSmoothNodes,
  simplifyPoints,
  toggleNodeSmooth,
  type PenNode,
  type Point2D,
} from './pathUtils.ts';
import { createLayerFromFile } from './mediaImport.ts';
import type {
  VectorCanvasTool,
  VectorEraserMode,
  VectorKeyframeProps,
  VectorLayer,
  VectorPenDrawMode,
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
  eraserSize: number;
  eraserMode: VectorEraserMode;
  penDrawMode: VectorPenDrawMode;
  autoKey: boolean;
  onionSkin: boolean;
  hasCopiedStyle?: boolean;
  onToolChange: (tool: VectorCanvasTool) => void;
  onPenColorChange: (color: string) => void;
  onPenWidthChange: (width: number) => void;
  onBrushSmoothingChange: (val: number) => void;
  onEraserSizeChange: (val: number) => void;
  onEraserModeChange: (mode: VectorEraserMode) => void;
  onPenDrawModeChange: (mode: VectorPenDrawMode) => void;
  onSelect: (id: string | null, additive?: boolean) => void;
  onBeforeDrag?: () => void;
  onUpdateLayerProps: (layerId: string, patch: Partial<VectorKeyframeProps>, pushHistory?: boolean) => void;
  onUpdateLayerMeta: (layerId: string, patch: Partial<VectorLayer>, pushHistory?: boolean) => void;
  onUpdateLayerPath: (layerId: string, pathData: string, pushHistory?: boolean) => void;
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
  onSeek?: (timeSec: number) => void;
  onAddKeyframe?: () => void;
  onDuplicateLayer?: (layerId: string) => void;
  onDeleteLayer?: (layerId: string) => void;
  onCenterLayer?: (layerId: string) => void;
  onFlipLayer?: (layerId: string, axis: 'x' | 'y') => void;
  onReorderLayer?: (layerId: string, dir: 'up' | 'down') => void;
  onCopyStyle?: (layerId: string) => void;
  onPasteStyle?: (layerId: string) => void;
  onToggleOnionSkin?: () => void;
  onToggleSafeZones?: () => void;
  onPasteMedia?: () => void;
  onUploadMedia?: () => void;
}

type DragAction =
  | { mode: 'move'; layerId: string; startSvgX: number; startSvgY: number; origX: number; origY: number }
  | { mode: 'scale'; layerId: string; cx: number; cy: number; startDist: number; origScaleX: number; origScaleY: number }
  | { mode: 'rotate'; layerId: string; cx: number; cy: number; startAngle: number; origRot: number }
  | { mode: 'pen-handle'; nodeIndex: number }
  | { mode: 'brush' }
  | { mode: 'eraser' }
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
  eraserSize,
  eraserMode,
  penDrawMode,
  autoKey,
  onionSkin,
  hasCopiedStyle,
  onToolChange,
  onPenColorChange,
  onPenWidthChange,
  onBrushSmoothingChange,
  onEraserSizeChange,
  onEraserModeChange,
  onPenDrawModeChange,
  onSelect,
  onBeforeDrag,
  onUpdateLayerProps,
  onUpdateLayerMeta,
  onUpdateLayerPath,
  onCreatePathLayer,
  onImportLayer,
  onToast,
  onTogglePlay,
  onSeek,
  onAddKeyframe,
  onDuplicateLayer,
  onDeleteLayer,
  onCenterLayer,
  onFlipLayer,
  onReorderLayer,
  onCopyStyle,
  onPasteStyle,
  onToggleOnionSkin,
  onToggleSafeZones,
  onPasteMedia,
  onUploadMedia,
}: VectorCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<DragAction | null>(null);
  const [guides, setGuides] = useState<{ x: number | null; y: number | null }>({ x: null, y: null });
  const [dragOverFile, setDragOverFile] = useState(false);
  const [stageZoom, setStageZoom] = useState(1);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; layerId: string | null } | null>(null);

  // Pen & freehand drawing state (stage SVG coordinates)
  const [penNodes, setPenNodes] = useState<PenNode[]>([]);
  const [penCursor, setPenCursor] = useState<Point2D | null>(null);
  const [brushPoints, setBrushPoints] = useState<Point2D[]>([]);
  const [eraserCursor, setEraserCursor] = useState<Point2D | null>(null);
  const [activeNodeIndex, setActiveNodeIndex] = useState<number | null>(null);
  const brushPointsRef = useRef<Point2D[]>([]);
  const workingPathMapRef = useRef<Map<string, string>>(new Map());
  const erasedDeletedRef = useRef<Set<string>>(new Set());
  const penNodesRef = useRef<PenNode[]>(penNodes);
  penNodesRef.current = penNodes;

  const { width: W, height: H, bgMode, bgColor, bgGradientEnd } = project;
  const primaryId = selectedIds[selectedIds.length - 1] ?? null;
  const primaryLayer = project.layers.find((l) => l.id === primaryId) ?? null;

  const evaluatedMap = useMemo(
    () => new Map(project.layers.map((l) => [l.id, evaluateLayerProps(l, currentTime)])),
    [project.layers, currentTime]
  );

  // Live Motion Path trajectory preview for the active selected layer
  const motionPathPreview = useMemo(() => {
    if (activeTool !== 'select' || !primaryLayer || primaryLayer.hidden) return null;
    return buildMotionPathPreview(primaryLayer, project.duration, 28);
  }, [activeTool, primaryLayer, project.duration]);

  // Live Onion Skin ghosts (previous pose in rose, next pose in cyan)
  const onionGhosts = useMemo(() => {
    if (!onionSkin || !primaryLayer || primaryLayer.hidden) return [];
    const { prev, next } = getOnionSkinTimes(primaryLayer, currentTime);
    const items: Array<{ key: string; time: number; tint: string; props: VectorKeyframeProps; pathD: string }> = [];
    if (prev !== null) {
      items.push({
        key: 'prev',
        time: prev,
        tint: '#FB7185',
        props: evaluateLayerProps(primaryLayer, prev),
        pathD: evaluateLayerPath(primaryLayer, prev),
      });
    }
    if (next !== null) {
      items.push({
        key: 'next',
        time: next,
        tint: '#38BDF8',
        props: evaluateLayerProps(primaryLayer, next),
        pathD: evaluateLayerPath(primaryLayer, next),
      });
    }
    return items;
  }, [onionSkin, primaryLayer, currentTime]);

  // Parse active path layer at current playhead time for Node Edit / Pose Morphing
  const activePrimaryPathD = useMemo(() => {
    if (activeTool !== 'node' || !primaryLayer?.pathData) return '';
    return evaluateLayerPath(primaryLayer, currentTime);
  }, [activeTool, primaryLayer, currentTime]);

  const parsedPrimaryPath = useMemo(() => {
    if (activeTool !== 'node' || !activePrimaryPathD) return null;
    return parsePathToNodes(activePrimaryPathD);
  }, [activeTool, activePrimaryPathD]);

  // Close custom right-click menu on outside click or Escape
  useEffect(() => {
    if (!ctxMenu) return;
    const close = () => setCtxMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCtxMenu(null);
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [ctxMenu]);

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
    if (activeTool !== 'eraser') {
      setEraserCursor(null);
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
      onToast(
        penDrawMode === 'reveal'
          ? closed
            ? 'Closed shape created with Stroke Reveal'
            : 'Path created with Stroke Reveal'
          : closed
          ? 'Vector shape ready — pose & keyframe to animate'
          : 'Vector path ready — pose, morph & keyframe to animate'
      );
    },
    [onCreatePathLayer, onToast, penColor, penDrawMode, penWidth]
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
          const nextD = nodesToPathData(next, parsedPrimaryPath.closed);
          if (autoKey) onUpdateLayerPath(primaryLayer.id, nextD, true);
          else onUpdateLayerMeta(primaryLayer.id, { pathData: nextD }, true);
          setActiveNodeIndex(null);
          onToast('Node deleted');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTool, activeNodeIndex, autoKey, cancelPenPath, finishPenPath, onToast, onUpdateLayerMeta, onUpdateLayerPath, parsedPrimaryPath, primaryLayer, undoPenNode]);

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
    const nextD = nodesToPathData(nodes, closed);
    if (autoKey) {
      onUpdateLayerPath(layer.id, nextD, pushHistory);
    } else {
      onUpdateLayerMeta(layer.id, { pathData: nextD }, pushHistory);
    }
  };

  const eraseAtStagePoint = (stagePt: Point2D) => {
    const layersTopDown = [...project.layers].reverse();

    if (eraserMode === 'object') {
      for (const layer of layersTopDown) {
        if (layer.hidden || layer.locked || erasedDeletedRef.current.has(layer.id)) continue;
        const p = evaluatedMap.get(layer.id);
        if (!p) continue;
        const local = svgToLayerLocal(stagePt, layer);
        const scaleMin = Math.max(0.2, Math.min(Math.abs(p.scaleX), Math.abs(p.scaleY)));
        const localR = eraserSize / scaleMin;
        if (
          local.x < -localR ||
          local.x > layer.width + localR ||
          local.y < -localR ||
          local.y > layer.height + localR
        ) {
          continue;
        }
        const hit = layer.pathData
          ? pathNearLocalPoint(evaluateLayerPath(layer, currentTime, p.morphAmount), local.x, local.y, localR + layer.strokeWidth * 0.6)
          : true;
        if (hit) {
          erasedDeletedRef.current.add(layer.id);
          onDeleteLayer?.(layer.id);
          onToast(`Erased "${layer.name}"`);
          return;
        }
      }
      return;
    }

    // Cut Path mode: geometrically slice & trim SVG paths cleanly
    const orderedCandidates = [...layersTopDown].sort((a, b) => {
      if (a.id === primaryId) return -1;
      if (b.id === primaryId) return 1;
      return 0;
    });

    for (const layer of orderedCandidates) {
      if (layer.hidden || layer.locked || !layer.pathData || erasedDeletedRef.current.has(layer.id)) continue;
      const p = evaluatedMap.get(layer.id);
      if (!p) continue;
      const local = svgToLayerLocal(stagePt, layer);
      const scaleMin = Math.max(0.2, Math.min(Math.abs(p.scaleX), Math.abs(p.scaleY)));
      const localR = eraserSize / scaleMin;
      if (
        local.x < -localR - 12 ||
        local.x > layer.width + localR + 12 ||
        local.y < -localR - 12 ||
        local.y > layer.height + localR + 12
      ) {
        continue;
      }
      const currentD = workingPathMapRef.current.get(layer.id) ?? evaluateLayerPath(layer, currentTime, p.morphAmount);
      const result = erasePathWithCircle(currentD, local.x, local.y, localR);
      if (result.changed) {
        if (result.empty) {
          erasedDeletedRef.current.add(layer.id);
          workingPathMapRef.current.delete(layer.id);
          onDeleteLayer?.(layer.id);
          onToast(`Erased "${layer.name}"`);
        } else {
          workingPathMapRef.current.set(layer.id, result.pathData);
          if (autoKey) {
            onUpdateLayerPath(layer.id, result.pathData, false);
          } else {
            onUpdateLayerMeta(layer.id, { pathData: result.pathData }, false);
          }
        }
      }
    }
  };

  const openContextMenu = (e: React.MouseEvent, layerId: string | null) => {
    e.preventDefault();
    e.stopPropagation();
    if (layerId) onSelect(layerId, false);
    const wrap = containerRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const menuW = 204;
    const menuH = 290;
    const x = Math.max(8, Math.min(rect.width - menuW - 8, e.clientX - rect.left));
    const y = Math.max(8, Math.min(rect.height - menuH - 8, e.clientY - rect.top));
    setCtxMenu({ x, y, layerId });
  };

  const handleStagePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) {
      e.preventDefault();
      return;
    }
    setCtxMenu(null);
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

    if (activeTool === 'eraser') {
      e.stopPropagation();
      onBeforeDrag?.();
      workingPathMapRef.current.clear();
      erasedDeletedRef.current.clear();
      setEraserCursor(rawPt);
      svgRef.current?.setPointerCapture(e.pointerId);
      setDrag({ mode: 'eraser' });
      eraseAtStagePoint(rawPt);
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

    if (activeTool === 'eraser') {
      setEraserCursor(rawPt);
    }

    if (!drag) return;

    if (drag.mode === 'eraser') {
      eraseAtStagePoint(rawPt);
      return;
    }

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
          onToast(
            penDrawMode === 'reveal'
              ? 'Freehand stroke added with Draw On'
              : 'Freehand vector shape ready to animate'
          );
        }
      }
      return;
    }

    if (drag?.mode === 'eraser') {
      workingPathMapRef.current.clear();
      erasedDeletedRef.current.clear();
      setDrag(null);
      return;
    }

    if (drag) {
      setDrag(null);
      setGuides({ x: null, y: null });
    }
  };

  const handleFileDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverFile(false);
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length === 0) return;

    let added = 0;
    let lastError: string | undefined;
    for (const file of files.slice(0, 6)) {
      const { layer, error } = await createLayerFromFile(file, W, H, project.duration);
      if (layer) {
        onImportLayer(layer);
        added++;
      } else if (error) {
        lastError = error;
      }
    }
    if (added > 0) {
      onToast(added === 1 ? 'Added media onto stage' : `Added ${added} items onto stage`);
    } else {
      onToast(lastError || 'Drop any PNG, JPG, WebP, GIF, or SVG file.');
    }
  };

  const bgCheckerClass =
    bgMode === 'transparent'
      ? 'bg-[linear-gradient(45deg,#222630_25%,transparent_25%),linear-gradient(-45deg,#222630_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#222630_75%),linear-gradient(-45deg,transparent_75%,#222630_75%)] bg-[length:24px_24px] bg-[position:0_0,0_12px,12px_-12px,-12px_0] bg-[#161920]'
      : '';

  const cursorClass =
    activeTool === 'pen' || activeTool === 'brush'
      ? 'cursor-crosshair'
      : activeTool === 'eraser'
      ? 'cursor-none'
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
      ref={containerRef}
      onContextMenu={(e) => openContextMenu(e, null)}
      onAuxClick={(e) => {
        if (e.button !== 0) e.preventDefault();
      }}
      className={`relative flex-1 min-h-0 flex p-2.5 sm:p-5 lg:p-8 pt-12 sm:pt-14 select-none overscroll-none [-webkit-touch-callout:none] ${
        stageZoom > 1 ? 'overflow-auto items-start justify-start' : 'overflow-hidden items-center justify-center'
      }`}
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
              { id: 'eraser' as const, label: 'Erase', key: 'E', icon: Eraser },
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
            <div className="flex items-center p-0.5 rounded bg-[#0E1016] border border-[#252A36] shrink-0">
              <button
                type="button"
                title="Create a real poseable vector shape (move, rotate, morph with keyframes)"
                onClick={() => onPenDrawModeChange('shape')}
                className={`px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer transition-colors ${
                  penDrawMode === 'shape' ? 'bg-orange-500 text-white' : 'text-[#8B95A7] hover:text-white'
                }`}
              >
                Shape
              </button>
              <button
                type="button"
                title="Auto-animate stroke drawing from start to end"
                onClick={() => onPenDrawModeChange('reveal')}
                className={`px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer transition-colors ${
                  penDrawMode === 'reveal' ? 'bg-orange-500 text-white' : 'text-[#8B95A7] hover:text-white'
                }`}
              >
                Draw On
              </button>
            </div>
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

        {/* Contextual Vector Eraser bar */}
        {activeTool === 'eraser' ? (
          <div className="flex items-center gap-2 px-2.5 h-9 rounded-lg bg-[#141720]/95 backdrop-blur-md border border-rose-500/40 shadow-xl text-[11px]">
            <div className="flex items-center p-0.5 rounded bg-[#0E1016] border border-[#252A36] shrink-0">
              <button
                type="button"
                title="Slice and trim SVG vector strokes right where the eraser touches"
                onClick={() => onEraserModeChange('cut')}
                className={`px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer transition-colors ${
                  eraserMode === 'cut' ? 'bg-rose-500 text-white' : 'text-[#8B95A7] hover:text-white'
                }`}
              >
                Cut Path
              </button>
              <button
                type="button"
                title="Erase entire layer/shape on click or swipe"
                onClick={() => onEraserModeChange('object')}
                className={`px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer transition-colors ${
                  eraserMode === 'object' ? 'bg-rose-500 text-white' : 'text-[#8B95A7] hover:text-white'
                }`}
              >
                Whole Layer
              </button>
            </div>
            <label className="flex items-center gap-1.5 text-[#9CA3B0]">
              <span className="font-mono text-white w-8 text-right">{eraserSize}px</span>
              <input
                type="range"
                min={8}
                max={120}
                step={2}
                value={eraserSize}
                onChange={(e) => onEraserSizeChange(Number(e.target.value))}
                className="w-20 accent-rose-500"
              />
            </label>
          </div>
        ) : null}
      </div>

      {/* Subtle contextual hint for drawing & eraser modes */}
      {(activeTool === 'pen' && penNodes.length === 0) ||
      activeTool === 'eraser' ||
      (activeTool === 'node' && (!primaryLayer?.pathData || parsedPrimaryPath?.multiSubpath)) ? (
        <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-[#141720]/90 border border-[#282E3C] text-[10px] text-[#A3AAB8] pointer-events-none whitespace-nowrap max-w-[calc(100%-2rem)] truncate">
          {activeTool === 'pen'
            ? 'Click to place points · Drag to curve · Double-click or Enter to finish'
            : activeTool === 'eraser'
            ? eraserMode === 'cut'
              ? 'Drag across any stroke to slice & erase vector paths · [ ] resize brush'
              : 'Click or swipe over any shape or layer to remove it'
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
        onPointerLeave={() => {
          if (activeTool === 'eraser') setEraserCursor(null);
        }}
        onDoubleClick={() => {
          if (activeTool === 'pen') {
            finishPenPath(false);
          } else if (activeTool === 'select') {
            onTogglePlay();
          }
        }}
        className={`rounded-lg shadow-2xl border touch-none transition-colors ${
          stageZoom > 1 ? 'm-auto shrink-0' : 'max-w-full max-h-full w-auto h-auto'
        } ${cursorClass} ${
          dragOverFile ? 'border-orange-500 ring-2 ring-orange-500/40' : 'border-[#252935]'
        } ${bgCheckerClass}`}
        style={{
          aspectRatio: `${W} / ${H}`,
          ...(stageZoom > 1
            ? { width: `${Math.round(stageZoom * 92)}%`, maxWidth: 'none', maxHeight: 'none' }
            : stageZoom < 1
            ? { transform: `scale(${stageZoom})`, transformOrigin: 'center center' }
            : {}),
        }}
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
            const hasShadow = layer.shadowBlur > 0 && lp.shadowOpacity > 0.02;
            const hasMask = Boolean(layer.pathData && dashPattern && isDrawing);
            const hasImageClip = layer.kind === 'image' && layer.cornerRadius > 0;
            if (!hasShadow && !hasMask && !hasImageClip) return null;
            return (
              <g key={`defs_${layer.id}`}>
                {hasImageClip ? (
                  <clipPath id={`iclp_${layer.id}`}>
                    <rect
                      x={-layer.width / 2}
                      y={-layer.height / 2}
                      width={layer.width}
                      height={layer.height}
                      rx={Math.min(layer.cornerRadius, layer.width / 2, layer.height / 2)}
                    />
                  </clipPath>
                ) : null}
                {hasShadow ? (
                  <filter id={`flt_${layer.id}`} x="-40%" y="-40%" width="180%" height="180%">
                    <feDropShadow
                      dx="0"
                      dy={layer.shadowOffsetY}
                      stdDeviation={Math.max(0.5, layer.shadowBlur * 0.45)}
                      floodColor={lp.shadowColor}
                      floodOpacity={lp.shadowOpacity}
                    />
                  </filter>
                ) : null}
                {hasMask && layer.pathData ? (
                  <mask
                    id={`dmsk_${layer.id}`}
                    maskUnits="userSpaceOnUse"
                    x={-layer.width}
                    y={-layer.height}
                    width={layer.width * 3}
                    height={layer.height * 3}
                  >
                    <path
                      d={evaluateLayerPath(layer, currentTime, lp.morphAmount)}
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

        {/* Onion Skin Ghost Frames (Prev / Next Keyframe Poses) */}
        {onionGhosts.length > 0 && primaryLayer ? (
          <g className="pointer-events-none">
            {onionGhosts.map((ghost) => {
              const gp = ghost.props;
              const hw = primaryLayer.width / 2;
              const hh = primaryLayer.height / 2;
              return (
                <g
                  key={ghost.key}
                  transform={`translate(${gp.x}, ${gp.y}) rotate(${gp.rotation}) skewX(${gp.skewX}) scale(${gp.scaleX}, ${gp.scaleY})`}
                  opacity={0.28}
                >
                  {primaryLayer.kind === 'rect' || primaryLayer.kind === 'rounded-card' ? (
                    <rect
                      x={-hw}
                      y={-hh}
                      width={primaryLayer.width}
                      height={primaryLayer.height}
                      rx={Math.min(primaryLayer.cornerRadius, hw, hh)}
                      fill={ghost.tint}
                      stroke={ghost.tint}
                      strokeWidth={2}
                      strokeDasharray="6 4"
                    />
                  ) : primaryLayer.kind === 'circle' ? (
                    <ellipse
                      cx={0}
                      cy={0}
                      rx={hw}
                      ry={hh}
                      fill={ghost.tint}
                      stroke={ghost.tint}
                      strokeWidth={2}
                      strokeDasharray="6 4"
                    />
                  ) : ghost.pathD ? (
                    <g transform={`translate(${-hw}, ${-hh})`}>
                      <path
                        d={ghost.pathD}
                        fill={gp.fill === 'none' ? 'none' : ghost.tint}
                        stroke={ghost.tint}
                        strokeWidth={Math.max(2.5, primaryLayer.strokeWidth)}
                        strokeLinecap={getDefaultCap(primaryLayer.strokeCap, primaryLayer.kind)}
                        strokeLinejoin={getDefaultJoin(primaryLayer.strokeJoin)}
                        strokeDasharray="8 5"
                      />
                    </g>
                  ) : (
                    <rect
                      x={-hw}
                      y={-hh}
                      width={primaryLayer.width}
                      height={primaryLayer.height}
                      rx={8}
                      fill="none"
                      stroke={ghost.tint}
                      strokeWidth={2}
                      strokeDasharray="6 4"
                    />
                  )}
                </g>
              );
            })}
          </g>
        ) : null}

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
          const drawOnlyMode = activeTool === 'pen' || activeTool === 'brush' || activeTool === 'eraser';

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
              onContextMenu={(e) => {
                if (!drawOnlyMode) openContextMenu(e, layer.id);
              }}
              onPointerDown={(e) => {
                if (drawOnlyMode) return;
                if (e.button !== 0) {
                  e.preventDefault();
                  e.stopPropagation();
                  return;
                }
                setCtxMenu(null);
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
              ) : layer.kind === 'image' && layer.imageUrl ? (
                <g>
                  <image
                    href={layer.imageUrl}
                    x={-hw}
                    y={-hh}
                    width={layer.width}
                    height={layer.height}
                    preserveAspectRatio="xMidYMid slice"
                    clipPath={layer.cornerRadius > 0 ? `url(#iclp_${layer.id})` : undefined}
                  />
                  {layer.strokeWidth > 0 && p.strokeOpacity > 0.01 ? (
                    <rect
                      x={-hw}
                      y={-hh}
                      width={layer.width}
                      height={layer.height}
                      rx={Math.min(layer.cornerRadius, hw, hh)}
                      fill="none"
                      stroke={strokeCol}
                      strokeWidth={layer.strokeWidth}
                      strokeOpacity={p.strokeOpacity}
                    />
                  ) : null}
                </g>
              ) : layer.pathData ? (
                <g transform={`translate(${-hw}, ${-hh})`}>
                  {dashPattern && isDrawing ? (
                    <path
                      d={evaluateLayerPath(layer, currentTime, p.morphAmount)}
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
                      d={evaluateLayerPath(layer, currentTime, p.morphAmount)}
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
                      if (e.button !== 0) return;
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
                      if (e.button !== 0) return;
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
                          if (e.button !== 0) return;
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
                              if (e.button !== 0) return;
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
                              if (e.button !== 0) return;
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
                          if (e.button !== 0) return;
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
                          if (e.button !== 0) return;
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

        {/* Active Vector Eraser Brush Reticle */}
        {activeTool === 'eraser' && eraserCursor ? (
          <g className="pointer-events-none">
            <circle
              cx={eraserCursor.x}
              cy={eraserCursor.y}
              r={eraserSize}
              fill="rgba(244, 63, 94, 0.14)"
              stroke="#FB7185"
              strokeWidth={Math.max(2, 2.2 * uiScale)}
              strokeDasharray={`${Math.max(6, 7 * uiScale)} ${Math.max(4, 5 * uiScale)}`}
            />
            <circle
              cx={eraserCursor.x}
              cy={eraserCursor.y}
              r={Math.max(2, 2.4 * uiScale)}
              fill="#FB7185"
            />
          </g>
        ) : null}

        {/* Live Motion Path Trajectory Trail */}
        {motionPathPreview ? (
          <g>
            <path
              d={motionPathPreview.d}
              fill="none"
              stroke="#F97316"
              strokeWidth={Math.max(2, 2.2 * uiScale)}
              strokeDasharray={`${Math.max(6, 7 * uiScale)} ${Math.max(5, 6 * uiScale)}`}
              strokeLinecap="round"
              opacity={0.72}
              className="pointer-events-none"
            />
            {motionPathPreview.points.map((pt, idx) => {
              const isNearNow = Math.abs(pt.time - currentTime) < 0.04;
              const r = (isNearNow ? 7.5 : 5.5) * uiScale;
              return (
                <circle
                  key={`mp_${idx}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={Math.max(4, r)}
                  fill={isNearNow ? '#F97316' : '#0E0F12'}
                  stroke="#F97316"
                  strokeWidth={Math.max(1.8, 2 * uiScale)}
                  style={{ cursor: onSeek ? 'pointer' : 'default' }}
                  onPointerDown={(e) => {
                    if (!onSeek) return;
                    e.stopPropagation();
                    onSeek(pt.time);
                  }}
                >
                  <title>{`Keyframe at ${pt.time.toFixed(2)}s — click to jump`}</title>
                </circle>
              );
            })}
          </g>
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
          <span className="text-sm font-semibold text-orange-200">Drop any photo (PNG / JPG / WebP / GIF) or .svg onto stage</span>
        </div>
      ) : null}

      {/* Onion Skin Ghost Overlay Layer Indicator */}
      {onionGhosts.length > 0 && primaryLayer ? (
        <div className="absolute top-14 left-2.5 z-10 px-2 py-0.5 rounded bg-[#141720]/85 border border-[#282E3C] text-[9px] font-mono text-[#A3AAB8] flex items-center gap-2 pointer-events-none">
          <span className="text-rose-400">● Prev pose</span>
          <span className="text-sky-400">● Next pose</span>
        </div>
      ) : null}

      {/* Custom Studio Right-Click Context Menu (replaces browser Back/Forward/Reload menu) */}
      {ctxMenu ? (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
          className="absolute z-40 w-52 py-1.5 rounded-xl bg-[#151821]/98 backdrop-blur-md border border-[#2E3446] shadow-2xl text-[11px] text-[#E6E9EF]"
          style={{ left: ctxMenu.x, top: ctxMenu.y }}
        >
          {activeTool === 'pen' && penNodes.length > 0 ? (
            <>
              {penNodes.length >= 2 ? (
                <button
                  type="button"
                  onClick={() => {
                    finishPenPath(false);
                    setCtxMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-orange-500/20 hover:text-orange-200 flex items-center justify-between cursor-pointer"
                >
                  <span>Finish Open Path</span>
                  <span className="text-[9px] font-mono text-[#7D8594]">Enter</span>
                </button>
              ) : null}
              {penNodes.length >= 3 ? (
                <button
                  type="button"
                  onClick={() => {
                    finishPenPath(true);
                    setCtxMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-orange-500/20 hover:text-orange-200 cursor-pointer"
                >
                  Close &amp; Fill Shape
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  undoPenNode();
                  setCtxMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#232836] flex items-center justify-between cursor-pointer"
              >
                <span>Undo Last Point</span>
                <span className="text-[9px] font-mono text-[#7D8594]">⌫</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  cancelPenPath();
                  setCtxMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left text-rose-300 hover:bg-rose-500/15 flex items-center justify-between cursor-pointer"
              >
                <span>Cancel Path</span>
                <span className="text-[9px] font-mono text-[#7D8594]">Esc</span>
              </button>
            </>
          ) : ctxMenu.layerId ? (
            <>
              {onAddKeyframe ? (
                <button
                  type="button"
                  onClick={() => {
                    onAddKeyframe();
                    setCtxMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left text-orange-200 hover:bg-orange-500/20 font-medium cursor-pointer"
                >
                  + Pin Keyframe at {currentTime.toFixed(2)}s
                </button>
              ) : null}
              {primaryLayer?.pathData ? (
                <button
                  type="button"
                  onClick={() => {
                    onToolChange(activeTool === 'node' ? 'select' : 'node');
                    setCtxMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#232836] cursor-pointer"
                >
                  {activeTool === 'node' ? 'Exit Node Editor' : 'Edit Anchor Nodes (A)'}
                </button>
              ) : null}
              <div className="my-1 border-t border-[#262B38]" />
              {onDuplicateLayer ? (
                <button
                  type="button"
                  onClick={() => {
                    onDuplicateLayer(ctxMenu.layerId!);
                    setCtxMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#232836] flex items-center justify-between cursor-pointer"
                >
                  <span>Duplicate</span>
                  <span className="text-[9px] font-mono text-[#7D8594]">Ctrl+D</span>
                </button>
              ) : null}
              {onCenterLayer ? (
                <button
                  type="button"
                  onClick={() => {
                    onCenterLayer(ctxMenu.layerId!);
                    setCtxMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#232836] cursor-pointer"
                >
                  Center on Stage
                </button>
              ) : null}
              {onFlipLayer ? (
                <div className="grid grid-cols-2 gap-1 px-2 py-1">
                  <button
                    type="button"
                    onClick={() => {
                      onFlipLayer(ctxMenu.layerId!, 'x');
                      setCtxMenu(null);
                    }}
                    className="py-1 rounded bg-[#1E2330] hover:bg-[#2A3142] text-[10px] cursor-pointer"
                  >
                    Flip H
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onFlipLayer(ctxMenu.layerId!, 'y');
                      setCtxMenu(null);
                    }}
                    className="py-1 rounded bg-[#1E2330] hover:bg-[#2A3142] text-[10px] cursor-pointer"
                  >
                    Flip V
                  </button>
                </div>
              ) : null}
              {onReorderLayer ? (
                <div className="grid grid-cols-2 gap-1 px-2 py-1">
                  <button
                    type="button"
                    onClick={() => {
                      onReorderLayer(ctxMenu.layerId!, 'up');
                      setCtxMenu(null);
                    }}
                    className="py-1 rounded bg-[#1E2330] hover:bg-[#2A3142] text-[10px] cursor-pointer"
                  >
                    Bring Fwd
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onReorderLayer(ctxMenu.layerId!, 'down');
                      setCtxMenu(null);
                    }}
                    className="py-1 rounded bg-[#1E2330] hover:bg-[#2A3142] text-[10px] cursor-pointer"
                  >
                    Send Back
                  </button>
                </div>
              ) : null}
              {onCopyStyle || onPasteStyle ? <div className="my-1 border-t border-[#262B38]" /> : null}
              {onCopyStyle ? (
                <button
                  type="button"
                  onClick={() => {
                    onCopyStyle(ctxMenu.layerId!);
                    setCtxMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#232836] cursor-pointer"
                >
                  Copy Style
                </button>
              ) : null}
              {onPasteStyle ? (
                <button
                  type="button"
                  disabled={!hasCopiedStyle}
                  onClick={() => {
                    onPasteStyle(ctxMenu.layerId!);
                    setCtxMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#232836] disabled:opacity-35 cursor-pointer"
                >
                  Paste Style
                </button>
              ) : null}
              {onDeleteLayer ? (
                <>
                  <div className="my-1 border-t border-[#262B38]" />
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteLayer(ctxMenu.layerId!);
                      setCtxMenu(null);
                    }}
                    className="w-full px-3 py-1.5 text-left text-rose-300 hover:bg-rose-500/15 flex items-center justify-between cursor-pointer"
                  >
                    <span>Delete Layer</span>
                    <span className="text-[9px] font-mono text-[#7D8594]">Del</span>
                  </button>
                </>
              ) : null}
            </>
          ) : (
            <>
              {onPasteMedia ? (
                <button
                  type="button"
                  onClick={() => {
                    onPasteMedia();
                    setCtxMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left text-orange-200 hover:bg-orange-500/20 flex items-center justify-between cursor-pointer"
                >
                  <span>Paste Photo / SVG</span>
                  <span className="text-[9px] font-mono text-[#7D8594]">Ctrl+V</span>
                </button>
              ) : null}
              {onUploadMedia ? (
                <button
                  type="button"
                  onClick={() => {
                    onUploadMedia();
                    setCtxMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#232836] cursor-pointer"
                >
                  Import Photo / SVG…
                </button>
              ) : null}
              {onPasteMedia || onUploadMedia ? <div className="my-1 border-t border-[#262B38]" /> : null}
              <button
                type="button"
                onClick={() => {
                  onTogglePlay();
                  setCtxMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#232836] flex items-center justify-between cursor-pointer"
              >
                <span>Play / Pause</span>
                <span className="text-[9px] font-mono text-[#7D8594]">Space</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToolChange('pen');
                  setCtxMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#232836] flex items-center justify-between cursor-pointer"
              >
                <span>Pen Tool</span>
                <span className="text-[9px] font-mono text-[#7D8594]">P</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToolChange('eraser');
                  setCtxMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#232836] flex items-center justify-between cursor-pointer"
              >
                <span>Eraser Tool</span>
                <span className="text-[9px] font-mono text-[#7D8594]">E</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToolChange('select');
                  setCtxMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#232836] flex items-center justify-between cursor-pointer"
              >
                <span>Select Tool</span>
                <span className="text-[9px] font-mono text-[#7D8594]">V</span>
              </button>
              {onToggleOnionSkin ? (
                <button
                  type="button"
                  onClick={() => {
                    onToggleOnionSkin();
                    setCtxMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#232836] flex items-center justify-between cursor-pointer"
                >
                  <span>Onion Skin</span>
                  <span className="text-[9px] font-mono text-orange-300">{onionSkin ? 'ON' : 'OFF'}</span>
                </button>
              ) : null}
              {onToggleSafeZones ? (
                <button
                  type="button"
                  onClick={() => {
                    onToggleSafeZones();
                    setCtxMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#232836] flex items-center justify-between cursor-pointer"
                >
                  <span>Safe Zones</span>
                  <span className="text-[9px] font-mono text-orange-300">{project.showSafeZones ? 'ON' : 'OFF'}</span>
                </button>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {/* Floating Stage Zoom Controls */}
      <div className="absolute bottom-2.5 right-2.5 z-20 flex items-center gap-0.5 p-1 rounded-lg bg-[#141720]/90 backdrop-blur-md border border-[#282E3C] shadow-lg">
        <button
          type="button"
          title="Zoom out stage"
          aria-label="Zoom out stage"
          onClick={() => setStageZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
          disabled={stageZoom <= 0.5}
          className="w-6 h-6 rounded flex items-center justify-center text-[#A3AAB8] hover:text-white hover:bg-[#222734] disabled:opacity-35 cursor-pointer"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Reset zoom to fit"
          onClick={() => setStageZoom(1)}
          className="px-1.5 h-6 rounded text-[10px] font-mono text-[#E2E8F0] hover:bg-[#222734] cursor-pointer min-w-[38px]"
        >
          {Math.round(stageZoom * 100)}%
        </button>
        <button
          type="button"
          title="Zoom in stage"
          aria-label="Zoom in stage"
          onClick={() => setStageZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))))}
          disabled={stageZoom >= 2}
          className="w-6 h-6 rounded flex items-center justify-center text-[#A3AAB8] hover:text-white hover:bg-[#222734] disabled:opacity-35 cursor-pointer"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        {stageZoom !== 1 ? (
          <button
            type="button"
            title="Fit stage to viewport"
            aria-label="Fit stage to viewport"
            onClick={() => setStageZoom(1)}
            className="w-6 h-6 rounded flex items-center justify-center text-orange-400 hover:text-orange-300 hover:bg-[#222734] cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
