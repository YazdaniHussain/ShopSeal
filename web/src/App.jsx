// App shell: the current screen + bottom tab bar with a raised Scan button in the middle.
// The scanner and result screens are "immersive": they hide the tab bar.

import Icon from "./components/Icon.jsx";
import { useRoute } from "./router.js";
import DemoQr from "./pages/DemoQr.jsx";
import History from "./pages/History.jsx";
import Home from "./pages/Home.jsx";
import More from "./pages/More.jsx";
import Install from "./pages/Install.jsx";
import Register from "./pages/Register.jsx";
import Verify from "./pages/Verify.jsx";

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
      <div className="screen">{screen}</div>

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
