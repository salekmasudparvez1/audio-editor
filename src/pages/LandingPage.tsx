import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Mail,
  Play,
  Send,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { BRAND, getLiveTools } from '../tools/registry.ts';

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
}

const PREVIEW_WAVEFORM = [
  16, 28, 12, 46, 72, 34, 18, 62, 84, 38, 14, 52, 76, 44, 22, 68,
  92, 48, 20, 42, 66, 30, 14, 58, 80, 40, 18, 48, 70, 32, 14, 56,
  86, 46, 24, 64, 78, 36, 16, 44, 62, 28, 12, 38, 54, 24, 16, 28,
];

const CAPABILITIES = [
  {
    index: '01.',
    title: 'Sample-accurate typing audio',
    description:
      'Uses real keystroke transients extracted directly from typing.mp3 (or any audio file you upload), with Matched Keystrokes sync, Original Loop gating, stereo WAV export, and optional ambient chords.',
    span: 'lg:col-span-2',
  },
  {
    index: '02.',
    title: 'Built for every screen size',
    description:
      'Preview and render exact vertical Reels (9:16), YouTube HD (16:9), Square (1:1), Portrait (4:5), or custom dimensions with selectable coding fonts and safe-zone guides.',
    span: 'lg:col-span-1',
  },
  {
    index: '03.',
    title: 'CPU-aware rendering trade-offs',
    description:
      'Switch between Eco Draft, Balanced, and Studio Pro profiles. Cache static backdrops, tune shadow quality and frame rates, monitor live frame draw time, and auto-throttle preview scale.',
    span: 'lg:col-span-1',
  },
  {
    index: '04.',
    title: 'Ready for future editors',
    description:
      'Structured around a single strongly-typed tool registry inside the app shell. Right now only the Code & Audio Reel Editor is live, and future tools can be added cleanly without rewriting the frontend.',
    span: 'lg:col-span-2',
  },
];

export function LandingPage({ onLaunchEditor }: LandingPageProps) {
  const liveTools = getLiveTools();
  const audioEditor = liveTools[0];

  const [copiedEmail, setCopiedEmail] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(BRAND.email);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2400);
    } catch {
      setCopiedEmail(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName || !trimmedEmail || !trimmedMessage) {
      setFormError('Please fill in your name, email, and message.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError('Please enter a valid email address.');
      return;
    }
    setFormError(null);
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen w-full bg-[#0A0B0E] text-[#ECEFF4] selection:bg-orange-500/30 selection:text-orange-100">
      {/* Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 w-full bg-[#0A0B0E]/90 backdrop-blur-md border-b border-[#1D212B]">
        <div className="max-w-6xl mx-auto h-16 px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Brand mark + single-line wordmark */}
          <a
            href="#top"
            className="flex items-center gap-2.5 text-white whitespace-nowrap shrink-0"
          >
            <img
              src={BRAND.logoPath}
              alt={`${BRAND.name} logo`}
              className="w-8 h-8 object-contain"
            />
            <span className="text-base font-bold tracking-tight">{BRAND.name}</span>
          </a>

          {/* Zone 2: 4 clean single-line navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#9BA3B4]">
            <a href="#tool" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Tool
            </a>
            <a href="#capabilities" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#creator" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Creator
            </a>
            <a
              href={BRAND.githubRepo}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1"
            >
              GitHub
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onLaunchEditor}
              className="px-4 py-2 rounded-md bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Launch Editor
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="max-w-6xl mx-auto px-6 pt-16 pb-20 lg:pt-24 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="flex items-center gap-2 text-xs text-[#9BA3B4] font-medium">
                <span>Parvez Studio</span>
                <span aria-hidden="true">·</span>
                <span>Browser-first creator tools</span>
                <span aria-hidden="true">·</span>
                <span>Open source</span>
              </div>

              <h1
                className="font-bold tracking-tight text-white leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4.4vw, 3.75rem)', textWrap: 'balance' }}
              >
                Turn code snippets into crisp video reels with real typing sound.
              </h1>

              <p className="text-base text-[#A0A8B8] leading-relaxed max-w-xl">
                A modular SaaS workspace starting with our Code &amp; Audio Reel Editor. Paste code, pick your screen size and font, sync real <span className="font-mono text-[#E2E6EE]">typing.mp3</span> audio, control CPU usage, and export straight from your browser.
              </p>

              <div className="flex flex-wrap items-center gap-5 pt-2">
                <button
                  type="button"
                  onClick={onLaunchEditor}
                  className="px-6 py-3 rounded-md bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Open Audio Editor
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href={BRAND.githubRepo}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-[#C5CCD9] hover:text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <GithubIcon className="w-4 h-4" />
                  View on GitHub
                </a>
              </div>
            </div>

            {/* Right: Interactive visual preview panel */}
            <div className="lg:col-span-5">
              <button
                type="button"
                onClick={onLaunchEditor}
                className="group w-full text-left rounded-lg bg-[#11141B] border border-[#222734] hover:border-orange-500/60 transition-colors overflow-hidden cursor-pointer"
                aria-label="Open Code & Audio Reel Editor"
              >
                {/* Mock editor window bar */}
                <div className="flex items-center justify-between px-4 py-3 bg-[#151922] border-b border-[#222734]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F56]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#27C93F]" />
                    <span className="ml-2 text-xs font-mono text-[#8D96A8]">main.py</span>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-[#8D96A8]">
                    9:16 · 30 fps
                  </span>
                </div>

                {/* Code snippet preview */}
                <div className="p-5 font-mono text-xs leading-6 text-[#D8DEE9] space-y-0.5 bg-[#0D1016]">
                  <div>
                    <span className="text-orange-400">from</span>{' '}
                    <span className="text-[#E6EAF2]">fastapi</span>{' '}
                    <span className="text-orange-400">import</span>{' '}
                    <span className="text-sky-300">FastAPI</span>
                  </div>
                  <div className="h-3" />
                  <div>
                    <span className="text-[#E6EAF2]">app</span>{' '}
                    <span className="text-[#8B95A7]">=</span>{' '}
                    <span className="text-sky-300">FastAPI</span>
                    <span className="text-[#8B95A7]">()</span>
                  </div>
                  <div className="h-3" />
                  <div>
                    <span className="text-rose-300">@app.get</span>
                    <span className="text-[#8B95A7]">(</span>
                    <span className="text-emerald-300">&quot;/&quot;</span>
                    <span className="text-[#8B95A7]">)</span>
                  </div>
                  <div>
                    <span className="text-orange-400">def</span>{' '}
                    <span className="text-sky-300">read_root</span>
                    <span className="text-[#8B95A7]">():</span>
                  </div>
                  <div className="pl-6 flex items-center">
                    <span className="text-orange-400">return</span>
                    <span className="text-[#8B95A7]"> &#123;</span>
                    <span className="text-emerald-300">&quot;status&quot;</span>
                    <span className="text-[#8B95A7]">: </span>
                    <span className="text-emerald-300">&quot;ready&quot;</span>
                    <span className="text-[#8B95A7]">&#125;</span>
                    <span className="inline-block w-0.5 h-4 bg-orange-400 ml-0.5" />
                  </div>
                </div>

                {/* Real waveform preview strip */}
                <div className="px-5 py-3.5 bg-[#12161E] border-t border-[#222734] flex items-center gap-3">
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
                          backgroundColor:
                            i < 28 ? 'rgba(249, 115, 22, 0.8)' : 'rgba(139, 149, 167, 0.25)',
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className="px-5 py-2.5 border-t border-[#1C202B] flex items-center justify-between text-[11px] font-mono tabular-nums text-[#8D96A8]">
                  <span>Audio: typing.mp3 · Stereo</span>
                  <span className="text-orange-300 group-hover:text-orange-200 inline-flex items-center gap-1 font-sans font-medium">
                    Launch workspace
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </button>
            </div>
          </div>
        </section>

        {/* Active Suite Tool Section */}
        <section id="tool" className="border-t border-[#1A1E27]">
          <div className="max-w-6xl mx-auto px-6 py-20">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div className="space-y-2 max-w-xl">
                <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-white">
                  Available Tool
                </h2>
                <p className="text-sm text-[#9BA3B4] leading-relaxed">
                  Right now the studio ships with one production editor. The frontend registry is structured cleanly so additional tools can join as they are built.
                </p>
              </div>
              <div className="text-xs font-mono tabular-nums text-[#8D96A8] whitespace-nowrap">
                {liveTools.length} live module · Local browser export
              </div>
            </div>

            {audioEditor ? (
              <div className="rounded-lg bg-[#11141B] border border-[#222734] p-7 lg:p-9 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center gap-2 text-xs text-[#9BA3B4]">
                    <span>{audioEditor.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>Active in workspace</span>
                  </div>
                  <h3 className="text-2xl font-bold text-white tracking-tight">
                    {audioEditor.name}
                  </h3>
                  <p className="text-sm text-[#A0A8B8] leading-relaxed max-w-2xl">
                    {audioEditor.description}
                  </p>
                  <div className="flex flex-wrap items-center gap-5 pt-2">
                    <button
                      type="button"
                      onClick={onLaunchEditor}
                      className="px-5 py-2.5 rounded-md bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Launch Audio Editor
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <a
                      href={audioEditor.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-[#C5CCD9] hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <GithubIcon className="w-3.5 h-3.5" />
                      {BRAND.githubRepoLabel}
                    </a>
                  </div>
                </div>

                <div className="lg:col-span-5 lg:border-l lg:border-[#222734] lg:pl-8 space-y-3">
                  <div className="text-xs font-semibold text-[#D6DCE6]">Included in this release</div>
                  <ul className="space-y-2.5 text-sm text-[#A0A8B8]">
                    {audioEditor.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {/* Capabilities Asymmetric Grid */}
        <section id="capabilities" className="border-t border-[#1A1E27]">
          <div className="max-w-6xl mx-auto px-6 py-20">
            <div className="mb-10 space-y-2 max-w-xl">
              <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-white">
                How the studio is engineered
              </h2>
              <p className="text-sm text-[#9BA3B4] leading-relaxed">
                Designed to run fast on everyday laptops while staying modular for future expansion.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {CAPABILITIES.map((cap) => (
                <div
                  key={cap.index}
                  className={`${cap.span} rounded-lg bg-[#11141B] border border-[#222734] p-7 space-y-3`}
                >
                  <div className="text-xs font-mono tabular-nums text-orange-400 font-semibold">
                    {cap.index}
                  </div>
                  <h3 className="text-lg font-semibold text-white tracking-tight">
                    {cap.title}
                  </h3>
                  <p className="text-sm text-[#A0A8B8] leading-relaxed max-w-2xl">
                    {cap.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Creator Profile & Contact Section */}
        <section id="creator" className="border-t border-[#1A1E27]">
          <div className="max-w-6xl mx-auto px-6 py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              {/* Left: Salek Masud Parvez portrait + verified links */}
              <div className="lg:col-span-5 rounded-lg bg-[#11141B] border border-[#222734] overflow-hidden flex flex-col">
                <div className="relative flex-1 min-h-[300px] bg-[radial-gradient(circle_at_50%_38%,rgba(249,115,22,0.14),rgba(20,24,33,0.92)_58%,#0E1117_100%)] flex items-end justify-center overflow-hidden pt-8">
                  <img
                    src={BRAND.avatarPath}
                    alt={BRAND.owner}
                    className="w-72 max-w-[85%] h-auto object-contain object-bottom drop-shadow-2xl select-none"
                  />
                </div>
                <div className="p-6 border-t border-[#222734] space-y-4 bg-[#11141B]">
                  <div>
                    <h2 className="text-xl font-bold text-white tracking-tight">
                      {BRAND.owner}
                    </h2>
                    <p className="text-xs text-[#9BA3B4] mt-1">
                      Creator &amp; Developer · {BRAND.name}
                    </p>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-3 py-2 border-t border-[#1D222D]">
                      <a
                        href={`mailto:${BRAND.email}`}
                        className="inline-flex items-center gap-2 text-[#D6DCE6] hover:text-white transition-colors truncate"
                      >
                        <Mail className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                        <span className="truncate font-mono">{BRAND.email}</span>
                      </a>
                      <button
                        type="button"
                        onClick={handleCopyEmail}
                        className="inline-flex items-center gap-1 text-[#9BA3B4] hover:text-white transition-colors shrink-0 cursor-pointer"
                        aria-label="Copy email address"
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
                      className="flex items-center justify-between gap-3 py-2 border-t border-[#1D222D] text-[#D6DCE6] hover:text-white transition-colors"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <GithubIcon className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                        <span className="truncate font-mono">salekmasudparvez1/audio-editor</span>
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#8D96A8] shrink-0" />
                    </a>
                  </div>
                </div>
              </div>

              {/* Right: Clean validated contact / feedback form */}
              <div className="lg:col-span-7 rounded-lg bg-[#11141B] border border-[#222734] p-7 lg:p-9 flex flex-col justify-between">
                <div className="space-y-2 mb-6">
                  <h3 className="text-2xl font-bold text-white tracking-tight">
                    Suggest a tool or get in touch
                  </h3>
                  <p className="text-sm text-[#9BA3B4] leading-relaxed">
                    More developer and media editors are planned for {BRAND.name}. Send feedback, report an issue, or reach out directly by email.
                  </p>
                </div>

                {submitted ? (
                  <div className="my-auto py-10 space-y-4">
                    <div className="w-10 h-10 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                      <Check className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-base font-semibold text-white">Message ready to send</h4>
                      <p className="text-sm text-[#A0A8B8] max-w-md">
                        Thanks, {name.trim()}. Click below to open your email app addressed to {BRAND.email}, or reset the form.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <a
                        href={`mailto:${BRAND.email}?subject=${encodeURIComponent(
                          `Parvez Studio feedback from ${name.trim()}`
                        )}&body=${encodeURIComponent(`${message.trim()}\n\nFrom: ${name.trim()} (${email.trim()})`)}`}
                        className="px-4 py-2.5 rounded-md bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        Open in Email App
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setSubmitted(false);
                          setName('');
                          setEmail('');
                          setMessage('');
                        }}
                        className="px-4 py-2.5 rounded-md bg-[#191D26] hover:bg-[#232938] border border-[#2A3242] text-xs font-medium text-[#D6DCE6] cursor-pointer"
                      >
                        Send Another
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-[#C5CCD9]">Your name</span>
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Alex Rahman"
                          className="w-full rounded-md bg-[#0D1016] border border-[#252B39] px-3.5 py-2.5 text-sm text-white placeholder:text-[#5B6476] focus:border-orange-500 focus:outline-none"
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-[#C5CCD9]">Email address</span>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full rounded-md bg-[#0D1016] border border-[#252B39] px-3.5 py-2.5 text-sm text-white placeholder:text-[#5B6476] focus:border-orange-500 focus:outline-none"
                        />
                      </label>
                    </div>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-[#C5CCD9]">Message</span>
                      <textarea
                        rows={5}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Share feedback on the audio editor or suggest the next tool to build..."
                        className="w-full rounded-md bg-[#0D1016] border border-[#252B39] px-3.5 py-2.5 text-sm text-white placeholder:text-[#5B6476] focus:border-orange-500 focus:outline-none resize-y"
                      />
                    </label>

                    {formError ? (
                      <div className="text-xs text-rose-400" role="alert">
                        {formError}
                      </div>
                    ) : null}

                    <div className="pt-1 flex items-center justify-between gap-4">
                      <button
                        type="submit"
                        className="px-5 py-2.5 rounded-md bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Prepare Email
                      </button>
                      <span className="text-[11px] text-[#7D8799]">
                        Direct to {BRAND.email}
                      </span>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#1A1E27] bg-[#08090C]">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#8D96A8]">
          <div className="flex items-center gap-2.5">
            <img src={BRAND.logoPath} alt={BRAND.name} className="w-5 h-5 object-contain" />
            <span className="font-semibold text-[#D6DCE6]">{BRAND.name}</span>
            <span aria-hidden="true">·</span>
            <span>© 2026 {BRAND.owner}</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={onLaunchEditor}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Audio Editor
            </button>
            <a href={`mailto:${BRAND.email}`} className="hover:text-white transition-colors">
              Email
            </a>
            <a
              href={BRAND.githubRepo}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
