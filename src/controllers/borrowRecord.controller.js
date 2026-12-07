import { ApiError } from "../utils/ApiError.js"
import { ApiResponse } from "../utils/ApiResponse.js"
import { asyncHandler} from "../utils/asyncHandler.js"
import mongoose from "mongoose"
import { BorrowRecord } from "../models/borrowRecord.model.js"
import { Book } from "../models/book.model.js"

import { transaction, issueLoan, returnLoan } from "../services/circulation.service.js";

const issueBook = asyncHandler(async (req, res) => {
    const { bookId, dueDate } = req.body;
    if (!mongoose.isObjectIdOrHexString(bookId)) throw new ApiError(400, "Invalid book id");
    if (typeof dueDate !== "string" || !Number.isFinite(Date.parse(dueDate)) || Date.parse(dueDate) <= Date.now()) {
        throw new ApiError(400, "A valid future due date is required");
    }
    const { record } = await transaction(session => issueLoan({ bookId, userId: req.user._id, dueDate }, session));
    return res.status(201).json(new ApiResponse(201, record, "Book issued successfully"));
});

const returnBook = asyncHandler(async (req, res) => {
    const { recordId } = req.params;
    if (!mongoose.isObjectIdOrHexString(recordId)) throw new ApiError(400, "Invalid record id");
    const record = await transaction(session => returnLoan({ _id: recordId, user: req.user._id }, session));
    return res.status(200).json(new ApiResponse(200, record, "Book returned successfully"));
});

const getAllIssuedRecords = asyncHandler(async (req, res) => {

    const records = await BorrowRecord.find({ status: "issued" })
        .populate("user", "fullName email")
        .populate("book")

    return res.status(200).json(
        new ApiResponse(200, records, "All issued records")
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
        new ApiResponse(200, records, "All issued records")
    )
})

const getMyRecords = asyncHandler(async (req, res) => {

    const userId = req.user._id

    const records = await BorrowRecord.find({ user: userId })
        .populate("book")

    return res.status(200).json(
        new ApiResponse(200, records, "My borrow records")
    )
})

const getAllRecords = asyncHandler(async (req, res) => {

    const userId = req.user._id

    const records = await BorrowRecord.find()
        .populate("book").populate("user", "fullName email username role")

    return res.status(200).json(
        new ApiResponse(200, records, "My borrow records")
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

    for (let record of overdue) {
        const due = new Date(record.dueDate);
        const late = Math.floor((today - due) / (1000 * 60 * 60 * 24));

        const newFine = late * 10;

        
        if (record.fine !== newFine) {
            record.fine = newFine;
            await record.save();
        }
    }

    return res.status(200).json(
        new ApiResponse(200, overdue, "Overdue books")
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

    for (let record of overdue) {
        const due = new Date(record.dueDate);
        const late = Math.floor((today - due) / (1000 * 60 * 60 * 24));

        const newFine = late * 10;

        // Update only if changed (avoid unnecessary DB writes)
        if (record.fine !== newFine) {
            record.fine = newFine;
            await record.save();
        }
    }

    return res.status(200).json(
        new ApiResponse(200, overdue, "Overdue books")
    );
});

const getAllDueSoonBooks = asyncHandler(async (req, res) => {

    const today = new Date()

    const threeDaysLater = new Date()
    threeDaysLater.setDate(today.getDate() + 3)

    const dueSoon = await BorrowRecord.find({
        status: "issued",
        dueDate: {
            $gte: today,
            $lte: threeDaysLater
        }
    })
    .populate("user", "fullName email")
    .populate("book")

    return res.status(200).json(
        new ApiResponse(200, dueSoon, "Books due within 3 days")
    )
})


const getMyDueSoonBooks = asyncHandler(async (req, res) => {
    const userId = req.user._id

    const today = new Date()

    const threeDaysLater = new Date()
    threeDaysLater.setDate(today.getDate() + 3)

    const dueSoon = await BorrowRecord.find({
        user : userId,
        status: "issued",
        dueDate: {
            $gte: today,
            $lte: threeDaysLater
        }
    })
    .populate("user", "fullName email")
    .populate("book")

    return res.status(200).json(
        new ApiResponse(200, dueSoon, "Books due within 3 days")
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