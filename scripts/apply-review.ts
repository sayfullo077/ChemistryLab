/**
 * Ustoz tekshiruvi hisobotini ma'lumotlarga qo'llash:
 *   npm run review:apply -- ~/Downloads/kimyolab-review-2026-12-16.json
 * So'ng: npm run validate:data && npm test
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { applyReviewReport, parseReviewReport } from '../src/application/review';

const file = process.argv[2];
if (!file) {
  console.error('Foydalanish: npm run review:apply -- <hisobot.json>');
  process.exit(1);
}
const rep = parseReviewReport(JSON.parse(readFileSync(resolve(file), 'utf8')));
if (typeof rep === 'string') {
  console.error(`✗ Hisobot noto‘g‘ri: ${rep}`);
  process.exit(1);
}
const dataDir = resolve(import.meta.dirname, '../src/data');
const rxPath = resolve(dataDir, 'reactions.json');
const lwPath = resolve(dataDir, 'labworks.json');
const res = applyReviewReport(rep, JSON.parse(readFileSync(rxPath, 'utf8')), JSON.parse(readFileSync(lwPath, 'utf8')));
writeFileSync(rxPath, JSON.stringify(res.reactions, null, 2) + '\n');
writeFileSync(lwPath, JSON.stringify(res.labWorks, null, 2) + '\n');
console.log(`Tekshiruvchi: ${rep.reviewer}${rep.org ? ` (${rep.org})` : ''}, sana: ${rep.date}`);
for (const l of res.log) console.log(l);
console.log('Endi: npm run validate:data && npm test');
