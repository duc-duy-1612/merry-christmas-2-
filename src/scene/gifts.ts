import * as THREE from "three";
import { MaterialFactory } from "./environment";
import { createPaperTexture } from "./textures";

interface GiftSpec {
  deg: number;
  dist: number;
  sz: [number, number, number];
  yaw: number;
  base: string;
  kind: number;
  acc: string;
  rib: number;
}

// Placed outside lowest pine boughs (tree outer edge ~2.75) and strictly inside character tracks (Santa R=4.10, Elsa R=5.15).
// Note: +Z (front facing viewer) is deg=90; front-left/front-right gifts stay clearly visible around the tree base.
const GIFT_SPECS: GiftSpec[] = [
  { deg: 60, dist: 3.12, sz: [0.64, 0.52, 0.56], yaw: 24, base: "#f4b6c8", kind: 0, acc: "#fff1d6", rib: 0xf6e3b4 },
  { deg: 92, dist: 3.18, sz: [0.52, 0.68, 0.52], yaw: -14, base: "#b9d6f4", kind: 1, acc: "#ffffff", rib: 0xe0b44a },
  { deg: 124, dist: 3.1, sz: [0.7, 0.48, 0.58], yaw: 36, base: "#d9c4f2", kind: 2, acc: "#ffffff", rib: 0xffffff },
  { deg: 22, dist: 3.08, sz: [0.52, 0.44, 0.52], yaw: 12, base: "#ffd9bd", kind: 0, acc: "#e88aa8", rib: 0xe46f98 },
  { deg: 158, dist: 3.08, sz: [0.58, 0.52, 0.58], yaw: -28, base: "#bfe6d8", kind: 1, acc: "#ffffff", rib: 0xf6e3b4 },
  { deg: 245, dist: 3.06, sz: [0.5, 0.42, 0.5], yaw: 20, base: "#f9d1dc", kind: 2, acc: "#ffffff", rib: 0xe0b44a },
  { deg: 315, dist: 3.06, sz: [0.54, 0.46, 0.52], yaw: -22, base: "#cce4ff", kind: 1, acc: "#fff5d6", rib: 0xe0b44a },
];

export interface GiftItem {
  group: THREE.Group;
  h0: number;
}

export interface GiftsBundle {
  giftsG: THREE.Group;
  items: GiftItem[];
}

export function createGifts(world: THREE.Group, mats: MaterialFactory): GiftsBundle {
  const giftsG = new THREE.Group();
  world.add(giftsG);
  const items: GiftItem[] = [];

  const bowGeo = new THREE.TorusGeometry(0.1, 0.032, 10, 20);
  const knotGeo = new THREE.SphereGeometry(0.05, 12, 10);

  GIFT_SPECS.forEach(({ deg, dist, sz, yaw, base, kind, acc, rib }) => {
    const g = new THREE.Group();
    const a = (deg * Math.PI) / 180;
    const h0 = sz[1] / 2;
    g.position.set(Math.cos(a) * dist, h0, Math.sin(a) * dist);
    g.rotation.y = (yaw * Math.PI) / 180;

    const box = new THREE.Mesh(
      new THREE.BoxGeometry(sz[0], sz[1], sz[2]),
      mats.std(0xffffff, { map: createPaperTexture(base, kind, acc), roughness: 0.42 })
    );
    box.castShadow = true;
    box.receiveShadow = true;
    g.add(box);

    const rm = mats.shiny({ color: rib, roughness: 0.3, metalness: 0.4, envMapIntensity: 0.9 });
    const w = 0.075;
    const bands: Array<[number, number, number]> = [
      [sz[0] + 0.012, sz[1] + 0.012, w],
      [w, sz[1] + 0.012, sz[2] + 0.012],
      [sz[0] + 0.012, w, sz[2] + 0.012],
    ];
    for (const [bx, by, bz] of bands) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(bx, by, bz), rm);
      r.castShadow = true;
      g.add(r);
    }

    for (const sg of [-1, 1]) {
      const loop = new THREE.Mesh(bowGeo, rm);
      loop.position.set(sg * 0.1, sz[1] / 2 + 0.05, 0);
      loop.rotation.set(0, 0, sg * 0.9);
      loop.scale.set(1, 1.3, 1);
      loop.castShadow = true;
      g.add(loop);
    }

    const knot = new THREE.Mesh(knotGeo, rm);
    knot.position.y = sz[1] / 2 + 0.05;
    g.add(knot);

    giftsG.add(g);
    items.push({ group: g, h0 });
  });

  return { giftsG, items };
}
