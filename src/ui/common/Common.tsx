import { useSyncExternalStore } from 'react';
import { useLab } from '../../application/store';
import { installAvailable, promptInstall, subscribeInstall } from '../../infrastructure/pwa';
import { LANGS, useI18n } from '../i18n';

export function Logo() {
  return (
    <div className="logo" aria-hidden>
      <svg viewBox="0 0 24 24" width="22" height="22"><path d="M9 3h6v2h-1v5l5 8.5A2 2 0 0 1 17.3 21H6.7A2 2 0 0 1 5 18.5L10 10V5H9z" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M7 16h10l1.2 2.2c.3.5 0 .8-.5.8H6.3c-.5 0-.8-.3-.5-.8z" fill="currentColor" /></svg>
    </div>
  );
}

export function LangSwitch() {
  const lang = useLab((s) => s.lang);
  const setLang = useLab((s) => s.setLang);
  const { t } = useI18n();
  return (
    <div className="seg small lang" role="group" aria-label={t('language')}>
      {LANGS.map((l) => (
        <button key={l.id} className={lang === l.id ? 'on' : ''} onClick={() => setLang(l.id)} title={l.name} aria-pressed={lang === l.id} lang={l.id}>{l.label}</button>
      ))}
    </div>
  );
}

export function BoardButton() {
  const setBoardOpen = useLab((s) => s.setBoardOpen);
  const { t } = useI18n();
  return (
    <button className="board-btn" onClick={() => setBoardOpen(true)} title={t('boardTitle')} data-testid="open-board">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><rect x="3" y="4" width="18" height="12" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M8 20l4-4 4 4M7 9.5c1.5-2 3-2 4 0s2.5 2 4 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
      {t('board')}
    </button>
  );
}

/** "O'rnatish" tugmasi — faqat brauzer o'rnatishni taklif qilganda ko'rinadi (PWA). */
export function InstallButton() {
  const can = useSyncExternalStore(subscribeInstall, installAvailable, () => false);
  const { t } = useI18n();
  if (!can) return null;
  return <button className="install-btn" onClick={() => void promptInstall()} title={t('installTitle')} data-testid="install-app">{t('installApp')}</button>;
}

/** Davriy jadvalni ochish tugmasi */
export function PeriodicButton({ compact = false }: { compact?: boolean }) {
  const open = useLab((s) => s.openPeriodic);
  const { t } = useI18n();
  return (
    <button className="pt-btn" onClick={() => open()} title={t('ptOpenTitle')} aria-label={t('ptOpenTitle')} data-testid="open-periodic">
      ⚛{compact ? '' : <span className="lbl"> {t('ptShort')}</span>}
    </button>
  );
}
