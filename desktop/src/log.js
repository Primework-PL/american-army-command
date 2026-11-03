// Plain-text log in the app's logs folder (menu: Help > Open logs folder). One file, rotated at 5 MB.
const {app}=require('electron');const fs=require('fs');const path=require('path');
let file=null;
function logFile(){
 if(file)return file;
 const dir=app.getPath('logs');fs.mkdirSync(dir,{recursive:true});file=path.join(dir,'main.log');
 try{if(fs.statSync(file).size>5*1024*1024)fs.renameSync(file,file+'.1');}catch{}
 return file;
}
function log(...parts){
 const line=new Date().toISOString()+' '+parts.map(p=>p instanceof Error?(p.stack||p.message):typeof p==='string'?p:JSON.stringify(p)).join(' ');
 if(!app.isPackaged)console.log(line);
 try{fs.appendFileSync(logFile(),line+'\n');}catch{}
}
module.exports={log,logFile};
