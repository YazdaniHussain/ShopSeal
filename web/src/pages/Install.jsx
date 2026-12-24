// "Add to Home Screen" help, plus a one-tap install button where the browser supports it.

import { useEffect, useState } from "react";
import { ActionBar, Alert, AppBar, Segmented } from "../components/ui.jsx";
import { isAndroid, isIOS, isStandalonePwa } from "../lib/device.js";

const GUIDES = {
  android: ["Open this site in Chrome.", "Tap ⋮ at the top right.", "Tap Install app (or Add to Home screen)."],
  ios: ["Open this site in Safari.", "Tap the Share button at the bottom.", "Scroll and tap Add to Home Screen."],
  desktop: ["Chrome or Edge: click the install icon at the right end of the address bar.", "Safari on Mac: File → Add to Dock."],
};

export default function Install() {
  const [prompt, setPrompt] = useState(null);
  const [installed, setInstalled] = useState(isStandalonePwa());
  const [device, setDevice] = useState(isAndroid ? "android" : isIOS ? "ios" : "desktop");

  useEffect(() => {
    // Chrome / Edge / Android fire this when the app can be installed with one tap.
    const onPrompt = (e) => {
      e.preventDefault();
      setPrompt(e);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    prompt.prompt();
    await prompt.userChoice;
    setPrompt(null);
  }

  return (
    <div className="page-pad">
      <AppBar title="Install ShopSeal" back="#/more" />
      <div className="install-hero">
        <img src="/icons/icon-192.png" alt="" width="84" height="84" />
        <p>Use it like an app, straight from your home screen. No app store needed.</p>
      </div>
      {installed && <Alert tone="good">ShopSeal is installed on this device.</Alert>}

      <Segmented
        value={device}
        onChange={setDevice}
        options={[
          { value: "android", label: "Android" },
          { value: "ios", label: "iPhone" },
          { value: "desktop", label: "Computer" },
        ]}
      />
      <ol className="guide">
        {GUIDES[device].map((g) => <li key={g}>{g}</li>)}
      </ol>
      <Alert>Shop owners on a phone: registering needs the MetaMask app. Open this site from MetaMask's built-in browser.</Alert>

      {prompt && !installed && (
        <ActionBar>
          <button className="btn-main" onClick={install}>Install now</button>
        </ActionBar>
      )}
    </div>
  );
}
