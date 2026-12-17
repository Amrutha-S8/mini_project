import { describe, expect, test } from "bun:test";
import { parseApprovalHash } from "../src/approval/ApprovalPage";
import { parsePairHash } from "../src/approval/PairPage";

describe("approval link", () => {
  const token = "12.1750000120.AbC_d-ef.0123456789abcdef0123456789abcdef01234567";
  test("the WhatsApp link opens the approval page with the chosen action", () => {
    expect(parseApprovalHash(`#/approval/${token}?a=approve`)).toEqual({ token, action: "approve" });
    expect(parseApprovalHash(`#/approval/${token}?a=reject`)).toEqual({ token, action: "reject" });
    expect(parseApprovalHash(`#approval/${token}`)).toEqual({ token, action: null });
  });
  test("anything else is the normal app, and an unknown action does nothing by itself", () => {
    expect(parseApprovalHash("#/settings")).toBeNull();
    expect(parseApprovalHash("")).toBeNull();
    expect(parseApprovalHash("#/approval/")).toBeNull();
    expect(parseApprovalHash(`#/approval/${token}?a=open-door`)).toEqual({ token, action: null });
  });
});

describe("mobile pairing link", () => {
  test("parses valid one-time pairing hash and ignores short or unrelated hashes", () => {
    expect(parsePairHash("#/pair/AbCdEfGhIjKlMnOpQrStUvWx")).toEqual({ code: "AbCdEfGhIjKlMnOpQrStUvWx" });
    expect(parsePairHash("#pair/1234567890abcdef")).toEqual({ code: "1234567890abcdef" });
    expect(parsePairHash("#/pair/short")).toBeNull();
    expect(parsePairHash("#/settings")).toBeNull();
    expect(parsePairHash("")).toBeNull();
  });
});
