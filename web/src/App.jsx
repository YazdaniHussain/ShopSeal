// App shell: the current screen + bottom tab bar with a raised Scan button in the middle.
// The scanner and result screens are "immersive": they hide the tab bar.

import { lazy, Suspense } from "react";
import Icon from "./components/Icon.jsx";
import { useRoute } from "./router.js";
import Home from "./pages/Home.jsx";

// Home loads with the app. Other screens (and the heavy camera/QR libraries they use)
// download only when first opened, so the first screen appears faster.
const Verify = lazy(() => import("./pages/Verify.jsx"));
const Register = lazy(() => import("./pages/Register.jsx"));
const History = lazy(() => import("./pages/History.jsx"));
const More = lazy(() => import("./pages/More.jsx"));
const Install = lazy(() => import("./pages/Install.jsx"));
const DemoQr = lazy(() => import("./pages/DemoQr.jsx"));

const TABS_LEFT = [
  { page: "home", label: "Home", icon: "home" },
  { page: "history", label: "Shops", icon: "store" },
];
const TABS_RIGHT = [
  { page: "register", label: "Register", icon: "shieldCheck" },
  { page: "more", label: "More", icon: "more" },
];

function Tab({ tab, active }) {
  return (
    <a href={`#/${tab.page === "home" ? "" : tab.page}`} className={`tab ${active ? "on" : ""}`}>
      <Icon name={tab.icon} size={23} stroke={active ? 2.3 : 1.8} />
      <span>{tab.label}</span>
    </a>
  );
}

export default function App() {
  const { page, param } = useRoute();
  // Full-screen flows hide the tab bar, like payment apps do during a scan or a form.
  const immersive = page === "verify" || page === "register";

  let screen;
  switch (page) {
    case "verify": screen = <Verify />; break;
    case "register": screen = <Register />; break;
    case "history": screen = <History key={param || "list"} shopId={param} />; break;
    case "more": screen = <More />; break;
    case "install": screen = <Install />; break;
    case "demo": screen = <DemoQr />; break;
    default: screen = <Home />;
  }

  const activeTab = ["install", "demo"].includes(page) ? "more" : page;

  return (
    <div className={`shell ${immersive ? "immersive" : ""}`}>
      <div className="screen">
        <Suspense fallback={<div className="screen-loading"><span className="spin" /></div>}>{screen}</Suspense>
      </div>

      {!immersive && (
        <nav className="tabbar">
          {TABS_LEFT.map((t) => <Tab key={t.page} tab={t} active={activeTab === t.page} />)}
          <a href="#/verify" className="tab-scan" aria-label="Scan a QR code">
            <span className="fab"><Icon name="scan" size={28} stroke={2.2} /></span>
            <span>Scan</span>
          </a>
          {TABS_RIGHT.map((t) => <Tab key={t.page} tab={t} active={activeTab === t.page} />)}
        </nav>
      )}
    </div>
  );
}
