import { parseFormula } from './formula';

/** IUPAC standart atom massalari (qisqartirilgan, maktab darajasida yetarli). */
export const ATOMIC_MASS: Readonly<Record<string, number>> = {
  H: 1.008, C: 12.011, N: 14.007, O: 15.999, Na: 22.990, Mg: 24.305, Al: 26.982, S: 32.06,
  Cl: 35.45, K: 39.098, Ca: 40.078, Fe: 55.845, Cu: 63.546, Zn: 65.38, Ag: 107.868, Ba: 137.327,
  I: 126.904, Br: 79.904, P: 30.974, Mn: 54.938, Pb: 207.2,
};

export function molarMass(formula: string): number {
  const { atoms } = parseFormula(formula);
  let m = 0;
  for (const [el, n] of Object.entries(atoms)) {
    const a = ATOMIC_MASS[el];
    if (a === undefined) throw new Error(`Atom massasi ma'lumotnomada yo'q: ${el}`);
    m += a * n;
  }
  return m;
}
