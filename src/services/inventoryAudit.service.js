import { Book } from "../models/book.model.js";
import { BorrowRecord } from "../models/borrowRecord.model.js";
import { Request } from "../models/request.model.js";
import { User } from "../models/user.model.js";
import { Notification } from "../models/notification.model.js";

// Read-only audit. Run with writers stopped for a consistent migration snapshot.
export async function auditInventory() {
    const issues = [];
    for await (const book of Book.find().select("totalCopies availableCopies archived").lean().cursor()) {
        const active = await BorrowRecord.countDocuments({ book: book._id, status: "issued" });
        if (!Number.isSafeInteger(book.totalCopies) || book.totalCopies < active || book.totalCopies < 0 ||
            book.availableCopies !== book.totalCopies - active || (book.archived && active > 0)) {
            issues.push({ kind: "inventory", book: String(book._id), total: book.totalCopies,
                available: book.availableCopies, active, archived: !!book.archived });
        }
    }
    for (const [model, filter, key] of [
        [BorrowRecord, { status: "issued" }, { user: "$user", book: "$book" }],
        [Request, { status: "pending" }, { user: "$user", book: "$book", type: "$type" }]
    ]) {
        for await (const row of model.aggregate([
            { $match: filter }, { $group: { _id: key, count: { $sum: 1 } } }, { $match: { count: { $gt: 1 } } }
        ]).cursor({ batchSize: 100 })) issues.push({ kind: "duplicate", collection: model.collection.name, key: row._id, count: row.count });
    }
    for (const model of [BorrowRecord, Request, Notification]) {
        for await (const row of model.find().select("user book").lean().cursor()) {
            if (!row.user || !(await User.exists({ _id: row.user }))) {
                issues.push({ kind: "missing-user", collection: model.collection.name, id: String(row._id) });
            }
            if (model !== Notification && (!row.book || !(await Book.exists({ _id: row.book })))) {
                issues.push({ kind: "missing-book", collection: model.collection.name, id: String(row._id) });
            }
        }
    }
    return issues;
}
