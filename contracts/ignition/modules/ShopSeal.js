// Hardhat Ignition deployment: deploys one ShopSeal contract.
// Run: npm run deploy:sepolia
import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("ShopSealModule", (m) => {
  const shopSeal = m.contract("ShopSeal");
  return { shopSeal };
});
