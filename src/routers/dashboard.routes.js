import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { verifyStaff } from "../middlewares/staff.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { User } from "../models/user.model.js";
import { Book } from "../models/book.model.js";
import { BorrowRecord } from "../models/borrowRecord.model.js";
import { Request } from "../models/request.model.js";
import { withLiveFines } from "../services/fine.service.js";

const router = Router();
router.get("/stats", verifyJWT, verifyStaff, asyncHandler(async (req, res) => {
    const now = new Date();
    const [totalUsers, totalLibrarians, totalBooks, loans, pendingRequests, recent] = await Promise.all([
        User.countDocuments(), User.countDocuments({ role: "librarian" }),
        Book.countDocuments({ archived: { $ne: true } }),
        BorrowRecord.find({ status: "issued" }),
        Request.countDocuments({ status: "pending" }),
        BorrowRecord.find().sort({ updatedAt: -1 }).limit(10).populate("user", "fullName role").populate("book", "title")
    ]);
    const overdue = loans.filter(loan => loan.dueDate < now);
    const activity = recent.map(loan => ({
        date: loan.status === "returned" ? loan.returnDate : loan.issueDate,
        activity: loan.status === "returned" ? "Book returned" : "Book issued",
        user: loan.user?.fullName || "Unknown user",
        role: loan.user?.role || "Unknown",
        status: loan.status,
        book: loan.book?.title || "Unknown book"
    }));
    res.json(new ApiResponse(200, { totalUsers, totalLibrarians, totalBooks,
        issuedBooks: loans.length, overdueBooks: overdue.length,
        activeFines: withLiveFines(overdue, now).reduce((sum, loan) => sum + loan.fine, 0),
        pendingRequests, activity
    }, "Dashboard statistics"));
}));
export default router;
