/**
 * Ustoz doskasi: to'liq ekranli chizish maydoni (ruchka, marker, o'chirg'ich, formula matni).
 * Chizish yuqori aniqlikda: ekran piksel zichligi (devicePixelRatio), koalessensiyalangan
 * pointer hodisalari va silliq egri chiziqlar. Yozuvlar doska yopilganda ham saqlanib qoladi.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { useLab } from '../../application/store';
import { useI18n } from '../i18n';
import type { StrKey } from '../i18n/strings';

type Tool = 'pen' | 'marker' | 'eraser' | 'text';
type Bg = 'white' | 'chalk' | 'grid';
interface Pt { x: number; y: number; p: number }
type Op =
  | { kind: 'stroke'; tool: 'pen' | 'marker' | 'eraser'; color: string; size: number; pts: Pt[] }
  | { kind: 'text'; x: number; y: number; text: string; color: string; size: number }
  | { kind: 'clear' };

const COLORS: Record<Bg, string[]> = {
  white: ['#0f172a', '#1d4ed8', '#dc2626', '#15803d', '#7c3aed'],
  grid: ['#0f172a', '#1d4ed8', '#dc2626', '#15803d', '#7c3aed'],
  chalk: ['#f8fafc', '#fde047', '#7dd3fc', '#fca5a5', '#86efac'],
};
const SIZES = [2, 4, 8];
const MAX_OPS = 2000;

// Doska yopilsa ham yozuvlar saqlanadi (sessiya davomida)
const memory: { ops: Op[]; redo: Op[]; bg: Bg } = { ops: [], redo: [], bg: 'white' };

const SUB: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' };
/** "2H2 + O2 -> 2H2O" -> "2H₂ + O₂ → 2H₂O" (koeffitsiyentlar o'zgarmaydi) */
export function chemText(s: string): string {
  return s
    .replace(/<->|<=>/g, '⇄')
    .replace(/->|=>/g, '→')
    .replace(/([A-Za-z)\]])(\d+)/g, (_, a: string, d: string) => a + [...d].map((c) => SUB[c] ?? c).join(''));
}

function drawStroke(g: CanvasRenderingContext2D, op: Extract<Op, { kind: 'stroke' }>, bg: Bg) {
  const pts = op.pts;
  if (!pts.length) return;
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (op.tool === 'eraser') {
    g.globalCompositeOperation = 'destination-out';
    g.strokeStyle = '#000';
  } else {
    g.strokeStyle = op.color;
    if (op.tool === 'marker') g.globalAlpha = bg === 'chalk' ? 0.5 : 0.35;
  }
  const w = (p: number) => (op.tool === 'pen' ? op.size * (0.6 + p * 0.8) : op.size);
  if (pts.length === 1) {
    const p = pts[0]!;
    g.fillStyle = op.tool === 'eraser' ? '#000' : op.color;
    g.beginPath(); g.arc(p.x, p.y, w(p.p) / 2, 0, Math.PI * 2); g.fill();
    g.restore();
    return;
  }
  // silliq egri: nuqtalar orasidagi o'rtalar orqali kvadratik Bezier
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1]!;
    const b = pts[k]!;
    const prev = pts[k - 2] ?? a;
    g.lineWidth = w(b.p);
    g.beginPath();
    g.moveTo((prev.x + a.x) / 2, (prev.y + a.y) / 2);
    g.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
    g.stroke();
  }
  g.restore();
}

function drawText(g: CanvasRenderingContext2D, op: Extract<Op, { kind: 'text' }>) {
  g.save();
  g.fillStyle = op.color;
  g.textBaseline = 'middle';
  g.font = `600 ${op.size}px "Cambria Math", "STIX Two Math", "Times New Roman", serif`;
  g.fillText(op.text, op.x, op.y);
  g.restore();
}

export default function Whiteboard() {
  const i = useI18n();
  const { t } = i;
  const setOpen = useLab((s) => s.setBoardOpen);
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef<Extract<Op, { kind: 'stroke' }> | null>(null);
  const [tool, setTool] = useState<Tool>('pen');
  const [bg, setBg] = useState<Bg>(memory.bg);
  const [color, setColor] = useState(COLORS[memory.bg][0]!);
  const [size, setSize] = useState(4);
  const [, force] = useState(0);
  const [textAt, setTextAt] = useState<{ x: number; y: number } | null>(null);
  const [textVal, setTextVal] = useState('');
  const textInput = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (textAt) textInput.current?.focus();
  }, [textAt]);

  const redraw = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const g = c.getContext('2d')!;
    const dpr = c.width / c.clientWidth || 1;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // "Tozalash" amali ham tarixda — ortga qaytarish mumkin
    let start = 0;
    for (let k = memory.ops.length - 1; k >= 0; k--) if (memory.ops[k]!.kind === 'clear') { start = k + 1; break; }
    for (const op of memory.ops.slice(start)) {
      if (op.kind === 'stroke') drawStroke(g, op, memory.bg);
      else if (op.kind === 'text') drawText(g, op);
    }
    if (live.current) drawStroke(g, live.current, memory.bg);
  }, []);

  // o'lcham va piksel zichligi
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const fit = () => {
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      c.width = Math.round(c.clientWidth * dpr);
      c.height = Math.round(c.clientHeight * dpr);
      redraw();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    return () => ro.disconnect();
  }, [redraw]);

  // to'liq ekran (brauzer ruxsat bersa) va Esc bilan yopish
  useEffect(() => {
    const el = wrap.current;
    if (el?.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => { /* ruxsat berilmasa oyna ichida to'liq ekran */ });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) setOpen(false);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redoOp(); else undoOp(); }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pushOp = (op: Op) => {
    memory.ops.push(op);
    if (memory.ops.length > MAX_OPS) memory.ops.splice(0, memory.ops.length - MAX_OPS);
    memory.redo = [];
    force((n) => n + 1);
  };
  const undoOp = () => { const op = memory.ops.pop(); if (op) memory.redo.push(op); redraw(); force((n) => n + 1); };
  const redoOp = () => { const op = memory.redo.pop(); if (op) memory.ops.push(op); redraw(); force((n) => n + 1); };
  const clearAll = () => { if (memory.ops.length && memory.ops[memory.ops.length - 1]!.kind !== 'clear') { pushOp({ kind: 'clear' }); redraw(); } };

  const pos = (e: { clientX: number; clientY: number; pressure: number; pointerType: string }): Pt => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, p: e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5 };
  };

  const onDown = (e: RPointerEvent<HTMLCanvasElement>) => {
    if (tool === 'text') {
      e.preventDefault(); // fokus doskaga o'tib ketmasin — kiritish maydoni darhol yozishga tayyor
      const p = pos(e.nativeEvent);
      setTextAt({ x: p.x, y: p.y });
      setTextVal('');
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const strokeSize = tool === 'eraser' ? size * 6 : tool === 'marker' ? size * 4 : size;
    live.current = { kind: 'stroke', tool, color, size: strokeSize, pts: [pos(e.nativeEvent)] };
    redraw();
  };
  const onMove = (e: RPointerEvent<HTMLCanvasElement>) => {
    const s = live.current;
    if (!s) return;
    const evs = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent];
    for (const ev of evs.length ? evs : [e.nativeEvent]) s.pts.push(pos(ev));
    redraw();
  };
  const onUp = () => {
    const s = live.current;
    if (!s) return;
    live.current = null;
    pushOp(s);
    redraw();
  };

  const placeText = () => {
    if (textAt && textVal.trim()) {
      pushOp({ kind: 'text', x: textAt.x, y: textAt.y, text: chemText(textVal.trim().slice(0, 120)), color, size: 18 + size * 5 });
      redraw();
    }
    setTextAt(null);
    setTextVal('');
  };

  const changeBg = (b: Bg) => {
    memory.bg = b;
    setBg(b);
    if (!COLORS[b].includes(color)) setColor(COLORS[b][0]!);
    redraw();
  };

  const tools: [Tool, StrKey, string][] = [['pen', 'bPen', '✒️'], ['marker', 'bMarker', '🖍'], ['eraser', 'bEraser', '🧽'], ['text', 'bText', 'H₂O']];
  /** Doskani fon bilan birga PNG rasm sifatida saqlash (dars materiali uchun). */
  const savePng = () => {
    const c = canvas.current;
    if (!c) return;
    const out = document.createElement('canvas');
    out.width = c.width;
    out.height = c.height;
    const g = out.getContext('2d')!;
    g.fillStyle = bg === 'chalk' ? '#183f2e' : '#ffffff';
    g.fillRect(0, 0, out.width, out.height);
    if (bg === 'grid') {
      const step = 32 * (c.width / c.clientWidth || 1);
      g.strokeStyle = '#e2e8f0';
      g.lineWidth = 1;
      g.beginPath();
      for (let x = 0; x < out.width; x += step) { g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, out.height); }
      for (let y = 0; y < out.height; y += step) { g.moveTo(0, y + 0.5); g.lineTo(out.width, y + 0.5); }
      g.stroke();
    }
    g.drawImage(c, 0, 0);
    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = `kimyolab-doska-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const canUndo = memory.ops.length > 0;
  const canRedo = memory.redo.length > 0;

  return (
    <div className={`board bg-${bg}`} ref={wrap} role="dialog" aria-label={t('boardTitle')} data-testid="board">
      <canvas
        ref={canvas}
        className={`board-canvas tool-${tool}`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        data-testid="board-canvas"
      />
      {textAt && (
        <form className="board-text" style={{ left: textAt.x, top: textAt.y }} onSubmit={(e) => { e.preventDefault(); placeText(); }}>
          <input ref={textInput} value={textVal} maxLength={120} placeholder={t('bTextPlaceholder')} onChange={(e) => setTextVal(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setTextAt(null); }} />
          <span className="preview" style={{ color }}>{chemText(textVal)}</span>
          <button type="submit" className="cta">{t('bAdd')}</button>
        </form>
      )}
      <div className="board-bar" role="toolbar" aria-label={t('boardTitle')}>
        <div className="grp">
          {tools.map(([id, key, ic]) => (
            <button key={id} className={tool === id ? 'on' : ''} onClick={() => setTool(id)} title={t(key)} aria-pressed={tool === id} data-testid={`tool-${id}`}>
              <span className="ic">{ic}</span><span className="lbl">{t(key)}</span>
            </button>
          ))}
        </div>
        <div className="grp" role="group" aria-label={t('bColor')}>
          {COLORS[bg].map((c) => (
            <button key={c} className={`swatch-btn ${color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => { setColor(c); if (tool === 'eraser') setTool('pen'); }} aria-label={c} aria-pressed={color === c} />
          ))}
        </div>
        <div className="grp" role="group" aria-label={t('bSize')}>
          {SIZES.map((s) => (
            <button key={s} className={`size-btn ${size === s ? 'on' : ''}`} onClick={() => setSize(s)} aria-label={`${t('bSize')} ${s}`} aria-pressed={size === s}>
              <i style={{ width: s + 4, height: s + 4 }} />
            </button>
          ))}
        </div>
        <div className="grp">
          <button onClick={undoOp} disabled={!canUndo} title={t('bUndo')}>↶</button>
          <button onClick={redoOp} disabled={!canRedo} title={t('bRedo')}>↷</button>
          <button onClick={clearAll} title={t('bClear')} data-testid="board-clear">🗑 <span className="lbl">{t('bClear')}</span></button>
          <button onClick={savePng} title={t('savePngTitle')} data-testid="board-png">{t('savePng')}</button>
        </div>
        <div className="grp">
          {(['white', 'chalk', 'grid'] as Bg[]).map((b) => (
            <button key={b} className={`bg-btn bgb-${b} ${bg === b ? 'on' : ''}`} onClick={() => changeBg(b)} title={t(b === 'white' ? 'bWhite' : b === 'chalk' ? 'bChalk' : 'bGrid')} aria-pressed={bg === b} />
          ))}
        </div>
        <button className="board-close" onClick={() => setOpen(false)} data-testid="board-close">✕ {t('close')}</button>
      </div>
      {tool === 'text' && !textAt && <p className="board-hint">{t('bHint')}</p>}
    </div>
  );
}
