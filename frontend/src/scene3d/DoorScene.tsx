/**
 * Mount point for the separate Spline 3D entrance scene.
 *
 *   <DoorScene render={(state) => <SplineEntrance state={state} />} />
 *
 * `render` receives only a DoorSceneState (see state.ts). Without `render`, or if it throws, nothing is
 * drawn and the rest of the app is unaffected: the existing door status on Live Monitoring and Settings stays
 * the source of truth. useDoorScene() can also be used directly.
 */
import { Component, type ComponentChildren, type VNode } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { api, subscribeEvents } from "../api/client";
import { useBackendState } from "../lib/backend";
import { applyDoorEvent, decisionFromEvent, sceneState, TRANSITION_MS, type DoorSceneState, type SceneFacts } from "./state";

export function useDoorScene(): DoorSceneState {
  const backend = useBackendState();
  const [facts, setFacts] = useState<SceneFacts>({ online: false, door: null, doorSeenAt: Date.now(), previousDoor: null, lastDecision: null });
  const [now, setNow] = useState(Date.now());
  const ref = useRef(facts);
  ref.current = facts;
  useEffect(() => {
    let alive = true;
    const load = () => api.door().then((door) => alive && setFacts((f) => ({ ...f, door, online: true, previousDoor: f.door?.state ?? null,
      doorSeenAt: f.door?.state === door.state ? f.doorSeenAt : Date.now() })), () => alive && setFacts((f) => ({ ...f, online: false })));
    load();
    const unsub = subscribeEvents((ev) => {
      const t = Date.now();
      setFacts((f) => {
        const d = decisionFromEvent(ev);
        return applyDoorEvent(d ? { ...f, lastDecision: d } : f, ev, t);
      });
    }, (connected) => { if (connected) load(); });
    const tick = window.setInterval(() => setNow(Date.now()), 250);
    return () => { alive = false; unsub(); window.clearInterval(tick); };
  }, []);
  useEffect(() => {
    if (backend === "offline") setFacts((f) => ({ ...f, online: false }));
    if (backend === "online" && !ref.current.online) api.door().then((door) => setFacts((f) => ({ ...f, door, online: true })), () => undefined);
  }, [backend]);
  return sceneState(facts, now);
}

class Guard extends Component<{ children: ComponentChildren }, { failed: boolean }> {
  state = { failed: false };
  componentDidCatch() {
    this.setState({ failed: true }); // a broken 3D scene must never break the page
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function DoorScene({ render }: { render?: (state: DoorSceneState) => VNode | null }) {
  const state = useDoorScene();
  if (!render) return null;
  return <Guard>{render(state)}</Guard>;
}

export { TRANSITION_MS };
export type { DoorSceneState };
