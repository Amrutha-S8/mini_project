import { Icon } from "./Icon";
import { navigate } from "../lib/hooks";

/** Temporary destination for routes whose pages are not built yet. */
export function PlaceholderPage({ title }: { title: string }) {
  return (
    <div class="col-span-3 flex items-start justify-center pt-60">
      <section class="glass-card rise-in w-360 px-24 py-22 text-center" aria-label={`${title} placeholder`}>
        <h2 class="m-0 text-16 font-semibold">{title}</h2>
        <p class="mt-8 mb-16 text-12 text-(color:--text-muted)">
          This page has not been built yet. It is a placeholder destination so navigation can be tested.
        </p>
        <button type="button" class="neon-button inline-flex h-32 cursor-pointer items-center gap-8 rounded-8 px-14 text-12" onClick={() => navigate("dashboard")}>
          <Icon name="arrowLeft" size="0.875rem" /> Back to Dashboard
        </button>
      </section>
    </div>
  );
}
