// Home screen: what to do first (scan), quick actions, live activity from the chain, how it works.

import EventItem from "../components/EventItem.jsx";
import Icon from "../components/Icon.jsx";
import { formatDistance } from "../lib/geo.js";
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

const ACTIONS = [
  { href: "#/verify", icon: "scan", label: "Scan QR" },
  { href: "#/register", icon: "shieldCheck", label: "Register shop" },
  { href: "#/history", icon: "store", label: "All shops" },
  { href: "#/demo", icon: "qr", label: "Demo QRs" },
];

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
          <p>Scammers stick their own QR over the shop's. Check it in two seconds before you pay.</p>
          <a href="#/verify" className="btn-light">
            <Icon name="scan" size={20} /> Scan now
          </a>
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

      <section className="quick">
        {ACTIONS.map((a) => (
          <a key={a.label} href={a.href} className="quick-item">
            <span className="quick-icon"><Icon name={a.icon} size={24} /></span>
            <span>{a.label}</span>
          </a>
        ))}
      </section>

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
