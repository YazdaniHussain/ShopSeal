// One activity entry: shop registered, UPI ID changed, or shop closed.
// Looks like a transaction row in a payments app: avatar, text, time on the right.

import { EXPLORER } from "../lib/config.js";
import { shortAddress, timeAgo } from "../lib/format.js";
import Icon from "./Icon.jsx";
import { Avatar } from "./ui.jsx";

const KIND = {
  ShopRegistered: { text: "Joined the register", badge: "check", tone: "good" },
  UpiUpdated: { text: "Changed UPI ID", badge: "edit", tone: "warn" },
  ShopDeactivated: { text: "Closed", badge: "power", tone: "bad" },
  ShopObjected: { text: "Objected to by the shop next door", badge: "alert", tone: "bad" },
};

export default function EventItem({ event, shopName, isNew, compact }) {
  const kind = KIND[event.type] || { text: event.type, badge: "info", tone: "" };
  const name = event.name || shopName || `Shop #${event.shopId}`;

  return (
    <li className={`activity ${isNew ? "fresh" : ""}`}>
      <a href={`#/history/${event.shopId}`} className="activity-link">
        <span className="activity-avatar">
          <Avatar name={name} id={event.shopId} size={42} />
          <span className={`badge ${kind.tone}`}><Icon name={kind.badge} size={11} stroke={3} /></span>
        </span>
        <span className="activity-main">
          <span className="activity-title">{name}</span>
          <span className="activity-sub">
            {kind.text}
            {event.type === "UpiUpdated" && !compact && <> · {event.newUpiId}</>}
            {event.type === "ShopRegistered" && !compact && <> · {event.upiId}</>}
          </span>
        </span>
        <span className="activity-time">{event.timestamp ? timeAgo(event.timestamp).replace(" ago", "") : ""}</span>
      </a>
      {!compact && (
        <a className="activity-proof" href={`${EXPLORER}/tx/${event.txHash}`} target="_blank" rel="noreferrer">
          Block {event.blockNumber.toLocaleString("en-IN")}
          {event.owner && ` · ${shortAddress(event.owner)}`}
        </a>
      )}
    </li>
  );
}
