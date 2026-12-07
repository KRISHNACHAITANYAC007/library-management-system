import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { BorrowRecord } from "../models/borrowRecord.model.js";
import { User } from "../models/user.model.js";
import { Book } from "../models/book.model.js";
import { Notification } from "../models/notification.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { objectBody } from "../utils/validation.js";
import { transaction,lockUser } from "../services/circulation.service.js";

function id(value){
    if(!mongoose.isObjectIdOrHexString(value))throw new ApiError(400,"Invalid loan ID");
    return value;
}
function paymentFields(body){
    objectBody(body);
    if(!["cash","upi"].includes(body.method)||Object.keys(body).some(k=>!["method","reference"].includes(k)))throw new ApiError(400,"Select cash or external UPI only");
    if(body.method==="cash"){
        if(Object.hasOwn(body,"reference"))throw new ApiError(400,"Cash payments do not require a UPI reference");
        return {method:"cash"};
    }
    if(typeof body.reference!=="string"||!/^\d{12}$/.test(body.reference.trim()))throw new ApiError(400,"Enter a 12-digit UPI transaction reference");
    return {method:"upi",reference:body.reference.trim()};
}
export const listFines=asyncHandler(async(req,res)=>{
    const records=await BorrowRecord.find({status:"returned",fine:{$gt:0}})
        .select("_id user book fine returnDate payment").populate("user","fullName username").populate("book","title isbn_no").sort({returnDate:-1,_id:-1});
    res.json(new ApiResponse(200,records,"Finalized fines"));
});
export const settleFine=asyncHandler(async(req,res)=>{
    const recordId=id(req.params.recordId),fields=paymentFields(req.body);
    const payment=await transaction(async session=>{
        await lockUser(req.user._id,session,{active:true,sessionId:req.user.sessionId});
        const loan=await BorrowRecord.findById(recordId).session(session);
        if(!loan)throw new ApiError(404,"Loan not found");
        if(loan.status!=="returned"||!Number.isFinite(loan.fine)||loan.fine<=0)throw new ApiError(409,"Only positive finalized fines can be settled");
        if(loan.payment)throw new ApiError(409,"Fine already paid");
        await lockUser(loan.user,session);
        const member=await User.findById(loan.user).select("fullName").session(session);
        const book=await Book.findById(loan.book).select("title").session(session);
        const payment={...fields,receiptId:"PAY-"+randomUUID(),amount:loan.fine,currency:"INR",paidAt:new Date(),recordedBy:req.user._id,recordedByName:req.user.fullName,memberName:member.fullName,bookTitle:book?.title||"Archived book"};
        const updated=await BorrowRecord.findOneAndUpdate({_id:loan._id,status:"returned",fine:loan.fine,payment:{$exists:false}},{$set:{payment}},{session,new:true,runValidators:true});
        if(!updated)throw new ApiError(409,"Fine already paid");
        await Notification.create([{user:loan.user,message:"Fine payment of ₹"+loan.fine+" recorded. Receipt "+payment.receiptId}],{session});
        return updated.payment;
    });
    res.status(201).json(new ApiResponse(201,payment,"Fine payment recorded"));
});
export const getReceipt=asyncHandler(async(req,res)=>{
    const recordId=id(req.params.recordId);
    const filter={_id:recordId,"payment.receiptId":{$exists:true}};
    if(req.user.role!=="librarian")filter.user=req.user._id;
    const record=await BorrowRecord.findOne(filter).select("payment");
    if(!record)throw new ApiError(404,"Receipt not found");
    res.json(new ApiResponse(200,record.payment,"Recorded offline payment receipt"));
});
