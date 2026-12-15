/**
 * Kimyoviy formula tahlilchisi (parser).
 * Qo'llab-quvvatlanadi: qavslar Cu(OH)2, kristallogidratlar CuSO4·5H2O,
 * ion zaryadi: Ag^+, SO4^2-, Fe^3+.
 * Toza TypeScript — UI va freymvorkka bog'liq emas.
 */
export type AtomCounts = Readonly<Record<string, number>>;

export interface ParsedFormula {
  readonly atoms: AtomCounts;
  readonly charge: number;
}

export class FormulaError extends Error {}

const ELEMENTS = new Set([
  'H','He','Li','Be','B','C','N','O','F','Ne','Na','Mg','Al','Si','P','S','Cl','Ar','K','Ca',
  'Sc','Ti','V','Cr','Mn','Fe','Co','Ni','Cu','Zn','Ga','Ge','As','Se','Br','Kr','Rb','Sr','Y','Zr',
  'Nb','Mo','Tc','Ru','Rh','Pd','Ag','Cd','In','Sn','Sb','Te','I','Xe','Cs','Ba','La','Ce','Pt','Au',
  'Hg','Pb','Bi',
]);

function addInto(target: Record<string, number>, src: AtomCounts, mult: number): void {
  for (const [el, n] of Object.entries(src)) target[el] = (target[el] ?? 0) + n * mult;
}

function parseCharge(raw: string): number {
  // "+", "-", "2+", "3-", "+2" ko'rinishlari
  const m = /^(\d*)([+-])(\d*)$/.exec(raw);
  if (!m) throw new FormulaError(`Noto'g'ri zaryad: ^${raw}`);
  const digits = m[1] || m[3] || '1';
  const n = Number(digits);
  return m[2] === '+' ? n : -n;
}

function parseGroup(s: string, start: number, closing: string | null): { atoms: Record<string, number>; end: number } {
  const atoms: Record<string, number> = {};
  let i = start;
  while (i < s.length) {
    const ch = s[i]!;
    if (closing && ch === closing) return { atoms, end: i + 1 };
    if (ch === '(' || ch === '[') {
      const inner = parseGroup(s, i + 1, ch === '(' ? ')' : ']');
      i = inner.end;
      const { value, next } = readNumber(s, i);
      i = next;
      addInto(atoms, inner.atoms, value);
      continue;
    }
    if (/[A-Z]/.test(ch)) {
      let sym = ch;
      i++;
      while (i < s.length && /[a-z]/.test(s[i]!)) sym += s[i++];
      if (!ELEMENTS.has(sym)) throw new FormulaError(`Noma'lum element: ${sym}`);
      const { value, next } = readNumber(s, i);
      i = next;
      atoms[sym] = (atoms[sym] ?? 0) + value;
      continue;
    }
    throw new FormulaError(`Kutilmagan belgi '${ch}' (${s})`);
  }
  if (closing) throw new FormulaError(`Yopilmagan qavs: ${s}`);
  return { atoms, end: i };
}

function readNumber(s: string, i: number): { value: number; next: number } {
  let j = i;
  while (j < s.length && /\d/.test(s[j]!)) j++;
  return { value: j > i ? Number(s.slice(i, j)) : 1, next: j };
}

export function parseFormula(input: string): ParsedFormula {
  const formula = input.trim();
  if (formula.length === 0 || formula.length > 64) throw new FormulaError('Formula bo‘sh yoki juda uzun');
  let body = formula;
  let charge = 0;
  const caret = formula.indexOf('^');
  if (caret >= 0) {
    body = formula.slice(0, caret);
    charge = parseCharge(formula.slice(caret + 1));
  }
  const atoms: Record<string, number> = {};
  for (const part of body.split(/[·*]/)) {
    const { value: mult, next } = readNumber(part, 0);
    const { atoms: a } = parseGroup(part, next, null);
    addInto(atoms, a, mult);
  }
  if (Object.keys(atoms).length === 0) throw new FormulaError(`Bo'sh formula: ${input}`);
  return { atoms, charge };
}
