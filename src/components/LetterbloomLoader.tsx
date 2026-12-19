import { useEffect, useRef, useState } from 'react';

interface Palette {
  name: string;
  bg: string;
  flower: string;
  stem: string;
  line: string;
  type: string;
  core: string;
}

const PALETTES: Palette[] = [
  { name: 'Ember', bg: '#1C1C1B', flower: '#D9603A', stem: '#A8A08A', line: '#FFD0B8', type: '#F4EFE6', core: '#0E0B0A' },
  { name: 'Night', bg: '#0A1520', flower: '#F2502E', stem: '#6F8E9E', line: '#FFC2AE', type: '#FFFFFF', core: '#05080C' },
  { name: 'Soft', bg: '#181F2C', flower: '#EB6F70', stem: '#8AA6A3', line: '#FFD6D2', type: '#FFFFFF', core: '#0B0E15' },
  { name: 'Field', bg: '#22301F', flower: '#E8643C', stem: '#B9C79A', line: '#FFD8C2', type: '#F6F1E6', core: '#0F160E' },
  { name: 'Dusk', bg: '#2A1E2E', flower: '#F07A5A', stem: '#B49AB8', line: '#FFD9CC', type: '#FFF4EE', core: '#140D16' },
  { name: 'Clay', bg: '#3A2A22', flower: '#F28C5B', stem: '#C9B79C', line: '#FFE0CC', type: '#FFF6EC', core: '#1C130E' },
  { name: 'Linen', bg: '#F1EBE0', flower: '#D9472B', stem: '#5E6B4E', line: '#FFD3C2', type: '#1E1B18', core: '#1E1B18' },
  { name: 'Butter', bg: '#F6E7B8', flower: '#D8432C', stem: '#4F6B3A', line: '#FFCDB8', type: '#241D14', core: '#241D14' },
  { name: 'Blush', bg: '#F4D6D0', flower: '#C83A30', stem: '#6E7F5C', line: '#FFE1DA', type: '#2A1A18', core: '#2A1A18' },
  { name: 'Mono', bg: '#0B0B0C', flower: '#E9E4DA', stem: '#6B6B6B', line: '#0B0B0C', type: '#FFFFFF', core: '#0B0B0C' },
];

const INTRO_TEXT = 'ZERO MERCY';
const INTRO_DURATION_MS = 5600;
const TYPE_START_MS = 180;
const LETTER_INTERVAL_MS = 155;
const SPACE_PAUSE_MS = 120;

interface Pt {
  x: number;
  y: number;
}

interface LeafSpec {
  id: number;
  at: Pt;
  angle: number;
  length: number;
  delay: number;
  layer: 0 | 1;
}

interface HairSpec {
  id: number;
  at: Pt;
  angle: number;
  t: number;
  layer: 0 | 1;
}

interface TipPoppy {
  id: number;
  kind: 'poppy';
  at: Pt;
  radius: number;
  rot: number;
  phase1: number;
  phase2: number;
  delay: number;
  layer: 0 | 1;
}

interface TipPod {
  id: number;
  kind: 'pod';
  at: Pt;
  angle: number;
  length: number;
  delay: number;
  layer: 0 | 1;
}

interface TipLeaf {
  id: number;
  kind: 'leaf';
  at: Pt;
  angle: number;
  length: number;
  delay: number;
  layer: 0 | 1;
}

type TipSpec = TipPoppy | TipPod | TipLeaf;

interface StemSegment {
  points: Pt[];
  startT: number;
  endT: number;
  layer: 0 | 1;
}

interface StemSpec {
  id: number;
  points: Pt[];
  segments: StemSegment[];
  delay: number;
  drawMs: number;
  widthScale: number;
  leaves: Array<{ leaf: LeafSpec; t: number }>;
  hairs: HairSpec[];
  tip: TipSpec | null;
  isCut?: boolean;
  isTendril?: boolean;
}

interface WordParams {
  poppyChance: number;
  leafiness: number;
  lean: number;
  bloomScale: number;
  curviness: number;
  bridgeChance: number;
}

interface LetterObj {
  char: string;
  index: number;
  wordIndex: number;
  charInWord: number;
  wordSeed: number;
  params: WordParams;
  bornAt: number;
  isSpace: boolean;
  widthUnit: number;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  leanX: number;
  leanY: number;
  faceX: number;
  faceY: number;
  stems: StemSpec[];
  tendril: StemSpec | null;
  cutTriggeredAt: number | null;
}

interface PoppyWorldTarget {
  key: string;
  wx: number;
  wy: number;
  radiusPx: number;
  bornAt: number;
  delay: number;
  letter: LetterObj;
  tip: TipPoppy;
}

interface Butterfly {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  seed: number;
  targetKey: string | null;
  state: 'fly' | 'perch' | 'leave';
  bornAt: number;
  wanderingUntil: number;
  wanderX: number;
  wanderY: number;
}

interface PlantedPoppy {
  id: number;
  x: number;
  y: number;
  radius: number;
  rot: number;
  phase1: number;
  phase2: number;
  bornAt: number;
  lifeMs: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(id: number, frame: number): number {
  let h = (id * 374761393 + frame * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function isLightBg(hex: string): boolean {
  const r = parseInt(hex.slice(1, 3), 16);
  return r > 140;
}

function traceSmoothClosed(ctx: CanvasRenderingContext2D, pts: Pt[]): void {
  const n = pts.length;
  if (n < 3) return;
  const mx0 = (pts[n - 1].x + pts[0].x) * 0.5;
  const my0 = (pts[n - 1].y + pts[0].y) * 0.5;
  ctx.beginPath();
  ctx.moveTo(mx0, my0);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const next = pts[(i + 1) % n];
    ctx.quadraticCurveTo(p.x, p.y, (p.x + next.x) * 0.5, (p.y + next.y) * 0.5);
  }
  ctx.closePath();
}

function traceSmoothOpen(ctx: CanvasRenderingContext2D, pts: Pt[]): void {
  const n = pts.length;
  if (n < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  if (n === 2) {
    ctx.lineTo(pts[1].x, pts[1].y);
    return;
  }
  for (let i = 1; i < n - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) * 0.5;
    const my = (pts[i].y + pts[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  ctx.lineTo(pts[n - 1].x, pts[n - 1].y);
}

function slicePolyline(pts: Pt[], fracStart: number, fracEnd: number): Pt[] {
  const maxIdx = pts.length - 1;
  if (maxIdx <= 0) return pts.filter(Boolean);
  const s = Number.isFinite(fracStart) ? Math.max(0, Math.min(1, fracStart)) : 0;
  const e = Number.isFinite(fracEnd) ? Math.max(s, Math.min(1, fracEnd)) : s;
  const f0 = s * maxIdx;
  const f1 = e * maxIdx;
  const i0 = Math.floor(f0);
  const i1 = Math.min(maxIdx, Math.ceil(f1));
  const out: Pt[] = [];

  const interp = (idx: number): Pt | null => {
    const lo = Math.max(0, Math.min(maxIdx, Math.floor(idx)));
    const hi = Math.max(0, Math.min(maxIdx, Math.ceil(idx)));
    const a = pts[lo];
    const b = pts[hi];
    if (!a) return b ?? null;
    if (!b) return a;
    const frac = idx - Math.floor(idx);
    return { x: a.x + (b.x - a.x) * frac, y: a.y + (b.y - a.y) * frac };
  };

  const pStart = interp(f0);
  if (pStart) out.push(pStart);
  for (let i = i0 + 1; i < i1; i++) {
    const p = pts[i];
    if (p) out.push(p);
  }
  if (f1 > f0) {
    const pEnd = interp(f1);
    if (pEnd) out.push(pEnd);
  }
  return out;
}

function buildVinePoints(
  rng: () => number,
  bx: number,
  by: number,
  dir: number,
  length: number,
  curviness: number,
  addSpiral: boolean
): Pt[] {
  const steps = 40;
  const stepLen = length / steps;
  const bend = (rng() - 0.5) * 1.2;
  const amp = (0.35 + rng() * 0.45) * curviness;
  const waves = 1 + rng() * 1.6;
  const phase = rng() * Math.PI * 2;
  const pts: Pt[] = [{ x: bx, y: by }];
  let x = bx;
  let y = by;

  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    const heading =
      dir + bend * u + amp * Math.sin(u * Math.PI * waves + phase) * Math.min(1, 3 * u);
    x += Math.cos(heading) * stepLen;
    y += Math.sin(heading) * stepLen;
    pts.push({ x, y });
  }

  if (addSpiral) {
    const side = rng() < 0.5 ? -1 : 1;
    const endPrev = pts[pts.length - 2];
    const endAngle = Math.atan2(y - endPrev.y, x - endPrev.x);
    const startR = 0.05 + rng() * 0.05;
    const turns = 1.6;
    const spiralPts = 14;
    const cx = x + Math.cos(endAngle + side * Math.PI * 0.5) * startR;
    const cy = y + Math.sin(endAngle + side * Math.PI * 0.5) * startR;
    const baseAngle = Math.atan2(y - cy, x - cx);
    for (let i = 1; i <= spiralPts; i++) {
      const f = i / spiralPts;
      const r = startR * (1 - 0.5 * f);
      const a = baseAngle + side * f * turns * Math.PI * 2;
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
  }

  return pts;
}

function buildWeaveSegments(rng: () => number, pts: Pt[], startLayer: 0 | 1): StemSegment[] {
  const cutCount = 1 + Math.floor(rng() * 3);
  const cuts: number[] = [];
  for (let i = 0; i < cutCount; i++) {
    cuts.push(0.15 + rng() * 0.7);
  }
  cuts.sort((a, b) => a - b);

  const bounds = [0, ...cuts, 1];
  const segments: StemSegment[] = [];
  let layer: 0 | 1 = startLayer;

  for (let i = 0; i < bounds.length - 1; i++) {
    let s = bounds[i];
    const e = bounds[i + 1];
    if (i > 0 && rng() < 0.3) {
      s = Math.min(e - 0.02, s + 0.02 + rng() * 0.03);
    }
    if (e - s > 0.02) {
      segments.push({
        points: slicePolyline(pts, s, e),
        startT: s,
        endT: e,
        layer,
      });
    }
    layer = layer === 0 ? 1 : 0;
  }

  if (segments.length === 0) {
    segments.push({ points: pts, startT: 0, endT: 1, layer: startLayer });
  }
  return segments;
}

function layerAtT(segments: StemSegment[], t: number): 0 | 1 {
  for (const seg of segments) {
    if (t >= seg.startT && t <= seg.endT) return seg.layer;
  }
  return segments[segments.length - 1]?.layer ?? 1;
}

interface LetterbloomLoaderProps {
  onComplete: () => void;
}

export function LetterbloomLoader({ onComplete }: LetterbloomLoaderProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [paletteIdx, setPaletteIdx] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [progress, setProgress] = useState(0);
  const paletteRef = useRef<Palette>(PALETTES[0]);
  const doneRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    paletteRef.current = PALETTES[paletteIdx];
  }, [paletteIdx]);

  const finishIntro = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setExiting(true);
    window.setTimeout(() => {
      onCompleteRef.current();
    }, 420);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let W = window.innerWidth;
    let H = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(W * dpr));
      canvas.height = Math.max(1, Math.floor(H * dpr));
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let nextId = 1;
    const widthCache = new Map<string, number>();
    const measureUnitWidth = (ch: string): number => {
      const cached = widthCache.get(ch);
      if (cached !== undefined) return cached;
      ctx.font = '600 100px "Playfair Display", Georgia, serif';
      const w = ctx.measureText(ch).width / 100;
      const val = ch === ' ' ? w * 1.4 : w;
      widthCache.set(ch, val);
      return val;
    };

    const letters: LetterObj[] = [];
    const butterflies: Butterfly[] = [];
    const plantedPoppies: PlantedPoppy[] = [];
    let pointer: { x: number; y: number } | null = null;
    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;
    let lastPlantAt = -9999;

    let currentSize = H * 0.24;
    let targetSize = H * 0.24;
    let caretX = W * 0.5;
    let caretY = H * 0.5;
    let targetCaretX = W * 0.5;
    let targetCaretY = H * 0.5;

    const wordSeedMap = new Map<number, { seed: number; params: WordParams }>();
    const getWordMeta = (wordIndex: number) => {
      const existing = wordSeedMap.get(wordIndex);
      if (existing) return existing;
      const seed = (wordIndex * 9301 + 49297 + Math.floor(Math.random() * 65535)) >>> 0;
      const rng = mulberry32(seed);
      const params: WordParams = {
        poppyChance: 0.24 + rng() * 0.22,
        leafiness: 0.6 + rng() * 0.8,
        lean: (rng() - 0.5) * 0.6,
        bloomScale: 0.85 + rng() * 0.45,
        curviness: 0.8 + rng() * 0.6,
        bridgeChance: Math.min(0.95, 0.45 + rng() * 0.35),
      };
      const meta = { seed, params };
      wordSeedMap.set(wordIndex, meta);
      return meta;
    };

    const makeTip = (
      rng: () => number,
      forced: 'poppy' | 'pod' | 'leaf' | 'curl' | null,
      at: Pt,
      angle: number,
      params: WordParams,
      isBranch: boolean,
      delay: number,
      layer: 0 | 1
    ): TipSpec | null => {
      let kind: 'poppy' | 'pod' | 'leaf' | 'curl';
      if (forced) {
        kind = forced;
      } else {
        const r = rng();
        if (r < params.poppyChance) kind = 'poppy';
        else if (r < params.poppyChance + (1 - params.poppyChance) * 0.45) kind = 'pod';
        else if (r < params.poppyChance + (1 - params.poppyChance) * 0.6) kind = 'leaf';
        else kind = 'curl';
      }

      if (kind === 'curl') return null;

      if (kind === 'poppy') {
        const radius = (0.17 + rng() * 0.16) * params.bloomScale * (isBranch ? 0.75 : 1);
        const overLetter = at.y >= -0.78 && at.y <= 0.05 && Math.abs(at.x) <= 0.48;
        const poppyLayer: 0 | 1 = overLetter
          ? rng() < 0.78
            ? 0
            : 1
          : rng() < 0.6
          ? 1
          : 0;
        return {
          id: nextId++,
          kind: 'poppy',
          at,
          radius,
          rot: (rng() - 0.5) * 1.0,
          phase1: rng() * Math.PI * 2,
          phase2: rng() * Math.PI * 2,
          delay,
          layer: poppyLayer,
        };
      }

      if (kind === 'pod') {
        return {
          id: nextId++,
          kind: 'pod',
          at,
          angle,
          length: 0.11 + rng() * 0.05,
          delay,
          layer,
        };
      }

      return {
        id: nextId++,
        kind: 'leaf',
        at,
        angle,
        length: 0.16 + rng() * 0.16,
        delay,
        layer,
      };
    };

    const decorateStem = (
      rng: () => number,
      pts: Pt[],
      params: WordParams,
      delay: number,
      length: number,
      isBranch: boolean,
      forcedTip: 'poppy' | 'pod' | 'leaf' | 'curl' | null,
      startLayer: 0 | 1,
      extraTwinList: StemSpec[]
    ): StemSpec => {
      const segments = buildWeaveSegments(rng, pts, startLayer);
      const drawMs = Math.max(320, length * 620);

      // Leaves along the stem
      const leafCount = Math.floor(rng() * 2.8 * params.leafiness);
      const leaves: Array<{ leaf: LeafSpec; t: number }> = [];
      let sideSign = rng() < 0.5 ? 1 : -1;
      for (let i = 0; i < leafCount; i++) {
        const t = 0.25 + rng() * 0.6;
        const idx = Math.min(pts.length - 2, Math.max(1, Math.floor(t * (pts.length - 1))));
        const tangent = Math.atan2(pts[idx + 1].y - pts[idx - 1].y, pts[idx + 1].x - pts[idx - 1].x);
        const angle = tangent + sideSign * (0.55 + rng() * 0.5);
        sideSign = -sideSign;
        leaves.push({
          t,
          leaf: {
            id: nextId++,
            at: pts[idx],
            angle,
            length: (0.14 + rng() * 0.2) * (isBranch ? 0.8 : 1),
            delay: delay + drawMs * t,
            layer: layerAtT(segments, t),
          },
        });
      }

      // Fine hairs
      const hairCount = Math.floor(rng() * 3);
      const hairs: HairSpec[] = [];
      for (let i = 0; i < hairCount; i++) {
        const t = 0.15 + rng() * 0.7;
        const idx = Math.min(pts.length - 2, Math.max(1, Math.floor(t * (pts.length - 1))));
        const tangent = Math.atan2(pts[idx + 1].y - pts[idx - 1].y, pts[idx + 1].x - pts[idx - 1].x);
        const side = rng() < 0.5 ? 1 : -1;
        hairs.push({
          id: nextId++,
          at: pts[idx],
          angle: tangent + side * 2.5,
          t,
          layer: layerAtT(segments, t),
        });
      }

      const endPt = pts[pts.length - 1];
      const prevPt = pts[Math.max(0, pts.length - 2)];
      const endAngle = Math.atan2(endPt.y - prevPt.y, endPt.x - prevPt.x);
      const tipDelay = delay + drawMs * 0.8;
      const tip = makeTip(
        rng,
        forcedTip,
        endPt,
        endAngle,
        params,
        isBranch,
        tipDelay,
        layerAtT(segments, 1)
      );

      // 10% twin poppy
      if (tip && tip.kind === 'poppy' && rng() < 0.1) {
        const offsetAng = endAngle + (rng() < 0.5 ? 1 : -1) * (0.9 + rng() * 0.6);
        const twinDist = tip.radius * 1.15;
        const twinAt = {
          x: endPt.x + Math.cos(offsetAng) * twinDist,
          y: endPt.y + Math.sin(offsetAng) * twinDist,
        };
        extraTwinList.push({
          id: nextId++,
          points: [endPt, twinAt],
          segments: [{ points: [endPt, twinAt], startT: 0, endT: 1, layer: tip.layer }],
          delay: tipDelay + 60,
          drawMs: 180,
          widthScale: 0.6,
          leaves: [],
          hairs: [],
          tip: {
            id: nextId++,
            kind: 'poppy',
            at: twinAt,
            radius: tip.radius * (0.6 + rng() * 0.3),
            rot: (rng() - 0.5) * 1.0,
            phase1: rng() * Math.PI * 2,
            phase2: rng() * Math.PI * 2,
            delay: tipDelay + 120,
            layer: tip.layer,
          },
        });
      }

      return {
        id: nextId++,
        points: pts,
        segments,
        delay,
        drawMs,
        widthScale: isBranch ? 0.82 : 1,
        leaves,
        hairs,
        tip,
      };
    };

    const generateGardenForLetter = (letter: LetterObj, prevInWord: LetterObj | null) => {
      if (letter.isSpace) return;
      const rng = mulberry32((letter.wordSeed ^ (letter.charInWord * 2654435761)) >>> 0);
      const { params } = letter;
      const w = letter.widthUnit;
      const stems: StemSpec[] = [];

      const addTopStem = (delay: number, forcePoppy: boolean) => {
        const bx = (rng() - 0.5) * w * 0.7;
        const by = -rng() * 0.3;
        const dir = -Math.PI * 0.5 + params.lean * 0.5 + (rng() - 0.5) * 0.7;
        const length = 0.6 + rng() * 0.5;
        const pts = buildVinePoints(rng, bx, by, dir, length, params.curviness, false);
        const startLayer: 0 | 1 = rng() < 0.5 ? 0 : 1;
        const stem = decorateStem(
          rng,
          pts,
          params,
          delay,
          length,
          false,
          forcePoppy ? 'poppy' : null,
          startLayer,
          stems
        );
        stems.push(stem);

        // 30% fork into a side branch
        if (rng() < 0.3) {
          const forkT = 0.35 + rng() * 0.35;
          const idx = Math.floor(forkT * (pts.length - 1));
          const forkPt = pts[idx];
          const tangent = Math.atan2(
            pts[Math.min(pts.length - 1, idx + 1)].y - pts[Math.max(0, idx - 1)].y,
            pts[Math.min(pts.length - 1, idx + 1)].x - pts[Math.max(0, idx - 1)].x
          );
          const branchDir = tangent + (rng() < 0.5 ? -1 : 1) * (0.5 + rng() * 0.55);
          const branchLen = length * (0.35 + rng() * 0.2);
          const bPts = buildVinePoints(rng, forkPt.x, forkPt.y, branchDir, branchLen, params.curviness, false);
          stems.push(
            decorateStem(
              rng,
              bPts,
              params,
              delay + stem.drawMs * forkT,
              branchLen,
              true,
              null,
              layerAtT(stem.segments, forkT),
              stems
            )
          );
        }
      };

      // 1 upward stem (first letter of every word guarantees a poppy on first stem!)
      addTopStem(40, letter.charInWord === 0);
      // 45% second upward stem
      if (rng() < 0.45) {
        addTopStem(170, false);
      }

      // 40% downward stem
      if (rng() < 0.4) {
        const bx = (rng() - 0.5) * w * 0.65;
        const by = -0.1 - rng() * 0.35;
        const dir = Math.PI * 0.5 + (rng() - 0.5) * 0.8;
        const length = 0.35 + rng() * 0.35;
        const pts = buildVinePoints(rng, bx, by, dir, length, params.curviness, rng() < 0.35);
        stems.push(decorateStem(rng, pts, params, 160, length, false, null, 1, stems));
      }

      // Bridge vine from this letter to the previous letter in the same word
      if (prevInWord && rng() < params.bridgeChance) {
        const p0 = { x: (rng() - 0.5) * w * 0.4, y: -0.05 - rng() * 0.55 };
        const dxPrev = -((w + prevInWord.widthUnit) * 0.5);
        const p3 = { x: dxPrev + (rng() - 0.5) * prevInWord.widthUnit * 0.35, y: -0.05 - rng() * 0.55 };
        const bulgeDir = rng() < 0.5 ? -1 : 1;
        const bulge = bulgeDir * (0.4 + rng() * 0.4);
        const p1 = { x: p0.x + (p3.x - p0.x) * 0.33, y: p0.y + bulge };
        const p2 = { x: p0.x + (p3.x - p0.x) * 0.66, y: p3.y + bulge };
        const rawPts: Pt[] = [];
        const maxT = rng() < 0.45 ? 0.7 + rng() * 0.2 : 1;
        for (let i = 0; i <= 32; i++) {
          const u = (i / 32) * maxT;
          const mu = 1 - u;
          rawPts.push({
            x: mu * mu * mu * p0.x + 3 * mu * mu * u * p1.x + 3 * mu * u * u * p2.x + u * u * u * p3.x,
            y: mu * mu * mu * p0.y + 3 * mu * mu * u * p1.y + 3 * mu * u * u * p2.y + u * u * u * p3.y,
          });
        }
        const tipRoll = rng();
        const forced: 'curl' | 'leaf' | 'poppy' = tipRoll < 0.5 ? 'curl' : tipRoll < 0.75 ? 'leaf' : 'poppy';
        stems.push(decorateStem(rng, rawPts, params, 90, 0.75, true, forced, 1, stems));
      }

      // First letter of word side curl pointing left
      if (letter.charInWord === 0) {
        const length = 0.45 + rng() * 0.3;
        const pts = buildVinePoints(
          rng,
          -0.3 * w,
          -0.25 - rng() * 0.25,
          Math.PI + (rng() - 0.5) * 0.6,
          length,
          params.curviness,
          true
        );
        stems.push(decorateStem(rng, pts, params, 120, length, true, 'curl', 1, stems));
      }

      // Hidden tendril curl on last letter of word
      const tendrilLen = 0.45 + rng() * 0.25;
      const tPts = buildVinePoints(
        rng,
        0.25 * w,
        -0.25 - rng() * 0.2,
        (rng() < 0.5 ? -1 : 1) * 0.35 + (rng() - 0.5) * 0.4,
        tendrilLen,
        params.curviness,
        true
      );
      letter.tendril = {
        id: nextId++,
        points: tPts,
        segments: [{ points: tPts, startT: 0, endT: 1, layer: 1 }],
        delay: 150,
        drawMs: 450,
        widthScale: 0.85,
        leaves: [],
        hairs: [],
        tip: null,
        isTendril: true,
      };

      letter.stems = stems;
    };

    const triggerCutBurst = (letter: LetterObj, nowMs: number) => {
      if (letter.isSpace || letter.cutTriggeredAt !== null) return;
      letter.cutTriggeredAt = nowMs;
      const rng = mulberry32((letter.wordSeed ^ 0x9e3779b9) >>> 0);
      const count = 2 + Math.floor(rng() * 2);
      for (let i = 0; i < count; i++) {
        const ang = -0.85 + (i / Math.max(1, count - 1)) * 0.9 + (rng() - 0.5) * 0.25;
        const length = 0.42 + rng() * 0.42;
        const pts = buildVinePoints(
          rng,
          letter.widthUnit * 0.25,
          -0.22 - rng() * 0.2,
          ang,
          length,
          letter.params.curviness,
          false
        );
        const forced: 'poppy' | 'pod' = i === 0 || rng() < 0.6 ? 'poppy' : 'pod';
        const stem = decorateStem(
          rng,
          pts,
          letter.params,
          nowMs - letter.bornAt,
          length,
          true,
          forced,
          1,
          letter.stems
        );
        stem.isCut = true;
        letter.stems.push(stem);
      }
    };

    const computeLayout = (snap = false) => {
      if (letters.length === 0) {
        targetSize = H * 0.24;
        targetCaretX = W * 0.5;
        targetCaretY = H * 0.5;
        if (snap) {
          currentSize = targetSize;
          caretX = targetCaretX;
          caretY = targetCaretY;
        }
        return;
      }

      const maxW = W < 640 ? W * 0.78 : W * 0.8;
      const S0 = H * 0.26;
      const totalUnit = letters.reduce((acc, l) => acc + l.widthUnit, 0);
      let S = Math.min(S0, maxW / Math.max(0.01, totalUnit));

      // Split into words for clean wrapping on narrow screens
      const hasSpace = letters.some((l) => l.isSpace);
      const lines: LetterObj[][] = [];

      if (hasSpace && (S < H * 0.12 || W < 640)) {
        const words: LetterObj[][] = [];
        let cur: LetterObj[] = [];
        for (const l of letters) {
          if (l.isSpace) {
            if (cur.length) words.push(cur);
            cur = [];
          } else {
            cur.push(l);
          }
        }
        if (cur.length) words.push(cur);

        let lo = H * 0.05;
        let hi = H * 0.21;
        for (let iter = 0; iter < 22; iter++) {
          const mid = (lo + hi) * 0.5;
          const testLines: LetterObj[][] = [[]];
          let lineW = 0;
          let fits = true;
          for (const word of words) {
            const ww = word.reduce((s, l) => s + l.widthUnit * mid, 0);
            const spW = testLines[testLines.length - 1].length > 0 ? measureUnitWidth(' ') * mid : 0;
            if (ww > maxW) {
              fits = false;
              break;
            }
            if (lineW + spW + ww > maxW && testLines[testLines.length - 1].length > 0) {
              testLines.push([...word]);
              lineW = ww;
            } else {
              if (spW > 0) lineW += spW;
              testLines[testLines.length - 1].push(...word);
              lineW += ww;
            }
          }
          if (fits && testLines.length * 1.95 * mid <= H * 0.78) {
            lo = mid;
          } else {
            hi = mid;
          }
        }
        S = lo;

        // Greedy wrap at chosen S
        let line: LetterObj[] = [];
        let lineW = 0;
        for (let wi = 0; wi < words.length; wi++) {
          const word = words[wi];
          const ww = word.reduce((s, l) => s + l.widthUnit * S, 0);
          const spW = line.length > 0 ? measureUnitWidth(' ') * S : 0;
          if (lineW + spW + ww > maxW && line.length > 0) {
            lines.push(line);
            line = [...word];
            lineW = ww;
          } else {
            if (spW > 0) {
              const spLetter = letters.find((l) => l.isSpace && l.wordIndex === words[wi - 1][0].wordIndex);
              if (spLetter) line.push(spLetter);
              lineW += spW;
            }
            line.push(...word);
            lineW += ww;
          }
        }
        if (line.length) lines.push(line);
      } else {
        lines.push([...letters]);
      }

      const lineHeight = S * 1.95;
      targetSize = S;
      let lastDrawn: LetterObj | null = null;

      lines.forEach((line, k) => {
        // Ignore trailing space for centering
        let end = line.length;
        while (end > 0 && line[end - 1].isSpace) end--;
        const used = line.slice(0, end);
        const totalLineW = used.reduce((s, l) => s + l.widthUnit * S, 0);
        let xCursor = W * 0.5 - totalLineW * 0.5;
        const baseY = H * 0.5 + (k - (lines.length - 1) * 0.5) * lineHeight + 0.33 * S;

        for (const l of line) {
          const lw = l.widthUnit * S;
          l.targetX = xCursor + lw * 0.5;
          l.targetY = baseY;
          if (snap) {
            l.x = l.targetX;
            l.y = l.targetY;
          }
          xCursor += lw;
          lastDrawn = l;
        }
      });

      if (lastDrawn) {
        const ld = lastDrawn as LetterObj;
        targetCaretX = ld.targetX + ld.widthUnit * S * 0.5 + 0.07 * S;
        targetCaretY = ld.targetY - 0.33 * S;
      }
      if (snap) {
        currentSize = targetSize;
        caretX = targetCaretX;
        caretY = targetCaretY;
      }
    };

    const addNextChar = (ch: string, nowMs: number) => {
      if (ch === ' ') {
        const prev = letters[letters.length - 1];
        if (prev && !prev.isSpace) {
          triggerCutBurst(prev, nowMs);
        }
        const wordIdx = prev ? prev.wordIndex : 0;
        const meta = getWordMeta(wordIdx);
        const sp: LetterObj = {
          char: ' ',
          index: letters.length,
          wordIndex: wordIdx,
          charInWord: 0,
          wordSeed: meta.seed,
          params: meta.params,
          bornAt: nowMs,
          isSpace: true,
          widthUnit: measureUnitWidth(' '),
          targetX: W * 0.5,
          targetY: H * 0.5,
          x: W * 0.5,
          y: H * 0.5,
          leanX: 0,
          leanY: 0,
          faceX: 0,
          faceY: 0,
          stems: [],
          tendril: null,
          cutTriggeredAt: null,
        };
        letters.push(sp);
        computeLayout(false);
        return;
      }

      const prev = letters[letters.length - 1] ?? null;
      const wordIndex = !prev ? 0 : prev.isSpace ? prev.wordIndex + 1 : prev.wordIndex;
      const prevInWord = prev && !prev.isSpace ? prev : null;
      const charInWord = prevInWord ? prevInWord.charInWord + 1 : 0;
      const meta = getWordMeta(wordIndex);

      const obj: LetterObj = {
        char: ch,
        index: letters.length,
        wordIndex,
        charInWord,
        wordSeed: meta.seed,
        params: meta.params,
        bornAt: nowMs,
        isSpace: false,
        widthUnit: measureUnitWidth(ch),
        targetX: W * 0.5,
        targetY: H * 0.5,
        x: W * 0.5 + 40,
        y: H * 0.5,
        leanX: 0,
        leanY: 0,
        faceX: 0,
        faceY: 0,
        stems: [],
        tendril: null,
        cutTriggeredAt: null,
      };
      generateGardenForLetter(obj, prevInWord);
      letters.push(obj);
      computeLayout(false);
      // Snap newly added letter near its destination so it glides softly instead of flying from center
      obj.x = obj.targetX + 22;
      obj.y = obj.targetY;
    };

    const spawnButterfly = (nowMs: number, clickX?: number, clickY?: number) => {
      if (butterflies.length >= 6) {
        butterflies[0].state = 'leave';
      }
      const fromLeft = clickX !== undefined ? clickX < W * 0.5 : Math.random() < 0.5;
      butterflies.push({
        id: nextId++,
        x: fromLeft ? -40 : W + 40,
        y: H * (0.2 + Math.random() * 0.55),
        vx: fromLeft ? 0.14 : -0.14,
        vy: 0,
        seed: Math.random() * 100,
        targetKey: null,
        state: 'fly',
        bornAt: nowMs,
        wanderingUntil: nowMs + 3500,
        wanderX: clickX ?? W * 0.5,
        wanderY: clickY ?? H * 0.42,
      });
    };

    const applyDeform = (
      pt: Pt,
      letter: LetterObj,
      S: number,
      nowMs: number
    ): Pt => {
      let wx = letter.x + pt.x * S;
      let wy = letter.y + pt.y * S;
      const h = Math.max(0, Math.min(2.5, -pt.y));

      // Birth sway for 2.5s
      const ageSec = (nowMs - letter.bornAt) / 1000;
      if (ageSec >= 0 && ageSec < 2.5) {
        const dirSign = letter.index % 2 === 0 ? 1 : -1;
        const env = Math.exp(-3.2 * ageSec);
        wx += dirSign * 0.07 * S * h * env * Math.sin(11 * ageSec);
        wy += 0.035 * S * h * env * Math.sin(11 * ageSec + 1.2);
      }

      // Cursor lean
      const bend = 0.5 * h * h + 0.5 * h;
      wx += letter.leanX * 0.1 * S * bend;
      wy += letter.leanY * 0.05 * S * bend;

      return { x: wx, y: wy };
    };

    const drawFeatheryLeaf = (
      origin: Pt,
      angle: number,
      lenPx: number,
      pal: Palette,
      boilX: number,
      boilY: number,
      boilRot: number
    ) => {
      if (lenPx < 2) return;
      ctx.save();
      ctx.translate(origin.x + boilX, origin.y + boilY);
      ctx.rotate(angle + boilRot);

      const n = 44;
      const left: Pt[] = [];
      const right: Pt[] = [];
      const bend = 0.08 * lenPx;

      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const cx = u * lenPx;
        const cy = Math.sin(u * Math.PI) * bend;

        const saw = (phase: number) => {
          const f = (phase * 5.5) % 1;
          return f < 0.7 ? f / 0.7 : (1 - f) / 0.3;
        };

        const hwL = 0.3 * lenPx * Math.sin(Math.PI * Math.pow(u, 0.8)) * (0.28 + 0.72 * saw(u));
        const hwR =
          0.3 * lenPx * Math.sin(Math.PI * Math.pow(u, 0.8)) * (0.28 + 0.72 * saw(u + 0.09));
        left.push({ x: cx, y: cy - hwL });
        right.push({ x: cx, y: cy + hwR });
      }

      const blade = [...left, ...right.reverse()];
      ctx.fillStyle = pal.stem;
      traceSmoothClosed(ctx, blade);
      ctx.fill();

      // Centre vein in bg colour
      ctx.strokeStyle = pal.bg;
      ctx.lineWidth = Math.max(0.7, 0.022 * lenPx);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lenPx * 0.05, Math.sin(0.05 * Math.PI) * bend);
      ctx.quadraticCurveTo(lenPx * 0.45, bend, lenPx * 0.85, Math.sin(0.85 * Math.PI) * bend);
      ctx.stroke();

      ctx.restore();
    };

    const drawSeedPod = (
      origin: Pt,
      angle: number,
      lenPx: number,
      pal: Palette,
      boilX: number,
      boilY: number,
      boilRot: number
    ) => {
      if (lenPx < 2) return;
      ctx.save();
      ctx.translate(origin.x + boilX, origin.y + boilY);
      ctx.rotate(angle + boilRot);

      ctx.fillStyle = pal.stem;
      ctx.beginPath();
      ctx.ellipse(lenPx * 0.55, 0, lenPx * 0.55, lenPx * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crown disc
      ctx.beginPath();
      ctx.ellipse(lenPx * 1.12, 0, lenPx * 0.1, lenPx * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();

      // 5 short crown rays
      ctx.strokeStyle = pal.stem;
      ctx.lineWidth = Math.max(0.9, 0.06 * lenPx);
      ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        const ry = i * 0.15 * lenPx;
        ctx.beginPath();
        ctx.moveTo(lenPx * 1.06, ry * 0.7);
        ctx.lineTo(lenPx * 1.24, ry * 1.15);
        ctx.stroke();
      }

      // 3 rib lines
      ctx.strokeStyle = pal.bg;
      ctx.lineWidth = Math.max(0.7, 0.045 * lenPx);
      for (let i = -1; i <= 1; i++) {
        const off = i * lenPx * 0.16;
        ctx.beginPath();
        ctx.moveTo(lenPx * 0.14, off * 0.5);
        ctx.quadraticCurveTo(lenPx * 0.55, off * 1.4, lenPx * 0.96, off * 0.5);
        ctx.stroke();
      }

      ctx.restore();
    };

    const drawPoppy = (
      center: Pt,
      R: number,
      rot: number,
      phase1: number,
      phase2: number,
      ageMs: number,
      pal: Palette,
      faceX: number,
      faceY: number,
      boilX: number,
      boilY: number,
      boilRot: number,
      alpha = 1
    ) => {
      if (R < 1.5 || ageMs < 0) return;

      const petals = [
        { cx: -0.42, cy: -0.24, rx: 0.6, ry: 0.56, r: -0.4, depth: 0 },
        { cx: 0.44, cy: -0.22, rx: 0.6, ry: 0.56, r: 0.4, depth: 0 },
        { cx: -0.38, cy: 0.24, rx: 0.6, ry: 0.5, r: 0.3, depth: 0.12 },
        { cx: 0.4, cy: 0.26, rx: 0.6, ry: 0.5, r: -0.3, depth: 0.12 },
      ];

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(center.x + boilX, center.y + boilY);

      const faceStr = Math.hypot(faceX, faceY);
      if (faceStr > 0.001) {
        const faceAng = Math.atan2(faceY, faceX);
        ctx.rotate(faceAng);
        ctx.scale(1 - 0.28 * faceStr, 1);
        ctx.rotate(-faceAng);
      }

      ctx.rotate(rot + boilRot + 0.22 * faceX);

      // Draw 4 crinkled petals with staggered spring opening
      petals.forEach((p, i) => {
        const ptSec = (ageMs - i * 85) / 1000;
        if (ptSec <= 0) return;
        const s = 1 - Math.exp(-8 * ptSec) * Math.cos(14 * ptSec);
        const openScale = Math.max(0.01, s);
        const openRot = (1 - Math.min(1, s)) * 0.5 * (i % 2 === 0 ? -1 : 1);

        ctx.save();
        ctx.translate(faceX * p.depth * R, faceY * p.depth * R);
        ctx.translate(0, 0.45 * R);
        ctx.rotate(openRot);
        ctx.scale(openScale, openScale);
        ctx.translate(0, -0.45 * R);

        ctx.translate(p.cx * R, p.cy * R);
        ctx.rotate(p.r);

        const pts: Pt[] = [];
        const segs = 34;
        for (let k = 0; k < segs; k++) {
          const theta = (k / segs) * Math.PI * 2;
          const crinkle =
            1 +
            0.045 * Math.sin(5 * theta + phase1 + i) +
            0.03 * Math.sin(9 * theta + phase2) +
            0.012 * Math.sin(15 * theta + 2 * i);
          pts.push({
            x: Math.cos(theta) * p.rx * R * crinkle,
            y: Math.sin(theta) * p.ry * R * crinkle,
          });
        }
        ctx.fillStyle = pal.flower;
        traceSmoothClosed(ctx, pts);
        ctx.fill();

        // Fine petal lines
        if (R >= 10 && s > 0.4) {
          const lineProg = Math.min(1, (s - 0.4) / 0.5);
          const distToCenter = Math.hypot(p.cx * R, p.cy * R);
          const baseAng = Math.atan2(-p.cy, -p.cx) + Math.PI;
          ctx.strokeStyle = pal.line;
          ctx.lineCap = 'round';
          [-0.32, 0.05, 0.36].forEach((off, li) => {
            const reach = distToCenter * 0.35 + (0.55 + (li === 1 ? 0.1 : 0)) * p.rx * R;
            const r0 = reach * 0.32;
            const r1 = r0 + (reach - r0) * lineProg;
            ctx.lineWidth = Math.max(0.7, 0.032 * R * (li === 1 ? 0.9 : 0.75));
            ctx.beginPath();
            ctx.moveTo(
              Math.cos(baseAng + off - p.r) * r0 - p.cx * R * 0.25,
              Math.sin(baseAng + off - p.r) * r0 - p.cy * R * 0.25
            );
            ctx.lineTo(
              Math.cos(baseAng + off - p.r) * r1 - p.cx * R * 0.1,
              Math.sin(baseAng + off - p.r) * r1 - p.cy * R * 0.1
            );
            ctx.stroke();
          });
        }

        ctx.restore();
      });

      // Centre disc & 11 stamen dots
      const coreAgeMs = ageMs - (3 * 85 + 80);
      if (coreAgeMs > 0) {
        const prog = easeOutCubic(coreAgeMs / 520);
        const corePts: Pt[] = [];
        const coreSegs = 22;
        for (let k = 0; k < coreSegs; k++) {
          const th = (k / coreSegs) * Math.PI * 2;
          const cr = 1 + 0.06 * Math.sin(7 * th + phase1);
          corePts.push({
            x: faceX * 0.3 * R + Math.cos(th) * 0.24 * R * prog * cr,
            y: faceY * 0.3 * R - 0.02 * R + Math.sin(th) * 0.24 * 0.86 * R * prog * cr,
          });
        }
        ctx.fillStyle = pal.core;
        traceSmoothClosed(ctx, corePts);
        ctx.fill();

        if (R >= 9) {
          ctx.fillStyle = pal.core;
          for (let i = 0; i < 11; i++) {
            const stProg = easeOutCubic((coreAgeMs - i * 28) / 220);
            if (stProg <= 0) continue;
            const ang = (i / 11) * Math.PI * 2 + phase2 * 0.2;
            const sx = faceX * 0.3 * R + Math.cos(ang) * 0.33 * R;
            const sy = faceY * 0.3 * R - 0.02 * R + Math.sin(ang) * 0.33 * 0.88 * R;
            ctx.beginPath();
            ctx.arc(sx, sy, 0.045 * R * stProg, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Seed cap disc
        ctx.fillStyle = pal.stem;
        ctx.beginPath();
        ctx.ellipse(
          faceX * 0.36 * R,
          faceY * 0.36 * R - 0.02 * R,
          0.085 * R * prog,
          0.075 * R * prog,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      ctx.restore();
    };

    const drawButterfly = (b: Butterfly, S: number, nowMs: number, pal: Palette) => {
      const s = Math.max(14, 0.15 * S);
      const t = (nowMs - b.bornAt) / 1000;
      let open = Math.abs(Math.cos(17 * t + b.seed));
      if (b.state === 'perch') {
        const burst = Math.sin(0.9 * t + b.seed) > 0.75;
        open = burst ? Math.abs(Math.cos(19 * t)) : 0.25 + 0.15 * Math.sin(2.4 * t + b.seed);
      }

      const tilt =
        b.state === 'perch'
          ? Math.sin(1.2 * t + b.seed) * 0.1
          : Math.max(-0.5, Math.min(0.5, b.vx * 2.2));
      const bob = b.state === 'perch' ? 0 : Math.sin(13 * t + b.seed) * 0.6;
      const sx = 0.12 + 0.88 * open;

      ctx.save();
      ctx.translate(b.x, b.y + bob);
      ctx.rotate(tilt);

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side * sx, 1);

        // Lower wing
        ctx.fillStyle = pal.type;
        ctx.beginPath();
        ctx.ellipse(0.46 * s, 0.28 * s, 0.36 * s, 0.3 * s, 0.5, 0, Math.PI * 2);
        ctx.fill();

        // Upper wing
        ctx.beginPath();
        ctx.ellipse(0.55 * s, -0.32 * s, 0.55 * s, 0.36 * s, -0.55, 0, Math.PI * 2);
        ctx.fill();

        if (open > 0.3) {
          // Flower tip spot
          ctx.fillStyle = pal.flower;
          ctx.beginPath();
          ctx.ellipse(0.76 * s, -0.45 * s, 0.14 * s, 0.09 * s, -0.55, 0, Math.PI * 2);
          ctx.fill();

          // Dark veins
          ctx.strokeStyle = pal.bg;
          ctx.lineWidth = Math.max(0.7, 0.035 * s);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0.16 * s, -0.1 * s);
          ctx.quadraticCurveTo(0.42 * s, -0.26 * s, 0.64 * s, -0.36 * s);
          ctx.moveTo(0.18 * s, 0.04 * s);
          ctx.quadraticCurveTo(0.4 * s, 0.06 * s, 0.58 * s, 0.14 * s);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Body
      ctx.fillStyle = pal.stem;
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.07 * s, 0.46 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      // Antennae
      ctx.strokeStyle = pal.stem;
      ctx.lineWidth = Math.max(0.8, 0.045 * s);
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, -0.42 * s);
        ctx.quadraticCurveTo(side * 0.22 * s, -0.78 * s, side * 0.34 * s, -0.88 * s);
        ctx.stroke();
      }

      ctx.restore();
    };

    // Scripted typing timeline for ZERO MERCY
    const charSchedule: Array<{ char: string; atMs: number }> = [];
    let cursorMs = TYPE_START_MS;
    for (let i = 0; i < INTRO_TEXT.length; i++) {
      const ch = INTRO_TEXT[i];
      charSchedule.push({ char: ch, atMs: cursorMs });
      cursorMs += ch === ' ' ? SPACE_PAUSE_MS + 90 : LETTER_INTERVAL_MS;
    }
    let scheduleIdx = 0;
    let finalCutDone = false;
    let autoButterflySpawned = false;

    const startTime = performance.now();
    let prevTime = startTime;
    let rafId = 0;
    let disposed = false;

    // Font load listener clears cache and snaps layout cleanly
    if (document.fonts && document.fonts.load) {
      document.fonts
        .load('600 100px "Playfair Display"')
        .then(() => {
          if (disposed) return;
          widthCache.clear();
          for (const l of letters) {
            l.widthUnit = measureUnitWidth(l.char);
          }
          computeLayout(true);
        })
        .catch(() => {});
    }

    const onResize = () => {
      resize();
      computeLayout(true);
    };
    window.addEventListener('resize', onResize);

    const onPointerMove = (e: PointerEvent) => {
      pointer = { x: e.clientX, y: e.clientY };
    };
    const onPointerLeave = () => {
      pointer = null;
    };
    const onPointerDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement)?.closest('button')) return;
      const nowMs = performance.now() - startTime;
      const dx = e.clientX - lastTapX;
      const dy = e.clientY - lastTapY;
      if (nowMs - lastTapTime < 340 && Math.hypot(dx, dy) < 40 && nowMs - lastPlantAt > 1800) {
        if (plantedPoppies.length >= 14) plantedPoppies.shift();
        plantedPoppies.push({
          id: nextId++,
          x: e.clientX,
          y: e.clientY,
          radius: 0.24 * currentSize,
          rot: (Math.random() - 0.5) * 1.0,
          phase1: Math.random() * Math.PI * 2,
          phase2: Math.random() * Math.PI * 2,
          bornAt: nowMs,
          lifeMs: 60000,
        });
        lastPlantAt = nowMs;
      } else {
        spawnButterfly(nowMs, e.clientX, e.clientY);
      }
      lastTapTime = nowMs;
      lastTapX = e.clientX;
      lastTapY = e.clientY;
    };

    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerleave', onPointerLeave);
    container.addEventListener('pointerdown', onPointerDown);

    const renderLayer = (
      layer: 0 | 1,
      S: number,
      nowMs: number,
      pal: Palette,
      boilFrame: number,
      poppyTargets: PoppyWorldTarget[]
    ) => {
      const boilAmp = Math.max(0.8, 0.01 * S);

      for (const letter of letters) {
        if (letter.isSpace) continue;
        const isLastInWord =
          letter.index === letters.length - 1 || letters[letter.index + 1]?.isSpace;
        const activeStems =
          isLastInWord && letter.tendril ? [...letter.stems, letter.tendril] : letter.stems;

        for (const stem of activeStems) {
          const elapsed = nowMs - letter.bornAt - stem.delay;
          if (elapsed <= 0) continue;
          let drawFrac = easeOutCubic(elapsed / stem.drawMs);

          // Recoil tendril after space cut
          if (stem.isTendril && letter.cutTriggeredAt !== null) {
            const cutElapsed = nowMs - letter.cutTriggeredAt;
            const recoil = Math.min(0.85, 20 / Math.max(1, 0.6 * S));
            drawFrac = Math.max(0.12, drawFrac - recoil * easeOutCubic(cutElapsed / 150));
          }

          const bx = (hash2(stem.id, boilFrame) - 0.5) * 2 * boilAmp;
          const by = (hash2(stem.id + 17, boilFrame) - 0.5) * 2 * boilAmp;

          // Stem segments on this layer
          ctx.strokeStyle = pal.stem;
          ctx.lineWidth = Math.max(1.2, 0.017 * S * stem.widthScale);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (const seg of stem.segments) {
            if (seg.layer !== layer) continue;
            if (drawFrac <= seg.startT) continue;
            const segLocalEnd = Math.min(1, (drawFrac - seg.startT) / Math.max(0.001, seg.endT - seg.startT));
            const sub = segLocalEnd >= 0.999 ? seg.points : slicePolyline(seg.points, 0, segLocalEnd);
            if (sub.length < 2) continue;
            const deformed = sub.map((p) => {
              const d = applyDeform(p, letter, S, nowMs);
              return { x: d.x + bx, y: d.y + by };
            });
            traceSmoothOpen(ctx, deformed);
            ctx.stroke();
          }

          // Fine hairs
          for (const h of stem.hairs) {
            if (h.layer !== layer || drawFrac < h.t) continue;
            const d = applyDeform(h.at, letter, S, nowMs);
            ctx.save();
            ctx.strokeStyle = pal.stem;
            ctx.lineWidth = Math.max(0.7, 0.012 * S);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(d.x + bx, d.y + by);
            ctx.lineTo(
              d.x + bx + Math.cos(h.angle) * 0.035 * S,
              d.y + by + Math.sin(h.angle) * 0.035 * S
            );
            ctx.stroke();
            ctx.restore();
          }

          // Leaves along stem
          for (const item of stem.leaves) {
            if (item.leaf.layer !== layer) continue;
            const leafSec = (nowMs - letter.bornAt - item.leaf.delay) / 1000;
            if (leafSec <= 0) continue;
            const spring = Math.max(0, 1 - Math.exp(-7 * leafSec) * Math.cos(15 * leafSec));
            const d = applyDeform(item.leaf.at, letter, S, nowMs);
            const lbx = (hash2(item.leaf.id, boilFrame) - 0.5) * 2 * boilAmp;
            const lby = (hash2(item.leaf.id + 31, boilFrame) - 0.5) * 2 * boilAmp;
            const lbr = (hash2(item.leaf.id + 53, boilFrame) - 0.5) * 0.07;
            drawFeatheryLeaf(d, item.leaf.angle, item.leaf.length * S * spring, pal, lbx, lby, lbr);
          }

          // Tip
          const tip = stem.tip;
          if (!tip || tip.layer !== layer) continue;
          const tipAgeMs = nowMs - letter.bornAt - tip.delay;
          if (tipAgeMs <= 0) continue;
          const d = applyDeform(tip.at, letter, S, nowMs);
          const tbx = (hash2(tip.id, boilFrame) - 0.5) * 2 * boilAmp;
          const tby = (hash2(tip.id + 23, boilFrame) - 0.5) * 2 * boilAmp;
          const tbr = (hash2(tip.id + 47, boilFrame) - 0.5) * 0.07;

          if (tip.kind === 'poppy') {
            const radPx = tip.radius * S;
            drawPoppy(
              d,
              radPx,
              tip.rot,
              tip.phase1,
              tip.phase2,
              tipAgeMs,
              pal,
              letter.faceX,
              letter.faceY,
              tbx,
              tby,
              tbr
            );
            poppyTargets.push({
              key: `p-${tip.id}`,
              wx: d.x,
              wy: d.y,
              radiusPx: radPx,
              bornAt: letter.bornAt,
              delay: tip.delay,
              letter,
              tip,
            });
          } else if (tip.kind === 'pod') {
            const pSec = tipAgeMs / 1000;
            const spring = Math.max(0, 1 - Math.exp(-7 * pSec) * Math.cos(15 * pSec));
            drawSeedPod(d, tip.angle, tip.length * S * spring, pal, tbx, tby, tbr);
          } else if (tip.kind === 'leaf') {
            const lSec = tipAgeMs / 1000;
            const spring = Math.max(0, 1 - Math.exp(-7 * lSec) * Math.cos(15 * lSec));
            drawFeatheryLeaf(d, tip.angle, tip.length * S * spring, pal, tbx, tby, tbr);
          }
        }
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      const nowMs = now - startTime;
      const dt = Math.min(64, Math.max(1, now - prevTime));
      prevTime = now;

      // Update progress bar
      const pct = Math.min(100, Math.round((nowMs / INTRO_DURATION_MS) * 100));
      setProgress(pct);

      // Scripted typing of "ZERO MERCY"
      while (scheduleIdx < charSchedule.length && nowMs >= charSchedule[scheduleIdx].atMs) {
        addNextChar(charSchedule[scheduleIdx].char, nowMs);
        scheduleIdx++;
      }

      // Final cut burst right after 'Y' completes
      if (!finalCutDone && scheduleIdx >= charSchedule.length && nowMs >= cursorMs + 200) {
        finalCutDone = true;
        const lastLetter = letters[letters.length - 1];
        if (lastLetter && !lastLetter.isSpace) {
          triggerCutBurst(lastLetter, nowMs);
        }
      }

      // Auto-spawn graceful white butterfly once poppies open
      if (!autoButterflySpawned && nowMs >= 1650) {
        autoButterflySpawned = true;
        spawnButterfly(nowMs);
      }

      // Ease layout & cursor lean
      const easeK = 1 - Math.exp(-dt / 80);
      currentSize += (targetSize - currentSize) * easeK;
      caretX += (targetCaretX - caretX) * easeK;
      caretY += (targetCaretY - caretY) * easeK;

      const reach = Math.max(260, 3.2 * currentSize);
      for (const l of letters) {
        l.x += (l.targetX - l.x) * easeK;
        l.y += (l.targetY - l.y) * easeK;

        if (pointer) {
          const anchorY = l.y - 0.6 * currentSize;
          const dx = pointer.x - l.x;
          const dy = pointer.y - anchorY;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.5 && dist < reach) {
            const s = smoothstep(1 - dist / reach);
            l.leanX += ((dx / dist) * s - l.leanX) * 0.07;
            l.leanY += ((dy / dist) * s - l.leanY) * 0.07;
          } else {
            l.leanX += (0 - l.leanX) * 0.07;
            l.leanY += (0 - l.leanY) * 0.07;
          }

          if (dist > 0.5 && dist < 300) {
            const fs = smoothstep(1 - dist / 300) * Math.min(1, dist / 40);
            l.faceX += ((dx / dist) * fs - l.faceX) * 0.09;
            l.faceY += ((dy / dist) * fs - l.faceY) * 0.09;
          } else {
            l.faceX += (0 - l.faceX) * 0.09;
            l.faceY += (0 - l.faceY) * 0.09;
          }
        } else {
          l.leanX += (0 - l.leanX) * 0.07;
          l.leanY += (0 - l.leanY) * 0.07;
          l.faceX += (0 - l.faceX) * 0.09;
          l.faceY += (0 - l.faceY) * 0.09;
        }
      }

      const pal = paletteRef.current;
      const boilFrame = Math.floor(nowMs / 120);
      const poppyTargets: PoppyWorldTarget[] = [];

      // 1. Background fill
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);

      // 2. Layer 0 stems/leaves/pods/poppies (behind letters)
      renderLayer(0, currentSize, nowMs, pal, boilFrame, poppyTargets);

      // 3. Letters (Playfair Display 600, centred, alphabetic baseline)
      ctx.fillStyle = pal.type;
      ctx.font = `600 ${currentSize}px "Playfair Display", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      for (const l of letters) {
        if (l.isSpace) continue;
        const lAge = (nowMs - l.bornAt) / 1000;
        const alpha = lAge < 0 ? 0 : Math.min(1, lAge / 0.18);
        ctx.globalAlpha = alpha;
        ctx.fillText(l.char, l.x, l.y);
      }
      ctx.globalAlpha = 1;

      // 4. Layer 1 stems/leaves/pods/poppies (in front of letters)
      renderLayer(1, currentSize, nowMs, pal, boilFrame, poppyTargets);

      // 5. Planted poppies (double-click)
      for (let i = plantedPoppies.length - 1; i >= 0; i--) {
        const pp = plantedPoppies[i];
        const age = nowMs - pp.bornAt;
        if (age > pp.lifeMs) {
          plantedPoppies.splice(i, 1);
          continue;
        }
        const fadeLeft = pp.lifeMs - age;
        const alpha = fadeLeft < 2200 ? Math.max(0, fadeLeft / 2200) : 1;
        const sinkY = fadeLeft < 2200 ? (1 - alpha) * 14 : 0;
        const boilAmp = Math.max(0.8, 0.01 * currentSize);
        drawPoppy(
          { x: pp.x, y: pp.y + sinkY },
          pp.radius,
          pp.rot,
          pp.phase1,
          pp.phase2,
          age,
          pal,
          0,
          0,
          (hash2(pp.id, boilFrame) - 0.5) * 2 * boilAmp,
          (hash2(pp.id + 19, boilFrame) - 0.5) * 2 * boilAmp,
          (hash2(pp.id + 41, boilFrame) - 0.5) * 0.07,
          alpha
        );
      }

      // 6. Butterflies
      const takenKeys = new Set(butterflies.filter((b) => b.targetKey).map((b) => b.targetKey!));
      for (let i = butterflies.length - 1; i >= 0; i--) {
        const b = butterflies[i];
        if (b.state === 'fly' && !b.targetKey) {
          let best: PoppyWorldTarget | null = null;
          let bestDist = Infinity;
          for (const pt of poppyTargets) {
            if (takenKeys.has(pt.key)) continue;
            if (nowMs - pt.bornAt - pt.delay < 500) continue;
            const d = Math.hypot(pt.wx - b.x, pt.wy - b.y);
            if (d < bestDist) {
              bestDist = d;
              best = pt;
            }
          }
          if (best) {
            b.targetKey = best.key;
            takenKeys.add(best.key);
          }
        }

        const target = b.targetKey ? poppyTargets.find((p) => p.key === b.targetKey) : null;
        if (b.state === 'perch') {
          if (!target) {
            b.state = 'leave';
          } else {
            b.x = target.wx;
            b.y = target.wy - 0.55 * target.radiusPx;
          }
        } else if (b.state === 'fly') {
          const tx = target ? target.wx : b.wanderX + Math.sin(nowMs * 0.002 + b.seed) * 60;
          const ty = target
            ? target.wy - 0.55 * target.radiusPx
            : b.wanderY + Math.cos(nowMs * 0.0017 + b.seed) * 40;
          const dx = tx - b.x;
          const dy = ty - b.y;
          const dist = Math.hypot(dx, dy);
          if (target && dist < 8) {
            b.state = 'perch';
            b.x = tx;
            b.y = ty;
            b.vx = 0;
            b.vy = 0;
          } else {
            const speed = Math.min(0.34, 0.06 + 0.0016 * dist);
            const tSec = (nowMs - b.bornAt) / 1000;
            const wobX = Math.sin(7 * tSec + b.seed) * 0.12;
            const wobY = Math.cos(4.3 * tSec + b.seed) * 0.1;
            const dvx = (dx / Math.max(1, dist)) * speed + wobX * 0.15;
            const dvy = (dy / Math.max(1, dist)) * speed + wobY * 0.15;
            const k = 1 - Math.pow(0.94, dt / 16);
            b.vx += (dvx - b.vx) * k;
            b.vy += (dvy - b.vy) * k;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
          }
          if (!target && nowMs > b.wanderingUntil) {
            b.state = 'leave';
          }
        } else {
          b.x += (b.vx >= 0 ? 0.25 : -0.25) * dt;
          b.y -= 0.16 * dt;
          if (b.x < -80 || b.x > W + 80 || b.y < -80) {
            butterflies.splice(i, 1);
            continue;
          }
        }

        drawButterfly(b, currentSize, nowMs, pal);
      }

      // 7. Caret (grows in over 600ms, blinks 530ms, solid while typing)
      const typingActive = scheduleIdx < charSchedule.length || nowMs < cursorMs + 500;
      const blinkOn = typingActive || Math.floor(nowMs / 530) % 2 === 0;
      if (blinkOn) {
        const caretGrow = easeOutCubic(nowMs / 600);
        const caretH = 0.8 * currentSize * caretGrow;
        const caretW = Math.max(2, 0.03 * currentSize);
        ctx.fillStyle = pal.type;
        ctx.fillRect(caretX - caretW * 0.5, caretY - caretH * 0.5, caretW, caretH);
      }

      if (nowMs >= INTRO_DURATION_MS && !doneRef.current) {
        finishIntro();
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerleave', onPointerLeave);
      container.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  const pal = PALETTES[paletteIdx];
  const light = isLightBg(pal.bg);
  const borderCol = light ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.22)';

  return (
    <div
      ref={containerRef}
      style={{
        backgroundColor: pal.bg,
        color: pal.type,
        fontFamily: '"DM Mono", ui-monospace, SFMono-Regular, monospace',
      }}
      className={`fixed inset-0 z-[100] cursor-text select-none overflow-hidden transition-opacity duration-400 ${
        exiting ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Top-left subtle wordmark */}
      <div
        className="pointer-events-none absolute top-[22px] left-[26px] text-[15px] leading-none tracking-[0.04em]"
        style={{ color: pal.type }}
      >
        zero mercy
      </div>

      {/* Top-right Enter / Skip pill */}
      <button
        type="button"
        onClick={finishIntro}
        style={{
          color: pal.bg,
          backgroundColor: pal.type,
          borderColor: borderCol,
        }}
        className="zm-no-water-btn absolute top-[16px] right-[18px] inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-[18px] py-[8px] text-[13px] tracking-[0.04em] transition-transform hover:scale-105"
      >
        <span>Enter</span>
        <span aria-hidden="true">→</span>
      </button>

      {/* Bottom bar matching Letterbloom layout */}
      <div
        className="pointer-events-none absolute right-[20px] bottom-[34px] left-[26px] flex flex-wrap items-center justify-between gap-4 text-[12px] tracking-[0.06em] sm:text-[13px]"
        style={{ color: pal.type }}
      >
        <div className="flex flex-wrap items-center gap-[22px] opacity-85 sm:gap-[31px]">
          <span>loading garden</span>
          <span className="hidden sm:inline">move cursor to lean</span>
          <span className="hidden md:inline">click for butterfly</span>
        </div>

        <div
          className="pointer-events-auto flex items-center gap-[6px] rounded-full border px-[6px] py-[4px]"
          style={{ borderColor: borderCol, backgroundColor: pal.bg }}
        >
          {PALETTES.map((p, idx) => {
            const active = idx === paletteIdx;
            return (
              <button
                key={p.name}
                type="button"
                aria-label={`Palette ${p.name}`}
                onClick={() => setPaletteIdx(idx)}
                style={{
                  backgroundColor: p.bg,
                  boxShadow: active
                    ? `0 0 0 1.5px ${pal.type}`
                    : p.bg === pal.bg
                    ? `0 0 0 1px ${borderCol}`
                    : 'none',
                  transform: active ? 'scale(1.1)' : 'scale(1)',
                }}
                className="zm-no-water-btn flex h-[22px] w-[22px] cursor-pointer items-center justify-center rounded-full transition-transform duration-150 hover:scale-115 sm:h-[24px] sm:w-[24px]"
              >
                <span
                  className="block rounded-full"
                  style={{
                    width: '46%',
                    height: '46%',
                    backgroundColor: p.flower,
                  }}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Subtle 2px progress hairline along bottom edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-0 left-0 h-[2px] opacity-30"
        style={{ backgroundColor: pal.type }}
      >
        <div
          className="h-full transition-[width] duration-75"
          style={{
            width: `${progress}%`,
            backgroundColor: pal.flower,
          }}
        />
      </div>
    </div>
  );
}
