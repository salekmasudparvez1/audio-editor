import type { SynthesizedAudio } from './audioEngine.ts';
import type { AnimationTimeline } from './timeline.ts';
import type { StudioConfig } from './types.ts';

export interface KeySlice {
  left: Float32Array;
  right: Float32Array;
  peak: number;
  zcr: number; // Zero-crossing rate proxy for brightness (low = deeper/warmer for space & enter)
}

export interface RecordedSample {
  name: string;
  sampleRate: number;
  duration: number;
  left: Float32Array;
  right: Float32Array;
  activeStart: number;
  activeEnd: number;
  slices: KeySlice[];
  warmSlices: KeySlice[];
}

function createRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function resampleChannel(
  data: Float32Array,
  fromRate: number,
  toRate: number
): Float32Array {
  if (fromRate === toRate) return data;
  const ratio = fromRate / toRate;
  const outLen = Math.max(1, Math.round(data.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const i0 = Math.floor(pos);
    const i1 = Math.min(data.length - 1, i0 + 1);
    const frac = pos - i0;
    out[i] = data[i0] * (1 - frac) + data[i1] * frac;
  }
  return out;
}

function computeZeroCrossingRate(data: Float32Array): number {
  if (data.length < 2) return 0;
  let crossings = 0;
  for (let i = 1; i < data.length; i++) {
    if ((data[i - 1] >= 0 && data[i] < 0) || (data[i - 1] < 0 && data[i] >= 0)) {
      crossings++;
    }
  }
  return crossings / data.length;
}

/**
 * Extracts crisp individual keystroke transients from a real recorded typing file.
 * Preserves the exact authentic room tone, mic character, and keycap acoustics.
 */
function extractKeySlices(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number
): { slices: KeySlice[]; warmSlices: KeySlice[]; activeStart: number; activeEnd: number } {
  const winSize = Math.max(16, Math.floor(sampleRate * 0.005)); // 5ms RMS window
  const hopSize = Math.max(8, Math.floor(sampleRate * 0.0025)); // 2.5ms hop
  const frames: number[] = [];
  let maxRms = 0;

  for (let i = 0; i + winSize < left.length; i += hopSize) {
    let sumSq = 0;
    for (let j = 0; j < winSize; j++) {
      const m = 0.5 * (Math.abs(left[i + j]) + Math.abs(right[i + j]));
      sumSq += m * m;
    }
    const rms = Math.sqrt(sumSq / winSize);
    frames.push(rms);
    if (rms > maxRms) maxRms = rms;
  }

  if (maxRms < 1e-4) {
    return { slices: [], warmSlices: [], activeStart: 0, activeEnd: left.length / sampleRate };
  }

  // Trim leading/trailing silence for clean looping
  const silenceThresh = maxRms * 0.05;
  let firstActiveFrame = 0;
  let lastActiveFrame = frames.length - 1;
  while (firstActiveFrame < frames.length && frames[firstActiveFrame] < silenceThresh) firstActiveFrame++;
  while (lastActiveFrame > firstActiveFrame && frames[lastActiveFrame] < silenceThresh) lastActiveFrame--;
  const activeStart = Math.max(0, (firstActiveFrame * hopSize) / sampleRate - 0.01);
  const activeEnd = Math.min(left.length / sampleRate, (lastActiveFrame * hopSize) / sampleRate + 0.04);

  // Adaptive onset detector: finds sharp rises above local floor
  const onsetThresh = maxRms * 0.14;
  const minGapFrames = Math.ceil((0.068 * sampleRate) / hopSize); // >= 68ms between distinct hits
  const onsetIndices: number[] = [];
  let lastOnset = -minGapFrames;

  for (let f = 2; f < frames.length - 2; f++) {
    if (f - lastOnset < minGapFrames) continue;
    const prev = frames[f - 2];
    const curr = frames[f];
    const next = frames[f + 1];
    const rise = curr - prev;
    const isPeakRise = curr >= onsetThresh && rise > maxRms * 0.075 && curr >= frames[f - 1] && (curr >= next || frames[f + 2] >= curr);
    if (isPeakRise) {
      onsetIndices.push(f);
      lastOnset = f;
    }
  }

  const preAttackSamples = Math.floor(sampleRate * 0.008); // Keep crisp 8ms pre-attack
  const maxSliceSamples = Math.floor(sampleRate * 0.145);  // Clean tail without overlapping next key
  const minSliceSamples = Math.floor(sampleRate * 0.035);
  const fadeInSamples = Math.floor(sampleRate * 0.002);
  const fadeOutSamples = Math.floor(sampleRate * 0.016);

  const slices: KeySlice[] = [];

  for (let k = 0; k < onsetIndices.length; k++) {
    const startSample = Math.max(0, onsetIndices[k] * hopSize - preAttackSamples);
    const nextStartSample =
      k + 1 < onsetIndices.length
        ? Math.max(startSample + minSliceSamples, onsetIndices[k + 1] * hopSize - preAttackSamples)
        : left.length;
    const endSample = Math.min(left.length, startSample + maxSliceSamples, nextStartSample);
    const len = endSample - startSample;
    if (len < minSliceSamples) continue;

    const sL = new Float32Array(len);
    const sR = new Float32Array(len);
    let peak = 0;

    for (let i = 0; i < len; i++) {
      let env = 1;
      if (i < fadeInSamples) env = i / fadeInSamples;
      else if (i > len - fadeOutSamples) env = (len - i) / fadeOutSamples;
      const l = left[startSample + i] * env;
      const r = right[startSample + i] * env;
      sL[i] = l;
      sR[i] = r;
      const a = Math.max(Math.abs(l), Math.abs(r));
      if (a > peak) peak = a;
    }

    // Filter out tiny quiet bumps
    if (peak < maxRms * 0.45) continue;

    // Normalize each slice gently toward consistent volume while preserving subtle dynamics
    const targetPeak = 0.85;
    const gentleNorm = Math.pow(targetPeak / peak, 0.55);
    for (let i = 0; i < len; i++) {
      sL[i] *= gentleNorm;
      sR[i] *= gentleNorm;
    }

    slices.push({
      left: sL,
      right: sR,
      peak: peak * gentleNorm,
      zcr: computeZeroCrossingRate(sL),
    });
  }

  // Deepest/warmest hits (lowest ZCR) work great for Spacebar & Enter!
  const warmSlices = [...slices].sort((a, b) => a.zcr - b.zcr).slice(0, Math.max(2, Math.ceil(slices.length * 0.35)));

  return { slices, warmSlices, activeStart, activeEnd };
}

function decodeBufferToSample(decoded: AudioBuffer, name: string): RecordedSample {
  const sampleRate = decoded.sampleRate;
  const ch0 = decoded.getChannelData(0);
  const ch1 = decoded.numberOfChannels > 1 ? decoded.getChannelData(1) : ch0;

  // Copy into clean standalone Float32Arrays
  const left = new Float32Array(ch0);
  const right = new Float32Array(ch1);

  // Normalize master clip softly so peaks never exceed 0.94 (prevents MP3 >1.0 inter-sample clip)
  let maxPeak = 0;
  for (let i = 0; i < left.length; i++) {
    const a = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (a > maxPeak) maxPeak = a;
  }
  if (maxPeak > 0.001) {
    const gain = 0.92 / maxPeak;
    for (let i = 0; i < left.length; i++) {
      left[i] *= gain;
      right[i] *= gain;
    }
  }

  const { slices, warmSlices, activeStart, activeEnd } = extractKeySlices(left, right, sampleRate);

  return {
    name,
    sampleRate,
    duration: decoded.duration,
    left,
    right,
    activeStart,
    activeEnd,
    slices,
    warmSlices,
  };
}

let cachedDefaultPromise: Promise<RecordedSample> | null = null;

export function loadDefaultTypingSample(): Promise<RecordedSample> {
  if (!cachedDefaultPromise) {
    cachedDefaultPromise = fetch('/typing.mp3')
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load /typing.mp3 (${res.status})`);
        return res.arrayBuffer();
      })
      .then(async (arrayBuf) => {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        try {
          const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
          return decodeBufferToSample(decoded, 'typing.mp3');
        } finally {
          ctx.close().catch(() => {});
        }
      })
      .catch((err) => {
        cachedDefaultPromise = null;
        throw err;
      });
  }
  return cachedDefaultPromise;
}

export async function decodeCustomAudioFile(file: File): Promise<RecordedSample> {
  const arrayBuf = await file.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
    return decodeBufferToSample(decoded, file.name);
  } finally {
    ctx.close().catch(() => {});
  }
}

function mixResampled(
  destL: Float32Array,
  destR: Float32Array,
  srcL: Float32Array,
  srcR: Float32Array,
  startIdx: number,
  rate: number,
  gain: number
): void {
  const maxOutLen = Math.floor((srcL.length - 1) / rate);
  const end = Math.min(destL.length, startIdx + maxOutLen);
  for (let i = Math.max(0, startIdx); i < end; i++) {
    const srcPos = (i - startIdx) * rate;
    const i0 = Math.floor(srcPos);
    const i1 = i0 + 1;
    const frac = srcPos - i0;
    const l = srcL[i0] * (1 - frac) + srcL[i1] * frac;
    const r = srcR[i0] * (1 - frac) + srcR[i1] * frac;
    destL[i] += l * gain;
    destR[i] += r * gain;
  }
}

function softClip(x: number): number {
  const a = Math.abs(x);
  if (a <= 0.88) return x;
  const s = x < 0 ? -1 : 1;
  return s * (0.88 + 0.1 * Math.tanh((a - 0.88) / 0.2));
}

export function synthesizeFromRecordedSample(
  sample: RecordedSample,
  timeline: AnimationTimeline,
  config: StudioConfig,
  peakBins = 128
): SynthesizedAudio {
  const targetSr = config.sampleRate;
  const totalSamples = Math.max(1, Math.floor(targetSr * timeline.totalDuration));
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);
  const rand = createRng(config.seed + 909);

  // Resample once if output sampleRate differs from MP3 sampleRate (usually 44100 == 44100!)
  const srRatio = sample.sampleRate / targetSr;
  const useSlices = config.samplePlaybackMode === 'slices' && sample.slices.length >= 2;

  if (useSlices) {
    // Place genuine extracted keystroke transients locked to every timeline keystroke!
    let lastIdx = -1;
    let prevChar = ' ';

    for (const ks of timeline.keystrokes) {
      const isSpace = ks.char === ' ';
      const pool = isSpace && sample.warmSlices.length > 0 ? sample.warmSlices : sample.slices;
      let idx = Math.floor(rand() * pool.length);
      if (pool.length > 1 && idx === lastIdx) idx = (idx + 1) % pool.length;
      lastIdx = idx;

      const slice = pool[idx];
      // Very subtle human pitch variation (never chipmunky — stays authentically true to typing.mp3!)
      const pitchJitter = 1 + (rand() * 2 - 1) * 0.055 * config.pitchVariance;
      const rate = srRatio * (isSpace ? 0.9 * pitchJitter : pitchJitter);

      const isWordStart = prevChar === ' ' && !isSpace;
      const dynGain = config.keyVolume * (isSpace ? 1.04 : isWordStart ? 1.06 : 0.86 + rand() * 0.22);
      const startIdx = Math.floor(ks.time * targetSr);

      mixResampled(left, right, slice.left, slice.right, startIdx, rate, dynGain);
      prevChar = ks.char;
    }

    if (config.enableEnterKey) {
      const enterPool = sample.warmSlices.length > 0 ? sample.warmSlices : sample.slices;
      for (let i = 0; i < timeline.enterTimes.length; i++) {
        const slice = enterPool[i % enterPool.length];
        const startIdx = Math.floor(timeline.enterTimes[i] * targetSr);
        mixResampled(left, right, slice.left, slice.right, startIdx, srRatio * 0.86, config.enterVolume * 1.08);
      }
    }
  } else {
    // Original Continuous Loop mode: plays the raw, un-chopped typing.mp3 gated smoothly to active typing lines!
    const srcL = resampleChannel(sample.left, sample.sampleRate, targetSr);
    const srcR = resampleChannel(sample.right, sample.sampleRate, targetSr);
    const actStartIdx = Math.max(0, Math.floor(sample.activeStart * targetSr));
    const actEndIdx = Math.min(srcL.length, Math.max(actStartIdx + 100, Math.floor(sample.activeEnd * targetSr)));
    const loopLen = Math.max(100, actEndIdx - actStartIdx);

    // Build smooth line-activity gain envelope so typing pauses feel natural
    const activeEnv = new Float32Array(totalSamples);
    for (const line of timeline.lines) {
      if (line.isBlank) continue;
      const s = Math.max(0, Math.floor(line.startTime * targetSr));
      const e = Math.min(totalSamples, Math.ceil(line.endTime * targetSr));
      for (let i = s; i < e; i++) activeEnv[i] = 1;
    }
    // Smooth attack/release (15ms attack, 60ms tail release)
    const atk = Math.floor(targetSr * 0.015);
    const rel = Math.floor(targetSr * 0.06);
    let smooth = 0;
    const atkCoef = 1 / Math.max(1, atk);
    const relCoef = 1 / Math.max(1, rel);

    let readPos = 0;
    const xfade = Math.min(Math.floor(targetSr * 0.045), Math.floor(loopLen * 0.15));

    for (let i = 0; i < totalSamples; i++) {
      const target = activeEnv[i];
      if (target > smooth) smooth = Math.min(1, smooth + atkCoef);
      else smooth = Math.max(0, smooth - relCoef);

      if (smooth <= 0.001) continue;

      const idx = actStartIdx + readPos;
      let sampleL = srcL[idx];
      let sampleR = srcR[idx];

      // Subtle wrap crossfade so looping typing.mp3 never clicks
      if (readPos >= loopLen - xfade) {
        const t = (readPos - (loopLen - xfade)) / xfade;
        const wrapIdx = actStartIdx + Math.floor(t * xfade);
        sampleL = sampleL * (1 - t) + srcL[wrapIdx] * t;
        sampleR = sampleR * (1 - t) + srcR[wrapIdx] * t;
      }

      const g = smooth * config.keyVolume;
      left[i] += sampleL * g;
      right[i] += sampleR * g;

      readPos = (readPos + 1) % loopLen;
    }
  }

  // Optional gentle ambient pad (same clean filter if user enables it)
  if (config.enableAmbientPad && config.ambientVolume > 0) {
    const chords = [
      [130.81, 164.81, 196.0, 246.94],
      [110.0, 130.81, 164.81, 196.0],
      [146.83, 174.61, 220.0, 261.63],
      [98.0, 123.47, 146.83, 174.61],
    ];
    const chordLen = 3.4;
    const fadeOutStart = Math.max(0, timeline.totalDuration - 1.2);
    for (let i = 0; i < totalSamples; i++) {
      const t = i / targetSr;
      const chordIdx = Math.floor(t / chordLen) % chords.length;
      const chordPos = (t % chordLen) / chordLen;
      const chordEnv = Math.sin(Math.PI * Math.min(1, chordPos * 0.94 + 0.03));
      const masterEnv =
        Math.min(1, t / 0.8) * (t > fadeOutStart ? Math.max(0, 1 - (t - fadeOutStart) / 1.2) : 1);
      const freqs = chords[chordIdx];
      let vl = 0;
      let vr = 0;
      for (let c = 0; c < freqs.length; c++) {
        const w = c === 0 ? 0.34 : 0.2;
        vl += Math.sin(2 * Math.PI * (freqs[c] * 0.9985) * t) * w;
        vr += Math.sin(2 * Math.PI * (freqs[c] * 1.0015) * t) * w;
      }
      const env = chordEnv * masterEnv * config.ambientVolume * 0.11;
      left[i] += vl * env;
      right[i] += vr * env;
    }
  }

  // Final master gain + clean soft ceiling
  const master = config.masterVolume;
  for (let i = 0; i < totalSamples; i++) {
    left[i] = softClip(left[i] * master);
    right[i] = softClip(right[i] * master);
  }

  // Waveform peaks for timeline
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
    sampleRate: targetSr,
    duration: timeline.totalDuration,
    peaks,
  };
}

export function playRecordedSamplePreview(
  sample: RecordedSample,
  kind: 'raw' | 'burst' | 'key' | 'space' | 'enter',
  config: StudioConfig
): void {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;
  const ctx = new AudioCtx();

  let srcL: Float32Array;
  let srcR: Float32Array;

  if (kind === 'raw' || sample.slices.length < 2) {
    srcL = sample.left;
    srcR = sample.right;
  } else if (kind === 'burst') {
    const totalLen = Math.floor(sample.sampleRate * 1.45);
    srcL = new Float32Array(totalLen);
    srcR = new Float32Array(totalLen);
    const rand = createRng(Math.floor(Math.random() * 10000));
    let t = 0.02;
    const phrase = 'def run(x):';
    let last = -1;
    for (let i = 0; i < phrase.length; i++) {
      const isSp = phrase[i] === ' ';
      const pool = isSp && sample.warmSlices.length > 0 ? sample.warmSlices : sample.slices;
      let idx = Math.floor(rand() * pool.length);
      if (pool.length > 1 && idx === last) idx = (idx + 1) % pool.length;
      last = idx;
      const sl = pool[idx];
      mixResampled(
        srcL,
        srcR,
        sl.left,
        sl.right,
        Math.floor(t * sample.sampleRate),
        isSp ? 0.9 : 1 + (rand() * 2 - 1) * 0.05 * config.pitchVariance,
        config.keyVolume
      );
      t += (isSp ? 0.12 : 0.072) + rand() * 0.04;
    }
    const enterSl = sample.warmSlices[0] ?? sample.slices[0];
    mixResampled(srcL, srcR, enterSl.left, enterSl.right, Math.floor((t + 0.06) * sample.sampleRate), 0.86, config.enterVolume);
  } else {
    const isWarm = kind === 'space' || kind === 'enter';
    const pool = isWarm && sample.warmSlices.length > 0 ? sample.warmSlices : sample.slices;
    const sl = pool[Math.floor(Math.random() * pool.length)];
    srcL = sl.left;
    srcR = sl.right;
  }

  const outL = new Float32Array(srcL.length);
  const outR = new Float32Array(srcR.length);
  for (let i = 0; i < srcL.length; i++) {
    outL[i] = softClip(srcL[i] * config.masterVolume);
    outR[i] = softClip(srcR[i] * config.masterVolume);
  }

  const buf = ctx.createBuffer(2, outL.length, sample.sampleRate);
  buf.getChannelData(0).set(outL);
  buf.getChannelData(1).set(outR);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(ctx.destination);
  src.onended = () => ctx.close().catch(() => {});
  src.start();
}
