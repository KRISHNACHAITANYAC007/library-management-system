import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
const docker=(...args)=>execFileSync('docker',args,{encoding:'utf8',timeout:180000}).trim();
const compose=(...args)=>docker('compose',...args);
const base='http://127.0.0.1:'+process.env.LIBRARY_PORT;
async function ready(){
    for(let i=0;i<60;i++){
        try{if((await fetch(base+'/health/ready',{signal:AbortSignal.timeout(3000)})).ok)return;}catch{}
        await new Promise(r=>setTimeout(r,1000));
    }
    assert.fail('Container readiness timeout');
}
async function call(path,method='GET',body,token,status=200){
    const r=await fetch(base+'/api'+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(20000)});
    assert.equal(r.status,status,path);
    return (await r.json()).data;
}
test('isolated Compose lifecycle, configuration security and persistent transactions',{timeout:300000},async()=>{
    assert.equal(process.env.COMPOSE_PROJECT_NAME,'library_docker_ci');
    assert.equal(process.env.LIBRARY_PORT,'18000');
    await ready();
    assert.equal((await fetch(base+'/health/live')).status,200);
    const app=compose('ps','-q','app'),mongo=compose('ps','-q','mongo');
    const inspect=id=>JSON.parse(docker('inspect',id))[0];
    const cfg=inspect(app);
    assert.equal(compose('exec','-T','app','id','-u'),'1000');
    assert.equal(cfg.HostConfig.ReadonlyRootfs,true);
    assert.ok(cfg.HostConfig.CapDrop.includes('ALL'));
    assert.ok(cfg.HostConfig.SecurityOpt.some(s=>s.startsWith('no-new-privileges')));
    assert.ok(cfg.Config.Env.every(s=>!/^((ACCESS|REFRESH)_TOKEN_SECRET|SMTP_PASSWORD)=/.test(s)));
    assert.equal(cfg.HostConfig.PortBindings['8000/tcp'][0].HostIp,'127.0.0.1');
    assert.ok(!Object.keys(inspect(mongo).HostConfig.PortBindings||{}).length);
    assert.equal(inspect(mongo).NetworkSettings.Networks.library_docker_ci_database!==undefined,true);
    assert.equal(JSON.parse(docker('network','inspect','library_docker_ci_database'))[0].Internal,true);
    compose('exec','-T','app','sh','-c','test ! -e /app/.env && test ! -e /app/.secrets && test ! -e /app/.git && test ! -e /app/tests && test -r /run/secrets/access_token');
    const primary=compose('exec','-T','mongo','mongosh','--quiet','--eval','if(!db.hello().isWritablePrimary) quit(1); print(rs.conf().members[0].host)');
    assert.equal(primary,'mongo:27017');
    const password=randomBytes(18).toString('hex'),suffix=Date.now();
    const member={fullName:'Docker CI Member',username:'docker'+suffix,email:'docker'+suffix+'@example.test',password};
    await call('/users/register','POST',member,null,201);
    const token=(await call('/users/login','POST',{email:member.email,password})).accessToken;
    const librarian={fullName:'Docker CI Librarian',username:'lib'+suffix,email:'lib'+suffix+'@example.test',password,role:'librarian'};
    // Direct fixture setup only against the explicitly isolated local database.
    compose('exec','-T','app','node','--input-type=module','-e',
        'import mongoose from "mongoose"; import {User} from "./src/models/user.model.js"; if(process.env.MONGODB_URI!=="mongodb://mongo:27017/library_local?replicaSet=rs0")process.exit(1); await mongoose.connect(process.env.MONGODB_URI); await User.create(JSON.parse(process.argv[1])); await mongoose.disconnect();',JSON.stringify(librarian));
    let staff=(await call('/users/login','POST',{email:librarian.email,password})).accessToken;
    const book=await call('/books/add-book','POST',{title:'Docker Fixture',author:'CI',isbn_no:'docker'+suffix,branch:'CSE',publish_year:2026,totalCopies:1},staff,201);
    const req=await call('/request/create','POST',{bookId:book._id,type:'issue'},token);
    await call('/request/handle','PATCH',{reqId:req._id,status:'approved'},staff);
    assert.equal((await call('/books/detail/'+book._id,'GET',null,token)).availableCopies,0);
    assert.equal((await call('/borrow/my-issued','GET',null,token)).length,1);
    await call('/request/handle','PATCH',{reqId:req._id,status:'approved'},staff,404);
    // A real database outage leaves liveness healthy and readiness unavailable.
    compose('stop','mongo');
    let unavailable=false;
    for(let i=0;i<30;i++){
        try{const r=await fetch(base+'/health/ready',{signal:AbortSignal.timeout(4000)});if(r.status===503){unavailable=true;break;}}catch{}
        await new Promise(r=>setTimeout(r,500));
    }
    assert.ok(unavailable,'readiness must fail during database outage');
    assert.equal((await fetch(base+'/health/live',{signal:AbortSignal.timeout(3000)})).status,200);
    compose('start','mongo');
    await ready();
    assert.equal((await call('/books/detail/'+book._id,'GET',null,token)).availableCopies,0);
    const rejected=await fetch(base+'/api/users/login?probe=PRIVATE_LOG_QUERY',{method:'POST',headers:{'Content-Type':'application/json','X-Request-ID':'PRIVATE_LOG_HEADER',Cookie:'fixture=PRIVATE_LOG_COOKIE'},body:JSON.stringify({email:member.email,password:'PRIVATE_LOG_PASSWORD'})});
    assert.equal(rejected.status,401);
    const id=rejected.headers.get('x-request-id');assert.match(id,/^[0-9a-f-]{36}$/);
    compose('stop','app');
    assert.equal(inspect(app).State.ExitCode,0,'graceful application stop');
    const raw=compose('logs','--no-color','--no-log-prefix','app');
    for(const secret of [password,member.email,member.fullName,member.username,librarian.email,librarian.fullName,librarian.username,token,staff,book._id,req._id,'PRIVATE_LOG_'])assert.ok(!raw.includes(secret),'container logs expose sensitive fixture data');
    const logs=raw.split('\n').filter(l=>l.startsWith('{')).map(l=>JSON.parse(l));
    assert.ok(logs.some(l=>l.event==='auth.operation'&&l.requestId===id&&l.outcome==='denied'));
    assert.ok(logs.some(l=>l.event==='circulation.committed'&&l.operation==='approved'));
    assert.ok(logs.some(l=>l.event==='health.readiness'&&l.outcome==='unavailable'));
    assert.ok(logs.filter(l=>l.event==='health.readiness'&&l.outcome==='ready').length>=2);
    assert.ok(logs.some(l=>l.event==='server.shutdown_started'));
    assert.ok(logs.some(l=>l.event==='server.shutdown_completed'));
    compose('down'); // deliberately retain named volumes
    compose('up','-d','--wait','--wait-timeout','120');
    await ready();
    const fresh=(await call('/users/login','POST',{email:member.email,password})).accessToken;
    staff=(await call('/users/login','POST',{email:librarian.email,password})).accessToken;
    assert.equal((await call('/borrow/my-issued','GET',null,fresh)).length,1);
    assert.equal((await call('/books/detail/'+book._id,'GET',null,fresh)).availableCopies,0);
    const ret=await call('/request/create','POST',{bookId:book._id,type:'return'},fresh);
    await call('/request/handle','PATCH',{reqId:ret._id,status:'approved'},staff);
    assert.equal((await call('/books/detail/'+book._id,'GET',null,fresh)).availableCopies,1);
    assert.equal((await call('/borrow/my-issued','GET',null,fresh)).length,0);
    assert.equal((await call('/request/my','GET',null,fresh)).filter(r=>r.status==='approved').length,2);
    console.log('Docker lifecycle, restart, persistence, circulation and isolation verified');
});
