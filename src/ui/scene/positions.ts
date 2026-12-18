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

/** Reaktivlar javoni: zinapoyasimon 3 qavat (old — stol ustida), har qatorda 11 ta shisha. */
export const SHELF = {
  perRow: 11,
  step: 0.105,
  width: 1.22,
  tiers: [
    { y: 0, z: -0.215 },
    { y: 0.12, z: -0.32 },
    { y: 0.24, z: -0.425 },
  ],
} as const;

export function bottleTier(reagentId: string): number {
  const i = Math.max(0, catalog.reagents.findIndex((r) => r.id === reagentId));
  return Math.min(SHELF.tiers.length - 1, Math.floor(i / SHELF.perRow));
}

export function bottleHome(reagentId: string): [number, number, number] {
  const i = Math.max(0, catalog.reagents.findIndex((r) => r.id === reagentId));
  const row = bottleTier(reagentId);
  const col = i - row * SHELF.perRow;
  const x = (col - (SHELF.perRow - 1) / 2) * SHELF.step;
  const tier = SHELF.tiers[row]!;
  return [x, BENCH.topY + tier.y + (row ? 0.006 : 0), tier.z];
}

/** Dragging paytida joriy pozitsiya (har kadr yangilanadi, React holatiga yozilmaydi — tezlik uchun). */
export const dragState = { x: 0, z: 0, moved: false };
