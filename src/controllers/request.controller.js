import { ApiError } from "../utils/ApiError.js"
import { ApiResponse } from "../utils/ApiResponse.js"
import { asyncHandler } from "../utils/asyncHandler.js"
import { Request } from "../models/request.model.js"
import mongoose from "mongoose"
import { BorrowRecord } from "../models/borrowRecord.model.js"
import { DAY_MS, LOAN_DAYS } from "../services/fine.service.js";
import { objectBody } from "../utils/validation.js";
import { Notification } from "../models/notification.model.js"


import { transaction, lockBook, lockUser, issueLoan, returnLoan } from "../services/circulation.service.js";

function statusFilter(status){
    if(status===undefined) return {};
    if(!["pending","approved","rejected","cancelled"].includes(status)) throw new ApiError(400,"Invalid request status filter");
    return {status};
}

const createRequest = asyncHandler(async (req, res) => {
    const { bookId, type } = objectBody(req.body);
    const userId = req.user._id;
    if (!mongoose.isObjectIdOrHexString(bookId) || !["issue", "return"].includes(type)) {
        throw new ApiError(400, "Invalid book or request type");
    }
    const request = await transaction(async session => {
        const book = await lockBook(bookId, session);
        await lockUser(userId, session, {active:true,sessionId:req.user.sessionId});
        const active = await BorrowRecord.exists({ user: userId, book: bookId, status: "issued" }).session(session);
        if (type === "issue" && active) throw new ApiError(409, "Book already issued");
        if (type === "return" && !active) throw new ApiError(409, "No active loan to return");
        const [created] = await Request.create([{ user: userId, book: bookId, type, bookTitle:book.title }], { session });
        return created;
    });
    return res.status(200).json(new ApiResponse(200, request, "Request created successfully"));
});

const handleRequest = asyncHandler(async (req, res) => {
    const { reqId, status } = objectBody(req.body);
    if (!mongoose.isObjectIdOrHexString(reqId) || !["approved", "rejected"].includes(status)) {
        throw new ApiError(400, "Invalid request or status");
    }
    await transaction(async session => {
        await lockUser(req.user._id, session, {active:true,sessionId:req.user.sessionId});
        const request = await Request.findOneAndUpdate({ _id: reqId, status: "pending" },
            {$set:{status,decidedAt:new Date(),decidedBy:req.user._id,decidedByName:req.user.fullName,decidedByRole:req.user.role}},
            {session,new:true,runValidators:true});
        if (!request) throw new ApiError(404, "Pending request not found");
        let message;
        if (status === "rejected") {
            await lockUser(request.user, session);
            message = "Your " + request.type + " request has been rejected by the librarian.";
        } else if (request.type === "issue") {
            const { book, record } = await issueLoan({
                bookId: request.book, userId: request.user,
                dueDate: new Date(Date.now() + LOAN_DAYS * DAY_MS), actor:req.user,source:"request"
            }, session);
            await Request.updateOne({_id:request._id},{$set:{loan:record._id}},{session});
            message = 'Your request has been approved. The book "' + book.title + '" has been issued.';
        } else if (request.type === "return") {
            const record=await returnLoan({ user: request.user, book: request.book }, session,{actor:req.user,source:"request"});
            await Request.updateOne({_id:request._id},{$set:{loan:record._id}},{session});
            message = "Your return request has been approved. Thank you for returning the book.";
        } else {
            throw new ApiError(400, "Invalid request type");
        }
        await Notification.create([{ user: request.user, message }], { session });
    });
    return res.status(200).json(new ApiResponse(200, {}, "Request " + status + " successfully"));
});

const getMyRequests = asyncHandler(
    async (req, res) => {

        const userId = req.user._id

        const requests = await Request.find({user:userId,...statusFilter(req.query.status)})
        .populate("book")
        .sort({ createdAt: -1, _id:-1 })

        return res.status(200).json(
            new ApiResponse(
                200,
                requests,
                "User requests fetched successfully"
            )
        )
    }
)


const getAllRequests = asyncHandler(
    async (req, res) => {

        const requests = await Request.find(statusFilter(req.query.status))
        .populate("book").populate("user", "fullName email username role")
        .sort({ createdAt: -1, _id:-1 })

        return res.status(200).json(
            new ApiResponse(
                200,
                requests,
                "All requests fetched successfully"
            )
        )
    }
)

const cancelRequest = asyncHandler(
    async (req, res) => {

        const { reqId } = req.params
        if (!mongoose.isObjectIdOrHexString(reqId)) throw new ApiError(400, "Invalid request id");
        const userId = req.user._id

        const request = await Request.findById(reqId)

        if (!request) {
            throw new ApiError(404, "Request not found")
        }

        if (request.user.toString() !== userId.toString()) {
            throw new ApiError(403, "You are not allowed to cancel this request")
        }

        if (request.status !== "pending") {
            throw new ApiError(400, "Only pending requests can be cancelled")
        }

        await transaction(async session=>{
            await lockUser(userId,session,{active:true,sessionId:req.user.sessionId});
            const updated=await Request.findOneAndUpdate({_id:reqId,user:userId,status:"pending"},
                {$set:{status:"cancelled",decidedAt:new Date(),decidedBy:userId,decidedByName:req.user.fullName,decidedByRole:req.user.role}},
                {session,new:true,runValidators:true});
            if(!updated) throw new ApiError(409,"Request already processed");
        });

        return res.status(200).json(
            new ApiResponse(200, {}, "Request cancelled successfully")
        )
    }
)

export {
    createRequest,
    handleRequest,
    getMyRequests,
    getAllRequests,
    cancelRequest
}

