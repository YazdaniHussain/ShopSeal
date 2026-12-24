// Home screen: what ShopSeal is, registered shops near you, live activity from the chain, how it works.
// Scanning starts from the round button in the tab bar, so it is not repeated here.

import { useState } from "react";
import EventItem from "../components/EventItem.jsx";
import { Avatar } from "../components/ui.jsx";
import Icon from "../components/Icon.jsx";
import { distanceMeters, formatDistance, getCurrentLocation } from "../lib/geo.js";
import { trustOf } from "../lib/verify.js";
import { useLive } from "../live.jsx";
import { newcomersNear } from "./History.jsx";

/** Shops owned by the wallet this browser last connected with, and new QRs registered next to them. */
function neighbourAlerts(shops) {
  let owner = null;
  try { owner = localStorage.getItem("shopseal.owner"); } catch { /* private mode */ }
  if (!owner) return [];
  const mine = shops.filter((s) => s.active && s.owner.toLowerCase() === owner.toLowerCase());
  return mine.flatMap((m) => newcomersNear(m, shops).map((n) => ({ mine: m, ...n })));
}

const HOW = [
  { n: "1", title: "Shop saves its QR", text: "The owner scans the sticker already on the counter. Its UPI ID and the shop's location go on the blockchain." },
  { n: "2", title: "You scan before paying", text: "We look up the shop registered within about 50 m of you and compare UPI IDs." },
  { n: "3", title: "You get a clear answer", text: "Green, it matches. Red, someone changed the code. Yellow, we couldn't confirm." },
];

export default function Home() {
  const live = useLive();
  const loading = live.status === "connecting";
  const names = Object.fromEntries(live.shops.map((s) => [s.id, s.name]));
  const activeShops = live.shops.filter((s) => s.active).length;
  const alerts = neighbourAlerts(live.shops);

  return (
    <div className="home">
      <header className="home-top">
        <div className="logo-line">
          <img src="/icons/icon.svg" alt="" width="34" height="34" />
          <div>
            <strong>ShopSeal</strong>
            <span className={`net ${live.status}`}>
              <span className="net-dot" />
              {live.status === "live"
                ? `Sepolia test network · block ${live.block?.toLocaleString("en-IN")}`
                : live.status === "offline"
                  ? "Offline, retrying…"
                  : "Connecting…"}
            </span>
          </div>
        </div>
      </header>

      <section className="feature">
        <div className="feature-text">
          <h2>Is this QR really the shop's?</h2>
          <p>Scammers stick their own QR over the shop's. Tap the scan button below to check it before you pay.</p>
          <span className="feature-tags">Free · No wallet · No sign-up</span>
        </div>
        <div className="feature-art" aria-hidden="true">
          <Icon name="qr" size={64} stroke={1.4} />
          <span className="feature-seal"><Icon name="check" size={20} stroke={3} /></span>
        </div>
      </section>

      {alerts.map((a) => (
        <a key={a.shop.id} href={`#/history/${a.mine.id}`} className="alert-card">
          <span className="alert-icon"><Icon name="alert" size={20} /></span>
          <span>
            <strong>New QR registered {formatDistance(a.distance)} from {a.mine.name}</strong>
            <span>{a.shop.name} · {a.shop.upiId}. Not yours? Tap to object.</span>
          </span>
          <Icon name="chevron" size={18} />
        </a>
      ))}

      <NearYou shops={live.shops} />

      <section className="panel">
        <div className="panel-head">
          <h3>Live on the register</h3>
          {!loading && <span className="panel-count">{activeShops} {activeShops === 1 ? "shop" : "shops"}</span>}
        </div>
        {loading ? (
          <ul className="skeleton-list">{[0, 1, 2].map((i) => <li key={i}><span /><span /></li>)}</ul>
        ) : live.events.length === 0 ? (
          <div className="empty">
            <Icon name="store" size={30} stroke={1.6} />
            <p>No shops yet. The first one to register will appear here within seconds.</p>
            <a href="#/register" className="text-btn">Register a shop</a>
          </div>
        ) : (
          <ul className="activity-list">
            {live.events.slice(0, 6).map((e) => (
              <EventItem key={e.key} event={e} shopName={names[e.shopId]} isNew={live.newKeys.has(e.key)} compact />
            ))}
          </ul>
        )}
        {live.events.length > 6 && <a className="panel-more" href="#/history">See all activity</a>}
      </section>

      <section className="how">
        <h3>How ShopSeal works</h3>
        <div className="how-scroll">
          {HOW.map((h) => (
            <article key={h.n} className="how-card">
              <span className="how-n">{h.n}</span>
              <h4>{h.title}</h4>
              <p>{h.text}</p>
            </article>
          ))}
        </div>
      </section>

      <p className="fineprint">
        Test version on the Sepolia network with made-up UPI IDs. ShopSeal never moves money; it only checks the code.
      </p>
    </div>
  );
}

// ---------- Registered shops near you ----------

const NEAR_RADIUS_M = 2000;
const TRUST = {
  trusted: { text: "Trusted", tone: "good" },
  review: { text: "Under review", tone: "warn" },
  objected: { text: "Objected", tone: "bad" },
};

/** One tap: read the phone's location and list the closest registered shops from the blockchain. */
function NearYou({ shops }) {
  const [state, setState] = useState({ stage: "idle" }); // idle | busy | done | error

  async function locate() {
    setState({ stage: "busy" });
    try {
      setState({ stage: "done", location: await getCurrentLocation() });
    } catch (err) {
      setState({ stage: "error", message: err.message });
    }
  }

  const near =
    state.stage === "done"
      ? shops
          .filter((s) => s.active)
          .map((s) => ({ shop: s, distance: distanceMeters(state.location, s), trust: trustOf(s, shops) }))
          .filter((x) => x.distance <= NEAR_RADIUS_M)
          .sort((a, b) => a.distance - b.distance)
          .slice(0, 4)
      : [];

  return (
    <section className="panel near">
      <div className="panel-head">
        <h3>Registered shops near you</h3>
        {state.stage === "done" && <button className="text-btn small" onClick={locate}>Refresh</button>}
      </div>
      {state.stage === "idle" && (
        <button className="near-start" onClick={locate}>
          <span className="location-icon"><Icon name="pin" size={20} /></span>
          <span>
            <strong>Use my location</strong>
            <span>See which shops within 2 km are on the register before you pay</span>
          </span>
          <Icon name="chevron" size={18} />
        </button>
      )}
      {state.stage === "busy" && <p className="near-msg"><span className="spin" /> Finding your location…</p>}
      {state.stage === "error" && (
        <p className="near-msg">{state.message} <button className="text-btn small" onClick={locate}>Try again</button></p>
      )}
      {state.stage === "done" && near.length === 0 && (
        <p className="near-msg">No registered shops within 2 km yet. If a shop near you isn't listed, ShopSeal can't verify its QR.</p>
      )}
      {near.length > 0 && (
        <ul className="activity-list">
          {near.map(({ shop, distance, trust }) => (
            <li key={shop.id} className="activity">
              <a className="activity-link" href={`#/history/${shop.id}`}>
                <Avatar name={shop.name} id={shop.id} size={42} />
                <span className="activity-main">
                  <span className="activity-title">{shop.name}</span>
                  <span className="activity-sub"><span className={`status-text ${TRUST[trust].tone}`}>{TRUST[trust].text}</span> · {shop.upiId}</span>
                </span>
                <span className="activity-time">{formatDistance(distance)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
