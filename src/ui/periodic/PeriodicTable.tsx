import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { catalog, useLab } from '../../application/store';
import { parseFormula } from '../../domain/chemistry/formula';
import { phaseAt, type ElementCategory, type ElementDef } from '../../domain/periodic/types';
import { ELEMENT_I18N, ELEMENTS } from '../../infrastructure/elements';
import { prettyFormula } from '../format';
import { useI18n, type I18n } from '../i18n';
import type { StrKey } from '../i18n/strings';

export const CAT_COLOR: Record<ElementCategory, string> = {
  alkali: '#ef4444', 'alkaline-earth': '#f97316', transition: '#eab308', 'post-transition': '#22c55e',
  metalloid: '#14b8a6', nonmetal: '#0ea5e9', halogen: '#6366f1', 'noble-gas': '#a855f7',
  lanthanide: '#ec4899', actinide: '#db2777', unknown: '#64748b',
};
const CAT_KEY: Record<ElementCategory, StrKey> = {
  alkali: 'catEAlkali', 'alkaline-earth': 'catEAlkEarth', transition: 'catETransition', 'post-transition': 'catEPost',
  metalloid: 'catEMetalloid', nonmetal: 'catENonmetal', halogen: 'catEHalogen', 'noble-gas': 'catENoble',
  lanthanide: 'catELanthanide', actinide: 'catEActinide', unknown: 'catEUnknown',
};
const CATS = Object.keys(CAT_COLOR) as ElementCategory[];
const PHASE_COLOR = { s: '#3b82f6', l: '#f59e0b', g: '#f43f5e' } as const;
type Mode = 'cat' | 'phase' | 'en' | 'density';

const name = (e: ElementDef, i: I18n) => (i.lang === 'ru' ? e.nameRu : i.lang === 'en' ? e.nameEn : e.nameUz);
const toC = (k: number) => Math.round((k - 273.15) * 10) / 10;

/** Ketma-ket rang shkalasi (ko'k → sariq → qizil) */
function heat(t: number): string {
  const stops = [[37, 99, 235], [20, 184, 166], [234, 179, 8], [239, 68, 68]];
  const x = Math.min(1, Math.max(0, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  const f = x - i;
  const c = stops[i]!.map((v, k) => Math.round(v + (stops[i + 1]![k]! - v) * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function cellColor(e: ElementDef, mode: Mode, tempK: number): string | null {
  if (mode === 'cat') return CAT_COLOR[e.category];
  if (mode === 'phase') { const p = phaseAt(e, tempK); return p ? PHASE_COLOR[p] : null; }
  if (mode === 'en') return e.electronegativity === null ? null : heat((e.electronegativity - 0.7) / (4.0 - 0.7));
  if (e.density === null) return null;
  const g = e.densityUnit === 'g/L' ? e.density / 1000 : e.density;
  return heat((Math.log10(g) + 4.2) / (Math.log10(23) + 4.2));
}

/** Laboratoriyadagi shu element bor moddalar, reaktivlar va reaksiyalar */
function labLinks(symbol: string) {
  const subs = [...catalog.substances.values()].filter((s) => {
    try { return symbol in parseFormula(s.formula).atoms; } catch { return false; }
  });
  const ids = new Set(subs.map((s) => s.id));
  const reagents = catalog.reagents.filter((r) => ids.has(r.substance));
  const reactions = catalog.reactions.filter((r) => [...r.reactants, ...r.products].some((t) => ids.has(t.substance)));
  return { subs, reagents, reactions };
}

function Bohr({ e }: { e: ElementDef }) {
  const n = e.shells.length;
  const R = 92;
  const color = CAT_COLOR[e.category];
  return (
    <svg viewBox="-100 -100 200 200" className="bohr" aria-hidden>
      <circle r="13" fill={color} />
      <text y="4.5" textAnchor="middle" className="bohr-core">{e.symbol}</text>
      {e.shells.map((count, k) => {
        const r = 22 + ((R - 22) * (k + 1)) / n;
        const dots = Math.min(count, 32);
        return (
          <g key={k} className="bohr-shell" style={{ animationDuration: `${12 + k * 6}s`, animationDirection: k % 2 ? 'reverse' : 'normal' } as CSSProperties}>
            <circle r={r} fill="none" stroke="rgba(148,163,184,.45)" strokeWidth="0.8" />
            {Array.from({ length: dots }, (_, d) => {
              const a = (d / dots) * Math.PI * 2;
              return <circle key={d} cx={Math.cos(a) * r} cy={Math.sin(a) * r} r={dots > 18 ? 1.7 : 2.4} fill="#e2e8f0" />;
            })}
          </g>
        );
      })}
    </svg>
  );
}

function Fact({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="pt-fact"><dt>{k}</dt><dd>{v}</dd></div>;
}

function Details({ e, i, onClose }: { e: ElementDef; i: I18n; onClose: () => void }) {
  const { t } = i;
  const openLabWithReagent = useLab((s) => s.openLabWithReagent);
  const links = useMemo(() => labLinks(e.symbol), [e.symbol]);
  const tr = i.lang === 'uz' ? undefined : ELEMENT_I18N[i.lang]?.[String(e.z)];
  const about = e.aboutUz ? (tr?.about ?? e.aboutUz) : undefined;
  const uses = e.usesUz ? (tr?.uses ?? e.usesUz) : undefined;
  const cat = t(CAT_KEY[e.category]);
  const phaseWord = e.phase ? t(e.phase === 's' ? 'ptSolid' : e.phase === 'l' ? 'ptLiquid' : 'ptGas') : null;
  const generated = [
    e.group ? t('ptGenGroup', { name: name(e, i), cat: cat.toLowerCase(), period: e.period, group: e.group, block: e.block })
      : t('ptGenSeries', { name: name(e, i), cat: cat.toLowerCase(), period: e.period, block: e.block }),
    phaseWord ? t('ptGenPhase', { phase: phaseWord }) : '',
    e.radioactive ? t('ptGenRadio') : '',
    e.z >= 100 ? t('ptGenSynthetic') : '',
  ].filter(Boolean).join(' ');
  const others = [e.nameUz, e.nameRu, e.nameEn].filter((x) => x !== name(e, i));
  const temp = (k: number | null) => (k === null ? t('ptNoData') : `${i.num(toC(k), 1)} °C`);
  const color = CAT_COLOR[e.category];
  return (
    <aside className="pt-detail" aria-label={name(e, i)} data-testid="pt-detail">
      <button className="x pt-x" onClick={onClose} aria-label={t('close')}>×</button>
      <header className="pt-dhead" style={{ '--c': color } as CSSProperties}>
        <div className="pt-big">
          <span className="z">{e.z}</span>
          <b>{e.symbol}</b>
          <span className="m">{i.num(e.mass, 3)}</span>
        </div>
        <div>
          <h2>{name(e, i)}</h2>
          <p className="pt-others">{others.join(' · ')}</p>
          <div className="pt-badges">
            <span className="pt-badge" style={{ background: color }}>{cat}</span>
            {e.radioactive && <span className="pt-badge radio">{t('ptRadioactive')}</span>}
          </div>
        </div>
      </header>
      <section className="pt-sec">
        <h3>{t('ptAbout')}</h3>
        <p>{about ?? generated}</p>
        {about && <p className="muted small">{generated}</p>}
        {uses && <><h3>{t('ptUses')}</h3><p>{uses}</p></>}
      </section>
      <section className="pt-sec pt-atom">
        <Bohr e={e} />
        <div>
          <h3>{t('ptBohr')}</h3>
          <p className="small">{t('ptShells')}: <b>{e.shells.join(' · ')}</b></p>
          <p className="small">{t('ptConfig')}: <b className="mono">{prettyConfig(e.electronConfig)}</b></p>
        </div>
      </section>
      <dl className="pt-facts">
        <Fact k={t('ptZ')} v={e.z} />
        <Fact k={t('ptMass')} v={<>{i.num(e.mass, 4)}{e.massIsMostStable && <small> ({t('ptMassStable')})</small>}</>} />
        <Fact k={`${t('ptGroup')} / ${t('ptPeriod')} / ${t('ptBlock')}`} v={`${e.group ?? '—'} / ${e.period} / ${e.block}`} />
        <Fact k={t('ptPhase25')} v={phaseWord ?? t('ptUnknown')} />
        <Fact k={t('ptEn')} v={e.electronegativity ?? '—'} />
        <Fact k={t('ptOx')} v={e.oxidationStates.length ? e.oxidationStates.map((o) => (o > 0 ? `+${o}` : String(o))).join(', ') : '—'} />
        <Fact k={t('ptMelt')} v={temp(e.meltK)} />
        <Fact k={t('ptBoil')} v={temp(e.boilK)} />
        <Fact k={t('ptDensity')} v={e.density === null ? t('ptNoData') : `${i.num(e.density, 4)} ${e.densityUnit === 'g/L' ? 'g/L' : 'g/cm³'}`} />
        <Fact k={t('ptDiscovered')} v={e.ancient ? t('ptAncient') : e.discoveredBy ?? '—'} />
      </dl>
      <section className="pt-sec">
        <h3>{t('ptIsotopes')}</h3>
        {e.isotopes.length ? (
          <ul className="pt-iso">
            {e.isotopes.map((s) => (
              <li key={s.A}>
                <span className="iso-name"><sup>{s.A}</sup>{e.symbol}</span>
                <span className="iso-bar"><i style={{ width: `${Math.max(1.5, s.abundance)}%`, background: color }} /></span>
                <span className="iso-val">{i.num(s.abundance, 4)} %</span>
              </li>
            ))}
          </ul>
        ) : <p className="small">{t('ptNoStable', { a: `${e.symbol}-${Math.round(e.mass)}` })}</p>}
      </section>
      <section className="pt-sec">
        <h3>🧪 {t('ptInLab')}</h3>
        {links.subs.length ? (
          <>
            <div className="pt-chips">{links.subs.map((s) => <span key={s.id} className="pt-chip" title={i.subName(s)}>{prettyFormula(s.formula)}</span>)}</div>
            {links.reactions.length > 0 && <p className="small muted">{t('ptReactionsN', { n: links.reactions.length })}</p>}
            <div className="pt-try">
              {links.reagents.slice(0, 4).map((r) => (
                <button key={r.id} className="btn" onClick={() => openLabWithReagent(r.id)} data-testid={`pt-try-${r.id}`}>{prettyFormula(catalog.substances.get(r.substance)!.formula)} — {t('ptTry')}</button>
              ))}
            </div>
          </>
        ) : <p className="small muted">{t('ptInLabNone')}</p>}
      </section>
      <p className="pt-src">{t('ptSources')}</p>
    </aside>
  );
}

/** "[Ar] 3d6 4s2" → "[Ar] 3d⁶ 4s²" */
function prettyConfig(c: string): string {
  const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  return c.replace(/([spdf])(\d+)/g, (_, l: string, n: string) => l + [...n].map((d) => SUP[d]).join(''));
}

/** To'liq ekranli davriy jadval: turkumlar, harorat bo'yicha holat, elektromanfiylik va zichlik xaritalari. */
export default function PeriodicTable() {
  const i = useI18n();
  const { t } = i;
  const z = useLab((s) => s.periodic.z);
  const select = useLab((s) => s.selectElement);
  const close = useLab((s) => s.closePeriodic);
  const [mode, setMode] = useState<Mode>('cat');
  const [tempC, setTempC] = useState(25);
  const [q, setQ] = useState('');
  const [hoverCat, setHoverCat] = useState<ElementCategory | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const sel = z ? ELEMENTS[z - 1] : undefined;
  const query = q.trim().toLowerCase();
  const match = (e: ElementDef) => !query || String(e.z) === query || e.symbol.toLowerCase() === query
    || [e.nameUz, e.nameRu, e.nameEn].some((n) => n.toLowerCase().includes(query));

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') { if (useLab.getState().periodic.z) select(null); else close(); }
      if (!sel || (ev.target as HTMLElement).tagName === 'INPUT') return;
      const go = (dz: number) => { const n = sel.z + dz; if (n >= 1 && n <= 118) select(n); };
      if (ev.key === 'ArrowRight') go(1);
      if (ev.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sel, select, close]);
  useEffect(() => { root.current?.focus(); }, []);

  const tempK = tempC + 273.15;
  return (
    <div className="pt" role="dialog" aria-modal="true" aria-label={t('ptTitle')} ref={root} tabIndex={-1} data-testid="periodic">
      <header className="pt-top">
        <h2>⚛ {t('ptTitle')}</h2>
        <input className="pt-search" type="search" value={q} maxLength={30} onChange={(e) => setQ(e.target.value)} placeholder={t('ptSearch')} aria-label={t('ptSearch')} data-testid="pt-search" />
        <div className="seg small pt-modes" role="group">
          {([['cat', 'ptModeCat'], ['phase', 'ptModePhase'], ['en', 'ptModeEn'], ['density', 'ptModeDensity']] as const).map(([m, k]) => (
            <button key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)} aria-pressed={mode === m}>{t(k)}</button>
          ))}
        </div>
        <button className="x big pt-close" onClick={close} aria-label={t('close')} data-testid="pt-close">×</button>
      </header>
      <div className={`pt-body ${sel ? 'with-detail' : ''}`}>
        <div className="pt-gridwrap">
          <div className="pt-grid">
            {Array.from({ length: 18 }, (_, k) => <span key={`g${k}`} className="pt-gnum" style={{ gridColumn: k + 2, gridRow: 1 }}>{k + 1}</span>)}
            {Array.from({ length: 7 }, (_, k) => <span key={`p${k}`} className="pt-pnum" style={{ gridColumn: 1, gridRow: k + 2 }}>{k + 1}</span>)}
            <span className="pt-fmark" style={{ gridColumn: 4, gridRow: 7 }}>57–71</span>
            <span className="pt-fmark" style={{ gridColumn: 4, gridRow: 8 }}>89–103</span>
            {ELEMENTS.map((e) => {
              const c = cellColor(e, mode, tempK);
              const dim = (hoverCat && e.category !== hoverCat) || !match(e);
              const isSel = sel?.z === e.z;
              return (
                <button
                  key={e.z}
                  className={`pt-cell ${dim ? 'dim' : ''} ${isSel ? 'sel' : ''} ${c ? '' : 'nodata'}`}
                  style={{ gridColumn: e.x + 1, gridRow: e.y + 1, '--c': c ?? '#475569' } as CSSProperties}
                  onClick={() => select(isSel ? null : e.z)}
                  title={`${e.z} · ${name(e, i)}`}
                  data-testid={`pt-el-${e.symbol}`}
                >
                  <span className="z">{e.z}</span>
                  <b>{e.symbol}</b>
                  <span className="n">{name(e, i)}</span>
                  <span className="m">{e.massIsMostStable ? `[${e.mass}]` : i.num(e.mass, 2)}</span>
                </button>
              );
            })}
          </div>
          <div className="pt-legend">
            {mode === 'cat' && CATS.map((c) => (
              <button key={c} className="pt-leg" onMouseEnter={() => setHoverCat(c)} onMouseLeave={() => setHoverCat(null)} onFocus={() => setHoverCat(c)} onBlur={() => setHoverCat(null)} onClick={() => setHoverCat(hoverCat === c ? null : c)}>
                <i style={{ background: CAT_COLOR[c] }} />{t(CAT_KEY[c])}
              </button>
            ))}
            {mode === 'phase' && (
              <div className="pt-temp">
                <label htmlFor="pt-temp">{t('ptTemp')}: <b>{i.num(tempC, 0)} °C</b> <span className="muted">({i.num(tempK, 0)} K)</span></label>
                <input id="pt-temp" type="range" min={-273} max={6000} step={1} value={tempC} onChange={(e) => setTempC(Number(e.target.value))} data-testid="pt-temp" />
                <span className="pt-leg"><i style={{ background: PHASE_COLOR.s }} />{t('ptSolid')}</span>
                <span className="pt-leg"><i style={{ background: PHASE_COLOR.l }} />{t('ptLiquid')}</span>
                <span className="pt-leg"><i style={{ background: PHASE_COLOR.g }} />{t('ptGas')}</span>
                <span className="pt-leg"><i style={{ background: '#475569' }} />{t('ptUnknown')}</span>
              </div>
            )}
            {(mode === 'en' || mode === 'density') && (
              <div className="pt-scale"><span>{t('ptLegendLow')}</span><i className="pt-grad" /><span>{t('ptLegendHigh')}</span><span className="muted">{mode === 'en' ? '0,7 – 4,0' : '0,00009 – 22,6 g/cm³'}</span></div>
            )}
            {!sel && <span className="pt-hint">{t('ptHint')}</span>}
          </div>
        </div>
        {sel && <Details key={`${sel.z}-${i.lang}`} e={sel} i={i} onClose={() => select(null)} />}
      </div>
    </div>
  );
}
