import {test} from "node:test";
import assert from "node:assert/strict";
import {chromium,firefox,webkit} from "playwright";
import {demoFixture,startDemo} from "./helpers/demoFixture.mjs";
test("isolated demo accounts and seeded pages across browsers",{timeout:120000},async t=>{
    const fixture=await demoFixture(t);
    assert.equal(JSON.parse(fixture.seed()).status,"seeded");
    const base=await startDemo(t,fixture.env);
    const browser=await ({chromium,firefox,webkit}[process.env.BROWSER_ENGINE||"chromium"]).launch();
    t.after(()=>browser.close());
    for(const [role,dashboard,pages] of [
        ["student","student_faculty_dashboard",[["getIssued_books","Introduction to Algorithms"],["my_requests","Database System Concepts"],["stu_fine","Digital Design"]]],
        ["faculty","student_faculty_dashboard",[["getIssued_books","Computer Networking"],["my_requests","Engineering Mechanics"]]],
        ["librarian","librarian_dashboard",[["manage_requests","Demo Student"],["fine_payments","Operating System Concepts"]]],
        ["admin","admin_dashboard",[["manage_users","Demo Librarian"]]]
    ]){
        const p=await browser.newPage({viewport:{width:390,height:844}});
        const errors=[];p.on("pageerror",e=>errors.push(e.message));
        try{
            await p.goto(base+"/login.html");
            await p.locator("#email").fill(role+"@library-demo.invalid");
            await p.locator("#password").fill(fixture.passwords[role]);
            const login=p.waitForResponse(r=>r.url().endsWith("/api/users/login")&&r.request().method()==="POST");
            await p.locator("button[type=submit]").click();
            assert.equal((await login).status(),200);
            await p.waitForURL("**/"+dashboard+".html");
            await p.waitForLoadState("networkidle");
            for(const [name,text] of pages){
                await p.goto(base+"/"+name+".html");
                await p.locator("main").getByText(text,{exact:false}).first().waitFor();
                await p.waitForLoadState("networkidle");
                assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),name+" overflow");
            }
            assert.deepEqual(errors,[]);
        }finally{await p.close();}
    }
});
