import { useEffect, useRef, useState } from 'react';
import { evaluateLayerProps, morphPathData } from './easingEngine.ts';
import { sanitizeAndParseSvg } from './templates.ts';
import type { VectorKeyframeProps, VectorLayer, VectorProject } from './types.ts';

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
  onSelect: (id: string | null, additive?: boolean) => void;
  onBeforeDrag?: () => void;
  onUpdateLayerProps: (layerId: string, patch: Partial<VectorKeyframeProps>, pushHistory?: boolean) => void;
  onImportLayer: (layer: VectorLayer) => void;
  onToast: (msg: string) => void;
  onTogglePlay: () => void;
}

type DragAction =
  | { mode: 'move'; layerId: string; startSvgX: number; startSvgY: number; origX: number; origY: number }
  | { mode: 'scale'; layerId: string; cx: number; cy: number; startDist: number; origScaleX: number; origScaleY: number }
  | { mode: 'rotate'; layerId: string; cx: number; cy: number; startAngle: number; origRot: number };

export function VectorCanvas({
  project,
  currentTime,
  selectedIds,
  onSelect,
  onBeforeDrag,
  onUpdateLayerProps,
  onImportLayer,
  onToast,
  onTogglePlay,
}: VectorCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<DragAction | null>(null);
  const [guides, setGuides] = useState<{ x: number | null; y: number | null }>({ x: null, y: null });
  const [dragOverFile, setDragOverFile] = useState(false);

  const clientToSvg = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * project.width,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * project.height,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag) return;
    const pt = clientToSvg(e.clientX, e.clientY);
    if (drag.mode === 'move') {
      let nextX = drag.origX + (pt.x - drag.startSvgX);
      let nextY = drag.origY + (pt.y - drag.startSvgY);
      let gx: number | null = null;
      let gy: number | null = null;

      // Snap to canvas center
      if (Math.abs(nextX - project.width / 2) < 16) {
        nextX = project.width / 2;
        gx = project.width / 2;
      }
      if (Math.abs(nextY - project.height / 2) < 16) {
        nextY = project.height / 2;
        gy = project.height / 2;
      }

      // Snap to other visible objects' centers
      if (gx === null || gy === null) {
        for (const other of project.layers) {
          if (other.id === drag.layerId || other.hidden) continue;
          const op = evaluateLayerProps(other, currentTime);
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
      const dist = Math.hypot(pt.x - drag.cx, pt.y - drag.cy);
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
      const ang = (Math.atan2(pt.y - drag.cy, pt.x - drag.cx) * 180) / Math.PI;
      let nextRot = drag.origRot + (ang - drag.startAngle);
      if (Math.abs(nextRot % 90) < 4) nextRot = Math.round(nextRot / 90) * 90;
      onUpdateLayerProps(drag.layerId, { rotation: Math.round(nextRot) }, false);
    }
  };

  const handlePointerUp = () => {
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
      const { layer, error } = sanitizeAndParseSvg(
        String(reader.result || ''),
        project.width / 2,
        project.height / 2,
        project.duration
      );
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

  const { width: W, height: H, bgMode, bgColor, bgGradientEnd } = project;
  const primaryId = selectedIds[selectedIds.length - 1] ?? null;
  const evaluatedMap = new Map(project.layers.map((l) => [l.id, evaluateLayerProps(l, currentTime)]));

  const bgCheckerClass =
    bgMode === 'transparent'
      ? 'bg-[linear-gradient(45deg,#222630_25%,transparent_25%),linear-gradient(-45deg,#222630_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#222630_75%),linear-gradient(-45deg,transparent_75%,#222630_75%)] bg-[length:24px_24px] bg-[position:0_0,0_12px,12px_-12px,-12px_0] bg-[#161920]'
      : '';

  return (
    <div
      className="relative flex-1 min-h-0 flex items-center justify-center p-2.5 sm:p-5 lg:p-8 overflow-hidden select-none"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOverFile(true);
      }}
      onDragLeave={() => setDragOverFile(false)}
      onDrop={handleFileDrop}
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={onTogglePlay}
        onPointerDown={(e) => {
          if (e.target === svgRef.current || (e.target as Element).getAttribute('data-bg') === 'true') {
            onSelect(null, false);
          }
        }}
        className={`max-w-full max-h-full w-auto h-auto rounded-lg shadow-2xl border touch-none transition-colors ${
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
            return (
              <filter key={`flt_${layer.id}`} id={`flt_${layer.id}`} x="-40%" y="-40%" width="180%" height="180%">
                <feDropShadow
                  dx="0"
                  dy={layer.shadowOffsetY}
                  stdDeviation={Math.max(0.5, layer.shadowBlur * 0.45)}
                  floodColor={lp.shadowColor}
                  floodOpacity={lp.shadowOpacity}
                />
              </filter>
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
          const strokeCol = layer.strokeWidth > 0 && p.strokeOpacity > 0.01 ? p.stroke : 'none';
          const dashProps = p.drawProgress < 0.999 ? { pathLength: 1, strokeDasharray: '1', strokeDashoffset: 1 - p.drawProgress, strokeLinecap: 'round' as const } : {};
          const filterAttr = layer.shadowBlur > 0 && p.shadowOpacity > 0.02 ? `url(#flt_${layer.id})` : undefined;

          return (
            <g
              key={layer.id}
              transform={`translate(${p.x}, ${p.y}) rotate(${p.rotation}) skewX(${p.skewX}) scale(${p.scaleX}, ${p.scaleY})`}
              opacity={p.opacity}
              filter={filterAttr}
              style={{ cursor: layer.locked ? 'not-allowed' : 'move' }}
              onPointerDown={(e) => {
                e.stopPropagation();
                const additive = e.shiftKey || e.metaKey || e.ctrlKey;
                onSelect(layer.id, additive);
                if (layer.locked) return;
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
                  <path
                    d={morphPathData(layer.pathData, layer.morphTargetPath, p.morphAmount)}
                    fill={p.fill}
                    stroke={strokeCol}
                    strokeWidth={layer.strokeWidth}
                    strokeOpacity={p.strokeOpacity}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    {...dashProps}
                  />
                </g>
              ) : null}

              {/* Selection Bounds & Transform Handles */}
              {isSelected ? (
                <g className="pointer-events-none">
                  <rect
                    x={-hw - 8}
                    y={-hh - 8}
                    width={layer.width + 16}
                    height={layer.height + 16}
                    fill="none"
                    stroke="#F97316"
                    strokeWidth={2 / handleDenom}
                    strokeDasharray="6 4"
                    rx={6}
                  />
                </g>
              ) : null}

              {isPrimary && !layer.locked ? (
                <>
                  {/* Resize handle (bottom-right) */}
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
                  {/* Rotate handle (top-center) */}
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
            </g>
          );
        })}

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
            {/* Right side UI action button area */}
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
            {/* Bottom caption & handle zone */}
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
