import { describe, expect, it } from 'vitest';
import substances from '../../src/data/substances.json';
import reactions from '../../src/data/reactions.json';
import reagents from '../../src/data/reagents.json';
import labworks from '../../src/data/labworks.json';
import translations from '../../src/data/translations.json';
import { validateTranslations } from '../../src/domain/lab/validation';
import { queryMix } from '../../src/domain/lab/formulaQuery';
import { buildCatalog } from '../../src/infrastructure/catalog';
import { STRINGS } from '../../src/ui/i18n/strings';
import { chemText } from '../../src/ui/board/Whiteboard';
import type { LabWorkDef, ReactionDef, ReagentDef, Substance } from '../../src/domain/lab/types';

const cat = buildCatalog(true);

describe('3 til: tarjimalar', () => {
  it('ru va en tarjimalari to‘liq (xavfsizlik eslatmalari ham)', () => {
    expect(validateTranslations(substances as Substance[], reactions as ReactionDef[], reagents as ReagentDef[], labworks as LabWorkDef[], translations)).toEqual([]);
  });
  it('tarjima yo‘qolsa tekshiruv aniqlaydi', () => {
    const broken = JSON.parse(JSON.stringify(translations)) as { en: { reactions: Record<string, { safety?: string }> } };
    delete broken.en.reactions['zn-hcl']!.safety;
    const issues = validateTranslations(substances as Substance[], reactions as ReactionDef[], reagents as ReagentDef[], labworks as LabWorkDef[], broken);
    expect(issues.some((i) => i.where === 'i18n:en:reaction:zn-hcl' && i.message.includes('safety'))).toBe(true);
  });
  it('interfeys matnlari: barcha tillarda kalitlar bir xil va bo‘sh emas', () => {
    const keys = Object.keys(STRINGS.uz).sort();
    for (const lang of ['ru', 'en'] as const) {
      expect(Object.keys(STRINGS[lang]).sort()).toEqual(keys);
      for (const k of keys) expect((STRINGS[lang] as Record<string, string>)[k]!.length).toBeGreaterThan(0);
    }
  });
});

describe('Formula sinash', () => {
  const q = (s: string) => queryMix(s, cat.substances, cat.reactions);
  it('CuSO4 + NaOH -> mis(II) gidroksid cho‘kmasi', () => {
    const r = q('CuSO4 + NaOH');
    expect(r.kind).toBe('found');
    if (r.kind === 'found') expect(r.reaction.id).toBe('precip-cuso4-naoh');
  });
  it('tartib, koeffitsiyent, kichik harf va pastki indeks farq qilmaydi', () => {
    for (const s of ['naoh + cuso4', '2NaOH + CuSO₄', ' NaOH,CuSO4 ']) {
      const r = q(s);
      expect(r.kind === 'found' && r.reaction.id).toBe('precip-cuso4-naoh');
    }
  });
  it('tenglamaning o‘ng tomoni e‘tiborga olinmaydi', () => {
    const r = q('Zn + HCl -> ZnCl2 + H2');
    expect(r.kind === 'found' && r.reaction.id).toBe('zn-hcl');
  });
  it('reaksiya bazada bo‘lmasa — o‘ylab topilgan natija yo‘q', () => {
    expect(q('NaCl + Na2SO4').kind).toBe('noReaction');
  });
  it('noma’lum formula', () => {
    const r = q('XyZ + HCl');
    expect(r.kind).toBe('unknownFormula');
    if (r.kind === 'unknownFormula') expect(r.tokens).toEqual(['XyZ']);
  });
  it('bo‘sh va bitta modda', () => {
    expect(q('  ').kind).toBe('empty');
    expect(q('NaCl').kind).toBe('single');
    expect(q('Cu(OH)2').kind).toBe('found'); // qizdirilganda parchalanish
  });
  it('juda uzun kiritish kesiladi', () => {
    expect(() => q('HCl + '.repeat(500))).not.toThrow();
  });
});

describe('Doska: formula matni', () => {
  it('raqamlar pastki indeksga, strelka belgiga aylanadi, koeffitsiyent o‘zgarmaydi', () => {
    expect(chemText('2H2 + O2 -> 2H2O')).toBe('2H₂ + O₂ → 2H₂O');
    expect(chemText('Ca(OH)2')).toBe('Ca(OH)₂');
  });
});
