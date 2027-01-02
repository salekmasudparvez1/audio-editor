import { toAudioBuffer, type SynthesizedAudio } from '../../audioEngine.ts';
import { evaluateLayerPath, evaluateLayerProps } from './easingEngine.ts';
import { getDefaultCap, getDefaultJoin, getStrokeDashArray } from './pathUtils.ts';
import { PERF_MODE_SETTINGS, type VectorLayer, type VectorProject } from './types.ts';

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildBackgroundSvg(project: VectorProject, forceTransparent = false): string {
  const { width: W, height: H, bgMode, bgColor, bgGradientEnd } = project;
  if (forceTransparent || bgMode === 'transparent') return '';
  if (bgMode === 'chroma-green') return `<rect width="${W}" height="${H}" fill="#00FF00" />`;
  if (bgMode === 'chroma-blue') return `<rect width="${W}" height="${H}" fill="#0000FF" />`;
  if (bgMode === 'gradient') {
    return `<defs><linearGradient id="vbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bgColor}"/><stop offset="100%" stop-color="${bgGradientEnd}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#vbg)" />`;
  }
  if (bgMode === 'grid') {
    const step = Math.max(24, project.gridSize * 2);
    return `<defs><pattern id="vgrid" width="${step}" height="${step}" patternUnits="userSpaceOnUse"><path d="M ${step} 0 L 0 0 0 ${step}" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1"/></pattern></defs><rect width="${W}" height="${H}" fill="${bgColor}"/><rect width="${W}" height="${H}" fill="url(#vgrid)"/>`;
  }
  if (bgMode === 'dots') {
    const step = Math.max(24, project.gridSize * 2);
    return `<defs><pattern id="vdots" width="${step}" height="${step}" patternUnits="userSpaceOnUse"><circle cx="${step / 2}" cy="${step / 2}" r="1.8" fill="rgba(255,255,255,0.12)"/></pattern></defs><rect width="${W}" height="${H}" fill="${bgColor}"/><rect width="${W}" height="${H}" fill="url(#vdots)"/>`;
  }
  return `<rect width="${W}" height="${H}" fill="${bgColor}" />`;
}

function buildLayerMarkup(layer: VectorLayer, timeSec: number): string {
  if (layer.hidden) return '';
  const p = evaluateLayerProps(layer, timeSec);
  const hw = layer.width / 2;
  const hh = layer.height / 2;
  const tx = `translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)}) rotate(${p.rotation.toFixed(1)}) skewX(${p.skewX.toFixed(1)}) scale(${p.scaleX.toFixed(3)}, ${p.scaleY.toFixed(3)})`;
  const capStyle = getDefaultCap(layer.strokeCap, layer.kind);
  const joinStyle = getDefaultJoin(layer.strokeJoin);
  const dashPattern = getStrokeDashArray(layer.strokeDash, layer.strokeWidth);
  const strokeAttr =
    layer.strokeWidth > 0 && p.strokeOpacity > 0.01
      ? `stroke="${escapeXml(p.stroke)}" stroke-width="${layer.strokeWidth}" stroke-opacity="${p.strokeOpacity.toFixed(2)}" stroke-linecap="${capStyle}" stroke-linejoin="${joinStyle}"`
      : 'stroke="none"';
  const fillAttr = p.fill === 'none' ? 'fill="none"' : `fill="${escapeXml(p.fill)}"`;
  const isDrawing = p.drawProgress < 0.999;
  const drawAttr = isDrawing
    ? `pathLength="1" stroke-dasharray="1" stroke-dashoffset="${(1 - p.drawProgress).toFixed(3)}"`
    : dashPattern
    ? `stroke-dasharray="${dashPattern}"`
    : '';
  const filterId = `sh_${layer.id}`;
  const hasShadow = layer.shadowBlur > 0 && p.shadowOpacity > 0.02;
  const filterDef = hasShadow
    ? `<defs><filter id="${filterId}" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="${layer.shadowOffsetY}" stdDeviation="${(layer.shadowBlur * 0.45).toFixed(1)}" flood-color="${escapeXml(p.shadowColor)}" flood-opacity="${p.shadowOpacity.toFixed(2)}"/></filter></defs>`
    : '';
  const filterAttr = hasShadow ? `filter="url(#${filterId})"` : '';

  let inner = '';
  if (layer.kind === 'rect' || layer.kind === 'rounded-card') {
    inner = `<rect x="${-hw}" y="${-hh}" width="${layer.width}" height="${layer.height}" rx="${Math.min(layer.cornerRadius, hw, hh)}" ${fillAttr} ${strokeAttr} ${drawAttr} />`;
  } else if (layer.kind === 'circle') {
    inner = `<ellipse cx="0" cy="0" rx="${hw}" ry="${hh}" ${fillAttr} ${strokeAttr} ${drawAttr} />`;
  } else if (layer.kind === 'badge') {
    const r = Math.min(layer.cornerRadius, hh);
    inner = `<rect x="${-hw}" y="${-hh}" width="${layer.width}" height="${layer.height}" rx="${r}" ${fillAttr} ${strokeAttr} /><text x="0" y="2" text-anchor="middle" dominant-baseline="middle" fill="#FFFFFF" font-family="${escapeXml(layer.fontFamily || 'Plus Jakarta Sans')}, sans-serif" font-weight="700" font-size="${layer.fontSize || 24}">${escapeXml(layer.text || '')}</text>`;
  } else if (layer.kind === 'text') {
    inner = `<text x="0" y="4" text-anchor="middle" dominant-baseline="middle" ${fillAttr} font-family="${escapeXml(layer.fontFamily || 'Plus Jakarta Sans')}, sans-serif" font-weight="700" font-size="${layer.fontSize || 42}">${escapeXml(layer.text || '')}</text>`;
  } else if (layer.kind === 'imported-svg' && layer.svgContent) {
    inner = `<svg x="${-hw}" y="${-hh}" width="${layer.width}" height="${layer.height}" viewBox="${escapeXml(layer.svgViewBox || `0 0 ${layer.width} ${layer.height}`)}">${layer.svgContent}</svg>`;
  } else if (layer.kind === 'image' && layer.imageUrl) {
    const r = Math.min(layer.cornerRadius, hw, hh);
    const clipId = `iclp_${layer.id}`;
    const clipDef = r > 0 ? `<defs><clipPath id="${clipId}"><rect x="${-hw}" y="${-hh}" width="${layer.width}" height="${layer.height}" rx="${r}" /></clipPath></defs>` : '';
    const frameRect = layer.strokeWidth > 0 && p.strokeOpacity > 0.01 ? `<rect x="${-hw}" y="${-hh}" width="${layer.width}" height="${layer.height}" rx="${r}" fill="none" ${strokeAttr} />` : '';
    inner = `${clipDef}<image href="${escapeXml(layer.imageUrl)}" x="${-hw}" y="${-hh}" width="${layer.width}" height="${layer.height}" preserveAspectRatio="xMidYMid slice"${r > 0 ? ` clip-path="url(#${clipId})"` : ''} />${frameRect}`;
  } else if (layer.pathData) {
    const d = evaluateLayerPath(layer, timeSec, p.morphAmount);
    if (isDrawing && dashPattern) {
      const maskId = `msk_${layer.id}`;
      inner = `<defs><mask id="${maskId}" maskUnits="userSpaceOnUse" x="${-hw - layer.strokeWidth * 2}" y="${-hh - layer.strokeWidth * 2}" width="${layer.width + layer.strokeWidth * 4}" height="${layer.height + layer.strokeWidth * 4}"><g transform="translate(${-hw}, ${-hh})"><path d="${escapeXml(d)}" fill="none" stroke="#FFFFFF" stroke-width="${Math.max(4, layer.strokeWidth + 6)}" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${(1 - p.drawProgress).toFixed(3)}" /></g></mask></defs><g transform="translate(${-hw}, ${-hh})" mask="url(#${maskId})"><path d="${escapeXml(d)}" ${fillAttr} ${strokeAttr} stroke-dasharray="${dashPattern}" /></g>`;
    } else {
      inner = `<g transform="translate(${-hw}, ${-hh})"><path d="${escapeXml(d)}" ${fillAttr} ${strokeAttr} ${drawAttr} /></g>`;
    }
  }

  return `${filterDef}<g transform="${tx}" opacity="${p.opacity.toFixed(3)}" ${filterAttr}>${inner}</g>`;
}

export function buildStaticSvgString(project: VectorProject, timeSec: number, transparent = false): string {
  const bg = buildBackgroundSvg(project, transparent);
  const body = project.layers.map((l) => buildLayerMarkup(l, timeSec)).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${project.width}" height="${project.height}" viewBox="0 0 ${project.width} ${project.height}">\n${bg}\n${body}\n</svg>`;
}

/**
 * Generates an infinite-resolution looping Animated SVG using SMIL keyframes
 * so creators can drop it directly into websites, Notion, docs, or presentations.
 */
export function buildAnimatedSvgString(project: VectorProject, transparent = false): string {
  const dur = Math.max(0.5, project.duration);
  const bg = buildBackgroundSvg(project, transparent);
  const samples = 25;
  const times = Array.from({ length: samples }, (_, i) => (i / (samples - 1)).toFixed(3)).join(';');

  const body = project.layers
    .filter((l) => !l.hidden)
    .map((layer) => {
      const hw = layer.width / 2;
      const hh = layer.height / 2;
      const frames = Array.from({ length: samples }, (_, i) =>
        evaluateLayerProps(layer, (i / (samples - 1)) * dur)
      );
      const tVals = frames.map((f) => `${f.x.toFixed(1)} ${f.y.toFixed(1)}`).join(';');
      const rVals = frames.map((f) => `${f.rotation.toFixed(1)}`).join(';');
      const skVals = frames.map((f) => `${f.skewX.toFixed(1)}`).join(';');
      const hasSkew = frames.some((f) => Math.abs(f.skewX) > 0.05);
      const sVals = frames.map((f) => `${f.scaleX.toFixed(3)} ${f.scaleY.toFixed(3)}`).join(';');
      const oVals = frames.map((f) => `${f.opacity.toFixed(3)}`).join(';');
      const dVals = frames.map((f) => `${(1 - f.drawProgress).toFixed(3)}`).join(';');
      const fillVals = frames.map((f) => (f.fill === 'none' ? 'none' : escapeXml(f.fill))).join(';');
      const fillChanges = new Set(frames.map((f) => f.fill)).size > 1 && frames.every((f) => f.fill !== 'none');
      const first = frames[0];
      const hasShadow = layer.shadowBlur > 0 && frames.some((f) => f.shadowOpacity > 0.02);
      const shadowId = `ash_${layer.id}`;
      const shadowDef = hasShadow
        ? `<defs><filter id="${shadowId}" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="${layer.shadowOffsetY}" stdDeviation="${(layer.shadowBlur * 0.45).toFixed(1)}" flood-color="${escapeXml(first.shadowColor)}" flood-opacity="${first.shadowOpacity.toFixed(2)}"/></filter></defs>`
        : '';
      const fillAttr = first.fill === 'none' ? 'fill="none"' : `fill="${escapeXml(first.fill)}"`;
      const capStyle = getDefaultCap(layer.strokeCap, layer.kind);
      const joinStyle = getDefaultJoin(layer.strokeJoin);
      const dashPattern = getStrokeDashArray(layer.strokeDash, layer.strokeWidth);
      const strokeAttr =
        layer.strokeWidth > 0 && first.strokeOpacity > 0.01
          ? `stroke="${escapeXml(first.stroke)}" stroke-width="${layer.strokeWidth}" stroke-opacity="${first.strokeOpacity.toFixed(2)}" stroke-linecap="${capStyle}" stroke-linejoin="${joinStyle}"`
          : 'stroke="none"';
      const fillAnimTag = fillChanges
        ? `<animate attributeName="fill" values="${fillVals}" keyTimes="${times}" dur="${dur}s" repeatCount="indefinite" />`
        : '';

      let shape = '';
      if (layer.kind === 'rect' || layer.kind === 'rounded-card') {
        const hasDraw = frames.some((f) => f.drawProgress < 0.99);
        const dashAttr = hasDraw
          ? 'pathLength="1" stroke-dasharray="1"'
          : dashPattern
          ? `stroke-dasharray="${dashPattern}"`
          : '';
        shape = `<rect x="${-hw}" y="${-hh}" width="${layer.width}" height="${layer.height}" rx="${Math.min(layer.cornerRadius, hw, hh)}" ${fillAttr} ${strokeAttr} ${dashAttr}>` +
          fillAnimTag +
          (hasDraw ? `<animate attributeName="stroke-dashoffset" values="${dVals}" keyTimes="${times}" dur="${dur}s" repeatCount="indefinite" />` : '') +
          `</rect>`;
      } else if (layer.kind === 'circle') {
        const hasDraw = frames.some((f) => f.drawProgress < 0.99);
        const dashAttr = hasDraw
          ? 'pathLength="1" stroke-dasharray="1"'
          : dashPattern
          ? `stroke-dasharray="${dashPattern}"`
          : '';
        shape = `<ellipse cx="0" cy="0" rx="${hw}" ry="${hh}" ${fillAttr} ${strokeAttr} ${dashAttr}>` +
          fillAnimTag +
          (hasDraw ? `<animate attributeName="stroke-dashoffset" values="${dVals}" keyTimes="${times}" dur="${dur}s" repeatCount="indefinite" />` : '') +
          `</ellipse>`;
      } else if (layer.kind === 'badge') {
        shape = `<rect x="${-hw}" y="${-hh}" width="${layer.width}" height="${layer.height}" rx="${Math.min(layer.cornerRadius, hh)}" ${fillAttr} ${strokeAttr}>${fillAnimTag}</rect><text x="0" y="2" text-anchor="middle" dominant-baseline="middle" fill="#FFFFFF" font-family="${escapeXml(layer.fontFamily || 'Plus Jakarta Sans')}, sans-serif" font-weight="700" font-size="${layer.fontSize || 24}">${escapeXml(layer.text || '')}</text>`;
      } else if (layer.kind === 'text') {
        shape = `<text x="0" y="4" text-anchor="middle" dominant-baseline="middle" ${fillAttr} font-family="${escapeXml(layer.fontFamily || 'Plus Jakarta Sans')}, sans-serif" font-weight="700" font-size="${layer.fontSize || 42}">${escapeXml(layer.text || '')}${fillAnimTag}</text>`;
      } else if (layer.kind === 'imported-svg' && layer.svgContent) {
        shape = `<svg x="${-hw}" y="${-hh}" width="${layer.width}" height="${layer.height}" viewBox="${escapeXml(layer.svgViewBox || `0 0 ${layer.width} ${layer.height}`)}">${layer.svgContent}</svg>`;
      } else if (layer.kind === 'image' && layer.imageUrl) {
        const r = Math.min(layer.cornerRadius, hw, hh);
        const clipId = `aiclp_${layer.id}`;
        const clipDef = r > 0 ? `<defs><clipPath id="${clipId}"><rect x="${-hw}" y="${-hh}" width="${layer.width}" height="${layer.height}" rx="${r}" /></clipPath></defs>` : '';
        const frameRect = layer.strokeWidth > 0 && first.strokeOpacity > 0.01 ? `<rect x="${-hw}" y="${-hh}" width="${layer.width}" height="${layer.height}" rx="${r}" fill="none" ${strokeAttr} />` : '';
        shape = `${clipDef}<image href="${escapeXml(layer.imageUrl)}" x="${-hw}" y="${-hh}" width="${layer.width}" height="${layer.height}" preserveAspectRatio="xMidYMid slice"${r > 0 ? ` clip-path="url(#${clipId})"` : ''} />${frameRect}`;
      } else if (layer.pathData) {
        const hasDraw = frames.some((f) => f.drawProgress < 0.99);
        const hasMorph = Boolean(layer.morphTargetPath) || layer.keyframes.filter((k) => Boolean(k.pathData)).length >= 2;
        const sampledPaths = frames.map((f, i) => evaluateLayerPath(layer, (i / (samples - 1)) * dur, f.morphAmount));
        const pathChanged = hasMorph && new Set(sampledPaths).size > 1;
        const pathVals = pathChanged ? sampledPaths.map(escapeXml).join(';') : '';
        const initialPath = sampledPaths[0] || layer.pathData;
        if (hasDraw && dashPattern) {
          const maskId = `amsk_${layer.id}`;
          shape = `<defs><mask id="${maskId}" maskUnits="userSpaceOnUse" x="${-hw - layer.strokeWidth * 2}" y="${-hh - layer.strokeWidth * 2}" width="${layer.width + layer.strokeWidth * 4}" height="${layer.height + layer.strokeWidth * 4}"><g transform="translate(${-hw}, ${-hh})"><path d="${escapeXml(initialPath)}" fill="none" stroke="#FFFFFF" stroke-width="${Math.max(4, layer.strokeWidth + 6)}" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1"><animate attributeName="stroke-dashoffset" values="${dVals}" keyTimes="${times}" dur="${dur}s" repeatCount="indefinite" />${pathVals ? `<animate attributeName="d" values="${pathVals}" keyTimes="${times}" dur="${dur}s" repeatCount="indefinite" />` : ''}</path></g></mask></defs><g transform="translate(${-hw}, ${-hh})" mask="url(#${maskId})"><path d="${escapeXml(initialPath)}" ${fillAttr} ${strokeAttr} stroke-dasharray="${dashPattern}">${fillAnimTag}${pathVals ? `<animate attributeName="d" values="${pathVals}" keyTimes="${times}" dur="${dur}s" repeatCount="indefinite" />` : ''}</path></g>`;
        } else {
          const dashAttr = hasDraw
            ? 'pathLength="1" stroke-dasharray="1"'
            : dashPattern
            ? `stroke-dasharray="${dashPattern}"`
            : '';
          shape = `<g transform="translate(${-hw}, ${-hh})"><path d="${escapeXml(initialPath)}" ${fillAttr} ${strokeAttr} ${dashAttr}>` +
            fillAnimTag +
            (hasDraw ? `<animate attributeName="stroke-dashoffset" values="${dVals}" keyTimes="${times}" dur="${dur}s" repeatCount="indefinite" />` : '') +
            (pathVals ? `<animate attributeName="d" values="${pathVals}" keyTimes="${times}" dur="${dur}s" repeatCount="indefinite" />` : '') +
            `</path></g>`;
        }
      }

      const skewWrap = hasSkew
        ? `<g><animateTransform attributeName="transform" type="skewX" values="${skVals}" keyTimes="${times}" dur="${dur}s" repeatCount="indefinite" />${shape}</g>`
        : shape;

      return `${shadowDef}<g opacity="${first.opacity.toFixed(3)}"${hasShadow ? ` filter="url(#${shadowId})"` : ''}>
  <animate attributeName="opacity" values="${oVals}" keyTimes="${times}" dur="${dur}s" repeatCount="indefinite" />
  <animateTransform attributeName="transform" type="translate" values="${tVals}" keyTimes="${times}" dur="${dur}s" repeatCount="indefinite" />
  <g>
    <animateTransform attributeName="transform" type="rotate" values="${rVals}" keyTimes="${times}" dur="${dur}s" repeatCount="indefinite" />
    <g>
      <animateTransform attributeName="transform" type="scale" values="${sVals}" keyTimes="${times}" dur="${dur}s" repeatCount="indefinite" />
      ${skewWrap}
    </g>
  </g>
</g>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${project.width}" height="${project.height}" viewBox="0 0 ${project.width} ${project.height}">\n${bg}\n${body}\n</svg>`;
}

export function downloadTextFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function drawSvgStringToCanvas(
  ctx: CanvasRenderingContext2D,
  svgString: string,
  w: number,
  h: number,
  clear: boolean
): Promise<void> {
  return new Promise((resolve) => {
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      if (clear) ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve();
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve();
    };
    img.src = url;
  });
}

export async function exportVectorSnapshotPng(project: VectorProject, timeSec: number, transparent = false) {
  const canvas = document.createElement('canvas');
  canvas.width = project.width;
  canvas.height = project.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const svgStr = buildStaticSvgString(project, timeSec, transparent);
  await drawSvgStringToCanvas(ctx, svgStr, project.width, project.height, true);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.title.toLowerCase().replace(/[^\w-]+/g, '_') || 'vector'}_frame.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 'image/png');
}

export interface VectorExportResult {
  url: string;
  filename: string;
  extension: string;
  sizeBytes: number;
}

export function getSupportedVideoFormats(): { webm: boolean; mp4: boolean } {
  if (typeof MediaRecorder === 'undefined') return { webm: false, mp4: false };
  return {
    webm: MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus') || MediaRecorder.isTypeSupported('video/webm'),
    mp4: MediaRecorder.isTypeSupported('video/mp4;codecs=avc1,mp4a.40.2') || MediaRecorder.isTypeSupported('video/mp4'),
  };
}

export async function exportVectorVideo(
  project: VectorProject,
  audio: SynthesizedAudio,
  preferredFormat: 'webm' | 'mp4',
  onProgress: (p: number) => void,
  signal: AbortSignal
): Promise<VectorExportResult> {
  const perf = PERF_MODE_SETTINGS[project.perfMode];
  const scale = project.perfMode === 'eco' ? 0.75 : 1;
  const W = Math.max(2, Math.round(project.width * scale));
  const H = Math.max(2, Math.round(project.height * scale));
  const fps = perf.fps;
  const transparent = project.exportAlphaWebm || project.bgMode === 'transparent';

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable.');

  const stream = canvas.captureStream(fps);
  let audioCtx: AudioContext | null = null;
  let audioSrc: AudioBufferSourceNode | null = null;

  if (project.includeSfxInExport && !project.masterMuted) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
      const dest = audioCtx.createMediaStreamDestination();
      audioSrc = audioCtx.createBufferSource();
      audioSrc.buffer = toAudioBuffer(audioCtx, audio);
      audioSrc.connect(dest);
      dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
    }
  }

  const candidates =
    preferredFormat === 'mp4'
      ? ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
      : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const mimeType = candidates.find((c) => MediaRecorder.isTypeSupported(c)) || 'video/webm';
  const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: perf.bitrateMbps * 1_000_000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const stopped = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
    recorder.onerror = () => reject(new Error('Recording failed in this browser.'));
  });

  recorder.start(100);
  if (audioSrc && audioCtx) {
    if (audioCtx.state === 'suspended') await audioCtx.resume().catch(() => {});
    audioSrc.start();
  }

  const totalFrames = Math.max(1, Math.round(project.duration * fps));
  const startWall = performance.now();

  for (let i = 0; i <= totalFrames; i++) {
    if (signal.aborted) {
      recorder.stop();
      audioSrc?.stop();
      audioCtx?.close().catch(() => {});
      throw new Error('Export cancelled.');
    }
    const t = Math.min(project.duration, (i / totalFrames) * project.duration);
    const svgStr = buildStaticSvgString(project, t, transparent);
    await drawSvgStringToCanvas(ctx, svgStr, W, H, true);
    onProgress(i / totalFrames);

    // Pace to real time for accurate audio sync
    const targetWall = startWall + t * 1000;
    const waitMs = targetWall - performance.now();
    if (waitMs > 4) {
      await new Promise((r) => window.setTimeout(r, Math.min(waitMs, 45)));
    }
  }

  recorder.stop();
  audioSrc?.stop();
  const blob = await stopped;
  audioCtx?.close().catch(() => {});

  const safeName = (project.title || 'vector-motion').toLowerCase().replace(/[^\w-]+/g, '_');
  return {
    url: URL.createObjectURL(blob),
    filename: `${safeName}.${ext}`,
    extension: ext,
    sizeBytes: blob.size,
  };
}
