import BinaryUser from "./model.js";

// Recursive function to build tree in your desired format
async function buildTree(user, depth = 15) {
  if (!user || depth === 0) return null;

  const left = await BinaryUser.findOne({ position: user.position * 2 });
  const right = await BinaryUser.findOne({ position: user.position * 2 + 1 });

  return {
    id: user._id, // 👈 ye tumhare sampleData jesa hy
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
    const  userId  = req.params.userId;
    if (!userId)
      return res.status(400).json({ success: false, error: "userId is required" });

    const user = await BinaryUser.findOne({ userId });
    if (!user)
      return res.status(404).json({ success: false, error: "User not found" });

    const tree = await buildTree(user, 15);

    res.json({ success: true, tree });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};
