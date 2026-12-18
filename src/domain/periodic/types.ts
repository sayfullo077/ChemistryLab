/** Davriy jadval elementi (src/data/elements.json). Manbalar: IUPAC atom massalari, NIST izotop tarkibi. */
export type ElementCategory =
  | 'alkali' | 'alkaline-earth' | 'transition' | 'post-transition' | 'metalloid'
  | 'nonmetal' | 'halogen' | 'noble-gas' | 'lanthanide' | 'actinide' | 'unknown';

export interface Isotope {
  /** Massa soni */
  readonly A: number;
  /** Tabiatdagi ulushi, % */
  readonly abundance: number;
}

export interface ElementDef {
  readonly z: number;
  readonly symbol: string;
  readonly nameUz: string;
  readonly nameRu: string;
  readonly nameEn: string;
  /** Standart atom massasi; radioaktiv elementlarda — eng barqaror izotopning massa soni */
  readonly mass: number;
  readonly massIsMostStable: boolean;
  readonly category: ElementCategory;
  readonly group: number | null;
  readonly period: number;
  readonly block: 's' | 'p' | 'd' | 'f';
  /** Jadvaldagi joylashuv: ustun 1–18, qator 1–7 (+9, 10 — lantanoid/aktinoid qatorlari) */
  readonly x: number;
  readonly y: number;
  /** 25 °C dagi holati; o'ta og'ir elementlar uchun noma'lum (null) */
  readonly phase: 's' | 'l' | 'g' | null;
  readonly electronConfig: string;
  readonly shells: readonly number[];
  readonly electronegativity: number | null;
  readonly meltK: number | null;
  readonly boilK: number | null;
  readonly density: number | null;
  readonly densityUnit: 'g/cm3' | 'g/L';
  readonly radioactive: boolean;
  readonly isotopes: readonly Isotope[];
  readonly oxidationStates: readonly number[];
  readonly discoveredBy: string | null;
  readonly ancient: boolean;
  readonly aboutUz?: string;
  readonly usesUz?: string;
}

/** 25 °C emas, istalgan haroratdagi agregat holati (suyuqlanish/qaynash haroratidan) */
export function phaseAt(e: ElementDef, tempK: number): 's' | 'l' | 'g' | null {
  if (e.meltK === null || e.boilK === null) return e.meltK !== null && tempK < e.meltK ? 's' : null;
  if (tempK < e.meltK) return 's';
  if (tempK < e.boilK) return 'l';
  return 'g';
}

export const isMetal = (c: ElementCategory) =>
  c === 'alkali' || c === 'alkaline-earth' || c === 'transition' || c === 'post-transition' || c === 'lanthanide' || c === 'actinide';
