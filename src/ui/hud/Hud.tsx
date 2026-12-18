import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { catalog, useLab, type CameraPreset } from '../../application/store';
import { DROP_ML, POUR_MAX_ML, type VesselKind } from '../../application/layout';
import type { LabMessage } from '../../application/labSession';
import type { ReagentCategory, ReactionDef } from '../../domain/lab/types';
import { molecularEquation, prettyFormula, prettyIonic, prettyText } from '../format';
import { QuizDialog, ReportDialog, TheoryCard } from './Pedagogy';
import { useI18n, type I18n } from '../i18n';
import type { StrKey } from '../i18n/strings';
import { BoardButton, LangSwitch, Logo, PeriodicButton } from '../common/Common';
import { ReactionCallout } from './ReactionCallout';

const STATUS_KEY = { qoralama: 'stQoralama', tekshiruvda: 'stTekshiruvda', tasdiqlangan: 'stTasdiqlangan' } as const;
export const CATEGORIES: { id: ReagentCategory; key: StrKey; color: string }[] = [
  { id: 'kislota', key: 'catKislota', color: '#b91c1c' },
  { id: 'asos', key: 'catAsos', color: '#1d4ed8' },
  { id: 'tuz', key: 'catTuz', color: '#15803d' },
  { id: 'metall', key: 'catMetall', color: '#4b5563' },
  { id: 'oksid', key: 'catOksid', color: '#78350f' },
  { id: 'indikator', key: 'catIndikator', color: '#7e22ce' },
];
const KIND_ICON: Record<VesselKind, string> = { testTube: '🧪', flask: '⚗️', beaker: '🥛' };

function fmtTime(t: number) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/* ───────────── Yuqori panel ───────────── */
function TopBar() {
  const { t } = useI18n();
  const preset = useLab((s) => s.cameraPreset);
  const setCamera = useLab((s) => s.setCamera);
  const quality = useLab((s) => s.quality);
  const setQuality = useLab((s) => s.setQuality);
  const reset = useLab((s) => s.reset);
  const goMenu = useLab((s) => s.goMenu);
  const journalOpen = useLab((s) => s.journalOpen);
  const setJournalOpen = useLab((s) => s.setJournalOpen);
  const count = useLab((s) => s.messages.length);
  const hasVessel = useLab((s) => s.selection.kind === 'vessel' || s.focusVesselId !== null);
  const autoFocus = useLab((s) => s.autoFocus);
  const toggleAutoFocus = useLab((s) => s.toggleAutoFocus);
  const views: [CameraPreset, StrKey][] = [['bench', 'viewBench'], ['focus', 'viewFocus'], ['shelf', 'viewShelf'], ['overview', 'viewOverview']];
  return (
    <header className="topbar">
      <button className="brand brand-btn" onClick={goMenu} title={t('menu')} data-testid="to-menu">
        <span className="back" aria-hidden>‹</span>
        <Logo />
        <span className="brand-text"><h1>KimyoLab 3D</h1><small>{t('brandSub')}</small></span>
      </button>
      {catalog.showingUnreviewed && <span className="badge warn" title={t('prototypeTitle')}>{t('prototype')}</span>}
      <nav className="seg" aria-label={t('camera')}>
        {views.map(([k, l]) => (
          <button key={k} className={preset === k ? 'on' : ''} onClick={() => setCamera(k)} disabled={k === 'focus' && !hasVessel} title={k === 'focus' ? t('focusTitle') : undefined}>{t(l)}</button>
        ))}
      </nav>
      <div className="top-actions">
        <button className={journalOpen ? 'on' : ''} onClick={() => setJournalOpen(!journalOpen)}>📓 {t('journal')} <span className="count">{count}</span></button>
        <button className={autoFocus ? 'on' : ''} onClick={toggleAutoFocus} title={t('autoFocusTitle')} aria-pressed={autoFocus} data-testid="autofocus">{t('autoFocus')}</button>
        <button onClick={() => setQuality(quality === 'high' ? 'low' : 'high')} title={t('qualityTitle')}>🎛 {quality === 'high' ? t('qHigh') : t('qLow')}</button>
        <button className="ghost danger" onClick={reset}>↺ {t('reset')}</button>
        <LangSwitch />
        <PeriodicButton compact />
        <BoardButton />
      </div>
    </header>
  );
}

/* ───────────── Pastki asboblar paneli: reaktivlar tokchasi + dozalash ───────────── */
function ReagentTray() {
  const i = useI18n();
  const selection = useLab((s) => s.selection);
  const tapReagent = useLab((s) => s.tapReagent);
  return (
    <div className="tray" role="toolbar" aria-label={i.t('reagents')}>
      {CATEGORIES.map((c) => {
        const items = catalog.reagents.filter((r) => r.category === c.id);
        if (!items.length) return null;
        return (
          <div key={c.id} className="tray-group" title={i.t(c.key)}>
            <span className="tray-bar" style={{ background: c.color }} aria-hidden />
            {items.map((r) => {
              const s = catalog.substances.get(r.substance)!;
              const on = selection.kind === 'reagent' && selection.id === r.id;
              const hz = i.subHazard(s);
              return (
                <button
                  key={r.id}
                  className={`rchip ${on ? 'on' : ''}`}
                  style={{ '--cat': c.color } as CSSProperties}
                  onClick={() => tapReagent(r.id)}
                  aria-pressed={on}
                  title={`${i.subName(s)}${hz ? ' — ' + hz : ''}`}
                  data-testid={`reagent-${r.id}`}
                >
                  <b>{r.form === 'indicator' ? i.reagentLabel(r) : prettyFormula(s.formula)}</b>
                  <small>{r.form === 'solution' ? `${i.num(r.concentrationM ?? 0)} M` : r.form === 'solid' ? i.t('formSolid') : i.t('formIndicator')}{hz ? ' ⚠' : ''}</small>
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function VesselActions() {
  const i = useI18n();
  const selection = useLab((s) => s.selection);
  const vessels = useLab((s) => s.vessels);
  const a = useLab.getState();
  if (selection.kind !== 'vessel') return null;
  const v = vessels.find((x) => x.id === selection.id);
  if (!v) return null;
  const empty = v.volumeMl <= 0 && !Object.values(v.contents).some((n) => n > 1e-6);
  const name = i.vesselName(v);
  return (
    <div className="vactions" role="toolbar" aria-label={i.t('actionsOf', { v: name })}>
      <span className="vname">{KIND_ICON[v.kind]} {name}</span>
      <button className={selection.pourMode ? 'on' : ''} onClick={a.startPourMode} disabled={v.volumeMl <= 0}>{selection.pourMode ? i.t('actPourTarget') : i.t('actPour')}</button>
      <button onClick={a.shakeSelected}>{i.t('actShake')}</button>
      <button onClick={a.moveSelectedToBurner} disabled={v.slotId === 'burner'}>{i.t('actBurner')}</button>
      <button onClick={() => a.measureSelected('thermo')} title={i.t('toolThermoTitle')} data-testid="tool-thermo">{i.t('toolThermo')}</button>
      <button onClick={() => a.measureSelected('paper')} title={i.t('toolPaperTitle')} data-testid="tool-paper">{i.t('toolPaper')}</button>
      <button onClick={() => a.setCamera('focus')}>{i.t('actFocus')}</button>
      <button className="danger" onClick={a.emptySelected} disabled={empty}>{i.t('actEmpty')}</button>
      <button className="danger" onClick={a.removeSelected} aria-label={i.t('actRemove')} title={i.t('actRemove')}>✕</button>
    </div>
  );
}

function Dock() {
  const i = useI18n();
  const { t } = i;
  const selection = useLab((s) => s.selection);
  const doseMode = useLab((s) => s.doseMode);
  const setDoseMode = useLab((s) => s.setDoseMode);
  const vol = useLab((s) => s.pourVolumeMl);
  const setVol = useLab((s) => s.setPourVolume);
  const burnerOn = useLab((s) => s.burnerOn);
  const tapBurner = useLab((s) => s.tapBurner);
  const vessels = useLab((s) => s.vessels);
  const addVessel = useLab((s) => s.addVessel);
  const [addOpen, setAddOpen] = useState(false);
  const amount = doseMode === 'drop' ? t('oneDrop') : t('amtMl', { ml: i.num(vol) });
  let hint = t('hintIdle');
  if (selection.kind === 'reagent') {
    const r = catalog.reagents.find((x) => x.id === selection.id)!;
    const reagent = i.reagentLabel(r);
    hint = r.form === 'solution' ? t('hintSolution', { amount, reagent }) : r.form === 'solid' ? t('hintSolid', { reagent }) : t('hintIndicator', { reagent });
  } else if (selection.kind === 'vessel' && selection.pourMode) {
    const v = vessels.find((x) => x.id === selection.id);
    hint = t('hintPourTo', { v: v ? i.vesselName(v) : '', amount });
  } else if (selection.kind === 'vessel') {
    hint = t('hintVessel');
  }
  return (
    <div className="dock">
      <VesselActions />
      <div className="dock-main panel">
        <ReagentTray />
        <div className="dock-row">
          <div className="seg small" role="group" aria-label={t('doseGroup')}>
            <button className={doseMode === 'pour' ? 'on' : ''} onClick={() => setDoseMode('pour')} data-testid="mode-pour">{t('modePour')}</button>
            <button className={doseMode === 'drop' ? 'on' : ''} onClick={() => setDoseMode('drop')} data-testid="mode-drop">{t('modeDrop')}</button>
          </div>
          <div className={`volume ${doseMode === 'drop' ? 'disabled' : ''}`}>
            <input type="range" min={0.1} max={POUR_MAX_ML} step={0.1} value={vol} disabled={doseMode === 'drop'} onChange={(e) => setVol(Number(e.target.value))} aria-label={t('volumeMl')} />
            <span className="vol-val">{t('amtMl', { ml: i.num(doseMode === 'drop' ? DROP_ML : vol) })}</span>
            {[0.5, 1, 2, 5].map((x) => (
              <button key={x} className={`chip ${vol === x && doseMode === 'pour' ? 'on' : ''}`} disabled={doseMode === 'drop'} onClick={() => setVol(x)}>{i.num(x)}</button>
            ))}
          </div>
          <button className={`burner ${burnerOn ? 'hot' : ''}`} onClick={tapBurner}>🔥 {t('burner')}: {burnerOn ? t('on') : t('off')}</button>
          <div className="addwrap">
            <button className={addOpen ? 'on' : ''} onClick={() => setAddOpen(!addOpen)} aria-expanded={addOpen}>{t('addVessel')}</button>
            {addOpen && (
              <div className="addmenu panel">
                {(['testTube', 'flask', 'beaker'] as VesselKind[]).map((k) => (
                  <button key={k} onClick={() => { addVessel(k); setAddOpen(false); }}>{KIND_ICON[k]} {i.kindLong(k)}</button>
                ))}
              </div>
            )}
          </div>
        </div>
        <p className="hint" data-testid="hint">{hint}</p>
      </div>
    </div>
  );
}

/** 3D sahnadagi idishlar — klaviatura va ekran o‘quvchi dasturlar uchun (ko‘zga ko‘rinmaydi). */
function A11yVessels() {
  const i = useI18n();
  const vessels = useLab((s) => s.vessels);
  const tapVessel = useLab((s) => s.tapVessel);
  return (
    <div className="sr-only" role="group" aria-label={i.t('vesselsOnBench')}>
      {vessels.map((v) => (
        <button key={v.id} onClick={() => tapVessel(v.id)} data-testid={`vessel-${v.id}`}>{i.vesselName(v)}</button>
      ))}
    </div>
  );
}

/* ───────────── Reaksiya kartasi (laboratoriya va menyu uchun umumiy) ───────────── */
export function ReactionDetails({ r, i, open = false }: { r: ReactionDef; i: I18n; open?: boolean }) {
  const [more, setMore] = useState(open);
  const x = i.rx(r);
  const t = i.t;
  return (
    <div className="reaction" data-testid="reaction-card">
      <div className="rhead">
        <h3>⚗️ {x.title}</h3>
        <span className={`badge ${r.status === 'tasdiqlangan' ? 'ok' : 'warn'}`}>{t(STATUS_KEY[r.status])}</span>
      </div>
      <p className="eq" data-testid="equation">{molecularEquation(r, catalog.substances)}</p>
      <p className="obs">{x.observation}</p>
      <p className="hazard small">⚠ {x.safety}</p>
      <button className="link" onClick={() => setMore(!more)} aria-expanded={more}>{more ? t('less') : t('more')}</button>
      {more && (
        <dl>
          {r.ionicEquation && <><dt>{t('ionic')}</dt><dd>{prettyIonic(r.ionicEquation)}</dd></>}
          <dt>{t('rType')}</dt><dd>{x.type}</dd>
          <dt>{t('conditions')}</dt>
          <dd>{[r.conditions.minTempC !== undefined ? `t ≥ ${r.conditions.minTempC} °C` : null, x.concentration, r.conditions.catalyst ? t('catalyst', { c: r.conditions.catalyst }) : t('noCatalyst'), x.note].filter(Boolean).join('; ')}</dd>
          {r.observation.deltaH_kJ !== undefined && <><dt>ΔH</dt><dd>≈ {i.num(r.observation.deltaH_kJ, 1)} kJ/mol</dd></>}
          <dt>{t('source')}</dt>
          <dd><ul>{r.sources.map((s) => <li key={s.title}>{s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a> : s.title}</li>)}</ul></dd>
        </dl>
      )}
    </div>
  );
}

/* ───────────── O'ng panel: topshiriq ───────────── */
function QuickTestSteps({ i }: { i: I18n }) {
  const q = useLab((s) => s.quickTest)!;
  const observed = useLab((s) => s.observedReactions);
  const r = catalog.reactions.find((x) => x.id === q.reactionId);
  const first = catalog.reagents.find((x) => x.id === q.firstReagentId)!;
  const second = catalog.reagents.find((x) => x.id === q.secondReagentId)!;
  if (!r) return null;
  const done = observed.includes(r.id);
  const steps: { text: string; done: boolean }[] = [
    { text: i.t('quick1', { reagent: i.reagentLabel(first) }), done: true },
    { text: i.t('quick2', { reagent: i.reagentLabel(second) }), done },
    ...(r.conditions.minTempC !== undefined ? [{ text: i.t('quickHeat'), done }] : []),
    { text: i.t('quick3', { obs: i.rx(r).observation }), done },
  ];
  const current = steps.findIndex((s) => !s.done);
  return (
    <>
      <p className="eq">{molecularEquation(r, catalog.substances)}</p>
      <ol className="lw-steps">
        {steps.map((s, k) => (
          <li key={k} className={`${s.done ? 'done' : ''} ${k === current ? 'current' : ''}`}>
            <span className="chk" aria-hidden>{s.done ? '✓' : k + 1}</span><span>{s.text}</span>
          </li>
        ))}
      </ol>
      {done && <p className="done-msg">{i.t('quickDone')}</p>}
    </>
  );
}

function MissionPanel() {
  const i = useI18n();
  const { t } = i;
  const activeId = useLab((s) => s.activeLabWorkId);
  const quick = useLab((s) => s.quickTest);
  const setLabWork = useLab((s) => s.setLabWork);
  const observed = useLab((s) => s.observedReactions);
  const manual = useLab((s) => s.manualDone);
  const toggle = useLab((s) => s.toggleManualStep);
  const lastReactionId = useLab((s) => s.lastReactionId);
  const last = lastReactionId ? catalog.reactions.find((r) => r.id === lastReactionId) : undefined;
  const lw = catalog.labWorks.find((x) => x.id === activeId);
  const lwt = lw ? i.lw(lw) : undefined;
  const done = useMemo(() => (lw ? lw.steps.map((st, k) => (st.completeWhen ? observed.includes(st.completeWhen.reaction) : !!manual[`${lw.id}:${k}`])) : []), [lw, observed, manual]);
  const n = done.filter(Boolean).length;
  const current = done.indexOf(false);
  const [dialog, setDialog] = useState<'quiz' | 'report' | null>(null);
  const quizRes = useLab((s) => (lw ? s.quizResults[lw.id] : undefined));
  const closeDialog = useCallback(() => setDialog(null), []);
  return (
    <aside className="mission panel" aria-label={t('missionAria')}>
      <label className="kicker" htmlFor="lw-select">{t('task')}</label>
      <select id="lw-select" className="lw-select" value={quick && !activeId ? '__quick' : activeId ?? ''} onChange={(e) => { useLab.setState({ quickTest: null }); setLabWork(e.target.value || null); }}>
        {quick && <option value="__quick">{t('quickTask')}</option>}
        {catalog.labWorks.map((x) => <option key={x.id} value={x.id}>{t('gradeN', { n: x.grade })} · {i.lw(x).title}</option>)}
        <option value="">{t('freeMode')}</option>
      </select>
      {quick && !activeId ? <QuickTestSteps i={i} /> : lw && lwt ? (
        <>
          <p className="goal">{prettyText(lwt.goal)}</p>
          {lwt.theory && <TheoryCard key={`${lw.id}-${i.lang}`} text={lwt.theory} i={i} defaultOpen={n === 0} />}
          <div className="progress" aria-label={t('doneOf', { n, m: lw.steps.length })}><span style={{ width: `${(n / lw.steps.length) * 100}%` }} /></div>
          <ol className="lw-steps">
            {lw.steps.map((st, k) => (
              <li key={k} className={`${done[k] ? 'done' : ''} ${k === current ? 'current' : ''}`}>
                {st.completeWhen ? <span className="chk" aria-hidden>{done[k] ? '✓' : k + 1}</span> : (
                  <button className="chk manual" onClick={() => toggle(`${lw.id}:${k}`)} aria-label={t('markDone')} title={t('markDone')}>{done[k] ? '✓' : k + 1}</button>
                )}
                <span>{prettyText(lwt.steps[k] ?? '')}</span>
              </li>
            ))}
          </ol>
          {n === lw.steps.length && <p className="done-msg">{t('lwDone')}</p>}
          <div className="ped-actions">
            {lwt.quiz.length > 0 && (
              <button className={`btn ${n === lw.steps.length ? '' : 'ghost'}`} onClick={() => setDialog('quiz')} data-testid="quiz-open">{t('quizOpen')}</button>
            )}
            <button className="btn ghost" onClick={() => setDialog('report')} data-testid="report-open">{t('report')}</button>
          </div>
          {quizRes && <p className="small muted" data-testid="quiz-last">{t('quizLast', { n: quizRes.score, m: quizRes.total })}</p>}
          {dialog === 'quiz' && <QuizDialog key={`${lw.id}-${i.lang}`} lw={lw} lwt={lwt} i={i} onClose={closeDialog} />}
          {dialog === 'report' && <ReportDialog lw={lw} lwt={lwt} i={i} done={done} onClose={closeDialog} />}
        </>
      ) : (
        <ol className="lw-steps">
          {(['free1', 'free2', 'free3', 'free4'] as const).map((k, idx) => <li key={k}><span className="chk" aria-hidden>{idx + 1}</span><span>{t(k)}</span></li>)}
        </ol>
      )}
      {last && <div className="sub-section"><ReactionDetails key={`${last.id}-${i.lang}`} r={last} i={i} /></div>}
    </aside>
  );
}

/* ───────────── Bildirishnomalar va jurnal ───────────── */
function Toasts() {
  const i = useI18n();
  const messages = useLab((s) => s.messages);
  const [hidden, setHidden] = useState<Set<number>>(new Set());
  // reaksiya va uning xavfsizlik eslatmasi reaksiya kartasida ko'rsatiladi — bu yerda takrorlanmaydi
  const recent = messages.slice(-4).filter((m) => (m.kind !== 'info' || messages.length <= 1) && m.kind !== 'reaction' && m.code !== 'safety');
  const visible = recent.filter((m) => !hidden.has(m.id)).slice(-3);
  useEffect(() => {
    if (!visible.length) return;
    const ids = visible.map((m) => m.id);
    const tm = setTimeout(() => setHidden((h) => new Set([...h, ...ids])), 7000);
    return () => clearTimeout(tm);
  }, [visible]);
  return (
    <div className="toasts" aria-live="polite">
      {visible.map((m) => (
        <div key={m.id} className={`toast ${m.kind}`} data-testid="toast">
          <span className="ti">{m.kind === 'measure' ? (m.code === 'thermo' ? '🌡' : '🧻') : m.kind === 'reaction' ? '⚗️' : m.kind === 'warning' ? '⚠' : m.kind === 'unknown' ? '❔' : 'ℹ'}</span>
          <span>{i.msgText(m)}</span>
        </div>
      ))}
    </div>
  );
}

function journalText(messages: readonly LabMessage[], i: I18n): string {
  const lines = [i.t('journalHead'), `${i.t('journalDate')}: ${new Date().toLocaleString(i.locale)}`, ''];
  for (const m of messages) {
    const r = m.reactionId && m.code === 'reaction' ? catalog.reactions.find((x) => x.id === m.reactionId) : undefined;
    lines.push(`[${fmtTime(m.t)}] ${i.msgText(m)}`);
    if (r) lines.push(`         ${i.t('journalEq')}: ${molecularEquation(r, catalog.substances)}`);
  }
  return lines.join('\n');
}

function Journal() {
  const i = useI18n();
  const open = useLab((s) => s.journalOpen);
  const setOpen = useLab((s) => s.setJournalOpen);
  const messages = useLab((s) => s.messages);
  const href = useMemo(() => (open ? URL.createObjectURL(new Blob([journalText(messages, i)], { type: 'text/plain;charset=utf-8' })) : ''), [open, messages, i]);
  useEffect(() => () => { if (href) URL.revokeObjectURL(href); }, [href]);
  if (!open) return null;
  return (
    <aside className="journal panel" aria-label={i.t('journalTitle')}>
      <div className="rowhead">
        <h2>{i.t('journalTitle')}</h2>
        <button className="x" onClick={() => setOpen(false)} aria-label={i.t('close')}>×</button>
      </div>
      <ol className="jlist">
        {[...messages].reverse().map((m) => {
          const r = m.reactionId && m.code === 'reaction' ? catalog.reactions.find((x) => x.id === m.reactionId) : undefined;
          return (
            <li key={m.id} className={m.kind}>
              <time>{fmtTime(m.t)}</time>
              <div>
                <p>{i.msgText(m)}</p>
                {r && <p className="eq small">{molecularEquation(r, catalog.substances)}</p>}
              </div>
            </li>
          );
        })}
      </ol>
      <a className="btn" href={href} download="kimyo-jurnal.txt">{i.t('journalDownload')}</a>
    </aside>
  );
}

export function Hud() {
  return (
    <div className="hud">
      <TopBar />
      <MissionPanel />
      <Dock />
      <A11yVessels />
      <Toasts />
      <ReactionCallout />
      <Journal />
    </div>
  );
}
