import mongoose from "mongoose";
import { User } from "../models/user.model.js";
import { BorrowRecord } from "../models/borrowRecord.model.js";
import { Request } from "../models/request.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { objectBody } from "../utils/validation.js";
import { transaction, lockUser } from "../services/circulation.service.js";

export const changeAccountStatus = asyncHandler(async(req,res)=>{
    const {id}=req.params;
    const body=objectBody(req.body);
    if (!mongoose.isObjectIdOrHexString(id)) throw new ApiError(400,"Invalid user ID");
    if (Object.keys(body).length!==1 || typeof body.isActive!=="boolean") throw new ApiError(400,"isActive must be a boolean");
    const updated=await transaction(async session=>{
        const target=await lockUser(id,session);
        if(target.role==="admin") throw new ApiError(403,"Administrator accounts are protected");
        const current=target.isActive!==false;
        const fields="_id fullName username email role isActive";
        if(current===body.isActive) return User.findById(id).select(fields).session(session);
        if(!body.isActive && (await BorrowRecord.exists({user:id,status:"issued"}).session(session) ||
            await Request.exists({user:id,status:"pending"}).session(session))){
            throw new ApiError(409,"Resolve active loans and pending requests before deactivation");
        }
        return User.findOneAndUpdate({_id:id,role:{$ne:"admin"}},{
            $set:{isActive:body.isActive,accountStatusChangedAt:new Date(),accountStatusChangedBy:req.user._id},
            $inc:{accountVersion:1},
            $unset:{sessionId:1,refreshToken:1,resetTokenHash:1,resetTokenExpiresAt:1,resetRequestedAt:1}
        },{session,new:true,runValidators:true,projection:fields});
    });
    return res.status(200).json(new ApiResponse(200,updated,body.isActive?"Account reactivated successfully":"Account deactivated successfully"));
});
