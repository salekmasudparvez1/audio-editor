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

export type MotionInspectorTab = 'scene' | 'shape' | 'text' | 'motion' | 'audio' | 'cpu';

export type MotionShadowQuality = 'off' | 'fast' | 'high';

export type MotionScreenPresetId = 'reels-9-16' | 'youtube-16-9' | 'hd-16-9' | 'square-1-1' | 'portrait-4-5' | 'custom';

export type MotionShapeType = 'rounded' | 'squircle' | 'pill' | 'sharp' | 'cut';

export type MotionIconId =
  | 'check'
  | 'bolt'
  | 'star'
  | 'heart'
  | 'bell'
  | 'rocket'
  | 'shield'
  | 'sparkles'
  | 'play'
  | 'none';

export type MotionIconBgShape = 'circle' | 'rounded' | 'square' | 'outline';

export type MotionTextAlign = 'left' | 'center' | 'right';

export type MotionFontFamily = 'Plus Jakarta Sans' | 'JetBrains Mono' | 'Fira Code' | 'Space Mono';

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
  secondaryText: string;
  tertiaryText: string;
  metricValue: string;
  metricDelta: string;
  ctaText: string;
  tagText: string;
  theme: MotionThemeId;
  accentColor: string;

  // Text & Icon Styling
  fontFamily: MotionFontFamily;
  textScale: number; // 0.7..1.45
  textColor: string; // '' = auto theme color
  textAlign: MotionTextAlign;
  icon: MotionIconId;
  iconSize: number; // 0.6..1.5
  iconBgShape: MotionIconBgShape;
  iconColor: string; // '' = auto accent color

  // Shape, Size & Border
  shapeType: MotionShapeType;
  shapeWidthPct: number; // 55..115
  shapeHeightPct: number; // 65..135
  cornerRadius: number; // 0..64
  borderWidth: number; // 0..6
  scale: number; // 0.55..1.35

  // Position & Transform
  offsetX: number; // -45..45 (% of canvas width)
  offsetY: number; // -45..45 (% of canvas height)
  rotationDeg: number; // -18..18

  // Shadow Controls
  shadowEnabled: boolean;
  shadowColor: string;
  shadowOpacity: number; // 0..0.95
  shadowBlur: number; // 0..90
  shadowOffsetX: number; // -40..40
  shadowOffsetY: number; // -40..40

  // Stage & Screen Size
  screenPreset: MotionScreenPresetId;
  width: number;
  height: number;
  backdrop: MotionBackdropId;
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

export const MOTION_SHAPES: Array<{ id: MotionShapeType; label: string }> = [
  { id: 'rounded', label: 'Rounded' },
  { id: 'squircle', label: 'Soft' },
  { id: 'pill', label: 'Pill' },
  { id: 'sharp', label: 'Sharp' },
  { id: 'cut', label: 'Cut' },
];

export const MOTION_ICONS: Array<{ id: MotionIconId; label: string }> = [
  { id: 'check', label: 'Check' },
  { id: 'bolt', label: 'Bolt' },
  { id: 'star', label: 'Star' },
  { id: 'heart', label: 'Heart' },
  { id: 'bell', label: 'Bell' },
  { id: 'rocket', label: 'Rocket' },
  { id: 'shield', label: 'Shield' },
  { id: 'sparkles', label: 'Spark' },
  { id: 'play', label: 'Play' },
  { id: 'none', label: 'None' },
];

export const MOTION_ICON_BG_SHAPES: Array<{ id: MotionIconBgShape; label: string }> = [
  { id: 'circle', label: 'Circle' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'square', label: 'Square' },
  { id: 'outline', label: 'Outline' },
];

export const MOTION_FONTS: Array<{ id: MotionFontFamily; label: string }> = [
  { id: 'Plus Jakarta Sans', label: 'Jakarta Sans' },
  { id: 'JetBrains Mono', label: 'JetBrains Mono' },
  { id: 'Fira Code', label: 'Fira Code' },
  { id: 'Space Mono', label: 'Space Mono' },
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
  secondaryText: 'Render Boost Active',
  tertiaryText: 'Synced stereo audio track',
  metricValue: '$48,920',
  metricDelta: '+142%',
  ctaText: 'Publish Release',
  tagText: 'Parvez Studio',
  theme: 'obsidian',
  accentColor: '#F97316',

  fontFamily: 'Plus Jakarta Sans',
  textScale: 1,
  textColor: '',
  textAlign: 'left',
  icon: 'check',
  iconSize: 1,
  iconBgShape: 'circle',
  iconColor: '',

  shapeType: 'rounded',
  shapeWidthPct: 100,
  shapeHeightPct: 100,
  cornerRadius: 24,
  borderWidth: 1.5,
  scale: 1,

  offsetX: 0,
  offsetY: 0,
  rotationDeg: 0,

  shadowEnabled: true,
  shadowColor: '#000000',
  shadowOpacity: 0.48,
  shadowBlur: 28,
  shadowOffsetX: 0,
  shadowOffsetY: 14,

  screenPreset: 'youtube-16-9',
  width: 1280,
  height: 720,
  backdrop: 'ember-glow',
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
