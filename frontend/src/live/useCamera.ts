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
}

const initial: CameraState = { status: "idle", error: null, width: 0, height: 0, fps: 0, label: "" };

/** Real laptop webcam via getUserMedia. Never substitutes an image or file. */
export function useCamera(videoRef: { current: HTMLVideoElement | null }) {
  const [state, setState] = useState<CameraState>(initial);
  const streamRef = useRef<MediaStream | null>(null);
  const frames = useRef(0);
  const gen = useRef(0); // each start()/stop() call; a slower, older start() must not keep a stream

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
      track.addEventListener("ended", () =>
        setState((s) => ({ ...s, status: "error", fps: 0, error: { kind: "busy", message: "The camera was disconnected or turned off." } })),
      );
      const v = videoRef.current!;
      v.srcObject = stream;
      await v.play();
      const st = track.getSettings();
      setState({
        status: "live",
        error: null,
        width: st.width ?? v.videoWidth,
        height: st.height ?? v.videoHeight,
        fps: 0,
        label: track.label || "Camera",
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

  useEffect(() => () => {
    gen.current++;
    release();
  }, []);

  return { state, start, stop };
}
