import { ethers } from "ethers";
import dotenv from "dotenv";
dotenv.config();

// ✅ Blockchain Provider (BNB Smart Chain mainnet ya testnet)
export const provider = new ethers.JsonRpcProvider(process.env.RPC_URL);

// ✅ Platform Fee Receiver Address
export const PLATFORM_FEE_ADDRESS = (process.env.PLATFORM_FEE_ADDRESS || "").toLowerCase();

// ✅ Fixed Fee Amount (BNB)
export const FEE_AMOUNT_BNB = ethers.parseUnits(process.env.FEE_AMOUNT_BNB,"ether");

// ✅ Minimum confirmations required before verifying tx
export const MIN_CONFIRMATIONS = parseInt(process.env.MIN_FEE_CONFIRMATIONS , 10);

// ✅ Export all together (optional shortcut)
export default {
  provider,
  PLATFORM_FEE_ADDRESS,
  FEE_AMOUNT_BNB,
  MIN_CONFIRMATIONS,
};
