// The parts of the ShopSeal contract the app calls, in ethers "human-readable" form.
// Must match contracts/contracts/ShopSeal.sol.

const SHOP_TUPLE =
  "tuple(uint256 id, address owner, string name, string upiId, int32 lat, int32 lng, uint64 registeredAt, uint64 updatedAt, bool active, uint256 objectedBy)";

export const SHOPSEAL_ABI = [
  // write (needs a wallet)
  "function registerShop(string name, string upiId, int32 lat, int32 lng) returns (uint256)",
  "function updateUpi(uint256 shopId, string newUpiId)",
  "function deactivateShop(uint256 shopId)",
  "function objectTo(uint256 myShopId, uint256 newShopId)",

  // read (free)
  "function shopCount() view returns (uint256)",
  `function getShop(uint256 shopId) view returns (${SHOP_TUPLE})`,
  `function getShops(uint256 startId, uint256 count) view returns (${SHOP_TUPLE}[])`,

  // events = public history
  "event ShopRegistered(uint256 indexed shopId, address indexed owner, string name, string upiId, int32 lat, int32 lng)",
  "event UpiUpdated(uint256 indexed shopId, string oldUpiId, string newUpiId)",
  "event ShopDeactivated(uint256 indexed shopId)",
  "event ShopObjected(uint256 indexed shopId, uint256 indexed byShopId)",

  // errors, so the app can show a readable message when a transaction is rejected
  "error EmptyName()",
  "error NameTooLong()",
  "error InvalidUpiId()",
  "error InvalidLocation()",
  "error ShopNotFound(uint256 shopId)",
  "error NotShopOwner()",
  "error ShopNotActive()",
  "error SameUpiId()",
  "error SameShop()",
  "error NotNewer()",
  "error ReviewPeriodOver()",
  "error TooFar()",
  "error AlreadyObjected()",
  "error ObjectedShopCannotObject()",
];
