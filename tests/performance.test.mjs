import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { performance } from 'node:perf_hooks';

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
});
