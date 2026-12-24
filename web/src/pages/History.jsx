// Shops & history: every registration and UPI change, read from contract events.
// The owner's wallet can also change the UPI ID or close the shop from the shop page.

import { useState } from "react";
import Icon from "../components/Icon.jsx";
import QrReader from "../components/QrReader.jsx";
import { Alert, AppBar, Avatar, Row, Segmented } from "../components/ui.jsx";
import { connectWallet, friendlyError } from "../lib/chain.js";
import { EXPLORER } from "../lib/config.js";
import { formatDate, shortAddress, timeAgo } from "../lib/format.js";
import { parseUpiQr } from "../lib/upi.js";
import { distanceMeters, formatDistance } from "../lib/geo.js";
import { REVIEW_PERIOD_S, REVIEW_RADIUS_M, trustOf } from "../lib/verify.js";
import { useLive } from "../live.jsx";

export default function History({ shopId }) {
  return shopId ? <ShopPage id={Number(shopId)} /> : <ShopList />;
}

// ---------- List ----------

function ShopList() {
  const live = useLive();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const q = query.trim().toLowerCase();

  const changed = new Set(live.events.filter((e) => e.type === "UpiUpdated").map((e) => e.shopId));
  const shops = [...live.shops]
    .reverse()
    .filter((s) => (filter === "active" ? s.active : filter === "changed" ? changed.has(s.id) : true))
    .filter((s) => !q || s.name.toLowerCase().includes(q) || s.upiId.includes(q));

  return (
    <div className="page-pad">
      <AppBar title="Registered shops" />
      <label className="searchbar">
        <Icon name="search" size={19} />
        <input placeholder="Search by name or UPI ID" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "All" },
          { value: "active", label: "Active" },
          { value: "changed", label: "UPI changed" },
        ]}
      />

      {live.status === "connecting" ? (
        <ul className="skeleton-list">{[0, 1, 2, 3].map((i) => <li key={i}><span /><span /></li>)}</ul>
      ) : shops.length === 0 ? (
        <div className="empty">
          <Icon name="store" size={30} stroke={1.6} />
          <p>{live.shops.length === 0 ? "No shops registered yet." : "No shops match."}</p>
        </div>
      ) : (
        <div className="list">
          {shops.map((s) => (
            <Row
              key={s.id}
              href={`#/history/${s.id}`}
              lead={<Avatar name={s.name} id={s.id} />}
              title={s.name}
              sub={<span className="mono">{s.upiId}</span>}
              trail={
                <span className="trail-stack">
                  {!s.active && <span className="status-text bad">Closed</span>}
                  {s.active && s.objectedBy > 0 && <span className="status-text bad">Objected</span>}
                  {s.active && !s.objectedBy && changed.has(s.id) && <span className="status-text warn">Changed</span>}
                  <span>{timeAgo(s.registeredAt).replace(" ago", "")}</span>
                </span>
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- One shop ----------

const TIMELINE = {
  ShopRegistered: { title: "Registered", tone: "good" },
  UpiUpdated: { title: "UPI ID changed", tone: "warn" },
  ShopDeactivated: { title: "Closed by owner", tone: "bad" },
  ShopObjected: { title: "Objected to by an older shop next door", tone: "bad" },
};

const TRUST_TEXT = { trusted: "Trusted", review: "Under review (24 h)", objected: "Objected to" };

function ShopPage({ id }) {
  const live = useLive();
  const shop = live.shops.find((s) => s.id === id);
  const events = live.events.filter((e) => e.shopId === id || e.byShopId === id);
  const trust = shop ? trustOf(shop, live.shops) : null;

  if (!shop) {
    return (
      <div className="page-pad">
        <AppBar title="Shop" back="#/history" />
        {live.status === "connecting" ? <ul className="skeleton-list"><li><span /><span /></li></ul> : <p className="muted">Shop #{id} wasn't found.</p>}
      </div>
    );
  }

  return (
    <div className="page-pad">
      <AppBar title="" back="#/history" />
      <section className="profile">
        <Avatar name={shop.name} id={shop.id} size={68} />
        <h2>{shop.name}</h2>
        <p className="mono">{shop.upiId}</p>
        <span className={`status-text ${!shop.active || trust === "objected" ? "bad" : trust === "review" ? "warn" : "good"}`}>
          {shop.active ? `${TRUST_TEXT[trust]} · registered ${timeAgo(shop.registeredAt)}` : "Closed"}
        </span>
      </section>

      <div className="list">
        <Row
          href={`https://www.google.com/maps?q=${shop.lat},${shop.lng}`}
          external
          lead={<span className="row-icon"><Icon name="pin" size={20} /></span>}
          title="Location"
          sub={`${shop.lat.toFixed(5)}, ${shop.lng.toFixed(5)}`}
        />
        <Row
          href={`${EXPLORER}/address/${shop.owner}`}
          external
          lead={<span className="row-icon"><Icon name="user" size={20} /></span>}
          title="Owner wallet"
          sub={<span className="mono">{shortAddress(shop.owner)}</span>}
        />
      </div>

      <h3 className="section-label">History</h3>
      <ol className="timeline">
        {events.map((e) => {
          // An objection made BY this shop reads differently from one made AGAINST it.
          const t = e.type === "ShopObjected" && e.byShopId === shop.id
            ? { title: "Objected to a new QR next door", tone: "warn" }
            : TIMELINE[e.type] || { title: e.type, tone: "" };
          return (
            <li key={e.key} className={`${t.tone} ${live.newKeys.has(e.key) ? "fresh" : ""}`}>
              <span className="tl-dot" />
              <div className="tl-body">
                <strong>{t.title}</strong>
                {e.type === "ShopRegistered" && <span className="mono">{e.upiId}</span>}
                {e.type === "ShopObjected" && (
                  <span>{e.shopId === shop.id ? `By shop #${e.byShopId}, which was here first` : <a href={`#/history/${e.shopId}`}>See shop #{e.shopId}</a>}</span>
                )}
                {e.type === "UpiUpdated" && (
                  <span className="mono"><s>{e.oldUpiId}</s> → {e.newUpiId}</span>
                )}
                <a href={`${EXPLORER}/tx/${e.txHash}`} target="_blank" rel="noreferrer">
                  {e.timestamp ? formatDate(e.timestamp) : "…"} · block {e.blockNumber.toLocaleString("en-IN")}
                </a>
              </div>
            </li>
          );
        })}
      </ol>

      {shop.active && <OwnerTools shop={shop} shops={live.shops} onDone={live.refresh} />}
    </div>
  );
}

function OwnerTools({ shop, shops, onDone }) {
  const [wallet, setWallet] = useState(null);
  const [mode, setMode] = useState(null); // null | "scan"
  const [newUpi, setNewUpi] = useState(null);
  const [status, setStatus] = useState({ stage: "idle" });
  const isOwner = wallet && wallet.address.toLowerCase() === shop.owner.toLowerCase();
  const challengers = newcomersNear(shop, shops);
  const busy = status.stage === "wallet" || status.stage === "pending";

  async function connect() {
    try {
      setWallet(await connectWallet());
      setStatus({ stage: "idle" });
    } catch (err) {
      setStatus({ stage: "error", message: friendlyError(err) });
    }
  }

  async function send(action) {
    setStatus({ stage: "wallet" });
    try {
      const tx = action === "update"
        ? await wallet.contract.updateUpi(shop.id, newUpi.upiId)
        : action === "deactivate"
          ? await wallet.contract.deactivateShop(shop.id)
          : await wallet.contract.objectTo(shop.id, action.objectTo);
      setStatus({ stage: "pending", hash: tx.hash });
      await tx.wait();
      setStatus({ stage: "done", text: action === "update" ? "UPI ID updated." : action === "deactivate" ? "Shop closed." : "Objection saved. Customers scanning that QR will now see red." });
      setNewUpi(null);
      setMode(null);
      onDone();
    } catch (err) {
      setStatus({ stage: "error", message: friendlyError(err) });
    }
  }

  return (
    <>
      {challengers.length > 0 && (
        <>
          <h3 className="section-label">New QRs registered next to this shop</h3>
          <div className="list">
            {challengers.map(({ shop: s, distance }) => (
              <Row
                key={s.id}
                onClick={() => {
                  if (!isOwner) return setStatus({ stage: "error", message: "Connect this shop's owner wallet first (below)." });
                  if (!busy && window.confirm(`Object to "${s.name}" (${s.upiId})? Customers scanning its QR will see red.`)) send({ objectTo: s.id });
                }}
                lead={<Avatar name={s.name} id={s.id} size={40} />}
                title={`${s.name}`}
                sub={<span className="mono">{s.upiId} · {formatDistance(distance)} away · {timeAgo(s.registeredAt)}</span>}
                trail={<span className="status-text bad">Object</span>}
                chevron={false}
              />
            ))}
          </div>
          <p className="fineprint left">
            Not your QR? Object within 24 hours of its registration. A genuine shop next door you can leave alone.
          </p>
        </>
      )}
      <h3 className="section-label">Owner</h3>
      {!wallet ? (
        <div className="list">
          <Row onClick={connect} lead={<span className="row-icon"><Icon name="wallet" size={20} /></span>} title="I own this shop" sub="Connect the wallet that registered it" />
        </div>
      ) : !isOwner ? (
        <Alert tone="warn">{shortAddress(wallet.address)} isn't the owner. Only {shortAddress(shop.owner)} can make changes.</Alert>
      ) : (
        <>
          <div className="list">
            <Row onClick={() => setMode(mode === "scan" ? null : "scan")} lead={<span className="row-icon"><Icon name="edit" size={20} /></span>} title="New bank account? Change UPI ID" sub="Scan your new QR. It turns green at once" />
            <Row
              onClick={() => !busy && window.confirm(`Close "${shop.name}"? This can't be undone.`) && send("deactivate")}
              lead={<span className="row-icon bad"><Icon name="power" size={20} /></span>}
              title="Close this shop"
              sub="Customers will no longer see it as verified"
              danger
              chevron={false}
            />
          </div>
          {mode === "scan" && (
            <div className="owner-scan">
              {newUpi ? (
                <div className="found-card">
                  <Icon name="qr" size={28} />
                  <div><span>New UPI ID</span><strong className="mono">{newUpi.upiId}</strong></div>
                  <button className="text-btn" onClick={() => setNewUpi(null)}>Change</button>
                </div>
              ) : (
                <QrReader
                  hint="Scan the new sticker"
                  onResult={(text) => {
                    const parsed = parseUpiQr(text);
                    parsed.ok ? setNewUpi(parsed) : setStatus({ stage: "error", message: parsed.error });
                  }}
                />
              )}
              {newUpi && <button className="btn-main" disabled={busy} onClick={() => send("update")}>Save new UPI ID</button>}
            </div>
          )}
        </>
      )}
      {status.stage === "wallet" && <Alert>Confirm in MetaMask…</Alert>}
      {status.stage === "pending" && (
        <Alert>Saving on the blockchain. <a href={`${EXPLORER}/tx/${status.hash}`} target="_blank" rel="noreferrer">Track it</a></Alert>
      )}
      {status.stage === "done" && <Alert tone="good">{status.text}</Alert>}
      {status.stage === "error" && <Alert tone="bad">{status.message}</Alert>}
    </>
  );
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
