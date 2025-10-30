import moment from "moment-timezone";
import Wallet from "../modules/wallet/model.js";

export async function resetTodayIncome(userID) {
  try {
    if (!userID) {
      console.warn("⚠️ resetTodayIncome called without userID");
      return null;
    }

    const todayDubai = moment().tz("Asia/Dubai").format("YYYY-MM-DD");

    // ✅ Only reset if todayIncomeDate is not today
    const wallet = await Wallet.findOneAndUpdate(
      {
        user: userID,
        $expr: {
          $ne: [
            {
              $dateToString: { format: "%Y-%m-%d", date: "$todayIncomeDate", timezone: "Asia/Dubai" },
            },
            todayDubai,
          ],
        },
      },
      {
        $set: {
          todayIncome: 0.00,
          todayIncomeDate: moment().tz("Asia/Dubai").toDate(),
        },
      },
      { new: true } // returns the updated wallet
    );

    if (wallet) {
      console.log(`✅ Today income reset for userID: ${userID}`);
    } else {
      console.log(`⏸️ No reset needed — same Dubai date for userID: ${userID}`);
    }

    return wallet;
  } catch (error) {
    console.error(`❌ Error in resetTodayIncome for userID ${userID}:`, error);
    return null;
  }
}
