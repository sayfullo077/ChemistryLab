/**
 * Ma'lumotlar manbasi (JSON). Yangi reaksiya / laboratoriya ishi qo'shish uchun
 * faqat src/data/*.json fayllarini tahrirlang — kod o'zgarmaydi.
 */
import substancesJson from '../data/substances.json';
import reactionsJson from '../data/reactions.json';
import reagentsJson from '../data/reagents.json';
import labworksJson from '../data/labworks.json';
import translationsJson from '../data/translations.json';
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
  /** Tasdiqlanmagan yozuvlar ko'rsatilyaptimi (faqat ishlab chiqish rejimida) */
  readonly showingUnreviewed: boolean;
}

export function buildCatalog(allowUnreviewed: boolean): Catalog {
  const issues = [
    ...validateDataset(substancesJson, reactionsJson, reagentsJson, labworksJson),
    ...validateTranslations(substancesJson as Substance[], reactionsJson as ReactionDef[], reagentsJson as ReagentDef[], labworksJson as LabWorkDef[], translationsJson),
  ];
  const substances = new Map((substancesJson as Substance[]).map((s) => [s.id, s]));
  // Xatoli yozuvlar hech qachon ilovaga tushmaydi
  const bad = new Set(issues.filter((i) => i.where.startsWith('reaction:')).map((i) => i.where.slice('reaction:'.length)));
  const reactions = visibleReactions(reactionsJson as ReactionDef[], allowUnreviewed).filter((r) => !bad.has(r.id));
  const labWorks = (labworksJson as LabWorkDef[]).filter((l) => l.status === 'tasdiqlangan' || allowUnreviewed);
  return {
    substances,
    reactions,
    reagents: reagentsJson as ReagentDef[],
    labWorks,
    issues,
    translations: translationsJson as Partial<Record<Lang, TranslationPack>>,
    showingUnreviewed: allowUnreviewed,
  };
}

/**
 * Prototip bosqichida hamma reaksiyalar "tekshiruvda". O'qituvchi tasdiqlagach
 * VITE_SHOW_UNREVIEWED=false qilib qo'yiladi (yoki .env faylidan o'chiriladi).
 */
const flag = import.meta.env.VITE_SHOW_UNREVIEWED as string | undefined;
export const catalog: Catalog = buildCatalog(flag === undefined ? true : flag === 'true');
