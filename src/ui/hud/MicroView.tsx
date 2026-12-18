import { useEffect, useRef, useState } from 'react';
import { parseEquationString } from '../../domain/chemistry/equation';
import { parseFormula } from '../../domain/chemistry/formula';
import { dissociate } from '../../domain/rules/generate';
import type { ReactionDef } from '../../domain/lab/types';
import { catalog } from '../../application/store';
import { prettyFormula, prettyIonic } from '../format';
import { useI18n } from '../i18n';

/**
 * Mikro ko'rinish: reaksiyaning qisqartirilgan ion tenglamasini zarrachalar animatsiyasi sifatida
 * ko'rsatadi (ko'rgazmali model). Ma'lumot faqat tenglamadan olinadi — o'ylab topilmaydi.
 * Canvas 2D, ~60 FPS, faqat oyna ochiq paytda ishlaydi.
 */
type Fate = 'wander' | 'sink' | 'rise' | 'fixed';
interface Species { label: string; charge: number; color: string; fate: Fate; r: number }
interface P { s: Species; x: number; y: number; vx: number; vy: number; tx: number; ty: number; alpha: number; group: number }

const W = 560;
const H = 300;
const COPIES = 3;

function speciesOf(formula: string): Species {
  let charge = 0;
  try { charge = parseFormula(formula).charge; } catch { /* matn sifatida */ }
  const body = formula.split('^')[0]!;
  const sub = [...catalog.substances.values()].find((s) => s.formula === body);
  const label = prettyFormula(formula.includes('^') ? formula : body);
  if (charge > 0) return { label, charge, color: '#ef6b6b', fate: 'wander', r: 15 };
  if (charge < 0) return { label, charge, color: '#4f8df5', fate: 'wander', r: 16 };
  if (body === 'H2O') return { label, charge, color: '#8ccfff', fate: 'wander', r: 13 };
  if (sub?.phase === 'g') return { label, charge, color: '#d9e6f2', fate: 'rise', r: 14 };
  if (sub?.phase === 's') return { label, charge, color: sub.color ?? '#e5e7eb', fate: 'sink', r: 17 };
  return { label, charge, color: sub?.color ?? '#c4b5fd', fate: 'wander', r: 15 };
}

function build(eq: string) {
  const { left, right } = parseEquationString(eq);
  const L = left.map((t) => ({ coef: t.coef, s: speciesOf(t.formula) }));
  const R = right.map((t) => ({ coef: t.coef, s: speciesOf(t.formula) }));
  // chap tomondagi qattiq modda (masalan, metall) — idish tubida turadi
  for (const x of L) if (x.s.fate === 'sink') x.s = { ...x.s, fate: 'fixed' };
  return { L, R };
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export default function MicroView({ r, onClose }: { r: ReactionDef; onClose: () => void }) {
  const { t } = useI18n();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [run, setRun] = useState(0);
  const eq = r.ionicEquation ?? `${r.reactants.map((x) => `${x.coef > 1 ? x.coef : ''}${catalog.substances.get(x.substance)?.formula ?? x.substance}`).join(' + ')} -> ${r.products.map((x) => `${x.coef > 1 ? x.coef : ''}${catalog.substances.get(x.substance)?.formula ?? x.substance}`).join(' + ')}`;

  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = W * dpr; c.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    let model: ReturnType<typeof build>;
    try { model = build(eq); } catch { return; }
    const parts: P[] = [];
    const meet: { x: number; y: number }[] = [];
    for (let g = 0; g < COPIES; g++) {
      meet.push({ x: W * (0.22 + 0.28 * g), y: rnd(H * 0.35, H * 0.6) });
      for (const term of model.L) for (let k = 0; k < term.coef; k++) {
        const fixed = term.s.fate === 'fixed';
        parts.push({ s: term.s, x: fixed ? meet[g]!.x + rnd(-20, 20) : rnd(30, W - 30), y: fixed ? H - 24 : rnd(30, H - 40), vx: rnd(-40, 40), vy: rnd(-40, 40), tx: 0, ty: 0, alpha: 1, group: g });
      }
    }
    // ishtirok etmaydigan ("tomoshabin") ionlar — xira, butun vaqt erkin harakatlanadi
    const inEq = new Set(parseEquationString(eq).left.map((x) => x.formula));
    const spect: P[] = [];
    for (const term of r.reactants) {
      const f = catalog.substances.get(term.substance);
      if (f?.phase !== 'aq') continue;
      for (const { ion, n } of dissociate(f.formula) ?? []) {
        if (inEq.has(ion)) continue;
        const sp = { ...speciesOf(ion), color: '#cbd5e1' };
        for (let k = 0; k < Math.min(5, n * term.coef * 2); k++) spect.push({ s: sp, x: rnd(30, W - 30), y: rnd(30, H - 40), vx: rnd(-30, 30), vy: rnd(-30, 30), tx: 0, ty: 0, alpha: 0.5, group: -1 });
      }
    }
    let products: P[] = [];
    let swapped = false;
    const t0 = performance.now();
    let last = t0;
    let raf = 0;
    const draw = (p: P) => {
      ctx.globalAlpha = p.alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.s.r, 0, Math.PI * 2);
      ctx.fillStyle = p.s.color;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(15,23,42,.35)';
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = `600 ${p.s.label.length > 6 ? 9 : 11}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.s.label, p.x, p.y + 0.5);
      ctx.globalAlpha = 1;
    };
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const time = (now - t0) / 1000;
      ctx.clearRect(0, 0, W, H);
      // idish fon
      const grd = ctx.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, '#f3f9ff'); grd.addColorStop(1, '#e2eefb');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(100,116,139,.15)';
      ctx.fillRect(0, H - 8, W, 8);
      for (const p of spect) {
        p.vx += rnd(-90, 90) * dt; p.vy += rnd(-90, 90) * dt; p.vx *= 0.98; p.vy *= 0.98;
        p.x = Math.min(W - 18, Math.max(18, p.x + p.vx * dt));
        p.y = Math.min(H - 24, Math.max(18, p.y + p.vy * dt));
        draw(p);
      }
      if (!swapped) {
        for (const p of parts) {
          if (p.s.fate === 'fixed') { draw(p); continue; }
          if (time < 1.6) {
            p.vx += rnd(-120, 120) * dt; p.vy += rnd(-120, 120) * dt;
            p.vx *= 0.98; p.vy *= 0.98;
          } else {
            const m = meet[p.group]!;
            const idx = parts.filter((q) => q.group === p.group).indexOf(p);
            const ang = (idx / Math.max(1, parts.filter((q) => q.group === p.group).length)) * Math.PI * 2;
            p.tx = m.x + Math.cos(ang) * 24; p.ty = m.y + Math.sin(ang) * 24;
            p.vx = (p.tx - p.x) * 3; p.vy = (p.ty - p.y) * 3;
          }
          p.x = Math.min(W - 18, Math.max(18, p.x + p.vx * dt));
          p.y = Math.min(H - 24, Math.max(18, p.y + p.vy * dt));
          draw(p);
        }
        if (time > 3.1) {
          swapped = true;
          products = [];
          meet.forEach((m, g) => {
            for (const term of model.R) for (let k = 0; k < term.coef; k++) {
              products.push({ s: term.s, x: m.x + rnd(-14, 14), y: m.y + rnd(-14, 14), vx: rnd(-30, 30), vy: rnd(-30, 30), tx: 0, ty: 0, alpha: 1, group: g });
            }
          });
          // reaksiyada qatnashmagan qattiq modda qoldig'i (metall) — yo'qoladi
        }
      } else {
        for (const p of products) {
          if (p.s.fate === 'sink') {
            p.vy += 160 * dt; p.vx *= 0.9;
            if (p.y >= H - 26) { p.y = H - 26; p.vy = 0; }
          } else if (p.s.fate === 'rise') {
            p.vy -= 120 * dt;
            if (p.y < 30) p.alpha = Math.max(0, p.alpha - dt * 1.5);
          } else {
            p.vx += rnd(-90, 90) * dt; p.vy += rnd(-90, 90) * dt; p.vx *= 0.98; p.vy *= 0.98;
          }
          p.x = Math.min(W - 18, Math.max(18, p.x + p.vx * dt));
          p.y = Math.min(H - 24, Math.max(-20, p.y + p.vy * dt));
          draw(p);
        }
      }
      // flash on bond formation
      if (time > 2.9 && time < 3.4) {
        ctx.globalAlpha = 1 - Math.abs(time - 3.15) * 4;
        for (const m of meet) { ctx.beginPath(); ctx.arc(m.x, m.y, 30, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,214,102,.55)'; ctx.fill(); }
        ctx.globalAlpha = 1;
      }
      if (time < 9) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [eq, run, r.reactants]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="micro panel" role="dialog" aria-label={t('microTitle')} data-testid="micro-view">
      <div className="rowhead">
        <h3>🔬 {t('microTitle')}</h3>
        <button className="x" onClick={onClose} aria-label={t('close')}>×</button>
      </div>
      <canvas ref={canvas} style={{ width: '100%', aspectRatio: `${W} / ${H}` }} />
      <p className="eq">{prettyIonic(eq)}</p>
      <div className="micro-legend small">
        <span><i style={{ background: '#ef6b6b' }} />{t('microCat')}</span>
        <span><i style={{ background: '#4f8df5' }} />{t('microAn')}</span>
        <span><i style={{ background: '#e5e7eb' }} />{t('microMol')}</span>
        <span><i style={{ background: '#cbd5e1', opacity: 0.6 }} />{t('microSpect')}</span>
        <button className="btn ghost small" onClick={() => setRun((x) => x + 1)} data-testid="micro-replay">↻ {t('microReplay')}</button>
      </div>
      <p className="small muted">{t('microHint')}</p>
    </div>
  );
}
