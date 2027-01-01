import type { SynthesizedAudio } from '../../audioEngine.ts';
import type { VectorProject, VectorSfxKind } from './types.ts';

function rand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function addSample(
  left: Float32Array,
  right: Float32Array,
  idx: number,
  val: number,
  pan = 0
) {
  if (idx < 0 || idx >= left.length) return;
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);
  left[idx] += val * gL;
  right[idx] += val * gR;
}

function renderSfxIntoBuffers(
  left: Float32Array,
  right: Float32Array,
  sr: number,
  kind: VectorSfxKind,
  startTime: number,
  gain: number,
  pan = 0
) {
  const startIdx = Math.floor(startTime * sr);
  if (kind === 'whoosh' || kind === 'marker-swoosh') {
    const dur = kind === 'marker-swoosh' ? 0.58 : 0.42;
    const len = Math.floor(dur * sr);
    let lp = 0;
    let bp = 0;
    for (let i = 0; i < len; i++) {
      const u = i / len;
      const env = Math.sin(Math.pow(u, kind === 'marker-swoosh' ? 0.65 : 0.85) * Math.PI);
      const noise = rand(i * 1.13 + startIdx * 0.01) * 2 - 1;
      const cutoff = kind === 'marker-swoosh' ? 0.08 + u * 0.34 : 0.04 + Math.sin(u * Math.PI) * 0.28;
      lp += cutoff * (noise - lp);
      bp += (cutoff * 0.55) * (lp - bp);
      const high = lp - bp;
      const sig = (kind === 'marker-swoosh' ? high * 1.25 : bp * 1.55) * env * gain * 0.82;
      addSample(left, right, startIdx + i, sig, pan + (u - 0.5) * 0.45);
    }
    return;
  }

  if (kind === 'pop') {
    const len = Math.floor(0.14 * sr);
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const freq = 260 + 520 * Math.exp(-t * 36);
      const env = Math.min(1, t / 0.004) * Math.exp(-t * 28);
      const sig = Math.sin(2 * Math.PI * freq * t) * env * gain * 0.85;
      addSample(left, right, startIdx + i, sig, pan);
    }
    return;
  }

  if (kind === 'click') {
    const len = Math.floor(0.055 * sr);
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const n = (rand(i * 3.17) * 2 - 1) * Math.exp(-t * 140);
      const tone = Math.sin(2 * Math.PI * 1950 * t) * Math.exp(-t * 95);
      addSample(left, right, startIdx + i, (n * 0.55 + tone * 0.65) * gain * 0.72, pan);
    }
    return;
  }

  if (kind === 'tick') {
    const len = Math.floor(0.04 * sr);
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const sig = Math.sin(2 * Math.PI * 1420 * t) * Math.exp(-t * 115) * gain * 0.6;
      addSample(left, right, startIdx + i, sig, pan);
    }
    return;
  }

  if (kind === 'impact') {
    const len = Math.floor(0.36 * sr);
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const freq = 52 + 125 * Math.exp(-t * 18);
      const body = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 9.5);
      const punch = (rand(i * 2.41) * 2 - 1) * Math.exp(-t * 68) * 0.25;
      addSample(left, right, startIdx + i, (body + punch) * gain * 0.92, pan * 0.25);
    }
    return;
  }

  // chime
  const len = Math.floor(0.95 * sr);
  const freqs = [587.33, 880, 1174.66];
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const attack = Math.min(1, t / 0.008);
    let sig = 0;
    for (let k = 0; k < freqs.length; k++) {
      sig += Math.sin(2 * Math.PI * freqs[k] * t) * Math.exp(-t * (4.2 + k * 1.4)) * (0.45 / (k + 1));
    }
    addSample(left, right, startIdx + i, sig * attack * gain * 0.85, pan);
  }
}

export function synthesizeVectorAudio(
  project: VectorProject,
  peakBuckets = 120,
  sampleRate = 44100
): SynthesizedAudio {
  const duration = Math.max(0.5, project.duration);
  const totalSamples = Math.max(1, Math.floor(duration * sampleRate));
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  if (!project.masterMuted && project.masterVolume > 0.001) {
    for (const trig of project.sfxTriggers) {
      if (trig.muted || trig.volume <= 0.001) continue;
      if (trig.time < 0 || trig.time > duration) continue;
      renderSfxIntoBuffers(
        left,
        right,
        sampleRate,
        trig.kind,
        trig.time,
        trig.volume * project.masterVolume,
        0
      );
    }
  }

  // Soft peak normalize to avoid clipping
  let maxPeak = 0;
  for (let i = 0; i < totalSamples; i++) {
    const p = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (p > maxPeak) maxPeak = p;
  }
  if (maxPeak > 0.92) {
    const g = 0.92 / maxPeak;
    for (let i = 0; i < totalSamples; i++) {
      left[i] *= g;
      right[i] *= g;
    }
  }

  // Waveform peaks for timeline
  const peaks: number[] = [];
  const step = Math.max(1, Math.floor(totalSamples / peakBuckets));
  for (let b = 0; b < peakBuckets; b++) {
    const s = b * step;
    const e = Math.min(totalSamples, s + step);
    let pk = 0;
    for (let i = s; i < e; i += Math.max(1, Math.floor(step / 32))) {
      const m = Math.max(Math.abs(left[i]), Math.abs(right[i]));
      if (m > pk) pk = m;
    }
    peaks.push(pk);
  }

  return { left, right, sampleRate, duration, peaks };
}

let previewCtx: AudioContext | null = null;

export function auditionVectorSfx(kind: VectorSfxKind, volume = 0.8) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!previewCtx || previewCtx.state === 'closed') previewCtx = new AudioCtx();
    if (previewCtx.state === 'suspended') previewCtx.resume().catch(() => {});
    const sr = previewCtx.sampleRate;
    const len = Math.floor(sr * 1.0);
    const left = new Float32Array(len);
    const right = new Float32Array(len);
    renderSfxIntoBuffers(left, right, sr, kind, 0.01, Math.max(0.05, Math.min(1, volume)), 0);
    const buf = previewCtx.createBuffer(2, len, sr);
    buf.getChannelData(0).set(left);
    buf.getChannelData(1).set(right);
    const src = previewCtx.createBufferSource();
    src.buffer = buf;
    src.connect(previewCtx.destination);
    src.start();
  } catch {
    // ignore preview errors
  }
}
