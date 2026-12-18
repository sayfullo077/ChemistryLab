import { useMemo } from 'react';
import { catalog, useLab } from '../../application/store';
import type { LabMessage, VesselRef } from '../../application/labSession';
import type { VesselKind } from '../../application/layout';
import type { Lang, PhClass, LabWorkDef, ReactionDef, ReagentDef, Substance } from '../../domain/lab/types';
import { prettyFormula } from '../format';
import { STRINGS, type StrKey } from './strings';

export const LANGS: { id: Lang; label: string; name: string }[] = [
  { id: 'uz', label: 'UZ', name: 'O‘zbekcha' },
  { id: 'ru', label: 'RU', name: 'Русский' },
  { id: 'en', label: 'EN', name: 'English' },
];

const LOCALE: Record<Lang, string> = { uz: 'uz-UZ', ru: 'ru-RU', en: 'en-US' };
const KIND_KEY: Record<VesselKind, StrKey> = { testTube: 'kindTestTube', flask: 'kindFlask', beaker: 'kindBeaker' };
const KIND_LONG: Record<VesselKind, StrKey> = { testTube: 'kindTestTubeLong', flask: 'kindFlaskLong', beaker: 'kindBeakerLong' };
const MSG_KEY: Record<LabMessage['code'], StrKey> = {
  ready: 'mReady', noSlot: 'mNoSlot', vesselAdded: 'mVesselAdded', notEmpty: 'mNotEmpty', vesselRemoved: 'mVesselRemoved',
  reaction: 'mReaction', safety: 'mSafety', unknownMix: 'mUnknownMix', noReaction: 'mNoReaction', caution: 'mCaution',
  overHalf: 'mOverHalf', overHalfShort: 'mOverHalfShort', added: 'mAdded', hazard: 'mReaction', sourceEmpty: 'mSourceEmpty',
  poured: 'mPoured', emptied: 'mEmptied', burnerOn: 'mBurnerOn', burnerOff: 'mBurnerOff', onBurnerHot: 'mOnBurnerHot', onBurnerCold: 'mOnBurnerCold',
  thermo: 'mThermo', paper: 'mPaper', paperEmpty: 'mPaperEmpty',
};

export const CAUTION_KEY: Record<string, StrKey> = {
  slightlySoluble: 'crSlightlySoluble', noData: 'crNoData', hno3Metal: 'crHno3Metal', alFilm: 'crAlFilm', complexRedox: 'crComplexRedox',
};

/** Universal indikator qog'oz rangi muhit sinfiga qarab (standart rang shkalasi). */
const PAPER_COLOR: Record<PhClass, StrKey> = { veryAcidic: 'pcRed', acidic: 'pcOrange', neutral: 'pcGreen', weaklyBasic: 'pcTeal', basic: 'pcViolet' };
const PH_KEY: Record<PhClass, StrKey> = { veryAcidic: 'phVeryAcidic', acidic: 'phAcidic', neutral: 'phNeutral', weaklyBasic: 'phWeaklyBasic', basic: 'phBasic' };

function fill(s: string, vars?: Record<string, string | number>): string {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** Tilga bog'liq barcha matnlar: interfeys + ma'lumotlar (reaksiyalar, moddalar, laboratoriya ishlari). */
export function makeI18n(lang: Lang) {
  const dict = STRINGS[lang];
  const pack = lang === 'uz' ? undefined : catalog.translations[lang];
  const t = (key: StrKey, vars?: Record<string, string | number>) => fill(dict[key], vars);
  const num = (n: number, digits = 2) => n.toLocaleString(LOCALE[lang], { maximumFractionDigits: digits, minimumFractionDigits: 0 });

  const subName = (s: Substance) => pack?.substances[s.id]?.name ?? s.nameUz;
  const subHazard = (s: Substance) => (s.hazardUz ? pack?.substances[s.id]?.hazard ?? s.hazardUz : undefined);
  const reagentLabel = (r: ReagentDef) => {
    const raw = pack?.reagents[r.id] ?? r.labelUz;
    // "CuSO4 0,5 M" -> "CuSO₄ 0,5 M"
    return raw.replace(/^(\S+)/, (f) => (/\d/.test(f) ? prettyFormula(f) : f));
  };
  const rx = (r: ReactionDef) => {
    const p = pack?.reactions[r.id];
    return {
      title: p?.title ?? r.titleUz,
      type: p?.type ?? r.type,
      observation: p?.observation ?? r.observation.textUz,
      safety: p?.safety ?? r.safetyUz,
      concentration: r.conditions.concentrationUz ? p?.concentration ?? r.conditions.concentrationUz : undefined,
      note: r.conditions.noteUz ? p?.note ?? r.conditions.noteUz : undefined,
    };
  };
  const lw = (l: LabWorkDef) => {
    const p = pack?.labworks[l.id];
    return {
      title: p?.title ?? l.titleUz,
      goal: p?.goal ?? l.goalUz,
      steps: l.steps.map((s, i) => p?.steps[i] ?? s.textUz),
      theory: l.theoryUz ? p?.theory ?? l.theoryUz : undefined,
      quiz: (l.quiz ?? []).map((q, k) => {
        const tq = p?.quiz?.[k];
        return { q: tq?.q ?? q.qUz, options: tq?.options ?? q.optionsUz, answer: q.answer, explain: q.explainUz ? tq?.explain ?? q.explainUz : undefined };
      }),
    };
  };
  const vesselName = (v: VesselRef) => `${dict[KIND_KEY[v.kind]]} ${v.num}`;
  const kindLong = (k: VesselKind) => dict[KIND_LONG[k]];

  const msgText = (m: LabMessage): string => {
    const p = m.p;
    const r = m.reactionId ? catalog.reactions.find((x) => x.id === m.reactionId) : undefined;
    const vars: Record<string, string | number> = {};
    if (p.v) vars.v = vesselName(p.v);
    if (p.to) vars.to = vesselName(p.to);
    if (p.ml !== undefined) vars.ml = num(p.ml);
    if (p.cap !== undefined) vars.cap = num(p.cap);
    if (p.reagent) { const g = catalog.reagents.find((x) => x.id === p.reagent); vars.reagent = g ? reagentLabel(g) : p.reagent; }
    if (p.amount) vars.amount = p.amount === 'ml' ? t('amtMl', { ml: num(p.ml ?? 0) }) : t(p.amount === 'drop' ? 'amtDrop' : p.amount === 'drops2' ? 'amtDrops2' : 'amtPiece');
    if (m.code === 'hazard') {
      const s = p.substance ? catalog.substances.get(p.substance) : undefined;
      return s ? subHazard(s) ?? '' : '';
    }
    if (p.temp !== undefined) vars.temp = num(p.temp);
    if (p.reason) vars.reason = t(CAUTION_KEY[p.reason] ?? 'crNoData');
    if (m.code === 'paper') {
      if (!p.ph || p.ph === 'unknown') return t('mPaperUnknown', vars);
      vars.color = t(PAPER_COLOR[p.ph]);
      vars.ph = t(PH_KEY[p.ph]);
    }
    if (r) { const x = rx(r); vars.title = x.title; vars.obs = x.observation; vars.safety = x.safety; }
    return t(MSG_KEY[m.code], vars);
  };

  return { lang, t, num, subName, subHazard, reagentLabel, rx, lw, vesselName, kindLong, msgText, locale: LOCALE[lang] };
}

export type I18n = ReturnType<typeof makeI18n>;

export function useI18n(): I18n {
  const lang = useLab((s) => s.lang);
  return useMemo(() => makeI18n(lang), [lang]);
}
