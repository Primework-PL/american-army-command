// Multiplayer check as it runs in production: the dedicated server under Node (aa-server.mjs) and one browser player
// joining it by relay address (browser-run-play.mjs). Prints one JSON line shaped like browser-run-play's result
// ({status, logs, server}) so browser-advance.py can drive translation from whichever side stops first.
// Usage: node run-dedicated-join.mjs <out dir>   (env: AAC_GAME_ROOT, AAC_SERVER_MAP, AAC_ACTIONS for the player)
import {spawn,spawnSync} from 'node:child_process';
const out=process.argv[2]||'.';const here=new URL('.',import.meta.url).pathname;
const map=process.env.AAC_SERVER_MAP||'Urban_Assault';
const server=spawn('node',[here+'aa-server.mjs','--map',map,'--name','AAC Loop Test'],{env:process.env,stdio:['pipe','pipe','pipe']});
const lines=[];let address=null,serverError=null,exited=false;
let capture=null;const take=chunk=>{for(const line of String(chunk).split('\n')){if(!line)continue;lines.push(line);if(capture&&!/resolve |ticks\/s/.test(line))capture.push(line);if(lines.length>400)lines.shift();
 const m=/server running at (\d+\.\d+\.\d+\.\d+):1716/.exec(line);if(m)address=m[1];
 const e=/^(Server failed to start|Server stopped): (.*)$/.exec(line);if(e)serverError=e[2];}};
server.stdout.on('data',take);server.stderr.on('data',take);server.on('exit',()=>{exited=true;});
const deadline=Date.now()+15*60000;
while(!address&&!serverError&&!exited&&Date.now()<deadline)await new Promise(r=>setTimeout(r,1000));
const finish=result=>{try{server.kill('SIGINT');}catch{}console.log(JSON.stringify(result));process.exit(0);};
const serverLogs=()=>lines.filter(l=>!/\(\d+ players\)$/.test(l)).slice(-40);
if(!address)finish({status:'Game stopped: server '+(serverError||'did not start'),side:'server',logs:serverLogs()});
// AAC_SERVER_QUERIES (';'-separated console commands) run on the server every AAC_SERVER_QUERY_EVERY seconds (default
// 30) while the player is connected; their output lines come back in server.queries.
const queries=[];const serverQueries=(process.env.AAC_SERVER_QUERIES||'').split(';').map(x=>x.trim()).filter(Boolean);let queryTimer=null;
if(serverQueries.length){const started=Date.now();const ask=()=>{const t=Math.round((Date.now()-started)/1000);queries.push('--- t='+t+'s');capture=queries;for(const q of serverQueries)server.stdin.write(q+'\n');setTimeout(()=>{capture=null;},2000);};
 queryTimer=setInterval(ask,Number(process.env.AAC_SERVER_QUERY_EVERY||30)*1000);}
const {spawn:spawnAsync}=await import('node:child_process');
const r=await new Promise(res=>{const c=spawnAsync('node',[here+'browser-run-play.mjs',out,address,process.env.AAC_WAIT||'420'],{env:process.env});let stdout='',stderr='';c.stdout.on('data',d=>stdout+=d);c.stderr.on('data',d=>stderr+=d);c.on('exit',(status,signal)=>res({stdout,stderr,status,signal}));});
clearInterval(queryTimer);
const line=(r.stdout||'').trim().split('\n').pop()||JSON.stringify({status:'client runner gave no result (exit '+r.status+(r.signal?' '+r.signal:'')+')',logs:[(r.stderr||'').slice(-1500)]});let client={};try{client=JSON.parse(line);}catch{client={status:'client runner failed',logs:[(r.stderr||'').slice(-800)]};}
await new Promise(r=>setTimeout(r,1500));
// The server's stop wins (it is what every player depends on); otherwise the player's status.
if(serverError)finish({status:'Game stopped: '+serverError,side:'server',logs:serverLogs(),client:{status:client.status,grep:client.grep}});
finish({...client,side:'client',server:{address,logs:serverLogs(),queries}});
