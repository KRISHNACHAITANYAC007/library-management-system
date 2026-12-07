import {test} from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {once} from "node:events";
import {randomBytes} from "node:crypto";
import express from "express";
import jwt from "jsonwebtoken";
import {User} from "../src/models/user.model.js";
import {verifyJWT} from "../src/middlewares/auth.middleware.js";
import {refreshToken} from "../src/controllers/user.controller.js";
import {errorHandler} from "../src/middlewares/error.middleware.js";

test("release tracked-tree hygiene and local-only configuration boundaries",()=>{
    const paths=execFileSync("git",["ls-files","-z"],{encoding:"utf8"}).split("\0").filter(Boolean);
    assert.equal(paths.filter(p=>/^public\/pages\/.+\.html$/.test(p)).length,34);
    for(const p of paths){
        assert.ok(!/(^|\/)(node_modules|\.secrets)(\/|$)/.test(p),"generated/dependency/secret directory tracked");
        assert.ok(!/(^|\/)\.env(?:\.|$)/.test(p)||p===".env.example","private environment file tracked");
        assert.ok(!/\.(pem|key|p12|pfx|archive|log)$/i.test(p),"private artifact tracked");
    }
    // Targeted current source scan, not full history or arbitrary secret detection.
    for(const p of paths.filter(p=>/^(src|public\/assets\/js|docker|scripts)\/.*\.(js|mjs|sh)$/.test(p))){
        const s=readFileSync(p,"utf8");
        assert.ok(!/mongodb(?:\+srv)?:\/\/[^\s"'<>/]+:[^\s"'<>/]+@/i.test(s),"credential-bearing MongoDB URI in runtime source");
        assert.ok(!/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(s),"private key in runtime source");
    }
    assert.ok(readFileSync("compose.yaml","utf8").includes("127.0.0.1:\${LIBRARY_PORT:-8000}:8000"));
    assert.ok(readFileSync("compose.demo.yaml","utf8").includes("library_demo?replicaSet=rs0"));
    assert.ok(readFileSync("Dockerfile","utf8").includes("USER node"));
});

test("access and refresh failures never expose database exception details",{timeout:15000},async t=>{
    const key=randomBytes(32).toString("hex"),refreshKey=randomBytes(32).toString("hex");
    const oldAccess=process.env.ACCESS_TOKEN_SECRET,oldRefresh=process.env.REFRESH_TOKEN_SECRET;
    process.env.ACCESS_TOKEN_SECRET=key;process.env.REFRESH_TOKEN_SECRET=refreshKey;
    const original=User.findById;
    t.after(()=>{User.findById=original;if(oldAccess===undefined)delete process.env.ACCESS_TOKEN_SECRET;else process.env.ACCESS_TOKEN_SECRET=oldAccess;if(oldRefresh===undefined)delete process.env.REFRESH_TOKEN_SECRET;else process.env.REFRESH_TOKEN_SECRET=oldRefresh;});
    const fail=async()=>{throw new Error("PRIVATE_DB_EXCEPTION_MARKER");};
    User.findById=()=>({select:fail,then:(resolve,reject)=>fail().then(resolve,reject)});
    const app=express();app.use(express.json());
    app.get("/api/users/me",verifyJWT,(req,res)=>res.json({success:true}));
    app.post("/api/users/refresh-token",refreshToken);
    app.use(errorHandler);
    const server=app.listen(0,"127.0.0.1");await once(server,"listening");
    t.after(()=>new Promise(resolve=>server.close(resolve)));
    const base="http://127.0.0.1:"+server.address().port;
    const claims={_id:"000000000000000000000001",sid:"fixture"};
    for(const [path,method,token] of [
        ["/api/users/me","GET",jwt.sign(claims,key)],
        ["/api/users/refresh-token","POST",jwt.sign(claims,refreshKey)]
    ]){
        const call=(value)=>fetch(base+path,{method,headers:{"Content-Type":"application/json",Authorization:"Bearer "+value,Connection:"close"},...(method==="POST"?{body:JSON.stringify({refreshToken:value})}:{})});
        const failed=await call(token);assert.equal(failed.status,500);
        const payload=await failed.json();assert.equal(payload.message,"Internal server error");assert.ok(!JSON.stringify(payload).includes("PRIVATE_DB_EXCEPTION_MARKER"));
        const invalid=await call("not-a-token");assert.equal(invalid.status,401);await invalid.json();
        const badId=await call(jwt.sign({_id:"not-an-object-id",sid:"fixture"},method==="GET"?key:refreshKey));assert.equal(badId.status,401);await badId.json();
    }
});
