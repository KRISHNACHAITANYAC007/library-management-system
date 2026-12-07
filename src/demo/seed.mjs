import mongoose from "mongoose";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {Book} from "../models/book.model.js";
import {User} from "../models/user.model.js";
import {BorrowRecord} from "../models/borrowRecord.model.js";
import {Request} from "../models/request.model.js";
import {Notification} from "../models/notification.model.js";
import {DAY_MS,calculateFine} from "../services/fine.service.js";

const roles=["student","faculty","librarian","admin"];
const allowed=new Set([
    "mongodb://127.0.0.1:27017/library_demo?replicaSet=rs0",
    "mongodb://mongo:27017/library_demo?replicaSet=rs0"
]);
const confirmation="SEED_DISPOSABLE_LIBRARY_DEMO";
const manifestName="demo_seed_manifest";
const manifestId="campus-library-demo-v1";
const models=[User,Book,BorrowRecord,Request,Notification];

export function validateTarget(env){
    if(!["development","test"].includes(env.NODE_ENV)||env.DEMO_CONFIRM!==confirmation||
        !allowed.has(env.MONGODB_URI)||env.MONGODB_URI_FILE!==undefined||
        !env.DEMO_PASSWORD_FILE)throw new Error("Demo seed configuration refused");
    return env.MONGODB_URI;
}
export function validatePasswords(value){
    if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).length!==4||
        roles.some(role=>!Object.hasOwn(value,role)||typeof value[role]!=="string"||
            Buffer.byteLength(value[role])<16||Buffer.byteLength(value[role])>72||
            /[\x00-\x1f\x7f]/.test(value[role])||value[role].trim()!==value[role])||
        new Set(roles.map(role=>value[role])).size!==4)throw new Error("Four distinct demo passwords required");
    return value;
}
async function passwordsFromFile(path){
    const {open}=await import("node:fs/promises");
    const file=await open(path,"r");
    try{
        const stat=await file.stat();
        if(!stat.isFile()||stat.size>4096||stat.size===0)throw new Error("Invalid demo password file");
        return validatePasswords(JSON.parse(await file.readFile("utf8")));
    }finally{await file.close();}
}
const titles=[
    ["Introduction to Algorithms","Thomas H. Cormen et al.","CSE",4,2022],
    ["Database System Concepts","Abraham Silberschatz et al.","CSE",7,2019],
    ["Computer Networking: A Top-Down Approach","James F. Kurose and Keith W. Ross","IT",8,2021],
    ["Operating System Concepts","Abraham Silberschatz et al.","CSE",10,2018],
    ["Digital Design","M. Morris Mano and Michael Ciletti","ECE",6,2017],
    ["Engineering Mechanics: Statics","R. C. Hibbeler","ME",14,2016],
    ["Electrical Machinery","P. S. Bimbhra","EE",7,2021],
    ["Structural Analysis","R. C. Hibbeler","CE",10,2018],
    ["Artificial Intelligence: A Modern Approach","Stuart Russell and Peter Norvig","CSE",4,2020],
    ["Linear Algebra and Its Applications","David C. Lay et al.","Other",6,2021],
    ["Introduction to Probability","Joseph K. Blitzstein and Jessica Hwang","Other",2,2019],
    ["Computer Organization and Design","David Patterson and John Hennessy","IT",5,2013]
];

export async function seedDemo(env=process.env){
    const uri=validateTarget(env);
    const passwords=await passwordsFromFile(env.DEMO_PASSWORD_FILE);
    if(mongoose.connection.readyState!==0)throw new Error("Demo seed needs an isolated connection");
    try{
        await mongoose.connect(uri,{serverSelectionTimeoutMS:5000});
        const db=mongoose.connection.db;
        if(db.databaseName!=="library_demo")throw new Error("Wrong database");
        const hello=await db.admin().command({hello:1});
        if(hello.setName!=="rs0"||!hello.isWritablePrimary||hello.hosts?.length!==1)throw new Error("Dedicated single-member replica required");
        const permitted=new Set([...models.map(m=>m.collection.name),manifestName]);
        const collections=await db.listCollections({}, {nameOnly:true}).toArray();
        if(collections.some(c=>!permitted.has(c.name)))throw new Error("Unexpected demo database collection");
        const manifest=db.collection(manifestName);
        const previous=await manifest.findOne({_id:manifestId});
        if(previous){
            if(previous.version!==1)throw new Error("Unknown demo manifest version");
            // Deliberately preserve modifications, credentials and sessions from prior use.
            return {status:"already_seeded"};
        }
        for(const c of collections)if(await db.collection(c.name).findOne({}))throw new Error("Nonempty unmarked demo database");
        await Promise.all(models.map(model=>model.init()));
        const now=new Date();
        const date=d=>new Date(+now+d*DAY_MS);
        return await mongoose.connection.transaction(async session=>{
            // The unique marker serializes concurrent seeders; all fixture writes commit together.
            await manifest.insertOne({_id:manifestId,version:1,createdAt:now},{session});
            for(const model of models)if(await model.exists({}).session(session))throw new Error("Demo database no longer empty");
            const users={};
            for(const role of roles){
                const [user]=await User.create([{username:"demo-"+role,email:role+"@library-demo.invalid",fullName:"Demo "+role[0].toUpperCase()+role.slice(1),role,password:passwords[role]}],{session});
                users[role]=user;
            }
            const books=await Book.insertMany(titles.map(([title,author,branch,edition,publish_year],i)=>({
                title,author,branch,edition,publish_year,isbn_no:"DEMO-"+String(i+1).padStart(3,"0"),
                totalCopies:i===0?1:3,availableCopies:i===0?0:[1,2].includes(i)?2:3
            })),{session});
            const staff=users.librarian;
            const attribution={issuedBy:staff._id,issuedByName:staff.fullName,issueSource:"request"};
            const loan=async(role,i,issued,due,extra={})=>{
                const [record]=await BorrowRecord.create([{user:users[role]._id,book:books[i]._id,
                    issueDate:date(issued),dueDate:date(due),...attribution,...extra}],{session});
                return record;
            };
            const overdue=await loan("student",0,-13,-3);
            const renewable=await loan("student",1,-8,2);
            const renewed=await loan("faculty",2,-13,7,{renewalCount:1});
            const returned=async(role,i,issued,due,returned,paid)=>{
                const fine=calculateFine(date(due),date(returned));
                return loan(role,i,issued,due,{status:"returned",returnDate:date(returned),fine,
                    returnedBy:staff._id,returnedByName:staff.fullName,returnSource:"request",
                    ...(paid?{payment:{receiptId:"PAY-DEMO-001",amount:fine,currency:"INR",method:"cash",paidAt:date(returned+1),recordedBy:staff._id,recordedByName:staff.fullName,memberName:users[role].fullName,bookTitle:books[i].title}}:{})});
            };
            const unpaid=await returned("student",3,-25,-15,-12,false);
            const paid=await returned("student",4,-30,-20,-18,true);
            const decisions={decidedBy:staff._id,decidedByName:staff.fullName,decidedByRole:"librarian"};
            const request=async(role,i,type,status,created,extra={})=>{
                await Request.create([{user:users[role]._id,book:books[i]._id,bookTitle:books[i].title,type,status,
                    createdAt:date(created),updatedAt:date(created),...(status!=="pending"?{...decisions,decidedAt:date(created)}:{}),...extra}],{session});
            };
            for(const [role,i,r,issued] of [["student",0,overdue,-13],["student",1,renewable,-8],["faculty",2,renewed,-13],["student",3,unpaid,-25],["student",4,paid,-30]]){
                await request(role,i,"issue","approved",issued,{loan:r._id});
            }
            await request("faculty",2,"renew","approved",-5,{loan:renewed._id,previousDueDate:date(-3),renewedDueDate:date(7)});
            await request("student",3,"return","approved",-12,{loan:unpaid._id});
            await request("student",4,"return","approved",-18,{loan:paid._id});
            await request("student",1,"renew","pending",0,{loan:renewable._id,previousDueDate:date(2)});
            await request("student",0,"return","pending",0);
            await request("faculty",5,"issue","pending",0);
            await request("faculty",6,"issue","rejected",-2);
            await request("faculty",7,"issue","cancelled",-1,{decidedBy:users.faculty._id,decidedByName:users.faculty.fullName,decidedByRole:"faculty"});
            await Notification.create([
                {user:users.student._id,message:"Demo: your book is overdue. A return request is pending."},
                {user:users.student._id,message:"Demo: your renewal request is pending."},
                {user:users.student._id,message:"Demo: a finalized cash payment receipt is available."},
                {user:users.faculty._id,message:"Demo: your renewal was approved."},
                {user:staff._id,message:"Demo: three pending circulation requests."}
            ],{session,ordered:true});
            return {status:"seeded",users:4,books:12,loans:5,requests:13,notifications:5};
        });
    }finally{await mongoose.disconnect();}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
    try{console.log(JSON.stringify(await seedDemo()));}
    catch{console.error("Demo seed refused or failed; no automatic reset. Check isolated configuration and database state.");process.exitCode=1;}
}
