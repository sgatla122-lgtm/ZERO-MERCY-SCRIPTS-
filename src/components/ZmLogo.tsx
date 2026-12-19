import { useId } from 'react';

interface ZmLogoProps {
  variant?: 'brand' | 'ai';
  className?: string;
  label?: string;
}

/**
 * Dangerous razor-winged obsidian crest with custom blade-carved "ZM" monogram.
 * Uses unique SVG gradient IDs per instance so multiple logos never collide.
 */
export function ZmLogo({
  variant = 'brand',
  className = 'h-9 w-9',
  label = 'ZERO MERCY ZM logo',
}: ZmLogoProps) {
  const uid = useId().replace(/:/g, '');
  const isAi = variant === 'ai';

  const bgId = `zm-bg-${uid}`;
  const rimId = `zm-rim-${uid}`;
  const slashId = `zm-slash-${uid}`;
  const monoId = `zm-mono-${uid}`;
  const glowId = `zm-glow-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label={label}
      className={`shrink-0 ${className}`}
    >
      <defs>
        <radialGradient id={bgId} cx="50%" cy="38%" r="65%">
          <stop offset="0%" stopColor={isAi ? '#2B0D5C' : '#320B2B'} />
          <stop offset="55%" stopColor="#120624" />
          <stop offset="100%" stopColor="#040108" />
        </radialGradient>

        <linearGradient id={rimId} x1="6" y1="2" x2="58" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isAi ? '#38BDF8' : '#F3D27A'} />
          <stop offset="35%" stopColor={isAi ? '#E879F9' : '#C084FC'} />
          <stop offset="70%" stopColor={isAi ? '#8B5CF6' : '#E11D48'} />
          <stop offset="100%" stopColor={isAi ? '#38BDF8' : '#9333EA'} />
        </linearGradient>

        <linearGradient id={slashId} x1="8" y1="54" x2="56" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isAi ? '#38BDF8' : '#F43F5E'} stopOpacity="0" />
          <stop offset="45%" stopColor={isAi ? '#E879F9' : '#F43F5E'} stopOpacity="0.95" />
          <stop offset="100%" stopColor={isAi ? '#38BDF8' : '#F3D27A'} stopOpacity="0" />
        </linearGradient>

        <linearGradient id={monoId} x1="12" y1="18" x2="52" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="48%" stopColor={isAi ? '#F0ABFC' : '#E9D5FF'} />
          <stop offset="100%" stopColor={isAi ? '#38BDF8' : '#FB7185'} />
        </linearGradient>

        <filter id={glowId} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow
            dx="0"
            dy="0"
            stdDeviation="1.6"
            floodColor={isAi ? '#E879F9' : '#F43F5E'}
            floodOpacity="0.7"
          />
        </filter>
      </defs>

      {/* Outer Aggressive Spiked Blade-Shield */}
      <path
        d="M32 2.5 L40 9 L58.5 13.5 L53.5 29.5 L59.5 41.5 L44.5 52.5 L32 61.5 L19.5 52.5 L4.5 41.5 L10.5 29.5 L5.5 13.5 L24 9 Z"
        fill={`url(#${bgId})`}
        stroke={`url(#${rimId})`}
        strokeWidth="2.4"
        strokeLinejoin="miter"
      />

      {/* Inner Sharp Armored Frame */}
      <path
        d="M32 7.5 L38.5 12.8 L52.2 16.5 L48.4 30 L52.6 39.2 L41.5 47.5 L32 55.2 L22.5 47.5 L11.4 39.2 L15.6 30 L11.8 16.5 L25.5 12.8 Z"
        fill="#07030E"
        fillOpacity="0.65"
        stroke={isAi ? '#A855F7' : '#F43F5E'}
        strokeOpacity="0.55"
        strokeWidth="1"
      />

      {/* Side Predator Wing Accent Marks */}
      <path
        d="M9.5 19 L14 21.5 L12.5 27.5"
        stroke={isAi ? '#38BDF8' : '#F3D27A'}
        strokeWidth="1.5"
        strokeLinecap="square"
      />
      <path
        d="M54.5 19 L50 21.5 L51.5 27.5"
        stroke={isAi ? '#38BDF8' : '#F3D27A'}
        strokeWidth="1.5"
        strokeLinecap="square"
      />

      {/* Diagonal Razor Slash Behind Monogram */}
      <path
        d="M11 50 L24 38 L42 23 L54 14 L46 25 L27 40 L11 50 Z"
        fill={`url(#${slashId})`}
        opacity="0.7"
      />

      {/* Dangerous Blade-Carved "ZM" Monogram */}
      <g filter={`url(#${glowId})`}>
        {/* Sharp Slashed Z */}
        <path
          d="M13.5 22 L31.5 22 L29.5 26.8 L21.4 38.2 L30.2 38.2 L28.2 43.2 L11.2 43.2 L13.4 38 L22.4 26.8 L15.4 26.8 Z"
          fill={`url(#${monoId})`}
          stroke="#05020A"
          strokeWidth="0.9"
          strokeLinejoin="miter"
        />
        {/* Fanged Predator M */}
        <path
          d="M31.6 43.2 L34.6 22 L39.8 22 L41.5 32.8 L46.2 22 L51.8 22 L49.4 43.2 L44.7 43.2 L46.3 29.8 L41.2 40.6 L38.6 40.6 L37.3 29.8 L35.8 43.2 Z"
          fill={`url(#${monoId})`}
          stroke="#05020A"
          strokeWidth="0.9"
          strokeLinejoin="miter"
        />
      </g>

      {/* Top Apex Diamond Fang */}
      <path
        d="M32 6.8 L34.4 10.6 L32 14.2 L29.6 10.6 Z"
        fill={isAi ? '#38BDF8' : '#F3D27A'}
      />

      {/* Bottom Razor Core */}
      <path
        d="M27 50.5 L32 56.2 L37 50.5 L32 52.8 Z"
        fill={isAi ? '#E879F9' : '#F43F5E'}
      />
    </svg>
  );
}
