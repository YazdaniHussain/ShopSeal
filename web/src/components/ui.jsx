// Small building blocks shared by the pages.

import { useEffect, useState } from "react";
import Icon from "./Icon.jsx";

/** Page header with optional back button and a right-side slot. */
export function AppBar({ title, back, right }) {
  return (
    <header className="appbar">
      {back ? (
        <a className="icon-btn" href={back} aria-label="Back"><Icon name="back" /></a>
      ) : (
        <span className="appbar-gap" />
      )}
      <h1>{title}</h1>
      {right || <span className="appbar-gap" />}
    </header>
  );
}

/** Coloured circle with the shop's first letter, like contact avatars in payment apps. */
const AVATAR_COLOURS = ["#5b47e0", "#0e8f6e", "#d9480f", "#1971c2", "#c2255c", "#7048e8", "#2b8a3e", "#e67700"];
export function Avatar({ name = "?", id = 0, size = 44 }) {
  const letter = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <span className="avatar" style={{ width: size, height: size, background: AVATAR_COLOURS[id % AVATAR_COLOURS.length], fontSize: size * 0.42 }}>
      {letter}
    </span>
  );
}

/** A tappable list row: leading icon/avatar, title + subtitle, trailing text, chevron. */
export function Row({ href, onClick, lead, title, sub, trail, danger, chevron = true, external }) {
  const content = (
    <>
      {lead && <span className="row-lead">{lead}</span>}
      <span className="row-main">
        <span className={`row-title ${danger ? "danger" : ""}`}>{title}</span>
        {sub && <span className="row-sub">{sub}</span>}
      </span>
      {trail && <span className="row-trail">{trail}</span>}
      {chevron && <Icon name={external ? "link" : "chevron"} size={18} className="row-chev" />}
    </>
  );
  if (href) {
    return (
      <a className="row" href={href} target={external ? "_blank" : undefined} rel={external ? "noreferrer" : undefined}>
        {content}
      </a>
    );
  }
  return (
    <button className="row" onClick={onClick} type="button">
      {content}
    </button>
  );
}

/** Bottom bar that stays fixed above the keyboard area: the main action of a screen. */
export function ActionBar({ children }) {
  return (
    <div className="actionbar">
      <div className="actionbar-inner">{children}</div>
    </div>
  );
}

/** Two or three options in one control (like iOS/Android filters). */
export function Segmented({ options, value, onChange }) {
  return (
    <div className="segmented" role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} className={value === o.value ? "on" : ""} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Short message that slides up from the bottom and disappears. */
export function useToast() {
  const [msg, setMsg] = useState("");
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => setMsg(""), 2200);
    return () => clearTimeout(id);
  }, [msg]);
  const toast = msg ? <div className="toast" role="status">{msg}</div> : null;
  return [toast, setMsg];
}

/** Inline message box. tone: info | warn | bad | good */
export function Alert({ tone = "info", children }) {
  const icon = tone === "good" ? "check" : tone === "info" ? "info" : "alert";
  return (
    <div className={`inline-alert ${tone}`}>
      <Icon name={icon} size={18} />
      <div>{children}</div>
    </div>
  );
}
