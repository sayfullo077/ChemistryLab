/** Ish stolidagi joylar (metr). Barcha o'lchamlar bitta joyda — UI va logika birga foydalanadi. */
export const BENCH = { width: 2.2, depth: 0.9, topY: 0.92, x: 0, z: 0 } as const;

export type VesselKind = 'testTube' | 'flask' | 'beaker';

export interface Slot {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly accepts: readonly VesselKind[];
  readonly isBurner?: boolean;
  readonly isRack?: boolean;
}

const RACK_X0 = -0.74;
const RACK_DX = 0.065;
export const RACK = { x: RACK_X0 + RACK_DX * 2.5, z: 0.14, holes: 6, dx: RACK_DX } as const;

export const SLOTS: readonly Slot[] = [
  ...Array.from({ length: 6 }, (_, i): Slot => ({ id: `rack-${i + 1}`, x: RACK_X0 + i * RACK_DX, z: 0.14, accepts: ['testTube'], isRack: true })),
  { id: 'bench-1', x: -0.27, z: 0.2, accepts: ['testTube', 'flask', 'beaker'] },
  { id: 'bench-2', x: -0.07, z: 0.2, accepts: ['testTube', 'flask', 'beaker'] },
  { id: 'bench-3', x: 0.13, z: 0.2, accepts: ['testTube', 'flask', 'beaker'] },
  { id: 'bench-4', x: 0.33, z: 0.2, accepts: ['testTube', 'flask', 'beaker'] },
  { id: 'burner', x: 0.6, z: 0.14, accepts: ['testTube', 'flask', 'beaker'], isBurner: true },
];

export const BURNER_POS = { x: 0.6, z: 0.14 } as const;
export const SNAP_RADIUS = 0.13;

export const VESSEL_SPECS: Record<VesselKind, { capacityMl: number; nameUz: string }> = {
  testTube: { capacityMl: 20, nameUz: 'Probirka' },
  flask: { capacityMl: 50, nameUz: 'Konussimon kolba' },
  beaker: { capacityMl: 50, nameUz: 'Kimyoviy stakan' },
};

/** Quyish hajmi chegaralari (ml) va tomchi hajmi */
export const POUR_MIN_ML = 0.05;
export const POUR_MAX_ML = 10;
export const DROP_ML = 0.05;
