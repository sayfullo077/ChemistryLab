/** Domain turlari — laboratoriya modeli. Freymvorkdan mustaqil. */

export type Phase = 's' | 'l' | 'aq' | 'g';

/** Taxminiy muhit (0,1–1 M eritmalar uchun). */
export type PhClass = 'veryAcidic' | 'acidic' | 'neutral' | 'weaklyBasic' | 'basic';

export type ReviewStatus = 'qoralama' | 'tekshiruvda' | 'tasdiqlangan';

export interface SourceRef {
  readonly title: string;
  readonly url?: string;
}

/** Har bir muhitdagi rang: #rrggbb yoki "none" (rangsiz). */
export interface IndicatorColors {
  readonly veryAcidic: string;
  readonly acidic: string;
  readonly neutral: string;
  readonly weaklyBasic: string;
  readonly basic: string;
}

export interface Substance {
  readonly id: string;
  readonly formula: string;
  readonly nameUz: string;
  readonly phase: Phase;
  /** Moddaning (eritma yoki qattiq holdagi) rangi, #rrggbb; rangsiz bo'lsa yo'q. */
  readonly color?: string;
  readonly ph?: PhClass;
  /** Molyar massa ma'lumotnomadan (g/mol) — avtomatik tekshiruvda formuladan hisoblangani bilan solishtiriladi. */
  readonly molarMass: number;
  readonly indicator?: IndicatorColors;
  readonly hazardUz?: string;
  readonly sources: readonly SourceRef[];
}

export interface StoichTerm {
  readonly substance: string; // Substance.id
  readonly coef: number;
}

export type HeatEffect = 'ekzotermik' | 'endotermik' | 'sezilarsiz';

export interface ReactionDef {
  readonly id: string;
  readonly titleUz: string;
  readonly type: string;
  readonly status: ReviewStatus;
  readonly priority: number;
  readonly reactants: readonly StoichTerm[];
  readonly products: readonly StoichTerm[];
  /** Qisqartirilgan ion tenglama, masalan "Ag^+ + Cl^- -> AgCl" */
  readonly ionicEquation?: string;
  readonly conditions: {
    readonly minTempC?: number;
    readonly catalyst?: string;
    readonly concentrationUz?: string;
    readonly noteUz?: string;
  };
  readonly observation: {
    readonly textUz: string;
    readonly heat: HeatEffect;
    /** Faqat ma'lumotnomada aniq qiymat bo'lsa: reaksiya entalpiyasi, kJ/mol (reaksiya birligiga). */
    readonly deltaH_kJ?: number;
  };
  readonly safetyUz: string;
  readonly sources: readonly SourceRef[];
  readonly review?: { readonly reviewer: string; readonly date: string };
  /**
   * Sekin boradigan reaksiya (masalan, metall + kislota): 20 °C dagi yarim o'tish vaqti, s.
   * Ko'rgazmali (ta'limiy) qiymat — har +10 °C da tezlik ~2 marta oshadi (Vant-Goff qoidasi).
   * Yo'q bo'lsa — reaksiya aralashtirilganda bir zumda boradi (ion almashinish).
   */
  readonly kinetics?: { readonly halfLifeS: number };
  /** Qoidalar asosida yaratilgan (scripts/generate-reactions.ts) — qaysi qoida bo'yicha */
  readonly generated?: { readonly rule: string };
}

export type ReagentForm = 'solution' | 'solid' | 'indicator';
export type ReagentCategory = 'kislota' | 'asos' | 'tuz' | 'metall' | 'oksid' | 'indikator';

export interface ReagentDef {
  readonly id: string;
  readonly substance: string;
  readonly form: ReagentForm;
  /** solution: mol/L */
  readonly concentrationM?: number;
  /** solid: bitta porsiya, mmol */
  readonly portionMmol?: number;
  readonly labelUz: string;
  readonly category: ReagentCategory;
}

export interface LabWorkStep {
  readonly textUz: string;
  /** Bosqich avtomatik bajarilgan deb belgilanadi, agar shu reaksiya kuzatilsa */
  readonly completeWhen?: { readonly reaction: string };
}

export interface LabWorkDef {
  readonly id: string;
  readonly titleUz: string;
  readonly grade: number;
  readonly status: ReviewStatus;
  readonly goalUz: string;
  readonly reagents: readonly string[];
  readonly steps: readonly LabWorkStep[];
  readonly expectedReactions: readonly string[];
  /** Taxminiy davomiyligi, daqiqa (katalog kartasi uchun) */
  readonly durationMin?: number;
  /** Murakkablik: 1 — oson, 2 — o'rta, 3 — murakkab */
  readonly level?: 1 | 2 | 3;
  /** Qisqa nazariya (tajribadan oldin o'qiladi) */
  readonly theoryUz?: string;
  /** Yakuniy nazorat savollari */
  readonly quiz?: readonly QuizQuestion[];
  /** Tasdiqlagan o'qituvchi (status "tasdiqlangan" bo'lsa majburiy) */
  readonly review?: { readonly reviewer: string; readonly date: string };
}

export interface QuizQuestion {
  readonly qUz: string;
  readonly optionsUz: readonly string[];
  /** To'g'ri javob indeksi (0 dan) */
  readonly answer: number;
  readonly explainUz?: string;
}

/** Qo'llab-quvvatlanadigan tillar. O'zbek tili — asosiy (ma'lumotlarning o'zida). */
export type Lang = 'uz' | 'ru' | 'en';

/** Bir til uchun tarjimalar to'plami (src/data/translations.json). */
export interface TranslationPack {
  readonly substances: Readonly<Record<string, { readonly name: string; readonly hazard?: string }>>;
  readonly reagents: Readonly<Record<string, string>>;
  readonly reactions: Readonly<Record<string, {
    readonly title: string;
    readonly type: string;
    readonly observation: string;
    readonly safety: string;
    readonly concentration?: string;
    readonly note?: string;
  }>>;
  readonly labworks: Readonly<Record<string, {
    readonly title: string;
    readonly goal: string;
    readonly steps: readonly string[];
    readonly theory?: string;
    readonly quiz?: readonly { readonly q: string; readonly options: readonly string[]; readonly explain?: string }[];
  }>>;
}

/** Idish ichidagi moddalar: substanceId -> mmol */
export type Contents = Readonly<Record<string, number>>;
