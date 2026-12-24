import { describe, expect, it } from "vitest";
import { distanceMeters, formatDistance, fromMicroDegrees, toMicroDegrees } from "./geo.js";

describe("distanceMeters", () => {
  it("is zero for the same point", () => {
    expect(distanceMeters({ lat: 28.6139, lng: 77.209 }, { lat: 28.6139, lng: 77.209 })).toBe(0);
  });

  it("measures about 111 m for 0.001 degrees of latitude", () => {
    const d = distanceMeters({ lat: 28.6139, lng: 77.209 }, { lat: 28.6149, lng: 77.209 });
    expect(d).toBeGreaterThan(110);
    expect(d).toBeLessThan(112);
  });

  it("accounts for longitude shrinking away from the equator", () => {
    // 0.001 degrees of longitude is ~111 m at the equator, ~98 m at Delhi's latitude
    const atEquator = distanceMeters({ lat: 0, lng: 0 }, { lat: 0, lng: 0.001 });
    const atDelhi = distanceMeters({ lat: 28.6139, lng: 77.209 }, { lat: 28.6139, lng: 77.21 });
    expect(atEquator).toBeCloseTo(111.2, 0);
    expect(atDelhi).toBeCloseTo(97.6, 0);
  });

  it("gets a known long distance right (Delhi to Mumbai, about 1,150 km)", () => {
    const d = distanceMeters({ lat: 28.6139, lng: 77.209 }, { lat: 19.076, lng: 72.8777 });
    expect(d / 1000).toBeGreaterThan(1140);
    expect(d / 1000).toBeLessThan(1160);
  });
});

describe("micro-degrees", () => {
  it("converts both ways with 6 decimals", () => {
    expect(toMicroDegrees(28.613939)).toBe(28613939);
    expect(toMicroDegrees(-33.8688)).toBe(-33868800);
    expect(fromMicroDegrees(77209000)).toBe(77.209);
    expect(fromMicroDegrees(toMicroDegrees(12.345678))).toBe(12.345678);
  });
});

describe("formatDistance", () => {
  it("shows metres or kilometres", () => {
    expect(formatDistance(12.4)).toBe("12 m");
    expect(formatDistance(2345)).toBe("2.3 km");
    expect(formatDistance(45000)).toBe("45 km");
  });
});
