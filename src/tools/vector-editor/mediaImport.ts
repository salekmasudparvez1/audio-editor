import { sanitizeAndParseSvg } from './templates.ts';
import { makeId, type VectorKeyframeProps, type VectorLayer } from './types.ts';

const MAX_IMAGE_EDGE = 1280;

function baseImageProps(cx: number, cy: number): VectorKeyframeProps {
  return {
    x: cx,
    y: cy,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    skewX: 0,
    opacity: 1,
    fill: '#15171C',
    stroke: '#F97316',
    strokeOpacity: 0,
    shadowColor: '#000000',
    shadowOpacity: 0.3,
    drawProgress: 1,
    morphAmount: 0,
  };
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

function readFileAsText(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read file text.'));
    reader.readAsText(file);
  });
}

function optimizeImageElement(
  img: HTMLImageElement,
  mimeHint: string
): { dataUrl: string; naturalW: number; naturalH: number } {
  const nw = Math.max(1, img.naturalWidth || img.width || 400);
  const nh = Math.max(1, img.naturalHeight || img.height || 400);

  const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(nw, nh));
  const outW = Math.max(1, Math.round(nw * scale));
  const outH = Math.max(1, Math.round(nh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: img.src, naturalW: nw, naturalH: nh };
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, outW, outH);

  const isJpeg = /jpe?g/i.test(mimeHint);
  let dataUrl = '';
  if (isJpeg) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.88);
  } else {
    // Preserve full alpha transparency for PNG/WebP/GIF
    const webp = canvas.toDataURL('image/webp', 0.9);
    dataUrl = webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png');
  }
  return { dataUrl, naturalW: outW, naturalH: outH };
}

function fitToStage(naturalW: number, naturalH: number, stageW: number, stageH: number) {
  const maxW = Math.round(stageW * 0.62);
  const maxH = Math.round(stageH * 0.62);
  const scale = Math.min(maxW / Math.max(1, naturalW), maxH / Math.max(1, naturalH), 1.6);
  const width = Math.max(64, Math.round(naturalW * scale));
  const height = Math.max(64, Math.round(naturalH * scale));
  return { width, height };
}

export function buildImageLayer(
  dataUrl: string,
  name: string,
  naturalW: number,
  naturalH: number,
  stageW: number,
  stageH: number,
  duration: number
): VectorLayer {
  const { width, height } = fitToStage(naturalW, naturalH, stageW, stageH);
  const cx = Math.round(stageW / 2);
  const cy = Math.round(stageH / 2);
  const end = Math.max(1.5, duration);
  const base = baseImageProps(cx, cy);

  return {
    id: makeId('img'),
    name: name.slice(0, 28) || 'Image',
    kind: 'image',
    width,
    height,
    strokeWidth: 0,
    cornerRadius: 0,
    shadowBlur: 18,
    shadowOffsetY: 8,
    imageUrl: dataUrl,
    locked: false,
    hidden: false,
    keyframes: [
      { id: makeId('kf'), time: 0, easing: 'fast-out-slow-in', props: { ...base } },
      { id: makeId('kf'), time: Number(end.toFixed(2)), easing: 'ease-in-out', props: { ...base } },
    ],
  };
}

export function isSvgString(text: string): boolean {
  const t = text.trim();
  return /<svg[\s>]/i.test(t) && /<\/svg>/i.test(t);
}

function extractSvgFromHtml(html: string): string | null {
  const m = html.match(/<svg[\s\S]*?<\/svg>/i);
  return m ? m[0] : null;
}

function extractImgSrcFromHtml(html: string): string | null {
  const m = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  return m ? m[1] : null;
}

function isLikelyImageUrl(text: string): boolean {
  const t = text.trim();
  if (/^data:image\/(png|jpe?g|webp|gif|svg\+xml|avif|bmp);base64,/i.test(t)) return true;
  if (/^https?:\/\/\S+\.(png|jpe?g|webp|gif|svg|avif|bmp)(\?[^\s]*)?$/i.test(t)) return true;
  return false;
}

export async function createLayerFromFile(
  file: File,
  stageW: number,
  stageH: number,
  duration: number
): Promise<{ layer: VectorLayer | null; error?: string }> {
  const lowerName = (file.name || '').toLowerCase();
  const mime = (file.type || '').toLowerCase();

  // SVG vector file
  if (lowerName.endsWith('.svg') || mime === 'image/svg+xml') {
    try {
      const text = await readFileAsText(file);
      const { layer, error } = sanitizeAndParseSvg(text, stageW / 2, stageH / 2, duration);
      if (error || !layer) return { layer: null, error: error || 'Could not parse SVG file.' };
      layer.name = file.name.replace(/\.svg$/i, '').slice(0, 28) || 'Imported SVG';
      return { layer };
    } catch {
      return { layer: null, error: 'Could not read SVG file.' };
    }
  }

  // Raster photo / image file
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(lowerName)) {
    try {
      const rawUrl = await readFileAsDataUrl(file);
      const isGif = mime === 'image/gif' || lowerName.endsWith('.gif');
      const img = await loadImageElement(rawUrl);
      const label = file.name ? file.name.replace(/\.[^.]+$/, '') : 'Pasted Image';
      if (isGif && rawUrl.length < 1_800_000) {
        return {
          layer: buildImageLayer(rawUrl, label, img.naturalWidth, img.naturalHeight, stageW, stageH, duration),
        };
      }
      const { dataUrl, naturalW, naturalH } = optimizeImageElement(img, mime);
      return {
        layer: buildImageLayer(dataUrl, label, naturalW, naturalH, stageW, stageH, duration),
      };
    } catch {
      return { layer: null, error: 'Could not decode that image file.' };
    }
  }

  return { layer: null, error: 'Unsupported file. Drop or paste any PNG, JPG, WebP, GIF, or SVG.' };
}

export async function createLayerFromImageUrl(
  url: string,
  name: string,
  stageW: number,
  stageH: number,
  duration: number
): Promise<{ layer: VectorLayer | null; error?: string }> {
  const clean = url.trim();
  if (/\.svg(\?|$)/i.test(clean) || /^data:image\/svg\+xml/i.test(clean)) {
    if (clean.startsWith('data:image/svg+xml')) {
      try {
        const comma = clean.indexOf(',');
        const meta = clean.slice(0, comma);
        const body = clean.slice(comma + 1);
        const decoded = /;base64/i.test(meta) ? atob(body) : decodeURIComponent(body);
        return sanitizeAndParseSvg(decoded, stageW / 2, stageH / 2, duration);
      } catch {
        // fall through to raster image load
      }
    }
  }

  try {
    const img = await loadImageElement(clean);
    if (clean.startsWith('data:image/')) {
      const { dataUrl, naturalW, naturalH } = optimizeImageElement(img, clean.slice(5, 24));
      return { layer: buildImageLayer(dataUrl, name, naturalW, naturalH, stageW, stageH, duration) };
    }
    // For remote HTTPS URLs, try embedding as optimized dataURL; fall back to direct URL if CORS blocks canvas read
    try {
      const { dataUrl, naturalW, naturalH } = optimizeImageElement(img, clean);
      return { layer: buildImageLayer(dataUrl, name, naturalW, naturalH, stageW, stageH, duration) };
    } catch {
      return { layer: buildImageLayer(clean, name, img.naturalWidth, img.naturalHeight, stageW, stageH, duration) };
    }
  } catch {
    return { layer: null, error: 'Could not load image from URL.' };
  }
}

export async function createLayerFromPasteEvent(
  e: ClipboardEvent,
  stageW: number,
  stageH: number,
  duration: number
): Promise<{ layer: VectorLayer | null; handled: boolean; error?: string }> {
  const cd = e.clipboardData;
  if (!cd) return { layer: null, handled: false };

  // 1. Direct clipboard image/SVG files (screenshots, Copy Image, copied files)
  if (cd.items) {
    for (const item of Array.from(cd.items)) {
      if (item.kind === 'file' && (item.type.startsWith('image/') || item.type === 'image/svg+xml')) {
        const file = item.getAsFile();
        if (file) {
          const res = await createLayerFromFile(file, stageW, stageH, duration);
          return { ...res, handled: true };
        }
      }
    }
  }

  if (cd.files && cd.files.length > 0) {
    const first = cd.files[0];
    if (first.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|avif|bmp)$/i.test(first.name)) {
      const res = await createLayerFromFile(first, stageW, stageH, duration);
      return { ...res, handled: true };
    }
  }

  // 2. HTML clipboard (e.g. Copy SVG/Element or Copy Image from web page)
  const html = cd.getData('text/html') || '';
  if (html) {
    const svgSnippet = extractSvgFromHtml(html);
    if (svgSnippet) {
      const res = sanitizeAndParseSvg(svgSnippet, stageW / 2, stageH / 2, duration);
      return { ...res, handled: true };
    }
    const imgSrc = extractImgSrcFromHtml(html);
    if (imgSrc && (imgSrc.startsWith('data:image/') || imgSrc.startsWith('http'))) {
      const res = await createLayerFromImageUrl(imgSrc, 'Pasted Photo', stageW, stageH, duration);
      return { ...res, handled: true };
    }
  }

  // 3. Plain text clipboard (raw <svg>, data URL, or direct image URL)
  const text = (cd.getData('text/plain') || '').trim();
  if (text) {
    if (isSvgString(text)) {
      const svg = extractSvgFromHtml(text) || text;
      const res = sanitizeAndParseSvg(svg, stageW / 2, stageH / 2, duration);
      return { ...res, handled: true };
    }
    if (isLikelyImageUrl(text)) {
      const res = await createLayerFromImageUrl(text, 'Pasted Image', stageW, stageH, duration);
      return { ...res, handled: true };
    }
  }

  return { layer: null, handled: false };
}

/**
 * Reads an image or SVG directly from the system clipboard when clicking a Paste button.
 */
export async function readLayerFromSystemClipboard(
  stageW: number,
  stageH: number,
  duration: number
): Promise<{ layer: VectorLayer | null; error?: string }> {
  if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        if (item.types.includes('image/svg+xml')) {
          const blob = await item.getType('image/svg+xml');
          const text = await readFileAsText(blob);
          const res = sanitizeAndParseSvg(text, stageW / 2, stageH / 2, duration);
          return res;
        }
        const imgType = item.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await item.getType(imgType);
          const ext = imgType.split('/')[1] || 'png';
          const file = new File([blob], `pasted-image.${ext}`, { type: imgType });
          return createLayerFromFile(file, stageW, stageH, duration);
        }
        if (item.types.includes('text/html')) {
          const blob = await item.getType('text/html');
          const html = await readFileAsText(blob);
          const svg = extractSvgFromHtml(html);
          if (svg) return sanitizeAndParseSvg(svg, stageW / 2, stageH / 2, duration);
          const src = extractImgSrcFromHtml(html);
          if (src) return createLayerFromImageUrl(src, 'Pasted Photo', stageW, stageH, duration);
        }
      }
    } catch {
      // fall back to readText
    }
  }

  if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (isSvgString(text)) {
        return sanitizeAndParseSvg(extractSvgFromHtml(text) || text, stageW / 2, stageH / 2, duration);
      }
      if (isLikelyImageUrl(text)) {
        return createLayerFromImageUrl(text, 'Pasted Image', stageW, stageH, duration);
      }
    } catch {
      return { layer: null, error: 'Press Ctrl+V (or Cmd+V) directly on the canvas to paste.' };
    }
  }

  return { layer: null, error: 'No image or SVG found in clipboard. Copy a photo/SVG and press Ctrl+V.' };
}

export async function readOptimizedImageForReplace(
  file: File
): Promise<{ imageUrl: string; aspect: number } | null> {
  try {
    const rawUrl = await readFileAsDataUrl(file);
    const img = await loadImageElement(rawUrl);
    if (file.type === 'image/gif' && rawUrl.length < 1_800_000) {
      return { imageUrl: rawUrl, aspect: img.naturalWidth / Math.max(1, img.naturalHeight) };
    }
    const { dataUrl, naturalW, naturalH } = optimizeImageElement(img, file.type || '');
    return { imageUrl: dataUrl, aspect: naturalW / Math.max(1, naturalH) };
  } catch {
    return null;
  }
}
