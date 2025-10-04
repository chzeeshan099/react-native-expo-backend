import BinaryUser from "./model.js";

// Recursive function
async function buildTree(user, depth = 3) {
  if (!user || depth === 0) return null;

  const left = await BinaryUser.findOne({ position: user.position * 2 });
  const right = await BinaryUser.findOne({ position: user.position * 2 + 1 });

  return {
    id: user._id,
    userId: user.userId,
    level: user.level,
    position: user.position,
    children: [
      await buildTree(left, depth - 1),
      await buildTree(right, depth - 1)
    ]
  };
}

// API: get tree from root or any user
export const getBinaryTree = async (req, res) => {
  try {
    const { rootPosition = 1, depth = 3 } = req.query;
    const rootUser = await BinaryUser.findOne({ position: rootPosition });
    if (!rootUser) return res.status(404).json({ success: false, error: "Root not found" });

    const tree = await buildTree(rootUser, Number(depth));
    res.json({ success: true, tree });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};
