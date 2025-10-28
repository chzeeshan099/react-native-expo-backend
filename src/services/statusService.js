import User from "../modules/auth/users/model.js";

export const markUserInactive = async (userId) => {
  console.log(`🚫 Marking user ${userId} inactive`);
  await User.findByIdAndUpdate(userId, { status: "inactive" });
  console.log(`✅ Userrrrrrrrrrrrrrrrr ${userId} marked as inactive`);
};