import mongoose, {Schema} from "mongoose";

const bookSchema = new Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
            index: true
        },
        author: {
            type: String,
            required: true,
            trim: true,
        },
        edition: {
            type: Number
        },
        branch:{
            type: String,
            enum : ["CSE", "CE", "IT", "ME", "EE", "ECE","Other"],
            default : "Other"
        },
        isbn_no:{
            type: String,
            required: true,
            unique: true,
            trim: true,
            index:true
        },
        publish_year:{
            type: Number,
        },
        totalCopies: {
            type: Number,
            required: true,
            min: 0,
            validate: { validator: Number.isSafeInteger, message: 'Copies must be an integer' }
        },
        availableCopies: {
            type: Number,
            required: true,
            min: 0,
            validate: { validator: Number.isSafeInteger, message: 'Copies must be an integer' }
        },
        archived: { type: Boolean, default: false, index: true },
        circulationVersion: { type: Number, default: 0 },
        coverImage: {
            type: String,
            default: ""
        }
        
    }
)


bookSchema.index({title:1,_id:1});
bookSchema.index({branch:1,title:1,_id:1});
bookSchema.index({author:1,_id:1});
bookSchema.index({publish_year:-1,_id:-1});
bookSchema.index({availableCopies:-1,_id:-1});
export const Book = mongoose.model("Book", bookSchema)