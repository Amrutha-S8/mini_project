/**
 * Simplified front-facing Trusted Friend camera scan and name registration panel.
 *
 * Step 1 (Scanning): Automatically activates camera, checks front face visibility/quality via
 *   POST /api/enroll/scan-check, and captures 3 clear front-facing frames with ZERO left/right turns
 *   and NO manual capture button.
 * Step 2 (Name Registration): Shows one input ("Enter Trusted Friend Name") and one button ("ENTER"),
 *   announcing "Photo captured successfully. Please enter your name." once via the centralized announcer.
 *   Only completes registration when both enrollment and name saving succeed.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "../components/Icon";
import { api } from "../api/client";
import type { TrustedEnrollmentDto, TrustedFriendDto } from "../api/types";
import { PHRASES } from "../door/logic";
import { useCamera } from "../live/useCamera";
import { announce } from "../voice/announcer";

const REQUIRED_FRAMES = 3;

function captureFrame(video: HTMLVideoElement): Promise<Blob | null> {
  if (!video.videoWidth || !video.videoHeight) return Promise.resolve(null);
  const w = Math.min(640, video.videoWidth);
  const h = Math.round((w / video.videoWidth) * video.videoHeight);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  ctx.drawImage(video, 0, 0, w, h);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.9));
}

export function TrustedFriendScan({
  enrollment,
  sharedVideoRef,
  onDone,
  onCancelled,
}: {
  enrollment: TrustedEnrollmentDto;
  sharedVideoRef?: { current: HTMLVideoElement | null };
  onDone: (tf: TrustedFriendDto, enr: TrustedEnrollmentDto) => void;
  onCancelled: (enr: TrustedEnrollmentDto) => void;
}) {
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const usingShared = Boolean(
    sharedVideoRef?.current && sharedVideoRef.current.readyState >= 2 && sharedVideoRef.current.videoWidth > 0,
  );
  const cam = useCamera(localVideoRef);
  const [frames, setFrames] = useState<Blob[]>([]);
  const [hint, setHint] = useState("Look directly at the camera.");
  const [name, setName] = useState(enrollment.visitor_name ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<"cancel" | "retry" | null>(null);
  const [run, setRun] = useState(0);
  const aliveRef = useRef(true);

  const capturedDone = frames.length >= REQUIRED_FRAMES;

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  // Automatically start the local camera only when Live Monitoring's camera is not already live.
  useEffect(() => {
    if (usingShared || error || capturedDone) return;
    cam.start();
    return () => cam.stop();
  }, [usingShared, run, capturedDone, error]);

  // If the camera is unavailable, report failure safely so WhatsApp notifies admin and door stays locked.
  useEffect(() => {
    if (!usingShared && !capturedDone && cam.state.status === "error" && cam.state.error && !error) {
      const reason = `Camera unavailable: ${cam.state.error.message}`;
      setError(reason);
      api.failTrustedEnrollment(enrollment.id, reason).catch(() => {});
    }
  }, [cam.state.status, cam.state.error, usingShared, capturedDone, enrollment.id, error]);

  // Automatic front-facing frame capture loop (no manual capture button, no head movement instructions).
  useEffect(() => {
    if (error || submitting || capturedDone) return;
    let stopped = false;
    let timer = 0;

    const tick = async () => {
      if (stopped || !aliveRef.current) return;
      const v = usingShared ? sharedVideoRef?.current : localVideoRef.current;
      if (!v || v.readyState < 2 || !v.videoWidth) {
        timer = window.setTimeout(tick, 400);
        return;
      }
      const frame = await captureFrame(v);
      if (!frame || stopped) {
        timer = window.setTimeout(tick, 400);
        return;
      }
      try {
        const res = await api.scanCheck(frame, "front", null);
        if (stopped || !aliveRef.current) return;
        if (res.ok) {
          setFrames((prev) => (prev.length >= REQUIRED_FRAMES ? prev : [...prev, frame]));
          setHint("Look directly at the camera.");
        } else {
          setHint(res.hint || "Look directly at the camera.");
        }
      } catch (e) {
        if (!stopped && aliveRef.current) setHint((e as Error).message);
      }
      if (!stopped && aliveRef.current) timer = window.setTimeout(tick, 450);
    };

    timer = window.setTimeout(tick, 350);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [usingShared, error, submitting, capturedDone, run]);

  // Announce once via centralized manager when front frames are captured.
  useEffect(() => {
    if (!capturedDone) return;
    announce(`tf-captured:${enrollment.id}`, {
      text: PHRASES.captured,
      subject: `trusted-capture:${enrollment.id}`,
      requestId: `trusted:${enrollment.id}`,
      kind: "scan",
      priority: "decision",
    });
  }, [capturedDone, enrollment.id]);

  const submitName = async (e: Event) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) {
      setError("Please enter a name for this Trusted Friend.");
      return;
    }
    if (submitting || frames.length < REQUIRED_FRAMES) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.completeTrustedFaceScan(
        enrollment.id,
        { front: frames[0], extraFrames: frames.slice(1) },
        clean,
      );
      onDone(res.trusted_friend, res.enrollment);
    } catch (err) {
      setError((err as Error).message || "Face enrollment failed. No Trusted Friend record was saved.");
    } finally {
      setSubmitting(false);
    }
  };

  const cancel = async () => {
    setBusyAction("cancel");
    try {
      const r = await api.cancelTrustedEnrollment(enrollment.id);
      onCancelled(r.enrollment);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyAction(null);
    }
  };

  const retry = async () => {
    setBusyAction("retry");
    try {
      await api.retryTrustedEnrollment(enrollment.id, name.trim() || undefined);
      setFrames([]);
      setError(null);
      setSubmitting(false);
      setHint("Look directly at the camera.");
      setRun((n) => n + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyAction(null);
    }
  };

  const pct = Math.round((Math.min(frames.length, REQUIRED_FRAMES) / REQUIRED_FRAMES) * 100);

  return (
    <section
      class="glass-card rounded-12 border border-[rgba(59,130,246,0.5)] bg-[rgba(15,32,62,0.92)] p-16"
      aria-label="Trusted Friend Registration"
      data-testid="trusted-scan-panel"
    >
      <div class="flex flex-wrap items-center justify-between gap-10">
        <div class="flex items-center gap-8">
          <Icon name="scanFace" size="1.2rem" class="text-[#60a5fa]" />
          <h2 class="m-0 text-14 font-bold text-white">
            {capturedDone ? "Photo Captured Successfully" : "Trusted Friend Registration – Face Scanning in Progress"}
          </h2>
        </div>
        <span class="rounded-full bg-[#2563eb]/30 px-10 py-3 text-11 font-semibold tabular-nums text-[#bfdbfe]">
          {Math.min(frames.length, REQUIRED_FRAMES)} / {REQUIRED_FRAMES} ({pct}%)
        </span>
      </div>

      {/* Progress bar */}
      <div class="mt-10 h-6 w-full overflow-hidden rounded-full bg-white/10">
        <div class="h-full bg-[#3b82f6] transition-all duration-300" style={{ width: `${pct}%` }} />
      </div>

      {!capturedDone ? (
        <>
          <div class="mt-10 flex items-center gap-8 rounded-8 bg-[#1e3a8a]/35 px-12 py-8 text-13 font-semibold text-white">
            <Icon name="camera" size="1rem" class="text-[#60a5fa]" />
            <span>Look directly at the camera.</span>
          </div>

          {!usingShared && (
            <div class="relative mt-10 overflow-hidden rounded-10 border border-white/10 bg-[#050b16]">
              <video ref={localVideoRef} muted playsInline class="block max-h-220 w-full -scale-x-100 object-cover" />
              <div class="pointer-events-none absolute inset-0 grid place-items-center">
                <div class="h-140 w-106 rounded-full border-2 border-dashed border-[#60a5fa]/80" />
              </div>
            </div>
          )}

          <div class="mt-10 flex flex-wrap items-center justify-between gap-8">
            <span class={`text-12 font-semibold ${error ? "text-bad" : "text-[#93c5fd]"}`} role="status">
              {error ?? hint}
            </span>
            <div class="flex gap-8">
              {error && (
                <button
                  type="button"
                  class="am-btn am-btn-primary"
                  disabled={busyAction !== null}
                  onClick={retry}
                  data-testid="trusted-scan-retry"
                >
                  <Icon name="refreshCw" size="0.9rem" /> {busyAction === "retry" ? "Restarting…" : "Retry"}
                </button>
              )}
              <button
                type="button"
                class="am-btn"
                disabled={busyAction !== null}
                onClick={cancel}
                data-testid="trusted-scan-cancel"
              >
                Cancel
              </button>
            </div>
          </div>
        </>
      ) : (
        <form class="mt-12 grid gap-10" onSubmit={submitName} data-testid="trusted-name-form">
          <div class="flex flex-wrap gap-8">
            <input
              type="text"
              maxLength={80}
              autoFocus
              value={name}
              onInput={(e) => setName((e.target as HTMLInputElement).value)}
              placeholder="Enter Trusted Friend Name"
              aria-label="Enter Trusted Friend Name"
              data-testid="trusted-name-input"
              class="am-input min-w-200 flex-1"
            />
            <button
              type="submit"
              class="am-btn am-btn-primary px-18 font-bold"
              disabled={submitting}
              data-testid="trusted-name-submit"
            >
              {submitting ? "Saving…" : "ENTER"}
            </button>
          </div>
          {error && (
            <div class="flex items-center justify-between gap-8 text-12 font-semibold text-bad" role="alert">
              <span>{error}</span>
              <button type="button" class="am-btn am-btn-sm" onClick={retry} data-testid="trusted-scan-retry">
                Retry
              </button>
            </div>
          )}
        </form>
      )}
    </section>
  );
}
