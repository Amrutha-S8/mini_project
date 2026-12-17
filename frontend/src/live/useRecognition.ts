import { useEffect, useRef, useState } from "preact/hooks";
import { wsUrl } from "../api/client";
import type { CameraServerMsg, DetectionsMsg, VisionInfo } from "../api/types";
import { packFrame } from "./logic";

export type LinkStatus = "off" | "connecting" | "ready" | "offline";

export interface RecognitionState {
  link: LinkStatus;
  vision: VisionInfo | null;
  detections: (DetectionsMsg & { receivedAt: number }) | null;
  procFps: number; // frames the backend actually analysed per second
  latencyMs: number | null;
  lastError: string | null;
  enrolledFaces: number | null;
}

// 960 wide: the detector still runs at 640, but the face crop ArcFace sees keeps 1.5x the pixels (measured: faces 2-3 m
// away were recognised 8/11 instead of 5/11 with 640-wide frames). About 100-150 KB per JPEG, local network only.
const FRAME_WIDTH = 960;
const DEFAULT_INTERVAL_MS = 140; // about 7 fps until the backend sends the saved frame rate (Settings → Camera); one frame in flight at a time

/**
 * Streams frames from the live <video> to the backend (/ws/camera) and receives the backend's
 * detection / recognition / AccessEngine results. Nothing is computed or invented client-side.
 */
export function useRecognition(videoRef: { current: HTMLVideoElement | null }, active: boolean, cameraInfo: { label: string; width: number; height: number }) {
  const [state, setState] = useState<RecognitionState>({
    link: "off", vision: null, detections: null, procFps: 0, latencyMs: null, lastError: null, enrolledFaces: null,
  });
  const info = useRef(cameraInfo);
  info.current = cameraInfo;

  useEffect(() => {
    if (!active) {
      setState((s) => ({ ...s, link: "off", detections: null, procFps: 0 }));
      return;
    }
    let ws: WebSocket | null = null;
    let closed = false;
    let retry = 0;
    let reconnectTimer = 0;
    let seq = 0;
    let inFlight: { seq: number; at: number } | null = null;
    let ready = false;
    let processed = 0;
    let intervalMs = DEFAULT_INTERVAL_MS;
    let sendTimer = 0;
    const schedule = (ms: number) => {
      intervalMs = ms;
      window.clearInterval(sendTimer);
      sendTimer = window.setInterval(sendFrame, ms);
    };
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { alpha: false });

    const connect = () => {
      if (closed) return;
      setState((s) => ({ ...s, link: "connecting" }));
      ws = new WebSocket(wsUrl("/ws/camera"));
      ws.binaryType = "arraybuffer";
      ws.onopen = () => {
        retry = 0;
        ws!.send(JSON.stringify({ type: "hello", camera_id: "front-door", ...info.current, fps: 30 }));
      };
      ws.onmessage = (m) => {
        let msg: CameraServerMsg;
        try {
          msg = JSON.parse(m.data);
        } catch {
          return;
        }
        if (msg.type === "ready") {
          ready = true;
          if (typeof msg.frame_rate === "number" && msg.frame_rate >= 1 && Math.round(1000 / msg.frame_rate) !== intervalMs) schedule(Math.round(1000 / msg.frame_rate));
          setState((s) => ({ ...s, link: "ready", vision: msg.vision, enrolledFaces: msg.enrolled_faces, lastError: null }));
        } else if (msg.type === "detections") {
          if (inFlight && msg.seq === inFlight.seq) inFlight = null;
          processed++;
          setState((s) => ({
            ...s,
            vision: msg.vision,
            detections: { ...msg, receivedAt: performance.now() },
            latencyMs: msg.latency_ms,
            enrolledFaces: msg.enrolled_faces ?? s.enrolledFaces,
          }));
        } else if (msg.type === "error") {
          if (inFlight && msg.seq === inFlight.seq) inFlight = null;
          setState((s) => ({ ...s, lastError: msg.error }));
        }
      };
      ws.onclose = () => {
        ready = false;
        inFlight = null;
        setState((s) => ({ ...s, link: "offline", detections: null, procFps: 0 }));
        if (!closed) reconnectTimer = window.setTimeout(connect, Math.min(8000, 1000 * 2 ** retry++));
      };
    };

    const sendFrame = () => {
      const v = videoRef.current;
      if (!ready || !ws || ws.readyState !== WebSocket.OPEN || !v || v.readyState < 2 || !v.videoWidth || !ctx) return;
      if (inFlight && performance.now() - inFlight.at < 3000) return;
      const w = Math.min(FRAME_WIDTH, v.videoWidth); // never upscale a smaller camera picture (it adds no detail)
      canvas.width = w;
      canvas.height = Math.round((w * v.videoHeight) / v.videoWidth);
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
      const mySeq = ++seq;
      inFlight = { seq: mySeq, at: performance.now() };
      canvas.toBlob(
        async (blob) => {
          if (!blob || !ws || ws.readyState !== WebSocket.OPEN) {
            inFlight = null;
            return;
          }
          ws.send(packFrame(mySeq, Date.now() % 0xffffffff, await blob.arrayBuffer()));
        },
        "image/jpeg",
        0.8,
      );
    };

    connect();
    schedule(DEFAULT_INTERVAL_MS);
    const fpsTimer = window.setInterval(() => {
      const n = processed;
      processed = 0;
      setState((s) => ({ ...s, procFps: n }));
    }, 1000);
    return () => {
      closed = true;
      window.clearInterval(sendTimer);
      window.clearInterval(fpsTimer);
      window.clearTimeout(reconnectTimer);
      if (ws) ws.onclose = ws.onmessage = ws.onopen = null; // its late close event must not mark the next socket offline
      ws?.close();
    };
  }, [active]);

  return state;
}
