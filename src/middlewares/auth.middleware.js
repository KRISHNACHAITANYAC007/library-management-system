import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { User } from "../models/user.model.js";

export const verifyJWT = asyncHandler(async(req,res,next)=>{
    const token=req.cookies?.accessToken||req.header("Authorization")?.replace("Bearer ","");
    if(!token)throw new ApiError(401,"Unauthorized Request");
    let decodedToken;
    try{decodedToken=jwt.verify(token,process.env.ACCESS_TOKEN_SECRET);}
    catch{throw new ApiError(401,"Invalid Access Token");}
    if(!mongoose.isObjectIdOrHexString(decodedToken?._id))throw new ApiError(401,"Invalid Access Token");
    // Database failures are not credential failures; the central handler sanitizes them.
    const user=await User.findById(decodedToken._id).select("-password -refreshToken");
    if(!user||user.isActive===false||!user.sessionId||decodedToken.sid!==user.sessionId)
        throw new ApiError(401,"Invalid Access Token");
    req.user=user;
    next();
});
