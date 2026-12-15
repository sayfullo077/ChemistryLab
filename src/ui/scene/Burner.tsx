import { useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { BENCH, BURNER_POS } from '../../application/layout';
import { useLab } from '../../application/store';
import { mats } from './materials';
import { GAUZE_HEIGHT, TUBE_CLAMP_BOTTOM } from './positions';
import { gauzeTexture } from './textures';

/** Spirt lampasi, uchoyoq + to'r (kolba/stakan uchun), shtativ + qisqich (probirka uchun) */
export function Burner() {
  const m = mats();
  const on = useLab((s) => s.burnerOn);
  const tapBurner = useLab((s) => s.tapBurner);
  const kindOnBurner = useLab((s) => s.vessels.find((v) => v.slotId === 'burner')?.kind);
  const flame = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const body = useMemo(
    () => new THREE.LatheGeometry([[0, 0], [0.042, 0], [0.047, 0.006], [0.05, 0.03], [0.045, 0.052], [0.022, 0.066], [0.016, 0.07]].map(([r, y]) => new THREE.Vector2(r, y)), 32),
    [],
  );
  const fuel = useMemo(
    () => new THREE.LatheGeometry([[0, 0.003], [0.043, 0.003], [0.047, 0.03], [0.044, 0.045], [0, 0.045]].map(([r, y]) => new THREE.Vector2(r, y)), 32),
    [],
  );
  const gauze = gauzeTexture();
  const showTube = kindOnBurner === 'testTube';

  useFrame(() => {
    const t = performance.now() / 1000;
    if (flame.current) {
      flame.current.visible = on;
      const f = 1 + Math.sin(t * 23) * 0.06 + Math.sin(t * 37) * 0.04;
      flame.current.scale.set(1 / Math.sqrt(f), f, 1 / Math.sqrt(f));
      flame.current.rotation.z = Math.sin(t * 3.1) * 0.05;
    }
    if (light.current) light.current.intensity = on ? 0.5 + Math.sin(t * 29) * 0.06 : 0;
  });

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    tapBurner();
  };

  return (
    <group position={[BURNER_POS.x, BENCH.topY, BURNER_POS.z]}>
      <group onPointerDown={onDown}>
        <mesh position={[0, 0.045, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 0.1, 8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
        <mesh geometry={body} material={m.glass} castShadow />
        <mesh geometry={fuel}>
          <meshPhysicalMaterial color="#cfe9ff" transparent opacity={0.45} roughness={0.05} />
        </mesh>
        <mesh position={[0, 0.074, 0]} material={m.steel}>
          <cylinderGeometry args={[0.016, 0.018, 0.012, 20]} />
        </mesh>
        <mesh position={[0, 0.085, 0]}>
          <cylinderGeometry args={[0.0035, 0.004, 0.014, 8]} />
          <meshStandardMaterial color={on ? '#3b2f2f' : '#efe9dc'} roughness={0.9} />
        </mesh>
        {/* qopqoq: o'chiq — pilik ustida, yoniq — yonida */}
        <mesh position={on ? [0.075, 0.016, 0.03] : [0, 0.092, 0]} material={m.glassRim} castShadow>
          <cylinderGeometry args={[0.017, 0.019, 0.032, 20]} />
        </mesh>
      </group>
      <group ref={flame} position={[0, 0.092, 0]}>
        <mesh position={[0, 0.03, 0]}>
          <coneGeometry args={[0.011, 0.06, 16]} />
          <meshBasicMaterial color="#ffb347" transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0.016, 0]}>
          <coneGeometry args={[0.006, 0.028, 12]} />
          <meshBasicMaterial color="#5b8cff" transparent opacity={0.75} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
      </group>
      <pointLight ref={light} position={[0, 0.15, 0]} color="#ffa94d" distance={0.9} intensity={0} decay={2} />

      {/* uchoyoq va to'r */}
      {!showTube && (
        <group>
          <mesh position={[0, GAUZE_HEIGHT - 0.006, 0]} rotation-x={Math.PI / 2} material={m.castIron}>
            <torusGeometry args={[0.055, 0.004, 8, 32]} />
          </mesh>
          {[0, 1, 2].map((i) => {
            const a = (i / 3) * Math.PI * 2 + 0.5;
            return (
              <mesh key={i} position={[Math.cos(a) * 0.062, (GAUZE_HEIGHT - 0.006) / 2, Math.sin(a) * 0.062]} rotation={[Math.sin(a) * 0.1, 0, -Math.cos(a) * 0.1]} material={m.castIron} castShadow>
                <cylinderGeometry args={[0.004, 0.004, GAUZE_HEIGHT - 0.006, 8]} />
              </mesh>
            );
          })}
          <mesh position={[0, GAUZE_HEIGHT - 0.001, 0]} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[0.13, 0.13]} />
            <meshStandardMaterial map={gauze} transparent alphaTest={0.3} side={THREE.DoubleSide} roughness={0.8} metalness={0.3} />
          </mesh>
        </group>
      )}

      {/* shtativ (stend) va qisqich */}
      <group position={[0.11, 0, -0.06]}>
        <mesh position={[0, 0.006, 0]} material={m.castIron} castShadow receiveShadow>
          <boxGeometry args={[0.12, 0.012, 0.2]} />
        </mesh>
        <mesh position={[0, 0.26, -0.06]} material={m.steel} castShadow>
          <cylinderGeometry args={[0.006, 0.006, 0.5, 12]} />
        </mesh>
        <group position={[0, showTube ? TUBE_CLAMP_BOTTOM + 0.11 : 0.36, -0.06]}>
          <mesh material={m.castIron}>
            <boxGeometry args={[0.025, 0.025, 0.025]} />
          </mesh>
          <mesh position={[-0.055, 0, 0.06]} rotation-y={Math.atan2(-0.737, -0.676)} material={m.steel}>
            <boxGeometry args={[0.163, 0.007, 0.007]} />
          </mesh>
          {showTube && (
            <mesh position={[-0.11, 0, 0.12]} rotation-x={Math.PI / 2}>
              <torusGeometry args={[0.018, 0.004, 8, 20]} />
              <meshStandardMaterial color="#b45309" roughness={0.6} />
            </mesh>
          )}
        </group>
      </group>
    </group>
  );
}
