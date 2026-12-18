/**
 * Ilova qatlami: foydalanuvchi amallari (use-case) — toza funksiyalar.
 * UI (React/Three) bu yerga bog'liq, bu qatlam esa faqat domain'ga bog'liq.
 */
import { EPS, findCaution, mixturePh, possibleKinetic, react, reactKinetic, type CautionRule } from '../domain/lab/engine';
import type { Contents, PhClass, ReactionDef, ReagentDef, Substance } from '../domain/lab/types';
import { DROP_ML, POUR_MAX_ML, POUR_MIN_ML, SLOTS, SNAP_RADIUS, VESSEL_SPECS, type VesselKind } from './layout';

export const ROOM_TEMP = 20;
const WATER_HEAT_CAPACITY = 4.18; // J/(g·K)
const HEAT_RATE: Record<VesselKind, number> = { testTube: 3, flask: 1.2, beaker: 0.9 }; // °C/s alangada
const COOL_RATE = 0.25; // °C/s
const INDICATOR_VOLUME_ML = 0.1; // 2 tomchi

export interface Vessel {
  readonly id: string;
  readonly kind: VesselKind;
  /** Tartib raqami (nomi UI'da tanlangan tilda yasaladi: "Probirka 2", "Пробирка 2"...) */
  readonly num: number;
  readonly slotId: string;
  readonly contents: Contents;
  readonly volumeMl: number;
  readonly tempC: number;
  /** Gaz pufakchalari qachongacha ko'rinadi (sessiya vaqti, s) */
  readonly bubblesUntil: number;
  readonly lastReactionIds: readonly string[];
  /** Hozir davom etayotgan sekin reaksiyalar (metall + kislota va h.k.) */
  readonly activeKinetic: readonly string[];
  /** Gaz ajralish tezligi, mmol/s (pufakchalar soni uchun) */
  readonly gasRate: number;
  /** Oxirgi reaksiya effekti — 3D animatsiya va reaksiya kartasi uchun */
  readonly fx: ReactionFx | null;
}

/** Reaksiyada nima kuzatiladi: ko'rgazmali effektlar uchun (ma'lumotlardan hisoblanadi, o'ylab topilmaydi). */
export interface ReactionFx {
  /** Sessiya vaqti, s */
  readonly t: number;
  readonly reactionId: string;
  /** Hosil bo'lgan cho'kma (qattiq mahsulot) */
  readonly precipitate?: string;
  /** Ajralgan gaz */
  readonly gas?: string;
  /** Harorat o'zgarishi, °C */
  readonly dT: number;
  readonly heat: 'ekzotermik' | 'endotermik' | 'sezilarsiz';
  /** Metall sirtiga boshqa metall qoplanadi (o'rin olish) */
  readonly coating?: string;
}

export type LabMessageKind = 'info' | 'success' | 'warning' | 'reaction' | 'unknown' | 'measure';

export interface VesselRef {
  readonly kind: VesselKind;
  readonly num: number;
}

/** Xabar kodi — matn UI qatlamida tanlangan tilda (uz/ru/en) yasaladi. */
export type MsgCode =
  | 'ready' | 'noSlot' | 'vesselAdded' | 'notEmpty' | 'vesselRemoved'
  | 'reaction' | 'safety' | 'unknownMix' | 'noReaction' | 'caution'
  | 'overHalf' | 'overHalfShort' | 'added' | 'hazard' | 'sourceEmpty' | 'poured' | 'emptied'
  | 'burnerOn' | 'burnerOff' | 'onBurnerHot' | 'onBurnerCold'
  | 'thermo' | 'paper' | 'paperEmpty';

export interface MsgParams {
  readonly v?: VesselRef;
  readonly to?: VesselRef;
  readonly reagent?: string;
  readonly substance?: string;
  readonly ml?: number;
  readonly cap?: number;
  readonly amount?: 'ml' | 'drop' | 'drops2' | 'piece';
  /** Termometr ko'rsatkichi, °C */
  readonly temp?: number;
  /** Ehtiyotkor javob sababi (CautionReason) */
  readonly reason?: string;
  /** Indikator qog'oz natijasi */
  readonly ph?: PhClass | 'unknown';
}

export interface LabMessage {
  readonly id: number;
  /** Sessiya vaqti, s */
  readonly t: number;
  readonly kind: LabMessageKind;
  readonly code: MsgCode;
  readonly p: MsgParams;
  readonly reactionId?: string;
}

export interface LabState {
  readonly vessels: readonly Vessel[];
  readonly burnerOn: boolean;
  readonly time: number;
  readonly messages: readonly LabMessage[];
  readonly lastReactionId: string | null;
  /** Sessiyada sodir bo'lgan reaksiyalar (laboratoriya ishi bosqichlarini tekshirish uchun) */
  readonly observedReactions: readonly string[];
}

export interface Deps {
  readonly substances: ReadonlyMap<string, Substance>;
  readonly reactions: readonly ReactionDef[];
  /** Ishonchli qoida yo'q juftliklar (ehtiyotkor javob) */
  readonly cautions?: readonly CautionRule[];
}

let msgSeq = 1;
function msg(kind: LabMessageKind, code: MsgCode, p: MsgParams = {}, reactionId?: string): LabMessage {
  return { id: msgSeq++, t: 0, kind, code, p, reactionId };
}
const ref = (v: Vessel): VesselRef => ({ kind: v.kind, num: v.num });
function pushMsg(state: LabState, ...m: LabMessage[]): LabState {
  return { ...state, messages: [...state.messages, ...m.map((x) => ({ ...x, t: state.time }))].slice(-300) };
}

function mkVessel(id: string, kind: VesselKind, slotId: string, num: number): Vessel {
  return { id, kind, slotId, num, contents: {}, volumeMl: 0, tempC: ROOM_TEMP, bubblesUntil: 0, lastReactionIds: [], activeKinetic: [], gasRate: 0, fx: null };
}

export function initialState(): LabState {
  return {
    vessels: [
      ...[1, 2, 3, 4].map((i) => mkVessel(`tube-${i}`, 'testTube', `rack-${i}`, i)),
      mkVessel('flask-1', 'flask', 'bench-1', 1),
      mkVessel('beaker-1', 'beaker', 'bench-4', 1),
    ],
    burnerOn: false,
    time: 0,
    messages: [msg('info', 'ready')],
    lastReactionId: null,
    observedReactions: [],
  };
}

/** Bo'sh mos joyga yangi idish qo'yish (shkafdan olish). */
export function addVessel(state: LabState, kind: VesselKind): LabState {
  const free = SLOTS.filter((s) => !s.isBurner && s.accepts.includes(kind) && !state.vessels.some((v) => v.slotId === s.id));
  const slot = kind === 'testTube' ? free.find((s) => s.isRack) ?? free[0] : free[0];
  if (!slot) return pushMsg(state, msg('warning', 'noSlot'));
  const n = state.vessels.filter((v) => v.kind === kind).length + 1;
  let i = n;
  while (state.vessels.some((v) => v.id === `${kind}-${i}`)) i++;
  return pushMsg({ ...state, vessels: [...state.vessels, mkVessel(`${kind}-${i}`, kind, slot.id, i)] }, msg('info', 'vesselAdded', { v: { kind, num: i } }));
}

/** Bo'sh idishni stoldan olib tashlash. */
export function removeVessel(state: LabState, id: string): LabState {
  const v = state.vessels.find((x) => x.id === id);
  if (!v) return state;
  if (v.volumeMl > 0 || Object.keys(v.contents).length) return pushMsg(state, msg('warning', 'notEmpty', { v: ref(v) }));
  return pushMsg({ ...state, vessels: state.vessels.filter((x) => x.id !== id) }, msg('info', 'vesselRemoved', { v: ref(v) }));
}

function updateVessel(state: LabState, id: string, fn: (v: Vessel) => Vessel): LabState {
  return { ...state, vessels: state.vessels.map((v) => (v.id === id ? fn(v) : v)) };
}

function meaningfulSubstances(c: Contents, subs: ReadonlyMap<string, Substance>): string[] {
  return Object.keys(c).filter((id) => (c[id] ?? 0) > EPS && id !== 'h2o' && !subs.get(id)?.indicator);
}

function fxFor(reactionId: string, deps: Deps, t: number, dT: number, hadSolids: ReadonlySet<string>): ReactionFx | null {
  const r = deps.reactions.find((x) => x.id === reactionId);
  if (!r) return null;
  const solidProducts = r.products.filter((p) => deps.substances.get(p.substance)?.phase === 's');
  const gas = r.products.find((p) => deps.substances.get(p.substance)?.phase === 'g')?.substance;
  const metalSolidReactant = r.reactants.some((p) => deps.substances.get(p.substance)?.phase === 's' && /^[A-Z][a-z]?$/.test(deps.substances.get(p.substance)!.formula));
  const metalProduct = solidProducts.find((p) => /^[A-Z][a-z]?$/.test(deps.substances.get(p.substance)!.formula));
  const precipitate = solidProducts.find((p) => p !== metalProduct && !hadSolids.has(p.substance))?.substance;
  return { t, reactionId, precipitate, gas, dT, heat: r.observation.heat, coating: metalSolidReactant && metalProduct ? metalProduct.substance : undefined };
}

/** Domain reaksiya dvigatelini ishga tushiradi va natijani holatga yozadi. */
function runChemistry(state: LabState, vesselId: string, deps: Deps, mixedNew: boolean): LabState {
  const v = state.vessels.find((x) => x.id === vesselId);
  if (!v) return state;
  const hadSolids = new Set(Object.keys(v.contents).filter((k) => deps.substances.get(k)?.phase === 's'));
  const res = react(v.contents, v.tempC, deps.reactions, deps.substances);
  let tempC = v.tempC;
  if (res.heatReleasedJ !== 0 && v.volumeMl > 0) {
    tempC = Math.min(100, tempC + res.heatReleasedJ / (v.volumeMl * WATER_HEAT_CAPACITY));
  }
  const gasMmol = Object.values(res.gasesReleased).reduce((a, b) => a + b, 0);
  const bubblesUntil = gasMmol > EPS ? Math.max(v.bubblesUntil, state.time + Math.min(8, 2.5 + gasMmol * 2)) : v.bubblesUntil;
  // Sekin reaksiyalar: yangi boshlanganlari xabar qilinadi, so'ng tick() da vaqt bo'yicha boradi
  const possible = possibleKinetic(res.contents, tempC, deps.reactions);
  const started = possible.filter((id) => !v.activeKinetic.includes(id));
  const eventIds = [...res.events.map((e) => e.reactionId), ...started];
  const lastId = eventIds[eventIds.length - 1];
  const fx = lastId ? fxFor(lastId, deps, state.time, tempC - v.tempC, hadSolids) : v.fx;
  let next = updateVessel(state, vesselId, (old) => ({
    ...old,
    contents: res.contents,
    tempC,
    bubblesUntil,
    activeKinetic: possible,
    lastReactionIds: eventIds.length ? eventIds : old.lastReactionIds,
    fx,
  }));
  if (eventIds.length) {
    const msgs = eventIds.map((id) => msg('reaction', 'reaction', { v: ref(v) }, id));
    const observed = [...new Set([...next.observedReactions, ...eventIds])];
    next = pushMsg({ ...next, lastReactionId: lastId!, observedReactions: observed }, ...msgs, msg('warning', 'safety', {}, lastId));
  } else if (mixedNew && !possible.length && meaningfulSubstances(res.contents, deps.substances).length >= 2) {
    const caution = findCaution(res.contents, deps.cautions ?? []);
    if (caution) return pushMsg(next, msg('unknown', 'caution', { v: ref(v), reason: caution.reason }));
    const ph = mixturePh(res.contents, deps.substances);
    next = pushMsg(next, msg('unknown', ph === 'unknown' ? 'unknownMix' : 'noReaction', { v: ref(v) }));
  }
  return next;
}

/** Sekin reaksiyalarni dt soniyaga suradi (gaz asta-sekin ajraladi, metall asta eriydi). */
function advanceKinetic(state: LabState, v: Vessel, dt: number, deps: Deps): LabState {
  const active = deps.reactions.filter((r) => v.activeKinetic.includes(r.id));
  const res = reactKinetic(v.contents, v.tempC, active, deps.substances, dt);
  const gas = Object.values(res.gasesReleased).reduce((a, b) => a + b, 0);
  let tempC = v.tempC;
  if (res.heatReleasedJ !== 0 && v.volumeMl > 0) tempC = Math.min(100, tempC + res.heatReleasedJ / (v.volumeMl * WATER_HEAT_CAPACITY));
  const still = possibleKinetic(res.contents, tempC, active);
  let next = updateVessel(state, v.id, (o) => ({
    ...o,
    contents: res.contents,
    tempC,
    gasRate: dt > 0 ? gas / dt : 0,
    bubblesUntil: gas > EPS ? Math.max(o.bubblesUntil, state.time + 0.8) : o.bubblesUntil,
    activeKinetic: still,
  }));
  // hosil bo'lgan mahsulotlar boshqa moddalar bilan reaksiyaga kirishishi mumkin
  if (res.events.length) next = runChemistry(next, v.id, deps, false);
  return next;
}

export type PourResult = { state: LabState; ok: boolean };

/** Reaktivni idishga qo'shish. */
export function addReagent(state: LabState, vesselId: string, reagent: ReagentDef, volumeMl: number, deps: Deps): PourResult {
  const v = state.vessels.find((x) => x.id === vesselId);
  if (!v) return { state, ok: false };
  const sub = deps.substances.get(reagent.substance);
  if (!sub) return { state, ok: false };
  let addMmol: number;
  let addVol: number;
  if (reagent.form === 'solution') {
    if (!(volumeMl >= POUR_MIN_ML - 1e-9 && volumeMl <= POUR_MAX_ML + 1e-9)) return { state, ok: false };
    addMmol = (reagent.concentrationM ?? 0) * volumeMl;
    addVol = volumeMl;
  } else if (reagent.form === 'indicator') {
    addMmol = reagent.portionMmol ?? 0;
    addVol = INDICATOR_VOLUME_ML;
  } else {
    addMmol = reagent.portionMmol ?? 0;
    addVol = 0; // qattiq granula hajmi hisobga olinmaydi
  }
  const cap = VESSEL_SPECS[v.kind].capacityMl;
  if (v.volumeMl + addVol > cap * 0.5 + 1e-9) {
    return { state: pushMsg(state, msg('warning', 'overHalf', { v: ref(v), cap: cap / 2 })), ok: false };
  }
  const contents = { ...v.contents, [sub.id]: (v.contents[sub.id] ?? 0) + addMmol };
  let next = updateVessel(state, vesselId, (old) => ({ ...old, contents, volumeMl: old.volumeMl + addVol }));
  const amount = reagent.form === 'indicator' ? 'drops2' : reagent.form === 'solid' ? 'piece' : volumeMl <= DROP_ML + 1e-9 ? 'drop' : 'ml';
  next = pushMsg(next, msg('info', 'added', { v: ref(v), amount, ml: +volumeMl.toFixed(2), reagent: reagent.id }));
  if (sub.hazardUz && !(v.contents[sub.id] ?? 0)) next = pushMsg(next, msg('warning', 'hazard', { substance: sub.id }));
  const hadOthers = meaningfulSubstances(v.contents, deps.substances).some((id) => id !== sub.id);
  return { state: runChemistry(next, vesselId, deps, hadOthers), ok: true };
}

/** Bir idishdan boshqasiga quyish (hajmga proporsional). */
export function transfer(state: LabState, fromId: string, toId: string, volumeMl: number, deps: Deps): PourResult {
  const from = state.vessels.find((x) => x.id === fromId);
  const to = state.vessels.find((x) => x.id === toId);
  if (!from || !to || fromId === toId) return { state, ok: false };
  if (from.volumeMl <= EPS) return { state: pushMsg(state, msg('info', 'sourceEmpty', { v: ref(from) })), ok: false };
  const vol = Math.min(volumeMl, from.volumeMl);
  const cap = VESSEL_SPECS[to.kind].capacityMl;
  if (to.volumeMl + vol > cap * 0.5 + 1e-9) {
    return { state: pushMsg(state, msg('warning', 'overHalfShort', { v: ref(to) })), ok: false };
  }
  const frac = vol / from.volumeMl;
  const moved: Record<string, number> = {};
  const left: Record<string, number> = {};
  for (const [id, n] of Object.entries(from.contents)) {
    moved[id] = n * frac;
    left[id] = n * (1 - frac);
  }
  const merged: Record<string, number> = { ...to.contents };
  for (const [id, n] of Object.entries(moved)) merged[id] = (merged[id] ?? 0) + n;
  const mixT = to.volumeMl + vol > 0 ? (to.tempC * to.volumeMl + from.tempC * vol) / (to.volumeMl + vol) : ROOM_TEMP;
  const hadOthers = meaningfulSubstances(to.contents, deps.substances).length > 0;
  let next = updateVessel(state, fromId, (v) => ({ ...v, contents: left, volumeMl: v.volumeMl - vol }));
  next = updateVessel(next, toId, (v) => ({ ...v, contents: merged, volumeMl: v.volumeMl + vol, tempC: mixT }));
  next = pushMsg(next, msg('info', 'poured', { v: ref(from), to: ref(to), ml: +vol.toFixed(1) }));
  return { state: runChemistry(next, toId, deps, hadOthers), ok: true };
}

export function emptyVessel(state: LabState, id: string): LabState {
  const v = state.vessels.find((x) => x.id === id);
  if (!v) return state;
  return pushMsg(
    updateVessel(state, id, (old) => ({ ...old, contents: {}, volumeMl: 0, tempC: ROOM_TEMP, bubblesUntil: 0, lastReactionIds: [] })),
    msg('info', 'emptied', { v: ref(v) }),
  );
}

export function toggleBurner(state: LabState): LabState {
  const on = !state.burnerOn;
  return pushMsg({ ...state, burnerOn: on }, on
    ? msg('warning', 'burnerOn')
    : msg('info', 'burnerOff'));
}

/** Idishni eng yaqin bo'sh va mos joyga qo'yish. */
export function moveVessel(state: LabState, id: string, x: number, z: number): LabState {
  const v = state.vessels.find((q) => q.id === id);
  if (!v) return state;
  let best: (typeof SLOTS)[number] | null = null;
  let bestD = SNAP_RADIUS;
  for (const s of SLOTS) {
    if (!s.accepts.includes(v.kind)) continue;
    const occupied = state.vessels.some((o) => o.id !== id && o.slotId === s.id);
    if (occupied) continue;
    const d = Math.hypot(s.x - x, s.z - z);
    if (d < bestD) { bestD = d; best = s; }
  }
  if (!best || best.id === v.slotId) return state;
  let next = updateVessel(state, id, (o) => ({ ...o, slotId: best.id }));
  if (best.isBurner) {
    next = pushMsg(next, msg('info', next.burnerOn ? 'onBurnerHot' : 'onBurnerCold', { v: ref(v) }));
  }
  return next;
}

/** Vaqt qadami: qizdirish/sovish va haroratga bog'liq reaksiyalar. */
export function tick(state: LabState, dt: number, deps: Deps): LabState {
  const time = state.time + dt;
  let next: LabState = { ...state, time };
  for (const v of state.vessels) {
    const onBurner = SLOTS.find((s) => s.id === v.slotId)?.isBurner === true;
    let t = v.tempC;
    if (onBurner && state.burnerOn) {
      const max = v.volumeMl > 0 ? 100 : 150;
      t = Math.min(max, t + HEAT_RATE[v.kind] * dt);
    } else if (t > ROOM_TEMP) {
      t = Math.max(ROOM_TEMP, t - COOL_RATE * dt);
    }
    if (v.activeKinetic.length) next = advanceKinetic(next, next.vessels.find((x) => x.id === v.id)!, dt, deps);
    else if (v.gasRate) next = updateVessel(next, v.id, (o) => ({ ...o, gasRate: 0 }));
    if (t !== v.tempC) {
      const crossed = deps.reactions.some((r) => r.conditions.minTempC !== undefined && v.tempC < r.conditions.minTempC && t >= r.conditions.minTempC);
      next = updateVessel(next, v.id, (o) => ({ ...o, tempC: t }));
      if (crossed || (onBurner && state.burnerOn)) next = runChemistry(next, v.id, deps, false);
    }
  }
  return next;
}

/** Ko'rsatish uchun: idishdagi suyuqlik rangi, cho'kmalar va muhit. */
export interface VesselView {
  readonly liquidColor: string | null; // null = rangsiz
  readonly liquidOpacity: number;
  readonly solids: readonly { id: string; color: string; mmol: number }[];
  readonly ph: PhClass | 'unknown' | null;
}

function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex([r, g, b]: [number, number, number]): string {
  return '#' + [r, g, b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
}

export function describeVessel(v: Vessel, subs: ReadonlyMap<string, Substance>): VesselView {
  const ph = mixturePh(v.contents, subs);
  const solids: { id: string; color: string; mmol: number }[] = [];
  const colored: { rgb: [number, number, number]; w: number }[] = [];
  for (const [id, n] of Object.entries(v.contents)) {
    const s = subs.get(id);
    if (!s || n < EPS) continue;
    if (s.phase === 's') { solids.push({ id, color: s.color ?? '#cccccc', mmol: n }); continue; }
    if (s.indicator && ph && ph !== 'unknown') {
      const c = s.indicator[ph];
      if (c !== 'none') colored.push({ rgb: hexToRgb(c), w: 3 });
      continue;
    }
    if (s.color && v.volumeMl > 0) colored.push({ rgb: hexToRgb(s.color), w: Math.min(3, (n / v.volumeMl) * 6) });
  }
  if (!colored.length) return { liquidColor: null, liquidOpacity: 0.35, solids, ph };
  const tw = colored.reduce((a, c) => a + c.w, 0);
  const rgb: [number, number, number] = [0, 0, 0];
  for (const c of colored) for (let i = 0; i < 3; i++) rgb[i]! += (c.rgb[i]! * c.w) / tw;
  return { liquidColor: rgbToHex(rgb), liquidOpacity: Math.min(0.9, 0.45 + tw * 0.15), solids, ph };
}

export type MeasureTool = 'thermo' | 'paper';

/**
 * O'lchov asboblari: termometr (idishdagi harorat) va universal indikator qog'oz (muhit sinfi).
 * Idish tarkibi o'zgarmaydi; noma'lum aralashmada natija "noma'lum" bo'ladi — taxmin qilinmaydi.
 */
export function measure(state: LabState, id: string, tool: MeasureTool, deps: Deps): LabState {
  const v = state.vessels.find((x) => x.id === id);
  if (!v) return state;
  if (tool === 'thermo') return pushMsg(state, msg('measure', 'thermo', { v: ref(v), temp: Math.round(v.tempC * 10) / 10 }));
  const ph = v.volumeMl > EPS ? mixturePh(v.contents, deps.substances) : null;
  if (!ph) return pushMsg(state, msg('measure', 'paperEmpty', { v: ref(v) }));
  return pushMsg(state, msg(ph === 'unknown' ? 'unknown' : 'measure', 'paper', { v: ref(v), ph }));
}
