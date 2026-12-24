<p align="center">
  <img src="web/public/icons/icon-192.png" width="88" alt="ShopSeal logo" />
</p>

<h1 align="center">ShopSeal</h1>

<p align="center">
  <b>Scan the shop's UPI QR before you pay.</b><br />
  A public, tamper-proof register of shop QR codes on the Ethereum blockchain, so a fake sticker pasted over a shop's QR gets caught.
</p>

<p align="center">
  <a href="https://shopseal.vercel.app"><b>Live app</b></a> ·
  <a href="https://sepolia.etherscan.io/address/0x21C6DC65Cc1401E7C8c3f24172cf2606e8225881">Smart contract</a> ·
  <a href="https://youtu.be/RMKYllckSu0">Demo video</a> ·
  <a href="ABSTRACT.md">Abstract</a>
</p>

<p align="center">
  <img alt="Network" src="https://img.shields.io/badge/network-Sepolia%20testnet-6f42c1" />
  <img alt="Solidity" src="https://img.shields.io/badge/Solidity-0.8.28-363636" />
  <img alt="Hardhat" src="https://img.shields.io/badge/Hardhat-3-f7df1e" />
  <img alt="React" src="https://img.shields.io/badge/React-19-61dafb" />
  <img alt="PWA" src="https://img.shields.io/badge/installable-PWA-4537e6" />
</p>

> **Testnet demo.** ShopSeal runs on the Sepolia test network with made-up UPI IDs. It never sends, holds or blocks money. It only checks a QR code.
> The register contains a few **demo shops** (names ending in "(Demo)", UPI IDs ending in `@okdemo`) in several cities, so you can see the live register, a UPI change and a neighbour-watch objection. They are not real shops.

---

## The problem

Many shops in India take UPI payments through a printed QR sticker from PhonePe, Paytm or BharatPe. A common scam is to **stick a different QR code on top of the shop's sticker**. Customers scan it, see a plausible name, pay, and the money goes to the scammer. Neither the customer nor the shopkeeper notices until the shopkeeper says the money never arrived.

## The idea

The shop **keeps its existing sticker**: nothing is reprinted or replaced. The owner scans it once in ShopSeal, and its **UPI ID and location are saved on a public blockchain**, signed by the owner's wallet.

When a customer scans the same sticker with ShopSeal, the app reads the register for free (no wallet, no fees), finds the shop registered within about 50 m, and compares the UPI IDs:

| Result | Meaning |
|---|---|
| 🟢 **Verified** | The sticker matches the shop registered at this spot. A **Pay with UPI app** button opens the original QR unchanged. |
| 🔴 **Don't pay** | A shop is registered here, but this sticker pays someone else. Shows the real shop's name, plus the **1930** cyber-crime helpline and **cybercrime.gov.in**. |
| 🟡 **Not registered / couldn't check** | Nothing is registered here, location is off or too rough, or the network failed. ShopSeal never shows green when it couldn't check. |

### Two ways ShopSeal can be used

1. **Today: the ShopSeal app.** Anyone can open https://shopseal.vercel.app (or install it), scan a shop's sticker and get an answer. That is what this project builds and demonstrates.
2. **The bigger idea: one open register for every UPI app.** The register is a public smart contract, so **any UPI app could read it for free** and show the same green / red warning inside its own scanner. No API key, no partnership and no ShopSeal server is needed. Customers would then be protected without installing anything new. ShopSeal is a working proof of concept of that idea; it is not affiliated with any payment app.

### Why a blockchain?

The register gives two facts that **nobody can fake or quietly change, not even the developers**:

1. **Which wallet owns each shop record.** Only that wallet can change the shop's UPI ID, and every change stays visible forever.
2. **When each record was created.** Timestamps come from the blockchain and cannot be backdated.

A normal database would need everyone to trust whoever runs it. Here, anyone can check the contract and its full history on Etherscan.

### Neighbour watch: what if the scammer registers too?

A scammer could register their own QR at the real shop's counter. ShopSeal uses the two facts above to handle this:

| Situation | Customer sees |
|---|---|
| The shop's registered QR | 🟢 Verified |
| A 2nd or 3rd sticker (PhonePe + Paytm) added **from the same owner's wallet** | 🟢 Verified at once |
| Shop changed bank account and updated its UPI ID | New QR 🟢 at once |
| The shop's **old** sticker after that change | 🟡 "Old QR of this shop", with the current UPI ID shown |
| A **different wallet** registers a QR within ~100 m of an existing shop | 🟡 "New QR at this shop: confirm with the shopkeeper" for 24 h |
| The older shop's owner **objects** on chain (`objectTo`) | 🔴 "Reported by the shop here", permanently |
| A genuine new shop next door that nobody objects to | 🟢 after 24 h |

The shopkeeper gets a **live alert** in the app ("New QR registered 8 m from your shop") and can object with one tap. The contract only accepts fair objections: the objecting shop must be **older**, within about **110 m**, and act within **24 hours**. A newcomer can never object to the shop that was there first.

## Features

- **Scan & verify** (customers): full-screen camera scanner, photo upload fallback, live step-by-step check, large green / red / yellow result screens.
- **Register** (shop owners): 4-step wizard (wallet → scan existing QR → name and GPS location → confirm), with live transaction status.
- **Shops & history**: every registration, UPI change and objection, read from contract events, shown as a timeline per shop.
- **Owner tools**: change UPI ID (new bank account), close shop, object to a new QR next to your shop.
- **Live**: the app checks the chain every 8 seconds; new registrations appear on everyone's screen within seconds.
- **Installable PWA** for Android, iPhone, Windows and Mac, from the browser, with no app store.
- **Demo sticker maker**: generates a fake shop QR and a fake "scammer" QR for testing.

## How it works

```mermaid
flowchart LR
    subgraph Shop owner
      A[Existing PhonePe / Paytm sticker] -->|scan once| B[ShopSeal app + MetaMask]
    end
    B -->|registerShop: name, UPI ID, lat, lng| C[(ShopSeal contract<br/>on Sepolia)]
    subgraph Customer
      D[Same sticker] -->|scan| E[ShopSeal app<br/>no wallet]
      E -->|free read via public RPC| C
      E --> F{Compare UPI ID<br/>with shop within ~50 m}
      F -->|match| G[🟢 Verified → open UPI app]
      F -->|different| H[🔴 Don't pay]
      F -->|nothing / no GPS| I[🟡 Can't confirm]
    end
```

## Architecture

There is **no separate server and no database**. The smart contract is the backend.

| Part | What it does | Tech |
|---|---|---|
| `contracts/` | Smart contract `ShopSeal.sol`: register, update UPI, deactivate, object, list shops. Events form the public history. | Solidity 0.8.28, Hardhat 3, Hardhat Ignition |
| `web/` | Single-page app: scanner, verification logic, registration, history. Reads through free public RPCs, writes through MetaMask. | React 19, Vite 8, ethers v6, qr-scanner, qrcode, vite-plugin-pwa |
| Hosting | Static files on Vercel; chain data on Sepolia | Vercel, Sepolia |

**Contract data per shop:** owner wallet, name, UPI ID, latitude and longitude (degrees × 1,000,000 as integers, because Solidity has no decimals), registration time, last update time, active flag, and `objectedBy`.

**Key decisions**
- Distance is calculated on the phone (haversine formula), not in the contract, so customer checks are free and fast.
- UPI IDs are compared in lowercase, and the contract only accepts the `name@bank` format.
- "Pay with UPI app" passes the **original `upi://` text from the sticker, unchanged**.

```
ShopSeal/
├── contracts/
│   ├── contracts/ShopSeal.sol          # the smart contract
│   ├── test/ShopSeal.test.js           # 32 contract tests
│   ├── ignition/modules/ShopSeal.js    # deployment recipe
│   └── hardhat.config.js
├── web/
│   ├── src/lib/          # upi.js (QR parsing), geo.js (distance), verify.js (green/red/yellow rules), chain.js
│   ├── src/pages/        # Home, Verify, Register, History, More, Install, DemoQr
│   ├── src/components/   # QrReader, Icon, shared UI
│   └── src/live.jsx      # real-time chain updates
├── ABSTRACT.md · VIDEO_SCRIPT.md · UPDATING.md
```

## Deployed contract

| | |
|---|---|
| Network | Sepolia (chain id 11155111) |
| Address | [`0x21C6DC65Cc1401E7C8c3f24172cf2606e8225881`](https://sepolia.etherscan.io/address/0x21C6DC65Cc1401E7C8c3f24172cf2606e8225881) |
| Deployed in block | 12,403,454 |

An earlier version without neighbour watch was deployed at `0x5b4fC932Cf5CE024A1a9d6746a401896501F61d7`. It held no shops and is no longer used.

## Run it yourself

**You need:** Node.js 22 or newer, and Git. For registering shops: the MetaMask browser extension with a **test-only** account holding free Sepolia ETH from a faucet.

```bash
git clone https://github.com/YazdaniHussain/ShopSeal.git
cd ShopSeal
```

### Web app

```bash
cd web
npm install
npm run dev        # opens on http://localhost:5173
```

The app already points at the deployed contract, so it works straight away. The camera and location need `localhost` or HTTPS.

### Contract

```bash
cd contracts
npm install
npm test           # compiles and runs the 32 tests on a local simulated chain
```

## Tests

| Suite | Command | What it covers |
|---|---|---|
| Contract (32) | `cd contracts && npm test` | registration and stored data, owner-only actions, all bad inputs (empty or long names, bad UPI IDs, bad coordinates), UPI updates and history events, deactivation, objection rules (older only, within ~110 m, within 24 h, no double objections), paged listing |
| App (34) | `cd web && npm test` | UPI QR parsing (PhonePe/Paytm style, case, encoding, invalid QRs), distance calculation, and the green/red/yellow rules including neighbour watch, same-owner extra QRs and old QRs |

## Deploy

**Contract → Sepolia**

1. Copy `contracts/.env.example` to `contracts/.env` and fill in `SEPOLIA_PRIVATE_KEY` with a **test-only** wallet. Never commit `.env`; it's in `.gitignore`.
2. `cd contracts && npm run deploy:sepolia`
3. Put the new address and block number in `web/src/lib/config.js` (or set `VITE_CONTRACT_ADDRESS` and `VITE_DEPLOY_BLOCK` in Vercel).

**Web app → Vercel**

Import the GitHub repo in Vercel, set **Root Directory** to `web`, and deploy. Vercel detects Vite automatically. Every push to `main` redeploys. See [UPDATING.md](UPDATING.md).

## Devices

One installable web app; no separate native apps.

| | Android (Chrome) | iPhone (Safari) | Windows / Mac |
|---|---|---|---|
| Scan with camera | ✅ supported | ✅ supported | ✅ with a webcam |
| Upload QR photo | ✅ | ✅ | ✅ |
| Install to home screen | ✅ | ✅ (Share → Add to Home Screen) | ✅ Chrome / Edge |
| Register a shop | inside the MetaMask app's browser | inside the MetaMask app's browser | MetaMask extension |
| "Pay with UPI app" | opens the UPI app picker | often blocked from websites, so the verified UPI ID is shown instead | not available; the verified UPI ID is shown |

**Testing status:** automated tests pass, and the layout has been checked in desktop Edge at phone size. Camera, location and the UPI hand-off on real Android and iPhone devices are being tested on the live link; results will be added here.

UPI apps may refuse payments opened from a web link. When that happens, ShopSeal tells the customer to scan the same sticker in their UPI app and check the payee matches the verified name and UPI ID.

## Limitations

- **The first registration at a spot is trusted.** If a scammer registers a location before the real shop does, ShopSeal treats the scammer as the original.
- **Phone location can be wrong or faked**, so a check can fail or, in rare cases, mislead.
- **It only helps customers who scan with ShopSeal.** It cannot stop someone paying directly in PhonePe or Paytm. The register is public, so UPI apps could read it in their own scanners; that is the long-term goal.
- **Everything on the register is public**, including UPI IDs and shop locations.
- **Objections can be abused**: an older neighbour could object to a genuine shop. Objections are public, but there is no appeal process yet.
- The app reads all shops and filters by distance on the phone. That is fine for a demo; a large deployment would need an index such as geohash cells.
- **QR verification tools already exist.** ShopSeal's contribution is the open, tamper-proof register plus the neighbour-watch rules, not the idea of checking QR codes.

## Demo video

<a href="https://youtu.be/RMKYllckSu0">
  <img src="https://img.youtube.com/vi/RMKYllckSu0/hqdefault.jpg" alt="Watch the ShopSeal demo on YouTube" width="560" />
</a>

▶️ **[Watch on YouTube](https://youtu.be/RMKYllckSu0)**: register a shop with its existing QR → scan = green → paste a fake QR over it → scan = red.

## License

MIT
