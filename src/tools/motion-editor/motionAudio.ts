import type { SynthesizedAudio } from '../../audioEngine.ts';
import type { MotionConfig, MotionCue, MotionSoundPalette } from './types.ts';

function createRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function applyBiquad(
  input: Float32Array,
  sampleRate: number,
  type: 'lowpass' | 'highpass' | 'bandpass',
  freq: number,
  q: number
): Float32Array {
  const safeFreq = Math.max(40, Math.min(sampleRate * 0.45, freq));
  const w0 = (2 * Math.PI * safeFreq) / sampleRate;
  const cos = Math.cos(w0);
  const sin = Math.sin(w0);
  const alpha = sin / (2 * Math.max(0.15, q));
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  if (type === 'lowpass') {
    b0 = (1 - cos) / 2;
    b1 = 1 - cos;
    b2 = (1 - cos) / 2;
  } else if (type === 'highpass') {
    b0 = (1 + cos) / 2;
    b1 = -(1 + cos);
    b2 = (1 + cos) / 2;
  } else {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
  }
  const nb0 = b0 / a0;
  const nb1 = b1 / a0;
  const nb2 = b2 / a0;
  const na1 = a1 / a0;
  const na2 = a2 / a0;
  const out = new Float32Array(input.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x0 = input[i];
    const y0 = nb0 * x0 + nb1 * x1 + nb2 * x2 - na1 * y1 - na2 * y2;
    out[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return out;
}

// Builds sample-accurate cue markers for every visual motion event in a scene
export function buildMotionCues(config: MotionConfig): MotionCue[] {
  const d = Math.max(2.5, config.duration);
  const s = (ratio: number) => ratio * d;

  switch (config.scene) {
    case 'notifications':
      return [
        { time: s(0.05), kind: 'whoosh', intensity: 0.72, pan: -0.25, pitch: 0.95 },
        { time: s(0.11), kind: 'pop', intensity: 0.9, pan: -0.15, pitch: 1.0 },
        { time: s(0.28), kind: 'whoosh', intensity: 0.65, pan: 0.25, pitch: 1.08 },
        { time: s(0.34), kind: 'pop', intensity: 0.95, pan: 0.15, pitch: 1.12 },
        { time: s(0.51), kind: 'whoosh', intensity: 0.7, pan: -0.1, pitch: 1.18 },
        { time: s(0.57), kind: 'pop', intensity: 1.0, pan: 0.0, pitch: 1.24 },
        { time: s(0.62), kind: 'chime', intensity: 0.78, pan: 0.0, pitch: 1.0 },
      ];
    case 'metric-counter': {
      const cues: MotionCue[] = [
        { time: s(0.04), kind: 'whoosh', intensity: 0.85, pan: 0, pitch: 0.88 },
        { time: s(0.12), kind: 'impact', intensity: 0.62, pan: 0, pitch: 0.95 },
      ];
      // Subtle accelerating counter roll ticks
      const ticks = 10;
      for (let i = 0; i < ticks; i++) {
        const t = s(0.2 + (i / ticks) * 0.44);
        cues.push({
          time: t,
          kind: 'tick',
          intensity: 0.4 + (i / ticks) * 0.35,
          pan: -0.2 + (i / ticks) * 0.4,
          pitch: 0.92 + (i / ticks) * 0.32,
        });
      }
      cues.push(
        { time: s(0.66), kind: 'pop', intensity: 0.95, pan: 0.2, pitch: 1.25 },
        { time: s(0.7), kind: 'chime', intensity: 0.85, pan: 0, pitch: 1.08 }
      );
      return cues;
    }
    case 'command-palette': {
      const cues: MotionCue[] = [
        { time: s(0.05), kind: 'whoosh', intensity: 0.8, pan: 0, pitch: 1.05 },
        { time: s(0.1), kind: 'pop', intensity: 0.85, pan: 0, pitch: 0.96 },
      ];
      for (let i = 0; i < 8; i++) {
        cues.push({
          time: s(0.2 + i * 0.045),
          kind: 'click',
          intensity: 0.58 + (i % 2) * 0.14,
          pan: -0.25 + (i / 8) * 0.5,
          pitch: 0.96 + (i % 3) * 0.06,
        });
      }
      cues.push(
        { time: s(0.61), kind: 'tick', intensity: 0.72, pan: 0, pitch: 1.1 },
        { time: s(0.72), kind: 'toggle', intensity: 0.9, pan: 0.1, pitch: 1.15 },
        { time: s(0.76), kind: 'chime', intensity: 0.65, pan: 0, pitch: 1.0 }
      );
      return cues;
    }
    case 'toggle-panel':
      return [
        { time: s(0.04), kind: 'whoosh', intensity: 0.78, pan: 0, pitch: 0.92 },
        { time: s(0.18), kind: 'toggle', intensity: 0.92, pan: -0.2, pitch: 0.96 },
        { time: s(0.35), kind: 'toggle', intensity: 0.95, pan: 0.0, pitch: 1.08 },
        { time: s(0.52), kind: 'toggle', intensity: 1.0, pan: 0.2, pitch: 1.2 },
        { time: s(0.66), kind: 'pop', intensity: 0.75, pan: 0, pitch: 1.15 },
        { time: s(0.71), kind: 'chime', intensity: 0.7, pan: 0, pitch: 1.05 },
      ];
    case 'checkout-success':
      return [
        { time: s(0.05), kind: 'whoosh', intensity: 0.75, pan: 0, pitch: 0.95 },
        { time: s(0.22), kind: 'click', intensity: 1.0, pan: 0, pitch: 0.9 },
        { time: s(0.3), kind: 'tick', intensity: 0.45, pan: -0.15, pitch: 1.1 },
        { time: s(0.39), kind: 'tick', intensity: 0.48, pan: 0.15, pitch: 1.16 },
        { time: s(0.48), kind: 'tick', intensity: 0.52, pan: -0.1, pitch: 1.22 },
        { time: s(0.56), kind: 'impact', intensity: 0.8, pan: 0, pitch: 1.0 },
        { time: s(0.58), kind: 'pop', intensity: 1.0, pan: 0, pitch: 1.25 },
        { time: s(0.62), kind: 'chime', intensity: 0.95, pan: 0, pitch: 1.0 },
      ];
    case 'kinetic-title':
      return [
        { time: s(0.04), kind: 'whoosh', intensity: 0.92, pan: -0.2, pitch: 0.85 },
        { time: s(0.11), kind: 'impact', intensity: 0.78, pan: 0, pitch: 0.88 },
        { time: s(0.24), kind: 'whoosh', intensity: 0.72, pan: 0.2, pitch: 1.12 },
        { time: s(0.34), kind: 'pop', intensity: 0.85, pan: 0.15, pitch: 1.05 },
        { time: s(0.52), kind: 'tick', intensity: 0.65, pan: 0.25, pitch: 1.2 },
        { time: s(0.62), kind: 'chime', intensity: 0.8, pan: 0, pitch: 1.02 },
      ];
  }
}

function makeWhoosh(sr: number, palette: MotionSoundPalette, pitch: number, rand: () => number): Float32Array {
  const dur = palette === 'cinematic-tech' ? 0.36 : palette === 'minimal-studio' ? 0.16 : 0.24;
  const len = Math.floor(sr * dur);
  const raw = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / len;
    const env = Math.pow(Math.sin(Math.PI * t), 1.6);
    raw[i] = (rand() * 2 - 1) * env;
  }
  const baseFreq = palette === 'cinematic-tech' ? 520 : palette === 'playful-pop' ? 1150 : 780;
  // Time-varying resonant sweep simulated by crossfading low/mid/high filtered bands
  const lo = applyBiquad(raw, sr, 'bandpass', baseFreq * 0.45 * pitch, 1.4);
  const hi = applyBiquad(raw, sr, 'bandpass', baseFreq * 2.1 * pitch, 1.6);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const mix = i / len;
    out[i] = (lo[i] * (1 - mix) + hi[i] * mix) * 1.4;
  }
  if (palette === 'cinematic-tech') {
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const f = (88 + 65 * t) * pitch;
      phase += (2 * Math.PI * f) / sr;
      out[i] += Math.sin(phase) * Math.sin(Math.PI * t) * 0.22;
    }
  }
  return out;
}

function makePop(sr: number, palette: MotionSoundPalette, pitch: number): Float32Array {
  const dur = palette === 'playful-pop' ? 0.12 : 0.085;
  const len = Math.floor(sr * dur);
  const out = new Float32Array(len);
  let phase = 0;
  const startF = palette === 'playful-pop' ? 320 : palette === 'apple-clean' ? 280 : 220;
  const endF = palette === 'playful-pop' ? 760 : palette === 'apple-clean' ? 520 : 410;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const p = Math.min(1, t / (dur * 0.5));
    const freq = (startF + (endF - startF) * p) * pitch;
    phase += (2 * Math.PI * freq) / sr;
    const env = Math.min(1, t / 0.002) * Math.exp(-t * (palette === 'playful-pop' ? 36 : 52));
    out[i] = Math.sin(phase) * env * 0.65;
  }
  return applyBiquad(out, sr, 'lowpass', palette === 'apple-clean' ? 1900 : 2800, 0.7);
}

function makeClick(sr: number, palette: MotionSoundPalette, pitch: number, rand: () => number): Float32Array {
  const dur = 0.032;
  const len = Math.floor(sr * dur);
  const raw = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    raw[i] = (rand() * 2 - 1) * Math.exp(-t * 280);
  }
  const f = palette === 'minimal-studio' ? 2400 : palette === 'playful-pop' ? 3100 : 1950;
  return applyBiquad(raw, sr, 'bandpass', f * pitch, 2.0);
}

function makeToggle(sr: number, palette: MotionSoundPalette, pitch: number, rand: () => number): Float32Array {
  const len = Math.floor(sr * 0.075);
  const out = new Float32Array(len);
  const c1 = makeClick(sr, palette, pitch * 0.9, rand);
  const c2 = makePop(sr, palette, pitch * 1.15);
  for (let i = 0; i < c1.length && i < len; i++) out[i] += c1[i] * 1.4;
  const offset = Math.floor(sr * 0.012);
  for (let i = 0; i < c2.length && i + offset < len; i++) out[i + offset] += c2[i] * 0.72;
  return out;
}

function makeImpact(sr: number, palette: MotionSoundPalette, pitch: number): Float32Array {
  const dur = palette === 'cinematic-tech' ? 0.42 : 0.24;
  const len = Math.floor(sr * dur);
  const out = new Float32Array(len);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const freq = (135 * Math.exp(-t * 14) + 42) * pitch;
    phase += (2 * Math.PI * freq) / sr;
    const env = Math.min(1, t / 0.004) * Math.exp(-t * (palette === 'cinematic-tech' ? 8.5 : 14));
    out[i] = Math.sin(phase) * env * 0.78;
  }
  return out;
}

function makeChime(sr: number, palette: MotionSoundPalette, pitch: number): Float32Array {
  const dur = palette === 'cinematic-tech' ? 1.1 : 0.75;
  const len = Math.floor(sr * dur);
  const out = new Float32Array(len);
  const chord =
    palette === 'playful-pop'
      ? [523.25, 659.25, 783.99, 1046.5]
      : palette === 'cinematic-tech'
      ? [293.66, 440.0, 554.37, 659.25]
      : [392.0, 493.88, 587.33, 739.99];
  chord.forEach((f, idx) => {
    const off = Math.floor(idx * (palette === 'playful-pop' ? 0.042 : 0.028) * sr);
    for (let i = off; i < len; i++) {
      const t = (i - off) / sr;
      const env = Math.min(1, t / 0.008) * Math.exp(-t * 4.8);
      out[i] += Math.sin(2 * Math.PI * f * pitch * t) * env * 0.23;
    }
  });
  return applyBiquad(out, sr, 'lowpass', palette === 'cinematic-tech' ? 3800 : 2800, 0.7);
}

function mixCue(
  left: Float32Array,
  right: Float32Array,
  clip: Float32Array,
  startSec: number,
  sr: number,
  gain: number,
  pan: number
) {
  const angle = (Math.max(-0.85, Math.min(0.85, pan)) + 1) * (Math.PI / 4);
  const gL = Math.cos(angle) * gain;
  const gR = Math.sin(angle) * gain;
  const start = Math.max(0, Math.floor(startSec * sr));
  const end = Math.min(left.length, start + clip.length);
  for (let i = start, j = 0; i < end; i++, j++) {
    left[i] += clip[j] * gL;
    right[i] += clip[j] * gR;
  }
}

export function synthesizeMotionAudio(
  config: MotionConfig,
  cues: MotionCue[],
  peakBins = 128
): SynthesizedAudio {
  const sr = config.sampleRate;
  const totalSamples = Math.max(1, Math.floor(sr * config.duration));
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);
  const rand = createRng(config.scene.length * 919 + Math.round(config.duration * 100));

  if (config.soundPalette !== 'silent') {
    for (const cue of cues) {
      const p = cue.pitch ?? 1;
      if (cue.kind === 'whoosh') {
        mixCue(left, right, makeWhoosh(sr, config.soundPalette, p, rand), cue.time, sr, cue.intensity * config.whooshVolume * 0.9, cue.pan);
      } else if (cue.kind === 'pop') {
        mixCue(left, right, makePop(sr, config.soundPalette, p), cue.time, sr, cue.intensity * config.uiClickVolume * 0.88, cue.pan);
      } else if (cue.kind === 'click' || cue.kind === 'tick') {
        const gain = (cue.kind === 'tick' ? 0.9 : 1.45) * cue.intensity * config.uiClickVolume;
        mixCue(left, right, makeClick(sr, config.soundPalette, p, rand), cue.time, sr, gain, cue.pan);
      } else if (cue.kind === 'toggle') {
        mixCue(left, right, makeToggle(sr, config.soundPalette, p, rand), cue.time, sr, cue.intensity * config.uiClickVolume * 0.95, cue.pan);
      } else if (cue.kind === 'impact') {
        mixCue(left, right, makeImpact(sr, config.soundPalette, p), cue.time, sr, cue.intensity * config.chimeVolume * 0.85, cue.pan);
      } else if (cue.kind === 'chime') {
        mixCue(left, right, makeChime(sr, config.soundPalette, p), cue.time, sr, cue.intensity * config.chimeVolume * 0.78, cue.pan);
      }
    }
  }

  let rawPeak = 0;
  for (let i = 0; i < totalSamples; i++) {
    rawPeak = Math.max(rawPeak, Math.abs(left[i]), Math.abs(right[i]));
  }
  const norm = rawPeak > 0.01 ? Math.min(2.6, 0.88 / rawPeak) : 1;
  const master = config.masterVolume * norm;
  for (let i = 0; i < totalSamples; i++) {
    const l = left[i] * master;
    const r = right[i] * master;
    left[i] = Math.abs(l) <= 0.86 ? l : Math.sign(l) * (0.86 + 0.12 * Math.tanh((Math.abs(l) - 0.86) / 0.25));
    right[i] = Math.abs(r) <= 0.86 ? r : Math.sign(r) * (0.86 + 0.12 * Math.tanh((Math.abs(r) - 0.86) / 0.25));
  }

  const peaks: number[] = new Array(peakBins).fill(0);
  const binSize = Math.max(1, Math.floor(totalSamples / peakBins));
  for (let b = 0; b < peakBins; b++) {
    const start = b * binSize;
    const end = Math.min(totalSamples, start + binSize);
    let m = 0;
    const stride = Math.max(1, Math.floor((end - start) / 140));
    for (let i = start; i < end; i += stride) {
      m = Math.max(m, Math.abs(left[i]), Math.abs(right[i]));
    }
    peaks[b] = Math.min(1, m);
  }

  return { left, right, sampleRate: sr, duration: config.duration, peaks };
}

export function playMotionSfxCue(kind: MotionCue['kind'], config: MotionConfig): void {
  if (config.soundPalette === 'silent') return;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;
  const ctx = new AudioCtx();
  const sr = ctx.sampleRate;
  const rand = createRng(Math.floor(Math.random() * 10000));
  const clip =
    kind === 'whoosh'
      ? makeWhoosh(sr, config.soundPalette, 1, rand)
      : kind === 'pop'
      ? makePop(sr, config.soundPalette, 1)
      : kind === 'click' || kind === 'tick'
      ? makeClick(sr, config.soundPalette, 1, rand)
      : kind === 'toggle'
      ? makeToggle(sr, config.soundPalette, 1, rand)
      : kind === 'impact'
      ? makeImpact(sr, config.soundPalette, 1)
      : makeChime(sr, config.soundPalette, 1);

  const buf = ctx.createBuffer(1, clip.length, sr);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < clip.length; i++) {
    ch[i] = Math.max(-0.95, Math.min(0.95, clip[i] * config.masterVolume * 1.1));
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(ctx.destination);
  src.onended = () => ctx.close().catch(() => {});
  src.start();
}
