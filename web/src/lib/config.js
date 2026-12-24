// One place for every network setting the app uses.

export const CHAIN_ID = 11155111; // Sepolia test network
export const CHAIN_ID_HEX = "0xaa36a7";
export const CHAIN_NAME = "Sepolia";

// Deployed with Hardhat Ignition (see contracts/ignition/deployments/sepolia-v2).
// If you redeploy the contract, update both values (or set them in Vercel env vars).
export const CONTRACT_ADDRESS =
  import.meta.env.VITE_CONTRACT_ADDRESS || "0x21C6DC65Cc1401E7C8c3f24172cf2606e8225881";
export const DEPLOY_BLOCK = Number(import.meta.env.VITE_DEPLOY_BLOCK || 12403454);

// Free public RPCs. Customers read through these: no wallet, no cost.
export const RPC_URLS = [
  "https://ethereum-sepolia-rpc.publicnode.com",
  "https://sepolia.drpc.org",
];

export const EXPLORER = "https://sepolia.etherscan.io";

// How often the app checks the chain for new blocks and events (ms).
export const LIVE_POLL_MS = 8000;
