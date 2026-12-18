import { useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { catalog, useLab } from '../../application/store';
import type { ReagentDef } from '../../domain/lab/types';
import { prettyFormula } from '../format';
import { mats } from './materials';
import { bottleHome, bottleTier, SHELF, vesselBase } from './positions';
import { VESSEL_HEIGHT } from './geometry';
import { labelTexture, tagTexture } from './textures';
import { useI18n } from '../i18n';
import { BlobShadow } from './BlobShadow';

const POUR_DURATION = 1400; // ms
export const CATEGORY_COLOR: Record<string, string> = { kislota: '#b91c1c', asos: '#1d4ed8', tuz: '#15803d', metall: '#4b5563', oksid: '#78350f', indikator: '#7e22ce' };

const v2 = (pts: number[][]) => pts.map(([r, y]) => new THREE.Vector2(r!, y!));
// Tor bo'yinli reaktiv shishasi (shlifli tiqin bilan)
const BOTTLE = v2([[0, 0], [0.03, 0], [0.032, 0.004], [0.032, 0.075], [0.027, 0.088], [0.013, 0.098], [0.012, 0.112], [0.014, 0.114]]);
const BOTTLE_LIQ = v2([[0, 0.003], [0.029, 0.003], [0.029, 0.06], [0, 0.06]]);
// Keng og'izli banka (qattiq moddalar)
const JAR = v2([[0, 0], [0.032, 0], [0.034, 0.004], [0.034, 0.07], [0.028, 0.078], [0.026, 0.088]]);
// Tomizgichli shisha (indikator)
const DROPPER = v2([[0, 0], [0.022, 0], [0.024, 0.004], [0.024, 0.055], [0.02, 0.063], [0.01, 0.068], [0.01, 0.074]]);

const geoCache = new Map<string, THREE.LatheGeometry>();
function lathe(key: string, pts: THREE.Vector2[]) {
  let g = geoCache.get(key);
  if (!g) { g = new THREE.LatheGeometry(pts, 32); geoCache.set(key, g); }
  return g;
}

function Bottle({ reagent }: { reagent: ReagentDef }) {
  const m = mats();
  const group = useRef<THREE.Group>(null);
  const stream = useRef<THREE.Mesh>(null);
  const selected = useLab((s) => s.selection.kind === 'reagent' && s.selection.id === reagent.id);
  const tapReagent = useLab((s) => s.tapReagent);
  const sub = catalog.substances.get(reagent.substance)!;
  const home = useMemo(() => new THREE.Vector3(...bottleHome(reagent.id)), [reagent.id]);
  const i18n = useI18n();
  const tier = bottleTier(reagent.id);
  const upper = tier > 0;
  const isSolid = reagent.form === 'solid';
  const isIndicator = reagent.form === 'indicator';
  const formula = prettyFormula(sub.formula);
  const conc = reagent.form === 'solution' ? `${i18n.num(reagent.concentrationM ?? 0)} M` : null;
  const name = isIndicator ? i18n.reagentLabel(reagent) : formula;
  const color = CATEGORY_COLOR[reagent.category] ?? '#334155';
  const label = labelTexture(name, '', conc ?? (isSolid ? i18n.t('formSolid') : i18n.t('formIndicator')), !!sub.hazardUz, color);
  const tag = tagTexture(name, conc ?? (isSolid ? i18n.t('formSolidShort') : i18n.t('formIndicatorShort')), color);
  const liquidColor = sub.indicator ? '#f8f1e4' : sub.color ?? '#e6f3fb';
  const tmpTarget = useMemo(() => new THREE.Vector3(), []);
  const above = useMemo(() => new THREE.Vector3(), []);
  const labelR = isIndicator ? 0.0245 : isSolid ? 0.0345 : 0.0325;
  const labelH = isIndicator ? 0.034 : 0.048;
  const labelY = isIndicator ? 0.03 : 0.045;

  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const { pourAnim: anim, vessels } = useLab.getState();
    tmpTarget.copy(home);
    if (selected) tmpTarget.y += 0.035;
    if (anim && anim.fromReagentId === reagent.id) {
      const t = (performance.now() - anim.startedAt) / POUR_DURATION;
      const v = vessels.find((x) => x.id === anim.toVesselId);
      if (t < 1 && v) {
        const [vx, vy, vz] = vesselBase(v.slotId, v.kind);
        const up = Math.sin(Math.min(1, t * 1.25) * Math.PI);
        above.set(vx + 0.07, vy + VESSEL_HEIGHT[v.kind] + 0.05, vz);
        tmpTarget.lerpVectors(home, above, Math.min(1, up * 1.6));
        const tilt = Math.max(0, Math.min(1, (up - 0.55) * 3)) * (isSolid ? 1.6 : anim.drop || isIndicator ? 1.4 : 1.9);
        const showStream = tilt > 0.9 && !isSolid;
        g.position.copy(tmpTarget);
        g.rotation.z = tilt;
        if (stream.current) {
          stream.current.visible = showStream;
          if (showStream) {
            const top = tmpTarget.y + 0.03;
            const bottom = vy + 0.02;
            const thin = anim.drop || isIndicator;
            stream.current.position.set(vx + 0.005, thin ? top - ((performance.now() / 6) % ((top - bottom) * 1000)) / 1000 : (top + bottom) / 2, vz);
            stream.current.scale.set(thin ? 1.6 : 1, thin ? 0.006 : top - bottom, thin ? 1.6 : 1);
          }
        }
        return;
      }
    }
    if (stream.current) stream.current.visible = false;
    g.position.lerp(tmpTarget, 0.25);
    g.rotation.z *= 0.8;
  });

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    tapReagent(reagent.id);
  };

  const hitH = isIndicator ? 0.1 : 0.125;
  return (
    <>
      <group ref={group} position={home} onPointerDown={onDown}>
        <mesh position={[0, hitH / 2, 0]}>
          <cylinderGeometry args={[0.05, 0.05, hitH, 8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
        {isIndicator ? (
          <>
            <mesh geometry={lathe('dropper', DROPPER)} material={m.amberGlass} castShadow />
            <mesh position={[0, 0.08, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.014, 16]} />
              <meshStandardMaterial color="#111827" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.098, 0]}>
              <sphereGeometry args={[0.011, 16, 12]} />
              <meshStandardMaterial color="#7f1d1d" roughness={0.75} />
            </mesh>
          </>
        ) : isSolid ? (
          <>
            <mesh geometry={lathe('jar', JAR)} material={m.glass} castShadow />
            {[[-0.012, 0.012, 0.005], [0.01, 0.011, -0.008], [0.0, 0.02, 0.01], [0.014, 0.022, 0.006], [-0.008, 0.026, -0.01]].map(([x, y, z], i) => (
              <mesh key={i} position={[x!, y!, z!]} rotation={[i, i * 2, i]}>
                <dodecahedronGeometry args={[0.009, 0]} />
                <meshStandardMaterial color={sub.color ?? '#999'} metalness={0.8} roughness={0.35} />
              </mesh>
            ))}
            <mesh position={[0, 0.094, 0]} material={m.plasticBlue}>
              <cylinderGeometry args={[0.03, 0.03, 0.016, 28]} />
            </mesh>
          </>
        ) : (
          <>
            <mesh geometry={lathe('bottle', BOTTLE)} material={m.glass} castShadow />
            <mesh geometry={lathe('bottle-liq', BOTTLE_LIQ)} renderOrder={-1}>
              <meshPhysicalMaterial color={liquidColor} transparent opacity={sub.color ? 0.75 : 0.35} roughness={0.1} clearcoat={0.5} depthWrite={false} />
            </mesh>
            {/* shlifli tiqin */}
            <mesh position={[0, 0.119, 0]} material={m.glassRim}>
              <cylinderGeometry args={[0.016, 0.011, 0.016, 20]} />
            </mesh>
            <mesh position={[0, 0.13, 0]} material={m.glassRim}>
              <cylinderGeometry args={[0.019, 0.019, 0.006, 20]} />
            </mesh>
          </>
        )}
        {/* egilgan yorliq */}
        <mesh position={[0, labelY, 0]}>
          <cylinderGeometry args={[labelR, labelR, labelH, 32, 1, true, -1.15, 2.3]} />
          <meshStandardMaterial map={label} roughness={0.7} side={THREE.FrontSide} />
        </mesh>
        {selected && (
          <mesh position={[0, 0.002, 0]} rotation-x={-Math.PI / 2}>
            <ringGeometry args={[0.042, 0.05, 32]} />
            <meshBasicMaterial color="#f59e0b" />
          </mesh>
        )}
      </group>
      <group position={home}><BlobShadow r={isIndicator ? 0.04 : 0.055} /></group>
      {/* javon chetidagi nom plashkasi */}
      <mesh
        position={upper ? [home.x, home.y - 0.008, SHELF.tiers[tier]!.z + 0.0635] : [home.x, home.y + 0.004, home.z + 0.062]}
        rotation-x={upper ? 0 : -1.15}
        onPointerDown={onDown}
      >
        <planeGeometry args={[0.097, 0.031]} />
        <meshBasicMaterial map={tag} transparent toneMapped={false} />
      </mesh>
      <mesh ref={stream} visible={false}>
        <cylinderGeometry args={[0.0022, 0.0022, 1, 8]} />
        <meshBasicMaterial color={sub.color ?? '#cfe8ff'} transparent opacity={0.8} />
      </mesh>
    </>
  );
}

export function ReagentBottles() {
  return (
    <group>
      {catalog.reagents.map((r) => (
        <Bottle key={r.id} reagent={r} />
      ))}
    </group>
  );
}
