import express from 'express';
import { getNonce, verifySignature, getProfile, getReferralsAtLevel, getWallet, updateUserImage, getUserByID, getTeamStats } from './controller.js';
import { validateRequest } from "../../../middleware/validateRequest.js";
import { validateGetNonceInputs, validateGetTeamStatsInputs, validateReferralsAtLevelInputs, validateUpdateUserImageInputs, validateVerifySignatureInputs } from "./validation.js";
const router = express.Router();
router.post("/nonce", validateRequest(validateGetNonceInputs, "getNonce"), getNonce);
router.post("/verify", validateRequest(validateVerifySignatureInputs, "verifySignature"), verifySignature);
router.post("/referrals-level", validateRequest(validateReferralsAtLevelInputs, "referralsAtLevel"), getReferralsAtLevel);
router.get("/:id/wallet", getWallet);
router.post("/update-image", validateRequest(validateUpdateUserImageInputs, "UpdateUserImage"), updateUserImage);
router.get("/getUserByID/:id", getUserByID);
router.post("/getTeamStats", validateRequest(validateGetTeamStatsInputs, "GetTeamStats"), getTeamStats);
router.get("/me", getProfile);



export default router;