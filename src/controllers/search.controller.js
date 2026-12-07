import mongoose from "mongoose";
import { Book } from "../models/book.model.js";
import { User } from "../models/user.model.js";
import { Request } from "../models/request.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { parsePage,findPage,pageResponse } from "../utils/pagination.js";
const bookSorts={title:{title:1,_id:1},titleDesc:{title:-1,_id:-1},author:{author:1,_id:1},year:{publish_year:-1,_id:-1},availability:{availableCopies:-1,_id:-1}};
const userSorts={name:{fullName:1,_id:1},nameDesc:{fullName:-1,_id:-1},newest:{createdAt:-1,_id:-1}};
const requestSorts={newest:{createdAt:-1,_id:-1},oldest:{createdAt:1,_id:1}};
export const searchBooks=asyncHandler(async(req,res)=>{
    const p=parsePage(req.query,{branch:["CSE","CE","IT","ME","EE","ECE","Other"],availability:["available","unavailable"]},bookSorts,"title");
    const filter={archived:{$ne:true}};
    if(req.query.branch)filter.branch=req.query.branch;
    if(req.query.availability)filter.availableCopies=req.query.availability==="available"?{$gt:0}:0;
    if(p.q){
        filter.$or=["title","author","isbn_no"].map(key=>({[key]:p.regex}));
        if(/^\d{1,4}$/.test(p.q))filter.$or.push({edition:Number(p.q)});
        if(/^[a-f0-9]{24}$/i.test(p.q))filter.$or.push({_id:new mongoose.Types.ObjectId(p.q)});
    }
    res.json(await findPage(Book,filter,p));
});
export const getBook=asyncHandler(async(req,res)=>{
    if(!mongoose.isObjectIdOrHexString(req.params.id))throw new ApiError(400,"Invalid book ID");
    const book=await Book.findOne({_id:req.params.id,archived:{$ne:true}});
    if(!book)throw new ApiError(404,"Book not found");
    res.json(new ApiResponse(200,book,"Book loaded"));
});
export const searchUsers=asyncHandler(async(req,res)=>{
    const p=parsePage(req.query,{role:["student","faculty","librarian"],status:["active","inactive"]},userSorts,"name");
    const filter={role:req.query.role||{$in:["student","faculty","librarian"]}};
    if(req.query.status)filter.isActive=req.query.status==="active"?{$ne:false}:false;
    if(p.q){
        filter.$or=["fullName","username","email"].map(key=>({[key]:p.regex}));
        if(/^[a-f0-9]{24}$/i.test(p.q))filter.$or.push({_id:new mongoose.Types.ObjectId(p.q)});
    }
    res.json(await findPage(User,filter,p,"_id fullName username email role isActive createdAt"));
});
export const searchRequests=asyncHandler(async(req,res)=>{
    const p=parsePage(req.query,{status:["pending","approved","rejected","cancelled"],type:["issue","return","renew"]},requestSorts,"newest");
    const filter={};if(req.query.status)filter.status=req.query.status;if(req.query.type)filter.type=req.query.type;
    const pipeline=[{$match:filter},{$sort:p.sort}];
    if(p.q){
        pipeline.push(
            {$lookup:{from:"users",localField:"user",foreignField:"_id",as:"matchedUser",pipeline:[{$project:{fullName:1,username:1}}]}},
            {$lookup:{from:"books",localField:"book",foreignField:"_id",as:"matchedBook",pipeline:[{$project:{title:1,isbn_no:1}}]}},
            {$match:{$or:["bookTitle","type","status","decidedByName","matchedUser.fullName","matchedUser.username","matchedBook.title","matchedBook.isbn_no"].map(key=>({[key]:p.regex}))}},
            {$unset:["matchedUser","matchedBook"]}
        );
    }
    pipeline.push({$facet:{data:[{$skip:p.skip},{$limit:p.limit}],count:[{$count:"total"}]}});
    const [result]=await Request.aggregate(pipeline).option({maxTimeMS:3000});
    const data=await Request.populate(result.data,[{path:"book",select:"title isbn_no"},{path:"user",select:"fullName email username role"}]);
    res.json(pageResponse(data,result.count[0]?.total||0,p));
});
