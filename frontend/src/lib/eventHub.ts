/** One shared /ws/events connection for app-wide listeners (voice, door status). Opens on the first listener,
 *  closes after the last one leaves. */
import { subscribeEvents } from "../api/client";
import type { EventDto } from "../api/types";

type EventListener = (e: EventDto) => void;
type StateListener = (connected: boolean) => void;

const events = new Set<EventListener>();
const states = new Set<StateListener>();
let stop: (() => void) | null = null;
let connected: boolean | null = null;

export function onBackendEvent(onEvent: EventListener, onState?: StateListener): () => void {
  events.add(onEvent);
  if (onState) {
    states.add(onState);
    if (connected !== null) onState(connected);
  }
  if (!stop) {
    stop = subscribeEvents(
      (e) => events.forEach((l) => {
        try {
          l(e);
        } catch (err) {
          console.error("event listener failed", err); // one listener must not stop the others
        }
      }),
      (c) => {
        connected = c;
        states.forEach((l) => l(c));
      },
    );
  }
  return () => {
    events.delete(onEvent);
    if (onState) states.delete(onState);
    if (events.size === 0 && stop) {
      stop();
      stop = null;
      connected = null;
    }
  };
}
