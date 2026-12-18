import type { ElementDef } from './types';

export interface ElementIssue { readonly where: string; readonly message: string }

const CATS = new Set(['alkali', 'alkaline-earth', 'transition', 'post-transition', 'metalloid', 'nonmetal', 'halogen', 'noble-gas', 'lanthanide', 'actinide', 'unknown']);

/**
 * Davriy jadval ma'lumotlari tekshiruvi: 118 element ketma-ket, belgilar va kataklar takrorlanmaydi,
 * izotoplar ulushi ~100 %, elektron qavatlar yig'indisi = Z, tarjimalar to'liq.
 */
export function validateElements(raw: unknown, i18n: unknown): ElementIssue[] {
  const issues: ElementIssue[] = [];
  const err = (where: string, message: string) => issues.push({ where, message });
  if (!Array.isArray(raw)) return [{ where: 'elements', message: 'massiv emas' }];
  const list = raw as ElementDef[];
  if (list.length !== 118) err('elements', `118 ta element kutilgan, ${list.length} ta bor`);
  const symbols = new Set<string>();
  const cells = new Set<string>();
  list.forEach((e, i) => {
    const w = `element:${e.symbol ?? i}`;
    if (e.z !== i + 1) err(w, `tartib raqami ${i + 1} bo‘lishi kerak`);
    if (!/^[A-Z][a-z]{0,2}$/.test(e.symbol)) err(w, 'belgi noto‘g‘ri');
    if (symbols.has(e.symbol)) err(w, 'belgi takrorlangan');
    symbols.add(e.symbol);
    const cell = `${e.x}:${e.y}`;
    if (cells.has(cell)) err(w, 'jadval katagi takrorlangan');
    cells.add(cell);
    if (!(e.x >= 1 && e.x <= 18 && e.y >= 1 && e.y <= 10)) err(w, 'joylashuv noto‘g‘ri');
    if (!(e.mass > 0)) err(w, 'massa noto‘g‘ri');
    if (!CATS.has(e.category)) err(w, 'kategoriya noto‘g‘ri');
    if (!e.nameUz || !e.nameRu || !e.nameEn) err(w, 'nomi 3 tilda bo‘lishi kerak');
    if (e.shells.reduce((a, b) => a + b, 0) !== e.z) err(w, 'elektron qavatlari yig‘indisi Z ga teng emas');
    if (e.isotopes.length) {
      const sum = e.isotopes.reduce((a, b) => a + b.abundance, 0);
      if (Math.abs(sum - 100) > 0.1) err(w, `izotoplar ulushi yig‘indisi ${sum.toFixed(3)} %`);
      if (!e.radioactive && Math.abs(e.isotopes.reduce((a, b) => a + b.A * b.abundance / 100, 0) - e.mass) > 1) err(w, 'izotoplar o‘rtacha massasi atom massasiga mos emas');
    } else if (!e.radioactive) err(w, 'barqaror element uchun izotoplar yo‘q');
    if (e.meltK !== null && e.boilK !== null && e.meltK > e.boilK && e.symbol !== 'As') err(w, 'suyuqlanish harorati qaynashdan yuqori');
  });
  const tr = (i18n ?? {}) as Record<string, Record<string, { about?: string; uses?: string }>>;
  for (const lang of ['ru', 'en']) {
    for (const e of list) {
      if (!e.aboutUz) continue;
      const t = tr[lang]?.[String(e.z)];
      if (!t?.about || !t?.uses) err(`i18n:${lang}:element:${e.symbol}`, 'tavsif tarjimasi yo‘q');
    }
  }
  return issues;
}
