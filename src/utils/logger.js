import {randomUUID} from "node:crypto";
import {performance} from "node:perf_hooks";

// Positive allowlist: never serialize an Error, request, response, URL, user, or arbitrary metadata.
const routes={
    users:["search","me","update/:id","status/:id","register","login","refresh-token","forgot-password","reset-password","logout","all-users","add","remove/:id","change-password"],
    books:["search","detail/:id","add-book","remove-book/:isbn","update-book/:id","get-all-books","user-books","overdue-books","due-soon-books"],
    borrow:["fines","fines/:id/settle","fines/:id/receipt","counter/members","counter/issue","counter/return/:id","issue","return/:id","my-records","my-issued","my-overdue","my-due-soon","issued-records","all-records","overdue","due-soon"],
    request:["search","create","my","cancel/:id","all","handle"],
    notification:["loadNotifications",":id"],
    dashboard:["stats"]
};
const templates=Object.entries(routes).flatMap(([group,items])=>items.map(item=>"/api/"+group+"/"+item));
const patterns=templates.map(route=>[route,new RegExp("^"+route.split("/").map(p=>p.startsWith(":")?"[^/]+":p).join("/")+"/?$","i")]);
const routeNames=new Set([...templates,"/health/live","/health/ready","asset","page","unmatched"]);
const methods=new Set(["GET","HEAD","POST","PATCH","PUT","DELETE","OPTIONS","OTHER"]);
const events=new Set(["http.request","http.error","auth.operation","circulation.operation","circulation.committed","account.operation","recovery.delivery_failed","recovery.dispatch_failed","database.connected","database.disconnected","database.error","database.initialized","health.readiness","server.started","server.startup_failed","server.shutdown_started","server.shutdown_completed","server.shutdown_failed","container.startup_failed"]);
const outcomes=new Set(["success","accepted","denied","failed","aborted","ready","unavailable"]);
const operations=new Set(["register","login","refresh","logout","password_change","recovery_request","password_reset","account_status","request_create","request_decision","request_cancel","issue","return","fine_settlement","issue_requested","return_requested","renew_requested","approved","rejected"]);
const reasons=new Set(["request_failed","response_interrupted","database_unavailable","database_error","configuration_or_database","listen_error","shutdown_timeout","shutdown_error","secret_configuration"]);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function writeLog(event,fields={}){
    if(!events.has(event))return;
    const record={timestamp:new Date().toISOString(),level:"info",event};
    if(fields.level==="warn"||fields.level==="error")record.level=fields.level;
    if(typeof fields.requestId==="string"&&uuid.test(fields.requestId))record.requestId=fields.requestId;
    if(routeNames.has(fields.route))record.route=fields.route;
    if(methods.has(fields.method))record.method=fields.method;
    if(Number.isInteger(fields.status)&&fields.status>=100&&fields.status<=599)record.status=fields.status;
    if(Number.isFinite(fields.durationMs)&&fields.durationMs>=0)record.durationMs=Math.round(fields.durationMs*100)/100;
    if(outcomes.has(fields.outcome))record.outcome=fields.outcome;
    if(operations.has(fields.operation))record.operation=fields.operation;
    if(reasons.has(fields.reason))record.reason=fields.reason;
    if(Number.isInteger(fields.port)&&fields.port>=1&&fields.port<=65535)record.port=fields.port;
    const stream=record.level==="error"||record.level==="warn"?process.stderr:process.stdout;
    stream.write(JSON.stringify(record)+"\n");
}
export function routeLabel(path){
    if(typeof path!=="string")return "unmatched";
    for(const [name,pattern] of patterns)if(pattern.test(path))return name;
    if(/^\/health\/(live|ready)\/?$/i.test(path))return path.toLowerCase().replace(/\/$/,"");
    if(/^\/api(?:\/|$)/i.test(path))return "unmatched";
    if(/^\/assets(?:\/|$)/i.test(path)||/\.(css|js|png|jpe?g|svg|ico|woff2?)$/i.test(path))return "asset";
    if(path==="/"||/\.html$/i.test(path))return "page";
    return "unmatched";
}
const auth=new Map(Object.entries({
    "/api/users/register":"register","/api/users/login":"login","/api/users/refresh-token":"refresh",
    "/api/users/logout":"logout","/api/users/change-password":"password_change",
    "/api/users/forgot-password":"recovery_request","/api/users/reset-password":"password_reset"
}));
const circulation=new Map(Object.entries({
    "/api/request/create":"request_create","/api/request/handle":"request_decision","/api/request/cancel/:id":"request_cancel",
    "/api/borrow/issue":"issue","/api/borrow/return/:id":"return","/api/borrow/counter/issue":"issue",
    "/api/borrow/counter/return/:id":"return","/api/borrow/fines/:id/settle":"fine_settlement"
}));
export function requestLogging(req,res,next){
    const requestId=randomUUID(),route=routeLabel(req.path),method=methods.has(req.method)?req.method:"OTHER";
    req.requestId=requestId;
    res.setHeader("X-Request-ID",requestId);
    const start=performance.now();
    let recorded=false;
    function complete(aborted){
        if(recorded)return;recorded=true;
        const status=aborted?499:res.statusCode;
        const outcome=aborted?"aborted":status===202?"accepted":status>=500?"failed":status>=400?"denied":"success";
        const level=status>=500?"error":status>=400?"warn":"info";
        const fields={requestId,route,method,status,outcome,level,durationMs:performance.now()-start};
        writeLog("http.request",fields);
        if(["POST","PATCH","DELETE"].includes(method)){
            if(auth.has(route))writeLog("auth.operation",{...fields,operation:auth.get(route)});
            if(circulation.has(route))writeLog("circulation.operation",{...fields,operation:circulation.get(route)});
            if(route==="/api/users/status/:id")writeLog("account.operation",{...fields,operation:"account_status"});
        }
    }
    res.once("finish",()=>complete(false));res.once("close",()=>complete(!res.writableFinished));
    next();
}
