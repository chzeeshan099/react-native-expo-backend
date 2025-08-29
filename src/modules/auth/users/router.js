import express from 'express';
import { signUp, verifyEmail, login, forgotPassword, resetPassword, getNonce, verifySignature, getProfile } from './controller.js';
const router = express.Router();
router.get("/nonce", getNonce);
router.post("/verify", verifySignature);
router.get("/me", getProfile);
// router.post('/signup', signUp);
// router.get('/verify', verifyEmail);
// router.post('/login', login);
// router.post('/forgot-password', forgotPassword);
// router.post('/reset-password', resetPassword);


export default router;