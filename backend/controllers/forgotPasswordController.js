import userModel from "../models/userModel.js";
import { createTransport } from "nodemailer"
import crypto from "crypto"
import bcrypt from "bcrypt"
import dotenv from "dotenv"
dotenv.config()

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000

// Chỉ nhận chuỗi: chặn thiếu field và query injection kiểu {"$ne": null}
const isFilledString = (value) => typeof value === "string" && value.length > 0

// Route to handle "forgot password" request
const forgotPassword = async (req, res) => {
    const { email } = req.body;
    if (!isFilledString(email)) {
        return res.status(400).json({ message: 'Please enter your email' });
    }

    try {
        // Check if email exists in the database
        const user = await userModel.findOne({ email });
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Generate reset token
        const resetToken = crypto.randomBytes(20).toString('hex');
        user.resetToken = resetToken;
        user.resetTokenExpires = new Date(Date.now() + RESET_TOKEN_TTL_MS);
        await user.save();

        //Send email with reset token
        const appUrl = process.env.APP_URL || "http://localhost";
        const resetUrl = `${appUrl}/resetPassword?token=${resetToken}`;
        const transporter = createTransport({
            service: 'gmail',
            auth: {
                user: process.env.GMAIL_USERNAME,
                pass: process.env.GMAIL_PASSWORD
            }
        });

        await transporter.sendMail({
            from: process.env.GMAIL_USERNAME,
            to: email,
            subject: "Reset Password",
            html: `<h1>Reset Password</h1><h2>Click on the link to reset your password</h2><h3><a href="${resetUrl}">${resetUrl}</a></h3>`
        });

        res.status(200).json({ message: 'A link to reset your password have been sent to your email.' });
    } catch (error) {
        console.log(error);
        res.status(500).json({ message: 'Could not send the reset email' });
    }
};

//  Route to handle password reset request
const resetPassword = async (req, res) => {
    const { token, password } = req.body;
    if (!isFilledString(token) || !isFilledString(password)) {
        return res.status(400).json({ message: 'Invalid token or password' });
    }

    try {
        // Verify reset token
        const user = await userModel.findOne({ resetToken: token, resetTokenExpires: { $gt: new Date() } });
        if (!user) {
            return res.status(400).json({ message: 'Invalid token' });
        }

        // Update password
        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(password, salt);
        user.resetToken = undefined;
        user.resetTokenExpires = undefined;
        await user.save();

        res.status(200).json({ message: 'Password reset successful' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

export { forgotPassword, resetPassword }
