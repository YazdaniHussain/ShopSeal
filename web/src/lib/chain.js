// Talking to the ShopSeal contract.
// Reading uses free public RPCs (no wallet). Writing uses the user's MetaMask.

import { BrowserProvider, Contract, FallbackProvider, JsonRpcProvider, Network } from "ethers";
import { SHOPSEAL_ABI } from "./abi.js";
import { CHAIN_ID, CHAIN_ID_HEX, CHAIN_NAME, CONTRACT_ADDRESS, DEPLOY_BLOCK, RPC_URLS } from "./config.js";
import { fromMicroDegrees } from "./geo.js";

// ---------- Reading (free, no wallet) ----------

let readProvider;

/** One provider that tries each public RPC in turn if the first one fails. */
export function getReadProvider() {
  if (!readProvider) {
    const network = Network.from(CHAIN_ID);
    const backends = RPC_URLS.map((url, i) => ({
      provider: new JsonRpcProvider(url, network, { staticNetwork: network }),
      priority: i + 1,
      stallTimeout: 2500,
    }));
    readProvider = new FallbackProvider(backends, network, { quorum: 1 });
  }
  return readProvider;
}

export function getReadContract() {
  return new Contract(CONTRACT_ADDRESS, SHOPSEAL_ABI, getReadProvider());
}

/** Turn the contract's Shop struct into a plain JS object with degrees. */
function toShop(s) {
  return {
    id: Number(s.id),
    owner: s.owner,
    name: s.name,
    upiId: s.upiId,
    lat: fromMicroDegrees(s.lat),
    lng: fromMicroDegrees(s.lng),
    registeredAt: Number(s.registeredAt),
    updatedAt: Number(s.updatedAt),
    active: s.active,
    objectedBy: Number(s.objectedBy), // 0 = nobody objected
  };
}

/** Read every shop, 100 at a time (the contract's page size). */
export async function fetchAllShops() {
  const contract = getReadContract();
  const PAGE = 100;
  const shops = [];
  for (let start = 1; ; start += PAGE) {
    const page = await contract.getShops(start, PAGE);
    shops.push(...page.map(toShop));
    if (page.length < PAGE) break;
  }
  return shops;
}

export async function fetchShop(id) {
  return toShop(await getReadContract().getShop(id));
}

// ---------- Events (history) ----------

const LOG_CHUNK = 40_000; // public RPCs limit how many blocks one log query may cover
const blockTimeCache = new Map();

async function blockTime(blockNumber) {
  if (!blockTimeCache.has(blockNumber)) {
    const block = await getReadProvider().getBlock(blockNumber);
    blockTimeCache.set(blockNumber, block ? block.timestamp : null);
  }
  return blockTimeCache.get(blockNumber);
}

function toEvent(log) {
  const base = {
    key: `${log.transactionHash}-${log.index}`,
    type: log.eventName,
    shopId: Number(log.args.shopId),
    blockNumber: log.blockNumber,
    txHash: log.transactionHash,
  };
  if (log.eventName === "ShopRegistered") {
    return { ...base, owner: log.args.owner, name: log.args.name, upiId: log.args.upiId };
  }
  if (log.eventName === "UpiUpdated") {
    return { ...base, oldUpiId: log.args.oldUpiId, newUpiId: log.args.newUpiId };
  }
  if (log.eventName === "ShopObjected") return { ...base, byShopId: Number(log.args.byShopId) };
  return base; // ShopDeactivated
}

/**
 * All contract events between two blocks (newest first), with block timestamps.
 * Splits big ranges into chunks so public RPCs accept the queries.
 */
export async function fetchEvents(fromBlock = DEPLOY_BLOCK, toBlock) {
  const contract = getReadContract();
  const latest = toBlock ?? (await getReadProvider().getBlockNumber());
  const events = [];
  for (let start = fromBlock; start <= latest; start += LOG_CHUNK) {
    const end = Math.min(start + LOG_CHUNK - 1, latest);
    const logs = await contract.queryFilter("*", start, end);
    events.push(...logs.filter((l) => l.eventName).map(toEvent));
  }
  await Promise.all(events.map(async (e) => (e.timestamp = await blockTime(e.blockNumber))));
  return events.reverse();
}

// ---------- Writing (needs MetaMask) ----------

export class NoWalletError extends Error {}

/** Make sure MetaMask is on Sepolia, adding the network if it is missing. */
async function ensureSepolia(ethereum) {
  const current = await ethereum.request({ method: "eth_chainId" });
  if (current === CHAIN_ID_HEX) return;
  try {
    await ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN_ID_HEX }] });
  } catch (err) {
    if (err.code !== 4902) throw err; // 4902 = this network is not added yet
    await ethereum.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: CHAIN_ID_HEX,
          chainName: CHAIN_NAME,
          nativeCurrency: { name: "Sepolia ETH", symbol: "ETH", decimals: 18 },
          rpcUrls: RPC_URLS,
          blockExplorerUrls: ["https://sepolia.etherscan.io"],
        },
      ],
    });
  }
}

/** Ask MetaMask for an account on Sepolia. Returns { address, contract } for sending transactions. */
export async function connectWallet() {
  const ethereum = window.ethereum;
  if (!ethereum) throw new NoWalletError("No wallet found in this browser.");
  await ethereum.request({ method: "eth_requestAccounts" });
  await ensureSepolia(ethereum);
  const provider = new BrowserProvider(ethereum); // create after switching network
  const signer = await provider.getSigner();
  const address = await signer.getAddress();
  // Remember this wallet so the home screen can warn its owner about new QRs near their shop.
  try { localStorage.setItem("shopseal.owner", address); } catch { /* private mode */ }
  return {
    address,
    contract: new Contract(CONTRACT_ADDRESS, SHOPSEAL_ABI, signer),
  };
}

const ERROR_MESSAGES = {
  EmptyName: "Shop name cannot be empty.",
  NameTooLong: "Shop name is too long (max 64 bytes).",
  InvalidUpiId: "That UPI ID is not valid.",
  InvalidLocation: "That location is not valid.",
  ShopNotFound: "That shop does not exist.",
  NotShopOwner: "Only the wallet that registered this shop can change it.",
  ShopNotActive: "This shop has been deactivated.",
  SameUpiId: "That is already the shop's UPI ID.",
  SameShop: "A shop cannot object to itself.",
  NotNewer: "You can only object to shops registered after yours.",
  ReviewPeriodOver: "The 24-hour review period for that shop is over.",
  TooFar: "That shop is too far from yours to object (about 100 m limit).",
  AlreadyObjected: "Someone has already objected to that shop.",
  ObjectedShopCannotObject: "Your own shop has an objection, so it cannot object to others.",
};

/** Turn wallet / contract errors into a sentence a shopkeeper understands. */
export function friendlyError(err) {
  if (err instanceof NoWalletError) return err.message;
  if (err?.code === "ACTION_REJECTED" || err?.code === 4001) return "You cancelled the request in your wallet.";
  if (err?.code === "INSUFFICIENT_FUNDS") return "Your wallet needs a little Sepolia test ETH for the fee.";

  const data = err?.data ?? err?.info?.error?.data ?? err?.error?.data;
  if (data) {
    try {
      const parsed = getReadContract().interface.parseError(typeof data === "string" ? data : data.data);
      if (parsed && ERROR_MESSAGES[parsed.name]) return ERROR_MESSAGES[parsed.name];
    } catch {
      /* not one of our errors */
    }
  }
  if (err?.revert?.name && ERROR_MESSAGES[err.revert.name]) return ERROR_MESSAGES[err.revert.name];
  return err?.shortMessage || err?.message || "Something went wrong.";
}
