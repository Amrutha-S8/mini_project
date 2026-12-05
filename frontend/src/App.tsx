import { AdminTokenDialog } from "./access/ui";
import { Sidebar } from "./components/Sidebar";
import { Header } from "./components/Header";
import { DoorPanel } from "./door/DoorPanel";
import { useDoorStatus } from "./door/useDoorStatus";
import { useVoiceAnnouncer } from "./voice/useVoice";
import { AccessOverviewCard, ConnectionBanner, QuickActionsCard, RecentActivityCard, SecurityStatusCard, TotalEventsCard } from "./components/Cards";
import { retryNow, useBackendInfo } from "./lib/backend";
import { useEffect } from "preact/hooks";
import { LiveMonitoring } from "./pages/LiveMonitoring";
import { AccessManagement } from "./pages/AccessManagement";
import { Settings } from "./pages/Settings";
import { Analytics } from "./pages/Analytics";
import { SecurityEvents } from "./pages/SecurityEvents";
import { HologramStage } from "./scene/HologramStage";
import { securityState, setStageScanning, stageStatus, useDashboard, useStageScanning } from "./dashboard/useDashboard";
import { routes, useRoute, useTheme } from "./lib/hooks";

export function App() {
  const route = useRoute();
  const [theme, setTheme] = useTheme();
  const isDashboard = route === "dashboard";
  const scanning = useStageScanning();
  const title = routes.find((r) => r.id === route)!.label;
  useVoiceAnnouncer(); // on every page: announcements follow the backend's recorded decisions

  return (
    <div class="app-shell">
      <div class="app-frame">
        <Sidebar active={route} />

        <main class="main-panel panel" aria-label={title}>
          {/* Kept mounted (and paused) on placeholder routes so returning to the dashboard is instant. */}
          <div class={isDashboard ? "contents" : "hidden"}>
            <HologramStage theme={theme} active={isDashboard} scanning={scanning && isDashboard} />
          </div>

          {route === "live-monitoring" ? (
            <div class="live-grid">
              <Header title={title} theme={theme} onThemeChange={setTheme} />
              <LiveMonitoring />
            </div>
          ) : route === "access-management" ? (
            <div class="access-grid">
              <Header title={title} theme={theme} onThemeChange={setTheme} titleIcon="users" />
              <AccessManagement />
            </div>
          ) : route === "security-events" ? (
            <div class="se-grid">
              <Header title={title} theme={theme} onThemeChange={setTheme} titleIcon="shieldCheck" />
              <SecurityEvents />
            </div>
          ) : route === "analytics" ? (
            <div class="an-grid">
              <Header title={title} theme={theme} onThemeChange={setTheme} titleIcon="chartNoAxesColumn" />
              <Analytics />
            </div>
          ) : route === "settings" ? (
            <div class="st-grid">
              <Header title={title} theme={theme} onThemeChange={setTheme} titleIcon="settings" />
              <Settings theme={theme} onThemeChange={setTheme} />
            </div>
          ) : (
          <div class="main-grid">
            <Header title={isDashboard ? "Dashboard" : title} theme={theme} onThemeChange={setTheme} />
            <DashboardCards />

          </div>
          )}
        </main>
      </div>
      {/* last in the page, so it stays above any open dialog that asked for the token */}
      <AdminTokenDialog />
    </div>
  );
}

/** Every other route has its own page above, so this is the Dashboard. All values come from the backend. */
function DashboardCards() {
  const { data, errors, range, setRange, reload } = useDashboard();
  const doorStatus = useDoorStatus();
  const backend = useBackendInfo();
  const online = backend.state === "checking" ? null : backend.state === "online";
  const stage = stageStatus(online, data.today, errors.summary);
  useEffect(() => setStageScanning(stage.scanning), [stage.scanning]);
  useEffect(() => () => setStageScanning(false), []);
  const retry = async () => {
    await retryNow();
    await reload();
  };
  return (
    <>
      <div class="left-col flex min-h-0 flex-col pb-12">
        <SecurityStatusCard status={securityState(online, data, errors)} />
        <TotalEventsCard s={data.today} err={errors.summary} />
        <RecentActivityCard items={data.recent} err={errors.recent} onRetry={retry} />
      </div>
      {/* centre: the 3D animation (the scanning beam follows the camera), the virtual door under it, and a warning only
          while the backend is unreachable */}
      <div class="center-spacer dash-center flex min-h-0 flex-col items-center justify-between px-14 pb-12">
        <div class="flex max-w-full flex-col items-center gap-6 pt-2">
          <ConnectionBanner state={backend.state} lastOkAt={backend.lastOkAt} nextCheckAt={backend.nextCheckAt} database={errors.summary === "database" ? false : backend.database} onRetry={retry} />
        </div>
        <div class="dash-door"><DoorPanel status={doorStatus} /></div>
      </div>
      <div class="right-col flex min-h-0 flex-col pb-12">
        <AccessOverviewCard s={data.overview} err={errors.overview} range={range} onRange={setRange} />
        <QuickActionsCard s={data.today} />
      </div>
    </>
  );
}
