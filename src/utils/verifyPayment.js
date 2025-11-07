import {
  PLATFORM_FEE_ADDRESS,
  FEE_AMOUNT_BNB,
  MIN_CONFIRMATIONS,
  provider,
} from "../config/constants.js";
import Transaction from "../modules/transaction/model.js";

/**
 * Verify a blockchain payment (BNB network)
 * @param {string} feeTxHash - Transaction hash from frontend
 * @param {string} walletAddress - User's wallet address (optional)
 * @returns {Promise<{success: boolean, message?: string}>}
 */
export const verifyPayment = async (feeTxHash, walletAddress) => {
  try {
    // 1️⃣ Basic validation
    if (!feeTxHash) return { success: false, message: "Missing feeTxHash" };
    if (!walletAddress) return { success: false, message: "Missing walletAddress" };

    // 2️⃣ Prevent replay: check if already used
    const existingFee = await Transaction.findOne({
      txHash: feeTxHash,
      type: "mining_fee",
    });
    if (existingFee) {
      return { success: false, message: "Fee transaction already used." };
    }

    // 3️⃣ Fetch transaction details
    const tx = await provider.getTransaction(feeTxHash);
    if (!tx) {
      return { success: false, message: "Fee transaction not found on chain" };
    }

    // 4️⃣ Verify sender (user’s wallet)
    const fromAddress = (tx.from || "").toLowerCase();
    const expectedFrom = (walletAddress || "").toLowerCase();
    if (!fromAddress || expectedFrom !== fromAddress) {
      return { success: false, message: "Fee tx sender mismatch" };
    }

    // 5️⃣ Verify receiver (platform fee address)
    const toAddress = (tx.to || "").toLowerCase();
    if (toAddress !== PLATFORM_FEE_ADDRESS) {
      return { success: false, message: "Fee tx receiver mismatch" };
    }

    // 6️⃣ Verify transaction value
    const txValue = BigInt(tx.value?.toString() || "0");
    const expectedValue = BigInt(FEE_AMOUNT_BNB.toString());
    if (txValue !== expectedValue) {
      console.log("TX VALUE:", txValue.toString(), "EXPECTED:", expectedValue.toString());
      return { success: false, message: "Fee tx amount mismatch" };
    }

    // 7️⃣ Check receipt & mined status
    const receipt = await provider.getTransactionReceipt(feeTxHash);
    if (!receipt || receipt.status !== 1) {
      return { success: false, message: "Fee tx not mined or reverted" };
    }

    // 8️⃣ Confirmations check
    if (MIN_CONFIRMATIONS > 0) {
      const latestBlock = await provider.getBlockNumber();
      const confirmations = latestBlock - receipt.blockNumber + 1;
      if (confirmations < MIN_CONFIRMATIONS) {
        return {
          success: false,
          message: `Fee tx needs ${MIN_CONFIRMATIONS} confirmations. Currently ${confirmations}`,
        };
      }
    }

    // ✅ All checks passed
    return { success: true };
  } catch (err) {
    console.error("verifyPayment error:", err);
    return { success: false, message: err.message };
  }
};
