import moment from "moment-timezone"; 

export async function resetTodayIncome(user) {
    if (!user) return user;

    // ✅ Get Dubai date for today & user's last reset date
    const todayDubai = moment().tz("Asia/Dubai").format("YYYY-MM-DD");
    const lastDateDubai = user.wallet.todayIncomeDate
        ? moment(user.wallet.todayIncomeDate).tz("Asia/Dubai").format("YYYY-MM-DD")
        : null;

    if (lastDateDubai !== todayDubai) {
        user.wallet.todayIncome = 0.00;
        user.wallet.todayIncomeDate = moment().tz("Asia/Dubai").toDate();
        await user.save();
    }

    return user;
}
