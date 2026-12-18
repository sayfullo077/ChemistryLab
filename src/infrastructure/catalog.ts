/**
 * Ma'lumotlar manbasi (JSON). Yangi reaksiya / laboratoriya ishi qo'shish uchun
 * faqat src/data/*.json fayllarini tahrirlang — kod o'zgarmaydi.
 */
import substancesJson from '../data/substances.json';
import reactionsJson from '../data/reactions.json';
import reagentsJson from '../data/reagents.json';
import labworksJson from '../data/labworks.json';
import translationsJson from '../data/translations.json';
// Qoidalar generatori natijasi (npm run generate:reactions) — hammasi ustoz tekshiruvidan o'tadi
import genSubstancesJson from '../data/generated/substances.json';
import genReactionsJson from '../data/generated/reactions.json';
import genCautionsJson from '../data/generated/cautions.json';
import genTranslationsJson from '../data/generated/translations.json';
import type { CautionRule } from '../domain/lab/engine';
import { validateDataset, validateTranslations, visibleReactions, type ValidationIssue } from '../domain/lab/validation';
import type { Lang, LabWorkDef, ReactionDef, ReagentDef, Substance, TranslationPack } from '../domain/lab/types';

export interface Catalog {
  readonly substances: ReadonlyMap<string, Substance>;
  readonly reactions: readonly ReactionDef[];
  readonly reagents: readonly ReagentDef[];
  readonly labWorks: readonly LabWorkDef[];
  readonly issues: readonly ValidationIssue[];
  /** ru/en tarjimalari (o'zbekcha matn ma'lumotlarning o'zida) */
  readonly translations: Readonly<Partial<Record<Lang, TranslationPack>>>;
  /** Ishonchli qoida yo'q juftliklar — natija o'rniga ehtiyotkor javob */
  readonly cautions: readonly CautionRule[];
  /** Qoidalardan yaratilgan reaksiyalar soni */
  readonly generatedCount: number;
  /** Tasdiqlanmagan yozuvlar ko'rsatilyaptimi (faqat ishlab chiqish rejimida) */
  readonly showingUnreviewed: boolean;
}

type Pack = Record<string, Record<string, unknown>>;
/** Curated va yaratilgan tarjimalarni birlashtirish (curated ustun) */
export function mergePacks(a: Readonly<Record<string, unknown>>, b: Readonly<Record<string, unknown>>): Record<string, Pack> {
  const out: Record<string, Pack> = {};
  for (const lang of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const pa = (a[lang] ?? {}) as Pack;
    const pb = (b[lang] ?? {}) as Pack;
    const merged: Pack = {};
    for (const sec of new Set([...Object.keys(pa), ...Object.keys(pb)])) merged[sec] = { ...(pb[sec] ?? {}), ...(pa[sec] ?? {}) };
    out[lang] = merged;
  }
  return out;
}

/** Curated + yaratilgan ma'lumotlar (curated id ustun) */
export function mergeData(): { substances: Substance[]; reactions: ReactionDef[]; translations: Record<string, Pack> } {
  const cur = substancesJson as Substance[];
  const ids = new Set(cur.map((s) => s.id));
  const rx = reactionsJson as ReactionDef[];
  const rxIds = new Set(rx.map((r) => r.id));
  return {
    substances: [...cur, ...(genSubstancesJson as Substance[]).filter((s) => !ids.has(s.id))],
    reactions: [...rx, ...(genReactionsJson as ReactionDef[]).filter((r) => !rxIds.has(r.id))],
    translations: mergePacks(translationsJson, genTranslationsJson),
  };
}

export function buildCatalog(allowUnreviewed: boolean): Catalog {
  const data = mergeData();
  const issues = [
    ...validateDataset(data.substances, data.reactions, reagentsJson, labworksJson),
    ...validateTranslations(data.substances, data.reactions, reagentsJson as ReagentDef[], labworksJson as LabWorkDef[], data.translations),
  ];
  const substances = new Map(data.substances.map((s) => [s.id, s]));
  // Xatoli yozuvlar hech qachon ilovaga tushmaydi
  const bad = new Set(issues.filter((i) => i.where.startsWith('reaction:')).map((i) => i.where.slice('reaction:'.length)));
  const reactions = visibleReactions(data.reactions, allowUnreviewed).filter((r) => !bad.has(r.id));
  const labWorks = (labworksJson as LabWorkDef[]).filter((l) => l.status === 'tasdiqlangan' || allowUnreviewed);
  return {
    substances,
    reactions,
    reagents: reagentsJson as ReagentDef[],
    labWorks,
    issues,
    translations: data.translations as unknown as Partial<Record<Lang, TranslationPack>>,
    cautions: (genCautionsJson as unknown as CautionRule[]).filter((c) => c.substances.every((id) => substances.has(id))),
    generatedCount: reactions.filter((r) => r.generated).length,
    showingUnreviewed: allowUnreviewed,
  };
}

/**
 * Prototip bosqichida hamma reaksiyalar "tekshiruvda". O'qituvchi tasdiqlagach
 * VITE_SHOW_UNREVIEWED=false qilib qo'yiladi (yoki .env faylidan o'chiriladi).
 */
const flag = import.meta.env.VITE_SHOW_UNREVIEWED as string | undefined;
export const catalog: Catalog = buildCatalog(flag === undefined ? true : flag === 'true');
