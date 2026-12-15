import * as THREE from "three";
import { LIGHT_UNIT_SCALE, MaterialFactory } from "./environment";
import { BASE_Y, FrondMeta, profileR, randRange, TAU, tipOf, TREE_H } from "./math";
import {
  createBarkTexture,
  createFrondTexture,
  drawSignOnCanvas,
  mkCanvas,
  toColorTexture,
} from "./textures";

export interface BulbItem {
  b: THREE.Mesh;
  sp: THREE.Sprite;
  ph: number;
  sp0: number;
}

export interface FireflyDatum {
  a: number;
  r: number;
  y: number;
  v: number;
  ph: number;
}

export interface TreeBundle {
  treeG: THREE.Group;
  decor: THREE.Group;
  lights: THREE.Group;
  bulbs: BulbItem[];
  starG: THREE.Group;
  starHalo: THREE.Sprite;
  sign: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  updateSignText: (text: string) => void;
  sparkles: THREE.Points[];
  fireflies: THREE.Points;
  fireflyData: FireflyDatum[];
}

export function createTreeAndDecor(
  world: THREE.Group,
  mats: MaterialFactory,
  glowTexture: THREE.CanvasTexture,
  rng: () => number,
  initialSignText: string
): TreeBundle {
  const U = (a: number, b: number) => randRange(rng, a, b);

  // 1. Tree Foliage (15 tiers, dual-layer fronds, instanced)
  const treeG = new THREE.Group();
  world.add(treeG);

  const frondTex = createFrondTexture(rng);
  const fgeo = new THREE.PlaneGeometry(1, 1, 1, 5);
  fgeo.translate(0, 0.5, 0);
  fgeo.rotateX(-Math.PI / 2);
  {
    const p = fgeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const l = -p.getZ(i);
      p.setY(i, p.getY(i) - 0.36 * l * l);
    }
    fgeo.computeVertexNormals();
  }

  const fmat = new THREE.MeshStandardMaterial({
    map: frondTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.85,
    metalness: 0,
  });

  const frondsMeta: FrondMeta[] = [];
  for (let k = 0; k < 15; k++) {
    const u0 = k / 15;
    const ty = BASE_Y + u0 * TREE_H * 0.95;
    const R0 = profileR(ty);
    const nb = Math.round(16 + R0 * 17);
    for (let layer = 0; layer < (u0 < 0.8 ? 2 : 1); layer++) {
      const nbl = layer ? Math.round(nb * 0.8) : nb;
      for (let b = 0; b < nbl; b++) {
        const a = ((b + U(-0.3, 0.3)) / nbl) * TAU + k * 0.7 + layer * 0.5;
        const L = R0 * U(0.9, 1.08) + 0.15;
        const y0 = ty + U(-0.06, 0.06) - layer * 0.17;
        const droop = 0.1 + (1 - u0) * 0.2;
        const nf = Math.max(4, Math.round(L * 3.3));
        for (let f = 0; f < nf; f++) {
          const s = (f + 0.5) / nf;
          const r = 0.1 + s * L;
          for (const side of f % 2 ? [0, -0.55, 0.55] : [0, 0.6, -0.6]) {
            const aa = a + side * (0.42 / Math.max(0.5, r));
            const len = (0.62 + (1 - s) * 0.42) * (0.75 + 0.3 * (1 - u0));
            frondsMeta.push({
              x: r * Math.cos(a),
              y: y0 - droop * s * 0.5,
              z: r * Math.sin(a),
              yaw: Math.atan2(-Math.cos(aa), -Math.sin(aa)),
              pitch: -(droop + s * 0.12) + U(-0.14, 0.14),
              roll: U(-0.5, 0.5),
              sx: U(0.6, 1.0) * (0.9 + (1 - u0) * 0.3),
              sz: len * U(0.9, 1.15),
              s,
              u0,
            });
          }
        }
      }
    }
  }

  // Crown tip needles (tightly tapered into star apex)
  for (let i = 0; i < 26; i++) {
    const a = U(0, TAU);
    const r = U(0.02, 0.07);
    frondsMeta.push({
      x: r * Math.cos(a),
      y: BASE_Y + TREE_H * 0.92 + U(0, 0.14),
      z: r * Math.sin(a),
      yaw: Math.atan2(-Math.cos(a), -Math.sin(a)),
      pitch: U(0.3, 0.8),
      roll: U(-0.4, 0.4),
      sx: U(0.24, 0.36),
      sz: U(0.28, 0.48),
      s: 0.9,
      u0: 0.97,
    });
  }

  const fronds = new THREE.InstancedMesh(fgeo, fmat, frondsMeta.length);
  fronds.castShadow = true;
  fronds.receiveShadow = true;
  fronds.customDepthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: frondTex,
    alphaTest: 0.42,
  });

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  frondsMeta.forEach((f, i) => {
    dummy.position.set(f.x, f.y, f.z);
    dummy.rotation.set(f.pitch, f.yaw, f.roll, "YXZ");
    dummy.scale.set(f.sx, 1, f.sz);
    dummy.updateMatrix();
    fronds.setMatrixAt(i, dummy.matrix);

    const br = (0.45 + 0.55 * f.s) * (0.8 + 0.2 * f.u0) * U(0.85, 1.05);
    col.setRGB(br * U(0.9, 1.05), br, br * U(0.8, 1));
    fronds.setColorAt(i, col);
  });
  fronds.instanceMatrix.needsUpdate = true;
  if (fronds.instanceColor) fronds.instanceColor.needsUpdate = true;
  treeG.add(fronds);

  // Branch snow puffs (exclude very top apex under the star)
  const puffs = frondsMeta.filter((f) => f.u0 > 0.15 && f.u0 < 0.9 && f.s > 0.45 && rng() < 0.05);
  const puffMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 10, 6),
    mats.std(0xffffff, { roughness: 0.95, emissive: 0x222a3a }),
    puffs.length
  );
  puffMesh.castShadow = false;
  puffs.forEach((f, i) => {
    const dx = -Math.cos(f.pitch) * Math.sin(f.yaw);
    const dz = -Math.cos(f.pitch) * Math.cos(f.yaw);
    const l = f.sz * 0.55;
    dummy.position.set(
      f.x + dx * l,
      f.y + Math.sin(f.pitch) * l + 0.05 - 0.36 * 0.3 * 0.3,
      f.z + dz * l
    );
    dummy.rotation.set(0, f.yaw, 0);
    dummy.scale.set(0.1 * f.sx + 0.03, 0.035, 0.14 * f.sz + 0.03);
    dummy.updateMatrix();
    puffMesh.setMatrixAt(i, dummy.matrix);
  });
  puffMesh.instanceMatrix.needsUpdate = true;
  treeG.add(puffMesh);

  // Dark inner core cone & textured trunk
  const inner = new THREE.Mesh(
    new THREE.ConeGeometry(1.5, 4.3, 28, 1, true),
    mats.std(0x081a0e, { side: THREE.DoubleSide, roughness: 1 })
  );
  inner.position.y = BASE_Y + 2.1;
  treeG.add(inner);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.3, 1.4, 16),
    mats.std(0xffffff, { map: createBarkTexture(rng), roughness: 0.95 })
  );
  trunk.position.y = 0.5;
  trunk.castShadow = true;
  treeG.add(trunk);

  // 2. Baubles (96) + Gold Bead Garland (380)
  const decor = new THREE.Group();
  world.add(decor);

  const cand = frondsMeta.filter((f) => f.s > 0.55 && f.u0 > 0.04 && f.u0 < 0.9);
  const palette = [0xd2202e, 0xf0c24a, 0xdfe6f2, 0x3f78e0, 0xe0407f, 0x35a36a];
  const groups: Array<Array<{ p: THREE.Vector3; r: number }>> = palette.map(() => []);
  for (let i = 0; i < 96; i++) {
    const f = cand[Math.floor(rng() * cand.length)];
    groups[i % palette.length].push({ p: tipOf(f), r: U(0.12, 0.2) * (1 - f.u0 * 0.35) });
  }

  const baubleGeo = new THREE.SphereGeometry(1, 28, 20);
  const capGeo = new THREE.CylinderGeometry(0.25, 0.3, 0.5, 10);
  const capMat = mats.shiny({ color: 0xe8c46a, metalness: 1, roughness: 0.25 });

  groups.forEach((arr, gi) => {
    const m = mats.shiny({
      color: palette[gi],
      roughness: gi === 2 ? 0.12 : 0.18,
      metalness: gi === 1 || gi === 2 ? 1 : 0.55,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
    });
    const im = new THREE.InstancedMesh(baubleGeo, m, arr.length);
    im.castShadow = true;
    arr.forEach((o, i) => {
      dummy.position.copy(o.p);
      dummy.position.y -= o.r * 0.95;
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(o.r);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    decor.add(im);

    const cap = new THREE.InstancedMesh(capGeo, capMat, arr.length);
    arr.forEach((o, i) => {
      dummy.position.copy(o.p);
      dummy.position.y += o.r * 0.08;
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(o.r * 0.42);
      dummy.updateMatrix();
      cap.setMatrixAt(i, dummy.matrix);
    });
    cap.instanceMatrix.needsUpdate = true;
    decor.add(cap);
  });

  const beadN = 380;
  const beads = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.05, 12, 8),
    mats.shiny({ color: 0xf3d27a, metalness: 1, roughness: 0.2 }),
    beadN
  );
  for (let i = 0; i < beadN; i++) {
    const u = i / beadN;
    const y = BASE_Y + 0.5 + u * TREE_H * 0.88;
    const r = profileR(y) * 0.9 + 0.15;
    const a = u * TAU * 6.5 + 0.6;
    dummy.position.set(r * Math.cos(a), y - 0.05 * Math.sin(i), r * Math.sin(a));
    dummy.scale.setScalar(1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    beads.setMatrixAt(i, dummy.matrix);
  }
  beads.instanceMatrix.needsUpdate = true;
  decor.add(beads);

  // 3. String Lights (150 bulbs + additive halos + wire)
  const lights = new THREE.Group();
  world.add(lights);
  const bulbs: BulbItem[] = [];
  {
    const pts: THREE.Vector3[] = [];
    const N = 150;
    const cols = [0xfff1c9, 0xfff1c9, 0xfff1c9, 0xff4a4a, 0xffc65a, 0x6fb4ff, 0xff8ad0];
    const bg = new THREE.SphereGeometry(0.065, 12, 8);
    const gm = new THREE.SpriteMaterial({
      map: glowTexture,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    });
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const y = BASE_Y + 0.3 + u * TREE_H * 0.9;
      const r = profileR(y) * 1.05 + 0.28;
      const a = u * TAU * 8.5;
      const p = new THREE.Vector3(r * Math.cos(a), y - 0.05 * Math.sin(u * 80), r * Math.sin(a));
      pts.push(p);

      const c = cols[Math.floor(rng() * cols.length)];
      const b = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
      b.position.copy(p);
      lights.add(b);

      const spMat = gm.clone();
      spMat.color.setHex(c);
      const sp = new THREE.Sprite(spMat);
      sp.position.copy(p);
      sp.scale.setScalar(0.8);
      lights.add(sp);

      bulbs.push({ b, sp, ph: U(0, TAU), sp0: U(2.2, 4.2) });
    }
    gm.dispose();

    const wire = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 500, 0.012, 5),
      mats.std(0x0e2a14, { roughness: 0.6 })
    );
    lights.add(wire);
  }

  // 4. Golden Extruded Top Star
  const starG = new THREE.Group();
  starG.position.set(0, BASE_Y + TREE_H + 0.32, 0);
  world.add(starG);

  const starShape = new THREE.Shape();
  const R1 = 0.42;
  const R2 = 0.18;
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? R2 : R1;
    if (i) starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  starShape.closePath();

  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  starGeo.translate(0, 0, -0.06);

  const starMesh = new THREE.Mesh(
    starGeo,
    mats.shiny({
      color: 0xffd76a,
      metalness: 1,
      roughness: 0.22,
      emissive: 0x8a5a10,
      emissiveIntensity: 0.8,
    })
  );
  starMesh.castShadow = true;
  starG.add(starMesh);

  const starHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0xffe6a0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    })
  );
  starHalo.scale.setScalar(3);
  starG.add(starHalo);

  const starLight = new THREE.PointLight(0xffd98a, 1.2 * LIGHT_UNIT_SCALE, 6, 1.8);
  starLight.position.set(0, 0, 0.5);
  starG.add(starLight);

  // 5. Glowing 3D Cursive Sign ("TÊN MUỐN GHI")
  const signCanvas = mkCanvas(1024, 256);
  const signTex = toColorTexture(signCanvas);
  let currentSignText = initialSignText;
  const updateSignText = (text: string) => {
    currentSignText = text;
    drawSignOnCanvas(signCanvas, currentSignText, signTex);
  };
  updateSignText(initialSignText);

  if (typeof document !== "undefined" && document.fonts?.load) {
    document.fonts
      .load("700 100px 'Dancing Script'", currentSignText)
      .then(() => drawSignOnCanvas(signCanvas, currentSignText, signTex))
      .catch(() => {});
  }

  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.25, 0.82),
    new THREE.MeshBasicMaterial({
      map: signTex,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      opacity: 0,
    })
  );
  sign.position.set(0, 2.4, profileR(2.4) + 0.58);
  world.add(sign);

  // 6. Branch Sparkles (2 x 230 points)
  const sparkles = [0, 1].map((g) => {
    const n = 230;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const y = U(BASE_Y + 0.2, BASE_Y + TREE_H * 0.95);
      const r = profileR(y) * U(0.7, 1.02) + 0.05;
      const a = U(0, TAU);
      pos.set([r * Math.cos(a), y, r * Math.sin(a)], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const p = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: glowTexture,
        color: g ? 0xffd1e6 : 0xfff1c9,
        size: 0.2,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0,
      })
    );
    world.add(p);
    return p;
  });

  // 7. Rising Golden Fireflies (160 points)
  const FN = 160;
  const fPos = new Float32Array(FN * 3);
  const fireflyData: FireflyDatum[] = Array.from({ length: FN }, () => ({
    a: U(0, TAU),
    r: U(0.6, 3),
    y: U(0.2, 6),
    v: U(0.08, 0.3),
    ph: U(0, TAU),
  }));
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute("position", new THREE.BufferAttribute(fPos, 3));
  const fireflies = new THREE.Points(
    fGeo,
    new THREE.PointsMaterial({
      map: glowTexture,
      color: 0xffe2a8,
      size: 0.17,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0,
    })
  );
  fireflies.frustumCulled = false;
  world.add(fireflies);

  return {
    treeG,
    decor,
    lights,
    bulbs,
    starG,
    starHalo,
    sign,
    updateSignText,
    sparkles,
    fireflies,
    fireflyData,
  };
}
