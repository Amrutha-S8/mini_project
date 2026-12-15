/**
 * Centralized voice announcement manager using browser SpeechSynthesis (no paid service, nothing leaves the device).
 *
 * Design guarantees:
 * - Speak ONCE per event/request: duplicate event keys, duplicate text for the same request ID, and repeated
 *   wait prompts while awaiting administrator approval are skipped silently.
 * - Finish speaking completely before starting the next queued item, followed by a brief post-speech cooldown.
 * - Never interrupt active speech with another announcement.
 * - Purge obsolete queued wait prompts whenever a request is resolved, expired, or moves to face scanning.
 */
import type { Phrase } from "../door/logic";

export const REPEAT_MS = 30_000;
export const POST_SPEECH_COOLDOWN_MS = 600;
const MAX_QUEUE = 4;
const KEY = "shs-voice";

interface QueuedItem {
  text: string;
  requestId?: string;
  kind?: Phrase["kind"];
}

type Listener = () => void;
const listeners = new Set<Listener>();
const said = new Map<string, number>(); // subject|text -> last time queued/spoken (ms)
const requestSaid = new Set<string>(); // requestId|text -> spoken once during request lifetime
const resolvedRequests = new Set<string>(); // requestIds already approved/denied/expired
const seen = new Set<string>(); // stable event keys already handled
const queue: QueuedItem[] = [];
let activeWaitingRequest: string | null = null;
let speaking = false;
let cooldownTimer = 0;
let cooldownActive = false;
let currentUtterance: SpeechSynthesisUtterance | null = null;
let currentGuard = 0;
let activated =
  typeof navigator !== "undefined" &&
  !!(navigator as { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive;
export let lastSpoken: string | null = null;

export const supported = () =>
  typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
export const muted = () => typeof localStorage !== "undefined" && localStorage.getItem(KEY) === "off";
export const canSpeak = () => supported() && activated;

function clearTimers() {
  if (typeof window !== "undefined") {
    window.clearTimeout(currentGuard);
    window.clearTimeout(cooldownTimer);
  }
  currentGuard = 0;
  cooldownTimer = 0;
  cooldownActive = false;
}

export function setMuted(m: boolean): void {
  localStorage.setItem(KEY, m ? "off" : "on");
  if (m && supported()) {
    if (currentUtterance) {
      currentUtterance.onend = null;
      currentUtterance.onerror = null;
      currentUtterance = null;
    }
    clearTimers();
    window.speechSynthesis.cancel();
    queue.length = 0;
    speaking = false;
  }
  notify();
}

export function onVoiceChange(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

function notify() {
  listeners.forEach((l) => l());
}

if (typeof window !== "undefined" && !activated) {
  const unlock = () => {
    activated = true;
    window.removeEventListener("pointerdown", unlock, true);
    window.removeEventListener("keydown", unlock, true);
    notify();
  };
  window.addEventListener("pointerdown", unlock, true);
  window.addEventListener("keydown", unlock, true);
}

/** Natural English voices first (Chrome: "Google UK English Female", Edge: "Microsoft … Online (Natural)"). */
export function pickVoice(voices: Pick<SpeechSynthesisVoice, "name" | "lang" | "localService">[]): number {
  const en = voices.map((v, i) => ({ v, i })).filter(({ v }) => /^en[-_]/i.test(v.lang) || v.lang === "en");
  if (!en.length) return -1;
  const score = (v: { name: string; lang: string }) =>
    (/natural/i.test(v.name) ? 40 : 0) +
    (/google/i.test(v.name) ? 30 : 0) +
    (/aria|jenny|libby|sonia|female|samantha|zira/i.test(v.name) ? 10 : 0) +
    (/en[-_](in|gb)/i.test(v.lang) ? 4 : /en[-_]us/i.test(v.lang) ? 3 : 0);
  return en.sort((a, b) => score(b.v) - score(a.v))[0].i;
}

/** Mark an access request resolved/expired so queued or late wait/expiry messages do not play out of date. */
export function markRequestResolved(requestId: string): void {
  if (!requestId) return;
  resolvedRequests.add(requestId);
  if (resolvedRequests.size > 500) resolvedRequests.clear();
  if (activeWaitingRequest === requestId) activeWaitingRequest = null;
  // Drop obsolete queued wait prompts for this request (or stale pending wait prompts)
  for (let i = queue.length - 1; i >= 0; i--) {
    if (queue[i].kind === "wait" && (!queue[i].requestId || queue[i].requestId === requestId)) {
      queue.splice(i, 1);
    }
  }
}

/** Queue or speak one announcement cleanly, never repeating on frames/re-renders or interrupting active speech. */
export function announce(eventKey: string, phrase: Phrase, nowMs = Date.now()): "spoken" | "queued" | "skipped" {
  if (seen.has(eventKey)) return "skipped";
  seen.add(eventKey);
  if (seen.size > 500) seen.clear();

  const kind = phrase.kind ?? (phrase.priority === "decision" ? "decision" : undefined);
  const reqId = phrase.requestId;

  // If this request moved into final decision or scanning, retire any waiting state & obsolete queued wait prompts.
  if (kind === "decision" || kind === "scan") {
    if (reqId) resolvedRequests.add(reqId);
    if (activeWaitingRequest && (!reqId || activeWaitingRequest === reqId)) activeWaitingRequest = null;
    else if (kind === "decision") activeWaitingRequest = null;
    for (let i = queue.length - 1; i >= 0; i--) {
      if (queue[i].kind === "wait") queue.splice(i, 1);
    }
  }

  if (muted() || !canSpeak()) return "skipped";

  // Never play outdated wait prompts after a request has already been resolved/expired.
  if (kind === "wait") {
    if (reqId && resolvedRequests.has(reqId)) return "skipped";
    // During active approval waiting, stay silent across subsequent camera frames or track re-holds.
    if (activeWaitingRequest !== null && activeWaitingRequest !== reqId) return "skipped";
  }

  // Never repeat the exact same message for the same request during its lifetime.
  if (reqId) {
    const rk = `${reqId}|${phrase.text}`;
    if (requestSaid.has(rk)) return "skipped";
    requestSaid.add(rk);
    if (requestSaid.size > 500) requestSaid.clear();
  }

  const key = `${phrase.subject}|${phrase.text}`;
  const last = said.get(key);
  if (last !== undefined && nowMs - last < REPEAT_MS) return "skipped";
  if (queue.some((q) => q.text === phrase.text)) return "skipped";

  said.set(key, nowMs);
  if (kind === "wait" && reqId) activeWaitingRequest = reqId;

  if (queue.length >= MAX_QUEUE) queue.shift();
  queue.push({ text: phrase.text, requestId: reqId, kind });

  const busy = speaking || cooldownActive;
  pump();
  return busy ? "queued" : "spoken";
}

/** Announce a sequence of ordered phrases for one event (e.g. Unknown detected -> Please wait...). */
export function announceMany(eventBaseKey: string, phrases: Phrase[], nowMs = Date.now()): ("spoken" | "queued" | "skipped")[] {
  return phrases.map((p, idx) => announce(`${eventBaseKey}:${idx}`, p, nowMs));
}

function finishUtterance() {
  if (!speaking) return;
  speaking = false;
  currentUtterance = null;
  if (typeof window !== "undefined") window.clearTimeout(currentGuard);
  currentGuard = 0;
  if (queue.length > 0 && typeof window !== "undefined" && POST_SPEECH_COOLDOWN_MS > 0) {
    cooldownActive = true;
    cooldownTimer = window.setTimeout(() => {
      cooldownActive = false;
      cooldownTimer = 0;
      pump();
    }, POST_SPEECH_COOLDOWN_MS);
  } else {
    pump();
  }
}

function pump() {
  if (speaking || cooldownActive || !queue.length || !supported()) return;
  const item = queue.shift()!;
  const text = item.text;
  const synth = window.speechSynthesis;
  const u = new SpeechSynthesisUtterance(text);
  const voices = synth.getVoices();
  const i = pickVoice(voices);
  u.lang = i >= 0 ? voices[i].lang : "en-IN";
  try {
    if (i >= 0) u.voice = voices[i];
  } catch {
    /* default English voice */
  }
  u.rate = 0.95;
  u.pitch = 1;
  u.volume = 1;
  speaking = true;
  currentUtterance = u;
  lastSpoken = text;
  u.onend = finishUtterance;
  u.onerror = finishUtterance;
  currentGuard = window.setTimeout(finishUtterance, 3000 + text.length * 110);
  try {
    synth.speak(u);
  } catch {
    finishUtterance();
  }
  notify();
}

/** test hook */
export function _resetVoice(active = true) {
  if (currentUtterance) {
    currentUtterance.onend = null;
    currentUtterance.onerror = null;
    currentUtterance = null;
  }
  clearTimers();
  said.clear();
  requestSaid.clear();
  resolvedRequests.clear();
  seen.clear();
  queue.length = 0;
  activeWaitingRequest = null;
  speaking = false;
  lastSpoken = null;
  activated = active;
}
