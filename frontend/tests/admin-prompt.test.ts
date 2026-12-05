import { describe, expect, test } from "bun:test";
import { declineReadPrompt, onTokenRequest, readPromptDeclined, requestAdminToken, setAdminToken, type TokenRequest } from "../src/api/admin";

describe("admin token prompt (audit fix)", () => {
  test("a second request shares the open dialog instead of cancelling the first", async () => {
    let shown: TokenRequest | null = null;
    let opened = 0;
    const off = onTokenRequest((r) => {
      if (r && r !== shown) opened++;
      shown = r;
    });
    const change = requestAdminToken("missing"); // e.g. the user pressed Save
    const poll = requestAdminToken("missing"); // a background read got 401 while the dialog is open
    expect(opened).toBe(1);
    expect(poll).toBe(change);
    shown!.resolve("the-token");
    expect(await change).toBe("the-token"); // was null: the poll cancelled the change
    expect(await poll).toBe("the-token");
    off();
    setAdminToken(null);
  });

  test("declining for reads is remembered until a token is entered", () => {
    setAdminToken(null);
    expect(readPromptDeclined()).toBe(false);
    declineReadPrompt();
    expect(readPromptDeclined()).toBe(true);
    setAdminToken("t");
    expect(readPromptDeclined()).toBe(false);
    setAdminToken(null);
  });
});
