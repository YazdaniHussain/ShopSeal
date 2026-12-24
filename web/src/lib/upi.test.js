import { describe, expect, it } from "vitest";
import { buildUpiQr, clampUtf8, isValidUpiId, parseUpiQr } from "./upi.js";

describe("parseUpiQr", () => {
  it("reads the UPI ID and payee name from a typical PhonePe/Paytm style QR", () => {
    const raw = "upi://pay?pa=sharmastore.demo@okdemo&pn=Sharma%20General%20Store&mc=5411&tr=&cu=INR";
    const r = parseUpiQr(raw);
    expect(r.ok).toBe(true);
    expect(r.upiId).toBe("sharmastore.demo@okdemo");
    expect(r.payeeName).toBe("Sharma General Store");
    expect(r.raw).toBe(raw); // kept unchanged for the UPI app hand-off
  });

  it("lowercases the UPI ID and accepts upper-case keys and scheme", () => {
    const r = parseUpiQr("UPI://PAY?PA=Shop.Demo@OkDemo&PN=Shop");
    expect(r.ok).toBe(true);
    expect(r.upiId).toBe("shop.demo@okdemo");
    expect(r.payeeName).toBe("Shop");
  });

  it("decodes '+' as a space in the name", () => {
    expect(parseUpiQr("upi://pay?pa=a@okdemo&pn=Tea+Stall").payeeName).toBe("Tea Stall");
  });

  it("uses the first pa if a QR repeats it", () => {
    expect(parseUpiQr("upi://pay?pa=first@okdemo&pa=second@okdemo").upiId).toBe("first@okdemo");
  });

  it("works when the name is missing", () => {
    const r = parseUpiQr("upi://pay?pa=shop@okdemo");
    expect(r.ok).toBe(true);
    expect(r.payeeName).toBe("");
  });

  it("rejects non-UPI QR codes", () => {
    expect(parseUpiQr("https://example.com").ok).toBe(false);
    expect(parseUpiQr("hello").ok).toBe(false);
    expect(parseUpiQr("").ok).toBe(false);
    expect(parseUpiQr(null).ok).toBe(false);
  });

  it("rejects a UPI QR without a valid pa", () => {
    expect(parseUpiQr("upi://pay?pn=Shop").ok).toBe(false);
    expect(parseUpiQr("upi://pay?pa=notanid&pn=Shop").ok).toBe(false);
    expect(parseUpiQr("upi://pay?pa=two@at@signs").ok).toBe(false);
  });
});

describe("isValidUpiId", () => {
  it("matches the contract's rules", () => {
    expect(isValidUpiId("shop@okdemo")).toBe(true);
    expect(isValidUpiId("a.b-c_d@ybl")).toBe(true);
    expect(isValidUpiId("Shop@okdemo")).toBe(false); // must be lowercase
    expect(isValidUpiId("shop @okdemo")).toBe(false);
    expect(isValidUpiId("@okdemo")).toBe(false);
    expect(isValidUpiId("shop@")).toBe(false);
    expect(isValidUpiId("a".repeat(95) + "@okdemo")).toBe(false); // over 100
  });
});

describe("clampUtf8", () => {
  it("keeps short names and cuts long ones to 64 bytes", () => {
    expect(clampUtf8("Tea Stall")).toBe("Tea Stall");
    expect(new TextEncoder().encode(clampUtf8("x".repeat(100))).length).toBe(64);
  });
  it("does not split a multi-byte character (Hindi text)", () => {
    const out = clampUtf8("शर्मा जनरल स्टोर शर्मा जनरल स्टोर शर्मा");
    expect(new TextEncoder().encode(out).length).toBeLessThanOrEqual(64);
    expect(out).not.toContain("�");
  });
});

describe("buildUpiQr", () => {
  it("produces a QR string that parses back to the same values", () => {
    const r = parseUpiQr(buildUpiQr("demo@okdemo", "Sharma General Store"));
    expect(r.upiId).toBe("demo@okdemo");
    expect(r.payeeName).toBe("Sharma General Store");
  });
});
