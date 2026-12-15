import { describe, expect, it } from 'vitest';
import substances from '../../src/data/substances.json';
import reactions from '../../src/data/reactions.json';
import reagents from '../../src/data/reagents.json';
import labworks from '../../src/data/labworks.json';
import { validateDataset, visibleReactions } from '../../src/domain/lab/validation';
import type { ReactionDef } from '../../src/domain/lab/types';

describe('JSON ma’lumotlar', () => {
  it('hamma yozuvlar tekshiruvdan o‘tadi', () => {
    expect(validateDataset(substances, reactions, reagents, labworks)).toEqual([]);
  });

  it('muvozanatsiz reaksiyani rad etadi', () => {
    const broken = structuredClone(reactions);
    broken[0]!.products[0]!.coef = 2;
    const issues = validateDataset(substances, broken, reagents, labworks);
    expect(issues.some((i) => i.message.includes('muvozanatda emas'))).toBe(true);
  });

  it('manbasiz va xavfsizlik eslatmasiz reaksiyani rad etadi', () => {
    const broken = structuredClone(reactions) as unknown as Record<string, unknown>[];
    broken[1]!.sources = [];
    delete broken[1]!.safetyUz;
    const issues = validateDataset(substances, broken, reagents, labworks);
    expect(issues.some((i) => i.message.includes('manba'))).toBe(true);
    expect(issues.some((i) => i.message.includes('xavfsizlik'))).toBe(true);
  });

  it('noto‘g‘ri molyar massani aniqlaydi', () => {
    const broken = structuredClone(substances);
    broken[0]!.molarMass = 40;
    expect(validateDataset(broken, reactions, reagents, labworks).some((i) => i.message.includes('molyar massa'))).toBe(true);
  });

  it('tasdiqlangan reaksiyada review majburiy', () => {
    const broken = structuredClone(reactions);
    broken[0]!.status = 'tasdiqlangan';
    expect(validateDataset(substances, broken, reagents, labworks).some((i) => i.message.includes('review'))).toBe(true);
  });

  it('ishlab chiqarishda faqat tasdiqlanganlar ko‘rinadi', () => {
    const all = reactions as unknown as ReactionDef[];
    expect(visibleReactions(all, false)).toHaveLength(all.filter((r) => r.status === 'tasdiqlangan').length);
    expect(visibleReactions(all, true)).toHaveLength(all.length);
  });
});
