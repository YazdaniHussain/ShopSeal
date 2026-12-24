// Real-time chain state shared by every page.
// Every few seconds: read the latest block number; if there are new blocks,
// fetch any new ShopSeal events and refresh the shop list.

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { fetchAllShops, fetchEvents, getReadProvider } from "./lib/chain.js";
import { DEPLOY_BLOCK, LIVE_POLL_MS } from "./lib/config.js";

const LiveContext = createContext(null);

export function LiveProvider({ children }) {
  const [state, setState] = useState({
    status: "connecting", // "connecting" | "live" | "offline"
    block: null,
    shops: [],
    events: [],
    newKeys: new Set(), // events that arrived since the page opened, for a highlight animation
    lastUpdated: null,
  });
  const lastBlock = useRef(null);
  const busy = useRef(false);

  const tick = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const block = await getReadProvider().getBlockNumber();
      const first = lastBlock.current === null;

      if (first) {
        const [shops, events] = await Promise.all([fetchAllShops(), fetchEvents(DEPLOY_BLOCK, block)]);
        lastBlock.current = block;
        setState((s) => ({ ...s, status: "live", block, shops, events, lastUpdated: Date.now() }));
      } else if (block > lastBlock.current) {
        const fresh = await fetchEvents(lastBlock.current + 1, block);
        const shops = fresh.length ? await fetchAllShops() : null;
        lastBlock.current = block;
        setState((s) => {
          const known = new Set(s.events.map((e) => e.key));
          const added = fresh.filter((e) => !known.has(e.key));
          return {
            ...s,
            status: "live",
            block,
            shops: shops ?? s.shops,
            events: [...added, ...s.events],
            newKeys: new Set([...s.newKeys, ...added.map((e) => e.key)]),
            lastUpdated: Date.now(),
          };
        });
      } else {
        setState((s) => ({ ...s, status: "live", lastUpdated: Date.now() }));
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
