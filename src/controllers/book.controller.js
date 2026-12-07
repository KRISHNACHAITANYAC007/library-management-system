import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { Book } from "../models/book.model.js";
import { BorrowRecord } from "../models/borrowRecord.model.js";
import mongoose from "mongoose";
import { Request } from "../models/request.model.js";
import { transaction, lockBook, reconcileBook } from "../services/circulation.service.js";

const addBook = asyncHandler(
    async(req,res) =>{
        const {title, author, isbn_no, edition, branch, publish_year, totalCopies} = req.body

        if (
            !title?.trim() ||
            !author?.trim() ||
            !isbn_no?.trim() ||
            !branch?.trim() ||
            !publish_year ||
            totalCopies === undefined ||
            totalCopies === null
        ) {
            throw new ApiError(400, "All required fields must be provided")
        }

        const quantity = typeof totalCopies === "string" && totalCopies.trim() ? Number(totalCopies) : totalCopies;
        if (!Number.isSafeInteger(quantity) || quantity < 0) throw new ApiError(400, "Copies must be a nonnegative integer");
        const existedBook = await Book.findOne({ isbn_no })

        if(existedBook) throw new ApiError(409,"Given Book Already Exists");

        const book = await Book.create({
            title,
            author,
            isbn_no,
            publish_year,
            edition,
            branch,
            totalCopies: quantity,
            availableCopies: quantity
        })

        


        return res.status(201).json(
            new ApiResponse(201, book, "Book Added  successfully")
        )

    }
)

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
    const allowed = new Set(["title", "author", "isbn_no", "edition", "branch", "publish_year", "totalCopies", "coverImage"]);
    if (!req.body || Object.keys(req.body).some(key => !allowed.has(key))) throw new ApiError(400, "Unsupported book update field");
    const updatedBook = await transaction(async session => {
        const book = await lockBook(bookId, session);
        const { totalCopies, ...metadata } = req.body;
        book.set(metadata);
        const total = totalCopies === undefined ? book.totalCopies :
            (typeof totalCopies === "string" && totalCopies.trim() ? Number(totalCopies) : totalCopies);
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


const getOverdueBooks = asyncHandler(async (req,res)=>{

    const today = new Date()
    today.setHours(0,0,0,0)

    const records = await BorrowRecord.find({
        status: "issued",
        dueDate: { $lt: today }
    }).populate("book")

    for(let i=0;i<records.length;i++){

        const dueDate = new Date(records[i].dueDate)
        dueDate.setHours(0,0,0,0)

        const daysLate = Math.floor(
            (today - dueDate) / (1000 * 60 * 60 * 24)
        )

        const fine = daysLate * 3

        records[i].fine = fine

        await records[i].save()
    }

    return res.status(200).json(
        new ApiResponse(200, records, "Overdue books fetched successfully")
    )

})


const getDueSoonBooks = asyncHandler(async (req,res)=>{

    const today = new Date()

    const threeDaysLater = new Date()
    threeDaysLater.setDate(today.getDate() + 3)

    const records = await BorrowRecord.find({
        status: "issued",
        dueDate: {
            $gte: today,
            $lte: threeDaysLater
        }
    }).populate("book")

    return res.status(200).json(
        new ApiResponse(200, records, "Due soon books fetched successfully")
    )

})

export {
    addBook,
    removeBook,
    updateBook,
    getAllBooks,
    getUserBooks,
    getDueSoonBooks,
    getOverdueBooks
}