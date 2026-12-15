import * as THREE from "three";
import {
  BackdropMode,
  CharacterMode,
  SceneConfig,
  SceneSnapshot,
  WeatherMode,
} from "../types/scene";
import { createCharacters } from "./characters";
import {
  createGround,
  createLightingRig,
  createMaterialFactory,
  LIGHT_UNIT_SCALE,
} from "./environment";
import { createGifts } from "./gifts";
import { clamp, createRng, easeBack, HT, sstep } from "./math";
import {
  createGlowTexture,
  drawMidnightNoelBackdrop,
  drawNightBackdrop,
} from "./textures";
import { createTreeAndDecor } from "./tree";
import { CN, createWeatherSystem, RN, SN } from "./weather";

export interface NoelEngineOptions {
  canvas: HTMLCanvasElement;
  bgCanvas: HTMLCanvasElement;
  tintEl: HTMLDivElement;
  initialConfig: SceneConfig;
  seed?: number;
  onWeatherChange?: (label: string) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

const CAM_TARGET = new THREE.Vector3(0, 2.1, 0);

export class NoelEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly world: THREE.Group;
  private readonly tintEl: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly bgCanvas: HTMLCanvasElement;

  private readonly mats: ReturnType<typeof createMaterialFactory>;
  private readonly lightsRig: ReturnType<typeof createLightingRig>;
  private readonly ground: ReturnType<typeof createGround>;
  private readonly tree: ReturnType<typeof createTreeAndDecor>;
  private readonly gifts: ReturnType<typeof createGifts>;
  private readonly characters: ReturnType<typeof createCharacters>;
  private readonly weather: ReturnType<typeof createWeatherSystem>;
  private readonly fog: THREE.FogExp2;

  private config: SceneConfig;
  private t = 0;
  private paused = false;
  private hidden = false;
  private lastNow: number | null = null;
  private rafId: number | null = null;
  private camD = 24;
  private spx = 9;
  private lastWeatherLabel = "Tuyết rơi";
  private fps = 60;
  private orbitYaw = 0;
  private orbitPitch = 0;
  private targetOrbitYaw = 0;
  private targetOrbitPitch = 0;
  private disposed = false;

  private readonly onWeatherChange?: (label: string) => void;
  private readonly onContextLost?: () => void;
  private readonly onContextRestored?: () => void;

  constructor(opts: NoelEngineOptions) {
    this.canvas = opts.canvas;
    this.bgCanvas = opts.bgCanvas;
    this.tintEl = opts.tintEl;
    this.config = { ...opts.initialConfig };
    this.onWeatherChange = opts.onWeatherChange;
    this.onContextLost = opts.onContextLost;
    this.onContextRestored = opts.onContextRestored;

    const rng = createRng(opts.seed);

    THREE.ColorManagement.enabled = true;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x102546, 0);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.5, 120);
    this.world = new THREE.Group();
    this.scene.add(this.world);

    this.mats = createMaterialFactory(this.renderer);
    this.lightsRig = createLightingRig(this.scene);
    this.ground = createGround(this.world, this.mats, rng);

    const glowTex = createGlowTexture();
    this.tree = createTreeAndDecor(
      this.world,
      this.mats,
      glowTex,
      rng,
      this.config.signText
    );
    this.gifts = createGifts(this.world, this.mats);
    this.characters = createCharacters(this.world, this.mats, glowTex, rng);
    this.weather = createWeatherSystem(this.world, glowTex, rng);

    this.applyBackdrop(this.config.backdropMode);
    this.weather.setMode(this.config.weatherMode, false);

    this.handleResize = this.handleResize.bind(this);
    this.handleVisibility = this.handleVisibility.bind(this);
    this.handleContextLost = this.handleContextLost.bind(this);
    this.handleContextRestored = this.handleContextRestored.bind(this);
    this.frame = this.frame.bind(this);

    window.addEventListener("resize", this.handleResize);
    window.addEventListener("orientationchange", this.handleResize);
    document.addEventListener("visibilitychange", this.handleVisibility);
    this.canvas.addEventListener("webglcontextlost", this.handleContextLost, false);
    this.canvas.addEventListener("webglcontextrestored", this.handleContextRestored, false);

    this.fit();
    this.step(0);
    this.rafId = requestAnimationFrame(this.frame);
  }

  public fit(): void {
    const w = Math.max(1, Math.floor(window.innerWidth));
    const h = Math.max(1, Math.floor(window.innerHeight));
    const a = w / h;

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);

    this.redrawSky(w, h);

    const f = a < 0.6 ? 0.31 : a < 1.2 ? 0.39 : 0.47;
    this.camD = Math.max(6.4 / (f * 2 * HT), 5.6 / (HT * a));
    this.camera.aspect = a;
    this.camera.setViewOffset(w, h, 0, -h * (0.43 - f / 2), w, h);
    this.camera.updateProjectionMatrix();

    this.spx = clamp((this.camD + 6) * HT * a * 1.05, 7, 16);
    const k = (this.spx / 9) * (this.spx / 9);
    const snowN = Math.min(SN, Math.floor(5200 * k));
    const crN = Math.min(CN, Math.floor(420 * k));
    const rainN = Math.min(RN, Math.floor(1050 * k));
    this.weather.reseed(this.spx, snowN, crN, rainN);
  }

  private redrawSky(w: number, h: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.scene.background = null;
    if (this.config.backdropMode === "midnight") {
      this.bgCanvas.style.display = "block";
      drawMidnightNoelBackdrop(this.bgCanvas, w, h, dpr);
    } else if (this.config.backdropMode === "starry") {
      this.bgCanvas.style.display = "block";
      drawNightBackdrop(this.bgCanvas, w, h, dpr);
    } else {
      this.bgCanvas.style.display = "none";
    }
  }

  public applyConfig(next: SceneConfig): void {
    const prev = this.config;
    this.config = { ...next };

    if (prev.signText !== next.signText) {
      this.tree.updateSignText(next.signText);
    }
    if (prev.weatherMode !== next.weatherMode) {
      this.weather.setMode(next.weatherMode, false);
    }
    if (prev.backdropMode !== next.backdropMode) {
      this.applyBackdrop(next.backdropMode);
    }
    if (!next.interactiveOrbit) {
      this.targetOrbitYaw = 0;
      this.targetOrbitPitch = 0;
    }
  }

  private applyBackdrop(mode: BackdropMode): void {
    this.redrawSky(
      Math.max(1, Math.floor(window.innerWidth)),
      Math.max(1, Math.floor(window.innerHeight))
    );
    this.ground.setBackdropStyle(mode);
    this.fog.color.setHex(mode === "midnight" ? 0x0b1f3f : mode === "starry" ? 0x0a0814 : 0x8fa4c4);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public replay(): void {
    this.t = 0;
    this.targetOrbitYaw = 0;
    this.targetOrbitPitch = 0;
    this.weather.reset();
    this.characters.reset();
    this.step(0);
    this.renderer.render(this.scene, this.camera);
  }

  public addOrbitDelta(dx: number, dy: number): void {
    if (!this.config.interactiveOrbit) return;
    this.targetOrbitYaw = clamp(this.targetOrbitYaw + dx * 0.0055, -1.45, 1.45);
    this.targetOrbitPitch = clamp(this.targetOrbitPitch + dy * 0.003, -0.22, 0.36);
  }

  public setWeatherMode(mode: WeatherMode, snap = false): void {
    this.config.weatherMode = mode;
    this.weather.setMode(mode, snap);
    this.step(0);
    this.renderer.render(this.scene, this.camera);
  }

  public setSignText(text: string): void {
    this.config.signText = text;
    this.tree.updateSignText(text);
    this.renderer.render(this.scene, this.camera);
  }

  public setBackdropMode(mode: BackdropMode): void {
    this.config.backdropMode = mode;
    this.applyBackdrop(mode);
    this.renderer.render(this.scene, this.camera);
  }

  public setCharacterMode(mode: CharacterMode): void {
    this.config.characterMode = mode;
    this.step(0);
    this.renderer.render(this.scene, this.camera);
  }

  public setTime(seconds: number): void {
    const target = Math.max(0, seconds);
    const subSteps = 12;
    const dt = 0.033;
    this.t = Math.max(0, target - subSteps * dt);
    for (let i = 0; i < subSteps; i++) {
      this.step(dt);
    }
    this.t = target;
    this.step(0);
    this.renderer.render(this.scene, this.camera);
  }

  public getSnapshot(): SceneSnapshot {
    return {
      t: Number(this.t.toFixed(3)),
      paused: this.paused,
      weather: this.weather.getMix(),
      weatherLabel: this.lastWeatherLabel,
      fps: Math.round(this.fps),
    };
  }

  private step(dt: number): void {
    this.t += dt;
    const t = this.t;
    const reduced = this.config.reducedMotion;

    const gT = sstep(0.15, 2.6, t);
    const tr = 1 - Math.pow(1 - clamp((t - 0.15) / 2.3, 0, 1), 3);
    this.tree.treeG.scale.set(0.35 + 0.65 * tr, tr + 0.001, 0.35 + 0.65 * tr);
    this.tree.treeG.visible = t > 0.12;

    const dr = sstep(1.6, 3.1, t);
    this.tree.decor.scale.setScalar(Math.max(0.001, dr));
    this.tree.decor.visible = dr > 0;

    const lt = sstep(1.9, 3.4, t);
    this.tree.lights.visible = lt > 0;

    const sr = easeBack((t - 2.6) / 1);
    this.tree.starG.scale.setScalar(Math.max(0.001, sr));

    this.tree.sign.material.opacity = sstep(3.0, 3.8, t);
    this.tree.sign.position.y = 2.4 + Math.sin(t * 1.3) * (reduced ? 0.01 : 0.04);

    const gg = clamp((t - 2.3) / 1.1, 0, 1);
    this.gifts.items.forEach((item, i) => {
      const k = clamp(gg * 1.4 - i * 0.08, 0, 1);
      item.group.position.y = item.h0 + (1 - easeBack(k)) * 6 * (k < 1 ? 1 : 0);
    });
    // Gifts stay stationary once landed (no spinning)
    this.gifts.giftsG.rotation.y = 0;
    this.gifts.giftsG.visible = t > 2.3;

    const wx = this.weather.update(t, dt, reduced);
    if (wx.label !== this.lastWeatherLabel) {
      this.lastWeatherLabel = wx.label;
      this.onWeatherChange?.(wx.label);
    }

    const { key, hemi, warm, pinkL, blueL } = this.lightsRig;
    const mode = this.config.backdropMode;
    if (mode === "midnight") {
      key.intensity = ((0.85 + 0.85 * gT) * (1 - 0.35 * wx.rain) + wx.sun * 1.1) * LIGHT_UNIT_SCALE;
      key.color.setRGB(0.86 + 0.14 * wx.sun, 0.93 - 0.04 * wx.sun, 1 - 0.16 * wx.sun);
      hemi.intensity = (0.62 * (1 - 0.25 * wx.rain) + wx.sun * 0.2) * LIGHT_UNIT_SCALE;
      warm.intensity = 1.9 * lt * (1 + 0.3 * wx.rain) * LIGHT_UNIT_SCALE;
      pinkL.intensity = 0.6 * lt * LIGHT_UNIT_SCALE;
      blueL.intensity = 0.75 * lt * LIGHT_UNIT_SCALE;
      (this.ground.baseGlow.material as THREE.MeshBasicMaterial).opacity =
        0.52 * lt * (0.85 + 0.15 * Math.sin(t * 1.5));
    } else if (mode === "starry") {
      key.intensity = ((0.6 + 0.6 * gT) * (1 - 0.35 * wx.rain) + wx.sun * 0.9) * LIGHT_UNIT_SCALE;
      key.color.setRGB(1, 0.62 + 0.2 * wx.sun, 0.4 + 0.3 * wx.sun);
      hemi.intensity = (0.5 * (1 - 0.2 * wx.rain) + wx.sun * 0.15) * LIGHT_UNIT_SCALE;
      warm.intensity = 1.6 * lt * (1 + 0.35 * wx.rain) * LIGHT_UNIT_SCALE;
      pinkL.intensity = 0.9 * lt * LIGHT_UNIT_SCALE;
      blueL.intensity = 0.7 * lt * LIGHT_UNIT_SCALE;
      (this.ground.baseGlow.material as THREE.MeshBasicMaterial).opacity =
        0.6 * lt * (0.8 + 0.2 * Math.sin(t * 1.6));
    } else {
      key.intensity = ((0.9 + 1.2 * gT) * (1 - 0.45 * wx.rain) + wx.sun * 1.4) * LIGHT_UNIT_SCALE;
      key.color.setRGB(1, 0.94 - 0.1 * wx.sun, 0.86 - 0.25 * wx.sun);
      hemi.intensity = (0.5 * (1 - 0.3 * wx.rain) + wx.sun * 0.25) * LIGHT_UNIT_SCALE;
      warm.intensity = 1.4 * lt * (1 + 0.35 * wx.rain) * LIGHT_UNIT_SCALE;
      pinkL.intensity = 0.5 * lt * LIGHT_UNIT_SCALE;
      blueL.intensity = 0.5 * lt * LIGHT_UNIT_SCALE;
    }

    this.renderer.toneMappingExposure = 1.06 - 0.06 * wx.rain + 0.08 * wx.sun;
    this.fog.density = 0.008 * wx.rain;
    this.tintEl.style.background = `radial-gradient(ellipse at 90% 0%,rgba(255,222,150,${(
      0.46 * wx.sun
    ).toFixed(3)}),rgba(255,222,150,0) 70%),rgba(20,45,88,${(0.15 * wx.rain).toFixed(3)})`;

    const twinkleFreq = reduced ? 0.3 : 1;
    for (const b of this.tree.bulbs) {
      const f = 0.7 + 0.3 * Math.sin(t * b.sp0 * twinkleFreq + b.ph);
      b.sp.material.opacity = Math.min(1, f * 1.15) * lt;
      b.sp.scale.setScalar(0.55 + 0.45 * f);
      b.b.visible = lt > 0.05;
    }

    const sp = Math.sin(t * 2.6 * twinkleFreq) * 0.5 + 0.5;
    this.tree.starHalo.material.opacity = (0.65 + 0.35 * sp) * sr;
    this.tree.starHalo.scale.setScalar(2.7 + 1.2 * sp);
    this.tree.starG.rotation.y = Math.sin(t * 0.6 * twinkleFreq) * 0.5;
    warm.position.y = 2.4 + Math.sin(t * 1.7) * 0.12;

    this.tree.sparkles.forEach((p, idx) => {
      (p.material as THREE.PointsMaterial).opacity =
        lt * (0.15 + 0.85 * Math.max(0, Math.sin(t * 2.6 * twinkleFreq + idx * Math.PI)));
    });

    const fp = this.tree.fireflies.geometry.attributes.position.array as Float32Array;
    this.tree.fireflyData.forEach((f, i) => {
      f.y += f.v * dt * (reduced ? 0.35 : 1);
      if (f.y > 6.5) f.y = 0.2;
      const r = f.r + Math.sin(t * 0.5 + f.ph) * 0.2;
      const a = f.a + t * 0.05;
      fp[i * 3] = r * Math.cos(a);
      fp[i * 3 + 1] = f.y;
      fp[i * 3 + 2] = r * Math.sin(a);
    });
    this.tree.fireflies.geometry.attributes.position.needsUpdate = true;
    (this.tree.fireflies.material as THREE.PointsMaterial).opacity = 0.85 * sstep(3, 4, t);

    this.characters.update(t, dt, this.config.characterMode, reduced);

    const damp = Math.min(1, dt * 6 || 1);
    this.orbitYaw += (this.targetOrbitYaw - this.orbitYaw) * damp;
    this.orbitPitch += (this.targetOrbitPitch - this.orbitPitch) * damp;

    const baseSway = Math.sin(t * 0.22) * (reduced ? 0.2 : 0.65);
    if (Math.abs(this.orbitYaw) < 0.001 && Math.abs(this.orbitPitch) < 0.001) {
      this.camera.position.set(baseSway, CAM_TARGET.y + this.camD * 0.19, this.camD * 0.98);
      this.camera.lookAt(CAM_TARGET.x + Math.sin(t * 0.22) * 0.1, CAM_TARGET.y, 0);
    } else {
      const dist = this.camD * 0.98;
      const yaw = this.orbitYaw;
      const cx = Math.sin(yaw) * dist + baseSway * 0.45;
      const cz = Math.cos(yaw) * dist;
      const cy = CAM_TARGET.y + this.camD * (0.19 + this.orbitPitch * 0.45);
      this.camera.position.set(cx, cy, cz);
      this.camera.lookAt(CAM_TARGET.x, CAM_TARGET.y, 0);
    }
  }

  private frame(now: number): void {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.frame);
    if (this.hidden) {
      this.lastNow = now;
      return;
    }

    const rawDt = this.lastNow === null ? 0 : (now - this.lastNow) / 1000;
    this.lastNow = now;
    if (rawDt > 0.001) {
      this.fps = this.fps * 0.9 + (1 / rawDt) * 0.1;
    }

    const dt = this.paused ? 0 : Math.min(0.05, rawDt);
    this.step(dt);
    this.renderer.render(this.scene, this.camera);
  }

  private handleResize(): void {
    this.fit();
  }

  private handleVisibility(): void {
    this.hidden = document.hidden;
    if (!this.hidden) {
      this.lastNow = null;
    }
  }

  private handleContextLost(e: Event): void {
    e.preventDefault();
    this.hidden = true;
    this.onContextLost?.();
  }

  private handleContextRestored(): void {
    this.hidden = false;
    this.lastNow = null;
    this.fit();
    this.onContextRestored?.();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);

    window.removeEventListener("resize", this.handleResize);
    window.removeEventListener("orientationchange", this.handleResize);
    document.removeEventListener("visibilitychange", this.handleVisibility);
    this.canvas.removeEventListener("webglcontextlost", this.handleContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this.handleContextRestored);

    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => this.disposeMaterial(m));
      } else if (mat) {
        this.disposeMaterial(mat);
      }
    });

    this.mats.disposeEnv();
    this.renderer.dispose();
  }

  private disposeMaterial(mat: THREE.Material): void {
    const record = mat as unknown as Record<string, unknown>;
    for (const val of Object.values(record)) {
      if (val instanceof THREE.Texture) {
        val.dispose();
      }
    }
    mat.dispose();
  }
}
