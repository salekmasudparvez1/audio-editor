export type PdfImageFormat = 'webp' | 'jpeg' | 'png';

export type PdfCompressionPreset = 'lossless' | 'balanced' | 'compact' | 'target-kb' | 'custom';

export type PdfDpiPreset = 72 | 144 | 216 | 300;

export type PdfColorMode = 'color' | 'grayscale';

export type PdfBgMode = 'white' | 'transparent';

export interface PdfConvertSettings {
  format: PdfImageFormat;
  dpi: PdfDpiPreset;
  compressionPreset: PdfCompressionPreset;
  quality: number; // 0.1 .. 1.0 (for webp / jpeg)
  targetKb: number; // target max KB per page when compressionPreset === 'target-kb'
  colorMode: PdfColorMode;
  bgMode: PdfBgMode;
  maxWidthPx: number; // 0 = no cap
  filenamePrefix: string;
}

export interface PdfPageItem {
  pageNumber: number;
  selected: boolean;
  thumbUrl: string | null;
  thumbWidth: number;
  thumbHeight: number;
  status: 'idle' | 'converting' | 'done' | 'error';
  error?: string;
  converted?: ConvertedPageResult;
}

export interface ConvertedPageResult {
  pageNumber: number;
  blob: Blob;
  url: string;
  filename: string;
  format: PdfImageFormat;
  width: number;
  height: number;
  sizeBytes: number;
  rawPngBytes: number; // lossless reference size for accurate compression savings %
  usedQuality: number;
  renderMs: number;
}

export const FORMAT_META: Record<
  PdfImageFormat,
  { label: string; mime: string; ext: string; supportsAlpha: boolean; supportsQuality: boolean; desc: string }
> = {
  webp: {
    label: 'WebP',
    mime: 'image/webp',
    ext: 'webp',
    supportsAlpha: true,
    supportsQuality: true,
    desc: 'Smallest crisp files for web & sharing',
  },
  jpeg: {
    label: 'JPG',
    mime: 'image/jpeg',
    ext: 'jpg',
    supportsAlpha: false,
    supportsQuality: true,
    desc: 'Universal compatibility & tiny docs',
  },
  png: {
    label: 'PNG',
    mime: 'image/png',
    ext: 'png',
    supportsAlpha: true,
    supportsQuality: false,
    desc: 'Lossless sharp text & transparency',
  },
};

export const DPI_OPTIONS: Array<{ value: PdfDpiPreset; label: string; desc: string }> = [
  { value: 72, label: '72 DPI', desc: 'Fast draft · 1×' },
  { value: 144, label: '144 DPI', desc: 'Crisp HD · 2×' },
  { value: 216, label: '216 DPI', desc: 'High detail · 3×' },
  { value: 300, label: '300 DPI', desc: 'Print sharp · 4.2×' },
];

export const COMPRESSION_PRESETS: Array<{
  id: PdfCompressionPreset;
  label: string;
  quality: number;
  desc: string;
}> = [
  { id: 'balanced', label: 'Balanced', quality: 0.82, desc: 'Great clarity, ~65% smaller' },
  { id: 'compact', label: 'Compact', quality: 0.62, desc: 'Tiny size for chat & email' },
  { id: 'lossless', label: 'Maximum', quality: 0.96, desc: 'Near-original crisp text' },
  { id: 'target-kb', label: 'Target KB', quality: 0.8, desc: 'Auto-fit under a KB limit' },
  { id: 'custom', label: 'Custom', quality: 0.8, desc: 'Fine-tune exact slider' },
];

export const DEFAULT_PDF_SETTINGS: PdfConvertSettings = {
  format: 'webp',
  dpi: 144,
  compressionPreset: 'balanced',
  quality: 0.82,
  targetKb: 250,
  colorMode: 'color',
  bgMode: 'white',
  maxWidthPx: 0,
  filenamePrefix: '',
};
