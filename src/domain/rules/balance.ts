/**
 * Tenglamani avtomatik tenglashtirish (atomlar va zaryad saqlanishi) — chiziqli tenglamalar
 * sistemasining nol fazosi (Gauss usuli, kasrlar butun sonlarda). Toza TypeScript.
 */
import { parseFormula } from '../chemistry/formula';

function gcd(a: number, b: number): number {
  a = Math.abs(a); b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}
const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;

/** Kasr: [surat, maxraj] */
type Frac = [number, number];
const norm = ([n, d]: Frac): Frac => {
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d) || 1;
  return [n / g, d / g];
};
const sub = (a: Frac, b: Frac): Frac => norm([a[0] * b[1] - b[0] * a[1], a[1] * b[1]]);
const mul = (a: Frac, b: Frac): Frac => norm([a[0] * b[0], a[1] * b[1]]);
const div = (a: Frac, b: Frac): Frac => norm([a[0] * b[1], a[1] * b[0]]);

/**
 * Chap va o'ng tomondagi formulalar uchun eng kichik musbat butun koeffitsientlarni topadi.
 * Yagona yechim bo'lmasa yoki biror koeffitsient musbat bo'lmasa — null.
 */
export function balance(left: readonly string[], right: readonly string[]): { left: number[]; right: number[] } | null {
  const species = [...left, ...right];
  const parsed = species.map((f) => parseFormula(f));
  const elements = [...new Set(parsed.flatMap((p) => Object.keys(p.atoms)))];
  const rows: Frac[][] = elements.map((el) => parsed.map((p, j) => [(p.atoms[el] ?? 0) * (j < left.length ? 1 : -1), 1] as Frac));
  rows.push(parsed.map((p, j) => [p.charge * (j < left.length ? 1 : -1), 1] as Frac));
  const n = species.length;
  // qatorli pog'onali shakl
  const pivots: number[] = [];
  let r = 0;
  for (let c = 0; c < n && r < rows.length; c++) {
    const p = rows.findIndex((row, i) => i >= r && row[c]![0] !== 0);
    if (p < 0) continue;
    [rows[r], rows[p]] = [rows[p]!, rows[r]!];
    const pv = rows[r]![c]!;
    rows[r] = rows[r]!.map((x) => div(x, pv));
    for (let i = 0; i < rows.length; i++) {
      if (i === r || rows[i]![c]![0] === 0) continue;
      const f = rows[i]![c]!;
      rows[i] = rows[i]!.map((x, k) => sub(x, mul(f, rows[r]![k]!)));
    }
    pivots.push(c);
    r++;
  }
  const free = [...Array(n).keys()].filter((c) => !pivots.includes(c));
  if (free.length !== 1) return null;
  const fc = free[0]!;
  const sol: Frac[] = Array.from({ length: n }, () => [0, 1] as Frac);
  sol[fc] = [1, 1];
  pivots.forEach((c, i) => { sol[c] = norm([-rows[i]![fc]![0], rows[i]![fc]![1]]); });
  const den = sol.reduce((a, [, d]) => lcm(a, d), 1);
  let ints = sol.map(([nu, d]) => (nu * den) / d);
  if (ints.every((x) => x < 0)) ints = ints.map((x) => -x);
  if (!ints.every((x) => x > 0 && Number.isInteger(x))) return null;
  const g = ints.reduce((a, x) => gcd(a, x));
  ints = ints.map((x) => x / g);
  return { left: ints.slice(0, left.length), right: ints.slice(left.length) };
}

export { gcd };
