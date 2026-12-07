import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

test('browser registration, login and member dashboard', {timeout:90000}, async t => {
  assert.equal(process.env.MONGODB_URI,'mongodb://127.0.0.1:27017/library_ci?replicaSet=rs0');
  const server=spawn(process.execPath,['src/index.js'],{stdio:'inherit'});
  t.after(()=>server.kill());
  const base='http://localhost:'+(process.env.PORT||8000);
  let ready=false;
  for(let i=0;i<60;i++){
    try{if((await fetch(base)).ok){ready=true;break;}}catch{}
    await new Promise(r=>setTimeout(r,500));
  }
  assert.ok(ready,'server startup');
  const browser=await chromium.launch({headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  const pageErrors=[];
  page.on('pageerror',e=>pageErrors.push(e.message));
  page.on('dialog',dialog=>dialog.accept());
  const suffix=Date.now();
  const email='browser'+suffix+'@example.test';
  const password='BrowserTest123!';
  await page.goto(base+'/register.html');
  await page.locator('#fullName').fill('Browser Test Student');
  await page.locator('#username').fill('browser'+suffix);
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  const registered=page.waitForResponse(r=>r.url().endsWith('/api/users/register')&&r.request().method()==='POST');
  await page.locator('button[type=submit]').click();
  assert.equal((await registered).status(),201);
  await page.waitForURL('**/login.html');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  const logged=page.waitForResponse(r=>r.url().endsWith('/api/users/login')&&r.request().method()==='POST');
  await page.locator('button[type=submit]').click();
  assert.equal((await logged).status(),200);
  await page.waitForURL('**/student_faculty_dashboard.html');
  await page.waitForLoadState('networkidle');
  const status=await page.evaluate(async()=> (await fetch('/api/books/get-all-books',{credentials:'include'})).status);
  assert.equal(status,200,'browser cookie session must authorize catalog');
  assert.deepEqual(pageErrors,[],'uncaught browser errors');
});
