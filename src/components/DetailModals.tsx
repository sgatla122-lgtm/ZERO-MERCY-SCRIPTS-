import {
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Heart,
  KeyRound,
  Layers,
  Maximize2,
  Share2,
  Smartphone,
  Sparkles,
  Terminal,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ExecutorEntry, ScriptEntry } from '../types';
import { Tilt3DCard } from './Tilt3DCard';

const INFINITE_YIELD_LOADSTRING =
  "loadstring(game:HttpGet('https://raw.githubusercontent.com/EdgeIY/infiniteyield/master/source'))()";

const INFINITE_YIELD_COMMANDS = [
  { cmd: ';noclip', desc: 'Walk through walls & solid objects' },
  { cmd: ';fly', desc: 'Free-flight movement in 3D space' },
  { cmd: ';fling', desc: 'Launch target players with velocity' },
  { cmd: ';walkfling', desc: 'High-speed spinning walk fling' },
  { cmd: ';antifling', desc: 'Block incoming fling collisions' },
  { cmd: ';infjump', desc: 'Unlimited mid-air jumping' },
  { cmd: ';speed 60', desc: 'Boost character WalkSpeed' },
  { cmd: ';jump 120', desc: 'Boost character JumpPower' },
  { cmd: ';esp', desc: 'Reveal players through walls' },
  { cmd: ';goto', desc: 'Teleport directly to a player' },
  { cmd: ';btools', desc: 'Spawn classic client build tools' },
  { cmd: ';rejoin', desc: 'Quick reconnect to same server' },
];

export function ScriptDetailsModal({
  script,
  isLiked,
  isBookmarked,
  onLike,
  onBookmark,
  onClose,
  onAskAi,
}: {
  script: ScriptEntry | null;
  isLiked: boolean;
  isBookmarked: boolean;
  onLike: (id: string) => void;
  onBookmark: (id: string) => void;
  onClose: () => void;
  onAskAi?: (prompt: string, context: string) => void;
}) {
  const [copiedType, setCopiedType] = useState<'loadstring' | 'script' | 'source' | 'share' | 'iy' | string | null>(null);
  const [hideLoadstring, setHideLoadstring] = useState(false);
  const [hideFullSource, setHideFullSource] = useState(false);
  const [imgErr, setImgErr] = useState(false);
  const [fullscreenThumb, setFullscreenThumb] = useState(false);

  useEffect(() => {
    setCopiedType(null);
    setImgErr(false);
    setHideLoadstring(false);
    setHideFullSource(false);
    setFullscreenThumb(false);
  }, [script]);

  useEffect(() => {
    if (!script) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [script, onClose]);

  if (!script) return null;

  const primaryLoadstring =
    script.loadstring ||
    `-- ZERO MERCY Loader (${script.title})\nprint("Loaded ${script.title.replace(/"/g, '')}")`;
  const fullScriptToCopy = script.fullSource || primaryLoadstring;

  const copyText = async (text: string, kind: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback
    }
    setCopiedType(kind);
    window.setTimeout(() => setCopiedType(null), 2000);
  };

  const downloadLua = () => {
    const content = script.fullSource || primaryLoadstring;
    if (!content) return;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${script.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.lua`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const mergeUnique = (base: string[], defaults: string[]) => {
    const out: string[] = [];
    const seen = new Set<string>();
    [...defaults, ...base].forEach((item) => {
      const k = item.trim().toLowerCase();
      if (k && !seen.has(k)) {
        seen.add(k);
        out.push(item);
      }
    });
    return out;
  };

  const powerSections = [
    {
      label: 'Movement (IY Ready)',
      items: mergeUnique(script.powers.movement || [], ['noclip', 'fly', 'walkspeed', 'infjump']),
    },
    {
      label: 'Fling & Physics (IY Ready)',
      items: mergeUnique(script.powers.playerUtilities || [], ['fling', 'walkfling', 'antifling']),
    },
    { label: 'Combat', items: script.powers.combat },
    { label: 'Farming', items: script.powers.farming },
    { label: 'Visuals', items: mergeUnique(script.powers.visuals || [], ['esp']) },
    { label: 'Teleportation', items: mergeUnique(script.powers.teleportation || [], ['goto', 'rejoin']) },
    { label: 'GUI Features', items: script.powers.guiFeatures },
    { label: 'Other Powers', items: script.powers.otherPowers },
  ].filter((sec) => sec.items && sec.items.length > 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="script-detail-title"
      className="zm-3d-stage fixed inset-0 z-50 h-screen w-screen overflow-y-auto bg-[#F6F3FB] text-zinc-900 dark:bg-[#06030D] dark:text-purple-50"
    >
      {/* Ambient Royal Purple 3D Horizon Glow + Perspective Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(147,51,234,0.32),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(124,58,237,0.24),transparent_50%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-20 dark:opacity-30"
        style={{
          backgroundImage:
            'linear-gradient(rgba(168,85,247,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(168,85,247,0.18) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
        }}
      />

      {/* 100% Full-Screen Raw Thumbnail Lightbox */}
      {fullscreenThumb && script.thumbnail && !imgErr && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full screen script thumbnail"
          onClick={() => setFullscreenThumb(false)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black"
        >
          <img
            src={script.thumbnail}
            alt={script.title}
            referrerPolicy="no-referrer"
            className="h-screen w-screen object-cover sm:object-contain"
          />
          <button
            type="button"
            onClick={() => setFullscreenThumb(false)}
            aria-label="Close full screen thumbnail"
            className="fixed top-5 right-5 inline-flex h-11 items-center gap-2 rounded-xl border border-purple-400/70 bg-[#120826]/90 px-4 text-xs font-bold text-white shadow-xl hover:bg-purple-600 cursor-pointer"
          >
            <X className="h-4 w-4" />
            <span>Exit Full Screen</span>
          </button>
        </div>
      )}

      {/* Sticky Full-Screen Top Bar with Prominent Close X */}
      <header className="sticky top-0 z-20 border-b border-purple-200/70 bg-[#F6F3FB]/95 shadow-sm dark:border-purple-500/30 dark:bg-[#090414]/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-purple-500/45 bg-[#160A2B] text-purple-200">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-xs font-bold tracking-widest text-purple-800 uppercase dark:text-purple-200">
                ZERO MERCY · {script.sourcePlatform}
              </p>
              <p className="truncate text-[11px] text-zinc-500 dark:text-purple-300/70">
                {script.gameName} · {script.category}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close full screen script view"
            onClick={onClose}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-purple-400/55 bg-white px-4 text-xs font-bold text-purple-950 shadow-sm transition-colors hover:border-purple-600 hover:bg-purple-700 hover:text-white dark:bg-[#160B2B] dark:text-purple-100 dark:hover:border-purple-400 dark:hover:bg-purple-600 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
            <span>Close</span>
          </button>
        </div>
      </header>

      {/* Main Full-Screen 3D Content */}
      <div className="relative z-10 mx-auto max-w-6xl space-y-6 px-4 py-6 sm:space-y-8 sm:px-8 sm:py-8">
        {/* 3D Tilt Hero Showcase Card with 100% Full-Bleed Edge-to-Edge Thumbnail */}
        <Tilt3DCard maxTilt={4} className="rounded-3xl">
          <section className="zm-3d-elevate overflow-hidden rounded-3xl border border-purple-400/45 bg-white shadow-[0_28px_80px_-24px_rgba(124,58,237,0.65)] dark:bg-[#120A22]">
            <div className="relative h-72 w-full overflow-hidden bg-[#090414] sm:h-96 lg:h-[430px]">
              {script.thumbnail && !imgErr ? (
                <img
                  src={script.thumbnail}
                  alt={script.title}
                  referrerPolicy="no-referrer"
                  onError={() => setImgErr(true)}
                  className="absolute inset-0 h-full w-full object-cover object-center"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#190B33] to-[#581C87]/70">
                  <Terminal className="h-12 w-12 text-purple-200" />
                </div>
              )}

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080312] via-[#080312]/35 to-transparent"
              />

              {script.thumbnail && !imgErr && (
                <button
                  type="button"
                  onClick={() => setFullscreenThumb(true)}
                  aria-label="Open thumbnail 100% full screen"
                  className="absolute top-4 right-4 z-10 inline-flex h-9 items-center gap-1.5 rounded-xl border border-purple-300/60 bg-[#0B0419]/85 px-3 text-xs font-bold text-white shadow-lg transition-colors hover:bg-purple-700 cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Full Screen Image</span>
                </button>
              )}

              <div className="absolute inset-x-5 bottom-5 sm:inset-x-8 sm:bottom-6">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-purple-200">
                  <span>{script.gameName}</span>
                <span aria-hidden="true">·</span>
                <span className="text-purple-200/85">{script.category}</span>
                {script.verified && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Verified</span>
                    </span>
                  </>
                )}
              </div>

              <h1
                id="script-detail-title"
                className="zm-3d-text mt-1.5 font-display text-2xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl"
              >
                {script.title}
              </h1>

              <p className="mt-1.5 text-xs font-medium text-purple-100/85 sm:text-sm">
                Creator: <span className="text-white">{script.creator}</span> ·
                Updated: {script.updatedAt} ·{' '}
                <span className="tabular-nums">{script.views.toLocaleString()} views</span> ·{' '}
                <span className="tabular-nums">{script.likes.toLocaleString()} likes</span>
              </p>
              </div>
            </div>

            <div className="space-y-5 p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded-lg border border-purple-200 px-2.5 py-1 text-zinc-700 dark:border-purple-500/25 dark:bg-[#0B0518] dark:text-purple-100">
                  <KeyRound className="h-3.5 w-3.5 text-purple-500 dark:text-purple-300" />
                  {script.keyless ? 'Keyless Access' : 'Key System'}
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg border border-purple-200 px-2.5 py-1 text-zinc-700 dark:border-purple-500/25 dark:bg-[#0B0518] dark:text-purple-100">
                  <Smartphone className="h-3.5 w-3.5 text-purple-500 dark:text-purple-300" />
                  {script.mobileCompatible ? 'Mobile & PC Ready' : 'Desktop Focused'}
                </span>

                <button
                  type="button"
                  onClick={() => onLike(script.id)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 font-semibold cursor-pointer ${
                    isLiked
                      ? 'border-fuchsia-500 bg-fuchsia-600 text-white'
                      : 'border-purple-200 text-zinc-800 hover:border-purple-500 dark:border-purple-500/30 dark:text-purple-100'
                  }`}
                >
                  <Heart className="h-3.5 w-3.5" />
                  <span>{isLiked ? 'Liked' : 'Like'} ({script.likes.toLocaleString()})</span>
                </button>

                <button
                  type="button"
                  onClick={() => onBookmark(script.id)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 font-semibold cursor-pointer ${
                    isBookmarked
                      ? 'border-purple-400 bg-purple-500 text-white'
                      : 'border-purple-200 text-zinc-800 hover:border-purple-500 dark:border-purple-500/30 dark:text-purple-100'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  <span>{isBookmarked ? 'Saved' : 'Save'}</span>
                </button>

                {(script.fullSource || script.loadstring) && (
                  <button
                    type="button"
                    onClick={downloadLua}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-purple-200 px-3 font-semibold text-zinc-800 hover:border-purple-500 dark:border-purple-500/30 dark:text-purple-100 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download .lua</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      `${script.title} (${script.gameName}) — ZERO MERCY\n${window.location.origin}`,
                      'share'
                    )
                  }
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-purple-200 px-3 font-semibold text-zinc-800 hover:border-purple-500 dark:border-purple-500/30 dark:text-purple-100 cursor-pointer"
                >
                  {copiedType === 'share' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Share2 className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedType === 'share' ? 'Copied!' : 'Share'}</span>
                </button>

                {onAskAi && (
                  <button
                    type="button"
                    onClick={() => {
                      const context = `Script: ${script.title}\nGame: ${script.gameName}\nCategory: ${script.category}\nKeyless: ${script.keyless ? 'Yes' : 'No'}\nVerified: ${script.verified ? 'Yes' : 'No'}\nDescription: ${script.description}\nLoadstring:\n${primaryLoadstring}`;
                      onClose();
                      onAskAi(
                        `Analyze the "${script.title}" script for ${script.gameName}. Explain its key powers, safety notes, and how to use it cleanly.`,
                        context
                      );
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-fuchsia-400/55 bg-purple-700 px-3 font-semibold text-white hover:bg-purple-600 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Ask AI About This</span>
                  </button>
                )}
              </div>

              {/* 1st GREEN Copy Loadstring & 2nd RED Copy Script */}
              <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => copyText(primaryLoadstring, 'loadstring')}
              className="flex h-13 w-full items-center justify-center gap-2.5 rounded-2xl bg-emerald-600 px-6 text-sm font-bold tracking-wide text-white shadow-[0_0_28px_-6px_rgba(16,185,129,0.75)] transition-all hover:bg-emerald-500 active:scale-[0.99] cursor-pointer"
            >
              {copiedType === 'loadstring' ? (
                <Check className="h-5 w-5" />
              ) : (
                <Copy className="h-5 w-5" />
              )}
              <span>
                {copiedType === 'loadstring' ? 'Copied Loadstring!' : 'Copy Loadstring'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => copyText(fullScriptToCopy, 'script')}
              className="flex h-13 w-full items-center justify-center gap-2.5 rounded-2xl bg-[#DC2626] px-6 text-sm font-bold tracking-wide text-white shadow-[0_0_28px_-6px_rgba(220,38,38,0.75)] transition-all hover:bg-[#991B1B] active:scale-[0.99] cursor-pointer"
            >
              {copiedType === 'script' ? (
                <Check className="h-5 w-5" />
              ) : (
                <Terminal className="h-5 w-5" />
              )}
              <span>{copiedType === 'script' ? 'Copied Script!' : 'Copy Script'}</span>
            </button>
          </div>
          </div>
        </section>
        </Tilt3DCard>

        {/* 3rd: SCRIPT POWERS & INFINITE YIELD CONNECTION */}
        <section className="zm-3d-elevate space-y-6 rounded-3xl border border-purple-400/35 bg-white p-6 shadow-xl dark:bg-[#120A22] sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Layers className="h-5 w-5 text-purple-500 dark:text-purple-300" />
              <h2 className="font-display text-lg font-bold tracking-wide text-purple-950 uppercase dark:text-purple-100 sm:text-xl">
                Script Powers & Infinite Yield Integration
              </h2>
            </div>
            <button
              type="button"
              onClick={() => copyText(INFINITE_YIELD_LOADSTRING, 'iy')}
              className="zm-bevel-btn inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white cursor-pointer"
            >
              {copiedType === 'iy' ? <Check className="h-3.5 w-3.5" /> : <Zap className="h-3.5 w-3.5" />}
              <span>{copiedType === 'iy' ? 'Copied Infinite Yield!' : 'Copy Infinite Yield Loadstring'}</span>
            </button>
          </div>

          {/* Connected Infinite Yield Command Bar Chips */}
          <div className="rounded-2xl border border-fuchsia-400/30 bg-purple-50/70 p-4 dark:bg-[#090414]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-display text-xs font-bold tracking-wider text-purple-900 uppercase dark:text-fuchsia-300">
                Connected Infinite Yield Power Commands (Click to Copy)
              </p>
              <span className="font-mono text-[10px] text-purple-700 dark:text-purple-300/80">
                EdgeIY / Infinite Yield FE
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {INFINITE_YIELD_COMMANDS.map((item) => (
                <button
                  key={item.cmd}
                  type="button"
                  onClick={() => copyText(item.cmd, item.cmd)}
                  className="flex flex-col items-start rounded-xl border border-purple-200 bg-white p-2.5 text-left transition-colors hover:border-purple-500 dark:border-purple-500/25 dark:bg-[#120A22] dark:hover:border-fuchsia-400 cursor-pointer"
                >
                  <span className="font-mono text-xs font-bold text-purple-800 dark:text-fuchsia-300">
                    {copiedType === item.cmd ? 'Copied!' : item.cmd}
                  </span>
                  <span className="mt-0.5 line-clamp-1 text-[10px] text-zinc-600 dark:text-purple-200/70">
                    {item.desc}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {powerSections.map((sec) => (
              <div
                key={sec.label}
                className="rounded-2xl border border-purple-200/80 bg-purple-50/60 p-4 dark:border-purple-500/20 dark:bg-[#090414]"
              >
                <p className="font-display text-xs font-bold tracking-wider text-purple-800 uppercase dark:text-purple-300">
                  {sec.label}
                </p>
                <ul className="mt-2 space-y-1.5 text-xs text-zinc-700 dark:text-purple-100/85">
                  {sec.items.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-fuchsia-400" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* 4th: SCRIPT DESCRIPTION */}
        <section className="rounded-3xl border border-purple-200 bg-white p-6 shadow-md dark:border-purple-500/25 dark:bg-[#120A22] sm:p-8">
          <h2 className="font-display text-lg font-bold tracking-wide text-purple-950 uppercase dark:text-purple-100 sm:text-xl">
            Script Description
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-zinc-700 dark:text-purple-100/85 sm:text-base">
            {script.description}
          </p>
          {script.tags && script.tags.length > 0 && (
            <p className="mt-4 text-xs text-zinc-500 dark:text-purple-300/70">
              {script.tags.join(' · ')}
            </p>
          )}
        </section>

        {/* 5th: MATCHING ORIGINAL LOADSTRING TERMINAL (WITH EYE HIDE/VIEW) */}
        <section className="space-y-6 rounded-3xl border border-purple-400/35 bg-white p-6 shadow-md dark:bg-[#120A22] sm:p-8">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold tracking-wide text-purple-950 uppercase dark:text-purple-100 sm:text-xl">
                  Original Loadstring
                </h2>
                <p className="mt-0.5 text-xs text-zinc-600 dark:text-purple-300/70">
                  Matches the Copy Loadstring button directly above.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setHideLoadstring((v) => !v)}
                  aria-label={hideLoadstring ? 'View loadstring code' : 'Hide loadstring code'}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50 px-3 text-xs font-semibold text-purple-800 hover:border-purple-500 dark:border-purple-500/30 dark:bg-[#090414] dark:text-purple-200 cursor-pointer"
                >
                  {hideLoadstring ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{hideLoadstring ? 'View' : 'Hide'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => copyText(primaryLoadstring, 'loadstring')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  {copiedType === 'loadstring' ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedType === 'loadstring' ? 'Copied' : 'Copy Loadstring'}</span>
                </button>
              </div>
            </div>

            <pre className="mt-3 overflow-x-auto rounded-2xl border border-purple-500/25 bg-[#07030F] p-4 font-mono text-xs text-emerald-300 sm:text-sm">
              <code>
                {hideLoadstring
                  ? '••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••'
                  : primaryLoadstring}
              </code>
            </pre>
          </div>

          {script.fullSource && script.fullSource !== primaryLoadstring && (
            <div className="pt-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-base font-bold tracking-wide text-purple-950 uppercase dark:text-purple-100">
                  Full Lua Script Source
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setHideFullSource((v) => !v)}
                    aria-label={hideFullSource ? 'View full script source' : 'Hide full script source'}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50 px-3 text-xs font-semibold text-purple-800 hover:border-purple-500 dark:border-purple-500/30 dark:bg-[#090414] dark:text-purple-200 cursor-pointer"
                  >
                    {hideFullSource ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                    <span>{hideFullSource ? 'View' : 'Hide'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText(script.fullSource, 'source')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#DC2626] px-4 text-xs font-bold text-white hover:bg-[#991B1B] cursor-pointer"
                  >
                    {copiedType === 'source' ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedType === 'source' ? 'Copied Script' : 'Copy Full Script'}</span>
                  </button>
                </div>
              </div>
              <pre className="mt-3 max-h-72 overflow-auto rounded-2xl border border-purple-500/25 bg-[#07030F] p-4 font-mono text-xs text-purple-100">
                <code>
                  {hideFullSource
                    ? '••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••\nSource hidden — click View above to inspect or Copy Full Script.'
                    : script.fullSource}
                </code>
              </pre>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export function ExecutorDetailsModal({
  executor,
  initialSection = 'view',
  onClose,
  onAskAi,
}: {
  executor: ExecutorEntry | null;
  initialSection?: 'view' | 'details';
  onClose: () => void;
  onAskAi?: (prompt: string, context: string) => void;
}) {
  const [execImgErr, setExecImgErr] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<'original' | 'official' | 'share' | null>(null);
  const [hideUrls, setHideUrls] = useState(false);
  const [fullscreenThumb, setFullscreenThumb] = useState(false);
  const detailsSectionRef = useRef<HTMLElement | null>(null);
  const dialogScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setExecImgErr(false);
    setCopiedUrl(null);
    setHideUrls(false);
    setFullscreenThumb(false);
  }, [executor]);

  useEffect(() => {
    if (!executor) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';

    const scrollTimer = window.setTimeout(() => {
      if (initialSection === 'details' && detailsSectionRef.current) {
        detailsSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (dialogScrollRef.current) {
        dialogScrollRef.current.scrollTop = 0;
      }
    }, 80);

    return () => {
      window.clearTimeout(scrollTimer);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [executor, initialSection, onClose]);

  if (!executor) return null;

  const originalLink = executor.originalDownloadUrl || executor.officialWebsite || executor.officialDownloadUrl;
  const officialLink = executor.officialDownloadUrl || executor.officialWebsite;

  const copyLink = async (url: string, kind: 'original' | 'official' | 'share') => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // clipboard fallback
    }
    setCopiedUrl(kind);
    window.setTimeout(() => setCopiedUrl(null), 2000);
  };

  const statusTone =
    executor.status === 'Patched'
      ? 'border-rose-500/55 bg-rose-500/20 text-rose-200'
      : executor.status === 'Updated'
      ? 'border-purple-400/55 bg-purple-600/30 text-purple-100'
      : 'border-emerald-400/55 bg-emerald-500/20 text-emerald-200';

  return (
    <div
      ref={dialogScrollRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="executor-detail-title"
      className="zm-3d-stage fixed inset-0 z-50 h-screen w-screen overflow-y-auto bg-[#F6F3FB] text-zinc-900 dark:bg-[#06030D] dark:text-purple-50"
    >
      {/* Ambient Royal Purple 3D Horizon Glow + Perspective Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(147,51,234,0.34),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(124,58,237,0.24),transparent_52%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-20 dark:opacity-30"
        style={{
          backgroundImage:
            'linear-gradient(rgba(168,85,247,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(168,85,247,0.18) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
        }}
      />

      {/* 100% Full-Screen Raw Executor Thumbnail Lightbox */}
      {fullscreenThumb && executor.thumbnail && !execImgErr && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full screen executor thumbnail"
          onClick={() => setFullscreenThumb(false)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black"
        >
          <img
            src={executor.thumbnail}
            alt={executor.name}
            referrerPolicy="no-referrer"
            className="h-screen w-screen object-cover sm:object-contain"
          />
          <button
            type="button"
            onClick={() => setFullscreenThumb(false)}
            aria-label="Close full screen thumbnail"
            className="fixed top-5 right-5 inline-flex h-11 items-center gap-2 rounded-xl border border-purple-400/70 bg-[#120826]/90 px-4 text-xs font-bold text-white shadow-xl hover:bg-purple-600 cursor-pointer"
          >
            <X className="h-4 w-4" />
            <span>Exit Full Screen</span>
          </button>
        </div>
      )}

      {/* Sticky Full-Screen Header */}
      <header className="sticky top-0 z-20 border-b border-purple-200/70 bg-[#F6F3FB]/95 shadow-sm dark:border-purple-500/30 dark:bg-[#090414]/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-purple-500/45 bg-[#160A2B] text-purple-200">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-xs font-bold tracking-widest text-purple-800 uppercase dark:text-purple-200">
                ZERO MERCY · OFFICIAL EXECUTOR PROFILE
              </p>
              <p className="truncate text-[11px] text-zinc-500 dark:text-purple-300/70">
                {executor.name} {executor.latestVersion} · {executor.platforms.join(' / ')}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close full screen executor view"
            onClick={onClose}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-purple-400/55 bg-white px-4 text-xs font-bold text-purple-950 shadow-sm transition-colors hover:border-purple-600 hover:bg-purple-700 hover:text-white dark:bg-[#160B2B] dark:text-purple-100 dark:hover:border-purple-400 dark:hover:bg-purple-600 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
            <span>Close</span>
          </button>
        </div>
      </header>

      {/* Main Full-Screen 3D Content */}
      <div className="relative z-10 mx-auto max-w-6xl space-y-6 px-4 py-6 sm:space-y-8 sm:px-8 sm:py-8">
        {/* 3D Tilt Hero Banner Card */}
        <Tilt3DCard maxTilt={4} className="rounded-3xl">
        <section className="zm-3d-elevate overflow-hidden rounded-3xl border border-purple-400/45 bg-white shadow-[0_28px_80px_-24px_rgba(124,58,237,0.65)] dark:bg-[#120A22]">
          <div className="relative h-72 w-full overflow-hidden bg-[#090414] sm:h-96 lg:h-[420px]">
            {executor.thumbnail && !execImgErr ? (
              <img
                src={executor.thumbnail}
                alt={`${executor.name} official thumbnail`}
                referrerPolicy="no-referrer"
                onError={() => setExecImgErr(true)}
                className="absolute inset-0 h-full w-full object-cover object-center"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#190B33] to-[#581C87]/70">
                <Terminal className="h-12 w-12 text-purple-200" />
              </div>
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090315] via-[#090315]/40 to-transparent"
            />

            <div className="absolute top-4 right-4 flex flex-wrap items-center justify-end gap-2">
              {executor.thumbnail && !execImgErr && (
                <button
                  type="button"
                  onClick={() => setFullscreenThumb(true)}
                  aria-label="Open executor thumbnail full screen"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-purple-300/60 bg-[#0C0519]/90 px-2.5 text-[11px] font-bold text-white hover:bg-purple-700 cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Full Screen</span>
                </button>
              )}
              <span className="rounded-lg border border-purple-400/50 bg-[#0C0519]/90 px-3 py-1 font-mono text-xs font-bold text-purple-100">
                {executor.uncRating}
              </span>
              <span className={`rounded-lg border px-3 py-1 text-xs font-bold tracking-wide ${statusTone}`}>
                {executor.status}
              </span>
            </div>

            <div className="absolute inset-x-6 bottom-5 sm:inset-x-8 sm:bottom-6">
              <p className="text-xs font-semibold tracking-wider text-purple-200 uppercase">
                {executor.platforms.join(' / ')} · {executor.robloxCompatibility}
              </p>
              <h1
                id="executor-detail-title"
                className="zm-3d-text mt-1 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl"
              >
                {executor.name}{' '}
                <span className="font-mono text-lg font-normal text-purple-200/85 sm:text-2xl">
                  {executor.latestVersion}
                </span>
              </h1>
              <p className="mt-1.5 text-xs font-medium text-purple-100/85 sm:text-sm">
                Developer: <span className="text-white">{executor.developer}</span>
                {executor.releaseDate ? ` · Released: ${executor.releaseDate}` : ''}
                {` · ${executor.pricing} · ${executor.keySystem}`}
              </p>
            </div>
          </div>

          {/* ORIGINAL & OFFICIAL DOWNLOAD LINKS SECTION */}
          <div className="space-y-4 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold tracking-wide text-purple-950 uppercase dark:text-purple-100 sm:text-xl">
                  Original & Official Download Links
                </h2>
                <p className="mt-0.5 text-xs text-zinc-600 dark:text-purple-300/75">
                  Direct verified URLs for {executor.name}. Always verify the domain before installing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHideUrls((v) => !v)}
                aria-label={hideUrls ? 'View download links' : 'Hide download links'}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50 px-3 text-xs font-semibold text-purple-800 hover:border-purple-500 dark:border-purple-500/30 dark:bg-[#090414] dark:text-purple-200 cursor-pointer"
              >
                {hideUrls ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span>{hideUrls ? 'View URLs' : 'Hide URLs'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* 1. Official Download Link */}
              <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/5 p-4 dark:bg-[#091314]">
                <p className="font-display text-xs font-bold tracking-wider text-emerald-700 uppercase dark:text-emerald-300">
                  Official Download Link
                </p>
                <div className="mt-2 truncate rounded-xl border border-emerald-500/25 bg-white px-3 py-2 font-mono text-xs text-emerald-800 dark:bg-[#050B0C] dark:text-emerald-300">
                  {hideUrls ? '••••••••••••••••••••••••••••••••••' : officialLink}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={officialLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white shadow-[0_0_24px_-6px_rgba(16,185,129,0.7)] transition-colors hover:bg-emerald-500"
                  >
                    <Download className="h-4 w-4" />
                    <span>Official Download</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => copyLink(officialLink, 'official')}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-white px-3.5 text-xs font-semibold text-emerald-800 hover:border-emerald-400 dark:bg-[#070E10] dark:text-emerald-200 cursor-pointer"
                  >
                    {copiedUrl === 'official' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedUrl === 'official' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {/* 2. Original Download Link */}
              <div className="rounded-2xl border border-purple-500/40 bg-purple-500/5 p-4 dark:bg-[#0F0720]">
                <p className="font-display text-xs font-bold tracking-wider text-purple-800 uppercase dark:text-purple-200">
                  Original Download Link
                </p>
                <div className="mt-2 truncate rounded-xl border border-purple-500/25 bg-white px-3 py-2 font-mono text-xs text-purple-900 dark:bg-[#07030F] dark:text-purple-200">
                  {hideUrls ? '••••••••••••••••••••••••••••••••••' : originalLink}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={originalLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-700 to-violet-600 px-4 text-xs font-bold text-white shadow-[0_0_24px_-6px_rgba(147,51,234,0.75)] transition-opacity hover:opacity-90"
                  >
                    <Download className="h-4 w-4" />
                    <span>Original Download</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => copyLink(originalLink, 'original')}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-purple-400/40 bg-white px-3.5 text-xs font-semibold text-purple-900 hover:border-purple-400 dark:bg-[#090414] dark:text-purple-100 cursor-pointer"
                  >
                    {copiedUrl === 'original' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedUrl === 'original' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={executor.officialWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-2 rounded-xl border border-purple-300 bg-white px-4 text-xs font-semibold text-purple-900 hover:border-purple-500 dark:border-purple-500/35 dark:bg-[#090414] dark:text-purple-100"
                >
                  <span>Official Website: {executor.officialWebsite}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>

                <button
                  type="button"
                  onClick={() =>
                    copyLink(
                      `${executor.name} ${executor.latestVersion} (${executor.platforms.join('/')}) — Official: ${officialLink}`,
                      'share'
                    )
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-purple-300 bg-white px-3.5 text-xs font-semibold text-purple-900 hover:border-purple-500 dark:border-purple-500/35 dark:bg-[#090414] dark:text-purple-100 cursor-pointer"
                >
                  {copiedUrl === 'share' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Share2 className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedUrl === 'share' ? 'Copied!' : 'Share'}</span>
                </button>

                {onAskAi && (
                  <button
                    type="button"
                    onClick={() => {
                      const context = `Executor: ${executor.name} ${executor.latestVersion}\nDeveloper: ${executor.developer}\nPlatforms: ${executor.platforms.join(', ')}\nStatus: ${executor.status}\nUNC: ${executor.uncRating} / sUNC: ${executor.suncRating}\nPricing: ${executor.pricing}\nKey System: ${executor.keySystem}\nOfficial Website: ${executor.officialWebsite}\nDescription: ${executor.description}`;
                      onClose();
                      onAskAi(
                        `Give me a concise breakdown of ${executor.name} ${executor.latestVersion}: compatibility, UNC performance, safety tips, and who it is best for.`,
                        context
                      );
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-fuchsia-400/55 bg-purple-700 px-3.5 text-xs font-semibold text-white hover:bg-purple-600 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Ask AI About This</span>
                  </button>
                )}
              </div>

              {executor.safetyNote && (
                <p
                  className={`rounded-xl border px-3.5 py-2 text-xs font-medium ${
                    executor.status === 'Patched'
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                      : 'border-purple-400/30 bg-purple-500/10 text-purple-900 dark:text-purple-200'
                  }`}
                >
                  {executor.safetyNote}
                </p>
              )}
            </div>
          </div>
        </section>
        </Tilt3DCard>

        {/* Original Technical Specifications Grid */}
        <section
          ref={detailsSectionRef}
          id="executor-details-section"
          className="scroll-mt-20 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
        >
          {[
            { label: 'Execution Level', value: executor.executionLevel },
            { label: 'UNC Rating', value: executor.uncRating },
            { label: 'sUNC Rating', value: executor.suncRating },
            { label: 'Pricing', value: executor.pricing },
            { label: 'Key System', value: executor.keySystem },
            { label: 'Status', value: executor.status },
          ].map((stat) => (
            <Tilt3DCard key={stat.label} maxTilt={8} className="rounded-2xl">
              <div className="zm-3d-elevate h-full rounded-2xl border border-purple-200 bg-white p-4 dark:border-purple-500/30 dark:bg-[#120A22]">
                <p className="text-[11px] font-medium text-zinc-500 dark:text-purple-300/70">
                  {stat.label}
                </p>
                <p className="mt-1 font-display text-base font-bold text-purple-950 dark:text-white">
                  {stat.value}
                </p>
              </div>
            </Tilt3DCard>
          ))}
        </section>

        {/* Description + Features + Setup */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-3xl border border-purple-200 bg-white p-6 shadow-md dark:border-purple-500/25 dark:bg-[#120A22] sm:p-8">
            <h2 className="font-display text-lg font-bold tracking-wide text-purple-950 uppercase dark:text-purple-100">
              Original Executor Details
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-700 dark:text-purple-100/85 sm:text-base">
              {executor.description}
            </p>
            <div className="mt-5 space-y-2 rounded-2xl border border-purple-200/80 bg-purple-50/60 p-4 text-xs dark:border-purple-500/20 dark:bg-[#090414]">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500 dark:text-purple-300/70">Developer</span>
                <span className="font-semibold text-zinc-900 dark:text-white">{executor.developer}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500 dark:text-purple-300/70">Platforms</span>
                <span className="font-semibold text-zinc-900 dark:text-white">{executor.platforms.join(', ')}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500 dark:text-purple-300/70">Compatibility</span>
                <span className="font-semibold text-zinc-900 dark:text-white">{executor.robloxCompatibility}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500 dark:text-purple-300/70">Latest Version</span>
                <span className="font-mono font-semibold text-zinc-900 dark:text-white">{executor.latestVersion}</span>
              </div>
            </div>

            <h3 className="mt-6 font-display text-sm font-bold tracking-wide text-purple-950 uppercase dark:text-purple-200">
              Verified Capabilities
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-zinc-700 dark:text-purple-100/85 sm:text-sm">
              {executor.features.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-purple-500 dark:text-purple-300" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="space-y-6">
            <section className="rounded-3xl border border-purple-200 bg-white p-6 shadow-md dark:border-purple-500/25 dark:bg-[#120A22] sm:p-8">
              <h2 className="font-display text-lg font-bold tracking-wide text-purple-950 uppercase dark:text-purple-100">
                Official Setup Guide
              </h2>
              <ol className="mt-4 space-y-3 text-xs text-zinc-700 dark:text-purple-100/85 sm:text-sm">
                {executor.installationSteps.map((step, i) => (
                  <li key={step} className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-purple-600/20 font-mono text-xs font-bold text-purple-800 dark:text-purple-200">
                      {i + 1}
                    </span>
                    <span className="pt-0.5 leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </section>

            <section className="rounded-3xl border border-purple-200 bg-white p-6 shadow-md dark:border-purple-500/25 dark:bg-[#120A22] sm:p-8">
              <h2 className="font-display text-lg font-bold tracking-wide text-purple-950 uppercase dark:text-purple-100">
                Version History
              </h2>
              <div className="mt-4 space-y-2.5">
                {executor.versionHistory.map((v) => (
                  <div
                    key={v.version}
                    className="rounded-2xl border border-purple-200 bg-purple-50/70 px-4 py-3 text-xs dark:border-purple-500/20 dark:bg-[#090414] sm:text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-zinc-900 dark:text-white">
                        {v.version}
                      </span>
                      <span className="text-xs text-zinc-500 dark:text-purple-300/70">{v.date}</span>
                    </div>
                    <p className="mt-1 text-zinc-700 dark:text-purple-100/85">{v.notes}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
