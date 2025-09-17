import express from 'express';
import { getNonce, verifySignature, getProfile,getReferralsAtLevel,getWallet, updateUserImage,getUserByID } from './controller.js';
const router = express.Router();
router.post("/nonce", getNonce);
router.post("/verify", verifySignature);
router.get("/me", getProfile);
router.post("/referrals-level", getReferralsAtLevel);
router.get("/:id/wallet", getWallet);
router.post("/update-image", updateUserImage);
router.get("/getUserByID/:id", getUserByID);



export default router;