import { lazy, Suspense, useState } from 'react';
import { catalog, useLab } from '../../application/store';
import type { Vessel } from '../../application/labSession';
import { molecularEquation, prettyIonic } from '../format';
import { useI18n } from '../i18n';

const MicroView = lazy(() => import('./MicroView'));

/** Necha soniya davomida oxirgi reaksiya kartasi ko'rinadi (sessiya vaqti) */
const SHOW_S = 10;

/**
 * Reaksiya sodir bo'lganda 3D sahna ustida qisqa "nima bo'ldi?" kartasi: cho'kma rangi, gaz,
 * harorat o'zgarishi, sekin reaksiya jarayoni, ion tenglama va mikro ko'rinish tugmasi.
 */
export function ReactionCallout() {
  const i = useI18n();
  const { t } = i;
  const time = useLab((s) => s.time);
  const vessels = useLab((s) => s.vessels);
  const [hidden, setHidden] = useState<string | null>(null);
  const [micro, setMicro] = useState<string | null>(null);

  let v: Vessel | undefined;
  for (const x of vessels) if (x.fx && (!v || x.fx.t > v.fx!.t)) v = x;
  const fx = v?.fx;
  const r = fx ? catalog.reactions.find((x) => x.id === fx.reactionId) : undefined;
  const microR = micro ? catalog.reactions.find((x) => x.id === micro) : undefined;
  const microEl = microR && (
    <Suspense fallback={null}>
      <MicroView r={microR} onClose={() => setMicro(null)} />
    </Suspense>
  );
  if (!v || !fx || !r) return microEl ?? null;
  const active = v.activeKinetic.length > 0;
  const key = `${v.id}:${fx.t}`;
  if ((!active && time - fx.t > SHOW_S) || hidden === key) return microEl ?? null;

  const sub = (id?: string) => (id ? catalog.substances.get(id) : undefined);
  const pre = sub(fx.precipitate);
  const gas = sub(fx.gas);
  const coat = sub(fx.coating);
  const dT = Math.round(fx.dT * 10) / 10;
  const x = i.rx(r);
  return (
    <>
      <div className="callout panel" role="status" aria-live="polite" data-testid="reaction-callout">
        <div className="co-head">
          <span className="co-v">{i.vesselName(v)}</span>
          <b className="co-title">{x.title}</b>
          {r.generated && <span className="co-tag" title={t('rvGenTip')}>⚙ {t('stTekshiruvda')}</span>}
          <button className="x" onClick={() => setHidden(key)} aria-label={t('close')}>×</button>
        </div>
        <div className="co-chips">
          {pre && <span className="chip"><i className="sw" style={{ background: pre.color ?? '#eee' }} />↓ {t('fxPrecip')}: {i.subName(pre)}</span>}
          {coat && <span className="chip"><i className="sw" style={{ background: coat.color ?? '#999' }} />◼ {t('fxCoat')}: {i.subName(coat)}</span>}
          {gas && <span className="chip gas">↑ {t('fxGas')}: {i.subName(gas)}{active && <i className="rate" style={{ width: `${Math.min(100, 20 + v.gasRate * 400)}%` }} />}</span>}
          {Math.abs(dT) >= 0.3 ? <span className={`chip ${dT > 0 ? 'hot' : 'cold'}`}>🌡 {dT > 0 ? '+' : ''}{i.num(dT, 1)} °C</span>
            : fx.heat === 'ekzotermik' ? <span className="chip hot">🔥 {t('fxExo')}</span> : fx.heat === 'endotermik' ? <span className="chip cold">❄ {t('fxEndo')}</span> : null}
          <span className={`chip ${active ? 'run' : 'done'}`}>{active ? `⏳ ${t('fxOngoing')}` : `✓ ${t('fxDone')}`}</span>
        </div>
        <p className="eq co-eq" data-testid="callout-eq">{r.ionicEquation ? prettyIonic(r.ionicEquation) : molecularEquation(r, catalog.substances)}</p>
        <p className="co-obs small">{x.observation}</p>
        <p className="co-safety small">⚠ {x.safety}</p>
        <button className="btn small" onClick={() => setMicro(r.id)} data-testid="micro-open">🔬 {t('fxMicro')}</button>
      </div>
      {microEl}
    </>
  );
}
