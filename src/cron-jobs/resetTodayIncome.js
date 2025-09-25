import cron from 'node-cron';
import User from '../modules/auth/users/model.js';

// 🕛 Har raat 12 baje Dubai time par chalega
cron.schedule(
    "0 0 * * *",
    async () => {
        try {
            console.log("🌙 Daily todayIncome reset job started at (Dubai time):", new Date().toISOString());

            const result = await User.updateMany(
                {},
                {
                    $set: {
                        "wallet.todayIncome": 0.00,
                        "wallet.todayIncomeDate": new Date(),
                    },
                }
            );

            console.log(`✅ todayIncome reset for ${result.modifiedCount} users`);
        } catch (err) {
            console.error("❌ Error resetting todayIncome:", err);
        }
    },
    {
        timezone: "Asia/Dubai", // ✅ Dubai time
    }
);
