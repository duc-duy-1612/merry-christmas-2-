import * as THREE from "three";
import { BackdropMode } from "../types/scene";
import { createGroundTextures, mkCanvas } from "./textures";

/**
 * Three.js r155+ uses physically-based light units (dividing diffuse BRDF by PI).
 */
export const LIGHT_UNIT_SCALE = Math.PI;

export interface MaterialFactory {
  shiny: (opts: THREE.MeshPhysicalMaterialParameters) => THREE.MeshPhysicalMaterial;
  std: (
    color: THREE.ColorRepresentation,
    opts?: THREE.MeshStandardMaterialParameters
  ) => THREE.MeshStandardMaterial;
  envMap: THREE.Texture | null;
  disposeEnv: () => void;
}

export function createMaterialFactory(renderer: THREE.WebGLRenderer): MaterialFactory {
  let envMap: THREE.Texture | null = null;
  let envRT: THREE.WebGLRenderTarget | null = null;

  try {
    const pm = new THREE.PMREMGenerator(renderer);
    const es = new THREE.Scene();
    const gc = mkCanvas(8, 256);
    const g = gc.getContext("2d")!;
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "#7ec0ff");
    gr.addColorStop(0.45, "#e6f2ff");
    gr.addColorStop(0.55, "#466898");
    gr.addColorStop(1, "#0d1b36");
    g.fillStyle = gr;
    g.fillRect(0, 0, 8, 256);

    const gradTex = new THREE.CanvasTexture(gc);
    gradTex.colorSpace = THREE.SRGBColorSpace;
    const sphereGeo = new THREE.SphereGeometry(40, 32, 16);
    const sphereMat = new THREE.MeshBasicMaterial({ map: gradTex, side: THREE.BackSide });
    es.add(new THREE.Mesh(sphereGeo, sphereMat));

    const planeGeo = new THREE.PlaneGeometry(14, 8);
    const planeMats: THREE.MeshBasicMaterial[] = [];
    for (const [x, y, z, c] of [
      [-10, 14, 8, 4.2],
      [12, 8, 8, 2.8],
      [0, 10, -12, 2.4],
    ]) {
      const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
      m.color.setScalar(c);
      planeMats.push(m);
      const b = new THREE.Mesh(planeGeo, m);
      b.position.set(x, y, z);
      b.lookAt(0, 0, 0);
      es.add(b);
    }

    envRT = pm.fromScene(es, 0.03);
    envMap = envRT.texture;

    sphereGeo.dispose();
    sphereMat.dispose();
    gradTex.dispose();
    planeGeo.dispose();
    planeMats.forEach((m) => m.dispose());
    pm.dispose();
  } catch {
    envMap = null;
  }

  const shiny = (opts: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial => {
    const o = { ...opts };
    if (!envMap) {
      o.metalness = Math.min(o.metalness ?? 0, 0.2);
      o.roughness = Math.max(o.roughness ?? 0.3, 0.3);
    }
    const m = new THREE.MeshPhysicalMaterial(o);
    if (envMap) {
      m.envMap = envMap;
      m.envMapIntensity = o.envMapIntensity ?? 1.35;
    }
    return m;
  };

  const std = (
    color: THREE.ColorRepresentation,
    opts: THREE.MeshStandardMaterialParameters = {}
  ): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({
      color,
      roughness: 0.75,
      metalness: 0,
      ...opts,
    });

  return {
    shiny,
    std,
    envMap,
    disposeEnv: () => {
      envRT?.dispose();
    },
  };
}

export interface LightingRig {
  hemi: THREE.HemisphereLight;
  key: THREE.DirectionalLight;
  fill: THREE.DirectionalLight;
  warm: THREE.PointLight;
  pinkL: THREE.PointLight;
  blueL: THREE.PointLight;
}

export function createLightingRig(scene: THREE.Scene): LightingRig {
  const hemi = new THREE.HemisphereLight(0xaad2ff, 0x16294a, 0.65 * LIGHT_UNIT_SCALE);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xeef6ff, 1.35 * LIGHT_UNIT_SCALE);
  key.position.set(-5.5, 11.5, 8.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -7;
  key.shadow.camera.right = 7;
  key.shadow.camera.top = 8;
  key.shadow.camera.bottom = -4;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 40;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  scene.add(key);
  scene.add(key.target);

  const fill = new THREE.DirectionalLight(0x6faeff, 0.45 * LIGHT_UNIT_SCALE);
  fill.position.set(7, 5, -4);
  scene.add(fill);

  // Warm golden heart inside the Christmas tree — gorgeous contrast with midnight blue sky
  const warm = new THREE.PointLight(0xffbd66, 1.8 * LIGHT_UNIT_SCALE, 10, 1.55);
  warm.position.set(0, 2.4, 0.3);
  scene.add(warm);

  const pinkL = new THREE.PointLight(0xffb47a, 0.55 * LIGHT_UNIT_SCALE, 6.5, 2);
  pinkL.position.set(1.6, 1.4, 1.6);
  scene.add(pinkL);

  const blueL = new THREE.PointLight(0x7ac4ff, 0.7 * LIGHT_UNIT_SCALE, 7, 1.9);
  blueL.position.set(-1.9, 3.2, 1.4);
  scene.add(blueL);

  return { hemi, key, fill, warm, pinkL, blueL };
}

export interface GroundBundle {
  ground: THREE.Mesh;
  mound: THREE.Mesh;
  baseGlow: THREE.Mesh;
  setBackdropStyle: (mode: BackdropMode) => void;
}

export function createGround(
  world: THREE.Group,
  mats: MaterialFactory,
  rng: () => number
): GroundBundle {
  const { alphaMap, bumpMap } = createGroundTextures(rng);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x6ea0d4,
    roughness: 0.92,
    alphaMap,
    transparent: true,
    bumpMap,
    bumpScale: 0.22,
  });

  const ground = new THREE.Mesh(new THREE.CircleGeometry(9.2, 64), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  world.add(ground);

  const moundMat = mats.std(0xb6d8f6, { roughness: 0.92 });
  const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 12), moundMat);
  mound.scale.set(2.8, 0.2, 2.8);
  mound.position.y = 0.02;
  mound.receiveShadow = true;
  world.add(mound);

  // Warm champagne-gold & icy glow radiating softly under the tree
  const gcv = mkCanvas(256, 256);
  const gg = gcv.getContext("2d")!;
  const gr2 = gg.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr2.addColorStop(0, "rgba(255, 206, 130, 0.75)");
  gr2.addColorStop(0.45, "rgba(110, 185, 255, 0.32)");
  gr2.addColorStop(1, "rgba(60, 120, 220, 0)");
  gg.fillStyle = gr2;
  gg.fillRect(0, 0, 256, 256);
  const baseGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(7.8, 7.8),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(gcv),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      opacity: 0,
    })
  );
  baseGlow.rotation.x = -Math.PI / 2;
  baseGlow.position.y = 0.04;
  world.add(baseGlow);

  return {
    ground,
    mound,
    baseGlow,
    setBackdropStyle: (mode: BackdropMode) => {
      if (mode === "midnight") {
        groundMat.color.setHex(0x6ea0d4);
        moundMat.color.setHex(0xc4e0fa);
        baseGlow.visible = true;
      } else if (mode === "starry") {
        groundMat.color.setHex(0x3b3552);
        moundMat.color.setHex(0xd8dff6);
        baseGlow.visible = true;
      } else {
        groundMat.color.setHex(0xdde4f0);
        moundMat.color.setHex(0xf6f8ff);
        baseGlow.visible = false;
      }
    },
  };
}
