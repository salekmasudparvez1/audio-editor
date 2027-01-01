import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Code2,
  History,
  Home,
  Mail,
  Shapes,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  AREA_LABELS,
  CURRENT_VERSION,
  RELEASES,
  getChangeStats,
  type ChangeArea,
  type ChangeType,
} from '../data/changelog.ts';
import { BRAND } from '../tools/registry.ts';

interface VersionsPageProps {
  onBackHome: () => void;
  onLaunchEditor: () => void;
  onLaunchMotion: () => void;
  onLaunchVector?: () => void;
  onLaunchPdf?: () => void;
}

type TypeFilter = 'all' | ChangeType;
type AreaFilter = 'all' | ChangeArea;

const TYPE_META: Record<ChangeType, { label: string; colorClass: string; dotClass: string }> = {
  added: {
    label: 'Added',
    colorClass: 'text-emerald-300',
    dotClass: 'bg-emerald-400',
  },
  fixed: {
    label: 'Fixed',
    colorClass: 'text-orange-300',
    dotClass: 'bg-orange-400',
  },
  improved: {
    label: 'Improved',
    colorClass: 'text-sky-300',
    dotClass: 'bg-sky-400',
  },
};

export function VersionsPage({ onBackHome, onLaunchEditor, onLaunchMotion, onLaunchVector, onLaunchPdf }: VersionsPageProps) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [areaFilter, setAreaFilter] = useState<AreaFilter>('all');
  const stats = useMemo(() => getChangeStats(), []);

  const filteredReleases = useMemo(() => {
    return RELEASES.map((release) => ({
      ...release,
      changes: release.changes.filter((entry) => {
        const matchType = typeFilter === 'all' || entry.type === typeFilter;
        const matchArea = areaFilter === 'all' || entry.area === areaFilter;
        return matchType && matchArea;
      }),
    })).filter((release) => release.changes.length > 0);
  }, [typeFilter, areaFilter]);

  const scrollToVersion = (version: string) => {
    const el = document.getElementById(`release-${version.replace(/\./g, '-')}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[#0E0F12] text-[#ECEEF2] selection:bg-orange-500/30 selection:text-orange-100 overflow-x-clip pb-20 md:pb-0">
      {/* Top Bar Contract */}
      <header className="sticky top-0 z-40 w-full bg-[#0E0F12]/92 backdrop-blur-md border-b border-[#22252E] pt-safe">
        <div className="max-w-5xl mx-auto h-14 sm:h-16 px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
          <button
            type="button"
            onClick={onBackHome}
            className="flex items-center gap-2.5 text-white hover:opacity-85 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img src={BRAND.logoPath} alt={BRAND.name} className="w-7 h-7 sm:w-8 sm:h-8 object-contain" />
            <span className="text-sm sm:text-base font-bold tracking-tight">{BRAND.name}</span>
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#9CA3B0]">
            <button
              type="button"
              onClick={onBackHome}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={onLaunchEditor}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Code Editor
            </button>
            <button
              type="button"
              onClick={onLaunchMotion}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Motion UI
            </button>
            {onLaunchVector ? (
              <button
                type="button"
                onClick={onLaunchVector}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Vector Motion
              </button>
            ) : null}
            {onLaunchPdf ? (
              <button
                type="button"
                onClick={onLaunchPdf}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                PDF Tool
              </button>
            ) : null}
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

          <button
            type="button"
            onClick={onLaunchPdf ?? onLaunchVector ?? onLaunchMotion}
            className="px-3.5 sm:px-4 h-9 rounded-md bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Try Latest
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-10 pb-20 sm:pt-14">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9CA3B0] hover:text-white transition-colors mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to {BRAND.name}
        </button>

        {/* Intro Header */}
        <section className="space-y-4 pb-8 border-b border-[#22252E]">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#9CA3B0]">
            <span>Release Notes</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-orange-300">{CURRENT_VERSION}</span>
            <span aria-hidden="true">·</span>
            <span>Updated Jan 1, 2027</span>
          </div>

          <h1
            className="font-bold tracking-tight text-white leading-[1.12]"
            style={{ fontSize: 'clamp(1.9rem, 4vw, 3rem)', textWrap: 'balance' }}
          >
            Every update, fix, and new tool we have shipped.
          </h1>

          <p className="text-sm sm:text-base text-[#A3AAB8] leading-relaxed max-w-2xl">
            I keep this log plain and honest so you can always see what was added, what broke and got fixed, and how all four tools have grown over time.
          </p>

          {/* Quiet unboxed summary figures */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs sm:text-sm tabular-nums text-[#9CA3B0]">
            <div>
              <span className="font-mono font-semibold text-white">{stats.releases}</span> releases
            </div>
            <div>
              <span className="font-mono font-semibold text-emerald-300">{stats.added}</span> added
            </div>
            <div>
              <span className="font-mono font-semibold text-orange-300">{stats.fixed}</span> fixed
            </div>
            <div>
              <span className="font-mono font-semibold text-sky-300">{stats.improved}</span> improved
            </div>
          </div>
        </section>

        {/* Interactive Filter Controls */}
        <section className="py-6 border-b border-[#22252E] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#15171C] rounded-lg border border-[#23262F] w-fit">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'added', label: 'Added' },
                  { id: 'fixed', label: 'Fixed' },
                  { id: 'improved', label: 'Improved' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    typeFilter === tab.id
                      ? 'bg-[#252934] text-white'
                      : 'text-[#9CA3B0] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              <button
                type="button"
                onClick={() => setAreaFilter('all')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  areaFilter === 'all'
                    ? 'bg-orange-500/15 text-orange-200 border border-orange-500/50'
                    : 'bg-[#15171C] text-[#9CA3B0] border border-[#23262F] hover:text-white'
                }`}
              >
                Everything
              </button>
              {(Object.keys(AREA_LABELS) as ChangeArea[]).map((area) => (
                <button
                  key={area}
                  type="button"
                  onClick={() => setAreaFilter(area)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    areaFilter === area
                      ? 'bg-orange-500/15 text-orange-200 border border-orange-500/50'
                      : 'bg-[#15171C] text-[#9CA3B0] border border-[#23262F] hover:text-white'
                  }`}
                >
                  {AREA_LABELS[area]}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Version Jump Links */}
          <div className="flex items-center gap-2 overflow-x-auto text-xs font-mono pb-1">
            <span className="text-[#788090] font-sans shrink-0 mr-1">Jump to:</span>
            {RELEASES.map((r) => (
              <button
                key={r.version}
                type="button"
                onClick={() => scrollToVersion(r.version)}
                className="px-2 py-1 rounded text-[#A3AAB8] hover:text-white hover:bg-[#191C24] transition-colors shrink-0 cursor-pointer"
              >
                {r.version}
              </button>
            ))}
          </div>
        </section>

        {/* Timeline of Releases */}
        <section className="pt-8 space-y-10 sm:space-y-12">
          {filteredReleases.length === 0 ? (
            <div className="rounded-xl bg-[#15171C] border border-[#23262F] p-8 text-center space-y-3">
              <Wrench className="w-6 h-6 text-[#788090] mx-auto" />
              <p className="text-sm text-[#C6CBD6]">No updates match both filters right now.</p>
              <button
                type="button"
                onClick={() => {
                  setTypeFilter('all');
                  setAreaFilter('all');
                }}
                className="px-4 py-2 rounded-md bg-[#232732] hover:bg-[#2C3140] text-xs font-medium text-white cursor-pointer"
              >
                Show all changes
              </button>
            </div>
          ) : (
            filteredReleases.map((release) => (
              <article
                key={release.version}
                id={`release-${release.version.replace(/\./g, '-')}`}
                className="scroll-mt-24 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 pb-10 border-b border-[#1E2129] last:border-b-0"
              >
                {/* Version Metadata Column */}
                <div className="md:col-span-3 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-mono font-bold text-white">{release.version}</span>
                    {release.isCurrent ? (
                      <span className="text-[11px] font-medium text-orange-300">Latest</span>
                    ) : null}
                  </div>
                  <div className="text-xs text-[#8D95A5]">{release.date}</div>
                  <div className="text-xs text-[#6E7686] pt-1 font-mono tabular-nums">
                    {release.changes.length} {release.changes.length === 1 ? 'note' : 'notes'}
                  </div>
                </div>

                {/* Release Details Column */}
                <div className="md:col-span-9 space-y-5">
                  <div className="space-y-2">
                    <h2 className="text-xl font-bold text-white tracking-tight">
                      {release.title}
                    </h2>
                    <p className="text-sm text-[#A3AAB8] leading-relaxed">
                      {release.note}
                    </p>
                  </div>

                  <ul className="space-y-3.5">
                    {release.changes.map((entry, idx) => {
                      const meta = TYPE_META[entry.type];
                      return (
                        <li
                          key={idx}
                          className="rounded-lg bg-[#15171C] border border-[#23262F] px-4 py-3.5 space-y-1"
                        >
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className={`font-semibold ${meta.colorClass}`}>
                              {meta.label}
                            </span>
                            <span className="text-[#4F5666]" aria-hidden="true">·</span>
                            <span className="text-[#9CA3B0]">{AREA_LABELS[entry.area]}</span>
                          </div>
                          <p className="text-sm font-medium text-[#ECEEF2] leading-snug">
                            {entry.summary}
                          </p>
                          {entry.detail ? (
                            <p className="text-xs text-[#959DAD] leading-relaxed pt-0.5">
                              {entry.detail}
                            </p>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </article>
            ))
          )}
        </section>

        {/* Closing friendly CTA */}
        <section className="mt-10 rounded-xl bg-[#15171C] border border-[#23262F] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-lg">
            <h2 className="text-lg font-bold text-white">Spotted a bug or want a feature next?</h2>
            <p className="text-sm text-[#9CA3B0]">
              Send me a note directly on my site — I read every message and add fixes right into the next version here.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href={BRAND.contactUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              Say hello
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={onLaunchEditor}
              className="px-4 py-2.5 rounded-lg bg-[#1F222B] hover:bg-[#282C37] border border-[#2E323E] text-xs font-medium text-[#D8DCE4] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              Open Editor
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#1E2129] bg-[#0B0C0F]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#8D95A5]">
          <div className="flex items-center gap-2.5">
            <img src={BRAND.logoPath} alt={BRAND.name} className="w-5 h-5 object-contain" />
            <span className="font-semibold text-[#D6DCE6]">{BRAND.name}</span>
            <span aria-hidden="true">·</span>
            <span>{CURRENT_VERSION}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <button type="button" onClick={onBackHome} className="hover:text-white transition-colors cursor-pointer">
              Home
            </button>
            <button type="button" onClick={onLaunchEditor} className="hover:text-white transition-colors cursor-pointer">
              Code Editor
            </button>
            <button type="button" onClick={onLaunchMotion} className="hover:text-white transition-colors cursor-pointer">
              Motion UI
            </button>
            {onLaunchVector ? (
              <button type="button" onClick={onLaunchVector} className="hover:text-white transition-colors cursor-pointer">
                Vector Motion
              </button>
            ) : null}
            {onLaunchPdf ? (
              <button type="button" onClick={onLaunchPdf} className="hover:text-white transition-colors cursor-pointer">
                PDF Tool
              </button>
            ) : null}
            <a href={BRAND.githubRepo} target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
              GitHub
            </a>
          </div>
        </div>
      </footer>

      {/* Mobile bottom tab bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 bg-[#101217]/95 backdrop-blur-md border-t border-[#22252E] pb-safe">
        <button
          type="button"
          onClick={onBackHome}
          className="min-h-[54px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#9CA3B0] active:text-white cursor-pointer"
        >
          <Home className="w-4 h-4" />
          <span>Home</span>
        </button>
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
        <span className="min-h-[54px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-orange-400">
          <History className="w-4 h-4" />
          <span>Updates</span>
        </span>
        {onLaunchVector ? (
          <button
            type="button"
            onClick={onLaunchVector}
            className="min-h-[54px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#9CA3B0] active:text-white cursor-pointer"
          >
            <Shapes className="w-4 h-4" />
            <span>Vector</span>
          </button>
        ) : (
          <a
            href={BRAND.contactUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[54px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#9CA3B0] active:text-white"
          >
            <Mail className="w-4 h-4" />
            <span>Contact</span>
          </a>
        )}
      </nav>
    </div>
  );
}
