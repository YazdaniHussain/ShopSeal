// Shop owner flow, as a 4-step wizard:
//   1 wallet  ->  2 scan existing QR  ->  3 name + location  ->  4 review & save on chain
// Writing to the blockchain is a transaction signed by the owner's MetaMask wallet.

import { useState } from "react";
import Icon from "../components/Icon.jsx";
import QrReader from "../components/QrReader.jsx";
import { ActionBar, Alert, AppBar } from "../components/ui.jsx";
import { connectWallet, friendlyError, NoWalletError } from "../lib/chain.js";
import { EXPLORER } from "../lib/config.js";
import { hasInjectedWallet, isMobile, metaMaskDeepLink } from "../lib/device.js";
import { shortAddress } from "../lib/format.js";
import { distanceMeters, formatDistance, getCurrentLocation, toMicroDegrees } from "../lib/geo.js";
import { clampUtf8, MAX_NAME_BYTES, parseUpiQr } from "../lib/upi.js";
import { SHOP_RADIUS_M } from "../lib/verify.js";
import { useLive } from "../live.jsx";

const GOOD_ACCURACY_M = 30;
const MAX_ACCURACY_M = 100;
const STEP_NAMES = ["Wallet", "QR code", "Details", "Confirm"];

export default function Register() {
  const live = useLive();
  const [step, setStep] = useState(0);
  const [wallet, setWallet] = useState(null);
  const [walletError, setWalletError] = useState("");
  const [qr, setQr] = useState(null);
  const [qrError, setQrError] = useState("");
  const [name, setName] = useState("");
  const [location, setLocation] = useState(null);
  const [locError, setLocError] = useState("");
  const [locBusy, setLocBusy] = useState(false);
  const [tx, setTx] = useState({ stage: "idle" }); // idle | wallet | pending | done | error

  async function onConnect() {
    setWalletError("");
    try {
      setWallet(await connectWallet());
      setStep(1);
    } catch (err) {
      setWalletError(err instanceof NoWalletError ? "noWallet" : friendlyError(err));
    }
  }

  function onScan(text) {
    const parsed = parseUpiQr(text);
    if (!parsed.ok) return setQrError(parsed.error);
    setQrError("");
    setQr(parsed);
    if (!name) setName(clampUtf8(parsed.payeeName || ""));
  }

  async function onLocate() {
    setLocError("");
    setLocBusy(true);
    try {
      setLocation(await getCurrentLocation());
    } catch (err) {
      setLocError(err.message);
    } finally {
      setLocBusy(false);
    }
  }

  async function onSubmit() {
    setTx({ stage: "wallet" });
    try {
      const sent = await wallet.contract.registerShop(
        name.trim(),
        qr.upiId,
        toMicroDegrees(location.lat),
        toMicroDegrees(location.lng),
      );
      setTx({ stage: "pending", hash: sent.hash });
      const receipt = await sent.wait();
      // Find our ShopRegistered event in the receipt to learn the new shop's id.
      const event = receipt.logs
        .map((log) => {
          try {
            return wallet.contract.interface.parseLog(log);
          } catch {
            return null;
          }
        })
        .find((e) => e?.name === "ShopRegistered");
      setTx({ stage: "done", hash: sent.hash, block: receipt.blockNumber, shopId: Number(event?.args.shopId) });
      live.refresh();
    } catch (err) {
      setTx({ stage: "error", message: friendlyError(err) });
    }
  }

  // What is already registered at this spot?
  const nearby = location
    ? live.shops
        .filter((s) => s.active)
        .map((s) => ({ shop: s, distance: distanceMeters(location, s) }))
        .filter((x) => x.distance <= SHOP_RADIUS_M)
    : [];
  const duplicate = qr && nearby.find((x) => x.shop.upiId === qr.upiId);
  // Shops at this spot owned by the connected wallet vs. by other people.
  const isMine = (s) => wallet && s.owner.toLowerCase() === wallet.address.toLowerCase();
  const mineHere = nearby.filter((x) => isMine(x.shop));
  const othersHere = nearby.filter((x) => !isMine(x.shop));
  const nameBytes = new TextEncoder().encode(name.trim()).length;
  const detailsOk = location && location.accuracy <= MAX_ACCURACY_M && nameBytes > 0 && nameBytes <= MAX_NAME_BYTES;
  const sending = tx.stage === "wallet" || tx.stage === "pending";

  if (tx.stage === "done") {
    return (
      <div className="reg-done">
        <svg className="mark" viewBox="0 0 96 96" aria-hidden="true">
          <circle className="mark-ring" cx="48" cy="48" r="42" />
          <path className="mark-path" d="M29 49l13 13 26-28" />
        </svg>
        <h1>Your shop is registered</h1>
        <p>
          <strong>{name}</strong> is shop #{tx.shopId} on the register. Customers who scan your sticker here with
          ShopSeal will see it's verified.
        </p>
        <a className="done-proof" href={`${EXPLORER}/tx/${tx.hash}`} target="_blank" rel="noreferrer">
          Saved in block {tx.block.toLocaleString("en-IN")} <Icon name="link" size={14} />
        </a>
        <ActionBar>
          <a className="btn-main" href="#/verify">Scan it to test</a>
          <a className="text-btn center" href={`#/history/${tx.shopId}`}>Open shop page</a>
        </ActionBar>
      </div>
    );
  }

  const back = step > 0 && !sending ? () => setStep(step - 1) : null;

  return (
    <div className="wizard">
      <AppBar
        title="Register your shop"
        back={step === 0 ? "#/" : undefined}
        right={<span className="step-count">{step + 1}/4</span>}
      />
      {step > 0 && (
        <button className="wizard-back text-btn" onClick={back} disabled={!back}>
          <Icon name="back" size={16} /> {STEP_NAMES[step - 1]}
        </button>
      )}
      <div className="progress">
        {STEP_NAMES.map((n, i) => <span key={n} className={i <= step ? "on" : ""} />)}
      </div>

      <div className="wizard-body">
        {step === 0 && (
          <>
            <div className="step-icon"><Icon name="wallet" size={30} /></div>
            <h2>Connect the shop's wallet</h2>
            <p className="lead">
              This wallet becomes the owner of your shop's record. Only it can change the UPI ID later. Saving costs
              a tiny fee in free Sepolia test ETH. Customers never need a wallet.
            </p>
            {wallet && <Alert tone="good">Connected as {shortAddress(wallet.address)}</Alert>}
            {!hasInjectedWallet() && isMobile && (
              <Alert>
                On a phone, open this page inside the <strong>MetaMask app</strong> (its built-in browser). If you don't
                have it, install MetaMask from the Play Store or App Store first.
              </Alert>
            )}
            {walletError === "noWallet" && (
              <Alert tone="warn">MetaMask isn't installed in this browser. Get it from metamask.io and reload.</Alert>
            )}
            {walletError && walletError !== "noWallet" && <Alert tone="bad">{walletError}</Alert>}
          </>
        )}

        {step === 1 && (
          <>
            <h2>Scan your existing QR</h2>
            <p className="lead">The PhonePe, Paytm or BharatPe sticker on your counter. You keep using it as it is.</p>
            {qr ? (
              <div className="found-card">
                <Icon name="qr" size={28} />
                <div>
                  <span>Found UPI ID</span>
                  <strong className="mono">{qr.upiId}</strong>
                  {qr.payeeName && <em>{qr.payeeName}</em>}
                </div>
                <button className="text-btn" onClick={() => setQr(null)}>Change</button>
              </div>
            ) : (
              <QrReader onResult={onScan} hint="Point it at the sticker on your counter" />
            )}
            {qrError && <Alert tone="bad">{qrError}</Alert>}
          </>
        )}

        {step === 2 && (
          <>
            <h2>Shop name and location</h2>
            <p className="lead">Stand next to the QR sticker so the location points at your counter.</p>
            <label className="input">
              <span>Shop name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Sharma General Store" maxLength={80} />
              <small className={nameBytes > MAX_NAME_BYTES ? "over" : ""}>{nameBytes}/{MAX_NAME_BYTES}</small>
            </label>

            <button className={`location-card ${location ? "has" : ""}`} onClick={onLocate} disabled={locBusy}>
              <span className="location-icon"><Icon name="pin" size={22} /></span>
              <span className="location-main">
                {locBusy ? (
                  <strong>Finding your location…</strong>
                ) : location ? (
                  <>
                    <strong>{location.lat.toFixed(5)}, {location.lng.toFixed(5)}</strong>
                    <span>Accurate to about {Math.round(location.accuracy)} m · tap to retry</span>
                    <span className="meter">
                      <span
                        className={location.accuracy <= GOOD_ACCURACY_M ? "good" : location.accuracy <= MAX_ACCURACY_M ? "ok" : "bad"}
                        style={{ width: `${Math.max(8, 100 - Math.min(location.accuracy, 100))}%` }}
                      />
                    </span>
                  </>
                ) : (
                  <>
                    <strong>Use my current location</strong>
                    <span>Needed so customers' phones can find your shop</span>
                  </>
                )}
              </span>
            </button>
            {locError && <Alert tone="bad">{locError}</Alert>}
            {location && location.accuracy > MAX_ACCURACY_M && (
              <Alert tone="bad">That's too rough to register. Try near a door or window with precise location on.</Alert>
            )}
            {location && location.accuracy > GOOD_ACCURACY_M && location.accuracy <= MAX_ACCURACY_M && (
              <Alert tone="warn">Accuracy is a bit weak. Trying again near the entrance usually helps.</Alert>
            )}
            {duplicate && (
              <Alert tone="warn">This UPI ID is already registered here as {duplicate.shop.name}.</Alert>
            )}
            {!duplicate && mineHere.length > 0 && (
              <div className="choice">
                <strong>You already registered {mineHere[0].shop.name} here</strong>
                <a className="choice-row" href={`#/history/${mineHere[0].shop.id}`}>
                  <Icon name="edit" size={20} />
                  <span><b>Changed your bank account?</b> Update the UPI ID of your shop instead. It turns green at once and the old QR is shown as outdated.</span>
                  <Icon name="chevron" size={18} />
                </a>
                <div className="choice-row static">
                  <Icon name="qr" size={20} />
                  <span><b>Adding another QR</b> (for example Paytm and PhonePe)? Just continue. QRs from your own wallet are trusted straight away.</span>
                </div>
              </div>
            )}
            {!duplicate && othersHere.length > 0 && (
              <Alert tone="warn">
                Already registered within {SHOP_RADIUS_M} m:{" "}
                {othersHere.map((x) => `${x.shop.name} (${formatDistance(x.distance)})`).join(", ")}. Because they were here
                first, your shop will be <strong>under review for 24 hours</strong> and they can object. This stops
                someone registering their own QR at another shop's counter.
              </Alert>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <h2>Check and save</h2>
            <p className="lead">This goes on a public blockchain. Anyone can read it, and only your wallet can change it.</p>
            <dl className="review">
              <div><dt>Shop</dt><dd>{name.trim()}</dd></div>
              <div><dt>UPI ID</dt><dd className="mono">{qr?.upiId}</dd></div>
              <div><dt>Location</dt><dd>{location?.lat.toFixed(5)}, {location?.lng.toFixed(5)}</dd></div>
              <div><dt>Owner</dt><dd className="mono">{shortAddress(wallet?.address)}</dd></div>
              <div><dt>Network</dt><dd>Sepolia (test)</dd></div>
            </dl>
            {tx.stage === "pending" && (
              <Alert>
                Waiting for the network, usually 12–30 seconds.{" "}
                <a href={`${EXPLORER}/tx/${tx.hash}`} target="_blank" rel="noreferrer">Track it</a>
              </Alert>
            )}
            {tx.stage === "error" && <Alert tone="bad">{tx.message}</Alert>}
            <p className="fineprint left">For this test version, use a made-up UPI ID.</p>
          </>
        )}
      </div>

      <ActionBar>
        {step === 0 &&
          (wallet ? (
            <button className="btn-main" onClick={() => setStep(1)}>Continue</button>
          ) : !hasInjectedWallet() && isMobile ? (
            <a className="btn-main" href={metaMaskDeepLink()}>Open in MetaMask</a>
          ) : (
            <button className="btn-main" onClick={onConnect}>Connect MetaMask</button>
          ))}
        {step === 1 && <button className="btn-main" disabled={!qr} onClick={() => setStep(2)}>Continue</button>}
        {step === 2 && <button className="btn-main" disabled={!detailsOk} onClick={() => setStep(3)}>Continue</button>}
        {step === 3 && (
          <button className="btn-main" disabled={sending} onClick={onSubmit}>
            {tx.stage === "wallet" ? "Confirm in MetaMask…" : tx.stage === "pending" ? <><span className="spin light" /> Saving…</> : "Save to blockchain"}
          </button>
        )}
      </ActionBar>
    </div>
  );
}
