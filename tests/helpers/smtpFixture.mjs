import net from "node:net";
import assert from "node:assert/strict";

// Loopback-only isolated SMTP sink. Never sends a real message or logs its body.
export async function smtpFixture(t, origin) {
    const messages = [], sockets = new Set();
    const server = net.createServer(socket => {
        sockets.add(socket); socket.on("close",()=>sockets.delete(socket)); socket.on("error",()=>{});
        socket.setEncoding("utf8");
        let buffer="", receiving=false, message="";
        socket.write("220 fixture ESMTP\r\n");
        socket.on("data",chunk=>{
            buffer+=chunk;
            let at;
            while((at=buffer.indexOf("\r\n"))>=0){
                const line=buffer.slice(0,at);buffer=buffer.slice(at+2);
                if(receiving){
                    if(line==="."){receiving=false;messages.push(message);message="";socket.write("250 accepted\r\n");}
                    else message+=line+"\r\n";
                }else if(/^EHLO |^HELO /i.test(line))socket.write("250 fixture\r\n");
                else if(/^MAIL FROM:|^RCPT TO:/i.test(line))socket.write("250 OK\r\n");
                else if(line==="DATA"){receiving=true;socket.write("354 end with dot\r\n");}
                else if(line==="QUIT"){socket.end("221 bye\r\n");}
                else socket.write("250 OK\r\n");
            }
        });
    });
    await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
    t.after(()=>{for(const socket of sockets)socket.destroy();return new Promise(resolve=>server.close(resolve));});
    return {messages,env:{...process.env,NODE_ENV:"test",PASSWORD_RECOVERY_ENABLED:"1",PUBLIC_ORIGIN:origin,SMTP_HOST:"127.0.0.1",SMTP_PORT:String(server.address().port),SMTP_FROM:"library@example.test",SMTP_SECURE:"0",SMTP_ALLOW_INSECURE_LOCAL:"1"},
        async token(index=0){
            for(let i=0;i<100 && !messages[index];i++)await new Promise(r=>setTimeout(r,50));
            assert.ok(messages[index],"Expected fixture email");
            const raw=messages[index];
            const decoded=/Content-Transfer-Encoding: base64/i.test(raw) ? Buffer.from(raw.split("\r\n\r\n").slice(1).join("\r\n\r\n"),"base64").toString("utf8") : raw.replace(/=\r\n/g,"").replace(/=([0-9A-F]{2})/g,(_,h)=>String.fromCharCode(parseInt(h,16)));
            const token=decoded.match(/#token=([a-f0-9]{64})/)?.[1];
            assert.equal(typeof token,"string","Fixture link missing");
            return token;
        }};
}
