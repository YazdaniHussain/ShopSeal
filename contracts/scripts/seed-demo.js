// Adds clearly labelled DEMO shops to the deployed ShopSeal contract on Sepolia,
// so the live app shows a register with real on-chain history.
// Every name ends in "(Demo)" and every UPI ID is a made-up "@okdemo" address.
//
// Run: npx hardhat run scripts/seed-demo.js --network sepolia
//
// What it creates:
//  - 6 demo shops in different cities
//  - a 2nd QR for one shop from the same owner (e.g. Paytm + PhonePe)  -> trusted at once
//  - a UPI change for one shop (new bank account)                     -> shows in history
//  - a "scammer" QR registered by a different wallet next to one shop,
//    and the real shop objecting to it                                -> neighbour watch demo

import { network } from "hardhat";

const CONTRACT = "0x21C6DC65Cc1401E7C8c3f24172cf2606e8225881";

const { ethers } = await network.getOrCreate();
const [owner] = await ethers.getSigners();
const seal = await ethers.getContractAt("ShopSeal", CONTRACT, owner);

const micro = (deg) => Math.round(deg * 1_000_000);

async function send(label, txPromise) {
  const tx = await txPromise;
  const receipt = await tx.wait();
  console.log(`  ✓ ${label} (block ${receipt.blockNumber})`);
  return receipt;
}

async function register(signer, name, upiId, lat, lng) {
  const receipt = await send(`register ${name}`, seal.connect(signer).registerShop(name, upiId, micro(lat), micro(lng)));
  const log = receipt.logs.map((l) => { try { return seal.interface.parseLog(l); } catch { return null; } })
    .find((e) => e?.name === "ShopRegistered");
  return Number(log.args.shopId);
}

console.log("Seeding demo shops from", owner.address);

const shops = [
  ["Sharma Kirana Store (Demo)", "sharmakirana.demo@okdemo", 28.631540, 77.216710],   // Delhi, Connaught Place
  ["Crawford Dry Fruits (Demo)", "crawforddryfruits.demo@okdemo", 18.947720, 72.834680], // Mumbai, Crawford Market
  ["Commercial St Fashion (Demo)", "csfashion.demo@okdemo", 12.982180, 77.608310],    // Bengaluru, Commercial Street
  ["Charminar Bangles (Demo)", "charminarbangles.demo@okdemo", 17.361590, 78.474690], // Hyderabad, Charminar
  ["T Nagar Silks (Demo)", "tnagarsilks.demo@okdemo", 13.040510, 80.233720],          // Chennai, T. Nagar
  ["New Market Sweets (Demo)", "newmarketsweets.demo@okdemo", 22.560020, 88.352010],  // Kolkata, New Market
];

const ids = [];
for (const [name, upi, lat, lng] of shops) ids.push(await register(owner, name, upi, lat, lng));

// Same owner, second sticker at the same counter (e.g. Paytm next to PhonePe).
await register(owner, "Sharma Kirana Store (Demo)", "sharmakirana.paytm.demo@okdemo", 28.631545, 77.216715);

// New bank account: the Mumbai shop updates its UPI ID. Old -> new stays in the history.
await send("update UPI of Crawford Dry Fruits", seal.updateUpi(ids[1], "crawforddryfruits.newbank.demo@okdemo"));

// Neighbour watch: a different wallet registers a "scammer" QR 8 m from the Bengaluru shop,
// then the real shop's owner objects to it on chain.
const scammer = ethers.Wallet.createRandom().connect(ethers.provider);
await send("fund demo scammer wallet", owner.sendTransaction({ to: scammer.address, value: ethers.parseEther("0.002") }));
const scamId = await register(scammer, "Commercial St Fashion (Demo)", "quickcash.demo@okdemo", 12.982250, 77.608330);
// Public RPCs are load-balanced; wait until the node we hit has seen the new shop.
for (let i = 0; i < 10; i++) {
  try { await seal.getShop(scamId); break; } catch { await new Promise((r) => setTimeout(r, 3000)); }
}
await send("Bengaluru shop objects to the scammer QR", seal.objectTo(ids[2], scamId));

console.log(`Done. Total shops on the register: ${await seal.shopCount()}`);
