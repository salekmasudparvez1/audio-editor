import { toAudioBuffer, type SynthesizedAudio } from '../../audioEngine.ts';
import type { ExportProgress, ExportResult } from '../../exporter.ts';
import { MotionCanvasRenderer } from './motionRenderer.ts';
import type { MotionConfig } from './types.ts';

function pickMime(): { mimeType: string; extension: string } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', extension: 'webm' };
  }
  const options = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4' },
    { mimeType: 'video/mp4', extension: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
  ];
  for (const o of options) {
    if (MediaRecorder.isTypeSupported(o.mimeType)) return o;
  }
  return { mimeType: 'video/webm', extension: 'webm' };
}

export async function exportMotionVideo(
  config: MotionConfig,
  audio: SynthesizedAudio,
  onProgress: (p: ExportProgress) => void,
  signal: AbortSignal
): Promise<ExportResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Your browser does not support video recording export.');
  }
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const canvas = document.createElement('canvas');
  canvas.width = config.width;
  canvas.height = config.height;
  const renderer = new MotionCanvasRenderer();
  renderer.renderFrame(canvas, config, 0, { drawSafeZones: false, scale: 1 });

  const stream = canvas.captureStream(config.fps);
  const { mimeType, extension } = pickMime();

  let audioCtx: AudioContext | null = null;
  let audioSrc: AudioBufferSourceNode | null = null;
  if (config.soundPalette !== 'silent' && audio.left.length > 0) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
      const dest = audioCtx.createMediaStreamDestination();
      const buf = toAudioBuffer(audioCtx, audio);
      audioSrc = audioCtx.createBufferSource();
      audioSrc.buffer = buf;
      audioSrc.connect(dest);
      dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    }
  }

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: Math.round(config.videoBitrateMbps * 1_000_000),
    audioBitsPerSecond: config.soundPalette === 'silent' ? undefined : 128_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise<ExportResult>((resolve, reject) => {
    let rafId = 0;
    let settled = false;
    let framesRendered = 0;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      try { audioSrc?.stop(); } catch { /* ignore */ }
      audioCtx?.close().catch(() => {});
      stream.getTracks().forEach((t) => t.stop());
    };

    signal.addEventListener(
      'abort',
      () => {
        if (settled) return;
        settled = true;
        try { if (recorder.state !== 'inactive') recorder.stop(); } catch { /* ignore */ }
        cleanup();
        reject(new Error('Export cancelled.'));
      },
      { once: true }
    );

    recorder.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Video encoder encountered an error.'));
    };

    recorder.onstop = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      resolve({
        blob,
        url,
        mimeType,
        extension,
        filename: `motion_${config.scene}_${config.width}x${config.height}.${extension}`,
        durationSec: config.duration,
        sizeBytes: blob.size,
      });
    };

    const startWall = performance.now();
    recorder.start(250);
    audioSrc?.start();

    const tick = () => {
      if (settled) return;
      const elapsed = (performance.now() - startWall) / 1000;
      const clamped = Math.min(config.duration, elapsed);
      renderer.renderFrame(canvas, config, clamped, { drawSafeZones: false, scale: 1 });
      framesRendered++;
      onProgress({
        progress: Math.min(1, clamped / config.duration),
        currentTime: clamped,
        totalDuration: config.duration,
        framesRendered,
      });
      if (elapsed >= config.duration + 0.08) {
        if (recorder.state !== 'inactive') recorder.stop();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  });
}

export function exportMotionSnapshotPng(config: MotionConfig, timeSec: number): void {
  const canvas = document.createElement('canvas');
  const renderer = new MotionCanvasRenderer();
  renderer.renderFrame(canvas, config, timeSec, { drawSafeZones: false, scale: 1 });
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `motion_${config.scene}_${config.width}x${config.height}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
