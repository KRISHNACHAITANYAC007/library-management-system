import {test} from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import {validateTarget,validatePasswords} from "../src/demo/seed.mjs";
import {demoUri,demoFixture,startDemo,loginDemo,demoApi} from "./helpers/demoFixture.mjs";

test("demo configuration refuses production, arbitrary targets and weak or shared credentials",()=>{
    const env={NODE_ENV:"test",MONGODB_URI:demoUri,DEMO_CONFIRM:"SEED_DISPOSABLE_LIBRARY_DEMO",DEMO_PASSWORD_FILE:"fixture.json"};
    assert.equal(validateTarget(env),demoUri);
    for(const changes of [{NODE_ENV:"production"},{NODE_ENV:undefined},{DEMO_CONFIRM:"yes"},{MONGODB_URI:process.env.MONGODB_URI},{MONGODB_URI:demoUri+"&authSource=admin"},{MONGODB_URI:"mongodb://remote:27017/library_demo?replicaSet=rs0"},{MONGODB_URI_FILE:"other"},{DEMO_PASSWORD_FILE:""}])
        assert.throws(()=>validateTarget({...env,...changes}));
    const passwords={student:"student-fixture-long-1",faculty:"faculty-fixture-long-2",librarian:"librarian-fixture-long-3",admin:"admin-fixture-long-4"};
    assert.equal(validatePasswords(passwords),passwords);
    for(const bad of [{...passwords,admin:passwords.student},{...passwords,admin:"weak"},{...passwords,admin:"x".repeat(73)},{...passwords,admin:"contains\nnewline-secret"},{...passwords,extra:"extra"},{student:passwords.student}])
        assert.throws(()=>validatePasswords(bad));
});

test("transactional demo seeding, isolation, idempotency, permissions and circulation",{timeout:120000},async t=>{
    const fixture=await demoFixture(t);
    const conn=await mongoose.createConnection(demoUri).asPromise();
    t.after(()=>conn.close());
    const db=conn.db;
    assert.equal(db.databaseName,"library_demo");
    assert.equal((await db.listCollections().toArray()).length,0,"test requires disposable empty demo database");
    await db.collection("unexpected_fixture").insertOne({sentinel:true});
    assert.throws(()=>fixture.seed());
    assert.equal(await db.collection("unexpected_fixture").countDocuments(),1);
    await db.collection("unexpected_fixture").drop();
    await db.collection("users").insertOne({sentinel:true});
    assert.throws(()=>fixture.seed());
    assert.equal(await db.collection("users").countDocuments(),1);
    await db.collection("users").drop();
    assert.throws(()=>fixture.seed({NODE_ENV:"production"}));
    assert.throws(()=>fixture.seed({MONGODB_URI:process.env.MONGODB_URI}));
    assert.deepEqual(JSON.parse(fixture.seed()),{status:"seeded",users:4,books:12,loans:5,requests:13,notifications:5});
    const users=await db.collection("users").find().toArray();
    assert.equal(users.length,4);
    assert.ok(users.every(u=>u.password.startsWith("$2")&&!Object.values(fixture.passwords).includes(u.password)));
    const before=await db.collection("users").findOne({role:"student"});
    const base=await startDemo(t,fixture.env);
    const student=await loginDemo(base,"student",fixture.passwords.student);
    const faculty=await loginDemo(base,"faculty",fixture.passwords.faculty);
    const staff=await loginDemo(base,"librarian",fixture.passwords.librarian);
    const admin=await loginDemo(base,"admin",fixture.passwords.admin);
    // Release role matrix: public, both members, librarian and administrator.
    const actors=[null,student,faculty,staff,admin];
    const rules=[
        ["/users/me",[1,2,3,4]],
        ["/books/search?limit=12",[1,2,3,4]],
        ["/borrow/my-records",[1,2,3,4]],
        ["/request/my",[1,2,3,4]],
        ["/notification/loadNotifications",[1,2,3,4]],
        ["/users/search",[4]],
        ["/users/all-users",[4]],
        ["/request/all",[3]],
        ["/request/search",[3]],
        ["/borrow/fines",[3]],
        ["/borrow/counter/members",[3]],
        ["/borrow/issued-records",[3]],
        ["/borrow/all-records",[3,4]],
        ["/dashboard/stats",[3,4]],
        ["/books/overdue-books",[3,4]]
    ];
    for(const [path,permitted] of rules){
        for(let i=0;i<actors.length;i++){
            const response=await fetch(base+"/api"+path,{headers:actors[i]?{Authorization:"Bearer "+actors[i]}:{}});
            assert.equal(response.status,permitted.includes(i)?200:i===0?401:403,path+" actor "+i);
            const body=await response.json();
            assert.equal(body.success,permitted.includes(i));
            const raw=JSON.stringify(body);
            assert.ok(!/"(?:password|refreshToken|sessionId|resetTokenHash)"\s*:/.test(raw),"credential field leaked");
        }
    }
    const invalidId="000000000000000000000000";
    const writes=[
        ["POST","/books/add-book",[3]],["PATCH","/books/update-book/"+invalidId,[3]],
        ["PATCH","/request/handle",[3]],["POST","/borrow/issue",[3]],
        ["POST","/borrow/counter/issue",[3]],["POST","/borrow/fines/"+invalidId+"/settle",[3]],
        ["POST","/users/add",[4]],["PATCH","/users/status/"+invalidId,[4]],
        ["DELETE","/users/remove/"+invalidId,[4]]
    ];
    for(const [method,path,permitted] of writes){
        for(let i=0;i<actors.length;i++){
            if(permitted.includes(i))continue; // never execute authorized destructive writes in matrix
            const response=await fetch(base+"/api"+path,{method,headers:{"Content-Type":"application/json",...(actors[i]?{Authorization:"Bearer "+actors[i]}:{})},body:"{}"});
            assert.equal(response.status,i===0?401:403,method+" "+path+" actor "+i);
            assert.equal((await response.json()).success,false);
        }
    }
    console.log("Release authorization matrix: 75 read checks, 36 denied write checks");
    const catalog=await demoApi(base,"/books/get-all-books",student);
    assert.equal(catalog.length,12);
    const requests=await demoApi(base,"/request/all",staff);
    assert.equal(requests.length,13);
    assert.equal(requests.filter(r=>r.status==="pending").length,3);
    const memberLoans=await demoApi(base,"/borrow/my-records",student);
    assert.equal(memberLoans.length,4);
    assert.equal(memberLoans.filter(r=>r.status==="returned"&&r.fine>0).length,2);
    const paid=memberLoans.find(r=>r.payment);
    assert.equal(paid.payment.amount,20);
    assert.equal((await demoApi(base,"/borrow/fines/"+paid._id+"/receipt",student)).receiptId,"PAY-DEMO-001");
    await demoApi(base,"/borrow/fines/"+paid._id+"/receipt",faculty,404);
    await demoApi(base,"/users/all-users",student,403);
    await demoApi(base,"/request/all",admin,403);
    const all=await demoApi(base,"/users/all-users",admin);
    assert.equal(all.length,4);assert.ok(all.every(u=>!u.password&&!u.sessionId&&!u.refreshToken));
    const renew=requests.find(r=>r.type==="renew"&&r.status==="pending");
    await demoApi(base,"/request/handle",staff,200,"PATCH",{reqId:renew._id,status:"approved"});
    const returned=requests.find(r=>r.type==="return"&&r.status==="pending");
    await demoApi(base,"/request/handle",staff,200,"PATCH",{reqId:returned._id,status:"approved"});
    const issue=requests.find(r=>r.type==="issue"&&r.status==="pending");
    await demoApi(base,"/request/handle",staff,200,"PATCH",{reqId:issue._id,status:"approved"});
    const fines=await demoApi(base,"/borrow/fines",staff);
    const unpaid=fines.find(r=>!r.payment);
    assert.ok(unpaid);
    await demoApi(base,"/borrow/fines/"+unpaid._id+"/settle",staff,201,"POST",{method:"cash"});
    for(const b of await db.collection("books").find().toArray()){
        const active=await db.collection("borrowrecords").countDocuments({book:b._id,status:"issued"});
        assert.equal(b.availableCopies,b.totalCopies-active);
    }
    const counts=await Promise.all(["users","books","borrowrecords","requests","notifications"].map(n=>db.collection(n).countDocuments()));
    assert.deepEqual(JSON.parse(fixture.seed()),{status:"already_seeded"});
    assert.deepEqual(await Promise.all(["users","books","borrowrecords","requests","notifications"].map(n=>db.collection(n).countDocuments())),counts);
    const after=await db.collection("users").findOne({role:"student"});
    assert.equal(after.password,before.password);assert.ok(after.sessionId);
    assert.equal(await db.collection("requests").countDocuments({status:"pending"}),0);
    assert.equal((await demoApi(base,"/users/me",student)).role,"student");
});
