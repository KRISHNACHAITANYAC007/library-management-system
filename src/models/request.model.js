import mongoose,{ Schema } from "mongoose";

const requestSchema = new Schema({
    user: {
        type : mongoose.Schema.ObjectId,
        ref:"User",
        required: true
    },
    book: {
        type: mongoose.Schema.ObjectId,
        ref:"Book",
        required: true
    },
    type: {
        type: String,
        enum: ["issue", "return"],
        required: true
    },
    status : {
        type: String,
        enum:["pending","approved","rejected","cancelled"],
        default: "pending"

    },
    loan: {type:Schema.Types.ObjectId,ref:"BorrowRecord"},
    bookTitle: {type:String, maxlength:300},
    decidedAt: {type:Date},
    decidedBy: {type:Schema.Types.ObjectId, ref:"User"},
    decidedByName: {type:String, maxlength:120},
    decidedByRole: {type:String, enum:["student","faculty","librarian","admin"]}
},{timestamps : true})

requestSchema.index({ user: 1, book: 1, type: 1 }, { unique: true, partialFilterExpression: { status: "pending" }, name: "unique_pending_request" });

requestSchema.index({user:1,createdAt:-1});
requestSchema.index({status:1,createdAt:-1});
requestSchema.index({decidedBy:1});

export const Request = mongoose.model("Request", requestSchema)