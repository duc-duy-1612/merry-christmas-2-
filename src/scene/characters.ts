import * as THREE from "three";
import { LIGHT_UNIT_SCALE, MaterialFactory } from "./environment";
import { clamp, easeBack, randRange, sstep } from "./math";
import { createIceLaceTexture } from "./textures";
import { CharacterMode } from "../types/scene";

interface ReindeerLeg {
  hip: THREE.Group;
  knee: THREE.Group;
  ph: number;
}

interface ReindeerRig {
  group: THREE.Group;
  legs: ReindeerLeg[];
}

interface ElsaRig {
  group: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  legs: Array<{ hp: THREE.Group; sd: number }>;
  headGroup: THREE.Group;
  cape: THREE.Mesh;
  capeBase: Float32Array;
  skirt: THREE.Mesh;
  braidNodes: Array<{ mesh: THREE.Object3D; baseZ: number; idx: number }>;
  magicStar: THREE.Group;
}

interface TrailDatum {
  o: number;
  dy: number;
  dl: number;
}

export interface CharactersBundle {
  chars: THREE.Group;
  update: (t: number, dt: number, mode: CharacterMode, reducedMotion: boolean) => void;
  reset: () => void;
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1
): THREE.Mesh {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  o.castShadow = true;
  parent.add(o);
  return o;
}

function addTube(
  parent: THREE.Object3D,
  pts: Array<[number, number, number]>,
  r: number,
  mat: THREE.Material
): THREE.Mesh {
  const o = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))),
      16,
      r,
      8
    ),
    mat
  );
  o.castShadow = true;
  parent.add(o);
  return o;
}

function placeOnOrbit(obj: THREE.Object3D, r: number, phi: number, dir: number, y: number): void {
  obj.position.set(r * Math.cos(phi), y, r * Math.sin(phi));
  obj.rotation.set(0, Math.atan2(-Math.cos(phi) * dir, -Math.sin(phi) * dir), 0);
}

/** Creates a gracefully contoured oval head geometry with delicate chin taper */
function createSculptedHeadGeo(): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(1, 32, 24);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Gentle chin taper below eye level
    if (y < 0) {
      const chinFactor = 1 - Math.abs(y) * 0.24;
      z *= chinFactor;
      x *= 0.98 - Math.abs(y) * 0.1;
    }
    // Slight cheek fullness and forehead softness
    if (x > 0.2 && y > -0.35 && y < 0.1) {
      z *= 1.03;
    }
    pos.setXYZ(i, x, y * 1.12, z * 0.92);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Creates an intricate 6-pointed glowing crystalline ice snowflake for Elsa's magic */
function createIceMagicMandala(glowTexture: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const crystalMat = new THREE.MeshBasicMaterial({
    color: 0xdff6ff,
    transparent: true,
    opacity: 0.92,
    toneMapped: false,
  });
  const spokeGeo = new THREE.BoxGeometry(0.012, 0.26, 0.012);
  const branchGeo = new THREE.BoxGeometry(0.008, 0.09, 0.008);

  for (let i = 0; i < 6; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 3;
    const main = new THREE.Mesh(spokeGeo, crystalMat);
    arm.add(main);
    for (const sd of [-1, 1]) {
      const b = new THREE.Mesh(branchGeo, crystalMat);
      b.position.set(sd * 0.028, 0.075, 0);
      b.rotation.z = -sd * 0.65;
      arm.add(b);
    }
    g.add(arm);
  }

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.085, 0.006, 8, 24),
    crystalMat
  );
  g.add(ring);

  const aura = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0x8ae0ff,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.85,
    })
  );
  aura.scale.setScalar(0.55);
  g.add(aura);

  return g;
}

export function createCharacters(
  world: THREE.Group,
  mats: MaterialFactory,
  glowTexture: THREE.CanvasTexture,
  rng: () => number
): CharactersBundle {
  const U = (a: number, b: number) => randRange(rng, a, b);
  const SPH = new THREE.SphereGeometry(1, 24, 16);
  const CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
  const CON = new THREE.ConeGeometry(1, 1, 16);
  const BOX = new THREE.BoxGeometry(1, 1, 1);

  const mkReindeer = (isRudolph: boolean, furHex?: number): ReindeerRig => {
    const g = new THREE.Group();
    const fur = mats.std(furHex ?? 0x8a5a34, { roughness: 0.96 });
    const cream = mats.std(0xecd8b6, { roughness: 0.96 });
    const dark = mats.std(0x2a1a12);
    const legs: ReindeerLeg[] = [];

    addPart(g, SPH, fur, 0, 0.66, 0, 0.56, 0.28, 0.25);
    addPart(g, SPH, cream, 0.3, 0.6, 0, 0.24, 0.22, 0.2);
    addPart(g, SPH, fur, -0.32, 0.68, 0, 0.26, 0.26, 0.24);
    const neck = addPart(g, CYL, fur, 0.52, 0.9, 0, 0.1, 0.5, 0.1);
    neck.rotation.z = -0.65;
    addPart(g, SPH, fur, 0.74, 1.12, 0, 0.19, 0.14, 0.12);
    addPart(g, SPH, cream, 0.9, 1.07, 0, 0.13, 0.085, 0.085);

    const noseMat = isRudolph
      ? new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false })
      : mats.std(0x3a2418);
    addPart(g, SPH, noseMat, 1.0, 1.08, 0, 0.05, 0.05, 0.05);

    if (isRudolph) {
      const ng = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture,
          color: 0xff3030,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          transparent: true,
        })
      );
      ng.position.set(1.0, 1.08, 0);
      ng.scale.setScalar(0.5);
      g.add(ng);

      const nl = new THREE.PointLight(0xff3a3a, 0.6 * LIGHT_UNIT_SCALE, 2.5, 2);
      nl.position.set(1.05, 1.08, 0);
      g.add(nl);
    }

    const antlerMat = mats.std(0xcdb08a, { roughness: 0.8 });
    for (const sd of [-1, 1]) {
      addPart(g, SPH, dark, 0.8, 1.16, sd * 0.07, 0.025, 0.025, 0.02);
      const ear = addPart(g, CON, fur, 0.68, 1.25, sd * 0.12, 0.05, 0.14, 0.03);
      ear.rotation.x = sd * 0.7;
      addTube(
        g,
        [
          [0.7, 1.22, sd * 0.06],
          [0.62, 1.5, sd * 0.16],
          [0.52, 1.78, sd * 0.14],
          [0.5, 2.0, sd * 0.2],
        ],
        0.018,
        antlerMat
      );
      addTube(
        g,
        [
          [0.62, 1.5, sd * 0.16],
          [0.78, 1.62, sd * 0.22],
          [0.86, 1.78, sd * 0.25],
        ],
        0.013,
        antlerMat
      );
      addTube(
        g,
        [
          [0.54, 1.74, sd * 0.14],
          [0.34, 1.86, sd * 0.2],
          [0.26, 2.0, sd * 0.22],
        ],
        0.013,
        antlerMat
      );
    }

    const legSpecs: Array<[number, number, number]> = [
      [0.34, 0.13, 0],
      [0.34, -0.13, Math.PI],
      [-0.36, 0.13, Math.PI * 0.5],
      [-0.36, -0.13, Math.PI * 1.5],
    ];
    for (const [x, z, ph] of legSpecs) {
      const hip = new THREE.Group();
      hip.position.set(x, 0.55, z);
      g.add(hip);
      addPart(hip, CYL, fur, 0, -0.17, 0, 0.055, 0.34, 0.055);
      const knee = new THREE.Group();
      knee.position.y = -0.34;
      hip.add(knee);
      addPart(knee, CYL, fur, 0, -0.17, 0, 0.04, 0.34, 0.04);
      addPart(knee, SPH, dark, 0.01, -0.35, 0, 0.06, 0.04, 0.05);
      legs.push({ hip, knee, ph });
    }

    addPart(g, SPH, cream, -0.6, 0.78, 0, 0.07, 0.07, 0.07);
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.27, 0.025, 8, 28),
      mats.std(0xb3121f)
    );
    band.rotation.y = Math.PI / 2;
    band.position.set(0.12, 0.64, 0);
    band.scale.set(1, 1.02, 0.95);
    g.add(band);

    const gold = mats.shiny({ color: 0xe8c46a, metalness: 1, roughness: 0.25 });
    for (let i = -2; i <= 2; i++) {
      addPart(g, SPH, gold, 0.12, 0.64 - 0.27 * Math.cos(i * 0.3), i * 0.07, 0.035, 0.035, 0.035);
    }

    return { group: g, legs };
  };

  const mkSanta = (): THREE.Group => {
    const g = new THREE.Group();
    const red = mats.std(0xc8161f, { roughness: 0.65 });
    const fur = mats.std(0xfafafa, { roughness: 1 });
    const skin = mats.std(0xf2b79a, { roughness: 0.6 });
    const blush = mats.std(0xf29a96);
    const blk = mats.std(0x15110f, { roughness: 0.5 });

    addPart(g, SPH, red, 0, 0.26, 0, 0.24, 0.3, 0.21);
    addPart(g, CYL, blk, 0, 0.2, 0, 0.245, 0.045, 0.215);
    addPart(
      g,
      BOX,
      mats.shiny({ color: 0xe8c46a, metalness: 1, roughness: 0.3 }),
      0,
      0.2,
      0.215,
      0.07,
      0.06,
      0.02
    );
    addPart(g, CYL, fur, 0, 0.08, 0, 0.235, 0.05, 0.205);
    addPart(g, CYL, fur, 0, 0.3, 0.2, 0.04, 0.55, 0.03);
    addPart(g, SPH, skin, 0.04, 0.62, 0, 0.11, 0.11, 0.1);
    addPart(g, SPH, fur, 0.09, 0.55, 0, 0.1, 0.09, 0.085);
    addPart(g, SPH, fur, 0.12, 0.57, 0, 0.06, 0.025, 0.12);
    addPart(g, SPH, skin, 0.14, 0.63, 0, 0.02, 0.02, 0.02);

    for (const sd of [-1, 1]) {
      addPart(g, SPH, blk, 0.13, 0.66, sd * 0.04, 0.012, 0.012, 0.012);
      addPart(g, SPH, fur, 0.12, 0.69, sd * 0.045, 0.03, 0.012, 0.03);
      addPart(g, SPH, blush, 0.12, 0.6, sd * 0.06, 0.022, 0.022, 0.02);
    }

    const hat = addPart(g, CON, red, -0.02, 0.82, 0, 0.12, 0.34, 0.12);
    hat.rotation.z = 0.5;
    const hatRim = addPart(
      g,
      new THREE.TorusGeometry(1, 0.3, 8, 20),
      fur,
      0.04,
      0.71,
      0,
      0.115,
      0.115,
      0.115
    );
    hatRim.rotation.x = Math.PI / 2;
    addPart(g, SPH, fur, -0.17, 0.9, 0, 0.045, 0.045, 0.045);

    for (const sd of [-1, 1]) {
      const arm = addPart(g, CYL, red, 0.12, 0.38, sd * 0.2, 0.06, 0.3, 0.06);
      arm.rotation.z = -1.0;
      addPart(g, SPH, fur, 0.24, 0.3, sd * 0.2, 0.06, 0.06, 0.06);
      const leg = addPart(g, CYL, red, 0.05, 0.05, sd * 0.15, 0.07, 0.3, 0.07);
      leg.rotation.z = 0.2;
      addPart(g, SPH, blk, 0.1, -0.12, sd * 0.15, 0.12, 0.07, 0.075);
    }

    addPart(g, SPH, mats.std(0x8a6a44, { roughness: 1 }), -0.33, 0.34, 0, 0.19, 0.22, 0.18);
    const giftColors = [0xe74c5a, 0x4aa3df, 0xf0c24a, 0x7bc47f];
    for (let i = 0; i < 4; i++) {
      addPart(
        g,
        BOX,
        mats.std(giftColors[i]),
        -0.3 - 0.05 * i,
        0.5 + 0.02 * i,
        (i - 1.5) * 0.07,
        0.07,
        0.07,
        0.07
      );
    }
    return g;
  };

  /**
   * REDESIGNED ELSA — Graceful Frozen Ice Queen with anatomically refined proportions,
   * sculpted portrait face (expressive cyan eyes, lashes, rosy cheeks, pink lips),
   * platinum-blonde swept bangs & thick braided side-plait with snowflake crystal pins,
   * pleated crystal snowflake gown, sheer embroidered flowing ice cape, and ice-casting magic!
   */
  const mkElsa = (): ElsaRig => {
    const g = new THREE.Group();

    const skinMat = mats.std(0xffe1cf, { roughness: 0.48, metalness: 0.02 });
    const blushMat = mats.std(0xf49ca4, { roughness: 0.65, transparent: true, opacity: 0.65 });
    const lipMat = mats.std(0xdf6d88, { roughness: 0.32, metalness: 0.05 });
    const hairMat = mats.shiny({
      color: 0xf7f0d6,
      roughness: 0.34,
      metalness: 0.08,
      clearcoat: 0.35,
      clearcoatRoughness: 0.35,
      emissive: 0x3b3522,
      emissiveIntensity: 0.08,
    });
    const browMat = mats.std(0xc8b182, { roughness: 0.6 });

    const gownTex = createIceLaceTexture(false);
    const capeTex = createIceLaceTexture(true);

    const gownMat = mats.shiny({
      map: gownTex,
      color: 0xc2ecff,
      roughness: 0.16,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      emissive: 0x2a7cd4,
      emissiveIntensity: 0.34,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      envMapIntensity: 1.45,
    });

    const bodiceMat = mats.shiny({
      color: 0x62c2f5,
      roughness: 0.15,
      metalness: 0.32,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      emissive: 0x1d68c2,
      emissiveIntensity: 0.42,
      envMapIntensity: 1.5,
    });

    const sheerSleeveMat = mats.shiny({
      color: 0xb9e7ff,
      roughness: 0.2,
      metalness: 0.12,
      clearcoat: 0.9,
      emissive: 0x4ca6f0,
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.72,
    });

    const crystalMat = mats.shiny({
      color: 0xe6f8ff,
      roughness: 0.04,
      metalness: 0.25,
      clearcoat: 1,
      emissive: 0x7fd8ff,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.94,
    });

    // 1. Pleated Sculpted Ice Gown (floor-length hourglass A-line with organic vertical folds)
    const skirtProfile: THREE.Vector2[] = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24; // 0 = hem, 1 = waist
      const y = 0.07 + u * 0.72;
      let r: number;
      if (u > 0.75) {
        // Taper gracefully from hips to slender waist
        const wu = (u - 0.75) / 0.25;
        r = 0.145 * (1 - wu) + 0.078 * wu;
      } else {
        // Sweeping royal skirt flare
        const su = u / 0.75;
        r = 0.145 + Math.pow(1 - su, 1.65) * 0.31;
      }
      skirtProfile.push(new THREE.Vector2(r, y));
    }
    const skirtGeo = new THREE.LatheGeometry(skirtProfile, 56);
    // Add delicate flowing vertical gown pleats around circumference
    const sPos = skirtGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < sPos.count; i++) {
      const vx = sPos.getX(i);
      const vy = sPos.getY(i);
      const vz = sPos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const lowFactor = clamp(1 - (vy - 0.07) / 0.6, 0, 1);
      const pleat = 1 + Math.sin(ang * 10) * 0.045 * lowFactor;
      // Slightly longer train sweep at back (-X)
      const backSweep = vx < 0 ? 1 + Math.abs(vx) * 0.18 * lowFactor : 1;
      sPos.setXYZ(i, vx * pleat * backSweep, vy, vz * pleat);
    }
    skirtGeo.computeVertexNormals();
    const skirt = new THREE.Mesh(skirtGeo, gownMat);
    skirt.castShadow = true;
    g.add(skirt);

    // Luminous crystal-frost hem ring
    const hem = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.01, 10, 56),
      new THREE.MeshBasicMaterial({ color: 0xe6f8ff, toneMapped: false })
    );
    hem.rotation.x = Math.PI / 2;
    hem.position.set(-0.02, 0.075, 0);
    g.add(hem);

    // 2. Sculpted Hourglass Bodice + Sweetheart Crystal Trim + Sheer Upper Chest
    const bodicePts: THREE.Vector2[] = [
      new THREE.Vector2(0.076, 0.78),
      new THREE.Vector2(0.088, 0.85),
      new THREE.Vector2(0.112, 0.94),
      new THREE.Vector2(0.102, 1.01),
      new THREE.Vector2(0.068, 1.05),
    ];
    const bodiceGeo = new THREE.LatheGeometry(bodicePts, 32);
    const bodice = new THREE.Mesh(bodiceGeo, bodiceMat);
    bodice.scale.set(0.86, 1, 1.06); // realistic feminine front-to-back vs shoulder width
    bodice.castShadow = true;
    g.add(bodice);

    // Sheer frosty shoulder yoke (off-shoulder crystal neckline)
    const yoke = addPart(g, SPH, sheerSleeveMat, 0.005, 1.02, 0, 0.072, 0.055, 0.118);
    yoke.castShadow = false;

    // Sparkling crystal belt & chest snowflake brooch
    const waistTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.082, 0.009, 8, 28),
      crystalMat
    );
    waistTrim.rotation.x = Math.PI / 2;
    waistTrim.scale.set(0.88, 1.06, 1);
    waistTrim.position.set(0, 0.795, 0);
    g.add(waistTrim);

    const brooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.022), crystalMat);
    brooch.position.set(0.095, 0.95, 0);
    brooch.scale.set(0.45, 1.2, 1.2);
    g.add(brooch);

    // 3. Slender Neck + Sculpted Portrait Head & Expressive Face
    addPart(g, CYL, skinMat, 0.005, 1.09, 0, 0.031, 0.095, 0.031);

    const headGroup = new THREE.Group();
    headGroup.position.set(0.015, 1.205, 0);
    g.add(headGroup);

    const headGeo = createSculptedHeadGeo();
    const headMesh = addPart(headGroup, headGeo, skinMat, 0, 0, 0, 0.092, 0.094, 0.092);
    headMesh.castShadow = true;

    // Delicate nose
    addPart(headGroup, SPH, skinMat, 0.092, -0.006, 0, 0.013, 0.012, 0.011);

    // Expressive Disney/Frozen Icy-Blue Eyes (sclera + turquoise iris + sapphire pupil + catchlight + lashes)
    const scleraMat = new THREE.MeshBasicMaterial({ color: 0xfefefe });
    const irisMat = new THREE.MeshBasicMaterial({ color: 0x3ea8ee, toneMapped: false });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0b1f44 });
    const lashMat = mats.std(0x1e1824, { roughness: 0.6 });

    for (const sd of [-1, 1]) {
      // Eye white
      addPart(headGroup, SPH, scleraMat, 0.076, 0.016, sd * 0.034, 0.014, 0.019, 0.02);
      // Icy blue iris
      addPart(headGroup, SPH, irisMat, 0.085, 0.015, sd * 0.035, 0.009, 0.014, 0.014);
      // Deep pupil
      addPart(headGroup, SPH, pupilMat, 0.089, 0.015, sd * 0.035, 0.006, 0.0085, 0.0085);
      // Bright white eye sparkle catchlight
      addPart(headGroup, SPH, scleraMat, 0.092, 0.021, sd * 0.039, 0.0036, 0.0042, 0.0042);

      // Curved upper eyelash
      const lash = addPart(
        headGroup,
        new THREE.TorusGeometry(0.018, 0.0032, 6, 12, Math.PI * 0.85),
        lashMat,
        0.08,
        0.022,
        sd * 0.035
      );
      lash.rotation.y = Math.PI / 2 - sd * 0.25;
      lash.rotation.z = 0.2;

      // Delicate arched blonde eyebrow
      const brow = addPart(
        headGroup,
        new THREE.TorusGeometry(0.022, 0.0034, 6, 10, Math.PI * 0.65),
        browMat,
        0.078,
        0.036,
        sd * 0.036
      );
      brow.rotation.y = Math.PI / 2 - sd * 0.2;
      brow.rotation.z = 0.45;

      // Soft rosy cheek blush
      addPart(headGroup, SPH, blushMat, 0.075, -0.016, sd * 0.052, 0.014, 0.012, 0.018);
    }

    // Sculpted soft rose lips (upper + lower lip curve)
    addPart(headGroup, SPH, lipMat, 0.082, -0.042, 0, 0.011, 0.007, 0.019);
    addPart(headGroup, SPH, lipMat, 0.081, -0.047, 0, 0.011, 0.0075, 0.016);

    // 4. Iconic Frozen Platinum-Blonde Hair & Swept Pompadour Bangs
    // Full voluminous hair dome wrapping back & sides of head
    addPart(headGroup, SPH, hairMat, -0.02, 0.028, 0, 0.105, 0.104, 0.102);
    addPart(headGroup, SPH, hairMat, -0.058, -0.018, 0, 0.082, 0.095, 0.092);

    // Swept volumetric bangs across forehead (signature Elsa wave)
    const bangLeft = addPart(headGroup, SPH, hairMat, 0.038, 0.078, 0.036, 0.068, 0.042, 0.058);
    bangLeft.rotation.set(0.2, -0.35, -0.3);
    const bangRight = addPart(headGroup, SPH, hairMat, 0.03, 0.074, -0.042, 0.062, 0.038, 0.052);
    bangRight.rotation.set(-0.2, 0.35, -0.25);
    // Swept side temple hair tucking into the braid
    const templeWave = addPart(headGroup, SPH, hairMat, -0.008, 0.01, 0.084, 0.056, 0.068, 0.036);
    templeWave.rotation.z = 0.28;
    addPart(headGroup, SPH, hairMat, -0.016, 0.01, -0.082, 0.052, 0.064, 0.032);

    // Delicate Crystalline Ice Tiara resting above her swept bangs
    const tiaraBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.082, 0.005, 8, 24, Math.PI * 1.1),
      crystalMat
    );
    tiaraBand.position.set(0.015, 0.088, 0);
    tiaraBand.rotation.set(Math.PI / 2 - 0.35, 0, -Math.PI / 2 - 0.05);
    headGroup.add(tiaraBand);

    const spireGeo = new THREE.OctahedronGeometry(1);
    for (let i = -2; i <= 2; i++) {
      const ang = i * 0.38;
      const hScale = i === 0 ? 0.042 : Math.abs(i) === 1 ? 0.03 : 0.02;
      const spire = addPart(
        headGroup,
        spireGeo,
        crystalMat,
        0.045 + Math.cos(ang) * 0.035,
        0.105 + hScale * 0.45,
        Math.sin(ang) * 0.072,
        0.01,
        hScale,
        0.01
      );
      spire.rotation.z = -0.22;
    }

    // 5. Thick Iconic Interlocking Platinum Side Braid over Left Shoulder (+ Crystal Snowflake Pins!)
    const braidNodes: Array<{ mesh: THREE.Object3D; baseZ: number; idx: number }> = [];
    for (let i = 0; i < 13; i++) {
      const u = i / 12;
      const node = new THREE.Group();
      // Flows from behind left ear (-X, +Z) forward and down across left shoulder & chest/side
      const bx = -0.075 + Math.sin(u * Math.PI * 0.75) * 0.145 - u * 0.08;
      const by = 1.13 - u * 0.62;
      const bz = 0.095 + Math.sin(u * Math.PI * 0.65) * 0.065;
      node.position.set(bx, by, bz);

      const radius = 0.034 * (1 - u * 0.55);
      // Woven twin-strand overlapping braid lobes
      const lobeA = addPart(node, SPH, hairMat, 0, 0.008, -radius * 0.32, radius * 0.95, radius * 1.15, radius * 0.85);
      lobeA.rotation.x = 0.45;
      const lobeB = addPart(node, SPH, hairMat, 0.004, -0.008, radius * 0.32, radius * 0.95, radius * 1.15, radius * 0.85);
      lobeB.rotation.x = -0.45;

      // Tiny sparkling crystal snowflake pins embedded along the braid
      if (i === 2 || i === 5 || i === 8 || i === 10) {
        const pin = addPart(node, spireGeo, crystalMat, radius * 0.85, 0, radius * 0.55, 0.012, 0.012, 0.012);
        pin.rotation.set(0.4, 0.6, 0.3);
      }

      g.add(node);
      braidNodes.push({ mesh: node, baseZ: bz, idx: i });
    }
    // Glowing ice ribbon tie + tapered hair tassel at braid end
    const tie = addPart(g, new THREE.TorusGeometry(0.016, 0.005, 8, 16), crystalMat, -0.025, 0.49, 0.125);
    tie.rotation.x = Math.PI / 2;
    const tassel = addPart(g, CON, hairMat, -0.028, 0.43, 0.125, 0.022, 0.095, 0.022);
    tassel.rotation.x = Math.PI;
    braidNodes.push({ mesh: tassel, baseZ: 0.125, idx: 13 });

    // 6. Slender Articulated Arms (Right arm gracefully casts ice magic!)
    const leftShoulder = new THREE.Group();
    leftShoulder.position.set(0.0, 1.0, 0.12);
    g.add(leftShoulder);
    addPart(leftShoulder, CYL, sheerSleeveMat, 0, -0.11, 0, 0.026, 0.22, 0.026);
    addPart(leftShoulder, CYL, sheerSleeveMat, 0.02, -0.28, 0.01, 0.022, 0.2, 0.022).rotation.z = 0.22;
    addPart(leftShoulder, SPH, skinMat, 0.045, -0.39, 0.015, 0.024, 0.032, 0.018);

    const rightShoulder = new THREE.Group();
    rightShoulder.position.set(0.0, 1.0, -0.12);
    g.add(rightShoulder);
    addPart(rightShoulder, CYL, sheerSleeveMat, 0, -0.105, 0, 0.026, 0.21, 0.026);

    const rightElbow = new THREE.Group();
    rightElbow.position.set(0, -0.21, 0);
    rightShoulder.add(rightElbow);
    const forearm = addPart(rightElbow, CYL, sheerSleeveMat, 0.07, -0.06, 0, 0.022, 0.2, 0.022);
    forearm.rotation.z = 0.95;
    addPart(rightElbow, SPH, skinMat, 0.165, -0.115, 0, 0.025, 0.022, 0.028);

    // Floating crystalline ice magic mandala above Elsa's outstretched right hand
    const magicStar = createIceMagicMandala(glowTexture);
    magicStar.position.set(0.24, -0.06, 0);
    rightElbow.add(magicStar);

    // 7. Slender Legs & Sparkling Crystal Ice Heels
    const legs: Array<{ hp: THREE.Group; sd: number }> = [];
    for (const sd of [-1, 1]) {
      const hp = new THREE.Group();
      hp.position.set(0, 0.22, sd * 0.055);
      g.add(hp);
      addPart(hp, CYL, skinMat, 0, -0.1, 0, 0.024, 0.2, 0.024);
      addPart(hp, SPH, crystalMat, 0.028, -0.2, 0, 0.052, 0.024, 0.03);
      legs.push({ hp, sd });
    }

    // 8. Dramatic Translucent Snowflake-Embroidered Flowing Ice Cape
    const capeGeo = new THREE.PlaneGeometry(0.76, 1.28, 12, 18);
    capeGeo.translate(0, -0.64, 0);
    capeGeo.rotateY(Math.PI / 2);
    const cape = new THREE.Mesh(
      capeGeo,
      mats.shiny({
        map: capeTex,
        color: 0xd6f2ff,
        emissive: 0x4ca8f5,
        emissiveIntensity: 0.35,
        roughness: 0.18,
        metalness: 0.1,
        clearcoat: 1,
        transparent: true,
        opacity: 0.74,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    cape.position.set(-0.075, 1.03, 0);
    g.add(cape);
    const capeBase = new Float32Array(capeGeo.attributes.position.array);

    return {
      group: g,
      leftShoulder,
      rightShoulder,
      rightElbow,
      legs,
      headGroup,
      cape,
      capeBase,
      skirt,
      braidNodes,
      magicStar,
    };
  };

  // Assemble Characters
  const chars = new THREE.Group();
  world.add(chars);

  const leadReindeer = mkReindeer(true);
  const santa = mkSanta();
  santa.position.set(-0.04, 0.84, 0);
  leadReindeer.group.add(santa);
  const santaG = new THREE.Group();
  santaG.add(leadReindeer.group);
  santaG.scale.setScalar(1.15);
  santaG.rotation.order = "YZX";
  chars.add(santaG);

  const extraFurColors = [0x7a4e2e, 0x9a6a40, 0x6e4a30];
  const extraTeam: Array<{ wrapper: THREE.Group; rig: ReindeerRig }> = extraFurColors.map((hex) => {
    const rig = mkReindeer(false, hex);
    const wrapper = new THREE.Group();
    wrapper.add(rig.group);
    wrapper.scale.setScalar(1.15);
    wrapper.rotation.order = "YZX";
    wrapper.visible = false;
    chars.add(wrapper);
    return { wrapper, rig };
  });

  const reinPositions = new Float32Array(36);
  const reinGeo = new THREE.BufferGeometry();
  reinGeo.setAttribute("position", new THREE.BufferAttribute(reinPositions, 3));
  const reinLine = new THREE.LineSegments(
    reinGeo,
    new THREE.LineBasicMaterial({ color: 0xe9c46a })
  );
  reinLine.frustumCulled = false;
  reinLine.visible = false;
  world.add(reinLine);

  // Redesigned Elsa + Glacial Aura Light + Frost Sparkle Trail
  const elsa = mkElsa();
  const elsaG = new THREE.Group();
  elsaG.add(elsa.group);
  elsaG.scale.setScalar(1.48);
  chars.add(elsaG);

  const pLight = new THREE.PointLight(0x88d4ff, 1.1 * LIGHT_UNIT_SCALE, 4.2, 1.8);
  pLight.position.set(0, 1.0, 0);
  elsaG.add(pLight);

  const trailN = 64;
  const trailPos = new Float32Array(trailN * 3);
  const trailG = new THREE.BufferGeometry();
  trailG.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
  const trail = new THREE.Points(
    trailG,
    new THREE.PointsMaterial({
      map: glowTexture,
      color: 0xbfeaff,
      size: 0.22,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  trail.frustumCulled = false;
  world.add(trail);

  const trailData: TrailDatum[] = Array.from({ length: trailN }, () => ({
    o: U(0, 0.44),
    dy: U(0.15, 1.85),
    dl: U(-0.28, 0.28),
  }));

  const _a = new THREE.Vector3();
  const _b = new THREE.Vector3();

  const update = (t: number, _dt: number, mode: CharacterMode, reducedMotion: boolean) => {
    const motionScale = reducedMotion ? 0.35 : 1;

    // 1. Santa & Reindeer(s) — outer clear lane R = 4.10 (strictly outside static gifts outer edge ~3.53)
    const SANTA_R = 4.1;
    const ELSA_R = 5.15;
    const sa = easeBack((t - 3.0) / 0.8);
    if (mode === "classic") {
      santaG.visible = sa > 0.01;
      santaG.scale.setScalar(1.15 * Math.max(0.001, sa));
      const sPhi = Math.PI / 2 + t * 0.52 * motionScale;
      placeOnOrbit(santaG, SANTA_R, sPhi, 1, Math.abs(Math.sin(t * 5 * motionScale)) * 0.06);
      const ph = t * 5 * motionScale;
      leadReindeer.legs.forEach((l) => {
        l.hip.rotation.z = Math.sin(ph + l.ph) * 0.75;
        l.knee.rotation.z = -Math.max(0, Math.sin(ph + l.ph + 1.2)) * 0.9;
      });
      extraTeam.forEach((q) => {
        q.wrapper.visible = false;
      });
      reinLine.visible = false;
    } else {
      const allWrappers = [santaG, ...extraTeam.map((q) => q.wrapper)];
      const allRigs = [leadReindeer, ...extraTeam.map((q) => q.rig)];
      const flyDur = 8.0;
      allWrappers.forEach((w, idx) => {
        const tt = t - idx * 0.28;
        const te = tt - 3.0;
        w.visible = te >= 0;
        if (te < 0) return;
        const pop = easeBack(clamp(te / 0.6, 0, 1));
        w.scale.setScalar(1.15 * Math.max(0.001, pop));
        const k = sstep(0, 2.5, te - flyDur);
        const flyAngle = Math.PI / 2 + te * 1.45 * motionScale;
        const orbAngle = Math.PI / 2 + tt * 0.52 * motionScale;
        const angle = flyAngle + (orbAngle - flyAngle) * k;
        const radius = (4.6 - 0.5 * sstep(0, 3, te)) * (1 - k) + SANTA_R * k;
        const height =
          (4.6 + Math.sin(te * 1.6) * 0.8) * (1 - k) +
          Math.abs(Math.sin(tt * 5 * motionScale)) * 0.06 * k;

        w.position.set(radius * Math.cos(angle), height, radius * Math.sin(angle));
        w.rotation.set(
          0,
          Math.atan2(-Math.cos(angle), -Math.sin(angle)),
          (1 - k) * Math.cos(te * 1.6) * 0.25
        );

        const ph = tt * (5 + 2 * (1 - k)) * motionScale + idx * 0.9;
        const amp = 0.75 * (1 - 0.3 * (1 - k));
        allRigs[idx].legs.forEach((l) => {
          l.hip.rotation.z = Math.sin(ph + l.ph) * amp;
          l.knee.rotation.z = -Math.max(0, Math.sin(ph + l.ph + 1.2)) * 0.9;
        });
      });

      reinLine.visible = true;
      let n = 0;
      for (let i = 1; i < allWrappers.length; i++) {
        const A = allWrappers[i - 1];
        const B = allWrappers[i];
        const vis = A.visible && B.visible;
        A.updateMatrixWorld();
        B.updateMatrixWorld();
        for (const sd of [-0.1, 0.1]) {
          if (vis) {
            A.localToWorld(_a.set(-0.62, 0.74, sd));
            B.localToWorld(_b.set(0.58, 0.74, sd));
          } else {
            _a.set(0, -50, 0);
            _b.set(0, -50, 0);
          }
          reinPositions[n++] = _a.x;
          reinPositions[n++] = _a.y;
          reinPositions[n++] = _a.z;
          reinPositions[n++] = _b.x;
          reinPositions[n++] = _b.y;
          reinPositions[n++] = _b.z;
        }
      }
      reinGeo.attributes.position.needsUpdate = true;
    }

    // 2. Redesigned Elsa — dedicated outer track R = 5.15 (zero overlap with gifts AND Santa!)
    const pPhi = Math.PI / 2 - t * 0.4 * motionScale + 0.9;
    const pa = easeBack((t - 3.3) / 0.8);
    elsaG.visible = pa > 0.01;
    elsaG.scale.setScalar(1.48 * Math.max(0.001, pa));
    // Smooth royal glide bob
    placeOnOrbit(elsaG, ELSA_R, pPhi, -1, 0.03 + Math.sin(t * 3.6 * motionScale) * 0.025);

    const w = t * 3.8 * motionScale;
    elsa.legs.forEach((l) => {
      l.hp.rotation.z = Math.sin(w + (l.sd > 0 ? 0 : Math.PI)) * 0.42;
    });

    // Left arm poised gracefully at side
    elsa.leftShoulder.rotation.z = -0.18 + Math.sin(w) * 0.22;
    elsa.leftShoulder.rotation.x = 0.14;

    // Right arm gently elevated, waving magic snowflake
    elsa.rightShoulder.rotation.z = 0.55 + Math.sin(w * 0.75) * 0.14;
    elsa.rightShoulder.rotation.x = -0.18 + Math.cos(w * 0.6) * 0.08;
    elsa.rightElbow.rotation.y = Math.sin(w * 0.7) * 0.16;

    // Subtle royal head grace
    elsa.headGroup.rotation.y = Math.sin(w * 0.45) * 0.14;
    elsa.headGroup.rotation.z = Math.sin(w * 0.35) * 0.04;

    // Spinning glowing ice magic mandala above palm
    elsa.magicStar.rotation.z = t * 1.9 * motionScale;
    elsa.magicStar.rotation.y = Math.sin(t * 1.4) * 0.4;
    const mPulse = 0.9 + Math.sin(t * 3.5) * 0.18;
    elsa.magicStar.scale.setScalar(mPulse);

    // Subtle skirt sway
    elsa.skirt.scale.set(
      1 + Math.sin(w * 1.4) * 0.025,
      1,
      1 + Math.cos(w * 1.4) * 0.025
    );

    // Side braid gentle pendulum wave
    elsa.braidNodes.forEach(({ mesh, baseZ, idx }) => {
      mesh.position.z = baseZ + Math.sin(w * 0.9 - idx * 0.42) * 0.0055 * (idx + 1);
    });

    // Dramatic billowing sheer snowflake cape vertex animation
    const pAttr = elsa.cape.geometry.attributes.position as THREE.BufferAttribute;
    const base = elsa.capeBase;
    for (let i = 0; i < pAttr.count; i++) {
      const v = -base[i * 3 + 1] / 1.28; // 0 at shoulders, 1 at trailing hem
      const spread = 1 + 0.45 * v;
      const flutter = Math.sin(w * 1.45 - v * 5.2) * 0.085 * v;
      const billow = -v * (0.22 + 0.11 * Math.sin(w * 1.2 - v * 3.8)) - v * v * 0.48;
      pAttr.setX(i, billow);
      pAttr.setZ(i, base[i * 3 + 2] * spread + flutter);
    }
    pAttr.needsUpdate = true;
    elsa.cape.geometry.computeVertexNormals();

    // Swirling frost magic trail behind Elsa
    const tp = trailG.attributes.position.array as Float32Array;
    trailData.forEach((q, i) => {
      const b = pPhi + (q.o + i * 0.011);
      const r = ELSA_R + q.dl + Math.sin(t * 2 + i * 0.4) * 0.08;
      tp[i * 3] = r * Math.cos(b);
      tp[i * 3 + 1] = q.dy * (0.35 + 0.65 * Math.abs(Math.sin(t * 2.4 + i)));
      tp[i * 3 + 2] = r * Math.sin(b);
    });
    trailG.attributes.position.needsUpdate = true;
    trail.visible = pa > 0.5;
    (trail.material as THREE.PointsMaterial).opacity = 0.92;
  };

  const reset = () => {
    santaG.visible = false;
    elsaG.visible = false;
    trail.visible = false;
    extraTeam.forEach((q) => {
      q.wrapper.visible = false;
    });
    reinLine.visible = false;
  };

  return { chars, update, reset };
}
