import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Check,
  Code2,
  Copy,
  Download,
  FileText,
  History,
  Home,
  Mail,
  Menu,
  Play,
  Shapes,
  Sparkles,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { AREA_LABELS, CURRENT_VERSION, RELEASES } from '../data/changelog.ts';
import { BRAND, getLiveTools, type StudioToolMeta } from '../tools/registry.ts';

function GithubIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

interface LandingPageProps {
  onLaunchEditor: () => void;
  onLaunchMotion: () => void;
  onLaunchVector: () => void;
  onLaunchPdf: () => void;
  onOpenVersions: () => void;
}

const PREVIEW_WAVEFORM = [
  16, 28, 12, 46, 72, 34, 18, 62, 84, 38, 14, 52, 76, 44, 22, 68,
  92, 48, 20, 42, 66, 30, 14, 58, 80, 40, 18, 48, 70, 32, 14, 56,
  86, 46, 24, 64, 78, 36, 16, 44, 62, 28, 12, 38, 54, 24, 16, 28,
];

const REASONS = [
  {
    index: '01.',
    title: 'Real sound, not robotic beeps',
    description:
      'The Code Editor slices real keystroke transients straight from typing.mp3, while Motion UI and Vector Motion pair clean whooshes, pops, clicks, and chimes right onto your timeline.',
    span: 'lg:col-span-2',
  },
  {
    index: '02.',
    title: 'Easy on older laptops',
    description:
      'No cloud render queues or overheating fans. Pick Eco, Balanced, or Studio quality depending on what your device can handle.',
    span: 'lg:col-span-1',
  },
  {
    index: '03.',
    title: 'Actually usable on a phone',
    description:
      'Every editor keeps the live preview pinned on top with a thumb-friendly bottom sheet so you can tweak shapes, text, and audio anywhere.',
    span: 'lg:col-span-1',
  },
  {
    index: '04.',
    title: 'Built to keep growing',
    description:
      'All four tools share one calm studio shell so you never have to relearn the interface. Every new feature and fix is written down plainly in the version log.',
    span: 'lg:col-span-2',
  },
];

function ToolMiniPreview({ id }: { id: StudioToolMeta['id'] }) {
  if (id === 'audio-editor') {
    return (
      <div className="rounded-lg bg-[#0D0F14] border border-[#222631] p-3 font-mono text-[11px] leading-5 overflow-hidden">
        <div className="flex items-center justify-between text-[10px] text-[#7D8594] pb-2 mb-2 border-b border-[#1D212B]">
          <span>reel.py</span>
          <span className="tabular-nums">typing.mp3</span>
        </div>
        <div className="text-[#D8DEE9]">
          <span className="text-orange-400">def</span> <span className="text-amber-200">export</span>
          <span className="text-[#8B95A7]">(clip):</span>
        </div>
        <div className="pl-3.5 text-[#C5CCD9] truncate">
          <span className="text-[#8B95A7]">return</span>{' '}
          <span className="text-emerald-300">&quot;1080p_synced.webm&quot;</span>
        </div>
        <div className="mt-2.5 flex items-center gap-[2px] h-5">
          {PREVIEW_WAVEFORM.slice(0, 32).map((h, i) => (
            <span
              key={i}
              className="flex-1 rounded-full"
              style={{
                height: `${Math.max(18, h * 0.85)}%`,
                backgroundColor: i < 20 ? 'rgba(249,115,22,0.85)' : 'rgba(156,163,176,0.22)',
              }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (id === 'motion-editor') {
    return (
      <div className="rounded-lg bg-[#0D0F14] border border-[#222631] p-3 space-y-2 overflow-hidden">
        <div className="rounded-md bg-[#181B24] border border-white/10 px-2.5 py-2 flex items-center gap-2.5">
          <span className="w-6 h-6 rounded-full bg-orange-500 flex items-center justify-center text-white shrink-0">
            <Check className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-white truncate">Export Ready</div>
            <div className="text-[10px] text-[#8B95A7] truncate">Shadows &amp; snap guides</div>
          </div>
        </div>
        <div className="rounded-md bg-[#161922] border border-white/10 px-2.5 py-1.5 flex items-center gap-2.5 translate-x-1.5 opacity-90">
          <span className="w-5 h-5 rounded bg-emerald-500 flex items-center justify-center text-white shrink-0">
            <Bell className="w-3 h-3" />
          </span>
          <div className="text-[10px] text-[#C5CCD9] truncate">6 UI templates · 10 icons</div>
        </div>
      </div>
    );
  }

  if (id === 'pdf-converter') {
    return (
      <div className="rounded-lg bg-[#0D0F14] border border-[#222631] p-3 overflow-hidden flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-11 h-14 rounded-md bg-[#181B24] border border-white/10 flex flex-col items-center justify-center shrink-0">
            <FileText className="w-4 h-4 text-orange-400" />
            <span className="text-[8px] font-mono text-[#9CA3B0] mt-0.5">PDF</span>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-orange-400 shrink-0" />
          <div className="flex items-center gap-1.5">
            <div className="px-2 py-2.5 rounded-md bg-[#161922] border border-emerald-500/35 text-center">
              <div className="text-[9px] font-mono font-bold text-emerald-300">WEBP</div>
              <div className="text-[8px] text-[#8B95A7]">148 KB</div>
            </div>
            <div className="px-2 py-2.5 rounded-md bg-[#161922] border border-white/10 text-center">
              <div className="text-[9px] font-mono font-bold text-[#D8DEE9]">JPG</div>
              <div className="text-[8px] text-[#8B95A7]">-62%</div>
            </div>
          </div>
        </div>
        <div className="text-right hidden sm:block shrink-0">
          <div className="text-[10px] font-mono text-orange-300">300 DPI</div>
          <div className="text-[9px] text-[#7D8594]">ZIP Ready</div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg bg-[#0D0F14] border border-[#222631] p-2.5 overflow-hidden">
      <svg viewBox="0 0 280 96" className="w-full h-[84px]" aria-hidden="true">
        <path
          d="M 20 74 C 42 18, 114 14, 174 36"
          fill="none"
          stroke="#F97316"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path
          d="M 159 20 L 179 38 L 152 48"
          fill="none"
          stroke="#F97316"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="184" y="20" width="84" height="32" rx="16" fill="#181B24" stroke="#F97316" strokeWidth="1.5" />
        <text
          x="226"
          y="40"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="10"
          fontWeight="700"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          60 FPS SVG
        </text>
        <path d="M 22 82 Q 96 73, 162 82" fill="none" stroke="#10B981" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="20" cy="74" r="4" fill="#FFFFFF" stroke="#F97316" strokeWidth="1.8" />
        <circle cx="174" cy="36" r="3.5" fill="#F97316" />
      </svg>
    </div>
  );
}

export function LandingPage({ onLaunchEditor, onLaunchMotion, onLaunchVector, onLaunchPdf, onOpenVersions }: LandingPageProps) {
  const liveTools = getLiveTools();
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<'pdf' | 'vector' | 'motion' | 'code'>('pdf');
  const latestReleases = RELEASES.slice(0, 3);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(BRAND.email);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2400);
    } catch {
      setCopiedEmail(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[#0E0F12] text-[#ECEEF2] selection:bg-orange-500/30 selection:text-orange-100 overflow-x-clip pb-16 md:pb-0">
      {/* Top Bar Contract: 3 clean zones */}
      <header className="sticky top-0 z-40 w-full bg-[#0E0F12]/90 backdrop-blur-md border-b border-[#22252E] pt-safe">
        <div className="max-w-6xl mx-auto h-14 sm:h-16 px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
          <a href="#top" className="flex items-center gap-2.5 text-white whitespace-nowrap shrink-0">
            <img
              src={BRAND.logoPath}
              alt={`${BRAND.name} logo`}
              referrerPolicy="no-referrer"
              className="w-7 h-7 sm:w-8 sm:h-8 object-contain"
            />
            <span className="text-sm sm:text-base font-bold tracking-tight">{BRAND.name}</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#9CA3B0]">
            <a href="#tools" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Tools
            </a>
            <a href="#demo" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Demo
            </a>
            <button
              type="button"
              onClick={onOpenVersions}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Versions
            </button>
            <a href="#about" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              About
            </a>
            <a
              href={BRAND.contactUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1"
            >
              Contact
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onLaunchVector}
              className="px-3.5 sm:px-4 h-9 rounded-md bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Studio
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden w-10 h-10 rounded-md flex items-center justify-center text-[#C5CCD9] hover:text-white hover:bg-[#191C24] cursor-pointer"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile slide-down drawer */}
        {mobileNavOpen ? (
          <nav className="md:hidden border-t border-[#22252E] bg-[#12141A] px-4 py-3 space-y-1">
            <a
              href="#tools"
              onClick={() => setMobileNavOpen(false)}
              className="block px-3 py-2.5 rounded-lg text-sm font-medium text-[#D6DCE6] hover:bg-[#1C1F28]"
            >
              All Tools
            </a>
            <a
              href="#demo"
              onClick={() => setMobileNavOpen(false)}
              className="block px-3 py-2.5 rounded-lg text-sm font-medium text-[#D6DCE6] hover:bg-[#1C1F28]"
            >
              Watch Demo Video
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                onLaunchPdf();
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#D6DCE6] hover:bg-[#1C1F28] flex items-center justify-between cursor-pointer"
            >
              <span>PDF to Image Tool</span>
              <span className="font-mono text-xs text-emerald-300">New</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                onOpenVersions();
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#D6DCE6] hover:bg-[#1C1F28] flex items-center justify-between cursor-pointer"
            >
              <span>Version History</span>
              <span className="font-mono text-xs text-orange-300">{CURRENT_VERSION}</span>
            </button>
            <a
              href="#about"
              onClick={() => setMobileNavOpen(false)}
              className="block px-3 py-2.5 rounded-lg text-sm font-medium text-[#D6DCE6] hover:bg-[#1C1F28]"
            >
              About Salek
            </a>
            <a
              href={BRAND.contactUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileNavOpen(false)}
              className="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium text-orange-300 hover:bg-[#1C1F28]"
            >
              <span>Say hello</span>
              <ArrowUpRight className="w-4 h-4" />
            </a>
          </nav>
        ) : null}
      </header>

      <main id="top">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[460px] bg-[radial-gradient(ellipse_65%_55%_at_50%_-10%,rgba(249,115,22,0.16),transparent_70%)]"
          />
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-14 sm:pt-16 sm:pb-20 lg:pt-24 lg:pb-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-7 space-y-5 sm:space-y-6">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9CA3B0] font-medium">
                  <span>Made by Salek</span>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={onOpenVersions}
                    className="font-mono text-orange-300 hover:text-orange-200 underline-offset-2 hover:underline cursor-pointer"
                  >
                    {CURRENT_VERSION}
                  </button>
                  <span aria-hidden="true">·</span>
                  <span>4 free browser tools</span>
                </div>

                <h1
                  className="font-bold tracking-tight text-white leading-[1.08]"
                  style={{ fontSize: 'clamp(2.05rem, 4.4vw, 3.65rem)', textWrap: 'balance' }}
                >
                  Crisp code videos, UI animations, and smart vector motion.
                </h1>

                <p className="text-sm sm:text-base text-[#A3AAB8] leading-relaxed max-w-xl">
                  Built for creators, educators, and indie devs who want clean clips without heavy software. Paste code for real <span className="font-mono text-[#ECEEF2]">typing.mp3</span> audio, style UI cards, or animate SVG arrows and diagrams straight to video — right in your browser.
                </p>

                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-5 pt-2">
                  <button
                    type="button"
                    onClick={onLaunchVector}
                    className="min-h-[46px] px-6 py-3 rounded-lg bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Launch Vector Motion
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onLaunchEditor}
                    className="min-h-[46px] px-5 py-3 rounded-lg sm:rounded-none sm:px-0 bg-[#15171C] sm:bg-transparent border border-[#23262F] sm:border-0 text-sm font-medium text-[#D8DCE4] hover:text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Try Code Editor
                    <ArrowRight className="w-4 h-4 text-orange-400" />
                  </button>
                </div>

                {/* Quiet unboxed summary strip */}
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 border-t border-[#1E212A] text-xs text-[#8D95A5]">
                  <span><strong className="font-semibold text-[#ECEEF2]">No signup</strong> or watermarks</span>
                  <span><strong className="font-semibold text-[#ECEEF2]">60 fps</strong> local export</span>
                  <span><strong className="font-semibold text-[#ECEEF2]">Desktop &amp; mobile</strong> ready</span>
                </div>
              </div>

              {/* Interactive Preview Switcher */}
              <div className="lg:col-span-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 p-1 bg-[#15171C] rounded-lg border border-[#23262F]">
                    {(
                      [
                        { id: 'pdf', label: 'PDF' },
                        { id: 'vector', label: 'Vector' },
                        { id: 'motion', label: 'Motion UI' },
                        { id: 'code', label: 'Code Reel' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPreviewMode(tab.id)}
                        className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          previewMode === tab.id ? 'bg-[#252934] text-white' : 'text-[#9CA3B0] hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <span className="hidden sm:inline text-[11px] text-[#7D8594]">Tap preview</span>
                </div>

                {previewMode === 'pdf' ? (
                  <button
                    type="button"
                    onClick={onLaunchPdf}
                    className="group w-full text-left rounded-xl bg-[#15171C] border border-[#252934] hover:border-orange-500/60 transition-colors overflow-hidden cursor-pointer p-5 space-y-3 bg-[radial-gradient(circle_at_78%_18%,rgba(249,115,22,0.16),transparent_60%)]"
                    aria-label="Open PDF to Image Converter & Compressor"
                  >
                    <div className="rounded-lg bg-[#0D0F14] border border-[#232732] p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-8 h-10 rounded bg-[#181B24] border border-orange-500/40 flex items-center justify-center shrink-0">
                            <FileText className="w-4 h-4 text-orange-400" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">slides-deck.pdf</div>
                            <div className="text-[10px] font-mono text-[#8B95A7]">3 pages · 1.8 MB</div>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-emerald-300 font-semibold shrink-0">-68%</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { label: 'p.01', fmt: 'WEBP', size: '184 KB' },
                          { label: 'p.02', fmt: 'WEBP', size: '212 KB' },
                          { label: 'p.03', fmt: 'WEBP', size: '168 KB' },
                        ].map((p) => (
                          <div key={p.label} className="rounded-md bg-[#161A24] border border-[#272D3B] p-2.5 text-center space-y-1">
                            <div className="text-[10px] font-mono text-orange-300">{p.fmt}</div>
                            <div className="text-[11px] font-semibold text-white">{p.label}</div>
                            <div className="text-[9px] font-mono text-[#8B95A7] tabular-nums">{p.size}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="pt-1 flex items-center justify-between text-[11px] text-[#9CA3B0]">
                      <span>300 DPI · Target KB · Batch ZIP</span>
                      <span className="text-orange-300 font-medium group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-1 whitespace-nowrap">
                        Open <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </button>
                ) : previewMode === 'vector' ? (
                  <button
                    type="button"
                    onClick={onLaunchVector}
                    className="group w-full text-left rounded-xl bg-[#15171C] border border-[#252934] hover:border-orange-500/60 transition-colors overflow-hidden cursor-pointer p-5 space-y-3 bg-[radial-gradient(circle_at_78%_18%,rgba(249,115,22,0.16),transparent_60%)]"
                    aria-label="Open Vector Smart Animation Editor"
                  >
                    <div className="rounded-lg bg-[#0D0F14] border border-[#232732] p-3">
                      <svg viewBox="0 0 320 132" className="w-full h-32">
                        <defs>
                          <pattern id="heroVecGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(255,255,255,0.045)" strokeWidth="1" />
                          </pattern>
                        </defs>
                        <rect width="320" height="132" fill="url(#heroVecGrid)" rx="6" />
                        <path
                          d="M 32 104 C 52 28, 128 16, 198 46"
                          fill="none"
                          stroke="#F97316"
                          strokeWidth="6"
                          strokeLinecap="round"
                        />
                        <path
                          d="M 180 26 L 204 48 L 172 60"
                          fill="none"
                          stroke="#F97316"
                          strokeWidth="6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <rect x="208" y="28" width="96" height="38" rx="19" fill="#1C202B" stroke="#F97316" strokeWidth="2" />
                        <text x="256" y="51" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
                          60 FPS SVG
                        </text>
                        <path d="M 34 114 Q 112 104, 188 114" fill="none" stroke="#10B981" strokeWidth="4" strokeLinecap="round" />
                        <circle cx="32" cy="104" r="5" fill="#FFFFFF" stroke="#F97316" strokeWidth="2" />
                        <rect x="202" y="84" width="102" height="24" rx="12" fill="#151821" stroke="#2D3342" />
                        <text x="253" y="100" textAnchor="middle" fill="#FDBA74" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                          ALPHA WEBM
                        </text>
                      </svg>
                    </div>
                    <div className="pt-1 flex items-center justify-between text-[11px] text-[#9CA3B0]">
                      <span>Path morph · Safe zones · Synced SFX</span>
                      <span className="text-orange-300 font-medium group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-1 whitespace-nowrap">
                        Open <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </button>
                ) : previewMode === 'motion' ? (
                  <button
                    type="button"
                    onClick={onLaunchMotion}
                    className="group w-full text-left rounded-xl bg-[#15171C] border border-[#252934] hover:border-orange-500/60 transition-colors overflow-hidden cursor-pointer p-5 space-y-3 bg-[radial-gradient(circle_at_20%_15%,rgba(249,115,22,0.16),transparent_55%)]"
                    aria-label="Open Motion Graphics UI Editor"
                  >
                    <div className="rounded-xl bg-[#1B1E27] border border-white/10 p-3.5 flex items-center gap-3 shadow-lg">
                      <span className="w-9 h-9 rounded-full bg-orange-500 flex items-center justify-center text-white shrink-0">
                        <Check className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-white truncate">Export Complete</div>
                        <div className="text-[11px] text-[#9CA3B0] truncate">Stereo WAV &amp; 1080p ready</div>
                      </div>
                      <span className="text-[10px] font-mono text-[#8B95A7]">now</span>
                    </div>
                    <div className="rounded-xl bg-[#1B1E27] border border-white/10 p-3.5 flex items-center gap-3 translate-x-1 shadow-md">
                      <span className="w-9 h-9 rounded-lg bg-emerald-500 flex items-center justify-center text-white shrink-0">
                        <Bell className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-white truncate">Editable Shapes &amp; Shadows</div>
                        <div className="text-[11px] text-[#9CA3B0] truncate">Drag anywhere on preview</div>
                      </div>
                      <span className="text-[10px] font-mono text-[#8B95A7]">2s</span>
                    </div>
                    <div className="pt-1 flex items-center justify-between text-[11px] text-[#9CA3B0]">
                      <span>6 templates · 10 icons · synced SFX</span>
                      <span className="text-orange-300 font-medium group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-1 whitespace-nowrap">
                        Open <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onLaunchEditor}
                    className="group w-full text-left rounded-xl bg-[#15171C] border border-[#252934] hover:border-orange-500/60 transition-colors overflow-hidden cursor-pointer"
                    aria-label="Open Code & Audio Reel Editor"
                  >
                    <div className="flex items-center justify-between px-4 py-3 bg-[#191C24] border-b border-[#23262F]">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F56]" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E]" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#27C93F]" />
                        <span className="ml-2 text-xs font-mono text-[#949CAC]">hello.py</span>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-[#949CAC]">9:16 · 30 fps</span>
                    </div>
                    <div className="p-5 font-mono text-xs leading-6 text-[#D8DEE9] space-y-0.5 bg-[#0D0F14]">
                      <div>
                        <span className="text-orange-400">def</span> <span className="text-amber-200">make_reel</span>
                        <span className="text-[#8B95A7]">(snippet):</span>
                      </div>
                      <div className="pl-5">
                        sound <span className="text-[#8B95A7]">=</span> <span className="text-emerald-300">&quot;typing.mp3&quot;</span>
                      </div>
                      <div className="pl-5">
                        fps <span className="text-[#8B95A7]">=</span> <span className="text-amber-300">30</span>
                      </div>
                      <div className="h-2" />
                      <div className="pl-5 flex items-center">
                        <span className="text-orange-400">return</span> <span className="text-amber-200">export_video</span>
                        <span className="text-[#8B95A7]">(sound, fps)</span>
                        <span className="inline-block w-0.5 h-4 bg-orange-400 ml-0.5" />
                      </div>
                    </div>
                    <div className="px-5 py-3.5 bg-[#15171C] border-t border-[#23262F] flex items-center gap-3">
                      <span className="w-8 h-8 rounded-md bg-gradient-to-r from-red-500 to-orange-500 flex items-center justify-center text-white shrink-0 group-hover:scale-105 transition-transform">
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                      </span>
                      <div className="flex-1 h-8 flex items-center gap-[2px]">
                        {PREVIEW_WAVEFORM.map((h, i) => (
                          <span
                            key={i}
                            className="flex-1 rounded-full"
                            style={{
                              height: `${h}%`,
                              backgroundColor: i < 28 ? 'rgba(249, 115, 22, 0.85)' : 'rgba(148, 156, 172, 0.24)',
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Tools */}
        <section id="tools" className="border-t border-[#1E2129]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div className="space-y-2 max-w-xl">
                <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-white">
                  What you can make right now
                </h2>
                <p className="text-sm text-[#9CA3B0] leading-relaxed">
                  No sign-up, no watermarks, and nothing leaves your browser. Pick an editor and start creating.
                </p>
              </div>
              <span className="text-xs text-[#8D95A5] whitespace-nowrap font-mono tabular-nums">
                {liveTools.length} tools available
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {liveTools.map((tool, index) => {
                const onOpen =
                  tool.id === 'pdf-converter'
                    ? onLaunchPdf
                    : tool.id === 'vector-editor'
                    ? onLaunchVector
                    : tool.id === 'motion-editor'
                    ? onLaunchMotion
                    : onLaunchEditor;
                return (
                  <article
                    key={tool.id}
                    className={`rounded-xl bg-[#15171C] border p-5 sm:p-6 flex flex-col justify-between gap-5 transition-colors hover:border-orange-500/45 ${
                      tool.id === 'pdf-converter' ? 'border-orange-500/35' : 'border-[#23262F]'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#9CA3B0]">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-orange-400 font-semibold">0{index + 1}.</span>
                          <span aria-hidden="true">·</span>
                          <span>{tool.category}</span>
                        </div>
                        {tool.id === 'pdf-converter' ? (
                          <span className="text-[11px] font-medium text-orange-300">New in {CURRENT_VERSION}</span>
                        ) : null}
                      </div>

                      <ToolMiniPreview id={tool.id} />

                      <div className="space-y-1.5">
                        <h3 className="text-xl font-bold text-white tracking-tight">
                          {tool.name}
                        </h3>
                        <p className="text-sm text-[#A3AAB8] leading-relaxed">
                          {tool.description}
                        </p>
                      </div>

                      <ul className="space-y-1.5 text-[13px] text-[#CFD4DF] pt-1">
                        {tool.highlights.map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-orange-400 shrink-0 mt-1" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#22252E]">
                      <button
                        type="button"
                        onClick={onOpen}
                        className="px-4 py-2.5 rounded-lg bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Open {tool.shortName}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      {tool.githubUrl ? (
                        <a
                          href={tool.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-medium text-[#9CA3B0] hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <GithubIcon className="w-3.5 h-3.5" />
                          Source
                        </a>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Demo Video Showcase */}
        <section id="demo" className="border-t border-[#1E2129]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5 space-y-4">
                <div className="text-xs font-medium text-[#9CA3B0]">Studio walkthrough</div>
                <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-white">
                  See a finished export straight from the browser
                </h2>
                <p className="text-sm text-[#A3AAB8] leading-relaxed">
                  Watch the quick 15-second demo clip showing how Parvez Studio turns simple snippets and shapes into clean, ready-to-post video — or download the MP4 directly.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href="/parvez-studio-demo.mp4"
                    download="parvez-studio-demo.mp4"
                    className="px-5 py-2.5 rounded-lg bg-[#1A1E28] hover:bg-[#232836] border border-[#2D3342] text-xs font-semibold text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-orange-400" />
                    Download Demo MP4
                  </a>
                  <span className="text-xs text-[#7D8594] font-mono tabular-nums">1280×720 · 14.6s</span>
                </div>
              </div>
              <div className="lg:col-span-7">
                <div className="rounded-xl overflow-hidden bg-[#15171C] border border-[#23262F]">
                  <video
                    src="/parvez-studio-demo.mp4"
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full h-auto block bg-black"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Recent Updates / Changelog Preview */}
        <section id="updates" className="border-t border-[#1E2129]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div className="space-y-2 max-w-xl">
                <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-white">
                  Recent updates
                </h2>
                <p className="text-sm text-[#9CA3B0]">
                  Every feature added and bug fixed is logged plainly so nothing changes quietly behind the scenes.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenVersions}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-orange-300 hover:text-orange-200 transition-colors whitespace-nowrap cursor-pointer"
              >
                Read full version log
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {latestReleases.map((rel) => (
                <button
                  key={rel.version}
                  type="button"
                  onClick={onOpenVersions}
                  className="text-left rounded-xl bg-[#15171C] border border-[#23262F] hover:border-orange-500/40 p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-orange-300">{rel.version}</span>
                      <span className="text-[#858D9D]">{rel.date}</span>
                    </div>
                    <h3 className="text-base font-semibold text-white leading-snug">
                      {rel.title}
                    </h3>
                    <p className="text-xs text-[#9CA3B0] leading-relaxed">
                      {rel.note}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#7D8594] pt-2 border-t border-[#22252E]">
                    <span>{rel.changes.length} updates</span>
                    <span aria-hidden="true">·</span>
                    <span>{AREA_LABELS[rel.changes[0].area]}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Why it's built this way */}
        <section className="border-t border-[#1E2129]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
            <div className="mb-8 sm:mb-10 space-y-2 max-w-xl">
              <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-white">
                Built to feel light and straightforward
              </h2>
              <p className="text-sm text-[#9CA3B0] leading-relaxed">
                A few small decisions that make editing faster day to day.
              </p>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
              {REASONS.map((cap) => (
                <div
                  key={cap.index}
                  className={`${cap.span} rounded-xl bg-[#15171C] border border-[#23262F] p-5 sm:p-7 space-y-3`}
                >
                  <div className="text-xs font-mono tabular-nums text-orange-400 font-semibold">
                    {cap.index}
                  </div>
                  <h3 className="text-lg font-semibold text-white tracking-tight">
                    {cap.title}
                  </h3>
                  <p className="text-sm text-[#A3AAB8] leading-relaxed max-w-2xl">
                    {cap.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* About Salek (NO inline form — direct contact link) */}
        <section id="about" className="border-t border-[#1E2129]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
            <div className="rounded-xl bg-[#15171C] border border-[#23262F] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-5 min-h-[260px] sm:min-h-[300px] bg-[radial-gradient(circle_at_50%_38%,rgba(249,115,22,0.14),rgba(23,25,31,0.94)_58%,#101217_100%)] flex items-end justify-center pt-8 px-6">
                <img
                  src={BRAND.avatarPath}
                  alt={BRAND.owner}
                  referrerPolicy="no-referrer"
                  className="w-60 sm:w-72 max-w-[85%] h-auto object-contain object-bottom drop-shadow-2xl select-none"
                />
              </div>

              <div className="lg:col-span-7 p-5 sm:p-8 lg:p-12 flex flex-col justify-center gap-6">
                <div className="space-y-2.5">
                  <div className="text-xs text-[#9CA3B0] font-medium">
                    Hi, I&apos;m the maker behind {BRAND.name}
                  </div>
                  <h2 className="text-2xl lg:text-3xl font-bold text-white tracking-tight">
                    {BRAND.owner}
                  </h2>
                  <p className="text-sm text-[#A3AAB8] leading-relaxed max-w-xl">
                    I like building small, practical tools that solve annoying creative tasks — starting with code reels, UI motion graphics, and smart SVG animations. If you find a bug or have an idea for the next editor, I&apos;d genuinely love to hear from you.
                  </p>
                </div>

                <div className="space-y-2.5 text-xs max-w-lg">
                  <div className="flex items-center justify-between gap-3 py-2.5 border-t border-[#22252E]">
                    <a
                      href={`mailto:${BRAND.email}`}
                      className="inline-flex items-center gap-2 text-[#D8DCE4] hover:text-white transition-colors truncate"
                    >
                      <Mail className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                      <span className="truncate font-mono">{BRAND.email}</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyEmail}
                      className="inline-flex items-center gap-1 text-[#9CA3B0] hover:text-white transition-colors shrink-0 cursor-pointer"
                    >
                      {copiedEmail ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>

                  <a
                    href={BRAND.githubRepo}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 py-2.5 border-t border-b border-[#22252E] text-[#D8DCE4] hover:text-white transition-colors"
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <GithubIcon className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                      <span className="truncate font-mono">{BRAND.githubRepoLabel}</span>
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#8D95A5] shrink-0" />
                  </a>
                </div>

                <div className="flex flex-wrap items-center gap-3.5 pt-1">
                  <a
                    href={BRAND.contactUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    Reach out
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={onOpenVersions}
                    className="px-5 py-2.5 rounded-lg bg-[#1F222B] hover:bg-[#282C37] border border-[#2E323E] text-xs font-medium text-[#D8DCE4] inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5" />
                    Version log
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#1E2129] bg-[#0B0C0F]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#8D95A5]">
          <div className="flex items-center gap-2.5">
            <img
              src={BRAND.logoPath}
              alt={BRAND.name}
              referrerPolicy="no-referrer"
              className="w-5 h-5 object-contain"
            />
            <span className="font-semibold text-[#D6DCE6]">{BRAND.name}</span>
            <span aria-hidden="true">·</span>
            <span>© 2027 {BRAND.owner}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5 sm:gap-6">
            <button type="button" onClick={onLaunchEditor} className="hover:text-white transition-colors cursor-pointer">
              Code Editor
            </button>
            <button type="button" onClick={onLaunchMotion} className="hover:text-white transition-colors cursor-pointer">
              Motion UI
            </button>
            <button type="button" onClick={onLaunchVector} className="hover:text-white transition-colors cursor-pointer">
              Vector Motion
            </button>
            <button type="button" onClick={onLaunchPdf} className="hover:text-white transition-colors cursor-pointer">
              PDF Tool
            </button>
            <button type="button" onClick={onOpenVersions} className="hover:text-white transition-colors cursor-pointer">
              Versions
            </button>
            <a href={BRAND.contactUrl} target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
              Contact
            </a>
            <a href={BRAND.githubRepo} target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
              GitHub
            </a>
          </div>
        </div>
      </footer>

      {/* Fixed Mobile App Bottom Tab Bar (all 3 tools accessible in one tap) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 bg-[#101217]/95 backdrop-blur-md border-t border-[#22252E] pb-safe">
        <a
          href="#top"
          className="min-h-[54px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-orange-400"
        >
          <Home className="w-4 h-4" />
          <span>Home</span>
        </a>
        <button
          type="button"
          onClick={onLaunchEditor}
          className="min-h-[54px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#9CA3B0] active:text-white cursor-pointer"
        >
          <Code2 className="w-4 h-4" />
          <span>Code</span>
        </button>
        <button
          type="button"
          onClick={onLaunchMotion}
          className="min-h-[54px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#9CA3B0] active:text-white cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Motion</span>
        </button>
        <button
          type="button"
          onClick={onLaunchVector}
          className="min-h-[54px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#9CA3B0] active:text-white cursor-pointer"
        >
          <Shapes className="w-4 h-4" />
          <span>Vector</span>
        </button>
        <button
          type="button"
          onClick={onOpenVersions}
          className="min-h-[54px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#9CA3B0] active:text-white cursor-pointer"
        >
          <History className="w-4 h-4" />
          <span>Updates</span>
        </button>
      </nav>
    </div>
  );
}
