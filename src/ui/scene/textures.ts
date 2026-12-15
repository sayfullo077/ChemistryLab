/**
 * Protsedural teksturalar (canvas). Tashqi rasm fayllari yo'q — bundle kichik, oflayn ishlaydi,
 * litsenziya muammosi yo'q.
 */
import * as THREE from 'three';

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function tex(c: HTMLCanvasElement, repeat?: [number, number], color = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

/** Deterministik tasodifiy sonlar (har safar bir xil tekstura) */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function speckle(g: CanvasRenderingContext2D, w: number, h: number, n: number, colors: string[], maxR: number, seed: number) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[Math.floor(r() * colors.length)]!;
    g.globalAlpha = 0.25 + r() * 0.5;
    g.beginPath();
    g.arc(r() * w, r() * h, 0.4 + r() * maxR, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
}

const cache = new Map<string, THREE.Texture>();
function cached<T extends THREE.Texture>(key: string, make: () => T): T {
  let t = cache.get(key) as T | undefined;
  if (!t) { t = make(); cache.set(key, t); }
  return t;
}

/** Laboratoriya poli: kimyoviy chidamli vinil plitka (60×60 sm), mayda donador naqsh */
export function floorTexture(): THREE.CanvasTexture {
  return cached('floor', () => {
    const [c, g] = canvas(512, 512);
    const tiles = 2;
    const s = 512 / tiles;
    const r = rng(7);
    for (let y = 0; y < tiles; y++) for (let x = 0; x < tiles; x++) {
      const v = 214 + Math.floor(r() * 8);
      g.fillStyle = `rgb(${v - 4},${v},${v + 4})`;
      g.fillRect(x * s, y * s, s, s);
    }
    speckle(g, 512, 512, 2600, ['#8a9299', '#b8c0c7', '#f4f6f8', '#6d757c'], 1.4, 11);
    g.strokeStyle = 'rgba(90,100,110,0.55)';
    g.lineWidth = 2;
    for (let i = 0; i <= tiles; i++) {
      g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, 512); g.stroke();
      g.beginPath(); g.moveTo(0, i * s); g.lineTo(512, i * s); g.stroke();
    }
    return tex(c, [7.5, 6]);
  });
}

/** Devor kafeli (15×15 sm, oq, kulrang choklar) */
export function wallTileTexture(): THREE.CanvasTexture {
  return cached('walltile', () => {
    const [c, g] = canvas(256, 256);
    const n = 4;
    const s = 256 / n;
    const r = rng(3);
    g.fillStyle = '#b9c1c8';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = 238 + Math.floor(r() * 10);
      const grad = g.createLinearGradient(x * s, y * s, x * s + s, y * s + s);
      grad.addColorStop(0, `rgb(${v},${v + 2},${v + 4})`);
      grad.addColorStop(1, `rgb(${v - 8},${v - 6},${v - 4})`);
      g.fillStyle = grad;
      g.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
    }
    return tex(c, [16, 2]);
  });
}

/** Bo'yalgan devor — juda yengil notekislik */
export function paintTexture(): THREE.CanvasTexture {
  return cached('paint', () => {
    const [c, g] = canvas(256, 256);
    g.fillStyle = '#eef1f3';
    g.fillRect(0, 0, 256, 256);
    speckle(g, 256, 256, 1500, ['#e2e6ea', '#f8fafb'], 1.8, 5);
    return tex(c, [8, 4]);
  });
}

/** Epoksid smola stol usti (qora-grafit, mayda donador) */
export function epoxyTexture(): THREE.CanvasTexture {
  return cached('epoxy', () => {
    const [c, g] = canvas(512, 512);
    g.fillStyle = '#23272c';
    g.fillRect(0, 0, 512, 512);
    speckle(g, 512, 512, 3500, ['#2d3238', '#1b1e22', '#343a41'], 1.6, 21);
    return tex(c, [3, 1.2]);
  });
}

/** Sim to'r (asbest o'rniga keramik markazli to'r) */
export function gauzeTexture(): THREE.CanvasTexture {
  return cached('gauze', () => {
    const [c, g] = canvas(256, 256);
    g.clearRect(0, 0, 256, 256);
    g.strokeStyle = '#6b7178';
    g.lineWidth = 2;
    for (let i = 0; i <= 256; i += 10) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
    }
    g.fillStyle = '#e9e4da';
    g.beginPath(); g.arc(128, 128, 62, 0, Math.PI * 2); g.fill();
    speckle(g, 256, 256, 300, ['#d8d1c4'], 1.2, 9);
    return tex(c);
  });
}

/** Osmon (deraza tashqarisi) */
export function skyTexture(): THREE.CanvasTexture {
  return cached('sky', () => {
    const [c, g] = canvas(256, 256);
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#8fc3ee');
    grad.addColorStop(0.7, '#d7ebf8');
    grad.addColorStop(1, '#a9c3a0');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const r = rng(42);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 9; i++) {
      const x = r() * 256;
      const y = 30 + r() * 90;
      for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + k * 12, y + Math.sin(k) * 5, 12 + r() * 10, 0, Math.PI * 2); g.fill(); }
    }
    // uzoqdagi daraxtlar
    g.fillStyle = '#6f9668';
    for (let x = 0; x < 256; x += 14) { g.beginPath(); g.arc(x, 222 + r() * 8, 14 + r() * 8, 0, Math.PI * 2); g.fill(); }
    return tex(c);
  });
}

/** Hajm shkalasi (stakan va o'lchov idishlari uchun, shaffof fon) */
export function graduationTexture(maxMl: number, stepMl: number): THREE.CanvasTexture {
  return cached(`grad-${maxMl}-${stepMl}`, () => {
    const [c, g] = canvas(256, 512);
    g.clearRect(0, 0, 256, 512);
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#ffffff';
    g.font = 'bold 30px system-ui, sans-serif';
    // shkala geometriyaga mos: 0 ml = pastki chet, maxMl = balandlikning 97 % i
    const top = 512 * 0.03;
    const bottom = 512;
    for (let v = stepMl; v <= maxMl + 1e-9; v += stepMl) {
      const y = bottom - (v / maxMl) * (bottom - top);
      const major = Math.abs(v % (stepMl * 2)) < 1e-6;
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(20, y); g.lineTo(major ? 90 : 60, y); g.stroke();
      if (major) g.fillText(String(v), 100, y + 10);
    }
    g.font = 'bold 26px system-ui, sans-serif';
    g.fillText('ml', 160, 470);
    return tex(c);
  });
}

const HAZARD_RED = '#d62828';

/** Matnni berilgan kenglikka sig'diradi (shrift o'lchamini kichraytirib) */
function fitFont(g: CanvasRenderingContext2D, text: string, weight: string, size: number, maxW: number) {
  let px = size;
  g.font = `${weight} ${px}px system-ui, sans-serif`;
  while (px > 20 && g.measureText(text).width > maxW) {
    px -= 4;
    g.font = `${weight} ${px}px system-ui, sans-serif`;
  }
}

/** Reaktiv shishasi yorlig'i: rangli chiziq, yirik formula, konsentratsiya, GHS belgisi */
export function labelTexture(formula: string, _name: string, conc: string, hazard: boolean, band: string): THREE.CanvasTexture {
  return cached(`label|${formula}|${conc}|${hazard}|${band}`, () => {
    const [c, g] = canvas(1024, 512);
    g.fillStyle = '#fdfcf8';
    g.fillRect(0, 0, 1024, 512);
    g.fillStyle = band;
    g.fillRect(0, 0, 1024, 70);
    g.fillRect(0, 470, 1024, 42);
    g.textAlign = 'center';
    g.fillStyle = '#0b1220';
    fitFont(g, formula, '800', 220, hazard ? 760 : 920);
    g.fillText(formula, hazard ? 430 : 512, 300);
    g.fillStyle = '#1f2937';
    fitFont(g, conc, '700', 84, 900);
    g.fillText(conc, hazard ? 430 : 512, 425);
    if (hazard) {
      g.save();
      g.translate(900, 270);
      g.rotate(Math.PI / 4);
      g.fillStyle = '#ffffff';
      g.strokeStyle = HAZARD_RED;
      g.lineWidth = 16;
      g.fillRect(-62, -62, 124, 124);
      g.strokeRect(-62, -62, 124, 124);
      g.restore();
      g.fillStyle = '#111827';
      g.font = '900 110px system-ui, sans-serif';
      g.fillText('!', 900, 308);
    }
    return tex(c);
  });
}

/** Javon chetidagi nom plashkasi (uzoqdan ham o'qiladi) */
export function tagTexture(formula: string, sub: string, band: string): THREE.CanvasTexture {
  return cached(`tag|${formula}|${sub}|${band}`, () => {
    const [c, g] = canvas(512, 160);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.roundRect(0, 0, 512, 160, 22);
    g.fill();
    g.fillStyle = band;
    g.beginPath();
    g.roundRect(0, 0, 26, 160, [22, 0, 0, 22]);
    g.fill();
    g.fillStyle = '#0b1220';
    g.textBaseline = 'middle';
    fitFont(g, formula, '800', 92, 300);
    g.fillText(formula, 50, 84);
    g.fillStyle = '#475569';
    g.textAlign = 'right';
    fitFont(g, sub, '700', 50, 150);
    g.fillText(sub, 492, 86);
    return tex(c);
  });
}

export function safetyPosterTexture(): THREE.CanvasTexture {
  return cached('poster-safety', () => {
    const [c, g] = canvas(512, 700);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 512, 700);
    g.fillStyle = '#0f5132';
    g.fillRect(0, 0, 512, 90);
    g.fillStyle = '#fff';
    g.font = 'bold 38px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('XAVFSIZLIK QOIDALARI', 256, 60);
    g.textAlign = 'left';
    g.fillStyle = '#111';
    g.font = '26px system-ui, sans-serif';
    const rules = [
      '1. Himoya ko‘zoynagi va xalat kiying.',
      '2. Moddalarni tatib ko‘rmang.',
      '3. Hidni qo‘l bilan yelpib hidlang.',
      '4. Kislotani suvga quying.',
      '5. Probirka og‘zini odamga qaratmang.',
      '6. Spirt lampasini qopqoq bilan',
      '    o‘chiring.',
      '7. Chiqindini maxsus idishga to‘king.',
      '8. Ishdan so‘ng qo‘lni yuving.',
    ];
    rules.forEach((r, i) => g.fillText(r, 26, 150 + i * 56));
    return tex(c);
  });
}

/** Davriy jadvalning 1–4 davrlari (haqiqiy joylashuv) */
export function periodicTableTexture(): THREE.CanvasTexture {
  return cached('poster-pt', () => {
    const rows: (string | null)[][] = [
      ['H', ...Array<null>(16).fill(null), 'He'],
      ['Li', 'Be', ...Array<null>(10).fill(null), 'B', 'C', 'N', 'O', 'F', 'Ne'],
      ['Na', 'Mg', ...Array<null>(10).fill(null), 'Al', 'Si', 'P', 'S', 'Cl', 'Ar'],
      ['K', 'Ca', 'Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn', 'Ga', 'Ge', 'As', 'Se', 'Br', 'Kr'],
    ];
    const alkali = new Set(['Li', 'Na', 'K']);
    const alkEarth = new Set(['Be', 'Mg', 'Ca']);
    const trans = new Set(['Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn']);
    const post = new Set(['Al', 'Ga']);
    const metalloid = new Set(['B', 'Si', 'Ge', 'As']);
    const halogen = new Set(['F', 'Cl', 'Br']);
    const noble = new Set(['He', 'Ne', 'Ar', 'Kr']);
    const color = (s: string) => alkali.has(s) ? '#fca5a5' : alkEarth.has(s) ? '#fdba74' : trans.has(s) ? '#fde68a' : post.has(s) ? '#a7f3d0' : metalloid.has(s) ? '#99f6e4' : halogen.has(s) ? '#a5b4fc' : noble.has(s) ? '#d8b4fe' : '#bae6fd';
    const [c, g] = canvas(1024, 420);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 1024, 420);
    g.fillStyle = '#0b3954';
    g.font = 'bold 34px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('Kimyoviy elementlar davriy jadvali', 512, 44);
    const cw = 54;
    const ch = 80;
    const x0 = (1024 - cw * 18) / 2;
    let z = 0;
    rows.forEach((row, ri) => row.forEach((sym, ci) => {
      if (!sym) return;
      z++;
      const x = x0 + ci * cw;
      const y = 66 + ri * ch;
      g.fillStyle = color(sym);
      g.fillRect(x + 2, y + 2, cw - 4, ch - 4);
      g.fillStyle = '#111827';
      g.font = 'bold 24px system-ui, sans-serif';
      g.fillText(sym, x + cw / 2, y + ch / 2 + 12);
    }));
    // atom raqamlari tartib bo'yicha
    z = 0;
    g.font = '13px system-ui, sans-serif';
    rows.forEach((row, ri) => row.forEach((sym, ci) => {
      if (!sym) return;
      z++;
      g.fillStyle = '#374151';
      g.fillText(String(z), x0 + ci * cw + cw / 2, 66 + ri * ch + 20);
    }));
    return tex(c);
  });
}

/** Xavfsizlik belgisi (yashil fon, oq matn) — ko'z yuvish joyi, o't o'chirgich va h.k. */
export function signTexture(title: string, bg: string, icon: string): THREE.CanvasTexture {
  return cached(`sign|${title}|${bg}`, () => {
    const [c, g] = canvas(256, 256);
    g.fillStyle = bg;
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.font = '120px system-ui, sans-serif';
    g.fillText(icon, 128, 150);
    g.font = 'bold 26px system-ui, sans-serif';
    g.fillText(title, 128, 222);
    return tex(c);
  });
}

/** Yumshoq kontakt soya (radial gradient) — real soyalardan ancha arzon */
export function blobShadowTexture(): THREE.CanvasTexture {
  return cached('blob', () => {
    const [c, g] = canvas(128, 128);
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(0,0,0,0.85)');
    grad.addColorStop(0.45, 'rgba(0,0,0,0.45)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    return t;
  });
}
