// Reading UPI payment QR codes.
// A UPI QR contains text like: upi://pay?pa=shop@okaxis&pn=Sharma%20Store&mc=5411
//   pa = payee address (the UPI ID)   pn = payee name

export const MAX_UPI_LENGTH = 100; // same limits as the contract
export const MAX_NAME_BYTES = 64;

const UPI_ID_PATTERN = /^[a-z0-9._-]+@[a-z0-9._-]+$/;

/** True if the text looks like a UPI ID the contract will accept. */
export function isValidUpiId(upiId) {
  return (
    typeof upiId === "string" &&
    upiId.length >= 3 &&
    upiId.length <= MAX_UPI_LENGTH &&
    UPI_ID_PATTERN.test(upiId)
  );
}

/** UPI IDs are not case-sensitive, so we always compare them in lowercase. */
export function normalizeUpiId(upiId) {
  return String(upiId || "").trim().toLowerCase();
}

/**
 * Parse the text from a scanned QR code.
 * Returns { ok: true, upiId, payeeName, raw } or { ok: false, error }.
 * `raw` is the original text, kept unchanged so it can be handed to the UPI app.
 */
export function parseUpiQr(text) {
  if (typeof text !== "string" || text.trim() === "") {
    return { ok: false, error: "The QR code is empty." };
  }
  const raw = text.trim();
  if (!/^upi:\/\/pay\?/i.test(raw)) {
    return { ok: false, error: "This is not a UPI payment QR code." };
  }

  // Read the query string. Keys are matched without caring about case (PA, pa, Pa).
  const params = new URLSearchParams(raw.slice(raw.indexOf("?") + 1));
  const values = {};
  for (const [key, value] of params) {
    const k = key.toLowerCase();
    if (!(k in values)) values[k] = value;
  }

  const upiId = normalizeUpiId(values.pa);
  if (!upiId) return { ok: false, error: "This UPI QR has no UPI ID (pa) in it." };
  if (!isValidUpiId(upiId)) return { ok: false, error: `"${upiId}" is not a valid UPI ID.` };

  return {
    ok: true,
    upiId,
    payeeName: (values.pn || "").trim(),
    raw,
  };
}

/** Cut a string so its UTF-8 size fits the contract's byte limit, without breaking a character. */
export function clampUtf8(text, maxBytes = MAX_NAME_BYTES) {
  const encoder = new TextEncoder();
  let out = "";
  for (const char of String(text)) {
    if (encoder.encode(out + char).length > maxBytes) break;
    out += char;
  }
  return out;
}

/** Build a UPI QR string. Used only by the demo sticker maker. */
export function buildUpiQr(upiId, payeeName) {
  const params = new URLSearchParams({ pa: upiId, pn: payeeName, cu: "INR" });
  return `upi://pay?${params.toString().replace(/\+/g, "%20")}`;
}
