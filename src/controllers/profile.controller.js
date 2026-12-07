import mongoose from "mongoose";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { objectBody, textField } from "../utils/validation.js";

const editable = new Set(["fullName","username"]);
const publicFields = "_id fullName username email role";

function profileFields(body) {
    objectBody(body);
    const keys = Object.keys(body);
    if (!keys.length || keys.some(key => !editable.has(key))) {
        throw new ApiError(400,"Only fullName and username may be edited");
    }
    const data = {};
    if (Object.hasOwn(body,"fullName")) data.fullName = textField(body.fullName,"Full name",120);
    if (Object.hasOwn(body,"username")) data.username = textField(body.username,"Username",80).toLowerCase();
    return data;
}

async function updateProfile(req,res,adminEdit) {
    const data = profileFields(req.body);
    const id = adminEdit ? req.params.id : req.user._id;
    if (!mongoose.isObjectIdOrHexString(id)) throw new ApiError(400,"Invalid user ID");
    // Other administrators are not editable here; every admin can edit their own profile.
    const filter = adminEdit ? {_id:id,role:{$ne:"admin"}} : {_id:id,isActive:{$ne:false},sessionId:req.user.sessionId};
    if (adminEdit && !(await User.exists({_id:id}))) throw new ApiError(404,"User not found");
    if (adminEdit && !(await User.exists(filter))) throw new ApiError(403,"Administrator profiles may only be edited by their owners");
    // Unique indexes resolve competing username claims atomically; error middleware maps 11000 to 409.
    const updated = await User.findOneAndUpdate(filter,{$set:{...data,profileUpdatedAt:new Date(),profileUpdatedBy:req.user._id}},
        {new:true,runValidators:true,projection:publicFields});
    if (!updated) throw new ApiError(adminEdit?404:401,adminEdit?"User not found":"Invalid session");
    return res.status(200).json(new ApiResponse(200,updated,"Profile updated successfully"));
}

export const editOwnProfile = asyncHandler((req,res)=>updateProfile(req,res,false));
export const editMemberProfile = asyncHandler((req,res)=>updateProfile(req,res,true));
