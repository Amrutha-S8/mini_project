/**
 * Spoken announcements with the browser's own speech (Web Speech API, SpeechSynthesis): no paid service, nothing
 * leaves the computer. Announcements only describe what the backend already decided; they never decide anything.
 *
 * - One announcement at a time: a new one waits in a short queue instead of cutting the current one off.
 * - The same event is said once, and the same subject (a person, the door) at most once per REPEAT_MS.
 * - Mute / unmute is saved in this browser.
 * - Chrome only allows speech after the user has clicked or pressed a key on the page (autoplay rule). Until then
 *   nothing is queued (stale announcements are not read out later); the toggle says "click to enable voice".
 */
import type { Phrase } from "../door/logic";

export const REPEAT_MS = 30_000;
const MAX_QUEUE = 3;
const KEY = "shs-voice";

type Listener = () => void;
const listeners = new Set<Listener>();
const said = new Map<string, number>(); // subject -> when it was last said (ms)
const seen = new Set<string>(); // event keys already handled
const queue: string[] = [];
let speaking = false;
let activated = typeof navigator !== "undefined" && !!(navigator as { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive;
export let lastSpoken: string | null = null;

export const supported = () => typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
export const muted = () => typeof localStorage !== "undefined" && localStorage.getItem(KEY) === "off";
export const canSpeak = () => supported() && activated;

export function setMuted(m: boolean): void {
  localStorage.setItem(KEY, m ? "off" : "on");
  if (m && supported()) {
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
    (/natural/i.test(v.name) ? 40 : 0) + (/google/i.test(v.name) ? 30 : 0) + (/aria|jenny|libby|sonia|female|samantha|zira/i.test(v.name) ? 10 : 0)
    + (/en[-_](in|gb)/i.test(v.lang) ? 4 : /en[-_]us/i.test(v.lang) ? 3 : 0);
  return en.sort((a, b) => score(b.v) - score(a.v))[0].i;
}

/** Say `phrase` for event `eventKey` (once), unless muted, not allowed yet, or said for this subject just now. */
export function announce(eventKey: string, phrase: Phrase, nowMs = Date.now()): "spoken" | "queued" | "skipped" {
  if (seen.has(eventKey)) return "skipped";
  seen.add(eventKey);
  if (seen.size > 500) seen.clear();
  if (muted() || !canSpeak()) return "skipped";
  const key = `${phrase.subject}|${phrase.text}`;
  const last = said.get(key);
  if (last !== undefined && nowMs - last < REPEAT_MS) return "skipped";
  if (queue.includes(phrase.text)) return "skipped";
  said.set(key, nowMs);
  if (queue.length >= MAX_QUEUE) queue.shift(); // keep the newest: the person at the door now matters most
  queue.push(phrase.text);
  const was = speaking;
  pump();
  return was ? "queued" : "spoken";
}

function pump() {
  if (speaking || !queue.length || !supported()) return;
  const text = queue.shift()!;
  const synth = window.speechSynthesis;
  const u = new SpeechSynthesisUtterance(text);
  const voices = synth.getVoices();
  const i = pickVoice(voices);
  u.lang = i >= 0 ? voices[i].lang : "en-IN";
  try {
    if (i >= 0) u.voice = voices[i];
  } catch {
    /* the browser refused this voice: its default English voice is used */
  }
  u.rate = 0.95;
  u.pitch = 1;
  u.volume = 1;
  speaking = true;
  lastSpoken = text;
  const done = () => {
    if (!speaking) return;
    speaking = false;
    window.clearTimeout(guard);
    pump();
  };
  u.onend = done;
  u.onerror = done;
  // some voices never fire onend: never let the queue stall
  const guard = window.setTimeout(done, 3000 + text.length * 110);
  try {
    synth.speak(u);
  } catch {
    done(); // never leave the queue stuck
  }
  notify();
}

/** test hook */
export function _resetVoice(active = true) {
  said.clear();
  seen.clear();
  queue.length = 0;
  speaking = false;
  activated = active;
}
