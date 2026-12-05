import { describe, expect, test } from "bun:test";
import { parseApprovalHash } from "../src/approval/ApprovalPage";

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
