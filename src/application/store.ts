import { create } from 'zustand';
import { catalog } from '../infrastructure/catalog';
import {
  addReagent, addVessel, emptyVessel, initialState, measure, moveVessel, removeVessel, tick, toggleBurner, transfer,
  type Deps, type LabState, type MeasureTool,
} from './labSession';
import { DROP_ML, POUR_MAX_ML, POUR_MIN_ML, SLOTS, type VesselKind } from './layout';
import type { Lang } from '../domain/lab/types';

export type Selection =
  | { kind: 'none' }
  | { kind: 'reagent'; id: string }
  | { kind: 'vessel'; id: string; pourMode: boolean };

export type DoseMode = 'pour' | 'drop';
export type Quality = 'high' | 'low';
export type CameraPreset = 'bench' | 'overview' | 'shelf' | 'focus';
export type Screen = 'menu' | 'lab';

/** "Formula sinash"dan kelgan tezkor sinov: qaysi reaksiya va qaysi reaktivlar tayyorlandi */
export interface QuickTest {
  readonly reactionId: string;
  readonly firstReagentId: string;
  readonly secondReagentId: string;
  readonly vesselId: string;
}

const LANG_KEY = 'kimyolab.lang';
function loadLang(): Lang {
  try {
    const v = typeof localStorage !== 'undefined' ? localStorage.getItem(LANG_KEY) : null;
    return v === 'ru' || v === 'en' || v === 'uz' ? v : 'uz';
  } catch { return 'uz'; }
}

export interface PourAnim {
  readonly key: number;
  readonly fromReagentId?: string;
  readonly fromVesselId?: string;
  readonly toVesselId: string;
  readonly startedAt: number;
  readonly drop: boolean;
}

interface UiState {
  selection: Selection;
  pourVolumeMl: number;
  doseMode: DoseMode;
  draggingId: string | null;
  pourAnim: PourAnim | null;
  shakeKey: Record<string, number>;
  cameraPreset: CameraPreset;
  cameraNonce: number;
  /** Reaksiya bo'lganda kamerani idishga yaqinlashtirish */
  autoFocus: boolean;
  /** 'focus' rejimida qaysi idishga qaraladi */
  focusVesselId: string | null;
  quality: Quality;
  activeLabWorkId: string | null;
  manualDone: Record<string, boolean>;
  journalOpen: boolean;
  quickTest: QuickTest | null;
  /** Nazorat savollari natijalari: labWorkId -> ball */
  quizResults: Record<string, { score: number; total: number }>;
}

interface AppUi {
  lang: Lang;
  screen: Screen;
  boardOpen: boolean;
  /** Davriy jadval oynasi: ochiq bo'lsa tanlangan element (yoki null) */
  periodic: { open: boolean; z: number | null };
}

interface Actions {
  tapReagent(id: string): void;
  tapVessel(id: string): void;
  tapBurner(): void;
  clearSelection(): void;
  setPourVolume(ml: number): void;
  setDoseMode(m: DoseMode): void;
  startPourMode(): void;
  emptySelected(): void;
  shakeSelected(): void;
  removeSelected(): void;
  moveSelectedToBurner(): void;
  addVessel(kind: VesselKind): void;
  setDragging(id: string | null): void;
  dropVessel(id: string, x: number, z: number): void;
  step(dt: number): void;
  setCamera(p: CameraPreset): void;
  toggleAutoFocus(): void;
  setQuality(q: Quality): void;
  setLabWork(id: string | null): void;
  toggleManualStep(key: string): void;
  setJournalOpen(v: boolean): void;
  reset(): void;
  setLang(l: Lang): void;
  openLab(labWorkId?: string | null): void;
  goMenu(): void;
  setBoardOpen(v: boolean): void;
  openPeriodic(z?: number | null): void;
  closePeriodic(): void;
  selectElement(z: number | null): void;
  openLabWithReagent(reagentId: string): void;
  startQuickTest(reactionId: string, reagentIds: readonly string[]): void;
  measureSelected(tool: MeasureTool): void;
  setQuizResult(labWorkId: string, score: number, total: number): void;
}

export type Store = LabState & UiState & AppUi & Actions;

/** Yangi reaksiya bo'ldimi (xabarlar bo'yicha) — kamera avto-fokusi uchun */
function newReaction(before: LabState, after: LabState): boolean {
  const n = (s: LabState) => s.messages.reduce((a, m) => a + (m.kind === 'reaction' ? 1 : 0), 0);
  return after.messages.length !== before.messages.length && n(after) > n(before);
}
function focusPatch(s: Store, before: LabState, after: LabState, vesselId: string): Partial<Store> {
  if (!s.autoFocus || !newReaction(before, after)) return {};
  return { cameraPreset: 'focus', focusVesselId: vesselId, cameraNonce: s.cameraNonce + 1 };
}

const deps: Deps = { substances: catalog.substances, reactions: catalog.reactions, cautions: catalog.cautions };
let animSeq = 1;

function defaultQuality(): Quality {
  if (typeof navigator === 'undefined') return 'high';
  const weak = (navigator.hardwareConcurrency ?? 8) <= 4 || /Android|Mobile/i.test(navigator.userAgent);
  return weak ? 'low' : 'high';
}

const initialUi = (): UiState => ({
  selection: { kind: 'none' },
  pourVolumeMl: 2,
  doseMode: 'pour',
  draggingId: null,
  pourAnim: null,
  shakeKey: {},
  cameraPreset: 'bench',
  cameraNonce: 0,
  autoFocus: true,
  focusVesselId: null,
  quality: defaultQuality(),
  activeLabWorkId: catalog.labWorks[0]?.id ?? null,
  manualDone: {},
  journalOpen: false,
  quickTest: null,
  quizResults: {},
});

export const useLab = create<Store>()((set, get) => ({
  ...initialState(),
  ...initialUi(),
  lang: loadLang(),
  screen: 'menu',
  boardOpen: false,
  periodic: { open: false, z: null },

  tapReagent(id) {
    const sel = get().selection;
    set({ selection: sel.kind === 'reagent' && sel.id === id ? { kind: 'none' } : { kind: 'reagent', id } });
  },

  tapVessel(id) {
    const s = get();
    const sel = s.selection;
    const drop = s.doseMode === 'drop';
    const vol = drop ? DROP_ML : s.pourVolumeMl;
    if (sel.kind === 'reagent') {
      const reagent = catalog.reagents.find((r) => r.id === sel.id);
      if (!reagent) return;
      const res = addReagent(s, id, reagent, vol, deps);
      set({ ...res.state, ...focusPatch(s, s, res.state, id), pourAnim: res.ok ? { key: animSeq++, fromReagentId: reagent.id, toVesselId: id, startedAt: performance.now(), drop } : s.pourAnim });
      return; // reaktiv tanlangan holda qoladi — ketma-ket quyish/tomizish qulay
    }
    if (sel.kind === 'vessel' && sel.pourMode && sel.id !== id) {
      const res = transfer(s, sel.id, id, vol, deps);
      set({ ...res.state, ...focusPatch(s, s, res.state, id), pourAnim: res.ok ? { key: animSeq++, fromVesselId: sel.id, toVesselId: id, startedAt: performance.now(), drop } : s.pourAnim });
      return; // quyish rejimi saqlanadi — bir necha marta quyish mumkin
    }
    set({ selection: sel.kind === 'vessel' && sel.id === id && !sel.pourMode ? { kind: 'none' } : { kind: 'vessel', id, pourMode: false } });
  },

  tapBurner() { set(toggleBurner(get())); },
  clearSelection() { set({ selection: { kind: 'none' } }); },
  setPourVolume(ml) {
    if (Number.isFinite(ml)) set({ pourVolumeMl: Math.round(Math.min(POUR_MAX_ML, Math.max(POUR_MIN_ML, ml)) * 100) / 100 });
  },
  setDoseMode(m) { set({ doseMode: m }); },
  startPourMode() {
    const sel = get().selection;
    if (sel.kind === 'vessel') set({ selection: { ...sel, pourMode: !sel.pourMode } });
  },
  emptySelected() {
    const sel = get().selection;
    if (sel.kind === 'vessel') set(emptyVessel(get(), sel.id));
  },
  shakeSelected() {
    const sel = get().selection;
    if (sel.kind !== 'vessel') return;
    set({ shakeKey: { ...get().shakeKey, [sel.id]: (get().shakeKey[sel.id] ?? 0) + 1 } });
  },
  removeSelected() {
    const sel = get().selection;
    if (sel.kind !== 'vessel') return;
    const next = removeVessel(get(), sel.id);
    set({ ...next, selection: next.vessels.some((v) => v.id === sel.id) ? sel : { kind: 'none' } });
  },
  moveSelectedToBurner() {
    const sel = get().selection;
    if (sel.kind !== 'vessel') return;
    const b = SLOTS.find((x) => x.isBurner)!;
    set(moveVessel(get(), sel.id, b.x, b.z));
  },
  addVessel(kind) { set(addVessel(get(), kind)); },
  setDragging(id) { set({ draggingId: id }); },
  dropVessel(id, x, z) { set({ ...moveVessel(get(), id, x, z), draggingId: null }); },
  step(dt) {
    const s = get();
    const next = tick(s, dt, deps);
    set({ time: next.time, vessels: next.vessels, messages: next.messages, lastReactionId: next.lastReactionId, observedReactions: next.observedReactions });
  },
  setCamera(p) {
    const sel = get().selection;
    set({ cameraPreset: p, cameraNonce: get().cameraNonce + 1, ...(p === 'focus' && sel.kind === 'vessel' ? { focusVesselId: sel.id } : {}) });
  },
  toggleAutoFocus() { set({ autoFocus: !get().autoFocus }); },
  setQuality(q) { set({ quality: q }); },
  setLabWork(id) { set({ activeLabWorkId: id }); },
  toggleManualStep(key) { set({ manualDone: { ...get().manualDone, [key]: !get().manualDone[key] } }); },
  setJournalOpen(v) { set({ journalOpen: v }); },
  measureSelected(tool) {
    const sel = get().selection;
    if (sel.kind === 'vessel') set(measure(get(), sel.id, tool, deps));
  },
  setQuizResult(labWorkId, score, total) { set({ quizResults: { ...get().quizResults, [labWorkId]: { score, total } } }); },
  reset() { set({ ...initialState(), ...initialUi(), quality: get().quality, autoFocus: get().autoFocus, activeLabWorkId: get().activeLabWorkId, quickTest: null, quizResults: get().quizResults }); },
  setLang(l) {
    set({ lang: l });
    try { localStorage.setItem(LANG_KEY, l); } catch { /* xususiy rejim — saqlanmaydi */ }
  },
  openLab(labWorkId) {
    set({ ...initialState(), ...initialUi(), quality: get().quality, activeLabWorkId: labWorkId === undefined ? catalog.labWorks[0]?.id ?? null : labWorkId, screen: 'lab' });
  },
  goMenu() { set({ screen: 'menu', selection: { kind: 'none' }, journalOpen: false }); },
  setBoardOpen(v) { set({ boardOpen: v }); },
  openPeriodic(z = null) { set({ periodic: { open: true, z } }); },
  closePeriodic() { set({ periodic: { open: false, z: get().periodic.z } }); },
  selectElement(z) { set({ periodic: { ...get().periodic, z } }); },
  openLabWithReagent(reagentId) {
    get().openLab(null);
    set({ periodic: { open: false, z: get().periodic.z }, selection: { kind: 'reagent', id: reagentId } });
  },
  startQuickTest(reactionId, reagentIds) {
    const reagents = reagentIds.map((id) => catalog.reagents.find((r) => r.id === id)).filter((r) => r !== undefined);
    if (reagents.length < 2) return;
    // qattiq modda (granula) avval solinadi, eritma ustidan quyiladi — haqiqiy laboratoriyadagidek
    const sorted = [...reagents].sort((a, b) => (a.form === 'solid' ? -1 : 0) - (b.form === 'solid' ? -1 : 0));
    const [first, second] = [sorted[0]!, sorted[1]!];
    const vesselId = 'flask-1';
    let lab = initialState();
    const res = addReagent(lab, vesselId, first, 2, deps);
    lab = res.state;
    set({
      ...lab, ...initialUi(), quality: get().quality, screen: 'lab', activeLabWorkId: null,
      selection: { kind: 'reagent', id: second.id }, pourVolumeMl: 2,
      quickTest: { reactionId, firstReagentId: first.id, secondReagentId: second.id, vesselId },
    });
  },
}));

export { catalog };
