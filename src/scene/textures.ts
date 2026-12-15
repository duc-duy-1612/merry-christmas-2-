import * as THREE from "three";
import { createRng, TAU } from "./math";

export function mkCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

export function toColorTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function createGlowTexture(stops?: Array<[number, string]>): THREE.CanvasTexture {
  const palette: Array<[number, string]> = stops ?? [
    [0, "rgba(255,255,255,1)"],
    [0.18, "rgba(255,255,255,.72)"],
    [0.5, "rgba(255,255,255,.16)"],
    [1, "rgba(255,255,255,0)"],
  ];
  const c = mkCanvas(128, 128);
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  palette.forEach(([p, col]) => gr.addColorStop(p, col));
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createFlakeTexture(crystal: boolean): THREE.CanvasTexture {
  const c = mkCanvas(64, 64);
  const g = c.getContext("2d")!;
  g.translate(32, 32);
  if (!crystal) {
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.42, "rgba(235,246,255,.72)");
    gr.addColorStop(1, "rgba(210,235,255,0)");
    g.fillStyle = gr;
    g.fillRect(-32, -32, 64, 64);
  } else {
    g.strokeStyle = "rgba(240,249,255,.96)";
    g.lineWidth = 2.0;
    g.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      g.rotate(Math.PI / 3);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, 26);
      g.moveTo(0, 13);
      g.lineTo(7, 19);
      g.moveTo(0, 13);
      g.lineTo(-7, 19);
      g.moveTo(0, 20);
      g.lineTo(4.5, 24);
      g.moveTo(0, 20);
      g.lineTo(-4.5, 24);
      g.stroke();
    }
  }
  return new THREE.CanvasTexture(c);
}

export function createFrondTexture(rng: () => number): THREE.CanvasTexture {
  const c = mkCanvas(256, 256);
  const g = c.getContext("2d")!;
  g.translate(128, 256);
  g.lineCap = "round";
  g.strokeStyle = "#261a10";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, -255);
  g.stroke();

  for (let i = 0; i < 92; i++) {
    const y = -4 - i * 2.75;
    const k = 1 - i / 108;
    const len = (24 + 88 * k) * (0.85 + rng() * 0.3);
    for (const sd of [-1, 1]) {
      const a = 0.48 + rng() * 0.42;
      const x2 = sd * len * Math.cos(a);
      const y2 = y - len * Math.sin(a);
      g.strokeStyle = `hsl(${128 + rng() * 20},${40 + rng() * 22}%,${11 + rng() * 15}%)`;
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(x2, y2);
      g.stroke();

      g.strokeStyle = `hsl(${122 + rng() * 26},${46 + rng() * 22}%,${24 + rng() * 20}%)`;
      g.lineWidth = 1.7;
      g.beginPath();
      g.moveTo(sd * len * 0.25 * Math.cos(a), y - len * 0.25 * Math.sin(a));
      g.lineTo(x2, y2);
      g.stroke();
    }
  }
  // Delicate moonlight frost dusting on outer needle tips
  for (let i = 0; i < 16; i++) {
    const y = -18 - rng() * 220;
    const spread = 24 + (1 - -y / 256) * 52;
    const x = (rng() - 0.5) * spread * 1.15;
    const rw = 8 + rng() * 14;
    const rh = 4 + rng() * 7;
    const gr = g.createRadialGradient(x, y, 1, x, y, rw);
    gr.addColorStop(0, "rgba(232,245,255,.72)");
    gr.addColorStop(0.55, "rgba(195,224,250,.38)");
    gr.addColorStop(1, "rgba(180,215,248,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(x, y, rw, rh, (rng() - 0.5) * 0.5, 0, TAU);
    g.fill();
  }
  return toColorTexture(c);
}

export function createBarkTexture(rng: () => number): THREE.CanvasTexture {
  const c = mkCanvas(128, 256);
  const g = c.getContext("2d")!;
  g.fillStyle = "#4a3322";
  g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 260; i++) {
    g.strokeStyle = `rgba(${(20 + rng() * 50) | 0},${(12 + rng() * 30) | 0},8,${0.2 + rng() * 0.4})`;
    g.lineWidth = 1 + rng() * 3;
    const x = rng() * 128;
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + 8, 80, x - 8, 170, x + 4, 256);
    g.stroke();
  }
  const t = toColorTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function createPaperTexture(
  base: string,
  kind: number,
  accent: string
): THREE.CanvasTexture {
  const c = mkCanvas(128, 128);
  const g = c.getContext("2d")!;
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = accent;
  g.strokeStyle = accent;
  if (kind === 0) {
    for (let i = -4; i < 12; i++) {
      g.globalAlpha = 0.5;
      g.fillRect(i * 16, 0, 6, 128);
    }
  } else if (kind === 1) {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        g.globalAlpha = 0.55;
        g.beginPath();
        g.arc(x * 16 + (y % 2) * 8 + 4, y * 16 + 8, 3.4, 0, TAU);
        g.fill();
      }
    }
  } else {
    g.globalAlpha = 0.6;
    g.lineWidth = 2;
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 3; x++) {
        g.save();
        g.translate(x * 44 + 22, y * 44 + 22);
        for (let i = 0; i < 3; i++) {
          g.rotate(Math.PI / 3);
          g.beginPath();
          g.moveTo(0, -11);
          g.lineTo(0, 11);
          g.stroke();
        }
        g.restore();
      }
    }
  }
  const t = toColorTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Delicate snowflake-embroidered crystal organza texture for Elsa's gown & flowing cape */
export function createIceLaceTexture(isCape: boolean): THREE.CanvasTexture {
  const c = mkCanvas(512, 512);
  const g = c.getContext("2d")!;
  const rng = createRng(isCape ? 77 : 53);

  // Iridescent ice-cyan to glacial-blue silk gradient
  const grad = g.createLinearGradient(0, 0, 0, 512);
  if (isCape) {
    grad.addColorStop(0, "rgba(185, 234, 255, 0.72)");
    grad.addColorStop(0.55, "rgba(145, 214, 252, 0.58)");
    grad.addColorStop(0.88, "rgba(208, 243, 255, 0.44)");
    grad.addColorStop(1, "rgba(235, 250, 255, 0.14)");
  } else {
    grad.addColorStop(0, "#74c5f2");
    grad.addColorStop(0.32, "#5cb4ea");
    grad.addColorStop(0.75, "#8dd7fa");
    grad.addColorStop(1, "#c8eeff");
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);

  // Subtle vertical pleated sheen lines
  for (let x = 0; x < 512; x += 16) {
    g.fillStyle = x % 32 === 0 ? "rgba(255,255,255,0.08)" : "rgba(35,95,165,0.08)";
    g.fillRect(x, 0, 8, 512);
  }

  // Draw crisp embroidered snowflakes
  const drawSnowflake = (cx: number, cy: number, radius: number, alpha: number) => {
    g.save();
    g.translate(cx, cy);
    g.strokeStyle = `rgba(245, 252, 255, ${alpha})`;
    g.lineWidth = Math.max(1.2, radius * 0.08);
    g.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      g.rotate(Math.PI / 3);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, radius);
      g.moveTo(0, radius * 0.52);
      g.lineTo(radius * 0.28, radius * 0.72);
      g.moveTo(0, radius * 0.52);
      g.lineTo(-radius * 0.28, radius * 0.72);
      g.stroke();
    }
    g.restore();
  };

  const count = isCape ? 26 : 18;
  for (let i = 0; i < count; i++) {
    const cx = 30 + rng() * 452;
    const cy = 40 + rng() * 430;
    const rad = isCape ? 10 + rng() * 24 : 8 + rng() * 16;
    drawSnowflake(cx, cy, rad, 0.35 + rng() * 0.5);
  }

  // Fine diamond frost sparkles
  for (let i = 0; i < 160; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const r = 1 + rng() * 2.2;
    g.fillStyle = `rgba(255, 255, 255, ${0.3 + rng() * 0.65})`;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }

  // Luminous frost border near hem
  const hemGrad = g.createLinearGradient(0, 440, 0, 512);
  hemGrad.addColorStop(0, "rgba(230,248,255,0)");
  hemGrad.addColorStop(0.65, "rgba(235,250,255,0.45)");
  hemGrad.addColorStop(1, "rgba(255,255,255,0.7)");
  g.fillStyle = hemGrad;
  g.fillRect(0, 440, 512, 72);

  return toColorTexture(c);
}

export function createGroundTextures(rng: () => number): {
  alphaMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const ac = mkCanvas(256, 256);
  const g = ac.getContext("2d")!;
  const gr = g.createRadialGradient(128, 128, 16, 128, 128, 128);
  gr.addColorStop(0, "#ffffff");
  gr.addColorStop(0.42, "#d8d8d8");
  gr.addColorStop(0.75, "#424242");
  gr.addColorStop(1, "#000000");
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);

  const bc = mkCanvas(256, 256);
  const b = bc.getContext("2d")!;
  b.fillStyle = "#808080";
  b.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const r = 4 + rng() * 16;
    const l = (100 + rng() * 100) | 0;
    const gg = b.createRadialGradient(x, y, 0, x, y, r);
    gg.addColorStop(0, `rgba(${l},${l},${l},.5)`);
    gg.addColorStop(1, "rgba(128,128,128,0)");
    b.fillStyle = gg;
    b.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  const alphaMap = new THREE.CanvasTexture(ac);
  return { alphaMap, bumpMap };
}

/** Draw sparkling 4-point star glint helper */
function drawStarGlint(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  alpha = 0.9
): void {
  g.save();
  g.translate(x, y);
  g.globalAlpha = alpha;
  const halo = g.createRadialGradient(0, 0, 0, 0, 0, size * 1.4);
  halo.addColorStop(0, color);
  halo.addColorStop(0.35, "rgba(180,225,255,0.45)");
  halo.addColorStop(1, "rgba(180,225,255,0)");
  g.fillStyle = halo;
  g.beginPath();
  g.arc(0, 0, size * 1.4, 0, TAU);
  g.fill();

  g.fillStyle = "#ffffff";
  g.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const tipX = Math.cos(a) * size * 1.5;
    const tipY = Math.sin(a) * size * 1.5;
    const midA = a + Math.PI / 4;
    const inX = Math.cos(midA) * size * 0.16;
    const inY = Math.sin(midA) * size * 0.16;
    if (i === 0) g.moveTo(tipX, tipY);
    else g.lineTo(tipX, tipY);
    g.lineTo(inX, inY);
  }
  g.closePath();
  g.fill();
  g.restore();
}

/** Luxurious Champagne-Gold & Ice-Pearl illuminated 3D cursive sign ("Minh Như") */
export function drawSignOnCanvas(
  canvas: HTMLCanvasElement,
  text: string,
  texture: THREE.CanvasTexture
): void {
  const g = canvas.getContext("2d")!;
  g.clearRect(0, 0, canvas.width, canvas.height);
  const safeText = text.trim() || "Minh Như";
  const baseSize =
    safeText.length > 13
      ? Math.max(88, Math.floor(164 * (13 / safeText.length)))
      : 164;

  g.font = `700 ${baseSize}px 'Dancing Script','Segoe Script','Brush Script MT','Apple Chancery',cursive`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";

  // Soft outer celestial cyan + warm champagne glow layers
  const layers: Array<[number, string, string]> = [
    [48, "rgba(110, 195, 255, 0.92)", "rgba(130, 210, 255, 0.85)"],
    [22, "rgba(255, 214, 140, 0.95)", "rgba(255, 224, 165, 0.9)"],
    [6, "rgba(255, 255, 255, 0.95)", "rgba(255, 255, 255, 1)"],
  ];

  for (const [blur, shadowCol, fillCol] of layers) {
    g.shadowColor = shadowCol;
    g.shadowBlur = blur;
    g.fillStyle = fillCol;
    g.fillText(safeText, 512, 134, 920);
  }

  // Crisp metallic pearl-champagne front fill
  g.shadowBlur = 10;
  g.shadowColor = "rgba(255, 232, 180, 0.9)";
  const textGrad = g.createLinearGradient(0, 56, 0, 206);
  textGrad.addColorStop(0, "#ffffff");
  textGrad.addColorStop(0.55, "#fff4d9");
  textGrad.addColorStop(1, "#cbeaff");
  g.fillStyle = textGrad;
  g.fillText(safeText, 512, 134, 920);

  // Delicate star glints framing the name
  const metrics = g.measureText(safeText);
  const halfW = Math.min(430, metrics.width * 0.52);
  drawStarGlint(g, 512 - halfW - 22, 114, 14, "#ffffff", 0.95);
  drawStarGlint(g, 512 + halfW + 24, 110, 16, "#ffe8b0", 0.95);
  drawStarGlint(g, 512 + halfW * 0.42, 72, 9, "#b8e4ff", 0.8);

  texture.needsUpdate = true;
}

export function createRayTexture(): THREE.CanvasTexture {
  const c = mkCanvas(64, 256);
  const g = c.getContext("2d")!;
  const vGrad = g.createLinearGradient(0, 0, 0, 256);
  vGrad.addColorStop(0, "rgba(255,244,205,0)");
  vGrad.addColorStop(0.07, "rgba(255,244,205,.88)");
  vGrad.addColorStop(1, "rgba(255,244,205,0)");
  g.fillStyle = vGrad;
  g.fillRect(0, 0, 64, 256);

  g.globalCompositeOperation = "destination-in";
  const hGrad = g.createLinearGradient(0, 0, 64, 0);
  hGrad.addColorStop(0, "rgba(255,255,255,0)");
  hGrad.addColorStop(0.22, "rgba(255,255,255,1)");
  hGrad.addColorStop(0.78, "rgba(255,255,255,1)");
  hGrad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = hGrad;
  g.fillRect(0, 0, 64, 256);
  return new THREE.CanvasTexture(c);
}

export function createRainbowTexture(): THREE.CanvasTexture {
  const c = mkCanvas(1024, 512);
  const g = c.getContext("2d")!;
  const cx = 512;
  const cy = 500;
  const cols = [
    "255,70,90",
    "255,160,60",
    "255,235,80",
    "110,220,120",
    "90,170,255",
    "140,110,235",
  ];
  g.filter = "blur(5px)";
  cols.forEach((col, i) => {
    g.strokeStyle = `rgba(${col},.8)`;
    g.lineWidth = 22;
    g.beginPath();
    g.arc(cx, cy, 440 - i * 21, Math.PI, 0);
    g.stroke();
  });
  return toColorTexture(c);
}

/**
 * Midnight Arctic Christmas Night Sky — inspired by user's midnight blue-black
 * Christmas landscape with luminous crescent moon, 4-point star flares, snow-capped
 * alpine mountains, and moonlit distant pine silhouettes.
 */
export function drawMidnightNoelBackdrop(
  canvas: HTMLCanvasElement,
  w: number,
  h: number,
  dpr = 1
): void {
  const cw = Math.max(2, Math.floor(w));
  const ch = Math.max(2, Math.floor(h));
  const scale = Math.min(Math.max(1, dpr), 2);
  canvas.width = Math.max(2, Math.floor(cw * scale));
  canvas.height = Math.max(2, Math.floor(ch * scale));
  const g = canvas.getContext("2d")!;
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.clearRect(0, 0, cw, ch);
  const r = createRng(2512);
  const isPortrait = ch > cw;

  // 1. Deep Midnight Blue-Black to Luminous Arctic Horizon gradient
  const sky = g.createLinearGradient(0, 0, 0, ch);
  sky.addColorStop(0, "#01040c");
  sky.addColorStop(0.24, "#030c1f");
  sky.addColorStop(0.5, "#081c3e");
  sky.addColorStop(0.7, "#163f76");
  sky.addColorStop(0.81, "#3772ae");
  sky.addColorStop(0.9, "#1c3d69");
  sky.addColorStop(1, "#09172d");
  g.fillStyle = sky;
  g.fillRect(0, 0, cw, ch);

  // 2. Soft Arctic Moonlight Horizon Glow
  const horizonGlow = g.createRadialGradient(
    cw * 0.48,
    ch * 0.8,
    cw * 0.04,
    cw * 0.48,
    ch * 0.8,
    Math.max(cw, ch) * 0.56
  );
  horizonGlow.addColorStop(0, "rgba(130, 196, 255, 0.34)");
  horizonGlow.addColorStop(0.45, "rgba(54, 118, 192, 0.16)");
  horizonGlow.addColorStop(1, "rgba(8, 22, 52, 0)");
  g.fillStyle = horizonGlow;
  g.fillRect(0, 0, cw, ch);

  // 3. Subtle Cosmic Blue Nebula / Aurora Wisps
  for (let i = 0; i < 4; i++) {
    const nx = cw * (0.2 + i * 0.22);
    const ny = ch * (0.22 + (i % 2) * 0.14);
    const nr = Math.max(cw, ch) * (0.18 + r() * 0.12);
    const ng = g.createRadialGradient(nx, ny, 0, nx, ny, nr);
    ng.addColorStop(0, "rgba(70, 155, 245, 0.09)");
    ng.addColorStop(0.6, "rgba(25, 80, 160, 0.04)");
    ng.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.fillStyle = ng;
    g.fillRect(nx - nr, ny - nr, nr * 2, nr * 2);
  }

  // 4. Giant Glowing Crescent Moon (upper-left sky, perfectly circular on both desktop & mobile)
  const moonX = cw * (isPortrait ? 0.27 : 0.27);
  const moonY = ch * (isPortrait ? 0.16 : 0.19);
  const moonR = Math.min(cw, ch) * (isPortrait ? 0.135 : 0.135);

  // Outer atmospheric moon aura
  const moonAura = g.createRadialGradient(moonX, moonY, moonR * 0.3, moonX, moonY, moonR * 2.8);
  moonAura.addColorStop(0, "rgba(155, 215, 255, 0.36)");
  moonAura.addColorStop(0.38, "rgba(65, 145, 235, 0.14)");
  moonAura.addColorStop(1, "rgba(5, 18, 46, 0)");
  g.fillStyle = moonAura;
  g.beginPath();
  g.arc(moonX, moonY, moonR * 2.8, 0, TAU);
  g.fill();

  // Translucent dark-side lunar sphere outline
  g.save();
  const darkMoonGrad = g.createRadialGradient(
    moonX - moonR * 0.35,
    moonY + moonR * 0.25,
    moonR * 0.1,
    moonX,
    moonY,
    moonR
  );
  darkMoonGrad.addColorStop(0, "rgba(108, 174, 238, 0.28)");
  darkMoonGrad.addColorStop(0.6, "rgba(24, 62, 120, 0.22)");
  darkMoonGrad.addColorStop(1, "rgba(160, 220, 255, 0.32)");
  g.fillStyle = darkMoonGrad;
  g.beginPath();
  g.arc(moonX, moonY, moonR, 0, TAU);
  g.fill();

  // Luminous crescent rim using offscreen mask
  const mc = mkCanvas(Math.ceil(moonR * 2.6), Math.ceil(moonR * 2.6));
  const mg = mc.getContext("2d")!;
  const mcx = mc.width / 2;
  const mcy = mc.height / 2;
  const cresGrad = mg.createRadialGradient(
    mcx - moonR * 0.55,
    mcy + moonR * 0.35,
    moonR * 0.1,
    mcx,
    mcy,
    moonR * 1.15
  );
  cresGrad.addColorStop(0, "#ffffff");
  cresGrad.addColorStop(0.45, "#d8f2ff");
  cresGrad.addColorStop(0.85, "#74bdf5");
  cresGrad.addColorStop(1, "rgba(90, 170, 245, 0.2)");
  mg.fillStyle = cresGrad;
  mg.beginPath();
  mg.arc(mcx, mcy, moonR, 0, TAU);
  mg.fill();

  // Carve inner shadow offset to top-right so bottom-left crescent glows brightly
  mg.globalCompositeOperation = "destination-out";
  mg.beginPath();
  mg.arc(mcx + moonR * 0.26, mcy - moonR * 0.2, moonR * 0.94, 0, TAU);
  mg.fill();

  g.shadowColor = "rgba(165, 228, 255, 0.95)";
  g.shadowBlur = moonR * 0.28;
  g.drawImage(mc, moonX - mcx, moonY - mcy);
  g.restore();

  // Subtle sparkles inside moon glow
  drawStarGlint(g, moonX + moonR * 0.32, moonY - moonR * 0.22, 6, "#d4f1ff", 0.85);
  drawStarGlint(g, moonX + moonR * 0.1, moonY + moonR * 0.12, 4.5, "#ffffff", 0.75);

  // 5. Dense Starfield & 4-Point Celestial Flares
  const starCount = Math.floor((cw * ch) / 1450);
  for (let i = 0; i < starCount; i++) {
    const sx = r() * cw;
    const sy = r() * ch * 0.76;
    const fadeY = 1 - Math.pow(sy / (ch * 0.78), 2.4);
    const sz = 0.55 + Math.pow(r(), 3.2) * 2.1;
    const alpha = (0.18 + r() * 0.78) * Math.max(0.08, fadeY);
    const tint = r() > 0.7 ? "190,228,255" : r() > 0.88 ? "255,244,218" : "255,255,255";
    g.fillStyle = `rgba(${tint},${alpha.toFixed(3)})`;
    g.beginPath();
    g.arc(sx, sy, sz, 0, TAU);
    g.fill();
  }

  // Highlighted 4-point cross star flares
  for (let i = 0; i < 18; i++) {
    const sx = r() * cw;
    const sy = ch * (0.05 + r() * 0.58);
    drawStarGlint(g, sx, sy, 4 + r() * 6.5, r() > 0.35 ? "#d8f0ff" : "#fff2d6", 0.55 + r() * 0.4);
  }

  // 6. Distant Snow-Capped Alpine Mountain Ranges (far + near layers)
  const drawMountainRange = (
    baseY: number,
    amp: number,
    peaks: number,
    fillTop: string,
    fillBot: string,
    snowHighlight: boolean
  ) => {
    const pts: Array<[number, number]> = [];
    const step = cw / peaks;
    for (let i = 0; i <= peaks; i++) {
      const px = i * step;
      const centerDip = 1 - 0.32 * Math.exp(-Math.pow((i / peaks - 0.5) * 3.2, 2));
      const py = baseY - (0.25 + r() * 0.75) * amp * centerDip;
      pts.push([px, py]);
    }
    g.beginPath();
    g.moveTo(0, ch);
    g.lineTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      g.lineTo(pts[i][0], pts[i][1]);
    }
    g.lineTo(cw, ch);
    g.closePath();
    const mgGrad = g.createLinearGradient(0, baseY - amp, 0, ch);
    mgGrad.addColorStop(0, fillTop);
    mgGrad.addColorStop(1, fillBot);
    g.fillStyle = mgGrad;
    g.fill();

    if (snowHighlight) {
      g.save();
      g.strokeStyle = "rgba(190, 226, 255, 0.36)";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        g.lineTo(pts[i][0], pts[i][1]);
      }
      g.stroke();
      g.restore();
    }
  };

  drawMountainRange(ch * 0.78, ch * 0.13, 18, "#295488", "#0c2244", true);
  drawMountainRange(ch * 0.82, ch * 0.1, 24, "#1a3c6b", "#081833", true);

  // 7. Distant Silhouette Snow-Frosted Pine Forest along horizon
  const drawMiniPine = (x: number, baseY: number, hPine: number, alpha: number) => {
    g.save();
    g.translate(x, baseY);
    g.fillStyle = `rgba(10, 28, 56, ${alpha})`;
    const tiers = 4;
    for (let t = 0; t < tiers; t++) {
      const ty = -hPine * (0.2 + t * 0.21);
      const tw = hPine * (0.36 - t * 0.075);
      const th = hPine * 0.34;
      g.beginPath();
      g.moveTo(0, ty - th);
      g.lineTo(-tw, ty);
      g.lineTo(tw, ty);
      g.closePath();
      g.fill();

      // Moonlit snow cap on left edge of each branch tier
      g.fillStyle = `rgba(182, 220, 250, ${alpha * 0.55})`;
      g.beginPath();
      g.moveTo(0, ty - th);
      g.lineTo(-tw * 0.72, ty - th * 0.28);
      g.lineTo(tw * 0.25, ty - th * 0.45);
      g.closePath();
      g.fill();
      g.fillStyle = `rgba(10, 28, 56, ${alpha})`;
    }
    g.restore();
  };

  const pineCount = Math.floor(cw / 26);
  for (let i = 0; i < pineCount; i++) {
    const px = (i + r() * 0.8) * (cw / pineCount);
    // Keep center valley slightly lower to frame the 3D hero tree cleanly
    const distFromCenter = Math.abs(px / cw - 0.5);
    const scale = distFromCenter > 0.34 ? 1.15 + r() * 0.9 : 0.45 + r() * 0.45;
    const py = ch * (0.835 + (r() - 0.5) * 0.025);
    drawMiniPine(px, py, ch * 0.055 * scale, 0.82);
  }

  // 8. Rolling Moonlit Blue-White Snow Valley at bottom
  const drawSnowHill = (yStart: number, yMid: number, yEnd: number, topCol: string, botCol: string) => {
    g.beginPath();
    g.moveTo(0, ch);
    g.lineTo(0, yStart);
    g.bezierCurveTo(cw * 0.3, yMid, cw * 0.68, yEnd, cw, yStart + ch * 0.02);
    g.lineTo(cw, ch);
    g.closePath();
    const hg = g.createLinearGradient(0, Math.min(yStart, yMid, yEnd), 0, ch);
    hg.addColorStop(0, topCol);
    hg.addColorStop(0.55, botCol);
    hg.addColorStop(1, "#08162b");
    g.fillStyle = hg;
    g.fill();
  };

  drawSnowHill(ch * 0.83, ch * 0.88, ch * 0.81, "#6ea8d8", "#1d4272");
  drawSnowHill(ch * 0.88, ch * 0.84, ch * 0.91, "#4e86be", "#0e2446");

  // Soft dark vignette at outer bottom edges to keep foreground depth crisp
  const vig = g.createRadialGradient(
    cw * 0.5,
    ch * 0.5,
    Math.min(cw, ch) * 0.38,
    cw * 0.5,
    ch * 0.5,
    Math.max(cw, ch) * 0.72
  );
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(1,5,16,0.45)");
  g.fillStyle = vig;
  g.fillRect(0, 0, cw, ch);
}

export function drawNightBackdrop(
  canvas: HTMLCanvasElement,
  w: number,
  h: number,
  dpr = 1
): void {
  const cw = Math.max(2, Math.floor(w));
  const ch = Math.max(2, Math.floor(h));
  const scale = Math.min(Math.max(1, dpr), 2);
  canvas.width = Math.max(2, Math.floor(cw * scale));
  canvas.height = Math.max(2, Math.floor(ch * scale));
  const g = canvas.getContext("2d")!;
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.clearRect(0, 0, cw, ch);
  const r = createRng(11);
  const sky = g.createLinearGradient(0, 0, 0, ch);
  sky.addColorStop(0, "#02020a");
  sky.addColorStop(0.55, "#07061a");
  sky.addColorStop(0.85, "#110a22");
  sky.addColorStop(1, "#1b0f29");
  g.fillStyle = sky;
  g.fillRect(0, 0, cw, ch);

  const count = Math.floor((cw * ch) / 7000);
  for (let i = 0; i < count; i++) {
    g.fillStyle = `rgba(255,240,255,${0.15 + r() * 0.5})`;
    g.fillRect(r() * cw, r() * ch * 0.6, 1.3, 1.3);
  }
  const hg = g.createRadialGradient(cw * 0.5, ch * 0.92, 0, cw * 0.5, ch * 0.92, Math.max(cw, ch) * 0.5);
  hg.addColorStop(0, "rgba(140,60,110,.2)");
  hg.addColorStop(1, "rgba(140,60,110,0)");
  g.fillStyle = hg;
  g.fillRect(0, 0, cw, ch);
}
