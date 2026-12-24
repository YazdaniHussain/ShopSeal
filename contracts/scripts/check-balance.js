// Prints the deployer's address and balance. Never prints the private key.
// Run: npx hardhat run scripts/check-balance.js --network sepolia
import { network } from "hardhat";

const { ethers, networkName } = await network.getOrCreate();
const [deployer] = await ethers.getSigners();
const balance = await ethers.provider.getBalance(deployer.address);

console.log("Network:", networkName);
console.log("Deployer address:", deployer.address);
console.log("Balance:", ethers.formatEther(balance), "ETH");
