import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomBytes} from "node:crypto";
import {execFileSync,spawn} from "node:child_process";
import {once} from "node:events";
import assert from "node:assert/strict";
export const demoUri="mongodb://127.0.0.1:27017/library_demo?replicaSet=rs0";
export async function demoFixture(t){
    assert.equal(process.env.MONGODB_URI,"mongodb://127.0.0.1:27017/library_ci?replicaSet=rs0");
    const dir=await mkdtemp(join(tmpdir(),"library-demo-ci-"));
    t.after(()=>rm(dir,{recursive:true,force:true}));
    const passwords=Object.fromEntries(["student","faculty","librarian","admin"].map(role=>[role,randomBytes(24).toString("hex")]));
    const file=join(dir,"passwords.json");
    await writeFile(file,JSON.stringify(passwords),{mode:0o600});
    const env={...process.env,NODE_ENV:"test",MONGODB_URI:demoUri,DEMO_CONFIRM:"SEED_DISPOSABLE_LIBRARY_DEMO",DEMO_PASSWORD_FILE:file};
    const seed=(changes={})=>execFileSync(process.execPath,["src/demo/seed.mjs"],{env:{...env,...changes},encoding:"utf8",timeout:30000,stdio:["ignore","pipe","pipe"]}).trim();
    return {passwords,file,env,seed};
}
export async function startDemo(t,env){
    const server=spawn(process.execPath,["src/index.js"],{env:{...env,PORT:"8002",PUBLIC_ORIGIN:"http://localhost:8002",PASSWORD_RECOVERY_ENABLED:"0"},stdio:"inherit"});
    const exited=once(server,"exit");
    t.after(async()=>{if(server.exitCode===null){server.kill("SIGTERM");await exited;}});
    const base="http://localhost:8002";
    for(let i=0;i<80;i++){
        try{if((await fetch(base+"/health/ready",{signal:AbortSignal.timeout(2000)})).ok)return base;}catch{}
        await new Promise(r=>setTimeout(r,250));
    }
    assert.fail("Demo server unavailable");
}
export async function loginDemo(base,role,password){
    const r=await fetch(base+"/api/users/login",{method:"POST",headers:{"Content-Type":"application/json",Connection:"close"},body:JSON.stringify({email:role+"@library-demo.invalid",password})});
    assert.equal(r.status,200,"Demo "+role+" login");
    return (await r.json()).data.accessToken;
}
export async function demoApi(base,path,token,status=200,method="GET",body){
    const r=await fetch(base+"/api"+path,{method,headers:{"Content-Type":"application/json",Connection:"close",Authorization:"Bearer "+token},...(body?{body:JSON.stringify(body)}:{})});
    assert.equal(r.status,status,path);
    return (await r.json()).data;
}
