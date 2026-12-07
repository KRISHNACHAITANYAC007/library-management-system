import mongoose from "mongoose";
import { User } from "../models/user.model.js";
import { Request } from "../models/request.model.js";
import { Notification } from "../models/notification.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { objectBody } from "../utils/validation.js";
import { transaction,lockUser,issueLoan,returnLoan } from "../services/circulation.service.js";
import { DAY_MS,LOAN_DAYS } from "../services/fine.service.js";

function fields(body,keys){
    objectBody(body);
    if(Object.keys(body).length!==keys.length || keys.some(key=>!Object.hasOwn(body,key)||typeof body[key]!=="string"||!mongoose.isObjectIdOrHexString(body[key])))throw new ApiError(400,"Invalid member or book selection");
    return body;
}

async function resolvePending(record,type,actor,session){
    return Request.findOneAndUpdate({user:record.user,book:record.book,type,status:"pending"},{
        $set:{status:"approved",decidedAt:new Date(),decidedBy:actor._id,decidedByName:actor.fullName,decidedByRole:actor.role,loan:record._id}
    },{session,new:true,runValidators:true});
}

export const listMembers=asyncHandler(async(req,res)=>{
    const users=await User.find({role:{$in:["student","faculty"]},isActive:{$ne:false}}).select("_id fullName username role").sort({fullName:1,_id:1});
    res.json(new ApiResponse(200,users,"Active members"));
});

export const counterIssue=asyncHandler(async(req,res)=>{
    const {memberId,bookId}=fields(req.body,["memberId","bookId"]);
    const result=await transaction(async session=>{
        await lockUser(req.user._id,session,{active:true,sessionId:req.user.sessionId});
        const {book,record}=await issueLoan({bookId,userId:memberId,dueDate:new Date(Date.now()+LOAN_DAYS*DAY_MS),actor:req.user,source:"counter",memberOnly:true},session);
        const pending=await resolvePending(record,"issue",req.user,session);
        await Notification.create([{user:memberId,message:'Book "'+book.title+'" issued at the library counter.'}],{session});
        return {record,resolvedRequestId:pending?._id||null};
    });
    res.status(201).json(new ApiResponse(201,result,"Book issued successfully"));
});

export const counterReturn=asyncHandler(async(req,res)=>{
    const {memberId}=fields(req.body,["memberId"]);
    const {recordId}=req.params;
    if(!mongoose.isObjectIdOrHexString(recordId))throw new ApiError(400,"Invalid loan ID");
    const result=await transaction(async session=>{
        await lockUser(req.user._id,session,{active:true,sessionId:req.user.sessionId});
        const record=await returnLoan({_id:recordId,user:memberId},session,{actor:req.user,source:"counter",memberOnly:true});
        const pending=await resolvePending(record,"return",req.user,session);
        await Notification.create([{user:memberId,message:"Book returned at the library counter. Final overdue fine: ₹"+record.fine}],{session});
        return {record,resolvedRequestId:pending?._id||null};
    });
    res.json(new ApiResponse(200,result,"Book returned successfully"));
});
