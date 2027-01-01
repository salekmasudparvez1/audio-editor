import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  FORMAT_META,
  type ConvertedPageResult,
  type PdfConvertSettings,
} from './types.ts';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type LoadedPdfDoc = pdfjsLib.PDFDocumentProxy;

const docDestroyers = new WeakMap<LoadedPdfDoc, () => Promise<void>>();

export async function destroyPdfDoc(doc: LoadedPdfDoc | null | undefined): Promise<void> {
  if (!doc) return;
  const destroyTask = docDestroyers.get(doc);
  docDestroyers.delete(doc);
  try {
    await doc.cleanup();
  } catch {
    // ignore cleanup errors
  }
  if (destroyTask) {
    try {
      await destroyTask();
    } catch {
      // ignore destroy errors
    }
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 100 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function sanitizePrefix(name: string): string {
  return (
    name
      .replace(/\.pdf$/i, '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'document'
  );
}

/**
 * Parses flexible page selection ranges like "1-3, 5, 8-end".
 */
export function parsePageRangeInput(input: string, totalPages: number): number[] {
  const clean = input.trim().toLowerCase();
  if (!clean || clean === 'all') {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const picked = new Set<number>();
  const parts = clean.split(/[,;\s]+/).filter(Boolean);
  for (const part of parts) {
    const dash = part.indexOf('-');
    if (dash > 0) {
      const startRaw = parseInt(part.slice(0, dash), 10);
      const endToken = part.slice(dash + 1);
      const endRaw = endToken === 'end' ? totalPages : parseInt(endToken, 10);
      if (Number.isFinite(startRaw) && Number.isFinite(endRaw)) {
        const s = Math.max(1, Math.min(totalPages, Math.min(startRaw, endRaw)));
        const e = Math.max(1, Math.min(totalPages, Math.max(startRaw, endRaw)));
        for (let p = s; p <= e; p++) picked.add(p);
      }
    } else {
      const n = parseInt(part, 10);
      if (Number.isFinite(n) && n >= 1 && n <= totalPages) picked.add(n);
    }
  }
  return Array.from(picked).sort((a, b) => a - b);
}

export function formatSelectedRanges(pages: number[]): string {
  if (pages.length === 0) return '';
  const sorted = [...pages].sort((a, b) => a - b);
  const ranges: string[] = [];
  let start = sorted[0];
  let end = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === end + 1) {
      end = sorted[i];
    } else {
      ranges.push(start === end ? `${start}` : `${start}-${end}`);
      start = sorted[i];
      end = sorted[i];
    }
  }
  ranges.push(start === end ? `${start}` : `${start}-${end}`);
  return ranges.join(', ');
}

export async function loadPdfFromBytes(data: ArrayBuffer, password?: string): Promise<LoadedPdfDoc> {
  // Always pass a fresh Uint8Array copy so pdf.js worker transfer never detaches caller's buffer.
  const copy = new Uint8Array(data.slice(0));
  const loadingTask = pdfjsLib.getDocument({
    data: copy,
    password: password || undefined,
    useSystemFonts: true,
  });
  try {
    const doc = await loadingTask.promise;
    docDestroyers.set(doc, () => loadingTask.destroy());
    return doc;
  } catch (err) {
    void loadingTask.destroy().catch(() => {});
    throw err;
  }
}

export function isPasswordError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number };
  return e.name === 'PasswordException' || e.code === 1 || e.code === 2;
}

export async function renderPageThumbnail(
  doc: LoadedPdfDoc,
  pageNumber: number,
  maxWidth = 220
): Promise<{ url: string; width: number; height: number }> {
  const page = await doc.getPage(pageNumber);
  const baseVp = page.getViewport({ scale: 1 });
  const scale = Math.min(1.5, Math.max(0.2, maxWidth / Math.max(1, baseVp.width)));
  const vp = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.floor(vp.width));
  canvas.height = Math.max(2, Math.floor(vp.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvas,
    viewport: vp,
    intent: 'display',
  }).promise;

  page.cleanup();

  const blob = await canvasToBlob(canvas, 'image/webp', 0.72);
  const url = URL.createObjectURL(blob);
  return { url, width: canvas.width, height: canvas.height };
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error(`Could not encode ${mime}.`));
      },
      mime,
      quality
    );
  });
}

function applyGrayscaleInPlace(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = Math.round(d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114);
    d[i] = lum;
    d[i + 1] = lum;
    d[i + 2] = lum;
  }
  ctx.putImageData(img, 0, 0);
}

function downscaleCanvas(src: HTMLCanvasElement, scaleFactor: number, fillWhite: boolean): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = Math.max(2, Math.round(src.width * scaleFactor));
  out.height = Math.max(2, Math.round(src.height * scaleFactor));
  const ctx = out.getContext('2d');
  if (!ctx) return src;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (fillWhite) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, out.width, out.height);
  }
  ctx.drawImage(src, 0, 0, out.width, out.height);
  return out;
}

/**
 * Binary-search encoder that hits a user's target KB cap accurately while preserving maximum clarity.
 * If even low quality exceeds targetKb, gracefully steps down canvas dimensions until it fits.
 */
async function compressToTargetKb(
  canvas: HTMLCanvasElement,
  mime: string,
  targetBytes: number,
  fillWhite: boolean
): Promise<{ blob: Blob; quality: number; width: number; height: number }> {
  let workingCanvas = canvas;

  for (let attempt = 0; attempt < 4; attempt++) {
    let low = 0.22;
    let high = 0.96;
    let bestBlob = await canvasToBlob(workingCanvas, mime, high);
    let bestQ = high;

    if (bestBlob.size <= targetBytes) {
      return { blob: bestBlob, quality: bestQ, width: workingCanvas.width, height: workingCanvas.height };
    }

    // Check lower bound first
    const minBlob = await canvasToBlob(workingCanvas, mime, low);
    if (minBlob.size > targetBytes && attempt < 3) {
      // Scale down proportionally using byte ratio sqrt with safety margin
      const ratio = Math.max(0.45, Math.min(0.86, Math.sqrt(targetBytes / minBlob.size) * 0.94));
      workingCanvas = downscaleCanvas(workingCanvas, ratio, fillWhite);
      continue;
    }

    bestBlob = minBlob;
    bestQ = low;

    // 5 binary search iterations converge within ~2% quality accuracy
    for (let i = 0; i < 5; i++) {
      const mid = (low + high) / 2;
      const candidate = await canvasToBlob(workingCanvas, mime, mid);
      if (candidate.size <= targetBytes) {
        bestBlob = candidate;
        bestQ = mid;
        low = mid;
      } else {
        high = mid;
      }
    }

    return {
      blob: bestBlob,
      quality: Number(bestQ.toFixed(2)),
      width: workingCanvas.width,
      height: workingCanvas.height,
    };
  }

  const fallback = await canvasToBlob(workingCanvas, mime, 0.3);
  return { blob: fallback, quality: 0.3, width: workingCanvas.width, height: workingCanvas.height };
}

export async function convertAndCompressPage(
  doc: LoadedPdfDoc,
  pageNumber: number,
  totalPages: number,
  settings: PdfConvertSettings
): Promise<ConvertedPageResult> {
  const startWall = performance.now();
  const page = await doc.getPage(pageNumber);

  const dpiScale = settings.dpi / 72;
  const baseVp = page.getViewport({ scale: 1 });
  let scale = dpiScale;
  if (settings.maxWidthPx > 0 && baseVp.width * scale > settings.maxWidthPx) {
    scale = settings.maxWidthPx / Math.max(1, baseVp.width);
  }
  // Protect mobile/desktop memory from gigantic canvases (> 16M pixels)
  const MAX_PIXELS = 16_000_000;
  const estPixels = baseVp.width * scale * (baseVp.height * scale);
  if (estPixels > MAX_PIXELS) {
    scale *= Math.sqrt(MAX_PIXELS / estPixels);
  }

  const vp = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.floor(vp.width));
  canvas.height = Math.max(2, Math.floor(vp.height));
  const ctx = canvas.getContext('2d', { willReadFrequently: settings.colorMode === 'grayscale' });
  if (!ctx) throw new Error('Could not create canvas context.');

  const meta = FORMAT_META[settings.format];
  const needsWhiteBg = settings.bgMode === 'white' || !meta.supportsAlpha;

  if (needsWhiteBg) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  await page.render({
    canvas,
    viewport: vp,
    intent: 'print',
  }).promise;

  page.cleanup();

  if (settings.colorMode === 'grayscale') {
    applyGrayscaleInPlace(ctx, canvas.width, canvas.height);
  }

  // Encode lossless PNG baseline once for accurate savings comparison & lossless PNG reuse
  let rawPngBytes = 0;
  let rawPngBlob: Blob | null = null;
  if (canvas.width * canvas.height <= 6_500_000) {
    rawPngBlob = await canvasToBlob(canvas, 'image/png');
    rawPngBytes = rawPngBlob.size;
  } else {
    rawPngBytes = Math.round(canvas.width * canvas.height * 0.45);
  }

  let finalBlob: Blob;
  let usedQuality = 1;
  let finalWidth = canvas.width;
  let finalHeight = canvas.height;

  if (settings.format === 'png') {
    if (settings.compressionPreset === 'target-kb' && rawPngBytes > settings.targetKb * 1024) {
      // PNG is lossless; downscale cleanly to approach target KB if requested
      let work = canvas;
      finalBlob = rawPngBlob ?? (await canvasToBlob(work, 'image/png'));
      for (let i = 0; i < 4; i++) {
        const cur = i === 0 && rawPngBlob ? rawPngBlob : await canvasToBlob(work, 'image/png');
        finalBlob = cur;
        finalWidth = work.width;
        finalHeight = work.height;
        if (cur.size <= settings.targetKb * 1024) break;
        const ratio = Math.max(0.5, Math.min(0.85, Math.sqrt((settings.targetKb * 1024) / cur.size) * 0.94));
        work = downscaleCanvas(work, ratio, needsWhiteBg);
      }
    } else {
      finalBlob = rawPngBlob ?? (await canvasToBlob(canvas, 'image/png'));
    }
    usedQuality = 1;
  } else if (settings.compressionPreset === 'target-kb') {
    const res = await compressToTargetKb(
      canvas,
      meta.mime,
      Math.max(10, settings.targetKb) * 1024,
      needsWhiteBg
    );
    finalBlob = res.blob;
    usedQuality = res.quality;
    finalWidth = res.width;
    finalHeight = res.height;
  } else {
    const q =
      settings.compressionPreset === 'lossless'
        ? 0.96
        : settings.compressionPreset === 'balanced'
        ? 0.82
        : settings.compressionPreset === 'compact'
        ? 0.62
        : Math.max(0.1, Math.min(1, settings.quality));
    finalBlob = await canvasToBlob(canvas, meta.mime, q);
    usedQuality = q;
  }

  const padLen = Math.max(2, String(totalPages).length);
  const prefix = sanitizePrefix(settings.filenamePrefix || 'page');
  const filename = `${prefix}-page-${String(pageNumber).padStart(padLen, '0')}.${meta.ext}`;

  return {
    pageNumber,
    blob: finalBlob,
    url: URL.createObjectURL(finalBlob),
    filename,
    format: settings.format,
    width: finalWidth,
    height: finalHeight,
    sizeBytes: finalBlob.size,
    rawPngBytes: Math.max(rawPngBytes, finalBlob.size),
    usedQuality,
    renderMs: Math.round(performance.now() - startWall),
  };
}

export async function buildZipBundle(
  items: ConvertedPageResult[],
  prefix: string,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const zip = new JSZip();
  const folder = zip.folder(sanitizePrefix(prefix || 'converted-pages'));
  const target = folder ?? zip;
  for (const item of items) {
    target.file(item.filename, item.blob);
  }
  return zip.generateAsync(
    { type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } },
    (meta) => onProgress?.(meta.percent / 100)
  );
}

/**
 * Generates a valid, self-contained 3-page sample PDF in pure TypeScript bytes
 * so visitors can try converting & compressing instantly without uploading a file.
 */
export function buildSampleDemoPdfBytes(): ArrayBuffer {
  const pages = [
    {
      title: 'Parvez Studio - Sample Deck',
      sub: 'Page 1 of 3 - Vector Typography & Sharp Layout',
      body: 'This sample PDF was generated right in your browser with zero uploads. Convert it to WebP, JPG, or PNG at up to 300 DPI.',
      accent: '0.97 0.45 0.09',
    },
    {
      title: 'Smart Compression Engine',
      sub: 'Page 2 of 3 - Smaller Files, Crisp Text',
      body: 'Use Balanced for quick sharing, Compact for chat apps, or Target KB mode to binary-search the best quality under a strict size cap.',
      accent: '0.06 0.72 0.51',
    },
    {
      title: 'Batch Export as ZIP',
      sub: 'Page 3 of 3 - Fast & Private Processing',
      body: 'Toggle specific pages or type a custom range like 1-2, 3. Download any single page or bundle the entire set into a clean ZIP archive.',
      accent: '0.94 0.27 0.27',
    },
  ];

  const enc = new TextEncoder();
  const objects: string[] = [];
  const addObj = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = addObj(''); // placeholder 1
  const pagesId = addObj(''); // placeholder 2
  const fontId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  const pageIds: number[] = [];
  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
    const stream = [
      '0.07 0.08 0.11 rg 0 0 612 792 re f',
      `${p.accent} rg 42 680 528 6 re f`,
      '0.12 0.14 0.19 rg 42 260 528 380 re f',
      `${p.accent} RG 1.5 w 42 260 528 380 re S`,
      'BT /F2 28 Tf 1 1 1 rg 56 706 Td (' + esc(p.title) + ') Tj ET',
      `BT /F1 13 Tf ${p.accent} rg 68 594 Td (` + esc(p.sub) + ') Tj ET',
      'BT /F1 14 Tf 0.88 0.90 0.94 rg 68 540 Td (' + esc(p.body.slice(0, 62)) + ') Tj ET',
      'BT /F1 14 Tf 0.88 0.90 0.94 rg 68 518 Td (' + esc(p.body.slice(62)) + ') Tj ET',
      `${p.accent} rg 68 380 120 74 re f`,
      '0.18 0.22 0.30 rg 208 380 140 74 re f',
      '0.22 0.26 0.36 rg 368 380 174 74 re f',
      'BT /F2 14 Tf 1 1 1 rg 86 412 Td (Crisp DPI) Tj ET',
      'BT /F2 14 Tf 1 1 1 rg 228 412 Td (Target KB) Tj ET',
      'BT /F2 14 Tf 1 1 1 rg 394 412 Td (ZIP Export) Tj ET',
      `BT /F1 10 Tf 0.55 0.60 0.68 rg 42 46 Td (Generated locally by Parvez Studio  -  Page ${i + 1} / ${pages.length}) Tj ET`,
    ].join('\n');

    const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return enc.encode(pdf).buffer;
}
