import {
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Send,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { type FormEvent, type PointerEvent as ReactPointerEvent, type WheelEvent, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ExecutorEntry, ScriptEntry } from '../types';

interface HeroShowcase3DProps {
  scripts: ScriptEntry[];
  executors: ExecutorEntry[];
  onSelectScript: (s: ScriptEntry) => void;
  onSelectExecutor: (e: ExecutorEntry) => void;
  onOpenAi: (prompt?: string) => void;
  onQuickCategory: (category: string) => void;
}

const STARTER_CHIPS = [
  'Explain this Roblox Lua loadstring safely',
  'Fix WalkSpeed reset on respawn in Luau',
  'Compare Wave vs Solara vs Delta UNC scores',
  'Write a clean Anti-AFK module in Lua',
];

export function HeroShowcase3D({
  scripts,
  executors,
  onSelectScript,
  onSelectExecutor,
  onOpenAi,
  onQuickCategory,
}: HeroShowcase3DProps) {
  const [activeView, setActiveView] = useState<'gallery' | 'featured' | 'about'>('gallery');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [hoveredTitle, setHoveredTitle] = useState<string | null>(null);
  const [promptInput, setPromptInput] = useState('');

  // Interactive 3D sphere orbit state
  const rotRef = useRef({ rx: -0.12, ry: 0.3, zoom: 1 });
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0, moved: false });
  const [, forceTick] = useState(0);

  const sphereItems = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      subtitle: string;
      thumbnail: string;
      kind: 'script' | 'executor';
      raw: ScriptEntry | ExecutorEntry;
    }> = [];
    scripts.slice(0, 10).forEach((s) =>
      items.push({
        id: s.id,
        title: s.title,
        subtitle: s.gameName,
        thumbnail: s.thumbnail,
        kind: 'script',
        raw: s,
      })
    );
    executors.slice(0, 6).forEach((e) =>
      items.push({
        id: e.id,
        title: `${e.name} ${e.latestVersion}`,
        subtitle: `${e.uncRating} · ${e.platforms.join('/')}`,
        thumbnail: e.thumbnail,
        kind: 'executor',
        raw: e,
      })
    );
    return items.slice(0, 14);
  }, [scripts, executors]);

  // Precompute Fibonacci sphere coordinates
  const coords = useMemo(() => {
    const n = Math.max(1, sphereItems.length);
    const phi = Math.PI * (3 - Math.sqrt(5));
    return sphereItems.map((_, i) => {
      const y = 1 - (i / Math.max(1, n - 1)) * 2;
      const radius = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = phi * i;
      return {
        x: Math.cos(theta) * radius,
        y: y * 0.78,
        z: Math.sin(theta) * radius,
      };
    });
  }, [sphereItems]);

  // Escape key exit & body scroll lock when Full Screen 3D Gallery is open
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isFullscreen]);

  // Gentle auto-orbit loop when Gallery view is active
  useEffect(() => {
    if (activeView !== 'gallery') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!dragRef.current.active) {
        rotRef.current.ry += dt * 0.18;
      }
      forceTick((v) => (v + 1) % 100000);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeView]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    if (Math.abs(dx) + Math.abs(dy) > 3) dragRef.current.moved = true;
    rotRef.current.ry += dx * 0.007;
    rotRef.current.rx = Math.max(-0.85, Math.min(0.85, rotRef.current.rx + dy * 0.006));
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (activeView !== 'gallery') return;
    if (!isFullscreen && !e.ctrlKey && !e.metaKey) return;
    rotRef.current.zoom = Math.max(0.75, Math.min(1.45, rotRef.current.zoom - e.deltaY * 0.0008));
  };

  const handlePromptSubmit = (e: FormEvent) => {
    e.preventDefault();
    onOpenAi(promptInput.trim() || undefined);
    setPromptInput('');
  };

  const rx = rotRef.current.rx;
  const ry = rotRef.current.ry;
  const zoom = rotRef.current.zoom;
  const radiusX = (isFullscreen ? Math.min(460, window.innerWidth * 0.34) : 250) * zoom;
  const radiusY = (isFullscreen ? Math.min(270, window.innerHeight * 0.27) : 138) * zoom;

  const showcaseStage = (
    <div
      className={`overflow-hidden border border-purple-400/35 bg-[#06020E] shadow-[0_24px_70px_-24px_rgba(147,51,234,0.65)] ${
        isFullscreen
          ? 'fixed inset-0 z-[80] h-screen w-screen rounded-none border-0'
          : 'relative h-[360px] w-full rounded-3xl sm:h-[420px]'
      }`}
    >
      {/* Ambient radial core + 3D perspective grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(147,51,234,0.34),transparent_62%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(rgba(168,85,247,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(168,85,247,0.22) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
        }}
      />

        {/* Top-Right Full Screen Toggle */}
        <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
          {hoveredTitle && activeView === 'gallery' && (
            <span className="hidden max-w-[220px] truncate rounded-xl border border-purple-400/40 bg-[#0D061A]/90 px-3 py-1.5 text-xs font-semibold text-purple-100 sm:inline-block">
              {hoveredTitle}
            </span>
          )}
          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-purple-400/45 bg-[#120826]/90 px-3 text-xs font-semibold text-purple-100 hover:border-purple-300 hover:bg-purple-700 cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span>{isFullscreen ? 'Exit Full Screen' : 'Full Screen'}</span>
          </button>
        </div>

        {/* Top-Left Subtle Label */}
        <div className="pointer-events-none absolute top-3.5 left-4 z-20">
          <p className="font-mono text-[10px] font-semibold tracking-[0.25em] text-purple-300/85 uppercase">
            {activeView === 'gallery'
              ? '3D Interactive Sphere · Drag to Orbit'
              : activeView === 'featured'
              ? 'Featured Vault Showcase'
              : 'Kinetic Editorial Pulse'}
          </p>
        </div>

        {/* VIEW 1: 3D INTERACTIVE SPHERE GALLERY */}
        {activeView === 'gallery' && (
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            className={`relative h-full w-full cursor-grab select-none overflow-hidden active:cursor-grabbing ${
              isFullscreen ? 'touch-none' : 'touch-pan-y'
            }`}
          >
            <div className="absolute inset-0 flex items-center justify-center">
              {sphereItems.map((item, idx) => {
                const c = coords[idx];
                // Rotate around Y then X
                const x1 = c.x * Math.cos(ry) - c.z * Math.sin(ry);
                const z1 = c.x * Math.sin(ry) + c.z * Math.cos(ry);
                const y2 = c.y * Math.cos(rx) - z1 * Math.sin(rx);
                const z2 = c.y * Math.sin(rx) + z1 * Math.cos(rx);

                const depthNorm = (z2 + 1) / 2; // 0 back -> 1 front
                const scale = 0.56 + depthNorm * 0.52;
                const opacity = 0.28 + depthNorm * 0.72;
                const zIndex = Math.round(depthNorm * 100);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setHoveredTitle(item.title)}
                    onMouseLeave={() => setHoveredTitle(null)}
                    onClick={() => {
                      if (dragRef.current.moved) return;
                      if (item.kind === 'script') onSelectScript(item.raw as ScriptEntry);
                      else onSelectExecutor(item.raw as ExecutorEntry);
                    }}
                    style={{
                      transform: `translate3d(${(x1 * radiusX).toFixed(1)}px, ${(y2 * radiusY).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`,
                      opacity,
                      zIndex,
                    }}
                    className="zm-no-water-btn group absolute h-20 w-32 overflow-hidden rounded-xl border border-purple-400/45 bg-[#120A22] text-left shadow-[0_12px_28px_-8px_rgba(124,58,237,0.65)] transition-[border-color] hover:border-fuchsia-300 cursor-pointer sm:h-24 sm:w-40"
                  >
                    {item.thumbnail ? (
                      <img
                        src={item.thumbnail}
                        alt={item.title}
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-purple-950">
                        <Terminal className="h-5 w-5 text-purple-200" />
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#06030D]/95 via-[#06030D]/20 to-transparent" />
                    <div className="pointer-events-none absolute inset-x-2 bottom-1.5">
                      <p className="truncate text-[10px] font-bold text-white">{item.title}</p>
                      <p className="truncate text-[9px] text-purple-200/80">{item.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* VIEW 2: FEATURED VISUAL GRID */}
        {activeView === 'featured' && (
          <div className="flex h-full flex-col justify-center gap-3 overflow-y-auto px-5 pt-12 pb-20 sm:px-8">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {scripts.slice(0, 8).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectScript(s)}
                  className="zm-3d-elevate group relative h-28 overflow-hidden rounded-2xl border border-purple-400/35 bg-[#120A22] text-left cursor-pointer sm:h-32"
                >
                  {s.thumbnail && (
                    <img
                      src={s.thumbnail}
                      alt={s.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#06030D]/95 via-[#06030D]/30 to-transparent" />
                  <div className="absolute inset-x-2.5 bottom-2">
                    <p className="truncate text-[10px] font-semibold text-purple-300">{s.category}</p>
                    <p className="truncate text-xs font-bold text-white">{s.title}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* VIEW 3: KINETIC EDITORIAL ABOUT CANVAS */}
        {activeView === 'about' && (
          <div className="relative flex h-full flex-col items-center justify-center px-6 text-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute h-64 w-64 rounded-full border border-purple-400/40 bg-purple-600/15 shadow-[0_0_90px_rgba(168,85,247,0.45)]"
            />
            <p className="relative z-10 font-mono text-[11px] font-semibold tracking-[0.35em] text-purple-300 uppercase">
              Forged for Speed & Scale
            </p>
            <h2 className="relative z-10 mt-2 font-condensed text-5xl font-extrabold tracking-tight text-white uppercase sm:text-7xl">
              NO LIMITS. ONLY LEGACY.
            </h2>
            <p className="relative z-10 font-editorial mt-3 max-w-xl text-lg italic text-purple-100/90 sm:text-2xl">
              Real-time vault indexing, 40-script pages, full-screen executor profiles with official links, and built-in streaming AI.
            </p>
          </div>
        )}

        {/* Floating Bottom Glass Dock */}
        <div className="absolute bottom-3.5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-2xl border border-purple-400/40 bg-[#0D061A]/92 p-1.5 shadow-[0_14px_40px_-10px_rgba(124,58,237,0.75)]">
          {(
            [
              { id: 'gallery', label: '1 Gallery' },
              { id: 'featured', label: '2 Featured' },
              { id: 'about', label: '3 About' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveView(tab.id);
                setPopoverOpen(false);
              }}
              className={`h-8 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeView === tab.id
                  ? 'bg-gradient-to-r from-purple-700 to-violet-600 text-white'
                  : 'text-purple-200/80 hover:bg-purple-900/40 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}

          <div className="relative">
            <button
              type="button"
              aria-label="More showcase actions"
              onClick={() => setPopoverOpen((v) => !v)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-purple-200 hover:bg-purple-900/40 cursor-pointer"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
            {popoverOpen && (
              <div className="absolute right-0 bottom-11 w-44 rounded-xl border border-purple-400/40 bg-[#120A22] p-1.5 shadow-2xl">
                <button
                  type="button"
                  onClick={() => {
                    rotRef.current = { rx: -0.12, ry: 0.3, zoom: 1 };
                    setPopoverOpen(false);
                  }}
                  className="block w-full rounded-lg px-3 py-2 text-left text-xs text-purple-100 hover:bg-purple-800/40 cursor-pointer"
                >
                  Reset Sphere View
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsFullscreen((v) => !v);
                    setPopoverOpen(false);
                  }}
                  className="block w-full rounded-lg px-3 py-2 text-left text-xs text-purple-100 hover:bg-purple-800/40 cursor-pointer"
                >
                  {isFullscreen ? 'Exit Full Screen' : 'Expand Full Screen'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPopoverOpen(false);
                    onOpenAi();
                  }}
                  className="block w-full rounded-lg px-3 py-2 text-left text-xs text-fuchsia-300 hover:bg-purple-800/40 cursor-pointer"
                >
                  Open ZM AI
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
  );

  return (
    <div className="space-y-4">
      {isFullscreen ? createPortal(showcaseStage, document.body) : showcaseStage}

      {/* Inline ZM AI Prompt Bar + Starter Suggestion Chips */}
      <div className="zm-3d-elevate rounded-2xl border border-purple-200 bg-white/95 p-3 dark:border-purple-500/30 dark:bg-[#120A22]/92">
        <form onSubmit={handlePromptSubmit} className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Sparkles className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-purple-400" />
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Ask ZM AI anything — Luau code, math, debugging, executor safety..."
              className="h-10 w-full rounded-xl border border-purple-200 bg-white pr-4 pl-10 text-xs text-zinc-900 placeholder:text-zinc-500 focus:border-purple-500 focus:outline-none dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-50 dark:placeholder:text-purple-300/50 sm:text-sm"
            />
          </div>
          <button
            type="submit"
            className="zm-bevel-btn inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-700 to-fuchsia-600 px-5 text-xs font-bold text-white cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Ask ZM AI</span>
          </button>
        </form>

        <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {STARTER_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => onOpenAi(chip)}
              className="shrink-0 rounded-lg border border-purple-200 bg-purple-50/80 px-2.5 py-1 text-[11px] font-medium text-purple-900 hover:border-purple-500 dark:border-purple-500/25 dark:bg-[#090414] dark:text-purple-200 whitespace-nowrap cursor-pointer"
            >
              {chip}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onQuickCategory('Keyless Scripts')}
            className="shrink-0 rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap cursor-pointer"
          >
            Trending Keyless
          </button>
        </div>
      </div>
    </div>
  );
}
