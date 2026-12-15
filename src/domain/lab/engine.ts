import type { Contents, PhClass, ReactionDef, Substance } from './types';

export const EPS = 1e-6;

export interface ReactionEvent {
  readonly reactionId: string;
  /** reaksiya darajasi (extent), mmol */
  readonly extentMmol: number;
}

export interface ReactResult {
  readonly contents: Contents;
  readonly events: readonly ReactionEvent[];
  /** Chiqib ketgan gazlar, mmol */
  readonly gasesReleased: Readonly<Record<string, number>>;
  /** Ajralgan/yutilgan issiqlik, J (faqat deltaH ma'lum bo'lsa). Musbat = ajralgan. */
  readonly heatReleasedJ: number;
}

function clean(c: Record<string, number>): Record<string, number> {
  for (const k of Object.keys(c)) if ((c[k] ?? 0) < EPS) delete c[k];
  return c;
}

function conditionsMet(r: ReactionDef, tempC: number): boolean {
  if (r.conditions.minTempC !== undefined && tempC < r.conditions.minTempC) return false;
  return true;
}

/**
 * Idish ichidagi moddalarni ma'lumotlar bazasidagi reaksiyalar asosida o'zgartiradi.
 * Faqat ruxsat berilgan (filtrlangan) reaksiyalar qo'llaniladi; topilmasa — hech narsa
 * o'zgarmaydi (o'ylab topilgan natija yo'q).
 */
export function react(
  input: Contents,
  tempC: number,
  reactions: readonly ReactionDef[],
  substances: ReadonlyMap<string, Substance>,
): ReactResult {
  const c: Record<string, number> = { ...input };
  const events: ReactionEvent[] = [];
  const gases: Record<string, number> = {};
  let heat = 0;
  const ordered = [...reactions].sort((a, b) => a.priority - b.priority);

  for (let guard = 0; guard < 50; guard++) {
    let applied = false;
    for (const r of ordered) {
      if (!conditionsMet(r, tempC)) continue;
      let extent = Infinity;
      for (const t of r.reactants) extent = Math.min(extent, (c[t.substance] ?? 0) / t.coef);
      if (!(extent > EPS) || !Number.isFinite(extent)) continue;
      for (const t of r.reactants) c[t.substance] = (c[t.substance] ?? 0) - extent * t.coef;
      for (const t of r.products) {
        const s = substances.get(t.substance);
        const amount = extent * t.coef;
        if (s?.phase === 'g') gases[t.substance] = (gases[t.substance] ?? 0) + amount;
        else c[t.substance] = (c[t.substance] ?? 0) + amount;
      }
      if (r.observation.deltaH_kJ !== undefined) heat += -r.observation.deltaH_kJ * extent; // kJ/mol * mmol = J
      const prev = events.find((e) => e.reactionId === r.id);
      if (prev) (prev as { extentMmol: number }).extentMmol += extent;
      else events.push({ reactionId: r.id, extentMmol: extent });
      applied = true;
      clean(c);
      break; // ustuvorlik bo'yicha qaytadan boshlash
    }
    if (!applied) break;
  }
  return { contents: clean(c), events, gasesReleased: gases, heatReleasedJ: heat };
}

const PH_ORDER: readonly PhClass[] = ['veryAcidic', 'acidic', 'neutral', 'weaklyBasic', 'basic'];

/**
 * Aralashma muhitini taxminiy aniqlaydi. Agar kislota va asos birga qolgan bo'lsa
 * (bazada ular orasida reaksiya yo'q) — 'unknown' qaytariladi.
 */
export function mixturePh(contents: Contents, substances: ReadonlyMap<string, Substance>): PhClass | 'unknown' | null {
  let acid = -1;
  let base = -1;
  let anyAqueous = false;
  for (const [id, n] of Object.entries(contents)) {
    if (n < EPS) continue;
    const s = substances.get(id);
    if (!s || s.indicator) continue;
    if (s.phase === 'aq' || s.phase === 'l') anyAqueous = true;
    if (!s.ph) continue;
    const idx = PH_ORDER.indexOf(s.ph);
    if (idx < 2) acid = acid < 0 ? idx : Math.min(acid, idx);
    if (idx > 2) base = Math.max(base, idx);
  }
  if (!anyAqueous) return null;
  if (acid >= 0 && base >= 0) return 'unknown';
  if (acid >= 0) return PH_ORDER[acid]!;
  if (base >= 0) return PH_ORDER[base]!;
  return 'neutral';
}

/** Har bir modda hajmga qo'shadigan ml (eritmalar uchun). Domain hisob-kitobi. */
export function solutionVolumeMl(mmol: number, concentrationM: number): number {
  return mmol / concentrationM; // mmol / (mol/L) = mL
}
