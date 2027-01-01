import {
  Archive,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Home,
  Loader2,
  Lock,
  Maximize2,
  RefreshCw,
  SlidersHorizontal,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BRAND } from '../registry.ts';
import {
  buildSampleDemoPdfBytes,
  buildZipBundle,
  convertAndCompressPage,
  destroyPdfDoc,
  formatBytes,
  formatSelectedRanges,
  isPasswordError,
  loadPdfFromBytes,
  parsePageRangeInput,
  renderPageThumbnail,
  sanitizePrefix,
  type LoadedPdfDoc,
} from './pdfEngine.ts';
import {
  COMPRESSION_PRESETS,
  DEFAULT_PDF_SETTINGS,
  DPI_OPTIONS,
  FORMAT_META,
  type PdfConvertSettings,
  type PdfImageFormat,
  type PdfPageItem,
} from './types.ts';

interface PdfConverterToolProps {
  onBackHome: () => void;
  onOpenCodeEditor?: () => void;
  onOpenMotionEditor?: () => void;
  onOpenVectorEditor?: () => void;
}

const WIDTH_CAPS = [
  { value: 0, label: 'Auto' },
  { value: 1080, label: '1080px' },
  { value: 1600, label: '1600px' },
  { value: 2048, label: '2048px' },
  { value: 2560, label: '2560px' },
];

const TARGET_KB_PRESETS = [100, 200, 350, 500, 1000];

export function PdfConverterTool({
  onBackHome,
  onOpenCodeEditor,
  onOpenMotionEditor,
  onOpenVectorEditor,
}: PdfConverterToolProps) {
  const [settings, setSettings] = useState<PdfConvertSettings>(DEFAULT_PDF_SETTINGS);
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [pages, setPages] = useState<PdfPageItem[]>([]);
  const [rangeInput, setRangeInput] = useState('');
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [passwordNeeded, setPasswordNeeded] = useState(false);
  const [passwordValue, setPasswordValue] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [converting, setConverting] = useState(false);
  const [convertProgress, setConvertProgress] = useState(0);
  const [zipping, setZipping] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [inspectedPage, setInspectedPage] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const rawBytesRef = useRef<ArrayBuffer | null>(null);
  const docRef = useRef<LoadedPdfDoc | null>(null);
  const cancelRef = useRef(false);
  const pagesRef = useRef<PdfPageItem[]>([]);
  pagesRef.current = pages;
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const revokeAllUrls = useCallback((items: PdfPageItem[]) => {
    for (const p of items) {
      if (p.thumbUrl) URL.revokeObjectURL(p.thumbUrl);
      if (p.converted?.url) URL.revokeObjectURL(p.converted.url);
    }
  }, []);

  // Cleanup URLs, document, and timers on unmount
  useEffect(() => {
    return () => {
      cancelRef.current = true;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      revokeAllUrls(pagesRef.current);
      void destroyPdfDoc(docRef.current);
    };
  }, [revokeAllUrls]);

  const loadThumbnailsAsync = useCallback(async (doc: LoadedPdfDoc, count: number) => {
    // Load thumbnails in small fast batches so large PDFs feel instant and stay responsive
    const batchSize = 4;
    for (let start = 1; start <= count; start += batchSize) {
      if (docRef.current !== doc) return;
      const batch: number[] = [];
      for (let p = start; p < Math.min(count + 1, start + batchSize); p++) {
        batch.push(p);
      }
      const results = await Promise.allSettled(
        batch.map((num) => renderPageThumbnail(doc, num, 260))
      );
      if (docRef.current !== doc) {
        results.forEach((r) => {
          if (r.status === 'fulfilled') URL.revokeObjectURL(r.value.url);
        });
        return;
      }
      setPages((prev) =>
        prev.map((item) => {
          const idx = batch.indexOf(item.pageNumber);
          if (idx < 0) return item;
          const res = results[idx];
          if (res.status === 'fulfilled') {
            return {
              ...item,
              thumbUrl: res.value.url,
              thumbWidth: res.value.width,
              thumbHeight: res.value.height,
            };
          }
          return item;
        })
      );
    }
  }, []);

  const openPdfBytes = useCallback(
    async (bytes: ArrayBuffer, name: string, size: number, password?: string) => {
      setErrorMsg(null);
      setPasswordError(null);
      setLoadingDoc(true);
      try {
        const doc = await loadPdfFromBytes(bytes, password);
        // Cleanup previous session
        cancelRef.current = true;
        revokeAllUrls(pagesRef.current);
        if (docRef.current) {
          void destroyPdfDoc(docRef.current);
        }
        docRef.current = doc;
        rawBytesRef.current = bytes;

        const total = doc.numPages;
        const initPages: PdfPageItem[] = Array.from({ length: total }, (_, i) => ({
          pageNumber: i + 1,
          selected: true,
          thumbUrl: null,
          thumbWidth: 0,
          thumbHeight: 0,
          status: 'idle',
        }));

        setFileName(name);
        setFileSize(size);
        setPages(initPages);
        setRangeInput(total === 1 ? '1' : `1-${total}`);
        setPasswordNeeded(false);
        setPasswordValue('');
        setConvertProgress(0);
        setInspectedPage(null);
        setSettings((prev) => ({
          ...prev,
          filenamePrefix: sanitizePrefix(name),
        }));

        showToast(`Loaded ${total} ${total === 1 ? 'page' : 'pages'}`);
        void loadThumbnailsAsync(doc, total);
      } catch (err) {
        if (isPasswordError(err)) {
          rawBytesRef.current = bytes;
          setFileName(name);
          setFileSize(size);
          setPasswordNeeded(true);
          if (password) {
            setPasswordError('Incorrect password. Please try again.');
          }
        } else {
          setErrorMsg('Could not open that PDF. Make sure the file is not corrupted.');
        }
      } finally {
        setLoadingDoc(false);
      }
    },
    [loadThumbnailsAsync, revokeAllUrls, showToast]
  );

  const handleFileSelected = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
        setErrorMsg('Please drop or choose a valid .pdf file.');
        return;
      }
      const bytes = await file.arrayBuffer();
      await openPdfBytes(bytes, file.name, file.size);
    },
    [openPdfBytes]
  );

  const handleTrySample = useCallback(async () => {
    const bytes = buildSampleDemoPdfBytes();
    await openPdfBytes(bytes, 'parvez-studio-sample.pdf', bytes.byteLength);
  }, [openPdfBytes]);

  const handleUnlockPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawBytesRef.current || !passwordValue.trim()) return;
    await openPdfBytes(rawBytesRef.current, fileName || 'protected.pdf', fileSize, passwordValue);
  };

  const handleClearDoc = () => {
    cancelRef.current = true;
    revokeAllUrls(pagesRef.current);
    void destroyPdfDoc(docRef.current);
    docRef.current = null;
    rawBytesRef.current = null;
    setPages([]);
    setFileName('');
    setFileSize(0);
    setRangeInput('');
    setConverting(false);
    setConvertProgress(0);
    setErrorMsg(null);
    setPasswordNeeded(false);
    setInspectedPage(null);
  };

  const togglePage = (pageNumber: number) => {
    setPages((prev) => {
      const next = prev.map((p) => (p.pageNumber === pageNumber ? { ...p, selected: !p.selected } : p));
      setRangeInput(formatSelectedRanges(next.filter((p) => p.selected).map((p) => p.pageNumber)));
      return next;
    });
  };

  const handleSelectAll = (select: boolean) => {
    setPages((prev) => {
      const next = prev.map((p) => ({ ...p, selected: select }));
      setRangeInput(select && prev.length > 0 ? (prev.length === 1 ? '1' : `1-${prev.length}`) : '');
      return next;
    });
  };

  const handleApplyRange = (value: string) => {
    setRangeInput(value);
    if (pages.length === 0) return;
    const nums = new Set(parsePageRangeInput(value, pages.length));
    setPages((prev) => prev.map((p) => ({ ...p, selected: nums.has(p.pageNumber) })));
  };

  const handleConvertSelected = async () => {
    const doc = docRef.current;
    if (!doc || converting) return;
    const targets = pages.filter((p) => p.selected);
    if (targets.length === 0) {
      showToast('Select at least one page to convert.');
      return;
    }

    cancelRef.current = false;
    setConverting(true);
    setConvertProgress(0);

    // Clear old converted URLs on selected pages before re-running
    setPages((prev) =>
      prev.map((p) => {
        if (!p.selected) return p;
        if (p.converted?.url) URL.revokeObjectURL(p.converted.url);
        return { ...p, status: 'converting', error: undefined, converted: undefined };
      })
    );

    let doneCount = 0;
    const concurrency = settings.dpi >= 216 ? 2 : 3;
    const queue = [...targets.map((t) => t.pageNumber)];

    const worker = async () => {
      while (queue.length > 0) {
        if (cancelRef.current) return;
        const pageNum = queue.shift()!;
        try {
          const result = await convertAndCompressPage(doc, pageNum, pages.length, settings);
          if (cancelRef.current) {
            URL.revokeObjectURL(result.url);
            return;
          }
          setPages((prev) =>
            prev.map((p) => (p.pageNumber === pageNum ? { ...p, status: 'done', converted: result } : p))
          );
        } catch (err) {
          setPages((prev) =>
            prev.map((p) =>
              p.pageNumber === pageNum
                ? { ...p, status: 'error', error: err instanceof Error ? err.message : 'Render failed' }
                : p
            )
          );
        } finally {
          doneCount++;
          setConvertProgress(doneCount / targets.length);
        }
      }
    };

    await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, () => worker()));
    setConverting(false);

    if (cancelRef.current) {
      setPages((prev) =>
        prev.map((p) => (p.status === 'converting' ? { ...p, status: 'idle' } : p))
      );
      showToast('Conversion cancelled.');
    } else {
      showToast(`Converted ${doneCount} ${doneCount === 1 ? 'page' : 'pages'}!`);
    }
  };

  const handleDownloadSingle = (item: PdfPageItem) => {
    if (!item.converted) return;
    const a = document.createElement('a');
    a.href = item.converted.url;
    a.download = item.converted.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const convertedItems = useMemo(
    () => pages.filter((p) => p.converted).map((p) => p.converted!),
    [pages]
  );

  const selectedCount = useMemo(() => pages.filter((p) => p.selected).length, [pages]);

  const stats = useMemo(() => {
    const raw = convertedItems.reduce((sum, c) => sum + c.rawPngBytes, 0);
    const out = convertedItems.reduce((sum, c) => sum + c.sizeBytes, 0);
    const savedPct = raw > 0 ? Math.max(0, Math.round(((raw - out) / raw) * 100)) : 0;
    const avgMs = convertedItems.length > 0
      ? Math.round(convertedItems.reduce((s, c) => s + c.renderMs, 0) / convertedItems.length)
      : 0;
    return { raw, out, savedPct, avgMs };
  }, [convertedItems]);

  const handleDownloadZip = async () => {
    if (convertedItems.length === 0 || zipping) return;
    setZipping(true);
    try {
      const zipBlob = await buildZipBundle(convertedItems, settings.filenamePrefix || fileName);
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${sanitizePrefix(settings.filenamePrefix || fileName)}-images.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast(`Downloaded ZIP (${formatBytes(zipBlob.size)})`);
    } catch {
      showToast('Failed to create ZIP file.');
    } finally {
      setZipping(false);
    }
  };

  const inspectedItem = inspectedPage !== null ? pages.find((p) => p.pageNumber === inspectedPage) ?? null : null;
  const formatMeta = FORMAT_META[settings.format];

  const renderSettingsPanel = () => (
    <div className="space-y-5 text-xs text-[#E6E9EF]">
      {/* Output Format */}
      <div className="space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">Output Format</div>
        <div className="grid grid-cols-3 gap-1.5">
          {(['webp', 'jpeg', 'png'] as PdfImageFormat[]).map((fmt) => {
            const active = settings.format === fmt;
            return (
              <button
                key={fmt}
                type="button"
                onClick={() => setSettings((s) => ({ ...s, format: fmt }))}
                className={`py-2 px-2 rounded-lg border text-center cursor-pointer transition-colors ${
                  active
                    ? 'bg-orange-500/15 border-orange-500/60 text-orange-200 font-semibold'
                    : 'bg-[#171A22] border-[#262B38] text-[#B8C0CE] hover:bg-[#1E2330]'
                }`}
              >
                {FORMAT_META[fmt].label}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-[#8B95A7]">{formatMeta.desc}</p>
      </div>

      {/* Resolution / DPI */}
      <div className="pt-4 border-t border-[#232732] space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">Resolution &amp; Sharpness</div>
        <div className="grid grid-cols-2 gap-1.5">
          {DPI_OPTIONS.map((opt) => {
            const active = settings.dpi === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSettings((s) => ({ ...s, dpi: opt.value }))}
                className={`p-2 rounded-lg border text-left cursor-pointer transition-colors ${
                  active
                    ? 'bg-orange-500/15 border-orange-500/60 text-orange-200'
                    : 'bg-[#171A22] border-[#262B38] text-[#B8C0CE] hover:bg-[#1E2330]'
                }`}
              >
                <div className="font-mono font-semibold text-[11px]">{opt.label}</div>
                <div className="text-[10px] text-[#8B95A7] mt-0.5">{opt.desc}</div>
              </button>
            );
          })}
        </div>
        <div className="pt-1 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] text-[#9CA3B0]">
            <span>Max width cap</span>
            <span className="font-mono text-[#ECEEF2]">{settings.maxWidthPx === 0 ? 'No limit' : `${settings.maxWidthPx}px`}</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {WIDTH_CAPS.map((w) => (
              <button
                key={w.value}
                type="button"
                onClick={() => setSettings((s) => ({ ...s, maxWidthPx: w.value }))}
                className={`px-2 py-1 rounded border text-[10px] font-mono cursor-pointer ${
                  settings.maxWidthPx === w.value
                    ? 'bg-orange-500/15 border-orange-500/50 text-orange-200'
                    : 'bg-[#171A22] border-[#262B38] text-[#9CA3B0] hover:text-white'
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Compression System */}
      <div className="pt-4 border-t border-[#232732] space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">Compression</span>
          {settings.format === 'png' && settings.compressionPreset !== 'target-kb' ? (
            <span className="text-[10px] text-emerald-300 font-mono">Lossless</span>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {COMPRESSION_PRESETS.map((preset) => {
            const active = settings.compressionPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  setSettings((s) => ({
                    ...s,
                    compressionPreset: preset.id,
                    quality: preset.id === 'custom' ? s.quality : preset.quality,
                  }))
                }
                className={`p-2 rounded-lg border text-left cursor-pointer transition-colors ${
                  active
                    ? 'bg-orange-500/15 border-orange-500/60 text-orange-200'
                    : 'bg-[#171A22] border-[#262B38] text-[#B8C0CE] hover:bg-[#1E2330]'
                } ${preset.id === 'custom' ? 'col-span-2' : ''}`}
              >
                <div className="font-semibold text-[11px]">{preset.label}</div>
                <div className="text-[10px] text-[#8B95A7] mt-0.5">{preset.desc}</div>
              </button>
            );
          })}
        </div>

        {settings.compressionPreset === 'target-kb' ? (
          <div className="p-2.5 rounded-lg bg-[#171A22] border border-[#262B38] space-y-2">
            <label className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-[#C8CFD9]">Max size per page</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={20}
                  max={5000}
                  value={settings.targetKb}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      targetKb: Math.max(20, Math.min(5000, Number(e.target.value) || 250)),
                    }))
                  }
                  className="w-18 px-2 py-1 rounded bg-[#0E0F12] border border-[#2C3140] font-mono text-[11px] text-right"
                />
                <span className="font-mono text-[10px] text-[#8B95A7]">KB</span>
              </div>
            </label>
            <div className="flex flex-wrap gap-1">
              {TARGET_KB_PRESETS.map((kb) => (
                <button
                  key={kb}
                  type="button"
                  onClick={() => setSettings((s) => ({ ...s, targetKb: kb }))}
                  className={`px-2 py-1 rounded border text-[10px] font-mono cursor-pointer ${
                    settings.targetKb === kb
                      ? 'bg-orange-500/20 border-orange-500/50 text-orange-200'
                      : 'bg-[#101217] border-[#262B38] text-[#9CA3B0] hover:text-white'
                  }`}
                >
                  {kb >= 1000 ? '1 MB' : `${kb} KB`}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-[#7D8594] leading-snug">
              Binary-searches quality (and gently scales dimensions only if needed) to stay under {settings.targetKb} KB.
            </p>
          </div>
        ) : formatMeta.supportsQuality && settings.compressionPreset === 'custom' ? (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#C8CFD9]">Quality</span>
              <span className="font-mono text-orange-300">{Math.round(settings.quality * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.02}
              value={settings.quality}
              onChange={(e) => setSettings((s) => ({ ...s, quality: Number(e.target.value) }))}
              className="studio-range w-full"
            />
          </div>
        ) : null}
      </div>

      {/* Color & Background */}
      <div className="pt-4 border-t border-[#232732] space-y-2.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">Color &amp; Background</div>
        <div className="grid grid-cols-2 gap-1.5">
          {(['color', 'grayscale'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setSettings((s) => ({ ...s, colorMode: mode }))}
              className={`py-1.5 rounded-lg border text-[11px] capitalize cursor-pointer ${
                settings.colorMode === mode
                  ? 'bg-orange-500/15 border-orange-500/60 text-orange-200 font-medium'
                  : 'bg-[#171A22] border-[#262B38] text-[#B8C0CE]'
              }`}
            >
              {mode === 'grayscale' ? 'Grayscale (smaller)' : 'Full Color'}
            </button>
          ))}
        </div>
        {formatMeta.supportsAlpha ? (
          <div className="grid grid-cols-2 gap-1.5">
            {(['white', 'transparent'] as const).map((bg) => (
              <button
                key={bg}
                type="button"
                onClick={() => setSettings((s) => ({ ...s, bgMode: bg }))}
                className={`py-1.5 rounded-lg border text-[11px] capitalize cursor-pointer ${
                  settings.bgMode === bg
                    ? 'bg-orange-500/15 border-orange-500/60 text-orange-200 font-medium'
                    : 'bg-[#171A22] border-[#262B38] text-[#B8C0CE]'
                }`}
              >
                {bg} BG
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Prefix */}
      <div className="pt-4 border-t border-[#232732] space-y-1.5">
        <label className="block space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8B95A7]">Filename Prefix</span>
          <input
            type="text"
            value={settings.filenamePrefix}
            onChange={(e) => setSettings((s) => ({ ...s, filenamePrefix: e.target.value }))}
            placeholder="document"
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#0E0F12] border border-[#262B38] font-mono text-[11px]"
          />
        </label>
      </div>

      {/* Primary Convert / Download Actions */}
      <div className="pt-4 border-t border-[#232732] space-y-2">
        {converting ? (
          <div className="p-3 rounded-lg bg-[#171A22] border border-orange-500/40 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-orange-200 font-medium inline-flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Converting…
              </span>
              <span className="font-mono text-white tabular-nums">{Math.round(convertProgress * 100)}%</span>
            </div>
            <div className="h-2 rounded-full bg-[#0E0F12] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-red-500 to-orange-500 transition-all"
                style={{ width: `${Math.round(convertProgress * 100)}%` }}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                cancelRef.current = true;
              }}
              className="w-full py-1.5 rounded bg-[#232732] hover:bg-[#2F3443] text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" />
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={pages.length === 0 || selectedCount === 0}
            onClick={handleConvertSelected}
            className="w-full py-2.5 rounded-lg bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Convert {selectedCount} {selectedCount === 1 ? 'Page' : 'Pages'}
          </button>
        )}

        {convertedItems.length > 0 ? (
          <button
            type="button"
            disabled={zipping}
            onClick={handleDownloadZip}
            className="w-full py-2.5 rounded-lg bg-[#1E2330] hover:bg-[#282F40] border border-[#32394B] text-[#F1F3F7] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {zipping ? <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-400" /> : <Archive className="w-3.5 h-3.5 text-orange-400" />}
            Download ZIP ({convertedItems.length} · {formatBytes(stats.out)})
          </button>
        ) : null}
      </div>
    </div>
  );

  return (
    <div
      className="h-[100dvh] w-full flex flex-col bg-[#0E0F12] text-[#ECEEF2] overflow-hidden"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) void handleFileSelected(f);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          void handleFileSelected(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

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
          <img
            src={BRAND.logoPath}
            alt={BRAND.name}
            referrerPolicy="no-referrer"
            className="w-7 h-7 rounded-lg object-contain shrink-0 hidden sm:block"
          />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">
              {fileName || 'PDF to Image Converter'}
            </div>
            <div className="hidden sm:block text-[10px] text-[#8B95A7] font-mono -mt-0.5">
              04 · Fast Local Conversion &amp; Compression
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
          {onOpenVectorEditor ? (
            <button
              type="button"
              onClick={onOpenVectorEditor}
              className="px-2.5 py-1 rounded text-[11px] text-[#9CA3B0] hover:text-white hover:bg-[#232732] cursor-pointer"
            >
              Vector
            </button>
          ) : null}
          <span className="px-2.5 py-1 rounded text-[11px] bg-orange-500/20 text-orange-200 font-medium">
            PDF Tool
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {pages.length > 0 ? (
            <>
              <button
                type="button"
                onClick={handleClearDoc}
                title="Close PDF"
                className="w-8 h-8 rounded-lg bg-[#1A1D26] hover:bg-rose-500/20 border border-[#282D3B] flex items-center justify-center text-[#9CA3B0] hover:text-rose-300 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={convertedItems.length === 0 || zipping}
                onClick={handleDownloadZip}
                className="h-8 px-3 rounded-lg bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">ZIP</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-8 px-3 rounded-lg bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Choose PDF</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Stage / Empty Dropzone */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-[radial-gradient(circle_at_top,#1A1D27_0%,#0E0F12_62%)]">
          {pages.length === 0 ? (
            <div className="flex-1 flex items-center justify-center p-4 sm:p-8 overflow-y-auto">
              <div
                className={`w-full max-w-xl rounded-2xl border-2 border-dashed p-7 sm:p-10 text-center space-y-5 transition-colors ${
                  dragOver
                    ? 'border-orange-500 bg-orange-500/10'
                    : 'border-[#2B303E] bg-[#13161C]/90'
                }`}
              >
                <div className="w-14 h-14 mx-auto rounded-2xl bg-[#1B1F29] border border-[#2B303E] flex items-center justify-center text-orange-400">
                  {loadingDoc ? (
                    <Loader2 className="w-7 h-7 animate-spin" />
                  ) : (
                    <FileText className="w-7 h-7" />
                  )}
                </div>

                <div className="space-y-2">
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                    Drop your PDF to convert &amp; compress
                  </h1>
                  <p className="text-sm text-[#9CA3B0] max-w-md mx-auto leading-relaxed">
                    Fast, sharp rendering directly in your browser using Mozilla PDF.js. Convert pages to <span className="text-[#ECEEF2] font-medium">WebP, JPG, or PNG</span> at up to <span className="text-[#ECEEF2] font-medium">300 DPI</span> — nothing is ever uploaded.
                  </p>
                </div>

                {errorMsg ? (
                  <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                    {errorMsg}
                  </p>
                ) : null}

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={loadingDoc}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[44px] px-6 rounded-lg bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    Choose PDF File
                  </button>
                  <button
                    type="button"
                    disabled={loadingDoc}
                    onClick={() => void handleTrySample()}
                    className="min-h-[44px] px-5 rounded-lg bg-[#1B1F29] hover:bg-[#252A38] border border-[#2D3342] text-sm font-medium text-[#E6E9EF] inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    Try 3-Page Sample
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-[#7D8594] pt-2 border-t border-[#1F232E]">
                  <span>WebP · JPG · PNG</span>
                  <span aria-hidden="true">·</span>
                  <span>Smart Target KB</span>
                  <span aria-hidden="true">·</span>
                  <span>Password PDFs</span>
                  <span aria-hidden="true">·</span>
                  <span>Batch ZIP</span>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Selection & Summary Toolbar */}
              <div className="shrink-0 px-3 sm:px-5 py-2.5 border-b border-[#222631] bg-[#12151C]/90 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[#9CA3B0] tabular-nums">
                    {selectedCount}/{pages.length} selected
                  </span>
                  <span className="text-[#4F5666]" aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => handleSelectAll(true)}
                    className="text-orange-300 hover:text-orange-200 cursor-pointer"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectAll(false)}
                    className="text-[#9CA3B0] hover:text-white cursor-pointer"
                  >
                    None
                  </button>
                  <input
                    type="text"
                    value={rangeInput}
                    onChange={(e) => handleApplyRange(e.target.value)}
                    placeholder="e.g. 1-3, 5"
                    aria-label="Page range selection"
                    className="w-28 sm:w-32 px-2 py-1 rounded bg-[#0E0F12] border border-[#282D3B] font-mono text-[11px] text-[#ECEEF2]"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1B1F29] hover:bg-[#252B39] border border-[#2A303F] text-[11px] text-[#CFD4DF] cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    Replace PDF
                  </button>
                </div>

                <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums">
                  {convertedItems.length > 0 ? (
                    <>
                      <span className="text-[#9CA3B0]">
                        {formatBytes(stats.raw)} → <span className="text-white font-semibold">{formatBytes(stats.out)}</span>
                      </span>
                      <span className="text-emerald-300 font-semibold">
                        −{stats.savedPct}% saved
                      </span>
                      <span className="hidden md:inline text-[#7D8594]">
                        {stats.avgMs} ms/pg
                      </span>
                    </>
                  ) : (
                    <span className="text-[#7D8594]">{formatBytes(fileSize)} source PDF</span>
                  )}
                </div>
              </div>

              {/* Pages Thumbnail Grid */}
              <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-3 sm:p-5">
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                  {pages.map((item) => {
                    const conv = item.converted;
                    const savedPct = conv && conv.rawPngBytes > 0
                      ? Math.max(0, Math.round(((conv.rawPngBytes - conv.sizeBytes) / conv.rawPngBytes) * 100))
                      : 0;
                    return (
                      <div
                        key={item.pageNumber}
                        className={`group rounded-xl bg-[#151820] border overflow-hidden flex flex-col transition-colors ${
                          item.selected
                            ? 'border-orange-500/60'
                            : 'border-[#232732] opacity-75 hover:opacity-100'
                        }`}
                      >
                        {/* Preview image */}
                        <button
                          type="button"
                          onClick={() => (conv ? setInspectedPage(item.pageNumber) : togglePage(item.pageNumber))}
                          className="relative aspect-[3/4] w-full bg-[#0D0F14] flex items-center justify-center overflow-hidden cursor-pointer"
                        >
                          {conv ? (
                            <img
                              src={conv.url}
                              alt={`Page ${item.pageNumber}`}
                              className="w-full h-full object-contain"
                            />
                          ) : item.thumbUrl ? (
                            <img
                              src={item.thumbUrl}
                              alt={`Page ${item.pageNumber} preview`}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <Loader2 className="w-5 h-5 animate-spin text-[#5C6475]" />
                          )}

                          {/* Select toggle corner */}
                          <span
                            role="checkbox"
                            aria-checked={item.selected}
                            onClick={(e) => {
                              e.stopPropagation();
                              togglePage(item.pageNumber);
                            }}
                            className={`absolute top-2 left-2 w-6 h-6 rounded-md border flex items-center justify-center transition-colors ${
                              item.selected
                                ? 'bg-orange-500 border-orange-400 text-white'
                                : 'bg-black/60 border-white/30 text-transparent hover:border-white'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </span>

                          {conv ? (
                            <span
                              title="Inspect full size"
                              className="absolute top-2 right-2 w-6 h-6 rounded-md bg-black/65 text-white/85 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                            >
                              <Maximize2 className="w-3 h-3" />
                            </span>
                          ) : null}

                          {item.status === 'converting' ? (
                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                              <Loader2 className="w-6 h-6 animate-spin text-orange-400" />
                            </div>
                          ) : null}
                        </button>

                        {/* Metadata & Download */}
                        <div className="p-2.5 space-y-1.5 text-[11px] bg-[#151820] border-t border-[#20242E]">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-[#D6DCE6] font-medium">Page {item.pageNumber}</span>
                            {conv ? (
                              <span className="font-mono text-[10px] text-emerald-300 tabular-nums">
                                −{savedPct}%
                              </span>
                            ) : item.status === 'error' ? (
                              <span className="text-[10px] text-rose-400">Error</span>
                            ) : (
                              <span className="text-[10px] text-[#7D8594]">Ready</span>
                            )}
                          </div>
                          {conv ? (
                            <div className="flex items-center justify-between gap-1.5 pt-0.5">
                              <span className="font-mono text-[10px] text-[#9CA3B0] tabular-nums truncate">
                                {formatBytes(conv.sizeBytes)} · {conv.width}×{conv.height}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDownloadSingle(item)}
                                title={`Download page ${item.pageNumber}`}
                                className="w-6 h-6 shrink-0 rounded bg-[#212633] hover:bg-orange-500 text-[#D6DCE6] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <Download className="w-3 h-3" />
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Desktop Right Settings Sidebar */}
        <aside className="hidden lg:flex flex-col w-80 xl:w-[340px] shrink-0 bg-[#12141A] border-l border-[#232732] min-h-0">
          <div className="px-4 py-3 border-b border-[#232732] flex items-center gap-2 text-xs font-semibold text-white">
            <SlidersHorizontal className="w-3.5 h-3.5 text-orange-400" />
            Conversion &amp; Compression
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-4">
            {renderSettingsPanel()}
          </div>
        </aside>
      </div>

      {/* Mobile Collapsible Bottom Settings Sheet */}
      {pages.length > 0 ? (
        <div className="lg:hidden shrink-0 bg-[#12141A] border-t border-[#232732] pb-safe">
          <button
            type="button"
            onClick={() => setMobileSheetOpen((v) => !v)}
            className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-[#ECEEF2] cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <SlidersHorizontal className="w-3.5 h-3.5 text-orange-400" />
              {formatMeta.label} · {settings.dpi} DPI · {settings.compressionPreset}
            </span>
            {mobileSheetOpen ? <ChevronDown className="w-4 h-4 text-[#9CA3B0]" /> : <ChevronUp className="w-4 h-4 text-[#9CA3B0]" />}
          </button>
          {mobileSheetOpen ? (
            <div className="max-h-[46dvh] overflow-y-auto studio-scroll px-4 pb-4 pt-1 border-t border-[#1E222D]">
              {renderSettingsPanel()}
            </div>
          ) : (
            <div className="px-4 pb-2 flex gap-2">
              <button
                type="button"
                disabled={converting || selectedCount === 0}
                onClick={handleConvertSelected}
                className="flex-1 h-10 rounded-lg bg-gradient-to-r from-red-500 to-orange-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {converting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {Math.round(convertProgress * 100)}%
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" />
                    Convert {selectedCount} {selectedCount === 1 ? 'Page' : 'Pages'}
                  </>
                )}
              </button>
              {convertedItems.length > 0 ? (
                <button
                  type="button"
                  onClick={handleDownloadZip}
                  className="px-4 h-10 rounded-lg bg-[#1E2330] border border-[#32394B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5 text-orange-400" />
                  ZIP
                </button>
              ) : null}
            </div>
          )}
        </div>
      ) : null}

      {/* Password Protected PDF Modal */}
      {passwordNeeded ? (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleUnlockPassword}
            className="w-full max-w-sm rounded-xl bg-[#15171C] border border-[#2A2F3D] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-2.5">
              <Lock className="w-5 h-5 text-orange-400" />
              <h2 className="text-sm font-semibold text-white">Password-Protected PDF</h2>
            </div>
            <p className="text-xs text-[#9CA3B0]">
              Enter the password for <span className="font-mono text-[#ECEEF2]">{fileName}</span>. It is unlocked locally in your browser.
            </p>
            <input
              type="password"
              autoFocus
              value={passwordValue}
              onChange={(e) => setPasswordValue(e.target.value)}
              placeholder="Enter PDF password"
              className="w-full px-3 py-2 rounded-lg bg-[#0E0F12] border border-[#2C3140] text-sm text-white"
            />
            {passwordError ? <p className="text-xs text-rose-400">{passwordError}</p> : null}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handleClearDoc}
                className="px-3 py-2 rounded-lg bg-[#1E2330] text-xs text-[#C8CFD9] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-red-500 to-orange-500 text-white text-xs font-semibold cursor-pointer"
              >
                Unlock PDF
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Fullscreen Converted Page Inspector */}
      {inspectedItem && inspectedItem.converted ? (
        <div
          className="fixed inset-0 z-50 bg-black/82 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setInspectedPage(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[92dvh] rounded-xl bg-[#15171C] border border-[#2A2F3D] overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#232732] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">
                  {inspectedItem.converted.filename}
                </div>
                <div className="text-[11px] font-mono text-[#9CA3B0] tabular-nums">
                  {inspectedItem.converted.width}×{inspectedItem.converted.height}px ·{' '}
                  {formatBytes(inspectedItem.converted.sizeBytes)} (from {formatBytes(inspectedItem.converted.rawPngBytes)}) ·{' '}
                  Q{Math.round(inspectedItem.converted.usedQuality * 100)}% · {inspectedItem.converted.renderMs}ms
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownloadSingle(inspectedItem)}
                  className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-red-500 to-orange-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => setInspectedPage(null)}
                  className="p-1.5 rounded-lg hover:bg-[#232732] text-[#9CA3B0] hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 overflow-auto p-4 bg-[#0B0D11] flex items-center justify-center">
              <img
                src={inspectedItem.converted.url}
                alt={`Converted page ${inspectedItem.pageNumber}`}
                className="max-w-full max-h-[75dvh] object-contain rounded shadow-lg"
              />
            </div>
          </div>
        </div>
      ) : null}

      {/* Drag overlay when PDF is already loaded */}
      {dragOver && pages.length > 0 ? (
        <div className="fixed inset-4 z-40 rounded-2xl border-2 border-dashed border-orange-500 bg-black/65 backdrop-blur-sm flex items-center justify-center pointer-events-none">
          <span className="text-sm font-semibold text-orange-200">Drop PDF to replace current document</span>
        </div>
      ) : null}

      {/* Toast */}
      {toast ? (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-lg bg-[#1A1D26]/95 border border-orange-500/40 text-xs text-white shadow-xl pointer-events-none">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
