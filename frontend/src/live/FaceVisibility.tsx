/**
 * Face Visibility panel on Live Monitoring (presentation only).
 * Shows the real face, cropped from the live webcam <video> at the box the recognition backend sent, with the
 * backend's own status, similarity and door chip. With no detected face: "No Face Detected". Nothing is invented here.
 */
import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { FaceDto } from "../api/types";
import { Icon } from "../components/Icon";
import { faceDoorChip, UNKNOWN_LABEL } from "../door/logic";
import type { DoorStatus } from "../door/useDoorStatus";
import { faceStyle } from "./logic";

/** the face the panel shows: the largest one in the frame */
export function mainFace(faces: FaceDto[]): FaceDto | null {
  return faces.reduce<FaceDto | null>((best, f) => (!best || f.box[2] * f.box[3] > best.box[2] * best.box[3] ? f : best), null);
}

function FaceCrop({ videoRef, face, frame }: { videoRef: { current: HTMLVideoElement | null }; face: FaceDto; frame: { w: number; h: number } }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef(face.box);
  box.current = face.box;
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const v = videoRef.current, c = canvas.current;
      if (!v || !c || !v.videoWidth || !frame.w) return;
      const k = v.videoWidth / frame.w; // the box is in the sent frame's pixels; the video may be larger
      const [x, y, w, h] = box.current;
      const side = Math.max(w, h) * 1.45 * k; // a little room around the face
      const cx = (x + w / 2) * k, cy = (y + h / 2) * k;
      const sx = Math.max(0, Math.min(v.videoWidth - side, cx - side / 2));
      const sy = Math.max(0, Math.min(v.videoHeight - side, cy - side / 2));
      const ctx = c.getContext("2d");
      if (ctx) ctx.drawImage(v, sx, sy, Math.min(side, v.videoWidth), Math.min(side, v.videoHeight), 0, 0, c.width, c.height);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [frame.w]);
  return <canvas ref={canvas} width={320} height={320} class="fv-crop" data-testid="face-crop" aria-label="Live face from the camera" />;
}

export function FaceVisibility({ videoRef, faces, frame, door, live, placeholder, badge }: {
  videoRef: { current: HTMLVideoElement | null };
  faces: FaceDto[];
  frame: { w: number; h: number } | undefined;
  door: DoorStatus;
  live: boolean;
  placeholder?: ComponentChildren;
  badge?: ComponentChildren;
}) {
  const face = live && frame ? mainFace(faces) : null;
  const s = face ? faceStyle(face) : null;
  const chip = face ? faceDoorChip(face, door.door, door.pendingIds) : null;
  const ok = face?.status === "recognized";
  return (
    <aside class={`face-visibility ${face ? `fv-${s!.tone}` : "fv-empty"}`} aria-label="Face visibility" aria-live="polite" data-testid="face-visibility">
      <div class="fv-head">
        <h3 class="fv-title">
          <span class={`fv-dot ${ok ? "fv-dot-ok" : ""}`}><Icon name={ok ? "check" : "camera"} size="0.8rem" strokeWidth={2.6} /></span>
          Face Visibility
        </h3>
        {badge}
      </div>
      <div class="fv-preview" style={s ? { "--c": s.color } : undefined}>
        {face && frame ? (
          // keeps the existing face-box / face-label / face-door hooks: same data, new place
          <div class="face-box fv-face" data-status={face.status} style={{ "--c": s!.color }}>
            <FaceCrop videoRef={videoRef} face={face} frame={frame} />
              <div class="fv-meta">
                {chip && <span class={`door-chip door-chip-${chip.tone} rounded-4 px-6 py-2`} data-testid="face-door">{chip.text}</span>}
                {face.similarity !== null && <span class="fv-sim" title="Cosine similarity from the ArcFace model">sim {face.similarity.toFixed(2)}</span>}
                {faces.length > 1 && <span class="fv-sim">{faces.length} faces</span>}
              </div>
            <div class="face-label fv-label">
              {face.status === "unknown" ? UNKNOWN_LABEL : s!.label}
              {ok && <Icon name="check" size="0.75rem" strokeWidth={3} />}
              {face.status === "unknown" && <Icon name="triangleAlert" size="0.75rem" strokeWidth={2.6} />}
            </div>
          </div>
        ) : live ? (
          <div class="fv-none" data-testid="no-face">
            <Icon name="camera" size="2.4rem" strokeWidth={1.6} />
            <span>No Face Detected</span>
          </div>
        ) : placeholder}
      </div>
    </aside>
  );
}
