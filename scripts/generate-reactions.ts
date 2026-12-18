/**
 * Qoidalar asosida reaksiyalarni yaratish:
 *   npm run generate:reactions
 * Natija: src/data/generated/{substances,reactions,cautions,translations}.json
 * Ustoz allaqachon tasdiqlagan yozuvlarning statusi va review maydoni saqlanib qoladi.
 * So'ng: npm run validate:data && npm test
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { generateReactions } from '../src/domain/rules/generate';
import type { ReactionDef, ReagentDef, Substance } from '../src/domain/lab/types';

const dataDir = resolve(import.meta.dirname, '../src/data');
const outDir = resolve(dataDir, 'generated');
const read = <T>(p: string): T => JSON.parse(readFileSync(p, 'utf8')) as T;

const translations = read<{ ru: { substances: Record<string, { name: string }> }; en: { substances: Record<string, { name: string }> } }>(resolve(dataDir, 'translations.json'));
const out = generateReactions({
  substances: read<Substance[]>(resolve(dataDir, 'substances.json')),
  reactions: read<ReactionDef[]>(resolve(dataDir, 'reactions.json')),
  reagents: read<ReagentDef[]>(resolve(dataDir, 'reagents.json')),
  names: { ru: translations.ru.substances, en: translations.en.substances },
});

// Oldingi tekshiruv natijalarini saqlash (qayta yaratilganda tasdiq yo'qolmasin)
const rxPath = resolve(outDir, 'reactions.json');
const prev = existsSync(rxPath) ? read<ReactionDef[]>(rxPath) : [];
const prevById = new Map(prev.map((r) => [r.id, r]));
const reactions = out.reactions.map((r) => {
  const p = prevById.get(r.id);
  if (p && p.status !== 'tekshiruvda') {
    // tenglama o'zgargan bo'lsa — qayta tekshiruvga
    const same = JSON.stringify([p.reactants, p.products]) === JSON.stringify([r.reactants, r.products]);
    if (same) return { ...r, status: p.status, ...(p.review ? { review: p.review } : {}) };
  }
  return r;
});

mkdirSync(outDir, { recursive: true });
const write = (name: string, v: unknown) => writeFileSync(resolve(outDir, name), JSON.stringify(v) + '\n');
write('substances.json', out.substances);
write('reactions.json', reactions);
write('cautions.json', out.cautions);
write('translations.json', out.translations);

const byRule = new Map<string, number>();
for (const r of reactions) byRule.set(r.generated!.rule, (byRule.get(r.generated!.rule) ?? 0) + 1);
console.log(`✓ moddalar: ${out.substances.length}, reaksiyalar: ${reactions.length}, ehtiyotkor juftliklar: ${out.cautions.length}`);
console.log('  qoidalar bo‘yicha:', Object.fromEntries(byRule));
