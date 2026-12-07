import mongoose from "mongoose";
import dotenv from "dotenv";
import { Book } from "../models/book.model.js";
import { User } from "../models/user.model.js";
import { Request } from "../models/request.model.js";
import { BorrowRecord } from "../models/borrowRecord.model.js";
import { Notification } from "../models/notification.model.js";

dotenv.config()

const connectDB = async ()=>{
    try{
        const connectionInstance = await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 })
        const hello = await mongoose.connection.db.admin().command({ hello: 1 });
        if (!hello.setName && hello.msg !== "isdbgrid") throw new Error("MongoDB replica set or sharded cluster required for atomic circulation");
        await Promise.all([Book, User, Request, BorrowRecord, Notification].map(model => model.init()));
        console.log(`Mongo DB Connected Succefully || Db Host : ${connectionInstance.connection.host}`)

    }catch(error){
        console.error("MongoDB connection failed:", error.name)
        process.exit(1);
    }
}

export default connectDB