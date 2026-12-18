/**
 * Qoidalar asosida reaksiyalar generatori (toza funksiya, freymvorkdan mustaqil).
 *
 * Kirish: qo'lda yozilgan (curated) moddalar, reaksiyalar va reaktivlar.
 * Chiqish: yangi mahsulot moddalari, reaksiyalar (hammasi "tekshiruvda"), ehtiyotkor holatlar
 * ro'yxati va ru/en tarjimalari. Har bir tenglama avtomatik tenglashtiriladi; validatsiya
 * (massa + zaryad saqlanishi, stexiometriya) keyin baribir alohida tekshiradi.
 *
 * Qoidalar: eruvchanlik jadvali (cho'kma, gaz, suv), metallarning faollik qatori,
 * asosli oksid / erimaydigan asos / karbonat + kislota, ammoniy tuzlari + ishqor,
 * amfoter gidroksidlar, birgalikdagi gidroliz, Fe³⁺/Cu²⁺ + I⁻ (oksidlanish-qaytarilish).
 * Ishonchli qoida bo'lmagan holatlar "ehtiyotkor javob" ro'yxatiga tushadi — natija o'ylab topilmaydi.
 */
import { molarMass } from '../chemistry/molarMass';
import type { PhClass, Phase, ReactionDef, ReagentDef, SourceRef, StoichTerm, Substance } from '../lab/types';
import { balance, gcd } from './balance';
import {
  ACID_NAMES, ACIDIC_CATIONS, ANIONS, AMPHOTERIC, CATIONS, CATION_TO_METAL, DEPOSIT_LOOK, METALS, METAL_TO_CATION,
  OXIDIZING_ACID_ANIONS, SOLUTION_LOOK, STRONG_BASE_CATIONS, activityIndex, precipInfo, solubility, tri, type Ion, type Sol, type Tri,
} from './ions';

export type CautionReason = 'slightlySoluble' | 'noData' | 'hno3Metal' | 'alFilm' | 'complexRedox';
export interface CautionDef {
  readonly id: string;
  /** Ikkala modda idishda bo'lsa — ehtiyotkor javob */
  readonly substances: readonly [string, string];
  readonly reason: CautionReason;
}

export interface GeneratedTr {
  substances: Record<string, { name: string; hazard?: string }>;
  reactions: Record<string, { title: string; type: string; observation: string; safety: string; concentration?: string; note?: string }>;
}
export interface GeneratedData {
  readonly substances: Substance[];
  readonly reactions: ReactionDef[];
  readonly cautions: CautionDef[];
  readonly translations: { ru: GeneratedTr; en: GeneratedTr };
}

export interface CuratedInput {
  readonly substances: readonly Substance[];
  readonly reactions: readonly ReactionDef[];
  readonly reagents: readonly ReagentDef[];
  /** Mavjud tarjimalar (curated moddalar nomlari ru/en) */
  readonly names: { ru: Record<string, { name: string }>; en: Record<string, { name: string }> };
}

// ---------------------------------------------------------------- yordamchilar
const SUBS = '₀₁₂₃₄₅₆₇₈₉';
/** "Cu(OH)2" -> "Cu(OH)₂" (matn uchun) */
export const pretty = (f: string) => f.replace(/([A-Za-z)\]])(\d+)/g, (_, a: string, d: string) => a + [...d].map((c) => SUBS[Number(c)]).join(''));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fem = (s: string) => s.replace(/(ый|ой)$/, 'ая').replace(/ий$/, 'яя');
const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const clean = (s: string) => s.replace(/\s\([^)]*\)/g, '').trim();
const idOf = (formula: string) => formula.toLowerCase().replace(/[()[\]]/g, '');
const LANGS = ['uz', 'ru', 'en'] as const;
type L = (typeof LANGS)[number];
const map3 = (fn: (l: L) => string): Tri => tri(fn('uz'), fn('ru'), fn('en'));

const CAT = new Map(CATIONS.map((c) => [c.id, c]));
const AN = new Map(ANIONS.map((a) => [a.id, a]));

function part(ion: Ion, n: number): string {
  if (n === 1) return ion.formula;
  return ion.poly ? `(${ion.formula})${n}` : `${ion.formula}${n}`;
}
/** Kation va aniondan neytral birikma formulasi: Al + SO4 -> Al2(SO4)3 */
export function compound(cationId: string, anionId: string): string {
  const c = CAT.get(cationId)!;
  const a = AN.get(anionId)!;
  const zc = c.charge;
  const za = -a.charge;
  const l = (zc * za) / gcd(zc, za);
  return part(c, l / zc) + part(a, l / za);
}
const ionCounts = (cationId: string, anionId: string) => {
  const zc = CAT.get(cationId)!.charge;
  const za = -AN.get(anionId)!.charge;
  const l = (zc * za) / gcd(zc, za);
  return { nc: l / zc, na: l / za };
};
const ionStr = (formula: string, charge: number) => `${formula}^${Math.abs(charge) > 1 ? Math.abs(charge) : ''}${charge > 0 ? '+' : '-'}`;

/** Kuchli elektrolitning ionlari ("Al2(SO4)3" -> 2 Al^3+, 3 SO4^2-); jadvalda bo'lmasa null */
export function dissociate(formula: string): { ion: string; n: number }[] | null {
  const d = DECOMP.get(formula);
  if (!d) return null;
  const { nc, na } = ionCounts(d.c, d.a);
  const c = CAT.get(d.c)!; const a = AN.get(d.a)!;
  return [{ ion: ionStr(c.formula, c.charge), n: nc }, { ion: ionStr(a.formula, a.charge), n: na }];
}

/** Birikmani ionlarga ajratish (formula -> kation/anion), jadvaldagi barcha juftliklar */
const DECOMP = new Map<string, { c: string; a: string }>();
for (const c of CATIONS) for (const a of ANIONS) {
  if (c.id === 'H' && a.id === 'OH') continue;
  DECOMP.set(compound(c.id, a.id), { c: c.id, a: a.id });
}
const OXIDES: Readonly<Record<string, string>> = { CuO: 'Cu', MgO: 'Mg', Ag2O: 'Ag', ZnO: 'Zn' };
const COMPLEX = (cat: string, metal: string) => {
  const c = CAT.get(cat)!;
  const charge = metal === 'Zn' ? -2 : -1;
  const anion = `[${metal}(OH)4]`;
  const n = -charge / c.charge;
  return { formula: (n === 1 ? c.formula : `${c.formula}${n}`) + anion, anion, charge, n };
};

/** Maxsus moddalar (jadvaldan tashqari) */
const SPECIAL: Readonly<Record<string, { name: Tri; phase: Phase; color?: string; ph?: PhClass }>> = {
  H2O: { name: tri('Suv', 'Вода', 'Water'), phase: 'l' },
  CO2: { name: tri('Karbonat angidrid', 'Углекислый газ', 'Carbon dioxide'), phase: 'g' },
  H2: { name: tri('Vodorod', 'Водород', 'Hydrogen'), phase: 'g' },
  NH3: { name: tri('Ammiak', 'Аммиак', 'Ammonia'), phase: 'g' },
  I2: { name: tri('Yod', 'Иод', 'Iodine'), phase: 'aq', color: '#9a5b1e' },
  Ag2O: { name: tri('Kumush(I) oksid', 'Оксид серебра(I)', 'Silver(I) oxide'), phase: 's', color: precipInfo('Ag2O').color },
  CuI: { name: tri('Mis(I) yodid', 'Иодид меди(I)', 'Copper(I) iodide'), phase: 's', color: precipInfo('CuI').color },
  'Cu2(OH)2CO3': { name: tri('Mis(II) gidroksokarbonat (malaxit)', 'Гидроксокарбонат меди(II) (малахит)', 'Basic copper(II) carbonate (malachite)'), phase: 's', color: precipInfo('Cu2(OH)2CO3').color },
  CuO: { name: tri('Mis(II) oksid', 'Оксид меди(II)', 'Copper(II) oxide'), phase: 's', color: '#1b1b1b' },
  MgO: { name: tri('Magniy oksid', 'Оксид магния', 'Magnesium oxide'), phase: 's', color: '#f4f4f2' },
};

// ---------------------------------------------------------------- manbalar
const SRC_SOL: SourceRef = { title: 'Kimyo darsligi (8–9-sinf) — “Kislota, asos va tuzlarning suvda eruvchanligi” jadvali' };
const SRC_ION: SourceRef = { title: 'Kimyo darsligi, 9-sinf — “Elektrolitik dissotsilanish. Ion almashinish reaksiyalari”' };
const SRC_ACT: SourceRef = { title: 'CRC Handbook of Chemistry and Physics — Electrochemical Series (metallarning faollik qatori)' };
const SRC_ATKINS: SourceRef = { title: 'Atkins’ Physical Chemistry — kuchli kislota va kuchli asosning neytrallanish entalpiyasi ≈ −57 kJ/mol' };
const SRC_GEN: SourceRef = { title: 'KimyoLab qoidalar generatori (scripts/generate-reactions.ts) — ustoz tasdig‘i talab qilinadi' };
const pubchem = (formula: string): SourceRef => ({ title: `PubChem: ${formula}`, url: `https://pubchem.ncbi.nlm.nih.gov/#query=${encodeURIComponent(formula)}` });

// ---------------------------------------------------------------- qoidalar matnlari
type Rule = 'nt' | 'pr' | 'ma' | 'ds' | 'co' | 'am' | 'hy' | 'rx' | 'ox' | 'dh' | 'af' | 'ab';
const RULE: Readonly<Record<Rule, { prefix: Tri; type: Tri; priority: number }>> = {
  nt: { prefix: tri('Neytrallanish', 'Нейтрализация', 'Neutralization'), type: tri('almashinish (neytrallanish)', 'обмен (нейтрализация)', 'exchange (neutralization)'), priority: 1 },
  pr: { prefix: tri('Cho‘kma', 'Осадок', 'Precipitate'), type: tri('almashinish (cho‘kma hosil bo‘lishi)', 'обмен (образование осадка)', 'exchange (precipitation)'), priority: 5 },
  ma: { prefix: tri('Metall + kislota', 'Металл + кислота', 'Metal + acid'), type: tri('o‘rin olish (metall + kislota)', 'замещение (металл + кислота)', 'single displacement (metal + acid)'), priority: 6 },
  ds: { prefix: tri('Metallning siqib chiqarilishi', 'Вытеснение металла', 'Metal displacement'), type: tri('o‘rin olish (faolroq metall siqib chiqaradi)', 'замещение (более активный металл вытесняет)', 'single displacement (more active metal)'), priority: 7 },
  co: { prefix: tri('Gaz ajralishi', 'Выделение газа', 'Gas evolution'), type: tri('almashinish (gaz ajralishi)', 'обмен (выделение газа)', 'exchange (gas evolution)'), priority: 3 },
  am: { prefix: tri('Ammiak ajralishi', 'Выделение аммиака', 'Ammonia release'), type: tri('almashinish (ammiak ajralishi)', 'обмен (выделение аммиака)', 'exchange (ammonia release)'), priority: 3 },
  hy: { prefix: tri('Birgalikdagi gidroliz', 'Совместный гидролиз', 'Mutual hydrolysis'), type: tri('birgalikdagi gidroliz', 'совместный гидролиз', 'mutual hydrolysis'), priority: 5 },
  rx: { prefix: tri('Oksidlanish-qaytarilish', 'ОВР', 'Redox'), type: tri('oksidlanish-qaytarilish', 'окислительно-восстановительная', 'redox'), priority: 5 },
  ox: { prefix: tri('Oksid + kislota', 'Оксид + кислота', 'Oxide + acid'), type: tri('asosli oksid + kislota', 'основный оксид + кислота', 'basic oxide + acid'), priority: 7 },
  dh: { prefix: tri('Cho‘kmaning erishi', 'Растворение осадка', 'Precipitate dissolves'), type: tri('almashinish (erimaydigan asos + kislota)', 'обмен (нерастворимое основание + кислота)', 'exchange (insoluble base + acid)'), priority: 6 },
  af: { prefix: tri('Amfoterlik', 'Амфотерность', 'Amphoterism'), type: tri('amfoter gidroksid + ishqor', 'амфотерный гидроксид + щёлочь', 'amphoteric hydroxide + alkali'), priority: 9 },
  ab: { prefix: tri('Alyuminiy + ishqor', 'Алюминий + щёлочь', 'Aluminium + alkali'), type: tri('amfoter metall + ishqor', 'амфотерный металл + щёлочь', 'amphoteric metal + alkali'), priority: 7 },
};

const T = {
  conc: tri('0,1–1 M suyultirilgan eritmalar', 'разбавленные растворы 0,1–1 M', 'dilute solutions, 0.1–1 M'),
  room: tri('Xona harorati, katalizator talab qilinmaydi', 'Комнатная температура, катализатор не требуется', 'Room temperature, no catalyst required'),
  roomSlow: tri('Xona harorati; reaksiya bir necha soniya–daqiqa davom etadi, qizdirilsa tezlashadi', 'Комнатная температура; реакция идёт от секунд до минут, при нагревании ускоряется', 'Room temperature; takes seconds to minutes, faster when warmed'),
  heat: (t: number) => tri(`Qizdirish kerak (≈${t} °C dan yuqori)`, `Требуется нагревание (выше ≈${t} °C)`, `Heating required (above ≈${t} °C)`),
  base: tri('Himoya ko‘zoynagi va qo‘lqopda ishlang, moddalarni oz miqdorda qo‘shing.', 'Работайте в защитных очках и перчатках, добавляйте вещества понемногу.', 'Wear goggles and gloves; add reagents in small portions.'),
  acid: tri('Kislota teriga tegsa, darhol ko‘p suv bilan yuving.', 'При попадании кислоты на кожу сразу промойте большим количеством воды.', 'If acid touches skin, rinse at once with plenty of water.'),
  alkali: tri('Ishqor ko‘zga juda xavfli — ko‘zoynakni yechmang.', 'Щёлочь очень опасна для глаз — не снимайте очки.', 'Alkali is very dangerous to the eyes — keep goggles on.'),
  Ag: tri('Kumush tuzlari teri va kiyimni qoraytiradi.', 'Соли серебра оставляют тёмные пятна на коже и одежде.', 'Silver salts stain skin and clothing dark.'),
  Ba: tri('Eriydigan bariy tuzlari zaharli — og‘izga tushirmang.', 'Растворимые соли бария ядовиты — не допускайте попадания в рот.', 'Soluble barium salts are toxic — never ingest.'),
  Pb: tri('Qo‘rg‘oshin birikmalari zaharli: faqat o‘qituvchi nazoratida ishlang, chiqindini alohida idishga yig‘ing.', 'Соединения свинца ядовиты: работайте только под контролем учителя, отходы собирайте в отдельную ёмкость.', 'Lead compounds are toxic: work only under teacher supervision and collect waste separately.'),
  Cu: tri('Mis tuzlari zararli — ishdan so‘ng qo‘lni yuving.', 'Соли меди вредны — после работы вымойте руки.', 'Copper salts are harmful — wash hands afterwards.'),
  H2: tri('Vodorod yonuvchan va havo bilan portlovchi aralashma hosil qiladi — alangadan uzoq tuting.', 'Водород горюч и образует с воздухом взрывоопасную смесь — держите вдали от огня.', 'Hydrogen is flammable and explosive with air — keep away from flames.'),
  NH3: tri('Ammiakni bevosita hidlamang — qo‘l bilan yelpib hidlang, xona shamollatilsin.', 'Не нюхайте аммиак напрямую — направляйте пары ладонью, проветривайте помещение.', 'Do not sniff ammonia directly — waft it with your hand; ventilate the room.'),
  I2: tri('Yod terini bo‘yaydi va qitiqlaydi.', 'Иод окрашивает и раздражает кожу.', 'Iodine stains and irritates skin.'),
  hot: tri('Qizdirishda probirka og‘zini hech kimga qaratmang.', 'При нагревании не направляйте отверстие пробирки на людей.', 'When heating, never point the test tube at anyone.'),
  foam: tri('Ko‘pik toshmasligi uchun idishni yarmidan ko‘p to‘ldirmang.', 'Не заполняйте сосуд больше чем наполовину — пена может перелиться.', 'Do not fill the vessel more than half — foam may overflow.'),
};

// ---------------------------------------------------------------- generator
export function generateReactions(input: CuratedInput): GeneratedData {
  const byFormula = new Map<string, Substance>();
  for (const s of input.substances) if (!s.indicator && !byFormula.has(s.formula)) byFormula.set(s.formula, s);
  const usedIds = new Set(input.substances.map((s) => s.id));
  const genSubs = new Map<string, Substance>();
  const tr = { ru: { substances: {}, reactions: {} } as GeneratedTr, en: { substances: {}, reactions: {} } as GeneratedTr };
  const nameOf = new Map<string, Tri>();

  /** Modda nomi (3 tilda) — curated bo'lsa uning nomi, aks holda qoidadan */
  const subName = (s: Substance): Tri => nameOf.get(s.id) ?? tri(clean(s.nameUz), clean(input.names.ru[s.id]?.name ?? s.nameUz), clean(input.names.en[s.id]?.name ?? s.nameUz));

  function ruleName(formula: string): Tri {
    if (SPECIAL[formula]) return SPECIAL[formula].name;
    const metal = METALS[formula];
    if (metal) return metal.name;
    const d = DECOMP.get(formula);
    if (d) {
      if (d.c === 'H') return ACID_NAMES[d.a]!;
      const c = CAT.get(d.c)!.name;
      const a = AN.get(d.a)!.name;
      return tri(`${c.uz} ${a.uz}`, `${a.ru} ${c.ru}`, `${c.en} ${a.en}`);
    }
    for (const cat of ['Na', 'K']) for (const m of ['Zn', 'Al']) {
      if (COMPLEX(cat, m).formula === formula) {
        const c = CAT.get(cat)!.name;
        const z = m === 'Zn' ? tri('tetragidroksosinkat', 'Тетрагидроксоцинкат', 'tetrahydroxozincate') : tri('tetragidroksoaluminat', 'Тетрагидроксоалюминат', 'tetrahydroxoaluminate');
        return tri(`${c.uz} ${z.uz}`, `${z.ru} ${c.ru}`, `${c.en} ${z.en}`);
      }
    }
    throw new Error(`Nomlash qoidasi yo'q: ${formula}`);
  }

  function phOf(formula: string): PhClass | undefined {
    const d = DECOMP.get(formula);
    if (!d) return /\[/.test(formula) ? 'basic' : undefined;
    if (d.c === 'H') return 'veryAcidic';
    if (d.a === 'OH') return 'basic';
    if (d.a === 'CO3' || d.a === 'PO4') return STRONG_BASE_CATIONS.has(d.c) ? 'basic' : undefined;
    if (d.c === 'Fe3') return 'veryAcidic';
    if (ACIDIC_CATIONS.has(d.c)) return 'acidic';
    return 'neutral';
  }

  /** Formula bo'yicha modda (curated yoki yangi yaratilgan) */
  function sub(formula: string, phase?: Phase): Substance {
    const ex = byFormula.get(formula) ?? genSubs.get(formula);
    if (ex) return ex;
    const d = DECOMP.get(formula);
    const sp = SPECIAL[formula];
    const ph: Phase = phase ?? sp?.phase ?? (METALS[formula] ? 's' : d ? (solubility(d.c, d.a) === 'R' ? 'aq' : 's') : 'aq');
    let id = idOf(formula);
    while (usedIds.has(id)) id += 'x';
    usedIds.add(id);
    const name = ruleName(formula);
    const color = ph === 's'
      ? sp?.color ?? METALS[formula]?.color ?? precipInfo(formula).color
      : sp?.color ?? (d ? CAT.get(d.c)!.color : undefined);
    const hazard = hazardOf(formula, ph);
    const s: Substance = {
      id, formula, nameUz: name.uz, phase: ph,
      ...(color ? { color } : {}),
      ...(ph === 'aq' && phOf(formula) ? { ph: phOf(formula)! } : {}),
      molarMass: Math.round(molarMass(formula) * 1000) / 1000,
      ...(hazard ? { hazardUz: hazard.uz } : {}),
      sources: [{ title: 'Molyar massa IUPAC atom massalaridan hisoblangan' }, pubchem(formula)],
    };
    genSubs.set(formula, s);
    nameOf.set(id, name);
    tr.ru.substances[id] = { name: name.ru, ...(hazard ? { hazard: hazard.ru } : {}) };
    tr.en.substances[id] = { name: name.en, ...(hazard ? { hazard: hazard.en } : {}) };
    return s;
  }

  function hazardOf(formula: string, ph: Phase): Tri | undefined {
    if (/Pb/.test(formula)) return T.Pb;
    if (ph === 'aq' && /^Ba/.test(formula)) return T.Ba;
    if (ph === 'aq' && /^Ag/.test(formula)) return T.Ag;
    if (formula === 'I2') return T.I2;
    return undefined;
  }

  // --- moddalar sinflari
  type Kind = { c?: string; a?: string; metal?: string; oxide?: string };
  const kindOf = (f: string): Kind => {
    if (METALS[f]) return { metal: f };
    if (OXIDES[f]) return { oxide: OXIDES[f] };
    const d = DECOMP.get(f);
    return d ? { c: d.c, a: d.a } : {};
  };

  const curatedKeys = new Set(input.reactions.map((r) => keyOf(r.reactants.map((t) => t.substance))));
  const reactions: ReactionDef[] = [];
  const rxKeys = new Set<string>();
  const cautions: CautionDef[] = [];
  const cautionKeys = new Set<string>();

  function keyOf(ids: readonly string[]) { return ids.filter((x) => x !== 'h2o').sort().join('+'); }

  function caution(a: string, b: string, reason: CautionReason) {
    const sa = sub(a); const sb = sub(b);
    const k = keyOf([sa.id, sb.id]);
    if (cautionKeys.has(k) || rxKeys.has(k) || curatedKeys.has(k)) return;
    cautionKeys.add(k);
    cautions.push({ id: `c-${[sa.id, sb.id].sort().join('-')}`, substances: [sa.id, sb.id].sort() as [string, string], reason });
  }

  interface Emit {
    rule: Rule;
    left: string[];
    right: string[];
    /** Mahsulot fazalari (aniq ko'rsatish kerak bo'lsa) */
    phases?: Record<string, Phase>;
    obs: Tri;
    heat: 'ekzotermik' | 'endotermik' | 'sezilarsiz';
    deltaHPerH2O?: number;
    kinetics?: number;
    minTempC?: number;
    note?: Tri;
    safety: Tri[];
    sources: SourceRef[];
  }

  /** Reaksiya yozuvini yaratish; tenglama avtomatik tenglashtiriladi. */
  function emit(e: Emit): boolean {
    const bal = balance(e.left, e.right);
    if (!bal) throw new Error(`Tenglashtirib bo'lmadi: ${e.left.join(' + ')} -> ${e.right.join(' + ')}`);
    const lsubs = e.left.map((f) => sub(f));
    const rsubs = e.right.map((f) => sub(f, e.phases?.[f]));
    const key = keyOf(lsubs.map((s) => s.id));
    if (rxKeys.has(key) || curatedKeys.has(key)) return false;
    rxKeys.add(key);
    const main = lsubs.filter((s) => s.id !== 'h2o');
    const id = `g-${e.rule}-${main.map((s) => s.id).join('-')}`.slice(0, 40);
    const reactants: StoichTerm[] = lsubs.map((s, i) => ({ substance: s.id, coef: bal.left[i]! }));
    const products: StoichTerm[] = rsubs.map((s, i) => ({ substance: s.id, coef: bal.right[i]! }));
    const names = main.map((s) => subName(s));
    const title = map3((l) => `${RULE[e.rule].prefix[l]}: ${names.map((n) => lc(n[l])).join(' + ')}`);
    const nH2O = products.find((p) => p.substance === 'h2o')?.coef ?? 0;
    const ionic = ionicEquation(lsubs, bal.left, rsubs, bal.right);
    const safety = map3((l) => [T.base, ...e.safety].map((x) => x[l]).filter((x, i, arr) => arr.indexOf(x) === i).join(' '));
    const note = e.note ?? (e.minTempC !== undefined ? T.heat(e.minTempC) : e.kinetics ? T.roomSlow : T.room);
    const r: ReactionDef = {
      id,
      titleUz: title.uz,
      type: RULE[e.rule].type.uz,
      status: 'tekshiruvda',
      priority: RULE[e.rule].priority,
      reactants,
      products,
      ...(ionic ? { ionicEquation: ionic } : {}),
      conditions: { ...(e.minTempC !== undefined ? { minTempC: e.minTempC } : {}), concentrationUz: T.conc.uz, noteUz: note.uz },
      observation: { textUz: e.obs.uz, heat: e.heat, ...(e.deltaHPerH2O !== undefined && nH2O ? { deltaH_kJ: Math.round(e.deltaHPerH2O * nH2O * 10) / 10 } : {}) },
      safetyUz: safety.uz,
      sources: [...e.sources, SRC_GEN],
      ...(e.kinetics ? { kinetics: { halfLifeS: e.kinetics } } : {}),
      generated: { rule: e.rule },
    };
    reactions.push(r);
    for (const l of ['ru', 'en'] as const) {
      tr[l].reactions[id] = { title: title[l], type: RULE[e.rule].type[l], observation: e.obs[l], safety: safety[l], concentration: T.conc[l], note: note[l] };
    }
    return true;
  }

  /** Qisqartirilgan ion tenglama: kuchli elektrolitlar ionlarga ajratiladi, bir xil ionlar qisqaradi. */
  function ionicEquation(ls: Substance[], lc_: number[], rs: Substance[], rc: number[]): string | undefined {
    const net = new Map<string, number>();
    const order: string[] = [];
    const add = (k: string, n: number) => { if (!net.has(k)) order.push(k); net.set(k, (net.get(k) ?? 0) + n); };
    const split = (s: Substance, coef: number, sign: number) => {
      const d = DECOMP.get(s.formula);
      if (s.phase === 'aq' && d) {
        const { nc, na } = ionCounts(d.c, d.a);
        const c = CAT.get(d.c)!; const a = AN.get(d.a)!;
        add(ionStr(c.formula, c.charge), sign * coef * nc);
        add(ionStr(a.formula, a.charge), sign * coef * na);
        return;
      }
      const cx = /^(Na|K)(\d?)(\[(Zn|Al)\(OH\)4\])$/.exec(s.formula);
      if (cx) {
        const n = cx[2] ? Number(cx[2]) : 1;
        add(ionStr(cx[1]!, 1), sign * coef * n);
        add(ionStr(cx[3]!, cx[4] === 'Zn' ? -2 : -1), sign * coef);
        return;
      }
      add(s.formula, sign * coef);
    };
    ls.forEach((s, i) => split(s, lc_[i]!, 1));
    rs.forEach((s, i) => split(s, rc[i]!, -1));
    // an'anaviy tartib: chapda metall/qattiq modda, kationlar, anionlar, suv; o'ngda ionlar, so'ng molekulalar
    const charge = (k: string) => (k.includes('^') ? (k.endsWith('+') ? 1 : -1) : 0);
    const rankL = (k: string) => (k === 'H2O' ? 3 : charge(k) > 0 ? 1 : charge(k) < 0 ? 2 : 0);
    const rankR = (k: string) => (charge(k) > 0 ? 0 : charge(k) < 0 ? 1 : 2);
    const stable = (rank: (k: string) => number) => (a: string, b: string) => rank(a) - rank(b) || order.indexOf(a) - order.indexOf(b);
    const left = order.filter((k) => net.get(k)! > 0).sort(stable(rankL));
    const right = order.filter((k) => net.get(k)! < 0).sort(stable(rankR));
    if (!left.length || !right.length) return undefined;
    const all = [...left, ...right].map((k) => Math.abs(net.get(k)!));
    const g = all.reduce((a, b) => gcd(a, b));
    const fmt = (k: string) => { const n = Math.abs(net.get(k)!) / g; return `${n > 1 ? n : ''}${k}`; };
    return `${left.map(fmt).join(' + ')} -> ${right.map(fmt).join(' + ')}`;
  }

  // --- kuzatuv matnlari
  const precipText = (fs: string[]): Tri => map3((l) => fs.map((f) => {
    const p = precipInfo(f);
    const n = ruleName(f)[l];
    const base = l === 'uz' ? `${p.look.uz} ${lc(n)} (${pretty(f)}) cho‘kmasi tushadi.`
      : l === 'ru' ? `Выпадает ${lc(p.look.ru)} осадок — ${lc(n)} (${pretty(f)}).`
        : `A ${lc(p.look.en)} precipitate of ${lc(n)} (${pretty(f)}) forms.`;
    return p.note ? `${base} ${p.note[l]}` : base;
  }).join(' '));
  const solLook = (cation: string | undefined): Tri | undefined => (cation ? SOLUTION_LOOK[cation] : undefined);
  const turnsColor = (cation: string | undefined): Tri => {
    const look = solLook(cation);
    return look
      ? tri(`Eritma ${look.uz} rangga kiradi.`, `Раствор становится ${look.ru.replace(/(ый|ой)$/, 'ым').replace(/ий$/, 'им')}.`, `The solution turns ${look.en}.`)
      : tri('Eritma tiniq bo‘lib qoladi.', 'Раствор становится прозрачным.', 'The solution becomes clear.');
  };
  /** Eritma rangi o'zgarishi: eski kation rangidan yangisiga */
  const colorChange = (from: string, to: string): Tri => {
    const a = solLook(from); const b = solLook(to);
    if (a && b) return tri(`Eritma rangi asta ${a.uz} rangdan ${b.uz} rangga o‘zgaradi.`, `${cap(fem(a.ru))} окраска раствора постепенно сменяется ${b.ru.replace(/(ый|ой)$/, 'ой').replace(/ий$/, 'ей')}.`, `The solution slowly changes from ${a.en} to ${b.en}.`);
    if (a) return tri(`Eritmaning ${a.uz} rangi asta yo‘qoladi.`, `${cap(fem(a.ru))} окраска раствора постепенно исчезает.`, `The ${a.en} colour of the solution slowly fades.`);
    if (b) return turnsColor(to);
    return tri('', '', '');
  };
  const safetyFor = (fs: string[]): Tri[] => {
    const out: Tri[] = [];
    const k = fs.map(kindOf);
    if (k.some((x) => x.c === 'H')) out.push(T.acid);
    if (k.some((x) => x.a === 'OH' && x.c && STRONG_BASE_CATIONS.has(x.c))) out.push(T.alkali);
    if (fs.some((f) => /Ag/.test(f))) out.push(T.Ag);
    if (fs.some((f) => /^Ba/.test(f) && DECOMP.get(f) && solubility(DECOMP.get(f)!.c, DECOMP.get(f)!.a) === 'R')) out.push(T.Ba);
    if (fs.some((f) => /Pb/.test(f))) out.push(T.Pb);
    if (fs.some((f) => /Cu/.test(f))) out.push(T.Cu);
    return out;
  };

  // --- pul (idishga tushishi mumkin bo'lgan moddalar)
  const soluble = new Set<string>();
  const solids = new Set<string>();
  for (const g of input.reagents) {
    const s = input.substances.find((x) => x.id === g.substance);
    if (!s || s.indicator) continue;
    const k = kindOf(s.formula);
    if (g.form === 'solution' && k.c) soluble.add(s.formula);
    else if (k.metal || k.oxide || k.c) solids.add(s.formula);
  }
  const addProducts = (fs: string[]) => {
    for (const f of fs) {
      const k = kindOf(f);
      if (k.metal || k.oxide) solids.add(f);
      else if (k.c) (solubility(k.c, k.a!) === 'R' ? soluble : solids).add(f);
    }
  };

  // ------------------------------------------------ 1) ikkita eritma (ion almashinish va maxsus holatlar)
  function pairSolutions(x: string, y: string) {
    const kx = kindOf(x); const ky = kindOf(y);
    if (kx.c === ky.c || kx.a === ky.a) return;
    // tartib: kislota/asos — oldin
    const p1 = { c: kx.c!, a: ky.a! }; const p2 = { c: ky.c!, a: kx.a! };
    const both = [p1, p2];
    const has = (c: string, a: string) => both.some((p) => p.c === c && p.a === a);
    const other = (c: string, a: string) => both.find((p) => !(p.c === c && p.a === a))!;
    const sol = (p: { c: string; a: string }): Sol => solubility(p.c, p.a);

    // neytrallanish
    if (has('H', 'OH')) {
      const salt = other('H', 'OH');
      const s = sol(salt);
      if (s === 'M' || s === '-') return caution(x, y, s === 'M' ? 'slightlySoluble' : 'noData');
      const f = compound(salt.c, salt.a);
      const pre = s === 'N';
      const obs = pre
        ? map3((l) => `${precipText([f])[l]} ${tri('Eritma isiydi.', 'Раствор нагревается.', 'The solution warms up.')[l]}`)
        : tri('Tashqi o‘zgarish deyarli ko‘rinmaydi, eritma isiydi. Indikator qo‘shilgan bo‘lsa, uning rangi o‘zgaradi.', 'Внешних изменений почти нет, раствор нагревается. Если добавлен индикатор, его окраска меняется.', 'Almost no visible change; the solution warms up. If an indicator was added, its colour changes.');
      emit({ rule: 'nt', left: [x, y], right: [f, 'H2O'], obs, heat: 'ekzotermik', deltaHPerH2O: pre ? undefined : -57.3, safety: safetyFor([x, y]), sources: [SRC_ION, SRC_ATKINS, ...(pre ? [pubchem(f)] : [])] });
      addProducts([f]);
      return;
    }
    // karbonat + kislota -> CO2
    if (has('H', 'CO3')) {
      const salt = other('H', 'CO3');
      if (sol(salt) !== 'R') return caution(x, y, 'slightlySoluble');
      const f = compound(salt.c, salt.a);
      emit({ rule: 'co', left: [x, y], right: [f, 'H2O', 'CO2'], obs: tri('Shiddatli ko‘pik: rangsiz, hidsiz karbonat angidrid gazi pufakchalari ajraladi.', 'Бурное вскипание: выделяются пузырьки бесцветного углекислого газа без запаха.', 'Vigorous fizzing: bubbles of colourless, odourless carbon dioxide gas are released.'), heat: 'sezilarsiz', safety: [...safetyFor([x, y]), T.foam], sources: [SRC_ION, pubchem('CO2')] });
      addProducts([f]);
      return;
    }
    // ammoniy tuzi + ishqor -> NH3 (qizdirilganda)
    if (has('NH4', 'OH')) {
      const salt = other('NH4', 'OH');
      if (sol(salt) !== 'R') return caution(x, y, 'slightlySoluble');
      const f = compound(salt.c, salt.a);
      emit({ rule: 'am', left: [x, y], right: [f, 'NH3', 'H2O'], obs: tri('Qizdirilganda o‘tkir hidli ammiak gazi ajraladi — pufakchalar chiqadi, idish og‘ziga tutilgan ho‘l indikator qog‘oz ko‘karadi.', 'При нагревании выделяется газ аммиак с резким запахом — появляются пузырьки, влажная индикаторная бумажка у отверстия синеет.', 'On heating, pungent ammonia gas is released — bubbles appear and moist indicator paper held at the mouth turns blue.'), heat: 'endotermik', kinetics: 6, minTempC: 50, safety: [...safetyFor([x, y]), T.NH3, T.hot], sources: [SRC_ION, pubchem('NH3')] });
      addProducts([f]);
      return;
    }
    // Ag+ + OH- -> Ag2O
    if (has('Ag', 'OH')) {
      const salt = other('Ag', 'OH');
      if (sol(salt) !== 'R') return caution(x, y, 'noData');
      const f = compound(salt.c, salt.a);
      emit({ rule: 'pr', left: [x, y], right: ['Ag2O', f, 'H2O'], obs: precipText(['Ag2O']), heat: 'sezilarsiz', safety: safetyFor([x, y]), sources: [SRC_SOL, pubchem('Ag2O')] });
      addProducts([f]);
      return;
    }
    // birgalikdagi gidroliz: Al3+/Fe3+ + CO3 2- ; Cu2+ + CO3 2- -> malaxit
    for (const m of ['Al', 'Fe3', 'Cu']) {
      if (!has(m, 'CO3')) continue;
      const salt = other(m, 'CO3');
      if (sol(salt) !== 'R') return caution(x, y, 'noData');
      const f = compound(salt.c, salt.a);
      const solid = m === 'Cu' ? 'Cu2(OH)2CO3' : compound(m, 'OH');
      emit({
        rule: 'hy', left: [x, y, 'H2O'], right: [solid, f, 'CO2'], phases: { [solid]: 's' },
        obs: map3((l) => `${precipText([solid])[l]} ${tri('Bir vaqtda karbonat angidrid gazi pufakchalari ajraladi.', 'Одновременно выделяются пузырьки углекислого газа.', 'At the same time, carbon dioxide gas bubbles are released.')[l]}`),
        heat: 'sezilarsiz', safety: [...safetyFor([x, y]), T.foam], sources: [SRC_SOL, SRC_ION, pubchem(solid)],
      });
      addProducts([f]);
      return;
    }
    // Fe3+ + I- ; Cu2+ + I- (oksidlanish-qaytarilish)
    if (has('Fe3', 'I') || has('Cu', 'I')) {
      const isFe = has('Fe3', 'I');
      const ox = isFe ? (kx.c === 'Fe3' ? kx : ky) : (kx.c === 'Cu' ? kx : ky);
      const red = ox === kx ? ky : kx;
      const salt = { c: red.c!, a: ox.a! };
      if (sol(salt) !== 'R') return caution(x, y, 'complexRedox');
      const f = compound(salt.c, salt.a);
      if (isFe) {
        const fe2 = compound('Fe2', ox.a!);
        if (solubility('Fe2', ox.a!) !== 'R') return caution(x, y, 'complexRedox');
        emit({ rule: 'rx', left: [x, y], right: [fe2, 'I2', f], obs: tri('Eritma qo‘ng‘ir rangga kiradi — erkin yod ajraladi (kraxmal qo‘shilsa ko‘karadi).', 'Раствор буреет — выделяется свободный иод (с крахмалом даёт синее окрашивание).', 'The solution turns brown as free iodine forms (turns blue with starch).'), heat: 'sezilarsiz', safety: [...safetyFor([x, y]), T.I2], sources: [SRC_ACT, pubchem('I2')] });
        addProducts([fe2, f]);
      } else {
        emit({ rule: 'rx', left: [x, y], right: ['CuI', 'I2', f], obs: map3((l) => `${precipText(['CuI'])[l]} ${tri('Eritma ajralgan yod hisobiga qo‘ng‘ir tusga kiradi.', 'Раствор буреет из-за выделившегося иода.', 'The solution turns brown from the liberated iodine.')[l]}`), heat: 'sezilarsiz', safety: [...safetyFor([x, y]), T.I2], sources: [SRC_ACT, pubchem('CuI')] });
        addProducts([f]);
      }
      return;
    }
    const s1 = sol(p1); const s2 = sol(p2);
    if (s1 === '-' || s2 === '-') return caution(x, y, 'noData');
    if (s1 === 'M' || s2 === 'M') return caution(x, y, 'slightlySoluble');
    if (s1 !== 'N' && s2 !== 'N') return; // hammasi eriydi — reaksiya bormaydi (to'g'ri javob: "reaksiya yo'q")
    const f1 = compound(p1.c, p1.a); const f2 = compound(p2.c, p2.a);
    const pre = [f1, f2].filter((f) => solubility(DECOMP.get(f)!.c, DECOMP.get(f)!.a) === 'N');
    emit({ rule: 'pr', left: [x, y], right: [f1, f2], obs: precipText(pre), heat: 'sezilarsiz', safety: safetyFor([x, y]), sources: [SRC_SOL, SRC_ION, ...pre.map(pubchem)] });
    addProducts([f1, f2]);
  }

  // ------------------------------------------------ 2) qattiq modda + eritma
  function solidWithSolution(sf: string, xf: string) {
    const ks = kindOf(sf); const kx = kindOf(xf);
    // metall
    if (ks.metal) {
      const M = ks.metal;
      const mc = METAL_TO_CATION[M]!;
      if (kx.c === 'H') {
        if (OXIDIZING_ACID_ANIONS.has(kx.a!)) return caution(sf, xf, 'hno3Metal');
        if (activityIndex(M) > activityIndex('H')) return; // vodoroddan keyin — reaksiya yo'q
        if (solubility(mc, kx.a!) !== 'R') return caution(sf, xf, 'slightlySoluble');
        const f = compound(mc, kx.a!);
        const half: Record<string, number> = { Mg: 4, Al: 60, Zn: 15, Fe: 45 };
        const al = M === 'Al';
        emit({
          rule: 'ma', left: [sf, xf], right: [f, 'H2'],
          obs: map3((l) => [
            tri(`${METALS[M]!.name.uz} sirtida rangsiz vodorod gazi pufakchalari ajraladi, metall asta eriydi.`, `На поверхности металла (${lc(METALS[M]!.name.ru)}) выделяются пузырьки бесцветного водорода, металл постепенно растворяется.`, `Colourless hydrogen gas bubbles form on the ${lc(METALS[M]!.name.en)}, and the metal slowly dissolves.`)[l],
            al ? tri('Oksid parda tufayli boshida sekin, so‘ng tezlashadi.', 'Из-за оксидной плёнки сначала медленно, затем ускоряется.', 'Slow at first because of the oxide film, then speeds up.')[l] : '',
            solLook(mc) ? turnsColor(mc)[l] : '',
          ].filter(Boolean).join(' ')),
          heat: 'ekzotermik', kinetics: half[M] ?? 30, safety: [...safetyFor([xf]), T.H2], sources: [SRC_ACT, pubchem('H2')],
        });
        addProducts([f]);
        return;
      }
      if (kx.a === 'OH' && kx.c && ['Na', 'K'].includes(kx.c)) {
        if (M === 'Al') {
          const cx = COMPLEX(kx.c, 'Al').formula;
          emit({ rule: 'ab', left: [sf, xf, 'H2O'], right: [cx, 'H2'], phases: { [cx]: 'aq' }, obs: tri('Oksid parda erigach, alyuminiy sirtida vodorod gazi pufakchalari shiddat bilan ajraladi, metall eriydi.', 'После растворения оксидной плёнки на алюминии бурно выделяются пузырьки водорода, металл растворяется.', 'Once the oxide film dissolves, hydrogen gas bubbles vigorously from the aluminium and the metal dissolves.'), heat: 'ekzotermik', kinetics: 40, safety: [...safetyFor([xf]), T.H2], sources: [SRC_ACT, pubchem('Al')] });
          return;
        }
        if (M === 'Zn') return caution(sf, xf, 'noData');
        return;
      }
      const cat = kx.c;
      if (!cat || cat === 'H') return;
      if (cat === 'Fe3') return caution(sf, xf, 'complexRedox');
      if (cat === 'NH4' && M === 'Mg') return caution(sf, xf, 'noData');
      if (cat === 'Al' || cat === 'Mg') return activityIndex(M) < activityIndex(CATION_TO_METAL[cat]!) ? caution(sf, xf, 'noData') : undefined;
      const other = CATION_TO_METAL[cat];
      if (!other || activityIndex(M) >= activityIndex(other)) return; // kam faol metall — reaksiya yo'q
      if (M === 'Al') return caution(sf, xf, 'alFilm');
      if (activityIndex(M) < activityIndex('Mg')) return;
      if (solubility(mc, kx.a!) !== 'R') return caution(sf, xf, 'slightlySoluble');
      const f = compound(mc, kx.a!);
      const half: Record<string, number> = { Mg: 8, Zn: 20, Fe: 30, Cu: 25, Pb: 40 };
      const look = DEPOSIT_LOOK[other] ?? tri('kulrang', 'серый', 'grey');
      const metalName = METALS[other]!.name;
      emit({
        rule: 'ds', left: [sf, xf], right: [f, other], phases: { [other]: 's' },
        obs: map3((l) => [
          tri(`${METALS[M]!.name.uz} sirtida ${look.uz} ${lc(metalName.uz)} qatlami (cho‘kma) hosil bo‘ladi.`, `На поверхности металла (${lc(METALS[M]!.name.ru)}) образуется ${look.ru} налёт — ${lc(metalName.ru)}.`, `A ${look.en} layer of ${lc(metalName.en)} deposits on the ${lc(METALS[M]!.name.en)}.`)[l],
          colorChange(cat, mc)[l],
        ].filter(Boolean).join(' ')),
        heat: 'sezilarsiz', kinetics: half[M] ?? 30, safety: safetyFor([xf]), sources: [SRC_ACT, pubchem(other)],
      });
      addProducts([f, other]);
      return;
    }
    if (kx.c !== 'H' && !(kx.a === 'OH' && kx.c && ['Na', 'K'].includes(kx.c))) return;
    // asosli oksid + kislota
    if (ks.oxide) {
      if (kx.c !== 'H') return;
      const mc = METAL_TO_CATION[ks.oxide]!;
      if (solubility(mc, kx.a!) !== 'R') return caution(sf, xf, solubility(mc, kx.a!) === 'N' ? 'noData' : 'slightlySoluble');
      const f = compound(mc, kx.a!);
      const cuo = sf === 'CuO';
      emit({
        rule: 'ox', left: [sf, xf], right: [f, 'H2O'],
        obs: map3((l) => `${(cuo ? tri('Qizdirilganda qora kukun asta eriydi.', 'При нагревании чёрный порошок постепенно растворяется.', 'On heating, the black powder slowly dissolves.') : tri('Kukun asta eriydi.', 'Порошок постепенно растворяется.', 'The powder slowly dissolves.'))[l]} ${turnsColor(mc)[l]}`),
        heat: 'ekzotermik', kinetics: cuo ? 12 : 10, ...(cuo ? { minTempC: 60 } : {}), safety: [...safetyFor([xf]), ...(cuo ? [T.hot] : [])], sources: [SRC_SOL, pubchem(f)],
      });
      addProducts([f]);
      return;
    }
    const k = ks;
    if (!k.c || !k.a) return;
    // amfoter gidroksid + ishqor
    if (kx.a === 'OH') {
      if (k.a !== 'OH' || !AMPHOTERIC[k.c]) return;
      const cx = COMPLEX(kx.c!, k.c).formula;
      emit({ rule: 'af', left: [sf, xf], right: [cx], phases: { [cx]: 'aq' }, obs: tri(`Ishqor ortiqcha qo‘shilganda oq ${lc(ruleName(sf).uz)} cho‘kmasi eriydi — eritma yana tiniqlashadi.`, `При избытке щёлочи белый осадок (${lc(ruleName(sf).ru)}) растворяется — раствор снова становится прозрачным.`, `With excess alkali the white ${lc(ruleName(sf).en)} precipitate dissolves — the solution becomes clear again.`), heat: 'sezilarsiz', safety: safetyFor([xf]), sources: [SRC_SOL, pubchem(cx)] });
      return;
    }
    // erimaydigan asos / karbonat / fosfat + kislota
    const salt = { c: k.c, a: kx.a! };
    const s = solubility(salt.c, salt.a);
    if (k.a === 'PO4') return caution(sf, xf, 'noData');
    if (k.a !== 'OH' && k.a !== 'CO3') return; // AgCl, BaSO4 ... + kislota — reaksiya bormaydi
    if (s !== 'R') return caution(sf, xf, s === 'M' || s === 'N' ? 'slightlySoluble' : 'noData');
    const f = compound(salt.c, salt.a);
    if (k.a === 'OH') {
      emit({ rule: 'dh', left: [sf, xf], right: [f, 'H2O'], obs: map3((l) => `${tri('Cho‘kma kislotada eriydi.', 'Осадок растворяется в кислоте.', 'The precipitate dissolves in the acid.')[l]} ${turnsColor(salt.c)[l]}`), heat: 'ekzotermik', kinetics: 3, safety: safetyFor([sf, xf]), sources: [SRC_SOL, pubchem(f)] });
    } else {
      emit({ rule: 'co', left: [sf, xf], right: [f, 'H2O', 'CO2'], obs: map3((l) => `${tri('Qattiq modda sirtida karbonat angidrid gazi pufakchalari ajraladi, cho‘kma (bo‘lakcha) asta eriydi.', 'На поверхности твёрдого вещества выделяются пузырьки углекислого газа, осадок постепенно растворяется.', 'Carbon dioxide bubbles form on the solid and it slowly dissolves.')[l]} ${solLook(salt.c) ? turnsColor(salt.c)[l] : ''}`.trim()), heat: 'sezilarsiz', kinetics: 5, safety: [...safetyFor([sf, xf]), T.foam], sources: [SRC_SOL, pubchem('CO2')] });
    }
    addProducts([f]);
  }

  // --- pul kengaygancha takrorlash (mahsulotlar ham boshqa moddalar bilan reaksiyaga kirishadi)
  const done = new Set<string>();
  for (let round = 0; round < 4; round++) {
    const sol = [...soluble].sort();
    const sld = [...solids].sort();
    let changed = false;
    for (let i = 0; i < sol.length; i++) for (let j = i + 1; j < sol.length; j++) {
      const k = `${sol[i]}|${sol[j]}`;
      if (done.has(k)) continue;
      done.add(k); changed = true;
      pairSolutions(sol[i]!, sol[j]!);
    }
    for (const s of sld) for (const x of sol) {
      const k = `${s}|${x}`;
      if (done.has(k)) continue;
      done.add(k); changed = true;
      solidWithSolution(s, x);
    }
    if (!changed) break;
  }

  return {
    substances: [...genSubs.values()],
    reactions,
    cautions,
    translations: tr,
  };
}

export const LANGUAGES = LANGS;
