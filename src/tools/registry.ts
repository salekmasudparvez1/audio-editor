export interface StudioToolMeta {
  id: 'audio-editor' | 'motion-editor' | 'vector-editor' | 'pdf-converter';
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  category: string;
  route: string;
  status: 'live' | 'planned';
  githubUrl?: string;
  highlights: string[];
}

export const BRAND = {
  name: 'Parvez Studio',
  owner: 'Salek Masud Parvez',
  email: 'salekmasudparvez@gmail.com',
  contactUrl: 'https://salekmasudparvez.vercel.app/contact',
  githubRepo: 'https://github.com/salekmasudparvez1/audio-editor',
  githubRepoLabel: 'github.com/salekmasudparvez1/audio-editor',
  logoPath: '/logo.png',
  avatarPath: '/parvez.png',
} as const;

/**
 * Central tool registry.
 * Add future editors here and wire their routes in src/App.tsx.
 */
export const STUDIO_TOOLS: StudioToolMeta[] = [
  {
    id: 'audio-editor',
    name: 'Code & Audio Reel Editor',
    shortName: 'Code Editor',
    tagline: 'Turn snippets into typing videos that actually sound real.',
    description:
      'Paste any code snippet, pick your frame size and font, sync it with the real typing.mp3 recording (or upload your own sound), and export a ready-to-post video or stereo WAV.',
    category: 'Code Videos',
    route: '#/editor',
    status: 'live',
    githubUrl: BRAND.githubRepo,
    highlights: [
      'Uses real recorded typing.mp3 keystrokes or loops',
      'Sized for Reels, YouTube, Square, Portrait, or custom pixels',
      'Eco, Balanced, and Studio speed modes for any laptop',
      'Export video, WAV audio, or a single PNG frame',
    ],
  },
  {
    id: 'motion-editor',
    name: 'Motion Graphics UI Editor',
    shortName: 'Motion UI',
    tagline: 'Clean product UI animations with matching sound effects.',
    description:
      'Build animated notification cards, metric counters, command bars, toggles, success buttons, and title cards. Tweak shape, size, shadows, icons, and drag them right on the preview.',
    category: 'UI Motion',
    route: '#/motion',
    status: 'live',
    highlights: [
      'Edit shape, size, border, shadow, position, text, and icons',
      'Drag elements directly on the canvas with snap guides',
      'Paired whoosh, pop, click, toggle, impact, and chime sounds',
      'Works smoothly on phones with a touch-friendly sheet layout',
    ],
  },
  {
    id: 'vector-editor',
    name: 'Vector Smart Animation Editor',
    shortName: 'Vector Motion',
    tagline: 'Turn SVGs, arrows, and diagrams into crisp 60 fps motion graphics.',
    description:
      'Resolution-independent SVG stage for creators and educators. Import SVGs, draw self-revealing arrows and highlights, morph paths with custom bézier easing, and export transparent WebM or looping Animated SVG.',
    category: 'Vector Motion',
    route: '#/vector',
    status: 'live',
    highlights: [
      'Safe-zone overlays, chroma key, and transparent alpha export',
      'Multi-layer timeline with keyframes, stroke draw, and path morphing',
      '7 paired motion SFX triggers plus standalone stereo WAV stem',
      'Export WebM, MP4 (when supported), Animated SVG, PNG, or JSON',
    ],
  },
  {
    id: 'pdf-converter',
    name: 'PDF to Image Converter & Compressor',
    shortName: 'PDF Tool',
    tagline: 'Convert PDFs to crisp, lightweight images right in your browser.',
    description:
      'Turn PDF pages into WebP, JPG, or PNG images up to 300 DPI with zero uploads. Dial in Balanced, Compact, or Target KB smart compression, unlock password PDFs, select page ranges, and download a single ZIP.',
    category: 'PDF Tools',
    route: '#/pdf',
    status: 'live',
    highlights: [
      'WebP, JPG, and PNG export at 72, 144, 216, or 300 DPI',
      'Smart Target KB binary-search compressor & Grayscale mode',
      'Page range selector (1-3, 5, 8-end) & password PDF unlock',
      'Instant 3-page sample PDF and local batch ZIP download',
    ],
  },
];

export function getLiveTools(): StudioToolMeta[] {
  return STUDIO_TOOLS.filter((tool) => tool.status === 'live');
}
