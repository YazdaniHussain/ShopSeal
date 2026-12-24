// QR scanner. Two looks:
//  - "full": a full-screen camera like payment apps (top bar, viewfinder, torch, gallery button)
//  - "inline": a smaller camera box inside a page (used in registration)
// Uses the qr-scanner library to read frames from the camera <video> and decode QR codes.
// A photo upload is always offered, for devices where the camera does not work.

import { useCallback, useEffect, useRef, useState } from "react";
import QrScanner from "qr-scanner";
import Icon from "./Icon.jsx";

export default function QrReader({ onResult, variant = "inline", hint, onClose, autoStart = variant === "full" }) {
  const videoRef = useRef(null);
  const scannerRef = useRef(null);
  const fileRef = useRef(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [hasFlash, setHasFlash] = useState(false);
  const [flashOn, setFlashOn] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const resultRef = useRef(onResult);
  resultRef.current = onResult;

  const startCamera = useCallback(async () => {
    setError("");
    if (!window.isSecureContext) {
      setError("The camera needs an HTTPS link. Choose a photo instead.");
      return;
    }
    try {
      scannerRef.current?.destroy();
      const scanner = new QrScanner(
        videoRef.current,
        (result) => {
          scanner.stop();
          setCameraOn(false);
          navigator.vibrate?.(50);
          resultRef.current(result.data);
        },
        { preferredCamera: "environment", returnDetailedScanResult: true, maxScansPerSecond: 12 },
      );
      scannerRef.current = scanner;
      await scanner.start();
      setCameraOn(true);
      setHasFlash(await scanner.hasFlash().catch(() => false));
    } catch (err) {
      setCameraOn(false);
      const denied = String(err?.name || err).includes("NotAllowed");
      setError(denied ? "Camera access is blocked. Allow it in your browser settings, or choose a photo." : "Couldn't start the camera. Choose a photo instead.");
    }
  }, []);

  useEffect(() => {
    if (autoStart) startCamera();
    return () => scannerRef.current?.destroy();
  }, [autoStart, startCamera]);

  async function toggleFlash() {
    try {
      await scannerRef.current.toggleFlash();
      setFlashOn(scannerRef.current.isFlashOn());
    } catch {
      /* some phones refuse */
    }
  }

  async function onFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      const result = await QrScanner.scanImage(file, { returnDetailedScanResult: true });
      scannerRef.current?.stop();
      onResult(result.data);
    } catch {
      setError("No QR code found in that photo. Try a closer, sharper one.");
    } finally {
      setBusy(false);
    }
  }

  const fileInput = <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />;

  if (variant === "full") {
    return (
      <div className="scanner-full">
        <video ref={videoRef} muted playsInline className={cameraOn ? "on" : ""} />
        <div className="scanner-shade" />

        <div className="scanner-top">
          <button className="icon-btn glass" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
          <span className="scanner-title">Scan shop QR</span>
          {hasFlash ? (
            <button className={`icon-btn glass ${flashOn ? "lit" : ""}`} onClick={toggleFlash} aria-label="Torch">
              <Icon name="flash" />
            </button>
          ) : (
            <span style={{ width: 44 }} />
          )}
        </div>

        <div className="viewfinder">
          <i /><i /><i /><i />
          {cameraOn && <div className="scanline" />}
        </div>

        <div className="scanner-bottom">
          {error ? (
            <p className="scanner-error">{error}</p>
          ) : (
            <p className="scanner-hint">{hint || "Hold the phone steady over the QR sticker"}</p>
          )}
          <div className="scanner-actions">
            <button className="round-action" onClick={() => fileRef.current.click()} disabled={busy}>
              <span className="glass"><Icon name="image" /></span>
              {busy ? "Reading…" : "Gallery"}
            </button>
            {!cameraOn && (
              <button className="round-action" onClick={startCamera}>
                <span className="glass"><Icon name="scan" /></span>
                Start camera
              </button>
            )}
          </div>
        </div>
        {fileInput}
      </div>
    );
  }

  return (
    <div className="scanner-inline">
      <div className={`inline-view ${cameraOn ? "on" : ""}`}>
        <video ref={videoRef} muted playsInline />
        {cameraOn ? (
          <>
            <div className="viewfinder small"><i /><i /><i /><i /><div className="scanline" /></div>
            {hasFlash && (
              <button className={`icon-btn glass corner ${flashOn ? "lit" : ""}`} onClick={toggleFlash} aria-label="Torch">
                <Icon name="flash" size={18} />
              </button>
            )}
          </>
        ) : (
          <button className="inline-start" onClick={startCamera}>
            <Icon name="scan" size={34} stroke={1.8} />
            <strong>Tap to open camera</strong>
            <span>{hint || "Point it at the QR sticker"}</span>
          </button>
        )}
      </div>
      <button className="text-btn" onClick={() => fileRef.current.click()} disabled={busy}>
        <Icon name="image" size={18} /> {busy ? "Reading photo…" : "Choose a photo of the QR instead"}
      </button>
      {error && <p className="inline-alert warn">{error}</p>}
      {fileInput}
    </div>
  );
}
