import { lazy, Suspense, useEffect } from 'react';
import { useLab } from './application/store';
import { Hud } from './ui/hud/Hud';
import { Menu } from './ui/menu/Menu';
import { useI18n } from './ui/i18n';

// 3D sahna va doska alohida chunk sifatida yuklanadi (lazy loading) — menyu darhol ochiladi
const LabScene = lazy(() => import('./ui/scene/LabScene'));
const Whiteboard = lazy(() => import('./ui/board/Whiteboard'));
const PeriodicTable = lazy(() => import('./ui/periodic/PeriodicTable'));

export default function App() {
  const screen = useLab((s) => s.screen);
  const boardOpen = useLab((s) => s.boardOpen);
  const periodicOpen = useLab((s) => s.periodic.open);
  const { t, lang } = useI18n();
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  return (
    <div className="app">
      {screen === 'menu' ? <Menu /> : (
        <>
          <div className="stage">
            <Suspense fallback={<div className="loading"><div className="spinner" />{t('loading')}</div>}>
              <LabScene />
            </Suspense>
          </div>
          <Hud />
        </>
      )}
      {periodicOpen && <Suspense fallback={<div className="loading pt-loading"><div className="spinner" /></div>}><PeriodicTable /></Suspense>}
      {boardOpen && <Suspense fallback={null}><Whiteboard /></Suspense>}
    </div>
  );
}
