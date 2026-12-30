export type ChangeType = 'added' | 'fixed' | 'improved';

export type ChangeArea = 'code-editor' | 'motion-editor' | 'audio' | 'mobile' | 'ui' | 'platform';

export interface ChangeEntry {
  type: ChangeType;
  area: ChangeArea;
  summary: string;
  detail?: string;
}

export interface ReleaseVersion {
  version: string;
  date: string;
  title: string;
  note: string;
  isCurrent?: boolean;
  changes: ChangeEntry[];
}

export const CURRENT_VERSION = 'v1.6.0';

export const AREA_LABELS: Record<ChangeArea, string> = {
  'code-editor': 'Code Editor',
  'motion-editor': 'Motion UI',
  audio: 'Sound',
  mobile: 'Mobile',
  ui: 'Interface',
  platform: 'Setup',
};

export const RELEASES: ReleaseVersion[] = [
  {
    version: 'v1.6.0',
    date: 'Dec 30, 2026',
    title: 'Version log, friendlier UI, editable shapes & mobile app layout',
    note: 'A big polish pass to make the whole site feel calmer, more human, and genuinely comfortable to edit on a phone as well as a laptop.',
    isCurrent: true,
    changes: [
      {
        type: 'added',
        area: 'ui',
        summary: 'Added this Version History page (#/versions) with filters for every fix and feature.',
        detail: 'Filter by Added, Fixed, Improved, or by editor area, and jump straight to any release.',
      },
      {
        type: 'added',
        area: 'motion-editor',
        summary: 'Made Motion UI shapes, sizes, borders, shadows, positions, text, and icons fully editable.',
        detail: 'Switch between Rounded, Soft, Pill, Sharp, and Cut silhouettes; tweak width, height, scale, corner radius, border thickness, drop shadow color/blur/opacity/offset, rotation, fonts, alignment, custom colors, and 10 vector icons.',
      },
      {
        type: 'added',
        area: 'motion-editor',
        summary: 'Added direct drag-to-move on the Motion UI preview canvas with center snap guides.',
        detail: 'Tap the Move button above the preview to reposition animations with your mouse or finger.',
      },
      {
        type: 'added',
        area: 'mobile',
        summary: 'Rebuilt both editors and the home page to behave like a real mobile app.',
        detail: 'Uses full dynamic viewport height (100dvh), safe-area padding, a pinned live preview on top, expandable bottom inspector sheets, thumb-friendly bottom tab bars, overflow action menus, and bottom-sheet export dialogs.',
      },
      {
        type: 'improved',
        area: 'ui',
        summary: 'Humanized the landing page copy and softened the color palette.',
        detail: 'Replaced stiff tech phrasing with plain everyday language, warmer charcoal tones, a live hero preview toggle between Code Reel and Motion UI, and a clean Recent Updates strip.',
      },
      {
        type: 'fixed',
        area: 'mobile',
        summary: 'Fixed cramped timeline buttons, clipped bottom bars, and tiny range slider thumbs on touchscreens.',
        detail: 'Enlarged touch targets to comfortable mobile sizes and added smooth touch-none timeline scrubbing.',
      },
    ],
  },
  {
    version: 'v1.5.0',
    date: 'Dec 30, 2026',
    title: 'Motion Graphics UI Editor & direct contact link',
    note: 'Added a second full browser editor focused on clean product animations and paired motion sound effects.',
    changes: [
      {
        type: 'added',
        area: 'motion-editor',
        summary: 'Launched the Motion Graphics UI Editor at #/motion.',
        detail: 'Includes 6 animated templates: Notification Stack, Metric Counter, Command Palette, Toggle Panel, Success Action, and Kinetic Title.',
      },
      {
        type: 'added',
        area: 'audio',
        summary: 'Built 4 motion sound effect palettes with audition buttons and cue markers.',
        detail: 'Choose Apple Clean, Cinematic Tech, Playful Pop, Minimal Studio, or Silent — generating whooshes, pops, clicks, ticks, toggles, impacts, and chimes.',
      },
      {
        type: 'added',
        area: 'motion-editor',
        summary: 'Added browser-side video, stereo WAV, and PNG frame export for Motion UI scenes.',
      },
      {
        type: 'fixed',
        area: 'ui',
        summary: 'Removed the inline contact form and linked directly to salekmasudparvez.vercel.app/contact.',
        detail: 'Updated header, creator section, and footer links to open your real contact page cleanly.',
      },
      {
        type: 'fixed',
        area: 'platform',
        summary: 'Fixed a missing Github icon export error in lucide-react during build.',
        detail: 'Replaced the import with a crisp inline SVG icon so builds and type checks pass cleanly.',
      },
    ],
  },
  {
    version: 'v1.4.0',
    date: 'Dec 29, 2026',
    title: 'Personal studio home page & modular tool structure',
    note: 'Turned the standalone editor into a growing studio hub branded with your own logo, photo, and links.',
    changes: [
      {
        type: 'added',
        area: 'platform',
        summary: 'Created a central tool registry and hash router so new editors can be added quickly.',
      },
      {
        type: 'added',
        area: 'ui',
        summary: 'Built the landing page branded as Parvez Studio for Salek Masud Parvez.',
        detail: 'Features your logo.png, parvez.png portrait, one-click copy email button, and direct GitHub repository link.',
      },
      {
        type: 'improved',
        area: 'code-editor',
        summary: 'Added quick navigation buttons inside the editor header to switch between Home and tools.',
      },
    ],
  },
  {
    version: 'v1.3.0',
    date: 'Dec 29, 2026',
    title: 'Real typing.mp3 sound support',
    note: 'Swapped synthesized defaults for your real recorded mechanical keyboard audio so every clip sounds authentic.',
    changes: [
      {
        type: 'added',
        area: 'audio',
        summary: 'Built a real audio sample engine that decodes public/typing.mp3 in the browser.',
        detail: 'Automatically detects 27 crisp keystroke transients and assigns warmer hits to Space and Enter keys.',
      },
      {
        type: 'added',
        area: 'audio',
        summary: 'Added Matched Keystrokes and Original Loop playback modes plus custom audio upload.',
      },
      {
        type: 'fixed',
        area: 'audio',
        summary: 'Made typing.mp3 the default sound and disabled synthetic intro pop and outro chime by default.',
        detail: 'Ensured videos sound immediately natural without artificial beeps on top of the recording.',
      },
    ],
  },
  {
    version: 'v1.2.0',
    date: 'Dec 29, 2026',
    title: 'Better synthesized keyboard foley & volume balance',
    note: 'Major audio cleanup after the early prototype sounded too flat and artificial.',
    changes: [
      {
        type: 'improved',
        area: 'audio',
        summary: 'Rebuilt synthesized sound profiles with stereo filtering, panning, and subtle desk reflections.',
        detail: 'Upgraded Thocky, Mechanical, Laptop, Typewriter, and Soft Glass Pluck sounds.',
      },
      {
        type: 'fixed',
        area: 'audio',
        summary: 'Fixed overly quiet Laptop and Synth Pulse presets using pre-master peak normalization.',
      },
      {
        type: 'added',
        area: 'audio',
        summary: 'Added an optional warm ambient pad and crisp stereo 16-bit PCM WAV export.',
      },
    ],
  },
  {
    version: 'v1.1.0',
    date: 'Dec 29, 2026',
    title: 'Code & Audio Reel Editor with CPU controls',
    note: 'The first full working video maker where you paste code, style the frame, sync audio, and export.',
    changes: [
      {
        type: 'added',
        area: 'code-editor',
        summary: 'Built a syntax-highlighted canvas animation renderer with 6 themes and 5 reveal styles.',
        detail: 'Supports Python, TypeScript, JavaScript, Rust, Go, Bash, and JSON with automatic language detection.',
      },
      {
        type: 'added',
        area: 'code-editor',
        summary: 'Added aspect ratio presets for Reels (9:16), YouTube (16:9), Square (1:1), Portrait (4:5), and custom pixel sizes.',
      },
      {
        type: 'added',
        area: 'code-editor',
        summary: 'Added Eco Draft, Balanced, and Studio Pro CPU presets with backdrop caching and live frame timing.',
      },
      {
        type: 'added',
        area: 'code-editor',
        summary: 'Added real browser-side video export (muxed audio + video), PNG snapshots, and save/load project JSON.',
      },
    ],
  },
  {
    version: 'v1.0.0',
    date: 'Dec 29, 2026',
    title: 'Initial web app migration',
    note: 'Moved the imported Python/NiceGUI starter project into a fast browser-based React + TypeScript app.',
    changes: [
      {
        type: 'added',
        area: 'platform',
        summary: 'Set up React, TypeScript, Vite, and Tailwind CSS so the app runs cleanly right in the browser.',
      },
      {
        type: 'fixed',
        area: 'platform',
        summary: 'Cleaned up incompatible Python-only files so the project builds and serves reliably on port 3000.',
      },
    ],
  },
];

export function getChangeStats() {
  let added = 0;
  let fixed = 0;
  let improved = 0;
  for (const rel of RELEASES) {
    for (const c of rel.changes) {
      if (c.type === 'added') added++;
      else if (c.type === 'fixed') fixed++;
      else improved++;
    }
  }
  return {
    releases: RELEASES.length,
    added,
    fixed,
    improved,
    total: added + fixed + improved,
  };
}
