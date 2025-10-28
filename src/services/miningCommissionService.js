import User from "../modules/auth/users/model.js";
import Transaction from "../modules/transaction/model.js";

export const distributeCommission = async (userId) => {
  console.log(`💰 Distributing commission for user ${userId}`);

  const user = await User.findById(userId);
  if (!user || !user.upline) return;

  let upliner = user.upline;
  let level = 1;

  while (upliner && level <= 10) {
    const bonus = 0.1 * level;
    await User.findByIdAndUpdate(upliner, { $inc: { balance: bonus } });
    await Transaction.create({
      userId: upliner,
      amount: bonus,
      type: `Level ${level} commission`,
    });

    const next = await User.findById(upliner);
    upliner = next?.upline;
    level++;
  }
};
