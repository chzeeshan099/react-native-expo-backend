import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import User from './model.js';
import { nanoid } from 'nanoid';
import Messages from '../../../constants/messages.js';
import { validateSignUpInputs, validateLoginInputs, validateForgotPasswordInputs, validateResetPasswordInputs } from './validation.js';
import { apiError } from '../../../utils/apiErrorHandler.js'
import { sendVerificationEmail } from '../../../utils/sendVerificationEmail.js';
import { validateRequest } from '../../../middleware/validateRequest.js';
dotenv.config();

// Sign Up Controller
export const signUp = async (req, res, next) => {
    try {
        validateRequest(validateSignUpInputs, 'signUp')
        const { firstName, lastName, email, password } = req.body;
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return next(apiError?.badRequest(Messages?.USER_ALREADY_EXIST_MESSAGE, 'signUp'));
        }
        const hashedPassword = await bcrypt.hash(password, 10);
        const verificationToken = jwt.sign({ email }, process.env.JWT_SECRET, { expiresIn: '1h' });

        const newUser = new User({
            firstName,
            lastName,
            email,
            password: hashedPassword,
            verified: false,
            verificationToken,
        });

        await newUser.save();

        const verificationUrl = `http://localhost:3000/auth/emailVerify?token=${verificationToken}`;
        const mailOptions = {
            from: `"User Authentication" <${process.env.EMAIL_USER}>`,
            to: email,
            subject: 'Email Verification',
            html: `
        <h2>Verify Your Email</h2>
        <p>Click the link below to verify your email address:</p>
        <a href="${verificationUrl}">${verificationUrl}</a>     
      `,
        };
        await sendVerificationEmail(mailOptions);
        return res.status(201).json({ message: Messages?.USER_REGISTERED_MESSAGE, token: verificationToken, success: true });

    } catch (error) {
        console.error(error,'signup_error');
        return next(apiError?.internal(error.message || Messages?.SERVER_ERROR_MESSAGE, 'signUp'));
    }
};
// Email Verification Controller
export const verifyEmail = async (req, res, next) => {
    try {
        const { token } = req.query;
        console.log(token, 'token1122');
        if (!token) {
            return next(apiError?.badRequest(Messages?.TOKEN_ERROR_MESSAGE, 'verifyEmail'));
        }
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const { email } = decoded;
        const user = await User.findOne({ email });
        if (!user) {
            return next(apiError?.badRequest(Messages?.USER_NOT_EXIST_MESSAGE, 'verifyEmail'));
        }
        if (user.verified) {
            return next(apiError?.badRequest(Messages?.EMAIL_ALREADY_VERIFIED_MESSAGE, 'verifyEmail'));
        }
        user.verified = true;
        user.verificationToken = undefined;
        await user.save();
        // return res.redirect(`http://localhost:3000/auth/login?verified=success`);
        res.status(200).json({ message: Messages?.EMAIL_VERIFIED_MESSAGE, isSuccess: true });
    } catch (error) {
        console.error(error, 'error');
        // return res.redirect(`http://localhost:3000/auth/login?verified=error`);
        return next(apiError?.badRequest(Messages?.TOKEN_INVALID_MESSAGE, 'verifyEmail'));
    }
};
// Login Controller
export const login = async (req, res, next) => {
    try {
        validateRequest(validateLoginInputs, 'login')
        const { email, password } = req.body;
        const user = await User.findOne({ email });
        if (!user) {
            return next(apiError?.badRequest(Messages?.INVALID_CREDENTIALS_MESSAGE, 'login'));
        }
        if (!user.verified) {
            return next(apiError?.unauthorized(Messages?.VERIFY_EMAIL_FIRST_MESSAGE, 'login'));
        }
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return next(apiError?.badRequest(Messages?.INVALID_CREDENTIALS_MESSAGE, 'login'));
        }
        const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
        // remove password before sending user
        const { password: _, ...userWithoutPassword } = user.toObject();

        res.status(200).json({
            message: Messages?.LOGIN_SUCCESSFULL_MESSAGE,
            token,
            user: userWithoutPassword,
            isSuccess: true
        });

    } catch (error) {
        console.error(error);
        return next(apiError?.internal(error.message || Messages?.SERVER_ERROR_MESSAGE, 'login'));
    }
};
// forgotPassword Controller
export const forgotPassword = async (req, res, next) => {
    try {
        validateRequest(validateForgotPasswordInputs, 'forgotPassword')
        const { email } = req?.body;
        const user = await User.findOne({ email });
        if (!user) {
            return next(apiError?.badRequest(Messages?.USER_NOT_EXIST_MESSAGE, 'forgotPassword'));
        }
        const resetToken = nanoid(100);
        const resetTokenExpiry = Date.now() + 5 * 60 * 1000;
        user.resetToken = resetToken;
        user.resetTokenExpiry = resetTokenExpiry;
        await user.save();

        // const resetLink = `http://localhost:3000/auth/reset-password/${resetToken}`;
        const resetLink = `http://localhost:3000/auth/reset-password`;
        const emailSubject = "Password Reset Request";
        const emailBody = `<h2>Reset your password</h2>
                          <p>Click <a href="${resetLink}">here</a> to reset your password.</p>`;

        const mailOptions = {
            from: `"Password Reset" <${process.env.EMAIL_USER}>`,
            to: email,
            subject: emailSubject,
            html: emailBody,
        };

        await sendVerificationEmail(mailOptions);
        res.status(200).json({ message: "Password reset email sent", isSuccess: true, resetToken });
    } catch (error) {
        console.error(error);
        return next(apiError?.internal("An error occurred while processing your request", 'forgotPassword'));
    }
};
// resetPassword Controller  
export const resetPassword = async (req, res, next) => {
    try {
        validateRequest(validateResetPasswordInputs, 'resetPassword')
        const { token, newPassword } = req.body;

        if (!token || !newPassword) {
            return res.status(400).json({ message: "Token and new password are required" });
        }

        const user = await User.findOne({ resetToken: token, resetTokenExpiry: { $gt: Date.now() } });
        if (!user) {
            return next(apiError?.badRequest(Messages?.TOKEN_INVALID_MESSAGE, 'resetPassword'));
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        user.password = hashedPassword;
        user.resetToken = undefined;
        user.resetTokenExpiry = undefined;
        await user.save();
        res.status(200).json({ message: Messages?.PASSWORD_RESET_MESSAGE, isSuccess: true });
    } catch (error) {
        console.error(error);
        return next(apiError?.internal(Messages?.ERROR_PASSWORD_RESET_MESSAGE, 'resetPassword'));
    }
};