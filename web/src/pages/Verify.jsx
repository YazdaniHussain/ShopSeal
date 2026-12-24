// Customer screen: scan a QR sticker -> get location -> read the blockchain -> GREEN / RED / YELLOW.
// No wallet and no cost: everything here is a free read through a public RPC.

import { useState } from "react";
import Icon from "../components/Icon.jsx";
import QrReader from "../components/QrReader.jsx";
import { Avatar, useToast } from "../components/ui.jsx";
import { fetchAllShops } from "../lib/chain.js";
import { isAndroid, isIOS, isMobile } from "../lib/device.js";
import { formatDate, timeAgo } from "../lib/format.js";
import { formatDistance, getCurrentLocation } from "../lib/geo.js";
import { parseUpiQr } from "../lib/upi.js";
import { MAX_ACCURACY_M, verifyScan } from "../lib/verify.js";
import { useLive } from "../live.jsx";
import { go } from "../router.js";

const STEPS = ["QR code read", "Finding where you are", "Checking the shop register"];

export default function Verify() {
  const live = useLive();
  const [phase, setPhase] = useState("scan"); // scan | checking | result
  const [step, setStep] = useState(0);
  const [qr, setQr] = useState(null);
  const [location, setLocation] = useState(null);
  const [result, setResult] = useState(null);
  const [scanError, setScanError] = useState("");
  const [scanKey, setScanKey] = useState(0); // remounts the scanner to restart the camera

  async function onScan(text) {
    const parsed = parseUpiQr(text);
    if (!parsed.ok) {
      setScanError(parsed.error);
      setScanKey((k) => k + 1); // camera stopped after reading: start it again
      return;
    }
    setScanError("");
    setQr(parsed);
    setPhase("checking");
    setStep(1);

    // 1. Where is the customer?
    let loc;
    try {
      loc = await getCurrentLocation();
      setLocation(loc);
    } catch (err) {
      setResult({ status: "yellow", reason: "location-missing", detail: err.message, nearby: [], elsewhere: [] });
      setPhase("result");
      return;
    }

    // 2. Which shops are registered? Always a fresh read, never an old copy.
    setStep(2);
    let shops;
    try {
      shops = await fetchAllShops();
    } catch {
      setResult({ status: "yellow", reason: "network", nearby: [], elsewhere: [] });
      setPhase("result");
      return;
    }

    // 3. Decide.
    // Past UPI IDs from the event log let us recognise a shop's old sticker after a bank change.
    const history = live.events.filter((e) => e.type === "UpiUpdated");
    setResult(verifyScan({ upiId: parsed.upiId, location: loc, shops, history }));
    setPhase("result");
  }

  function reset() {
    setPhase("scan");
    setStep(0);
    setQr(null);
    setResult(null);
    setLocation(null);
    setScanKey((k) => k + 1);
  }

  if (phase === "result") return <Result result={result} qr={qr} location={location} onReset={reset} />;

  return (
    <div className="verify">
      {phase === "scan" && (
        <>
          <QrReader key={scanKey} variant="full" onResult={onScan} onClose={() => go("/")} />
          {scanError && (
            <div className="scan-toast" role="alert">
              <Icon name="alert" size={18} /> {scanError}
            </div>
          )}
        </>
      )}

      {phase === "checking" && (
        <div className="checking">
          <div className="checking-sheet">
            <div className="checking-qr">
              <Icon name="qr" size={26} />
              <div>
                <strong>{qr?.payeeName || "UPI QR"}</strong>
                <span>{qr?.upiId}</span>
              </div>
            </div>
            <ul className="check-steps">
              {STEPS.map((label, i) => (
                <li key={label} className={i < step ? "done" : i === step ? "now" : ""}>
                  <span className="check-dot">{i < step ? <Icon name="check" size={14} stroke={3} /> : i === step ? <span className="spin" /> : null}</span>
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Result ----------

const YELLOW = {
  "location-missing": { title: "Couldn't check", text: "We need your location to know which shop you're at. Allow location for this site, then scan again." },
  "location-inaccurate": { title: "Couldn't check", text: "Your location is too rough right now. Move closer to the entrance or turn on precise location." },
  network: { title: "Couldn't check", text: "We couldn't reach the blockchain. Check your internet connection and try again." },
  "not-registered": { title: "Not registered", text: "This shop isn't on ShopSeal yet, so we can't confirm the QR. Ask the shopkeeper to confirm the name before you pay." },
};

function trustLabel(trust) {
  return trust === "review" ? "under review" : trust === "objected" ? "objected" : "trusted";
}

function Mark({ status }) {
  // Animated circle + tick / cross / exclamation, drawn with SVG strokes.
  return (
    <svg className="mark" viewBox="0 0 96 96" aria-hidden="true">
      <circle className="mark-ring" cx="48" cy="48" r="42" />
      {status === "green" && <path className="mark-path" d="M29 49l13 13 26-28" />}
      {status === "red" && <path className="mark-path" d="M33 33l30 30M63 33L33 63" />}
      {status === "yellow" && <path className="mark-path" d="M48 27v27M48 67v1" />}
    </svg>
  );
}

function Result({ result, qr, location, onReset }) {
  const { status, reason, match, nearby, elsewhere, trusted = [] } = result;
  const shopHere = trusted[0]?.shop; // the established shop at this spot, if any
  const [toast, showToast] = useToast();
  const canOpenUpi = status === "green" && isMobile && /^upi:\/\//i.test(qr.raw);

  async function copyId() {
    try {
      await navigator.clipboard.writeText(qr.upiId);
      showToast("UPI ID copied");
    } catch {
      showToast("Couldn't copy, it's shown on screen");
    }
  }

  return (
    <div className={`result ${status}`}>
      <div className="result-head">
        <button className="icon-btn glass" onClick={() => go("/")} aria-label="Close"><Icon name="close" /></button>
      </div>

      <div className="result-hero">
        <Mark status={status} />
        {status === "green" && (
          <>
            <h1>Verified</h1>
            <p className="result-big">{match.shop.name}</p>
            <p>Registered here since {formatDate(match.shop.registeredAt)}</p>
          </>
        )}
        {status === "red" && reason === "mismatch" && (
          <>
            <h1>Don't pay</h1>
            <p className="result-big">This QR has been changed</p>
            <p>The shop registered here is <strong>{shopHere.name}</strong>, but this code pays someone else.</p>
          </>
        )}
        {status === "red" && reason === "objected" && (
          <>
            <h1>Don't pay</h1>
            <p className="result-big">Reported by the shop here</p>
            <p>
              This QR was registered next to another shop, and that shop's owner objected to it on the blockchain.
            </p>
          </>
        )}
        {status === "yellow" && reason === "under-review" && (
          <>
            <h1>New QR at this shop</h1>
            <p className="result-big">Confirm with the shopkeeper</p>
            <p>
              Someone added this QR {timeAgo(match.shop.registeredAt)}, from a different account than{" "}
              {shopHere ? <strong>{shopHere.name}</strong> : "the shop"} registered here. Ask the shopkeeper if it's
              theirs before paying.
            </p>
          </>
        )}
        {status === "yellow" && reason === "old-qr" && (
          <>
            <h1>Old QR of this shop</h1>
            <p className="result-big">{match.shop.name} has a new UPI ID</p>
            <p>The shop switched to a different account. Ask the shopkeeper for their current QR and scan that one.</p>
          </>
        )}
        {status === "yellow" && reason !== "under-review" && reason !== "old-qr" && (
          <>
            <h1>{YELLOW[reason]?.title}</h1>
            <p>{YELLOW[reason]?.text}</p>
          </>
        )}
      </div>

      <div className="sheet">
        <div className="sheet-grip" />

        <dl className="details">
          <div>
            <dt>Pays to</dt>
            <dd className="mono">{qr.upiId}</dd>
          </div>
          {qr.payeeName && (
            <div>
              <dt>Name on QR</dt>
              <dd>{qr.payeeName}</dd>
            </div>
          )}
          {status === "green" && (
            <div>
              <dt>On register</dt>
              <dd>{timeAgo(match.shop.registeredAt)} · {formatDistance(match.distance)} away</dd>
            </div>
          )}
          {shopHere && status !== "green" && (
            <div>
              <dt>Shop here</dt>
              <dd>{shopHere.name} · since {timeAgo(shopHere.registeredAt).replace(" ago", "")}</dd>
            </div>
          )}
          {reason === "old-qr" && (
            <div>
              <dt>Current UPI ID</dt>
              <dd className="mono">{match.shop.upiId}</dd>
            </div>
          )}
          {shopHere && status === "red" && reason === "mismatch" && (
            <div>
              <dt>Its UPI ID</dt>
              <dd className="mono">{shopHere.upiId}</dd>
            </div>
          )}
          {location && (
            <div>
              <dt>Your location</dt>
              <dd>±{Math.round(location.accuracy)} m{location.accuracy > MAX_ACCURACY_M ? ", too rough" : ""}</dd>
            </div>
          )}
          {result.detail && (
            <div>
              <dt>Reason</dt>
              <dd>{result.detail}</dd>
            </div>
          )}
        </dl>

        {status === "red" && (
          <>
            <p className="sheet-note bad">Tell the shopkeeper. A fake sticker may be stuck over their real one.</p>
            <div className="helpline">
              <strong>Already paid this QR?</strong>
              <span>Report it quickly. The sooner you report, the better the chance of stopping the money.</span>
              <div className="helpline-actions">
                <a href="tel:1930" className="helpline-btn"><Icon name="phone" size={18} /> Call 1930</a>
                <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer" className="helpline-btn"><Icon name="link" size={18} /> cybercrime.gov.in</a>
              </div>
            </div>
          </>
        )}

        {status !== "green" && elsewhere.length > 0 && (
          <p className="sheet-note">
            This UPI ID is registered to <strong>{elsewhere[0].shop.name}</strong>, {formatDistance(elsewhere[0].distance)} from here.
          </p>
        )}

        {nearby.length > 1 && (
          <>
            <h3 className="sheet-title">Shops registered around you</h3>
            <ul className="nearby">
              {nearby.map(({ shop, distance }) => (
                <li key={shop.id} className={match?.shop.id === shop.id ? "match" : ""}>
                  <Avatar name={shop.name} id={shop.id} size={36} />
                  <span className="nearby-main">
                    <strong>{shop.name}</strong>
                    <span className="mono">{shop.upiId}</span>
                  </span>
                  <span className="nearby-side">
                    {formatDistance(distance)}
                    <span>{trustLabel(nearby.find((x) => x.shop.id === shop.id)?.trust)} · {timeAgo(shop.registeredAt).replace(" ago", "")}</span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}

        {status === "green" && (
          <p className="sheet-help">
            {canOpenUpi
              ? "If your UPI app doesn't open or declines, open PhonePe, Google Pay or Paytm yourself, scan the same sticker, and check the payee matches the ID above."
              : "Open PhonePe, Google Pay or Paytm on your phone, scan the same sticker, and check the payee matches the ID above."}
            {isIOS && " On iPhone, UPI apps often don't open from websites."}
            {isAndroid && canOpenUpi && " Android will ask which UPI app to use."}
          </p>
        )}

        <div className="sheet-actions">
          {canOpenUpi && <a className="btn-main green" href={qr.raw}>Pay with UPI app</a>}
          {status === "green" && !canOpenUpi && (
            <button className="btn-main green" onClick={copyId}><Icon name="copy" size={19} /> Copy UPI ID</button>
          )}
          {status !== "green" && <button className="btn-main" onClick={onReset}>Scan again</button>}
          <div className="sheet-links">
            {canOpenUpi && <button className="text-btn" onClick={copyId}><Icon name="copy" size={17} /> Copy ID</button>}
            {status === "green" && <button className="text-btn" onClick={onReset}><Icon name="scan" size={17} /> Scan another</button>}
            {status !== "green" && shopHere && (
              <a className="text-btn" href={`#/history/${shopHere.id}`}><Icon name="store" size={17} /> Shop details</a>
            )}
          </div>
        </div>
        <p className="fineprint">Test version · ShopSeal checks codes, it doesn't send or stop payments.</p>
      </div>
      {toast}
    </div>
  );
}
