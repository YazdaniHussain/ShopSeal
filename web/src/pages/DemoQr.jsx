// Demo helper: printable UPI QR stickers with FAKE UPI IDs, for testing and the demo video.
// One "shop" sticker and one "scammer" sticker to paste over it.

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import Icon from "../components/Icon.jsx";
import { AppBar } from "../components/ui.jsx";
import { buildUpiQr, isValidUpiId, normalizeUpiId } from "../lib/upi.js";

function Sticker({ label, tone, upiId, payeeName }) {
  const [src, setSrc] = useState("");
  const valid = isValidUpiId(upiId);
  const text = buildUpiQr(upiId, payeeName);

  useEffect(() => {
    if (valid) QRCode.toDataURL(text, { width: 520, margin: 2 }).then(setSrc);
  }, [text, valid]);

  return (
    <figure className={`sticker ${tone}`}>
      <figcaption>{label}</figcaption>
      {valid && src ? <img src={src} alt={`QR code for ${upiId}`} /> : <div className="sticker-bad">Invalid UPI ID</div>}
      <strong>{payeeName}</strong>
      <span className="mono">{upiId}</span>
      <em>Test only · fake ID · do not pay</em>
      {src && (
        <a className="text-btn" href={src} download={`${upiId}.png`}>
          <Icon name="download" size={17} /> Save image
        </a>
      )}
    </figure>
  );
}

export default function DemoQr() {
  const [shopUpi, setShopUpi] = useState("sharmastore.demo@okdemo");
  const [shopName, setShopName] = useState("Sharma General Store");
  const [scamUpi, setScamUpi] = useState("quickcash.demo@okdemo");

  return (
    <div className="page-pad">
      <AppBar title="Demo stickers" back="#/more" />
      <p className="lead">
        Register the shop sticker, then put the scammer sticker over it and scan again. Both IDs are made up.
      </p>
      <div className="form-card">
        <label className="input">
          <span>Shop UPI ID</span>
          <input value={shopUpi} onChange={(e) => setShopUpi(normalizeUpiId(e.target.value))} />
        </label>
        <label className="input">
          <span>Shop name</span>
          <input value={shopName} onChange={(e) => setShopName(e.target.value)} />
        </label>
        <label className="input">
          <span>Scammer UPI ID</span>
          <input value={scamUpi} onChange={(e) => setScamUpi(normalizeUpiId(e.target.value))} />
        </label>
      </div>
      <div className="sticker-grid">
        <Sticker label="Shop's real sticker" tone="good" upiId={shopUpi} payeeName={shopName} />
        {/* The scammer copies the shop's name; only the UPI ID differs, exactly like the real trick. */}
        <Sticker label="Scammer's sticker" tone="bad" upiId={scamUpi} payeeName={shopName} />
      </div>
    </div>
  );
}
