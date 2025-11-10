import mongoose from "mongoose";
import BinaryUser from "./model.js";

/**
 * Recursive function to build the binary tree for a given user
 * Each BinaryUser has a unique `position` in the tree.
 * Left child = position * 2
 * Right child = position * 2 + 1
 */
async function buildTree(binaryUser, depth = 15) {
  if (!binaryUser || depth === 0) return null;

  const [left, right] = await Promise.all([
    BinaryUser.findOne({ position: binaryUser.position * 2 }),
    BinaryUser.findOne({ position: binaryUser.position * 2 + 1 }),
  ]);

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

/**
 * 🌳 GET /api/binary/tree/:userId
 * Returns the user's binary subtree (up to depth 15)
 */
export const getBinaryTree = async (req, res) => {
  try {
    const { userId } = req.params;
    console.log("📡 Fetching binary tree for userId:", userId);

    if (!userId) {
      return res.status(400).json({
        success: false,
        error: "userId is required",
      });
    }

    // Try to find BinaryUser by referenced userId (ObjectId-safe)
    let root = await BinaryUser.findOne({
      userId: mongoose.Types.ObjectId.isValid(userId)
        ? new mongoose.Types.ObjectId(userId)
        : userId,
    });

    // fallback: if not found, try direct _id lookup
    if (!root && mongoose.Types.ObjectId.isValid(userId)) {
      root = await BinaryUser.findById(userId);
    }

    // optional fallback: if still not found, return root position=1 (system root)
    if (!root) {
      root = await BinaryUser.findOne({ position: 1 });
      if (!root) {
        return res.status(404).json({
          success: false,
          error: "Binary user not found or tree is empty",
        });
      }
    }

    const tree = await buildTree(root, 15);

    console.log("✅ Tree built successfully for", root.userId);

    return res.status(200).json({
      success: true,
      tree,
    });
  } catch (err) {
    console.error("❌ Error building binary tree:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Internal server error",
    });
  }
};
