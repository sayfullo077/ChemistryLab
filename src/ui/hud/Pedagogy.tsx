import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { catalog, useLab } from '../../application/store';
import type { LabWorkDef } from '../../domain/lab/types';
import { molecularEquation, prettyText } from '../format';
import type { I18n } from '../i18n';

type LwText = ReturnType<I18n['lw']>;

/** Tajribadan oldin o'qiladigan qisqa nazariya (yig'iladigan karta). */
export function TheoryCard({ text, i, defaultOpen }: { text: string; i: I18n; defaultOpen: boolean }) {
  return (
    <details className="theory" open={defaultOpen} data-testid="theory">
      <summary>📖 {i.t('theory')}</summary>
      <p>{prettyText(text)}</p>
    </details>
  );
}

/** Nazorat savollari: bittadan, javobdan keyin darhol izoh; oxirida ball. */
export function QuizDialog({ lw, lwt, i, onClose }: { lw: LabWorkDef; lwt: LwText; i: I18n; onClose: () => void }) {
  const { t } = i;
  const setResult = useLab((s) => s.setQuizResult);
  const [k, setK] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const qs = lwt.quiz;
  const q = qs[k];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const pick = (o: number) => {
    if (picked !== null || !q) return;
    setPicked(o);
    if (o === q.answer) setScore((s) => s + 1);
  };
  const next = () => {
    if (k + 1 < qs.length) { setK(k + 1); setPicked(null); return; }
    setFinished(true);
    setResult(lw.id, score, qs.length);
  };
  const retry = () => { setK(0); setPicked(null); setScore(0); setFinished(false); };

  return createPortal(
    <div className="overlay" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="dialog quiz" role="dialog" aria-modal="true" aria-label={t('quizTitle')} data-testid="quiz-dialog">
        <div className="rowhead">
          <h2>{t('quizTitle')} · {lwt.title}</h2>
          <button className="x" onClick={onClose} aria-label={t('close')}>×</button>
        </div>
        {finished ? (
          <div className="quiz-end">
            <p className="quiz-score" data-testid="quiz-score">{t('quizScore', { n: score, m: qs.length })}</p>
            <div className="quiz-stars" aria-hidden>{'★'.repeat(score)}{'☆'.repeat(qs.length - score)}</div>
            <div className="dialog-actions">
              <button className="btn ghost" onClick={retry}>{t('quizRetry')}</button>
              <button className="btn" onClick={onClose}>{t('close')}</button>
            </div>
          </div>
        ) : q ? (
          <>
            <p className="kicker">{t('quizQ', { n: k + 1, m: qs.length })}</p>
            <p className="quiz-q">{prettyText(q.q)}</p>
            <div className="quiz-options">
              {q.options.map((o, idx) => {
                const state = picked === null ? '' : idx === q.answer ? 'right' : idx === picked ? 'wrong' : 'dim';
                return (
                  <button key={idx} className={`quiz-opt ${state}`} onClick={() => pick(idx)} disabled={picked !== null} data-testid={`quiz-option-${idx}`}>
                    <span className="qo-letter">{String.fromCharCode(65 + idx)}</span>{prettyText(o)}
                  </button>
                );
              })}
            </div>
            {picked !== null && (
              <div className={`quiz-feedback ${picked === q.answer ? 'right' : 'wrong'}`} role="status">
                <b>{picked === q.answer ? t('quizCorrect') : t('quizWrong')}</b> {q.explain ? prettyText(q.explain) : ''}
              </div>
            )}
            <div className="dialog-actions">
              <button className="btn" onClick={next} disabled={picked === null} data-testid="quiz-next">{k + 1 < qs.length ? t('quizNext') : t('quizFinish')}</button>
            </div>
          </>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

interface ReportData {
  title: string;
  goal: string;
  date: string;
  steps: { text: string; done: boolean }[];
  reactions: { title: string; equation: string; observation: string }[];
  quiz: string;
}

function useReportData(lw: LabWorkDef, lwt: LwText, i: I18n, done: readonly boolean[]): ReportData {
  const observed = useLab((s) => s.observedReactions);
  const quiz = useLab((s) => s.quizResults[lw.id]);
  return useMemo(() => ({
    title: lwt.title,
    goal: prettyText(lwt.goal),
    date: new Date().toLocaleString(i.locale),
    steps: lwt.steps.map((text, k) => ({ text: prettyText(text), done: !!done[k] })),
    reactions: observed
      .map((id) => catalog.reactions.find((r) => r.id === id))
      .filter((r): r is NonNullable<typeof r> => !!r)
      .map((r) => ({ title: i.rx(r).title, equation: molecularEquation(r, catalog.substances), observation: i.rx(r).observation })),
    quiz: quiz ? i.t('quizScore', { n: quiz.score, m: quiz.total }) : i.t('reportQuizNone'),
  }), [lwt, i, done, observed, quiz]);
}

/** Mustaqil HTML hisobot (yuklab olish uchun). Barcha matnlar ekranlanadi. */
export function reportHtml(d: ReportData, i: I18n, grade: number): string {
  const { t } = i;
  const line = '<div class="ln"></div>';
  return `<!DOCTYPE html><html lang="${i.lang}"><head><meta charset="utf-8"><title>${esc(t('reportTitle'))} — ${esc(d.title)}</title>
<style>body{font:15px/1.5 system-ui,sans-serif;max-width:760px;margin:24px auto;padding:0 16px;color:#111}h1{font-size:20px;margin:0 0 4px}h2{font-size:15px;margin:18px 0 6px;border-bottom:1px solid #ccc}
.meta{display:grid;grid-template-columns:1fr 1fr;gap:6px 18px}.ln{border-bottom:1px solid #999;height:26px}.eq{font-family:Georgia,serif;font-size:16px}li{margin:3px 0}.ok{color:#15803d}.no{color:#b91c1c}</style></head><body>
<h1>KimyoLab 3D — ${esc(t('reportTitle'))}</h1><p><b>${esc(d.title)}</b> · ${esc(t('gradeN', { n: grade }))}</p>
<div class="meta"><div>${esc(t('reportStudent'))}: ${line}</div><div>${esc(t('reportClass'))}: ${line}</div><div>${esc(t('reportDate'))}: ${esc(d.date)}</div></div>
<h2>${esc(t('reportGoal'))}</h2><p>${esc(d.goal)}</p>
<h2>${esc(t('reportSteps'))}</h2><ol>${d.steps.map((s) => `<li>${esc(s.text)} — <span class="${s.done ? 'ok' : 'no'}">${esc(s.done ? t('stepDone') : t('stepTodo'))}</span></li>`).join('')}</ol>
<h2>${esc(t('reportObserved'))}</h2>${d.reactions.length ? `<ol>${d.reactions.map((r) => `<li><b>${esc(r.title)}</b><div class="eq">${esc(r.equation)}</div><div>${esc(r.observation)}</div></li>`).join('')}</ol>` : `<p>${esc(t('reportNone'))}</p>`}
<h2>${esc(t('quizTitle'))}</h2><p>${esc(d.quiz)}</p>
<h2>${esc(t('reportConclusion'))}</h2>${line}${line}${line}
<h2>${esc(t('reportTeacher'))}</h2>${line}
</body></html>`;
}

/** Tajriba hisoboti: ekranda ko'rish, chop etish va .html yuklab olish. */
export function ReportDialog({ lw, lwt, i, done, onClose }: { lw: LabWorkDef; lwt: LwText; i: I18n; done: readonly boolean[]; onClose: () => void }) {
  const { t } = i;
  const d = useReportData(lw, lwt, i, done);
  const href = useMemo(() => URL.createObjectURL(new Blob([reportHtml(d, i, lw.grade)], { type: 'text/html;charset=utf-8' })), [d, i, lw.grade]);
  useEffect(() => () => URL.revokeObjectURL(href), [href]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const print = () => {
    document.documentElement.classList.add('printing-report');
    const off = () => { document.documentElement.classList.remove('printing-report'); window.removeEventListener('afterprint', off); };
    window.addEventListener('afterprint', off);
    window.print();
  };
  return createPortal(
    <div className="overlay report-portal" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="dialog report" role="dialog" aria-modal="true" aria-label={t('reportTitle')} data-testid="report-dialog">
        <div className="rowhead no-print">
          <h2>{t('reportTitle')}</h2>
          <button className="x" onClick={onClose} aria-label={t('close')}>×</button>
        </div>
        <div className="report-body">
          <h3>KimyoLab 3D — {d.title} · {t('gradeN', { n: lw.grade })}</h3>
          <div className="report-meta">
            <span>{t('reportStudent')}: <i className="ln" /></span>
            <span>{t('reportClass')}: <i className="ln" /></span>
            <span>{t('reportDate')}: {d.date}</span>
          </div>
          <h4>{t('reportGoal')}</h4>
          <p>{d.goal}</p>
          <h4>{t('reportSteps')}</h4>
          <ol>{d.steps.map((s, k) => <li key={k}>{s.text} — <b className={s.done ? 'ok' : 'no'}>{s.done ? t('stepDone') : t('stepTodo')}</b></li>)}</ol>
          <h4>{t('reportObserved')}</h4>
          {d.reactions.length ? (
            <ol>{d.reactions.map((r, k) => <li key={k}><b>{r.title}</b><div className="eq">{r.equation}</div><div className="small">{r.observation}</div></li>)}</ol>
          ) : <p>{t('reportNone')}</p>}
          <h4>{t('quizTitle')}</h4>
          <p data-testid="report-quiz">{d.quiz}</p>
          <h4>{t('reportConclusion')}</h4>
          <i className="ln" /><i className="ln" />
          <h4>{t('reportTeacher')}</h4>
          <i className="ln" />
        </div>
        <div className="dialog-actions no-print">
          <a className="btn ghost" href={href} download={`kimyolab-hisobot-${lw.id}.html`}>{t('download')}</a>
          <button className="btn" onClick={print}>{t('print')}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
