import { BENCH, RACK, SLOTS } from '../../application/layout';
import { useLab } from '../../application/store';
import { mats } from './materials';
import { SHELF } from './positions';
import { labelTexture } from './textures';

function Drawer({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const m = mats();
  return (
    <group position={[x, y, BENCH.depth / 2 - 0.035]}>
      <mesh>
        <boxGeometry args={[w - 0.012, h - 0.012, 0.018]} />
        <meshStandardMaterial color="#eef0ee" roughness={0.45} />
      </mesh>
      <mesh position={[0, h / 2 - 0.05, 0.016]} material={m.steel}>
        <boxGeometry args={[Math.min(0.18, w * 0.4), 0.012, 0.012]} />
      </mesh>
    </group>
  );
}

/** Asosiy ish stoli: epoksid smola usti, laminat tumbalar, reaktiv javoni, probirka shtativi */
export function Bench() {
  const m = mats();
  const { width, depth, topY } = BENCH;
  const dragging = useLab((s) => s.draggingId);
  const draggedKind = useLab((s) => s.vessels.find((v) => v.id === s.draggingId)?.kind);
  const occupied = useLab((s) => s.vessels.map((v) => v.slotId).join(','));
  const wasteLabel = labelTexture('Chiqindi', 'Kimyoviy chiqindilar', 'Lavaboga to‘kmang!', true, '#6b7280');
  const cabH = topY - 0.1;
  return (
    <group>
      {/* stol usti */}
      <mesh position={[0, topY - 0.015, 0]} material={m.epoxy} receiveShadow castShadow>
        <boxGeometry args={[width, 0.03, depth]} />
      </mesh>
      {/* korpus va plintus */}
      <mesh position={[0, 0.1 + cabH / 2 - 0.01, -0.02]} material={m.whiteLaminate} castShadow receiveShadow>
        <boxGeometry args={[width - 0.06, cabH, depth - 0.1]} />
      </mesh>
      <mesh position={[0, 0.05, -0.02]}>
        <boxGeometry args={[width - 0.1, 0.1, depth - 0.16]} />
        <meshStandardMaterial color="#374151" roughness={0.7} />
      </mesh>
      {[-0.82, -0.27, 0.27, 0.82].flatMap((x) => [
        <Drawer key={`${x}a`} x={x} y={topY - 0.1} w={0.54} h={0.16} />,
        <Drawer key={`${x}b`} x={x} y={0.47} w={0.54} h={0.5} />,
      ])}

      {/* orqa xizmat paneli: rozetkalar va gaz kranlari */}
      <mesh position={[0, topY + 0.09, -depth / 2 + 0.03]} material={m.greyLaminate} castShadow>
        <boxGeometry args={[width - 0.1, 0.18, 0.05]} />
      </mesh>
      {[-0.9, 0.9].map((x) => (
        <group key={x} position={[x, topY + 0.1, -depth / 2 + 0.058]}>
          <mesh>
            <boxGeometry args={[0.08, 0.08, 0.01]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.4} />
          </mesh>
          {[-0.015, 0.015].map((dx) => (
            <mesh key={dx} position={[dx, 0, 0.006]}>
              <cylinderGeometry args={[0.004, 0.004, 0.004, 8]} />
              <meshStandardMaterial color="#111" />
            </mesh>
          ))}
        </group>
      ))}

      {/* reaktiv javoni: po'lat tirgaklar va 2 ta shisha tokcha (zinapoyasimon) */}
      {[-SHELF.width / 2, SHELF.width / 2].map((x) => SHELF.tiers.slice(1).map((tr, k) => (
        <mesh key={`${x}-${k}`} position={[x, topY + tr.y / 2 + 0.02, tr.z]} material={m.steel} castShadow>
          <boxGeometry args={[0.02, tr.y + 0.04, 0.12]} />
        </mesh>
      )))}
      {SHELF.tiers.slice(1).map((tr, k) => (
        <group key={k}>
          <mesh position={[0, topY + tr.y, tr.z]} castShadow>
            <boxGeometry args={[SHELF.width, 0.012, 0.12]} />
            <meshPhysicalMaterial color="#dff3f5" transparent opacity={0.5} roughness={0.05} clearcoat={1} />
          </mesh>
          {/* old chetdagi yorliq relsi */}
          <mesh position={[0, topY + tr.y - 0.002, tr.z + 0.06]} material={m.steel}>
            <boxGeometry args={[SHELF.width, 0.036, 0.006]} />
          </mesh>
        </group>
      ))}

      {/* probirka shtativi (oq polipropilen) */}
      <group position={[RACK.x, topY, RACK.z]}>
        <mesh position={[0, 0.006, 0]} material={m.plasticWhite} castShadow receiveShadow>
          <boxGeometry args={[RACK.dx * RACK.holes + 0.04, 0.012, 0.08]} />
        </mesh>
        <mesh position={[0, 0.075, 0]} material={m.plasticWhite} castShadow>
          <boxGeometry args={[RACK.dx * RACK.holes + 0.04, 0.012, 0.08]} />
        </mesh>
        {[-1, 1].map((sd) => (
          <mesh key={sd} position={[sd * (RACK.dx * RACK.holes / 2 + 0.014), 0.04, 0]} material={m.plasticWhite} castShadow>
            <boxGeometry args={[0.012, 0.08, 0.08]} />
          </mesh>
        ))}
        {Array.from({ length: RACK.holes }, (_, i) => (
          <mesh key={i} position={[(i - (RACK.holes - 1) / 2) * RACK.dx, 0.0815, 0]} rotation-x={-Math.PI / 2}>
            <circleGeometry args={[0.0165, 20]} />
            <meshStandardMaterial color="#3b3f44" roughness={0.9} />
          </mesh>
        ))}
      </group>

      {/* yuvish idishi (promivalka) */}
      <group position={[0.92, topY, 0.28]}>
        <mesh position={[0, 0.075, 0]} castShadow>
          <cylinderGeometry args={[0.037, 0.04, 0.15, 20]} />
          <meshStandardMaterial color="#f3f4f6" roughness={0.35} transparent opacity={0.9} />
        </mesh>
        <mesh position={[0, 0.16, 0]} material={m.plasticBlue}>
          <cylinderGeometry args={[0.018, 0.022, 0.025, 14]} />
        </mesh>
        <mesh position={[0.03, 0.19, 0]} rotation-z={-1.1} material={m.plasticWhite}>
          <cylinderGeometry args={[0.004, 0.004, 0.09, 8]} />
        </mesh>
      </group>
      {/* chiqindi idishi */}
      <group position={[0.92, topY, -0.1]}>
        <mesh position={[0, 0.09, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, 0.18, 24]} />
          <meshStandardMaterial color="#9ca3af" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.09, 0.0605]}>
          <planeGeometry args={[0.08, 0.04]} />
          <meshStandardMaterial map={wasteLabel} roughness={0.7} />
        </mesh>
      </group>
      {/* himoya ko'zoynagi */}
      <group position={[-0.9, topY + 0.02, 0.34]} rotation-y={0.4}>
        <mesh>
          <boxGeometry args={[0.16, 0.05, 0.02]} />
          <meshPhysicalMaterial color="#dbeafe" transparent opacity={0.5} roughness={0.05} clearcoat={1} />
        </mesh>
        <mesh position={[0, 0, -0.06]} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.07, 0.004, 6, 24, Math.PI]} />
          <meshStandardMaterial color="#1f2937" />
        </mesh>
      </group>

      {/* sudralayotgan idish uchun bo'sh joylar belgisi */}
      {dragging && SLOTS.filter((s) => draggedKind && s.accepts.includes(draggedKind) && !occupied.split(',').includes(s.id)).map((s) => (
        <mesh key={s.id} rotation-x={-Math.PI / 2} position={[s.x, topY + (s.isRack ? 0.09 : s.isBurner ? 0.005 : 0.002), s.z]}>
          <ringGeometry args={[0.035, 0.045, 28]} />
          <meshBasicMaterial color="#22c55e" transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  );
}
