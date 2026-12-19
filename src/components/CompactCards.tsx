import {
  ArrowUpRight,
  Cpu,
  ExternalLink,
  FileText,
  Play,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { useState } from 'react';
import type { ExecutorEntry, RobloxGameEntry, ScriptEntry } from '../types';
import { Tilt3DCard } from './Tilt3DCard';

function shortScriptTitle(title: string): string {
  const cleaned = (title || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .split(/[|•–—]/)[0]
    .replace(/\s+/g, ' ')
    .trim();
  const base = cleaned || title.trim() || 'Script';
  const words = base.split(' ').slice(0, 3).join(' ');
  return words.length > 26 ? `${words.slice(0, 25).trim()}…` : words;
}

export function ScriptCompactCard({
  script,
  onSelect,
}: {
  script: ScriptEntry;
  onSelect: (s: ScriptEntry) => void;
}) {
  const [imgErr, setImgErr] = useState(false);
  const shortTitle = shortScriptTitle(script.title);

  return (
    <article
      onClick={() => onSelect(script)}
      role="button"
      tabIndex={0}
      title={script.title}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(script);
        }
      }}
      className="zm-3d-elevate group relative flex aspect-[16/9] w-full cursor-pointer flex-col justify-end overflow-hidden rounded-xl border border-purple-300/60 bg-[#0A0516] transition-all duration-200 hover:-translate-y-0.5 hover:border-purple-400 hover:shadow-[0_14px_34px_-12px_rgba(168,85,247,0.7)] dark:border-purple-500/35 dark:hover:border-fuchsia-400/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
    >
      {/* Natural 16:9 Full-Box Original Script Thumbnail */}
      {script.thumbnail && !imgErr ? (
        <img
          src={script.thumbnail}
          alt={shortTitle}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgErr(true)}
          className="absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-200 group-hover:opacity-95"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#190B33] via-[#2E1065] to-[#0B0418]">
          <Terminal className="h-8 w-8 text-purple-300/75" />
        </div>
      )}

      {/* Light bottom scrim so the short title stays crisp while the thumbnail shines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#06020F]/92 via-[#06020F]/45 to-transparent"
      />

      {/* Minimal Short-Form Script Name Only */}
      <div className="relative z-10 px-2.5 pb-2 sm:px-3 sm:pb-2.5">
        <h3 className="truncate font-display text-xs font-bold tracking-wide text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)] group-hover:text-purple-200 sm:text-sm">
          {shortTitle}
        </h3>
      </div>
    </article>
  );
}

function ExecutorFallbackArt({ name }: { name: string }) {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#0B0518] via-[#26104A] to-[#0D061B]">
      <svg
        viewBox="0 0 400 225"
        aria-hidden="true"
        className="absolute inset-0 h-full w-full opacity-90"
      >
        <defs>
          <radialGradient id="zm-exec-glow" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#A855F7" stopOpacity="0.45" />
            <stop offset="55%" stopColor="#7C3AED" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#07030F" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="400" height="225" fill="url(#zm-exec-glow)" />
        <g stroke="#C084FC" strokeOpacity="0.35" strokeWidth="1" fill="none">
          <polygon points="200,26 278,112 200,198 122,112" />
          <polygon points="200,52 252,112 200,172 148,112" stroke="#E879F9" strokeOpacity="0.55" strokeWidth="1.5" />
          <line x1="20" y1="112" x2="380" y2="112" strokeOpacity="0.22" />
          <circle cx="200" cy="112" r="78" strokeDasharray="6 6" />
        </g>
      </svg>
      <div className="relative z-10 flex flex-col items-center gap-1.5">
        <Cpu className="h-9 w-9 text-purple-200" />
        <span className="font-display text-xs font-bold tracking-[0.28em] text-purple-100 uppercase">
          {name} Engine
        </span>
      </div>
    </div>
  );
}

export function ExecutorCompactCard({
  executor,
  onSelect,
  onViewDetails,
}: {
  executor: ExecutorEntry;
  onSelect: (e: ExecutorEntry) => void;
  onViewDetails?: (e: ExecutorEntry) => void;
}) {
  const [imgErr, setImgErr] = useState(false);

  const statusTone =
    executor.status === 'Patched'
      ? 'border-rose-500/60 bg-rose-500/20 text-rose-200'
      : executor.status === 'Updated'
      ? 'border-purple-400/60 bg-purple-600/30 text-purple-100'
      : 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200';

  return (
    <Tilt3DCard maxTilt={6} className="rounded-2xl">
      <article
        onClick={() => onSelect(executor)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(executor);
          }
        }}
        className="zm-3d-elevate group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-purple-200/80 bg-white/95 transition-all duration-300 hover:border-purple-500 dark:border-purple-500/30 dark:bg-[#120A22]/92 dark:hover:border-purple-400/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
      >
      {/* Big 16:9 Real Official Executor Thumbnail */}
      <div className="relative h-48 w-full overflow-hidden bg-[#090414] sm:h-52">
        {executor.thumbnail && !imgErr ? (
          <img
            src={executor.thumbnail}
            alt={`${executor.name} official thumbnail`}
            referrerPolicy="no-referrer"
            onError={() => setImgErr(true)}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <ExecutorFallbackArt name={executor.name} />
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090315]/95 via-[#090315]/30 to-[#090315]/15"
        />

        {/* Top Bar Overlay */}
        <div className="absolute inset-x-3.5 top-3 flex items-center justify-between gap-2">
          <span className="rounded-md border border-purple-400/45 bg-[#0C0519]/80 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-purple-200">
            {executor.uncRating}
          </span>
          <span
            className={`rounded-md border px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${statusTone}`}
          >
            {executor.status}
          </span>
        </div>

        {/* Bottom Title Overlay */}
        <div className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-display text-xl font-bold tracking-wide text-white group-hover:text-purple-200">
              {executor.name}
            </h3>
            <p className="truncate text-xs text-purple-100/80">
              {executor.developer} · {executor.platforms.join(' / ')}
            </p>
          </div>
          <span className="shrink-0 rounded-md border border-purple-400/30 bg-[#0C0519]/85 px-2 py-0.5 font-mono text-xs font-semibold text-purple-100">
            {executor.latestVersion}
          </span>
        </div>
      </div>

      {/* Big Rectangle Body */}
      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          <p className="line-clamp-2 text-xs leading-relaxed text-zinc-600 dark:text-purple-100/75 sm:text-sm">
            {executor.description}
          </p>

          <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-purple-200/70 bg-purple-50/70 p-2.5 text-center dark:border-purple-500/20 dark:bg-[#090414]">
            <div>
              <p className="text-[10px] text-zinc-500 uppercase dark:text-purple-300/60">Level</p>
              <p className="mt-0.5 text-xs font-bold text-zinc-900 dark:text-white">
                {executor.executionLevel}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-zinc-500 uppercase dark:text-purple-300/60">Pricing</p>
              <p className="mt-0.5 text-xs font-bold text-purple-700 dark:text-purple-200">
                {executor.pricing}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-zinc-500 uppercase dark:text-purple-300/60">Access</p>
              <p className="mt-0.5 text-xs font-bold text-zinc-900 dark:text-white">
                {executor.keySystem}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-3 pt-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{executor.suncRating}</span>
            </span>
            <span className="font-mono text-[10px] text-purple-600/80 dark:text-purple-300/70">
              {executor.latestVersion}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(executor);
              }}
              className="zm-bevel-btn inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-700 via-violet-600 to-fuchsia-600 px-3 text-xs font-extrabold text-white transition-all hover:brightness-110 cursor-pointer"
            >
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
              <span>View Executor</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (onViewDetails) onViewDetails(executor);
                else onSelect(executor);
              }}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-purple-300 bg-purple-50 px-3 text-xs font-extrabold text-purple-900 transition-colors hover:border-purple-500 hover:bg-purple-100 dark:border-purple-400/45 dark:bg-[#1A0D33] dark:text-purple-100 dark:hover:border-fuchsia-400 dark:hover:bg-purple-900/60 cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5 shrink-0" />
              <span>Details</span>
            </button>
          </div>
        </div>
        </div>
      </article>
    </Tilt3DCard>
  );
}

export function GameCard({
  game,
  rank,
  onViewScripts,
}: {
  game: RobloxGameEntry;
  rank?: number;
  onViewScripts: (gameName: string) => void;
}) {
  const [imgErr, setImgErr] = useState(false);

  return (
    <article className="zm-3d-elevate group flex flex-row items-center justify-between gap-2.5 rounded-xl border border-purple-200/80 bg-white/95 p-2 transition-all duration-200 hover:-translate-y-0.5 hover:border-purple-500 dark:border-purple-500/25 dark:bg-[#120A22]/90 dark:hover:border-purple-400/80 sm:gap-3.5 sm:px-3.5 sm:py-2.5">
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        {typeof rank === 'number' && (
          <span className="w-6 shrink-0 font-display text-xs font-bold text-purple-700 tabular-nums dark:text-purple-300 sm:w-7 sm:text-sm">
            {String(rank).padStart(2, '0')}.
          </span>
        )}

        {/* Small horizontal wide rectangle official Roblox thumbnail */}
        <div className="relative h-11 w-20 shrink-0 overflow-hidden rounded-lg border border-purple-500/35 bg-[#090414] sm:h-13 sm:w-24">
          {game.thumbnail && !imgErr ? (
            <img
              src={game.thumbnail}
              alt={game.name}
              referrerPolicy="no-referrer"
              onError={() => setImgErr(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-r from-[#1A0B36] to-[#581C87]/70 p-1 text-center">
              <span className="font-display text-[9px] font-bold text-purple-100">{game.name}</span>
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-xs font-bold text-zinc-900 group-hover:text-purple-700 dark:text-white dark:group-hover:text-purple-200 sm:text-sm">
            {game.name}
          </h3>
          <p className="mt-0.5 truncate text-[11px] text-zinc-600 tabular-nums dark:text-purple-200/65 sm:text-xs">
            {game.genre} · {game.activePlayersLabel}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <a
          href={game.robloxUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-7 items-center justify-center gap-1 rounded-lg border border-purple-200 px-2 text-[11px] font-semibold text-zinc-800 transition-colors hover:border-purple-500 dark:border-purple-500/30 dark:text-purple-100 whitespace-nowrap sm:h-8 sm:px-3 sm:text-xs"
        >
          <Play className="h-2.5 w-2.5 text-purple-500 dark:text-purple-300 sm:h-3 sm:w-3" />
          <span>Play</span>
          <ExternalLink className="hidden h-2.5 w-2.5 opacity-60 sm:inline" />
        </a>
        <button
          type="button"
          onClick={() => onViewScripts(game.name)}
          className="inline-flex h-7 items-center justify-center rounded-lg bg-gradient-to-r from-purple-700 to-violet-600 px-2.5 text-[11px] font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer sm:h-8 sm:px-3.5 sm:text-xs"
        >
          Scripts
        </button>
      </div>
    </article>
  );
}
