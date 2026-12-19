import { ArrowRight, CheckCircle2, Cpu, FastForward, Gamepad2, Layers, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { ExecutorEntry, RobloxGameEntry, ScriptEntry } from '../types';
import { ZmLogo } from './ZmLogo';

interface IntroStageProps {
  onComplete: () => void;
}

export function LoadingIntroStage({ onComplete }: IntroStageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [exiting, setExiting] = useState(false);
  const doneRef = useRef(false);

  const finishIntro = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setExiting(true);
    window.setTimeout(() => {
      onComplete();
    }, 340);
  };

  useEffect(() => {
    const duration = 4000;
    const start = performance.now();
    let rafId = 0;

    const updateBar = (now: number) => {
      const pct = Math.min(100, Math.round(((now - start) / duration) * 100));
      setProgress(pct);
      if (pct >= 100) {
        finishIntro();
        return;
      }
      rafId = requestAnimationFrame(updateBar);
    };
    rafId = requestAnimationFrame(updateBar);

    return () => cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05020a);
    scene.fog = new THREE.FogExp2(0x05020a, 0.048);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 80);
    camera.position.set(0, 0, 8.2);

    const key = new THREE.DirectionalLight(0xe9d5ff, 2.5);
    key.position.set(4, 5, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x9333ea, 3.2);
    rim.position.set(-5, -3, -4);
    scene.add(rim);
    const flash = new THREE.PointLight(0xd946ef, 3.5, 22, 2);
    flash.position.set(0, 0, 2);
    scene.add(flash);

    // Tunnel Energy Rings (dual-color purple / platinum violet)
    const ringGeo = new THREE.TorusGeometry(3.2, 0.045, 14, 72);
    const matA = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x7c3aed,
      emissiveIntensity: 1.3,
      metalness: 0.7,
      roughness: 0.2,
    });
    const matB = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0x9333ea,
      emissiveIntensity: 1.1,
      metalness: 0.85,
      roughness: 0.16,
    });
    const rings: THREE.Mesh[] = [];
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(ringGeo, i % 2 === 0 ? matA : matB);
      m.position.z = -i * 2.8;
      m.rotation.z = i * 0.35;
      scene.add(m);
      rings.push(m);
    }

    // Central 3D Metallic Crest Emblem
    const emblemGroup = new THREE.Group();
    const coreGeo = new THREE.OctahedronGeometry(0.95, 0);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a0b36,
      metalness: 0.92,
      roughness: 0.18,
      clearcoat: 1,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    const crownRingGeo = new THREE.TorusGeometry(1.42, 0.055, 16, 64);
    const crownRing = new THREE.Mesh(crownRingGeo, matB);
    emblemGroup.add(coreMesh, crownRing);
    scene.add(emblemGroup);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.getElapsedTime();

      for (const r of rings) {
        r.position.z += dt * 11;
        r.rotation.z += dt * 0.65;
        if (r.position.z > 6) r.position.z -= 28;
      }

      emblemGroup.rotation.y += dt * 1.4;
      crownRing.rotation.x = Math.sin(t * 2.2) * 0.5;
      flash.intensity = 2.6 + Math.sin(t * 6) * 1.1;

      renderer.render(scene, camera);
      if (isSoftwareGl) {
        frameId = window.setTimeout(tick, 90);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };
    tick();

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ringGeo.dispose();
      coreGeo.dispose();
      crownRingGeo.dispose();
      matA.dispose();
      matB.dispose();
      coreMat.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#05020A] text-white transition-all duration-300 ${
        exiting ? 'pointer-events-none -translate-y-4 opacity-0' : 'opacity-100'
      }`}
    >
      <div ref={mountRef} aria-hidden="true" className="absolute inset-0" />

      {/* Center Emblem Copy */}
      <div
        className={`relative z-10 flex flex-col items-center px-6 text-center transition-transform duration-300 ${
          exiting ? '-translate-y-12' : 'translate-y-0'
        }`}
      >
        <ZmLogo
          variant="brand"
          className="mb-3 h-20 w-20 drop-shadow-[0_0_32px_rgba(244,63,94,0.75)] sm:h-24 sm:w-24"
        />
        <p className="font-mono text-[11px] font-semibold tracking-[0.38em] text-purple-300 uppercase">
          3D Dark Portal Initializing
        </p>
        <h1 className="zm-shimmer-text mt-2 font-condensed text-6xl font-extrabold tracking-wider uppercase sm:text-8xl">
          ZERO MERCY
        </h1>
        <p className="font-editorial mt-2 text-lg italic text-purple-200/90 sm:text-xl">
          Explore the millions of scripts library here.
        </p>

        {/* 60fps Progress Bar */}
        <div className="mt-8 w-64 sm:w-80">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-purple-950/90">
            <div
              className="h-full rounded-full bg-gradient-to-r from-purple-600 via-fuchsia-400 to-purple-200 transition-all duration-75"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-purple-300/80">
            <span>LOADING VAULT</span>
            <span className="tabular-nums">{progress}%</span>
          </div>
        </div>
      </div>

      {/* Skip Intro Button */}
      <button
        type="button"
        onClick={finishIntro}
        className="absolute top-5 right-5 z-20 inline-flex h-9 items-center gap-1.5 rounded-xl border border-purple-400/50 bg-[#120826]/90 px-4 text-xs font-semibold text-purple-100 transition-colors hover:border-purple-300 hover:bg-purple-700 cursor-pointer"
      >
        <span>Skip Intro</span>
        <FastForward className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

interface RevealStageProps {
  games: RobloxGameEntry[];
  trendingScripts: ScriptEntry[];
  executors: ExecutorEntry[];
  onEnterPortal: () => void;
}

const PILLARS = [
  {
    num: '01',
    title: 'MILLIONS OF SCRIPTS INDEXED',
    body: 'Instant live discovery across universal hubs, combat suites, farming modules, and top experiences.',
    icon: Layers,
  },
  {
    num: '02',
    title: '40 SCRIPTS PER PAGE',
    body: 'High-density two-per-row compact cards with original thumbnails, loadstrings, and direct page jumping.',
    icon: Zap,
  },
  {
    num: '03',
    title: 'VERIFIED EXECUTORS DIRECTORY',
    body: 'Full-screen profiles with Official & Original download links, UNC/sUNC scores, and honest status badges.',
    icon: ShieldCheck,
  },
  {
    num: '04',
    title: 'REAL-TIME SSE VAULT SYNC',
    body: 'Live background synchronization pushes new scripts, updates, and announcements with zero reloads.',
    icon: Cpu,
  },
  {
    num: '05',
    title: 'BUILT-IN AI WORKSPACE',
    body: 'Full-screen streaming AI assistant for Luau explanations, debugging, math/code help, vision, and voice.',
    icon: Sparkles,
  },
];

export function ScrollRevealStage({
  games,
  trendingScripts,
  executors,
  onEnterPortal,
}: RevealStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressRef = useRef(0);
  const [scrollPct, setScrollPct] = useState(0);
  const enteredRef = useRef(false);

  const triggerEnter = () => {
    if (enteredRef.current) return;
    enteredRef.current = true;
    onEnterPortal();
  };

  useEffect(() => {
    const handleScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      progressRef.current = ratio;
      setScrollPct(Math.round(ratio * 100));
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Scroll-scrubbed hyperspace tunnel canvas (responsive, zero 404 video assets)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      const p = progressRef.current;
      const cx = w / 2;
      const cy = h / 2;

      ctx.fillStyle = '#06030D';
      ctx.fillRect(0, 0, w, h);

      // Radial purple aura
      const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(w, h) * 0.65);
      grad.addColorStop(0, `rgba(168, 85, 247, ${0.32 - p * 0.12})`);
      grad.addColorStop(0.5, 'rgba(88, 28, 135, 0.18)');
      grad.addColorStop(1, 'rgba(6, 3, 13, 1)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Scroll-scrubbed geometric tunnel rings
      const ringCount = 16;
      for (let i = 0; i < ringCount; i++) {
        const depth = ((i / ringCount) + p * 3.5) % 1;
        const radius = depth * depth * Math.max(w, h) * 0.85;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(depth * 0.8 + p * 2.1 + i * 0.12);
        ctx.strokeStyle = i % 2 === 0 ? `rgba(192, 132, 252, ${depth * 0.55})` : `rgba(124, 58, 237, ${depth * 0.45})`;
        ctx.lineWidth = 1.2 + depth * 2;
        ctx.beginPath();
        const sides = 6;
        for (let s = 0; s <= sides; s++) {
          const a = (s / sides) * Math.PI * 2;
          const x = Math.cos(a) * radius;
          const y = Math.sin(a) * radius;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="relative bg-[#06030D] text-white">
      {/* Fixed top skip bar */}
      <div className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between bg-[#06030D]/80 px-4 sm:px-8">
        <span className="font-display text-sm font-bold tracking-widest text-purple-100 uppercase">
          ZERO MERCY
        </span>
        <div className="flex items-center gap-3">
          <span className="hidden font-mono text-[11px] text-purple-300/80 sm:inline tabular-nums">
            SCROLL {scrollPct}%
          </span>
          <button
            type="button"
            onClick={triggerEnter}
            className="zm-bevel-btn inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-700 to-violet-600 px-4 text-xs font-bold text-white cursor-pointer"
          >
            <span>Enter Website</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Sticky Scroll-Scrubbed Canvas Background */}
      <div className="sticky top-0 z-0 h-screen w-full overflow-hidden">
        <canvas ref={canvasRef} className="h-full w-full" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#06030D]/40 via-transparent to-[#06030D]/90" />
      </div>

      {/* Foreground Scrolling Narrative */}
      <div className="relative z-10 -mt-[100vh]">
        {/* Hero Statement */}
        <section className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
          <p className="font-mono text-xs font-semibold tracking-[0.34em] text-purple-300 uppercase">
            Stage 02 · Motion Reveal
          </p>
          <h1 className="font-motion zm-3d-text mt-3 max-w-4xl text-5xl font-extrabold tracking-tight uppercase sm:text-7xl lg:text-8xl">
            ZERO MERCY SCRIPTS
          </h1>
          <p className="font-editorial mt-4 max-w-2xl text-xl italic text-purple-100/90 sm:text-2xl">
            Explore the millions of scripts library here — precision indexed, verified, and forged in 3D luxury.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={triggerEnter}
              className="zm-bevel-btn inline-flex h-12 items-center gap-2 rounded-2xl bg-gradient-to-r from-purple-700 via-violet-600 to-fuchsia-600 px-7 text-sm font-bold tracking-wide text-white cursor-pointer"
            >
              <span>Enter Main Portal</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-10 font-mono text-[11px] tracking-widest text-purple-300/75 uppercase">
            ↓ Scroll to explore core pillars ↓
          </p>
        </section>

        {/* 5 Mirrored Feature Blocks Along Center Axis */}
        <section className="relative mx-auto max-w-5xl space-y-20 px-6 py-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 left-1/2 hidden w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-purple-400/50 to-transparent md:block"
          />
          {PILLARS.map((item, idx) => {
            const Icon = item.icon;
            const left = idx % 2 === 0;
            return (
              <div
                key={item.num}
                className={`relative flex flex-col md:flex-row ${left ? 'md:justify-start' : 'md:justify-end'}`}
              >
                <div className="zm-3d-elevate w-full rounded-3xl border border-purple-400/35 bg-[#120A22]/90 p-6 sm:p-8 md:w-[46%]">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold tracking-widest text-purple-300">
                      PILLAR {item.num}
                    </span>
                    <Icon className="h-5 w-5 text-fuchsia-300" />
                  </div>
                  <h2 className="font-motion mt-3 text-2xl font-extrabold tracking-wide text-white uppercase sm:text-3xl">
                    {item.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-purple-100/80">
                    {item.body}
                  </p>
                </div>
              </div>
            );
          })}
        </section>

        {/* Smooth Gradient Transition into Clean Light-Toned Top 10 Summary */}
        <section className="bg-gradient-to-b from-[#06030D] via-[#EDE7F6] to-[#F6F3FB] px-4 pt-28 pb-20 text-zinc-900 sm:px-8">
          <div className="mx-auto max-w-6xl">
            <div className="text-center">
              <p className="font-mono text-xs font-semibold tracking-[0.28em] text-purple-700 uppercase">
                Live Rankings Snapshot
              </p>
              <h2 className="font-condensed mt-2 text-4xl font-extrabold tracking-wide text-purple-950 uppercase sm:text-6xl">
                Top 10 Across ZERO MERCY
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Top 10 Games */}
              <div className="rounded-3xl border border-purple-200 bg-white p-6 shadow-lg">
                <div className="flex items-center gap-2 text-purple-800">
                  <Gamepad2 className="h-5 w-5" />
                  <h3 className="font-condensed text-2xl font-bold uppercase">Top 10 Games</h3>
                </div>
                <ol className="mt-4 space-y-2 text-xs font-medium text-zinc-700">
                  {games.slice(0, 10).map((g, i) => (
                    <li key={g.id} className="flex items-center justify-between gap-2">
                      <span className="truncate">
                        <span className="mr-2 font-mono font-bold text-purple-600">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        {g.name}
                      </span>
                      <span className="shrink-0 text-[10px] text-zinc-500">{g.genre.split('·')[0]}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Top 10 Trending Scripts */}
              <div className="rounded-3xl border border-purple-200 bg-white p-6 shadow-lg">
                <div className="flex items-center gap-2 text-purple-800">
                  <Layers className="h-5 w-5" />
                  <h3 className="font-condensed text-2xl font-bold uppercase">Top 10 Scripts</h3>
                </div>
                <ol className="mt-4 space-y-2 text-xs font-medium text-zinc-700">
                  {trendingScripts.slice(0, 10).map((s, i) => (
                    <li key={s.id} className="flex items-center justify-between gap-2">
                      <span className="truncate">
                        <span className="mr-2 font-mono font-bold text-purple-600">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        {s.title}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-zinc-500">
                        {s.views.toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Top Verified Executors */}
              <div className="rounded-3xl border border-purple-200 bg-white p-6 shadow-lg">
                <div className="flex items-center gap-2 text-purple-800">
                  <CheckCircle2 className="h-5 w-5" />
                  <h3 className="font-condensed text-2xl font-bold uppercase">Verified Executors</h3>
                </div>
                <ol className="mt-4 space-y-2 text-xs font-medium text-zinc-700">
                  {executors.slice(0, 10).map((e, i) => (
                    <li key={e.id} className="flex items-center justify-between gap-2">
                      <span className="truncate">
                        <span className="mr-2 font-mono font-bold text-purple-600">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        {e.name} <span className="font-mono text-[10px] text-zinc-400">{e.latestVersion}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] font-bold text-purple-700">
                        {e.uncRating}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            <div className="mt-12 text-center">
              <button
                type="button"
                onClick={triggerEnter}
                className="zm-bevel-btn inline-flex h-13 items-center gap-2.5 rounded-2xl bg-gradient-to-r from-purple-700 to-violet-600 px-8 text-sm font-bold tracking-wide text-white cursor-pointer"
              >
                <span>Enter ZERO MERCY Portal</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
