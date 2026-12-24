// Real-time chain state shared by every page.
//
// Fast start: the last state we saw is saved on the device, so the register appears instantly
// when the app opens. Then, every few seconds: read the latest block number; if there are new
// blocks, fetch only the NEW ShopSeal events since the last block we saw and refresh the shops.
// (The scan check itself never uses this saved copy: it always reads the chain fresh.)

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { fetchAllShops, fetchBlockNumber, fetchEvents } from "./lib/chain.js";
import { CONTRACT_ADDRESS, DEPLOY_BLOCK, LIVE_POLL_MS } from "./lib/config.js";

const LiveContext = createContext(null);
const CACHE_KEY = `shopseal.cache.${CONTRACT_ADDRESS.toLowerCase()}`; // new contract = new cache

function loadCache() {
  try {
    const saved = JSON.parse(localStorage.getItem(CACHE_KEY));
    if (saved && Array.isArray(saved.shops) && Array.isArray(saved.events) && saved.block) return saved;
  } catch {
    /* no cache or private mode */
  }
  return null;
}

function saveCache(block, shops, events) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ block, shops, events: events.slice(0, 300) }));
  } catch {
    /* storage full or private mode: the app still works, just without the instant start */
  }
}

export function LiveProvider({ children }) {
  const cached = useRef(loadCache()).current;
  const [state, setState] = useState({
    // With a saved copy we can show the register immediately, marked as "connecting" until refreshed.
    status: "connecting", // "connecting" | "live" | "offline"
    block: cached?.block ?? null,
    shops: cached?.shops ?? [],
    events: cached?.events ?? [],
    hasData: !!cached,
    newKeys: new Set(), // events that arrived since the page opened, for a highlight animation
    lastUpdated: null,
  });
  const lastBlock = useRef(cached?.block ?? null);
  const shopsChecked = useRef(false);
  const busy = useRef(false);

  const tick = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const block = await fetchBlockNumber();
      const from = lastBlock.current === null ? DEPLOY_BLOCK : lastBlock.current + 1;

      if (block >= from || !shopsChecked.current) {
        // Shops are one quick call; events only for the blocks we haven't seen yet.
        const [shops, fresh] = await Promise.all([fetchAllShops(), block >= from ? fetchEvents(from, block) : []]);
        const firstLoad = lastBlock.current === null;
        lastBlock.current = block;
        shopsChecked.current = true;
        setState((s) => {
          const known = new Set(s.events.map((e) => e.key));
          const added = fresh.filter((e) => !known.has(e.key));
          const events = [...added, ...s.events];
          saveCache(block, shops, events);
          return {
            ...s,
            status: "live",
            hasData: true,
            block,
            shops,
            events,
            newKeys: firstLoad || !s.hasData ? s.newKeys : new Set([...s.newKeys, ...added.map((e) => e.key)]),
            lastUpdated: Date.now(),
          };
        });
      } else {
        setState((s) => ({ ...s, status: "live", block, lastUpdated: Date.now() }));
      }
    } catch (err) {
      console.warn("Live update failed:", err);
      setState((s) => ({ ...s, status: "offline" }));
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    tick();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") tick(); // pause when the tab is hidden
    }, LIVE_POLL_MS);
    return () => clearInterval(id);
  }, [tick]);

  return <LiveContext.Provider value={{ ...state, refresh: tick }}>{children}</LiveContext.Provider>;
}

export function useLive() {
  return useContext(LiveContext);
}
