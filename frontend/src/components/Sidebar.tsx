import { Icon, type IconName } from "./Icon";
import { LogoShield, Portrait } from "./Graphics";
import { navigate, routes, type RouteId } from "../lib/hooks";
import { useEffect, useState } from "preact/hooks";
import { api, subscribeEvents } from "../api/client";
import type { MemberDto } from "../api/types";
import { AuthedImg } from "./AuthedImg";
import { useProfile } from "../settings/ProfileAndAi";

/** The member registered as "Self (Homeowner)" in Access Management, from the backend. */
function useHomeowner(): { member: MemberDto | null; state: "loading" | "ok" | "none" | "offline" } {
  const [r, setR] = useState<{ member: MemberDto | null; state: "loading" | "ok" | "none" | "offline" }>({ member: null, state: "loading" });
  useEffect(() => {
    let alive = true;
    const load = () => api.members().then(
      (ms) => {
        if (!alive) return;
        const m = ms.find((x) => x.relation === "Self (Homeowner)") ?? null;
        setR({ member: m, state: m ? "ok" : "none" });
      },
      () => alive && setR((x) => ({ ...x, state: x.member ? x.state : "offline" })),
    );
    load();
    const unsub = subscribeEvents((e) => { if (e.type === "enrollment") load(); }, (up) => { if (up) load(); });
    return () => { alive = false; unsub(); };
  }, []);
  return r;
}

const navIcons: Record<RouteId, IconName> = {
  dashboard: "house",
  "live-monitoring": "video",
  "access-management": "users",
  "security-events": "shieldCheck",
  analytics: "chartNoAxesColumn",
  settings: "settings",
};

export function Sidebar({ active }: { active: RouteId }) {
  const owner = useHomeowner();
  const m = owner.member;
  const profile = useProfile(); // Settings > Homeowner profile; falls back to the member registered as yourself
  const shownName = profile?.name || m?.name;
  return (
    <aside class="sidebar panel flex flex-col px-9 pt-18 pb-20" aria-label="Main navigation">
      <div class="brand flex flex-col items-center">
        <LogoShield class="logo-glow h-52 w-46" />
        <div class="brand-title mt-12 text-center text-16 leading-[1.25] font-semibold tracking-[-0.01em] text-glow">
          Smart Home{" "}
          <br />
          Security
        </div>
      </div>

      <nav class="mt-22">
        <ul class="m-0 flex list-none flex-col p-0">
          {routes.map((r, i) => (
            <li key={r.id} class={i === 0 ? "mb-10" : ""}>
              <a
                href={`#/${r.id}`}
                aria-current={active === r.id ? "page" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(r.id);
                }}
                class="nav-item flex h-34 items-center gap-10 rounded-8 pr-6 pl-9 text-11 font-medium no-underline"
              >
                <Icon name={navIcons[r.id]} class="nav-icon shrink-0" size="1.125rem" strokeWidth={2.2} />
                <span class="whitespace-nowrap">{r.label}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div class="profile mt-auto flex items-center gap-8 pl-1">
        <div class="relative h-44 w-44 shrink-0 overflow-hidden rounded-full border-2 border-[#5aa8ff] shadow-[0_0_0.6rem_rgba(80,160,255,0.7)]">
          {m?.has_photo ? <AuthedImg src={api.memberPhotoUrl(m.id, m.photo_updated_at)} alt={`Photo of ${m.name}`} class="h-full w-full object-cover" />
            : <Portrait class="h-full w-full" />}
        </div>
        <div class="min-w-0 leading-tight" data-testid="sidebar-profile" data-state={owner.state}>
          <div class="truncate text-12 font-semibold" title={profile?.home || undefined}>{shownName || "Homeowner"}</div>
          <div class="mt-2 text-10 text-(color:--text-muted)">
            {shownName ? "Admin" : owner.state === "none" ? <a class="am-link" href="#/access-management">Register yourself</a> : owner.state === "offline" ? "Backend offline" : "Admin"}
          </div>
        </div>
      </div>
    </aside>
  );
}
