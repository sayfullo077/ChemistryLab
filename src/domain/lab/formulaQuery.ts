/**
 * "Formula sinash": o'quvchi yozgan "CuSO4 + NaOH" matnini moddalarga ajratadi va
 * ma'lumotlar bazasidagi reaksiyani topadi. Topilmasa — hech narsa o'ylab topilmaydi.
 * Freymvorkdan mustaqil (domain qatlami).
 */
import type { ReactionDef, Substance } from './types';

const SUBSCRIPT: Record<string, string> = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };
const MAX_INPUT = 80;

/** Solishtirish uchun formula kaliti: bo'shliqsiz, pastki indekslar oddiy raqam, katta-kichik harf farqsiz. */
export function formulaKey(f: string): string {
  return [...f.trim()].map((c) => SUBSCRIPT[c] ?? c).join('').replace(/\s+/g, '').toLowerCase();
}

export type QueryResult =
  | { readonly kind: 'empty' }
  | { readonly kind: 'unknownFormula'; readonly tokens: readonly string[] }
  | { readonly kind: 'single'; readonly substance: string }
  | { readonly kind: 'found'; readonly reaction: ReactionDef; readonly substances: readonly string[] }
  | { readonly kind: 'noReaction'; readonly substances: readonly string[] }
  /** Ishonchli qoida yo'q — natija ko'rsatilmaydi, faqat sabab */
  | { readonly kind: 'caution'; readonly reason: string; readonly substances: readonly string[] };

/**
 * Kiritilgan matnni tahlil qiladi. Ajratgichlar: "+", ",", ";".
 * Koeffitsiyentlar ("2NaOH") e'tiborga olinmaydi — faqat qaysi moddalar aralashtirilishi muhim.
 * Suv (h2o) reaksiya muhiti hisoblanadi va moslashtirishda hisobga olinmaydi.
 */
export function queryMix(
  input: string,
  substances: ReadonlyMap<string, Substance>,
  reactions: readonly ReactionDef[],
  cautions: readonly { readonly substances: readonly string[]; readonly reason: string }[] = [],
): QueryResult {
  const text = input.slice(0, MAX_INPUT);
  const left = text.split(/->|→|=/)[0] ?? '';
  const raw = left.split(/[+,;]/).map((t) => t.trim()).filter(Boolean);
  if (!raw.length) return { kind: 'empty' };
  const byKey = new Map<string, string>();
  for (const s of substances.values()) byKey.set(formulaKey(s.formula), s.id);
  const ids: string[] = [];
  const unknown: string[] = [];
  for (const tok of raw) {
    const noCoef = tok.replace(/^\d+\s*/, '');
    const id = byKey.get(formulaKey(noCoef));
    if (id) { if (!ids.includes(id)) ids.push(id); } else unknown.push(tok);
  }
  if (unknown.length) return { kind: 'unknownFormula', tokens: unknown };
  const mix = ids.filter((id) => id !== 'h2o');
  if (mix.length === 0) return { kind: 'noReaction', substances: ids };
  if (mix.length === 1) {
    const only = reactions.find((r) => r.reactants.length === 1 && r.reactants[0]!.substance === mix[0]);
    return only ? { kind: 'found', reaction: only, substances: mix } : { kind: 'single', substance: mix[0]! };
  }
  const set = new Set(mix);
  const hit = reactions
    .filter((r) => {
      const rs = r.reactants.map((t) => t.substance).filter((id) => id !== 'h2o');
      return rs.length === set.size && rs.every((id) => set.has(id));
    })
    .sort((a, b) => b.priority - a.priority)[0];
  if (hit) return { kind: 'found', reaction: hit, substances: mix };
  const c = cautions.find((k) => k.substances.every((id) => set.has(id)));
  return c ? { kind: 'caution', reason: c.reason, substances: mix } : { kind: 'noReaction', substances: mix };
}
