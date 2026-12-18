import { describe, expect, it } from 'vitest';
import elements from '../../src/data/elements.json';
import elementsI18n from '../../src/data/elements.i18n.json';
import substancesJson from '../../src/data/substances.json';
import reactionsJson from '../../src/data/reactions.json';
import reagentsJson from '../../src/data/reagents.json';
import translationsJson from '../../src/data/translations.json';
import genReactions from '../../src/data/generated/reactions.json';
import genCautions from '../../src/data/generated/cautions.json';
import { validateElements } from '../../src/domain/periodic/validation';
import { phaseAt, type ElementDef } from '../../src/domain/periodic/types';
import { miniCells, MINI_SYMBOLS } from '../../src/ui/periodic/miniLayout';
import { balance } from '../../src/domain/rules/balance';
import { compound, generateReactions } from '../../src/domain/rules/generate';
import { buildCatalog } from '../../src/infrastructure/catalog';
import { addReagent, initialState, tick, type LabState } from '../../src/application/labSession';
import type { ReactionDef, ReagentDef, Substance } from '../../src/domain/lab/types';

const EL = elements as unknown as ElementDef[];

describe('davriy jadval', () => {
  it('118 element ma’lumotnomasi to‘liq va izchil', () => {
    expect(validateElements(elements, elementsI18n)).toEqual([]);
    expect(EL).toHaveLength(118);
  });
  it('ixcham joylashuv (menyu va devor) elements.json bilan mos', () => {
    const cells = miniCells();
    expect(cells).toHaveLength(118);
    for (const c of cells) {
      const e = EL[c.z - 1]!;
      expect([c.x, c.y, c.cat, MINI_SYMBOLS[c.z - 1]]).toEqual([e.x, e.y, e.category, e.symbol]);
    }
  });
  it('agregat holat haroratga bog‘liq: Hg 25 °C da suyuq, Fe qattiq, O gaz', () => {
    const by = (s: string) => EL.find((e) => e.symbol === s)!;
    expect(phaseAt(by('Hg'), 298)).toBe('l');
    expect(phaseAt(by('Fe'), 298)).toBe('s');
    expect(phaseAt(by('O'), 298)).toBe('g');
    expect(phaseAt(by('Fe'), 2000)).toBe('l');
  });
});

describe('tenglashtirish va formulalar', () => {
  it('avtomatik koeffitsientlar', () => {
    expect(balance(['Al', 'H2SO4'], ['Al2(SO4)3', 'H2'])).toEqual({ left: [2, 3], right: [1, 3] });
    expect(balance(['AlCl3', 'Na2CO3', 'H2O'], ['Al(OH)3', 'NaCl', 'CO2'])).toEqual({ left: [2, 3, 3], right: [2, 6, 3] });
    expect(balance(['Al', 'NaOH', 'H2O'], ['Na[Al(OH)4]', 'H2'])).toEqual({ left: [2, 2, 6], right: [2, 3] });
    expect(balance(['Cu^2+', 'I^-'], ['CuI', 'I2'])).toEqual({ left: [2, 4], right: [2, 1] });
  });
  it('ionlardan birikma formulasi', () => {
    expect(compound('Al', 'SO4')).toBe('Al2(SO4)3');
    expect(compound('Ca', 'PO4')).toBe('Ca3(PO4)2');
    expect(compound('NH4', 'SO4')).toBe('(NH4)2SO4');
    expect(compound('Pb', 'NO3')).toBe('Pb(NO3)2');
  });
});

describe('qoidalar generatori', () => {
  const tr = translationsJson as unknown as { ru: { substances: Record<string, { name: string }> }; en: { substances: Record<string, { name: string }> } };
  const out = generateReactions({
    substances: substancesJson as Substance[],
    reactions: reactionsJson as ReactionDef[],
    reagents: reagentsJson as ReagentDef[],
    names: { ru: tr.ru.substances, en: tr.en.substances },
  });
  const find = (a: string, b: string) => out.reactions.find((r) => {
    const ids = r.reactants.map((t) => t.substance).filter((x) => x !== 'h2o');
    return ids.includes(a) && ids.includes(b);
  });

  it('src/data/generated yangilangan (npm run generate:reactions)', () => {
    const strip = (r: ReactionDef) => ({ ...r, status: undefined, review: undefined });
    expect((genReactions as ReactionDef[]).map(strip)).toEqual(out.reactions.map(strip));
    expect(genCautions).toEqual(out.cautions);
  });
  it('hammasi "tekshiruvda" va manbali', () => {
    for (const r of out.reactions) {
      expect(r.status).toBe('tekshiruvda');
      expect(r.sources.length).toBeGreaterThan(1);
      expect(r.generated?.rule).toBeTruthy();
    }
  });
  it('KI + Pb(NO3)2 -> sariq PbI2 cho‘kma', () => {
    const r = find('ki', 'pbno32')!;
    expect(r).toBeTruthy();
    expect(r.ionicEquation).toBe('Pb^2+ + 2I^- -> PbI2');
    expect(out.substances.find((s) => s.formula === 'PbI2')?.color).toBe('#f5c800');
  });
  it('Cu + AgNO3 -> Ag (faollik qatori), Cu + HCl -> reaksiya yo‘q', () => {
    expect(find('cu', 'agno3')?.ionicEquation).toBe('Cu + 2Ag^+ -> Cu^2+ + 2Ag');
    expect(find('cu', 'hcl')).toBeUndefined();
    expect(out.cautions.some((c) => c.substances.includes('cu') && c.substances.includes('hcl'))).toBe(false);
  });
  it('ishonchsiz holatlar natija emas, ehtiyotkor javob', () => {
    const c = (a: string, b: string) => out.cautions.find((x) => x.substances.includes(a) && x.substances.includes(b))?.reason;
    expect(c('cacl2', 'na2so4')).toBe('slightlySoluble');
    expect(c('cu', 'hno3')).toBe('hno3Metal');
    expect(find('cacl2', 'na2so4')).toBeUndefined();
  });
  it('curated reaksiyalar takrorlanmaydi', () => {
    expect(find('agno3', 'nacl')).toBeUndefined();
    expect(find('cuso4', 'naoh')).toBeUndefined();
  });
});

describe('laboratoriyada yaratilgan reaksiyalar', () => {
  const cat = buildCatalog(true);
  const deps = { substances: cat.substances, reactions: cat.reactions, cautions: cat.cautions };
  const R = (id: string) => cat.reagents.find((r) => r.id === id)!;
  const tube = (s: LabState) => s.vessels.find((v) => v.id === 'tube-1')!;
  const pour = (s: LabState, id: string, ml = 2) => addReagent(s, 'tube-1', R(id), ml, deps).state;
  const wait = (s: LabState, sec: number) => { for (let i = 0; i < sec * 2; i++) s = tick(s, 0.5, deps); return s; };

  it('katalogda xato yo‘q, 30+ reaktiv', () => {
    expect(cat.issues).toEqual([]);
    expect(cat.reagents.length).toBeGreaterThanOrEqual(30);
    expect(cat.generatedCount).toBeGreaterThan(150);
  });
  it('PbI2 cho‘kmasi: effekt ma’lumoti bilan', () => {
    let s = pour(initialState(), 'r-pbno32', 2); // 0,2 mmol
    s = pour(s, 'r-ki', 1); // 0,5 mmol
    expect(tube(s).contents.pbi2).toBeCloseTo(0.2);
    expect(tube(s).fx?.precipitate).toBe('pbi2');
  });
  it('ehtiyotkor javob xabari', () => {
    let s = pour(initialState(), 'r-cacl2');
    s = pour(s, 'r-na2so4');
    const last = s.messages[s.messages.length - 1]!;
    expect(last.code).toBe('caution');
    expect(last.p.reason).toBe('slightlySoluble');
  });
  it('Al + NaOH: suv erituvchi sifatida sarflanmaydi, vodorod asta ajraladi', () => {
    let s = pour(initialState(), 'r-naoh', 3);
    s = pour(s, 'r-al');
    expect(tube(s).activeKinetic.length).toBe(1);
    expect(tube(s).fx?.gas).toBe('h2');
    s = wait(s, 400);
    expect(tube(s).contents.al ?? 0).toBe(0);
    expect(tube(s).contents.h2o).toBeUndefined();
  });
  it('ortiqcha ishqorda Al(OH)3 eriydi (amfoterlik)', () => {
    let s = pour(initialState(), 'r-alcl3', 1); // 0,5 mmol
    s = pour(s, 'r-naoh', 1.5); // 1,5 mmol -> Al(OH)3
    expect(tube(s).contents.aloh3).toBeCloseTo(0.5);
    s = pour(s, 'r-naoh', 1); // +1 mmol -> erib ketadi
    expect(tube(s).contents.aloh3 ?? 0).toBe(0);
  });
});
