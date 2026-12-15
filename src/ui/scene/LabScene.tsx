import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BENCH } from '../../application/layout';
import { useLab } from '../../application/store';
import { Bench } from './Bench';
import { Burner } from './Burner';
import { AdaptiveQuality, Controls } from './Controls';
import { vesselBase } from './positions';
import { ReagentBottles } from './ReagentBottles';
import { Room } from './Room';
import { Vessels } from './Vessels';

type Vec = [number, number, number];
const PRESETS: Record<'bench' | 'overview' | 'shelf', { pos: Vec; target: Vec }> = {
  bench: { pos: [0.0, 1.72, 1.5], target: [0.0, 0.9, -0.02] },
  overview: { pos: [1.6, 2.15, 3.6], target: [-0.4, 1.1, -0.6] },
  shelf: { pos: [0.0, 1.3, 0.62], target: [0.0, 1.0, -0.3] },
};

function CameraRig() {
  const preset = useLab((s) => s.cameraPreset);
  const nonce = useLab((s) => s.cameraNonce);
  const { camera, controls } = useThree();
  const animating = useRef(true);
  const pos = useRef(new THREE.Vector3(...PRESETS.bench.pos));
  const tgt = useRef(new THREE.Vector3(...PRESETS.bench.target));
  useEffect(() => {
    if (preset === 'focus') {
      const s = useLab.getState();
      const sel = s.selection;
      const v = sel.kind === 'vessel' ? s.vessels.find((x) => x.id === sel.id) : undefined;
      const [x, y, z] = v ? vesselBase(v.slotId, v.kind) : [0, BENCH.topY, 0.1];
      tgt.current.set(x, y + 0.07, z);
      pos.current.set(x + 0.05, y + 0.22, z + 0.42);
    } else {
      pos.current.set(...PRESETS[preset].pos);
      tgt.current.set(...PRESETS[preset].target);
    }
    animating.current = true;
  }, [preset, nonce]);
  useFrame(() => {
    if (!animating.current) return;
    const c = controls as unknown as { target: THREE.Vector3; update(): void } | null;
    camera.position.lerp(pos.current, 0.09);
    if (c) c.target.lerp(tgt.current, 0.09);
    if (camera.position.distanceTo(pos.current) < 0.003) animating.current = false;
  });
  return null;
}

/** Atrof-muhit yoritilishi (aks etishlar) — protsedural, fayl yuklamaydi. */
function Environment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.7;
    return () => { env.dispose(); pmrem.dispose(); scene.environment = null; };
  }, [gl, scene]);
  return null;
}

function Lights() {
  const quality = useLab((s) => s.quality);
  const { gl } = useThree();
  const sun = useRef<THREE.DirectionalLight>(null);
  useEffect(() => {
    gl.shadowMap.enabled = quality === 'high';
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.shadowMap.needsUpdate = true;
  }, [gl, quality]);
  useEffect(() => {
    const l = sun.current;
    if (!l) return;
    l.target.position.set(0, BENCH.topY, 0);
    l.target.updateMatrixWorld();
  }, []);
  return (
    <>
      <hemisphereLight args={['#f4f8ff', '#8f8a80', 0.4]} />
      {/* deraza tomondan kunduzgi yorug'lik — soyalar */}
      <directionalLight
        ref={sun}
        position={[-2.2, 3.2, 1.6]}
        intensity={2.4}
        color="#fff4e2"
        castShadow={quality === 'high'}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-1.4}
        shadow-camera-right={1.4}
        shadow-camera-top={0.8}
        shadow-camera-bottom={-0.8}
        shadow-camera-near={1}
        shadow-camera-far={7}
      />
      {/* shiftdagi LED panellar */}
      <pointLight position={[0, 2.9, -0.6]} intensity={2.2} distance={6} decay={1.4} color="#ffffff" />
      <pointLight position={[0, 2.9, 1.8]} intensity={1.6} distance={6} decay={1.4} color="#ffffff" />
      <pointLight position={[-2.4, 2.9, -0.6]} intensity={1.2} distance={5} decay={1.4} />
      <pointLight position={[2.4, 2.9, -0.6]} intensity={1.2} distance={5} decay={1.4} />
    </>
  );
}

/** Simulyatsiya vaqti: 5 Hz — React holati har kadr yangilanmaydi (past quvvatli doskalar uchun). */
function Ticker() {
  const step = useLab((s) => s.step);
  const acc = useRef(0);
  useFrame((_, dt) => {
    acc.current += Math.min(dt, 0.1);
    if (acc.current >= 0.2) {
      step(acc.current);
      acc.current = 0;
    }
  });
  return null;
}

export default function LabScene() {
  const clear = useLab((s) => s.clearSelection);
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      gl={{ antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false }}
      camera={{ position: PRESETS.bench.pos, fov: 40, near: 0.02, far: 40 }}
      onPointerMissed={() => clear()}
      onCreated={({ gl, camera }) => {
        // faqat ishlab chiqish rejimida: avtomatik testlar va nosozliklarni tuzatish uchun
        if (import.meta.env.DEV) (window as unknown as { __cam: unknown }).__cam = camera;
        gl.setClearColor('#e9edf0');
        // Neutral: ranglar va kontrast ACES'dagidek "xiralashmaydi"
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.toneMappingExposure = 1.0;
      }}
    >
      <AdaptiveQuality />
      <Environment />
      <Lights />
      <Room />
      <Bench />
      <ReagentBottles />
      <Burner />
      <Vessels />
      <Controls />
      <CameraRig />
      <Ticker />
    </Canvas>
  );
}
