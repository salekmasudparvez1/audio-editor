import type {
  MotionBackdropId,
  MotionConfig,
  MotionEasingId,
  MotionIconBgShape,
  MotionIconId,
  MotionShapeType,
  MotionThemeId,
} from './types.ts';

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
    border: 'rgba(255, 255, 255, 0.12)',
    text: '#F3F5F9',
    muted: '#8E98AA',
    isLight: false,
  },
  carbon: {
    card: '#1A1A1D',
    cardAlt: '#242429',
    border: 'rgba(255, 255, 255, 0.13)',
    text: '#F4F4F5',
    muted: '#A1A1AA',
    isLight: false,
  },
  ocean: {
    card: '#0F1B2B',
    cardAlt: '#16263C',
    border: 'rgba(148, 197, 255, 0.18)',
    text: '#F0F6FC',
    muted: '#8FA9C7',
    isLight: false,
  },
  ember: {
    card: '#191314',
    cardAlt: '#251B1C',
    border: 'rgba(251, 146, 60, 0.22)',
    text: '#FAF5F2',
    muted: '#B5A19A',
    isLight: false,
  },
  light: {
    card: '#FFFFFF',
    cardAlt: '#F3F5F8',
    border: 'rgba(15, 23, 42, 0.12)',
    text: '#0F172A',
    muted: '#64748B',
    isLight: true,
  },
};

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num) || full.length !== 6) {
    return `rgba(0, 0, 0, ${clamp01(alpha)})`;
  }
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${clamp01(alpha).toFixed(3)})`;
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
  const c4 = (2 * Math.PI) / 3.1;
  return x === 0 ? 0 : x === 1 ? 1 : Math.pow(2, -9 * x) * Math.sin((x * 7.8 - 0.75) * c4) + 1;
}

function seg(normT: number, start: number, span: number): number {
  return clamp01((normT - start) / Math.max(0.01, span));
}

function buildShapePath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  shapeType: MotionShapeType = 'rounded'
) {
  ctx.beginPath();
  if (shapeType === 'sharp') {
    ctx.rect(x, y, w, h);
    ctx.closePath();
    return;
  }
  if (shapeType === 'cut') {
    const cut = Math.max(4, Math.min(r * 1.15, w * 0.25, h * 0.42));
    ctx.moveTo(x + cut, y);
    ctx.lineTo(x + w - cut, y);
    ctx.lineTo(x + w, y + cut);
    ctx.lineTo(x + w, y + h - cut);
    ctx.lineTo(x + w - cut, y + h);
    ctx.lineTo(x + cut, y + h);
    ctx.lineTo(x, y + h - cut);
    ctx.lineTo(x, y + cut);
    ctx.closePath();
    return;
  }
  const targetR =
    shapeType === 'pill'
      ? Math.min(w, h) / 2
      : shapeType === 'squircle'
      ? Math.min(w / 2, h / 2, Math.max(r * 1.5, Math.min(w, h) * 0.26))
      : Math.max(0, Math.min(r, w / 2, h / 2));

  ctx.moveTo(x + targetR, y);
  ctx.lineTo(x + w - targetR, y);
  if (shapeType === 'squircle') {
    ctx.bezierCurveTo(x + w - targetR * 0.15, y, x + w, y + targetR * 0.15, x + w, y + targetR);
  } else {
    ctx.quadraticCurveTo(x + w, y, x + w, y + targetR);
  }
  ctx.lineTo(x + w, y + h - targetR);
  if (shapeType === 'squircle') {
    ctx.bezierCurveTo(x + w, y + h - targetR * 0.15, x + w - targetR * 0.15, y + h, x + w - targetR, y + h);
  } else {
    ctx.quadraticCurveTo(x + w, y + h, x + w - targetR, y + h);
  }
  ctx.lineTo(x + targetR, y + h);
  if (shapeType === 'squircle') {
    ctx.bezierCurveTo(x + targetR * 0.15, y + h, x, y + h - targetR * 0.15, x, y + h - targetR);
  } else {
    ctx.quadraticCurveTo(x, y + h, x, y + h - targetR);
  }
  ctx.lineTo(x, y + targetR);
  if (shapeType === 'squircle') {
    ctx.bezierCurveTo(x, y + targetR * 0.15, x + targetR * 0.15, y, x + targetR, y);
  } else {
    ctx.quadraticCurveTo(x, y, x + targetR, y);
  }
  ctx.closePath();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  buildShapePath(ctx, x, y, w, h, r, 'rounded');
}

function applyShadow(
  ctx: CanvasRenderingContext2D,
  config: MotionConfig,
  overrideColor?: string
) {
  if (!config.shadowEnabled || config.shadowQuality === 'off' || config.shadowOpacity <= 0.005) {
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    return;
  }
  const qScale = config.shadowQuality === 'high' ? 1.2 : 0.72;
  ctx.shadowColor = hexToRgba(overrideColor ?? config.shadowColor, config.shadowOpacity);
  ctx.shadowBlur = config.shadowBlur * qScale;
  ctx.shadowOffsetX = config.shadowOffsetX;
  ctx.shadowOffsetY = config.shadowOffsetY;
}

function drawCardShell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  theme: MotionThemeColors,
  config: MotionConfig
) {
  if (config.shadowEnabled && config.shadowQuality !== 'off' && config.shadowOpacity > 0.005) {
    ctx.save();
    buildShapePath(ctx, x, y, w, h, r, config.shapeType);
    applyShadow(ctx, config);
    ctx.fillStyle = theme.card;
    ctx.fill();
    ctx.restore();
  }
  buildShapePath(ctx, x, y, w, h, r, config.shapeType);
  ctx.fillStyle = theme.card;
  ctx.fill();
  if (config.borderWidth > 0.05) {
    ctx.lineWidth = config.borderWidth;
    ctx.strokeStyle = theme.border;
    ctx.stroke();
  }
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
  ctx.lineWidth = Math.max(2.5, r * 0.2);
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

function drawVectorIcon(
  ctx: CanvasRenderingContext2D,
  icon: MotionIconId,
  cx: number,
  cy: number,
  r: number,
  color: string,
  progress = 1
) {
  if (icon === 'none') return;
  if (icon === 'check') {
    drawCheckmark(ctx, cx, cy, r, progress, color);
    return;
  }
  ctx.save();
  ctx.translate(cx, cy);
  const sc = Math.max(0.25, ease(progress, 'spring'));
  ctx.scale(sc, sc);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.15);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (icon === 'bolt') {
    ctx.beginPath();
    ctx.moveTo(r * 0.12, -r * 0.62);
    ctx.lineTo(-r * 0.44, r * 0.08);
    ctx.lineTo(r * 0.04, r * 0.08);
    ctx.lineTo(-r * 0.12, r * 0.62);
    ctx.lineTo(r * 0.44, -r * 0.08);
    ctx.lineTo(-r * 0.04, -r * 0.08);
    ctx.closePath();
    ctx.fill();
  } else if (icon === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r * 0.58 : r * 0.27;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (icon === 'heart') {
    ctx.beginPath();
    ctx.moveTo(0, r * 0.5);
    ctx.bezierCurveTo(-r * 0.68, r * 0.06, -r * 0.66, -r * 0.54, 0, -r * 0.16);
    ctx.bezierCurveTo(r * 0.66, -r * 0.54, r * 0.68, r * 0.06, 0, r * 0.5);
    ctx.closePath();
    ctx.fill();
  } else if (icon === 'bell') {
    ctx.beginPath();
    ctx.arc(0, -r * 0.1, r * 0.36, Math.PI, 0);
    ctx.lineTo(r * 0.42, r * 0.28);
    ctx.lineTo(-r * 0.42, r * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, r * 0.42, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'rocket') {
    ctx.rotate(-Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.62);
    ctx.quadraticCurveTo(r * 0.34, -r * 0.18, r * 0.26, r * 0.32);
    ctx.lineTo(-r * 0.26, r * 0.32);
    ctx.quadraticCurveTo(-r * 0.34, -r * 0.18, 0, -r * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-r * 0.16, r * 0.4);
    ctx.lineTo(0, r * 0.64);
    ctx.lineTo(r * 0.16, r * 0.4);
    ctx.fill();
  } else if (icon === 'shield') {
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.56);
    ctx.lineTo(r * 0.48, -r * 0.34);
    ctx.quadraticCurveTo(r * 0.44, r * 0.32, 0, r * 0.6);
    ctx.quadraticCurveTo(-r * 0.44, r * 0.32, -r * 0.48, -r * 0.34);
    ctx.closePath();
    ctx.stroke();
    ctx.fillRect(-r * 0.08, -r * 0.22, r * 0.16, r * 0.42);
    ctx.fillRect(-r * 0.22, -r * 0.08, r * 0.44, r * 0.16);
  } else if (icon === 'sparkles') {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r * 0.62 : r * 0.16;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (icon === 'play') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.26, -r * 0.44);
    ctx.lineTo(r * 0.46, 0);
    ctx.lineTo(-r * 0.26, r * 0.44);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawIconBadge(
  ctx: CanvasRenderingContext2D,
  icon: MotionIconId,
  bgShape: MotionIconBgShape,
  cx: number,
  cy: number,
  r: number,
  bgColor: string,
  progress = 1
) {
  if (icon === 'none') return;
  ctx.save();
  if (bgShape === 'circle') {
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    drawVectorIcon(ctx, icon, cx, cy, r * 0.85, '#FFFFFF', progress);
  } else if (bgShape === 'rounded') {
    buildShapePath(ctx, cx - r, cy - r, r * 2, r * 2, r * 0.52, 'rounded');
    ctx.fillStyle = bgColor;
    ctx.fill();
    drawVectorIcon(ctx, icon, cx, cy, r * 0.85, '#FFFFFF', progress);
  } else if (bgShape === 'square') {
    ctx.fillStyle = bgColor;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    drawVectorIcon(ctx, icon, cx, cy, r * 0.85, '#FFFFFF', progress);
  } else {
    ctx.strokeStyle = bgColor;
    ctx.lineWidth = Math.max(2, r * 0.14);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
    ctx.stroke();
    drawVectorIcon(ctx, icon, cx, cy, r * 0.82, bgColor, progress);
  }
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
    options: { drawSafeZones?: boolean; drawPositionGuide?: boolean; scale?: number } = {}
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
    const iconColor = config.iconColor || accent;
    const primaryTextColor = config.textColor || theme.text;
    const fontFamily = `"${config.fontFamily || 'Plus Jakarta Sans'}", "Plus Jakarta Sans", sans-serif`;
    const tScale = config.textScale || 1;
    const wMul = (config.shapeWidthPct || 100) / 100;
    const hMul = (config.shapeHeightPct || 100) / 100;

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

    // 2. Ambient particles
    if (config.showAmbientParticles) {
      ctx.save();
      for (let i = 0; i < 14; i++) {
        const px = (i * 197.3) % W;
        const py = (i * 131.7 + normT * 90 * (i % 2 === 0 ? 1 : -1) + H) % H;
        const rad = 2 + (i % 3) * 1.4;
        ctx.fillStyle = config.backdrop === 'paper-light' ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.07)';
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Optional center crosshair while dragging
    if (options.drawPositionGuide) {
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(W / 2, 0);
      ctx.lineTo(W / 2, H);
      ctx.moveTo(0, H / 2);
      ctx.lineTo(W, H / 2);
      ctx.stroke();
      ctx.restore();
    }

    // Base responsive unit
    const base = Math.min(W, H) * config.scale;
    const cardW = Math.min(W * 0.94, base * 0.82 * wMul);
    const tx = W / 2 + (config.offsetX / 100) * W;
    const ty = H / 2 + (config.offsetY / 100) * H;
    const rotRad = (config.rotationDeg * Math.PI) / 180;

    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(rotRad);

    const align = config.textAlign || 'left';
    const hasIcon = config.icon !== 'none';

    if (config.scene === 'notifications') {
      const cardH = Math.max(76, base * 0.145 * hMul);
      const gap = Math.max(16, base * 0.032);
      const items = [
        { title: config.headline || 'Export Complete', sub: config.subtitle || 'Ready to publish', time: 'now', start: 0.06, color: iconColor },
        { title: config.secondaryText || `${config.metricDelta} Render Boost`, sub: 'Backdrop cache active', time: '2s', start: 0.29, color: config.iconColor || '#10B981' },
        { title: config.tagText || 'Parvez Studio', sub: config.tertiaryText || 'Synced stereo audio track', time: '5s', start: 0.52, color: config.iconColor || '#38BDF8' },
      ];
      const totalH = items.length * cardH + (items.length - 1) * gap;
      items.forEach((item, idx) => {
        const p = ease(seg(normT, item.start, 0.22), config.easing);
        if (p <= 0.01) return;
        const y = -totalH / 2 + idx * (cardH + gap);
        const offsetYAnim = (1 - p) * 70 * config.energy;
        const tilt = (1 - p) * (idx % 2 === 0 ? -0.04 : 0.04) * config.energy;
        ctx.save();
        ctx.globalAlpha = clamp01(p * 1.6);
        ctx.translate(0, y + cardH / 2 + offsetYAnim);
        ctx.rotate(tilt);
        ctx.scale(0.9 + 0.1 * p, 0.9 + 0.1 * p);
        drawCardShell(ctx, -cardW / 2, -cardH / 2, cardW, cardH, Math.min(config.cornerRadius, cardH * 0.48), theme, config);

        const iconR = cardH * 0.24 * config.iconSize;
        const ix = -cardW / 2 + Math.max(iconR + 18, cardH * 0.46);
        if (hasIcon) {
          drawIconBadge(ctx, config.icon, config.iconBgShape, ix, 0, iconR, item.color, clamp01((normT - item.start) / 0.2));
        }

        const textLeft = hasIcon ? ix + iconR + cardH * 0.2 : -cardW / 2 + cardH * 0.34;
        const textX = align === 'center' ? 0 : align === 'right' ? cardW / 2 - cardH * 0.34 : textLeft;
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        ctx.fillStyle = primaryTextColor;
        ctx.font = `700 ${Math.round(cardH * 0.22 * tScale)}px ${fontFamily}`;
        ctx.fillText(item.title, textX, -cardH * 0.12);
        ctx.fillStyle = theme.muted;
        ctx.font = `500 ${Math.round(cardH * 0.16 * tScale)}px ${fontFamily}`;
        ctx.fillText(item.sub, textX, cardH * 0.17);

        if (align !== 'right') {
          ctx.textAlign = 'right';
          ctx.font = `500 ${Math.round(cardH * 0.14 * tScale)}px "JetBrains Mono", monospace`;
          ctx.fillText(item.time, cardW / 2 - cardH * 0.28, -cardH * 0.12);
        }
        ctx.restore();
      });
    } else if (config.scene === 'metric-counter') {
      const cardH = base * 0.46 * hMul;
      const enter = ease(seg(normT, 0.05, 0.22), config.easing);
      const countP = ease(seg(normT, 0.18, 0.48), 'smooth');
      const deltaP = ease(seg(normT, 0.62, 0.18), config.easing);

      ctx.save();
      ctx.globalAlpha = clamp01(enter * 1.6);
      ctx.translate(0, (1 - enter) * 65 * config.energy);
      ctx.scale(0.88 + 0.12 * enter, 0.88 + 0.12 * enter);
      drawCardShell(ctx, -cardW / 2, -cardH / 2, cardW, cardH, config.cornerRadius, theme, config);

      const pad = Math.max(22, cardW * 0.08);
      const textX = align === 'center' ? 0 : align === 'right' ? cardW / 2 - pad : -cardW / 2 + pad;
      ctx.textAlign = align;
      ctx.textBaseline = 'top';

      if (hasIcon) {
        const iconR = Math.max(16, base * 0.042 * config.iconSize);
        const iconX = align === 'right' ? -cardW / 2 + pad + iconR : cardW / 2 - pad - iconR;
        drawIconBadge(ctx, config.icon, config.iconBgShape, iconX, -cardH / 2 + pad + iconR * 0.7, iconR, iconColor, enter);
      }

      ctx.fillStyle = theme.muted;
      ctx.font = `600 ${Math.round(cardH * 0.085 * tScale)}px ${fontFamily}`;
      ctx.fillText(config.tagText || 'Monthly Output', textX, -cardH / 2 + pad);

      const rawMetric = config.metricValue || '$48,920';
      const numMatch = rawMetric.match(/([\d,]+(?:\.\d+)?)/);
      let displayVal = rawMetric;
      if (numMatch) {
        const cleanNum = parseFloat(numMatch[1].replace(/,/g, ''));
        const curNum = Math.round(cleanNum * countP);
        displayVal = rawMetric.replace(numMatch[1], curNum.toLocaleString('en-US'));
      }

      ctx.fillStyle = primaryTextColor;
      ctx.font = `700 ${Math.round(cardH * 0.23 * tScale)}px "JetBrains Mono", monospace`;
      ctx.fillText(displayVal, textX, -cardH / 2 + pad * 1.9);

      ctx.save();
      ctx.globalAlpha *= deltaP;
      ctx.fillStyle = '#10B981';
      ctx.font = `700 ${Math.round(cardH * 0.1 * tScale)}px "JetBrains Mono", monospace`;
      ctx.fillText(config.metricDelta || '+142%', textX, cardH * 0.04);
      ctx.restore();

      ctx.fillStyle = theme.muted;
      ctx.font = `500 ${Math.round(cardH * 0.072 * tScale)}px ${fontFamily}`;
      ctx.fillText(config.subtitle || 'Active browser renders this month', textX, cardH * 0.17);

      const barW = cardW - pad * 2;
      const barH = Math.max(10, cardH * 0.055);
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
      const cardH = base * 0.54 * hMul;
      const enter = ease(seg(normT, 0.05, 0.2), config.easing);
      const query = (config.ctaText || 'Export 1080p').slice(0, 24);
      const typedLen = Math.round(query.length * seg(normT, 0.18, 0.4));
      const typed = query.slice(0, typedLen);
      const selIdx = normT > 0.68 ? 1 : 0;

      ctx.save();
      ctx.globalAlpha = clamp01(enter * 1.6);
      ctx.scale(0.9 + 0.1 * enter, 0.9 + 0.1 * enter);
      ctx.translate(0, (1 - enter) * 40 * config.energy);
      drawCardShell(ctx, -cardW / 2, -cardH / 2, cardW, cardH, config.cornerRadius, theme, config);

      const inputH = cardH * 0.22;
      const pad = cardW * 0.055;
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = Math.max(1, config.borderWidth);
      ctx.beginPath();
      ctx.moveTo(-cardW / 2, -cardH / 2 + inputH);
      ctx.lineTo(cardW / 2, -cardH / 2 + inputH);
      ctx.stroke();

      let inputLeft = -cardW / 2 + pad;
      if (hasIcon) {
        const ir = Math.min(inputH * 0.24, 22) * config.iconSize;
        drawIconBadge(ctx, config.icon, config.iconBgShape, inputLeft + ir, -cardH / 2 + inputH / 2, ir, iconColor, enter);
        inputLeft += ir * 2 + pad * 0.4;
      }

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = primaryTextColor;
      ctx.font = `500 ${Math.round(cardH * 0.075 * tScale)}px "JetBrains Mono", monospace`;
      ctx.fillText(`> ${typed}`, inputLeft, -cardH / 2 + inputH / 2);

      if (Math.floor(timeSec * 2.5) % 2 === 0) {
        const tw = ctx.measureText(`> ${typed}`).width;
        ctx.fillStyle = accent;
        ctx.fillRect(inputLeft + tw + 4, -cardH / 2 + inputH * 0.3, 3, inputH * 0.4);
      }

      const rows = [
        { label: config.headline || 'Render Video Reel', key: '↵' },
        { label: config.subtitle || 'Export Stereo WAV', key: '⌘E' },
        { label: config.secondaryText || config.tagText || 'Switch to Studio Pro', key: '⌘P' },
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
          buildShapePath(ctx, -cardW / 2 + pad * 0.6, ry + 4, cardW - pad * 1.2, rowH - 8, Math.min(12, config.cornerRadius), config.shapeType);
          ctx.fillStyle = `${accent}28`;
          ctx.fill();
        }
        ctx.textAlign = align;
        const rx = align === 'center' ? 0 : align === 'right' ? cardW / 2 - pad * 1.2 : -cardW / 2 + pad * 1.2;
        ctx.fillStyle = active ? primaryTextColor : theme.muted;
        ctx.font = `${active ? 600 : 500} ${Math.round(cardH * 0.066 * tScale)}px ${fontFamily}`;
        ctx.fillText(row.label, rx, ry + rowH / 2);
        if (align !== 'right') {
          ctx.textAlign = 'right';
          ctx.font = `600 ${Math.round(cardH * 0.055 * tScale)}px "JetBrains Mono", monospace`;
          ctx.fillStyle = active ? accent : theme.muted;
          ctx.fillText(row.key, cardW / 2 - pad * 1.2, ry + rowH / 2);
        }
        ctx.restore();
      });
      ctx.restore();
    } else if (config.scene === 'toggle-panel') {
      const cardH = base * 0.56 * hMul;
      const enter = ease(seg(normT, 0.04, 0.2), config.easing);
      ctx.save();
      ctx.globalAlpha = clamp01(enter * 1.6);
      ctx.scale(0.9 + 0.1 * enter, 0.9 + 0.1 * enter);
      drawCardShell(ctx, -cardW / 2, -cardH / 2, cardW, cardH, config.cornerRadius, theme, config);

      const pad = cardW * 0.075;
      let headerLeft = -cardW / 2 + pad;
      if (hasIcon) {
        const ir = Math.max(12, cardH * 0.062 * config.iconSize);
        drawIconBadge(ctx, config.icon, config.iconBgShape, headerLeft + ir, -cardH / 2 + pad * 0.8 + ir * 0.55, ir, iconColor, enter);
        headerLeft += ir * 2 + 12;
      }

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = primaryTextColor;
      ctx.font = `700 ${Math.round(cardH * 0.084 * tScale)}px ${fontFamily}`;
      ctx.fillText(config.tagText || 'Studio Controls', headerLeft, -cardH / 2 + pad * 0.82);

      const toggles = [
        { label: config.headline || 'Hardware Caching', sub: config.subtitle || 'Cut per-frame CPU work', flipAt: 0.18 },
        { label: config.secondaryText || 'Stereo Typing Foley', sub: config.tertiaryText || 'Matched transient playback', flipAt: 0.35 },
        { label: config.ctaText || '60 fps Motion Export', sub: 'Smooth spring interpolation', flipAt: 0.52 },
      ];
      const startY = -cardH / 2 + cardH * 0.28;
      const rowH = cardH * 0.21;
      toggles.forEach((tg, i) => {
        const y = startY + i * rowH;
        const flip = ease(seg(normT, tg.flipAt, 0.14), config.easing);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = primaryTextColor;
        ctx.font = `600 ${Math.round(cardH * 0.066 * tScale)}px ${fontFamily}`;
        ctx.fillText(tg.label, -cardW / 2 + pad, y + rowH * 0.35);
        ctx.fillStyle = theme.muted;
        ctx.font = `500 ${Math.round(cardH * 0.048 * tScale)}px ${fontFamily}`;
        ctx.fillText(tg.sub, -cardW / 2 + pad, y + rowH * 0.65);

        const swW = Math.max(46, cardW * 0.14);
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

      const btnW = isDone ? base * 0.25 * hMul : isLoading ? base * 0.21 * hMul : cardW * 0.76;
      const btnH = isDone ? base * 0.25 * hMul : isLoading ? base * 0.21 * hMul : Math.max(68, base * 0.15 * hMul);
      const pressScale = press > 0 && normT < 0.27 ? 1 - 0.06 * Math.sin(press * Math.PI) : 1;

      ctx.save();
      ctx.globalAlpha = clamp01(enter * 1.6);
      ctx.scale(pressScale * (0.9 + 0.1 * enter), pressScale * (0.9 + 0.1 * enter));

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

      const shapeR = isDone || isLoading ? btnH / 2 : config.cornerRadius;
      ctx.save();
      buildShapePath(ctx, -btnW / 2, -btnH / 2, btnW, btnH, shapeR, isDone || isLoading ? config.shapeType === 'sharp' ? 'sharp' : config.shapeType === 'cut' ? 'cut' : 'pill' : config.shapeType);
      applyShadow(ctx, config, config.shadowColor === '#000000' ? (isDone ? '#10B981' : accent) : config.shadowColor);
      ctx.fillStyle = isDone ? (config.iconColor || '#10B981') : accent;
      ctx.fill();
      ctx.restore();

      if (config.borderWidth > 0.05) {
        buildShapePath(ctx, -btnW / 2, -btnH / 2, btnW, btnH, shapeR, isDone || isLoading ? config.shapeType === 'sharp' ? 'sharp' : config.shapeType === 'cut' ? 'cut' : 'pill' : config.shapeType);
        ctx.lineWidth = config.borderWidth;
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.stroke();
      }

      if (!isLoading && !isDone) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = config.textColor || '#FFFFFF';
        ctx.font = `700 ${Math.round(btnH * 0.34 * tScale)}px ${fontFamily}`;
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
        const iconToDraw: MotionIconId = config.icon === 'none' ? 'check' : config.icon;
        drawVectorIcon(ctx, iconToDraw, 0, 0, btnH * 0.34 * config.iconSize, '#FFFFFF', morphP);
      }
      ctx.restore();

      if (isDone) {
        const lp = ease(seg(normT, 0.62, 0.2), config.easing);
        ctx.save();
        ctx.globalAlpha = lp;
        ctx.textAlign = align === 'left' ? 'left' : align === 'right' ? 'right' : 'center';
        ctx.textBaseline = 'top';
        const lx = align === 'left' ? -cardW / 2 : align === 'right' ? cardW / 2 : 0;
        ctx.fillStyle = primaryTextColor;
        ctx.font = `700 ${Math.round(base * 0.068 * tScale)}px ${fontFamily}`;
        ctx.fillText(config.headline || 'Export Complete', lx, btnH / 2 + base * 0.06 + (1 - lp) * 16);
        ctx.fillStyle = theme.muted;
        ctx.font = `500 ${Math.round(base * 0.036 * tScale)}px ${fontFamily}`;
        ctx.fillText(config.subtitle || 'Ready to share anywhere', lx, btnH / 2 + base * 0.145 + (1 - lp) * 16);
        ctx.restore();
      }
    } else {
      // kinetic-title
      const t1 = ease(seg(normT, 0.05, 0.24), config.easing);
      const t2 = ease(seg(normT, 0.2, 0.24), config.easing);
      const cardP = ease(seg(normT, 0.32, 0.26), config.easing);
      const txAlign = align === 'left' ? -cardW / 2 : align === 'right' ? cardW / 2 : 0;
      ctx.textAlign = align === 'left' ? 'left' : align === 'right' ? 'right' : 'center';
      ctx.textBaseline = 'middle';

      if (hasIcon) {
        ctx.save();
        ctx.globalAlpha = clamp01(t1 * 1.5);
        const ir = base * 0.052 * config.iconSize;
        drawIconBadge(ctx, config.icon, config.iconBgShape, txAlign === 0 ? 0 : txAlign + (align === 'left' ? ir : -ir), -base * 0.28 + (1 - t1) * 32 * config.energy, ir, iconColor, t1);
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = clamp01(t1 * 1.5);
      ctx.translate(txAlign, -base * 0.16 + (1 - t1) * 44 * config.energy);
      ctx.fillStyle = accent;
      ctx.font = `600 ${Math.round(base * 0.038 * tScale)}px "JetBrains Mono", monospace`;
      ctx.fillText(config.tagText || 'Parvez Studio', 0, 0);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = clamp01(t1 * 1.5);
      ctx.translate(txAlign, -base * 0.05 + (1 - t1) * 52 * config.energy);
      ctx.fillStyle = primaryTextColor;
      ctx.font = `700 ${Math.round(base * 0.105 * tScale)}px ${fontFamily}`;
      ctx.fillText(config.headline || 'Built for Speed', 0, 0);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = clamp01(t2 * 1.5);
      ctx.translate(txAlign, base * 0.055 + (1 - t2) * 32 * config.energy);
      ctx.fillStyle = theme.muted;
      ctx.font = `500 ${Math.round(base * 0.042 * tScale)}px ${fontFamily}`;
      ctx.fillText(config.subtitle || 'Motion UI animations with studio sound', 0, 0);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = clamp01(cardP * 1.5);
      const pw = cardW * 0.68;
      const ph = Math.max(54, base * 0.105 * hMul);
      ctx.translate(0, base * 0.21 + (1 - cardP) * 48 * config.energy);
      drawCardShell(ctx, -pw / 2, -ph / 2, pw, ph, Math.min(config.cornerRadius, ph / 2), theme, config);
      ctx.textAlign = 'center';
      ctx.fillStyle = primaryTextColor;
      ctx.font = `600 ${Math.round(ph * 0.32 * tScale)}px "JetBrains Mono", monospace`;
      ctx.fillText(`${config.metricValue || '$48,920'}  ·  ${config.metricDelta || '+142%'}`, 0, 1);
      ctx.restore();
    }

    ctx.restore(); // transform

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
