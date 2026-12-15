import { parseFormula, type AtomCounts } from './formula';

export interface Term {
  readonly formula: string;
  readonly coef: number;
}

export interface BalanceResult {
  readonly balanced: boolean;
  readonly atomDiff: AtomCounts; // chap - o'ng (0 bo'lsa muvozanatda)
  readonly chargeLeft: number;
  readonly chargeRight: number;
}

function sum(terms: readonly Term[]): { atoms: Record<string, number>; charge: number } {
  const atoms: Record<string, number> = {};
  let charge = 0;
  for (const t of terms) {
    if (!Number.isInteger(t.coef) || t.coef <= 0) throw new Error(`Koeffitsient musbat butun son bo'lishi kerak: ${t.coef} ${t.formula}`);
    const p = parseFormula(t.formula);
    for (const [el, n] of Object.entries(p.atoms)) atoms[el] = (atoms[el] ?? 0) + n * t.coef;
    charge += p.charge * t.coef;
  }
  return { atoms, charge };
}

/** Massa (atomlar soni) va zaryad saqlanishini tekshiradi. */
export function checkBalance(left: readonly Term[], right: readonly Term[]): BalanceResult {
  const l = sum(left);
  const r = sum(right);
  const diff: Record<string, number> = {};
  for (const el of new Set([...Object.keys(l.atoms), ...Object.keys(r.atoms)])) {
    const d = (l.atoms[el] ?? 0) - (r.atoms[el] ?? 0);
    if (d !== 0) diff[el] = d;
  }
  return {
    balanced: Object.keys(diff).length === 0 && l.charge === r.charge,
    atomDiff: diff,
    chargeLeft: l.charge,
    chargeRight: r.charge,
  };
}

/** "Ba^2+ + SO4^2- -> BaSO4" ko'rinishidagi ion tenglamani o'qiydi. */
export function parseEquationString(eq: string): { left: Term[]; right: Term[] } {
  const sides = eq.split(/\s*(?:->|→|=)\s*/);
  if (sides.length !== 2) throw new Error(`Tenglamada bitta strelka bo'lishi kerak: ${eq}`);
  const parseSide = (side: string): Term[] =>
    side.split(/\s+\+\s+/).map((raw) => {
      const m = /^(\d+)?\s*(.+)$/.exec(raw.trim());
      if (!m) throw new Error(`Noto'g'ri had: ${raw}`);
      return { coef: m[1] ? Number(m[1]) : 1, formula: m[2]!.trim() };
    });
  return { left: parseSide(sides[0]!), right: parseSide(sides[1]!) };
}
