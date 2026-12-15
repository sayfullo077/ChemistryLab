import * as THREE from 'three';
import type { VesselKind } from '../../application/layout';
import { VESSEL_SPECS } from '../../application/layout';

export type Profile = readonly (readonly [number, number])[]; // [radius, y]

function roundBottomTube(r: number, h: number): Profile {
  const pts: [number, number][] = [[0, 0]];
  for (let i = 1; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push([Math.sin(a) * r, r - Math.cos(a) * r]);
  }
  pts.push([r, h]);
  return pts;
}

export const PROFILES: Record<VesselKind, Profile> = {
  testTube: roundBottomTube(0.014, 0.16),
  flask: [[0, 0], [0.047, 0], [0.05, 0.008], [0.05, 0.02], [0.018, 0.105], [0.016, 0.115], [0.016, 0.15], [0.019, 0.155]],
  beaker: [[0, 0], [0.042, 0], [0.044, 0.004], [0.044, 0.1], [0.048, 0.104]],
};

export const VESSEL_HEIGHT: Record<VesselKind, number> = { testTube: 0.16, flask: 0.155, beaker: 0.104 };

/** Profil bo'yicha radius(y) */
function radiusAt(p: Profile, y: number): number {
  for (let i = 1; i < p.length; i++) {
    const [r0, y0] = p[i - 1]!;
    const [r1, y1] = p[i]!;
    if (y >= y0 && y <= y1) return y1 === y0 ? Math.max(r0, r1) : r0 + ((y - y0) / (y1 - y0)) * (r1 - r0);
  }
  return p[p.length - 1]![0];
}

const fillCache = new Map<VesselKind, Float32Array>();
/** Haqiqiy shaklga mos: hajm ulushi -> suyuqlik balandligi (aylanish jismi hajmi bo'yicha) */
export function fillHeight(kind: VesselKind, volumeMl: number): number {
  const N = 120;
  let table = fillCache.get(kind);
  const H = VESSEL_HEIGHT[kind] * 0.97;
  if (!table) {
    table = new Float32Array(N + 1);
    let acc = 0;
    for (let i = 1; i <= N; i++) {
      const y = (i - 0.5) * (H / N);
      const r = radiusAt(PROFILES[kind], y);
      acc += Math.PI * r * r * (H / N);
      table[i] = acc;
    }
    fillCache.set(kind, table);
  }
  const frac = Math.max(0, Math.min(1, volumeMl / VESSEL_SPECS[kind].capacityMl));
  const target = frac * table[N]!;
  for (let i = 1; i <= N; i++) if (table[i]! >= target) return (i / N) * H;
  return H;
}

export function glassGeometry(kind: VesselKind): THREE.LatheGeometry {
  return new THREE.LatheGeometry(PROFILES[kind].map(([r, y]) => new THREE.Vector2(r, y)), 36);
}

export function liquidGeometry(kind: VesselKind, h: number): THREE.LatheGeometry | null {
  if (h <= 0.0005) return null;
  const p = PROFILES[kind];
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0.0015)];
  for (const [r, y] of p) {
    if (y >= h) break;
    if (r > 0) pts.push(new THREE.Vector2(r * 0.9, Math.max(y, 0.0015)));
  }
  pts.push(new THREE.Vector2(radiusAt(p, h) * 0.9, h));
  pts.push(new THREE.Vector2(0, h));
  return new THREE.LatheGeometry(pts, 28);
}

/** Og'iz radiusi (labcha halqasi uchun) */
export function mouthRadius(kind: VesselKind): number {
  const p = PROFILES[kind];
  return p[p.length - 1]![0];
}

export function innerRadius(kind: VesselKind, y: number): number {
  return radiusAt(PROFILES[kind], y) * 0.85;
}
