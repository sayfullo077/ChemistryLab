/**
 * Ustoz (kimyo o'qituvchisi) tekshiruvi: belgilar, saqlash va hisobot.
 * Freymvorkdan mustaqil; saqlash uchun Storage interfeysi tashqaridan beriladi.
 * Hisobot JSON'ini dasturchi `npm run review:apply -- fayl.json` bilan ma'lumotlarga qo'llaydi.
 */

export type ReviewKind = 'rx' | 'lw';
export type Verdict = 'approve' | 'revise';

export const RX_CHECKS = ['eq', 'cond', 'obs', 'safety', 'source', 'tr'] as const;
export const LW_CHECKS = ['steps', 'grade', 'quiz', 'safety', 'tr'] as const;
export type CheckId = (typeof RX_CHECKS)[number] | (typeof LW_CHECKS)[number];

export interface ReviewMark {
  readonly checks: Readonly<Partial<Record<CheckId, boolean>>>;
  readonly verdict: Verdict | null;
  readonly comment: string;
  /** ISO vaqt — oxirgi o'zgarish */
  readonly at?: string;
}

export interface ReviewState {
  readonly reviewer: string;
  readonly org: string;
  readonly marks: Readonly<Record<string, ReviewMark>>;
}

export interface ReviewReportItem {
  readonly kind: ReviewKind;
  readonly id: string;
  readonly verdict: Verdict;
  readonly checks: Readonly<Partial<Record<CheckId, boolean>>>;
  readonly comment: string;
  readonly at?: string;
}

export interface ReviewReport {
  readonly format: 'kimyolab-review/1';
  readonly app: string;
  readonly reviewer: string;
  readonly org: string;
  readonly date: string;
  readonly items: readonly ReviewReportItem[];
}

export const REVIEW_STORAGE_KEY = 'kimyolab.review.v1';
const MAX_TEXT = 2000;
const ALL_CHECKS = new Set<string>([...RX_CHECKS, ...LW_CHECKS]);

export const markKey = (kind: ReviewKind, id: string) => `${kind}:${id}`;
export const checksFor = (kind: ReviewKind): readonly CheckId[] => (kind === 'rx' ? RX_CHECKS : LW_CHECKS);
export const emptyReview = (): ReviewState => ({ reviewer: '', org: '', marks: {} });

/** Barcha bandlar belgilangan bo'lsagina tasdiqlash mumkin. */
export function canApprove(kind: ReviewKind, mark: ReviewMark | undefined): boolean {
  return !!mark && checksFor(kind).every((c) => mark.checks[c] === true);
}

const clip = (v: unknown, max = MAX_TEXT) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Saqlangan (ishonchsiz) ma'lumotni tozalab o'qish: noma'lum maydonlar tashlanadi. */
export function sanitizeReview(raw: unknown): ReviewState {
  if (!raw || typeof raw !== 'object') return emptyReview();
  const r = raw as Record<string, unknown>;
  const marks: Record<string, ReviewMark> = {};
  if (r.marks && typeof r.marks === 'object') {
    for (const [k, v] of Object.entries(r.marks as Record<string, unknown>).slice(0, 2000)) {
      if (!/^(rx|lw):[a-z0-9-]{1,64}$/.test(k) || !v || typeof v !== 'object') continue;
      const m = v as Record<string, unknown>;
      const checks: Partial<Record<CheckId, boolean>> = {};
      if (m.checks && typeof m.checks === 'object') {
        for (const [c, b] of Object.entries(m.checks as Record<string, unknown>)) if (ALL_CHECKS.has(c) && typeof b === 'boolean') checks[c as CheckId] = b;
      }
      const verdict = m.verdict === 'approve' || m.verdict === 'revise' ? m.verdict : null;
      marks[k] = { checks, verdict, comment: clip(m.comment), at: typeof m.at === 'string' ? m.at.slice(0, 40) : undefined };
    }
  }
  return { reviewer: clip(r.reviewer, 120), org: clip(r.org, 160), marks };
}

export function loadReview(storage: Pick<Storage, 'getItem'> | undefined): ReviewState {
  try {
    const s = storage?.getItem(REVIEW_STORAGE_KEY);
    return s ? sanitizeReview(JSON.parse(s)) : emptyReview();
  } catch {
    return emptyReview();
  }
}

export function saveReview(storage: Pick<Storage, 'setItem'> | undefined, state: ReviewState): void {
  try { storage?.setItem(REVIEW_STORAGE_KEY, JSON.stringify(state)); } catch { /* xotira to'la yoki taqiqlangan — e'tiborsiz */ }
}

export function updateMark(state: ReviewState, key: string, patch: Partial<ReviewMark>, now: Date = new Date()): ReviewState {
  const prev = state.marks[key] ?? { checks: {}, verdict: null, comment: '' };
  return { ...state, marks: { ...state.marks, [key]: { ...prev, ...patch, comment: clip(patch.comment ?? prev.comment), at: now.toISOString() } } };
}

export function summarize(state: ReviewState, keys: readonly string[]) {
  let approved = 0;
  let revise = 0;
  for (const k of keys) {
    const v = state.marks[k]?.verdict;
    if (v === 'approve') approved++;
    else if (v === 'revise') revise++;
  }
  return { approved, revise, remaining: keys.length - approved - revise };
}

/** Faqat qaror qabul qilingan bandlar hisobotga kiradi. */
export function buildReviewReport(state: ReviewState, app: string, now: Date = new Date()): ReviewReport {
  const items: ReviewReportItem[] = [];
  for (const [k, m] of Object.entries(state.marks)) {
    if (!m.verdict) continue;
    const [kind, id] = k.split(':') as [ReviewKind, string];
    items.push({ kind, id, verdict: m.verdict, checks: m.checks, comment: m.comment, at: m.at });
  }
  items.sort((a, b) => (a.kind + a.id).localeCompare(b.kind + b.id));
  return { format: 'kimyolab-review/1', app, reviewer: state.reviewer.trim(), org: state.org.trim(), date: now.toISOString().slice(0, 10), items };
}

/** Tashqi (ishonchsiz) JSON hisobotni tekshirib o'qish. Noto'g'ri bo'lsa — xato matni. */
export function parseReviewReport(raw: unknown): ReviewReport | string {
  if (!raw || typeof raw !== 'object') return 'hisobot obyekt emas';
  const r = raw as Record<string, unknown>;
  if (r.format !== 'kimyolab-review/1') return 'format noma’lum (kimyolab-review/1 kutilgan)';
  if (typeof r.reviewer !== 'string' || !r.reviewer.trim()) return 'tekshiruvchi ismi yo‘q';
  if (typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return 'sana noto‘g‘ri';
  if (!Array.isArray(r.items)) return 'items massiv emas';
  const items: ReviewReportItem[] = [];
  for (const x of r.items as unknown[]) {
    const it = x as Record<string, unknown>;
    if (!it || (it.kind !== 'rx' && it.kind !== 'lw') || typeof it.id !== 'string' || (it.verdict !== 'approve' && it.verdict !== 'revise')) return 'items ichida noto‘g‘ri yozuv';
    const m = sanitizeReview({ marks: { [`${it.kind}:${it.id}`]: it } }).marks[`${it.kind}:${it.id}`];
    if (!m) return `noto‘g‘ri id: ${String(it.id)}`;
    items.push({ kind: it.kind, id: it.id, verdict: it.verdict, checks: m.checks, comment: m.comment, at: m.at });
  }
  return { format: 'kimyolab-review/1', app: clip(r.app, 80), reviewer: clip(r.reviewer, 120).trim(), org: clip(r.org, 160).trim(), date: r.date, items };
}

interface Reviewable { readonly id: string; readonly status: string; readonly review?: { readonly reviewer: string; readonly date: string } }

/**
 * Hisobotni ma'lumotlarga qo'llash: "approve" (barcha bandlar belgilangan) — status "tasdiqlangan" + review;
 * "revise" — status "tekshiruvda", review olib tashlanadi. Boshqa maydonlar o'zgarmaydi.
 */
export function applyReviewReport<R extends Reviewable, L extends Reviewable>(rep: ReviewReport, reactions: readonly R[], labWorks: readonly L[]) {
  const log: string[] = [];
  const reviewer = rep.org ? `${rep.reviewer} (${rep.org})` : rep.reviewer;
  const apply = <T extends Reviewable>(list: readonly T[], kind: ReviewKind): T[] => list.map((item) => {
    const it = rep.items.find((x) => x.kind === kind && x.id === item.id);
    if (!it) return item;
    if (it.verdict === 'approve') {
      if (!canApprove(kind, { checks: it.checks, verdict: it.verdict, comment: it.comment })) { log.push(`! ${kind}:${item.id} — barcha bandlar belgilanmagan, tasdiqlanmadi`); return item; }
      log.push(`✓ ${kind}:${item.id} — tasdiqlandi${it.comment ? ` (izoh: ${it.comment})` : ''}`);
      return { ...item, status: 'tasdiqlangan', review: { reviewer, date: rep.date } };
    }
    log.push(`✎ ${kind}:${item.id} — qayta ishlashga: ${it.comment || '(izohsiz)'}`);
    const { review: _drop, ...rest } = item;
    void _drop;
    return { ...rest, status: 'tekshiruvda' } as T;
  });
  for (const it of rep.items) {
    const exists = it.kind === 'rx' ? reactions.some((r) => r.id === it.id) : labWorks.some((l) => l.id === it.id);
    if (!exists) log.push(`? ${it.kind}:${it.id} — ma'lumotlarda topilmadi`);
  }
  return { reactions: apply(reactions, 'rx'), labWorks: apply(labWorks, 'lw'), log };
}
