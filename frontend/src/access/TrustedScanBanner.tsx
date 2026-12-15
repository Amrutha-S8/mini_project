/**
 * Live subscriber for active Trusted Friend face enrollment sessions.
 * On Live Monitoring, displays the guided 4-step face scanning panel automatically.
 * On other pages, displays a compact floating banner to jump straight to Live Monitoring.
 */
import { useCallback, useEffect, useState } from "preact/hooks";
import { api, subscribeEvents } from "../api/client";
import type { TrustedEnrollmentDto, TrustedFriendDto } from "../api/types";
import { Icon } from "../components/Icon";
import { navigate, type RouteId } from "../lib/hooks";
import { TrustedFriendScan } from "./TrustedFriendScan";

function findLiveVideo(): HTMLVideoElement | null {
  if (typeof document === "undefined") return null;
  const videos = document.querySelectorAll<HTMLVideoElement>("video");
  for (const v of videos) {
    if (!v.closest('[data-testid="trusted-scan-panel"]') && v.readyState >= 2 && v.videoWidth > 0) {
      return v;
    }
  }
  return null;
}

export function TrustedScanBanner({ route }: { route: RouteId }) {
  const [enrollment, setEnrollment] = useState<TrustedEnrollmentDto | null>(null);
  const [banner, setBanner] = useState<{ tone: "ok" | "warn"; text: string } | null>(null);

  const load = useCallback(() => {
    api.activeTrustedEnrollment().then(
      (enr) => setEnrollment(enr),
      () => {},
    );
  }, []);

  useEffect(() => {
    load();
    const unsub = subscribeEvents(
      (e) => {
        if (e.type === "guest") load();
      },
      (connected) => {
        if (connected) load();
      },
    );
    return () => unsub();
  }, [load]);

  if (!enrollment && !banner) return null;

  const shared = findLiveVideo();

  if (enrollment && route === "live-monitoring") {
    return (
      <div class="fixed inset-x-0 bottom-16 z-40 mx-auto w-[min(94vw,680px)] shadow-2xl">
        <TrustedFriendScan
          enrollment={enrollment}
          sharedVideoRef={shared ? { current: shared } : undefined}
          onDone={(tf: TrustedFriendDto) => {
            setEnrollment(null);
            setBanner({
              tone: "ok",
              text: `Trusted Friend Registered Successfully! ${tf.name} will be authorized automatically on future visits.`,
            });
            window.setTimeout(() => setBanner(null), 9000);
          }}
          onCancelled={() => {
            setEnrollment(null);
            setBanner({ tone: "warn", text: "Face scanning cancelled. The visitor was NOT saved as a Trusted Friend." });
            window.setTimeout(() => setBanner(null), 6000);
          }}
        />
      </div>
    );
  }

  return (
    <div class="fixed right-16 bottom-16 z-40 flex max-w-420 flex-col gap-8">
      {enrollment && (
        <div
          class="flex items-center gap-10 rounded-12 border border-[#3b82f6]/60 bg-[#0f203e]/95 px-14 py-10 text-12 text-white shadow-xl"
          role="status"
          data-testid="trusted-scan-toast"
        >
          <Icon name="scanFace" size="1.1rem" class="shrink-0 text-[#60a5fa]" />
          <div class="min-w-0 flex-1">
            <div class="font-bold">Trusted Friend Registration</div>
            <div class="text-11 text-[#bfdbfe]">Face scanning requested. Open Live Monitoring to begin.</div>
          </div>
          <button
            type="button"
            class="am-btn am-btn-sm am-btn-primary shrink-0"
            onClick={() => navigate("live-monitoring")}
          >
            Open Camera
          </button>
        </div>
      )}
      {banner && (
        <div
          class={`flex items-center gap-8 rounded-12 border px-14 py-10 text-12 shadow-xl ${
            banner.tone === "ok"
              ? "border-[#22c55e]/50 bg-[#052e16]/95 text-[#bbf7d0]"
              : "border-[#f59e0b]/50 bg-[#451a03]/95 text-[#fde68a]"
          }`}
          role="status"
          data-testid="trusted-scan-result"
        >
          <Icon name={banner.tone === "ok" ? "circleCheck" : "circleAlert"} size="1rem" class="shrink-0" />
          <span class="flex-1">{banner.text}</span>
          <button
            type="button"
            class="cursor-pointer border-0 bg-transparent p-0 text-current opacity-80"
            aria-label="Dismiss"
            onClick={() => setBanner(null)}
          >
            <Icon name="x" size="0.95rem" />
          </button>
        </div>
      )}
    </div>
  );
}
