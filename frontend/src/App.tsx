import { Sidebar } from "./components/Sidebar";
import { Header } from "./components/Header";
import { AccessOverviewCard, QuickActionsCard, RecentActivityCard, SecurityStatusCard, TotalEventsCard } from "./components/Cards";
import { PlaceholderPage } from "./components/PlaceholderPage";
import { LiveMonitoring } from "./pages/LiveMonitoring";
import { AccessManagement } from "./pages/AccessManagement";
import { HologramStage } from "./scene/HologramStage";
import { dashboardPreview } from "./data/preview";
import { routes, useRoute, useTheme } from "./lib/hooks";

export function App() {
  const route = useRoute();
  const [theme, setTheme] = useTheme();
  const data = dashboardPreview;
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
              <Header title={title} theme={theme} onThemeChange={setTheme} notifications={data.notifications} showPreviewChip={false} />
              <LiveMonitoring />
            </div>
          ) : route === "access-management" ? (
            <div class="access-grid">
              <Header title={title} theme={theme} onThemeChange={setTheme} notifications={data.notifications} showPreviewChip={false} titleIcon="users" />
              <AccessManagement />
            </div>
          ) : (
          <div class="main-grid">
            <Header title={isDashboard ? "Dashboard" : title} theme={theme} onThemeChange={setTheme} notifications={data.notifications} />

            {isDashboard ? (
              <>
                <div class="left-col flex flex-col">
                  <SecurityStatusCard data={data.securityStatus} />
                  <TotalEventsCard data={data.totalEvents} />
                  <RecentActivityCard data={data.recentActivity} />
                </div>
                <div class="center-spacer" />
                <div class="right-col flex flex-col">
                  <AccessOverviewCard access={data.access} />
                  <QuickActionsCard />
                </div>
              </>
            ) : (
              <PlaceholderPage title={title} />
            )}
          </div>
          )}
        </main>
      </div>
    </div>
  );
}
