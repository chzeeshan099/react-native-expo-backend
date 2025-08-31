import express from 'express';
import { getNonce, verifySignature, getProfile } from './controller.js';
const router = express.Router();
router.get("/nonce", getNonce);
router.post("/verify", verifySignature);
router.get("/me", getProfile);



export default router;