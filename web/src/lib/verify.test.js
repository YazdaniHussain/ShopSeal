import { describe, expect, it } from "vitest";
import { verifyScan } from "./verify.js";

const here = { lat: 28.6139, lng: 77.209, accuracy: 10 };
const shop = (id, upiId, latOffset = 0, active = true) => ({
  id,
  owner: `0xowner${id}`,
  name: `Shop ${id}`,
  upiId,
  lat: 28.6139 + latOffset, // 0.0001 deg ≈ 11 m
  lng: 77.209,
  registeredAt: 1_700_000_000,
  active,
});

describe("verifyScan", () => {
  it("GREEN when the UPI ID matches an active shop right here", () => {
    const r = verifyScan({ upiId: "real@okdemo", location: here, shops: [shop(1, "real@okdemo", 0.0002)] });
    expect(r.status).toBe("green");
    expect(r.match.shop.id).toBe(1);
  });

  it("compares UPI IDs without caring about case", () => {
    const r = verifyScan({ upiId: "REAL@OkDemo", location: here, shops: [shop(1, "real@okdemo")] });
    expect(r.status).toBe("green");
  });

  it("RED when a shop is registered here but the sticker has another UPI ID", () => {
    const r = verifyScan({ upiId: "scam@okdemo", location: here, shops: [shop(1, "real@okdemo")] });
    expect(r.status).toBe("red");
    expect(r.nearby[0].shop.name).toBe("Shop 1");
  });

  it("YELLOW when nothing is registered nearby", () => {
    const r = verifyScan({ upiId: "real@okdemo", location: here, shops: [shop(1, "other@okdemo", 0.01)] });
    expect(r.status).toBe("yellow");
    expect(r.reason).toBe("not-registered");
  });

  it("YELLOW, never green, when the location is missing or too inaccurate", () => {
    const shops = [shop(1, "real@okdemo")];
    expect(verifyScan({ upiId: "real@okdemo", location: null, shops }).status).toBe("yellow");
    const vague = { ...here, accuracy: 500 };
    const r = verifyScan({ upiId: "real@okdemo", location: vague, shops });
    expect(r.status).toBe("yellow");
    expect(r.reason).toBe("location-inaccurate");
  });

  it("ignores deactivated shops", () => {
    const r = verifyScan({ upiId: "real@okdemo", location: here, shops: [shop(1, "real@okdemo", 0, false)] });
    expect(r.status).toBe("yellow");
  });

  it("uses ~50 m, widened by GPS accuracy, as 'nearby'", () => {
    const shops = [shop(1, "real@okdemo", 0.0006)]; // ~67 m away
    expect(verifyScan({ upiId: "real@okdemo", location: { ...here, accuracy: 5 }, shops }).status).toBe("yellow");
    expect(verifyScan({ upiId: "real@okdemo", location: { ...here, accuracy: 30 }, shops }).status).toBe("green");
  });

  it("with several shops nearby, finds the matching one and lists all sorted by distance", () => {
    const shops = [shop(1, "a@okdemo", 0.0003), shop(2, "b@okdemo", 0.0001), shop(3, "c@okdemo", 0.0002)];
    const r = verifyScan({ upiId: "a@okdemo", location: here, shops });
    expect(r.status).toBe("green");
    expect(r.match.shop.id).toBe(1);
    expect(r.nearby.map((x) => x.shop.id)).toEqual([2, 3, 1]);
  });

  describe("neighbour watch", () => {
    const NOW = 1_700_000_000 + 3600; // one hour after the real shop registered
    const real = shop(1, "real@okdemo");
    const scam = { ...shop(2, "scam@okdemo", 0.00005), registeredAt: NOW - 300 }; // 5 min old, ~6 m away

    it("a scammer who registers next to a real shop is NOT green (under review)", () => {
      const r = verifyScan({ upiId: "scam@okdemo", location: here, shops: [real, scam], now: NOW });
      expect(r.status).toBe("yellow");
      expect(r.reason).toBe("under-review");
      expect(r.trusted[0].shop.id).toBe(1);
    });

    it("the real shop's QR stays green while the newcomer is under review", () => {
      const r = verifyScan({ upiId: "real@okdemo", location: here, shops: [real, scam], now: NOW });
      expect(r.status).toBe("green");
    });

    it("RED once the real shop objects", () => {
      const objected = { ...scam, objectedBy: 1 };
      const r = verifyScan({ upiId: "scam@okdemo", location: here, shops: [real, objected], now: NOW });
      expect(r.status).toBe("red");
      expect(r.reason).toBe("objected");
    });

    it("a genuine neighbour nobody objects to becomes trusted after 24 hours", () => {
      const later = scam.registeredAt + 24 * 3600 + 1;
      const r = verifyScan({ upiId: "scam@okdemo", location: here, shops: [real, scam], now: later });
      expect(r.status).toBe("green");
    });

    it("the first shop at a spot is trusted at once", () => {
      const first = { ...shop(5, "first@okdemo"), registeredAt: NOW - 60 };
      const r = verifyScan({ upiId: "first@okdemo", location: here, shops: [first], now: NOW });
      expect(r.status).toBe("green");
    });

    it("the SAME owner adding a second QR (Paytm + PhonePe) is trusted at once", () => {
      const second = { ...scam, upiId: "real2@okdemo", owner: real.owner };
      const r = verifyScan({ upiId: "real2@okdemo", location: here, shops: [real, second], now: NOW });
      expect(r.status).toBe("green");
    });

    it("the shop's OLD sticker after a bank change is yellow (old QR), not a scam alert", () => {
      const updated = { ...real, upiId: "newbank@okdemo" };
      const history = [{ shopId: 1, oldUpiId: "real@okdemo" }];
      const r = verifyScan({ upiId: "real@okdemo", location: here, shops: [updated], now: NOW, history });
      expect(r.status).toBe("yellow");
      expect(r.reason).toBe("old-qr");
      expect(verifyScan({ upiId: "newbank@okdemo", location: here, shops: [updated], now: NOW, history }).status).toBe("green");
    });

    it("a sticker that matches no trusted shop here is RED even if review shops exist", () => {
      const r = verifyScan({ upiId: "other@okdemo", location: here, shops: [real, scam], now: NOW });
      expect(r.status).toBe("red");
      expect(r.reason).toBe("mismatch");
    });
  });

  it("reports when the scanned UPI ID belongs to a shop somewhere else", () => {
    const r = verifyScan({ upiId: "far@okdemo", location: here, shops: [shop(1, "far@okdemo", 0.05)] });
    expect(r.status).toBe("yellow");
    expect(r.elsewhere[0].shop.id).toBe(1);
  });
});
