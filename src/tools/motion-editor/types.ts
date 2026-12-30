export type MotionSceneId =
  | 'notifications'
  | 'metric-counter'
  | 'command-palette'
  | 'toggle-panel'
  | 'checkout-success'
  | 'kinetic-title';

export type MotionThemeId = 'obsidian' | 'carbon' | 'ocean' | 'ember' | 'light';

export type MotionSoundPalette = 'apple-clean' | 'cinematic-tech' | 'playful-pop' | 'minimal-studio' | 'silent';

export type MotionEasingId = 'spring' | 'smooth' | 'bouncy' | 'linear';

export type MotionBackdropId = 'ember-glow' | 'slate-glow' | 'obsidian-solid' | 'grid' | 'paper-light';

export type MotionInspectorTab = 'scene' | 'stage' | 'motion' | 'audio' | 'cpu';

export type MotionShadowQuality = 'off' | 'fast' | 'high';

export type MotionScreenPresetId = 'reels-9-16' | 'youtube-16-9' | 'hd-16-9' | 'square-1-1' | 'portrait-4-5' | 'custom';

export interface MotionCue {
  time: number; // seconds
  kind: 'whoosh' | 'pop' | 'click' | 'tick' | 'toggle' | 'impact' | 'chime';
  intensity: number; // 0..1
  pan: number; // -0.6..0.6
  pitch?: number;
}

export interface MotionConfig {
  // Scene Content
  scene: MotionSceneId;
  headline: string;
  subtitle: string;
  metricValue: string;
  metricDelta: string;
  ctaText: string;
  tagText: string;
  theme: MotionThemeId;
  accentColor: string;

  // Stage & Screen Size
  screenPreset: MotionScreenPresetId;
  width: number;
  height: number;
  backdrop: MotionBackdropId;
  cornerRadius: number;
  scale: number; // 0.65..1.25
  showSafeZones: boolean;

  // Motion Parameters
  duration: number; // seconds (2.5..10)
  easing: MotionEasingId;
  energy: 0.6 | 1 | 1.3;
  showAmbientParticles: boolean;

  // Audio SFX Parameters
  soundPalette: MotionSoundPalette;
  masterVolume: number; // 0..1
  whooshVolume: number; // 0..1
  uiClickVolume: number; // 0..1
  chimeVolume: number; // 0..1
  sampleRate: 22050 | 44100 | 48000;

  // CPU & Export
  fps: 24 | 30 | 60;
  previewScale: 0.5 | 0.75 | 1;
  shadowQuality: MotionShadowQuality;
  cacheBackdrop: boolean;
  videoBitrateMbps: 2.5 | 5 | 10 | 18;
}

export interface MotionSceneMeta {
  id: MotionSceneId;
  label: string;
  desc: string;
}

export const MOTION_SCENES: MotionSceneMeta[] = [
  { id: 'notifications', label: 'Notification Stack', desc: 'Springing alert cards' },
  { id: 'metric-counter', label: 'Metric Counter', desc: 'Animated KPI growth card' },
  { id: 'command-palette', label: 'Command Palette', desc: 'Typed search spotlight' },
  { id: 'toggle-panel', label: 'Toggle Panel', desc: 'Snapping switch sequence' },
  { id: 'checkout-success', label: 'Success Action', desc: 'Button morph to checkmark' },
  { id: 'kinetic-title', label: 'Kinetic Title', desc: 'Editorial text + app card' },
];

export const MOTION_ACCENTS = [
  { id: '#F97316', label: 'Ember' },
  { id: '#38BDF8', label: 'Sky' },
  { id: '#10B981', label: 'Emerald' },
  { id: '#8B5CF6', label: 'Violet' },
  { id: '#F43F5E', label: 'Rose' },
  { id: '#FACC15', label: 'Amber' },
];

export const MOTION_SCREEN_PRESETS = [
  { id: 'youtube-16-9' as const, label: 'YouTube HD', aspect: '16:9', width: 1920, height: 1080 },
  { id: 'hd-16-9' as const, label: 'Draft HD', aspect: '16:9', width: 1280, height: 720 },
  { id: 'reels-9-16' as const, label: 'Reels / Shorts', aspect: '9:16', width: 1080, height: 1920 },
  { id: 'square-1-1' as const, label: 'Square Post', aspect: '1:1', width: 1080, height: 1080 },
  { id: 'portrait-4-5' as const, label: 'Portrait Feed', aspect: '4:5', width: 1080, height: 1350 },
  { id: 'custom' as const, label: 'Custom', aspect: 'Any', width: 1280, height: 720 },
];

export const DEFAULT_MOTION_CONFIG: MotionConfig = {
  scene: 'notifications',
  headline: 'Export Complete',
  subtitle: 'Stereo WAV & 1080p video ready to publish',
  metricValue: '$48,920',
  metricDelta: '+142%',
  ctaText: 'Publish Release',
  tagText: 'Parvez Studio',
  theme: 'obsidian',
  accentColor: '#F97316',

  screenPreset: 'youtube-16-9',
  width: 1280,
  height: 720,
  backdrop: 'ember-glow',
  cornerRadius: 24,
  scale: 1,
  showSafeZones: false,

  duration: 4.6,
  easing: 'spring',
  energy: 1,
  showAmbientParticles: true,

  soundPalette: 'apple-clean',
  masterVolume: 0.9,
  whooshVolume: 0.78,
  uiClickVolume: 0.85,
  chimeVolume: 0.75,
  sampleRate: 44100,

  fps: 30,
  previewScale: 0.75,
  shadowQuality: 'fast',
  cacheBackdrop: true,
  videoBitrateMbps: 5,
};
