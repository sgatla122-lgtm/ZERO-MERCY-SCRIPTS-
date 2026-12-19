import { ChevronDown, ChevronUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * iPhone Liquid-Glass inspired floating water-drop scroll control.
 * Portaled directly into document.body so it ALWAYS rides smoothly with you
 * when scrolling down or up across every page and screen size.
 */
export function WaterScrollButton() {
  const [progress, setProgress] = useState(0);
  const [atTop, setAtTop] = useState(true);
  const [atBottom, setAtBottom] = useState(false);
  const [ripple, setRipple] = useState<'up' | 'down' | null>(null);

  useEffect(() => {
    const updateScroll = () => {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const maxY = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const ratio = Math.min(1, Math.max(0, y / maxY));
      setProgress(ratio);
      setAtTop(y < 40);
      setAtBottom(y >= maxY - 60);
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
    };
  }, []);

  const triggerRipple = (dir: 'up' | 'down') => {
    setRipple(dir);
    window.setTimeout(() => setRipple((cur) => (cur === dir ? null : cur)), 420);
  };

  const scrollUp = () => {
    triggerRipple('up');
    const y = window.scrollY || 0;
    const step = Math.max(360, Math.round(window.innerHeight * 0.82));
    const target = y <= step * 0.9 ? 0 : y - step;
    window.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
  };

  const scrollDown = () => {
    triggerRipple('down');
    const maxY = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    if (atBottom) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const y = window.scrollY || 0;
    const step = Math.max(360, Math.round(window.innerHeight * 0.82));
    window.scrollTo({ top: Math.min(maxY, y + step), behavior: 'smooth' });
  };

  const waterFillPercent = Math.round(14 + progress * 86);

  const buttonNode = (
    <div
      aria-label="Floating scroll controls"
      className="zm-water-float fixed right-3 bottom-24 z-[60] sm:right-5 sm:bottom-24"
    >
      <div className="zm-water-capsule relative flex w-12 flex-col items-center gap-1 overflow-hidden rounded-full border border-white/60 p-1.5 dark:border-purple-200/45 sm:w-[52px]">
        {/* Dynamic rising water fill inside the glass droplet */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 rounded-full transition-transform duration-300 ease-out"
          style={{
            height: '100%',
            transform: `translate3d(0, ${100 - waterFillPercent}%, 0)`,
            background:
              'linear-gradient(180deg, rgba(165, 243, 252, 0.36) 0%, rgba(168, 85, 247, 0.44) 55%, rgba(99, 102, 241, 0.6) 100%)',
          }}
        />

        {/* Curved specular liquid meniscus reflection at top */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2 top-1 h-4 rounded-full"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.82) 0%, rgba(255,255,255,0.12) 100%)',
          }}
        />

        {/* Subtle side liquid rim highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-5 left-1 h-10 w-[2px] rounded-full opacity-75"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.85), rgba(165,243,252,0.18), transparent)',
          }}
        />

        {/* Scroll Up Water Button */}
        <button
          type="button"
          onClick={scrollUp}
          aria-label="Scroll up"
          title="Scroll up"
          className={`relative z-10 flex h-9 w-9 items-center justify-center rounded-full border border-white/50 text-purple-950 cursor-pointer dark:border-white/30 dark:text-white sm:h-10 sm:w-10 ${
            atTop
              ? 'opacity-50 hover:opacity-95'
              : 'opacity-100 hover:bg-white/30 dark:hover:bg-white/20'
          } ${ripple === 'up' ? 'zm-water-ripple' : ''}`}
          style={{
            background:
              'radial-gradient(circle at 32% 24%, rgba(255,255,255,0.58), rgba(255,255,255,0.12) 62%, rgba(125,211,252,0.22) 100%)',
          }}
        >
          <ChevronUp className="h-5 w-5 stroke-[2.5] drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]" />
        </button>

        {/* Tiny liquid bead divider */}
        <span
          aria-hidden="true"
          className="relative z-10 h-1 w-4 rounded-full bg-white/65 dark:bg-cyan-100/55"
        />

        {/* Scroll Down Water Button (jumps back to top if already at bottom) */}
        <button
          type="button"
          onClick={scrollDown}
          aria-label={atBottom ? 'Back to top' : 'Scroll down'}
          title={atBottom ? 'Back to top' : 'Scroll down'}
          className={`relative z-10 flex h-9 w-9 items-center justify-center rounded-full border border-white/60 text-purple-950 cursor-pointer hover:bg-white/30 dark:border-cyan-100/45 dark:text-white dark:hover:bg-white/20 sm:h-10 sm:w-10 ${
            ripple === 'down' ? 'zm-water-ripple' : ''
          }`}
          style={{
            background:
              'radial-gradient(circle at 32% 24%, rgba(255,255,255,0.68), rgba(165,243,252,0.26) 55%, rgba(139,92,246,0.38) 100%)',
          }}
        >
          {atBottom ? (
            <ChevronUp className="h-5 w-5 stroke-[2.5] drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]" />
          ) : (
            <ChevronDown className="h-5 w-5 stroke-[2.5] drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]" />
          )}
        </button>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(buttonNode, document.body);
}
