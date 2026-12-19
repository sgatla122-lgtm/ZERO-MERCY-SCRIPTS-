import { Code2, Crown, Gamepad2, Lock, Terminal } from 'lucide-react';
import { createPortal } from 'react-dom';
import { ZmLogo } from './ZmLogo';

interface BottomDockProps {
  activeView: string;
  aiDisabled?: boolean;
  ownerUnlocked?: boolean;
  onNavigateScripts: () => void;
  onNavigateExecutors: () => void;
  onNavigateGames: () => void;
  onOpenAi: () => void;
  onOpenOwner: () => void;
}

/**
 * Centered bottom-of-viewport liquid-glass water-floating 3D dock.
 * Portaled directly into document.body so it ALWAYS rides smoothly with you
 * when scrolling down or up across every page and screen size.
 */
export function BottomDock({
  activeView,
  aiDisabled = false,
  ownerUnlocked = false,
  onNavigateScripts,
  onNavigateExecutors,
  onNavigateGames,
  onOpenAi,
  onOpenOwner,
}: BottomDockProps) {
  const itemBase =
    'group relative flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-full px-2.5 py-2 sm:px-3.5 sm:py-2 text-[10px] sm:text-xs font-bold tracking-wide cursor-pointer whitespace-nowrap border';

  const dockNode = (
    <nav
      aria-label="Primary Bottom Navigation"
      className="fixed bottom-3 left-1/2 z-[60] w-[calc(100%-1rem)] max-w-[610px] -translate-x-1/2 sm:bottom-4 sm:w-auto"
    >
      <div className="zm-water-dock-float zm-water-dock relative flex items-center justify-between gap-1 overflow-hidden rounded-full border border-white/55 p-1.5 dark:border-purple-200/35 sm:gap-1.5 sm:p-2">
        {/* Top curved liquid specular meniscus sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-0.5 h-3 rounded-full"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0.04) 100%)',
          }}
        />

        {/* Animated sweeping water glint */}
        <div
          aria-hidden="true"
          className="zm-water-glint pointer-events-none absolute inset-0 rounded-full opacity-35"
        />

        {/* Scripts */}
        <button
          type="button"
          onClick={onNavigateScripts}
          className={`${itemBase} relative z-10 flex-1 sm:flex-none ${
            activeView === 'all-scripts'
              ? 'border-cyan-200/70 bg-gradient-to-b from-purple-500/90 via-violet-600/90 to-indigo-700/90 text-white'
              : 'border-white/25 bg-white/10 text-purple-950 hover:bg-white/25 dark:border-white/20 dark:bg-white/10 dark:text-purple-50 dark:hover:bg-white/20'
          }`}
        >
          <Code2 className="h-3.5 w-3.5 shrink-0 text-purple-600 group-hover:text-white dark:text-cyan-200 sm:h-4 sm:w-4" />
          <span>Scripts</span>
        </button>

        {/* Executors */}
        <button
          type="button"
          onClick={onNavigateExecutors}
          className={`${itemBase} relative z-10 flex-1 sm:flex-none ${
            activeView === 'all-executors'
              ? 'border-cyan-200/70 bg-gradient-to-b from-purple-500/90 via-violet-600/90 to-indigo-700/90 text-white'
              : 'border-white/25 bg-white/10 text-purple-950 hover:bg-white/25 dark:border-white/20 dark:bg-white/10 dark:text-purple-50 dark:hover:bg-white/20'
          }`}
        >
          <Terminal className="h-3.5 w-3.5 shrink-0 text-fuchsia-600 group-hover:text-white dark:text-fuchsia-300 sm:h-4 sm:w-4" />
          <span>Executors</span>
        </button>

        {/* Games */}
        <button
          type="button"
          onClick={onNavigateGames}
          className={`${itemBase} relative z-10 flex-1 sm:flex-none ${
            activeView === 'games'
              ? 'border-cyan-200/70 bg-gradient-to-b from-purple-500/90 via-violet-600/90 to-indigo-700/90 text-white'
              : 'border-white/25 bg-white/10 text-purple-950 hover:bg-white/25 dark:border-white/20 dark:bg-white/10 dark:text-purple-50 dark:hover:bg-white/20'
          }`}
        >
          <Gamepad2 className="h-3.5 w-3.5 shrink-0 text-violet-600 group-hover:text-white dark:text-violet-300 sm:h-4 sm:w-4" />
          <span>Games</span>
        </button>

        {/* ZM AI */}
        <button
          type="button"
          onClick={onOpenAi}
          title={aiDisabled ? 'ZM AI is paused by Owner' : 'Open ZM AI'}
          className={`${itemBase} relative z-10 flex-1 sm:flex-none ${
            aiDisabled
              ? 'border-rose-400/50 bg-rose-950/60 text-rose-200'
              : 'border-fuchsia-200/75 bg-gradient-to-r from-purple-600/90 via-violet-600/90 to-fuchsia-600/90 text-white hover:brightness-110'
          }`}
        >
          {aiDisabled ? (
            <Lock className="h-3.5 w-3.5 shrink-0 text-rose-300 sm:h-4 sm:w-4" />
          ) : (
            <ZmLogo variant="ai" className="h-4 w-4 drop-shadow-[0_0_8px_rgba(232,121,249,0.85)] sm:h-5 sm:w-5" label="ZM AI logo" />
          )}
          <span>ZM AI</span>
        </button>

        {/* Owner Access */}
        <button
          type="button"
          onClick={onOpenOwner}
          title="Owner Access Control Center"
          className={`${itemBase} relative z-10 flex-1 sm:flex-none ${
            ownerUnlocked
              ? 'border-[#F3D27A] bg-gradient-to-b from-[#F3D27A] via-[#D4AF57] to-[#8C6A1C] text-[#0A0602]'
              : 'border-[#D4AF57]/65 bg-gradient-to-b from-[#2A1C08]/90 to-[#140D04]/95 text-[#F3D27A] hover:border-[#F3D27A]'
          }`}
        >
          <Crown
            className={`h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 ${
              ownerUnlocked ? 'text-[#0A0602]' : 'text-[#F3D27A]'
            }`}
          />
          <span>Owner</span>
        </button>
      </div>
    </nav>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(dockNode, document.body);
}
