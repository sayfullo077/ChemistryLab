import { lazy, Suspense, useCallback, useMemo, useRef, useState, type FormEvent } from 'react';
import { catalog, useLab } from '../../application/store';
import { queryMix, type QueryResult } from '../../domain/lab/formulaQuery';
import { CAUTION_KEY } from '../i18n';
import { prettyFormula } from '../format';
import { useI18n, type I18n } from '../i18n';
import type { StrKey } from '../i18n/strings';
import { ReactionDetails } from '../hud/Hud';
import { BoardButton, InstallButton, LangSwitch, Logo, PeriodicButton } from '../common/Common';
import { miniCells } from '../periodic/miniLayout';

const MINI_COLOR: Record<string, string> = {
  alkali: '#ef4444', 'alkaline-earth': '#f97316', transition: '#eab308', 'post-transition': '#22c55e', metalloid: '#14b8a6',
  nonmetal: '#0ea5e9', halogen: '#6366f1', 'noble-gas': '#a855f7', lanthanide: '#ec4899', actinide: '#db2777', unknown: '#64748b',
};
const MINI = miniCells();

const ReviewPanel = lazy(() => import('./ReviewPanel'));

const EXAMPLES = ['CuSO4 + NaOH', 'AgNO3 + NaCl', 'BaCl2 + Na2SO4', 'Zn + HCl', 'HCl + NaOH', 'Na2CO3 + HCl'];
type SectionId = 'labs' | 'periodic' | 'formula' | 'works' | 'library' | 'review' | 'safety';
const NAV: [SectionId, StrKey][] = [['labs', 'navLabs'], ['periodic', 'navPeriodic'], ['formula', 'navFormula'], ['works', 'navWorks'], ['library', 'navLibrary'], ['review', 'navReview'], ['safety', 'navSafety']];

function scrollTo(id: SectionId) {
  document.getElementById(`sec-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* Bezak: suyuqlikli kolbalar (SVG, rasm fayllarisiz) */
function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 420 320" aria-hidden>
      <defs>
        <linearGradient id="g1" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#60a5fa" /><stop offset="1" stopColor="#2563eb" /></linearGradient>
        <linearGradient id="g2" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#f472b6" /><stop offset="1" stopColor="#db2777" /></linearGradient>
        <linearGradient id="g3" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#34d399" /><stop offset="1" stopColor="#059669" /></linearGradient>
        <linearGradient id="glass" x1="0" x2="1"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset=".5" stopColor="#fff" stopOpacity=".08" /><stop offset="1" stopColor="#fff" stopOpacity=".35" /></linearGradient>
      </defs>
      <ellipse cx="210" cy="300" rx="190" ry="12" fill="#0f172a" opacity=".18" />
      {/* konussimon kolba */}
      <path d="M150 60h44v20h-6v60l52 112c6 14-3 28-18 28H122c-15 0-24-14-18-28l52-112V80h-6z" fill="url(#glass)" stroke="#cbd5e1" strokeWidth="3" />
      <path d="M115 214h114l11 26c5 12-3 20-15 20H119c-12 0-20-8-15-20z" fill="url(#g2)" opacity=".9" />
      <circle className="bub b1" cx="160" cy="230" r="5" fill="#fff" opacity=".7" />
      <circle className="bub b2" cx="185" cy="240" r="4" fill="#fff" opacity=".7" />
      {/* probirka */}
      <rect x="262" y="70" width="34" height="190" rx="17" fill="url(#glass)" stroke="#cbd5e1" strokeWidth="3" />
      <path d="M265 170h28v73a14 14 0 0 1-28 0z" fill="url(#g1)" opacity=".92" />
      <circle className="bub b3" cx="279" cy="220" r="4" fill="#fff" opacity=".7" />
      {/* stakan */}
      <path d="M310 150h80v118c0 8-6 14-14 14h-52c-8 0-14-6-14-14z" fill="url(#glass)" stroke="#cbd5e1" strokeWidth="3" />
      <path d="M313 215h74v52c0 7-5 12-12 12h-50c-7 0-12-5-12-12z" fill="url(#g3)" opacity=".85" />
      {[170, 185, 200].map((y) => <line key={y} x1="372" x2="386" y1={y} y2={y} stroke="#94a3b8" strokeWidth="2" />)}
      {/* molekula */}
      <g opacity=".9"><line x1="40" y1="90" x2="80" y2="60" stroke="#94a3b8" strokeWidth="4" /><line x1="80" y1="60" x2="118" y2="88" stroke="#94a3b8" strokeWidth="4" /><circle cx="80" cy="60" r="18" fill="#ef4444" /><circle cx="40" cy="92" r="12" fill="#e2e8f0" /><circle cx="120" cy="90" r="12" fill="#e2e8f0" /></g>
    </svg>
  );
}

function shelfReagentsFor(substances: readonly string[]) {
  const ids: string[] = [];
  const missing: string[] = [];
  for (const sid of substances) {
    const g = catalog.reagents.find((r) => r.substance === sid && r.form !== 'indicator');
    if (g) ids.push(g.id); else missing.push(sid);
  }
  return { ids, missing };
}

function FormulaResult({ res, i }: { res: QueryResult; i: I18n }) {
  const start = useLab((s) => s.startQuickTest);
  const fname = (id: string) => prettyFormula(catalog.substances.get(id)?.formula ?? id);
  switch (res.kind) {
    case 'empty': return <p className="q-msg">{i.t('qEmpty')}</p>;
    case 'unknownFormula': return <p className="q-msg warn" data-testid="q-result">{i.t('qUnknownFormula', { list: res.tokens.join(', ') })}</p>;
    case 'single': { const s = catalog.substances.get(res.substance); return <p className="q-msg">{i.t('qSingle', { name: s ? `${prettyFormula(s.formula)} (${i.subName(s)})` : res.substance })}</p>; }
    case 'noReaction': return <p className="q-msg info" data-testid="q-result">❔ {i.t('qNoReaction')}</p>;
    case 'caution': return <p className="q-msg warn" data-testid="q-result">⚠ {i.t('qCaution', { reason: i.t(CAUTION_KEY[res.reason] ?? 'crNoData') })}</p>;
    case 'found': {
      const { ids, missing } = shelfReagentsFor(res.reaction.reactants.map((x) => x.substance).filter((x) => x !== 'h2o'));
      return (
        <div className="q-found" data-testid="q-result">
          <ReactionDetails key={`${res.reaction.id}-${i.lang}`} r={res.reaction} i={i} />
          {missing.length || ids.length < 2
            ? <p className="q-msg">{i.t('qNotOnShelf', { list: missing.map(fname).join(', ') })}</p>
            : <button className="cta" onClick={() => start(res.reaction.id, ids)} data-testid="try-in-lab">{i.t('tryInLab')}</button>}
        </div>
      );
    }
  }
}

function FormulaTester({ i }: { i: I18n }) {
  const [text, setText] = useState('');
  const [res, setRes] = useState<QueryResult | null>(null);
  const run = (value: string) => setRes(queryMix(value, catalog.substances, catalog.reactions, catalog.cautions));
  const onSubmit = (e: FormEvent) => { e.preventDefault(); run(text); };
  return (
    <section id="sec-formula" className="m-section formula-sec">
      <div className="m-head">
        <h2>🧪 {i.t('formulaTitle')}</h2>
        <p>{i.t('formulaText')}</p>
      </div>
      <div className="formula-card">
        <form className="formula-form" onSubmit={onSubmit}>
          <input
            className="formula-input" value={text} maxLength={80} placeholder={i.t('formulaPlaceholder')} spellCheck={false} autoComplete="off"
            onChange={(e) => setText(e.target.value)} aria-label={i.t('formulaTitle')} data-testid="formula-input"
          />
          <button type="submit" className="cta" data-testid="formula-check">{i.t('formulaCheck')}</button>
        </form>
        <p className="formula-preview" aria-hidden>{text ? prettyFormula(text.replace(/->/g, '→')) : ' '}</p>
        <div className="examples">
          <span>{i.t('examples')}</span>
          {EXAMPLES.map((x) => <button key={x} className="chip" onClick={() => { setText(x); run(x); }}>{prettyFormula(x)}</button>)}
        </div>
        {res && <FormulaResult res={res} i={i} />}
      </div>
    </section>
  );
}

const LAB_ICON = {
  inorganic: <svg viewBox="0 0 48 48" width="40" height="40"><path d="M18 6h12v3h-2v11l10 17c1.5 3-.5 5-3.5 5h-21C10.5 42 8.5 40 10 37l10-17V9h-2z" fill="none" stroke="currentColor" strokeWidth="2.5" /><path d="M13 32h22l3 5c.8 1.6 0 2.5-1.5 2.5h-25C10 39.5 9.2 38.6 10 37z" fill="currentColor" opacity=".35" /></svg>,
  organic: <svg viewBox="0 0 48 48" width="40" height="40"><path d="M24 6l15 8.5v17L24 40 9 31.5v-17z" fill="none" stroke="currentColor" strokeWidth="2.5" /><path d="M24 12l10 6v11l-10 6-10-6V18z" fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".5" /></svg>,
  analytic: <svg viewBox="0 0 48 48" width="40" height="40"><path d="M21 4h6v28l-3 6-3-6z" fill="none" stroke="currentColor" strokeWidth="2.5" /><path d="M12 40h24" stroke="currentColor" strokeWidth="2.5" /><path d="M22 10h4M22 16h4M22 22h4" stroke="currentColor" strokeWidth="1.8" /></svg>,
};

export function Menu() {
  const i = useI18n();
  const { t } = i;
  const openLab = useLab((s) => s.openLab);
  const [grade, setGrade] = useState<number | null>(null);
  const [q, setQ] = useState('');
  // 240+ reaksiya: sahifalab ko'rsatiladi (sust doskalarda DOM yengil bo'lsin)
  const [libLimit, setLibLimit] = useState(24);
  const root = useRef<HTMLDivElement>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const closeReview = useCallback(() => setReviewOpen(false), []);
  const grades = useMemo(() => [...new Set(catalog.labWorks.map((l) => l.grade))].sort(), []);
  const works = catalog.labWorks.filter((l) => grade === null || l.grade === grade);
  const query = q.trim().toLowerCase();
  const library = catalog.reactions.filter((r) => {
    if (!query) return true;
    const x = i.rx(r);
    const formulas = [...r.reactants, ...r.products].map((s) => catalog.substances.get(s.substance)?.formula ?? '').join(' ');
    return `${x.title} ${x.type} ${formulas}`.toLowerCase().includes(query);
  });
  const levelKey = (n: number | undefined): StrKey => (n === 3 ? 'level3' : n === 2 ? 'level2' : 'level1');

  return (
    <div className="menu" ref={root}>
      <header className="m-top">
        <div className="brand"><Logo /><span className="brand-text"><h1>KimyoLab 3D</h1><small>{t('brandSub')}</small></span></div>
        <nav className="m-nav">
          {NAV.map(([id, key]) => <button key={id} className="ghost" onClick={() => scrollTo(id)}>{t(key)}</button>)}
        </nav>
        <div className="top-actions">
          <InstallButton />
          <PeriodicButton compact />
          <LangSwitch />
          <BoardButton />
        </div>
      </header>

      <section className="hero">
        <div className="hero-text">
          <p className="kicker">{t('heroKicker')}</p>
          <h2>{t('heroTitle')}</h2>
          <p className="lead">{t('heroText')}</p>
          <div className="hero-cta">
            <button className="cta big" onClick={() => openLab()} data-testid="enter-lab">{t('enterLab')} →</button>
            <button className="ghost-cta big" onClick={() => scrollTo('formula')}>🧪 {t('tryFormula')}</button>
          </div>
          <div className="stats">
            <div><b>{catalog.reactions.length}</b><span>{t('statReactions')}</span></div>
            <div><b>{catalog.reagents.length}</b><span>{t('statReagents')}</span></div>
            <div><b>{catalog.labWorks.length}</b><span>{t('statWorks')}</span></div>
            <div><b>3</b><span>{t('statLangs')}</span></div>
          </div>
        </div>
        <HeroArt />
      </section>

      <section id="sec-labs" className="m-section">
        <div className="m-head"><h2>{t('labsTitle')}</h2><p>{t('labsText')}</p></div>
        <div className="lab-types">
          <article className="lab-card c1">
            <div className="lab-ico">{LAB_ICON.inorganic}</div>
            <h3>{t('labInorganic')}</h3>
            <p>{t('labInorganicText')}</p>
            <button className="cta" onClick={() => openLab(null)}>{t('open')} →</button>
          </article>
          <article className="lab-card c2 soon">
            <div className="lab-ico">{LAB_ICON.organic}</div>
            <h3>{t('labOrganic')}</h3>
            <p>{t('labOrganicText')}</p>
            <span className="soon-badge">{t('soon')}</span>
          </article>
          <article className="lab-card c3 soon">
            <div className="lab-ico">{LAB_ICON.analytic}</div>
            <h3>{t('labAnalytic')}</h3>
            <p>{t('labAnalyticText')}</p>
            <span className="soon-badge">{t('soon')}</span>
          </article>
        </div>
      </section>

      <section id="sec-periodic" className="m-section">
        <button className="pt-card" onClick={() => useLab.getState().openPeriodic()} data-testid="menu-periodic">
          <div>
            <p className="kicker">⚛ {t('ptShort')}</p>
            <h2>{t('ptTitle')}</h2>
            <p>{t('ptMenuText')}</p>
            <span className="cta big">{t('ptMenuOpen')} →</span>
          </div>
          <div className="pt-mini" aria-hidden>
            {MINI.map((c) => <i key={c.z} style={{ gridColumn: c.x, gridRow: c.y, background: MINI_COLOR[c.cat] }} />)}
          </div>
        </button>
      </section>

      <FormulaTester i={i} />

      <section id="sec-works" className="m-section">
        <div className="m-head row">
          <div><h2>{t('worksTitle')}</h2><p>{t('worksText')}</p></div>
          <div className="seg small" role="group">
            <button className={grade === null ? 'on' : ''} onClick={() => setGrade(null)}>{t('allGrades')}</button>
            {grades.map((g) => <button key={g} className={grade === g ? 'on' : ''} onClick={() => setGrade(g)}>{t('gradeN', { n: g })}</button>)}
          </div>
        </div>
        <div className="works">
          {works.map((l, k) => {
            const x = i.lw(l);
            const formulas = l.reagents.map((id) => catalog.reagents.find((r) => r.id === id)).filter((r) => r && r.form !== 'indicator').map((r) => prettyFormula(catalog.substances.get(r!.substance)!.formula));
            return (
              <article key={l.id} className={`work-card w${k % 3}`} data-testid={`work-${l.id}`}>
                <div className="work-banner">
                  <span className="grade-pill">{t('gradeN', { n: l.grade })}</span>
                  <div className="formulas">{formulas.slice(0, 4).map((f) => <span key={f}>{f}</span>)}</div>
                </div>
                <div className="work-body">
                  <h3>{x.title}</h3>
                  <p>{x.goal}</p>
                  <div className="meta">
                    {l.durationMin && <span>⏱ {t('minutesN', { n: l.durationMin })}</span>}
                    <span>☰ {t('stepsN', { n: l.steps.length })}</span>
                    <span className="level" title={t(levelKey(l.level))}>{[1, 2, 3].map((d) => <i key={d} className={d <= (l.level ?? 1) ? 'on' : ''} />)} {t(levelKey(l.level))}</span>
                  </div>
                  <button className="cta" onClick={() => openLab(l.id)}>{t('start')} →</button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section id="sec-library" className="m-section">
        <div className="m-head row">
          <div><h2>{t('libraryTitle')}</h2><p>{t('libraryText')}</p></div>
          <input type="search" className="search lib-search" placeholder={t('search')} value={q} maxLength={40} onChange={(e) => setQ(e.target.value)} aria-label={t('search')} />
        </div>
        <div className="library">
          {library.slice(0, libLimit).map((r) => <div key={`${r.id}-${i.lang}`} className="lib-item"><ReactionDetails r={r} i={i} /></div>)}
        </div>
        {library.length > libLimit && (
          <button className="btn ghost lib-more" onClick={() => setLibLimit((n) => n + 48)} data-testid="lib-more">{t('libMore', { n: library.length - libLimit })}</button>
        )}
      </section>

      <section id="sec-review" className="m-section">
        <div className="review-card">
          <div className="rc-ico" aria-hidden>🧑‍🏫</div>
          <div className="rc-text">
            <h2>{t('rvTitle')}</h2>
            <p>{t('rvCardText')}</p>
            <div className="rc-stats">
              <span className="badge warn">{t('stTekshiruvda')}: {catalog.reactions.filter((r) => r.status !== 'tasdiqlangan').length + catalog.labWorks.filter((l) => l.status !== 'tasdiqlangan').length}</span>
              <span className="badge ok">{t('stTasdiqlangan')}: {catalog.reactions.filter((r) => r.status === 'tasdiqlangan').length + catalog.labWorks.filter((l) => l.status === 'tasdiqlangan').length}</span>
            </div>
          </div>
          <button className="cta big" onClick={() => setReviewOpen(true)} data-testid="open-review">{t('rvOpenReview')} →</button>
        </div>
      </section>

      <section id="sec-safety" className="m-section">
        <div className="m-head"><h2>🛡 {t('safetyTitle')}</h2></div>
        <div className="safety-grid">
          {([['🥽', 'safe1'], ['💧', 'safe2'], ['⚖️', 'safe3'], ['🔥', 'safe4'], ['🚫', 'safe5'], ['🗑', 'safe6']] as const).map(([ic, k]) => (
            <div key={k} className="safe"><span>{ic}</span><p>{t(k)}</p></div>
          ))}
        </div>
      </section>

      {reviewOpen && <Suspense fallback={null}><ReviewPanel onClose={closeReview} /></Suspense>}

      <footer className="m-foot">
        <p>{t('footerNote')}</p>
        {catalog.showingUnreviewed && <span className="badge warn">{t('prototype')}</span>}
      </footer>
    </div>
  );
}
