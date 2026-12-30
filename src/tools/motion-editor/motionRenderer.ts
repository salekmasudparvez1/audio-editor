import type { MotionBackdropId, MotionConfig, MotionEasingId, MotionThemeId } from './types.ts';

interface MotionThemeColors {
  card: string;
  cardAlt: string;
  border: string;
  text: string;
  muted: string;
  isLight: boolean;
}

const THEMES: Record<MotionThemeId, MotionThemeColors> = {
  obsidian: {
    card: '#13161E',
    cardAlt: '#1B202C',
    border: 'rgba(255, 255, 255, 0.1)',
    text: '#F3F5F9',
    muted: '#8E98AA',
    isLight: false,
  },
  carbon: {
    card: '#1A1A1D',
    cardAlt: '#242429',
    border: 'rgba(255, 255, 255, 0.11)',
    text: '#F4F4F5',
    muted: '#A1A1AA',
    isLight: false,
  },
  ocean: {
    card: '#0F1B2B',
    cardAlt: '#16263C',
    border: 'rgba(148, 197, 255, 0.15)',
    text: '#F0F6FC',
    muted: '#8FA9C7',
    isLight: false,
  },
  ember: {
    card: '#191314',
    cardAlt: '#251B1C',
    border: 'rgba(251, 146, 60, 0.18)',
    text: '#FAF5F2',
    muted: '#B5A19A',
    isLight: false,
  },
  light: {
    card: '#FFFFFF',
    cardAlt: '#F3F5F8',
    border: 'rgba(15, 23, 42, 0.1)',
    text: '#0F172A',
    muted: '#64748B',
    isLight: true,
  },
};

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function ease(t: number, mode: MotionEasingId): number {
  const x = clamp01(t);
  if (mode === 'linear') return x;
  if (mode === 'smooth') return 1 - Math.pow(1 - x, 3.2);
  if (mode === 'bouncy') {
    const c1 = 1.95;
    const c3 = c1 + 1;
    return x === 0 ? 0 : x === 1 ? 1 : 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }
  // spring
  const c4 = (2 * Math.PI) / 3.1;
  return x === 0 ? 0 : x === 1 ? 1 : Math.pow(2, -9 * x) * Math.sin((x * 7.8 - 0.75) * c4) + 1;
}

function seg(normT: number, start: number, span: number): number {
  return clamp01((normT - start) / Math.max(0.01, span));
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawCardShell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  theme: MotionThemeColors,
  shadowQuality: MotionConfig['shadowQuality']
) {
  if (shadowQuality !== 'off') {
    ctx.save();
    roundRect(ctx, x, y, w, h, r);
    if (shadowQuality === 'high') {
      ctx.shadowColor = theme.isLight ? 'rgba(15, 23, 42, 0.16)' : 'rgba(0, 0, 0, 0.56)';
      ctx.shadowBlur = 46;
      ctx.shadowOffsetY = 20;
    } else {
      ctx.shadowColor = theme.isLight ? 'rgba(15, 23, 42, 0.1)' : 'rgba(0, 0, 0, 0.38)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 8;
    }
    ctx.fillStyle = theme.card;
    ctx.fill();
    ctx.restore();
  }
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = theme.card;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = theme.border;
  ctx.stroke();
}

function drawBackdrop(ctx: CanvasRenderingContext2D, W: number, H: number, style: MotionBackdropId, accent: string) {
  if (style === 'obsidian-solid') {
    ctx.fillStyle = '#090B0E';
    ctx.fillRect(0, 0, W, H);
    return;
  }
  if (style === 'paper-light') {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#F1F5F9');
    g.addColorStop(1, '#DFE5ED');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    return;
  }
  if (style === 'grid') {
    ctx.fillStyle = '#0C0F15';
    ctx.fillRect(0, 0, W, H);
    const step = Math.round(Math.min(W, H) / 14);
    ctx.strokeStyle = 'rgba(255,255,255,0.055)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= W; x += step) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, H);
    }
    for (let y = 0; y <= H; y += step) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(W, y + 0.5);
    }
    ctx.stroke();
    return;
  }
  // ember-glow or slate-glow
  ctx.fillStyle = style === 'ember-glow' ? '#0B0B0F' : '#0B111B';
  ctx.fillRect(0, 0, W, H);
  const g1 = ctx.createRadialGradient(W * 0.25, H * 0.22, 0, W * 0.25, H * 0.22, Math.max(W, H) * 0.65);
  g1.addColorStop(0, style === 'ember-glow' ? `${accent}30` : 'rgba(56, 189, 248, 0.2)');
  g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(W * 0.82, H * 0.82, 0, W * 0.82, H * 0.82, Math.max(W, H) * 0.55);
  g2.addColorStop(0, style === 'ember-glow' ? 'rgba(239, 68, 68, 0.16)' : 'rgba(99, 102, 241, 0.16)');
  g2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);
}

function drawCheckmark(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, progress: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(3, r * 0.19);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const p1 = clamp01(progress * 2);
  const p2 = clamp01((progress - 0.5) * 2);
  const x0 = cx - r * 0.42;
  const y0 = cy + r * 0.02;
  const x1 = cx - r * 0.1;
  const y1 = cy + r * 0.34;
  const x2 = cx + r * 0.46;
  const y2 = cy - r * 0.3;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  if (p1 > 0) ctx.lineTo(x0 + (x1 - x0) * p1, y0 + (y1 - y0) * p1);
  if (p2 > 0) ctx.lineTo(x1 + (x2 - x1) * p2, y1 + (y2 - y1) * p2);
  ctx.stroke();
  ctx.restore();
}

export class MotionCanvasRenderer {
  private bgCanvas: HTMLCanvasElement | null = null;
  private bgKey = '';

  private getBackdrop(w: number, h: number, style: MotionBackdropId, accent: string, cache: boolean): HTMLCanvasElement | null {
    if (!cache) return null;
    const key = `${w}x${h}:${style}:${accent}`;
    if (this.bgCanvas && this.bgKey === key) return this.bgCanvas;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const cx = c.getContext('2d');
    if (cx) drawBackdrop(cx, w, h, style, accent);
    this.bgCanvas = c;
    this.bgKey = key;
    return c;
  }

  public renderFrame(
    canvas: HTMLCanvasElement,
    config: MotionConfig,
    timeSec: number,
    options: { drawSafeZones?: boolean; scale?: number } = {}
  ): number {
    const start = performance.now();
    const sc = options.scale ?? 1;
    const rw = Math.max(2, Math.round(config.width * sc));
    const rh = Math.max(2, Math.round(config.height * sc));
    if (canvas.width !== rw || canvas.height !== rh) {
      canvas.width = rw;
      canvas.height = rh;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return 0;

    const W = config.width;
    const H = config.height;
    const normT = clamp01(timeSec / Math.max(0.5, config.duration));
    const theme = THEMES[config.theme];
    const accent = config.accentColor;

    ctx.save();
    ctx.scale(sc, sc);

    // 1. Backdrop
    const bg = this.getBackdrop(rw, rh, config.backdrop, accent, config.cacheBackdrop);
    if (bg) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(bg, 0, 0);
      ctx.restore();
    } else {
      drawBackdrop(ctx, W, H, config.backdrop, accent);
    }

    // 2. Subtle ambient drifting dots (compositor-cheap)
    if (config.showAmbientParticles) {
      ctx.save();
      const count = 14;
      for (let i = 0; i < count; i++) {
        const px = ((i * 197.3) % W);
        const py = ((i * 131.7 + normT * 90 * (i % 2 === 0 ? 1 : -1) + H) % H);
        const rad = 2 + (i % 3) * 1.4;
        ctx.fillStyle = config.backdrop === 'paper-light' ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.07)';
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Base responsive unit so every scene fits 16:9, 9:16, 1:1, 4:5 cleanly!
    const base = Math.min(W, H) * config.scale;
    const cardW = Math.min(W * 0.84, base * 0.82);

    ctx.save();
    ctx.translate(W / 2, H / 2);

    if (config.scene === 'notifications') {
      const cardH = Math.max(92, base * 0.145);
      const gap = Math.max(18, base * 0.032);
      const items = [
        { title: config.headline || 'Export Complete', sub: config.subtitle || 'Ready to publish', time: 'now', start: 0.06 },
        { title: config.metricDelta + ' Render Boost', sub: 'Backdrop cache active · Low CPU', time: '2s', start: 0.29 },
        { title: config.tagText || 'Parvez Studio', sub: 'Synced stereo audio track', time: '5s', start: 0.52 },
      ];
      const totalH = items.length * cardH + (items.length - 1) * gap;
      items.forEach((item, idx) => {
        const p = ease(seg(normT, item.start, 0.22), config.easing);
        if (p <= 0.01) return;
        const y = -totalH / 2 + idx * (cardH + gap);
        const offsetY = (1 - p) * 70 * config.energy;
        const tilt = (1 - p) * (idx % 2 === 0 ? -0.04 : 0.04) * config.energy;
        ctx.save();
        ctx.globalAlpha = clamp01(p * 1.6);
        ctx.translate(0, y + cardH / 2 + offsetY);
        ctx.rotate(tilt);
        ctx.scale(0.9 + 0.1 * p, 0.9 + 0.1 * p);
        drawCardShell(ctx, -cardW / 2, -cardH / 2, cardW, cardH, Math.min(config.cornerRadius, cardH * 0.3), theme, config.shadowQuality);

        // Icon circle
        const iconR = cardH * 0.26;
        const ix = -cardW / 2 + cardH * 0.48;
        ctx.fillStyle = idx === 0 ? accent : idx === 1 ? '#10B981' : '#38BDF8';
        ctx.beginPath();
        ctx.arc(ix, 0, iconR, 0, Math.PI * 2);
        ctx.fill();
        drawCheckmark(ctx, ix, 0, iconR * 0.8, clamp01((normT - item.start) / 0.2), '#FFFFFF');

        // Copy
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = theme.text;
        ctx.font = `700 ${Math.round(cardH * 0.23)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(item.title, ix + iconR + cardH * 0.22, -cardH * 0.12);
        ctx.fillStyle = theme.muted;
        ctx.font = `500 ${Math.round(cardH * 0.17)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(item.sub, ix + iconR + cardH * 0.22, cardH * 0.17);

        ctx.textAlign = 'right';
        ctx.font = `500 ${Math.round(cardH * 0.15)}px "JetBrains Mono", monospace`;
        ctx.fillText(item.time, cardW / 2 - cardH * 0.3, -cardH * 0.12);
        ctx.restore();
      });
    } else if (config.scene === 'metric-counter') {
      const cardH = base * 0.46;
      const enter = ease(seg(normT, 0.05, 0.22), config.easing);
      const countP = ease(seg(normT, 0.18, 0.48), 'smooth');
      const deltaP = ease(seg(normT, 0.62, 0.18), config.easing);

      ctx.save();
      ctx.globalAlpha = clamp01(enter * 1.6);
      ctx.translate(0, (1 - enter) * 65 * config.energy);
      ctx.scale(0.88 + 0.12 * enter, 0.88 + 0.12 * enter);
      drawCardShell(ctx, -cardW / 2, -cardH / 2, cardW, cardH, config.cornerRadius, theme, config.shadowQuality);

      const pad = cardW * 0.085;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = theme.muted;
      ctx.font = `600 ${Math.round(cardH * 0.085)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(config.tagText || 'Monthly Output', -cardW / 2 + pad, -cardH / 2 + pad);

      // Animated number counter preserving prefix/suffix
      const rawMetric = config.metricValue || '$48,920';
      const numMatch = rawMetric.match(/([\d,]+(?:\.\d+)?)/);
      let displayVal = rawMetric;
      if (numMatch) {
        const cleanNum = parseFloat(numMatch[1].replace(/,/g, ''));
        const curNum = Math.round(cleanNum * countP);
        const formatted = curNum.toLocaleString('en-US');
        displayVal = rawMetric.replace(numMatch[1], formatted);
      }

      ctx.fillStyle = theme.text;
      ctx.font = `700 ${Math.round(cardH * 0.24)}px "JetBrains Mono", monospace`;
      ctx.fillText(displayVal, -cardW / 2 + pad, -cardH / 2 + pad * 2.05);

      // Delta label popping in
      ctx.save();
      ctx.globalAlpha *= deltaP;
      ctx.textAlign = 'right';
      ctx.fillStyle = '#10B981';
      ctx.font = `700 ${Math.round(cardH * 0.11)}px "JetBrains Mono", monospace`;
      ctx.fillText(config.metricDelta || '+142%', cardW / 2 - pad, -cardH / 2 + pad);
      ctx.restore();

      // Subtitle
      ctx.fillStyle = theme.muted;
      ctx.font = `500 ${Math.round(cardH * 0.075)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(config.subtitle || 'Active browser renders this month', -cardW / 2 + pad, cardH * 0.08);

      // Progress track
      const barW = cardW - pad * 2;
      const barH = Math.max(12, cardH * 0.055);
      const barY = cardH / 2 - pad - barH;
      roundRect(ctx, -cardW / 2 + pad, barY, barW, barH, barH / 2);
      ctx.fillStyle = theme.cardAlt;
      ctx.fill();

      const fillW = Math.max(barH, barW * countP * 0.86);
      roundRect(ctx, -cardW / 2 + pad, barY, fillW, barH, barH / 2);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.restore();
    } else if (config.scene === 'command-palette') {
      const cardH = base * 0.54;
      const enter = ease(seg(normT, 0.05, 0.2), config.easing);
      const query = (config.ctaText || 'Export 1080p').slice(0, 22);
      const typedLen = Math.round(query.length * seg(normT, 0.18, 0.4));
      const typed = query.slice(0, typedLen);
      const selIdx = normT > 0.68 ? 1 : 0;

      ctx.save();
      ctx.globalAlpha = clamp01(enter * 1.6);
      ctx.scale(0.9 + 0.1 * enter, 0.9 + 0.1 * enter);
      ctx.translate(0, (1 - enter) * 40 * config.energy);
      drawCardShell(ctx, -cardW / 2, -cardH / 2, cardW, cardH, config.cornerRadius, theme, config.shadowQuality);

      const inputH = cardH * 0.22;
      const pad = cardW * 0.055;
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-cardW / 2, -cardH / 2 + inputH);
      ctx.lineTo(cardW / 2, -cardH / 2 + inputH);
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = theme.text;
      ctx.font = `500 ${Math.round(cardH * 0.08)}px "JetBrains Mono", monospace`;
      ctx.fillText(`> ${typed}`, -cardW / 2 + pad, -cardH / 2 + inputH / 2);

      // Blinking cursor
      if (Math.floor(timeSec * 2.5) % 2 === 0) {
        const tw = ctx.measureText(`> ${typed}`).width;
        ctx.fillStyle = accent;
        ctx.fillRect(-cardW / 2 + pad + tw + 4, -cardH / 2 + inputH * 0.3, 3, inputH * 0.4);
      }

      const rows = [
        { label: config.headline || 'Render Video Reel', key: '↵' },
        { label: config.subtitle || 'Export Stereo WAV', key: '⌘E' },
        { label: config.tagText || 'Switch to Studio Pro', key: '⌘P' },
      ];
      const rowH = (cardH - inputH - pad * 1.4) / 3;
      rows.forEach((row, idx) => {
        const rp = ease(seg(normT, 0.16 + idx * 0.08, 0.18), config.easing);
        if (rp <= 0.01) return;
        const ry = -cardH / 2 + inputH + pad * 0.7 + idx * rowH;
        const active = idx === selIdx;
        ctx.save();
        ctx.globalAlpha *= rp;
        if (active) {
          roundRect(ctx, -cardW / 2 + pad * 0.6, ry + 4, cardW - pad * 1.2, rowH - 8, 12);
          ctx.fillStyle = `${accent}26`;
          ctx.fill();
        }
        ctx.fillStyle = active ? theme.text : theme.muted;
        ctx.font = `${active ? 600 : 500} ${Math.round(cardH * 0.068)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(row.label, -cardW / 2 + pad * 1.2, ry + rowH / 2);
        ctx.textAlign = 'right';
        ctx.font = `600 ${Math.round(cardH * 0.055)}px "JetBrains Mono", monospace`;
        ctx.fillStyle = active ? accent : theme.muted;
        ctx.fillText(row.key, cardW / 2 - pad * 1.2, ry + rowH / 2);
        ctx.restore();
      });
      ctx.restore();
    } else if (config.scene === 'toggle-panel') {
      const cardH = base * 0.56;
      const enter = ease(seg(normT, 0.04, 0.2), config.easing);
      ctx.save();
      ctx.globalAlpha = clamp01(enter * 1.6);
      ctx.scale(0.9 + 0.1 * enter, 0.9 + 0.1 * enter);
      drawCardShell(ctx, -cardW / 2, -cardH / 2, cardW, cardH, config.cornerRadius, theme, config.shadowQuality);

      const pad = cardW * 0.075;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = theme.text;
      ctx.font = `700 ${Math.round(cardH * 0.088)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(config.tagText || 'Studio Controls', -cardW / 2 + pad, -cardH / 2 + pad * 0.85);

      const toggles = [
        { label: config.headline || 'Hardware Caching', sub: 'Cut per-frame CPU work', flipAt: 0.18 },
        { label: 'Stereo Typing Foley', sub: 'Matched transient playback', flipAt: 0.35 },
        { label: config.ctaText || '60 fps Motion Export', sub: 'Smooth spring interpolation', flipAt: 0.52 },
      ];
      const startY = -cardH / 2 + cardH * 0.28;
      const rowH = cardH * 0.21;
      toggles.forEach((tg, i) => {
        const y = startY + i * rowH;
        const flip = ease(seg(normT, tg.flipAt, 0.14), config.easing);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = theme.text;
        ctx.font = `600 ${Math.round(cardH * 0.068)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(tg.label, -cardW / 2 + pad, y + rowH * 0.35);
        ctx.fillStyle = theme.muted;
        ctx.font = `500 ${Math.round(cardH * 0.05)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(tg.sub, -cardW / 2 + pad, y + rowH * 0.64);

        const swW = cardW * 0.14;
        const swH = swW * 0.54;
        const sx = cardW / 2 - pad - swW;
        const sy = y + rowH * 0.48 - swH / 2;
        roundRect(ctx, sx, sy, swW, swH, swH / 2);
        ctx.fillStyle = flip > 0.45 ? accent : theme.cardAlt;
        ctx.fill();

        const knobR = swH * 0.38;
        const kx = sx + swH / 2 + (swW - swH) * flip;
        ctx.beginPath();
        ctx.arc(kx, sy + swH / 2, knobR, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      });
      ctx.restore();
    } else if (config.scene === 'checkout-success') {
      const enter = ease(seg(normT, 0.04, 0.18), config.easing);
      const press = seg(normT, 0.2, 0.08);
      const isLoading = normT >= 0.26 && normT < 0.56;
      const isDone = normT >= 0.56;
      const morphP = ease(seg(normT, 0.56, 0.18), 'bouncy');

      const btnW = isDone ? base * 0.24 : isLoading ? base * 0.2 : cardW * 0.72;
      const btnH = isDone ? base * 0.24 : isLoading ? base * 0.2 : Math.max(76, base * 0.145);
      const pressScale = press > 0 && normT < 0.27 ? 1 - 0.06 * Math.sin(press * Math.PI) : 1;

      ctx.save();
      ctx.globalAlpha = clamp01(enter * 1.6);
      ctx.scale(pressScale * (0.9 + 0.1 * enter), pressScale * (0.9 + 0.1 * enter));

      // Celebration burst dots on success
      if (isDone) {
        const bp = seg(normT, 0.56, 0.3);
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * Math.PI * 2;
          const dist = btnW * (0.55 + bp * 0.75);
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - bp);
          ctx.fillStyle = i % 2 === 0 ? accent : '#10B981';
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist, 5 + (i % 2) * 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      roundRect(ctx, -btnW / 2, -btnH / 2, btnW, btnH, btnH / 2);
      ctx.fillStyle = isDone ? '#10B981' : accent;
      if (config.shadowQuality !== 'off') {
        ctx.shadowColor = isDone ? 'rgba(16,185,129,0.4)' : `${accent}66`;
        ctx.shadowBlur = config.shadowQuality === 'high' ? 42 : 18;
      }
      ctx.fill();
      ctx.shadowBlur = 0;

      if (!isLoading && !isDone) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `700 ${Math.round(btnH * 0.34)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(config.ctaText || 'Publish Release', 0, 1);
      } else if (isLoading) {
        const spin = (normT - 0.26) * 24;
        ctx.strokeStyle = 'rgba(255,255,255,0.32)';
        ctx.lineWidth = Math.max(5, btnH * 0.08);
        ctx.beginPath();
        ctx.arc(0, 0, btnH * 0.24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, 0, btnH * 0.24, spin, spin + Math.PI * 0.85);
        ctx.stroke();
      } else {
        drawCheckmark(ctx, 0, 0, btnH * 0.34, morphP, '#FFFFFF');
      }
      ctx.restore();

      // Label under circle when finished
      if (isDone) {
        const lp = ease(seg(normT, 0.62, 0.2), config.easing);
        ctx.save();
        ctx.globalAlpha = lp;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = theme.text;
        ctx.font = `700 ${Math.round(base * 0.068)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(config.headline || 'Export Complete', 0, btnH / 2 + base * 0.06 + (1 - lp) * 16);
        ctx.fillStyle = theme.muted;
        ctx.font = `500 ${Math.round(base * 0.036)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(config.subtitle || 'Ready to share anywhere', 0, btnH / 2 + base * 0.145 + (1 - lp) * 16);
        ctx.restore();
      }
    } else {
      // kinetic-title
      const t1 = ease(seg(normT, 0.05, 0.24), config.easing);
      const t2 = ease(seg(normT, 0.2, 0.24), config.easing);
      const cardP = ease(seg(normT, 0.32, 0.26), config.easing);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.save();
      ctx.globalAlpha = clamp01(t1 * 1.5);
      ctx.translate(0, -base * 0.17 + (1 - t1) * 44 * config.energy);
      ctx.fillStyle = accent;
      ctx.font = `600 ${Math.round(base * 0.038)}px "JetBrains Mono", monospace`;
      ctx.fillText(config.tagText || 'Parvez Studio', 0, 0);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = clamp01(t1 * 1.5);
      ctx.translate(0, -base * 0.06 + (1 - t1) * 52 * config.energy);
      ctx.fillStyle = theme.text;
      ctx.font = `700 ${Math.round(base * 0.11)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(config.headline || 'Built for Speed', 0, 0);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = clamp01(t2 * 1.5);
      ctx.translate(0, base * 0.045 + (1 - t2) * 32 * config.energy);
      ctx.fillStyle = theme.muted;
      ctx.font = `500 ${Math.round(base * 0.042)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(config.subtitle || 'Motion UI animations with studio sound', 0, 0);
      ctx.restore();

      // Floating mini pill card below headline
      ctx.save();
      ctx.globalAlpha = clamp01(cardP * 1.5);
      const pw = cardW * 0.64;
      const ph = Math.max(58, base * 0.105);
      ctx.translate(0, base * 0.2 + (1 - cardP) * 48 * config.energy);
      drawCardShell(ctx, -pw / 2, -ph / 2, pw, ph, ph / 2, theme, config.shadowQuality);
      ctx.fillStyle = theme.text;
      ctx.font = `600 ${Math.round(ph * 0.34)}px "JetBrains Mono", monospace`;
      ctx.fillText(`${config.metricValue || '$48,920'}  ·  ${config.metricDelta || '+142%'}`, 0, 1);
      ctx.restore();
    }

    ctx.restore(); // center

    if (options.drawSafeZones) {
      ctx.save();
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.6)';
      ctx.lineWidth = 2;
      const padX = W * 0.08;
      const padY = H * 0.1;
      ctx.strokeRect(padX, padY, W - padX * 2, H - padY * 2);
      ctx.restore();
    }

    ctx.restore(); // scale
    return performance.now() - start;
  }
}
