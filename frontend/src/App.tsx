import { AdminTokenDialog } from "./access/ui";
import { Sidebar } from "./components/Sidebar";
import { Header } from "./components/Header";
import { AccessOverviewCard, QuickActionsCard, RecentActivityCard, SecurityStatusCard, TotalEventsCard } from "./components/Cards";
import { LiveMonitoring } from "./pages/LiveMonitoring";
import { AccessManagement } from "./pages/AccessManagement";
import { Settings } from "./pages/Settings";
import { Analytics } from "./pages/Analytics";
import { SecurityEvents } from "./pages/SecurityEvents";
import { HologramStage } from "./scene/HologramStage";
import { securityState, useDashboard } from "./dashboard/useDashboard";
import { routes, useRoute, useTheme } from "./lib/hooks";

export function App() {
  const route = useRoute();
  const [theme, setTheme] = useTheme();
  const isDashboard = route === "dashboard";
  const title = routes.find((r) => r.id === route)!.label;

  return (
    <div class="app-shell">
      <div class="app-frame">
        <Sidebar active={route} />

        <main class="main-panel panel" aria-label={title}>
          {/* Kept mounted (and paused) on placeholder routes so returning to the dashboard is instant. */}
          <div class={isDashboard ? "contents" : "hidden"}>
            <HologramStage theme={theme} active={isDashboard} />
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

/** Every other route has its own page above, so this is the Dashboard. Data: last 24 h from the backend. */
function DashboardCards() {
  const { data, error } = useDashboard();
  return (
    <>
      <div class="left-col flex flex-col">
        <SecurityStatusCard status={securityState(data, error)} />
        <TotalEventsCard data={data} error={error} />
        <RecentActivityCard data={data} error={error} />
      </div>
      <div class="center-spacer" />
      <div class="right-col flex flex-col">
        <AccessOverviewCard data={data} error={error} />
        <QuickActionsCard />
      </div>
    </>
  );
}
