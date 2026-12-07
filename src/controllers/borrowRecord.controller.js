import { ApiError } from "../utils/ApiError.js"
import { ApiResponse } from "../utils/ApiResponse.js"
import { asyncHandler} from "../utils/asyncHandler.js"
import mongoose from "mongoose"
import { BorrowRecord } from "../models/borrowRecord.model.js"
import { withLiveFines, dueSoonRange } from "../services/fine.service.js";
import { objectBody } from "../utils/validation.js";

import { transaction, lockUser, issueLoan, returnLoan } from "../services/circulation.service.js";

const issueBook = asyncHandler(async (req, res) => {
    const { bookId, dueDate } = objectBody(req.body);
    if (!mongoose.isObjectIdOrHexString(bookId)) throw new ApiError(400, "Invalid book id");
    if (typeof dueDate !== "string" || !Number.isFinite(Date.parse(dueDate)) || Date.parse(dueDate) <= Date.now()) {
        throw new ApiError(400, "A valid future due date is required");
    }
    const { record } = await transaction(session => issueLoan({ bookId, userId: req.user._id, dueDate, sessionId:req.user.sessionId,actor:req.user,source:"legacy" }, session));
    return res.status(201).json(new ApiResponse(201, record, "Book issued successfully"));
});

const returnBook = asyncHandler(async (req, res) => {
    const { recordId } = req.params;
    if (!mongoose.isObjectIdOrHexString(recordId)) throw new ApiError(400, "Invalid record id");
    const record = await transaction(async session => {
        await lockUser(req.user._id,session,{active:true,sessionId:req.user.sessionId});
        return returnLoan({ _id: recordId, user: req.user._id }, session,{actor:req.user,source:"legacy"});
    });
    return res.status(200).json(new ApiResponse(200, record, "Book returned successfully"));
});

const getAllIssuedRecords = asyncHandler(async (req, res) => {

    const records = await BorrowRecord.find({ status: "issued" })
        .populate("user", "fullName email")
        .populate("book")

    return res.status(200).json(
        new ApiResponse(200, withLiveFines(records), "All issued records")
    )
})

const getMyIssuedRecords = asyncHandler(async (req, res) => {

    const userId = req.user._id

    const records = await BorrowRecord.find({
        user : userId,
        status: "issued"
        })
        .populate("user", "fullName email")
        .populate("book")

    return res.status(200).json(
        new ApiResponse(200, withLiveFines(records), "All issued records")
    )
})

const getMyRecords = asyncHandler(async (req, res) => {

    const userId = req.user._id

    const records = await BorrowRecord.find({ user: userId })
        .populate("book")

    return res.status(200).json(
        new ApiResponse(200, withLiveFines(records), "My borrow records")
    )
})

const getAllRecords = asyncHandler(async (req, res) => {

    const userId = req.user._id

    const records = await BorrowRecord.find()
        .populate("book").populate("user", "fullName email username role")

    return res.status(200).json(
        new ApiResponse(200, withLiveFines(records), "My borrow records")
    )
})

const getAllOverdueBooks = asyncHandler(async (req, res) => {

    const today = new Date()

    const overdue = await BorrowRecord.find({
        status: "issued",
        dueDate: { $lt: today }
    })
    .populate("user", "fullName email")
    .populate("book")


    return res.status(200).json(
        new ApiResponse(200, withLiveFines(overdue, today), "Overdue books")
    )
})

const getMyOverdueBooks = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const today = new Date();

    const overdue = await BorrowRecord.find({
        user: userId,
        status: "issued",
        dueDate: { $lt: today }
    })
    .populate("user", "fullName email")
    .populate("book");


    return res.status(200).json(
        new ApiResponse(200, withLiveFines(overdue, today), "Overdue books")
    );
});

const getAllDueSoonBooks = asyncHandler(async (req, res) => {

    const today = new Date()


    const dueSoon = await BorrowRecord.find({
        status: "issued",
        dueDate: dueSoonRange(today)
    })
    .populate("user", "fullName email")
    .populate("book")

    return res.status(200).json(
        new ApiResponse(200, withLiveFines(dueSoon, today), "Books due within 3 days")
    )
})


const getMyDueSoonBooks = asyncHandler(async (req, res) => {
    const userId = req.user._id

    const today = new Date()


    const dueSoon = await BorrowRecord.find({
        user : userId,
        status: "issued",
        dueDate: dueSoonRange(today)
    })
    .populate("user", "fullName email")
    .populate("book")

    return res.status(200).json(
        new ApiResponse(200, withLiveFines(dueSoon, today), "Books due within 3 days")
    )
})



export {
    issueBook,
    returnBook,
    getAllIssuedRecords,
    getMyRecords,
    getAllOverdueBooks,
    getMyIssuedRecords,
    getAllDueSoonBooks,
    getMyDueSoonBooks,
    getMyOverdueBooks,
    getAllRecords 
}