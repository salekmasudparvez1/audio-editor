<div align="center">
  <img src="public/logo.png" alt="Parvez Studio Logo" width="84" />

  <h1>Parvez Studio</h1>
  <p><strong>Browser-first creative suite for animated code reels, UI motion graphics, and synchronized studio audio.</strong></p>

  <p>
    <a href="https://github.com/salekmasudparvez1/audio-editor">GitHub Repository</a>
    &nbsp;·&nbsp;
    <a href="https://salekmasudparvez.vercel.app/contact">Contact</a>
    &nbsp;·&nbsp;
    <a href="public/parvez-studio-demo.mp4">Demo Video</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Version-v1.6.0-F97316?style=flat-square" alt="Version v1.6.0" />
    <img src="https://img.shields.io/badge/React-19-38BDF8?style=flat-square&logo=react&logoColor=white" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.8" />
    <img src="https://img.shields.io/badge/Vite-6.2-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 6.2" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-4.1-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4.1" />
  </p>
</div>

---

## Overview

**Parvez Studio** is a modular, client-side SaaS web app built by **Salek Masud Parvez**. It runs entirely in the browser—no servers, no uploads, no watermarks—and currently ships with two full production editors, a human-friendly landing page, and a built-in version history log.

Every tool adapts cleanly across desktop (`1440px+`) and mobile (`360px+`) with app-style bottom navigation, pinned live canvas previews, expandable bottom inspector sheets, and safe-area support.

---

## Demo Video

A rendered 1280×720, 30 fps H.264/AAC showcase video featuring `public/typing.mp3` audio is included in the repository:

- [`public/parvez-studio-demo.mp4`](public/parvez-studio-demo.mp4) *(14.6s, ~894 KB)*

---

## Tools Included

### 1. Code & Audio Reel Editor (`#/editor`)
Turn code snippets into crisp typing videos synced to real recorded audio.

- **Real Typing Audio**: Slices 27 keystroke transients directly from `public/typing.mp3`, supports **Matched Keystrokes** and **Original Loop** modes, plus custom audio file upload.
- **Fallback Foley Synthesizer**: Upgraded stereo biquad-filtered sound profiles (*Thocky*, *Mechanical*, *Laptop*, *Typewriter*, *Soft Glass Pluck*, *Silent*) with pre-master peak normalization, stereo panning, and optional ambient pad.
- **Multi-Language Rendering**: Built-in syntax highlighting for Python, TypeScript, JavaScript, Rust, Go, Bash, and JSON with automatic language detection, 6 themes, and 5 reveal styles.
- **Screen & Typography Control**: Presets for Reels (`9:16`), YouTube (`16:9`), Square (`1:1`), Portrait (`4:5`), or custom pixel sizes with bundled Google Fonts (`JetBrains Mono`, `Fira Code`, `IBM Plex Mono`, `Source Code Pro`, `Space Mono`, `Plus Jakarta Sans`).
- **CPU Trade-Off Management**: *Eco Draft*, *Balanced*, and *Studio Pro* profiles with backdrop caching, shadow quality controls, live frame-time readout, and adaptive preview throttling.
- **Local Export**: Muxed video (`WebM`/`MP4`), stereo 16-bit PCM `.WAV`, single-frame `.PNG`, and project `.JSON` save/load.

### 2. Motion Graphics UI Editor (`#/motion`)
Create polished SaaS/product UI animations paired with procedural sound effects.

- **6 Animated UI Templates**: *Notification Stack*, *Metric Counter*, *Command Palette*, *Toggle Panel*, *Success Action*, and *Kinetic Title*.
- **Full Visual Customization**:
  - **Shape & Size**: *Rounded*, *Soft (Squircle)*, *Pill*, *Sharp*, and *Cut* silhouettes with adjustable width, height, overall scale, corner radius, and border width.
  - **Position & Rotation**: X/Y sliders, rotation angle, Center reset, and a **Move** mode to drag elements directly on the live preview canvas with center snap guides.
  - **Drop Shadows**: Enable toggle, custom color picker + presets, blur, opacity, and X/Y offsets.
  - **Text & Icons**: Editable headline, subtitle, secondary/tertiary rows, metric/delta, button/query, and brand label; font picker, size, alignment, color, and **10 vector icons** with selectable badge shapes.
- **Synchronized Motion SFX**: 4 sound palettes (*Apple Clean*, *Cinematic Tech*, *Playful Pop*, *Minimal Studio*, plus *Silent*) generating *whoosh*, *pop*, *click*, *tick*, *toggle*, *impact*, and *chime* cues with audition buttons and cue markers on the waveform scrubber.
- **Local Export**: Browser-side muxed video, stereo `.WAV` SFX track, and `.PNG` frame snapshot.

### 3. Version History Page (`#/versions`)
Transparent changelog covering every release from `v1.0.0` to `v1.6.0` with filters by change type (*Added*, *Fixed*, *Improved*) and area (*Code Editor*, *Motion UI*, *Sound*, *Mobile*, *Interface*, *Setup*), plus quick jump links.

---

## Routes

| Route | View | Description |
| :--- | :--- | :--- |
| `#/` | Landing Page | Studio hub with interactive Code Reel / Motion UI preview switcher, recent updates, and creator info |
| `#/editor` | Code & Audio Reel Editor | Animated code video & typing sound generator |
| `#/motion` | Motion Graphics UI Editor | Customizable UI animation & motion SFX editor |
| `#/versions` | Version History | Full release log with interactive filters |

---

## Tech Stack

- **Framework**: React 19 + TypeScript 5.8
- **Bundler**: Vite 6.2
- **Styling**: Tailwind CSS 4.1 (`@tailwindcss/vite`)
- **Icons**: `lucide-react` + inline SVG icons
- **Graphics & Video**: HTML5 Canvas 2D API, `captureStream()`, `MediaRecorder`
- **Audio**: Web Audio API, custom stereo biquad foley synth, transient sample slicer, 16-bit PCM WAV encoder
- **Persistence**: `localStorage` for editor configurations (no backend required)

---

## Getting Started

### Prerequisites
- Node.js `18+`
- npm `9+`

### Installation & Local Development

```bash
# Clone the repository
git clone https://github.com/salekmasudparvez1/audio-editor.git
cd audio-editor

# Install dependencies
npm install

# Start the development server (port 3000)
npm run dev
```

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server on `http://localhost:3000` |
| `npm run build` | Build production bundle into `dist/` |
| `npm run preview` | Preview production build locally on port 3000 |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |

---

## Project Structure

```text
├── public/
│   ├── logo.png                    # Parvez Studio brand mark
│   ├── parvez.png                  # Creator portrait
│   ├── typing.mp3                  # Default real recorded typing audio
│   └── parvez-studio-demo.mp4      # Rendered demo showcase video
├── src/
│   ├── App.tsx                     # Hash router (#/, #/editor, #/motion, #/versions)
│   ├── index.css                   # Tailwind v4 theme, safe-area & touch styles
│   ├── types.ts                    # Code & Audio editor config and presets
│   ├── syntax.ts                   # Multi-language tokenizer & color themes
│   ├── timeline.ts                 # Deterministic shared animation timeline
│   ├── audioEngine.ts              # Stereo foley synth, normalization & WAV encoder
│   ├── sampleEngine.ts             # Real typing.mp3 transient slicer & loop engine
│   ├── renderer.ts                 # HTML5 Canvas code animation renderer
│   ├── exporter.ts                 # Browser-side video & PNG exporter
│   ├── components/
│   │   ├── InspectorPanels.tsx     # Code Editor inspector tabs
│   │   ├── TimelineBar.tsx         # Waveform scrubber & transport controls
│   │   └── ExportModal.tsx         # Responsive export modal / mobile bottom sheet
│   ├── data/
│   │   └── changelog.ts            # Structured release history (v1.0.0 – v1.6.0)
│   ├── pages/
│   │   ├── LandingPage.tsx         # Main studio landing page
│   │   └── VersionsPage.tsx        # Filterable version history page
│   └── tools/
│       ├── registry.ts             # Central tool registry for the SaaS suite
│       ├── audio-editor/
│       │   └── AudioEditorTool.tsx # Code & Audio Reel Editor workspace
│       └── motion-editor/
│           ├── types.ts            # Motion shapes, icons, shadow & text types
│           ├── motionAudio.ts      # Motion SFX cue builder & synth engine
│           ├── motionRenderer.ts   # Canvas renderer for 6 editable UI scenes
│           ├── motionExporter.ts   # Motion video & PNG exporter
│           └── MotionEditorTool.tsx# Motion Graphics UI Editor workspace
├── index.html                      # Fonts, favicon, meta tags & viewport-fit
├── package.json
└── vite.config.ts
```

---

## Adding a New Editor

Parvez Studio is structured so future tools plug in cleanly:

1. Create a new folder under `src/tools/<your-tool>/`.
2. Register the tool metadata in `src/tools/registry.ts` inside `STUDIO_TOOLS`.
3. Add its hash route and component render branch in `src/App.tsx`.
4. Log the release entry in `src/data/changelog.ts`.

---

## Release Summary

- **v1.6.0** — Version History page, humanized UI, editable Motion UI shapes/sizes/shadows/positions/text/icons, canvas drag-to-move, full mobile-app responsive redesign, and demo video in `public/`.
- **v1.5.0** — Motion Graphics UI Editor with 6 scenes, 4 SFX palettes, direct contact link, and icon build fix.
- **v1.4.0** — Parvez Studio branding, modular tool registry, and landing page.
- **v1.3.0** — Real `typing.mp3` transient slicing, loop mode, and custom audio upload.
- **v1.2.0** — Upgraded stereo biquad-filtered foley synthesizer and peak normalization.
- **v1.1.0** — Code & Audio Reel Editor, CPU profiles, and local video/WAV/PNG export.
- **v1.0.0** — Migrated starter project into React + TypeScript + Vite web application.

See `#/versions` inside the app or [`src/data/changelog.ts`](src/data/changelog.ts) for complete details.

---

## Keyboard Shortcuts (Inside Editors)

| Key | Action |
| :--- | :--- |
| `Space` | Play / Pause preview |
| `R` | Jump back to start |
| `Esc` | Close export modal |

---

## Author & Contact

**Salek Masud Parvez**

- Email: [salekmasudparvez@gmail.com](mailto:salekmasudparvez@gmail.com)
- Contact Page: [salekmasudparvez.vercel.app/contact](https://salekmasudparvez.vercel.app/contact)
- GitHub: [github.com/salekmasudparvez1/audio-editor](https://github.com/salekmasudparvez1/audio-editor)
