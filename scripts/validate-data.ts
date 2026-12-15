/** CI va lokal tekshiruv: npm run validate:data */
import substances from '../src/data/substances.json';
import reactions from '../src/data/reactions.json';
import reagents from '../src/data/reagents.json';
import labworks from '../src/data/labworks.json';
import translations from '../src/data/translations.json';
import { validateDataset, validateTranslations } from '../src/domain/lab/validation';
import type { LabWorkDef, ReactionDef, ReagentDef, Substance } from '../src/domain/lab/types';

const issues = [
  ...validateDataset(substances, reactions, reagents, labworks),
  ...validateTranslations(substances as Substance[], reactions as ReactionDef[], reagents as ReagentDef[], labworks as LabWorkDef[], translations),
];
const counts = reactions.reduce<Record<string, number>>((a, r) => ({ ...a, [r.status]: (a[r.status] ?? 0) + 1 }), {});
console.log(`Moddalar: ${substances.length}, reaksiyalar: ${reactions.length} ${JSON.stringify(counts)}, reaktivlar: ${reagents.length}, lab ishlari: ${labworks.length}`);
if (issues.length) {
  for (const i of issues) console.error(`✗ ${i.where}: ${i.message}`);
  process.exit(1);
}
console.log('✓ Barcha ma’lumotlar tekshiruvdan o‘tdi (balans, zaryad, stexiometriya, molyar massa, manbalar, ru/en tarjimalar).');
