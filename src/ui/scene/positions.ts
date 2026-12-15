import { BENCH, SLOTS, type VesselKind } from '../../application/layout';
import { catalog } from '../../infrastructure/catalog';

/** Uchoyoq ustidagi to'r balandligi (stol ustidan) */
export const GAUZE_HEIGHT = 0.165;
/** Probirka qisqichda: tubi alanga uchiga yaqin */
export const TUBE_CLAMP_BOTTOM = 0.125;

export function vesselBase(slotId: string, kind: VesselKind): [number, number, number] {
  const s = SLOTS.find((x) => x.id === slotId) ?? SLOTS[0]!;
  let y = BENCH.topY;
  if (s.isBurner) y += kind === 'testTube' ? TUBE_CLAMP_BOTTOM : GAUZE_HEIGHT;
  else if (s.isRack) y += 0.012;
  else if (kind === 'testTube') y += 0.03;
  return [s.x, y, s.z];
}

const PER_ROW = 9;
export const SHELF = { x: 0, lowZ: -0.24, highZ: -0.37, highY: 0.13 } as const;

export function bottleHome(reagentId: string): [number, number, number] {
  const i = Math.max(0, catalog.reagents.findIndex((r) => r.id === reagentId));
  const row = Math.floor(i / PER_ROW);
  const col = i % PER_ROW;
  const x = -0.5 + col * 0.125;
  return row === 0 ? [x, BENCH.topY, SHELF.lowZ] : [x, BENCH.topY + SHELF.highY + 0.006, SHELF.highZ];
}

/** Dragging paytida joriy pozitsiya (har kadr yangilanadi, React holatiga yozilmaydi — tezlik uchun). */
export const dragState = { x: 0, z: 0, moved: false };
