// The decision: GREEN, RED or YELLOW.
// Pure functions (no network, no phone APIs), so they are easy to test.

import { distanceMeters } from "./geo.js";
import { normalizeUpiId } from "./upi.js";

export const SHOP_RADIUS_M = 50; // a shop "is here" if it is within about 50 m
export const MAX_ACCURACY_M = 100; // worse GPS than this = we cannot check
export const REVIEW_RADIUS_M = 100; // neighbour watch: same as the contract's ~110 m box
export const REVIEW_PERIOD_S = 24 * 3600; // same as the contract's REVIEW_PERIOD

export const sameOwner = (a, b) => String(a.owner).toLowerCase() === String(b.owner).toLowerCase();

/**
 * How much to trust one shop record:
 *  "objected" - an older shop next to it objected (contract: objectedBy != 0)
 *  "review"   - registered by a DIFFERENT wallet after another shop that was already close by,
 *               less than 24 h ago, so that shop's owner can still object.
 *               (The same owner adding a second QR, e.g. Paytm + PhonePe, is trusted at once.)
 *  "trusted"  - otherwise
 */
export function trustOf(shop, shops, nowSec = Date.now() / 1000) {
  if (shop.objectedBy) return "objected";
  if (nowSec - shop.registeredAt >= REVIEW_PERIOD_S) return "trusted";
  const olderNeighbour = shops.some(
    (s) =>
      s.id !== shop.id &&
      !sameOwner(s, shop) &&
      s.active &&
      !s.objectedBy &&
      s.registeredAt < shop.registeredAt &&
      distanceMeters(s, shop) <= REVIEW_RADIUS_M,
  );
  return olderNeighbour ? "review" : "trusted";
}

/** Older trusted shops close to a shop under review (who can object to it). */
export function olderNeighbours(shop, shops) {
  return shops
    .filter((s) => s.id !== shop.id && !sameOwner(s, shop) && s.active && !s.objectedBy && s.registeredAt < shop.registeredAt)
    .map((s) => ({ shop: s, distance: distanceMeters(s, shop) }))
    .filter((x) => x.distance <= REVIEW_RADIUS_M)
    .sort((a, b) => a.distance - b.distance);
}

/**
 * @param upiId    UPI ID read from the scanned sticker
 * @param location { lat, lng, accuracy } of the customer's phone, or null
 * @param shops    all shops read from the blockchain ({ lat, lng } in degrees)
 * @param now      current unix time in seconds (for the review period)
 * @param history  UpiUpdated events [{ shopId, oldUpiId }], to recognise a shop's OLD sticker
 * @returns {{ status, reason, match?, nearby, elsewhere, trusted }}
 */
export function verifyScan({ upiId, location, shops, now = Date.now() / 1000, history = [] }) {
  const scanned = normalizeUpiId(upiId);
  const empty = { nearby: [], elsewhere: [], trusted: [] };

  if (!location) return { status: "yellow", reason: "location-missing", ...empty };
  if (!(location.accuracy <= MAX_ACCURACY_M)) {
    return { status: "yellow", reason: "location-inaccurate", ...empty };
  }

  // GPS error can push us away from the shop, so widen the circle by the
  // reported accuracy, at most doubling it (50 m -> up to 100 m).
  const searchRadius = SHOP_RADIUS_M + Math.min(location.accuracy, SHOP_RADIUS_M);

  const withDistance = shops
    .filter((shop) => shop.active)
    .map((shop) => ({ shop, distance: distanceMeters(location, shop), trust: trustOf(shop, shops, now) }))
    .sort((a, b) => a.distance - b.distance);

  const nearby = withDistance.filter((x) => x.distance <= searchRadius);
  const trusted = nearby.filter((x) => x.trust === "trusted");
  const elsewhere = withDistance.filter(
    (x) => x.distance > searchRadius && normalizeUpiId(x.shop.upiId) === scanned,
  );
  const result = (status, reason, match) => ({ status, reason, match, nearby, elsewhere, trusted });

  const matches = nearby.filter((x) => normalizeUpiId(x.shop.upiId) === scanned);
  const best =
    matches.find((x) => x.trust === "trusted") ||
    matches.find((x) => x.trust === "review") ||
    matches[0];

  if (best?.trust === "trusted") return result("green", "match", best);
  // The owner of the shop here objected to this registration: treat it as a scam.
  if (best?.trust === "objected") return result("red", "objected", best);
  // Registered recently right next to an existing shop: never green until the review period ends.
  if (best?.trust === "review") return result("yellow", "under-review", best);

  // The sticker is a shop's previous UPI ID: the shop changed account. Not a scam, but out of date.
  const oldOf = trusted.find((x) =>
    history.some((h) => h.shopId === x.shop.id && normalizeUpiId(h.oldUpiId) === scanned),
  );
  if (oldOf) return result("yellow", "old-qr", oldOf);

  // A trusted shop is registered right here, but this sticker pays someone else.
  if (trusted.length > 0) return result("red", "mismatch");

  return result("yellow", "not-registered");
}

/** Newer, not-yet-objected shops within ~100 m that this shop can still object to. */
export function newcomersNear(shop, shops, nowSec = Date.now() / 1000) {
  return shops
    .filter((s) => s.id !== shop.id && s.active && !s.objectedBy && s.registeredAt > shop.registeredAt)
    .filter((s) => s.owner.toLowerCase() !== shop.owner.toLowerCase()) // your own extra QRs are fine
    .filter((s) => nowSec - s.registeredAt < REVIEW_PERIOD_S)
    .map((s) => ({ shop: s, distance: distanceMeters(s, shop) }))
    .filter((x) => x.distance <= REVIEW_RADIUS_M);
}
