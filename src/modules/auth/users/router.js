import express from 'express';
import { getNonce, verifySignature, getProfile,getReferralsAtLevel } from './controller.js';
const router = express.Router();
router.post("/nonce", getNonce);
router.post("/verify", verifySignature);
router.get("/me", getProfile);
router.post("/referrals-level", getReferralsAtLevel);



export default router;