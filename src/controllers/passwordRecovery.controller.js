import { randomBytes, createHash } from "node:crypto";
import {writeLog} from "../utils/logger.js";
import bcrypt from "bcrypt";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { objectBody } from "../utils/validation.js";
import { validateEmail, validatePassword } from "./user.controller.js";
import { mailConfig, sendResetEmail } from "../config/mail.js";
import { cookieOptions } from "../config/runtime.js";

const hashToken = token => createHash("sha256").update(token).digest("hex");
const genericMessage = "If an account exists, a reset link will be sent. Check your inbox.";
const invalidMessage = "Reset link is invalid or expired. Request a new link.";
const lifetimeMs = 20 * 60_000;
let active = 0;

// Bound work and respond before looking up the account or contacting SMTP.
// At most one new token per account per minute, independent of requesting IP.
async function issueReset(email, config, requestId) {
    const token = randomBytes(32).toString("hex");
    const now = new Date();
    const digest = hashToken(token);
    const user = await User.findOneAndUpdate(
        {email, isActive: {$ne:false}, $or: [{resetRequestedAt: {$exists: false}}, {resetRequestedAt: {$lte: new Date(+now - 60_000)}}]},
        {$set: {resetTokenHash: digest, resetTokenExpiresAt: new Date(+now + lifetimeMs), resetRequestedAt: now}},
        {new: true, projection: {email: 1}}
    );
    if (!user) return;
    try { await sendResetEmail(config, user.email, token); }
    catch {
        // A later request may already have replaced this token: invalidate only this one.
        await User.updateOne({_id: user._id, resetTokenHash: digest}, {$unset: {resetTokenHash: 1, resetTokenExpiresAt: 1, resetRequestedAt: 1}});
        writeLog("recovery.delivery_failed",{level:"error",requestId});
    }
}

export const requestPasswordReset = asyncHandler(async (req,res) => {
    const {email} = objectBody(req.body);
    validateEmail(email);
    const config = mailConfig();
    if (!config) return res.status(503).json({statusCode:503,success:false,data:null,message:"Password recovery unavailable; contact library staff",errors:[]});
    if (active >= 16) throw new ApiError(429, "Please retry later");
    active++;
    const requestId=req.requestId;
    setImmediate(() => {
        issueReset(email.trim().toLowerCase(),config,requestId)
            .catch(() => writeLog("recovery.dispatch_failed",{level:"error",requestId}))
            .finally(() => { active--; });
    });
    return res.status(202).json(new ApiResponse(202, null, genericMessage));
});

export const resetPassword = asyncHandler(async (req,res) => {
    const {token,newPassword} = objectBody(req.body);
    if (!mailConfig()) return res.status(503).json({statusCode:503,success:false,data:null,message:"Password recovery unavailable; contact library staff",errors:[]});
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) throw new ApiError(400, invalidMessage);
    validatePassword(newPassword);
    const digest = hashToken(token);
    const hash = await bcrypt.hash(newPassword,10);
    // Atomic compare-and-consume: concurrent submissions have exactly one winner.
    const result = await User.updateOne(
        {isActive: {$ne:false}, resetTokenHash: digest, resetTokenExpiresAt: {$gt: new Date()}},
        {$set: {password: hash}, $unset: {resetTokenHash:1, resetTokenExpiresAt:1, resetRequestedAt:1, sessionId:1, refreshToken:1}}
    );
    if (result.matchedCount !== 1) throw new ApiError(400, invalidMessage);
    return res.status(200).clearCookie("accessToken",cookieOptions()).clearCookie("refreshToken",cookieOptions())
        .json(new ApiResponse(200, {}, "Password reset successfully. Log in with your new password."));
});
