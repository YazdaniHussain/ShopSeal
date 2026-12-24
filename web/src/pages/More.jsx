// "More" tab: settings-style menu with install help, demo stickers, contract link and limitations.

import Icon from "../components/Icon.jsx";
import { AppBar, Row } from "../components/ui.jsx";
import { CONTRACT_ADDRESS, EXPLORER } from "../lib/config.js";
import { shortAddress } from "../lib/format.js";

export default function More() {
  const lead = (name) => <span className="row-icon"><Icon name={name} size={20} /></span>;
  return (
    <div className="page-pad">
      <AppBar title="More" />

      <h3 className="section-label">App</h3>
      <div className="list">
        <Row href="#/install" lead={lead("download")} title="Install on this device" sub="Android, iPhone, Windows, Mac" />
        <Row href="#/demo" lead={lead("qr")} title="Demo QR stickers" sub="Fake shop and scammer codes for testing" />
      </div>

      <h3 className="section-label">Blockchain</h3>
      <div className="list">
        <Row
          href={`${EXPLORER}/address/${CONTRACT_ADDRESS}`}
          external
          lead={lead("shield")}
          title="ShopSeal contract"
          sub={<span className="mono">{shortAddress(CONTRACT_ADDRESS)} on Sepolia</span>}
        />
      </div>

      <h3 className="section-label">Good to know</h3>
      <div className="list prose">
        <p>The first registration at a spot is trusted. If a scammer registers a location before the real shop, ShopSeal can't tell.</p>
        <p>Phone location can be wrong or faked, so a check can fail or mislead.</p>
        <p>It only helps people who scan with ShopSeal. Paying straight from PhonePe or Paytm skips the check.</p>
        <p>Everything on the register is public, including UPI IDs. This test version uses made-up IDs.</p>
      </div>
    </div>
  );
}
