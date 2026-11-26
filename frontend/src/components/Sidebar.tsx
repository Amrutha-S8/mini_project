import { Icon, type IconName } from "./Icon";
import { LogoShield, Portrait } from "./Graphics";
import { navigate, routes, type RouteId } from "../lib/hooks";

const navIcons: Record<RouteId, IconName> = {
  dashboard: "house",
  "live-monitoring": "video",
  "access-management": "users",
  "security-events": "shieldCheck",
  "ai-assistant": "sparkles",
  analytics: "chartNoAxesColumn",
  settings: "settings",
};

export function Sidebar({ active }: { active: RouteId }) {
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
          <Portrait class="h-full w-full" />
        </div>
        <div class="leading-tight">
          <div class="text-12 font-semibold">Amrutha S</div>
          <div class="mt-2 text-10 text-(color:--text-muted)">Admin</div>
        </div>
      </div>
    </aside>
  );
}
