import { describe, expect, it } from 'vitest';
import { buildCatalog } from '../../src/infrastructure/catalog';
import { addReagent, describeVessel, initialState, moveVessel, tick, toggleBurner, transfer, type LabState } from '../../src/application/labSession';
import { mixturePh, react } from '../../src/domain/lab/engine';

const cat = buildCatalog(true);
const deps = { substances: cat.substances, reactions: cat.reactions };
const R = (id: string) => cat.reagents.find((r) => r.id === id)!;
const tube = (s: LabState, id = 'tube-1') => s.vessels.find((v) => v.id === id)!;
/** Sekin (kinetik) reaksiyalar uchun vaqtni oldinga surish */
function wait(s: LabState, sec: number): LabState {
  for (let i = 0; i < sec * 2; i++) s = tick(s, 0.5, deps);
  return s;
}
function pour(s: LabState, reagent: string, ml = 2, vessel = 'tube-1') {
  return addReagent(s, vessel, R(reagent), ml, deps).state;
}

describe('reaksiya dvigateli', () => {
  it('neytrallanish: stexiometriya va issiqlik', () => {
    let s = initialState();
    s = pour(s, 'r-naoh', 2); // 2 mmol
    s = pour(s, 'r-hcl', 1); // 1 mmol
    const t = tube(s);
    expect(t.contents.naoh).toBeCloseTo(1);
    expect(t.contents.hcl ?? 0).toBe(0);
    expect(t.contents.nacl).toBeCloseTo(1);
    // 57,3 J / (3 ml * 4,18) ≈ 4,57 °C isish
    expect(t.tempC).toBeCloseTo(20 + 57.3 / (3 * 4.18), 1);
  });

  it('fenolftalein: ishqorda pushti, neytrallangach rangsiz', () => {
    let s = initialState();
    s = pour(s, 'r-naoh', 2);
    s = pour(s, 'r-phph');
    expect(describeVessel(tube(s), cat.substances).liquidColor).not.toBeNull();
    s = pour(s, 'r-hcl', 2);
    expect(describeVessel(tube(s), cat.substances).ph).toBe('neutral');
    expect(describeVessel(tube(s), cat.substances).liquidColor).toBeNull();
  });

  it('Cu(OH)2 cho‘kmasi va qizdirilganda CuO', () => {
    let s = initialState();
    s = pour(s, 'r-cuso4', 2); // 1 mmol
    s = pour(s, 'r-naoh', 2); // 2 mmol
    expect(tube(s).contents.cuoh2).toBeCloseTo(1);
    expect(tube(s).contents.cuso4 ?? 0).toBe(0);
    s = moveVessel(s, 'tube-1', 0.6, 0.14);
    expect(tube(s).slotId).toBe('burner');
    s = toggleBurner(s);
    for (let i = 0; i < 150; i++) s = tick(s, 0.2, deps);
    expect(tube(s).tempC).toBeGreaterThanOrEqual(80);
    expect(tube(s).contents.cuoh2 ?? 0).toBe(0);
    expect(tube(s).contents.cuo).toBeCloseTo(1);
  });

  it('soda + kislota: kislota kam bo‘lsa gaz yo‘q, mo‘l bo‘lsa CO2', () => {
    let s = initialState();
    s = pour(s, 'r-na2co3', 2); // 1 mmol
    s = pour(s, 'r-hcl', 0.5); // 0,5 mmol
    expect(tube(s).bubblesUntil).toBe(0);
    expect(tube(s).contents.nahco3).toBeCloseTo(0.5);
    s = pour(s, 'r-hcl', 2);
    expect(tube(s).bubblesUntil).toBeGreaterThan(0);
    expect(tube(s).contents.co2).toBeUndefined(); // gaz chiqib ketadi
  });

  it('rux + HCl: vodorod, ortiqcha rux qoladi', () => {
    let s = initialState();
    s = pour(s, 'r-zn');
    s = pour(s, 'r-hcl', 2); // 2 mmol HCl -> 1 mmol Zn sarflanadi
    expect(tube(s).activeKinetic).toContain('zn-hcl'); // sekin boradi
    s = wait(s, 2);
    expect(tube(s).gasRate).toBeGreaterThan(0);
    s = wait(s, 300);
    expect(tube(s).contents.zn).toBeCloseTo(0.5);
    expect(tube(s).contents.zncl2).toBeCloseTo(1);
    expect(tube(s).bubblesUntil).toBeGreaterThan(0);
  });

  it('ustuvorlik: NaOH avval kislotani neytrallaydi, so‘ng cho‘kma', () => {
    let s = initialState();
    s = pour(s, 'r-cuso4', 2);
    s = pour(s, 'r-hcl', 1);
    s = pour(s, 'r-naoh', 2); // 2 mmol: 1 neytrallanishga, 1 -> 0,5 Cu(OH)2
    expect(tube(s).contents.cuoh2).toBeCloseTo(0.5);
  });

  it('noma’lum aralashma: o‘ylab topilgan natija yo‘q', () => {
    let s = initialState();
    s = pour(s, 'r-nacl', 2);
    s = pour(s, 'r-na2so4', 2);
    const last = s.messages[s.messages.length - 1]!;
    expect(last.kind).toBe('unknown');
    expect(Object.keys(tube(s).contents).sort()).toEqual(['na2so4', 'nacl']);
  });

  it('kislota va asos orasida reaksiya bazada bo‘lmasa muhit "unknown"', () => {
    const r = react({ hcl: 1, naoh: 1 }, 20, [], cat.substances);
    expect(mixturePh(r.contents, cat.substances)).toBe('unknown');
  });

  it('xavfsizlik: idish yarmidan ortiq to‘ldirilmaydi', () => {
    let s = initialState();
    for (let i = 0; i < 4; i++) s = pour(s, 'r-nacl', 2);
    const res = addReagent(s, 'tube-1', R('r-nacl'), 5, deps);
    expect(res.ok).toBe(false);
  });

  it('idishdan idishga quyish moddani proporsional o‘tkazadi', () => {
    let s = initialState();
    s = pour(s, 'r-agno3', 2); // 0,2 mmol
    s = pour(s, 'r-nacl', 2, 'tube-2'); // 1 mmol
    s = transfer(s, 'tube-1', 'tube-2', 2, deps).state;
    expect(tube(s, 'tube-2').contents.agcl).toBeCloseTo(0.2);
    expect(tube(s, 'tube-1').volumeMl).toBe(0);
  });

  it('band joyga qo‘yib bo‘lmaydi', () => {
    const s = initialState();
    const moved = moveVessel(s, 'tube-1', -0.675, 0.14); // rack-2 band
    expect(tube(moved).slotId).toBe('rack-1');
  });
});

describe('idishlar va tomchilab qo‘shish', () => {
  it('yangi idish bo‘sh joyga qo‘yiladi va bo‘sh idish olib tashlanadi', async () => {
    const { addVessel, removeVessel } = await import('../../src/application/labSession');
    let s = initialState();
    s = addVessel(s, 'testTube');
    const added = s.vessels[s.vessels.length - 1]!;
    expect(added.slotId).toBe('rack-5');
    s = removeVessel(s, added.id);
    expect(s.vessels.some((v) => v.id === added.id)).toBe(false);
  });

  it('tomchilab titrlash: ekvivalent nuqtada fenolftalein rangsizlanadi', () => {
    let s = initialState();
    s = pour(s, 'r-naoh', 1); // 1 mmol
    s = pour(s, 'r-phph');
    for (let i = 0; i < 19; i++) s = pour(s, 'r-hcl', 0.05);
    expect(describeVessel(tube(s), cat.substances).liquidColor).not.toBeNull(); // hali ishqor ortiqcha
    s = pour(s, 'r-hcl', 0.05); // 20-tomchi: 1 mmol
    expect(describeVessel(tube(s), cat.substances).liquidColor).toBeNull();
    expect(s.observedReactions).toContain('neutralization-hcl-naoh');
  });

  it('Fe + CuSO4: temir misni siqib chiqaradi (stexiometriya 1:1)', () => {
    let s = initialState();
    s = pour(s, 'r-cuso4', 2); // 1 mmol
    s = pour(s, 'r-fe'); // 1,5 mmol
    s = wait(s, 400);
    const t = tube(s);
    expect(t.contents.cuso4 ?? 0).toBe(0);
    expect(t.contents.cu).toBeCloseTo(1);
    expect(t.contents.feso4).toBeCloseTo(1);
    expect(t.contents.fe).toBeCloseTo(0.5);
  });

  it('CaCO3 + 2HCl: CaCl2 hosil bo‘ladi, ortiqcha kislota qoladi', () => {
    let s = initialState();
    s = pour(s, 'r-caco3'); // 1 mmol
    s = pour(s, 'r-hcl', 4);
    s = wait(s, 120);
    const t = tube(s);
    expect(t.contents.caco3 ?? 0).toBe(0);
    expect(t.contents.cacl2).toBeCloseTo(1);
  });

  it('CuO + H2SO4 faqat qizdirilganda (≥ 60 °C) reaksiyaga kirishadi', () => {
    let s = initialState();
    s = pour(s, 'r-cuo'); // 0,5 mmol
    s = pour(s, 'r-h2so4', 2); // 1 mmol
    expect(tube(s).contents.cuso4 ?? 0).toBe(0);
    s = moveVessel(s, 'tube-1', 0.6, 0.14);
    s = toggleBurner(s);
    for (let i = 0; i < 150; i++) s = tick(s, 0.2, deps);
    expect(tube(s).contents.cuo ?? 0).toBe(0);
    expect(tube(s).contents.cuso4).toBeCloseTo(0.5);
  });

  it('noma’lum aralashma (NaCl + Na2SO4) — reaksiya yo‘q', () => {
    let s = initialState();
    s = pour(s, 'r-nacl', 2);
    s = pour(s, 'r-na2so4', 2);
    const c = tube(s).contents;
    expect(c.nacl).toBeGreaterThan(0);
    expect(c.na2so4).toBeGreaterThan(0);
    expect(Object.keys(c).every((k) => ['h2o', 'nacl', 'na2so4'].includes(k))).toBe(true);
  });
});
