export interface StudioToolMeta {
  id: 'audio-editor' | 'motion-editor';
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
 * Central SaaS tool registry.
 * To add future editors, append a new entry here and register its route in App.tsx.
 */
export const STUDIO_TOOLS: StudioToolMeta[] = [
  {
    id: 'audio-editor',
    name: 'Code & Audio Reel Editor',
    shortName: 'Code & Audio',
    tagline: 'Animated code videos with synced typing audio.',
    description:
      'Paste code in any major language, adjust aspect ratio and typography, slice or loop real recorded typing audio (typing.mp3), manage CPU trade-offs, and export muxed video or stereo WAV files.',
    category: 'Video & Audio',
    route: '#/editor',
    status: 'live',
    githubUrl: BRAND.githubRepo,
    highlights: [
      'Real typing.mp3 transient slicing & loop mode',
      '9:16, 16:9, 1:1, 4:5 & custom pixel sizing',
      'Eco, Balanced & Studio CPU profiles',
      'Browser-side WebM/MP4, WAV & PNG export',
    ],
  },
  {
    id: 'motion-editor',
    name: 'Motion Graphics UI Editor',
    shortName: 'Motion UI',
    tagline: 'Animated UI scenes with procedural motion SFX.',
    description:
      'Create sleek SaaS product shots, notification stacks, metric counters, command palettes, toggles, and kinetic titles with synchronized whooshes, glass pops, clicks, and chime impacts.',
    category: 'Motion Graphics',
    route: '#/motion',
    status: 'live',
    highlights: [
      '6 editable UI motion graphics templates',
      '4 motion SFX palettes (whoosh, pop, click, chime)',
      'Custom themes, accents & spring physics',
      'Full-res video, stereo WAV & PNG export',
    ],
  },
];

export function getLiveTools(): StudioToolMeta[] {
  return STUDIO_TOOLS.filter((tool) => tool.status === 'live');
}
