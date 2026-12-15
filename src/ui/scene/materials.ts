import * as THREE from 'three';
import { epoxyTexture, floorTexture, paintTexture, wallTileTexture } from './textures';

/** Umumiy materiallar — bir marta yaratiladi (xotira va GPU uchun tejamli). */
let cache: ReturnType<typeof make> | null = null;

function make() {
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#e8f3f6', transparent: true, opacity: 0.13, roughness: 0.02, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.01, envMapIntensity: 2.0, side: THREE.DoubleSide, depthWrite: false, ior: 1.5, specularIntensity: 1,
  });
  const glassRim = new THREE.MeshPhysicalMaterial({ color: '#b9cbd2', transparent: true, opacity: 0.9, roughness: 0.04, clearcoat: 1, envMapIntensity: 1.8 });
  const amberGlass = new THREE.MeshPhysicalMaterial({ color: '#7a3d0c', transparent: true, opacity: 0.82, roughness: 0.06, clearcoat: 1, envMapIntensity: 1.4 });
  const steel = new THREE.MeshStandardMaterial({ color: '#c9ced3', metalness: 1, roughness: 0.28 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: '#50565c', metalness: 0.9, roughness: 0.45 });
  const castIron = new THREE.MeshStandardMaterial({ color: '#2e3236', metalness: 0.6, roughness: 0.6 });
  const whiteLaminate = new THREE.MeshStandardMaterial({ color: '#f1f2f0', roughness: 0.55 });
  const greyLaminate = new THREE.MeshStandardMaterial({ color: '#c9cdd1', roughness: 0.6 });
  const epoxy = new THREE.MeshStandardMaterial({ map: epoxyTexture(), roughness: 0.32, metalness: 0.05 });
  const floor = new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.55 });
  const wallTile = new THREE.MeshStandardMaterial({ map: wallTileTexture(), roughness: 0.25 });
  const paint = new THREE.MeshStandardMaterial({ map: paintTexture(), roughness: 0.9 });
  const ceiling = new THREE.MeshStandardMaterial({ color: '#f5f6f7', roughness: 0.95 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#1c1f22', roughness: 0.85 });
  const plasticWhite = new THREE.MeshStandardMaterial({ color: '#f7f7f4', roughness: 0.4 });
  const plasticBlue = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.4 });
  const ledPanel = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 1.6, toneMapped: false });
  return { glass, glassRim, amberGlass, steel, darkSteel, castIron, whiteLaminate, greyLaminate, epoxy, floor, wallTile, paint, ceiling, rubber, plasticWhite, plasticBlue, ledPanel };
}

export function mats() {
  if (!cache) cache = make();
  return cache;
}
