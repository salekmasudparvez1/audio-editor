export type SupportedLanguage =
  | 'python'
  | 'typescript'
  | 'javascript'
  | 'rust'
  | 'go'
  | 'bash'
  | 'json';

export type CodeThemeId =
  | 'midnight'
  | 'tokyo-night'
  | 'nord'
  | 'catppuccin'
  | 'monokai'
  | 'light-paper';

export type WindowChromeStyle = 'macos' | 'minimal' | 'terminal' | 'none';

export type BackdropStyle = 'slate-gradient' | 'midnight-mesh' | 'obsidian-solid' | 'blueprint-grid' | 'paper-light' | 'aurora-subtle';

export type AnimationStyle =
  | 'typewriter'
  | 'line-reveal'
  | 'token-cascade'
  | 'word-burst'
  | 'fade-wipe';

export type CursorStyle = 'beam' | 'block' | 'underline' | 'none';

export type EasingStyle = 'spring' | 'ease-out' | 'linear';

export type SoundProfile =
  | 'real-sample'
  | 'thocky'
  | 'mechanical'
  | 'laptop'
  | 'typewriter'
  | 'synth-pulse'
  | 'silent';

export type SamplePlaybackMode = 'slices' | 'loop';

export type CpuPresetId = 'eco' | 'balanced' | 'studio';

export type ShadowQuality = 'off' | 'fast' | 'high';

export type ScreenPresetId = 'reels-9-16' | 'shorts-720' | 'youtube-16-9' | 'hd-16-9' | 'square-1-1' | 'portrait-4-5' | 'custom';

export type InspectorTab = 'code' | 'stage' | 'motion' | 'audio' | 'cpu';

export interface StudioConfig {
  // Code & Window
  code: string;
  language: SupportedLanguage;
  filename: string;
  theme: CodeThemeId;
  chrome: WindowChromeStyle;
  showLineNumbers: boolean;
  wordWrap: boolean;

  // Stage & Screen Size
  screenPreset: ScreenPresetId;
  width: number;
  height: number;
  paddingX: number;
  paddingY: number;
  windowRadius: number;
  backdrop: BackdropStyle;
  showSafeZones: boolean;
  watermarkText: string;

  // Typography
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  fontWeight: 400 | 500 | 600 | 700;
  tabSize: number;

  // Animation / Motion
  animationStyle: AnimationStyle;
  cursorStyle: CursorStyle;
  secondsPerLine: number;
  pauseBetweenLines: number;
  introDuration: number;
  outroHold: number;
  easing: EasingStyle;
  humanizeTiming: number; // 0..1
  autoScroll: boolean;
  dimInactiveLines: boolean;
  highlightActiveLine: boolean;
  seed: number;

  // Audio Synthesis
  soundProfile: SoundProfile;
  samplePlaybackMode: SamplePlaybackMode;
  masterVolume: number; // 0..1
  keyVolume: number; // 0..1
  enterVolume: number; // 0..1
  enableEnterKey: boolean;
  enableIntroPop: boolean;
  enableOutroChime: boolean;
  enableAmbientPad: boolean;
  ambientVolume: number; // 0..1
  pitchVariance: number; // 0..1
  sampleRate: 22050 | 44100 | 48000;

  // CPU & Export Trade-offs
  cpuPreset: CpuPresetId;
  fps: 24 | 30 | 60;
  previewScale: 0.5 | 0.75 | 1;
  cacheBackdrop: boolean;
  cacheTokens: boolean;
  shadowQuality: ShadowQuality;
  videoBitrateMbps: 2.5 | 5 | 10 | 18;
  autoThrottlePreview: boolean;
}

export interface ScreenPreset {
  id: ScreenPresetId;
  label: string;
  aspect: string;
  width: number;
  height: number;
  hint: string;
}

export const SCREEN_PRESETS: ScreenPreset[] = [
  { id: 'reels-9-16', label: 'Reels / TikTok', aspect: '9:16', width: 1080, height: 1920, hint: 'Full HD vertical' },
  { id: 'shorts-720', label: 'Vertical Draft', aspect: '9:16', width: 720, height: 1280, hint: 'Faster export' },
  { id: 'youtube-16-9', label: 'YouTube 1080p', aspect: '16:9', width: 1920, height: 1080, hint: 'Widescreen HD' },
  { id: 'hd-16-9', label: 'Landscape Draft', aspect: '16:9', width: 1280, height: 720, hint: 'Low CPU' },
  { id: 'square-1-1', label: 'Square Feed', aspect: '1:1', width: 1080, height: 1080, hint: 'Social post' },
  { id: 'portrait-4-5', label: 'Portrait Feed', aspect: '4:5', width: 1080, height: 1350, hint: 'Instagram feed' },
  { id: 'custom', label: 'Custom', aspect: 'Any', width: 1080, height: 1920, hint: 'Manual px' },
];

export interface FontOption {
  id: string;
  label: string;
  cssFamily: string;
  styleNote: string;
}

export const FONT_OPTIONS: FontOption[] = [
  { id: 'JetBrains Mono', label: 'JetBrains Mono', cssFamily: '"JetBrains Mono", monospace', styleNote: 'Crisp coding ligatures' },
  { id: 'Fira Code', label: 'Fira Code', cssFamily: '"Fira Code", monospace', styleNote: 'Geometric & clean' },
  { id: 'IBM Plex Mono', label: 'IBM Plex Mono', cssFamily: '"IBM Plex Mono", monospace', styleNote: 'Technical editorial' },
  { id: 'Source Code Pro', label: 'Source Code Pro', cssFamily: '"Source Code Pro", monospace', styleNote: 'Balanced readability' },
  { id: 'Space Mono', label: 'Space Mono', cssFamily: '"Space Mono", monospace', styleNote: 'Retro terminal vibe' },
];

export interface CodePreset {
  id: string;
  label: string;
  language: SupportedLanguage;
  filename: string;
  code: string;
}

export const CODE_PRESETS: CodePreset[] = [
  {
    id: 'fastapi',
    label: 'FastAPI Endpoint',
    language: 'python',
    filename: 'main.py',
    code: `from fastapi import FastAPI

app = FastAPI()


@app.get("/")
def read_root():
    return {"Hello": "World"}


@app.get("/items/{item_id}")
def read_item(item_id: int, q: str | None = None):
    return {"item_id": item_id, "q": q}`,
  },
  {
    id: 'nicegui',
    label: 'NiceGUI Starter',
    language: 'python',
    filename: 'app.py',
    code: `from nicegui import ui

def greet():
    ui.notify(f"Hello, {name.value}!", type="positive")

with ui.card().classes("w-80 mx-auto p-6"):
    ui.label("Quick Greeting").classes("text-xl font-bold")
    name = ui.input("Your name", value="Developer")
    ui.button("Say Hello", on_click=greet)

ui.run(title="NiceGUI App", port=8080)`,
  },
  {
    id: 'react-hook',
    label: 'React Debounce Hook',
    language: 'typescript',
    filename: 'useDebounce.ts',
    code: `import { useEffect, useState } from "react";

export function useDebounce<T>(value: T, delay = 250): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}`,
  },
  {
    id: 'rust-async',
    label: 'Rust Async Fetch',
    language: 'rust',
    filename: 'main.rs',
    code: `use std::time::Duration;

#[tokio::main]
async fn main() -> Result<(), reqwest::Error> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(5))
        .build()?;

    let res = client.get("https://api.example.com/status")
        .send()
        .await?;

    println!("HTTP {}", res.status());
    Ok(())
}`,
  },
  {
    id: 'go-worker',
    label: 'Go Worker Pool',
    language: 'go',
    filename: 'pool.go',
    code: `package main

import (
    "fmt"
    "sync"
)

func worker(id int, jobs <-chan int, wg *sync.WaitGroup) {
    defer wg.Done()
    for job := range jobs {
        fmt.Printf("worker %d finished job %d\\n", id, job)
    }
}`,
  },
  {
    id: 'python-sort',
    label: 'Python Quick Sort',
    language: 'python',
    filename: 'sort.py',
    code: `def quicksort(items: list[int]) -> list[int]:
    if len(items) <= 1:
        return items

    pivot = items[len(items) // 2]
    left = [x for x in items if x < pivot]
    mid = [x for x in items if x == pivot]
    right = [x for x in items if x > pivot]

    return quicksort(left) + mid + quicksort(right)`,
  },
];

export interface CpuPreset {
  id: CpuPresetId;
  label: string;
  summary: string;
  apply: Partial<StudioConfig>;
}

export const CPU_PRESETS: CpuPreset[] = [
  {
    id: 'eco',
    label: 'Eco Draft',
    summary: '0.5× preview · 24 fps · Fast shadow off · 22 kHz',
    apply: {
      cpuPreset: 'eco',
      fps: 24,
      previewScale: 0.5,
      cacheBackdrop: true,
      cacheTokens: true,
      shadowQuality: 'off',
      sampleRate: 22050,
      videoBitrateMbps: 2.5,
    },
  },
  {
    id: 'balanced',
    label: 'Balanced',
    summary: '0.75× preview · 30 fps · Fast shadow · 44.1 kHz',
    apply: {
      cpuPreset: 'balanced',
      fps: 30,
      previewScale: 0.75,
      cacheBackdrop: true,
      cacheTokens: true,
      shadowQuality: 'fast',
      sampleRate: 44100,
      videoBitrateMbps: 5,
    },
  },
  {
    id: 'studio',
    label: 'Studio Pro',
    summary: '1.0× preview · 60 fps · High shadow · 48 kHz',
    apply: {
      cpuPreset: 'studio',
      fps: 60,
      previewScale: 1,
      cacheBackdrop: true,
      cacheTokens: true,
      shadowQuality: 'high',
      sampleRate: 48000,
      videoBitrateMbps: 10,
    },
  },
];

export const DEFAULT_CONFIG: StudioConfig = {
  code: CODE_PRESETS[0].code,
  language: 'python',
  filename: 'main.py',
  theme: 'midnight',
  chrome: 'macos',
  showLineNumbers: true,
  wordWrap: true,

  screenPreset: 'reels-9-16',
  width: 1080,
  height: 1920,
  paddingX: 72,
  paddingY: 160,
  windowRadius: 24,
  backdrop: 'slate-gradient',
  showSafeZones: false,
  watermarkText: '',

  fontFamily: 'JetBrains Mono',
  fontSize: 30,
  lineHeight: 1.58,
  letterSpacing: 0,
  fontWeight: 500,
  tabSize: 4,

  animationStyle: 'typewriter',
  cursorStyle: 'beam',
  secondsPerLine: 0.65,
  pauseBetweenLines: 0.22,
  introDuration: 0.35,
  outroHold: 1.4,
  easing: 'spring',
  humanizeTiming: 0.35,
  autoScroll: true,
  dimInactiveLines: false,
  highlightActiveLine: true,
  seed: 42,

  soundProfile: 'real-sample',
  samplePlaybackMode: 'slices',
  masterVolume: 0.92,
  keyVolume: 0.9,
  enterVolume: 0.92,
  enableEnterKey: true,
  enableIntroPop: false,
  enableOutroChime: false,
  enableAmbientPad: false,
  ambientVolume: 0.22,
  pitchVariance: 0.35,
  sampleRate: 44100,

  cpuPreset: 'balanced',
  fps: 30,
  previewScale: 0.75,
  cacheBackdrop: true,
  cacheTokens: true,
  shadowQuality: 'fast',
  videoBitrateMbps: 5,
  autoThrottlePreview: true,
};
