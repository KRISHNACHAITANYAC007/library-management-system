import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import mongoose from 'mongoose';
import { User } from '../src/models/user.model.js';
import { smtpFixture } from './helpers/smtpFixture.mjs';
import { createHash } from 'node:crypto';

test('fresh server, pages, assets and authenticated catalog lifecycle', {timeout: 90000}, async t => {
  assert.match(process.env.MONGODB_URI || '', /^mongodb:\/\/127\.0\.0\.1:27017\/library_ci\?replicaSet=rs0$/);
  const mail=await smtpFixture(t,'http://127.0.0.1:'+(process.env.PORT||8000));
  const server = spawn(process.execPath, ['src/index.js'], {stdio: 'inherit',env:mail.env});
  t.after(async () => { server.kill(); await mongoose.disconnect(); });
  const base = 'http://127.0.0.1:' + (process.env.PORT || 8000);
  let ready = false;
  for (let i=0;i<60;i++) {
    try { if ((await fetch(base)).ok) { ready=true; break; } } catch {}
    await new Promise(r=>setTimeout(r,500));
  }
  assert.ok(ready, 'Server failed to start');
  await mongoose.connect(process.env.MONGODB_URI);
  await mongoose.connection.db.admin().ping();
  const files = (await readdir('public/pages',{recursive:true})).filter(p=>p.endsWith('.html'));
  assert.equal(files.length,34);
  const missing = new Set();
  for (const file of files) {
    const url = base+'/'+basename(file);
    const response = await fetch(url);
    assert.equal(response.status,200,file);
    assert.match(response.headers.get('content-type'),/text\/html/);
    const html = await readFile('public/pages/'+file,'utf8');
    for (const match of html.matchAll(/(?:href|src)=["']([^"']+)["']/gi)) {
      const target = match[1].trim();
      if (!/\.(html|css|js|png|jpe?g)(?:\?|$)/i.test(target) || /^(https?:|\/\/)/.test(target) || target.includes('${')) continue;
      const result = await fetch(new URL(target,url));
      if (!result.ok) missing.add(target);
    }
  }
  // Known pre-existing missing pages are reported, not silently treated as fixed.
  const known = new Set();
  console.log('Broken navigation:', [...missing]);
  assert.deepEqual([...missing].filter(x=>!known.has(x)),[]);
  for (const p of ['/assets/css/style.css','/assets/js/script.js','/assets/images/default-book-cover.png','/image%20copy%2016.png']) assert.equal((await fetch(base+p)).status,200,p);
  const call = async (path,method='GET',body,token,status=200) => {
    const r=await fetch(base+'/api'+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
    const raw=await r.text();
    assert.equal(r.status,status,path+': '+raw);
    return raw.startsWith('{')?JSON.parse(raw).data:null;
  };
  const suffix=Date.now();
  const password='TestPassword123!';
  const student={fullName:'CI Student',username:'student'+suffix,email:'student'+suffix+'@example.test',password};
  await call('/users/register','POST',student,null,201);
  const session=await call('/users/login','POST',{email:student.email,password});
  assert.ok(session.accessToken);
  await call('/books/get-all-books','GET',null,null,401);
  const book={title:'CI Book',author:'CI Author',isbn_no:String(suffix),branch:'CSE',publish_year:2026,totalCopies:2};
  await call('/books/add-book','POST',book,session.accessToken,403);
  const librarian=await User.create({fullName:'CI Librarian',username:'lib'+suffix,email:'lib'+suffix+'@example.test',password,role:'librarian'});
  const lib=await call('/users/login','POST',{email:librarian.email,password});
  const added=await call('/books/add-book','POST',book,lib.accessToken,201);
  assert.equal(added.availableCopies,2);
  const books=await call('/books/get-all-books','GET',null,session.accessToken);
  assert.ok(books.some(b=>b._id===added._id));
  const updated=await call('/books/update-book/'+added._id,'PATCH',{title:'Updated CI Book'},lib.accessToken);
  assert.equal(updated.title,'Updated CI Book');
  await call('/users/register','POST',student,null,409);
  await call('/users/login','POST',{email:student.email,password:'wrong'},null,401);
  await call('/users/all-users','GET',null,session.accessToken,403);
  await call('/request/all','GET',null,session.accessToken,403);
  await call('/books/update-book/not-an-id','PATCH',{title:'Invalid'},lib.accessToken,400);
  await call('/books/add-book','POST',book,lib.accessToken,409);
  const issue=await call('/request/create','POST',{bookId:added._id,type:'issue'},session.accessToken);
  await call('/request/create','POST',{bookId:added._id,type:'issue'},session.accessToken,409);
  await call('/request/cancel/'+issue._id,'DELETE',null,lib.accessToken,403);
  await call('/request/handle','PATCH',{reqId:issue._id,status:'approved'},session.accessToken,403);
  await call('/request/handle','PATCH',{reqId:issue._id,status:'invalid'},lib.accessToken,400);
  assert.ok((await call('/request/my','GET',null,session.accessToken)).some(r=>r._id===issue._id));
  await call('/request/handle','PATCH',{reqId:issue._id,status:'approved'},lib.accessToken);
  assert.equal((await call('/books/get-all-books','GET',null,session.accessToken)).find(b=>b._id===added._id).availableCopies,1);
  assert.equal((await call('/borrow/my-issued','GET',null,session.accessToken)).length,1);
  await call('/books/remove-book/'+book.isbn_no,'DELETE',null,lib.accessToken,409);
  const ret=await call('/request/create','POST',{bookId:added._id,type:'return'},session.accessToken);
  await call('/request/handle','PATCH',{reqId:ret._id,status:'approved'},lib.accessToken);
  assert.equal((await call('/books/get-all-books','GET',null,session.accessToken)).find(b=>b._id===added._id).availableCopies,2);
  assert.equal((await call('/borrow/my-issued','GET',null,session.accessToken)).length,0);
  const cancel=await call('/request/create','POST',{bookId:added._id,type:'issue'},session.accessToken);
  await call('/request/cancel/'+cancel._id,'DELETE',null,session.accessToken);
  const reject=await call('/request/create','POST',{bookId:added._id,type:'issue'},session.accessToken);
  await call('/request/handle','PATCH',{reqId:reject._id,status:'rejected'},lib.accessToken);
  const history=await call('/request/my','GET',null,session.accessToken);
  assert.equal(history.length,4);
  assert.deepEqual(history.map(r=>r.status).sort(),['approved','approved','cancelled','rejected']);
  assert.ok(history.every(r=>r.decidedAt && r.decidedBy && r.decidedByName));
  assert.equal(history.find(r=>r._id===issue._id).decidedBy,String(librarian._id));
  assert.equal(history.find(r=>r._id===cancel._id).decidedByRole,'student');
  assert.equal((await call('/request/my?status=pending','GET',null,session.accessToken)).length,0);
  assert.equal((await call('/request/my?status=cancelled','GET',null,session.accessToken)).length,1);
  await call('/request/my?status=invalid','GET',null,session.accessToken,400);
  await call('/request/handle','PATCH',{reqId:issue._id,status:'rejected'},lib.accessToken,404);
  await call('/request/cancel/'+cancel._id,'DELETE',null,session.accessToken,400);
  const notifications=await call('/notification/loadNotifications','GET',null,session.accessToken);
  assert.equal(notifications.length,3);
  assert.ok(notifications.some(n=>n.message.includes('rejected')));
  console.log('Extended circulation and authorization checks passed');
  await t.test('nonexistent book requests are rejected', async () => {
    await call('/request/create','POST',{bookId:new mongoose.Types.ObjectId().toString(),type:'issue'},session.accessToken,404);
  });
  await t.test('invalid due date cannot reduce inventory', async () => {
    const b=await call('/books/add-book','POST',{...book,isbn_no:book.isbn_no+'-invalid'},lib.accessToken,201);
    const response=await fetch(base+'/api/borrow/issue',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.accessToken},body:JSON.stringify({bookId:b._id,dueDate:'invalid'})});
    await response.text();
    const after=(await call('/books/get-all-books','GET',null,session.accessToken)).find(x=>x._id===b._id);
    assert.equal(after.availableCopies,2);
  });
  await t.test('concurrent approvals issue at most one copy per request', async () => {
    const b=await call('/books/add-book','POST',{...book,isbn_no:book.isbn_no+'-race'},lib.accessToken,201);
    const req=await call('/request/create','POST',{bookId:b._id,type:'issue'},session.accessToken);
    const responses=await Promise.all(Array.from({length:8},()=>fetch(base+'/api/request/handle',{method:'PATCH',headers:{'Content-Type':'application/json',Authorization:'Bearer '+lib.accessToken},body:JSON.stringify({reqId:req._id,status:'approved'})})));
    assert.equal(responses.filter(r=>r.status===200).length,1);
    assert.equal(responses.filter(r=>r.status===404).length,7);
    await Promise.all(responses.map(r=>r.text()));
    const after=(await call('/books/get-all-books','GET',null,session.accessToken)).find(x=>x._id===b._id);
    assert.equal(after.availableCopies,1);
  });
  await t.test('catalog quantities must be whole numbers', async () => {
    const response=await fetch(base+'/api/books/add-book',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+lib.accessToken},body:JSON.stringify({...book,isbn_no:book.isbn_no+'-fraction',totalCopies:1.5})});
    await response.text();
    assert.ok([400,422].includes(response.status),'Fractional book quantities must be rejected');
  });
  await t.test('catalog inventory cannot exceed total copies', async () => {
    const b=await call('/books/add-book','POST',{...book,isbn_no:book.isbn_no+'-quantity'},lib.accessToken,201);
    const response=await fetch(base+'/api/books/update-book/'+b._id,{method:'PATCH',headers:{'Content-Type':'application/json',Authorization:'Bearer '+lib.accessToken},body:JSON.stringify({availableCopies:3})});
    await response.text();
    const after=(await call('/books/get-all-books','GET',null,session.accessToken)).find(x=>x._id===b._id);
    assert.ok(after.availableCopies<=after.totalCopies);
  });
  await t.test('registration rejects malformed email', async () => {
    const response=await fetch(base+'/api/users/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({fullName:'Validation User',username:'emailcheck'+suffix,email:'not-an-email',password})});
    await response.text();
    assert.ok([400,422].includes(response.status));
  });
  await t.test('registration rejects missing fields', async () => {
    const response=await fetch(base+'/api/users/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({fullName:'Incomplete'})});
    await response.text();
    assert.equal(response.status,400);
  });
  await t.test('registration rejects an unacceptably short password', async () => {
    const response=await fetch(base+'/api/users/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({fullName:'Validation User',username:'pwcheck'+suffix,email:'pwcheck'+suffix+'@example.test',password:'a'})});
    await response.text();
    assert.ok([400,422].includes(response.status));
  });
  await t.test('overdue fine is consistent across staff and member views', async () => {
    const b=await call('/books/add-book','POST',{...book,isbn_no:book.isbn_no+'-fine'},lib.accessToken,201);
    const req=await call('/request/create','POST',{bookId:b._id,type:'issue'},session.accessToken);
    await call('/request/handle','PATCH',{reqId:req._id,status:'approved'},lib.accessToken);
    const { BorrowRecord }=await import('../src/models/borrowRecord.model.js');
    await BorrowRecord.updateOne({book:b._id,status:'issued'},{$set:{dueDate:new Date(Date.now()-49*3600000)}});
    const personal=(await call('/borrow/my-overdue','GET',null,session.accessToken)).find(r=>r.book?._id===b._id);
    const staff=(await call('/books/overdue-books','GET',null,lib.accessToken)).find(r=>r.book?._id===b._id);
    assert.ok(personal && staff);
    assert.equal(personal.fine,staff.fine,'Overdue fine must not depend on which view is opened');
  });
  await t.test('API validation errors use a JSON response', async () => {
    const response=await fetch(base+'/api/users/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({fullName:'Incomplete'})});
    assert.equal(response.status,400);
    assert.match(response.headers.get('content-type')||'',/application\/json/);
    const result=await response.json();
    assert.equal(typeof result.message,'string');
  });
  await t.test('original local artwork and backwards-compatible image URLs', async () => {
    const names=["background.svg","default-book-cover.svg","library-gallery-01.svg","library-gallery-02.svg","library-gallery-03.svg","library-gallery-04.svg","library-gallery-05.svg","library-gallery-06.svg","library-image-01.svg","library-image-03.svg","library-image-04.svg","library-image-05.svg","library-image-06.svg","library-image-07.svg","library-image-08.svg","library-image-11.svg","library-image-12.svg","library-image-13.svg","library-image-14.svg","library-logo.svg","campus-mark.svg"];
    const oldNames=["background.png","default-book-cover.png","library-gallery-01.png","library-gallery-02.png","library-gallery-03.png","library-gallery-04.png","library-gallery-05.png","library-gallery-06.png","library-image-01.png","library-image-03.png","library-image-04.png","library-image-05.png","library-image-06.png","library-image-07.png","library-image-08.png","library-image-11.png","library-image-12.png","library-image-13.png","library-image-14.png","library-logo.png","nit-kkr-logo.jpeg"];
    for (const name of names) {
      const res=await fetch(base+'/assets/images/'+name);
      assert.equal(res.status,200,name); assert.match(res.headers.get('content-type'),/image\/svg\+xml/);
      assert.match(await res.text(),/^<svg /);
    }
    for (const name of oldNames) {
      const res=await fetch(base+'/assets/images/'+name);
      assert.equal(res.status,200,name); assert.match(res.headers.get('content-type'),/image\/svg\+xml/); await res.text();
    }
    for (const name of ['nit-kkr-logo.jpeg','image copy 15.png','image copy 16.png','lib_img_1.png']) {
      const res=await fetch(base+'/'+encodeURIComponent(name)); assert.equal(res.status,200,name); assert.match(res.headers.get('content-type'),/image\/svg\+xml/); await res.text();
    }
    const css=await (await fetch(base+'/assets/css/style.css')).text(); assert.ok(!css.includes('wallpaperflare.com'));
  });
  await t.test('normal session refresh and logout lifecycle', async () => {
    const account={fullName:'Session Test',username:'session'+suffix,email:'session'+suffix+'@example.test',password};
    await call('/users/register','POST',account,null,201);
    const initial=await call('/users/login','POST',{email:account.email,password});
    const refreshed=await call('/users/refresh-token','POST',{refreshToken:initial.refreshToken});
    assert.ok(refreshed.accessToken && refreshed.refreshToken);
    await call('/books/get-all-books','GET',null,refreshed.accessToken);
    await call('/users/logout','POST',{},refreshed.accessToken);
    await call('/users/refresh-token','POST',{refreshToken:refreshed.refreshToken},null,401);
  });
  await t.test('global catalog circulation summaries require staff access', async () => {
    await call('/books/overdue-books','GET',null,session.accessToken,403);
    await call('/books/due-soon-books','GET',null,session.accessToken,403);
    await call('/books/overdue-books','GET',null,lib.accessToken);
    await call('/books/due-soon-books','GET',null,lib.accessToken);
  });
  await t.test('authorized direct issue validates due date before changing stock', async () => {
    const b=await call('/books/add-book','POST',{...book,isbn_no:book.isbn_no+'-staff-date'},lib.accessToken,201);
    await call('/borrow/issue','POST',{bookId:b._id,dueDate:'invalid'},lib.accessToken,400);
    const after=(await call('/books/get-all-books','GET',null,lib.accessToken)).find(x=>x._id===b._id);
    assert.equal(after.availableCopies,2);
  });
  await t.test('admin user list and librarian request list omit credentials', async () => {
    const admin=await User.create({fullName:'CI Admin',username:'admin'+suffix,email:'admin'+suffix+'@example.test',password,role:'admin'});
    const adminSession=await call('/users/login','POST',{email:admin.email,password});
    const users=await call('/users/all-users','GET',null,adminSession.accessToken);
    assert.ok(users.length>0);
    for(const user of users) {
      assert.equal(Object.hasOwn(user,'password'),false);
      assert.equal(Object.hasOwn(user,'refreshToken'),false);
    }
    const b=await call('/books/add-book','POST',{...book,isbn_no:book.isbn_no+'-request-projection'},lib.accessToken,201);
    const req=await call('/request/create','POST',{bookId:b._id,type:'issue'},session.accessToken);
    const requests=await call('/request/all','GET',null,lib.accessToken);
    const user=requests.find(r=>r._id===req._id).user;
    assert.ok(user);
    assert.equal(Object.hasOwn(user,'password'),false);
    assert.equal(Object.hasOwn(user,'refreshToken'),false);
    await call('/request/cancel/'+req._id,'DELETE',null,session.accessToken);
  });
  await t.test('session refresh rotates token and logout revokes access', async () => {
    const account={fullName:'Rotation Test',username:'rotate'+suffix,email:'rotate'+suffix+'@example.test',password};
    await call('/users/register','POST',account,null,201);
    const initial=await call('/users/login','POST',{email:account.email,password});
    const rotated=await call('/users/refresh-token','POST',{refreshToken:initial.refreshToken});
    assert.notEqual(rotated.refreshToken,initial.refreshToken);
    await call('/users/refresh-token','POST',{refreshToken:initial.refreshToken},null,401);
    await call('/books/get-all-books','GET',null,rotated.accessToken);
    await call('/users/logout','POST',{},rotated.accessToken);
    await call('/books/get-all-books','GET',null,rotated.accessToken,401);
    await call('/users/refresh-token','POST',{refreshToken:rotated.refreshToken},null,401);
  });
  await t.test('password change revokes previous session', async () => {
    const account={fullName:'Password Test',username:'change'+suffix,email:'change'+suffix+'@example.test',password};
    await call('/users/register','POST',account,null,201);
    const initial=await call('/users/login','POST',{email:account.email,password});
    const newPassword='UpdatedPassword123!';
    await call('/users/change-password','PATCH',{oldPassword:password,newPassword},initial.accessToken);
    await call('/books/get-all-books','GET',null,initial.accessToken,401);
    await call('/users/refresh-token','POST',{refreshToken:initial.refreshToken},null,401);
    const next=await call('/users/login','POST',{email:account.email,password:newPassword});
    assert.ok(next.accessToken);
    await call('/books/get-all-books','GET',null,next.accessToken);
  });
  await t.test('catalog updates reject unsupported fields', async () => {
    await call('/books/update-book/'+added._id,'PATCH',{createdAt:'2000-01-01'},lib.accessToken,400);
    await call('/books/update-book/'+added._id,'PATCH',{title:'Allowed catalog title'},lib.accessToken);
  });
  await t.test('authentication throttle limits repeated requests and isolates clients', async () => {
    const {authRateLimit}=await import('../src/middlewares/authRateLimit.middleware.js');
    const middleware=authRateLimit({limit:2,windowMs:60000});
    const invoke=ip=>{let error,called=false;const headers={};middleware({ip},{set:(k,v)=>headers[k]=v},e=>{called=true;error=e;});assert.ok(called);return {error,headers};};
    assert.equal(invoke('test-client-a').error,undefined);
    assert.equal(invoke('test-client-a').error,undefined);
    const blocked=invoke('test-client-a');
    assert.equal(blocked.error.statusCode,429);
    assert.ok(Number(blocked.headers['Retry-After'])>0);
    assert.equal(invoke('test-client-b').error,undefined);
  });
  await t.test('circulation transaction rolls back when a later operation fails', async () => {
    const { transaction, issueLoan }=await import('../src/services/circulation.service.js');
    const { Book }=await import('../src/models/book.model.js');
    const { BorrowRecord }=await import('../src/models/borrowRecord.model.js');
    const b=await call('/books/add-book','POST',{...book,isbn_no:book.isbn_no+'-rollback'},lib.accessToken,201);
    const owner=await User.findOne({email:student.email});
    await assert.rejects(transaction(async dbSession=>{
      await issueLoan({bookId:b._id,userId:owner._id,dueDate:new Date(Date.now()+86400000)},dbSession);
      throw new Error('simulated downstream failure');
    }),/simulated downstream failure/);
    assert.equal((await Book.findById(b._id)).availableCopies,2);
    assert.equal(await BorrowRecord.countDocuments({book:b._id}),0);
  });
  await t.test('circulation service preserves one active loan and returns once', async () => {
    const { transaction, issueLoan, returnLoan }=await import('../src/services/circulation.service.js');
    const { Book }=await import('../src/models/book.model.js');
    const { BorrowRecord }=await import('../src/models/borrowRecord.model.js');
    const owner=await User.findOne({email:student.email});
    const b=await call('/books/add-book','POST',{...book,isbn_no:book.isbn_no+'-service'},lib.accessToken,201);
    const issue=()=>transaction(dbSession=>issueLoan({bookId:b._id,userId:owner._id,dueDate:new Date(Date.now()+86400000)},dbSession));
    const issued=await Promise.allSettled([issue(),issue()]);
    assert.equal(issued.filter(x=>x.status==='fulfilled').length,1);
    assert.equal(await BorrowRecord.countDocuments({book:b._id,status:'issued'}),1);
    assert.equal((await Book.findById(b._id)).availableCopies,1);
    const record=await BorrowRecord.findOne({book:b._id,status:'issued'});
    await call('/borrow/return/'+record._id,'PATCH',{},session.accessToken,403);
    const settle=()=>transaction(dbSession=>returnLoan({_id:record._id},dbSession));
    const returns=await Promise.allSettled([settle(),settle()]);
    assert.equal(returns.filter(x=>x.status==='fulfilled').length,1);
    assert.equal((await Book.findById(b._id)).availableCopies,2);
    assert.equal((await BorrowRecord.findById(record._id)).status,'returned');
  });
  await t.test('quantity changes reconcile inventory and protect active loans', async () => {
    const { Book }=await import('../src/models/book.model.js');
    const b=await call('/books/add-book','POST',{...book,isbn_no:book.isbn_no+'-reconcile'},lib.accessToken,201);
    const req=await call('/request/create','POST',{bookId:b._id,type:'issue'},session.accessToken);
    await call('/request/handle','PATCH',{reqId:req._id,status:'approved'},lib.accessToken);
    await call('/request/create','POST',{bookId:b._id,type:'issue'},session.accessToken,409);
    await call('/books/update-book/'+b._id,'PATCH',{totalCopies:0},lib.accessToken,409);
    await Book.updateOne({_id:b._id},{$set:{availableCopies:0}});
    const updated=await call('/books/update-book/'+b._id,'PATCH',{totalCopies:'3'},lib.accessToken);
    assert.equal(updated.availableCopies,2);
    const ret=await call('/request/create','POST',{bookId:b._id,type:'return'},session.accessToken);
    await call('/request/handle','PATCH',{reqId:ret._id,status:'approved'},lib.accessToken);
    assert.equal((await Book.findById(b._id)).availableCopies,3);
  });
  await t.test('archive preserves history and audit flags stock discrepancy', async () => {
    const { Book }=await import('../src/models/book.model.js');
    const { BorrowRecord }=await import('../src/models/borrowRecord.model.js');
    const { auditInventory }=await import('../src/services/inventoryAudit.service.js');
    const b=await call('/books/add-book','POST',{...book,isbn_no:book.isbn_no+'-archive'},lib.accessToken,201);
    const req=await call('/request/create','POST',{bookId:b._id,type:'issue'},session.accessToken);
    await call('/request/handle','PATCH',{reqId:req._id,status:'approved'},lib.accessToken);
    const ret=await call('/request/create','POST',{bookId:b._id,type:'return'},session.accessToken);
    await call('/request/handle','PATCH',{reqId:ret._id,status:'approved'},lib.accessToken);
    await Book.updateOne({_id:b._id},{$set:{availableCopies:0}});
    const issues=await auditInventory();
    assert.ok(issues.some(x=>x.kind==='inventory'&&x.book===b._id));
    assert.equal((await Book.findById(b._id)).availableCopies,0);
    await call('/books/remove-book/'+b.isbn_no,'DELETE',null,lib.accessToken);
    assert.ok(!(await call('/books/get-all-books','GET',null,session.accessToken)).some(x=>x._id===b._id));
    const history=await BorrowRecord.findOne({book:b._id}).populate('book');
    assert.ok(history.book.archived);
    assert.equal(history.book.availableCopies,2);
    await call('/request/create','POST',{bookId:b._id,type:'issue'},session.accessToken,404);
  });
  await t.test('failed approval keeps the pending request and leaves stock unchanged', async () => {
    const { Book }=await import('../src/models/book.model.js');
    const { Request }=await import('../src/models/request.model.js');
    const { Notification }=await import('../src/models/notification.model.js');
    const { BorrowRecord }=await import('../src/models/borrowRecord.model.js');
    const owner=await User.findOne({email:student.email});
    const b=await call('/books/add-book','POST',{...book,isbn_no:book.isbn_no+'-no-stock',totalCopies:0},lib.accessToken,201);
    const req=await call('/request/create','POST',{bookId:b._id,type:'issue'},session.accessToken);
    const count=await Notification.countDocuments({user:owner._id});
    await call('/request/handle','PATCH',{reqId:req._id,status:'approved'},lib.accessToken,400);
    assert.equal((await Request.findById(req._id)).status,'pending');
    assert.equal((await Book.findById(b._id)).availableCopies,0);
    assert.equal(await BorrowRecord.countDocuments({book:b._id}),0);
    assert.equal(await Notification.countDocuments({user:owner._id}),count);
    await call('/request/cancel/'+req._id,'DELETE',null,session.accessToken);
  });
  await t.test('database enforces a unique pending request and protects pending references', async () => {
    const { Request }=await import('../src/models/request.model.js');
    const owner=await User.findOne({email:student.email});
    const b=await call('/books/add-book','POST',{...book,isbn_no:book.isbn_no+'-pending-index'},lib.accessToken,201);
    const req=await call('/request/create','POST',{bookId:b._id,type:'issue'},session.accessToken);
    await assert.rejects(Request.create({user:owner._id,book:b._id,type:'issue',status:'pending'}),e=>e.code===11000);
    assert.equal(await Request.countDocuments({user:owner._id,book:b._id,status:'pending'}),1);
    await call('/books/remove-book/'+b.isbn_no,'DELETE',null,lib.accessToken,409);
    await call('/request/cancel/'+req._id,'DELETE',null,session.accessToken);
    await call('/books/remove-book/'+b.isbn_no,'DELETE',null,lib.accessToken);
  });
  await t.test('admin removal protects circulation history but permits unused account removal', async () => {
    const { Notification }=await import('../src/models/notification.model.js');
    const admin=await User.create({fullName:'Removal Admin',username:'removeadmin'+suffix,email:'removeadmin'+suffix+'@example.test',password,role:'admin'});
    const adminSession=await call('/users/login','POST',{email:admin.email,password});
    const owner=await User.findOne({email:student.email});
    await call('/users/remove/'+owner._id,'DELETE',null,adminSession.accessToken,409);
    assert.ok(await User.exists({_id:owner._id}));
    const unused=await User.create({fullName:'Unused Account',username:'unused'+suffix,email:'unused'+suffix+'@example.test',password,role:'student'});
    await Notification.create({user:unused._id,message:'Test notification'});
    await call('/users/remove/'+unused._id,'DELETE',null,adminSession.accessToken);
    assert.equal(await User.exists({_id:unused._id}),null);
    assert.equal(await Notification.countDocuments({user:unused._id}),0);
  });
  await t.test('fine policy boundaries and returned history', async () => {
    const {calculateFine,withLiveFines,dueSoonRange,DAY_MS}=await import('../src/services/fine.service.js');
    const due=new Date('2026-01-01T00:00:00Z');
    for(const [offset,expected] of [[-1,0],[0,0],[1,10],[DAY_MS,10],[DAY_MS+1,20],[2*DAY_MS,20]]) {
      assert.equal(calculateFine(due,new Date(+due+offset)),expected);
    }
    const record={status:'returned',dueDate:due,fine:3};
    assert.equal(withLiveFines([{toJSON:()=>({...record})}],new Date(+due+DAY_MS))[0].fine,3);
    assert.equal(+dueSoonRange(due).$lte,+due+3*DAY_MS);
  });
  await t.test('all overdue views agree without modifying stored fine; return settles amount', async () => {
    const {BorrowRecord}=await import('../src/models/borrowRecord.model.js');
    const b=await call('/books/add-book','POST',{...book,isbn_no:book.isbn_no+'-live-fine'},lib.accessToken,201);
    const req=await call('/request/create','POST',{bookId:b._id,type:'issue'},session.accessToken);
    await call('/request/handle','PATCH',{reqId:req._id,status:'approved'},lib.accessToken);
    const record=await BorrowRecord.findOne({book:b._id,status:'issued'});
    await BorrowRecord.updateOne({_id:record._id},{$set:{dueDate:new Date(Date.now()-49*3600000),fine:0}});
    for(const [path,token] of [['/borrow/my-overdue',session.accessToken],['/borrow/overdue',lib.accessToken],['/books/overdue-books',lib.accessToken],['/borrow/my-records',session.accessToken],['/borrow/all-records',lib.accessToken]]) {
      const rows=await call(path,'GET',null,token);
      assert.equal(rows.find(x=>x._id===String(record._id)).fine,30,path);
    }
    assert.equal((await BorrowRecord.findById(record._id)).fine,0);
    const ret=await call('/request/create','POST',{bookId:b._id,type:'return'},session.accessToken);
    await call('/request/handle','PATCH',{reqId:ret._id,status:'approved'},lib.accessToken);
    const settled=await BorrowRecord.findById(record._id);
    assert.equal(settled.status,'returned');
    assert.equal(settled.fine,30);
  });
  await t.test('API failures have a stable JSON contract', async () => {
    const check=async(path,options,status)=>{
      const response=await fetch(base+'/api'+path,options);
      assert.equal(response.status,status);
      assert.match(response.headers.get('content-type')||'',/application\/json/);
      const body=await response.json();
      assert.equal(body.statusCode,status);
      assert.equal(body.success,false);
      assert.equal(body.data,null);
      assert.equal(typeof body.message,'string');
      assert.ok(Array.isArray(body.errors));
      assert.equal(Object.hasOwn(body,'stack'),false);
    };
    await check('/missing-endpoint',{},404);
    await check('/users/register',{method:'POST',headers:{'Content-Type':'application/json'},body:'{'},400);
    await check('/books/get-all-books',{},401);
    await check('/users/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({fullName:'x'.repeat(17000)})},413);
    await check('/request/cancel/invalid-id',{method:'DELETE',headers:{Authorization:'Bearer '+session.accessToken}},400);
  });
  await t.test('catalog metadata rejects invalid types and ranges', async () => {
    for(const [i,invalid] of [{title:17},{author:' '},{branch:'invalid'},{publish_year:0},{edition:1.5},{totalCopies:true},{totalCopies:'2e1'}].entries()) {
      await call('/books/add-book','POST',{...book,isbn_no:book.isbn_no+'-metadata-'+i,...invalid},lib.accessToken,400);
    }
    await call('/books/update-book/'+added._id,'PATCH',{},lib.accessToken,400);
    await call('/books/update-book/'+added._id,'PATCH',{title:42},lib.accessToken,400);
    const updated=await call('/books/update-book/'+added._id,'PATCH',{edition:'2',publish_year:'2025',totalCopies:'3'},lib.accessToken);
    assert.equal(updated.edition,2);
    assert.equal(updated.publish_year,2025);
    assert.equal(updated.availableCopies,3);
  });
  await t.test('account identifiers normalize and reject oversized names', async () => {
    const account={fullName:'  Normalized User  ',username:'Normalize'+suffix,email:'Normalize'+suffix+'@example.test',password};
    const registered=await call('/users/register','POST',account,null,201);
    assert.equal(registered.fullName,'Normalized User');
    assert.equal(registered.username,account.username.toLowerCase());
    await call('/users/register','POST',{...account,username:'another'+suffix,email:account.email.toLowerCase()},null,409);
    await call('/users/register','POST',{...account,fullName:'x'.repeat(121),username:'long'+suffix,email:'long'+suffix+'@example.test'},null,400);
    const logged=await call('/users/login','POST',{email:' '+account.email.toUpperCase()+' ',password});
    assert.ok(logged.accessToken);
  });
  await t.test('health probes, headers and browser-origin policy',async()=>{
    for(const path of ['/health/live','/health/ready']){
      const response=await fetch(base+path);
      assert.equal(response.status,200);
      assert.equal(response.headers.get('x-content-type-options'),'nosniff');
      assert.equal(response.headers.get('x-frame-options'),'DENY');
      assert.equal(response.headers.get('x-powered-by'),null);
    }
    const denied=await fetch(base+'/api/users/logout',{method:'POST',headers:{Authorization:'Bearer '+session.accessToken,Origin:'https://untrusted.example'}});
    assert.equal(denied.status,403);
    const current=await fetch(base+'/api/users/me',{headers:{Authorization:'Bearer '+session.accessToken}});
    assert.equal(current.status,200);
    assert.equal(current.headers.get('cache-control'),'no-store');
    const user=(await current.json()).data;
    for(const key of ['password','refreshToken','sessionId'])assert.equal(Object.hasOwn(user,key),false);
    const cross=await fetch(base+'/api/request/create',{method:'POST',headers:{Authorization:'Bearer '+session.accessToken,'Sec-Fetch-Site':'cross-site','Content-Type':'application/json'},body:JSON.stringify({bookId:added._id,type:'issue'})});
    assert.equal(cross.status,403);
  });
  // Security expectations: ordinary members must not read other users' records.
  await t.test('member cannot access global borrowing records', async () => {
    await call('/borrow/all-records','GET',null,session.accessToken,403);
  });
  await t.test('member cannot bypass librarian approval', async () => {
    await call('/borrow/issue','POST',{bookId:added._id,dueDate:new Date(Date.now()+86400000).toISOString()},session.accessToken,403);
  });
  await t.test('librarian records do not disclose credentials', async () => {
    const records=await call('/borrow/all-records','GET',null,lib.accessToken);
    for(const record of records) {
      assert.ok(record.user);
      assert.equal('password' in record.user,false);
      assert.equal('refreshToken' in record.user,false);
    }
  });
  await t.test('password recovery is private, single-use, expires, revokes sessions and is throttled',async()=>{
    const account=await User.create({fullName:'Recovery Student',username:'reset'+suffix,email:'reset'+suffix+'@example.test',password});
    const old=await call('/users/login','POST',{email:account.email,password});
    const post=async(path,body)=>fetch(base+'/api/users/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const unknown=await post('forgot-password',{email:'unknown'+suffix+'@example.test'});
    const known=await post('forgot-password',{email:account.email.toUpperCase()});
    assert.equal(unknown.status,202); assert.equal(known.status,202);
    assert.deepEqual(await unknown.json(),await known.json());
    const first=await mail.token();
    const stored=await User.findById(account._id).select('+resetTokenHash +resetTokenExpiresAt +resetRequestedAt');
    assert.equal(stored.resetTokenHash,createHash('sha256').update(first).digest('hex'));
    assert.ok(!JSON.stringify(stored).includes(stored.resetTokenHash));
    const recoveryAdmin=await User.create({fullName:'Recovery Admin',username:'recoveryadmin'+suffix,email:'recoveryadmin'+suffix+'@example.test',password,role:'admin'});
    const recoveryAdminSession=await call('/users/login','POST',{email:recoveryAdmin.email,password});
    const adminUsers=await call('/users/all-users','GET',null,recoveryAdminSession.accessToken);
    assert.ok(adminUsers.every(u=>!('resetTokenHash' in u)&&!('resetTokenExpiresAt' in u)));
    await User.updateOne({_id:account._id},{$set:{resetTokenExpiresAt:new Date(0),resetRequestedAt:new Date(0)}});
    assert.equal((await post('reset-password',{token:first,newPassword:'NewPassword123!'})).status,400);
    assert.equal((await post('forgot-password',{email:account.email})).status,202);
    const token=await mail.token(1);
    assert.notEqual(token,first);
    assert.equal((await post('reset-password',{token,newPassword:'short'})).status,400);
    const attempts=await Promise.all([post('reset-password',{token,newPassword:'NewPassword123!'}),post('reset-password',{token,newPassword:'NewPassword123!'})]);
    assert.deepEqual(attempts.map(r=>r.status).sort(),[200,400]);
    assert.equal((await post('reset-password',{token,newPassword:'NewPassword123!'})).status,400);
    await call('/users/me','GET',null,old.accessToken,401);
    await call('/users/refresh-token','POST',{refreshToken:old.refreshToken},null,401);
    await call('/users/login','POST',{email:account.email,password},null,401);
    assert.ok((await call('/users/login','POST',{email:account.email,password:'NewPassword123!'})).accessToken);
    assert.equal(mail.messages.length,2);
  });
  await t.test('profile edits enforce ownership, admin scope, normalized uniqueness and protected fields',async()=>{
    const a=await User.create({fullName:'Profile A',username:'profilea'+suffix,email:'profilea'+suffix+'@example.test',password});
    const b=await User.create({fullName:'Profile B',username:'profileb'+suffix,email:'profileb'+suffix+'@example.test',password,role:'faculty'});
    const admin=await User.create({fullName:'Profile Admin',username:'profileadmin'+suffix,email:'profileadmin'+suffix+'@example.test',password,role:'admin'});
    const otherAdmin=await User.create({fullName:'Other Admin',username:'otherprofileadmin'+suffix,email:'otherprofileadmin'+suffix+'@example.test',password,role:'admin'});
    const aSession=await call('/users/login','POST',{email:a.email,password});
    const adminSession=await call('/users/login','POST',{email:admin.email,password});
    const aToken=aSession.accessToken, adminToken=adminSession.accessToken;
    const updated=await call('/users/me','PATCH',{fullName:'  Updated A  ',username:'  Changed'+suffix+'  '},aToken);
    assert.equal(updated.fullName,'Updated A');
    assert.equal(updated.username,'changed'+suffix);
    assert.equal(updated.email,a.email);assert.equal(updated.role,'student');
    assert.deepEqual(Object.keys(updated).sort(),['_id','email','fullName','role','username']);
    const me=await call('/users/me','GET',null,aToken);
    assert.equal(me.username,updated.username);
    assert.equal((await User.findById(a._id).select('+profileUpdatedAt +profileUpdatedBy')).profileUpdatedBy.toString(),a._id.toString());
    await call('/users/me','PATCH',{fullName:'Unauthorized'},null,401);
    await call('/users/update/'+b._id,'PATCH',{fullName:'Forbidden'},aToken,403);
    await call('/users/update/'+b._id,'PATCH',{fullName:'Forbidden'},lib.accessToken,403);
    await call('/users/update/'+otherAdmin._id,'PATCH',{fullName:'Forbidden'},adminToken,403);
    await call('/users/update/not-an-id','PATCH',{fullName:'Invalid'},adminToken,400);
    await call('/users/update/'+new mongoose.Types.ObjectId(),'PATCH',{fullName:'Missing'},adminToken,404);
    for(const invalid of [{},{fullName:' '},{fullName:'x'.repeat(121)},{username:10},{username:'x'.repeat(81)},{role:'admin'},{email:'other@example.test'},{password:'Invalid123!'},{sessionId:'forged'},{resetTokenHash:'forged'},{isBlocked:true},{_id:String(b._id)},{$set:{role:'admin'}}]){
      await call('/users/me','PATCH',invalid,aToken,400);
      await call('/users/update/'+b._id,'PATCH',invalid,adminToken,400);
    }
    await call('/users/me','PATCH',{username:b.username.toUpperCase()},aToken,409);
    await call('/users/update/'+b._id,'PATCH',{username:updated.username},adminToken,409);
    const edited=await call('/users/update/'+b._id,'PATCH',{fullName:'Faculty Updated'},adminToken);
    assert.equal(edited.fullName,'Faculty Updated');assert.equal(edited.role,'faculty');
    const stored=await User.findById(b._id).select('+profileUpdatedAt +profileUpdatedBy');
    assert.equal(stored.profileUpdatedBy.toString(),admin._id.toString());
    assert.ok(stored.profileUpdatedAt instanceof Date);
    assert.ok(await stored.isPasswordCorrect(password));assert.equal(stored.email,b.email);
    assert.equal((await call('/users/me','PATCH',{fullName:'Admin Self'},adminToken)).fullName,'Admin Self');
    const attempt=target=>fetch(base+'/api/users/update/'+target,{method:'PATCH',headers:{'Content-Type':'application/json',Authorization:'Bearer '+adminToken},body:JSON.stringify({username:'raceprofile'+suffix})});
    const results=await Promise.all([attempt(a._id),attempt(b._id)]);
    assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
    assert.equal(await User.countDocuments({username:'raceprofile'+suffix}),1);
    await Promise.all(results.map(r=>r.text()));
    const cross=await fetch(base+'/api/users/me',{method:'PATCH',headers:{'Content-Type':'application/json',Authorization:'Bearer '+aToken,Origin:'https://foreign.example'},body:JSON.stringify({fullName:'No'})});
    assert.equal(cross.status,403);
  });
  await t.test('account status revokes credentials, preserves history and serializes circulation',async()=>{
    const {BorrowRecord}=await import('../src/models/borrowRecord.model.js');
    const {Request}=await import('../src/models/request.model.js');
    const a=await User.create({fullName:'Status Member',username:'status'+suffix,email:'status'+suffix+'@example.test',password});
    const admin=await User.create({fullName:'Status Admin',username:'statusadmin'+suffix,email:'statusadmin'+suffix+'@example.test',password,role:'admin'});
    const adminToken=(await call('/users/login','POST',{email:admin.email,password})).accessToken;
    const old=await call('/users/login','POST',{email:a.email,password});
    const endpoint='/users/status/'+a._id;
    const change=(isActive,token=adminToken,status=200)=>call(endpoint,'PATCH',{isActive},token,status);
    const post=async(path,body)=>fetch(base+'/api/users/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    await change(false,null,401);
    await change(false,old.accessToken,403);
    await change(false,lib.accessToken,403);
    await call('/users/status/'+admin._id,'PATCH',{isActive:false},adminToken,403);
    await call('/users/remove/'+admin._id,'DELETE',null,adminToken,403);
    await call('/users/status/not-an-id','PATCH',{isActive:false},adminToken,400);
    await call('/users/status/'+new mongoose.Types.ObjectId(),'PATCH',{isActive:false},adminToken,404);
    for(const invalid of [{},{isActive:'false'},{isActive:false,role:'admin'}])await call(endpoint,'PATCH',invalid,adminToken,400);
    const catalog=await call('/books/add-book','POST',{...book,isbn_no:book.isbn_no+'-status'},lib.accessToken,201);
    const pending=await call('/request/create','POST',{bookId:catalog._id,type:'issue'},old.accessToken);
    await change(false,adminToken,409);
    await call('/request/handle','PATCH',{reqId:pending._id,status:'approved'},lib.accessToken);
    await change(false,adminToken,409);
    const returning=await call('/request/create','POST',{bookId:catalog._id,type:'return'},old.accessToken);
    await call('/request/handle','PATCH',{reqId:returning._id,status:'approved'},lib.accessToken);
    const history=await BorrowRecord.findOne({user:a._id,book:catalog._id});
    assert.equal(history.status,'returned');
    assert.equal((await post('forgot-password',{email:a.email})).status,202);
    const resetToken=await mail.token(2);
    assert.equal((await change(false)).isActive,false);
    assert.equal((await change(false)).isActive,false);
    const inactive=await User.findById(a._id).select('+resetTokenHash +resetTokenExpiresAt +resetRequestedAt +accountStatusChangedBy');
    assert.equal(inactive.isActive,false);assert.equal(inactive.accountVersion,1);
    assert.equal(inactive.accountStatusChangedBy.toString(),admin._id.toString());
    for(const field of ['sessionId','refreshToken','resetTokenHash','resetTokenExpiresAt','resetRequestedAt'])assert.equal(inactive[field],undefined);
    assert.ok(await BorrowRecord.exists({_id:history._id,status:'returned'}));
    await call('/users/remove/'+a._id,'DELETE',null,adminToken,409);
    await call('/users/me','GET',null,old.accessToken,401);
    await call('/users/me','PATCH',{fullName:'Denied'},old.accessToken,401);
    await call('/books/get-all-books','GET',null,old.accessToken,401);
    await call('/request/create','POST',{bookId:catalog._id,type:'issue'},old.accessToken,401);
    await call('/users/refresh-token','POST',{refreshToken:old.refreshToken},null,401);
    await call('/users/login','POST',{email:a.email,password},null,401);
    assert.equal((await post('reset-password',{token:resetToken,newPassword:'OtherPassword123!'})).status,400);
    const suppressed=await post('forgot-password',{email:a.email});
    assert.equal(suppressed.status,202);
    assert.equal((await suppressed.json()).data,null);
    await new Promise(r=>setTimeout(r,300));
    assert.equal(mail.messages.length,3);
    assert.equal((await post('forgot-password',{email:a.email})).status,429);
    assert.equal((await change(true)).isActive,true);
    await call('/users/me','GET',null,old.accessToken,401);
    await call('/users/refresh-token','POST',{refreshToken:old.refreshToken},null,401);
    assert.equal((await post('reset-password',{token:resetToken,newPassword:'OtherPassword123!'})).status,400);
    const fresh=await call('/users/login','POST',{email:a.email,password});
    assert.equal((await User.findById(a._id)).accountVersion,2);
    const headers=token=>({'Content-Type':'application/json',Authorization:'Bearer '+token});
    const [disable,request]=await Promise.all([
      fetch(base+'/api'+endpoint,{method:'PATCH',headers:headers(adminToken),body:JSON.stringify({isActive:false})}),
      fetch(base+'/api/request/create',{method:'POST',headers:headers(fresh.accessToken),body:JSON.stringify({bookId:catalog._id,type:'issue'})})
    ]);
    const state=await User.findById(a._id);
    const req=await Request.findOne({user:a._id,book:catalog._id,status:'pending'});
    if(state.isActive===false){assert.equal(disable.status,200);assert.ok([401,403].includes(request.status));assert.equal(req,null);}
    else {assert.equal(disable.status,409);assert.equal(request.status,200);assert.ok(req);await call('/request/handle','PATCH',{reqId:req._id,status:'rejected'},lib.accessToken);await change(false);}
    await Promise.all([disable.text(),request.text()]);
    assert.equal((await User.findById(a._id)).isActive,false);
    await change(true);
    const loginRace=fetch(base+'/api/users/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:a.email,password})});
    const [loginResult]=await Promise.all([loginRace,change(false)]);
    assert.ok([200,401].includes(loginResult.status));
    const loginBody=await loginResult.json();
    if(loginResult.status===200)await call('/users/me','GET',null,loginBody.data.accessToken,401);
    const final=await User.findById(a._id);
    assert.equal(final.isActive,false);assert.equal(final.sessionId,undefined);assert.equal(final.refreshToken,undefined);
    assert.ok(await BorrowRecord.exists({_id:history._id,status:'returned'}));
    await call('/books/remove-book/'+catalog.isbn_no,'DELETE',null,lib.accessToken);
  });
  await t.test('request history survives competing decisions, archival and ownership checks',async()=>{
    const {Request}=await import('../src/models/request.model.js');
    const {BorrowRecord}=await import('../src/models/borrowRecord.model.js');
    const {Notification}=await import('../src/models/notification.model.js');
    const account=await User.create({fullName:'History Member',username:'history'+suffix,email:'history'+suffix+'@example.test',password});
    const token=(await call('/users/login','POST',{email:account.email,password})).accessToken;
    const b=await call('/books/add-book','POST',{...book,title:'History <Book>',isbn_no:book.isbn_no+'-history'},lib.accessToken,201);
    const headers=t=>({'Content-Type':'application/json',Authorization:'Bearer '+t});
    const creates=await Promise.all(Array.from({length:4},()=>fetch(base+'/api/request/create',{method:'POST',headers:headers(token),body:JSON.stringify({bookId:b._id,type:'issue'})})));
    assert.equal(creates.filter(r=>r.status===200).length,1);
    assert.equal(creates.filter(r=>r.status===409).length,3);
    const req=(await creates.find(r=>r.status===200).json()).data;
    await Promise.all(creates.filter(r=>r.status!==200).map(r=>r.text()));
    await call('/request/cancel/'+req._id,'DELETE',null,session.accessToken,403);
    const [approve,cancel]=await Promise.all([
      fetch(base+'/api/request/handle',{method:'PATCH',headers:headers(lib.accessToken),body:JSON.stringify({reqId:req._id,status:'approved'})}),
      fetch(base+'/api/request/cancel/'+req._id,{method:'DELETE',headers:headers(token)})
    ]);
    assert.equal([approve,cancel].filter(r=>r.status===200).length,1);
    const saved=await Request.findById(req._id);
    assert.ok(['approved','cancelled'].includes(saved.status));
    assert.ok(saved.decidedAt);assert.ok(saved.decidedBy);
    if(saved.status==='approved'){
        assert.equal(await BorrowRecord.countDocuments({user:account._id,book:b._id,status:'issued'}),1);
        assert.equal(await Notification.countDocuments({user:account._id}),1);
        const ret=await call('/request/create','POST',{bookId:b._id,type:'return'},token);
        await call('/request/handle','PATCH',{reqId:ret._id,status:'approved'},lib.accessToken);
    }else{
        assert.equal(await BorrowRecord.countDocuments({user:account._id,book:b._id}),0);
        assert.equal(await Notification.countDocuments({user:account._id}),0);
    }
    await Promise.all([approve.text(),cancel.text()]);
    const next=await call('/request/create','POST',{bookId:b._id,type:'issue'},token);
    await call('/request/handle','PATCH',{reqId:next._id,status:'rejected'},lib.accessToken);
    await call('/books/update-book/'+b._id,'PATCH',{title:'Renamed History Book'},lib.accessToken);
    await call('/books/remove-book/'+b.isbn_no,'DELETE',null,lib.accessToken);
    const own=await call('/request/my','GET',null,token);
    assert.equal(own.find(r=>r._id===req._id).bookTitle,'History <Book>');
    assert.ok(own.every(r=>r.status!=='pending'));
    assert.ok(!(await call('/request/my','GET',null,session.accessToken)).some(r=>r._id===req._id));
    const staff=await call('/request/all?status=rejected','GET',null,lib.accessToken);
    assert.ok(staff.some(r=>r._id===next._id && r.decidedByName==='CI Librarian'));
    assert.ok(staff.every(r=>r.status==='rejected' && !('password' in r.user)));
    await call('/request/all?status=invalid','GET',null,lib.accessToken,400);
    const admin=await User.create({fullName:'History Admin',username:'historyadmin'+suffix,email:'historyadmin'+suffix+'@example.test',password,role:'admin'});
    const adminToken=(await call('/users/login','POST',{email:admin.email,password})).accessToken;
    await call('/users/remove/'+account._id,'DELETE',null,adminToken,409);
    await call('/users/remove/'+librarian._id,'DELETE',null,adminToken,409);
    assert.equal((await call('/users/status/'+account._id,'PATCH',{isActive:false},adminToken)).isActive,false);
    assert.ok(await Request.exists({_id:next._id,status:'rejected'}));
  });
  await t.test('counter circulation preserves stock, pending decisions, staff attribution and member restrictions',async()=>{
    const {BorrowRecord}=await import('../src/models/borrowRecord.model.js');
    const {Request}=await import('../src/models/request.model.js');
    const {Notification}=await import('../src/models/notification.model.js');
    const {Book}=await import('../src/models/book.model.js');
    const owner=await User.findOne({email:student.email});
    const a=await User.create({fullName:'Counter Member',username:'counter'+suffix,email:'counter'+suffix+'@example.test',password,role:'faculty'});
    const inactive=await User.create({fullName:'Inactive Counter',username:'inactivecounter'+suffix,email:'inactivecounter'+suffix+'@example.test',password,isActive:false});
    const admin=await User.create({fullName:'Counter Admin',username:'counteradmin'+suffix,email:'counteradmin'+suffix+'@example.test',password,role:'admin'});
    const token=(await call('/users/login','POST',{email:a.email,password})).accessToken;
    const adminToken=(await call('/users/login','POST',{email:admin.email,password})).accessToken;
    const b=await call('/books/add-book','POST',{...book,isbn_no:book.isbn_no+'-counter',totalCopies:1},lib.accessToken,201);
    const data={memberId:String(a._id),bookId:b._id};
    const issue=(body=data,t=lib.accessToken,status=201)=>call('/borrow/counter/issue','POST',body,t,status);
    const members=await call('/borrow/counter/members','GET',null,lib.accessToken);
    assert.ok(members.some(m=>m._id===String(a._id)));
    assert.ok(!members.some(m=>[inactive._id,librarian._id,admin._id].map(String).includes(m._id)));
    assert.ok(members.every(m=>Object.keys(m).sort().join(',')==='_id,fullName,role,username'));
    await call('/borrow/counter/members','GET',null,token,403);
    await issue(data,token,403);await issue(data,adminToken,403);await issue(data,null,401);
    await issue({...data,dueDate:'2028-01-01'},lib.accessToken,400);
    await issue({...data,memberId:'bad'},lib.accessToken,400);
    await issue({...data,memberId:String(inactive._id)},lib.accessToken,403);
    await issue({...data,memberId:String(librarian._id)},lib.accessToken,403);
    const pending=await call('/request/create','POST',{bookId:b._id,type:'issue'},token);
    const start=Date.now();
    const issued=await issue();
    assert.equal(issued.resolvedRequestId,pending._id);
    assert.equal(issued.record.issuedBy,String(librarian._id));
    assert.equal(issued.record.issueSource,'counter');
    assert.ok(Date.parse(issued.record.dueDate)>=start+10*86400000&&Date.parse(issued.record.dueDate)<=Date.now()+10*86400000);
    assert.equal((await Request.findById(pending._id)).loan.toString(),issued.record._id);
    assert.equal((await Book.findById(b._id)).availableCopies,0);
    await issue(data,lib.accessToken,409);
    await issue({...data,memberId:String(owner._id)},lib.accessToken,400);
    const returning=await call('/request/create','POST',{bookId:b._id,type:'return'},token);
    await BorrowRecord.updateOne({_id:issued.record._id},{$set:{dueDate:new Date(Date.now()-49*3600000)}});
    const ret='/borrow/counter/return/'+issued.record._id;
    await call(ret,'PATCH',{memberId:String(owner._id)},lib.accessToken,404);
    await call(ret,'PATCH',{memberId:String(a._id)},token,403);
    const headers={'Content-Type':'application/json',Authorization:'Bearer '+lib.accessToken};
    const results=await Promise.all([
        fetch(base+'/api'+ret,{method:'PATCH',headers,body:JSON.stringify({memberId:String(a._id)})}),
        fetch(base+'/api/request/handle',{method:'PATCH',headers,body:JSON.stringify({reqId:returning._id,status:'approved'})})
    ]);
    assert.equal(results.filter(r=>r.status===200).length,1);
    await Promise.all(results.map(r=>r.text()));
    const returned=await BorrowRecord.findById(issued.record._id);
    assert.equal(returned.status,'returned');assert.equal(returned.fine,30);assert.equal(String(returned.returnedBy),String(librarian._id));
    assert.equal((await Request.findById(returning._id)).status,'approved');
    assert.equal((await Request.findById(returning._id)).loan.toString(),issued.record._id);
    assert.equal((await Book.findById(b._id)).availableCopies,1);
    assert.equal(await Notification.countDocuments({user:a._id}),2);
    const repeat=await issue();assert.equal(repeat.resolvedRequestId,null);
    const done=await call('/borrow/counter/return/'+repeat.record._id,'PATCH',{memberId:String(a._id)},lib.accessToken);
    assert.equal(done.resolvedRequestId,null);assert.equal(done.record.fine,0);
    assert.equal(await Request.countDocuments({user:a._id,book:b._id}),2);
    const again=await call('/request/create','POST',{bookId:b._id,type:'issue'},token);
    const race=await Promise.all([
      fetch(base+'/api/borrow/counter/issue',{method:'POST',headers,body:JSON.stringify(data)}),
      fetch(base+'/api/request/handle',{method:'PATCH',headers,body:JSON.stringify({reqId:again._id,status:'approved'})})
    ]);
    assert.equal(race.filter(r=>[200,201].includes(r.status)).length,1);
    await Promise.all(race.map(r=>r.text()));
    assert.equal(await BorrowRecord.countDocuments({user:a._id,book:b._id,status:'issued'}),1);
    assert.equal((await Book.findById(b._id)).availableCopies,0);
    assert.equal((await Request.findById(again._id)).status,'approved');
    const last=await BorrowRecord.findOne({user:a._id,book:b._id,status:'issued'});
    await call('/borrow/counter/return/'+last._id,'PATCH',{memberId:String(a._id)},lib.accessToken);
    await call('/books/remove-book/'+b.isbn_no,'DELETE',null,lib.accessToken);
    await issue(data,lib.accessToken,404);
  });
  await t.test('renewals enforce loan ownership, limit, overdue restrictions and atomic return conflicts',async()=>{
    const {BorrowRecord}=await import('../src/models/borrowRecord.model.js');
    const {Request}=await import('../src/models/request.model.js');
    const {Book}=await import('../src/models/book.model.js');
    const {Notification}=await import('../src/models/notification.model.js');
    const member=await User.create({fullName:'Renew Member',username:'renew'+suffix,email:'renew'+suffix+'@example.test',password,role:'faculty'});
    const token=(await call('/users/login','POST',{email:member.email,password})).accessToken;
    const b=await call('/books/add-book','POST',{...book,isbn_no:book.isbn_no+'-renew',totalCopies:1},lib.accessToken,201);
    const body={memberId:String(member._id),bookId:b._id};
    const issue=()=>call('/borrow/counter/issue','POST',body,lib.accessToken,201);
    const ret=id=>call('/borrow/counter/return/'+id,'PATCH',{memberId:body.memberId},lib.accessToken);
    const loan=(await issue()).record;
    const renewBody={bookId:b._id,type:'renew',loanId:loan._id};
    const renew=(status=200,data=renewBody,t=token)=>call('/request/create','POST',data,t,status);
    await renew(404,renewBody,session.accessToken);
    await renew(400,{bookId:b._id,type:'renew'});
    await renew(400,{...renewBody,dueDate:'2030-01-01'});
    const pending=await renew();
    assert.equal(pending.loan,loan._id);
    assert.equal(+new Date(pending.previousDueDate),+new Date(loan.dueDate));
    await renew(409);
    await call('/request/create','POST',{bookId:b._id,type:'return'},token,409);
    await call('/request/handle','PATCH',{reqId:pending._id,status:'approved'},token,403);
    await call('/request/handle','PATCH',{reqId:pending._id,status:'rejected'},lib.accessToken);
    const pendingReturn=await call('/request/create','POST',{bookId:b._id,type:'return'},token);
    await renew(409);
    await call('/request/cancel/'+pendingReturn._id,'DELETE',null,token);
    const req=await renew();
    const headers={'Content-Type':'application/json',Authorization:'Bearer '+lib.accessToken};
    const approvals=await Promise.all(Array.from({length:3},()=>fetch(base+'/api/request/handle',{method:'PATCH',headers,body:JSON.stringify({reqId:req._id,status:'approved'})})));
    assert.equal(approvals.filter(r=>r.status===200).length,1);
    assert.equal(approvals.filter(r=>r.status===404).length,2);
    await Promise.all(approvals.map(r=>r.text()));
    const saved=await BorrowRecord.findById(loan._id);
    assert.equal(saved.renewalCount,1);
    assert.equal(+saved.dueDate,+new Date(loan.dueDate)+10*86400000);
    assert.equal((await Book.findById(b._id)).availableCopies,0);
    const history=await Request.findById(req._id);
    assert.equal(history.status,'approved');assert.equal(+history.renewedDueDate,+saved.dueDate);assert.equal(String(history.decidedBy),String(librarian._id));
    assert.equal(await Notification.countDocuments({user:member._id,message:/renewal request has been approved/}),1);
    await renew(409);
    await ret(loan._id);
    const next=(await issue()).record;
    await renew(404);
    const nextBody={...renewBody,loanId:next._id};
    const nextReq=await renew(200,nextBody);
    await BorrowRecord.updateOne({_id:next._id},{$set:{dueDate:new Date(Date.now()-49*3600000)}});
    await call('/request/handle','PATCH',{reqId:nextReq._id,status:'approved'},lib.accessToken,409);
    assert.equal((await Request.findById(nextReq._id)).status,'pending');
    assert.equal((await BorrowRecord.findById(next._id)).renewalCount,0);
    await call('/request/cancel/'+nextReq._id,'DELETE',null,token);
    await renew(409,nextBody);
    assert.equal((await ret(next._id)).record.fine,30);
    const last=(await issue()).record;
    const raceReq=await renew(200,{...renewBody,loanId:last._id});
    const results=await Promise.all([
      fetch(base+'/api/request/handle',{method:'PATCH',headers,body:JSON.stringify({reqId:raceReq._id,status:'approved'})}),
      fetch(base+'/api/borrow/counter/return/'+last._id,{method:'PATCH',headers,body:JSON.stringify({memberId:body.memberId})})
    ]);
    assert.equal(results[1].status,200);
    await Promise.all(results.map(r=>r.text()));
    const final=await BorrowRecord.findById(last._id);
    const decision=await Request.findById(raceReq._id);
    assert.equal(final.status,'returned');assert.ok(['approved','cancelled'].includes(decision.status));
    assert.equal(final.renewalCount,decision.status==='approved'?1:0);
    assert.equal((await Book.findById(b._id)).availableCopies,1);
    const physical=(await issue()).record;
    const physicalReq=await renew(200,{...renewBody,loanId:physical._id});
    await ret(physical._id);
    assert.equal((await Request.findById(physicalReq._id)).status,'cancelled');
    assert.equal(await Request.countDocuments({user:member._id,status:'pending'}),0);
    await call('/books/remove-book/'+b.isbn_no,'DELETE',null,lib.accessToken);
  });
  await t.test('offline fine settlement validates permissions, receipt ownership and atomic uniqueness',async()=>{
    const {BorrowRecord}=await import('../src/models/borrowRecord.model.js');
    const {Notification}=await import('../src/models/notification.model.js');
    const {Book}=await import('../src/models/book.model.js');
    const a=await User.create({fullName:'Payment Member',username:'pay'+suffix,email:'pay'+suffix+'@example.test',password});
    const other=await User.create({fullName:'Payment Other',username:'payother'+suffix,email:'payother'+suffix+'@example.test',password});
    const admin=await User.create({fullName:'Payment Admin',username:'payadmin'+suffix,email:'payadmin'+suffix+'@example.test',password,role:'admin'});
    const memberToken=(await call('/users/login','POST',{email:a.email,password})).accessToken;
    const otherToken=(await call('/users/login','POST',{email:other.email,password})).accessToken;
    const adminToken=(await call('/users/login','POST',{email:admin.email,password})).accessToken;
    const catalog=await call('/books/add-book','POST',{...book,isbn_no:book.isbn_no+'-pay',totalCopies:2},lib.accessToken,201);
    const returned=async (user,fine)=>BorrowRecord.create({user:user._id,book:catalog._id,status:'returned',dueDate:new Date(Date.now()-86400000*4),returnDate:new Date(),fine});
    const cash=await returned(a,40),upi=await returned(a,20),duplicate=await returned(other,10),zero=await returned(a,0);
    const active=(await call('/borrow/counter/issue','POST',{memberId:String(a._id),bookId:catalog._id},lib.accessToken,201)).record;
    await BorrowRecord.updateOne({_id:active._id},{$set:{dueDate:new Date(Date.now()-49*3600000)}});
    const endpoint=id=>'/borrow/fines/'+id+'/settle';
    const settle=(id,body,t=lib.accessToken,status=201)=>call(endpoint(id),'POST',body,t,status);
    await call('/borrow/fines','GET',null,memberToken,403);
    await settle(cash._id,{method:'cash'},memberToken,403);
    await settle(cash._id,{method:'cash'},adminToken,403);
    await settle(cash._id,{method:'cash'},null,401);
    await settle('invalid',{method:'cash'},lib.accessToken,400);
    await settle(new mongoose.Types.ObjectId(),{method:'cash'},lib.accessToken,404);
    for(const bad of [{method:'card'},{method:'cash',reference:'123456789012'},{method:'upi'},{method:'upi',reference:'abc'},{method:'upi',reference:123456789012},{method:'cash',amount:1},{method:'cash',recordedBy:String(admin._id)}])await settle(cash._id,bad,lib.accessToken,400);
    await settle(zero._id,{method:'cash'},lib.accessToken,409);
    await settle(active._id,{method:'cash'},lib.accessToken,409);
    const headers={'Content-Type':'application/json',Authorization:'Bearer '+lib.accessToken};
    const race=await Promise.all(Array.from({length:4},()=>fetch(base+'/api'+endpoint(cash._id),{method:'POST',headers,body:JSON.stringify({method:'cash'})})));
    assert.equal(race.filter(r=>r.status===201).length,1);
    assert.equal(race.filter(r=>r.status===409).length,3);
    const receipt=(await race.find(r=>r.status===201).json()).data;
    await Promise.all(race.filter(r=>r.status!==201).map(r=>r.text()));
    assert.equal(receipt.amount,40);assert.equal(receipt.currency,'INR');assert.equal(receipt.method,'cash');assert.equal(receipt.recordedBy,String(librarian._id));assert.match(receipt.receiptId,/^PAY-/);
    assert.equal((await BorrowRecord.findById(cash._id)).fine,40);
    assert.equal(await Notification.countDocuments({user:a._id,message:/Fine payment of/}),1);
    await call('/borrow/fines/'+cash._id+'/receipt','GET',null,otherToken,404);
    await call('/borrow/fines/'+cash._id+'/receipt','GET',null,adminToken,404);
    await call('/borrow/fines/'+cash._id+'/receipt','GET',null,null,401);
    await call('/borrow/fines/'+upi._id+'/receipt','GET',null,memberToken,404);
    assert.deepEqual(await call('/borrow/fines/'+cash._id+'/receipt','GET',null,memberToken),receipt);
    assert.deepEqual(await call('/borrow/fines/'+cash._id+'/receipt','GET',null,lib.accessToken),receipt);
    const upiReceipt=await settle(upi._id,{method:'upi',reference:'000123456789'});
    assert.notEqual(upiReceipt.receiptId,receipt.receiptId);
    assert.equal(upiReceipt.reference,'000123456789');assert.equal(upiReceipt.amount,20);
    await settle(duplicate._id,{method:'upi',reference:'000123456789'},lib.accessToken,409);
    assert.equal((await BorrowRecord.findById(duplicate._id)).payment,undefined);
    assert.equal(await Notification.countDocuments({user:other._id,message:/Fine payment of/}),0);
    const personal=await call('/borrow/my-records','GET',null,memberToken);
    assert.equal(personal.find(r=>r._id===String(cash._id)).payment.receiptId,receipt.receiptId);
    assert.ok(!personal.some(r=>r._id===String(duplicate._id)));
    const staff=await call('/borrow/fines','GET',null,lib.accessToken);
    assert.ok(staff.some(r=>r._id===String(duplicate._id)&&!r.payment));
    assert.ok(!staff.some(r=>r._id===String(active._id)||r._id===String(zero._id)));
    assert.equal((await Book.findById(catalog._id)).availableCopies,1);
    await call('/borrow/counter/return/'+active._id,'PATCH',{memberId:String(a._id)},lib.accessToken);
    await call('/users/status/'+other._id,'PATCH',{isActive:false},adminToken);
    const inactivePayment=await settle(duplicate._id,{method:'cash'});
    assert.equal(inactivePayment.amount,10);
    await call('/books/remove-book/'+catalog.isbn_no,'DELETE',null,lib.accessToken);
    assert.equal((await call('/borrow/fines/'+cash._id+'/receipt','GET',null,memberToken)).bookTitle,catalog.title);
  });
  await t.test('bounded search validates query shape, stable pages, filters and authorization',async()=>{
    const {Book}=await import('../src/models/book.model.js');
    const {Request}=await import('../src/models/request.model.js');
    const prefix='PageTest '+suffix;
    const entries=await Book.insertMany(Array.from({length:15},(_,i)=>({title:prefix+' '+String(i%5),author:'Literal [a.*] '+suffix,isbn_no:'page'+suffix+'-'+i,branch:i<10?'CSE':'EE',edition:2,publish_year:2025,totalCopies:2,availableCopies:i<8?2:0,archived:i===14})));
    const headers={Authorization:'Bearer '+lib.accessToken};
    const query=async(path,token=lib.accessToken,status=200)=>{
        const r=await fetch(base+'/api'+path,{headers:token?{Authorization:'Bearer '+token}:{}});
        assert.equal(r.status,status,path);return r.json();
    };
    const q=encodeURIComponent(prefix);
    const first=await query('/books/search?q='+q+'&limit=5&page=1');
    const second=await query('/books/search?q='+q+'&limit=5&page=2');
    const third=await query('/books/search?q='+q+'&limit=5&page=3');
    assert.equal(first.pagination.total,14);assert.equal(first.pagination.totalPages,3);
    const ids=[...first.data,...second.data,...third.data].map(x=>x._id);
    assert.equal(new Set(ids).size,14);assert.ok(!ids.includes(String(entries[14]._id)));
    assert.deepEqual((await query('/books/search?q='+q+'&limit=5')).data.map(x=>x._id),first.data.map(x=>x._id));
    assert.deepEqual((await query('/books/search?q='+q+'&sort=titleDesc&limit=50')).data.map(x=>x._id),ids.slice().reverse());
    assert.equal((await query('/books/search?q='+q+'&branch=CSE&availability=available')).pagination.total,8);
    assert.equal((await query('/books/search?q='+q+'&branch=EE&availability=unavailable')).pagination.total,4);
    assert.equal((await query('/books/search?q='+encodeURIComponent('[a.*] '+suffix))).pagination.total,14);
    assert.equal((await query('/books/search?q='+encodeURIComponent('.*never-match-'+suffix))).pagination.total,0);
    assert.equal((await query('/books/search?q='+entries[0]._id)).pagination.total,1);
    assert.equal((await query('/books/detail/'+entries[0]._id)).data.title,entries[0].title);
    await query('/books/detail/'+entries[14]._id,lib.accessToken,404);
    await query('/books/detail/invalid',lib.accessToken,400);
    for(const bad of ['limit=51','limit=0','page=1001','page=-1','page=1.5','page=1&page=2','sort=constructor','q[$ne]=x','q=a&q=b','branch=unknown','availability=maybe','unknown=x','q='+('x'.repeat(101))])await query('/books/search?'+bad,lib.accessToken,400);
    await query('/books/search',null,401);
    const a=await User.create({fullName:prefix+' Member',username:'page'+suffix,email:'page'+suffix+'@example.test',password});
    const inactive=await User.create({fullName:prefix+' Inactive',username:'pageinactive'+suffix,email:'pageinactive'+suffix+'@example.test',password,isActive:false,role:'faculty'});
    const admin=await User.create({fullName:prefix+' Admin',username:'pageadmin'+suffix,email:'pageadmin'+suffix+'@example.test',password,role:'admin'});
    const at=(await call('/users/login','POST',{email:admin.email,password})).accessToken;
    const users=await query('/users/search?q='+q+'&limit=1',at);
    assert.equal(users.pagination.total,2);assert.equal(users.data.length,1);
    assert.ok(users.data.every(u=>!('password' in u)&&!('sessionId' in u)&&!('resetTokenHash' in u)));
    assert.equal((await query('/users/search?q='+q+'&role=faculty&status=inactive',at)).data[0]._id,String(inactive._id));
    await query('/users/search?role=admin',at,400);
    await query('/users/search',lib.accessToken,403);
    const req=await Request.create({user:a._id,book:entries[0]._id,type:'issue',bookTitle:entries[0].title,status:'pending'});
    const requests=await query('/request/search?q='+encodeURIComponent(a.fullName)+'&status=pending&type=issue');
    assert.equal(requests.pagination.total,1);assert.equal(requests.data[0]._id,String(req._id));
    assert.ok(!('password' in requests.data[0].user));
    await query('/request/search?status=all',lib.accessToken,400);
    await query('/request/search',at,403);
    await query('/request/search',session.accessToken,403);
    const old=await call('/books/get-all-books','GET',null,lib.accessToken);
    assert.ok(Array.isArray(old)&&old.some(r=>r._id===String(entries[0]._id)));
    await Request.deleteOne({_id:req._id});
    await Book.deleteMany({_id:{$in:entries.map(b=>b._id)}});
  });
  await call('/books/remove-book/'+book.isbn_no,'DELETE',null,lib.accessToken);
  await call('/users/logout','POST',{},session.accessToken);
});
