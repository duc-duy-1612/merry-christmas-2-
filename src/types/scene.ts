export type WeatherMode = "auto" | "snow" | "sun" | "rainbow" | "rain";

export type BackdropMode = "midnight" | "starry" | "classic" | "photo";

export type CharacterMode = "classic" | "team4";

export interface WeatherMix {
  snow: number;
  rain: number;
  sun: number;
}

export interface SceneConfig {
  signText: string;
  weatherMode: WeatherMode;
  backdropMode: BackdropMode;
  photoDataUrl: string | null;
  characterMode: CharacterMode;
  interactiveOrbit: boolean;
  reducedMotion: boolean;
}

export interface SceneSnapshot {
  t: number;
  paused: boolean;
  weather: WeatherMix;
  weatherLabel: string;
  fps: number;
}

export interface NoelDebugAPI {
  setTime: (seconds: number) => void;
  setWeatherMode: (mode: WeatherMode) => void;
  setPaused: (paused: boolean) => void;
  setSignText: (text: string) => void;
  setBackdropMode: (mode: BackdropMode) => void;
  setCharacterMode: (mode: CharacterMode) => void;
  setNavVisible: (visible: boolean) => void;
  setVeilProgress: (progress: number) => void;
  getSnapshot: () => SceneSnapshot;
}

declare global {
  interface Window {
    __NOEL_DEBUG__?: NoelDebugAPI;
  }
}

export const DEFAULT_SCENE_CONFIG: SceneConfig = {
  signText: "Minh Như",
  weatherMode: "auto",
  backdropMode: "midnight",
  photoDataUrl: null,
  characterMode: "classic",
  interactiveOrbit: true,
  reducedMotion: false,
};
