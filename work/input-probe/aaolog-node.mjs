// Where the Node services (game servers, Discord bot) write their aaolog.mjs lines.
// With AAC_LOG_DIR set (the VDS: /var/log/aao285): <dir>/<service>/<stream>.log, and ERROR / FATAL also on stderr so
// the journal still shows them. Without it (local runs, tests): every line on stdout, or nowhere with stdout:false
// (the game server already prints the same events as text; self-hosted servers keep a clean console).
// Lines are collected and appended in one write every 100 ms (and at exit), so a burst of events costs the 64-tick
// game loop one short file append, not one per line. Each append opens the file again: logrotate needs no signal.
import fs from 'node:fs';
import path from 'node:path';
import {createLogger,LEVELS} from './aaolog.mjs';

const safe=name=>String(name).replace(/[^A-Za-z0-9_.-]/g,'_');
export function fileSink(directory,service,{interval=100}={}){
 const pending=new Map();let timer=null;const made=new Set();
 const flush=()=>{
  timer=null;
  for(const [file,lines] of pending){
   pending.delete(file);
   try{
    const dir=path.dirname(file);if(!made.has(dir)){fs.mkdirSync(dir,{recursive:true});made.add(dir);}
    fs.appendFileSync(file,lines.join(''));
   }catch(error){made.clear();try{process.stderr.write(`aaolog: cannot write ${file} (${error.message})\n`);}catch{}}
  }
 };
 const write=(line,record,stream)=>{
  const file=path.join(directory,safe(service),safe(stream)+'.log');
  let lines=pending.get(file);if(!lines)pending.set(file,lines=[]);
  lines.push(line);
  if(LEVELS[record.level]>=LEVELS.ERROR){try{process.stderr.write(line);}catch{}flush();return;}
  if(!timer){timer=setTimeout(flush,interval);timer.unref?.();}
 };
 process.on('exit',flush);
 return Object.assign(write,{flush});
}
// The logger of one service: serverLogger('game-pl1'), serverLogger('discord-bot').
export function serverLogger(service,{stream='app',version=null,level=process.env.AAC_LOG_LEVEL||'INFO',directory=process.env.AAC_LOG_DIR||'',stdout=true}={}){
 const write=directory?fileSink(directory,service):stdout?line=>{try{process.stdout.write(line);}catch{}}:(line,record)=>{if(record.level==='FATAL'){try{process.stderr.write(line);}catch{}}};
 const logger=createLogger({service:safe(service),stream,platform:'server',version,level,write});
 logger.flush=()=>write.flush?.();
 return logger;
}
