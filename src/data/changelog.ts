export type ChangeType = 'added' | 'fixed' | 'improved';

export type ChangeArea = 'code-editor' | 'motion-editor' | 'vector-editor' | 'pdf-converter' | 'audio' | 'mobile' | 'ui' | 'platform';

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

export const CURRENT_VERSION = 'v2.1.0';

export const AREA_LABELS: Record<ChangeArea, string> = {
  'code-editor': 'Code Editor',
  'motion-editor': 'Motion UI',
  'vector-editor': 'Vector Motion',
  'pdf-converter': 'PDF Converter',
  audio: 'Sound',
  mobile: 'Mobile',
  ui: 'Interface',
  platform: 'Setup',
};

export const RELEASES: ReleaseVersion[] = [
  {
    version: 'v2.1.0',
    date: 'Jan 2, 2027',
    title: 'Real Pose-to-Pose Vector Animation & Native Mouse Controls',
    note: 'Upgraded Vector Motion from simple stroke-capture replay into a real 2D pose-to-pose animation editor with shape morphing keyframes, onion skinning, and full browser-menu protection.',
    isCurrent: true,
    changes: [
      {
        type: 'added',
        area: 'vector-editor',
        summary: 'Added Pen Shape vs Draw On mode toggle (defaults to real poseable vector shapes so you can animate motion, rotation, scale, and morphing instead of only replaying pen movement).',
      },
      {
        type: 'added',
        area: 'vector-editor',
        summary: 'Added true keyframed pose-to-pose shape morphing (editing anchor nodes with Auto-Key ON creates smooth morph transitions between poses across live preview and SVG exports).',
      },
      {
        type: 'added',
        area: 'vector-editor',
        summary: 'Added Onion Skinning ghost frames (previous pose in rose, next pose in cyan) and an Auto-Key toggle in the Smart Timeline.',
      },
      {
        type: 'added',
        area: 'vector-editor',
        summary: 'Added production-grade Vector Eraser Tool (E) with Cut Path geometric SVG slicing (exact rim trimming + smooth Bézier refitting) and Whole Layer swipe-erase mode, live brush reticle, and [ / ] size shortcuts.',
      },
      {
        type: 'added',
        area: 'vector-editor',
        summary: 'Added complete Photo/Image & SVG import support: Ctrl+V clipboard paste (screenshots, copied photos, raw SVG markup, HTML snippets, data/image URLs), multi-file drag-and-drop, Upload button (I), Replace Photo, corner rounding (Sharp/Card/Circle), and full export parity.',
      },
      {
        type: 'fixed',
        area: 'vector-editor',
        summary: 'Blocked browser Back/Forward/Reload context menus, middle-click autoscroll, side-button navigation, and accidental right-click drawing inside the studio — replaced with a custom canvas right-click menu.',
      },
    ],
  },
  {
    version: 'v2.0.0',
    date: 'Jan 2, 2027',
    title: 'Pro Vector Motion Upgrade & Performance Pass',
    note: 'Upgraded Vector Motion with interactive timeline retiming, live motion path trails, stage zoom, style clipboard, and major 60 fps rendering optimizations.',
    changes: [
      {
        type: 'added',
        area: 'vector-editor',
        summary: 'Added time ruler, drag-to-retime diamond keyframes with beat snapping, playback speed control (0.5×–2×), and frame-by-frame stepping in the Smart Timeline.',
      },
      {
        type: 'added',
        area: 'vector-editor',
        summary: 'Added live Motion Path trajectory trail on the canvas with clickable keyframe dots to jump directly to any pose.',
      },
      {
        type: 'added',
        area: 'vector-editor',
        summary: 'Added Stage Zoom controls (50%–200% + Fit) and inspector quick actions for Center on Stage, Flip H/V, and Copy/Paste Style.',
      },
      {
        type: 'added',
        area: 'vector-editor',
        summary: 'Expanded keyboard shortcuts with Ctrl+D Duplicate, Ctrl+Y Redo, and comma/period frame stepping, plus native MP4/WebM codec availability hints.',
      },
      {
        type: 'improved',
        area: 'vector-editor',
        summary: 'Added Skew and Drop Shadow parity to Animated SVG export and eliminated redundant sorting, shadow filter DOM nodes, synchronous auto-saves, and listener churn for smooth 60 fps editing.',
      },
    ],
  },
  {
    version: 'v1.9.0',
    date: 'Jan 1, 2027',
    title: 'Vector Pen Tool, Freehand Brush & Node Editor',
    note: 'Added full drawing and path-editing tools to Vector Motion so you can sketch custom arrows, curves, and animated signatures straight on the canvas.',
    changes: [
      {
        type: 'added',
        area: 'vector-editor',
        summary: 'Added interactive Bézier Pen Tool (P) with click-to-place anchors, drag-to-curve handles, Shift 45° angle snapping, and click-first-point loop closing.',
        detail: 'Finished paths automatically become animated Draw On layers paired with a marker-swoosh SFX cue.',
      },
      {
        type: 'added',
        area: 'vector-editor',
        summary: 'Added Freehand Brush (B) with live stroke preview, adjustable smoothing (RDP simplification + Catmull-Rom Bézier curves), and touch support.',
      },
      {
        type: 'added',
        area: 'vector-editor',
        summary: 'Added interactive Node Editor (A) to drag anchor points and Bézier control handles, double-click to toggle smooth/corner, insert midpoint nodes, and delete points.',
      },
      {
        type: 'added',
        area: 'vector-editor',
        summary: 'Added Stroke Cap (Round/Butt/Square), Join (Round/Miter/Bevel), Dash Patterns (Solid/Dashed/Dotted/Sketch) with masked draw-on reveal, plus Reverse, Smooth, Open/Close, and raw path editing.',
        detail: 'Full parity across live SVG stage, Animated SVG, PNG snapshots, and Video exports.',
      },
      {
        type: 'improved',
        area: 'platform',
        summary: 'Split all heavy tools and Version History into lazy-loaded route chunks with a Suspense loader and error boundary for fast initial page loads.',
      },
    ],
  },
  {
    version: 'v1.8.0',
    date: 'Jan 1, 2027',
    title: 'PDF to Image Converter & Smart Compression',
    note: 'Launched our fourth browser tool — a fast, zero-upload PDF to image studio with accurate print-intent rendering, smart Target KB compression, and batch ZIP downloads.',
    changes: [
      {
        type: 'added',
        area: 'pdf-converter',
        summary: 'Launched 04. PDF to Image Converter & Compressor at #/pdf (alias #/tools/pdf-to-image).',
        detail: 'Powered by offline-bundled PDF.js v6 with high-accuracy print rendering, drag-and-drop import, and an instant 3-page sample PDF generator for testing.',
      },
      {
        type: 'added',
        area: 'pdf-converter',
        summary: 'Added WebP, JPG, and PNG export at 72, 144, 216, or 300 DPI with optional max-width caps.',
      },
      {
        type: 'added',
        area: 'pdf-converter',
        summary: 'Built a smart compression system with Balanced, Compact, Maximum, Custom quality, and Target KB auto-compression.',
        detail: 'Target KB mode binary-searches optimal quality per page and applies gentle proportional downscaling only when needed, alongside Grayscale and transparent background modes.',
      },
      {
        type: 'added',
        area: 'pdf-converter',
        summary: 'Added page range selection (e.g. 1-3, 5, 8-end), password-protected PDF unlock modal, fullscreen page preview, per-page % saved readout, and batch ZIP download.',
      },
      {
        type: 'improved',
        area: 'ui',
        summary: 'Updated Parvez Studio home page to a balanced 2×2 grid for 4 live tools with a PDF preview tab and quick switcher links across editors.',
      },
    ],
  },
  {
    version: 'v1.7.0',
    date: 'Jan 1, 2027',
    title: 'Vector Smart Animation Editor',
    note: 'Launched our third flagship tool — a fast, zero-signup browser studio for turning SVG shapes, arrows, and callouts into crisp 60 fps motion graphics.',
    changes: [
      {
        type: 'added',
        area: 'vector-editor',
        summary: 'Launched 03. Vector Smart Animation Editor at #/vector (alias #/tools/vector-motion).',
        detail: 'Includes aspect presets (9:16, 16:9, 1:1, 4:5, custom), toggleable Reels/Shorts/TikTok safe zones, transparent alpha checkerboard, and chroma-key green/blue backgrounds.',
      },
      {
        type: 'added',
        area: 'vector-editor',
        summary: 'Added 11 vector primitives, safe SVG paste & drag-and-drop import, 5 creator templates, and a persistent Quick Brand Kit.',
        detail: 'Imported SVGs are automatically normalized to viewBox and sanitized via DOMParser to strip unsafe tags or handlers.',
      },
      {
        type: 'added',
        area: 'vector-editor',
        summary: 'Built a multi-layer Smart Timeline with diamond keyframes, stroke draw reveal, path morphing, and an interactive cubic-bézier curve editor.',
        detail: 'Includes 7 one-click motion presets (Pop In, Float, Slide & Fade, Pulse, Draw On, Wiggle, Morph Loop), beat marker snapping, and Undo/Redo shortcuts.',
      },
      {
        type: 'added',
        area: 'audio',
        summary: 'Paired 7 zero-latency motion SFX (whoosh, pop, click, tick, chime, impact, marker-swoosh) directly to keyframes with WAV stem export.',
      },
      {
        type: 'added',
        area: 'vector-editor',
        summary: 'Added local export suite with Eco/Balanced/Studio presets, transparent WebM, MP4 fallback, looping Animated SVG, PNG/SVG stills, and JSON Save/Load.',
      },
      {
        type: 'improved',
        area: 'ui',
        summary: 'Updated Parvez Studio home page to showcase 3 live tools with a Vector preview tab and responsive 3-column grid.',
      },
    ],
  },
  {
    version: 'v1.6.0',
    date: 'Dec 30, 2026',
    title: 'Version log, friendlier UI, editable shapes & mobile app layout',
    note: 'A big polish pass to make the whole site feel calmer, more human, and genuinely comfortable to edit on a phone as well as a laptop.',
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
