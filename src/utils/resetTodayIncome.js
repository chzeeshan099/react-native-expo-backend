import moment from "moment-timezone";
import Wallet from "../modules/wallet/model.js";

export async function resetTodayIncome(user) {
  if (!user) return user;

  // ✅ Find the user's wallet
  const wallet = await Wallet.findOne({ user: user._id });
  if (!wallet) return user; // agar wallet hi nahi mila

  // ✅ Get Dubai date for today & wallet's last reset date
  const todayDubai = moment().tz("Asia/Dubai").format("YYYY-MM-DD");
  const lastDateDubai = wallet.todayIncomeDate
    ? moment(wallet.todayIncomeDate).tz("Asia/Dubai").format("YYYY-MM-DD")
    : null;

  if (lastDateDubai !== todayDubai) {
    wallet.todayIncome = 0.0;
    wallet.todayIncomeDate = moment().tz("Asia/Dubai").toDate();
    await wallet.save();
  }

  // ✅ user ke sath wallet return karo
  // Handle both Mongoose documents and plain objects
  const userObj = user.toObject ? user.toObject() : user;
  return { ...userObj, wallet };
}
