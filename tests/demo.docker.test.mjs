import {test} from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {loginDemo,demoApi} from "./helpers/demoFixture.mjs";
test("dedicated Docker demo seeding, credentials and persistence",{timeout:180000},async()=>{
    assert.equal(process.env.COMPOSE_PROJECT_NAME,"library_demo_ci");
    assert.equal(process.env.LIBRARY_PORT,"18001");
    const compose=(...args)=>execFileSync("docker",["compose","-f","compose.yaml","-f","compose.demo.yaml",...args],{encoding:"utf8",timeout:120000}).trim();
    const password=JSON.parse(readFileSync(process.env.LIBRARY_DEMO_PASSWORD_FILE,"utf8"));
    const seeded=compose("run","--rm","demo-seed");
    assert.match(seeded,/"status":"seeded"/);
    assert.ok(Object.values(password).every(v=>!seeded.includes(v)));
    compose("up","-d","--wait","--wait-timeout","120","app");
    const base="http://127.0.0.1:18001";
    const ready=async()=>{
        for(let i=0;i<60;i++){
            try{const r=await fetch(base+"/health/ready",{headers:{Connection:"close"},signal:AbortSignal.timeout(3000)});if(r.ok){await r.text();return;}await r.text();}catch{}
            await new Promise(r=>setTimeout(r,500));
        }
        assert.fail("Demo app not reachable from host");
    };
    await ready();
    const student=await loginDemo(base,"student",password.student);
    const staff=await loginDemo(base,"librarian",password.librarian);
    assert.equal((await demoApi(base,"/books/get-all-books",student)).length,12);
    assert.equal((await demoApi(base,"/request/all",staff)).filter(r=>r.status==="pending").length,3);
    assert.equal(compose("exec","-T","app","sh","-c","test ! -e /run/secrets/demo_passwords && printf isolated"),"isolated");
    assert.match(compose("run","--rm","demo-seed"),/"status":"already_seeded"/);
    assert.equal((await demoApi(base,"/users/me",student)).role,"student");
    const logs=compose("logs","--no-color","--no-log-prefix","app");
    assert.ok(Object.values(password).every(v=>!logs.includes(v)));
    compose("down");
    compose("up","-d","--wait","--wait-timeout","120","app");
    await ready();
    const fresh=await loginDemo(base,"student",password.student);
    assert.equal((await demoApi(base,"/books/get-all-books",fresh)).length,12);
    assert.match(compose("run","--rm","demo-seed"),/"status":"already_seeded"/);
    console.log("Dedicated demo Compose project, credentials, idempotence and persistence verified");
});
