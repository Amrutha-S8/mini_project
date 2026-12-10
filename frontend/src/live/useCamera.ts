import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { describeCameraError, type CameraErrorKind } from "./logic";
import { getCameraDevice } from "./cameraDevice";

export type CameraStatus = "idle" | "starting" | "live" | "stopped" | "error";

export interface CameraState {
  status: CameraStatus;
  error: { kind: CameraErrorKind; message: string } | null;
  width: number;
  height: number;
  fps: number; // measured frames actually rendered by the video element
  label: string;
  /** what the browser reports this camera can do in low light (it differs per camera; nothing is assumed) */
  lowLight: LowLightInfo | null;
}

export interface LowLightInfo {
  /** "auto": continuous automatic exposure is on (we turn it on when the camera offers it); "fixed"; "not reported" */
  exposure: "auto" | "fixed" | "not reported";
  /** further controls the camera reports (exposure compensation, exposure time, ISO, brightness, torch): left as they are */
  controls: string[];
  /** an infrared camera is not available to the browser as a normal camera, so this is only a hint from the device name */
  irName: boolean;
}

const initial: CameraState = { status: "idle", error: null, width: 0, height: 0, fps: 0, label: "", lowLight: null };

/** Read the camera's low-light capabilities and switch on continuous automatic exposure when it is offered and off.
 * Gain, exposure time and ISO are not changed: a longer exposure makes faces blurry, and the camera's own automatic
 * exposure already balances them. Cameras that report nothing are left untouched. */
async function lowLightSetup(track: MediaStreamTrack): Promise<LowLightInfo> {
  type Caps = Record<string, unknown> & { exposureMode?: string[] };
  const caps = ((track as MediaStreamTrack & { getCapabilities?: () => Caps }).getCapabilities?.() ?? {}) as Caps;
  const settings = track.getSettings() as MediaTrackSettings & { exposureMode?: string };
  const modes = Array.isArray(caps.exposureMode) ? caps.exposureMode : [];
  let exposure: LowLightInfo["exposure"] = modes.length ? "fixed" : "not reported";
  if (modes.includes("continuous")) {
    if (settings.exposureMode !== "continuous") {
      try {
        await track.applyConstraints({ advanced: [{ exposureMode: "continuous" } as MediaTrackConstraintSet] });
      } catch { /* the camera refused: keep its own setting */ }
    }
    exposure = (track.getSettings() as { exposureMode?: string }).exposureMode === "continuous" || settings.exposureMode === "continuous" ? "auto" : "fixed";
  }
  const names: Record<string, string> = { exposureCompensation: "exposure compensation", exposureTime: "exposure time", iso: "ISO", brightness: "brightness", torch: "torch" };
  return { exposure, controls: Object.keys(names).filter((k) => k in caps).map((k) => names[k]), irName: /\b(ir|infra ?red)\b/i.test(track.label) };
}

/** Real laptop webcam via getUserMedia. Never substitutes an image or file. */
export function useCamera(videoRef: { current: HTMLVideoElement | null }) {
  const [state, setState] = useState<CameraState>(initial);
  const streamRef = useRef<MediaStream | null>(null);
  const frames = useRef(0);
  const gen = useRef(0); // each start()/stop() call; a slower, older start() must not keep a stream
  const retries = useRef(0); // automatic reconnect attempts since the camera was last live (back-off)

  const release = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  const start = useCallback(async () => {
    const my = ++gen.current;
    release();
    setState((s) => ({ ...s, status: "starting", error: null }));
    try {
      if (!window.isSecureContext) throw Object.assign(new Error("insecure"), { name: "InsecureContext" });
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error("unsupported"), { name: "Unsupported" });
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        // camera chosen on the Settings page (falls back to the default camera if it is not connected)
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }, ...(getCameraDevice() ? { deviceId: { ideal: getCameraDevice() } } : {}) },
      });
      if (my !== gen.current) {
        stream.getTracks().forEach((t) => t.stop()); // superseded by a newer Start/Refresh/Stop or unmount: turn the camera off
        return;
      }
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      track.addEventListener("ended", () => {
        if (my !== gen.current) return; // this stream was replaced or stopped on purpose
        release();
        setState((s) => ({ ...s, status: "error", fps: 0, error: { kind: "disconnected", message: "The camera was disconnected. Reconnecting when it is back…" } }));
      });
      const v = videoRef.current!;
      v.srcObject = stream;
      await v.play();
      const lowLight = await lowLightSetup(track).catch(() => null);
      const st = track.getSettings();
      retries.current = 0;
      setState({
        status: "live",
        error: null,
        width: st.width ?? v.videoWidth,
        height: st.height ?? v.videoHeight,
        fps: 0,
        label: track.label || "Camera",
        lowLight,
      });
    } catch (e) {
      if (my !== gen.current) return; // an older attempt failing must not stop the newer stream
      release();
      setState((s) => ({ ...s, status: "error", fps: 0, error: describeCameraError(e) }));
    }
  }, []);

  const stop = useCallback(() => {
    gen.current++;
    release();
    setState((s) => ({ ...s, status: "stopped", fps: 0 }));
  }, []);

  // measure real rendered FPS
  useEffect(() => {
    if (state.status !== "live") return;
    const v = videoRef.current as (HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number; cancelVideoFrameCallback?: (h: number) => void }) | null;
    if (!v) return;
    let handle = 0;
    let lastTime = -1;
    let raf = 0;
    const onFrame = () => {
      frames.current++;
      handle = v.requestVideoFrameCallback!(onFrame);
    };
    const onRaf = () => {
      if (v.currentTime !== lastTime) {
        lastTime = v.currentTime;
        frames.current++;
      }
      raf = requestAnimationFrame(onRaf);
    };
    if (v.requestVideoFrameCallback) handle = v.requestVideoFrameCallback(onFrame);
    else raf = requestAnimationFrame(onRaf);
    frames.current = 0;
    const iv = window.setInterval(() => {
      const fps = frames.current;
      frames.current = 0;
      setState((s) => (s.status === "live" ? { ...s, fps, width: v.videoWidth || s.width, height: v.videoHeight || s.height } : s));
    }, 1000);
    return () => {
      window.clearInterval(iv);
      if (handle && v.cancelVideoFrameCallback) v.cancelVideoFrameCallback(handle);
      cancelAnimationFrame(raf);
    };
  }, [state.status]);

  // Reconnect by itself after a disconnect: when a camera is plugged in again (devicechange) and on a slow timer
  // (2, 4, 8 … 30 s). A permission refusal or an insecure page is not retried: the user has to act on those.
  useEffect(() => {
    if (state.status !== "error" || !state.error || !["disconnected", "notfound", "busy"].includes(state.error.kind)) return;
    const retry = () => { if (!document.hidden) void start(); };
    const t = window.setTimeout(() => { retries.current++; retry(); }, Math.min(30000, 2000 * 2 ** retries.current));
    const md = navigator.mediaDevices;
    md?.addEventListener?.("devicechange", retry);
    return () => { window.clearTimeout(t); md?.removeEventListener?.("devicechange", retry); };
  }, [state.status, state.error?.kind]);

  useEffect(() => () => {
    gen.current++;
    release();
  }, []);

  return { state, start, stop };
}
