import type { StudioConfig } from './types.ts';

export interface TimelineKeystroke {
  time: number;
  lineIndex: number;
  charIndex: number; // 0-based count revealed after this keystroke
  char: string;
}

export interface TimelineLine {
  lineIndex: number;
  text: string;
  isBlank: boolean;
  startTime: number;
  endTime: number;
  enterTime: number;
  keystrokes: TimelineKeystroke[];
}

export interface AnimationTimeline {
  lines: TimelineLine[];
  keystrokes: TimelineKeystroke[];
  enterTimes: number[];
  introPopTime: number;
  contentStartTime: number;
  typingEndTime: number;
  chimeTime: number;
  totalDuration: number;
  totalChars: number;
  estimatedWpm: number;
}

function createRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function buildTimeline(config: StudioConfig): AnimationTimeline {
  const rawLines = config.code.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const linesText = rawLines.length > 0 ? rawLines : [''];

  const safeLineDur = Math.max(0.12, Math.min(5.0, config.secondsPerLine || 0.6));
  const safePause = Math.max(0, Math.min(3.0, config.pauseBetweenLines || 0.2));
  const introDur = Math.max(0, Math.min(1.5, config.introDuration || 0.3));
  const outroHold = Math.max(0.4, Math.min(5.0, config.outroHold || 1.2));
  const humanize = Math.max(0, Math.min(1, config.humanizeTiming));

  const rand = createRng(config.seed + linesText.length * 17);

  const lines: TimelineLine[] = [];
  const allKeystrokes: TimelineKeystroke[] = [];
  const enterTimes: number[] = [];

  const contentStartTime = introDur + 0.05;
  let cursorTime = contentStartTime;
  let totalChars = 0;

  for (let lineIndex = 0; lineIndex < linesText.length; lineIndex++) {
    const raw = linesText[lineIndex];
    const isBlank = raw.trim().length === 0;

    if (isBlank) {
      const startTime = cursorTime;
      const blankPause = Math.min(safePause * 0.65, 0.14);
      const endTime = startTime + blankPause;
      lines.push({
        lineIndex,
        text: raw,
        isBlank: true,
        startTime,
        endTime,
        enterTime: endTime,
        keystrokes: [],
      });
      cursorTime = endTime;
      continue;
    }

    // Preserve indentation immediately so typing starts cleanly on the line's text
    const trimmedLen = raw.trimStart().length;
    const indentLen = raw.length - trimmedLen;
    const typeChars = Math.max(trimmedLen, 1);
    totalChars += trimmedLen;

    // Slight proportional adjustment so short lines feel snappier while respecting secondsPerLine
    const lineScale = 0.65 + 0.35 * Math.min(1.3, typeChars / 26);
    const actualLineDur = safeLineDur * lineScale;
    const startTime = cursorTime;
    const lineKeystrokes: TimelineKeystroke[] = [];

    if (config.animationStyle === 'typewriter') {
      const baseStep = actualLineDur / typeChars;
      let t = startTime;
      for (let i = 0; i < typeChars; i++) {
        const ch = raw[indentLen + i] ?? ' ';
        const jitter = (rand() - 0.5) * baseStep * 0.9 * humanize;
        const pauseBoost =
          humanize > 0 && (ch === ' ' || ch === '(' || ch === ':' || ch === '.' || ch === ',')
            ? baseStep * 0.25 * humanize
            : 0;
        t = Math.max(startTime, t + (i === 0 ? 0 : baseStep + jitter + pauseBoost));
        const ks: TimelineKeystroke = {
          time: t,
          lineIndex,
          charIndex: indentLen + i + 1,
          char: ch,
        };
        lineKeystrokes.push(ks);
        allKeystrokes.push(ks);
      }
      const endTime = Math.max(startTime + actualLineDur, t + baseStep * 0.3);
      const enterTime = endTime + 0.03;
      enterTimes.push(enterTime);
      lines.push({
        lineIndex,
        text: raw,
        isBlank: false,
        startTime,
        endTime,
        enterTime,
        keystrokes: lineKeystrokes,
      });
      cursorTime = endTime + safePause;
    } else if (config.animationStyle === 'word-burst') {
      // Split visible content into word chunks
      const visible = raw.slice(indentLen);
      const parts = visible.match(/\S+\s*/g) ?? [visible];
      const step = actualLineDur / Math.max(parts.length, 1);
      let acc = indentLen;
      parts.forEach((part, idx) => {
        acc += part.length;
        const ks: TimelineKeystroke = {
          time: startTime + idx * step,
          lineIndex,
          charIndex: acc,
          char: part.trim()[0] ?? ' ',
        };
        lineKeystrokes.push(ks);
        allKeystrokes.push(ks);
      });
      const endTime = startTime + actualLineDur;
      const enterTime = endTime + 0.03;
      enterTimes.push(enterTime);
      lines.push({
        lineIndex,
        text: raw,
        isBlank: false,
        startTime,
        endTime,
        enterTime,
        keystrokes: lineKeystrokes,
      });
      cursorTime = endTime + safePause;
    } else {
      // line-reveal, token-cascade, fade-wipe: soft subtle rhythmic ticks per line
      const tickCount = Math.min(Math.max(2, Math.round(typeChars / 7)), 6);
      const step = actualLineDur / tickCount;
      for (let idx = 0; idx < tickCount; idx++) {
        const ks: TimelineKeystroke = {
          time: startTime + idx * step,
          lineIndex,
          charIndex: Math.min(raw.length, indentLen + Math.ceil(((idx + 1) / tickCount) * typeChars)),
          char: '•',
        };
        lineKeystrokes.push(ks);
        allKeystrokes.push(ks);
      }
      const endTime = startTime + actualLineDur;
      const enterTime = endTime + 0.02;
      enterTimes.push(enterTime);
      lines.push({
        lineIndex,
        text: raw,
        isBlank: false,
        startTime,
        endTime,
        enterTime,
        keystrokes: lineKeystrokes,
      });
      cursorTime = endTime + safePause;
    }
  }

  const typingEndTime = cursorTime;
  const chimeTime = typingEndTime + 0.08;
  const totalDuration = Math.max(1.5, chimeTime + outroHold);
  const typingSpan = Math.max(0.5, typingEndTime - contentStartTime);
  const estimatedWpm = Math.round((totalChars / 5) / (typingSpan / 60));

  return {
    lines,
    keystrokes: allKeystrokes,
    enterTimes,
    introPopTime: 0.02,
    contentStartTime,
    typingEndTime,
    chimeTime,
    totalDuration,
    totalChars,
    estimatedWpm,
  };
}
