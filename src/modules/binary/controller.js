import mongoose from "mongoose";
import BinaryUser from "./model.js";
import User from "../auth/users/model.js";
import Messages from "../../config/messages.js";

/**
 * Recursive global tree builder
 * -> Picks all children regardless of userId
 */
async function buildTree(binaryUser, depth = 10) {
  if (!binaryUser || depth === 0) return null;

  // Find children by parentPosition
  const children = await BinaryUser.find({ parentPosition: binaryUser.position }).sort({ position: 1 }).lean();

  const childTrees = await Promise.all(children?.map(child => buildTree(child, depth - 1)));

  return {
    nodeId: binaryUser?._id.toString(),
    base36NodeId: binaryUser?.base36NodeId.toString(),
    userId: binaryUser?.userId?.toString(),
    position: binaryUser?.position,
    children: childTrees.filter(Boolean),
  };
}

/**
 * Get user's subtree starting from their first node (global traversal)
 */
export const getBinaryTree = async (req, res) => {
  try {
    const { userId, base36NodeId } = req.body;
    console.log("userIduserIduserId", userId);
    console.log("base36NodeIdbase36NodeIdbase36NodeId", base36NodeId);
    console.log("getBinaryTree called with:", req.body);

  // ---------------------------
    // 🔥 VALIDATION SECTION
    // ---------------------------
    if (!userId && !base36NodeId) {
      return res.status(400).json({
        success: false,
        error: "Either userId or base36NodeId is required.",
      });
    }

    // ❗ Optional rule: Do NOT allow both parameters at the same time  
    if (userId && base36NodeId) {
      return res.status(400).json({
        success: false,
        error: "Provide only one: userId OR base36NodeId, not both.",
      });
    }
    // ---------------------------

    let rootNode = null;

    // CASE 1: Search by base36NodeId
    if (base36NodeId) {
      rootNode = await BinaryUser.findOne({ base36NodeId });
      if (!rootNode) {
        return res.status(404).json({
          success: false,
          error: "No node found with this base36NodeId",
        });
      }
    }

    // CASE 2: Search by userId (pick first node)
    else if (userId) {
      rootNode = await BinaryUser.findOne({ userId }).sort({ position: 1 });
      if (!rootNode) {
        return res.status(404).json({
          success: false,
          error: "No binary nodes found for this user",
        });
      }
    }

    // Build 10 level tree from found root node
    const tree = await buildTree(rootNode, 10);

    return res.status(200).json({ success: true, tree });
  } catch (err) {
    console.error("getBinaryTree error:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
};



/**
 * Get user's all nodes starting from their first node (global traversal)
 */
export const getBinaryMyIds = async (req, res) => {
  try {
    console.log("getBinaryMyIds called with body:", req.body);
    const { userId , currentLevel ,paginationCurrentPage = 1 } = req.body;
    const page = paginationCurrentPage || 1;
    const limit = 50;
    if (!userId)
      return res.status(400).json({ success: false, error: "userId is required" });
    if (!currentLevel)
      return res.status(400).json({ success: false, error: "planLevel is required" });
      // Convert page/limit to numbers
    const skip = (Number(page) - 1) * Number(limit);
       // Total count (for pagination UI)
    const totalNumberOfNodesAtCurrentLevel = await BinaryUser.countDocuments({ userId, currentLevel });

      // Paginated records
    const nodes = await BinaryUser.find({ userId, currentLevel })
      .sort({ position: 1 })
      .skip(skip)
      .limit(Number(limit))
      .lean();
     const totalNumberOfNodes = await BinaryUser.countDocuments({ userId });
    if (!nodes)
      return res.status(404).json({ success: false, error: "No binary nodes found for this user" });


    return res.status(200).json({
        success: true,
        nodes, 
        totalNumberOfNodes,
        totalNumberOfNodesAtCurrentLevel,
        totalPages: Math.ceil(totalNumberOfNodesAtCurrentLevel / limit),
        currentPage: Number(page)
      });
  } catch (err) {
    console.error("getBinaryMyIds error:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
};
//////////////////////////////////////////////////////////////
export const getUserByIDAndPosition = async (req, res) => {
  try {
  const { walletAddress, nodeID  } = req.body;
    if (!walletAddress) {
      return res
        .status(404)
        .json({ error: Messages?.REQUIRED_MESSAGE("walletAddress") });
    }
    if (!nodeID) {
      return res
        .status(404)
        .json({ error: Messages?.REQUIRED_MESSAGE("nodeID") });
    }
    const nodeData = await BinaryUser.findById(nodeID);
    if (!nodeData) {
      return res.status(404)
        .json({ error: Messages?.NODE_NOT_EXIST_MESSAGE });
    }
    const user = await User.findOne({ walletAddress });
    if (!user) {
      return res.status(404).json({ error: Messages?.USER_NOT_EXIST_MESSAGE });
    }

  const rootUser = await User.findOne({ walletAddress });
    if (!rootUser) {
      return res.status(404).json({
        success: false,
        message: Messages?.USER_NOT_EXIST_MESSAGE,
      });
    }

    let currentLevelUsers = [rootUser._id];
    let communityCount = 0;
    // let directTeamCount = 0;

    for (let i = 1; i <= 15; i++) {
      const users = await User.find({ referredBy: { $in: currentLevelUsers } });

      // if (i === 1) {
      //   directTeamCount = users.length;
      // }

      communityCount += users.length;

      currentLevelUsers = users.map((u) => u._id);
      if (currentLevelUsers.length === 0) break;
    }

    //////////////////////////////////////////////////////////////////
    const data = {
      communitySize:communityCount,
      createdAt: user?.createdAt,
      referredBy:user?.referredBy,
      planName:nodeData?.planName,
      nodeID:nodeData?._id,
      base36NodeId:nodeData?.base36NodeId,
    }
    console.log(data,'datadata123454322345432');
    return res.json({
      success:true,
      data: data
     });
  } catch (err) {
    console.error("❌ getUserByID error:", err);
    return res.status(500).json({ error: "server_error" });
  }
};