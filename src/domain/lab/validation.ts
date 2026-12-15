import { checkBalance, parseEquationString } from '../chemistry/equation';
import { molarMass } from '../chemistry/molarMass';
import type { LabWorkDef, ReactionDef, ReagentDef, Substance } from './types';

const STATUSES = new Set(['qoralama', 'tekshiruvda', 'tasdiqlangan']);
const PHASES = new Set(['s', 'l', 'aq', 'g']);
const PH = new Set(['veryAcidic', 'acidic', 'neutral', 'weaklyBasic', 'basic']);
const HEX = /^#[0-9a-fA-F]{6}$/;
const ID = /^[a-z0-9_-]{1,40}$/;

export interface ValidationIssue {
  readonly where: string;
  readonly message: string;
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function str(v: unknown, max = 600): v is string {
  return typeof v === 'string' && v.length > 0 && v.length <= max;
}

/**
 * JSON ma'lumotlarini to'liq tekshiradi: sxema, havolalar, tenglama balansi (massa + zaryad),
 * stexiometrik massa saqlanishi, molyar massaning ma'lumotnomaga mosligi, kuzatuv va faza mosligi.
 */
export function validateDataset(
  rawSubstances: unknown,
  rawReactions: unknown,
  rawReagents: unknown,
  rawLabWorks: unknown = [],
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const err = (where: string, message: string) => issues.push({ where, message });
  const subs = new Map<string, Substance>();

  if (!Array.isArray(rawSubstances)) return [{ where: 'substances', message: 'massiv emas' }];
  for (const s of rawSubstances) {
    const w = `substance:${isObj(s) ? String(s.id) : '?'}`;
    if (!isObj(s)) { err(w, 'obyekt emas'); continue; }
    if (!str(s.id) || !ID.test(s.id)) err(w, 'id noto‘g‘ri');
    if (!str(s.formula, 64)) err(w, 'formula yo‘q');
    if (!str(s.nameUz, 120)) err(w, 'nameUz yo‘q');
    if (!PHASES.has(s.phase as string)) err(w, 'phase noto‘g‘ri');
    if (s.color !== undefined && !(typeof s.color === 'string' && HEX.test(s.color))) err(w, 'color #rrggbb bo‘lishi kerak');
    if (s.ph !== undefined && !PH.has(s.ph as string)) err(w, 'ph noto‘g‘ri');
    if (!Array.isArray(s.sources) || s.sources.length === 0) err(w, 'manba (sources) majburiy');
    if (typeof s.molarMass !== 'number') err(w, 'molarMass majburiy');
    else if (str(s.formula, 64)) {
      try {
        const calc = molarMass(s.formula);
        if (Math.abs(calc - s.molarMass) > 0.05) err(w, `molyar massa mos emas: ma'lumotnoma ${s.molarMass}, hisob ${calc.toFixed(3)}`);
      } catch (e) { err(w, (e as Error).message); }
    }
    if (s.indicator !== undefined) {
      if (!isObj(s.indicator)) err(w, 'indicator obyekt emas');
      else for (const k of PH) { const v = String(s.indicator[k]); if (v !== 'none' && !HEX.test(v)) err(w, `indicator.${k}: #rrggbb yoki "none" (rangsiz)`); }
    }
    if (typeof s.id === 'string') {
      if (subs.has(s.id)) err(w, 'takroriy id');
      subs.set(s.id, s as unknown as Substance);
    }
  }

  if (!Array.isArray(rawReactions)) return [...issues, { where: 'reactions', message: 'massiv emas' }];
  const rxIds = new Set<string>();
  for (const r of rawReactions) {
    const w = `reaction:${isObj(r) ? String(r.id) : '?'}`;
    if (!isObj(r)) { err(w, 'obyekt emas'); continue; }
    if (!str(r.id) || !ID.test(r.id)) err(w, 'id noto‘g‘ri');
    if (rxIds.has(String(r.id))) err(w, 'takroriy id');
    rxIds.add(String(r.id));
    if (!str(r.titleUz)) err(w, 'titleUz yo‘q');
    if (!STATUSES.has(r.status as string)) err(w, 'status: qoralama | tekshiruvda | tasdiqlangan');
    if (r.status === 'tasdiqlangan' && !(isObj(r.review) && str(r.review.reviewer) && str(r.review.date))) err(w, 'tasdiqlangan reaksiyada review (kim, qachon) majburiy');
    if (typeof r.priority !== 'number') err(w, 'priority yo‘q');
    if (!str(r.safetyUz)) err(w, 'xavfsizlik eslatmasi (safetyUz) majburiy');
    if (!Array.isArray(r.sources) || r.sources.length === 0 || !r.sources.every((x) => isObj(x) && str(x.title))) err(w, 'manba (sources) majburiy');
    if (!isObj(r.conditions)) err(w, 'sharoit (conditions) majburiy');
    const obs = r.observation;
    if (!isObj(obs) || !str(obs.textUz) || !['ekzotermik', 'endotermik', 'sezilarsiz'].includes(obs.heat as string)) err(w, 'kuzatuv (observation.textUz, heat) majburiy');

    const terms = (list: unknown, side: string) => {
      if (!Array.isArray(list) || list.length === 0) { err(w, `${side} bo‘sh`); return null; }
      const out: { formula: string; coef: number }[] = [];
      for (const t of list) {
        if (!isObj(t) || typeof t.substance !== 'string' || typeof t.coef !== 'number') { err(w, `${side}: noto‘g‘ri had`); return null; }
        const s = subs.get(t.substance);
        if (!s) { err(w, `${side}: noma'lum modda ${t.substance}`); return null; }
        out.push({ formula: s.formula, coef: t.coef });
      }
      return out;
    };
    const left = terms(r.reactants, 'reactants');
    const right = terms(r.products, 'products');
    if (left && right) {
      try {
        const b = checkBalance(left, right);
        if (!b.balanced) err(w, `tenglama muvozanatda emas: ${JSON.stringify(b.atomDiff)} zaryad ${b.chargeLeft}/${b.chargeRight}`);
        const mass = (ts: typeof left) => ts.reduce((a, t) => a + molarMass(t.formula) * t.coef, 0);
        if (Math.abs(mass(left) - mass(right)) > 1e-6) err(w, 'stexiometriya: massa saqlanmayapti');
      } catch (e) { err(w, (e as Error).message); }
      // kuzatuv va moddalar xossasi mosligi
      const prodSubs = (r.products as { substance: string }[]).map((t) => subs.get(t.substance)!);
      const txt = isObj(obs) ? String(obs.textUz).toLowerCase() : '';
      if (prodSubs.some((s) => s.phase === 'g') && !txt.includes('gaz') && !txt.includes('pufak')) err(w, 'gaz hosil bo‘ladi, lekin kuzatuvda aytilmagan');
      if (prodSubs.some((s) => s.phase === 's') && !txt.includes('cho‘kma') && !txt.includes("cho'kma") && !txt.includes('qora')) err(w, 'cho‘kma hosil bo‘ladi, lekin kuzatuvda aytilmagan');
    }
    if (r.ionicEquation !== undefined) {
      try {
        const ie = parseEquationString(String(r.ionicEquation));
        const b = checkBalance(ie.left, ie.right);
        if (!b.balanced) err(w, `ion tenglama muvozanatda emas: ${JSON.stringify(b.atomDiff)} zaryad ${b.chargeLeft}/${b.chargeRight}`);
      } catch (e) { err(w, `ion tenglama: ${(e as Error).message}`); }
    }
  }

  if (!Array.isArray(rawReagents)) return [...issues, { where: 'reagents', message: 'massiv emas' }];
  for (const g of rawReagents) {
    const w = `reagent:${isObj(g) ? String(g.id) : '?'}`;
    if (!isObj(g)) { err(w, 'obyekt emas'); continue; }
    if (!str(g.id) || !ID.test(g.id)) err(w, 'id noto‘g‘ri');
    const s = subs.get(String(g.substance));
    if (!s) err(w, `noma'lum modda ${String(g.substance)}`);
    if (g.form === 'solution' && !(typeof g.concentrationM === 'number' && g.concentrationM > 0 && g.concentrationM <= 2)) err(w, 'eritma konsentratsiyasi 0–2 M oralig‘ida bo‘lishi kerak (maktab xavfsizligi)');
    if ((g.form === 'solid' || g.form === 'indicator') && !(typeof g.portionMmol === 'number' && g.portionMmol > 0)) err(w, 'portionMmol majburiy');
    if (g.form === 'indicator' && s && !s.indicator) err(w, 'indikator moddasida indicator ranglari yo‘q');
    if (!['solution', 'solid', 'indicator'].includes(g.form as string)) err(w, 'form noto‘g‘ri');
    if (!['kislota', 'asos', 'tuz', 'metall', 'oksid', 'indikator'].includes(g.category as string)) err(w, 'category: kislota | asos | tuz | metall | oksid | indikator');
  }

  if (Array.isArray(rawLabWorks)) {
    for (const lw of rawLabWorks as LabWorkDef[]) {
      const w = `labwork:${lw.id}`;
      if (!STATUSES.has(lw.status)) err(w, 'status noto‘g‘ri');
      if (lw.status === 'tasdiqlangan' && !(isObj(lw.review) && str(lw.review.reviewer) && str(lw.review.date))) err(w, 'tasdiqlangan lab ishida review (kim, qachon) majburiy');
      for (const rid of lw.expectedReactions ?? []) if (!rxIds.has(rid)) err(w, `noma'lum reaksiya ${rid}`);
      for (const st of lw.steps ?? []) if (st.completeWhen && !rxIds.has(st.completeWhen.reaction)) err(w, `bosqich: noma'lum reaksiya ${st.completeWhen.reaction}`);
      for (const gid of lw.reagents ?? []) if (!(rawReagents as ReagentDef[]).some((g) => g.id === gid)) err(w, `noma'lum reaktiv ${gid}`);
      if (lw.durationMin !== undefined && !(Number.isInteger(lw.durationMin) && lw.durationMin > 0 && lw.durationMin <= 180)) err(w, 'durationMin 1–180 daqiqa');
      if (lw.level !== undefined && ![1, 2, 3].includes(lw.level)) err(w, 'level: 1 | 2 | 3');
      if (lw.theoryUz !== undefined && !str(lw.theoryUz, 2000)) err(w, 'theoryUz bo‘sh yoki juda uzun');
      if (lw.quiz !== undefined) {
        if (!Array.isArray(lw.quiz)) err(w, 'quiz massiv bo‘lishi kerak');
        else lw.quiz.forEach((q, i) => {
          if (!str(q.qUz) || !Array.isArray(q.optionsUz) || q.optionsUz.length < 2 || !q.optionsUz.every((o: unknown) => str(o, 200))) err(w, `quiz[${i}]: savol yoki variantlar noto‘g‘ri`);
          else if (!(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.optionsUz.length)) err(w, `quiz[${i}]: answer indeksi noto‘g‘ri`);
        });
      }
    }
  }
  return issues;
}

/** Ilovada ko'rsatishga ruxsat: ishlab chiqarishda faqat tasdiqlangan; dev rejimda hammasi (belgi bilan). */
export function visibleReactions(all: readonly ReactionDef[], allowUnreviewed: boolean): ReactionDef[] {
  return all.filter((r) => r.status === 'tasdiqlangan' || allowUnreviewed);
}

/**
 * Tarjimalar to'liqligi: har bir modda, reaktiv, reaksiya va laboratoriya ishi uchun
 * ru/en matni bo'lishi, xavfsizlik eslatmalari tushib qolmasligi va bosqichlar soni mosligi.
 * (Xavfsizlik matni tarjimada yo'qolsa — bu kimyoviy aniqlik talabining buzilishi.)
 */
export function validateTranslations(
  substances: readonly Substance[],
  reactions: readonly ReactionDef[],
  reagents: readonly ReagentDef[],
  labWorks: readonly LabWorkDef[],
  packs: Readonly<Record<string, unknown>>,
  langs: readonly string[] = ['ru', 'en'],
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const err = (where: string, message: string) => issues.push({ where, message });
  for (const lang of langs) {
    const p = packs[lang];
    if (!isObj(p)) { err(`i18n:${lang}`, 'tarjima to‘plami yo‘q'); continue; }
    const sec = (k: string) => (isObj(p[k]) ? (p[k] as Record<string, unknown>) : {});
    const ps = sec('substances'); const pg = sec('reagents'); const pr = sec('reactions'); const pl = sec('labworks');
    for (const s of substances) {
      const t = ps[s.id];
      if (!isObj(t) || !str(t.name, 120)) err(`i18n:${lang}:substance:${s.id}`, 'nomi yo‘q');
      else if (s.hazardUz && !str(t.hazard)) err(`i18n:${lang}:substance:${s.id}`, 'xavf eslatmasi tarjimasi yo‘q');
    }
    for (const g of reagents) if (!str(pg[g.id], 60)) err(`i18n:${lang}:reagent:${g.id}`, 'yorliq yo‘q');
    for (const r of reactions) {
      const t = pr[r.id];
      const w = `i18n:${lang}:reaction:${r.id}`;
      if (!isObj(t)) { err(w, 'tarjima yo‘q'); continue; }
      for (const k of ['title', 'type', 'observation', 'safety']) if (!str(t[k])) err(w, `${k} yo‘q`);
      if (r.conditions.concentrationUz && !str(t.concentration)) err(w, 'concentration yo‘q');
      if (r.conditions.noteUz && !str(t.note)) err(w, 'note yo‘q');
    }
    for (const l of labWorks) {
      const t = pl[l.id];
      const w = `i18n:${lang}:labwork:${l.id}`;
      if (!isObj(t) || !str(t.title) || !str(t.goal)) { err(w, 'sarlavha yoki maqsad yo‘q'); continue; }
      if (!Array.isArray(t.steps) || t.steps.length !== l.steps.length || !t.steps.every((x) => str(x))) err(w, `bosqichlar soni ${l.steps.length} ta bo‘lishi kerak`);
      if (l.theoryUz && !str(t.theory, 2000)) err(w, 'theory yo‘q');
      if (l.quiz?.length) {
        const tq = t.quiz;
        if (!Array.isArray(tq) || tq.length !== l.quiz.length) err(w, `quiz ${l.quiz.length} ta savol bo‘lishi kerak`);
        else l.quiz.forEach((q, i) => {
          const x = tq[i] as Record<string, unknown>;
          if (!isObj(x) || !str(x.q) || !Array.isArray(x.options) || x.options.length !== q.optionsUz.length || !x.options.every((o) => str(o, 200))) err(w, `quiz[${i}] tarjimasi noto‘g‘ri`);
          else if (q.explainUz && !str(x.explain)) err(w, `quiz[${i}] izohi yo‘q`);
        });
      }
    }
  }
  return issues;
}
