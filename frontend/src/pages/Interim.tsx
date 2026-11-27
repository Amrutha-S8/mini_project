/**
 * Interim views for Security Events (Page 4), Analytics (Page 5) and Settings (Page 6).
 *
 * Those pages are not built yet. The access activity, statistics and access control settings cards that used
 * to sit on Access Management are shown here unchanged, so nothing that already worked is lost while the
 * project moves to its six-page structure. Each view is replaced when its page is built.
 */
import { useState } from "preact/hooks";
import { Icon } from "../components/Icon";
import { api } from "../api/client";
import { Card, useAccessData } from "../access/shared";
import { ActivityCard, ActivityDialog, OverrideDialog, SettingsCard, StatsCard } from "../access/sections";
import { AdminTokenDialog, Toasts, useToasts } from "../access/ui";

function InterimNotice({ page, later }: { page: string; later: string }) {
  return (
    <Card label={`${page} not built yet`} class="interim-notice flex items-start gap-10 px-16 py-10" delay={40}>
      <Icon name="circleAlert" size="1.1rem" class="mt-1 shrink-0 text-[#ffc53d]" />
      <div class="text-12 leading-relaxed">
        <span class="font-semibold">{page} is not built yet.</span>{" "}
        <span class="text-(color:--text-muted)">The card below moved here from Access Management and works with the real backend. {later}</span>
      </div>
    </Card>
  );
}

export function InterimSecurityEvents() {
  const d = useAccessData();
  const [all, setAll] = useState(false);
  return (
    <>
      <InterimNotice page="Security Events" later="The full event history, member filters, AI security analysis and notification history come with Page 4." />
      <ActivityCard decisions={d.decisions} error={d.error} onViewAll={() => setAll(true)} />
      {all && <ActivityDialog settings={d.settings} onClose={() => setAll(false)} onChanged={() => { d.loadDecisions(); d.loadStats(); }} />}
      <AdminTokenDialog />
    </>
  );
}

export function InterimAnalytics() {
  const d = useAccessData();
  return (
    <>
      <InterimNotice page="Analytics" later="Trends, time-based filters and reports come with Page 5." />
      <StatsCard stats={d.stats} range={d.range} onRange={d.setRange} error={d.error} />
    </>
  );
}

export function InterimSettings() {
  const d = useAccessData();
  const toasts = useToasts();
  const [override, setOverride] = useState(false);
  return (
    <>
      <InterimNotice page="Settings" later="Camera, WhatsApp/SMS, alert preferences and admin configuration join these settings with Page 6. Theme is in the top-right menu." />
      <SettingsCard settings={d.settings} status={d.status} error={d.error}
        onChange={async (changes) => {
          try {
            d.setSettings(await api.updateAccessSettings(changes));
          } catch (e) {
            toasts.push("bad", `Setting not changed: ${(e as Error).message}`, 8000);
          }
        }}
        onOverride={() => setOverride(true)} />
      {override && <OverrideDialog seconds={d.settings?.auto_relock_enabled ? d.settings.relock_seconds : null} onClose={() => setOverride(false)}
        onDone={(msg) => toasts.push("warn", msg, 8000)} />}
      <AdminTokenDialog />
      <Toasts items={toasts.items} dismiss={toasts.dismiss} />
    </>
  );
}
