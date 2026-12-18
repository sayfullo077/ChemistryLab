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
const genPath = resolve(dataDir, 'generated/reactions.json');
const lwPath = resolve(dataDir, 'labworks.json');
const curated = JSON.parse(readFileSync(rxPath, 'utf8')) as { id: string }[];
const generated = JSON.parse(readFileSync(genPath, 'utf8')) as { id: string }[];
// Curated va qoidalardan yaratilgan reaksiyalar birga ko'rib chiqiladi, so'ng o'z fayliga qaytadi
const res = applyReviewReport(rep, [...curated, ...generated] as never, JSON.parse(readFileSync(lwPath, 'utf8')));
const genIds = new Set(generated.map((r) => r.id));
const all = res.reactions as unknown as { id: string }[];
writeFileSync(rxPath, JSON.stringify(all.filter((r) => !genIds.has(r.id)), null, 2) + '\n');
writeFileSync(genPath, JSON.stringify(all.filter((r) => genIds.has(r.id))) + '\n');
writeFileSync(lwPath, JSON.stringify(res.labWorks, null, 2) + '\n');
console.log(`Tekshiruvchi: ${rep.reviewer}${rep.org ? ` (${rep.org})` : ''}, sana: ${rep.date}`);
for (const l of res.log) console.log(l);
console.log('Endi: npm run validate:data && npm test');
