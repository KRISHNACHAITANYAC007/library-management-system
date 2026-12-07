import mongoose from "mongoose";
import { Book } from "../models/book.model.js";
import { BorrowRecord } from "../models/borrowRecord.model.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { calculateFine } from "./fine.service.js";

export async function transaction(work) {
    try {
        return await mongoose.connection.transaction(work, {
            readConcern: { level: "snapshot" },
            writeConcern: { w: "majority" }
        });
    } catch (error) {
        if (error.code === 11000) throw new ApiError(409, "Duplicate record");
        throw error;
    }
}

// Write locks serialize changes to the same catalog item and protect references
// against concurrent archiving, issue, return and quantity edits.
export async function lockBook(bookId, session) {
    const book = await Book.findOneAndUpdate(
        { _id: bookId, archived: { $ne: true } },
        { $inc: { circulationVersion: 1 } },
        { session, new: true }
    );
    if (!book) throw new ApiError(404, "Book not found");
    return book;
}

export async function lockUser(userId, session, {active=false, sessionId} = {}) {
    const user = await User.findOneAndUpdate(
        { _id: userId },
        { $inc: { circulationVersion: 1 } },
        { session, new: true }
    ).select("_id role isActive sessionId");
    if (!user) throw new ApiError(404, "User not found");
    if (active && user.isActive === false) throw new ApiError(403, "Account is inactive");
    if (sessionId !== undefined && user.sessionId !== sessionId) throw new ApiError(401, "Invalid session");
    return user;
}

export async function reconcileBook(book, session, total = book.totalCopies) {
    if (!Number.isSafeInteger(total) || total < 0) throw new ApiError(400, "Copies must be a nonnegative integer");
    const issued = await BorrowRecord.countDocuments({ book: book._id, status: "issued" }).session(session);
    if (issued > total) throw new ApiError(409, "Total copies cannot be less than active loans");
    book.totalCopies = total;
    book.availableCopies = total - issued;
    await book.save({ session });
    return book;
}

export async function issueLoan({ bookId, userId, dueDate, sessionId, actor, source, memberOnly=false }, session) {
    const book = await lockBook(bookId, session);
    const member = await lockUser(userId, session, {active:true,sessionId});
    if(memberOnly && !["student","faculty"].includes(member.role)) throw new ApiError(403,"Select a student or faculty member");
    if (await BorrowRecord.exists({ user: userId, book: bookId, status: "issued" }).session(session)) {
        throw new ApiError(409, "User already has this book issued");
    }
    await reconcileBook(book, session);
    if (book.availableCopies < 1) throw new ApiError(400, "Book not available");
    const attribution=actor?{issuedBy:actor._id,issuedByName:actor.fullName,issueSource:source}:{};
    const [record] = await BorrowRecord.create([{ user: userId, book: bookId, dueDate, ...attribution }], { session });
    await reconcileBook(book, session);
    return { book, record };
}

export async function returnLoan(filter, session, {actor,source,memberOnly=false}={}) {
    const initial = await BorrowRecord.findOne({ ...filter, status: "issued" }).session(session);
    if (!initial) throw new ApiError(404, "Active borrow record not found");
    const book = await lockBook(initial.book, session);
    const member=await lockUser(initial.user, session, {active:memberOnly});
    if(memberOnly && !["student","faculty"].includes(member.role)) throw new ApiError(403,"Select a student or faculty member");
    const returned = new Date();
    const fine = calculateFine(initial.dueDate, returned);
    const attribution=actor?{returnedBy:actor._id,returnedByName:actor.fullName,returnSource:source}:{};
    const record = await BorrowRecord.findOneAndUpdate(
        { _id: initial._id, status: "issued" },
        { $set: { status: "returned", returnDate: returned, fine, ...attribution } },
        { session, new: true, runValidators: true }
    );
    if (!record) throw new ApiError(409, "Loan already returned");
    await reconcileBook(book, session);
    return record;
}
