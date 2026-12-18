/** CI va lokal tekshiruv: npm run validate:data */
import { mergeData } from '../src/infrastructure/catalog';
import cautions from '../src/data/generated/cautions.json';
import reagents from '../src/data/reagents.json';
import labworks from '../src/data/labworks.json';
import { validateDataset, validateTranslations } from '../src/domain/lab/validation';
import elements from '../src/data/elements.json';
import elementsI18n from '../src/data/elements.i18n.json';
import { validateElements } from '../src/domain/periodic/validation';
import { ATOMIC_MASS } from '../src/domain/chemistry/molarMass';
import type { LabWorkDef, ReactionDef, ReagentDef, Substance } from '../src/domain/lab/types';

// Formula hisob-kitobidagi atom massalari davriy jadval bilan mos bo'lishi kerak
const massIssues = Object.entries(ATOMIC_MASS).flatMap(([sym, m]) => {
  const e = (elements as { symbol: string; mass: number }[]).find((x) => x.symbol === sym);
  return !e ? [{ where: `mass:${sym}`, message: 'davriy jadvalda yo‘q' }] : Math.abs(e.mass - m) > 0.01 ? [{ where: `mass:${sym}`, message: `${m} ≠ jadvaldagi ${e.mass}` }] : [];
});
// Curated + qoidalar generatori natijasi birga tekshiriladi
const { substances, reactions, translations } = mergeData();
const subIds = new Set(substances.map((s) => s.id));
const cautionIssues = (cautions as { id: string; substances: string[] }[]).flatMap((c) =>
  c.substances.every((id) => subIds.has(id)) ? [] : [{ where: `caution:${c.id}`, message: 'noma’lum modda' }]);
const issues = [
  ...cautionIssues,
  ...validateElements(elements, elementsI18n),
  ...massIssues,
  ...validateDataset(substances, reactions, reagents, labworks),
  ...validateTranslations(substances as Substance[], reactions as ReactionDef[], reagents as ReagentDef[], labworks as LabWorkDef[], translations),
];
const counts = reactions.reduce<Record<string, number>>((a, r) => ({ ...a, [r.status]: (a[r.status] ?? 0) + 1 }), {});
const gen = reactions.filter((r) => r.generated).length;
console.log(`Moddalar: ${substances.length}, reaksiyalar: ${reactions.length} (qoidalardan: ${gen}) ${JSON.stringify(counts)}, ehtiyotkor juftliklar: ${cautions.length}, reaktivlar: ${reagents.length}, lab ishlari: ${labworks.length}, elementlar: ${elements.length}`);
if (issues.length) {
  for (const i of issues) console.error(`✗ ${i.where}: ${i.message}`);
  process.exit(1);
}
console.log('✓ Barcha ma’lumotlar tekshiruvdan o‘tdi (balans, zaryad, stexiometriya, molyar massa, manbalar, ru/en tarjimalar).');
