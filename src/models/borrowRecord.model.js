import mongoose, {Schema} from "mongoose";

const borrowRecordSchema = new Schema(
    {
        user: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },
        book: {
            type: Schema.Types.ObjectId,
            ref: "Book",
            required: true,
            index: true
        },
        issuedBy: {type:Schema.Types.ObjectId, ref:"User"},
        issuedByName: {type:String,maxlength:120},
        issueSource: {type:String,enum:["request","counter","legacy"]},
        returnedBy: {type:Schema.Types.ObjectId, ref:"User"},
        returnedByName: {type:String,maxlength:120},
        returnSource: {type:String,enum:["request","counter","legacy"]},
        renewalCount: {type:Number,default:0,min:0,max:1},
        issueDate: {
            type: Date,
            default: Date.now
        },
        dueDate: {
            type: Date,
            required: true
        },
        returnDate: {
            type: Date,
            default: null
        },
        status: {
            type: String,
            enum: ["issued", "returned"],
            default: "issued"
        },
        fine: {
            type: Number,
            default: 0,
            min: 0
        }

    },
    {timestamps : true}
)

borrowRecordSchema.index({ user: 1, book: 1 }, { unique: true, partialFilterExpression: { status: "issued" }, name: "unique_active_loan" });

borrowRecordSchema.index({issuedBy:1});
borrowRecordSchema.index({returnedBy:1});

export const BorrowRecord = mongoose.model("BorrowRecord", borrowRecordSchema)