/**
 * The visitor's side, on the door screen (Live Monitoring).
 *
 * First visit:   details -> one-time code (SMS to the visitor's phone) -> waiting for the homeowner -> approved ->
 *                consent question -> guided face scan (front, left, right; up and down optional) -> registered.
 * Returning guest without a face match: mobile number only -> code -> AccessEngine decides (door opens or not).
 *
 * This screen only shows what the backend reports. It never unlocks anything: entries come from AccessEngine
 * (a recognised face, a verified code, or the homeowner's approval), and the result shown is the recorded decision.
 * The request token is kept in memory only; the code is typed by the visitor and never stored here.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { api } from "../api/client";
import type { VisitorRequestDto } from "../api/types";
import { errText } from "../access/shared";
import { FaceScan, type FaceScanResult } from "../access/FaceScan";
import { Modal } from "../access/ui";
import { Icon } from "../components/Icon";

const POLL_MS = 2000;
const fmtClock = (t: number) => new Date(t * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export function VisitorDialog({ onClose, cameraId = "front-door" }: { onClose: () => void; cameraId?: string }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [purpose, setPurpose] = useState("");
  const [code, setCode] = useState("");
  const [req, setReq] = useState<VisitorRequestDto | null>(null);
  const token = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now() / 1000);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now() / 1000), 1000);
    return () => window.clearInterval(t);
  }, []);

  // waiting for the homeowner, or for the entry result: ask the backend every 2 s
  // also while a code is out: MSG91 may report that the SMS could not be delivered
  const waiting = !!req && (req.state === "otp_sent" || req.state === "verified" || (req.state === "approved" && !req.face_registration.available && !done));
  useEffect(() => {
    if (!req || !token.current || !waiting) return;
    const t = window.setInterval(async () => {
      try {
        setReq(await api.visitorStatus(req.id, token.current!));
      } catch {
        /* keep the last state; the next poll retries */
      }
    }, POLL_MS);
    return () => window.clearInterval(t);
  }, [req?.id, waiting]);

  const run = async (fn: () => Promise<VisitorRequestDto | void>) => {
    setBusy(true);
    setErr(null);
    try {
      const r = await fn();
      if (r) setReq(r);
    } catch (e) {
      setErr(errText(e));
    }
    setBusy(false);
  };

  const start = () => run(async () => {
    const r = await api.visitorStart({ name: name.trim(), phone: phone.trim(), purpose: purpose.trim(), camera_id: cameraId });
    token.current = r.token;
    return r.request;
  });
  const verify = () => run(() => api.visitorVerify(req!.id, token.current!, code.trim()).finally(() => setCode("")));
  const resend = () => run(() => api.visitorResend(req!.id, token.current!));
  const consent = (yes: boolean) => run(async () => {
    const r = await api.visitorConsent(req!.id, token.current!, yes);
    if (yes) setScanning(true);
    else setDone("declined");
    return r;
  });
  const uploadScan = (s: FaceScanResult) => run(async () => {
    setScanning(false);
    const r = await api.visitorFaceScan(req!.id, token.current!, s.front.blob, s.angles);
    setDone("registered");
    return r;
  });
  const close = async () => {
    if (req && token.current && ["otp_sent", "otp_failed", "verified"].includes(req.state)) {
      try {
        await api.visitorCancel(req.id, token.current);
      } catch {
        /* closing anyway */
      }
    }
    token.current = null;
    onClose();
  };

  const c = req?.code;
  const resendIn = Math.max(0, Math.ceil((c?.resend_after ?? req?.resend_after ?? 0) - now));
  const sendsLeft = c?.sends_left ?? req?.sends_left ?? 1;
  const delivery = req?.code_delivery ?? null;
  return (
    <Modal title="Visitor at the door" icon="userPlus" onClose={close} busy={busy} wide>
      <div class="grid gap-10 text-12" data-testid="visitor-dialog" data-state={req?.state ?? "form"}>
        {!req && (
          <>
            <p class="m-0 text-(color:--text-muted)">The camera did not recognise you, so the door stays locked. Enter your details to ask the homeowner
              for access. A one-time code will be sent to your mobile. <b>Already a registered guest?</b> Enter only your mobile number.</p>
            <div class="grid grid-cols-2 gap-10">
              <div><label class="am-label" for="v-name">Your name (first visit)</label>
                <input id="v-name" class="am-input" maxLength={60} autoComplete="name" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} /></div>
              <div><label class="am-label" for="v-phone">Mobile number</label>
                <input id="v-phone" class="am-input" type="tel" inputMode="tel" maxLength={20} autoComplete="tel" placeholder="+91 98123 45678"
                  value={phone} onInput={(e) => setPhone((e.target as HTMLInputElement).value)} /></div>
            </div>
            <div><label class="am-label" for="v-purpose">Purpose of the visit (optional)</label>
              <input id="v-purpose" class="am-input" maxLength={120} value={purpose} onInput={(e) => setPurpose((e.target as HTMLInputElement).value)} /></div>
            <div class="flex justify-end gap-10">
              <button type="button" class="am-btn" disabled={busy} onClick={close}>Cancel</button>
              <button type="button" class="am-btn am-btn-primary" disabled={busy || phone.trim().length < 8} onClick={start} data-testid="visitor-send">
                {busy ? "Sending…" : "Send code"}</button>
            </div>
          </>
        )}

        {req && (req.state === "otp_sent" || req.state === "otp_failed") && (
          <>
            <p class="m-0">{req.kind === "access" ? <>Welcome back, <b>{req.name}</b>. </> : null}
              {req.state === "otp_sent" ? <>A 6-digit code was sent to <b>{req.phone_masked}</b>{c ? <>. It expires at {fmtClock(c.expires_at)}</> : null}.</>
                : <>The code could not be delivered to {req.phone_masked}. Nothing was verified and the door stays locked.</>}</p>
            {delivery && (
              <p class={`m-0 text-11 ${delivery.startsWith("failed") ? "am-error rounded-8 px-10 py-6" : "text-(color:--text-muted)"}`} data-testid="visitor-delivery"
                role={delivery.startsWith("failed") ? "alert" : undefined}>
                {delivery.startsWith("failed") ? `SMS not delivered: ${delivery.replace(/^failed:\s*/, "")}`
                  : delivery === "delivered" ? "SMS delivered to your phone (confirmed by MSG91)."
                  : delivery === "sent" ? "SMS sent to your mobile network; waiting for delivery confirmation."
                  : "SMS submitted to MSG91; waiting for delivery confirmation."}
              </p>
            )}
            {req.state === "otp_sent" && (
              <div class="flex items-end gap-10">
                <div class="flex-1"><label class="am-label" for="v-code">One-time code</label>
                  <input id="v-code" class="am-input tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
                    onInput={(e) => setCode((e.target as HTMLInputElement).value.replace(/\D/g, ""))} data-testid="visitor-code" /></div>
                <button type="button" class="am-btn am-btn-primary" disabled={busy || code.length !== 6} onClick={verify} data-testid="visitor-verify">Verify</button>
              </div>
            )}
            <div class="flex flex-wrap items-center gap-10 text-11 text-(color:--text-muted)">
              {c && <span data-testid="visitor-attempts">{c.attempts_left} {c.attempts_left === 1 ? "try" : "tries"} left</span>}
              <button type="button" class="am-btn am-btn-sm" disabled={busy || resendIn > 0 || sendsLeft === 0} onClick={resend} data-testid="visitor-resend">
                {sendsLeft === 0 ? "No more codes for this request" : resendIn > 0 ? `Send a new code in ${resendIn} s` : "Send a new code"}</button>
            </div>
          </>
        )}

        {req && req.state === "verified" && req.kind === "register" && (
          <div class="flex items-center gap-10" data-testid="visitor-waiting">
            <Icon name="clock" size="1.4rem" class="glow-icon text-hold" />
            <p class="m-0">Phone verified. <b>Waiting for the homeowner to approve your visit…</b> They have been notified. The door stays locked until then.</p>
          </div>
        )}

        {req && (req.state === "rejected" || req.state === "expired" || req.state === "cancelled") && (
          <p class="am-error m-0 rounded-8 px-10 py-6" role="alert" data-testid="visitor-closed">
            {req.state === "rejected" ? "The homeowner did not approve this visit." : req.state === "expired" ? "This request expired. Start again if you still need access."
              : "This request was cancelled."}</p>
        )}

        {req && (req.state === "approved" || req.state === "admitted" || req.state === "denied") && (
          <EntryResult req={req} />
        )}

        {req && req.face_registration.available && !done && !scanning && req.face_registration.consent !== "declined" && (
          <div class="rounded-10 border border-(color:--card-border) p-12" data-testid="visitor-consent">
            <p class="m-0 font-semibold">Register your face for next time?</p>
            <p class="m-0 mt-4 text-11 text-(color:--text-muted)">With your permission, the camera takes a few pictures of your face (front, left and right; up and down are optional).
              They are turned into face data stored only on this home's computer, so the door can recognise you while your permission is valid. The homeowner
              can delete it at any time. If you say no, you can still enter with a one-time code.</p>
            <div class="mt-10 flex gap-10">
              <button type="button" class="am-btn am-btn-primary" disabled={busy} onClick={() => consent(true)} data-testid="visitor-consent-yes">Yes, register my face</button>
              <button type="button" class="am-btn" disabled={busy} onClick={() => consent(false)} data-testid="visitor-consent-no">No, thanks</button>
            </div>
          </div>
        )}

        {scanning && <FaceScan onDone={uploadScan} onCancel={() => setScanning(false)} />}

        {done === "registered" && (
          <p class="am-ok m-0 rounded-8 px-10 py-6" role="status" data-testid="visitor-registered">
            <Icon name="circleCheck" size="1rem" /> Face registered. You are now a registered guest: next time the camera recognises you and the door opens
            without a code, while your permission is valid ({req?.guest?.describe}).</p>
        )}
        {done === "declined" && (
          <p class="m-0 text-(color:--text-muted)" data-testid="visitor-declined">No face data was stored. Next time, enter with your mobile number and a one-time code.</p>
        )}

        {err && <p class="am-error m-0 rounded-8 px-10 py-6" role="alert" data-testid="visitor-error">{err}</p>}
        {req && (
          <div class="flex justify-end">
            <button type="button" class="am-btn" disabled={busy} onClick={close} data-testid="visitor-close">Close</button>
          </div>
        )}
      </div>
    </Modal>
  );
}

function EntryResult({ req }: { req: VisitorRequestDto }) {
  const e = req.entry;
  const g = req.guest;
  return (
    <div class="grid gap-6" data-testid="visitor-result" data-outcome={e?.outcome ?? "none"}>
      {req.state === "approved" || (req.kind === "register" && req.state === "admitted") ? (
        <p class="m-0 font-semibold text-ok">Approved by the homeowner{g ? `: ${g.describe}` : ""}.</p>
      ) : null}
      {e ? (
        <p class={`m-0 flex items-center gap-8 font-semibold ${e.outcome === "ALLOW" ? "text-ok" : "text-bad"}`}>
          <Icon name={e.outcome === "ALLOW" ? "lockOpen" : "lock"} size="1.1rem" />
          {e.outcome === "ALLOW" ? "Door unlocked by AccessEngine. Please come in." : `Not allowed: ${e.reason}`}
        </p>
      ) : req.state === "approved" ? (
        <p class="m-0 text-(color:--text-muted)">The door opens when the camera recognises you (after face registration) or with a one-time code, while your permission is valid.</p>
      ) : null}
    </div>
  );
}
