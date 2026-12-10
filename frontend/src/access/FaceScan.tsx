/**
 * Guided multi-angle face scan (front, left, right, up, down), like phone face unlock set-up.
 *
 * The webcam frame is sent to POST /api/enroll/scan-check about three times a second. The backend finds the face,
 * works out from its landmarks which way the head is turned, and answers with a short instruction. When an angle
 * has been held for a moment, that exact frame is kept. Front, left and right are needed; up and down are optional
 * (Finish now). Nothing is stored until the member is registered or saved, and the backend checks every frame again then. The camera stops when the scan finishes or is cancelled.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { api, ApiError } from "../api/client";
import type { FaceScanAngles } from "../api/types";
import { Icon } from "../components/Icon";
import { useCamera } from "../live/useCamera";
import { fitWithin, frameFromVideo, photoFromScan, SCAN_FRAME_SIDE, type SelectedPhoto } from "./photo";
import { applyCheck, canFinishEarly, currentAngle, initialScan, REQUIRED_STEPS, SCAN_STEPS, scanAngles, scanDone, slow, STEP_LABEL, type ScanAngle, type ScanState } from "./scan";

export interface FaceScanResult {
  front: SelectedPhoto;
  angles: FaceScanAngles;
}

const GAP_MS = 120; // pause between checks (each check also waits for the backend)
const ARROW: Partial<Record<ScanAngle, { icon: "arrowLeft" | "arrowRight" | "arrowUp"; cls: string }>> = {
  // the preview is mirrored, so the person's left is the left of the screen
  left: { icon: "arrowLeft", cls: "left-6 top-1/2 -translate-y-1/2" },
  right: { icon: "arrowRight", cls: "right-6 top-1/2 -translate-y-1/2" },
  up: { icon: "arrowUp", cls: "top-6 left-1/2 -translate-x-1/2" },
  down: { icon: "arrowUp", cls: "bottom-6 left-1/2 -translate-x-1/2 rotate-180" },
};

export function FaceScan({ onDone, onCancel }: { onDone: (r: FaceScanResult) => void; onCancel: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const cam = useCamera(videoRef);
  const [scan, setScan] = useState<ScanState>(() => initialScan(Date.now()));
  const [accepted, setAccepted] = useState(false);
  const [fatal, setFatal] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [testDouble, setTestDouble] = useState(false);
  const [thumbs, setThumbs] = useState<Partial<Record<ScanAngle, string>>>({});
  const [run, setRun] = useState(0); // bump to restart the loop
  const finishNow = useRef(false); // Finish now: stop after front, left, right
  const wake = useRef<(() => void) | null>(null);
  const live = cam.state.status === "live";

  useEffect(() => {
    cam.start();
    boxRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }); // the camera and its instruction in view
    return cam.stop;
  }, []);
  const thumbUrls = useRef<string[]>([]);
  const dropThumbs = () => {
    thumbUrls.current.forEach((u) => URL.revokeObjectURL(u));
    thumbUrls.current = [];
  };
  useEffect(() => dropThumbs, []);

  // the check loop: one request at a time, stops on unmount, restart, error or completion
  useEffect(() => {
    if (!live || fatal) return;
    let stopped = false;
    finishNow.current = false;
    let state = initialScan(Date.now());
    setScan(state);
    dropThumbs();
    setThumbs({});
    const loop = async () => {
      while (!stopped && !scanDone(state) && !(finishNow.current && canFinishEarly(state))) {
        const angle = currentAngle(state)!;
        try {
          const frame = await frameFromVideo(videoRef.current!);
          const r = await api.scanCheck(frame, angle, state.frontPitch);
          if (stopped) return;
          setTestDouble(r.test_double);
          setNote(null);
          const next = applyCheck(state, r, frame, Date.now());
          setAccepted(r.ok);
          if (next.step !== state.step) {
            const url = URL.createObjectURL(frame);
            thumbUrls.current.push(url);
            setThumbs((t) => ({ ...t, [angle]: url }));
          }
          state = next;
          setScan(next);
        } catch (e) {
          if (stopped) return;
          if (e instanceof ApiError && (e.status === 503 || e.status === 401)) {
            setFatal(e.status === 503 ? `${e.message}. Use Upload Photo or Capture Photo instead.` : e.message);
            return;
          }
          setNote(e instanceof ApiError && e.status === 0 ? "Backend offline: retrying…" : (e as Error).message);
        }
        await new Promise<void>((r) => { wake.current = r; setTimeout(r, GAP_MS); });
      }
      if (stopped) return;
      const angles = scanAngles(state);
      const v = videoRef.current;
      if (angles && state.captured.front && v) {
        const { w, h } = fitWithin(v.videoWidth, v.videoHeight, SCAN_FRAME_SIDE);
        cam.stop();
        onDone({ front: photoFromScan(state.captured.front, w, h), angles });
      }
    };
    loop();
    return () => {
      stopped = true;
    };
  }, [live, fatal, run]);

  const angle = currentAngle(scan);
  const arrow = angle ? ARROW[angle] : undefined;
  return (
    <div class="grid gap-8" data-testid="face-scan" ref={boxRef}>
      <div class="am-cam relative overflow-hidden rounded-10 bg-[#01040f]">
        <video ref={videoRef} class={`am-cam-video h-full w-full object-cover ${live ? "" : "invisible"}`} muted playsInline autoplay aria-label="Face scan camera preview" />
        {live && !fatal && (
          <>
            <div class={`am-face-guide pointer-events-none absolute top-1/2 left-1/2 h-[72%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] ${accepted ? "am-face-guide-ok" : ""}`} aria-hidden="true" />
            {arrow && <Icon name={arrow.icon} size="2rem" class={`am-scan-arrow pointer-events-none absolute ${arrow.cls}`} aria-hidden="true" />}
            {testDouble && <div class="absolute top-6 left-6 rounded-6 bg-[#b3261e] px-6 py-2 text-10 font-bold text-white">TEST DOUBLE: not real face recognition</div>}
            <div class="am-scan-caption absolute inset-x-0 bottom-0 px-10 py-6 text-center text-14 font-semibold text-white" aria-live="polite" data-testid="scan-hint">
              {angle ? `${Math.min(scan.step + 1, SCAN_STEPS.length)} of ${SCAN_STEPS.length} · ${scan.hint}${scan.step >= REQUIRED_STEPS ? " (optional)" : ""}` : "Face scan complete"}
            </div>
          </>
        )}
        {!live && (
          <div class="absolute inset-0 grid place-items-center p-12 text-center text-12">
            {cam.state.status === "error" ? <span class="text-bad">{cam.state.error?.message}</span> : "Waiting for camera permission…"}
          </div>
        )}
      </div>

      <ol class="m-0 flex list-none flex-wrap gap-6 p-0" aria-label="Face scan progress">
        {SCAN_STEPS.map((a, i) => {
          const done = i < scan.step;
          const now = i === scan.step;
          return (
            <li key={a} data-scan-step={a} data-state={done ? "done" : now ? "current" : "todo"}
              class={`am-scan-step flex items-center gap-4 rounded-full px-8 py-3 text-11 font-semibold ${done ? "am-scan-step-done" : now ? "am-scan-step-now" : ""}`}>
              {thumbs[a] ? <img src={thumbs[a]} alt="" class="h-18 w-18 rounded-full object-cover" /> : null}
              {done ? <Icon name="check" size="0.8rem" /> : null}
              {STEP_LABEL[a]}{i >= REQUIRED_STEPS ? <span class="font-normal opacity-70"> (optional)</span> : null}
            </li>
          );
        })}
      </ol>

      {fatal ? (
        <p class="am-error m-0 rounded-8 px-10 py-6 text-12" role="alert" data-testid="scan-error">{fatal}</p>
      ) : (
        <div>
          {note && <div class="am-warn-text text-11">{note}</div>}
          {slow(scan, Date.now()) && (
            <div class="text-11 text-(color:--text-muted)">Taking a while? Use bright, even light, keep your whole face in the oval, and move slowly.</div>
          )}
        </div>
      )}

      <div class="flex flex-wrap gap-8">
        {fatal === null && canFinishEarly(scan) && (
          <button type="button" class="am-btn am-btn-primary" data-testid="scan-finish" onClick={() => { finishNow.current = true; wake.current?.(); }}>
            <Icon name="check" size="0.95rem" /> Finish now</button>
        )}
        {(fatal === null && scan.step > 0) && (
          <button type="button" class="am-btn" onClick={() => setRun((n) => n + 1)}><Icon name="refreshCw" size="0.95rem" /> Start over</button>
        )}
        {cam.state.status === "error" && <button type="button" class="am-btn" onClick={cam.start}><Icon name="refreshCw" size="0.95rem" /> Try again</button>}
        <button type="button" class="am-btn" onClick={onCancel}>Cancel scan</button>
        <span class="self-center text-11 text-(color:--text-muted)">
          {canFinishEarly(scan) ? "Front, left and right are done. Up and down are optional: press Finish now, or keep going." : "Keep your face inside the oval and follow the arrow."}</span>
      </div>
    </div>
  );
}
