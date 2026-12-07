import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import mongoose from 'mongoose';
import { User } from '../src/models/user.model.js';

test('fresh server, pages, assets and authenticated catalog lifecycle', {timeout: 90000}, async t => {
  assert.match(process.env.MONGODB_URI || '', /^mongodb:\/\/127\.0\.0\.1:27017\/library_ci$/);
  const server = spawn(process.execPath, ['src/index.js'], {stdio: 'inherit'});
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
  assert.equal(files.length,26);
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
  const known = new Set(['about_us.html','contact-us.html','help.html','overdue_books.html']);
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
  await call('/books/remove-book/'+book.isbn_no,'DELETE',null,lib.accessToken);
  await call('/users/logout','POST',{},session.accessToken);
});
