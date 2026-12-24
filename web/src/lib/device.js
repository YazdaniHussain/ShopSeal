// What kind of device is this? Used to decide whether a UPI app hand-off makes sense.

const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";

export const isAndroid = /Android/i.test(ua);
// iPadOS reports itself as a Mac, so also check for a touch screen.
export const isIOS =
  /iPhone|iPad|iPod/i.test(ua) ||
  (typeof navigator !== "undefined" && /Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
export const isMobile = isAndroid || isIOS;

export const hasInjectedWallet = () => typeof window !== "undefined" && !!window.ethereum;

/** Opens this same page inside the MetaMask mobile app's built-in browser. */
export function metaMaskDeepLink() {
  const { host, pathname, hash } = window.location;
  return `https://metamask.app.link/dapp/${host}${pathname}${hash}`;
}

export const isStandalonePwa = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
