import { CODE_THEMES, tokenizeLine, type SyntaxToken } from './syntax.ts';
import type { AnimationTimeline } from './timeline.ts';
import { FONT_OPTIONS, type BackdropStyle, type EasingStyle, type StudioConfig } from './types.ts';

export interface RenderOptions {
  drawSafeZones?: boolean;
  scale?: number; // 0.5, 0.75, 1.0
}

function applyEasing(t: number, easing: EasingStyle): number {
  const x = Math.max(0, Math.min(1, t));
  if (easing === 'linear') return x;
  if (easing === 'ease-out') return 1 - Math.pow(1 - x, 3);
  // Smooth spring-like overshoot settling cleanly at 1
  const c4 = (2 * Math.PI) / 3.4;
  return x === 0 ? 0 : x === 1 ? 1 : Math.pow(2, -9 * x) * Math.sin((x * 8 - 0.75) * c4) + 1;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  style: BackdropStyle
) {
  if (style === 'obsidian-solid') {
    ctx.fillStyle = '#0A0D12';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  if (style === 'paper-light') {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#EEF2F6');
    grad.addColorStop(1, '#DCE3EC');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  if (style === 'slate-gradient') {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(0.52, '#131B2E');
    grad.addColorStop(1, '#090E1A');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const glow = ctx.createRadialGradient(
      width * 0.25,
      height * 0.18,
      0,
      width * 0.25,
      height * 0.18,
      Math.max(width, height) * 0.65
    );
    glow.addColorStop(0, 'rgba(14, 165, 233, 0.20)');
    glow.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  if (style === 'midnight-mesh') {
    ctx.fillStyle = '#080B12';
    ctx.fillRect(0, 0, width, height);

    const g1 = ctx.createRadialGradient(width * 0.15, height * 0.2, 0, width * 0.15, height * 0.2, width * 0.8);
    g1.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    g1.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, width, height);

    const g2 = ctx.createRadialGradient(width * 0.85, height * 0.82, 0, width * 0.85, height * 0.82, width * 0.85);
    g2.addColorStop(0, 'rgba(99, 102, 241, 0.24)');
    g2.addColorStop(1, 'rgba(99, 102, 241, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  if (style === 'aurora-subtle') {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#07111A');
    grad.addColorStop(0.6, '#0C1A24');
    grad.addColorStop(1, '#091018');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const band = ctx.createRadialGradient(width * 0.5, height * 0.35, 0, width * 0.5, height * 0.35, Math.max(width, height) * 0.55);
    band.addColorStop(0, 'rgba(16, 185, 129, 0.16)');
    band.addColorStop(0.5, 'rgba(14, 165, 233, 0.12)');
    band.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  // blueprint-grid
  ctx.fillStyle = '#0D131F';
  ctx.fillRect(0, 0, width, height);
  const step = Math.round(Math.min(width, height) / 18);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= width; x += step) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = 0; y <= height; y += step) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();
}

function getFontCss(config: StudioConfig): string {
  const opt = FONT_OPTIONS.find((f) => f.id === config.fontFamily) ?? FONT_OPTIONS[0];
  return `${config.fontWeight} ${config.fontSize}px ${opt.cssFamily}`;
}

export class CodeCanvasRenderer {
  private backdropCanvas: HTMLCanvasElement | null = null;
  private backdropKey = '';
  private tokenCacheKey = '';
  private tokenCache: SyntaxToken[][] = [];
  private smoothedScrollY = 0;
  public lastFrameMs = 0;

  private getBackdrop(width: number, height: number, style: BackdropStyle, useCache: boolean): HTMLCanvasElement | null {
    if (!useCache) return null;
    const key = `${width}x${height}:${style}`;
    if (this.backdropCanvas && this.backdropKey === key) {
      return this.backdropCanvas;
    }
    const off = document.createElement('canvas');
    off.width = width;
    off.height = height;
    const offCtx = off.getContext('2d');
    if (offCtx) {
      drawBackdrop(offCtx, width, height, style);
    }
    this.backdropCanvas = off;
    this.backdropKey = key;
    return off;
  }

  private getTokens(config: StudioConfig, timeline: AnimationTimeline): SyntaxToken[][] {
    const expandedLines = timeline.lines.map((l) => l.text.replace(/\t/g, ' '.repeat(config.tabSize)));
    if (!config.cacheTokens) {
      return expandedLines.map((line) => tokenizeLine(line, config.language));
    }
    const key = `${config.language}:${config.tabSize}:${config.code}`;
    if (this.tokenCacheKey === key && this.tokenCache.length === expandedLines.length) {
      return this.tokenCache;
    }
    this.tokenCache = expandedLines.map((line) => tokenizeLine(line, config.language));
    this.tokenCacheKey = key;
    return this.tokenCache;
  }

  public resetScroll() {
    this.smoothedScrollY = 0;
  }

  public renderFrame(
    canvas: HTMLCanvasElement,
    config: StudioConfig,
    timeline: AnimationTimeline,
    timeSec: number,
    options: RenderOptions = {}
  ): number {
    const startPerf = performance.now();
    const scale = options.scale ?? 1;
    const renderW = Math.max(2, Math.round(config.width * scale));
    const renderH = Math.max(2, Math.round(config.height * scale));

    if (canvas.width !== renderW || canvas.height !== renderH) {
      canvas.width = renderW;
      canvas.height = renderH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return 0;

    ctx.save();
    ctx.scale(scale, scale);

    const W = config.width;
    const H = config.height;
    const theme = CODE_THEMES[config.theme];

    // 1. Backdrop (cached offscreen when cacheBackdrop is enabled to slash per-frame CPU)
    const cachedBg = this.getBackdrop(renderW, renderH, config.backdrop, config.cacheBackdrop);
    if (cachedBg) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(cachedBg, 0, 0);
      ctx.restore();
    } else {
      drawBackdrop(ctx, W, H, config.backdrop);
    }

    // 2. Intro window pop-in transform
    const introProgress = config.introDuration > 0 ? Math.min(1, timeSec / config.introDuration) : 1;
    const introEased = applyEasing(introProgress, config.easing);
    const introScale = 0.92 + 0.08 * introEased;
    const introAlpha = Math.max(0, Math.min(1, introProgress * 1.4));
    const introOffsetY = (1 - introEased) * 32;

    const winX = config.paddingX;
    const winW = Math.max(260, W - config.paddingX * 2);
    const chromeH = config.chrome === 'none' ? 0 : config.chrome === 'minimal' ? 48 : 60;
    const codePadX = 36;
    const codePadY = 34;
    const linePx = config.fontSize * config.lineHeight;

    // Measure font & line wrapping
    ctx.font = getFontCss(config);
    const sampleCharW = Math.max(8, ctx.measureText('M').width + config.letterSpacing);
    const gutterW = config.showLineNumbers ? Math.max(46, Math.ceil(String(timeline.lines.length).length * sampleCharW + 28)) : 0;
    const availTextW = Math.max(120, winW - codePadX * 2 - gutterW);
    const maxCharsPerVisualLine = Math.max(12, Math.floor(availTextW / sampleCharW));

    const tokensByLine = this.getTokens(config, timeline);

    // Build visual lines (respecting word wrap toggle)
    interface VisualRow {
      lineIndex: number;
      startCol: number;
      endCol: number;
      isFirst: boolean;
      text: string;
    }

    const visualRows: VisualRow[] = [];
    for (let li = 0; li < timeline.lines.length; li++) {
      const expanded = timeline.lines[li].text.replace(/\t/g, ' '.repeat(config.tabSize));
      if (!config.wordWrap || expanded.length <= maxCharsPerVisualLine) {
        visualRows.push({
          lineIndex: li,
          startCol: 0,
          endCol: expanded.length,
          isFirst: true,
          text: expanded,
        });
      } else {
        let start = 0;
        let first = true;
        while (start < expanded.length) {
          const end = Math.min(expanded.length, start + maxCharsPerVisualLine);
          visualRows.push({
            lineIndex: li,
            startCol: start,
            endCol: end,
            isFirst: first,
            text: expanded.slice(start, end),
          });
          start = end;
          first = false;
        }
      }
    }

    const maxWinH = Math.max(220, H - config.paddingY * 2);
    const idealContentH = Math.max(linePx * 3, visualRows.length * linePx + codePadY * 2);
    const winH = Math.min(maxWinH, chromeH + idealContentH);
    const winY = (H - winH) / 2 + introOffsetY;

    // Determine active line & reveal count at current timeSec
    let activeLineIndex = 0;
    const revealedChars: number[] = new Array(timeline.lines.length).fill(0);
    const lineProgress: number[] = new Array(timeline.lines.length).fill(0);

    for (let i = 0; i < timeline.lines.length; i++) {
      const tl = timeline.lines[i];
      const expandedLen = tl.text.replace(/\t/g, ' '.repeat(config.tabSize)).length;
      if (timeSec >= tl.endTime) {
        revealedChars[i] = expandedLen;
        lineProgress[i] = 1;
        activeLineIndex = i;
      } else if (timeSec >= tl.startTime) {
        activeLineIndex = i;
        lineProgress[i] = (timeSec - tl.startTime) / Math.max(0.01, tl.endTime - tl.startTime);
        if (config.animationStyle === 'typewriter' || config.animationStyle === 'word-burst') {
          let rev = tl.text.length - tl.text.trimStart().length;
          for (const ks of tl.keystrokes) {
            if (timeSec >= ks.time) {
              rev = ks.charIndex;
            } else {
              break;
            }
          }
          // Account for tab expansion ratio cleanly
          const rawPrefix = tl.text.slice(0, rev).replace(/\t/g, ' '.repeat(config.tabSize));
          revealedChars[i] = rawPrefix.length;
        } else {
          revealedChars[i] = expandedLen;
        }
      } else {
        revealedChars[i] = 0;
        lineProgress[i] = 0;
      }
    }

    // Auto-scroll target calculation so active line stays inside the code viewport
    const codeViewH = winH - chromeH - codePadY * 2;
    const totalCodeH = visualRows.length * linePx;
    let activeRowIdx = 0;
    for (let r = 0; r < visualRows.length; r++) {
      if (visualRows[r].lineIndex === activeLineIndex) {
        activeRowIdx = r;
      }
    }
    let targetScrollY = 0;
    if (config.autoScroll && totalCodeH > codeViewH) {
      const desiredCenter = activeRowIdx * linePx + linePx * 0.5 - codeViewH * 0.62;
      targetScrollY = Math.max(0, Math.min(totalCodeH - codeViewH, desiredCenter));
    }
    this.smoothedScrollY += (targetScrollY - this.smoothedScrollY) * 0.25;
    const scrollY = config.autoScroll ? this.smoothedScrollY : 0;

    // 3. Draw window container with CPU-aware shadow mode
    ctx.save();
    ctx.globalAlpha = introAlpha;
    ctx.translate(W / 2, H / 2);
    ctx.scale(introScale, introScale);
    ctx.translate(-W / 2, -H / 2);

    if (config.shadowQuality !== 'off') {
      ctx.save();
      roundRectPath(ctx, winX, winY, winW, winH, config.windowRadius);
      if (config.shadowQuality === 'high') {
        ctx.shadowColor = theme.isLight ? 'rgba(15, 23, 42, 0.22)' : 'rgba(0, 0, 0, 0.62)';
        ctx.shadowBlur = 64;
        ctx.shadowOffsetY = 28;
      } else {
        // 'fast' shadow — tiny blur, dramatically cheaper on CPU
        ctx.shadowColor = theme.isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(0, 0, 0, 0.45)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 10;
      }
      ctx.fillStyle = theme.windowBg;
      ctx.fill();
      ctx.restore();
    }

    // Window body clip
    ctx.save();
    roundRectPath(ctx, winX, winY, winW, winH, config.windowRadius);
    ctx.clip();

    // Editor background
    ctx.fillStyle = theme.windowBg;
    ctx.fillRect(winX, winY, winW, winH);

    // Chrome / Title bar
    if (chromeH > 0) {
      ctx.fillStyle = theme.chromeBg;
      ctx.fillRect(winX, winY, winW, chromeH);

      ctx.strokeStyle = theme.chromeBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(winX, winY + chromeH - 0.5);
      ctx.lineTo(winX + winW, winY + chromeH - 0.5);
      ctx.stroke();

      const cy = winY + chromeH / 2;
      if (config.chrome === 'macos') {
        const colors = ['#FF5F56', '#FFBD2E', '#27C93F'];
        colors.forEach((c, idx) => {
          ctx.beginPath();
          ctx.arc(winX + 30 + idx * 24, cy, 7.5, 0, Math.PI * 2);
          ctx.fillStyle = c;
          ctx.fill();
        });
      } else if (config.chrome === 'terminal') {
        ctx.font = `600 18px "JetBrains Mono", monospace`;
        ctx.fillStyle = theme.selectionAccent;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillText('>_', winX + 26, cy);
      }

      if (config.filename) {
        ctx.font = `500 ${Math.max(15, Math.min(22, Math.round(config.fontSize * 0.62)))}px "JetBrains Mono", monospace`;
        ctx.fillStyle = theme.titleText;
        ctx.textBaseline = 'middle';
        ctx.textAlign = config.chrome === 'macos' ? 'center' : 'left';
        const titleX = config.chrome === 'macos' ? winX + winW / 2 : config.chrome === 'terminal' ? winX + 64 : winX + 26;
        ctx.fillText(config.filename, titleX, cy);
      }
    }

    // Clip inner code area
    const innerY = winY + chromeH;
    const innerH = winH - chromeH;
    ctx.save();
    ctx.beginPath();
    ctx.rect(winX, innerY, winW, innerH);
    ctx.clip();

    ctx.font = getFontCss(config);
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    const codeStartX = winX + codePadX + gutterW;
    const codeStartY = innerY + codePadY - scrollY;

    let cursorDrawX = codeStartX;
    let cursorDrawY = codeStartY;
    let cursorVisibleOnFrame = false;

    for (let r = 0; r < visualRows.length; r++) {
      const row = visualRows[r];
      const rowY = codeStartY + r * linePx;
      // Viewport culling for speed on long code files
      if (rowY + linePx < innerY - 12 || rowY > innerY + innerH + 12) continue;

      const li = row.lineIndex;
      const lp = lineProgress[li];
      const tl = timeline.lines[li];
      const isActive = li === activeLineIndex && timeSec >= tl.startTime;
      const isStarted = timeSec >= tl.startTime;

      if (!isStarted && config.animationStyle !== 'fade-wipe') continue;

      // Active line highlight band
      if (config.highlightActiveLine && isActive && timeSec <= timeline.typingEndTime + 0.4) {
        ctx.fillStyle = theme.activeLineBg;
        ctx.fillRect(winX, rowY - (linePx - config.fontSize) * 0.25, winW, linePx);
      }

      // Compute per-line alpha & transform for motion style
      let rowAlpha = 1;
      let rowOffsetX = 0;
      let rowOffsetY = 0;

      if (config.animationStyle === 'line-reveal') {
        const e = applyEasing(Math.min(1, lp * 1.4), config.easing);
        rowAlpha = Math.max(0, Math.min(1, lp * 2.1));
        rowOffsetY = (1 - e) * 18;
      } else if (config.animationStyle === 'fade-wipe') {
        rowAlpha = lp > 0 ? 1 : 0;
      }

      if (config.dimInactiveLines && !isActive && timeSec <= timeline.typingEndTime + 0.2) {
        rowAlpha *= 0.42;
      }

      ctx.save();
      ctx.globalAlpha = introAlpha * rowAlpha;

      // Line number
      if (config.showLineNumbers && row.isFirst) {
        ctx.fillStyle = isActive ? theme.selectionAccent : theme.lineNumberText;
        ctx.textAlign = 'right';
        ctx.fillText(String(li + 1), winX + codePadX + gutterW - 22, rowY + rowOffsetY);
        ctx.textAlign = 'left';
      }

      // Optional fade-wipe horizontal clip
      if (config.animationStyle === 'fade-wipe' && lp < 1) {
        ctx.beginPath();
        ctx.rect(codeStartX, rowY - 4, availTextW * lp, linePx + 8);
        ctx.clip();
      }

      const lineTokens = tokensByLine[li] ?? [];
      const maxRevealCol =
        config.animationStyle === 'typewriter' || config.animationStyle === 'word-burst'
          ? revealedChars[li]
          : row.endCol;

      let drawX = codeStartX + rowOffsetX;
      const totalTokensInRow = Math.max(1, lineTokens.length);
      let tokenIdx = 0;

      for (const tok of lineTokens) {
        tokenIdx++;
        if (tok.end <= row.startCol || tok.start >= row.endCol) continue;
        if (tok.start >= maxRevealCol) break;

        const sliceStart = Math.max(0, row.startCol - tok.start);
        const sliceEnd = Math.min(tok.text.length, Math.min(row.endCol, maxRevealCol) - tok.start);
        if (sliceEnd <= sliceStart) continue;

        const visibleText = tok.text.slice(sliceStart, sliceEnd);
        ctx.fillStyle = theme.tokens[tok.kind];

        if (config.animationStyle === 'token-cascade' && lp < 1) {
          const tThreshold = (tokenIdx - 1) / totalTokensInRow;
          const tokLocal = Math.max(0, Math.min(1, (lp - tThreshold * 0.72) / 0.28));
          if (tokLocal <= 0) continue;
          ctx.globalAlpha = introAlpha * rowAlpha * tokLocal;
          const drop = (1 - applyEasing(tokLocal, 'ease-out')) * 10;
          drawX = drawTextWithSpacing(ctx, visibleText, drawX, rowY + drop, config.letterSpacing);
          ctx.globalAlpha = introAlpha * rowAlpha;
        } else {
          drawX = drawTextWithSpacing(ctx, visibleText, drawX, rowY + rowOffsetY, config.letterSpacing);
        }
      }

      // Track cursor position at end of revealed segment on active line
      if (
        li === activeLineIndex &&
        maxRevealCol >= row.startCol &&
        maxRevealCol <= row.endCol
      ) {
        cursorDrawX = drawX + 2;
        cursorDrawY = rowY + rowOffsetY;
        cursorVisibleOnFrame = true;
      }

      ctx.restore();
    }

    // Draw animated cursor
    if (
      config.cursorStyle !== 'none' &&
      cursorVisibleOnFrame &&
      (config.animationStyle === 'typewriter' || config.animationStyle === 'word-burst')
    ) {
      const isTypingActive = timeSec < timeline.typingEndTime;
      const blinkOn = isTypingActive || Math.floor(timeSec * 2.1) % 2 === 0;
      if (blinkOn) {
        ctx.fillStyle = theme.cursorColor;
        if (config.cursorStyle === 'beam') {
          ctx.fillRect(cursorDrawX, cursorDrawY + 1, Math.max(3, Math.round(config.fontSize * 0.1)), config.fontSize * 1.12);
        } else if (config.cursorStyle === 'block') {
          ctx.save();
          ctx.globalAlpha = 0.65;
          ctx.fillRect(cursorDrawX, cursorDrawY + 1, Math.max(10, sampleCharW * 0.92), config.fontSize * 1.1);
          ctx.restore();
        } else if (config.cursorStyle === 'underline') {
          ctx.fillRect(cursorDrawX, cursorDrawY + config.fontSize * 1.02, Math.max(12, sampleCharW * 0.95), Math.max(3, Math.round(config.fontSize * 0.11)));
        }
      }
    }

    ctx.restore(); // inner code clip

    // Crisp hairline border around window
    roundRectPath(ctx, winX + 0.5, winY + 0.5, winW - 1, winH - 1, config.windowRadius);
    ctx.strokeStyle = theme.isLight ? 'rgba(15, 23, 42, 0.12)' : 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore(); // window clip
    ctx.restore(); // intro transform

    // Optional watermark text (subtle bottom label)
    if (config.watermarkText.trim()) {
      ctx.save();
      ctx.font = `500 ${Math.max(16, Math.round(Math.min(W, H) * 0.022))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = config.backdrop === 'paper-light' ? 'rgba(15, 23, 42, 0.45)' : 'rgba(226, 232, 240, 0.42)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(config.watermarkText.trim(), W / 2, H - Math.max(36, H * 0.04));
      ctx.restore();
    }

    // Preview-only Safe Zone Guides (Reels / Shorts UI overlays)
    if (options.drawSafeZones) {
      drawSafeZoneGuides(ctx, W, H);
    }

    ctx.restore(); // scale

    const elapsed = performance.now() - startPerf;
    this.lastFrameMs = elapsed;
    return elapsed;
  }
}

function drawTextWithSpacing(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  spacing: number
): number {
  if (!spacing || spacing === 0) {
    ctx.fillText(text, x, y);
    return x + ctx.measureText(text).width;
  }
  let cur = x;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    ctx.fillText(ch, cur, y);
    cur += ctx.measureText(ch).width + spacing;
  }
  return cur;
}

function drawSafeZoneGuides(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.save();
  const isVertical = H > W;
  const topH = isVertical ? H * 0.11 : H * 0.06;
  const bottomH = isVertical ? H * 0.2 : H * 0.08;
  const sideW = isVertical ? W * 0.12 : W * 0.05;

  ctx.fillStyle = 'rgba(244, 63, 94, 0.12)';
  ctx.fillRect(0, 0, W, topH);
  ctx.fillRect(0, H - bottomH, W, bottomH);
  if (isVertical) {
    ctx.fillRect(W - sideW, topH, sideW, H - topH - bottomH);
  }

  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, topH, W - (isVertical ? sideW + 18 : 36), H - topH - bottomH);

  ctx.font = `600 ${Math.max(16, Math.round(W * 0.018))}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = 'rgba(253, 164, 175, 0.9)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('Safe zone (preview only)', 28, topH + 10);
  ctx.restore();
}
