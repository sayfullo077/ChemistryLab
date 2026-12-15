import type { ReactionDef, StoichTerm, Substance } from '../domain/lab/types';

const SUB: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' };
const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻' };

/** "Cu(OH)2" -> "Cu(OH)₂", "SO4^2-" -> "SO₄²⁻" */
export function prettyFormula(f: string): string {
  const [body = '', charge] = f.split('^');
  const b = body.replace(/([A-Za-z)\]])(\d+)/g, (_, a: string, d: string) => a + [...d].map((c) => SUB[c] ?? c).join(''));
  if (!charge) return b;
  // "2-" -> "²⁻", "+" -> "⁺"
  return b + [...charge].map((c) => SUP[c] ?? c).join('');
}

function term(t: StoichTerm, subs: ReadonlyMap<string, Substance>, showPhaseMarks: boolean): string {
  const s = subs.get(t.substance);
  const f = prettyFormula(s?.formula ?? t.substance);
  const mark = showPhaseMarks && s ? (s.phase === 's' && !/^[A-Z][a-z]?$/.test(s.formula) ? '↓' : s.phase === 'g' ? '↑' : '') : '';
  return `${t.coef > 1 ? t.coef : ''}${f}${mark}`;
}

export function molecularEquation(r: ReactionDef, subs: ReadonlyMap<string, Substance>): string {
  const left = r.reactants.map((t) => term(t, subs, false)).join(' + ');
  const right = r.products.map((t) => term(t, subs, true)).join(' + ');
  const cond = r.conditions.minTempC !== undefined ? ' —t°→ ' : ' → ';
  return `${left}${cond}${right}`;
}

export function prettyIonic(eq: string): string {
  return eq
    .split(/\s*->\s*/)
    .map((side) => side.split(/\s+\+\s+/).map((t) => {
      const m = /^(\d+)?(.+)$/.exec(t.trim());
      return m ? `${m[1] ?? ''}${prettyFormula(m[2]!)}` : t;
    }).join(' + '))
    .join(' → ');
}

export const PH_LABEL_UZ: Record<string, string> = {
  veryAcidic: 'kuchli kislotali',
  acidic: 'kislotali',
  neutral: 'neytral',
  weaklyBasic: 'kuchsiz ishqoriy',
  basic: 'ishqoriy',
  unknown: 'noma’lum',
};

export function fmtNum(n: number, digits = 2): string {
  return n.toLocaleString('uz-UZ', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

/**
 * Oddiy matn ichidagi formulalarni chiroyli ko'rsatish:
 * "H2SO4" -> "H₂SO₄", "SO4^2-" -> "SO₄²⁻", "Cl^-" -> "Cl⁻", "->" -> "→".
 * Faqat harf yoki ")" dan keyingi raqamlar indeksga aylanadi ("8-sinf", "2 ml" o'zgarmaydi).
 */
export function prettyText(text: string): string {
  return text
    .replace(/<=>/g, '⇄')
    .replace(/->/g, '→')
    .replace(/([A-Za-z)\]])(\d+)/g, (_, a: string, d: string) => a + [...d].map((c) => SUB[c] ?? c).join(''))
    .replace(/\^(\d*[+-])/g, (_, c: string) => [...c].map((x) => SUP[x] ?? x).join(''));
}
