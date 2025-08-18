import express from 'express';
import { signUp, verifyEmail, login, forgotPassword, resetPassword } from './controller.js';
const router = express.Router();

router.post('/signup', signUp);
router.get('/verify', verifyEmail);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);


export default router;