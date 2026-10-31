import assert from 'node:assert/strict';
import {createFileSearch,writeFindData} from './find-files.mjs';
const view=new DataView(new ArrayBuffer(640)),root='C:\\AA285',directories=[root,root+'\\System',root+'\\Cache'];
const manifest={'System/Core.u':12,'System/ENGINE.U':4294967301,'System/not.u.backup':1,'System/sub/hidden.u':2,'System/zażółć.txt':3};
const s=createFileSearch({manifest,directories,root,resolveDirectory:p=>directories.find(d=>d.toLowerCase()===p.replaceAll('/','\\').toLowerCase()),writeData:item=>writeFindData(view,16,item)});
let a=s.first('C:/AA285/System/*.u');assert.equal(a.matches,2);assert.equal(a.item.name,'Core.u');assert.equal(view.getUint32(48,true),12);
const b=s.first('C:/AA285/System/*.txt');assert.equal(b.item.name,'zażółć.txt');assert.equal(s.handles.size,2);
let n=s.next(a.value);assert.equal(n.item.name,'ENGINE.U');assert.equal(view.getUint32(44,true),1);assert.equal(view.getUint32(48,true),5);assert.equal(view.getUint32(16,true),0x20);
assert.equal(s.next(a.value).error,18);assert.equal(s.close(a.value).value,1);assert.equal(s.next(a.value).error,6);assert.equal(s.close(a.value).error,6);assert.equal(s.close(b.value).value,1);
assert.equal(s.first('C:/AA285/Cache/*.tmp').error,2);assert.equal(s.first('C:/outside/*.u').error,3);
const c=s.first('C:/AA285/*.*');assert.equal(c.matches,2);assert.equal(c.item.directory,true);assert.equal(view.getUint32(16,true),0x10);s.close(c.value);
assert.throws(()=>s.first('C:/AA285/System/?.u'),/Unsupported/);assert.equal(s.handles.size,0);
console.log('PASS: enumeration, case, Unicode, 64-bit sizes, independent cursors, close, exhaustion, empty/missing directories and rejected unsupported masks');

const names=[];const stemSearch=createFileSearch({manifest:{'System/Core.u':1,'System/CORE.dll':2,'System/Core':0,'System/Core.extra.int':3,'System/CoreOther.u':4,'System/sub/Core.u':5,'System/A+B.int':6,'System/AAAB.int':7},directories,root,resolveDirectory:()=>root+'\\System',writeData:item=>names.push(item.name)});
const stem=stemSearch.first('Core.*');assert.equal(stem.matches,4);while(stemSearch.next(stem.value).error===0){}assert.deepEqual(names,['Core.u','CORE.dll','Core','Core.extra.int']);assert.equal(stemSearch.close(stem.value).value,1);
assert.equal(stemSearch.first('A+B.*').item.name,'A+B.int');
console.log('PASS: literal stem wildcard, extensionless stem, multiple extensions, case, literal regex characters and directory isolation');
