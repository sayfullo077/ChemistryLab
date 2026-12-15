import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { BENCH } from '../../application/layout';
import { describeVessel, type Vessel } from '../../application/labSession';
import { catalog, useLab } from '../../application/store';
import { fillHeight, glassGeometry, innerRadius, liquidGeometry, mouthRadius, VESSEL_HEIGHT } from './geometry';
import { mats } from './materials';
import { graduationTexture } from './textures';
import { BlobShadow } from './BlobShadow';
import { dragState, vesselBase } from './positions';

const GRANULE_IDS = new Set(['zn', 'mg', 'fe', 'caco3']);
const GRANULE_LOOK: Record<string, { color: string; metal: number; rough: number }> = {
  zn: { color: '#a3abb3', metal: 0.7, rough: 0.35 },
  mg: { color: '#c9cdd1', metal: 0.75, rough: 0.3 },
  fe: { color: '#6b7075', metal: 0.6, rough: 0.5 },
  caco3: { color: '#f1f0ea', metal: 0, rough: 0.95 },
};

const PARTICLES = 90;
const BUBBLES = 18;
const TAP_PX = 8;
const glassCache = new Map<string, THREE.LatheGeometry>();
const particleGeo = new THREE.IcosahedronGeometry(0.0014, 0);
const bubbleGeo = new THREE.SphereGeometry(0.0018, 6, 4);
const bubbleMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 });
const steamGeo = new THREE.SphereGeometry(0.012, 6, 4);
const dummy = new THREE.Object3D();

function rand(seed: number) {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function VesselMesh({ id }: { id: string }) {
  const vessel = useLab((s) => s.vessels.find((v) => v.id === id)) as Vessel;
  const selection = useLab((s) => s.selection);
  const shake = useLab((s) => s.shakeKey[id] ?? 0);
  const tapVessel = useLab((s) => s.tapVessel);
  const setDragging = useLab((s) => s.setDragging);
  const dropVessel = useLab((s) => s.dropVessel);
  const { camera, gl, controls } = useThree();

  const group = useRef<THREE.Group>(null);
  const liquid = useRef<THREE.Mesh>(null);
  const particles = useRef<THREE.InstancedMesh>(null);
  const bubbles = useRef<THREE.InstancedMesh>(null);
  const steam = useRef<THREE.Group>(null);
  const sediment = useRef<THREE.Mesh>(null);
  const shown = useRef({ vol: 0, builtH: -1, shakeStart: -10, settleStart: 0, lastSolidKey: '' });

  const view = useMemo(() => describeVessel(vessel, catalog.substances), [vessel]);
  const glass = useMemo(() => {
    let g = glassCache.get(vessel.kind);
    if (!g) { g = glassGeometry(vessel.kind); glassCache.set(vessel.kind, g); }
    return g;
  }, [vessel.kind]);
  const liquidMat = useMemo(() => new THREE.MeshPhysicalMaterial({ transparent: true, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false, envMapIntensity: 1.2 }), []);
  const m = mats();
  const particleMat = useMemo(() => new THREE.MeshLambertMaterial({ color: '#fff' }), []);
  useEffect(() => () => { liquidMat.dispose(); particleMat.dispose(); liquid.current?.geometry.dispose(); }, [liquidMat, particleMat]);

  useEffect(() => { shown.current.shakeStart = performance.now(); }, [shake]);

  // Granula/bo'lak ko'rinishidagi qattiq reaktivlar (cho'kma emas)
  const granules = view.solids.filter((s) => GRANULE_IDS.has(s.id));
  const precip = view.solids.filter((s) => !GRANULE_IDS.has(s.id)).sort((a, b) => b.mmol - a.mmol)[0];
  const precipCount = precip ? Math.min(PARTICLES, Math.max(14, Math.round(precip.mmol * 40))) : 0;
  // cho'kma qatlami: miqdorga bog'liq (ko'rgazmali, idish shakliga mos chegaralangan)
  const sedimentH = precip ? Math.min(VESSEL_HEIGHT[vessel.kind] * 0.18, 0.003 + Math.sqrt(precip.mmol) * (vessel.kind === 'testTube' ? 0.006 : 0.003)) : 0;
  const H = VESSEL_HEIGHT[vessel.kind];
  const isSelected = selection.kind === 'vessel' && selection.id === id;
  const isTarget = selection.kind === 'reagent' || (selection.kind === 'vessel' && selection.pourMode && selection.id !== id);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const st = shown.current;
    const now = performance.now();
    const state = useLab.getState();

    // joylashuv: sudralayotgan bo'lsa — barmoq ostida, aks holda o'z joyiga silliq qaytadi
    const [bx, by, bz] = vesselBase(vessel.slotId, vessel.kind);
    if (state.draggingId === id && dragState.moved) {
      g.position.set(dragState.x, BENCH.topY + 0.06, dragState.z);
    } else {
      g.position.x += (bx - g.position.x) * 0.3;
      g.position.y += (by - g.position.y) * 0.3;
      g.position.z += (bz - g.position.z) * 0.3;
    }
    // idishdan idishga quyish animatsiyasi
    const anim = state.pourAnim;
    let tilt = 0;
    if (anim && anim.fromVesselId === id) {
      const t = (now - anim.startedAt) / 1400;
      const to = state.vessels.find((v) => v.id === anim.toVesselId);
      if (t < 1 && to) {
        const [tx, ty, tz] = vesselBase(to.slotId, to.kind);
        const up = Math.sin(t * Math.PI);
        g.position.set(bx + (tx + 0.05 - bx) * up, by + (ty + VESSEL_HEIGHT[to.kind] + 0.05 - by) * up, bz + (tz - bz) * up);
        tilt = up * 1.7;
      }
    }
    const shakeT = (now - st.shakeStart) / 800;
    const wobble = shakeT < 1 ? Math.sin(shakeT * 30) * 0.12 * (1 - shakeT) : 0;
    g.rotation.z = tilt + wobble;

    // suyuqlik sathi — silliq o'zgaradi
    st.vol += (vessel.volumeMl - st.vol) * Math.min(1, dt * 4);
    const h = fillHeight(vessel.kind, st.vol);
    if (liquid.current && Math.abs(h - st.builtH) > 0.0008) {
      const geo = liquidGeometry(vessel.kind, h);
      liquid.current.geometry.dispose();
      if (geo) liquid.current.geometry = geo;
      liquid.current.visible = !!geo;
      st.builtH = h;
    }

    // cho'kma zarralari: avval loyqa, so'ng tubiga cho'kadi
    const pm = particles.current;
    if (pm && precip) {
      const key = `${precip.id}:${precipCount}`;
      if (key !== st.lastSolidKey) { st.lastSolidKey = key; st.settleStart = now; }
      const settle = Math.min(1, (now - st.settleStart) / 3500);
      const ease = 1 - Math.pow(1 - settle, 3);
      for (let i = 0; i < precipCount; i++) {
        const a = rand(i + 1) * Math.PI * 2;
        const rr = Math.sqrt(rand(i + 7));
        const yHigh = 0.004 + rand(i + 3) * Math.max(0.004, h - 0.006);
        const yLow = sedimentH * 0.9 + 0.001 + rand(i + 5) * Math.min(0.006, h * 0.2);
        const y = yHigh + (yLow - yHigh) * ease;
        const r = innerRadius(vessel.kind, y) * rr * 0.9;
        dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        dummy.rotation.set(i, i * 2, 0);
        dummy.scale.setScalar((vessel.kind === 'testTube' ? 0.9 : 1.4) * (0.6 + rand(i + 23) * 0.8));
        dummy.updateMatrix();
        pm.setMatrixAt(i, dummy.matrix);
      }
      pm.count = precipCount;
      if (sediment.current) {
        sediment.current.scale.y = Math.max(0.05, ease);
        sediment.current.position.y = (sedimentH * Math.max(0.05, ease)) / 2 + 0.0015;
      }
      pm.instanceMatrix.needsUpdate = true;
    }

    // gaz pufakchalari
    const bm = bubbles.current;
    if (bm) {
      const active = state.time < vessel.bubblesUntil || (vessel.tempC >= 99 && vessel.volumeMl > 0);
      bm.visible = active && h > 0.005;
      if (bm.visible) {
        const tt = now / 1000;
        for (let i = 0; i < BUBBLES; i++) {
          const speed = 0.02 + rand(i + 11) * 0.03;
          const y = ((tt * speed + rand(i + 13) * h) % Math.max(0.005, h - 0.002)) + 0.002;
          const a = rand(i + 17) * Math.PI * 2 + tt * 0.5;
          const r = innerRadius(vessel.kind, y) * rand(i + 19) * 0.8;
          dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(vessel.kind === 'testTube' ? 1 : 1.8);
          dummy.updateMatrix();
          bm.setMatrixAt(i, dummy.matrix);
        }
        bm.instanceMatrix.needsUpdate = true;
      }
    }
    // bug'
    if (steam.current) {
      const on = vessel.tempC > 85 && vessel.volumeMl > 0;
      steam.current.visible = on;
      if (on) {
        const tt = now / 1000;
        steam.current.children.forEach((c, i) => {
          const p = (tt * 0.35 + i / 4) % 1;
          c.position.set(Math.sin(tt + i) * 0.01, H + p * 0.12, 0);
          c.scale.setScalar(0.6 + p * 1.5);
          ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - p);
        });
      }
    }
  });

  liquidMat.color.set(view.liquidColor ?? '#d6ecff');
  liquidMat.opacity = view.liquidColor ? view.liquidOpacity : 0.3;
  if (precip) {
    // cho'kma suspenziyasi eritmani loyqalashtiradi
    particleMat.color.set(precip.color);
    if (!view.liquidColor) liquidMat.color.set('#f2f2f0');
    liquidMat.color.lerp(new THREE.Color(precip.color), 0.8);
    liquidMat.opacity = Math.max(liquidMat.opacity, 0.78);
  }

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const start = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY, t: performance.now() };
    const rect = gl.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BENCH.topY);
    const hit = new THREE.Vector3();
    dragState.moved = false;
    setDragging(id);
    if (controls) (controls as unknown as { enabled: boolean }).enabled = false;
    const move = (ev: PointerEvent) => {
      if (!dragState.moved && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < TAP_PX) return;
      dragState.moved = true;
      const ndc = new THREE.Vector2(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      if (ray.ray.intersectPlane(plane, hit)) {
        dragState.x = THREE.MathUtils.clamp(hit.x, -BENCH.width / 2 + 0.08, BENCH.width / 2 - 0.08);
        dragState.z = THREE.MathUtils.clamp(hit.z, -0.15, BENCH.depth / 2 - 0.06);
      }
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (controls) (controls as unknown as { enabled: boolean }).enabled = true;
      if (dragState.moved) dropVessel(id, dragState.x, dragState.z);
      else { setDragging(null); tapVessel(id); }
      dragState.moved = false;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const ringR = vessel.kind === 'testTube' ? 0.03 : 0.065;
  return (
    <group ref={group} position={vesselBase(vessel.slotId, vessel.kind)} onPointerDown={onDown}>
      {/* katta bosish hududi */}
      <mesh position={[0, (H + 0.012) / 2, 0]}>
        <cylinderGeometry args={[ringR + 0.008, ringR + 0.008, H + 0.012, 10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
      {!vessel.slotId.startsWith('burner') && !vessel.slotId.startsWith('rack') && <BlobShadow r={vessel.kind === 'testTube' ? 0.04 : 0.075} y={vessel.kind === 'testTube' ? -0.0285 : 0.0015} />}
      <mesh ref={liquid} material={liquidMat} renderOrder={1} />
      {precip && (
        <mesh ref={sediment} position={[0, sedimentH / 2 + 0.0015, 0]} renderOrder={1}>
          <cylinderGeometry args={[innerRadius(vessel.kind, sedimentH) * 1.02, innerRadius(vessel.kind, 0.001) * 0.95, sedimentH, 28]} />
          <meshStandardMaterial color={precip.color} roughness={0.95} />
        </mesh>
      )}
      {granules.map((g, i) => g.mmol > 1e-6 && (
        <mesh key={g.id} position={[(i - (granules.length - 1) / 2) * 0.012, 0.008, (i % 2) * 0.004]} rotation={[i, i * 0.7, 0]}>
          <dodecahedronGeometry args={[Math.max(0.003, 0.009 * Math.cbrt(g.mmol / 1.5)), 0]} />
          <meshStandardMaterial color={GRANULE_LOOK[g.id]?.color ?? g.color} metalness={GRANULE_LOOK[g.id]?.metal ?? 0} roughness={GRANULE_LOOK[g.id]?.rough ?? 0.8} />
        </mesh>
      ))}
      <instancedMesh ref={particles} args={[particleGeo, particleMat, PARTICLES]} count={precipCount} frustumCulled={false} />
      <instancedMesh ref={bubbles} args={[bubbleGeo, bubbleMat, BUBBLES]} frustumCulled={false} visible={false} />
      <mesh geometry={glass} material={m.glass} renderOrder={2} castShadow />
      <mesh position={[0, H, 0]} rotation-x={Math.PI / 2} material={m.glassRim}>
        <torusGeometry args={[mouthRadius(vessel.kind), 0.0016, 6, 32]} />
      </mesh>
      {vessel.kind === 'beaker' && (
        <mesh position={[0, 0.052, 0]} renderOrder={3}>
          <cylinderGeometry args={[0.0445, 0.0445, 0.104, 24, 1, true, -0.5, 1.0]} />
          <meshBasicMaterial map={graduationTexture(50, 5)} transparent depthWrite={false} opacity={0.85} />
        </mesh>
      )}
      <group ref={steam} visible={false}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} geometry={steamGeo}>
            <meshBasicMaterial color="#ffffff" transparent opacity={0.3} depthWrite={false} />
          </mesh>
        ))}
      </group>
      {(isSelected || isTarget) && (
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.002, 0]}>
          <ringGeometry args={[ringR, ringR + 0.008, 28]} />
          <meshBasicMaterial color={isSelected ? '#f6ad55' : '#68d391'} transparent opacity={0.9} />
        </mesh>
      )}
      {/* bitta probirka uchun kichik tagliq (stol ustida) */}
      {vessel.kind === 'testTube' && !vessel.slotId.startsWith('rack') && !vessel.slotId.startsWith('burner') && (
        <mesh position={[0, -0.015, 0]} material={m.plasticWhite} castShadow>
          <cylinderGeometry args={[0.024, 0.028, 0.03, 20]} />
        </mesh>
      )}
    </group>
  );
}

export function Vessels() {
  const ids = useLab((s) => s.vessels.map((v) => v.id).join(','));
  return (
    <group>
      {ids.split(',').map((id) => (
        <VesselMesh key={id} id={id} />
      ))}
    </group>
  );
}
