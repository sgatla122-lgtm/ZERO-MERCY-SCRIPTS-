import { useEffect, useRef } from 'react';
import whiteCloudsHeroUrl from '../assets/images/white_clouds_hero_1797693611155.jpg';
import whiteCloudsWispUrl from '../assets/images/white_clouds_wisp_1797693611697.jpg';
import { ZmLogo } from './ZmLogo';

interface CloudTransitionOverlayProps {
  active: boolean;
  onMidpointReveal: () => void;
  onComplete: () => void;
}

/**
 * Fast, zero-lag 60fps FULL-SCREEN pure-white volumetric cloud ascent transition.
 * Both 1080p cloud plates fully cover 100vw × 100vh with a seamless pure-white mist
 * veil at peak cover so zero dark gaps show before the clouds sweep quickly upward.
 */
export function CloudTransitionOverlay({
  active,
  onMidpointReveal,
  onComplete,
}: CloudTransitionOverlayProps) {
  const mistRef = useRef<HTMLDivElement | null>(null);
  const heroCloudRef = useRef<HTMLImageElement | null>(null);
  const wispCloudRef = useRef<HTMLImageElement | null>(null);
  const logoRef = useRef<HTMLDivElement | null>(null);
  const midpointFiredRef = useRef(false);
  const doneRef = useRef(false);
  const onMidpointRef = useRef(onMidpointReveal);
  const onCompleteRef = useRef(onComplete);
  onMidpointRef.current = onMidpointReveal;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const a = new Image();
    a.decoding = 'async';
    a.src = whiteCloudsHeroUrl;
    const b = new Image();
    b.decoding = 'async';
    b.src = whiteCloudsWispUrl;
  }, []);

  useEffect(() => {
    if (!active) return;
    midpointFiredRef.current = false;
    doneRef.current = false;

    const TOTAL_MS = 1950;
    const COVER_END = 420;
    const RISE_START = 460;
    const start = performance.now();
    let rafId = 0;

    const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
    const easeInOut = (t: number) =>
      t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

    const finish = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      if (!midpointFiredRef.current) {
        midpointFiredRef.current = true;
        onMidpointRef.current();
      }
      onCompleteRef.current();
    };

    const tick = (now: number) => {
      if (doneRef.current) return;
      const elapsed = now - start;
      const h = window.innerHeight;

      const coverT = Math.min(1, elapsed / COVER_END);
      const coverE = easeOut(coverT);

      const riseT =
        elapsed <= RISE_START
          ? 0
          : Math.min(1, (elapsed - RISE_START) / (TOTAL_MS - RISE_START));
      const riseE = easeInOut(riseT);

      if (elapsed >= COVER_END && !midpointFiredRef.current) {
        midpointFiredRef.current = true;
        onMidpointRef.current();
      }

      // Full-screen seamless white cloud cover curtain that lifts upward with zero dark gaps
      if (mistRef.current) {
        const yMist = (1 - coverE) * h * 0.45 - riseE * h * 1.18;
        const opacityMist = coverE * (riseT > 0.65 ? Math.max(0, 1 - (riseT - 0.65) / 0.35) : 1);
        mistRef.current.style.transform = `translate3d(0, ${yMist.toFixed(1)}px, 0)`;
        mistRef.current.style.opacity = opacityMist.toFixed(3);
      }

      // Full-screen Layer 1: Primary 1080p Pure-White Cumulus Deck (covers 100vw × 120vh)
      if (heroCloudRef.current) {
        const yHero = (1 - coverE) * h * 0.4 - riseE * h * 1.35;
        const alphaHero = coverE * (riseT > 0.72 ? Math.max(0, 1 - (riseT - 0.72) / 0.28) : 1);
        heroCloudRef.current.style.transform = `translate3d(0, ${yHero.toFixed(1)}px, 0)`;
        heroCloudRef.current.style.opacity = alphaHero.toFixed(3);
      }

      // Full-screen Layer 2: Secondary Rising 1080p Pure-White Wispy Deck
      if (wispCloudRef.current) {
        const yWisp = (1 - coverE) * h * 0.62 - riseE * h * 1.55;
        const alphaWisp = coverE * 0.85 * (riseT > 0.68 ? Math.max(0, 1 - (riseT - 0.68) / 0.32) : 1);
        wispCloudRef.current.style.transform = `translate3d(0, ${yWisp.toFixed(1)}px, 0)`;
        wispCloudRef.current.style.opacity = alphaWisp.toFixed(3);
      }

      if (logoRef.current) {
        const inT = Math.min(1, Math.max(0, (elapsed - 100) / 260));
        const outT = riseT > 0.16 ? Math.max(0, 1 - (riseT - 0.16) / 0.44) : 1;
        logoRef.current.style.opacity = (inT * outT).toFixed(3);
        logoRef.current.style.transform = `translate3d(0, ${(-riseE * 110).toFixed(1)}px, 0)`;
      }

      if (elapsed >= TOTAL_MS) {
        finish();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [active]);

  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[120] overflow-hidden"
    >
      {/* Full-Screen Pearl-White Mist Core (guarantees 100% cloud coverage with zero gaps) */}
      <div
        ref={mistRef}
        className="absolute inset-x-0 -top-[10vh] h-[125vh] w-full opacity-0 will-change-transform"
        style={{
          background:
            'linear-gradient(180deg, #f8f6fc 0%, #ffffff 38%, #f3effb 72%, rgba(243, 239, 251, 0) 100%)',
        }}
      />

      {/* Full-Screen 1080p Pure-White Cumulus Deck */}
      <img
        ref={heroCloudRef}
        src={whiteCloudsHeroUrl}
        alt=""
        decoding="async"
        draggable={false}
        className="absolute inset-x-0 -top-[10vh] h-[125vh] w-full object-cover object-center select-none will-change-transform"
        style={{ opacity: 0, mixBlendMode: 'screen' }}
      />

      {/* Full-Screen 1080p Pure-White Rising Mist Layer */}
      <img
        ref={wispCloudRef}
        src={whiteCloudsWispUrl}
        alt=""
        decoding="async"
        draggable={false}
        className="absolute inset-x-0 top-[5vh] h-[125vh] w-full object-cover object-center select-none will-change-transform"
        style={{ opacity: 0, mixBlendMode: 'screen' }}
      />

      {/* Glowing ZM Crest Gleaming Behind the Rising Full-Screen White Clouds */}
      <div
        ref={logoRef}
        className="pointer-events-none fixed inset-0 flex flex-col items-center justify-center opacity-0 will-change-transform"
      >
        <ZmLogo
          variant="brand"
          className="h-24 w-24 drop-shadow-[0_10px_30px_rgba(76,29,149,0.55)] sm:h-28 sm:w-28"
        />
        <p className="mt-3 font-mono text-[11px] font-bold tracking-[0.4em] text-purple-950 uppercase">
          Entering ZERO MERCY
        </p>
      </div>
    </div>
  );
}
