import { AuthedImg } from "../components/AuthedImg";
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { Icon, type IconName } from "../components/Icon";
import { SecureShield } from "../components/Graphics";
import { Portal } from "../components/Portal";
import { api } from "../api/client";
import type { EventDto, FaceDto } from "../api/types";
import { navigate, useClock } from "../lib/hooks";
import { eventToActivity, faceStyle, fmtStamp, fmtTime, mapBoxToView, lowLightText, ACTIVITY_TYPES } from "../live/logic";
import { useBackendFeed } from "../live/useBackendFeed";
import { useCamera } from "../live/useCamera";
import { useRecognition } from "../live/useRecognition";
import { VisitorDialog } from "../guests/VisitorDialog";
import { DoorPanel } from "../door/DoorPanel";
import { faceDoorChip, UNKNOWN_LABEL } from "../door/logic";
import { useDoorStatus, type DoorStatus } from "../door/useDoorStatus";

const ALERT_WINDOW_S = 10 * 60;

function Card({ children, class: cls = "", label, delay = 0 }: { children: ComponentChildren; class?: string; label: string; delay?: number }) {
  return (
    <section aria-label={label} class={`glass-card rise-in ${cls}`} style={{ "--d": `${delay}ms` }}>
      {children}
    </section>
  );
}

function CardTitle({ icon, children, tone = "text-[#9fd0ff]" }: { icon: IconName; children: ComponentChildren; tone?: string }) {
  return (
    <h2 class="m-0 flex items-center gap-10 text-14 font-semibold">
      <Icon name={icon} size="1.25rem" strokeWidth={2.2} class={`glow-icon ${tone}`} />
      {children}
    </h2>
  );
}

export function LiveMonitoring() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cam = useCamera(videoRef);
  const live = cam.state.status === "live";
  const [visitor, setVisitor] = useState(false);
  // paused while a visitor registers: their own frames would only add repeated "unknown person" decisions
  const rec = useRecognition(videoRef, live && !visitor, { label: cam.state.label, width: cam.state.width, height: cam.state.height });
  const feed = useBackendFeed();
  const doorStatus = useDoorStatus();
  const now = useClock();

  // Ask for the camera when the page opens (the browser shows its permission prompt).
  useEffect(() => {
    cam.start();
    return cam.stop;
  }, []);

  const unknownEvents = feed.events.filter((e) => e.type === "unknown_person");
  const latestUnknown = unknownEvents[0] ?? null;
  const recentThreats = unknownEvents.filter((e) => now.getTime() / 1000 - e.created_at < ALERT_WINDOW_S).length;
  const pendingHold = doorStatus.pending.length > 0; // from the backend: AccessEngine HOLDs still waiting for the homeowner

  return (
    <>
      <div class="live-left flex min-h-0 flex-col gap-12">
        <CameraCard cam={cam} rec={rec} videoRef={videoRef} stageRef={stageRef} now={now.getTime()} onVisitor={() => setVisitor(true)} door={doorStatus} />
        <ActivityCard events={feed.events} reachable={feed.reachable} />
      </div>
      <div class="live-right flex min-h-0 flex-col gap-12">
        <CameraStatusCard cam={cam.state} rec={rec} backend={feed.reachable} />
        <SecurityStatusCard
          reachable={feed.reachable}
          monitoring={live && rec.link === "ready" && rec.vision?.ready === true}
          notMonitoringReason={!live ? "Camera is off" : rec.vision?.ready === false ? "Face recognition unavailable" : "Recognition backend not connected"}
          threats={recentThreats}
          hold={pendingHold}
          door={doorStatus.door?.state ?? null}
        />
        <AlertCard event={latestUnknown} reachable={feed.reachable} />
      </div>
      {visitor && <VisitorDialog onClose={() => setVisitor(false)} />}
    </>
  );
}

/* ------------------------------------------------------------------ camera */

function CameraCard({ cam, rec, videoRef, stageRef, now, onVisitor, door }: {
  door: DoorStatus;
  cam: ReturnType<typeof useCamera>;
  rec: ReturnType<typeof useRecognition>;
  videoRef: { current: HTMLVideoElement | null };
  stageRef: { current: HTMLDivElement | null };
  now: number;
  onVisitor: () => void;
}) {
  const live = cam.state.status === "live";
  const [view, setView] = useState({ w: 0, h: 0 });
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setView({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const det = rec.detections;
  const fresh = det && performance.now() - det.receivedAt < 1200;
  const faces = live && fresh && det.frame ? det.faces : [];
  // Space (in design units, 1 unit = root font-size / 16) covered by banners at the top
  // of the stage. Name labels that would sit under a banner are moved inside the box.
  const topReserve = (rec.vision?.test_double ? 24 : 0) + (visionBannerText(rec) ? 34 : 0);
  const unit = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1;

  const capture = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    c.toBlob((b) => {
      if (!b) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = `front-door-${new Date().toISOString().replace(/[:.]/g, "-")}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, "image/png");
    setFlash(true);
    setTimeout(() => setFlash(false), 180);
  };

  const fullscreen = () => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else el.requestFullscreen?.();
  };

  return (
    <Card label="Front door camera" class="camera-card flex flex-col px-12 pt-10 pb-10" delay={60}>
      <div class="flex h-26 items-center justify-between px-2">
        <CardTitle icon="video">Front Door Camera</CardTitle>
        <LiveChip status={cam.state.status} />
      </div>

      <div ref={stageRef} class="camera-stage relative mt-8 flex-1 overflow-hidden rounded-8 bg-[#01040f]">
        <video ref={videoRef} class={`h-full w-full object-cover ${live ? "" : "invisible"}`} muted playsInline autoplay aria-label="Live camera video" />

        {live && det?.frame && (
          <div class="pointer-events-none absolute inset-0" aria-live="polite">
            {faces.map((f) => {
              const rect = mapBoxToView(f.box, det.frame!, view);
              return <FaceBox key={f.track_id} face={f} rect={rect} labelInside={rect.top / unit < topReserve + 32} door={door} />;
            })}
          </div>
        )}

        {!live && <CameraPlaceholder state={cam.state} onStart={cam.start} />}
        {live && <VisionBanner rec={rec} />}
        {live && faces.some((f) => !f.quality.ok && /too dark/i.test(f.quality.reason ?? "")) && (
          <div class="low-light-banner pointer-events-none absolute top-36 left-1/2 max-w-[90%] -translate-x-1/2 rounded-8 bg-[rgba(0,4,16,0.82)] px-12 py-6 text-center"
            role="status" data-testid="low-light">
            <div class="text-12 font-bold text-hold">LOW LIGHT – FACE NOT CLEARLY VISIBLE</div>
            <div class="text-11">Please improve lighting or move into the camera's illuminated area.</div>
          </div>
        )}
        {flash && <div class="absolute inset-0 bg-white/60" />}

        {live && (
          <div class="live-stamp absolute left-8 rounded-6 bg-[rgba(0,4,16,0.72)] px-8 py-3 text-11 font-medium tabular-nums">
            {fmtStamp(now)}
          </div>
        )}
        {live && (
          // the door screen's way in for visitors who were not recognised (first visit: name and phone, then the homeowner approves)
          <button type="button" data-testid="visitor-open" onClick={onVisitor}
            class={`visitor-chip live-stamp absolute right-8 flex h-26 cursor-pointer items-center gap-6 rounded-6 px-10 text-11 font-semibold ${
              faces.some((f) => f.status === "unknown" || f.status === "uncertain") ? "visitor-chip-alert" : ""}`}>
            <Icon name="userPlus" size="0.9rem" strokeWidth={2.2} />
            {faces.some((f) => f.status === "unknown" || f.status === "uncertain") ? "Not recognised? Visitor check-in" : "Visitor check-in"}
          </button>
        )}
        <div class="door-overlay"><DoorPanel status={door} compact /></div>
      </div>

      <div class="mt-10 grid grid-cols-5 gap-10">
        <CtlButton icon="play" label="Start" onClick={cam.start} disabled={cam.state.status === "live" || cam.state.status === "starting"} />
        <CtlButton icon="square" label="Stop" onClick={cam.stop} disabled={!live} danger />
        <CtlButton icon="refreshCw" label="Refresh" onClick={cam.start} disabled={cam.state.status === "starting"} />
        <CtlButton icon="scan" label="Full Screen" onClick={fullscreen} disabled={!live} />
        <CtlButton icon="camera" label="Capture" onClick={capture} disabled={!live} title="Save the current frame to your computer" />
      </div>
    </Card>
  );
}

function LiveChip({ status }: { status: string }) {
  const live = status === "live";
  return (
    <span
      class={`flex h-22 items-center gap-6 rounded-full border px-10 text-11 font-semibold tracking-[0.04em] ${
        live ? "border-[rgba(32,245,160,0.7)] bg-[rgba(32,245,160,0.1)] text-ok shadow-[0_0_0.6rem_rgba(32,245,160,0.35)]" : "border-(color:--card-border) text-(color:--text-muted)"
      }`}
    >
      <span class={`status-dot inline-block h-7 w-7 rounded-full ${live ? "blink bg-ok text-ok" : "bg-[#6b7fa8] text-[#6b7fa8]"}`} />
      {live ? "LIVE" : status === "starting" ? "STARTING" : "OFFLINE"}
    </span>
  );
}

function FaceBox({ face, rect, labelInside, door }: { face: FaceDto; rect: { left: number; top: number; width: number; height: number }; labelInside: boolean; door: DoorStatus }) {
  const s = faceStyle(face);
  // the door, as the backend reports it: never ALLOW / DENY / HOLD, and never "open" before the backend unlocked it
  const chip = faceDoorChip(face, door.door, door.pendingIds);
  return (
    <div
      class={`face-box face-${s.tone} absolute`}
      style={{ left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`, "--c": s.color }}
      data-status={face.status}
    >
      <div class={`face-label absolute ${labelInside ? "top-4" : "-top-28"} left-1/2 flex -translate-x-1/2 items-center gap-5 rounded-6 px-8 py-3 text-11 font-semibold whitespace-nowrap`}>
        {face.status === "unknown" ? UNKNOWN_LABEL : s.label}
        {face.status === "recognized" && <Icon name="check" size="0.75rem" strokeWidth={3} />}
        {face.status === "unknown" && <Icon name="triangleAlert" size="0.75rem" strokeWidth={2.6} />}
      </div>
      {(chip || face.similarity !== null) && (
        <div class="absolute -bottom-20 left-1/2 flex -translate-x-1/2 gap-4 text-9 font-semibold whitespace-nowrap">
          {chip && <span class={`door-chip door-chip-${chip.tone} rounded-4 px-5 py-1`} data-testid="face-door">{chip.text}</span>}
          {face.similarity !== null && (
            <span class="rounded-4 bg-[rgba(0,4,16,0.7)] px-5 py-1 text-(color:--text-muted)" title="Cosine similarity from the ArcFace model">
              sim {face.similarity.toFixed(2)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function CameraPlaceholder({ state, onStart }: { state: ReturnType<typeof useCamera>["state"]; onStart: () => void }) {
  const err = state.error;
  return (
    <div class="absolute inset-0 grid place-items-center p-20 text-center">
      <div class="max-w-360">
        <Icon name={err ? "cameraOff" : "video"} size="2.25rem" class={`mx-auto block ${err ? "text-bad" : "glow-icon text-[#9fd0ff]"}`} />
        <p class="mt-10 mb-12 text-13 font-medium">
          {state.status === "starting" ? "Waiting for camera permission…" : err ? err.message : "Camera is stopped."}
        </p>
        {state.status !== "starting" && (
          <button type="button" class="neon-button inline-flex h-30 cursor-pointer items-center gap-8 rounded-8 px-14 text-12" onClick={onStart}>
            <Icon name="play" size="0.875rem" /> {err ? "Try again" : "Start camera"}
          </button>
        )}
      </div>
    </div>
  );
}

function visionBannerText(rec: ReturnType<typeof useRecognition>): { text: string; tone: "hold" | "bad" } | null {
  if (rec.link === "connecting") return { text: "Connecting to the recognition backend…", tone: "hold" };
  if (rec.link === "offline" && window.location.protocol === "file:")
    // A page opened from disk has origin "null"; the backend rejects it on purpose (other sites' sandboxed
    // iframes also send "null"). The backend serves this app itself, so point the user there.
    return { text: "This file was opened from disk, so it cannot connect to the backend. Start the backend and open http://127.0.0.1:8000/#/live-monitoring", tone: "bad" };
  if (rec.link === "offline") return { text: "Recognition backend offline: start it with start-windows.bat (retrying automatically…)", tone: "bad" };
  if (rec.vision && !rec.vision.ready) return { text: `Face recognition unavailable: ${rec.vision.reason ?? "unknown reason"}`, tone: "bad" };
  if (rec.link === "ready" && rec.enrolledFaces === 0) return { text: "No family members enrolled yet: every face will be treated as unknown.", tone: "hold" };
  return null;
}

function VisionBanner({ rec }: { rec: ReturnType<typeof useRecognition> }) {
  const b = visionBannerText(rec);
  const text = b?.text ?? null;
  const tone = b?.tone ?? "hold";
  const testDouble = rec.vision?.test_double;
  return (
    <>
      {testDouble && (
        <div class="test-double-banner absolute top-0 right-0 left-0 px-10 py-4 text-center text-11 font-bold uppercase">
          Test double backend: scripted detections, not real face recognition
        </div>
      )}
      {text && (
        <div class={`absolute ${testDouble ? "top-26" : "top-8"} right-8 left-8 rounded-6 px-10 py-5 text-11 font-medium banner-${tone}`} role="status">
          {text}
        </div>
      )}
    </>
  );
}

function CtlButton({ icon, label, onClick, disabled, danger, title }: { icon: IconName; label: string; onClick: () => void; disabled?: boolean; danger?: boolean; title?: string }) {
  return (
    <button
      type="button"
      title={title ?? label}
      class={`ctl-button flex h-32 cursor-pointer items-center justify-center gap-6 rounded-8 text-12 font-medium whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 ${danger ? "ctl-danger" : ""}`}
      onClick={onClick}
      disabled={disabled}
    >
      <Icon name={icon} size="1rem" strokeWidth={2.2} class={danger ? "text-bad" : "text-[#9fd0ff]"} />
      {label}
    </button>
  );
}

/* ------------------------------------------------------------------ activity */

function ActivityCard({ events, reachable }: { events: EventDto[]; reachable: boolean | null }) {
  const items = events
    .filter((e) => ACTIVITY_TYPES.includes(e.type))
    .map(eventToActivity)
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .slice(0, 20);
  const dot = { ok: "bg-ok", bad: "bg-bad", hold: "bg-hold", info: "bg-cyan" } as const;
  return (
    <Card label="Recent camera activity" class="activity-card flex flex-col px-14 pt-10 pb-8" delay={140}>
      <div class="flex h-24 items-center justify-between">
        <CardTitle icon="clock">Recent Camera Activity</CardTitle>
        <a
          href="#/security-events"
          class="flex items-center gap-5 text-12 font-semibold text-[#4aa8ff] no-underline hover:text-cyan"
          onClick={(e) => {
            e.preventDefault();
            navigate("security-events");
          }}
        >
          View All <Icon name="arrowRight" size="0.875rem" strokeWidth={2.4} />
        </a>
      </div>
      {reachable === false && items.length === 0 ? (
        <p class="m-0 mt-10 text-12 text-(color:--text-muted)">Backend offline: no events available.</p>
      ) : items.length === 0 ? (
        <p class="m-0 mt-10 text-12 text-(color:--text-muted)">No camera activity recorded yet.</p>
      ) : (
        <ol class="activity-list m-0 mt-4 min-h-0 flex-1 list-none overflow-y-auto p-0 pr-4">
          {items.map((it) => (
            <li key={it.id} class="activity-row relative flex h-28 items-center gap-12 pl-6 text-12">
              <span class={`status-dot relative z-1 h-9 w-9 shrink-0 rounded-full ${dot[it.tone]}`} />
              <span class="flex-1 truncate" title={it.text}>{it.text}</span>
              <time class="tabular-nums text-(color:--text-muted)" dateTime={new Date(it.at).toISOString()}>
                {fmtTime(it.at)}
              </time>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ right column */

function Row({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <div class="flex h-24 items-center gap-12 text-12">
      <Icon name={icon} size="1.0625rem" class="glow-icon shrink-0 text-[#4aa8ff]" strokeWidth={2.2} />
      <span class="flex-1 text-(color:--text-muted)">{label}</span>
      <span class="font-semibold tabular-nums">{value}</span>
    </div>
  );
}

function CameraStatusCard({ cam, rec, backend }: { cam: ReturnType<typeof useCamera>["state"]; rec: ReturnType<typeof useRecognition>; backend: boolean | null }) {
  const live = cam.status === "live";
  const headline = live ? "Connected" : cam.status === "starting" ? "Connecting…" : cam.status === "error" ? "Not connected" : "Stopped";
  const sub = live ? "Camera is working properly" : cam.error?.message ?? (cam.status === "starting" ? "Waiting for permission" : "Press Start to turn the camera on");
  const detection =
    !live ? "Off" : rec.link === "offline" || backend === false ? "Backend offline" : rec.vision?.ready === false ? "Unavailable" : rec.link === "ready" ? `Active · ${rec.procFps} fps` : "Connecting";
  return (
    <Card label="Camera status" class="px-16 pt-12 pb-10" delay={100}>
      <CardTitle icon="video">Camera Status</CardTitle>
      <div class="mt-12 flex items-center gap-10">
        <span class={`status-dot inline-block h-16 w-16 rounded-full ${live ? "bg-ok text-ok" : cam.status === "error" ? "bg-bad text-bad" : "bg-hold text-hold"}`} />
        <span class={`text-20 font-bold ${live ? "text-ok text-glow-green" : cam.status === "error" ? "text-bad" : "text-hold"}`}>{headline}</span>
      </div>
      <p class="m-0 mt-4 text-11 leading-snug text-(color:--text-muted) [overflow-wrap:anywhere]">{sub}</p>
      <div class="mt-8 border-t border-(color:--card-border)/40 pt-6">
        <Row icon="monitor" label="Resolution" value={live && cam.width ? `${cam.width} × ${cam.height}` : "-"} />
        <Row icon="gauge" label="FPS" value={live ? `${cam.fps} FPS` : "-"} />
        <Row icon="scanFace" label="Face detection" value={detection} />
        <Row icon="sun" label="Exposure" value={!live || !cam.lowLight ? "-" : lowLightText(cam.lowLight)} />
      </div>
    </Card>
  );
}

function SecurityStatusCard({ reachable, monitoring, notMonitoringReason, threats, hold, door }: {
  reachable: boolean | null;
  monitoring: boolean;
  notMonitoringReason: string;
  threats: number;
  hold: boolean;
  door: string | null;
}) {
  const offline = reachable === false;
  const alert = threats > 0;
  // "Secure" is only claimed while the camera is live AND real face recognition is running.
  const blind = offline || !monitoring;
  const state = alert ? "Alert" : offline ? "Unknown" : hold ? "Waiting" : blind ? "Not Monitoring" : "Secure";
  const color = alert ? "text-bad" : blind || hold ? "text-hold" : "text-ok text-glow-green";
  const detail = offline
    ? "Backend unreachable"
    : alert
      ? `${threats} unknown person alert${threats > 1 ? "s" : ""} (10 min)`
      : hold
        ? "Waiting for administrator approval"
        : blind
          ? notMonitoringReason
          : "No suspicious activity";
  return (
    <Card label="Security status" class="security-card px-16 pt-12 pb-10" delay={160}>
      <CardTitle icon="shieldCheck" tone="text-ok">Security Status</CardTitle>
      <div class="mt-6 flex items-center gap-16 pl-6">
        {alert ? (
          // A check-mark shield next to "Alert" would contradict the state, so show a warning icon.
          <div class="grid h-64 w-58 shrink-0 place-items-center">
            <Icon name="triangleAlert" size="3.25rem" strokeWidth={1.8} class="text-bad" />
          </div>
        ) : (
          <SecureShield class={`h-64 w-58 shrink-0 ${blind ? "opacity-40 grayscale" : "shield-glow"}`} />
        )}
        <div>
          <div class={`text-22 leading-tight font-bold ${color}`}>{state}</div>
          <div class="mt-2 text-11 text-(color:--text-muted)">{detail}</div>
          {door && (
            <div class="mt-4 flex items-center gap-5 text-10 text-(color:--text-muted)">
              <Icon name={door === "LOCKED" ? "lock" : "lockOpen"} size="0.75rem" /> Door {door.toLowerCase()} (virtual)
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function AlertCard({ event, reachable }: { event: EventDto | null; reachable: boolean | null }) {
  const [open, setOpen] = useState(false);
  const [imgOk, setImgOk] = useState(true);
  useEffect(() => setImgOk(true), [event?.id]);
  return (
    <Card label="Suspicious activity alert" class={`alert-card flex flex-1 flex-col px-14 pt-10 pb-8 ${event ? "alert-active" : ""}`} delay={220}>
      <CardTitle icon="triangleAlert" tone={event ? "text-bad" : "text-[#9fd0ff]"}>Suspicious Activity Alert</CardTitle>
      {event ? (
        <div class="mt-6 flex min-h-0 flex-1 items-center gap-12">
          {event.has_snapshot && imgOk ? (
            // size set inline as well: the thumbnail must stay small even if the browser still has an older stylesheet
            <button type="button" class="alert-thumb h-56 w-56 shrink-0 overflow-hidden rounded-8 border border-[rgba(255,61,94,0.6)]"
              style={{ width: "3.5rem", height: "3.5rem", flex: "none", overflow: "hidden", padding: 0 }}
              aria-label="View the full captured photo" data-testid="alert-thumb" onClick={() => setOpen(true)}>
              <AuthedImg src={api.snapshotUrl(event.id)} alt="Snapshot of the unknown person" onError={() => setImgOk(false)}
                style={{ display: "block", width: "100%", height: "100%", objectFit: "contain" }} />
            </button>
          ) : (
            <div class="grid h-56 w-56 shrink-0 place-items-center rounded-8 border border-[rgba(255,61,94,0.6)] bg-[#01040f] text-9 text-(color:--text-muted)">No snapshot</div>
          )}
          <div class="min-w-0 flex-1">
            <div class="text-12 font-semibold whitespace-nowrap text-bad">Unknown Person Detected</div>
            <div class="mt-3 text-10 text-(color:--text-muted)">
              {fmtTime(event.created_at * 1000)} · {prettyCamera(event.camera_id)}
            </div>
            <button type="button" class="alert-button mt-4 flex h-22 cursor-pointer items-center gap-6 rounded-6 px-10 text-11 font-semibold" onClick={() => setOpen(true)}>
              View Details <Icon name="arrowRight" size="0.75rem" strokeWidth={2.4} />
            </button>
          </div>
        </div>
      ) : (
        <p class="m-0 mt-12 text-12 text-(color:--text-muted)">{reachable === false ? "Backend offline: alerts unavailable." : "No unknown persons detected."}</p>
      )}
      {open && event && <Portal><AlertDetails event={event} onClose={() => setOpen(false)} /></Portal>}
    </Card>
  );
}

function AlertDetails({ event, onClose }: { event: EventDto; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, []);
  const d = (event.data ?? {}) as Record<string, unknown>;
  return (
    <div class="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[rgba(0,2,13,0.7)] p-16" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Alert details" data-testid="alert-details"
        class="menu pop w-560 max-w-[calc(100vw-2rem)] rounded-12 p-16" onClick={(e) => e.stopPropagation()}>
        <div class="flex items-center justify-between">
          <h3 class="m-0 text-15 font-semibold text-bad">Unknown Person Detected</h3>
          <button type="button" aria-label="Close" class="cursor-pointer border-0 bg-transparent p-2" onClick={onClose}>
            <Icon name="x" size="1.125rem" />
          </button>
        </div>
        {event.has_snapshot && (
          <div class="mt-10 rounded-8 bg-[#01040f] p-4" data-testid="alert-photo">
            <AuthedImg src={api.snapshotUrl(event.id)} alt="Captured photo of the unknown person" class="alert-photo rounded-6"
              style={{ display: "block", maxWidth: "100%", maxHeight: "min(48vh, 28rem)", margin: "0 auto", objectFit: "contain" }} />
          </div>
        )}
        <dl class="mt-10 grid grid-cols-[auto_1fr] gap-x-12 gap-y-4 text-12">
          <dt class="text-(color:--text-muted)">Time</dt>
          <dd class="m-0">{fmtStamp(event.created_at * 1000)}</dd>
          <dt class="text-(color:--text-muted)">Camera</dt>
          <dd class="m-0">{prettyCamera(event.camera_id)}</dd>
          <dt class="text-(color:--text-muted)">Reason</dt>
          <dd class="m-0">{String(d.reason ?? event.message)}</dd>
          {typeof d.similarity === "number" && (
            <>
              <dt class="text-(color:--text-muted)">Best similarity</dt>
              <dd class="m-0">{(d.similarity as number).toFixed(3)} (below match threshold)</dd>
            </>
          )}
          <dt class="text-(color:--text-muted)">Event ID</dt>
          <dd class="m-0">#{event.id}</dd>
        </dl>
        <p class="mt-10 mb-0 text-10 text-(color:--text-muted)">Unknown faces are never enrolled automatically. The AccessEngine decision for this person is in Recent Camera Activity.</p>
      </div>
    </div>
  );
}

function prettyCamera(id: string | null) {
  return id ? id.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "Camera";
}
