import { useMemo } from 'react';
import * as THREE from 'three';
import { mats } from './materials';
import { useLab } from '../../application/store';
import { useI18n } from '../i18n';
import { periodicTableTexture, safetyPosterTexture, signTexture, skyTexture } from './textures';

const W = 9; // x
const D = 7.4; // z
const H = 3.2;
const BACK_Z = -2.3;
const FRONT_Z = BACK_Z + D;

function Window({ z }: { z: number }) {
  const m = mats();
  const sky = skyTexture();
  return (
    <group position={[-W / 2 + 0.02, 1.75, z]} rotation-y={Math.PI / 2}>
      <mesh position={[0, 0, -0.08]}>
        <planeGeometry args={[1.6, 1.5]} />
        <meshBasicMaterial map={sky} toneMapped={false} />
      </mesh>
      {/* romlar */}
      {[[0, 0.78, 1.72, 0.07], [0, -0.78, 1.72, 0.07], [-0.83, 0, 0.07, 1.62], [0.83, 0, 0.07, 1.62], [0, 0, 0.04, 1.5], [0, 0.15, 1.6, 0.04]].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x!, y!, 0]} material={m.plasticWhite}>
          <boxGeometry args={[w!, h!, 0.08]} />
        </mesh>
      ))}
      {/* deraza tokchasi */}
      <mesh position={[0, -0.82, 0.08]} material={m.plasticWhite}>
        <boxGeometry args={[1.8, 0.03, 0.22]} />
      </mesh>
      {/* jalyuzi (yarim ko'tarilgan) */}
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={[0, 0.72 - i * 0.045, 0.06]} rotation-x={-0.5}>
          <boxGeometry args={[1.62, 0.035, 0.003]} />
          <meshStandardMaterial color="#e5e7eb" roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

/** Tortish shkafi (vytyajka) */
function FumeHood({ x }: { x: number }) {
  const m = mats();
  return (
    <group position={[x, 0, BACK_Z + 0.45]}>
      <mesh position={[0, 0.42, 0]} material={m.whiteLaminate} castShadow receiveShadow>
        <boxGeometry args={[1.5, 0.84, 0.8]} />
      </mesh>
      {[-0.37, 0.37].map((dx) => (
        <mesh key={dx} position={[dx, 0.45, 0.401]}>
          <boxGeometry args={[0.7, 0.74, 0.01]} />
          <meshStandardMaterial color="#e7e9e6" roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 0.865, 0]} material={m.epoxy} receiveShadow>
        <boxGeometry args={[1.5, 0.05, 0.82]} />
      </mesh>
      {/* yon devorlar, tom va orqa */}
      {[-0.73, 0.73].map((dx) => (
        <mesh key={dx} position={[dx, 1.65, 0]} material={m.whiteLaminate} castShadow>
          <boxGeometry args={[0.05, 1.55, 0.8]} />
        </mesh>
      ))}
      <mesh position={[0, 2.45, 0]} material={m.whiteLaminate}>
        <boxGeometry args={[1.5, 0.06, 0.8]} />
      </mesh>
      <mesh position={[0, 2.62, 0.05]} material={m.greyLaminate}>
        <boxGeometry args={[1.5, 0.3, 0.7]} />
      </mesh>
      <mesh position={[0, 1.65, -0.38]}>
        <boxGeometry args={[1.42, 1.55, 0.02]} />
        <meshStandardMaterial color="#d9dde1" roughness={0.6} />
      </mesh>
      {/* ichki yoritgich */}
      <mesh position={[0, 2.4, 0.1]}>
        <boxGeometry args={[1.2, 0.02, 0.12]} />
        <meshStandardMaterial color="#fff" emissive="#ffffff" emissiveIntensity={1.2} toneMapped={false} />
      </mesh>
      {/* oynali to'siq (sash) */}
      <mesh position={[0, 1.75, 0.38]} material={m.glass}>
        <boxGeometry args={[1.4, 0.95, 0.01]} />
      </mesh>
      <mesh position={[0, 1.27, 0.39]} material={m.steel}>
        <boxGeometry args={[1.42, 0.04, 0.03]} />
      </mesh>
      {/* ichidagi buyumlar */}
      <mesh position={[-0.3, 0.98, -0.1]} material={m.amberGlass}>
        <cylinderGeometry args={[0.05, 0.05, 0.18, 20]} />
      </mesh>
      <mesh position={[0.25, 0.95, -0.05]} material={m.glass}>
        <cylinderGeometry args={[0.06, 0.055, 0.12, 20, 1, true]} />
      </mesh>
    </group>
  );
}

/** Lavabo bilan devor yonidagi stol va oynali osma shkaflar */
function SinkCounter({ x }: { x: number }) {
  const m = mats();
  return (
    <group position={[x, 0, BACK_Z + 0.33]}>
      <mesh position={[0, 0.43, 0]} material={m.whiteLaminate} castShadow receiveShadow>
        <boxGeometry args={[2.2, 0.86, 0.62]} />
      </mesh>
      {[-0.82, -0.27, 0.27, 0.82].map((dx) => (
        <group key={dx}>
          <mesh position={[dx, 0.46, 0.312]}>
            <boxGeometry args={[0.52, 0.76, 0.01]} />
            <meshStandardMaterial color="#eceeeb" roughness={0.5} />
          </mesh>
          <mesh position={[dx, 0.78, 0.33]} material={m.steel}>
            <boxGeometry args={[0.16, 0.015, 0.02]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.885, 0]} material={m.epoxy} receiveShadow>
        <boxGeometry args={[2.2, 0.05, 0.64]} />
      </mesh>
      {/* lavabo */}
      <mesh position={[0.45, 0.905, 0.02]}>
        <boxGeometry args={[0.5, 0.012, 0.38]} />
        <meshStandardMaterial color="#9aa1a8" metalness={0.9} roughness={0.25} />
      </mesh>
      <group position={[0.45, 0.91, -0.22]}>
        <mesh position={[0, 0.17, 0]} material={m.steel}>
          <cylinderGeometry args={[0.012, 0.014, 0.34, 12]} />
        </mesh>
        <mesh position={[0, 0.34, 0.07]} rotation-y={Math.PI / 2} material={m.steel}>
          <torusGeometry args={[0.07, 0.011, 8, 16, Math.PI]} />
        </mesh>
      </group>
      {/* osma shkaflar */}
      <group position={[0, 1.95, -0.1]}>
        <mesh material={m.whiteLaminate} castShadow>
          <boxGeometry args={[2.2, 0.75, 0.36]} />
        </mesh>
        {[-0.55, 0.55].map((dx) => (
          <group key={dx}>
            <mesh position={[dx, 0, 0.181]} material={m.glass}>
              <planeGeometry args={[1.0, 0.65]} />
            </mesh>
            <mesh position={[dx, 0, 0.17]}>
              <planeGeometry args={[1.0, 0.65]} />
              <meshStandardMaterial color="#cfd6dc" roughness={0.7} />
            </mesh>
            {[-0.35, -0.15, 0.05, 0.25].map((gx, i) => (
              <mesh key={gx} position={[dx + gx, -0.2, 0.08]} material={i % 2 ? m.amberGlass : m.glass}>
                <cylinderGeometry args={[0.04, 0.045, 0.16 + (i % 3) * 0.04, 16]} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    </group>
  );
}

export function Room() {
  const m = mats();
  const { t } = useI18n();
  const openPeriodic = useLab((st) => st.openPeriodic);
  const pt = periodicTableTexture(t('ptTitle'));
  const poster = safetyPosterTexture();
  const eyewash = signTexture('Ko‘z yuvish', '#0f7b3a', '👁');
  const exitSign = signTexture('Chiqish', '#0f7b3a', '🚪');
  const ledGeo = useMemo(() => new THREE.BoxGeometry(0.6, 0.02, 0.6), []);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, BACK_Z + D / 2]} material={m.floor} receiveShadow>
        <planeGeometry args={[W, D]} />
      </mesh>
      {/* orqa devor: pastda kafel, tepada bo'yoq */}
      <mesh position={[0, 0.65, BACK_Z]} material={m.wallTile}>
        <planeGeometry args={[W, 1.3]} />
      </mesh>
      <mesh position={[0, 1.3 + (H - 1.3) / 2, BACK_Z]} material={m.paint}>
        <planeGeometry args={[W, H - 1.3]} />
      </mesh>
      <mesh position={[0, 1.31, BACK_Z + 0.01]}>
        <boxGeometry args={[W, 0.03, 0.02]} />
        <meshStandardMaterial color="#64748b" roughness={0.5} />
      </mesh>
      {/* yon devorlar */}
      <mesh position={[-W / 2, H / 2, BACK_Z + D / 2]} rotation-y={Math.PI / 2} material={m.paint}>
        <planeGeometry args={[D, H]} />
      </mesh>
      <mesh position={[W / 2, H / 2, BACK_Z + D / 2]} rotation-y={-Math.PI / 2} material={m.paint}>
        <planeGeometry args={[D, H]} />
      </mesh>
      <mesh position={[0, H / 2, FRONT_Z]} rotation-y={Math.PI} material={m.paint}>
        <planeGeometry args={[W, H]} />
      </mesh>
      {/* plintuslar */}
      {[[0, BACK_Z + 0.01, 0, W], [-W / 2 + 0.01, BACK_Z + D / 2, Math.PI / 2, D], [W / 2 - 0.01, BACK_Z + D / 2, -Math.PI / 2, D]].map(([x, z, r, len], i) => (
        <mesh key={i} position={[x!, 0.05, z!]} rotation-y={r!}>
          <boxGeometry args={[len!, 0.1, 0.02]} />
          <meshStandardMaterial color="#4b5563" roughness={0.6} />
        </mesh>
      ))}
      {/* shift va LED panellar */}
      <mesh position={[0, H, BACK_Z + D / 2]} rotation-x={Math.PI / 2} material={m.ceiling}>
        <planeGeometry args={[W, D]} />
      </mesh>
      {[-2.4, 0, 2.4].flatMap((x) => [-0.6, 1.8].map((z) => (
        <mesh key={`${x}${z}`} geometry={ledGeo} position={[x, H - 0.01, z]} material={m.ledPanel} />
      )))}
      <Window z={-0.9} />
      <Window z={1.3} />
      <FumeHood x={-2.6} />
      <SinkCounter x={2.3} />
      {/* doska va plakatlar */}
      <group position={[-0.35, 1.95, BACK_Z + 0.01]}>
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[2.3, 1.0, 0.02]} />
          <meshStandardMaterial color="#9ca3af" metalness={0.6} roughness={0.4} />
        </mesh>
        {/* bosilsa — to'liq ekranli davriy jadval */}
        <mesh
          position={[0, 0, 0.012]}
          onClick={(e) => { if (e.delta < 6) { e.stopPropagation(); openPeriodic(); } }}
          onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
          onPointerOut={() => { document.body.style.cursor = ''; }}
        >
          <planeGeometry args={[2.22, 0.92]} />
          <meshBasicMaterial map={pt} toneMapped={false} />
        </mesh>
      </group>
      <mesh position={[1.25, 2.0, BACK_Z + 0.012]}>
        <planeGeometry args={[0.55, 0.75]} />
        <meshStandardMaterial map={poster} roughness={0.8} />
      </mesh>
      {/* o'ng devor: eshik, belgilar, o't o'chirgich */}
      <group position={[W / 2 - 0.01, 0, 1.6]} rotation-y={-Math.PI / 2}>
        <mesh position={[0, 1.05, 0]}>
          <boxGeometry args={[1.0, 2.1, 0.04]} />
          <meshStandardMaterial color="#b98a5a" roughness={0.6} />
        </mesh>
        <mesh position={[0.38, 1.0, 0.04]} material={m.steel}>
          <boxGeometry args={[0.14, 0.025, 0.04]} />
        </mesh>
        <mesh position={[0, 2.3, 0.01]}>
          <planeGeometry args={[0.36, 0.36]} />
          <meshBasicMaterial map={exitSign} toneMapped={false} />
        </mesh>
        <mesh position={[-1.2, 1.7, 0.01]}>
          <planeGeometry args={[0.3, 0.3]} />
          <meshBasicMaterial map={eyewash} toneMapped={false} />
        </mesh>
        <group position={[-1.2, 0, 0.12]}>
          <mesh position={[0, 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.08, 0.5, 20]} />
            <meshStandardMaterial color="#c81e1e" roughness={0.35} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.74, 0]} material={m.darkSteel}>
            <cylinderGeometry args={[0.025, 0.03, 0.08, 12]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
