import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';
import mongoose from 'mongoose';

test('isolated production-mode startup, headers, refresh race and shutdown',{timeout:60000},async t=>{
  assert.equal(process.env.MONGODB_URI,'mongodb://127.0.0.1:27017/library_ci?replicaSet=rs0');
  const env={...process.env,NODE_ENV:'production',PUBLIC_ORIGIN:'https://library.example',PORT:'8001',
    MONGODB_URI:'mongodb://127.0.0.1:27017/library_deploy_ci?replicaSet=rs0',
    ACCESS_TOKEN_SECRET:randomBytes(32).toString('hex'),REFRESH_TOKEN_SECRET:randomBytes(32).toString('hex'),
    ACCESS_TOKEN_EXPIRY:'15m',REFRESH_TOKEN_EXPIRY:'7d',TRUST_PROXY:'0'};
  const server=spawn(process.execPath,['src/index.js'],{env,stdio:'inherit'});
  const exited=once(server,'exit');
  t.after(()=>{if(server.exitCode===null)server.kill('SIGKILL');});
  const base='http://127.0.0.1:8001';
  let ready=false;
  for(let i=0;i<50;i++){try{if((await fetch(base+'/health/ready')).ok){ready=true;break;}}catch{} await new Promise(r=>setTimeout(r,300));}
  assert.ok(ready);
  const call=(path,body,headers={})=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',Origin:env.PUBLIC_ORIGIN,...headers},body:JSON.stringify(body)});
  const account={fullName:'Deployment Fixture',username:'deploy'+Date.now(),email:'deploy'+Date.now()+'@example.test',password:'FixturePassword123!'};
  assert.equal((await call('/api/users/register',account)).status,201);
  const login=await call('/api/users/login',{email:account.email,password:account.password});
  assert.equal(login.status,200);
  assert.equal(login.headers.get('strict-transport-security'),'max-age=31536000');
  const cookies=login.headers.getSetCookie();
  assert.equal(cookies.length,2);
  for(const cookie of cookies){assert.match(cookie,/; Secure/i);assert.match(cookie,/; HttpOnly/i);assert.match(cookie,/; SameSite=Lax/i);}
  const tokens=(await login.json()).data;
  const attempts=await Promise.all(Array.from({length:2},()=>call('/api/users/refresh-token',{refreshToken:tokens.refreshToken})));
  assert.deepEqual(attempts.map(x=>x.status).sort(),[200,401]);
  const rotated=(await attempts.find(x=>x.ok).json()).data;
  const denied=await call('/api/users/logout',{}, {Origin:'https://untrusted.example',Authorization:'Bearer '+rotated.accessToken});
  assert.equal(denied.status,403);
  const ok=await call('/api/users/logout',{}, {Authorization:'Bearer '+rotated.accessToken});
  assert.equal(ok.status,200);
  server.kill('SIGTERM');
  assert.deepEqual(await exited,[0,null]);
});
test('readiness fails closed without a database connection',async t=>{
  const {app}=await import('../src/app.js');
  assert.equal(mongoose.connection.readyState,0);
  const server=app.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base='http://127.0.0.1:'+server.address().port;
  assert.equal((await fetch(base+'/health/live')).status,200);
  assert.equal((await fetch(base+'/health/ready')).status,503);
});
