import BinaryUser from "./model.js";
import mongoose from "mongoose";

// Recursive function to build tree in your desired format
async function buildTree(binaryUser, depth = 15) {
  if (!binaryUser || depth === 0) return null;

  const left = await BinaryUser.findOne({ position: binaryUser.position * 2 });
  const right = await BinaryUser.findOne({ position: binaryUser.position * 2 + 1 });

  // Return the actual user id (userId field) instead of the BinaryUser document _id
  return {
    id: binaryUser.userId ? binaryUser.userId.toString() : binaryUser._id.toString(),
    position: binaryUser.position,
    children: (
      await Promise.all([
        buildTree(left, depth - 1),
        buildTree(right, depth - 1),
      ])
    ).filter(Boolean),
  };
}

// 🌳 API: get subtree by userId (depth fixed = 15)
export const getBinaryTree = async (req, res) => {
  try {
    const userIdParam = req.params.userId;
    console.log("Fetching binary tree for userId", userIdParam);
    if (!userIdParam)
      return res.status(400).json({ success: false, error: "userId is required" });

    // Try to find BinaryUser by the referenced userId first (common case)
    let root = await BinaryUser.findOne({ userId: userIdParam });
    console.log("Root BinaryUser found:", root);

    // If not found, try treating the param as a BinaryUser document _id
    if (!root && mongoose.Types.ObjectId.isValid(userIdParam)) {
      root = await BinaryUser.findById(userIdParam);
    }

    if (!root)
      return res.status(404).json({ success: false, error: "Binary user not found" });

    const tree = await buildTree(root, 15);

    res.json({ success: true, tree });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};
