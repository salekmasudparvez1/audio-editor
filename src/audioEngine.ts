import type { AnimationTimeline } from './timeline.ts';
import type { SoundProfile, StudioConfig } from './types.ts';

// Deterministic fast PRNG
function createRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// RBJ Audio EQ Cookbook Biquad Filter (processes in-place or copy)
function applyBiquad(
  input: Float32Array,
  sampleRate: number,
  type: 'lowpass' | 'highpass' | 'bandpass' | 'peaking',
  freq: number,
  q: number,
  gainDb = 0
): Float32Array {
  const safeFreq = Math.max(40, Math.min(sampleRate * 0.46, freq));
  const w0 = (2 * Math.PI * safeFreq) / sampleRate;
  const cos = Math.cos(w0);
  const sin = Math.sin(w0);
  const alpha = sin / (2 * Math.max(0.1, q));
  const A = Math.pow(10, gainDb / 40);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let a0 = 1;
  let a1 = 0;
  let a2 = 0;

  if (type === 'lowpass') {
    b0 = (1 - cos) / 2;
    b1 = 1 - cos;
    b2 = (1 - cos) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cos;
    a2 = 1 - alpha;
  } else if (type === 'highpass') {
    b0 = (1 + cos) / 2;
    b1 = -(1 + cos);
    b2 = (1 + cos) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cos;
    a2 = 1 - alpha;
  } else if (type === 'bandpass') {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
    a0 = 1 + alpha;
    a1 = -2 * cos;
    a2 = 1 - alpha;
  } else {
    b0 = 1 + alpha * A;
    b1 = -2 * cos;
    b2 = 1 - alpha * A;
    a0 = 1 + alpha / A;
    a1 = -2 * cos;
    a2 = 1 - alpha / A;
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

// Create shaped pink-ish noise burst with sharp physical attack & exponential decay
function makeNoiseBurst(
  sampleRate: number,
  durationSec: number,
  attackMs: number,
  decayRate: number,
  rand: () => number
): Float32Array {
  const len = Math.max(8, Math.floor(sampleRate * durationSec));
  const out = new Float32Array(len);
  const attackSamples = Math.max(1, Math.floor((attackMs / 1000) * sampleRate));
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < len; i++) {
    const white = rand() * 2 - 1;
    // Light Paul Kellet pink filter for natural woody/plastic energy instead of harsh static
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.950 * b2 + white * 0.048;
    const pink = (b0 + b1 + b2 + white * 0.35) * 0.85;
    const t = i / sampleRate;
    const attack = i < attackSamples ? i / attackSamples : 1;
    const env = attack * Math.exp(-t * decayRate);
    out[i] = pink * env;
  }
  return out;
}

// Pitch-swept membrane/housing transient (NO tonal beep tail — dies in <18ms)
function makeBodyKnock(
  sampleRate: number,
  durationSec: number,
  startFreq: number,
  endFreq: number,
  decayRate: number
): Float32Array {
  const len = Math.max(8, Math.floor(sampleRate * durationSec));
  const out = new Float32Array(len);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    const ratio = Math.min(1, t / (durationSec * 0.35));
    const freq = startFreq + (endFreq - startFreq) * ratio;
    phase += (2 * Math.PI * freq) / sampleRate;
    const attack = Math.min(1, t / 0.0008);
    const env = attack * Math.exp(-t * decayRate);
    out[i] = Math.sin(phase) * env;
  }
  return out;
}

function addInto(dest: Float32Array, src: Float32Array, offsetSamples: number, gain: number): void {
  const start = Math.max(0, offsetSamples);
  const end = Math.min(dest.length, start + src.length);
  for (let i = start, j = 0; i < end; i++, j++) {
    dest[i] += src[j] * gain;
  }
}

// Approximate QWERTY horizontal key position (-0.7 left to +0.7 right) for natural stereo mic spread
function keyPanForChar(ch: string): number {
  const c = ch.toLowerCase();
  if (c === ' ' || c === '\n' || c === '\r') return 0;
  const left = '12345qwertasdfgzxcvb`~!';
  const mid = '67yuhjnm';
  const right = '890iopklj;:\'",./?[]{}()-_=+\\|';
  if (left.includes(c)) return -0.32 - (left.indexOf(c) % 4) * 0.05;
  if (mid.includes(c)) return -0.06 + (mid.indexOf(c) % 3) * 0.06;
  if (right.includes(c)) return 0.22 + (right.indexOf(c) % 5) * 0.05;
  return 0;
}

export type KeyVariant = 'alpha' | 'space' | 'enter' | 'punct';

function classifyKey(char: string): KeyVariant {
  if (char === ' ') return 'space';
  if (char === '\n' || char === '\r') return 'enter';
  if (/[()[\]{}<>:;.,=+\-*/'"`!@#$%^&|_?]/.test(char)) return 'punct';
  return 'alpha';
}

/**
 * Physically-inspired multi-layer mechanical keyboard foley synthesizer.
 * Models:
 *   1. Switch actuator transient / tactile bump (high-band crisp click, 2-5ms)
 *   2. Keycap PBT/ABS bottom-out impact (band-passed filtered noise, 8-22ms)
 *   3. Gasket/desk cavity thock (short pitch-swept low-mid knock, NO sine beep tail)
 *   4. Subtle upstroke rebound clack (~42-68ms later — critical for human realism)
 */
function buildRealisticKeyFoley(
  profile: SoundProfile,
  variant: KeyVariant,
  sampleRate: number,
  pitch: number,
  hardness: number, // 0.85..1.15
  rand: () => number
): Float32Array {
  if (profile === 'silent') return new Float32Array(0);

  const isSpace = variant === 'space';
  const isEnter = variant === 'enter';
  const isPunct = variant === 'punct';

  const keyPitch =
    pitch *
    (isSpace ? 0.72 : isEnter ? 0.8 : isPunct ? 1.07 : 1.0) *
    (0.95 + rand() * 0.1);

  // Total buffer holds bottom-out + natural key-up release (~85-130ms)
  const totalDur = isEnter ? 0.16 : isSpace ? 0.15 : 0.125;
  const out = new Float32Array(Math.floor(sampleRate * totalDur));

  // Randomize realistic upstroke release delay (42-70 ms)
  const upstrokeMs = isSpace ? 58 + rand() * 20 : isEnter ? 62 + rand() * 22 : 42 + rand() * 26;
  const upstrokeIdx = Math.floor((upstrokeMs / 1000) * sampleRate);

  if (profile === 'thocky') {
    // Deep, creamy, lubed linear switch + PBT keycap on gasket-mounted aluminum board
    // 1. Sub-body gasket thock (pitch drops instantly from 230 -> 98 Hz, zero ring)
    const body = makeBodyKnock(sampleRate, 0.045, 225 * keyPitch, 92 * keyPitch, 115);
    addInto(out, body, 0, (isSpace ? 0.88 : isEnter ? 0.8 : 0.62) * hardness);

    // 2. Warm hollow PBT plastic bottom-out knock (bandpass 420–920 Hz)
    const rawCap = makeNoiseBurst(sampleRate, 0.036, 0.45, 130, rand);
    const cap = applyBiquad(rawCap, sampleRate, 'bandpass', 640 * keyPitch, 1.35);
    addInto(out, cap, 0, (isSpace ? 1.65 : isEnter ? 1.55 : 1.35) * hardness);

    // 3. Soft woody mid-high marble transient (1.6–2.4 kHz, ultra tight 10ms)
    const rawSnap = makeNoiseBurst(sampleRate, 0.016, 0.25, 260, rand);
    const snap = applyBiquad(rawSnap, sampleRate, 'bandpass', 1850 * keyPitch, 1.8);
    addInto(out, snap, 0, 0.72 * hardness);

    // 4. Optional faint stabilizer micro-thud for space/enter
    if (isSpace || isEnter) {
      const stabRaw = makeNoiseBurst(sampleRate, 0.018, 0.5, 220, rand);
      const stab = applyBiquad(stabRaw, sampleRate, 'bandpass', 1350 * keyPitch, 1.6);
      addInto(out, stab, Math.floor(0.006 * sampleRate), 0.35);
    }

    // 5. Creamy muted upstroke top-out (higher, softer)
    const upRaw = makeNoiseBurst(sampleRate, 0.022, 0.4, 210, rand);
    const up = applyBiquad(upRaw, sampleRate, 'bandpass', 1280 * keyPitch, 1.5);
    addInto(out, up, upstrokeIdx, isSpace ? 0.34 : 0.26);

    return applyBiquad(out, sampleRate, 'lowpass', isSpace ? 3200 : 4800, 0.7);
  }

  if (profile === 'mechanical') {
    // Crisp tactile/studio mechanical switch (clear click + punchy body + realistic rebound)
    // 1. Tactile click snap (2.8–4.5 kHz)
    const clickRaw = makeNoiseBurst(sampleRate, 0.012, 0.15, 420, rand);
    const click = applyBiquad(clickRaw, sampleRate, 'bandpass', 3450 * keyPitch, 2.2);
    addInto(out, click, 0, 1.35 * hardness);

    // 2. ABS keycap knock (950–1550 Hz)
    const capRaw = makeNoiseBurst(sampleRate, 0.028, 0.3, 180, rand);
    const cap = applyBiquad(capRaw, sampleRate, 'bandpass', 1220 * keyPitch, 1.6);
    addInto(out, cap, Math.floor(0.0018 * sampleRate), (isSpace ? 1.5 : 1.25) * hardness);

    // 3. Switch housing bottom-out body
    const body = makeBodyKnock(sampleRate, 0.032, 270 * keyPitch, 118 * keyPitch, 145);
    addInto(out, body, Math.floor(0.0012 * sampleRate), isSpace ? 0.65 : isEnter ? 0.58 : 0.42);

    // 4. Subtle metallic spring/leaf tick
    const airRaw = makeNoiseBurst(sampleRate, 0.01, 0.1, 520, rand);
    const air = applyBiquad(airRaw, sampleRate, 'highpass', 4800, 0.8);
    addInto(out, air, 0, 0.45);

    // 5. Crisp upstroke clack
    const upRaw = makeNoiseBurst(sampleRate, 0.018, 0.2, 260, rand);
    const up = applyBiquad(upRaw, sampleRate, 'bandpass', 2400 * keyPitch, 1.7);
    addInto(out, up, upstrokeIdx, isSpace ? 0.38 : 0.3);

    return applyBiquad(out, sampleRate, 'lowpass', 7200, 0.7);
  }

  if (profile === 'laptop') {
    // Modern dry scissor-switch laptop keyboard (MacBook Pro studio close-mic)
    // Ultra-tight dry transient, very little low boom, zero ring
    const snapRaw = makeNoiseBurst(sampleRate, 0.012, 0.18, 360, rand);
    const snap = applyBiquad(snapRaw, sampleRate, 'bandpass', 1950 * keyPitch, 1.25);
    addInto(out, snap, 0, (isSpace ? 1.3 : 1.1) * hardness);

    const midRaw = makeNoiseBurst(sampleRate, 0.016, 0.3, 250, rand);
    const mid = applyBiquad(midRaw, sampleRate, 'bandpass', 880 * keyPitch, 1.3);
    addInto(out, mid, 0, isSpace ? 1.0 : 0.65);

    const body = makeBodyKnock(sampleRate, 0.02, 260 * keyPitch, 140 * keyPitch, 210);
    addInto(out, body, 0, isSpace ? 0.44 : 0.24);

    // Delicate quiet release tick
    const upRaw = makeNoiseBurst(sampleRate, 0.01, 0.2, 390, rand);
    const up = applyBiquad(upRaw, sampleRate, 'bandpass', 2600 * keyPitch, 1.4);
    addInto(out, up, Math.floor(upstrokeIdx * 0.75), 0.2);

    return applyBiquad(out, sampleRate, 'lowpass', 5800, 0.7);
  }

  if (profile === 'typewriter') {
    // Vintage mechanical typewriter hammer strike (double transient + woody carriage)
    const strikeRaw = makeNoiseBurst(sampleRate, 0.018, 0.12, 290, rand);
    const strike = applyBiquad(strikeRaw, sampleRate, 'bandpass', 2650 * keyPitch, 1.9);
    addInto(out, strike, 0, 1.35 * hardness);

    // Paper/platen slap 4ms after hammer release
    const platenRaw = makeNoiseBurst(sampleRate, 0.026, 0.2, 165, rand);
    const platen = applyBiquad(platenRaw, sampleRate, 'bandpass', 920 * keyPitch, 1.4);
    addInto(out, platen, Math.floor(0.004 * sampleRate), isSpace ? 1.55 : 1.25);

    const body = makeBodyKnock(sampleRate, 0.036, 195 * keyPitch, 88 * keyPitch, 125);
    addInto(out, body, Math.floor(0.003 * sampleRate), isEnter ? 0.72 : 0.52);

    // Authentic subtle high metallic carriage ping on enter only
    if (isEnter) {
      const bellLen = Math.floor(sampleRate * 0.28);
      const bell = new Float32Array(bellLen);
      for (let i = 0; i < bellLen; i++) {
        const t = i / sampleRate;
        const env = Math.min(1, t / 0.0015) * Math.exp(-t * 14);
        bell[i] =
          (Math.sin(2 * Math.PI * 2480 * t) * 0.6 +
            Math.sin(2 * Math.PI * 4952 * t) * 0.25) *
          env;
      }
      const bellPad = new Float32Array(Math.max(out.length, bellLen + Math.floor(0.015 * sampleRate)));
      bellPad.set(out);
      addInto(bellPad, bell, Math.floor(0.015 * sampleRate), 0.18);
      return bellPad;
    }

    // Mechanical arm return tick
    const retRaw = makeNoiseBurst(sampleRate, 0.014, 0.2, 300, rand);
    const ret = applyBiquad(retRaw, sampleRate, 'bandpass', 1800 * keyPitch, 1.6);
    addInto(out, ret, upstrokeIdx, 0.25);

    return applyBiquad(out, sampleRate, 'lowpass', 6400, 0.7);
  }

  // 'synth-pulse' — Tasteful soft minimal glass/marimba typing tick (no harsh laser beeps)
  const pluckLen = Math.floor(sampleRate * 0.075);
  const scaleFreqs = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
  const base = scaleFreqs[Math.floor(rand() * scaleFreqs.length)] * (isSpace ? 0.5 : isEnter ? 0.75 : 1.0);
  const pluck = new Float32Array(pluckLen);
  for (let i = 0; i < pluckLen; i++) {
    const t = i / sampleRate;
    const attack = Math.min(1, t / 0.003);
    const env = attack * Math.exp(-t * 54);
    pluck[i] =
      (Math.sin(2 * Math.PI * base * t) * 0.72 +
        Math.sin(2 * Math.PI * base * 2 * t) * 0.16 * Math.exp(-t * 95)) *
      env;
  }
  const brushRaw = makeNoiseBurst(sampleRate, 0.015, 0.3, 280, rand);
  const brush = applyBiquad(brushRaw, sampleRate, 'bandpass', 1900, 1.5);
  addInto(out, pluck, 0, 0.42);
  addInto(out, brush, 0, 0.45);
  return applyBiquad(out, sampleRate, 'lowpass', 4200, 0.7);
}

// Tasteful modern studio UI pop (filtered wooden puff instead of cheesy sine sweep)
function makePopSample(sampleRate: number, rand: () => number): Float32Array {
  const dur = 0.09;
  const out = new Float32Array(Math.floor(sampleRate * dur));
  const body = makeBodyKnock(sampleRate, 0.075, 190, 420, 48);
  const puffRaw = makeNoiseBurst(sampleRate, 0.03, 1.5, 150, rand);
  const puff = applyBiquad(puffRaw, sampleRate, 'bandpass', 950, 1.6);
  addInto(out, body, 0, 0.36);
  addInto(out, puff, 0, 0.35);
  return applyBiquad(out, sampleRate, 'lowpass', 2600, 0.7);
}

// Warm subtle Rhodes-style studio completion chord
function makeChimeSample(sampleRate: number): Float32Array {
  const dur = 0.95;
  const len = Math.floor(sampleRate * dur);
  const out = new Float32Array(len);
  const notes = [392.0, 493.88, 587.33, 739.99]; // Gmaj7 — warm, classy, non-cheesy
  notes.forEach((freq, idx) => {
    const startOffset = Math.floor(idx * 0.032 * sampleRate);
    for (let i = startOffset; i < len; i++) {
      const t = (i - startOffset) / sampleRate;
      const attack = Math.min(1, t / 0.012);
      const env = attack * Math.exp(-t * 4.4);
      const v =
        Math.sin(2 * Math.PI * freq * t) * 0.55 +
        Math.sin(2 * Math.PI * (freq * 2) * t) * 0.14 * Math.exp(-t * 9);
      out[i] += v * env * 0.24;
    }
  });
  return applyBiquad(out, sampleRate, 'lowpass', 3200, 0.7);
}

// Mix mono clip into stereo channels with equal-power pan + ultra-subtle desk early reflection
function mixStereo(
  left: Float32Array,
  right: Float32Array,
  clip: Float32Array,
  startSec: number,
  sampleRate: number,
  gain: number,
  pan: number,
  addRoom = true
): void {
  if (clip.length === 0 || gain <= 0) return;
  const clampedPan = Math.max(-0.85, Math.min(0.85, pan));
  const angle = (clampedPan + 1) * (Math.PI / 4);
  const gL = Math.cos(angle) * gain;
  const gR = Math.sin(angle) * gain;

  const startIdx = Math.max(0, Math.floor(startSec * sampleRate));
  const end = Math.min(left.length, startIdx + clip.length);
  for (let i = startIdx, j = 0; i < end; i++, j++) {
    left[i] += clip[j] * gL;
    right[i] += clip[j] * gR;
  }

  // Subtle close-mic desk reflection (3.5ms L, 5.2ms R at ~11% level for real physical space)
  if (addRoom) {
    const dL = startIdx + Math.floor(0.0035 * sampleRate);
    const dR = startIdx + Math.floor(0.0052 * sampleRate);
    const endL = Math.min(left.length, dL + clip.length);
    const endR = Math.min(right.length, dR + clip.length);
    for (let i = dL, j = 0; i < endL; i++, j++) {
      left[i] += clip[j] * gR * 0.1;
    }
    for (let i = dR, j = 0; i < endR; i++, j++) {
      right[i] += clip[j] * gL * 0.1;
    }
  }
}

// Clean transparent studio ceiling (keeps transients crisp instead of squashing everything with tanh)
function softLimit(x: number): number {
  const abs = Math.abs(x);
  if (abs <= 0.82) return x;
  const sign = x < 0 ? -1 : 1;
  return sign * (0.82 + 0.16 * Math.tanh((abs - 0.82) / 0.25));
}

export interface SynthesizedAudio {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  duration: number;
  peaks: number[];
}

export function synthesizeTimelineAudio(
  timeline: AnimationTimeline,
  config: StudioConfig,
  peakBins = 128
): SynthesizedAudio {
  const sampleRate = config.sampleRate;
  const totalSamples = Math.max(1, Math.floor(sampleRate * timeline.totalDuration));
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);
  const rand = createRng(config.seed + 1337);

  // Subtle warm low-passed electric-piano ambient pad (if toggled)
  if (config.enableAmbientPad && config.ambientVolume > 0 && config.soundProfile !== 'silent') {
    const padL = new Float32Array(totalSamples);
    const padR = new Float32Array(totalSamples);
    const chords = [
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [110.0, 130.81, 164.81, 196.0],  // Am7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [98.0, 123.47, 146.83, 174.61],  // G7
    ];
    const chordLen = 3.4;
    const fadeOutStart = Math.max(0, timeline.totalDuration - 1.2);
    for (let i = 0; i < totalSamples; i++) {
      const t = i / sampleRate;
      const chordIdx = Math.floor(t / chordLen) % chords.length;
      const chordPos = (t % chordLen) / chordLen;
      const chordEnv = Math.sin(Math.PI * Math.min(1, chordPos * 0.94 + 0.03));
      const masterEnv =
        Math.min(1, t / 0.8) *
        (t > fadeOutStart ? Math.max(0, 1 - (t - fadeOutStart) / 1.2) : 1);
      const freqs = chords[chordIdx];
      let vl = 0;
      let vr = 0;
      for (let c = 0; c < freqs.length; c++) {
        const w = c === 0 ? 0.34 : 0.2;
        vl += Math.sin(2 * Math.PI * (freqs[c] * 0.9985) * t) * w;
        vr += Math.sin(2 * Math.PI * (freqs[c] * 1.0015) * t) * w;
      }
      const env = chordEnv * masterEnv * config.ambientVolume * 0.14;
      padL[i] = vl * env;
      padR[i] = vr * env;
    }
    const warmL = applyBiquad(padL, sampleRate, 'lowpass', 780, 0.7);
    const warmR = applyBiquad(padR, sampleRate, 'lowpass', 780, 0.7);
    for (let i = 0; i < totalSamples; i++) {
      left[i] += warmL[i];
      right[i] += warmR[i];
    }
  }

  if (config.soundProfile !== 'silent') {
    if (config.enableIntroPop) {
      mixStereo(left, right, makePopSample(sampleRate, rand), timeline.introPopTime, sampleRate, 0.58, 0, true);
    }

    // Pre-build a small pool of physically-varied key foley variations per type for ultra-fast rendering
    // while keeping rich natural variety (no two consecutive keys feel copy-pasted!)
    const poolSize = 8;
    const pitchSpread = 0.18 * config.pitchVariance;
    const pools: Record<KeyVariant, Float32Array[]> = {
      alpha: [],
      space: [],
      enter: [],
      punct: [],
    };
    (['alpha', 'space', 'enter', 'punct'] as KeyVariant[]).forEach((variant) => {
      for (let p = 0; p < poolSize; p++) {
        const pitch = 1 + (rand() * 2 - 1) * pitchSpread;
        const hardness = 0.88 + rand() * 0.24;
        pools[variant].push(
          buildRealisticKeyFoley(config.soundProfile, variant, sampleRate, pitch, hardness, rand)
        );
      }
    });

    // Subtle velocity rhythm: downbeats and word starts hit slightly firmer
    let lastPoolIdx = -1;
    let prevChar = ' ';
    for (const ks of timeline.keystrokes) {
      const variant = classifyKey(ks.char);
      let idx = Math.floor(rand() * poolSize);
      if (idx === lastPoolIdx) idx = (idx + 1) % poolSize;
      lastPoolIdx = idx;

      const clip = pools[variant][idx];
      const isWordStart = prevChar === ' ' && ks.char !== ' ';
      const dynAccent = isWordStart ? 1.12 : variant === 'space' ? 1.06 : 0.84 + rand() * 0.28;
      const pan = keyPanForChar(ks.char);
      mixStereo(left, right, clip, ks.time, sampleRate, config.keyVolume * 0.88 * dynAccent, pan, true);
      prevChar = ks.char;
    }

    if (config.enableEnterKey) {
      for (let i = 0; i < timeline.enterTimes.length; i++) {
        const t = timeline.enterTimes[i];
        const clip = pools.enter[i % poolSize];
        mixStereo(left, right, clip, t, sampleRate, config.enterVolume * 0.96, 0.24, true);
      }
    }

    if (config.enableOutroChime) {
      mixStereo(left, right, makeChimeSample(sampleRate), timeline.chimeTime, sampleRate, 0.56, 0, false);
    }
  }

  // Clean transparent studio normalization: find pre-master peak so every switch profile
  // (even delicate laptop keys) hits a crisp, consistent studio loudness without clipping.
  let rawPeak = 0;
  for (let i = 0; i < totalSamples; i++) {
    const m = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (m > rawPeak) rawPeak = m;
  }
  const normGain = rawPeak > 0.01 ? Math.min(3.2, 0.88 / rawPeak) : 1;

  // Final master gain + clean transparent soft-knee limiter (preserves crisp punch!)
  const master = config.masterVolume * normGain;
  for (let i = 0; i < totalSamples; i++) {
    left[i] = softLimit(left[i] * master);
    right[i] = softLimit(right[i] * master);
  }

  // Peak extraction for the visual timeline waveform
  const peaks: number[] = new Array(peakBins).fill(0);
  const binSize = Math.max(1, Math.floor(totalSamples / peakBins));
  for (let b = 0; b < peakBins; b++) {
    const start = b * binSize;
    const end = Math.min(totalSamples, start + binSize);
    let maxVal = 0;
    const stride = Math.max(1, Math.floor((end - start) / 160));
    for (let i = start; i < end; i += stride) {
      const m = Math.max(Math.abs(left[i]), Math.abs(right[i]));
      if (m > maxVal) maxVal = m;
    }
    peaks[b] = Math.min(1, maxVal);
  }

  return {
    left,
    right,
    sampleRate,
    duration: timeline.totalDuration,
    peaks,
  };
}

function writeAscii(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

export function encodeWavBlob(audio: SynthesizedAudio): Blob {
  const { left, right, sampleRate } = audio;
  const numChannels = 2;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = left.length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < left.length; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, Math.trunc(l * 32767), true);
    view.setInt16(offset + 2, Math.trunc(r * 32767), true);
    offset += 4;
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export function toAudioBuffer(ctx: BaseAudioContext, audio: SynthesizedAudio): AudioBuffer {
  const buf = ctx.createBuffer(2, audio.left.length, audio.sampleRate);
  buf.getChannelData(0).set(audio.left);
  buf.getChannelData(1).set(audio.right);
  return buf;
}

export function playSfxPreview(
  kind: 'burst' | 'key' | 'space' | 'enter' | 'pop' | 'chime',
  config: StudioConfig
): void {
  if (config.soundProfile === 'silent') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  const ctx = new AudioCtx();
  const sampleRate = ctx.sampleRate;
  const rand = createRng(Math.floor(Math.random() * 100000) + 7);
  const spread = 0.16 * config.pitchVariance;

  let left: Float32Array;
  let right: Float32Array;

  if (kind === 'burst') {
    // Realistic 1.3s typing phrase ("def run():\n") so you hear stereo pan, rhythm, spacebar & enter!
    const phrase = 'def run(x):';
    const totalLen = Math.floor(sampleRate * 1.45);
    left = new Float32Array(totalLen);
    right = new Float32Array(totalLen);
    let t = 0.03;
    for (let i = 0; i < phrase.length; i++) {
      const ch = phrase[i];
      const clip = buildRealisticKeyFoley(
        config.soundProfile,
        classifyKey(ch),
        sampleRate,
        1 + (rand() * 2 - 1) * spread,
        0.9 + rand() * 0.22,
        rand
      );
      mixStereo(left, right, clip, t, sampleRate, config.keyVolume * 0.9, keyPanForChar(ch), true);
      t += (ch === ' ' ? 0.115 : 0.068) + rand() * 0.042;
    }
    const enterClip = buildRealisticKeyFoley(config.soundProfile, 'enter', sampleRate, 1, 1.0, rand);
    mixStereo(left, right, enterClip, t + 0.06, sampleRate, config.enterVolume * 0.95, 0.24, true);
  } else if (kind === 'pop') {
    const c = makePopSample(sampleRate, rand);
    left = new Float32Array(c.length + 1024);
    right = new Float32Array(left.length);
    mixStereo(left, right, c, 0, sampleRate, 0.65, 0, true);
  } else if (kind === 'chime') {
    const c = makeChimeSample(sampleRate);
    left = new Float32Array(c.length);
    right = new Float32Array(c.length);
    mixStereo(left, right, c, 0, sampleRate, 0.62, 0, false);
  } else {
    const variant: KeyVariant = kind === 'space' ? 'space' : kind === 'enter' ? 'enter' : 'alpha';
    const c = buildRealisticKeyFoley(
      config.soundProfile,
      variant,
      sampleRate,
      1 + (rand() * 2 - 1) * spread,
      1.0,
      rand
    );
    left = new Float32Array(c.length + 1024);
    right = new Float32Array(left.length);
    const vol = kind === 'enter' ? config.enterVolume : config.keyVolume;
    mixStereo(left, right, c, 0, sampleRate, vol * 0.95, kind === 'enter' ? 0.22 : 0, true);
  }

  let rawPeak = 0;
  for (let i = 0; i < left.length; i++) {
    const m = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (m > rawPeak) rawPeak = m;
  }
  const normGain = rawPeak > 0.01 ? Math.min(3.2, 0.88 / rawPeak) : 1;

  for (let i = 0; i < left.length; i++) {
    left[i] = softLimit(left[i] * config.masterVolume * normGain);
    right[i] = softLimit(right[i] * config.masterVolume * normGain);
  }

  const buf = ctx.createBuffer(2, left.length, sampleRate);
  buf.getChannelData(0).set(left);
  buf.getChannelData(1).set(right);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(ctx.destination);
  src.onended = () => {
    ctx.close().catch(() => {});
  };
  src.start();
}
