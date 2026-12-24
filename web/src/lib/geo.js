// Location helpers.

const EARTH_RADIUS_M = 6_371_000;

/** The contract stores degrees x 1,000,000 as whole numbers (Solidity has no decimals). */
export function toMicroDegrees(degrees) {
  return Math.round(degrees * 1_000_000);
}

export function fromMicroDegrees(micro) {
  return Number(micro) / 1_000_000;
}

/**
 * Distance in metres between two { lat, lng } points (degrees),
 * using the haversine formula for distance on a sphere.
 */
export function distanceMeters(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(meters) {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(meters < 10_000 ? 1 : 0)} km`;
}

/** Readable reasons for location failures. */
export class LocationError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code; // "unsupported" | "denied" | "unavailable" | "timeout"
  }
}

/**
 * Ask the browser for the phone's location.
 * Resolves { lat, lng, accuracy } where accuracy is in metres (lower is better).
 */
export function getCurrentLocation({ timeoutMs = 15000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new LocationError("unsupported", "This browser cannot share location."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        }),
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new LocationError("denied", "Location permission was denied."));
        } else if (err.code === err.TIMEOUT) {
          reject(new LocationError("timeout", "Getting your location took too long."));
        } else {
          reject(new LocationError("unavailable", "Your location is not available right now."));
        }
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 },
    );
  });
}
