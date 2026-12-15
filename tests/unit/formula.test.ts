import { describe, expect, it } from 'vitest';
import { parseFormula, FormulaError } from '../../src/domain/chemistry/formula';
import { checkBalance, parseEquationString } from '../../src/domain/chemistry/equation';
import { molarMass } from '../../src/domain/chemistry/molarMass';

describe('parseFormula', () => {
  it('oddiy va qavsli formulalar', () => {
    expect(parseFormula('H2O').atoms).toEqual({ H: 2, O: 1 });
    expect(parseFormula('Cu(OH)2').atoms).toEqual({ Cu: 1, O: 2, H: 2 });
    expect(parseFormula('Fe2(SO4)3').atoms).toEqual({ Fe: 2, S: 3, O: 12 });
  });
  it('kristallogidrat', () => {
    expect(parseFormula('CuSO4·5H2O').atoms).toEqual({ Cu: 1, S: 1, O: 9, H: 10 });
  });
  it('ion zaryadlari', () => {
    expect(parseFormula('SO4^2-').charge).toBe(-2);
    expect(parseFormula('Fe^3+').charge).toBe(3);
    expect(parseFormula('OH^-').charge).toBe(-1);
  });
  it('noto‘g‘ri kiritishni rad etadi', () => {
    expect(() => parseFormula('Xx2')).toThrow(FormulaError);
    expect(() => parseFormula('Cu(OH')).toThrow(FormulaError);
    expect(() => parseFormula('<script>')).toThrow(FormulaError);
    expect(() => parseFormula('')).toThrow(FormulaError);
  });
});

describe('checkBalance', () => {
  it('muvozanatdagi tenglama', () => {
    expect(checkBalance([{ formula: 'CuSO4', coef: 1 }, { formula: 'NaOH', coef: 2 }], [{ formula: 'Cu(OH)2', coef: 1 }, { formula: 'Na2SO4', coef: 1 }]).balanced).toBe(true);
  });
  it('muvozanatsiz tenglamani topadi', () => {
    const r = checkBalance([{ formula: 'Zn', coef: 1 }, { formula: 'HCl', coef: 1 }], [{ formula: 'ZnCl2', coef: 1 }, { formula: 'H2', coef: 1 }]);
    expect(r.balanced).toBe(false);
    expect(r.atomDiff).toEqual({ H: -1, Cl: -1 });
  });
  it('ion tenglamada zaryad saqlanishi', () => {
    const ok = parseEquationString('Cu^2+ + 2OH^- -> Cu(OH)2');
    expect(checkBalance(ok.left, ok.right).balanced).toBe(true);
    const bad = parseEquationString('Cu^2+ + OH^- -> CuOH');
    expect(checkBalance(bad.left, bad.right).balanced).toBe(false);
  });
});

describe('molarMass', () => {
  it('ma’lumotnoma qiymatlariga mos', () => {
    expect(molarMass('H2O')).toBeCloseTo(18.015, 2);
    expect(molarMass('NaCl')).toBeCloseTo(58.44, 2);
    expect(molarMass('BaSO4')).toBeCloseTo(233.39, 1);
  });
});
