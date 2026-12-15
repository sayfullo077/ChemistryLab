import { lazy, Suspense, useEffect } from 'react';
import { useLab } from './application/store';
import { Hud } from './ui/hud/Hud';
import { Menu } from './ui/menu/Menu';
import { useI18n } from './ui/i18n';

// 3D sahna va doska alohida chunk sifatida yuklanadi (lazy loading) — menyu darhol ochiladi
const LabScene = lazy(() => import('./ui/scene/LabScene'));
const Whiteboard = lazy(() => import('./ui/board/Whiteboard'));

export default function App() {
  const screen = useLab((s) => s.screen);
  const boardOpen = useLab((s) => s.boardOpen);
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
      {boardOpen && <Suspense fallback={null}><Whiteboard /></Suspense>}
    </div>
  );
}
