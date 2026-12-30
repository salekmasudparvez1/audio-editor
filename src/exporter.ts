import { toAudioBuffer, type SynthesizedAudio } from './audioEngine.ts';
import { CodeCanvasRenderer } from './renderer.ts';
import type { AnimationTimeline } from './timeline.ts';
import type { StudioConfig } from './types.ts';

export interface ExportProgress {
  progress: number; // 0..1
  currentTime: number;
  totalDuration: number;
  framesRendered: number;
}

export interface ExportResult {
  blob: Blob;
  url: string;
  mimeType: string;
  extension: string;
  filename: string;
  durationSec: number;
  sizeBytes: number;
}

function pickSupportedMimeType(): { mimeType: string; extension: string } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', extension: 'webm' };
  }
  const candidates: Array<{ mimeType: string; extension: string }> = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4' },
    { mimeType: 'video/mp4', extension: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: 'video/webm', extension: 'webm' };
}

export function estimateVideoSizeMb(config: StudioConfig, durationSec: number): number {
  const videoBytes = (config.videoBitrateMbps * 1_000_000 * durationSec) / 8;
  const audioBytes = config.soundProfile === 'silent' ? 0 : (128_000 * durationSec) / 8;
  return (videoBytes + audioBytes) / (1024 * 1024);
}

export async function exportCodeVideo(
  config: StudioConfig,
  timeline: AnimationTimeline,
  audio: SynthesizedAudio,
  onProgress: (p: ExportProgress) => void,
  signal: AbortSignal
): Promise<ExportResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Your browser does not support video recording export.');
  }

  // Ensure fonts are fully loaded before capturing frames
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const offCanvas = document.createElement('canvas');
  offCanvas.width = config.width;
  offCanvas.height = config.height;

  const renderer = new CodeCanvasRenderer();
  renderer.resetScroll();
  // Render initial frame synchronously so captureStream starts with valid pixels
  renderer.renderFrame(offCanvas, config, timeline, 0, { drawSafeZones: false, scale: 1 });

  const stream = offCanvas.captureStream(config.fps);
  const { mimeType, extension } = pickSupportedMimeType();

  // Mux synthesized Web Audio track cleanly into the stream
  let audioCtx: AudioContext | null = null;
  let audioSrc: AudioBufferSourceNode | null = null;
  if (config.soundProfile !== 'silent' && audio.left.length > 0) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
      const dest = audioCtx.createMediaStreamDestination();
      const buf = toAudioBuffer(audioCtx, audio);
      audioSrc = audioCtx.createBufferSource();
      audioSrc.buffer = buf;
      audioSrc.connect(dest);
      dest.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
    }
  }

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: Math.round(config.videoBitrateMbps * 1_000_000),
    audioBitsPerSecond: config.soundProfile === 'silent' ? undefined : 128_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  return new Promise<ExportResult>((resolve, reject) => {
    let rafId = 0;
    let settled = false;
    let framesRendered = 0;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (audioSrc) {
        try {
          audioSrc.stop();
        } catch {
          // ignore
        }
      }
      if (audioCtx) {
        audioCtx.close().catch(() => {});
      }
      stream.getTracks().forEach((t) => t.stop());
    };

    const handleAbort = () => {
      if (settled) return;
      settled = true;
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        // ignore
      }
      cleanup();
      reject(new Error('Export cancelled.'));
    };

    signal.addEventListener('abort', handleAbort, { once: true });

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
      const baseName = (config.filename || 'code-reel').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '') || 'code-reel';
      resolve({
        blob,
        url,
        mimeType,
        extension,
        filename: `${baseName}_${config.width}x${config.height}.${extension}`,
        durationSec: timeline.totalDuration,
        sizeBytes: blob.size,
      });
    };

    const startWall = performance.now();
    recorder.start(250);
    if (audioSrc) {
      audioSrc.start();
    }

    const tick = () => {
      if (settled) return;
      const elapsedSec = (performance.now() - startWall) / 1000;
      const clamped = Math.min(timeline.totalDuration, elapsedSec);

      renderer.renderFrame(offCanvas, config, timeline, clamped, { drawSafeZones: false, scale: 1 });
      framesRendered++;

      onProgress({
        progress: Math.min(1, clamped / timeline.totalDuration),
        currentTime: clamped,
        totalDuration: timeline.totalDuration,
        framesRendered,
      });

      if (elapsedSec >= timeline.totalDuration + 0.08) {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}

export function exportSnapshotPng(
  config: StudioConfig,
  timeline: AnimationTimeline,
  timeSec: number
): void {
  const canvas = document.createElement('canvas');
  const renderer = new CodeCanvasRenderer();
  renderer.resetScroll();
  // Step once at target time
  renderer.renderFrame(canvas, config, timeline, timeSec, { drawSafeZones: false, scale: 1 });
  const dataUrl = canvas.toDataURL('image/png');
  const baseName = (config.filename || 'code-reel').replace(/[^\w-]+/g, '_');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `${baseName}_${config.width}x${config.height}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
