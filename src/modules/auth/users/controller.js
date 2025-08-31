import { randomBytes } from "crypto";
import jwt from "jsonwebtoken";
import { ethers } from "ethers";
import User from "./model.js";

// ✅ Step 1: Get Nonce
export const getNonce = async (req, res) => {
    try {
        const { walletAddress } = req.query;
        if (!walletAddress) {
            return res.status(400).json({ message: "Wallet address required" });
        }

        // find user by wallet or create new one + update nonce in one line
        const user = await User.findOneAndUpdate(
            { walletAddress },
            { $set: { nonce: randomBytes(16).toString("hex") } },
            { upsert: true, new: true }
        );

        return res.status(200).json({ nonce: user.nonce });
    } catch (err) {
        console.error("❌ getNonce error:", err);
        return res.status(500).json({ message: "Server error" });
    }
};

// ✅ Step 2: Verify Signature
export const verifySignature = async (req, res) => {
    try {
        const { walletAddress, signature } = req.body;
        if (!walletAddress || !signature) {
            return res
                .status(400)
                .json({ message: "Wallet & signature required" });
        }

        const user = await User.findOne({ walletAddress });
        if (!user) return res.status(404).json({ message: "User not found" });

        // same message as signed by frontend
        const message = `Login with wallet. Nonce: ${user.nonce}`;

        // recover address
        const recoveredAddress = ethers.verifyMessage(message, signature);
        if (recoveredAddress.toLowerCase() !== walletAddress.toLowerCase()) {
            return res.status(401).json({ message: "Invalid signature" });
        }

        // ✅ success → issue JWT
        const token = jwt.sign(
            { walletAddress },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
        );

        // refresh nonce (to prevent replay attack)
        user.nonce = randomBytes(16).toString("hex");
        await user.save();

        return res.status(200).json({ token, message: "Login successful" });
    } catch (err) {
        console.error("❌ verifySignature error:", err);
        return res.status(500).json({ message: "Server error" });
    }
};

// ✅ Example Protected Route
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
