import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface ThreeBackdropProps {
  theme: 'dark' | 'light';
}

// Pre-allocated helpers to keep zero GC allocations inside the render loop
const _dummy = new THREE.Object3D();
const _tint = new THREE.Color();

function createBeveledHexRingGeometry(
  outerR: number,
  innerR: number,
  depth: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const sides = 6;
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const hole = new THREE.Path();
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const x = Math.cos(a) * innerR;
    const y = Math.sin(a) * innerR;
    if (i === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

/**
 * Pure real-time 3D WebGL architectural motion backdrop (zero static AI images).
 * Features a precision dark obsidian-purple studio with infinite scrolling
 * perspective grid, triple counter-rotating brushed metallic gyro arches,
 * a faceted royal-amethyst core monolith, and drifting 3D diamond nodes.
 */
export function ThreeBackdrop({ theme }: ThreeBackdropProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
    renderer.toneMappingExposure = 1.2;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initialBg = themeRef.current === 'light' ? 0xf5f2fa : 0x05020b;
    scene.background = new THREE.Color(initialBg);
    scene.fog = new THREE.FogExp2(initialBg, 0.032);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 140);
    camera.position.set(0, 1.4, 12.2);
    camera.lookAt(0, 0.1, 0);

    // Clean architectural studio lighting
    const keyLight = new THREE.DirectionalLight(0xf3e8ff, 2.4);
    keyLight.position.set(6, 9, 8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x8b5cf6, 3.0);
    rimLight.position.set(-8, 3, -7);
    scene.add(rimLight);

    const goldAccent = new THREE.PointLight(0xe5c158, 1.8, 20, 2);
    goldAccent.position.set(-4.5, 2.2, 3.2);
    scene.add(goldAccent);

    const violetAccent = new THREE.PointLight(0xc026d3, 2.6, 20, 2);
    violetAccent.position.set(4.5, 1.0, 2.5);
    scene.add(violetAccent);

    const hemiLight = new THREE.HemisphereLight(0xd8b4fe, 0x06020e, 0.85);
    scene.add(hemiLight);

    // Precision architectural PBR materials
    const obsidianMat = new THREE.MeshPhysicalMaterial({
      color: 0x120826,
      metalness: 0.92,
      roughness: 0.2,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    });

    const brushedVioletMat = new THREE.MeshPhysicalMaterial({
      color: 0xa78bfa,
      metalness: 0.96,
      roughness: 0.16,
      clearcoat: 0.85,
    });

    const subtleGoldMat = new THREE.MeshPhysicalMaterial({
      color: 0xd4af57,
      metalness: 0.94,
      roughness: 0.22,
    });

    const edgeLineMat = new THREE.LineBasicMaterial({
      color: 0xc4b5fd,
      transparent: true,
      opacity: 0.34,
    });

    // Main 3D Architectural Gyroscope Portal Rig
    const portalRig = new THREE.Group();

    const coreGeo = new THREE.OctahedronGeometry(1.05, 0);
    const coreMesh = new THREE.Mesh(coreGeo, obsidianMat);
    portalRig.add(coreMesh);

    const coreEdgesGeo = new THREE.EdgesGeometry(coreGeo, 10);
    const coreEdges = new THREE.LineSegments(coreEdgesGeo, edgeLineMat);
    coreEdges.scale.setScalar(1.08);
    portalRig.add(coreEdges);

    const hexArchGeo = createBeveledHexRingGeometry(2.15, 1.88, 0.14);
    const hexArch = new THREE.Mesh(hexArchGeo, obsidianMat);
    hexArch.rotation.x = Math.PI * 0.44;
    portalRig.add(hexArch);

    const outerGyroGeo = new THREE.TorusGeometry(3.25, 0.032, 16, 100);
    const outerGyro = new THREE.Mesh(outerGyroGeo, brushedVioletMat);
    outerGyro.rotation.x = Math.PI * 0.36;
    portalRig.add(outerGyro);

    const midGyroGeo = new THREE.TorusGeometry(2.65, 0.022, 14, 88);
    const midGyro = new THREE.Mesh(midGyroGeo, subtleGoldMat);
    midGyro.rotation.y = Math.PI * 0.28;
    portalRig.add(midGyro);

    // Architectural distant tunnel arch rings for real 3D forward motion depth
    const tunnelArchGeo = new THREE.TorusGeometry(6.8, 0.026, 10, 96);
    const tunnelArches: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const arch = new THREE.Mesh(tunnelArchGeo, i % 2 === 0 ? obsidianMat : brushedVioletMat);
      arch.position.z = -5 - i * 6.5;
      arch.rotation.z = i * 0.24;
      scene.add(arch);
      tunnelArches.push(arch);
    }

    portalRig.position.set(3.4, 0.25, -1.8);
    scene.add(portalRig);

    // Endless moving perspective horizon floor grid
    const floorGrid = new THREE.GridHelper(90, 60, 0x7c3aed, 0x26104a);
    floorGrid.position.y = -4.2;
    const gridMaterials = Array.isArray(floorGrid.material)
      ? floorGrid.material
      : [floorGrid.material];
    gridMaterials.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.42;
      m.depthWrite = false;
    });
    scene.add(floorGrid);

    const ceilingGrid = new THREE.GridHelper(90, 42, 0x4c1d95, 0x180832);
    ceilingGrid.position.y = 7.8;
    const ceilMats = Array.isArray(ceilingGrid.material)
      ? ceilingGrid.material
      : [ceilingGrid.material];
    ceilMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.14;
      m.depthWrite = false;
    });
    scene.add(ceilingGrid);

    // Instanced subtle 3D precision diamond dust
    const shardCount = 96;
    const shardGeo = new THREE.OctahedronGeometry(0.068, 0);
    const shardMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.82,
      roughness: 0.2,
    });
    const shards = new THREE.InstancedMesh(shardGeo, shardMat, shardCount);
    const paletteHex = [0xa855f7, 0xc4b5fd, 0x6d28d9, 0xd4af57, 0xe9d5ff];

    const seeds: Array<{
      x: number;
      y: number;
      z: number;
      speed: number;
      phase: number;
      scale: number;
      rotSpeed: number;
    }> = [];

    for (let i = 0; i < shardCount; i++) {
      const sx = ((i * 73) % 100) / 100 - 0.5;
      const sy = ((i * 41) % 100) / 100 - 0.5;
      const sz = ((i * 29) % 100) / 100 - 0.5;
      const x = sx * 28;
      const y = sy * 13 + 0.6;
      const z = sz * 22 - 4;
      const scale = 0.45 + (((i * 19) % 100) / 100) * 0.95;
      const speed = 0.16 + (((i * 11) % 100) / 100) * 0.24;
      const rotSpeed = 0.2 + (((i * 7) % 100) / 100) * 0.45;
      seeds.push({ x, y, z, speed, phase: i * 0.618, scale, rotSpeed });

      _dummy.position.set(x, y, z);
      _dummy.scale.set(scale * 0.8, scale * 1.4, scale * 0.8);
      _dummy.rotation.set(i * 0.3, i * 0.7, 0);
      _dummy.updateMatrix();
      shards.setMatrixAt(i, _dummy.matrix);

      _tint.setHex(paletteHex[i % paletteHex.length]);
      shards.setColorAt(i, _tint);
    }
    shards.instanceMatrix.needsUpdate = true;
    if (shards.instanceColor) shards.instanceColor.needsUpdate = true;
    shards.frustumCulled = false;
    scene.add(shards);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let targetMouseX = 0;
    let targetMouseY = 0;
    let targetScroll = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;
    let smoothScroll = 0;

    const handlePointerMove = (e: PointerEvent) => {
      targetMouseX = (e.clientX / window.innerWidth) * 2 - 1;
      targetMouseY = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    const handleScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      targetScroll = THREE.MathUtils.clamp(window.scrollY / maxScroll, 0, 1);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const updateScene = (elapsed: number, delta: number) => {
      const isLight = themeRef.current === 'light';
      const bgHex = isLight ? 0xf5f2fa : 0x05020b;
      if (scene.background instanceof THREE.Color) scene.background.setHex(bgHex);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.setHex(bgHex);
        scene.fog.density = isLight ? 0.038 : 0.032;
      }
      gridMaterials.forEach((m) => {
        m.opacity = isLight ? 0.2 : 0.42;
      });
      ceilMats.forEach((m) => {
        m.opacity = isLight ? 0.06 : 0.14;
      });

      smoothMouseX = THREE.MathUtils.damp(smoothMouseX, targetMouseX, 3.0, delta || 0.016);
      smoothMouseY = THREE.MathUtils.damp(smoothMouseY, targetMouseY, 3.0, delta || 0.016);
      smoothScroll = THREE.MathUtils.damp(smoothScroll, targetScroll, 3.4, delta || 0.016);

      // Smooth 3D architectural camera drift
      camera.position.x = smoothMouseX * 1.25;
      camera.position.y = 1.4 + smoothMouseY * 0.65 - smoothScroll * 1.6;
      camera.position.z = 12.2 - smoothScroll * 2.0;
      camera.lookAt(smoothMouseX * 0.35, -smoothScroll * 0.65, -2.0);

      // Endless smooth perspective grid glide
      floorGrid.position.z = (elapsed * 1.2) % 1.5;
      ceilingGrid.position.z = (elapsed * 0.9) % 2.14;

      // Subtle motion on architectural tunnel arches
      for (let i = 0; i < tunnelArches.length; i++) {
        const a = tunnelArches[i];
        a.position.z += delta * 1.1;
        a.rotation.z += delta * (i % 2 === 0 ? 0.05 : -0.04);
        if (a.position.z > 6) a.position.z -= 39;
      }

      // Precision gyroscope monolith motion
      portalRig.position.x = 3.5 - smoothScroll * 4.5 + smoothMouseX * 0.35;
      portalRig.position.y = 0.25 - smoothScroll * 0.9 + Math.sin(elapsed * 0.6) * 0.16;

      coreMesh.rotation.y += delta * 0.24;
      coreMesh.rotation.x = Math.sin(elapsed * 0.38) * 0.2;
      coreEdges.rotation.copy(coreMesh.rotation);
      hexArch.rotation.z += delta * 0.16;
      outerGyro.rotation.z += delta * 0.14;
      midGyro.rotation.z -= delta * 0.2;
      midGyro.rotation.x = Math.sin(elapsed * 0.32) * 0.35;

      for (let i = 0; i < shardCount; i++) {
        const s = seeds[i];
        _dummy.position.set(
          s.x + Math.sin(elapsed * s.speed + s.phase) * 0.32,
          s.y + Math.cos(elapsed * s.speed * 0.8 + s.phase) * 0.44 - smoothScroll * 1.4,
          s.z
        );
        _dummy.scale.set(s.scale * 0.78, s.scale * 1.38, s.scale * 0.78);
        _dummy.rotation.set(elapsed * s.rotSpeed * 0.5 + s.phase, elapsed * s.rotSpeed + s.phase, 0);
        _dummy.updateMatrix();
        shards.setMatrixAt(i, _dummy.matrix);
      }
      shards.instanceMatrix.needsUpdate = true;
    };

    if (prefersReducedMotion) {
      updateScene(0, 0);
      renderer.render(scene, camera);
    } else {
      const tick = () => {
        if (disposed) return;
        const delta = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.getElapsedTime();
        updateScene(elapsed, delta);
        renderer.render(scene, camera);
        if (isSoftwareGl) {
          frameId = window.setTimeout(tick, 90);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };
      tick();
    }

    const handleResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('scroll', handleScroll);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      coreGeo.dispose();
      coreEdgesGeo.dispose();
      hexArchGeo.dispose();
      outerGyroGeo.dispose();
      midGyroGeo.dispose();
      tunnelArchGeo.dispose();
      shardGeo.dispose();
      obsidianMat.dispose();
      brushedVioletMat.dispose();
      subtleGoldMat.dispose();
      edgeLineMat.dispose();
      shardMat.dispose();
      gridMaterials.forEach((m) => m.dispose());
      ceilMats.forEach((m) => m.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <div ref={mountRef} className="h-full w-full" />
      <div
        className={`absolute inset-0 ${
          theme === 'light'
            ? 'bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(245,242,250,0.6)_100%)]'
            : 'bg-[radial-gradient(ellipse_at_center,transparent_36%,rgba(5,2,11,0.72)_100%)]'
        }`}
      />
    </div>
  );
}
