import { describe, expect, test } from "bun:test";
import { parseRoute } from "../src/lib/hooks";

describe("parseRoute", () => {
  test.each([
    ["#/live-monitoring", "live-monitoring"],
    ["#live-monitoring", "live-monitoring"],
    ["#/live-monitoring?x=1", "live-monitoring"],
    ["#/dashboard", "dashboard"],
    ["#/settings", "settings"],
    ["", "dashboard"],
    ["#/", "dashboard"],
    ["#/no-such-page", "dashboard"],
  ])("%p -> %s", (hash, route) => {
    expect(parseRoute(hash)).toBe(route as never);
  });
});
