import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useLab } from '../../application/store';

/** Kamera boshqaruvi (aylantirish, yaqinlashtirish) — chegaralangan, sensorli ekranga mos. */
export function Controls() {
  const { camera, gl, set } = useThree();
  const ref = useRef<OrbitControls | null>(null);
  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.enablePan = false;
    c.minDistance = 0.25;
    c.maxDistance = 4.2;
    c.minPolarAngle = 0.3;
    c.maxPolarAngle = 1.5;
    c.rotateSpeed = 0.6;
    c.zoomSpeed = 0.8;
    c.enableDamping = true;
    c.dampingFactor = 0.12;
    c.target.set(0.0, 0.9, -0.02);
    c.update();
    ref.current = c;
    set({ controls: c });
    return () => {
      c.dispose();
      set({ controls: null });
    };
  }, [camera, gl, set]);
  useFrame(() => ref.current?.update());
  return null;
}

/** Past quvvatli qurilmalarda FPS tushsa, piksel zichligini avtomatik kamaytiradi. */
export function AdaptiveQuality() {
  const setDpr = useThree((s) => s.setDpr);
  const quality = useLab((s) => s.quality);
  // Retina/4K ekranlarda tiniq tasvir: 2 gacha; "Yuqori" rejimda 1 dan pastga tushmaydi
  const max = Math.min(2, Math.max(1, window.devicePixelRatio));
  const min = quality === 'high' ? 1 : 0.75;
  const acc = useRef({ frames: 0, time: 0, level: quality === 'high' ? max : Math.min(1.25, max) });
  useEffect(() => {
    acc.current.level = quality === 'high' ? max : Math.min(1.25, max);
    setDpr(acc.current.level);
  }, [quality, max, setDpr]);
  useFrame((_, dt) => {
    const a = acc.current;
    a.frames++;
    a.time += dt;
    if (a.time < 2) return;
    const fps = a.frames / a.time;
    a.frames = 0;
    a.time = 0;
    if (fps < 40 && a.level > min) {
      a.level = Math.max(min, a.level - 0.25);
      setDpr(a.level);
    } else if (fps > 57 && a.level < max) {
      a.level = Math.min(max, a.level + 0.25);
      setDpr(a.level);
    }
  });
  return null;
}
