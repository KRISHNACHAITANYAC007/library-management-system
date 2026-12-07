import {test} from "node:test";
import assert from "node:assert/strict";
import {validateRuntime,cookieOptions,allowedOrigins,enforceBrowserOrigin} from "../src/config/runtime.js";
import {randomBytes} from "node:crypto";
const env={NODE_ENV:"production",PUBLIC_ORIGIN:"https://library.example",MONGODB_URI:"mongodb://localhost/library?replicaSet=rs0",ACCESS_TOKEN_SECRET:randomBytes(32).toString("hex"),REFRESH_TOKEN_SECRET:randomBytes(32).toString("hex"),ACCESS_TOKEN_EXPIRY:"15m",REFRESH_TOKEN_EXPIRY:"7d"};
test("production configuration accepts explicit same-origin HTTPS and separate secrets",()=>{
    assert.deepEqual(validateRuntime(env),{production:true,port:8000});
    assert.deepEqual(cookieOptions(env),{httpOnly:true,sameSite:"lax",secure:true,path:"/"});
    assert.deepEqual(allowedOrigins(env),["https://library.example"]);
});
test("production configuration rejects unsafe or missing values",()=>{
    for(const change of [{PUBLIC_ORIGIN:"http://library.example"},{PUBLIC_ORIGIN:"https://library.example/path"},{ACCESS_TOKEN_SECRET:"short"},{REFRESH_TOKEN_SECRET:env.ACCESS_TOKEN_SECRET},{ACCESS_TOKEN_EXPIRY:"15"},{MONGODB_URI:""},{PORT:"-1"},{TRUST_PROXY:"true"},{CORS_ORIGIN:"https://other.example"}]){
        assert.throws(()=>validateRuntime({...env,...change}));
    }
});
test("development cookies support local HTTP",()=>assert.equal(cookieOptions({NODE_ENV:"development"}).secure,false));
test("origin guard rejects foreign browser writes",()=>{
    let result;
    enforceBrowserOrigin({method:"POST",get:k=>k==="Origin"?"https://untrusted.example":undefined},null,e=>{result=e});
    assert.equal(result.statusCode,403);
});

test("password recovery requires authenticated TLS and a trusted origin when enabled",()=>{
    const smtp={PASSWORD_RECOVERY_ENABLED:"1",SMTP_HOST:"smtp.example.com",SMTP_PORT:"587",SMTP_FROM:"library@example.com",SMTP_USER:"fixture",SMTP_PASSWORD:"test-only"};
    assert.deepEqual(validateRuntime({...env,...smtp}),{production:true,port:8000});
    for(const change of [{SMTP_PASSWORD:""},{SMTP_PORT:"invalid"},{SMTP_ALLOW_INSECURE_LOCAL:"1",SMTP_HOST:"127.0.0.1"},{PUBLIC_ORIGIN:"https://library.example/reset"},{SMTP_SECURE:"false"}])assert.throws(()=>validateRuntime({...env,...smtp,...change}));
});
