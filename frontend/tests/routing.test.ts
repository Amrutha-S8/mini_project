import { describe, expect, test } from "bun:test";
import { parseRoute, routes } from "../src/lib/hooks";

describe("parseRoute", () => {
  test.each([
    ["#/live-monitoring", "live-monitoring"],
    ["#live-monitoring", "live-monitoring"],
    ["#/live-monitoring?x=1", "live-monitoring"],
    ["#/dashboard", "dashboard"],
    ["#/settings", "settings"],
    ["#/security-events?member=3", "security-events"],
    ["", "dashboard"],
    ["#/", "dashboard"],
    ["#/no-such-page", "dashboard"],
    // removed page: old bookmarks land on the Dashboard instead of a dead page
    ["#/ai-assistant", "dashboard"],
  ])("%p -> %s", (hash, route) => {
    expect(parseRoute(hash)).toBe(route as never);
  });
});

describe("navigation", () => {
  test("exactly the six pages, in sidebar order", () => {
    expect(routes.map((r) => r.label)).toEqual(["Dashboard", "Live Monitoring", "Access Management", "Security Events", "Analytics", "Settings"]);
  });
});
