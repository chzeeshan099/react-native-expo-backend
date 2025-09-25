import { randomBytes } from "crypto";
import jwt from "jsonwebtoken";
import { ethers } from "ethers";
import User from "./model.js";
import { resetTodayIncome } from "../../../utils/resetTodayIncome.js";
// Recursive referral tree (15 levels max)
async function getReferralTree(userId, level = 1, maxLevel = 15) {
    if (level > maxLevel) return [];

    const referrals = await User.find({ referredBy: userId });

    const result = [];
    for (let ref of referrals) {
        const subTree = await getReferralTree(ref._id, level + 1, maxLevel);
        result.push({
            id: ref._id,
            walletAddress: ref.walletAddress,
            level,
            children: subTree,
        });
    }
    return result;
}

// ✅ Step 1: Get Nonce
export const getNonce = async (req, res) => {
    try {
        const { walletAddress, ref } = req.body;
        if (!walletAddress) {
            return res.status(400).json({ message: "Wallet address required" });
        }

        // ✅ Step 1: Pehle check karo user exist karta hai ya nahi
        let user = await User.findOne({ walletAddress });

        if (!user) {
            // ✅ New user create karo
            user = new User({
                walletAddress,
                nonce: randomBytes(16).toString("hex"),
                ...(ref && { referredBy: ref }), // sirf tab set karo jab naya user ho
            });

            await user.save();

            // ✅ Agar ref exist hai to referrer ke directTeam me add karo
            if (ref) {
                await User.findByIdAndUpdate(ref, {
                    $addToSet: { directTeam: user._id }
                });
            }
        } else {
            // ✅ Existing user: sirf nonce refresh karo, ref ko touch na karo
            user.nonce = randomBytes(16).toString("hex");
            await user.save();
        }

        return res.status(200).json({ nonce: user.nonce });
    } catch (err) {
        console.error("❌ getNonce error:", err);
        return res.status(500).json({ message: "Server error" });
    }
};

// ✅ Step 2: Verify Signature
export const verifySignature = async (req, res) => {
    try {
        const { walletAddress, signature, nonce } = req.body;
        if (!walletAddress || !signature) {
            return res.status(400).json({ message: "Wallet & signature required" });
        }
        let user = await User.findOne({ walletAddress });
        if (!user) {
            return res.status(404).json({ message: "User not found. Please get nonce first." });
        }
         // ✅ Reset wallet todayIncome if needed before login response
        user = await resetTodayIncome(user);

        // ✅ same message as signed by frontend
        const message = `Login with wallet. Nonce: ${user.nonce}`;

        // ✅ recover address
        const recoveredAddress = ethers.verifyMessage(message, signature);
        if (recoveredAddress.toLowerCase() !== walletAddress.toLowerCase()) {
            return res.status(401).json({ message: "Invalid signature" });
        }

        // ✅ issue JWT
        const token = jwt.sign(
            { walletAddress },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
        );

        // ✅ generate & save referral link (agar pehle na ho)
        if (!user.referralLink) {
            user.referralLink = `${process.env.FRONTEND_URL}/auth/login/?ref=${user?._id}`;
        }

        // ✅ refresh nonce
        user.nonce = randomBytes(16).toString("hex");
        await user.save();
        // ✅ get 15-level referral tree
        const referralTree = await getReferralTree(user._id);

        return res.status(200).json({
            token,
            message: "Login successful",
            referralLink: user.referralLink,
            referralTree,
            walletAddress,
            userId: user._id,
            image_url: user.image_url || null,
            referredBy: user.referredBy || null,
        });
    } catch (err) {
        console.error("❌ verifySignature error:", err);
        return res.status(500).json({ message: "Server error" });
    }
};
// Get referrals of a specific user at a specific level
export const getReferralsAtLevel = async (req, res) => {

    try {
        const { walletAddress, level } = req.body;
        const targetLevel = parseInt(level);
        console.log(walletAddress, level, 'walletAddress, level1111111')
        if (!walletAddress || isNaN(targetLevel)) {
            return res.status(400).json({ message: "walletAddress and level are required" });
        }
        if (targetLevel < 1 || targetLevel > 15) {
            return res.status(400).json({ message: "Level must be between 1 and 15" });
        }

        // Find root user by walletAddress
        const rootUser = await User.findOne({ walletAddress });
        console.log("Root User:", rootUser);
        if (!rootUser) {
            return res.status(404).json({ message: "User not found" });
        }

        let currentLevelUsers = [rootUser._id];
        let result = [];

        for (let i = 1; i <= targetLevel; i++) {
            const users = await User.find({ referredBy: { $in: currentLevelUsers } });
            if (i === targetLevel) {
                result = users;
                break;
            }
            currentLevelUsers = users.map(u => u._id);
            if (currentLevelUsers.length === 0) break;
        }

        res.json(result);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
    }
};
// ✅ Example Protected Route
export const getWallet = async (req, res) => {
    try {
        const user = await User.findById(req.params.id).select('wallet');
        if (!user) return res.status(404).json({ error: 'user not found' });
        user = await resetTodayIncome(user);
        return res.json({ wallet: user.wallet });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: 'server_error' });
    }
};
export const updateUserImage = async (req, res) => {
    try {
        const { imageUrl, userID } = req.body;

        // ✅ Input Validation
        if (!imageUrl || !userID) {
            return res.status(400).json({
                success: false,
                message: "Both imageUrl and userID are required",
            });
        }

        // ✅ Fetch User
        const user = await User.findById(userID);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        // ✅ Update Image URL
        user.image_url = imageUrl;
        await user.save();

        return res.status(200).json({
            success: true,
            message: "Profile image updated successfully",
            image_url: user.image_url,
        });
    } catch (error) {
        console.error("Error updating user image:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};
export const getProfile = async (req, res) => {
    try {
        return res.json({
            message: "Protected route access granted!",
            user: req.user,
        });
    } catch (err) {
        return res.status(500).json({ message: "Server error" });
    }
};
export const getUserByID = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ error: 'user not found' });
         // ✅ Fallback reset if date changed
        user = await resetTodayIncome(user);
        const userData = {
            ...user.toObject(), // mongoose document ko plain object me convert karega
            userId: user._id,
        };
        return res.json({ user: userData });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: 'server_error' });
    }
};

export const getTeamStats = async (req, res) => {
    try {
        const { walletAddress } = req.body;
        if (!walletAddress) {
            return res.status(400).json({
                success: false,
                message: "walletAddress is required"
            });
        }

        const rootUser = await User.findOne({ walletAddress });
        if (!rootUser) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        let currentLevelUsers = [rootUser._id];
        let communityCount = 0;
        let directTeamCount = 0;

        for (let i = 1; i <= 15; i++) {
            const users = await User.find({ referredBy: { $in: currentLevelUsers } });

            if (i === 1) {
                directTeamCount = users.length;
            }

            communityCount += users.length;

            currentLevelUsers = users.map(u => u._id);
            if (currentLevelUsers.length === 0) break;
        }

        return res.status(200).json({
            success: true,
            message: "Fetch data successfully",
            data: {
                directTeam: directTeamCount,
                communitySize: communityCount
            }
        });

    } catch (err) {
        console.error(err);
        return res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
};