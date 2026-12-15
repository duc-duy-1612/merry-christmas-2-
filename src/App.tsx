import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LiveAnnouncer } from "./components/LiveAnnouncer";
import { StageCanvas } from "./components/StageCanvas";
import { NoelEngine } from "./scene/NoelEngine";
import {
  BackdropMode,
  CharacterMode,
  DEFAULT_SCENE_CONFIG,
  SceneConfig,
  WeatherMode,
} from "./types/scene";

function parseInitialParams(): {
  config: SceneConfig;
  initialTime: number | null;
  initialPaused: boolean;
  seed?: number;
  veilOverride: number | null;
} {
  const params = new URLSearchParams(window.location.search);
  const reducedMotion =
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

  const weatherParam = params.get("weather") as WeatherMode | null;
  const validWeather: WeatherMode[] = ["auto", "snow", "sun", "rainbow", "rain"];
  const weatherMode: WeatherMode =
    weatherParam && validWeather.includes(weatherParam) ? weatherParam : "auto";

  const backdropParam = params.get("backdrop") as BackdropMode | null;
  const validBackdrops: BackdropMode[] = ["midnight", "starry", "classic", "photo"];
  const backdropMode: BackdropMode =
    backdropParam && validBackdrops.includes(backdropParam)
      ? backdropParam
      : DEFAULT_SCENE_CONFIG.backdropMode;

  const charParam = params.get("chars") as CharacterMode | null;
  const characterMode: CharacterMode = charParam === "team4" ? "team4" : "classic";

  const signText = params.get("name") || DEFAULT_SCENE_CONFIG.signText;
  const tRaw = params.get("t");
  const initialTime = tRaw !== null && !Number.isNaN(Number(tRaw)) ? Number(tRaw) : null;
  const initialPaused = params.get("paused") === "1";
  const seedRaw = params.get("seed");
  const seed = seedRaw !== null && !Number.isNaN(Number(seedRaw)) ? Number(seedRaw) : undefined;
  const veilRaw = params.get("veil");
  const veilOverride =
    veilRaw !== null && !Number.isNaN(Number(veilRaw))
      ? Number(veilRaw)
      : initialTime !== null
        ? Math.min(1, initialTime / 2.8)
        : null;

  return {
    config: {
      ...DEFAULT_SCENE_CONFIG,
      signText,
      weatherMode,
      backdropMode,
      characterMode,
      reducedMotion,
    },
    initialTime,
    initialPaused,
    seed,
    veilOverride,
  };
}

export const App: React.FC = () => {
  const initial = useMemo(() => parseInitialParams(), []);
  const [config, setConfig] = useState<SceneConfig>(initial.config);
  const [paused, setPaused] = useState<boolean>(initial.initialPaused);
  const [muted, setMuted] = useState<boolean>(false);
  const [veilKey, setVeilKey] = useState<number>(0);
  const [veilOverride, setVeilOverride] = useState<number | null>(initial.veilOverride);
  const [announcement, setAnnouncement] = useState<string>("");

  const engineRef = useRef<NoelEngine | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pausedRef = useRef<boolean>(paused);
  const mutedRef = useRef<boolean>(muted);
  pausedRef.current = paused;
  mutedRef.current = muted;

  const tryPlayBgm = useCallback(() => {
    const bgm = audioRef.current;
    if (!bgm || mutedRef.current || pausedRef.current) return;
    bgm.play().catch(() => {});
  }, []);

  // Automatic looping background soundtrack: Wham! - Last Christmas (silent autoplay unlock on interaction)
  useEffect(() => {
    const bgm = new Audio(`${import.meta.env.BASE_URL}audio/last-christmas.mp3`);
    bgm.loop = true;
    bgm.volume = 0.85;
    bgm.preload = "auto";
    audioRef.current = bgm;

    const onCanPlay = () => tryPlayBgm();
    const onVisibility = () => {
      if (!document.hidden && bgm.paused) tryPlayBgm();
    };
    const onUnlock = () => {
      if (bgm.paused) tryPlayBgm();
    };

    bgm.addEventListener("canplaythrough", onCanPlay);
    document.addEventListener("visibilitychange", onVisibility);

    const retryId = window.setInterval(() => {
      if (bgm.paused && !mutedRef.current && !pausedRef.current) {
        tryPlayBgm();
      }
    }, 900);

    const unlockEvents = [
      "pointerdown",
      "pointerup",
      "touchstart",
      "touchend",
      "keydown",
      "click",
      "wheel",
    ] as const;
    unlockEvents.forEach((evt) => window.addEventListener(evt, onUnlock));

    if (!initial.initialPaused) {
      tryPlayBgm();
    }

    return () => {
      window.clearInterval(retryId);
      bgm.removeEventListener("canplaythrough", onCanPlay);
      document.removeEventListener("visibilitychange", onVisibility);
      unlockEvents.forEach((evt) => window.removeEventListener(evt, onUnlock));
      bgm.pause();
      bgm.src = "";
      audioRef.current = null;
    };
  }, [initial.initialPaused, tryPlayBgm]);

  // Subtle keyboard controls remain available without any visible UI clutter
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        setPaused((prev) => {
          const next = !prev;
          const bgm = audioRef.current;
          if (next) bgm?.pause();
          else if (bgm && !mutedRef.current) bgm.play().catch(() => {});
          return next;
        });
      } else if (e.key.toLowerCase() === "r") {
        setVeilOverride(null);
        setVeilKey((k) => k + 1);
        engineRef.current?.replay();
      } else if (e.key.toLowerCase() === "m") {
        setMuted((prev) => {
          const next = !prev;
          const bgm = audioRef.current;
          if (bgm) {
            bgm.muted = next;
            if (!next && bgm.paused && !pausedRef.current) bgm.play().catch(() => {});
          }
          return next;
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleEngineReady = useCallback(
    (engine: NoelEngine) => {
      engineRef.current = engine;
      if (initial.config.weatherMode !== "auto") {
        engine.setWeatherMode(initial.config.weatherMode, true);
      }
      if (initial.initialTime !== null) {
        engine.setTime(initial.initialTime);
      }
      if (initial.initialPaused) {
        engine.setPaused(true);
      }

      window.__NOEL_DEBUG__ = {
        setTime: (s: number) => engine.setTime(s),
        setWeatherMode: (mode: WeatherMode) => {
          setConfig((prev) => ({ ...prev, weatherMode: mode }));
          engine.setWeatherMode(mode, true);
        },
        setPaused: (p: boolean) => {
          setPaused(p);
          engine.setPaused(p);
        },
        setSignText: (txt: string) => {
          setConfig((prev) => ({ ...prev, signText: txt }));
          engine.setSignText(txt);
        },
        setBackdropMode: (mode: BackdropMode) => {
          setConfig((prev) => ({ ...prev, backdropMode: mode }));
          engine.setBackdropMode(mode);
        },
        setCharacterMode: (mode: CharacterMode) => {
          setConfig((prev) => ({ ...prev, characterMode: mode }));
          engine.setCharacterMode(mode);
        },
        setNavVisible: () => {},
        setVeilProgress: (p: number) => setVeilOverride(p),
        getSnapshot: () => engine.getSnapshot(),
      };
    },
    [initial.config.weatherMode, initial.initialPaused, initial.initialTime]
  );

  const handleWeatherChange = useCallback((label: string) => {
    setAnnouncement(`Thời tiết chuyển sang ${label}`);
  }, []);

  return (
    <>
      <StageCanvas
        config={config}
        paused={paused}
        veilKey={veilKey}
        veilProgressOverride={veilOverride}
        seed={initial.seed}
        onEngineReady={handleEngineReady}
        onWeatherChange={handleWeatherChange}
      />
      <LiveAnnouncer message={announcement} />
    </>
  );
};

export default App;
