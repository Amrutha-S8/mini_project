/** App-wide voice announcements from backend events, and the mute / unmute button (Header). */
import { useEffect, useState } from "preact/hooks";
import { api } from "../api/client";
import { Icon } from "../components/Icon";
import { phrasesFor } from "../door/logic";
import { onBackendEvent } from "../lib/eventHub";
import { announceMany, canSpeak, muted, onVoiceChange, setMuted, supported } from "./announcer";

/** Mount once (App). Each recorded event is announced at most once; events from before the page opened are not. */
export function useVoiceAnnouncer(): void {
  useEffect(() => {
    let doorOpen = false;
    const started = Date.now() / 1000;
    api.door().then((d) => { doorOpen = d.state === "UNLOCKED"; }, () => undefined);
    return onBackendEvent((e) => {
      if (e.created_at < started - 5) return; // replayed history
      const list = phrasesFor(e, doorOpen);
      if (e.type === "door_state") doorOpen = e.data?.state === "UNLOCKED";
      if (list.length) announceMany(`ev:${e.id}`, list);
    });
  }, []);
}

export function VoiceToggle() {
  const [, tick] = useState(0);
  useEffect(() => onVoiceChange(() => tick((n) => n + 1)), []);
  if (!supported()) return null;
  const off = muted();
  const blocked = !off && !canSpeak();
  const label = off ? "Voice announcements off (click to turn on)" : blocked ? "Voice announcements: click anywhere on the page to enable them (browser rule)"
    : "Voice announcements on (click to mute)";
  return (
    <button type="button" class={`voice-toggle grid h-32 w-32 cursor-pointer place-items-center rounded-8 border-0 bg-transparent ${blocked ? "voice-blocked" : ""}`}
      aria-label={label} title={label} aria-pressed={!off} data-testid="voice-toggle" data-state={off ? "muted" : blocked ? "blocked" : "on"}
      onClick={() => setMuted(!off)}>
      <Icon name={off ? "volumeX" : "volume2"} size="1.4rem" strokeWidth={2} class={off ? "text-(color:--text-muted)" : "glow-icon text-[#9fd0ff]"} />
    </button>
  );
}
