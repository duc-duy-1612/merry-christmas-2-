import * as THREE from "three";

export const TAU = Math.PI * 2;
export const BASE_Y = 0.55;
export const TREE_H = 5.0;
export const HT = Math.tan((23 * Math.PI) / 180);

/** Mulberry32 deterministic PRNG when seed is provided, else Math.random */
export function createRng(seed?: number): () => number {
  if (seed === undefined || Number.isNaN(seed)) {
    return () => Math.random();
  }
  let a = seed | 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randRange(rng: () => number, a: number, b: number): number {
  return a + rng() * (b - a);
}

export function clamp(x: number, a: number, b: number): number {
  return Math.min(b, Math.max(a, x));
}

export function sstep(a: number, b: number, x: number): number {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeBack(x: number): number {
  const t = clamp(x, 0, 1);
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
}

export function profileR(y: number): number {
  return 2.1 * Math.pow(1 - clamp((y - BASE_Y) / TREE_H, 0, 1), 1.0) + 0.05;
}

export interface FrondMeta {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  sx: number;
  sz: number;
  s: number;
  u0: number;
}

export function tipOf(f: FrondMeta): THREE.Vector3 {
  const dx = -Math.cos(f.pitch) * Math.sin(f.yaw);
  const dz = -Math.cos(f.pitch) * Math.cos(f.yaw);
  const dy = Math.sin(f.pitch);
  const l = f.sz;
  return new THREE.Vector3(f.x + dx * l, f.y + dy * l - 0.3, f.z + dz * l);
}
