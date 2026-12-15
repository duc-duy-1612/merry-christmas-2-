import React, { useEffect, useRef, useState } from "react";
import { NoelEngine } from "../scene/NoelEngine";
import { SceneConfig } from "../types/scene";

interface StageCanvasProps {
  config: SceneConfig;
  paused: boolean;
  veilKey: number;
  veilProgressOverride: number | null;
  seed?: number;
  onEngineReady: (engine: NoelEngine) => void;
  onWeatherChange: (label: string) => void;
}

export const StageCanvas: React.FC<StageCanvasProps> = ({
  config,
  paused,
  veilKey,
  veilProgressOverride,
  seed,
  onEngineReady,
  onWeatherChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement>(null);
  const tintRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<NoelEngine | null>(null);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });

  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const bgCanvas = bgCanvasRef.current;
    const tintEl = tintRef.current;
    if (!canvas || !bgCanvas || !tintEl) return;

    try {
      const engine = new NoelEngine({
        canvas,
        bgCanvas,
        tintEl,
        initialConfig: config,
        seed,
        onWeatherChange,
        onContextLost: () =>
          setWebglError("Ngữ cảnh WebGL tạm thời bị gián đoạn. Đang chờ khôi phục..."),
        onContextRestored: () => setWebglError(null),
      });
      engineRef.current = engine;
      onEngineReady(engine);

      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch {
      setWebglError(
        "Trình duyệt không hỗ trợ WebGL hoặc GPU đang bị tắt. Vui lòng bật tăng tốc phần cứng để xem cây thông 3D."
      );
      return undefined;
    }
    // Engine initialized once per mount; subsequent config updates go through applyConfig()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.applyConfig(config);
  }, [config]);

  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!config.interactiveOrbit) return;
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    dragRef.current.x = e.clientX;
    dragRef.current.y = e.clientY;
    engineRef.current?.addOrbitDelta(dx, dy);
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const stageStyle: React.CSSProperties =
    config.backdropMode === "photo" && config.photoDataUrl
      ? { backgroundImage: `url(${config.photoDataUrl})` }
      : {};

  const veilStyle: React.CSSProperties | undefined =
    veilProgressOverride !== null
      ? {
          animation: "none",
          opacity: Math.max(0, Math.min(1, 1 - veilProgressOverride)),
          backdropFilter: `blur(${(26 * Math.max(0, 1 - veilProgressOverride)).toFixed(1)}px)`,
          WebkitBackdropFilter: `blur(${(26 * Math.max(0, 1 - veilProgressOverride)).toFixed(1)}px)`,
        }
      : undefined;

  return (
    <main
      id="stage"
      className={`stage${config.interactiveOrbit ? " stage--interactive" : ""}`}
      style={stageStyle}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      aria-label="Sân khấu cây thông Noel 3D"
    >
      <canvas id="bg" ref={bgCanvasRef} className="stage__bg" aria-hidden="true" />
      <div id="tint" ref={tintRef} className="stage__tint" aria-hidden="true" />
      <canvas id="gl" ref={canvasRef} className="stage__canvas" />
      <div
        id="veil"
        key={veilKey}
        className={`stage__veil${paused ? " stage__veil--paused" : ""}`}
        style={veilStyle}
        aria-hidden="true"
      />
      {webglError && (
        <div className="webgl-fallback" role="alert">
          <h1>Merry Christmas</h1>
          <p>{webglError}</p>
        </div>
      )}
    </main>
  );
};
