import User from "../auth/users/model.js";
import History from "../history/model.js";

// Get All Users with their histories
export const getAllUsers = async (req, res, next) => {
  try {
    const users = await User.find({})
      .select("-password") // password hide karne ke liye
      .lean();

    // har user ke sath uski history la rahe hain
    const usersWithHistory = await Promise.all(
      users.map(async (user) => {
        console.log("Fetching history for user:", user);
        const history = await History.find({ user: user._id }).sort({ dateTime: -1 });
        return { ...user, history };
      })
    );

    res.status(200).json({ success: true, users: usersWithHistory });
  } catch (error) {
    console.error(error);
    next(error);
  }
};