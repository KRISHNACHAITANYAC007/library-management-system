import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import mongoose from 'mongoose';
import { Book } from '../src/models/book.model.js';

test('local catalog response time baseline', {timeout:90000}, async t => {
  assert.equal(process.env.MONGODB_URI,'mongodb://127.0.0.1:27017/library_ci?replicaSet=rs0');
  const server=spawn(process.execPath,['src/index.js'],{stdio:'inherit'});
  t.after(()=>server.kill());
  const base='http://127.0.0.1:'+(process.env.PORT||8000);
  let ready=false;
  for(let i=0;i<60;i++){
    try{if((await fetch(base)).ok){ready=true;break;}}catch{}
    await new Promise(r=>setTimeout(r,500));
  }
  assert.ok(ready);
  const suffix=Date.now();
  const email='perf'+suffix+'@example.test';
  const password='PerformanceTest123!';
  const post=(path,body)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const registered=await post('/api/users/register',{fullName:'Performance Test',username:'perf'+suffix,email,password});
  assert.equal(registered.status,201);
  await registered.text();
  const login=await post('/api/users/login',{email,password});
  assert.equal(login.status,200);
  const token=(await login.json()).data.accessToken;
  const read=async()=>{
    const start=performance.now();
    const r=await fetch(base+'/api/books/get-all-books',{headers:{Authorization:'Bearer '+token}});
    assert.equal(r.status,200);
    await r.json();
    return performance.now()-start;
  };
  await read();
  const times=[];
  for(let i=0;i<4;i++) times.push(...await Promise.all(Array.from({length:5},read)));
  times.sort((a,b)=>a-b);
  console.log('Catalog baseline: '+JSON.stringify({requests:times.length,concurrency:5,medianMs:Math.round((times[9]+times[10])/2),p95Ms:Math.round(times[18]),maxMs:Math.round(times[19])}));
  assert.equal(times.length,20);
  await mongoose.connect(process.env.MONGODB_URI);
  t.after(()=>mongoose.disconnect());
  await Book.insertMany(Array.from({length:250},(_,i)=>({title:'Load book '+i,author:'Load Author',isbn_no:'load-'+suffix+'-'+i,branch:'CSE',publish_year:2025,edition:1,totalCopies:2,availableCopies:2})));
  const load=[];
  const started=performance.now();
  for(let i=0;i<20;i++) load.push(...await Promise.all(Array.from({length:25},read)));
  load.sort((a,b)=>a-b);
  const elapsed=(performance.now()-started)/1000;
  const summary={requests:load.length,concurrency:25,catalogEntries:250,p50Ms:Math.round(load[249]),p95Ms:Math.round(load[474]),p99Ms:Math.round(load[494]),maxMs:Math.round(load.at(-1)),requestsPerSecond:Math.round(load.length/elapsed)};
  console.log('Populated catalog load: '+JSON.stringify(summary));
  assert.equal(load.length,500);
  assert.ok(summary.p95Ms<3000,'CI load p95 exceeds 3 seconds');
  const paged=async()=>{
    const start=performance.now();
    const r=await fetch(base+'/api/books/search?q=Load&branch=CSE&sort=title&limit=12&page=3',{headers:{Authorization:'Bearer '+token}});
    assert.equal(r.status,200);
    const result=await r.json();assert.equal(result.data.length,12);assert.equal(result.pagination.total,250);
    return performance.now()-start;
  };
  const pagedTimes=[];
  for(let i=0;i<20;i++)pagedTimes.push(...await Promise.all(Array.from({length:25},paged)));
  pagedTimes.sort((a,b)=>a-b);
  const pagedSummary={requests:pagedTimes.length,concurrency:25,returnedPerPage:12,catalogEntries:250,p95Ms:Math.round(pagedTimes[474]),maxMs:Math.round(pagedTimes.at(-1))};
  console.log('Paginated catalog load: '+JSON.stringify(pagedSummary));
  assert.equal(pagedTimes.length,500);assert.ok(pagedSummary.p95Ms<3000,'Paginated catalog p95 exceeds 3 seconds');
});
