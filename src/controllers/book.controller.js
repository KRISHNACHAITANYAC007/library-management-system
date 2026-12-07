import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { Book } from "../models/book.model.js";
import { BorrowRecord } from "../models/borrowRecord.model.js";
import mongoose from "mongoose";
import { withLiveFines, dueSoonRange } from "../services/fine.service.js";
import { Request } from "../models/request.model.js";
import { transaction, lockBook, reconcileBook } from "../services/circulation.service.js";
import { validateBook } from "../utils/validation.js";

const addBook = asyncHandler(async (req, res) => {
    const data = validateBook(req.body);
    if (await Book.exists({ isbn_no: data.isbn_no })) throw new ApiError(409, "Book already exists");
    const book = await Book.create({ ...data, availableCopies: data.totalCopies });
    return res.status(201).json(new ApiResponse(201, book, "Book added successfully"));
});

const removeBook = asyncHandler(async (req, res) => {
    const { isbn_no } = req.params;
    await transaction(async session => {
        const found = await Book.findOne({ isbn_no, archived: { $ne: true } }).session(session);
        if (!found) throw new ApiError(404, "Book not found");
        const book = await lockBook(found._id, session);
        if (await BorrowRecord.exists({ book: book._id, status: "issued" }).session(session)) {
            throw new ApiError(409, "Book is currently issued");
        }
        if (await Request.exists({ book: book._id, status: "pending" }).session(session)) {
            throw new ApiError(409, "Book has pending requests");
        }
        await reconcileBook(book, session);
        book.archived = true;
        await book.save({ session });
    });
    return res.status(200).json(new ApiResponse(200, {}, "Book removed successfully"));
});

const updateBook = asyncHandler(async (req, res) => {
    const { bookId } = req.params;
    if (!mongoose.isObjectIdOrHexString(bookId)) throw new ApiError(400, "Invalid book id");
    const data = validateBook(req.body, true);
    const updatedBook = await transaction(async session => {
        const book = await lockBook(bookId, session);
        const { totalCopies, ...metadata } = data;
        book.set(metadata);
        const total = totalCopies === undefined ? book.totalCopies : totalCopies;
        return reconcileBook(book, session, total);
    });
    return res.status(200).json(new ApiResponse(200, updatedBook, "Book updated successfully"));
});

const getAllBooks = asyncHandler(
    async(req,res) =>{
        const books = await Book.find({ archived: { $ne: true } })

        return res.status(200).json(
            new ApiResponse(200, books, "Books loaded successsfully")
        )
    }
)


const getUserBooks = asyncHandler(
    async(req,res) =>{
        const userId = req.user._id
        const borrowRecord = await BorrowRecord.find({ 
            user : userId,
            status : "issued"
        } ).populate("book")
        const books = []

        for(let i=0; i<borrowRecord.length; i++){
            books.push(borrowRecord[i].book)
        }

        return res.status(200).json(
            new ApiResponse(200 , books, "User Book fetched successfully")
        )
    }
)


const getOverdueBooks = asyncHandler(async (req, res) => {
    const now = new Date();
    const records = await BorrowRecord.find({ status: "issued", dueDate: { $lt: now } }).populate("book");
    return res.status(200).json(new ApiResponse(200, withLiveFines(records, now), "Overdue books fetched successfully"));
});

const getDueSoonBooks = asyncHandler(async (req, res) => {
    const now = new Date();
    const records = await BorrowRecord.find({ status: "issued", dueDate: dueSoonRange(now) }).populate("book");
    return res.status(200).json(new ApiResponse(200, withLiveFines(records, now), "Due soon books fetched successfully"));
});

export {
    addBook,
    removeBook,
    updateBook,
    getAllBooks,
    getUserBooks,
    getDueSoonBooks,
    getOverdueBooks
}