import { describe, expect, it } from 'vitest';
import { buildCatalog } from '../../src/infrastructure/catalog';
import { addReagent, initialState, measure, type LabState } from '../../src/application/labSession';
import {
  applyReviewReport, buildReviewReport, canApprove, emptyReview, loadReview, parseReviewReport, sanitizeReview, summarize, updateMark,
} from '../../src/application/review';
import { prettyText } from '../../src/ui/format';
import { makeI18n } from '../../src/ui/i18n';

const cat = buildCatalog(true);
const deps = { substances: cat.substances, reactions: cat.reactions };
const R = (id: string) => cat.reagents.find((r) => r.id === id)!;
const pour = (s: LabState, reagent: string, ml = 2) => addReagent(s, 'tube-1', R(reagent), ml, deps).state;
const last = (s: LabState) => s.messages[s.messages.length - 1]!;

describe('o‘lchov asboblari', () => {
  it('termometr idish haroratini ko‘rsatadi', () => {
    const s = measure(pour(initialState(), 'r-hcl'), 'tube-1', 'thermo', deps);
    expect(last(s).code).toBe('thermo');
    expect(last(s).p.temp).toBeCloseTo(20);
    expect(makeI18n('uz').msgText(last(s))).toContain('20 °C');
  });
  it('indikator qog‘oz: kislota — qizil, ishqor — binafsha, bo‘sh idish — quruq', () => {
    const acid = measure(pour(initialState(), 'r-hcl'), 'tube-1', 'paper', deps);
    expect(last(acid).p.ph).toBe('veryAcidic');
    expect(makeI18n('uz').msgText(last(acid))).toContain('qizil');
    const base = measure(pour(initialState(), 'r-naoh'), 'tube-1', 'paper', deps);
    expect(makeI18n('en').msgText(last(base))).toContain('violet');
    const empty = measure(initialState(), 'tube-1', 'paper', deps);
    expect(last(empty).code).toBe('paperEmpty');
  });
  it('idish tarkibi o‘lchovdan o‘zgarmaydi', () => {
    const s0 = pour(initialState(), 'r-naoh');
    const s1 = measure(s0, 'tube-1', 'paper', deps);
    expect(s1.vessels).toBe(s0.vessels);
  });
});

describe('prettyText', () => {
  it('formulalar va ion zaryadlari', () => {
    expect(prettyText('H2SO4 va SO4^2- ionlari, Ba^2+ hamda Cl^-')).toBe('H₂SO₄ va SO₄²⁻ ionlari, Ba²⁺ hamda Cl⁻');
    expect(prettyText('8-sinf, 2 ml, Cu(OH)2 -> CuO')).toBe('8-sinf, 2 ml, Cu(OH)₂ → CuO');
  });
});

describe('lab ishlari: nazariya va test', () => {
  it('har bir lab ishida nazariya va kamida 2 savol, 3 tilda bir xil', () => {
    for (const lang of ['uz', 'ru', 'en'] as const) {
      const i = makeI18n(lang);
      for (const l of cat.labWorks) {
        const x = i.lw(l);
        expect(x.theory, `${lang}:${l.id}`).toBeTruthy();
        expect(x.quiz.length).toBeGreaterThanOrEqual(2);
        for (const q of x.quiz) expect(q.answer).toBeLessThan(q.options.length);
      }
    }
  });
});

describe('ustoz tekshiruvi', () => {
  const full = { eq: true, cond: true, obs: true, safety: true, source: true, tr: true };
  it('barcha bandlarsiz tasdiqlab bo‘lmaydi', () => {
    expect(canApprove('rx', { checks: { eq: true }, verdict: null, comment: '' })).toBe(false);
    expect(canApprove('rx', { checks: full, verdict: null, comment: '' })).toBe(true);
  });
  it('saqlangan ma’lumot tozalanadi (noma’lum kalitlar, uzun matn)', () => {
    const s = sanitizeReview({ reviewer: 'A'.repeat(500), marks: { 'rx:ok-id': { checks: { eq: true, hack: true }, verdict: 'approve', comment: 'x' }, '<script>': {} } });
    expect(s.reviewer.length).toBe(120);
    expect(Object.keys(s.marks)).toEqual(['rx:ok-id']);
    expect(s.marks['rx:ok-id']!.checks).toEqual({ eq: true });
    expect(loadReview({ getItem: () => '{bad json' })).toEqual(emptyReview());
  });
  it('hisobot → parse → ma’lumotlarga qo‘llash', () => {
    let st = { ...emptyReview(), reviewer: 'Karimova D.', org: '12-maktab' };
    st = updateMark(st, 'rx:mg-hcl', { checks: full, verdict: 'approve' });
    st = updateMark(st, 'rx:zn-hcl', { checks: { eq: true }, verdict: 'revise', comment: 'Sharoitni aniqlashtiring' });
    st = updateMark(st, 'rx:fe-cuso4', { checks: { eq: true } });
    expect(summarize(st, ['rx:mg-hcl', 'rx:zn-hcl', 'rx:fe-cuso4']).remaining).toBe(1);
    const rep = parseReviewReport(JSON.parse(JSON.stringify(buildReviewReport(st, 'test', new Date('2026-12-16T09:00:00Z')))));
    if (typeof rep === 'string') throw new Error(rep);
    expect(rep.items).toHaveLength(2);
    const res = applyReviewReport(rep, cat.reactions, cat.labWorks);
    const mg = res.reactions.find((r) => r.id === 'mg-hcl')!;
    expect(mg.status).toBe('tasdiqlangan');
    expect(mg.review).toEqual({ reviewer: 'Karimova D. (12-maktab)', date: '2026-12-16' });
    expect(res.reactions.find((r) => r.id === 'zn-hcl')!.status).toBe('tekshiruvda');
    expect(res.reactions.find((r) => r.id === 'fe-cuso4')!.status).toBe('tekshiruvda');
  });
  it('soxta hisobot rad etiladi', () => {
    expect(typeof parseReviewReport({ format: 'x' })).toBe('string');
    expect(typeof parseReviewReport({ format: 'kimyolab-review/1', reviewer: '', date: '2026-12-16', items: [] })).toBe('string');
  });
});
