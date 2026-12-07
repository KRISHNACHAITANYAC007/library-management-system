import { asyncHandler } from "../utils/asyncHandler.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js"
import jwt from "jsonwebtoken"
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { cookieOptions } from "../config/runtime.js";
import { objectBody, textField } from "../utils/validation.js";
import { transaction, lockUser } from "../services/circulation.service.js";
import { BorrowRecord } from "../models/borrowRecord.model.js";
import { Request } from "../models/request.model.js";
import { Notification } from "../models/notification.model.js";

const nonemptyString = value => typeof value === "string" && value.trim().length > 0;
export const validateEmail = email => {
    if (!nonemptyString(email) || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        throw new ApiError(400, "A valid email address is required");
    }
};
export const validatePassword = password => {
    if (typeof password !== "string" || password.length < 8 || Buffer.byteLength(password, "utf8") > 72 || !password.trim()) {
        throw new ApiError(400, "Password must contain at least 8 characters and at most 72 UTF-8 bytes");
    }
};

const generateAccessAndRefreshToken = async (userId, previousRefreshToken = null, expectedPasswordHash = null, expectedAccountVersion = null) => {
    const user = await User.findById(userId);
    if (!user || user.isActive === false || (expectedPasswordHash !== null && user.password !== expectedPasswordHash) || (expectedAccountVersion !== null && user.accountVersion !== expectedAccountVersion)) throw new ApiError(401, "Invalid session");
    if (previousRefreshToken === null) {
        user.sessionId = randomUUID();
    } else if (!user.sessionId || user.refreshToken !== previousRefreshToken) {
        throw new ApiError(401, "Refresh token is expired or used");
    }
    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();
    const filter = previousRefreshToken === null
        ? { _id: userId, password: expectedPasswordHash, isActive: {$ne:false}, accountVersion: expectedAccountVersion === 0 ? {$in:[0,null]} : expectedAccountVersion }
        : { _id: userId, isActive: {$ne:false}, sessionId: user.sessionId, refreshToken: previousRefreshToken };
    const result = await User.updateOne(filter, { $set: { sessionId: user.sessionId, refreshToken } });
    if (result.matchedCount !== 1) throw new ApiError(401, "Invalid session");
    return { accessToken, refreshToken };
};

const registerUser = asyncHandler(async(req ,res) =>{

    let {fullName, email, username, password } = objectBody(req.body)

    if(
        [fullName, email, username, password].some(field => !nonemptyString(field))
    ){
        throw new ApiError(400, "All fields are required")
    }

    validateEmail(email);
    validatePassword(password);
    fullName = textField(fullName, "Full name", 120);
    username = textField(username, "Username", 80).toLowerCase();
    email = email.trim().toLowerCase();
    const existedUser = await User.findOne({
        $or: [{ username }, { email }]
    })

    if(existedUser){
        throw new ApiError(409, "User With Given email or username already exists ")

    }

    const user = await User.create({
        fullName,
        email,
        username,
        password,
        role: "student"
    })

    const createdUser = await User.findById(user._id).select("-password -refreshToken")

    if(!createdUser) {
        throw new ApiError(500, "Something went wrong while registering the user")
    }

    return res.status(201).json(
        new ApiResponse(201, createdUser, "User registered successfully")
    )
})

const loginUser = asyncHandler(
    async(req, res) =>{

        const {email, password} = objectBody(req.body)

        if(!nonemptyString(password) || !nonemptyString(email)) {
            throw new ApiError(400, "email and password are required")
        }

        const user = await User.findOne({ email: email.trim().toLowerCase() })

        if(!user){
            throw new ApiError(404, "User does not Exist")
        }

        const isPasswordValid = await user.isPasswordCorrect(password)

        if(!isPasswordValid || user.isActive === false){
            throw new ApiError(401, "Invalid Credentials")
        }

        const {accessToken, refreshToken} = await generateAccessAndRefreshToken(user._id, null, user.password, user.accountVersion)

        const loggedInUser = await User.findById(user._id).select("-password -refreshToken")

        const options = cookieOptions()

        return res.status(200)
        .cookie("accessToken", accessToken, options)
        .cookie("refreshToken", refreshToken, options)
        .json(
            new ApiResponse(
                200,
                {
                    user: loggedInUser, accessToken, refreshToken
                },
                "User logged In successFully"
            )
        )
    }
)


const logoutUser = asyncHandler(
    async(req , res) =>{
        await User.findOneAndUpdate(
            { _id: req.user._id, sessionId: req.user.sessionId },
            {
                $unset:{
                    refreshToken: 1,
                    sessionId: 1
                }
            },
            {
                new: true
            }
        )

        const options = cookieOptions()

        return res.status(200)
        .clearCookie("accessToken", options)
        .clearCookie("refreshToken", options)
        .json(
            new ApiResponse(200, {}, "USer Logged Out Successfully")
        )
    }
)

const refreshToken = asyncHandler(
    async(req, res) =>{
        const incomingRefreshToken = req.cookies?.refreshToken || req.body?.refreshToken

        if(!incomingRefreshToken){
            throw new ApiError(401,"Unauthorized request")
        }

        try{
            const decodedToken = jwt.verify(
                incomingRefreshToken,
                process.env.REFRESH_TOKEN_SECRET
            )

            const user = await User.findById(decodedToken?._id)

            if(!user){
                throw new ApiError(401,"Invalid refresh token")
            }

            if(user.isActive === false || incomingRefreshToken !== user?.refreshToken || !user.sessionId || decodedToken.sid !== user.sessionId){
                throw new ApiError(401, "Refresh token is expired or used")
            }

            const options = cookieOptions()

            const { accessToken, refreshToken: newRefreshToken } = await generateAccessAndRefreshToken(user._id, incomingRefreshToken)

            return res.status(200)
            .cookie("accessToken", accessToken, options)
            .cookie("refreshToken", newRefreshToken, options)
            .json(
                new ApiResponse(
                    200,
                    {accessToken,refreshToken: newRefreshToken},
                    "Access Token refreshed"
                )
            )
        }catch(error ){
            throw new ApiError(401, error?.message || "Invalid refresh token")
        }
    }
)


const changeCurrentPassword = asyncHandler(
    async(req,res) =>{
        const {oldPassword, newPassword} = objectBody(req.body)
        if (!nonemptyString(oldPassword)) throw new ApiError(400, "Old password is required");
        validatePassword(newPassword);

        const user = await User.findById(req.user?._id)

        const isPasswordValid = await user.isPasswordCorrect(oldPassword)

        if(!isPasswordValid){
            throw new ApiError(400,"Invalid Old Password ")
        }

        const hash = await bcrypt.hash(newPassword, 10);
        const result = await User.updateOne(
            { _id: user._id, isActive: {$ne:false}, password: user.password, sessionId: req.user.sessionId },
            { $set: { password: hash }, $unset: { sessionId: 1, refreshToken: 1, resetTokenHash: 1, resetTokenExpiresAt: 1, resetRequestedAt: 1 } }
        );
        if (result.matchedCount !== 1) throw new ApiError(401, "Invalid session");

        return res.status(200)
        .json(new ApiResponse(200, {}, "Passwordchanged successfullly"))

    }
)

const getAllUsers = asyncHandler(
    async(req,res) =>{
        const users = await User.find().select("-password -refreshToken")

        if(!users){
            throw new ApiError(404, " Users are not fetched ")
        }

        return res.status(200).json(
            new ApiResponse(200, users, " Users fetched successfully")
        )
    }
)







const removeUser = asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!mongoose.isObjectIdOrHexString(id)) throw new ApiError(400, "Invalid user ID");
    await transaction(async session => {
        const target = await lockUser(id, session);
        if (target.role === "admin") throw new ApiError(403, "Administrator accounts are protected");
        if (target.isActive === false) throw new ApiError(409, "Deactivated accounts must be retained");
        if (await BorrowRecord.exists({ $or:[{user:id},{issuedBy:id},{returnedBy:id},{"payment.recordedBy":id}] }).session(session) ||
            await Request.exists({ $or:[{user:id},{decidedBy:id}] }).session(session)) {
            throw new ApiError(409, "User has circulation or request history");
        }
        await Notification.deleteMany({ user: id }, { session });
        await User.deleteOne({ _id: id }, { session });
    });
    return res.status(200).json(new ApiResponse(200, {}, "User removed successfully"));
});

const addUser = asyncHandler(async(req, res) => {
    let {fullName, email, username, password, role } = objectBody(req.body);
    
    
    const userRole = role || "student";
    if ([fullName, email, password].some(field => !nonemptyString(field))) {
        throw new ApiError(400, "FullName, Email, and Password are required");
    }
    validateEmail(email);
    validatePassword(password);
    if (username !== undefined && !nonemptyString(username)) throw new ApiError(400, "Invalid username");
    if (!["student", "faculty", "librarian", "admin"].includes(userRole)) throw new ApiError(400, "Invalid role");
    fullName = textField(fullName, "Full name", 120);
    email = email.trim().toLowerCase();
    const userHandle = textField(username || email.split("@")[0].slice(0, 70) + Math.floor(Math.random() * 1000), "Username", 80).toLowerCase();

    const existedUser = await User.findOne({ $or: [{ username: userHandle }, { email }] });
    if(existedUser) throw new ApiError(409, "User with this email or username already exists");

    const user = await User.create({
        fullName, 
        email, 
        username: userHandle, 
        password, 
        role: userRole
    });

    const createdUser = await User.findById(user._id).select("-password -refreshToken");

    return res.status(201).json(new ApiResponse(201, createdUser, "User added successfully"));
});

export {
    registerUser,
    loginUser,
    logoutUser,
    refreshToken,
    changeCurrentPassword,
    getAllUsers,
    addUser,
    removeUser
}


