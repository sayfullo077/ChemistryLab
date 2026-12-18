import { useEffect, useMemo, useState } from 'react';
import { catalog } from '../../application/store';
import {
  buildReviewReport, canApprove, checksFor, loadReview, markKey, saveReview, summarize, updateMark,
  type CheckId, type ReviewKind, type ReviewState,
} from '../../application/review';
import { prettyText } from '../format';
import { useI18n, type I18n } from '../i18n';
import type { StrKey } from '../i18n/strings';
import { ReactionDetails } from '../hud/Hud';

const CHECK_KEY: Record<CheckId, StrKey> = {
  eq: 'rvCheckEq', cond: 'rvCheckCond', obs: 'rvCheckObs', safety: 'rvCheckSafety', source: 'rvCheckSource', tr: 'rvCheckTr',
  steps: 'rvCheckSteps', grade: 'rvCheckGrade', quiz: 'rvCheckQuiz',
};

const storage = () => (typeof localStorage === 'undefined' ? undefined : localStorage);

function LabWorkDetails({ id, i }: { id: string; i: I18n }) {
  const l = catalog.labWorks.find((x) => x.id === id)!;
  const x = i.lw(l);
  const { t } = i;
  return (
    <div className="rv-lw">
      <h3>{x.title}</h3>
      <p className="small muted">{t('gradeN', { n: l.grade })} · {l.durationMin ? t('minutesN', { n: l.durationMin }) : ''} · {t(l.level === 3 ? 'level3' : l.level === 2 ? 'level2' : 'level1')}</p>
      <h4>{t('reportGoal')}</h4>
      <p>{prettyText(x.goal)}</p>
      {x.theory && <><h4>{t('theory')}</h4><p>{prettyText(x.theory)}</p></>}
      <h4>{t('reportSteps')}</h4>
      <ol>
        {l.steps.map((s, k) => {
          const r = s.completeWhen ? catalog.reactions.find((q) => q.id === s.completeWhen!.reaction) : undefined;
          return <li key={k}>{prettyText(x.steps[k] ?? '')}{r && <span className="small muted"> — ⚗️ {i.rx(r).title}</span>}</li>;
        })}
      </ol>
      {x.quiz.length > 0 && (
        <>
          <h4>{t('quizTitle')}</h4>
          <ol className="rv-quiz">
            {x.quiz.map((q, k) => (
              <li key={k}>
                <b>{prettyText(q.q)}</b>
                <ul>{q.options.map((o, j) => <li key={j} className={j === q.answer ? 'right' : ''}>{j === q.answer ? '✓ ' : ''}{prettyText(o)}</li>)}</ul>
                {q.explain && <p className="small muted">{prettyText(q.explain)}</p>}
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

/** Ustoz tekshiruvi paneli (to'liq ekran). Belgilar shu qurilmaning localStorage'ida saqlanadi. */
export default function ReviewPanel({ onClose }: { onClose: () => void }) {
  const i = useI18n();
  const { t } = i;
  const [state, setState] = useState<ReviewState>(() => loadReview(storage()));
  const [tab, setTab] = useState<ReviewKind>('rx');
  const items = useMemo(() => ({
    rx: catalog.reactions.map((r) => ({ id: r.id, title: i.rx(r).title, status: r.status, gen: !!r.generated })),
    lw: catalog.labWorks.map((l) => ({ id: l.id, title: i.lw(l).title, status: l.status, gen: false })),
  }), [i]);
  const [sel, setSel] = useState<string>(items.rx[0]?.id ?? '');
  const [warn, setWarn] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [q, setQ] = useState('');
  const [src, setSrc] = useState<'all' | 'base' | 'gen'>('all');

  useEffect(() => { saveReview(storage(), state); }, [state]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const allKeys = [...items.rx.map((x) => markKey('rx', x.id)), ...items.lw.map((x) => markKey('lw', x.id))];
  const sum = summarize(state, allKeys);
  const key = markKey(tab, sel);
  const mark = state.marks[key];
  const ql = q.trim().toLowerCase();
  const list = items[tab].filter((x) => (src === 'all' || (src === 'gen') === x.gen) && (!ql || x.title.toLowerCase().includes(ql) || x.id.includes(ql)));
  const r = tab === 'rx' ? catalog.reactions.find((x) => x.id === sel) : undefined;

  const switchTab = (k: ReviewKind) => { setTab(k); setSel(items[k][0]?.id ?? ''); setWarn(null); };
  const toggleCheck = (c: CheckId) => setState((s) => updateMark(s, key, { checks: { ...(s.marks[key]?.checks ?? {}), [c]: !s.marks[key]?.checks[c] } }));
  const verdict = (v: 'approve' | 'revise') => {
    if (v === 'approve' && !canApprove(tab, mark)) { setWarn(t('rvApproveNeedChecks')); return; }
    setWarn(null);
    setState((s) => updateMark(s, key, { verdict: s.marks[key]?.verdict === v ? null : v }));
  };
  const exportJson = () => {
    if (!state.reviewer.trim()) { setWarn(t('rvNeedName')); return; }
    const rep = buildReviewReport(state, 'KimyoLab 3D v0.6');
    const url = URL.createObjectURL(new Blob([JSON.stringify(rep, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `kimyolab-review-${rep.date}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const statusOf = (k: ReviewKind, id: string) => state.marks[markKey(k, id)]?.verdict ?? null;

  return (
    <div className="review" role="dialog" aria-modal="true" aria-label={t('rvTitle')} data-testid="review-panel">
      <header className="rv-top">
        <div>
          <h2>🧑‍🏫 {t('rvTitle')}</h2>
          <p className="small muted">{t('rvLead')}</p>
        </div>
        <button className="x big" onClick={onClose} aria-label={t('close')} data-testid="review-close">×</button>
      </header>
      <div className="rv-bar">
        <input className="search" placeholder={t('rvName')} aria-label={t('rvName')} value={state.reviewer} maxLength={120} onChange={(e) => setState({ ...state, reviewer: e.target.value })} data-testid="rv-name" />
        <input className="search" placeholder={t('rvOrg')} aria-label={t('rvOrg')} value={state.org} maxLength={160} onChange={(e) => setState({ ...state, org: e.target.value })} />
        <span className="rv-progress" data-testid="rv-progress">{t('rvProgress', { a: sum.approved, b: sum.revise, c: sum.remaining })}</span>
        <button className="btn" onClick={exportJson} data-testid="rv-export">{t('rvExport')}</button>
        <button className={`ghost small ${confirmReset ? 'danger' : ''}`} onClick={() => { if (confirmReset) { setState({ ...state, marks: {} }); setConfirmReset(false); } else setConfirmReset(true); }} onBlur={() => setConfirmReset(false)}>{confirmReset ? `${t('rvReset')}?` : t('rvReset')}</button>
      </div>
      {warn && <p className="rv-warn" role="alert">{warn}</p>}
      <div className="rv-main">
        <nav className="rv-list">
          <div className="seg small" role="tablist">
            <button role="tab" aria-selected={tab === 'rx'} className={tab === 'rx' ? 'on' : ''} onClick={() => switchTab('rx')}>{t('rvTabRx', { n: items.rx.length })}</button>
            <button role="tab" aria-selected={tab === 'lw'} className={tab === 'lw' ? 'on' : ''} onClick={() => switchTab('lw')}>{t('rvTabLw', { n: items.lw.length })}</button>
          </div>
          {tab === 'rx' && (
            <div className="rv-filter">
              <input className="search" type="search" placeholder={t('rvSearch')} aria-label={t('rvSearch')} value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} data-testid="rv-search" />
              <div className="seg small">
                {(['all', 'base', 'gen'] as const).map((k) => (
                  <button key={k} className={src === k ? 'on' : ''} onClick={() => setSrc(k)} data-testid={`rv-src-${k}`}>{t(k === 'all' ? 'rvSrcAll' : k === 'base' ? 'rvSrcBase' : 'rvSrcGen')}</button>
                ))}
              </div>
            </div>
          )}
          <ul>
            {list.map((x) => {
              const st = statusOf(tab, x.id);
              return (
                <li key={x.id}>
                  <button className={`rv-item ${sel === x.id ? 'sel' : ''}`} onClick={() => { setSel(x.id); setWarn(null); }} data-testid={`rv-item-${x.id}`}>
                    <span className={`dot ${st ?? 'none'}`} aria-hidden />
                    <span className="rv-item-t">{x.title}</span>
                    {x.gen && <span className="rv-gen" title={t('rvGenTip')}>⚙</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
        <section className="rv-detail">
          {tab === 'rx' && r ? <ReactionDetails key={`${r.id}-${i.lang}`} r={r} i={i} open /> : tab === 'lw' && sel ? <LabWorkDetails id={sel} i={i} /> : null}
        </section>
        <aside className="rv-form">
          <p className="small muted">{t('rvCurrent')}: <b>{mark?.verdict === 'approve' ? t('rvStatusApproved') : mark?.verdict === 'revise' ? t('rvStatusRevise') : t('rvStatusNone')}</b></p>
          <ul className="rv-checks">
            {checksFor(tab).map((c) => (
              <li key={c}>
                <label>
                  <input type="checkbox" checked={!!mark?.checks[c]} onChange={() => toggleCheck(c)} data-testid={`rv-check-${c}`} />
                  <span>{t(CHECK_KEY[c])}</span>
                </label>
              </li>
            ))}
          </ul>
          <textarea placeholder={t('rvComment')} aria-label={t('rvComment')} maxLength={2000} value={mark?.comment ?? ''} onChange={(e) => setState(updateMark(state, key, { comment: e.target.value }))} data-testid="rv-comment" />
          <div className="rv-verdict">
            <button className={`approve ${mark?.verdict === 'approve' ? 'on' : ''}`} onClick={() => verdict('approve')} data-testid="rv-approve">{t('rvApprove')}</button>
            <button className={`revise ${mark?.verdict === 'revise' ? 'on' : ''}`} onClick={() => verdict('revise')} data-testid="rv-revise">{t('rvRevise')}</button>
          </div>
          <p className="small muted">{t('rvHint')}</p>
        </aside>
      </div>
    </div>
  );
}
