import * as THREE from "three";
import { WeatherMix, WeatherMode } from "../types/scene";
import { clamp, randRange, sstep, TAU } from "./math";
import { createFlakeTexture, createRainbowTexture, createRayTexture } from "./textures";

export const SN = 9000;
export const CN = 900;
export const RN = 2400;
const RIP = 48;

const WEATHER_TABLE: Array<[WeatherMix, number]> = [
  [{ snow: 1, rain: 0, sun: 0 }, 0.4],
  [{ snow: 0.15, rain: 1, sun: 0 }, 0.22],
  [{ snow: 0, rain: 0, sun: 1 }, 0.2],
  [{ snow: 0, rain: 0.6, sun: 1 }, 0.18],
];

const MANUAL_WEATHER: Record<Exclude<WeatherMode, "auto">, WeatherMix> = {
  snow: { snow: 1, rain: 0, sun: 0 },
  sun: { snow: 0, rain: 0, sun: 1 },
  rainbow: { snow: 0, rain: 0.6, sun: 1 },
  rain: { snow: 0.15, rain: 1, sun: 0 },
};

interface Ripple {
  x: number;
  z: number;
  a: number;
}

export interface WeatherResult {
  snow: number;
  rain: number;
  sun: number;
  gust: number;
  label: string;
}

export interface WeatherBundle {
  reseed: (spx: number, snowN: number, crN: number, rainN: number) => void;
  setMode: (mode: WeatherMode, snap?: boolean) => void;
  reset: () => void;
  update: (t: number, dt: number, reducedMotion: boolean) => WeatherResult;
  getMix: () => WeatherMix;
}

export function createWeatherSystem(
  world: THREE.Group,
  glowTexture: THREE.CanvasTexture,
  rng: () => number
): WeatherBundle {
  const U = (a: number, b: number) => randRange(rng, a, b);

  let spx = 9;
  let snowN = 5200;
  let crN = 420;
  let rainN = 3600;

  // Soft snow particles
  const snowPos = new Float32Array(SN * 3);
  const snowV = new Float32Array(SN);
  const snowP = new Float32Array(SN);
  for (let i = 0; i < SN; i++) {
    snowPos[i * 3] = U(-spx, spx);
    snowPos[i * 3 + 1] = U(0, 15);
    snowPos[i * 3 + 2] = U(-9, 9);
    snowV[i] = U(0.5, 1.5);
    snowP[i] = U(0, TAU);
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
  const snowPts = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      map: createFlakeTexture(false),
      size: 0.17,
      transparent: true,
      depthWrite: false,
      opacity: 0.95,
      color: 0xffffff,
    })
  );
  snowPts.frustumCulled = false;
  world.add(snowPts);

  // 6-pointed crystal snowflakes
  const crPos = new Float32Array(CN * 3);
  const crV = new Float32Array(CN);
  const crP = new Float32Array(CN);
  for (let i = 0; i < CN; i++) {
    crPos[i * 3] = U(-spx, spx);
    crPos[i * 3 + 1] = U(0, 15);
    crPos[i * 3 + 2] = U(-8, 8);
    crV[i] = U(0.4, 1);
    crP[i] = U(0, TAU);
  }
  const crGeo = new THREE.BufferGeometry();
  crGeo.setAttribute("position", new THREE.BufferAttribute(crPos, 3));
  const crPts = new THREE.Points(
    crGeo,
    new THREE.PointsMaterial({
      map: createFlakeTexture(true),
      size: 0.42,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    })
  );
  crPts.frustumCulled = false;
  world.add(crPts);

  // Slanted rain streaks
  const rainPos = new Float32Array(RN * 6);
  const rainV = new Float32Array(RN);
  for (let i = 0; i < RN; i++) {
    const x = U(-spx, spx);
    const y = U(0, 15);
    const z = U(-9, 9);
    rainPos.set([x, y, z, x, y + 1, z], i * 6);
    rainV[i] = U(20, 28);
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xc4d6f0,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const rainL = new THREE.LineSegments(rainGeo, rainMat);
  rainL.frustumCulled = false;
  world.add(rainL);

  // Ground rain ripples (60 instanced rings)
  const ripM = new THREE.InstancedMesh(
    new THREE.RingGeometry(0.06, 0.085, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    RIP
  );
  ripM.frustumCulled = false;
  world.add(ripM);
  const ripples: Ripple[] = Array.from({ length: RIP }, () => ({ x: 0, z: 0, a: 1 }));

  // Sun sprite + 9 volumetric golden god rays
  const sunSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0xffe3a0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0,
    })
  );
  sunSprite.position.set(6.5, 13, -4);
  sunSprite.scale.setScalar(13);
  world.add(sunSprite);

  const rays = new THREE.Group();
  world.add(rays);
  const rayTex = createRayTexture();
  const rayItems: Array<{ mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; a: number; ph: number }> = [];
  for (let i = 0; i < 9; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: rayTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9 + rng() * 0.9, 22), mat);
    m.position.set(6.5, 13, -4);
    rays.add(m);
    rayItems.push({ mesh: m, a: -0.5 + i * 0.1, ph: U(0, TAU) });
  }

  // Soft 6-band semicircular rainbow behind the tree
  const rainbowMat = new THREE.MeshBasicMaterial({
    map: createRainbowTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const rainbow = new THREE.Mesh(new THREE.PlaneGeometry(26, 13), rainbowMat);
  rainbow.position.set(0, -0.4, -12);
  world.add(rainbow);

  let mode: WeatherMode = "auto";
  const wx: WeatherMix = { snow: 1, rain: 0, sun: 0 };
  let wxTarget: WeatherMix = { snow: 1, rain: 0, sun: 0 };
  let wxNext = 5;

  const pickAutoWeather = (): WeatherMix => {
    const r = rng();
    let acc = 0;
    for (const [mix, prob] of WEATHER_TABLE) {
      acc += prob;
      if (r <= acc) return mix;
    }
    return WEATHER_TABLE[0][0];
  };

  const _d = new THREE.Object3D();
  const _c = new THREE.Color();

  const reseed = (nextSpx: number, nextSnowN: number, nextCrN: number, nextRainN: number) => {
    spx = nextSpx;
    snowN = clamp(nextSnowN, 0, SN);
    crN = clamp(nextCrN, 0, CN);
    rainN = clamp(nextRainN, 0, RN);
    for (let i = 0; i < SN; i++) snowPos[i * 3] = U(-spx, spx);
    for (let i = 0; i < CN; i++) crPos[i * 3] = U(-spx, spx);
    for (let i = 0; i < RN; i++) {
      const x = U(-spx, spx);
      rainPos[i * 6] = x;
      rainPos[i * 6 + 3] = x;
    }
  };

  const setMode = (nextMode: WeatherMode, snap = false) => {
    mode = nextMode;
    if (nextMode !== "auto") {
      wxTarget = MANUAL_WEATHER[nextMode];
      if (snap) {
        wx.snow = wxTarget.snow;
        wx.rain = wxTarget.rain;
        wx.sun = wxTarget.sun;
      }
    }
  };

  const reset = () => {
    if (mode === "auto") {
      wxTarget = { snow: 1, rain: 0, sun: 0 };
      wx.snow = 1;
      wx.rain = 0;
      wx.sun = 0;
      wxNext = 5;
    } else {
      wxTarget = MANUAL_WEATHER[mode];
      wx.snow = wxTarget.snow;
      wx.rain = wxTarget.rain;
      wx.sun = wxTarget.sun;
    }
    ripples.forEach((r) => {
      r.a = 1;
    });
  };

  const update = (t: number, dt: number, reducedMotion: boolean): WeatherResult => {
    const speed = reducedMotion ? 0.35 : 1;
    if (mode === "auto") {
      if (t >= wxNext) {
        wxTarget = pickAutoWeather();
        wxNext = t + U(4, 8);
      }
    } else {
      wxTarget = MANUAL_WEATHER[mode];
    }

    const lerpK = Math.min(1, dt * 1.2);
    wx.snow += (wxTarget.snow - wx.snow) * lerpK;
    wx.rain += (wxTarget.rain - wx.rain) * lerpK;
    wx.sun += (wxTarget.sun - wx.sun) * lerpK;

    const rain = wx.rain * sstep(3, 4, t);
    const sun =
      wx.sun * (0.88 + 0.12 * Math.sin(t * 4.3) * Math.sin(t * 1.3)) * sstep(3, 4, t);
    const snow = wx.snow * sstep(1, 3, t);
    const gust = Math.sin(t * 0.7) * 0.6 + Math.sin(t * 1.9) * 0.4;

    // Snowflakes update
    const snCount = Math.floor(snowN * snow);
    for (let i = 0; i < snCount; i++) {
      const k = i * 3;
      snowPos[k + 1] -= snowV[i] * dt * 1.4 * speed;
      snowPos[k] += (gust * 0.7 + Math.sin(t * 0.8 + snowP[i]) * 0.3) * dt * speed;
      snowPos[k + 2] += Math.cos(t * 0.6 + snowP[i]) * 0.15 * dt * speed;
      if (snowPos[k + 1] < 0) {
        snowPos[k + 1] = 15;
        snowPos[k] = U(-spx, spx);
        snowPos[k + 2] = U(-9, 9);
      }
      if (snowPos[k] > spx) snowPos[k] = -spx;
      if (snowPos[k] < -spx) snowPos[k] = spx;
    }
    snowGeo.setDrawRange(0, snCount);
    snowGeo.attributes.position.needsUpdate = true;
    snowPts.visible = snCount > 0;

    // Crystal flakes update
    const crCount = Math.floor(crN * snow);
    for (let i = 0; i < crCount; i++) {
      const k = i * 3;
      crPos[k + 1] -= crV[i] * dt * speed;
      crPos[k] += (gust * 0.5 + Math.sin(t * 0.7 + crP[i]) * 0.35) * dt * speed;
      if (crPos[k + 1] < 0) {
        crPos[k + 1] = 15;
        crPos[k] = U(-spx, spx);
        crPos[k + 2] = U(-8, 8);
      }
    }
    crGeo.setDrawRange(0, crCount);
    crGeo.attributes.position.needsUpdate = true;
    crPts.visible = crCount > 0;

  // Rain & ground ripples update (light, delicate drizzle so scene stays crisp)
    const rnCount = Math.floor(rainN * rain);
    const sl = 0.2 + gust * 0.1;
    rainMat.opacity = 0.16 * Math.min(1, rain * 1.4);
    for (let i = 0; i < rnCount; i++) {
      const k = i * 6;
      const dy = rainV[i] * dt * speed;
      rainPos[k + 1] -= dy;
      rainPos[k] -= sl * dy;
      if (rainPos[k + 1] < 0) {
        if (rng() < 0.04) {
          const r = ripples[Math.floor(rng() * RIP)];
          r.x = rainPos[k];
          r.z = rainPos[k + 2];
          r.a = 0;
        }
        rainPos[k + 1] = 15;
        rainPos[k] = U(-spx, spx);
        rainPos[k + 2] = U(-9, 9);
      }
      rainPos[k + 3] = rainPos[k] + sl * 0.68;
      rainPos[k + 4] = rainPos[k + 1] + 0.68;
      rainPos[k + 5] = rainPos[k + 2];
    }
    rainGeo.setDrawRange(0, rnCount * 2);
    rainGeo.attributes.position.needsUpdate = true;
    rainL.visible = rnCount > 0;

    ripples.forEach((r, i) => {
      r.a = Math.min(1, r.a + dt * 1.6 * speed);
      const s = 0.4 + r.a * 3.2;
      const al = Math.max(0, 1 - r.a) * Math.min(1, rain * 2);
      _d.position.set(r.x, 0.03, r.z);
      _d.rotation.set(0, 0, 0);
      _d.scale.setScalar(rain > 0.02 ? s : 0.001);
      _d.updateMatrix();
      ripM.setMatrixAt(i, _d.matrix);
      _c.setScalar(al * 0.7);
      ripM.setColorAt(i, _c);
    });
    ripM.instanceMatrix.needsUpdate = true;
    if (ripM.instanceColor) ripM.instanceColor.needsUpdate = true;

    // Sun sprite, 9 god rays & rainbow
    sunSprite.material.opacity = 0.75 * sun;
    sunSprite.visible = sun > 0.01;
    rays.visible = sun > 0.02;
    rayItems.forEach((item) => {
      const a = item.a + Math.sin(t * 0.4 + item.ph) * 0.04;
      item.mesh.rotation.z = a;
      item.mesh.position.set(6.5, 13, -4);
      item.mesh.translateY(-11);
      item.mesh.material.opacity = 0.16 * sun * (0.7 + 0.3 * Math.sin(t * 0.9 + item.ph));
    });

    rainbowMat.opacity = Math.min(sun, rain * 1.6) * 0.55;
    rainbow.visible = rainbowMat.opacity > 0.01;

    let label = "Tuyết rơi";
    if (rainbowMat.opacity > 0.08) label = "Mưa nắng & Cầu vồng";
    else if (rain > 0.35) label = "Mưa rào";
    else if (sun > 0.35) label = "Nắng ấm";

    return { snow, rain, sun, gust, label };
  };

  return {
    reseed,
    setMode,
    reset,
    update,
    getMix: () => ({ ...wx }),
  };
}
