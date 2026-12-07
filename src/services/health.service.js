import mongoose from "mongoose";
import {writeLog} from "../utils/logger.js";
let draining=false,lastReady;
export function beginDrain(){draining=true;}
export function live(req,res){res.set("Cache-Control","no-store").json({status:"ok"});}
export async function ready(req,res){
    let available=false;
    if(!draining&&mongoose.connection.readyState===1){
        try{
            const hello=await mongoose.connection.db.admin().command({hello:1},{timeoutMS:1500});
            available=!draining&&(hello.isWritablePrimary===true||hello.msg==="isdbgrid");
        }catch{}
    }
    if(lastReady!==available){
        lastReady=available;
        writeLog("health.readiness",{requestId:req.requestId,outcome:available?"ready":"unavailable",level:available?"info":"warn"});
    }
    res.set("Cache-Control","no-store").status(available?200:503).json({status:available?"ready":"unavailable"});
}
