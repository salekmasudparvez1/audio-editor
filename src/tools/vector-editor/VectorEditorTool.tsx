import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Circle,
  Download,
  Eraser,
  Home,
  ImagePlus,
  Layers,
  LayoutTemplate,
  Minus,
  MousePointerClick,
  PanelRightClose,
  PanelRightOpen,
  PenTool,
  Pencil,
  Redo2,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Spline,
  Square,
  Star,
  Tag,
  Type,
  Undo2,
  Volume2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toAudioBuffer } from '../../audioEngine.ts';
import { BRAND } from '../registry.ts';
import { AudioSfxPanel } from './AudioSfxPanel.tsx';
import { evaluateLayerProps, upsertKeyframe, upsertKeyframePath } from './easingEngine.ts';
import { ExportPanel } from './ExportPanel.tsx';
import {
  createLayerFromFile,
  createLayerFromPasteEvent,
  readLayerFromSystemClipboard,
} from './mediaImport.ts';
import { ShapeInspector } from './ShapeInspector.tsx';
import { SmartTimeline } from './SmartTimeline.tsx';
import {
  SHAPE_PALETTE,
  VECTOR_TEMPLATES,
  applySmartMotionPreset,
  createDefaultLayer,
  createInitialVectorProject,
} from './templates.ts';
import {
  DEFAULT_BRAND_KIT,
  VECTOR_MOTION_PRESETS,
  makeId,
  type CubicBezierPoints,
  type VectorBrandKit,
  type VectorCanvasTool,
  type VectorEasingId,
  type VectorEraserMode,
  type VectorInspectorTab,
  type VectorKeyframeProps,
  type VectorLayer,
  type VectorMobileTab,
  type VectorMotionPresetId,
  type VectorPenDrawMode,
  type VectorProject,
  type VectorSfxTrigger,
  type VectorShapeKind,
  type VectorStrokeCap,
  type VectorStrokeDash,
  type VectorStrokeJoin,
} from './types.ts';
import { synthesizeVectorAudio } from './vectorAudio.ts';
import { VectorCanvas } from './VectorCanvas.tsx';

interface CopiedVectorStyle {
  fill: string;
  stroke: string;
  strokeOpacity: number;
  shadowColor: string;
  shadowOpacity: number;
  strokeWidth: number;
  strokeCap?: VectorStrokeCap;
  strokeJoin?: VectorStrokeJoin;
  strokeDash?: VectorStrokeDash;
  shadowBlur: number;
  shadowOffsetY: number;
}

const PROJECT_KEY = 'parvez_vector_project_v1';
const BRAND_KIT_KEY = 'parvez_vector_brand_kit_v1';

interface VectorEditorToolProps {
  onBackHome: () => void;
  onOpenCodeEditor?: () => void;
  onOpenMotionEditor?: () => void;
  onOpenPdfConverter?: () => void;
}

const SHAPE_ICONS: Record<VectorShapeKind, typeof Square> = {
  rect: Square,
  'rounded-card': LayoutTemplate,
  circle: Circle,
  arrow: ArrowRight,
  'curved-pointer': Spline,
  star: Star,
  badge: Tag,
  'highlight-circle': Circle,
  underline: Minus,
  path: PenTool,
  text: Type,
  'imported-svg': Shapes,
  image: ImagePlus,
};

function loadInitialProject(): VectorProject {
  try {
    const raw = localStorage.getItem(PROJECT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VectorProject;
      if (parsed && Array.isArray(parsed.layers) && parsed.layers.length > 0 && typeof parsed.width === 'number') {
        return parsed;
      }
    }
  } catch {
    // ignore corrupt storage
  }
  return createInitialVectorProject();
}

function loadBrandKit(): VectorBrandKit {
  try {
    const raw = localStorage.getItem(BRAND_KIT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VectorBrandKit;
      if (parsed && Array.isArray(parsed.colors) && parsed.colors.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return DEFAULT_BRAND_KIT;
}

export function VectorEditorTool({
  onBackHome,
  onOpenCodeEditor,
  onOpenMotionEditor,
  onOpenPdfConverter,
}: VectorEditorToolProps) {
  const [project, setProject] = useState<VectorProject>(loadInitialProject);
  const [past, setPast] = useState<VectorProject[]>([]);
  const [future, setFuture] = useState<VectorProject[]>([]);
  const [brandKit, setBrandKit] = useState<VectorBrandKit>(loadBrandKit);

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    project.layers[0] ? [project.layers[0].id] : []
  );
  const [currentTime, setCurrentTime] = useState(0.8);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loop, setLoop] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [copiedStyle, setCopiedStyle] = useState<CopiedVectorStyle | null>(null);

  const [inspectorTab, setInspectorTab] = useState<VectorInspectorTab>('properties');
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [mobileTab, setMobileTab] = useState<VectorMobileTab>('templates');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(true);
  const [activeTool, setActiveTool] = useState<VectorCanvasTool>('select');
  const [penColor, setPenColor] = useState('#F97316');
  const [penWidth, setPenWidth] = useState(8);
  const [brushSmoothing, setBrushSmoothing] = useState(2.5);
  const [eraserSize, setEraserSize] = useState(32);
  const [eraserMode, setEraserMode] = useState<VectorEraserMode>('cut');
  const [penDrawMode, setPenDrawMode] = useState<VectorPenDrawMode>('shape');
  const [autoKey, setAutoKey] = useState(true);
  const [onionSkin, setOnionSkin] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioSrcRef = useRef<AudioBufferSourceNode | null>(null);
  const playStartWallRef = useRef(0);
  const playStartTimeRef = useRef(0);
  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;
  const projectRef = useRef(project);
  projectRef.current = project;
  const pastRef = useRef(past);
  pastRef.current = past;
  const futureRef = useRef(future);
  futureRef.current = future;

  // Prevent browser Back/Forward/Reload mouse menus & side-button navigation while in the studio
  useEffect(() => {
    const onContext = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      e.preventDefault();
    };
    const onMouseGuard = (e: MouseEvent) => {
      if (e.button === 1 || e.button === 3 || e.button === 4) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const onAux = (e: MouseEvent) => {
      if (e.button !== 0) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('contextmenu', onContext);
    window.addEventListener('mousedown', onMouseGuard, { capture: true });
    window.addEventListener('mouseup', onMouseGuard, { capture: true });
    window.addEventListener('auxclick', onAux, { capture: true });
    return () => {
      window.removeEventListener('contextmenu', onContext);
      window.removeEventListener('mousedown', onMouseGuard, { capture: true });
      window.removeEventListener('mouseup', onMouseGuard, { capture: true });
      window.removeEventListener('auxclick', onAux, { capture: true });
    };
  }, []);

  // Global Ctrl+V / Cmd+V paste handler for ANY photo, screenshot, SVG file, SVG markup, or image URL
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      const hasFile = Boolean(
        e.clipboardData?.files?.length ||
          Array.from(e.clipboardData?.items || []).some((it) => it.kind === 'file' && it.type.startsWith('image/'))
      );
      if (inInput && !hasFile) return;

      const p = projectRef.current;
      const res = await createLayerFromPasteEvent(e, p.width, p.height, p.duration);
      if (!res.handled) return;
      e.preventDefault();
      if (res.layer) {
        commitProject((prev) => ({ ...prev, layers: [...prev.layers, res.layer!] }));
        setSelectedIds([res.layer.id]);
        setActiveTool('select');
        setInspectorTab('properties');
        showToast(res.layer.kind === 'image' ? 'Pasted photo onto stage' : 'Pasted SVG onto stage');
      } else if (res.error) {
        showToast(res.error);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Debounced local persistence so dragging shapes/sliders never stalls 60fps frames
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        localStorage.setItem(PROJECT_KEY, JSON.stringify(project));
      } catch {
        // ignore quota error
      }
    }, 350);
    return () => window.clearTimeout(id);
  }, [project]);

  useEffect(() => {
    try {
      localStorage.setItem(BRAND_KIT_KEY, JSON.stringify(brandKit));
    } catch {
      // ignore
    }
  }, [brandKit]);

  // Clean up toast timer and AudioContext on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      try {
        audioSrcRef.current?.stop();
      } catch {
        // ignore
      }
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  const commitSnapshot = useCallback(() => {
    setPast((h) => [...h.slice(-24), projectRef.current]);
    setFuture([]);
  }, []);

  const commitProject = useCallback((updater: (prev: VectorProject) => VectorProject, pushHistory = true) => {
    if (pushHistory) {
      setPast((h) => [...h.slice(-24), projectRef.current]);
      setFuture([]);
    }
    setProject((prev) => updater(prev));
  }, []);

  const handleUndo = useCallback(() => {
    const hist = pastRef.current;
    if (hist.length === 0) return;
    const previous = hist[hist.length - 1];
    setPast(hist.slice(0, -1));
    setFuture((f) => [projectRef.current, ...f.slice(0, 24)]);
    setProject(previous);
    showToast('Undid last change');
  }, [showToast]);

  const handleRedo = useCallback(() => {
    const nextList = futureRef.current;
    if (nextList.length === 0) return;
    const next = nextList[0];
    setFuture(nextList.slice(1));
    setPast((h) => [...h.slice(-24), projectRef.current]);
    setProject(next);
    showToast('Redid change');
  }, [showToast]);

  // Only re-synthesize audio when audio-affecting fields change (prevents lag while dragging shapes)
  const synthesizedAudio = useMemo(
    () => synthesizeVectorAudio(projectRef.current, 120, 44100),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project.duration, project.masterVolume, project.masterMuted, project.sfxTriggers]
  );

  const stopAudioPlayback = useCallback(() => {
    try {
      audioSrcRef.current?.stop();
    } catch {
      // ignore
    }
    audioSrcRef.current = null;
  }, []);

  const startAudioFrom = useCallback(
    (offsetSec: number) => {
      stopAudioPlayback();
      if (project.masterMuted || project.masterVolume <= 0.01) return;
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const src = ctx.createBufferSource();
        src.buffer = toAudioBuffer(ctx, synthesizedAudio);
        src.playbackRate.value = playbackSpeed;
        src.connect(ctx.destination);
        const safeOffset = Math.max(0, Math.min(synthesizedAudio.duration - 0.02, offsetSec));
        src.start(0, safeOffset);
        audioSrcRef.current = src;
      } catch {
        // ignore audio failure
      }
    },
    [project.masterMuted, project.masterVolume, synthesizedAudio, playbackSpeed, stopAudioPlayback]
  );

  // Playback loop (reads latest currentTime from ref so duration/mute updates don't jump backward)
  useEffect(() => {
    if (!isPlaying) {
      stopAudioPlayback();
      return;
    }
    const startAt = currentTimeRef.current >= project.duration - 0.05 ? 0 : currentTimeRef.current;
    playStartWallRef.current = performance.now();
    playStartTimeRef.current = startAt;
    startAudioFrom(startAt);

    let rafId = 0;
    const tick = () => {
      const elapsed = ((performance.now() - playStartWallRef.current) / 1000) * playbackSpeed;
      const next = playStartTimeRef.current + elapsed;
      if (next >= project.duration) {
        if (loop) {
          playStartWallRef.current = performance.now();
          playStartTimeRef.current = 0;
          setCurrentTime(0);
          startAudioFrom(0);
        } else {
          setCurrentTime(project.duration);
          setIsPlaying(false);
          return;
        }
      } else {
        setCurrentTime(next);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      stopAudioPlayback();
    };
  }, [isPlaying, loop, playbackSpeed, project.duration, startAudioFrom, stopAudioPlayback]);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((p) => {
      if (!p && currentTimeRef.current >= projectRef.current.duration - 0.05) {
        setCurrentTime(0);
      }
      return !p;
    });
  }, []);

  const handleSeek = useCallback(
    (timeSec: number) => {
      const clamped = Math.max(0, Math.min(project.duration, timeSec));
      setCurrentTime(clamped);
      if (isPlaying) {
        playStartWallRef.current = performance.now();
        playStartTimeRef.current = clamped;
        startAudioFrom(clamped);
      }
    },
    [project.duration, isPlaying, startAudioFrom]
  );

  const handleSelect = useCallback((id: string | null, additive = false) => {
    if (!id) {
      setSelectedIds([]);
      return;
    }
    setSelectedIds((prev) => {
      if (!additive) return [id];
      return prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
    });
  }, []);

  const primaryLayerId = selectedIds[selectedIds.length - 1] ?? null;

  const handleUpdateProject = useCallback(
    (patch: Partial<VectorProject>, pushHistory = true) => {
      commitProject((prev) => ({ ...prev, ...patch }), pushHistory);
    },
    [commitProject]
  );

  const handleAddShape = useCallback(
    (kind: VectorShapeKind) => {
      const layer = createDefaultLayer(kind, project.width / 2, project.height / 2, project.duration);
      commitProject((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
      setSelectedIds([layer.id]);
      setInspectorTab('properties');
      showToast(`Added ${layer.name}`);
    },
    [project.width, project.height, project.duration, commitProject, showToast]
  );

  const handleImportLayer = useCallback(
    (layer: VectorLayer) => {
      commitProject((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
      setSelectedIds([layer.id]);
      setInspectorTab('properties');
    },
    [commitProject]
  );

  const handleUpdateLayerMeta = useCallback(
    (layerId: string, patch: Partial<VectorLayer>, pushHistory = true) => {
      commitProject(
        (prev) => ({
          ...prev,
          layers: prev.layers.map((l) => (l.id === layerId ? { ...l, ...patch } : l)),
        }),
        pushHistory
      );
    },
    [commitProject]
  );

  const handleUpdateLayerProps = useCallback(
    (layerId: string, patch: Partial<VectorKeyframeProps>, pushHistory = true) => {
      commitProject(
        (prev) => ({
          ...prev,
          layers: prev.layers.map((l) => {
            if (l.id !== layerId) return l;
            if (!autoKey) {
              return {
                ...l,
                keyframes: l.keyframes.map((k) => ({ ...k, props: { ...k.props, ...patch } })),
              };
            }
            return upsertKeyframe(l, currentTimeRef.current, patch);
          }),
        }),
        pushHistory
      );
    },
    [commitProject, autoKey]
  );

  const handleUpdateLayerPath = useCallback(
    (layerId: string, pathData: string, pushHistory = true) => {
      commitProject(
        (prev) => ({
          ...prev,
          layers: prev.layers.map((l) => {
            if (l.id !== layerId) return l;
            const t = currentTimeRef.current;
            const hasAnyPathKf = l.keyframes.some((k) => Boolean(k.pathData));
            // Seed keyframe 0 with the original silhouette so the very first edit morphs smoothly
            const seeded =
              !hasAnyPathKf && l.pathData && t > 0.08 && l.keyframes.length > 0
                ? {
                    ...l,
                    keyframes: l.keyframes.map((k, idx) =>
                      idx === 0 ? { ...k, pathData: l.pathData } : k
                    ),
                  }
                : l;
            return upsertKeyframePath(seeded, t, pathData);
          }),
        }),
        pushHistory
      );
    },
    [commitProject]
  );

  const handleUpdateKeyframeEasing = useCallback(
    (layerId: string, kfId: string, easing: VectorEasingId, bezier?: CubicBezierPoints) => {
      commitProject((prev) => ({
        ...prev,
        layers: prev.layers.map((l) =>
          l.id !== layerId
            ? l
            : {
                ...l,
                keyframes: l.keyframes.map((k) =>
                  k.id === kfId ? { ...k, easing, bezier: bezier ?? k.bezier } : k
                ),
              }
        ),
      }));
    },
    [commitProject]
  );

  const handleApplyMotionPreset = useCallback(
    (layerId: string, presetId: VectorMotionPresetId) => {
      const meta = VECTOR_MOTION_PRESETS.find((p) => p.id === presetId);
      commitProject((prev) => ({
        ...prev,
        layers: prev.layers.map((l) =>
          l.id === layerId ? applySmartMotionPreset(l, presetId, prev.duration, currentTime) : l
        ),
        sfxTriggers: meta
          ? [
              ...prev.sfxTriggers.filter((s) => s.layerId !== layerId),
              {
                id: makeId('sfx'),
                layerId,
                time: Number(Math.min(prev.duration - 0.1, Math.max(0.05, presetId === 'pop-in' ? 0.1 : 0.05)).toFixed(2)),
                kind: meta.defaultSfx,
                volume: 0.78,
                muted: false,
              },
            ]
          : prev.sfxTriggers,
      }));
      setCurrentTime(0);
      setIsPlaying(true);
      showToast(`Applied ${meta?.label ?? presetId} preset`);
    },
    [commitProject, currentTime, showToast]
  );

  const handleReorderLayer = useCallback(
    (layerId: string, dir: 'up' | 'down') => {
      commitProject((prev) => {
        const idx = prev.layers.findIndex((l) => l.id === layerId);
        if (idx < 0) return prev;
        const swap = dir === 'up' ? idx + 1 : idx - 1;
        if (swap < 0 || swap >= prev.layers.length) return prev;
        const arr = [...prev.layers];
        [arr[idx], arr[swap]] = [arr[swap], arr[idx]];
        return { ...prev, layers: arr };
      });
    },
    [commitProject]
  );

  const handleDuplicateLayer = useCallback(
    (layerId: string) => {
      const orig = project.layers.find((l) => l.id === layerId);
      if (!orig) return;
      const copy: VectorLayer = {
        ...orig,
        id: makeId('lyr'),
        name: `${orig.name} Copy`,
        keyframes: orig.keyframes.map((k) => ({
          ...k,
          id: makeId('kf'),
          props: { ...k.props, x: k.props.x + 28, y: k.props.y + 28 },
        })),
      };
      commitProject((prev) => ({ ...prev, layers: [...prev.layers, copy] }));
      setSelectedIds([copy.id]);
      showToast('Duplicated layer');
    },
    [project.layers, commitProject, showToast]
  );

  const handleDeleteLayer = useCallback(
    (layerId: string) => {
      commitProject((prev) => ({
        ...prev,
        layers: prev.layers.filter((l) => l.id !== layerId),
        sfxTriggers: prev.sfxTriggers.filter((s) => s.layerId !== layerId),
      }));
      setSelectedIds((prev) => prev.filter((x) => x !== layerId));
      showToast('Removed layer');
    },
    [commitProject, showToast]
  );

  const handleAlignSelected = useCallback(
    (mode: 'left' | 'center-x' | 'right' | 'top' | 'center-y' | 'bottom') => {
      if (selectedIds.length < 2) return;
      const targets = project.layers
        .filter((l) => selectedIds.includes(l.id))
        .map((l) => ({ id: l.id, props: evaluateLayerProps(l, currentTime) }));
      const xs = targets.map((t) => t.props.x);
      const ys = targets.map((t) => t.props.y);
      const targetVal =
        mode === 'left'
          ? Math.min(...xs)
          : mode === 'right'
          ? Math.max(...xs)
          : mode === 'center-x'
          ? xs.reduce((a, b) => a + b, 0) / xs.length
          : mode === 'top'
          ? Math.min(...ys)
          : mode === 'bottom'
          ? Math.max(...ys)
          : ys.reduce((a, b) => a + b, 0) / ys.length;

      commitProject((prev) => ({
        ...prev,
        layers: prev.layers.map((l) => {
          if (!selectedIds.includes(l.id)) return l;
          return upsertKeyframe(
            l,
            currentTime,
            mode === 'left' || mode === 'center-x' || mode === 'right'
              ? { x: Math.round(targetVal) }
              : { y: Math.round(targetVal) }
          );
        }),
      }));
    },
    [selectedIds, project.layers, currentTime, commitProject]
  );

  const handleApplyTemplate = useCallback(
    (templateId: string) => {
      const tpl = VECTOR_TEMPLATES.find((t) => t.id === templateId);
      if (!tpl) return;
      const built = tpl.build(project.width, project.height);
      commitProject((prev) => ({
        ...prev,
        title: tpl.name,
        duration: built.duration,
        beatMarkers: built.beatMarkers,
        layers: built.layers,
        sfxTriggers: built.sfxTriggers,
      }));
      setSelectedIds(built.layers[0] ? [built.layers[0].id] : []);
      setCurrentTime(0);
      setIsPlaying(true);
      showToast(`Loaded "${tpl.name}"`);
    },
    [project.width, project.height, commitProject, showToast]
  );

  const handleAddKeyframe = useCallback(() => {
    if (!primaryLayerId) return;
    const layer = project.layers.find((l) => l.id === primaryLayerId);
    if (!layer) return;
    const curProps = evaluateLayerProps(layer, currentTime);
    commitProject((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === primaryLayerId ? upsertKeyframe(l, currentTime, curProps) : l)),
    }));
    showToast(`Keyframe pinned at ${currentTime.toFixed(2)}s`);
  }, [primaryLayerId, project.layers, currentTime, commitProject, showToast]);

  const handleDeleteKeyframe = useCallback(
    (layerId: string, kfId: string) => {
      commitProject((prev) => ({
        ...prev,
        layers: prev.layers.map((l) =>
          l.id === layerId && l.keyframes.length > 1
            ? { ...l, keyframes: l.keyframes.filter((k) => k.id !== kfId) }
            : l
        ),
      }));
    },
    [commitProject]
  );

  const handleMoveKeyframe = useCallback(
    (layerId: string, kfId: string, nextTime: number, pushHistory = false) => {
      commitProject(
        (prev) => ({
          ...prev,
          layers: prev.layers.map((l) => {
            if (l.id !== layerId) return l;
            const clamped = Math.max(0, Math.min(prev.duration, Number(nextTime.toFixed(2))));
            return {
              ...l,
              keyframes: l.keyframes
                .map((k) => (k.id === kfId ? { ...k, time: clamped } : k))
                .sort((a, b) => a.time - b.time),
            };
          }),
        }),
        pushHistory
      );
    },
    [commitProject]
  );

  const handleCenterLayer = useCallback(
    (layerId: string) => {
      const p = projectRef.current;
      handleUpdateLayerProps(layerId, { x: Math.round(p.width / 2), y: Math.round(p.height / 2) }, true);
      showToast('Centered layer on stage');
    },
    [handleUpdateLayerProps, showToast]
  );

  const handleFlipLayer = useCallback(
    (layerId: string, axis: 'x' | 'y') => {
      const layer = projectRef.current.layers.find((l) => l.id === layerId);
      if (!layer) return;
      const cur = evaluateLayerProps(layer, currentTimeRef.current);
      handleUpdateLayerProps(
        layerId,
        axis === 'x' ? { scaleX: Number((-cur.scaleX).toFixed(2)) } : { scaleY: Number((-cur.scaleY).toFixed(2)) },
        true
      );
    },
    [handleUpdateLayerProps]
  );

  const handleCopyStyle = useCallback(
    (layerId: string) => {
      const layer = projectRef.current.layers.find((l) => l.id === layerId);
      if (!layer) return;
      const p = evaluateLayerProps(layer, currentTimeRef.current);
      setCopiedStyle({
        fill: p.fill,
        stroke: p.stroke,
        strokeOpacity: p.strokeOpacity,
        shadowColor: p.shadowColor,
        shadowOpacity: p.shadowOpacity,
        strokeWidth: layer.strokeWidth,
        strokeCap: layer.strokeCap,
        strokeJoin: layer.strokeJoin,
        strokeDash: layer.strokeDash,
        shadowBlur: layer.shadowBlur,
        shadowOffsetY: layer.shadowOffsetY,
      });
      showToast('Copied layer style');
    },
    [showToast]
  );

  const handlePasteStyle = useCallback(
    (layerId: string) => {
      if (!copiedStyle) return;
      commitProject((prev) => ({
        ...prev,
        layers: prev.layers.map((l) => {
          if (l.id !== layerId) return l;
          const styled = {
            ...l,
            strokeWidth: copiedStyle.strokeWidth,
            strokeCap: copiedStyle.strokeCap,
            strokeJoin: copiedStyle.strokeJoin,
            strokeDash: copiedStyle.strokeDash,
            shadowBlur: copiedStyle.shadowBlur,
            shadowOffsetY: copiedStyle.shadowOffsetY,
          };
          return upsertKeyframe(styled, currentTimeRef.current, {
            fill: copiedStyle.fill,
            stroke: copiedStyle.stroke,
            strokeOpacity: copiedStyle.strokeOpacity,
            shadowColor: copiedStyle.shadowColor,
            shadowOpacity: copiedStyle.shadowOpacity,
          });
        }),
      }));
      showToast('Pasted layer style');
    },
    [copiedStyle, commitProject, showToast]
  );

  const handleAddBeatMarker = useCallback(() => {
    const t = Number(currentTime.toFixed(2));
    if (project.beatMarkers.some((m) => Math.abs(m - t) < 0.08)) return;
    commitProject((prev) => ({
      ...prev,
      beatMarkers: [...prev.beatMarkers, t].sort((a, b) => a - b),
    }));
    showToast(`Beat marker added at ${t.toFixed(2)}s`);
  }, [currentTime, project.beatMarkers, commitProject, showToast]);

  const handleRemoveBeatMarker = useCallback(
    (timeSec: number) => {
      commitProject((prev) => ({
        ...prev,
        beatMarkers: prev.beatMarkers.filter((m) => Math.abs(m - timeSec) > 0.04),
      }));
    },
    [commitProject]
  );

  const handleAddTrigger = useCallback(
    (trigger: VectorSfxTrigger) => {
      commitProject((prev) => ({ ...prev, sfxTriggers: [...prev.sfxTriggers, trigger] }));
    },
    [commitProject]
  );

  const handleUpdateTrigger = useCallback(
    (id: string, patch: Partial<VectorSfxTrigger>) => {
      commitProject((prev) => ({
        ...prev,
        sfxTriggers: prev.sfxTriggers.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
    },
    [commitProject]
  );

  const handleDeleteTrigger = useCallback(
    (id: string) => {
      commitProject((prev) => ({
        ...prev,
        sfxTriggers: prev.sfxTriggers.filter((t) => t.id !== id),
      }));
    },
    [commitProject]
  );

  // Keyboard shortcuts (reads refs so listener never re-binds during 60fps playback)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      if (inInput) return;

      const mod = e.metaKey || e.ctrlKey;
      const lower = e.key.toLowerCase();

      if (mod && lower === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (mod && lower === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (mod && lower === 'd' && primaryLayerId) {
        e.preventDefault();
        handleDuplicateLayer(primaryLayerId);
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
        return;
      }
      if (!mod && !e.altKey) {
        if (lower === 'r') {
          handleSeek(0);
          return;
        }
        if (e.key === ',') {
          e.preventDefault();
          const step = 1 / Math.max(1, projectRef.current.fps || 30);
          handleSeek(currentTimeRef.current - step);
          return;
        }
        if (e.key === '.') {
          e.preventDefault();
          const step = 1 / Math.max(1, projectRef.current.fps || 30);
          handleSeek(currentTimeRef.current + step);
          return;
        }
        if (lower === 'v') {
          setActiveTool('select');
          return;
        }
        if (lower === 'p') {
          setActiveTool('pen');
          return;
        }
        if (lower === 'b') {
          setActiveTool('brush');
          return;
        }
        if (lower === 'e') {
          setActiveTool('eraser');
          return;
        }
        if (e.key === '[') {
          if (activeTool === 'eraser') setEraserSize((s) => Math.max(8, s - 6));
          else setPenWidth((w) => Math.max(2, w - 2));
          return;
        }
        if (e.key === ']') {
          if (activeTool === 'eraser') setEraserSize((s) => Math.min(120, s + 6));
          else setPenWidth((w) => Math.min(24, w + 2));
          return;
        }
        if (lower === 'a') {
          setActiveTool('node');
          return;
        }
        if (lower === 'i') {
          mediaInputRef.current?.click();
          return;
        }
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && primaryLayerId && activeTool === 'select') {
        e.preventDefault();
        handleDeleteLayer(primaryLayerId);
        return;
      }
      if (primaryLayerId && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const layer = projectRef.current.layers.find((l) => l.id === primaryLayerId);
        if (!layer || layer.locked) return;
        const p = evaluateLayerProps(layer, currentTimeRef.current);
        const patch: Partial<VectorKeyframeProps> =
          e.key === 'ArrowUp'
            ? { y: Math.round(p.y - step) }
            : e.key === 'ArrowDown'
            ? { y: Math.round(p.y + step) }
            : e.key === 'ArrowLeft'
            ? { x: Math.round(p.x - step) }
            : { x: Math.round(p.x + step) };
        commitProject(
          (prev) => ({
            ...prev,
            layers: prev.layers.map((l) =>
              l.id === primaryLayerId ? upsertKeyframe(l, currentTimeRef.current, patch) : l
            ),
          }),
          false
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleDuplicateLayer, handleTogglePlay, handleSeek, handleDeleteLayer, commitProject, primaryLayerId, activeTool]);

  const handleCreatePathLayer = useCallback(
    (params: {
      name: string;
      cx: number;
      cy: number;
      width: number;
      height: number;
      pathData: string;
      stroke: string;
      strokeWidth: number;
      closed: boolean;
    }) => {
      const id = makeId('pen');
      const end = Math.max(1.2, project.duration);
      const drawEnd = Math.min(end, 1.0);
      const base: VectorKeyframeProps = {
        x: params.cx,
        y: params.cy,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        skewX: 0,
        opacity: 1,
        fill: params.closed ? `${params.stroke}22` : 'none',
        stroke: params.stroke,
        strokeOpacity: 1,
        shadowColor: '#000000',
        shadowOpacity: 0.25,
        drawProgress: 1,
        morphAmount: 0,
      };
      const isReveal = penDrawMode === 'reveal';
      const layer: VectorLayer = {
        id,
        name: params.name,
        kind: 'path',
        width: params.width,
        height: params.height,
        strokeWidth: params.strokeWidth,
        strokeCap: 'round',
        strokeJoin: 'round',
        strokeDash: 'solid',
        cornerRadius: 0,
        shadowBlur: 12,
        shadowOffsetY: 6,
        pathData: params.pathData,
        locked: false,
        hidden: false,
        keyframes: isReveal
          ? [
              {
                id: makeId('kf'),
                time: 0,
                easing: 'fast-out-slow-in',
                pathData: params.pathData,
                props: { ...base, drawProgress: 0 },
              },
              {
                id: makeId('kf'),
                time: Number(drawEnd.toFixed(2)),
                easing: 'ease-in-out',
                pathData: params.pathData,
                props: { ...base, drawProgress: 1 },
              },
              {
                id: makeId('kf'),
                time: Number(end.toFixed(2)),
                easing: 'ease-in-out',
                pathData: params.pathData,
                props: { ...base, drawProgress: 1 },
              },
            ]
          : [
              {
                id: makeId('kf'),
                time: 0,
                easing: 'fast-out-slow-in',
                pathData: params.pathData,
                props: { ...base, drawProgress: 1 },
              },
              {
                id: makeId('kf'),
                time: Number(end.toFixed(2)),
                easing: 'ease-in-out',
                pathData: params.pathData,
                props: { ...base, drawProgress: 1 },
              },
            ],
      };
      const sfx: VectorSfxTrigger | null = isReveal
        ? {
            id: makeId('sfx'),
            layerId: id,
            time: 0.05,
            kind: 'marker-swoosh',
            volume: 0.7,
            muted: false,
          }
        : null;
      commitProject((prev) => ({
        ...prev,
        layers: [...prev.layers, layer],
        sfxTriggers: sfx ? [...prev.sfxTriggers, sfx] : prev.sfxTriggers,
      }));
      setSelectedIds([id]);
      setInspectorTab('properties');
    },
    [commitProject, penDrawMode, project.duration]
  );

  const desktopTabs: Array<{ id: VectorInspectorTab; label: string; icon: typeof Layers }> = [
    { id: 'layers', label: 'Layers', icon: Layers },
    { id: 'properties', label: 'Style', icon: SlidersHorizontal },
    { id: 'templates', label: 'Templates', icon: LayoutTemplate },
    { id: 'animate', label: 'Animate', icon: Sparkles },
    { id: 'sound', label: 'Sound', icon: Volume2 },
    { id: 'export', label: 'Export', icon: Download },
  ];

  const mobileTabs: Array<{ id: VectorMobileTab; label: string; icon: typeof Layers }> = [
    { id: 'templates', label: 'Templates', icon: LayoutTemplate },
    { id: 'shapes', label: 'Shapes', icon: Shapes },
    { id: 'animate', label: 'Animate', icon: Sparkles },
    { id: 'sound', label: 'Sound', icon: Volume2 },
    { id: 'export', label: 'Export', icon: Download },
  ];

  return (
    <div
      onContextMenu={(e) => {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
        e.preventDefault();
      }}
      onAuxClick={(e) => {
        if (e.button !== 0) e.preventDefault();
      }}
      className="h-[100dvh] w-full flex flex-col bg-[#0E0F12] text-[#F1F3F7] overflow-hidden select-none overscroll-none [-webkit-touch-callout:none]"
    >
      {/* Top Studio Header */}
      <header className="shrink-0 h-14 px-3 sm:px-4 border-b border-[#232732] bg-[#12141A] flex items-center justify-between gap-2 pt-safe">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackHome}
            className="w-8 h-8 rounded-lg bg-[#1A1D26] hover:bg-[#232733] border border-[#282D3B] flex items-center justify-center text-[#C8CFD9] hover:text-white cursor-pointer shrink-0"
            title="Back to Parvez Studio"
          >
            <Home className="w-4 h-4" />
          </button>
          <img src={BRAND.logoPath} alt={BRAND.name} className="w-7 h-7 rounded-lg object-cover shrink-0 hidden sm:block" />
          <div className="min-w-0">
            <input
              type="text"
              value={project.title}
              onChange={(e) => handleUpdateProject({ title: e.target.value }, false)}
              className="bg-transparent text-sm font-semibold text-white truncate max-w-[140px] sm:max-w-[220px] focus:outline-none focus:bg-[#1A1D26] px-1 -ml-1 rounded"
              aria-label="Project title"
            />
            <div className="hidden sm:block text-[10px] text-[#8B95A7] font-mono -mt-0.5">
              03 · Vector Smart Animation Editor
            </div>
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-1 bg-[#171A22] p-1 rounded-lg border border-[#252A36]">
          {onOpenCodeEditor ? (
            <button
              type="button"
              onClick={onOpenCodeEditor}
              className="px-2.5 py-1 rounded text-[11px] text-[#9CA3B0] hover:text-white hover:bg-[#232732] cursor-pointer"
            >
              Code Reel
            </button>
          ) : null}
          {onOpenMotionEditor ? (
            <button
              type="button"
              onClick={onOpenMotionEditor}
              className="px-2.5 py-1 rounded text-[11px] text-[#9CA3B0] hover:text-white hover:bg-[#232732] cursor-pointer"
            >
              Motion UI
            </button>
          ) : null}
          <span className="px-2.5 py-1 rounded text-[11px] bg-orange-500/20 text-orange-200 font-medium">
            Vector Motion
          </span>
          {onOpenPdfConverter ? (
            <button
              type="button"
              onClick={onOpenPdfConverter}
              className="px-2.5 py-1 rounded text-[11px] text-[#9CA3B0] hover:text-white hover:bg-[#232732] cursor-pointer"
            >
              PDF Tool
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={past.length === 0}
            title="Undo (Ctrl+Z)"
            className="w-8 h-8 rounded-lg bg-[#1A1D26] hover:bg-[#242936] disabled:opacity-35 border border-[#282D3B] flex items-center justify-center cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={future.length === 0}
            title="Redo (Ctrl+Shift+Z)"
            className="w-8 h-8 rounded-lg bg-[#1A1D26] hover:bg-[#242936] disabled:opacity-35 border border-[#282D3B] flex items-center justify-center cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setInspectorTab('export');
              setInspectorOpen(true);
              setMobileTab('export');
              setMobileSheetOpen(true);
            }}
            className="h-8 px-3 rounded-lg bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export</span>
          </button>
          <button
            type="button"
            onClick={() => setInspectorOpen((o) => !o)}
            className="hidden lg:flex w-8 h-8 rounded-lg bg-[#1A1D26] hover:bg-[#242936] border border-[#282D3B] items-center justify-center text-[#9CA3B0] hover:text-white cursor-pointer"
            title={inspectorOpen ? 'Hide inspector' : 'Show inspector'}
          >
            {inspectorOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Desktop Left Floating Shape Strip */}
        <aside className="hidden lg:flex flex-col items-center gap-1 w-12 shrink-0 py-3 bg-[#12141A] border-r border-[#232732] overflow-y-auto studio-scroll">
          <button
            type="button"
            title="Pen Tool (P) — click points & drag curves"
            onClick={() => setActiveTool('pen')}
            className={`w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
              activeTool === 'pen' ? 'bg-orange-500 text-white' : 'hover:bg-[#222633] text-orange-300'
            }`}
          >
            <PenTool className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Freehand Brush (B) — draw smooth animated strokes"
            onClick={() => setActiveTool('brush')}
            className={`w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
              activeTool === 'brush' ? 'bg-orange-500 text-white' : 'hover:bg-[#222633] text-[#A3AAB8] hover:text-orange-300'
            }`}
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Eraser Tool (E) — slice & erase vector paths or whole layers"
            onClick={() => setActiveTool('eraser')}
            className={`w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
              activeTool === 'eraser' ? 'bg-rose-500 text-white' : 'hover:bg-[#222633] text-[#A3AAB8] hover:text-rose-300'
            }`}
          >
            <Eraser className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Node Editor (A) — drag path anchor points & handles"
            onClick={() => setActiveTool('node')}
            className={`w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
              activeTool === 'node' ? 'bg-sky-500 text-white' : 'hover:bg-[#222633] text-[#A3AAB8] hover:text-sky-300'
            }`}
          >
            <MousePointerClick className="w-4 h-4" />
          </button>
          <div className="w-6 h-px bg-[#252A36] my-1" />
          <button
            type="button"
            title="Import Photo or SVG (I) — or press Ctrl+V to paste"
            onClick={() => mediaInputRef.current?.click()}
            className="w-9 h-9 rounded-lg hover:bg-[#222633] text-orange-300 hover:text-orange-200 flex items-center justify-center cursor-pointer transition-colors"
          >
            <ImagePlus className="w-4 h-4" />
          </button>
          <div className="w-6 h-px bg-[#252A36] my-1" />
          {SHAPE_PALETTE.map((item) => {
            const Icon = SHAPE_ICONS[item.kind];
            return (
              <button
                key={item.kind}
                type="button"
                title={`Add ${item.label}`}
                onClick={() => {
                  setActiveTool('select');
                  handleAddShape(item.kind);
                }}
                className="w-9 h-9 rounded-lg hover:bg-[#222633] text-[#A3AAB8] hover:text-orange-300 flex items-center justify-center cursor-pointer transition-colors"
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </aside>

        {/* Center Stage + Timeline */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-[radial-gradient(circle_at_top,#1B1E28_0%,#0E0F12_60%)]">
          <VectorCanvas
            project={project}
            currentTime={currentTime}
            selectedIds={selectedIds}
            activeTool={activeTool}
            penColor={penColor}
            penWidth={penWidth}
            brushSmoothing={brushSmoothing}
            eraserSize={eraserSize}
            eraserMode={eraserMode}
            penDrawMode={penDrawMode}
            autoKey={autoKey}
            onionSkin={onionSkin}
            hasCopiedStyle={Boolean(copiedStyle)}
            onToolChange={setActiveTool}
            onPenColorChange={setPenColor}
            onPenWidthChange={setPenWidth}
            onBrushSmoothingChange={setBrushSmoothing}
            onEraserSizeChange={setEraserSize}
            onEraserModeChange={setEraserMode}
            onPenDrawModeChange={setPenDrawMode}
            onSelect={handleSelect}
            onBeforeDrag={commitSnapshot}
            onUpdateLayerProps={handleUpdateLayerProps}
            onUpdateLayerMeta={handleUpdateLayerMeta}
            onUpdateLayerPath={handleUpdateLayerPath}
            onCreatePathLayer={handleCreatePathLayer}
            onImportLayer={handleImportLayer}
            onToast={showToast}
            onTogglePlay={handleTogglePlay}
            onSeek={handleSeek}
            onAddKeyframe={handleAddKeyframe}
            onDuplicateLayer={handleDuplicateLayer}
            onDeleteLayer={handleDeleteLayer}
            onCenterLayer={handleCenterLayer}
            onFlipLayer={handleFlipLayer}
            onReorderLayer={handleReorderLayer}
            onCopyStyle={handleCopyStyle}
            onPasteStyle={handlePasteStyle}
            onToggleOnionSkin={() => setOnionSkin((o) => !o)}
            onToggleSafeZones={() => handleUpdateProject({ showSafeZones: !project.showSafeZones })}
            onPasteMedia={async () => {
              const res = await readLayerFromSystemClipboard(projectRef.current.width, projectRef.current.height, projectRef.current.duration);
              if (res.layer) {
                commitProject((prev) => ({ ...prev, layers: [...prev.layers, res.layer!] }));
                setSelectedIds([res.layer.id]);
                setActiveTool('select');
                setInspectorTab('properties');
                showToast(res.layer.kind === 'image' ? 'Pasted photo onto stage' : 'Pasted SVG onto stage');
              } else {
                showToast(res.error || 'Nothing to paste — copy an image or SVG and press Ctrl+V.');
              }
            }}
            onUploadMedia={() => mediaInputRef.current?.click()}
          />
          <SmartTimeline
            project={project}
            currentTime={currentTime}
            isPlaying={isPlaying}
            loop={loop}
            playbackSpeed={playbackSpeed}
            autoKey={autoKey}
            onionSkin={onionSkin}
            selectedLayerId={primaryLayerId}
            waveformPeaks={synthesizedAudio.peaks}
            onTogglePlay={handleTogglePlay}
            onSeek={handleSeek}
            onToggleLoop={() => setLoop((l) => !l)}
            onPlaybackSpeedChange={setPlaybackSpeed}
            onToggleAutoKey={() => {
              setAutoKey((v) => {
                showToast(!v ? 'Auto-Key ON — recording poses' : 'Auto-Key OFF — editing base shape');
                return !v;
              });
            }}
            onToggleOnionSkin={() => setOnionSkin((v) => !v)}
            onSelectLayer={(id) => setSelectedIds([id])}
            onAddKeyframe={handleAddKeyframe}
            onMoveKeyframe={handleMoveKeyframe}
            onBeforeKeyframeDrag={commitSnapshot}
            onAddBeatMarker={handleAddBeatMarker}
            onRemoveBeatMarker={handleRemoveBeatMarker}
            onDeleteKeyframe={handleDeleteKeyframe}
          />
        </div>

        {/* Desktop Right Collapsible Inspector */}
        {inspectorOpen ? (
          <aside className="hidden lg:flex flex-col w-80 xl:w-[340px] shrink-0 bg-[#12141A] border-l border-[#232732] min-h-0">
            <div className="grid grid-cols-6 border-b border-[#232732] bg-[#101217]">
              {desktopTabs.map((t) => {
                const Icon = t.icon;
                const active = inspectorTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setInspectorTab(t.id)}
                    className={`py-2.5 flex flex-col items-center gap-0.5 text-[10px] border-b-2 cursor-pointer transition-colors ${
                      active
                        ? 'border-orange-500 text-orange-200 bg-orange-500/10'
                        : 'border-transparent text-[#8B95A7] hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-3.5">
              {inspectorTab === 'sound' ? (
                <AudioSfxPanel
                  project={project}
                  currentTime={currentTime}
                  selectedLayerId={primaryLayerId}
                  synthesizedAudio={synthesizedAudio}
                  onUpdateProject={handleUpdateProject}
                  onAddTrigger={handleAddTrigger}
                  onUpdateTrigger={handleUpdateTrigger}
                  onDeleteTrigger={handleDeleteTrigger}
                  onToast={showToast}
                />
              ) : inspectorTab === 'export' ? (
                <ExportPanel
                  project={project}
                  currentTime={currentTime}
                  synthesizedAudio={synthesizedAudio}
                  onUpdateProject={handleUpdateProject}
                  onLoadProject={(loaded) => {
                    commitProject(() => loaded);
                    setSelectedIds(loaded.layers[0] ? [loaded.layers[0].id] : []);
                    setCurrentTime(0);
                  }}
                  onToast={showToast}
                />
              ) : (
                <ShapeInspector
                  project={project}
                  currentTime={currentTime}
                  selectedIds={selectedIds}
                  activeTab={inspectorTab}
                  brandKit={brandKit}
                  onUpdateProject={handleUpdateProject}
                  onSelect={handleSelect}
                  onAddShape={handleAddShape}
                  onImportLayer={handleImportLayer}
                  onUpdateLayerMeta={handleUpdateLayerMeta}
                  onUpdateLayerProps={handleUpdateLayerProps}
                  onUpdateKeyframeEasing={handleUpdateKeyframeEasing}
                  onApplyMotionPreset={handleApplyMotionPreset}
                  onReorderLayer={handleReorderLayer}
                  onDuplicateLayer={handleDuplicateLayer}
                  onDeleteLayer={handleDeleteLayer}
                  onAlignSelected={handleAlignSelected}
                  onApplyTemplate={handleApplyTemplate}
                  onUpdateBrandKit={setBrandKit}
                  onEditNodes={() => setActiveTool('node')}
                  onCenterLayer={handleCenterLayer}
                  onFlipLayer={handleFlipLayer}
                  onCopyStyle={handleCopyStyle}
                  onPasteStyle={handlePasteStyle}
                  hasCopiedStyle={Boolean(copiedStyle)}
                  onToast={showToast}
                />
              )}
            </div>
          </aside>
        ) : null}
      </div>

      {/* Mobile Bottom Sheet & Tab Bar */}
      <div className="lg:hidden shrink-0 bg-[#12141A] border-t border-[#232732] flex flex-col pb-safe">
        {mobileSheetOpen ? (
          <div className="max-h-[38dvh] overflow-y-auto studio-scroll p-3 border-b border-[#232732]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-orange-300">
                {mobileTabs.find((t) => t.id === mobileTab)?.label}
              </span>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="p-1 rounded text-[#8B95A7] hover:text-white cursor-pointer"
                aria-label="Collapse panel"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
            {mobileTab === 'shapes' ? (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => mediaInputRef.current?.click()}
                  className="w-full py-2.5 rounded-lg bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/40 text-orange-200 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                  Add Photo or SVG
                </button>
                <div className="grid grid-cols-3 gap-1.5">
                  {SHAPE_PALETTE.map((item) => {
                    const Icon = SHAPE_ICONS[item.kind];
                    return (
                      <button
                        key={item.kind}
                        type="button"
                        onClick={() => handleAddShape(item.kind)}
                        className="p-2 rounded-lg bg-[#191C24] border border-[#262B38] flex flex-col items-center gap-1 text-[10px] text-[#D7DCE5] cursor-pointer"
                      >
                        <Icon className="w-4 h-4 text-orange-400" />
                        <span className="truncate max-w-full">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
                <ShapeInspector
                  project={project}
                  currentTime={currentTime}
                  selectedIds={selectedIds}
                  activeTab="properties"
                  brandKit={brandKit}
                  onUpdateProject={handleUpdateProject}
                  onSelect={handleSelect}
                  onAddShape={handleAddShape}
                  onImportLayer={handleImportLayer}
                  onUpdateLayerMeta={handleUpdateLayerMeta}
                  onUpdateLayerProps={handleUpdateLayerProps}
                  onUpdateKeyframeEasing={handleUpdateKeyframeEasing}
                  onApplyMotionPreset={handleApplyMotionPreset}
                  onReorderLayer={handleReorderLayer}
                  onDuplicateLayer={handleDuplicateLayer}
                  onDeleteLayer={handleDeleteLayer}
                  onAlignSelected={handleAlignSelected}
                  onApplyTemplate={handleApplyTemplate}
                  onUpdateBrandKit={setBrandKit}
                  onEditNodes={() => {
                    setActiveTool('node');
                    setMobileSheetOpen(false);
                  }}
                  onCenterLayer={handleCenterLayer}
                  onFlipLayer={handleFlipLayer}
                  onCopyStyle={handleCopyStyle}
                  onPasteStyle={handlePasteStyle}
                  hasCopiedStyle={Boolean(copiedStyle)}
                  onToast={showToast}
                />
              </div>
            ) : mobileTab === 'sound' ? (
              <AudioSfxPanel
                project={project}
                currentTime={currentTime}
                selectedLayerId={primaryLayerId}
                synthesizedAudio={synthesizedAudio}
                onUpdateProject={handleUpdateProject}
                onAddTrigger={handleAddTrigger}
                onUpdateTrigger={handleUpdateTrigger}
                onDeleteTrigger={handleDeleteTrigger}
                onToast={showToast}
              />
            ) : mobileTab === 'export' ? (
              <ExportPanel
                project={project}
                currentTime={currentTime}
                synthesizedAudio={synthesizedAudio}
                onUpdateProject={handleUpdateProject}
                onLoadProject={(loaded) => {
                  commitProject(() => loaded);
                  setSelectedIds(loaded.layers[0] ? [loaded.layers[0].id] : []);
                  setCurrentTime(0);
                }}
                onToast={showToast}
              />
            ) : (
              <ShapeInspector
                project={project}
                currentTime={currentTime}
                selectedIds={selectedIds}
                activeTab={mobileTab === 'templates' ? 'templates' : 'animate'}
                brandKit={brandKit}
                onUpdateProject={handleUpdateProject}
                onSelect={handleSelect}
                onAddShape={handleAddShape}
                onImportLayer={handleImportLayer}
                onUpdateLayerMeta={handleUpdateLayerMeta}
                onUpdateLayerProps={handleUpdateLayerProps}
                onUpdateKeyframeEasing={handleUpdateKeyframeEasing}
                onApplyMotionPreset={handleApplyMotionPreset}
                onReorderLayer={handleReorderLayer}
                onDuplicateLayer={handleDuplicateLayer}
                onDeleteLayer={handleDeleteLayer}
                onAlignSelected={handleAlignSelected}
                onApplyTemplate={handleApplyTemplate}
                onUpdateBrandKit={setBrandKit}
                onToast={showToast}
              />
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setMobileSheetOpen(true)}
            className="w-full py-1 flex items-center justify-center text-[#8B95A7] border-b border-[#1E222C] cursor-pointer"
            aria-label="Expand panel"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
        )}

        <nav className="grid grid-cols-5 h-14 bg-[#101217]">
          {mobileTabs.map((t) => {
            const Icon = t.icon;
            const active = mobileTab === t.id && mobileSheetOpen;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (mobileTab === t.id && mobileSheetOpen) {
                    setMobileSheetOpen(false);
                  } else {
                    setMobileTab(t.id);
                    setMobileSheetOpen(true);
                  }
                }}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] cursor-pointer ${
                  active ? 'text-orange-400 font-semibold' : 'text-[#8B95A7]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Hidden Photo / SVG File Uploader */}
      <input
        ref={mediaInputRef}
        type="file"
        accept="image/*,.svg,.png,.jpg,.jpeg,.webp,.gif,.avif,.bmp"
        multiple
        className="hidden"
        onChange={async (e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = '';
          if (files.length === 0) return;
          let added = 0;
          let lastErr: string | undefined;
          const p = projectRef.current;
          for (const file of files.slice(0, 6)) {
            const { layer, error } = await createLayerFromFile(file, p.width, p.height, p.duration);
            if (layer) {
              commitProject((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
              setSelectedIds([layer.id]);
              setActiveTool('select');
              setInspectorTab('properties');
              added++;
            } else if (error) {
              lastErr = error;
            }
          }
          if (added > 0) {
            showToast(added === 1 ? 'Added media onto stage' : `Added ${added} items onto stage`);
          } else {
            showToast(lastErr || 'Could not import selected file.');
          }
        }}
      />

      {/* Subtle Toast */}
      {toast ? (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-lg bg-[#1A1D26]/95 border border-orange-500/40 text-xs text-white shadow-xl pointer-events-none">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
