import { useEffect, useRef, useState } from "preact/hooks";
import type { HoloScene, HoloStatus, HoloTheme } from "./HoloScene";

const MODEL_URL = "./models/LeePerrySmith.glb";

/** Mounts the Three.js scanner. Equivalent to an R3F <Canvas> host: owns the lifecycle, not the drawing. */
export function HologramStage({ theme, active, scanning }: { theme: HoloTheme; active: boolean; scanning: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<HoloScene | null>(null);
  const [status, setStatus] = useState<HoloStatus>({ state: "loading" });

  useEffect(() => {
    let cancelled = false;
    const el = host.current!;
    const probe = document.createElement("canvas");
    if (!probe.getContext("webgl2")) {
      setStatus({ state: "error", message: "WebGL 2 is not available in this browser." });
      return;
    }
    // Code-split three.js so the dashboard chrome paints first.
    import("./HoloScene").then(({ HoloScene }) => {
      if (cancelled) return;
      scene.current = new HoloScene(el, { modelUrl: MODEL_URL, theme, onStatus: setStatus });
      scene.current.setScanning(scanningRef.current);
    });
    return () => {
      cancelled = true;
      scene.current?.dispose();
      scene.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => scene.current?.setTheme(theme), [theme]);
  useEffect(() => scene.current?.setActive(active), [active]);
  const scanningRef = useRef(scanning);
  scanningRef.current = scanning;
  useEffect(() => scene.current?.setScanning(scanning), [scanning]);

  return (
    <div class="stage" aria-label="Animated 3D holographic face scanner" role="img">
      <div ref={host} class="absolute inset-0" data-holo-status={status.state} data-scanning={scanning} />
      {status.state !== "ready" && (
        <div class="pointer-events-none absolute inset-0 grid place-items-center">
          <div class="rounded-8 px-12 py-6 text-12 text-(color:--text-muted)">
            {status.state === "loading" ? "Initialising face scanner…" : `3D scanner unavailable: ${status.message}`}
          </div>
        </div>
      )}
    </div>
  );
}
