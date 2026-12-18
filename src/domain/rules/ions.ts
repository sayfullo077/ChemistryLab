/**
 * Reaksiyalar generatori uchun qoidalar jadvallari (toza ma'lumot, freymvorkdan mustaqil).
 * Manbalar:
 *  - Maktab darsligidagi "Kislota, asos va tuzlarning suvda eruvchanligi" jadvali (8–9-sinf).
 *  - Metallarning elektrokimyoviy kuchlanishlar (faollik) qatori — CRC Handbook, "Electrochemical Series".
 *  - Cho'kmalar rangi — PubChem moddalar sahifalari va maktab darsligi.
 * Har bir yaratilgan reaksiya baribir "tekshiruvda" holatida ustoz tasdig'iga tushadi.
 */

export type Tri = { readonly uz: string; readonly ru: string; readonly en: string };
export const tri = (uz: string, ru: string, en: string): Tri => ({ uz, ru, en });

export interface Ion {
  readonly id: string;
  /** Formula zaryadsiz: Na, NH4, SO4 */
  readonly formula: string;
  readonly charge: number;
  /** Ko'p atomli ion (formulada qavsga olinadi) */
  readonly poly: boolean;
  /** Tuz nomidagi qismi: uz "Mis(II)", ru (kation — qaratqich kelishigida) "меди(II)", en "Copper(II)" */
  readonly name: Tri;
  /** Eritmadagi rangi (kationlar uchun) */
  readonly color?: string;
}

export const CATIONS: readonly Ion[] = [
  { id: 'H', formula: 'H', charge: 1, poly: false, name: tri('Vodorod', 'водорода', 'Hydrogen') },
  { id: 'Na', formula: 'Na', charge: 1, poly: false, name: tri('Natriy', 'натрия', 'Sodium') },
  { id: 'K', formula: 'K', charge: 1, poly: false, name: tri('Kaliy', 'калия', 'Potassium') },
  { id: 'NH4', formula: 'NH4', charge: 1, poly: true, name: tri('Ammoniy', 'аммония', 'Ammonium') },
  { id: 'Ag', formula: 'Ag', charge: 1, poly: false, name: tri('Kumush', 'серебра', 'Silver') },
  { id: 'Ba', formula: 'Ba', charge: 2, poly: false, name: tri('Bariy', 'бария', 'Barium') },
  { id: 'Ca', formula: 'Ca', charge: 2, poly: false, name: tri('Kalsiy', 'кальция', 'Calcium') },
  { id: 'Mg', formula: 'Mg', charge: 2, poly: false, name: tri('Magniy', 'магния', 'Magnesium') },
  { id: 'Zn', formula: 'Zn', charge: 2, poly: false, name: tri('Rux', 'цинка', 'Zinc') },
  { id: 'Cu', formula: 'Cu', charge: 2, poly: false, name: tri('Mis(II)', 'меди(II)', 'Copper(II)'), color: '#3f9be0' },
  { id: 'Fe2', formula: 'Fe', charge: 2, poly: false, name: tri('Temir(II)', 'железа(II)', 'Iron(II)'), color: '#cfe3c4' },
  { id: 'Fe3', formula: 'Fe', charge: 3, poly: false, name: tri('Temir(III)', 'железа(III)', 'Iron(III)'), color: '#c98a1b' },
  { id: 'Al', formula: 'Al', charge: 3, poly: false, name: tri('Alyuminiy', 'алюминия', 'Aluminium') },
  { id: 'Pb', formula: 'Pb', charge: 2, poly: false, name: tri('Qo‘rg‘oshin(II)', 'свинца(II)', 'Lead(II)') },
];

export const ANIONS: readonly Ion[] = [
  { id: 'OH', formula: 'OH', charge: -1, poly: true, name: tri('gidroksid', 'Гидроксид', 'hydroxide') },
  { id: 'Cl', formula: 'Cl', charge: -1, poly: false, name: tri('xlorid', 'Хлорид', 'chloride') },
  { id: 'Br', formula: 'Br', charge: -1, poly: false, name: tri('bromid', 'Бромид', 'bromide') },
  { id: 'I', formula: 'I', charge: -1, poly: false, name: tri('yodid', 'Иодид', 'iodide') },
  { id: 'NO3', formula: 'NO3', charge: -1, poly: true, name: tri('nitrat', 'Нитрат', 'nitrate') },
  { id: 'SO4', formula: 'SO4', charge: -2, poly: true, name: tri('sulfat', 'Сульфат', 'sulfate') },
  { id: 'CO3', formula: 'CO3', charge: -2, poly: true, name: tri('karbonat', 'Карбонат', 'carbonate') },
  { id: 'PO4', formula: 'PO4', charge: -3, poly: true, name: tri('fosfat', 'Фосфат', 'phosphate') },
];

/** Kislotalar nomi (H + anion) */
export const ACID_NAMES: Readonly<Record<string, Tri>> = {
  Cl: tri('Xlorid kislota', 'Соляная кислота', 'Hydrochloric acid'),
  Br: tri('Bromid kislota', 'Бромоводородная кислота', 'Hydrobromic acid'),
  I: tri('Yodid kislota', 'Иодоводородная кислота', 'Hydroiodic acid'),
  NO3: tri('Nitrat kislota', 'Азотная кислота', 'Nitric acid'),
  SO4: tri('Sulfat kislota', 'Серная кислота', 'Sulfuric acid'),
  PO4: tri('Fosfat kislota', 'Фосфорная кислота', 'Phosphoric acid'),
};
/** Kuchli kislotalar (eritmada to'liq dissotsilanadi; metallar bilan H2 beradi — HNO3 dan tashqari) */
export const STRONG_ACID_ANIONS: ReadonlySet<string> = new Set(['Cl', 'Br', 'I', 'NO3', 'SO4']);
/** Oksidlovchi kislota: metallar bilan vodorod emas, azot oksidlari ajraladi — murakkab, simulyatsiya qilinmaydi */
export const OXIDIZING_ACID_ANIONS: ReadonlySet<string> = new Set(['NO3']);

/**
 * Eruvchanlik: R — eriydi, M — kam eriydi, N — erimaydi, '-' — mavjud emas yoki suvda parchalanadi.
 * Maktab jadvali bo'yicha (kation -> anion).
 */
export type Sol = 'R' | 'M' | 'N' | '-';
export const SOLUBILITY: Readonly<Record<string, Readonly<Record<string, Sol>>>> = {
  H: { OH: 'R', Cl: 'R', Br: 'R', I: 'R', NO3: 'R', SO4: 'R', CO3: '-', PO4: 'R' },
  Na: { OH: 'R', Cl: 'R', Br: 'R', I: 'R', NO3: 'R', SO4: 'R', CO3: 'R', PO4: 'R' },
  K: { OH: 'R', Cl: 'R', Br: 'R', I: 'R', NO3: 'R', SO4: 'R', CO3: 'R', PO4: 'R' },
  NH4: { OH: '-', Cl: 'R', Br: 'R', I: 'R', NO3: 'R', SO4: 'R', CO3: 'R', PO4: 'R' },
  Ag: { OH: '-', Cl: 'N', Br: 'N', I: 'N', NO3: 'R', SO4: 'M', CO3: 'N', PO4: 'N' },
  Ba: { OH: 'R', Cl: 'R', Br: 'R', I: 'R', NO3: 'R', SO4: 'N', CO3: 'N', PO4: 'N' },
  Ca: { OH: 'M', Cl: 'R', Br: 'R', I: 'R', NO3: 'R', SO4: 'M', CO3: 'N', PO4: 'N' },
  Mg: { OH: 'N', Cl: 'R', Br: 'R', I: 'R', NO3: 'R', SO4: 'R', CO3: 'M', PO4: 'N' },
  Zn: { OH: 'N', Cl: 'R', Br: 'R', I: 'R', NO3: 'R', SO4: 'R', CO3: 'N', PO4: 'N' },
  Cu: { OH: 'N', Cl: 'R', Br: 'R', I: '-', NO3: 'R', SO4: 'R', CO3: '-', PO4: 'N' },
  Fe2: { OH: 'N', Cl: 'R', Br: 'R', I: 'R', NO3: 'R', SO4: 'R', CO3: 'N', PO4: 'N' },
  Fe3: { OH: 'N', Cl: 'R', Br: 'R', I: '-', NO3: 'R', SO4: 'R', CO3: '-', PO4: 'N' },
  Al: { OH: 'N', Cl: 'R', Br: 'R', I: 'R', NO3: 'R', SO4: 'R', CO3: '-', PO4: 'N' },
  Pb: { OH: 'N', Cl: 'M', Br: 'M', I: 'N', NO3: 'R', SO4: 'N', CO3: 'N', PO4: 'N' },
};

export function solubility(cation: string, anion: string): Sol {
  return SOLUBILITY[cation]?.[anion] ?? '-';
}

/**
 * Metallarning faollik qatori (chapdan o'ngga faollik kamayadi), H — vodorod o'rni.
 * Har bir metall eritmada qaysi kationga o'tadi (Fe → Fe²⁺ suyultirilgan kislota va tuzlarda).
 */
export const ACTIVITY: readonly string[] = ['K', 'Ca', 'Na', 'Mg', 'Al', 'Zn', 'Fe', 'Pb', 'H', 'Cu', 'Ag'];
export const METAL_TO_CATION: Readonly<Record<string, string>> = {
  K: 'K', Ca: 'Ca', Na: 'Na', Mg: 'Mg', Al: 'Al', Zn: 'Zn', Fe: 'Fe2', Pb: 'Pb', Cu: 'Cu', Ag: 'Ag',
};
export const CATION_TO_METAL: Readonly<Record<string, string>> = {
  Mg: 'Mg', Al: 'Al', Zn: 'Zn', Fe2: 'Fe', Pb: 'Pb', Cu: 'Cu', Ag: 'Ag',
};
export const activityIndex = (metal: string): number => ACTIVITY.indexOf(metal);

/** Metallar (qattiq oddiy modda) — rang va nom */
export const METALS: Readonly<Record<string, { readonly color: string; readonly name: Tri }>> = {
  Mg: { color: '#c9cdd1', name: tri('Magniy', 'Магний', 'Magnesium') },
  Al: { color: '#d4d8dc', name: tri('Alyuminiy', 'Алюминий', 'Aluminium') },
  Zn: { color: '#a3abb3', name: tri('Rux', 'Цинк', 'Zinc') },
  Fe: { color: '#6b7075', name: tri('Temir', 'Железо', 'Iron') },
  Pb: { color: '#5d6168', name: tri('Qo‘rg‘oshin', 'Свинец', 'Lead') },
  Cu: { color: '#b5653a', name: tri('Mis', 'Медь', 'Copper') },
  Ag: { color: '#d9d9d4', name: tri('Kumush', 'Серебро', 'Silver') },
};
/** Ajralib chiqqan metall qatlamining ko'rinishi (kuzatuv matni uchun) */
export const DEPOSIT_LOOK: Readonly<Record<string, Tri>> = {
  Cu: tri('qizg‘ish-jigarrang', 'красно-бурый', 'reddish-brown'),
  Ag: tri('kulrang-kumushrang (ba’zan qora kukun)', 'серо-серебристый (иногда чёрный порошок)', 'grey-silvery (sometimes black powder)'),
  Pb: tri('kulrang, shoxsimon', 'серый, ветвистый', 'grey, tree-like'),
  Fe: tri('qoramtir-kulrang', 'тёмно-серый', 'dark grey'),
  Zn: tri('kulrang', 'серый', 'grey'),
};

export interface PrecipInfo {
  readonly color: string;
  readonly look: Tri;
  /** Qo'shimcha kuzatuv (masalan, havoda rang o'zgarishi) */
  readonly note?: Tri;
}
const WHITE: PrecipInfo = { color: '#f4f4f0', look: tri('Oq', 'Белый', 'White') };

/** Cho'kmalar rangi (formula bo'yicha). Ro'yxatda yo'q cho'kma — oq. */
export const PRECIPITATES: Readonly<Record<string, PrecipInfo>> = {
  AgCl: { color: '#f2f2ee', look: tri('Oq suzmasimon', 'Белый творожистый', 'White curdy'), note: tri('Yorug‘likda asta qorayadi.', 'На свету постепенно темнеет.', 'Slowly darkens in light.') },
  AgBr: { color: '#f1eccc', look: tri('Och sariq', 'Бледно-жёлтый', 'Pale yellow') },
  AgI: { color: '#f0e08a', look: tri('Sariq', 'Жёлтый', 'Yellow') },
  Ag3PO4: { color: '#f3dc5a', look: tri('Sariq', 'Жёлтый', 'Yellow') },
  Ag2CO3: { color: '#f1ead0', look: tri('Oq-sarg‘ish', 'Желтовато-белый', 'Yellowish-white') },
  Ag2O: { color: '#4a3424', look: tri('Qo‘ng‘ir-qora', 'Буро-чёрный', 'Brown-black') },
  'Cu(OH)2': { color: '#2f86d6', look: tri('Havorang-ko‘k', 'Голубой', 'Light-blue') },
  'Cu3(PO4)2': { color: '#5fb5b0', look: tri('Ko‘kimtir-yashil', 'Сине-зелёный', 'Blue-green') },
  'Cu2(OH)2CO3': { color: '#3fa37a', look: tri('Yashil-ko‘k', 'Зелёно-голубой', 'Green-blue') },
  'Fe(OH)2': { color: '#9fb88c', look: tri('Yashilsimon', 'Зеленоватый', 'Greenish'), note: tri('Havoda asta qo‘ng‘ir tusga kiradi (Fe(OH)₃ ga oksidlanadi).', 'На воздухе постепенно буреет (окисляется до Fe(OH)₃).', 'Slowly turns brown in air (oxidises to Fe(OH)₃).') },
  'Fe(OH)3': { color: '#8a3b12', look: tri('Qizil-qo‘ng‘ir', 'Красно-бурый', 'Red-brown') },
  FeCO3: { color: '#d6dcc8', look: tri('Oq-yashilsimon', 'Белый с зеленоватым оттенком', 'Greenish-white') },
  'Fe3(PO4)2': { color: '#c9d8cf', look: tri('Oq-ko‘kimtir', 'Голубовато-белый', 'Bluish-white') },
  FePO4: { color: '#efe2a8', look: tri('Sarg‘ish', 'Желтоватый', 'Yellowish') },
  PbI2: { color: '#f5c800', look: tri('Yorqin sariq', 'Ярко-жёлтый', 'Bright yellow'), note: tri('Issiq suvda eriydi, sovuganda “oltin yomg‘ir” kristallari bo‘lib tushadi.', 'Растворяется в горячей воде, при охлаждении выпадает «золотым дождём».', 'Dissolves in hot water and recrystallises as “golden rain” on cooling.') },
  CuI: { color: '#efe6d6', look: tri('Oq-sarg‘ish', 'Белый с желтоватым оттенком', 'Off-white') },
};
export const precipInfo = (formula: string): PrecipInfo => PRECIPITATES[formula] ?? WHITE;

/** Eritma rangi iborasi (kation bo'yicha) */
export const SOLUTION_LOOK: Readonly<Record<string, Tri>> = {
  Cu: tri('ko‘k', 'голубой', 'blue'),
  Fe2: tri('och yashil', 'бледно-зелёный', 'pale green'),
  Fe3: tri('sariq-qo‘ng‘ir', 'жёлто-бурый', 'yellow-brown'),
};

/** Taxminiy muhit (gidroliz) — kuchsiz asos kationi + kuchli kislota anioni => kislotali */
export const ACIDIC_CATIONS: ReadonlySet<string> = new Set(['NH4', 'Zn', 'Cu', 'Fe2', 'Fe3', 'Al', 'Pb']);
export const STRONG_BASE_CATIONS: ReadonlySet<string> = new Set(['Na', 'K', 'Ba', 'Ca']);
export const AMPHOTERIC: Readonly<Record<string, { readonly n: number }>> = { Zn: { n: 4 }, Al: { n: 4 } };
