import {cappedLog} from './capped-log.mjs';
import {createPageCache} from './paged-files.mjs';
import {createKeyState} from './key-state.mjs';
import {createRegistry} from './registry.mjs';
import {iswspace,wcsupr} from './wide-ctype.mjs';
import {inspectPointerCatch} from './exception-plan.mjs';
import {wcsncmp16} from './wcsncmp.mjs';
import {sleepGuest} from './guest-sleep.mjs';
import {inetAddrXP} from './inet-addr.mjs';
import {sortGuestRecords} from './guest-sort.mjs';
import {swprintfStrings} from './swprintf.mjs';
import {vsprintfBytes} from './vsprintf.mjs';
import {createWinsock,closedNetwork} from './winsock.mjs';
import {KEYS,keyLParam,MOUSE} from './live-input.mjs';
import {createEntryTrace} from './entry-trace.mjs';
import {writeLocalSystemTime} from './system-time.mjs';
import {createGuestHeap} from './guest-heap.mjs';
import {strtol32} from './strtol.mjs';
import {strtodDecimal} from './strtod.mjs';
import {installCtype,asciiCtype} from './crt-ctype.mjs';
import {strchr} from './strchr.mjs';
import {createTextReader} from './crt-text.mjs';
import {strncat} from './strncat.mjs';
import {strncmp} from './strncmp.mjs';
import {wcstombsAscii} from './wcstombs.mjs';
import {createDirect3D9} from './direct3d9.mjs';
import {compatIni,viewportSizes} from './game-ini.mjs';
import {checkInput} from './input-checks.mjs';
import {createDirectInput,createInputSource} from './direct-input.mjs';
import {createWindowSystem} from './window-system.mjs';
import {createAtomTable,getAtomNameAscii} from './atoms.mjs';
import {createFileSearch,writeFindData} from './find-files.mjs';
import {formatWide} from './format-wide.mjs';
import {createOpenAL} from './openal.mjs';
export async function testEngine(read, clock={unixMs:()=>Date.now(),monotonicMs:()=>performance.now()},options={}){
 let tmBuffer=null,openal=null;const OPENAL_BASE=0x7e000000;
 const json=async n=>JSON.parse(new TextDecoder().decode(await read(n)));
 const engineExports=await json('engine-exports.json'),moduleEvents=cappedLog(),moduleRefs=new Map([[0x1000000,1],[0x3000000,1]]);
 const core=await json('core-metadata.json'),engine=await json('metadata.json'),exports=await json('core-exports.json');
 if(Object.keys(engineExports).filter(x=>!x.startsWith('#')).length!==9125||Object.keys(exports).filter(x=>!x.startsWith('#')).length!==2842)throw Error('Incomplete original PE export tables');
 const extraFiles=new Map();for(const name of ['Build.ini','User.ini','Engine.u','Engine.dll','Core.dll','Core.u'])extraFiles.set('System/'+name,new Uint8Array(await read(name)));
 // Game files: Node preloads everything; a browser worker passes options.readSync and each file is fetched the first
 // time the engine opens it (the original game reads only what the current menu or map needs).
 const rawFiles=await json('raw-files.json'),rawFileSet=new Set(rawFiles),lazyFiles={loaded:0,bytes:0};
 const pageCache=options.readRange?createPageCache({fetchRange:(path,start,end)=>options.readRange('raw-files/'+path,start,end),limitBytes:options.pageCacheBytes??(256<<20),seed:options.pageSeed||null,store:options.pageStore||null,prefetch:options.prefetch||null,onActivity:options.onPageActivity||null}):null;options.onPageCache?.(pageCache);
 if(!options.readSync)for(const path of rawFiles)extraFiles.set(path,new Uint8Array(await read('raw-files/'+path)));
 const extraFilesGet=path=>{let data=extraFiles.get(path);if(data||!options.readSync||!rawFileSet.has(path))return data;
  // With options.readRange (browser worker) a file is paged: only the byte ranges the engine reads are fetched and the
  // shared page cache keeps a bounded amount of them (paged-files.mjs). Whole-file reads stay for hosts without ranges.
  if(options.readRange&&fileManifest[path]!==undefined){data=pageCache.file(path,fileManifest[path]);extraFiles.set(path,data);lazyFiles.loaded++;options.onFileLoaded?.(path,0,lazyFiles);return data;}
  data=new Uint8Array(options.readSync('raw-files/'+path));extraFiles.set(path,data);lazyFiles.loaded++;lazyFiles.bytes+=data.length;options.onFileLoaded?.(path,data.length,lazyFiles);return data;};
 const defaultIni=new Uint8Array(await read('Default.ini'));const fileManifest=await json('files.json');
 // Extra game files next to the build (community maps in raw-files/Maps, listed in files-extra.json; not in git).
 try{const extra=await json('files-extra.json');Object.assign(fileManifest,extra);for(const k of Object.keys(extra))if(!rawFileSet.has(k)){rawFileSet.add(k);if(!options.readSync)rawFiles.push(k);}}catch{}
 const fileHandles=new Map(),fileEvents=cappedLog();const overlay=new Map();for(const [name,text] of Object.entries(options.iniOverrides||{})){if(!['ArmyOps.ini','User.ini'].includes(name)||typeof text!=='string')throw new Error('Unsupported ini override '+name);const fixedText=name==='ArmyOps.ini'?compatIni(text):{text,changes:[]};for(const c of fixedText.changes)options.onLog?.('[launcher] ArmyOps.ini ['+c.section+'] '+c.key+'='+(c.value??'(missing)')+' -> '+c.fixed+' (not available in the browser engine)');const bytes=new TextEncoder().encode(fixedText.text.replace(/\r?\n/g,'\r\n'));overlay.set('System/'+name,bytes);fileManifest['System/'+name]=bytes.length;}let nextHandle=0x5000,writeIntent=null;const userArmyOps=typeof options.iniOverrides?.['ArmyOps.ini']==='string';
 const launch={...await json('launch/metadata.json'),image:await read('launch/core.bin')};
 const bridge=new Uint8Array(await read('Bridge.aao'));let filePosition=0,fileOpen=true,readCalls=0,seekCalls=0;
 const modules=[{...core,name:'Core',image:await read('core.bin')},{...engine,name:'Engine',image:await read('engine.bin')}];
 let ui,di,d3d,registry,errnoAddress=0;const sessionDirectories=new Set();const inputSource=createInputSource();const keyState=createKeyState(inputSource);const windowResources=await json('window/resources.json');const platformModules=[];for(const name of ['window','windrv','d3d9drv',...(await json('game-modules.json')).map(m=>m.name.toLowerCase())])platformModules.push({...await json(name+'/metadata.json'),image:await read(name+'/image.bin'),exports:await json(name+'/exports.json'),attached:false});
 const karmaLoaderReturns=cappedLog();const integerConversions=cappedLog();const decimalConversions=cappedLog();const crtOpenRequests=cappedLog();const comparisonEvents=cappedLog();const conversionEvents=cappedLog();const d3dRequests=cappedLog();let d3dFactoryCalls=0;let windowsClientInitReturns=0;let clientInitReturns=0;const windowRequests=[];const atomTable=createAtomTable(),localAtoms=createAtomTable(),atomEvents=[];const platformAttachReports=[];
 let netConstructorObject=0,netConstructorCompletions=0,meshConstructorObject=0,meshConstructorCompletions=0;const CP1252=[0x20ac,0x81,0x201a,0x192,0x201e,0x2026,0x2020,0x2021,0x2c6,0x2030,0x160,0x2039,0x152,0x8d,0x17d,0x8f,0x90,0x2018,0x2019,0x201c,0x201d,0x2022,0x2013,0x2014,0x2dc,0x2122,0x161,0x203a,0x153,0x9d,0x17e,0x178,...Array.from({length:96},(_,i)=>0xa0+i)];
 function wideObjectName(ptr){const id=get(ptr+0x24);if(id>=get(0x1218e00))throw new Error('Invalid object name');return wide(get(get(0x1218dfc)+id*4)+12);}
 let tickReads=0,tickReadLimit=20000000,lastTicks=-1,executionCount=0,lastTimeSample=0;const timeSamples=cappedLog();const processorFeatureQueries=cappedLog();const movieEvents=cappedLog();const bindArgArea=0x2201f00;const winsockEvents=[];let winsock=null;const iobArea=0x2201c00;const [traceStringEntry,traceStringArg]=(()=>{const v=String(globalThis.process?.env?.AA_TRACE_STR||'');if(!v)return [-1,0];const [x,y]=v.split(':');return [Number(x)>>>0,Number(y||0)];})();const stringTraces=[];let rngMsvcrt=1;let strerrorText=0;const binkCalls={};const countedEntries=new Map(String(globalThis.process?.env?.AA_COUNT||'').split(',').filter(Boolean).map(x=>[Number(x)>>>0,0]));const win32Heaps=new Set(),virtualRegions=new Set();let commandLineA=0,errorMode=0;let pumpedMessages=0;const guestExceptions=[];const execReport=[];const stateReport=[];let movementReport=null;const stopOnLogText=options.stopOnLog??globalThis.process?.env?.AA_STOP_ON_LOG;const stopOnLog=stopOnLogText?new RegExp(stopOnLogText):null;const executionBudgetNow=options.executionBudgetNow||(()=>performance.now());let executionDeadline=executionBudgetNow()+60000;let leanEntries=null;const mutexes=new Map(),mutexEvents=[];const guestEvents=new Map();let nextGuestEvent=0x980000;let nextMutex=0x6000;const crtFiles=new Map();let nextCrtFile=0x8000;let baseEngineInitReturns=0;const initFunctionCounts={};const trackedInitFunctions=new Set([0x1037580,0x3204570,0x3168170,0x3168a00,0x30e7000,0x10031e0,0x1003cc0,0x1003a50,0x100112b0,0x1110c200,0x1110c7d0,0x11019f90,0x31162c0,0x3152940,0x313fe50,0x10265d0,0x3266d30,0x32649a0,0x3149e00,0x3265560,0x31552c0]);const recentCallTrace=createEntryTrace(32);const callName=t=>{const imp=targets.get(t);return imp?imp.dll+'!'+imp.symbol:'0x'+t.toString(16);};const recentCallsNow=()=>recentCallTrace.snapshot().map(callName);const recentEntries=createEntryTrace(512);const executionSamples=[];const systemTimeEvents=[];const printfEvents=[];const sortEvents=[];const contextSaveEvents=[],jmpFrames=[],longjmpEvents=[];const loadMapReturns=[];let garbageCollectionReturns=0;const packageProgress=[];let lastStaticLoadObject=null;const staticLoadObjectRequests=[];const localizationRequests=[];const cpuQueries=[],consoleRequests=[];const pendingClasses=[],completedClasses=[];let e,view,heap=0x1800000,rng=1,current,linkedEngineImports=0,linkedImports=0;let currentThreadId=1,nextThreadId=2;const threadHandles=new Map(),threadEvents=[];const adapterInfoEvents=[];const socketErrors=new Map(),resolverEvents=[];const networkStartupEvents=[];const timerRequests=[];const allocations=new Map(),locks=new Map(),lockOwners=new Map(),targets=new Map(),results=[],allEntries=[];
 let allocatorReady=false;const guestMemory=createGuestHeap({start:0x4000000,end:0x10000000,extraRanges:[{start:0x14000000,end:0x24000000},...(options.extraHeapMB>0?[{start:0x24000000,end:0x24000000+options.extraHeapMB*1048576}]:[])],memory:()=>new Uint8Array(e.memory.buffer)}),guestAllocations=guestMemory.allocations,logs=[];
 const wide=p=>{let s='';for(let n=0;n<65536;n++){const c=view.getUint16(p+n*2,true);if(!c)return s;s+=String.fromCharCode(c);}throw new Error('Unterminated wide string');};
 const writeWide=(p,s)=>{for(let n=0;n<=s.length;n++)view.setUint16(p+n*2,n<s.length?s.charCodeAt(n):0,true);};
 const allocate=n=>{if(!allocatorReady)throw Error('Guest allocator not initialized');return guestMemory.allocate(n);};

 const sep=String.fromCharCode(92),gameRoot=['C:','AA285'].join(sep);let cwd=gameRoot+sep+'System',lastError=0;const pathEvents=cappedLog();
 const directories=['','System','Maps','Textures','Sounds','StaticMeshes','Animations','Cache'].map(x=>gameRoot+(x?sep+x:''));
 for(const file of Object.keys(fileManifest)){const parts=file.split('/');parts.pop();while(parts.length){const directory=gameRoot+sep+parts.join(sep);if(!directories.some(d=>d.toLowerCase()===directory.toLowerCase()))directories.push(directory);parts.pop();}}
 const ansi=p=>{let s='';for(let n=0;n<65536;n++){const c=new Uint8Array(e.memory.buffer)[p+n];if(!c)return s;s+=String.fromCharCode(c);}throw new Error('Unterminated ANSI string');};
 const writeAnsi=(p,s)=>new Uint8Array(e.memory.buffer).set(Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),p);
 const resolvePath=path=>{let value=path.replaceAll('/',sep);let parts=value.length>2&&value[1]===':'?[]:cwd.split(sep);for(const p of value.split(sep)){if(!p||p==='.')continue;if(p==='..'){if(parts.length<=2)return null;parts.pop();}else parts.push(p);}const key=parts.join(sep).toLowerCase();return directories.find(d=>d.toLowerCase()===key)||null;};
 const resolveFile=path=>{const value=path.replaceAll('/',sep);const parts=value.length>2&&value[1]===':'?[]:cwd.split(sep);for(const p of value.split(sep)){if(!p||p==='.')continue;if(p==='..'){if(parts.length<=2)return null;parts.pop();}else parts.push(p);}const full=parts.join(sep).toLowerCase(),prefix=(gameRoot+sep).toLowerCase();if(!full.startsWith(prefix))return null;const relative=full.slice(prefix.length).split(sep).join('/');return Object.keys(fileManifest).find(k=>k.toLowerCase()===relative)||null;};
 const get=a=>view.getUint32(a,true),put=(a,v)=>view.setUint32(a,v>>>0,true);
 const liveNames=new Map(),liveLayouts=new Map();   // liveObjects caches (see liveObjects)
 let findDestination=0;const searches=createFileSearch({manifest:fileManifest,directories,root:gameRoot,resolveDirectory:resolvePath,writeData:item=>writeFindData(view,findDestination,item)});
 function attachPlatform(m){
  if(m.attached)return;
  if(m.attaching)throw Error('Circular native module initialization unsupported: '+m.name);
  const previous=current;m.attaching=true;
  try{
   const dependencies=new Set(Object.values(m.imports).map(x=>x.dll.toLowerCase()));
   for(const dependency of platformModules)if(dependencies.has(dependency.name.toLowerCase()+'.dll'))attachPlatform(dependency);
   current={module:m.name,completedInitializers:[],importCalls:[],entries:[]};
   const result=e.attach_nested(m.entry,m.base);const verifiedInitializers=m.initializerStyle==='entry-trace'?m.initializers.filter(fn=>current.entries.filter(x=>x===Number(fn)).length>=1).length:current.completedInitializers.length;if(result!==1||verifiedInitializers!==m.initializers.length)throw new Error('Platform attach verification failed: '+m.name+' '+JSON.stringify({result,verifiedInitializers,expected:m.initializers.length,entries:m.initializerStyle==='entry-trace'?m.initializers.map(fn=>[fn,current.entries.filter(x=>x===Number(fn)).length]):current.completedInitializers.length}));m.attached=true;moduleRefs.set(m.base,1);platformAttachReports.push({name:m.name,status:'PASS',returnValue:result,abiBalanced:true,initializers:verifiedInitializers,initializerVerification:m.initializerStyle==='entry-trace'?'constructor entries plus successful original process attach':'initterm callbacks completed'});}
  catch(err){err.message=m.name+' process attach: '+err.message;throw err;}
  finally{m.attaching=false;current=previous;}
 }
 function dispatch(raw){
  const target=raw>>>0,imp=targets.get(target);recentCallTrace.record(target);if(current.importCalls.length<100000)current.importCalls.push(imp?imp.dll+'!'+imp.symbol:'0x'+target.toString(16));
  if(target===0xee000bae){const leaf=e.cpu_eax()>>>0;let answer=[0,0,0,0];if(leaf===0)answer=[1,0x61574141,0x20202055,0x50436d73];else if(leaf===1)answer=[0x600,0,0,17];else if(leaf===0x80000000)answer=[0x80000000,0,0,0];cpuQueries.push({leaf,answer});e.cpuid_result(...answer);return;}
  if(!imp){if(target===0)throw new Error('Null callback '+JSON.stringify({caller:e.arg(0xffffffff)>>>0,thisObject:e.cpu_ecx()>>>0,args:[e.arg(0),e.arg(1),e.arg(2)]}));if(target===0x101e2c0)writeIntent={path:wide(e.arg(0)),flags:e.arg(1)>>>0};const err=new Error('UNTRANSLATED_GUEST_FUNCTION');err.target=target;err.symbol=Object.keys(exports).find(k=>exports[k]===target&&!k.startsWith('#'));throw err;}
  // msvcrt.dll (used by the statically built auth libraries) shares the cdecl CRT ABI with msvcr71.dll: one implementation serves both.
  const symbol=imp.symbol,dll=imp.normDll??=(imp.dll.toLowerCase()==='msvcrt.dll'?'MSVCR71.dll':imp.dll),dl=imp.lowerDll??=dll.toLowerCase(),arg=n=>e.arg(n)>>>0;
  // vorbisfile.dll (Ogg Vorbis streams, M82 range): no decoder in this runtime; ov_open/ov_open_callbacks/ov_test report
  // OV_ENOTVORBIS (-132) so the caller takes its "not a Vorbis file" path (silent), ov_clear succeeds. cdecl.
  if(dl==='vorbisfile.dll'){if(['ov_open','ov_open_callbacks','ov_test','ov_test_callbacks'].includes(symbol)){e.ret(-132>>>0);return;}if(symbol==='ov_clear'){e.ret(0);return;}}
  if(dl==='binkw32.dll'){
   // No Bink (BIKi) decoder exists in this runtime yet. Sound-system setup succeeds as a no-op; BinkOpen reports failure so the
   // original FBinkMovie takes its "movie unavailable" path. No frames are invented.
   const bytes={'_BinkSetSoundSystem@8':8,'_BinkOpenDirectSound@4':4,'_BinkOpen@8':8,'_BinkClose@4':4,'_BinkDoFrame@4':4,'_BinkNextFrame@4':4,'_BinkWait@4':4,'_BinkPause@8':8,'_BinkSetSoundOnOff@8':8,'_BinkGoto@12':12,'_BinkSetVolume@12':12,'_BinkService@4':4,'_BinkGetSummary@8':8,'_BinkCopyToBuffer@28':28,'_BinkDX8SurfaceType@4':4}[symbol];
   if(bytes===undefined)throw new Error('UNIMPLEMENTED_IMPORT: binkw32.dll!'+symbol);
   if(symbol==='_BinkOpen@8'){movieEvents.push({operation:'BinkOpen',file:ansi(arg(0)),result:'unavailable: no Bink decoder in the browser runtime'});e.ret_std(0,8);return;}
   if(symbol==='_BinkSetSoundSystem@8'||symbol==='_BinkOpenDirectSound@4'){movieEvents.push({operation:symbol});e.ret_std(1,bytes);return;}
   // binkw32 functions taking an HBINK return 0 for a NULL handle; any real handle would mean a movie was opened, which never happens here.
   if(arg(0)===0){movieEvents.push({operation:symbol,handle:0});e.ret_std(0,bytes);return;}
   throw new Error('Bink call on a movie that was never opened: '+symbol);
  }
  if(dl==='d3d9.dll'&&symbol==='Direct3DCreate9'){d3dFactoryCalls++;d3dRequests.push({operation:symbol,sdkVersion:arg(0),implemented:!!options.graphicsBackend});if(options.graphicsBackend){e.ret_std(d3d.create(arg(0)),4);return;}}
  if(imp.call){const result=imp.call(arg);if(result.double!==undefined){e.ret_double(result.double);return;}e.ret_std(result.value,result.bytes);return;}
  if(dl==='dinput8.dll'&&symbol==='DirectInput8Create'){const result=di.create(arg);e.ret_std(result.value,result.bytes);return;}
  if(dl==='user32.dll'&&symbol==='SetKeyboardState'){const p=arg(0);if(!p||p+256>view.byteLength){lastError=87;e.ret_std(0,4);return;}keyState.set(new Uint8Array(view.buffer,p,256));e.ret_std(1,4);return;}
  if(dl==='user32.dll'&&symbol==='GetKeyState'){e.ret_std(keyState.get(arg(0)|0),4);return;}
  if(dl==='user32.dll'&&(symbol==='MapVirtualKeyW'||symbol==='MapVirtualKeyA')){e.ret_std(keyState.mapVirtualKey(arg(0),arg(1)),8);return;}
  if(dl==='user32.dll'&&symbol==='GetKeyNameTextW'){const name=keyState.keyName(arg(0)),buffer=arg(1),size=arg(2)|0;if(size<=0||!buffer){e.ret_std(0,12);return;}const text=name.slice(0,size-1);writeWide(buffer,text);e.ret_std(text.length,12);return;}
  if(dl==='user32.dll'&&symbol==='SystemParametersInfoW'){
   if(![0x3a,0x3b].includes(arg(0))||arg(1)!==8)throw new Error('Unexpected SystemParametersInfo request');
   windowRequests.push({operation:symbol,action:arg(0),result:0,error:120});lastError=120;e.ret_std(0,16);return;
  }
  if(dl==='ole32.dll'&&symbol==='CoInitialize'){if(arg(0))throw new Error('Unexpected COM initialization');windowRequests.push({operation:symbol,result:0x80004001});e.ret_std(0x80004001,4);return;}
  if(dl==='ole32.dll'&&symbol==='CoCreateInstance'){
   const hex=p=>Array.from(new Uint8Array(view.buffer,p,16),x=>x.toString(16).padStart(2,'0')).join('');
   if(hex(arg(0))!=='779374969133d2119ee300c04f797396'||hex(arg(3))!=='74df446cb9729249a1ecef996e0422d4'||arg(1)!==0||arg(2)!==7)throw new Error('Unsupported COM class');
   put(arg(4),0);windowRequests.push({operation:symbol,result:0x800401f0,reason:'COM not initialized'});e.ret_std(0x800401f0,20);return;
  }
  if(ui){const result=ui.call(dll,symbol,arg);if(result.handled){if(result.error)lastError=result.error;e.ret_std(result.value,result.bytes);return;}}
  if(dll==='guest'){
   if(symbol==='AllocInit'){allocatorReady=true;e.ret_std(0,0);return;}
   if(symbol==='Malloc'){e.ret_std(allocate(arg(0)),8);return;}
   if(symbol==='Realloc'){if(!allocatorReady)throw Error('Guest allocator not initialized');e.ret_std(guestMemory.reallocate(arg(0),arg(1)),12);return;}
   if(symbol==='Free'){guestMemory.free(arg(0));e.ret_std(0,4);return;}
   if(symbol==='StatusUpdatef'){packageProgress.push({format:wide(arg(3)),detail:wide(arg(4))});e.ret(1);return;}
   if(symbol==='Log'){const line=wide(arg(0));logs.push(line);options.onLog?.(line);if(stopOnLog&&stopOnLog.test(line))throw new Error('Log boundary: '+line+' lastEntries='+JSON.stringify(recentEntries.snapshot().map(x=>'0x'+x.toString(16)))+diagnostics());e.ret_std(0,8);return;}
   throw new Error('UNIMPLEMENTED_SERVICE: '+symbol);
  }

  if(dl==='msvcr71.dll'&&symbol==='toupper'){const ch=arg(0)|0;if(ch!==-1&&(ch<0||ch>127))throw new Error('Non-ASCII toupper');e.ret(ch>=97&&ch<=122?ch-32:ch);return;}
  if(dl==='winmm.dll'&&(symbol==='timeBeginPeriod'||symbol==='timeEndPeriod')){timerRequests.push({symbol,milliseconds:arg(0),result:97});e.ret_std(97,4);return;}
  if(dl==='winmm.dll'&&symbol==='timeGetTime'){e.ret_std(Math.floor(clock.monotonicMs())>>>0,0);return;}
  if(dl==='advapi32.dll'&&symbol==='GetUserNameW'){const name='AAPlayer',capacity=get(arg(1));put(arg(1),name.length+1);if(capacity<=name.length){lastError=122;e.ret_std(0,8);}else{writeWide(arg(0),name);e.ret_std(1,8);}return;}
  if(dl==='kernel32.dll'){
   if(symbol==='Sleep'){const milliseconds=arg(0);sleepGuest(milliseconds);threadEvents.push({operation:'sleep',id:currentThreadId,milliseconds});e.ret_std(0,4);return;}
   // Threads run to completion inside CreateThread (serial policy), so a wait on a thread handle is already signalled;
   // a mutex is uncontended in this single-threaded guest, so the waiter acquires it at once.
   if(symbol==='WaitForSingleObject'){
    const handle=arg(0),timeout=arg(1);
    if(threadHandles.has(handle)){threadEvents.push({operation:'wait',handle,result:'signalled (thread finished)'});e.ret_std(0,8);return;}
    if(mutexes.has(handle)){const m=mutexes.get(handle);m.owned=true;m.owner=currentThreadId;threadEvents.push({operation:'wait',handle,result:'mutex acquired'});e.ret_std(0,8);return;}
    if(guestEvents.has(handle)){const ev=guestEvents.get(handle);if(ev.signalled){if(!ev.manual)ev.signalled=false;threadEvents.push({operation:'wait',handle,result:'event signalled'});e.ret_std(0,8);return;}
     // Nothing else can signal it while this (only) thread waits: a finite wait times out, an infinite one would hang forever.
     if(timeout!==0xffffffff){threadEvents.push({operation:'wait',handle,result:'timeout'});e.ret_std(0x102,8);return;}}
    throw new Error('WAIT_HANDLE_UNSUPPORTED '+JSON.stringify({handle:'0x'+(handle>>>0).toString(16),timeout,thread:currentThreadId}));
   }
   // Priorities have no meaning under the serial thread policy; the original only tunes its worker thread.
   if(symbol==='SetThreadPriority'){threadEvents.push({operation:'setPriority',handle:arg(0),priority:arg(1)|0});e.ret_std(1,8);return;}
   if(symbol==='GetThreadPriority'){e.ret_std(0,4);return;}
   if(symbol==='ReleaseMutex'){const m=mutexes.get(arg(0));if(!m){lastError=6;e.ret_std(0,4);return;}m.owned=false;m.owner=null;threadEvents.push({operation:'releaseMutex',handle:arg(0)});e.ret_std(1,4);return;}
   if(symbol==='CreateEventA'||symbol==='CreateEventW'){if(arg(0))throw new Error('Event security attributes unsupported');const name=arg(3)?(symbol.endsWith('W')?wide(arg(3)):ansi(arg(3))):null;
    let ev=name?[...guestEvents.values()].find(x=>x.name===name):null;lastError=ev?183:0;if(!ev){ev={handle:nextGuestEvent++,name,manual:!!arg(1),signalled:!!arg(2)};guestEvents.set(ev.handle,ev);}threadEvents.push({operation:'createEvent',handle:ev.handle,name,manual:ev.manual});e.ret_std(ev.handle,16);return;}
   if(symbol==='SetEvent'||symbol==='ResetEvent'){const ev=guestEvents.get(arg(0));if(!ev){lastError=6;e.ret_std(0,4);return;}ev.signalled=symbol==='SetEvent';e.ret_std(1,4);return;}
   if(symbol==='CreateThread'){
    const security=arg(0),requestedStack=arg(1),start=arg(2),parameter=arg(3),flags=arg(4),idPointer=arg(5);
    if(security||flags||requestedStack)throw Error('THREAD_OPTIONS_UNSUPPORTED '+JSON.stringify({security,requestedStack,flags,start:'0x'+start.toString(16),parameter:'0x'+parameter.toString(16)}));
    if(idPointer&&idPointer+4>view.byteLength)throw Error('THREAD_ID_POINTER_BOUNDS');
    // ALAudio's thread is an endless streaming loop (refill, Sleep, repeat); a serial run would never return and freeze
    // the game. It is registered but not run: sound effects play from the main thread, streamed in-game music waits
    // for cooperative threads.
    const owner=[...modules,...platformModules].find(m=>m.size&&start>=m.base&&start<m.base+m.size);
    if(owner&&/^alaudio$/i.test(owner.name)){const id=nextThreadId++,handle=0x900000+id;if(idPointer)put(idPointer,id);threadEvents.push({operation:'deferred',id,start,parameter,module:owner.name});threadHandles.set(handle,{id,exitCode:0x103});e.ret_std(handle,24);return;}
    const stackBytes=1048576,stack=allocate(stackBytes),teb=allocate(4096),id=nextThreadId++,handle=0x900000+id;
    if(!stack||!teb)throw Error('THREAD_ALLOCATION_FAILED');
    const parentId=currentThreadId,parentError=lastError;
    threadEvents.push({operation:'start',id,start,parameter,policy:'serial run-to-completion'});
    if(idPointer)put(idPointer,id);
    currentThreadId=id;lastError=0;
    try{
     const exitCode=e.thread_run(start,parameter,(stack+stackBytes)&~15,teb)>>>0;
     threadHandles.set(handle,{id,exitCode});threadEvents.push({operation:'exit',id,exitCode});
    }finally{currentThreadId=parentId;lastError=parentError;guestMemory.free(stack);guestMemory.free(teb);}
    e.ret_std(handle,24);return;
   }

   if(symbol==='AddAtomA'||symbol==='FindAtomA'){
    const value=arg(0)<=0xffff?arg(0):ansi(arg(0)),result=symbol==='AddAtomA'?localAtoms.add(value):localAtoms.find(value);if(result.error)lastError=result.error;atomEvents.push({operation:symbol,scope:'local',value,...result});e.ret_std(result.atom,4);return;
   }
   if(symbol==='GetAtomNameA'){const result=getAtomNameAscii(localAtoms,view,arg(0)&0xffff,arg(1),arg(2)|0);if(result.error)lastError=result.error;atomEvents.push({operation:symbol,scope:'local',atom:arg(0)&0xffff,...result});e.ret_std(result.value,12);return;}
   if(symbol==='GlobalAddAtomW'||symbol==='GlobalAddAtomA'){
    const value=arg(0)<=0xffff?arg(0):symbol.endsWith('W')?wide(arg(0)):ansi(arg(0)),result=atomTable.add(value);
    if(result.error)lastError=result.error;atomEvents.push({value,...result});e.ret_std(result.atom,4);return;
   }

   if(symbol==='FindFirstFileW'||symbol==='FindNextFileW'||symbol==='FindClose'){
    findDestination=symbol==='FindClose'?0:arg(1);const pattern=symbol==='FindFirstFileW'?wide(arg(0)):null;
    const result=symbol==='FindFirstFileW'?searches.first(pattern):symbol==='FindNextFileW'?searches.next(arg(0)):searches.close(arg(0));
    if(result.error)lastError=result.error;
    fileEvents.push({operation:symbol==='FindFirstFileW'?'find':symbol,pattern,handle:arg(0),result:result.value,error:result.error,matches:result.matches,name:result.item?.name});
    e.ret_std(result.value,symbol==='FindClose'?4:8);return;
   }
   // CreateDirectoryW (stdcall, 2 args): BroadcastHandler.WriteChatLog creates System\ChatLogs (bLogChats chat log,
   // kill-feed.mjs / aa-server chat hook): a session-only directory, like _mkdir; nothing is created on the host.
   if(symbol==='CreateDirectoryW'){const path=wide(arg(0)),key=path.replaceAll('\\','/').toLowerCase();const existed=sessionDirectories.has(key);sessionDirectories.add(key);fileEvents.push({operation:'mkdir',path,scope:'session-only directory'});
    if(existed){lastError=183;e.ret_std(0,8);}else e.ret_std(1,8);return;}
   if(symbol==='SetFileAttributesW'){
    const path=wide(arg(0)),file=resolveFile(path),attributes=arg(1);if(['System/ArmyOps.ini','System/User.ini'].includes(file)&&overlay.has(file)&&attributes===128){fileEvents.push({operation:'setAttributes',file,attributes,scope:'session overlay'});e.ret_std(1,8);return;}
    fileEvents.push({operation:'setAttributes',path,file,attributes,result:0,error:120});lastError=120;e.ret_std(0,8);return;
   }
   if(symbol==='CreateFileA'||symbol==='CreateFileW'){
    const path=symbol.endsWith('W')?wide(arg(0)):ansi(arg(0));if(arg(1)===0x40000000&&(arg(4)===2||arg(4)===4)){const sessionPath=path.replaceAll('\\','/');if(!['ArmyOps.ini','User.ini','Technical.ini'].includes(sessionPath)&&!/^save\/[A-Za-z0-9_.\-=\[\]{}()|^~!*+]{1,32}\.dat$/.test(sessionPath)&&!/^\.\.\/Speech\/[A-Za-z0-9_]+\.xml$/.test(sessionPath)&&!/^C:\/AA285\/logs\/[A-Za-z0-9_.\-]{1,40}\.log$/i.test(sessionPath)&&!/^(\.\.\/)?ChatLogs\/ChatLog-[A-Za-z0-9_.\-]{1,40}\.log$/i.test(sessionPath))throw new Error('Unexpected write path '+path);
     // Server match logs (C:\AA285\logs\<date>.log, written by the dedicated server's stats) stay in session memory.
     const file=/^C:\/AA285\//i.test(sessionPath)?sessionPath.slice(9):sessionPath.startsWith('../')?sessionPath.slice(3):'System/'+sessionPath;const existed=overlay.has(file);if(arg(4)===4&&!existed&&file in fileManifest)throw new Error('OPEN_ALWAYS on staged original file unsupported: '+file);if(arg(4)===2||!existed){overlay.set(file,new Uint8Array());fileManifest[file]=0;}lastError=arg(4)===4&&existed?183:0;writeIntent={path,flags:0};const handle=nextHandle++;fileHandles.set(handle,{file,position:0,writable:true});fileEvents.push({operation:arg(4)===2?'create':existed?'open-write':'create',file});e.ret_std(handle,28);return;}if(arg(4)!==3||arg(1)!==0x80000000)throw new Error('Unsupported file access mode '+arg(1)+'/'+arg(4));
    const file=resolveFile(path);fileEvents.push({operation:'open',path,resolved:file});if(!file){lastError=2;e.ret_std(0xffffffff,28);return;}
    const handle=nextHandle++;fileHandles.set(handle,{file,position:0});e.ret_std(handle,28);return;
   }
   if(symbol==='WriteFile'){
    const h=fileHandles.get(arg(0));if(!h?.writable||arg(4))throw new Error('Unsupported write');
    // Server match logs (logs/<date>.log: the original LogFileWrite lines, e.g. "ScriptLog:<date>:<time>:A:Killed:B:
    // <DamageType>") go to options.onMatchLog and are not kept in memory (a server running for days would reach the
    // 1 MB overlay limit below and stop).
    // The chat log (System/ChatLogs/ChatLog-<date>.log, BroadcastHandler.WriteChatLog with bLogChats) goes the same way.
    if(/^(logs|System\/ChatLogs|ChatLogs)\//i.test(h.file)){const n=arg(2);try{options.onMatchLog?.(h.file,new Uint8Array(e.memory.buffer,arg(1),n).slice());}catch{}h.position+=n;fileManifest[h.file]=h.position;put(arg(3),n);e.ret_std(1,20);return;}
    const n=arg(2),old=overlay.get(h.file),end=h.position+n;if(end>1048576)throw new Error('Overlay limit');const data=new Uint8Array(Math.max(old.length,end));data.set(old);data.set(new Uint8Array(e.memory.buffer,arg(1),n),h.position);overlay.set(h.file,data);h.position=end;fileManifest[h.file]=data.length;put(arg(3),n);fileEvents.push({operation:'write',file:h.file,bytes:n});e.ret_std(1,20);return;
   }
   if(symbol==='GetFileSize'){
    const h=fileHandles.get(arg(0));if(!h){lastError=6;e.ret_std(0xffffffff,8);return;}
    const size=fileManifest[h.file];if(arg(1))put(arg(1),Math.floor(size/4294967296));e.ret_std(size>>>0,8);return;
   }
   if(symbol==='LoadLibraryW'||symbol==='LoadLibraryA'){
    const path=symbol.endsWith('W')?wide(arg(0)):ansi(arg(0)),key=path.replaceAll('/',sep).toLowerCase();
    const m=[...modules,...platformModules].find(m=>[m.name.toLowerCase(),m.name.toLowerCase()+'.dll',(gameRoot+sep+'System'+sep+m.name).toLowerCase(),(gameRoot+sep+'System'+sep+m.name+'.dll').toLowerCase()].includes(key));
    if(!m&&/^dsound(?:\.dll)?$/.test(key.split(sep).pop())){lastError=126;moduleEvents.push({operation:'load-failed',path,error:126,reason:'DirectSound not provided by this runtime; Bink movies play without sound'});e.ret_std(0,4);return;}
    // OpenAL for ALAudio: a virtual DefOpenAL32.dll whose entries are openal.mjs (game sessions with a sound sink; the
    // dedicated server and tests keep the original 'no OpenAL' path).
    if(!m&&/^_?defopenal32(?:\.dll){1,2}$/.test(key.split(sep).pop())){
     if(options.onAudio){openal??=createOpenAL({view:()=>view,allocate:n=>allocate(n),now:()=>clock.monotonicMs()/1000,emit:options.onAudio,
       register:(name,fn)=>{const address=token;targets.set(token,{dll:'DefOpenAL32.dll',symbol:name,call:a=>{const r=fn(a);return r.double!==undefined?r:{value:(r.value??0)>>>0,bytes:0};}});token+=8;return address;}});
      moduleRefs.set(OPENAL_BASE,(moduleRefs.get(OPENAL_BASE)||1)+1);moduleEvents.push({operation:'load',path,base:OPENAL_BASE,virtual:'OpenAL over WebAudio'});e.ret_std(OPENAL_BASE,4);return;}
     lastError=126;moduleEvents.push({operation:'load-failed',path,error:126,reason:'OpenAL library not provided by this runtime; audio playback unavailable'});e.ret_std(0,4);return;}
    if(!m){const leaf=key.split(sep).pop(),optional={'pbcl.dll':'PunkBuster client is not part of this runtime','pbag.dll':'PunkBuster agent is not part of this runtime','lglcd.dll':'Logitech G15 LCD library absent','npclient.dll':'TrackIR library absent','aaspeech.dll':'speech recognition library absent'};if(optional[leaf]||key.includes(sep+'pb'+sep)){lastError=126;moduleEvents.push({operation:'load-failed',path,error:126,reason:optional[leaf]||'optional module absent'});e.ret_std(0,4);return;}}
    if(!m)throw new Error('Module not loaded: '+path);if(platformModules.includes(m))attachPlatform(m);moduleRefs.set(m.base,(moduleRefs.get(m.base)||1)+1);moduleEvents.push({operation:'load',path,base:m.base});e.ret_std(m.base,4);return;
   }
   if(symbol==='FreeLibrary'){const base=arg(0),refs=moduleRefs.get(base);if(!refs){lastError=6;e.ret_std(0,4);return;}if(refs<=1)throw new Error('Unloading pinned base module unsupported');moduleRefs.set(base,refs-1);moduleEvents.push({operation:'release',base,remainingReferences:refs-1});e.ret_std(1,4);return;}
   if(symbol==='GetProcAddress'){
    const base=arg(0),key=arg(1)<=65535?'#'+arg(1):ansi(arg(1)),table=base===0x1000000?exports:base===0x3000000?engineExports:base===OPENAL_BASE&&openal?openal.exports:platformModules.find(m=>m.base===base)?.exports;if(!table)throw new Error('Unknown module handle');const address=table[key]||0;if(!address)lastError=127;moduleEvents.push({operation:'symbol',base,key,address});e.ret_std(address,8);return;
   }

   if(symbol==='SetConsoleCtrlHandler'){consoleRequests.push({handler:arg(0),add:arg(1),result:0,error:120});lastError=120;e.ret_std(0,8);return;}
   if(symbol==='GetComputerNameW'){const name='AA-BROWSER',capacity=get(arg(1));if(capacity<=name.length){put(arg(1),name.length+1);lastError=111;e.ret_std(0,8);}else{writeWide(arg(0),name);put(arg(1),name.length);e.ret_std(1,8);}return;}
   if(symbol==='GetSystemInfo'){const p=arg(0);new Uint8Array(e.memory.buffer).fill(0,p,p+36);put(p+4,4096);put(p+8,65536);put(p+12,e.memory.buffer.byteLength-1);put(p+16,1);put(p+20,1);put(p+24,586);put(p+28,65536);view.setUint16(p+32,6,true);e.ret_std(0,4);return;}
   if(symbol==='GlobalMemoryStatus'){const p=arg(0),total=e.memory.buffer.byteLength,available=guestMemory.stats().freeBytes;[32,Math.floor(100*(total-available)/total),total,available,total,available,total,available].forEach((v,i)=>put(p+i*4,v));e.ret_std(0,4);return;}
   if(symbol==='GetCurrentProcess'){e.ret_std(0xffffffff,0);return;}
   if(symbol==='GetProcessWorkingSetSize'){lastError=120;e.ret_std(0,12);return;}
   if(symbol==='CreateMutexW'||symbol==='CreateMutexA'){if(arg(0))throw new Error('Mutex security attributes unsupported');const name=arg(2)?(symbol.endsWith('W')?wide(arg(2)):ansi(arg(2))):null;let mutex=name?[...mutexes.values()].find(m=>m.name===name):null;const existing=!!mutex;if(!mutex){mutex={handle:nextMutex++,name,refs:0,owned:!!arg(1)};mutexes.set(mutex.handle,mutex);}mutex.refs++;lastError=existing?183:0;mutexEvents.push({name,existing,handle:mutex.handle});e.ret_std(mutex.handle,12);return;}
   // FormatMessageW (stdcall, 7 args): system messages become "Windows error N."; FORMAT_MESSAGE_ALLOCATE_BUFFER (0x100)
   // returns a guest allocation (LocalFree releases it); messages from a module or string source are not supported.
   if(symbol==='FormatMessageW'){const flags=arg(0)>>>0,id=arg(2)>>>0,out=arg(4),size=arg(5)>>>0;
    if(!(flags&0x1000)){lastError=317;e.ret_std(0,28);return;}
    const text='Windows error '+id+'.\r\n';if(flags&0x100){const p=allocate((text.length+1)*2);writeWide(p,text);put(out,p);e.ret_std(text.length,28);return;}
    if(!out||size<=text.length){lastError=122;e.ret_std(0,28);return;}writeWide(out,text);e.ret_std(text.length,28);return;}
   if(symbol==='LocalFree'){const p=arg(0);if(p&&guestMemory.allocations.has(p))guestMemory.free(p);e.ret_std(0,4);return;}
   if(symbol==='GetLastError'){e.ret_std(lastError,0);return;}
   if(symbol==='SetLastError'){lastError=arg(0);e.ret_std(0,4);return;}
   if(symbol==='GetModuleFileNameA'||symbol==='GetModuleFileNameW'){
    const handle=arg(0),dst=arg(1),capacity=arg(2),name=handle===0?'ArmyOps.exe':handle===0x1000000?'Core.dll':handle===0x3000000?'Engine.dll':null;
    if(!name){lastError=126;e.ret_std(0,12);return;}
    const value=gameRoot+sep+'System'+sep+name,wideMode=symbol.endsWith('W');
    if(!capacity){lastError=122;e.ret_std(0,12);return;}
    const clipped=value.slice(0,capacity-1);if(wideMode)writeWide(dst,clipped);else writeAnsi(dst,clipped);
    if(value.length>=capacity){lastError=122;e.ret_std(capacity,12);}else e.ret_std(value.length,12);return;
   }
   if(symbol==='SetCurrentDirectoryA'||symbol==='SetCurrentDirectoryW'){
    const path=symbol.endsWith('W')?wide(arg(0)):ansi(arg(0));const normalized=resolvePath(path);
    if(!normalized){lastError=3;e.ret_std(0,4);return;}cwd=normalized;pathEvents.push({operation:symbol,path:cwd});e.ret_std(1,4);return;
   }
   if(symbol==='GetCurrentDirectoryA'||symbol==='GetCurrentDirectoryW'){
    const capacity=arg(0),dst=arg(1);if(capacity<=cwd.length){e.ret_std(cwd.length+1,8);return;}
    if(symbol.endsWith('W'))writeWide(dst,cwd);else writeAnsi(dst,cwd);e.ret_std(cwd.length,8);return;
   }
   if(symbol==='MultiByteToWideChar'){
    const cp=arg(0),flags=arg(1),src=arg(2),len=arg(3)|0,dst=arg(4),capacity=arg(5);
    if(![0,1,3,1252].includes(cp)||(flags&~0x60b))throw new Error('Unsupported code page '+cp+' flags 0x'+flags.toString(16));const bytes=len===-1?(()=>{const out=[];for(let p=src;;p++){const b=view.getUint8(p);out.push(b);if(!b)break;}return out;})():Array.from(new Uint8Array(e.memory.buffer,src,len));
    // ANSI code page = Windows-1252 (the game's English installation); bytes above 0x7f map through the 1252 table.
    let value=bytes.map(b=>String.fromCharCode(b<0x80?b:CP1252[b-0x80])).join('');
    if(!capacity){e.ret_std(value.length,24);return;}if(capacity<value.length){lastError=122;e.ret_std(0,24);return;}
    for(let i=0;i<value.length;i++)view.setUint16(dst+i*2,value.charCodeAt(i),true);e.ret_std(value.length,24);return;
   }
   if(symbol==='WideCharToMultiByte'){
    const cp=arg(0),flags=arg(1),src=arg(2),len=arg(3)|0,dst=arg(4),capacity=arg(5),used=arg(7);
    if(![0,1,3,1252].includes(cp)||(flags&~0x60b))throw new Error('Unsupported code page '+cp+' flags 0x'+flags.toString(16));let value=len===-1?wide(src)+'\0':Array.from({length:len},(_,i)=>String.fromCharCode(view.getUint16(src+i*2,true))).join('');
    // Characters outside Windows-1252 become '?' and the used-default flag is reported, as the original API does.
    let usedDefault=0;const encoded=Uint8Array.from(value,c=>{const code=c.charCodeAt(0);if(code<0x80)return code;const i=CP1252.indexOf(code);if(i>=0)return 0x80+i;usedDefault=1;return 0x3f;});if(used)put(used,usedDefault);
    if(!capacity){e.ret_std(value.length,32);return;}if(capacity<value.length){lastError=122;e.ret_std(0,32);return;}
    new Uint8Array(e.memory.buffer).set(encoded,dst);e.ret_std(value.length,32);return;
   }

   if(symbol==='ReadFile'&&fileHandles.has(arg(0))){
    const h=fileHandles.get(arg(0)),dst=arg(1),n=arg(2),readPtr=arg(3);if(arg(4))throw new Error('Async read not implemented');
    const data=overlay.get(h.file)||extraFilesGet(h.file)||(h.file==='System/Default.ini'?defaultIni:h.file==='Maps/Bridge.aao'?bridge:null);if(!data)throw new Error('File content not loaded: '+h.file);
    const count=Math.min(n,data.length-h.position);new Uint8Array(e.memory.buffer).set(data.subarray(h.position,h.position+count),dst);h.position+=count;put(readPtr,count);fileEvents.push({operation:'read',file:h.file,offset:h.position-count,bytes:count});e.ret_std(1,20);return;
   }
   if(symbol==='SetFilePointer'&&fileHandles.has(arg(0))){const h=fileHandles.get(arg(0));if(arg(2))throw new Error('64-bit seek not implemented');const origin=arg(3)===0?0:arg(3)===1?h.position:arg(3)===2?fileManifest[h.file]:NaN;const next=origin+(arg(1)|0);if(!Number.isInteger(next)||next<0||next>fileManifest[h.file])throw new Error('Seek bounds');h.position=next;e.ret_std(next,16);return;}
   if(symbol==='ReadFile'){
    const handle=arg(0),dst=arg(1),n=arg(2),readPtr=arg(3),overlap=arg(4);
    if(handle!==0x4242||!fileOpen||overlap)throw new Error('Unsupported file read');
    if(dst+n>e.memory.buffer.byteLength)throw new Error('Read buffer bounds');
    const count=Math.min(n,bridge.length-filePosition);new Uint8Array(e.memory.buffer).set(bridge.subarray(filePosition,filePosition+count),dst);filePosition+=count;put(readPtr,count);readCalls++;e.ret_std(1,20);return;
   }
   if(symbol==='SetFilePointer'){
    const handle=arg(0),low=arg(1)|0,high=arg(2),mode=arg(3);if(handle!==0x4242||!fileOpen){lastError=6;e.ret_std(0xffffffff,16);return;}if(high)throw new Error('Unsupported 64-bit Bridge seek');
    const origin=mode===0?0:mode===1?filePosition:mode===2?bridge.length:NaN;const next=origin+low;
    if(!Number.isInteger(next)||next<0||next>bridge.length)throw new Error('Seek bounds');filePosition=next;seekCalls++;e.ret_std(next,16);return;
   }
   if(symbol==='CloseHandle'){if(guestEvents.delete(arg(0))){e.ret_std(1,4);return;}if(threadHandles.has(arg(0))){threadHandles.delete(arg(0));e.ret_std(1,4);return;}if(mutexes.has(arg(0))){const m=mutexes.get(arg(0));if(!--m.refs)mutexes.delete(arg(0));e.ret_std(1,4);return;}if(fileHandles.has(arg(0))){const h=fileHandles.get(arg(0));fileEvents.push({operation:'close',file:h.file,position:h.position});fileHandles.delete(arg(0));e.ret_std(1,4);return;}if(arg(0)!==0x4242||!fileOpen)throw new Error('Invalid close');fileOpen=false;e.ret_std(1,4);return;}

   if(['InitializeCriticalSection','EnterCriticalSection','LeaveCriticalSection','DeleteCriticalSection'].includes(symbol)){
    const p=arg(0);if(p+24>e.memory.buffer.byteLength)throw new Error('Critical section bounds');
    if(symbol==='InitializeCriticalSection'){if(locks.has(p))throw new Error('Critical section already initialized');locks.set(p,0);new Uint8Array(e.memory.buffer).fill(0,p,p+24);put(p+4,0xffffffff);}
    else{if(!locks.has(p))throw new Error('Uninitialized critical section');let depth=locks.get(p);
     if(symbol==='EnterCriticalSection'){if(depth&&lockOwners.get(p)!==currentThreadId)throw Error('THREAD_BLOCKING_LOCK_UNSUPPORTED');depth++;locks.set(p,depth);lockOwners.set(p,currentThreadId);put(p+4,depth-1);put(p+8,depth);put(p+12,currentThreadId);}
     if(symbol==='LeaveCriticalSection'){if(!depth||lockOwners.get(p)!==currentThreadId)throw new Error('Unowned critical section');depth--;locks.set(p,depth);if(!depth)lockOwners.delete(p);put(p+4,depth-1);put(p+8,depth);put(p+12,depth?currentThreadId:0);}
     if(symbol==='DeleteCriticalSection'){if(depth)throw new Error('Deleting locked critical section');locks.delete(p);}
    }e.ret_std(0,4);return;
   }
   // Win32 heaps for modules with a static CRT (binkw32): every heap handle maps onto the one bounded guest heap.
   if(symbol==='HeapCreate'){const h=0x7e100000+(win32Heaps.size<<4);win32Heaps.add(h);e.ret_std(h,12);return;}
   if(symbol==='HeapDestroy'){e.ret_std(win32Heaps.delete(arg(0))?1:0,4);return;}
   if(symbol==='GetProcessHeap'){win32Heaps.add(0x7e0f0000);e.ret_std(0x7e0f0000,0);return;}
   if(symbol==='HeapAlloc'){if(!win32Heaps.has(arg(0)))throw new Error('HeapAlloc on unknown heap 0x'+arg(0).toString(16));const n=Math.max(1,arg(2));const p=guestMemory.allocate(n);new Uint8Array(e.memory.buffer,p,n).fill(0);e.ret_std(p,12);return;}
   if(symbol==='HeapFree'){if(arg(2))guestMemory.free(arg(2));e.ret_std(1,12);return;}
   if(symbol==='HeapReAlloc'){const old=arg(2),n=Math.max(1,arg(3)),before=guestMemory.allocations.get(old)||0;if(arg(1)&0x10){e.ret_std(before>=n?old:0,16);return;}const p=guestMemory.reallocate(old,n);if(n>before)new Uint8Array(e.memory.buffer,p+before,n-before).fill(0);e.ret_std(p,16);return;}
   if(symbol==='HeapSize'){const n=guestMemory.allocations.get(arg(2));e.ret_std(n===undefined?0xffffffff:n,12);return;}
   if(symbol==='VirtualAlloc'){const address=arg(0),size=arg(1),type=arg(2);if(address&&(type&0x1000)&&virtualRegions.has(address)){e.ret_std(address,16);return;}if(address){e.ret_std(0,16);return;}const p=guestMemory.allocate(Math.max(1,(size+0xfff)&~0xfff));new Uint8Array(e.memory.buffer,p,size).fill(0);virtualRegions.add(p);e.ret_std(p,16);return;}
   if(symbol==='VirtualFree'){const p=arg(0),type=arg(2);if(type&0x8000){if(virtualRegions.delete(p))guestMemory.free(p);}e.ret_std(1,12);return;}
   if(symbol==='GetStartupInfoA'||symbol==='GetStartupInfoW'){const p=arg(0);new Uint8Array(e.memory.buffer,p,68).fill(0);put(p,68);e.ret_std(0,4);return;}
   if(symbol==='GetStdHandle'){const n=arg(0)|0;e.ret_std(n===-10?0x7e200010:n===-11?0x7e200011:n===-12?0x7e200012:0xffffffff,4);return;}
   if(symbol==='GetFileType'){e.ret_std([0x7e200010,0x7e200011,0x7e200012].includes(arg(0))?2:0,4);return;}
   if(symbol==='SetHandleCount'){e.ret_std(arg(0),4);return;}
   if(symbol==='GetCommandLineA'){if(!commandLineA){const s='ArmyOps.exe';commandLineA=guestMemory.allocate(s.length+1);for(let i=0;i<=s.length;i++)view.setUint8(commandLineA+i,i<s.length?s.charCodeAt(i):0);}e.ret_std(commandLineA,0);return;}
   if(symbol==='GetEnvironmentStringsW'||symbol==='GetEnvironmentStrings'||symbol==='GetEnvironmentStringsA'){const wideEnv=symbol.endsWith('W'),n=wideEnv?4:2,p=guestMemory.allocate(n);new Uint8Array(e.memory.buffer,p,n).fill(0);e.ret_std(p,0);return;}
   if(symbol==='FreeEnvironmentStringsW'||symbol==='FreeEnvironmentStringsA'){guestMemory.free(arg(0));e.ret_std(1,4);return;}
   if(symbol==='GetACP'){e.ret_std(1252,0);return;}
   if(symbol==='GetOEMCP'){e.ret_std(437,0);return;}
   if(symbol==='GetCPInfo'){const p=arg(1);new Uint8Array(e.memory.buffer,p,20).fill(0);put(p,1);view.setUint8(p+4,0x3f);e.ret_std(1,8);return;}
   if(symbol==='SetErrorMode'){const previous=errorMode;errorMode=arg(0);e.ret_std(previous,4);return;}
   // Locale helpers used by static CRTs: C1 classification and case mapping for Windows-1252 text.
   if(symbol==='GetStringTypeW'||symbol==='GetStringTypeA'||symbol==='GetStringTypeExA'){
    const ex=symbol==='GetStringTypeExA',isA=symbol!=='GetStringTypeW',o=isA?1:0;const infoType=arg(o),src=arg(o+1);let n=arg(o+2)|0;const out=arg(o+3);
    if(infoType!==1){e.ret_std(0,isA?20:16);return;}
    if(n===-1){n=0;while(isA?view.getUint8(src+n):view.getUint16(src+n*2,true))n++;n++;}
    for(let i=0;i<n;i++){const code=isA?(()=>{const b=view.getUint8(src+i);return b<0x80?b:CP1252[b-0x80];})():view.getUint16(src+i*2,true);const ch=String.fromCharCode(code);let t=0;
     if(code<0x20||code===0x7f)t|=0x20;if(code===0x20||code===9)t|=0x40;if((code>=9&&code<=13)||code===0x20)t|=8;if(code>=0x30&&code<=0x39)t|=4|0x80;if(/[a-fA-F]/.test(ch))t|=0x80;
     if(ch.toUpperCase()!==ch.toLowerCase()){t|=0x100;t|=ch===ch.toUpperCase()?1:2;}else if(code>0x20&&code!==0x7f&&!(code>=0x30&&code<=0x39)&&code<0x100)t|=0x10;
     view.setUint16(out+i*2,t,true);}
    e.ret_std(1,ex?20:isA?20:16);return;}
   if(symbol==='LCMapStringW'||symbol==='LCMapStringA'){
    const isA=symbol==='LCMapStringA',flags=arg(1),src=arg(2);let n=arg(3)|0;const dst=arg(4),capacity=arg(5);
    if(n===-1){n=0;while(isA?view.getUint8(src+n):view.getUint16(src+n*2,true))n++;n++;}
    if(flags&~0x300)throw new Error('Unsupported LCMapString flags 0x'+flags.toString(16));
    const read=i=>isA?view.getUint8(src+i):view.getUint16(src+i*2,true);const map=c=>{const ch=String.fromCharCode(isA&&c>=0x80?CP1252[c-0x80]:c);const m=flags&0x100?ch.toLowerCase():flags&0x200?ch.toUpperCase():ch;let code=m.length===1?m.charCodeAt(0):c;if(isA&&code>=0x80){const k=CP1252.indexOf(code);code=k>=0?0x80+k:c;}return code;};
    if(!capacity){e.ret_std(n,24);return;}if(capacity<n){lastError=122;e.ret_std(0,24);return;}
    for(let i=0;i<n;i++){const c=map(read(i));if(isA)view.setUint8(dst+i,c);else view.setUint16(dst+i*2,c,true);}e.ret_std(n,24);return;}
   if(symbol==='GetLocaleInfoA'||symbol==='GetLocaleInfoW'){
    // en-US answers for the fields CRT startup asks for (code pages, decimal and thousand separators).
    const type=arg(1)&0xffff,values={0x0b:'437',0x1004:'1252',0x0e:'.',0x0f:',',0x10:'3;0',0x14:'$',0x15:'.',0x16:',',0x18:'3;0'},v=values[type];if(v===undefined){lastError=1004;e.ret_std(0,16);return;}
    const dst=arg(2),capacity=arg(3);if(!capacity){e.ret_std(v.length+1,16);return;}if(capacity<v.length+1){lastError=122;e.ret_std(0,16);return;}
    for(let i=0;i<=v.length;i++){const c=i<v.length?v.charCodeAt(i):0;if(symbol.endsWith('A'))view.setUint8(dst+i,c);else view.setUint16(dst+i*2,c,true);}e.ret_std(v.length+1,16);return;}
   if(symbol==='GetWindowsDirectoryA'||symbol==='GetSystemDirectoryA'||symbol==='GetWindowsDirectoryW'||symbol==='GetSystemDirectoryW'){
    // Virtual Windows XP layout; nothing on the host is exposed.
    const v=symbol.startsWith('GetWindows')?'C:\\WINDOWS':'C:\\WINDOWS\\system32',dst=arg(0),capacity=arg(1);if(capacity<=v.length){e.ret_std(v.length+1,8);return;}
    for(let i=0;i<=v.length;i++){const c=i<v.length?v.charCodeAt(i):0;if(symbol.endsWith('A'))view.setUint8(dst+i,c);else view.setUint16(dst+i*2,c,true);}e.ret_std(v.length,8);return;}
   if(symbol==='GetVersionExA'){
    const p=arg(0),size=get(p);if(size!==148&&size!==156){e.ret_std(0,4);return;}
    new Uint8Array(e.memory.buffer).fill(0,p+4,p+size);put(p+4,5);put(p+8,1);put(p+12,2600);put(p+16,2);
    new Uint8Array(e.memory.buffer).set(new TextEncoder().encode('Service Pack 3'),p+20);
    if(size===156){view.setUint16(p+148,3,true);new Uint8Array(e.memory.buffer)[p+154]=1;}
    e.ret_std(1,4);return;
   }
   // Language and locale of the system and user: US English (0x0409), the language of the 2.8.5 client's int files.
   if(['GetSystemDefaultLangID','GetUserDefaultLangID','GetSystemDefaultUILanguage','GetUserDefaultUILanguage'].includes(symbol)){e.ret_std(0x0409,0);return;}
   if(symbol==='GetSystemDefaultLCID'||symbol==='GetUserDefaultLCID'||symbol==='GetThreadLocale'){e.ret_std(0x0409,0);return;}
   if(symbol==='GetLocalTime'){systemTimeEvents.push({pointer:arg(0),fields:writeLocalSystemTime(view,arg(0),clock.unixMs())});e.ret_std(0,4);return;}
   if(symbol==='GetSystemTimeAsFileTime'){const t=(BigInt(Math.floor(clock.unixMs()))+11644473600000n)*10000n;view.setBigUint64(arg(0),t,true);e.ret_std(0,4);return;}
   if(symbol==='GetCurrentProcessId'||symbol==='GetCurrentThreadId'){e.ret_std(symbol==='GetCurrentThreadId'?currentThreadId:1,0);return;}
   if(symbol==='GetTickCount'){e.ret_std(Math.floor(clock.monotonicMs())>>>0,0);return;}
   // Translated x86 runs on the generic (x87/integer) code paths; no MMX/SSE feature is advertised, so the original picks its portable routines.
   if(symbol==='IsProcessorFeaturePresent'){processorFeatureQueries.push(arg(0));e.ret_std(0,4);return;}
   if(symbol==='QueryPerformanceCounter'){const us=Math.floor(clock.monotonicMs()*1000),p=arg(0);view.setUint32(p,us>>>0,true);view.setUint32(p+4,Math.floor(us/4294967296)>>>0,true);e.ret_std(1,4);return;}
   if(symbol==='QueryPerformanceFrequency'){view.setBigInt64(arg(0),1000000n,true);e.ret_std(1,4);return;}
  }
  // Netbios(PNCB), consistent with GetAdaptersInfo: no adapters. NCBENUM (0x37) returns an empty LANA_ENUM; any other
  // command gets NRC_BRIDGE (0x23, invalid LANA). The host MAC address is never queried.
  if(dl==='netapi32.dll'&&symbol==='Netbios'){const ncb=arg(0);const command=view.getUint8(ncb)&0x7f;let code=0x23;
   if(command===0x37){const buffer=get(ncb+4),length=view.getUint16(ncb+8,true);if(buffer&&length>=1){view.setUint8(buffer,0);code=0;}else code=0x01;}
   view.setUint8(ncb+1,code);adapterInfoEvents.push({netbios:'0x'+command.toString(16),result:code});e.ret_std(code,4);return;}
  if(dl==='iphlpapi.dll'&&symbol==='GetAdaptersInfo'){
   const buffer=arg(0),sizePointer=arg(1),result=!sizePointer||sizePointer+4>view.byteLength?87:232;
   adapterInfoEvents.push({buffer,sizePointer,result,scope:'Guest runtime exposes no network adapters; host MAC not queried'});e.ret_std(result,8);return;
  }
  if(['wsock32.dll','ws2_32.dll'].includes(dl)&&!['htonl','ntohl','htons','ntohs','gethostname','WSAGetLastError','inet_addr'].includes(symbol)){
   // Winsock goes through winsock.mjs and its network backend (closed virtual network unless a transport is attached).
   const r=winsock.call(symbol,arg,{ansi,allocate:n=>guestMemory.allocate(n),copyString:t=>{const q=guestMemory.allocate(t.length+1);for(let i=0;i<=t.length;i++)view.setUint8(q+i,i<t.length?t.charCodeAt(i):0);return q;}});
   if(r){e.ret_std(r.value,r.bytes);return;}
  }
  if(['wsock32.dll','ws2_32.dll'].includes(dl)&&['htonl','ntohl','htons','ntohs'].includes(symbol)){
   // Pure byte-order helpers (x86 guest is little-endian); no transport involved.
   const v=arg(0)>>>0;const swapped=symbol.endsWith('l')?(((v&0xff)<<24)|((v&0xff00)<<8)|((v>>>8)&0xff00)|(v>>>24))>>>0:(((v&0xff)<<8)|((v>>>8)&0xff))&0xffff;e.ret_std(swapped,4);return;
  }
  if(['wsock32.dll','ws2_32.dll'].includes(dl)&&symbol==='gethostname'){
   // The guest has a fixed virtual host name; no host machine name is exposed.
   const buffer=arg(0),length=arg(1),name='aa285-guest';if(!buffer||length<=name.length){socketErrors.set(currentThreadId,10014);e.ret_std(0xffffffff,8);return;}
   for(let i=0;i<=name.length;i++)view.setUint8(buffer+i,i<name.length?name.charCodeAt(i):0);resolverEvents.push({threadId:currentThreadId,operation:'gethostname',name});e.ret_std(0,8);return;
  }
  if(['wsock32.dll','ws2_32.dll'].includes(dl)&&symbol==='WSAGetLastError'){e.ret_std(socketErrors.get(currentThreadId)||0,0);return;}
  if(['wsock32.dll','ws2_32.dll'].includes(dl)&&symbol==='inet_addr'){e.ret_std(inetAddrXP(view,arg(0)),4);return;}
  // No socket transport is attached yet. Report the documented startup failure,
  // leaving the original engine to choose its own offline/error path.

  if(dl==='user32.dll'&&symbol==='LoadIconW')windowRequests.push({operation:symbol,instance:arg(0),resource:arg(1)<=65535?arg(1):wide(arg(1)),implemented:false});
  if(dl==='advapi32.dll'){const result=registry.call(dll,symbol,arg);if(result.handled){e.ret_std(result.value,result.bytes);return;}}
  // DSOUND #6 DirectSoundCaptureCreate(guid, out, outer): ALAudio's voice-chat microphone. No capture device here yet:
  // DSERR_NODRIVER and a null interface, which ALAudio treats as 'voice capture unavailable'.
  if(dl==='dsound.dll'&&(symbol==='#6'||symbol==='DirectSoundCaptureCreate'||symbol==='#12'||symbol==='DirectSoundCaptureCreate8')){if(arg(1))put(arg(1),0);e.ret_std(0x88780078,12);return;}
  if(dl!=='msvcr71.dll'&&!(dl==='msvcrt.dll'&&['malloc','free','calloc','realloc','_strdup','__dllonexit','memset','memcpy'].includes(symbol)))throw new Error('UNIMPLEMENTED_IMPORT: '+dll+'!'+symbol);
  if(symbol==='wcstombs'){const r=wcstombsAscii(view,arg(0),arg(1),arg(2));conversionEvents.push({operation:symbol,count:arg(2),...r});e.ret(r.value);return;}
  if(symbol==='strtol'){const r=strtol32(view,arg(0),arg(1),arg(2));integerConversions.push(r);e.ret(r.value);return;}
  if(symbol==='strtod'){const r=strtodDecimal(view,arg(0),arg(1));decimalConversions.push(r);e.ret_double(r.value);return;}
  if(symbol==='_isctype'){const c=arg(0)|0;if(c>127&&c<=255)throw Error('NON_ASCII_CTYPE_UNSUPPORTED');e.ret(asciiCtype(c)&arg(1));return;}
  if(symbol==='strchr'){e.ret(strchr(view,arg(0),arg(1)));return;}
  if(symbol==='strncat'){const result=strncat(view,arg(0),arg(1),arg(2));comparisonEvents.push({operation:symbol,count:arg(2)});e.ret(result);return;}
  if(symbol==='strncmp'){const count=arg(2),value=strncmp(view,arg(0),arg(1),count);comparisonEvents.push({operation:symbol,count,value});e.ret(value);return;}
  if(symbol==='wcslen'){e.ret(wide(arg(0)).length);return;}
  if(symbol==='iswspace'){e.ret(iswspace(arg(0)));return;}
  if(symbol==='_wcsupr'){e.ret(wcsupr(view,arg(0)));return;}
  if(symbol==='_getcwd'){const buffer=arg(0),max=arg(1)|0,value=cwd;if(!buffer){e.ret(0);return;}if(max<=value.length||buffer+max>view.byteLength){e.ret(0);return;}for(let i=0;i<=value.length;i++)view.setUint8(buffer+i,i<value.length?value.charCodeAt(i):0);fileEvents.push({operation:'getcwd',value});e.ret(buffer);return;}
  if(symbol==='_mkdir'){const path=ansi(arg(0));sessionDirectories.add(path.replaceAll('\\','/').toLowerCase());fileEvents.push({operation:'mkdir',path,scope:'session-only directory; nothing is created on the host'});e.ret(0);return;}
  if(symbol==='_chmod'){fileEvents.push({operation:'chmod',path:ansi(arg(0)),mode:arg(1),scope:'ignored; session overlay has no permissions'});e.ret(0);return;}
  if(symbol==='_errno'){if(!errnoAddress){errnoAddress=allocate(4);put(errnoAddress,0);}e.ret(errnoAddress);return;}
  if(symbol==='wcsncmp'){e.ret(wcsncmp16(view,arg(0),arg(1),arg(2)));return;}
  if(symbol==='_wcsicmp'){const a=wide(arg(0)).toUpperCase(),b=wide(arg(1)).toUpperCase();e.ret(a===b?0:a<b?-1:1);return;}
  if(symbol==='_vsnwprintf'){const dst=arg(0),limit=arg(1),format=wide(arg(2));const unsupported=format.replace(/%([-+ #0]*)(\d+)?(?:\.(\d+))?(h|l|I64)?([%diuxXpscfgeE])/g,'');if(unsupported.includes('%'))throw new Error('Unsupported format: '+format);const text=formatWide(format,arg(3),view,wide,ansi);if(text.length>=limit){for(let i=0;i<limit;i++)view.setUint16(dst+i*2,text.charCodeAt(i),true);e.ret(0xffffffff);}else{writeWide(dst,text);e.ret(text.length);}return;}
  if(symbol==='wcscpy'){
   const dst=arg(0),src=arg(1);let n=0;
   for(;;n+=2){if(src+n+2>e.memory.buffer.byteLength||dst+n+2>e.memory.buffer.byteLength)throw new Error('Wide string bounds');const ch=view.getUint16(src+n,true);view.setUint16(dst+n,ch,true);if(ch===0)break;}
   e.ret(dst);return;
  }
  if(symbol==='_wcsnicmp'){const n=arg(2);if(n>1048576)throw new Error('Compare bounds');let result=0;for(let i=0;i<n;i++){let a=view.getUint16(arg(0)+i*2,true),b=view.getUint16(arg(1)+i*2,true);if(a>127||b>127)throw new Error('Non-ASCII comparison');a=a>=65&&a<=90?a+32:a;b=b>=65&&b<=90?b+32:b;if(a!==b){result=a<b?-1:1;break;}if(!a)break;}e.ret(result);return;}
  // _strdate/_strtime and wide variants: 'MM/DD/YY' and 'HH:MM:SS' of the host's local time into the caller's buffer (9 chars + NUL).
  if(dll.toLowerCase()==='msvcr71.dll'&&/^_w?str(date|time)$/.test(symbol)){const p=arg(0);const d=new Date(clock.unixMs());const two=n=>String(n).padStart(2,'0');
   const text=/date$/.test(symbol)?two(d.getMonth()+1)+'/'+two(d.getDate())+'/'+two(d.getFullYear()%100):two(d.getHours())+':'+two(d.getMinutes())+':'+two(d.getSeconds());
   if(p){if(symbol.startsWith('_w'))writeWide(p,text);else{for(let i=0;i<text.length;i++)view.setUint8(p+i,text.charCodeAt(i));view.setUint8(p+text.length,0);}}e.ret(p);return;}
  // localtime/gmtime(const time_t*): the CRT's static struct tm (9 ints), filled from the host clock's time zone (localtime) or UTC.
  if(dll.toLowerCase()==='msvcr71.dll'&&(symbol==='localtime'||symbol==='gmtime')){const p=arg(0);if(!p){e.ret(0);return;}const t=get(p)|0;if(t<0){e.ret(0);return;}
   const d=new Date(t*1000),utc=symbol==='gmtime';tmBuffer??=allocate(64);const f=utc?[d.getUTCSeconds(),d.getUTCMinutes(),d.getUTCHours(),d.getUTCDate(),d.getUTCMonth(),d.getUTCFullYear()-1900,d.getUTCDay()]:[d.getSeconds(),d.getMinutes(),d.getHours(),d.getDate(),d.getMonth(),d.getFullYear()-1900,d.getDay()];
   const yday=Math.round((Date.UTC(f[5]+1900,f[4],f[3])-Date.UTC(f[5]+1900,0,1))/86400000),y=f[5]+1900;
   const jan=new Date(y,0,1).getTimezoneOffset(),jul=new Date(y,6,1).getTimezoneOffset(),isdst=utc?0:(Math.max(jan,jul)!==d.getTimezoneOffset()?1:0);
   [...f,yday,isdst].forEach((v,i)=>put(tmBuffer+i*4,v));e.ret(tmBuffer);return;}
  if(dll.toLowerCase()==='msvcr71.dll'&&symbol==='time'){const seconds=Math.floor(clock.unixMs()/1000);if(seconds<0||seconds>2147483647)throw new Error('time_t outside signed 32-bit range');if(arg(0))put(arg(0),seconds);e.ret(seconds);return;}
  if(symbol==='_wtof'){const text=wide(arg(0)),match=text.match(/^[ \t\n\v\f\r]*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)/);if(!match&&/inf|nan/i.test(text))throw new Error('Non-finite _wtof unsupported');const value=match?Number(match[1]):0;if(!Number.isFinite(value))throw new Error('_wtof overflow');e.ret_double(value);return;}
  // _itow/_itoa/_ltow/_ltoa/_ultow/_ultoa (cdecl value, buffer, radix -> buffer): MSVCRT signs only radix 10, digits lower case.
   if(['_itow','_itoa','_ltow','_ltoa','_ultow','_ultoa'].includes(symbol)){const raw=arg(0)>>>0,buffer=arg(1),radix=arg(2);if(radix<2||radix>36)throw new Error(symbol+' radix unsupported: '+radix);
    const signed=!symbol.startsWith('_ul')&&radix===10&&(raw|0)<0;const text=(signed?'-':'')+(signed?(-(raw|0)):raw).toString(radix);
    if(symbol.endsWith('w'))writeWide(buffer,text);else writeAnsi(buffer,text);e.ret(buffer);return;}
   if(symbol==='_wtoi'){const match=wide(arg(0)).match(/^[ \t\n\v\f\r]*([+-]?\d+)/);const value=match?BigInt(match[1]):0n;if(value< -2147483648n||value>2147483647n)throw new Error('_wtoi overflow unsupported');e.ret(Number(value));return;}
  if(symbol==='_stricmp'){const a=ansi(arg(0)),b=ansi(arg(1));if(/[^\x00-\x7f]/.test(a+b))throw new Error('Non-ASCII _stricmp unsupported');const x=a.toLowerCase(),y=b.toLowerCase();e.ret(x===y?0:x<y?-1:1);return;}
  // _wfopen (training maps M24/M82 ranges write their score logs with it): the same session-memory files as fopen.
  if(symbol==='fopen'||symbol==='_wfopen'){const wideOpen=symbol==='_wfopen',path=wideOpen?wide(arg(0)):ansi(arg(0)),mode=(wideOpen?wide(arg(1)):ansi(arg(1))).replace(/,.*$/,'');crtOpenRequests.push({path,mode});if(/^[wa]b?\+?$|^[wa]\+?b$|^r\+b?$|^rb\+$/.test(mode)){
     // Session-memory write: the file lives in the overlay for this run only; the host file system is never touched.
     const file=resolveFile(path)||path.replace(/\\/g,'/');const existing=overlay.get(file)||extraFilesGet(file);const append=mode[0]==='a',keep=mode[0]==='r';
     const data=keep||append?new Uint8Array(existing||[]):new Uint8Array(0);if(keep&&!existing){e.ret(0);return;}
     const handle=nextCrtFile++;crtFiles.set(handle,{file,data,position:append?data.length:0,eof:false,text:null,writable:true});fileEvents.push({operation:'fopen',file,mode,scope:'session-memory write'});e.ret(handle);return;}
    if(!['rb','r','rt'].includes(mode))throw new Error('CRT fopen mode unsupported: '+JSON.stringify({path,mode}));const file=resolveFile(path),data=overlay.get(file)||extraFilesGet(file)||(file==='System/Default.ini'?defaultIni:file==='Maps/Bridge.aao'?bridge:null);if(!file){e.ret(0);return;}if(!data)throw new Error('CRT file data not loaded: '+file);const handle=nextCrtFile++;crtFiles.set(handle,{file,data,position:0,eof:false,text:mode==='rb'?null:createTextReader(data.paged?data.subarray():data)});fileEvents.push({operation:'fopen',file,mode});e.ret(handle);return;}
  // The chat log (BroadcastHandler.WriteChatLog with bLogChats: fopen "ChatLogs\ChatLog-<date>.log" "a+", fprintf the
  // "<yyyymmdd>:<hhmmss> (MT: m:ss): " prefix, fputs the line, fputs "\n", fclose): its text goes to options.onMatchLog
  // (aa-server's chat hook for the map vote, kill-feed.mjs) and is not kept.
  const chatLogStream=handle=>{const h=crtFiles.get(handle);return !!(h?.writable&&/(^|\/)ChatLogs\//i.test(h.file));};
  const chatLogWrite=(handle,text)=>{try{options.onMatchLog?.(crtFiles.get(handle).file,new TextEncoder().encode(text));}catch{}};
  if(symbol==='fputs'||symbol==='fputws'){
   // Text written to a CRT stream. Known read-only files reject it (EOF); anything else is treated as console output and kept in the engine log.
   const handle=arg(1),text=symbol==='fputs'?ansi(arg(0)):wide(arg(0));if(chatLogStream(handle)){chatLogWrite(handle,text);e.ret(1);return;}if(crtFiles.has(handle)){e.ret(-1);return;}
   logs.push('CRT stream 0x'+handle.toString(16)+': '+text.replace(/\r?\n$/,''));fileEvents.push({operation:symbol,handle,bytes:text.length});e.ret(text.length>0?1:0);return;
  }
  const isStdStream=f=>f>=iobArea&&f<iobArea+3*32;
  if(symbol==='fwrite'&&isStdStream(arg(3))){const n=arg(1)*arg(2);logs.push('CRT stream '+((arg(3)-iobArea)>>5)+': '+String.fromCharCode(...new Uint8Array(e.memory.buffer,arg(0),Math.min(n,400))).replace(/\r?\n$/,''));e.ret(arg(2));return;}
  if(symbol==='fwrite'){const h=crtFiles.get(arg(3));if(!h||!h.writable)throw new Error('fwrite on a read-only or unknown CRT stream');const n=arg(1)*arg(2);const end=h.position+n;if(end>h.data.length){const grown=new Uint8Array(end);grown.set(h.data);h.data=grown;}h.data.set(new Uint8Array(e.memory.buffer,arg(0),n),h.position);h.position=end;fileEvents.push({operation:'fwrite',file:h.file,bytes:n});e.ret(arg(2));return;}
  // fgets(buffer, n, stream): at most n-1 bytes, stops after '\n', NUL-terminated; NULL at end of file (bot AI XML files).
  if(symbol==='fgets'){const dst=arg(0),n=arg(1)|0,h=crtFiles.get(arg(2));if(!h)throw new Error('Invalid CRT file');if(n<=0||dst+n>view.byteLength){e.ret(0);return;}
   let bytes;if(h.text)bytes=h.text.line(n-1);else{const d=h.data.paged?h.data.subarray():h.data;let end=h.position;while(end<d.length&&end-h.position<n-1){if(d[end++]===10)break;}bytes=d.subarray(h.position,end);h.position=end;h.eof=end>=d.length;}
   if(!bytes.length){e.ret(0);return;}const m=new Uint8Array(view.buffer);m.set(bytes,dst);m[dst+bytes.length]=0;e.ret(dst);return;}
  if(['fread','fseek','ftell','fclose','feof','ferror'].includes(symbol)){
   const handle=arg(symbol==='fread'?3:0),h=crtFiles.get(handle);if(!h)throw new Error('Invalid CRT file');
   if(symbol==='fread'){const size=arg(1),count=arg(2),n=size*count;if(!Number.isSafeInteger(n)||n>e.memory.buffer.byteLength)throw new Error('fread bounds');if(h.text){const dst=arg(0);if(dst+n>view.byteLength)throw Error('Text fread destination bounds');const bytes=h.text.read(n);new Uint8Array(view.buffer,dst,bytes.length).set(bytes);fileEvents.push({operation:'fread',file:h.file,bytes:bytes.length,text:true});e.ret(size?Math.floor(bytes.length/size):0);return;}const take=Math.min(n,Math.max(0,h.data.length-h.position));if(take)new Uint8Array(e.memory.buffer).set(h.data.subarray(h.position,h.position+take),arg(0));h.position+=take;h.eof=take<n;fileEvents.push({operation:'fread',file:h.file,bytes:take});e.ret(size?Math.floor(take/size):0);return;}
   if(symbol==='fseek'){if(h.text){e.ret(h.text.seek(arg(1)|0,arg(2)));return;}const mode=arg(2),base=mode===0?0:mode===1?h.position:mode===2?h.data.length:NaN,next=base+(arg(1)|0);if(!Number.isSafeInteger(next)||next<0||next>0x7fffffff){e.ret(-1);return;}h.position=next;h.eof=false;e.ret(0);return;}
   if(symbol==='ftell'){e.ret(h.text?h.text.tell():h.position);return;}if(symbol==='fclose'){if(h.writable)overlay.set(h.file,h.data);fileEvents.push({operation:'fclose',file:h.file,text:!!h.text});crtFiles.delete(handle);e.ret(0);return;}e.ret(symbol==='feof'&&(h.text?h.text.eof:h.eof)?1:0);return;
  }

  if(symbol==='_CxxThrowException'){
   const object=arg(0),throwInfo=arg(1),sp=e.cpu_esp();
   const words=(p,n)=>p>0&&p+n*4<=view.byteLength?Array.from({length:n},(_,i)=>get(p+i*4)):[];
   const objectWords=words(object,8),pointee=objectWords[0]||0;
   const exceptionFrames=[];const seenFrames=new Set();for(let frame=e.cpu_seh();frame!==0xffffffff&&exceptionFrames.length<64;frame=get(frame)){if(!frame||frame+16>view.byteLength||seenFrames.has(frame))break;seenFrames.add(frame);exceptionFrames.push({frame,previous:get(frame),handler:get(frame+4),state:get(frame+8)|0,savedFramePointer:get(frame+12)});}
   const bytes=(p,n)=>p>0&&p+n<=view.byteLength?Array.from(new Uint8Array(view.buffer,p,n)):[];
   let exceptionPlan;try{exceptionPlan=inspectPointerCatch(view,e.cpu_seh(),throwInfo)}catch(error){exceptionPlan={unsupported:error.message}}
   let skippedFrames=0,skippedActions=0;
   // No catch in the innermost frame: walk outer SEH frames (as RtlUnwind would) to the first one with a matching typed catch.
   // Frames passed over must have no try block for their state; their pending destructor funclets are not run (logged).
   if(exceptionPlan===null&&get(0x1500000)===e.cpu_seh()){for(let k=1;k<exceptionFrames.length;k++){const inner=exceptionFrames[k-1];let innerPlan=null;try{const h=inner.handler;if(view.getUint8(h)===0xb8){const info=get(h+1);if(get(info)===0x19930520&&inner.state>=0){let st=inner.state;const unwind=get(info+8);for(let g=0;st>=0&&g<256;g++){if(get(unwind+st*8+4))skippedActions++;st=get(unwind+st*8)|0;}}}}catch{}
     let plan;try{plan=inspectPointerCatch(view,exceptionFrames[k].frame,throwInfo)}catch(error){plan={unsupported:error.message}}
     if(plan&&plan.unsupported&&/Inactive exception state|Unsupported exception handler thunk/.test(plan.unsupported))plan=null;
     if(plan===null)continue;
     if(!plan.unsupported){skippedFrames=k;view.setUint32(0x1500000,exceptionFrames[k].frame,true);exceptionPlan=plan;if(!e.begin_pointer_catch(plan.frame,plan.catchAddress,plan.catchOffset,pointee,plan.catchHigh,plan.targetState)){const diag=e.pointer_catch_diagnose?e.pointer_catch_diagnose(plan.frame,plan.catchAddress,plan.catchOffset):null;view.setUint32(0x1500000,exceptionFrames[0].frame,true);exceptionPlan={unsupported:'outer frame transfer refused',diag,plan};skippedFrames=0}else{logs.push('Original pointer exception unwound '+k+' frames ('+skippedActions+' destructors skipped) to catch 0x'+plan.catchAddress.toString(16));guestExceptions.push({catchAddress:plan.catchAddress,outer:k,pointee});return;}}
     else exceptionPlan=plan;break;}}
   if(exceptionPlan&&!exceptionPlan.unsupported&&!exceptionPlan.unwindActions.length&&e.begin_pointer_catch(exceptionPlan.frame,exceptionPlan.catchAddress,exceptionPlan.catchOffset,pointee,exceptionPlan.catchHigh,exceptionPlan.targetState)){const thrownText=(()=>{try{if(pointee>0&&pointee+2<=view.byteLength){const w=wide(pointee);if(w&&/^[\x20-\x7e]{3,}/.test(w))return w.slice(0,200);const a=ansi(pointee);if(a&&/^[\x20-\x7e]{3,}/.test(a))return a.slice(0,200);}}catch{}return null;})();logs.push('Original pointer exception transferred to catch 0x'+exceptionPlan.catchAddress.toString(16)+(thrownText?' thrown: '+thrownText:' thrown object 0x'+pointee.toString(16)));guestExceptions.push({catchAddress:exceptionPlan.catchAddress,thrownText,pointee,recentEntries:recentEntries.snapshot().slice(-24).map(a=>'0x'+a.toString(16))});return;}
   throw Error('ORIGINAL_CPP_EXCEPTION: '+JSON.stringify({recentFiles:fileEvents.slice(-14).map(f=>({op:f.operation,file:f.file||f.pattern||f.path,result:f.result})),recentLogs:logs.slice(-6),exceptionBoundary:e.exception_boundary(),catchDiagnosis:exceptionPlan&&!exceptionPlan.unsupported&&e.pointer_catch_diagnose?e.pointer_catch_diagnose(exceptionPlan.frame,exceptionPlan.catchAddress,exceptionPlan.catchOffset):null,thrownText:(()=>{try{const w=wide(pointee);return /^[\x20-\x7e]{3,}/.test(w)?w.slice(0,160):null;}catch{return null;}})(),exceptionPlan,exceptionFrames,attachmentObjects:Array.from({length:get(0x121ce9c)},(_,i)=>get(get(0x121ce98)+i*4)).filter(p=>p&&/helmet|mich|attachments/i.test(objectName(p))).map(p=>({name:objectName(p),className:objectName(get(p+0x28)),outer:get(p+0x1c)?objectName(get(p+0x1c)):null})),assetFiles:fileEvents.filter(x=>[x.path,x.file,x.pattern].some(p=>p&&/T_AAO_Attachments/i.test(p))).slice(-20),staticLoadObjectRequests,localizationRequests,localizationFiles:fileEvents.filter(x=>[x.path,x.file,x.pattern].some(p=>p&&/\.(int|est|eng)/i.test(p))).slice(-24),lastStaticLoadObject,object,throwInfo,objectWords,throwInfoWords:words(throwInfo,4),pointeeBytes:bytes(pointee,128),stack:words(sp,16),recentEntries:recentEntries.snapshot().map(x=>'0x'+x.toString(16)),recentLogs:logs.slice(-16)}));
  }
  if(symbol==='longjmp'){
   {const buf=arg(0),value=arg(1);if(jmpFrames.some(f=>f.bufs.has(buf))){const err=new Error('guest longjmp');err.guestLongjmp=true;err.buf=buf;err.value=value||1;throw err;}}
   // MSVC jmp_buf: Ebp Ebx Edi Esi Esp Eip Registration TryLevel Cookie UnwindFunc UnwindData[6]. Diagnostic boundary until the transfer is implemented.
   const buf=arg(0),value=arg(1),w=Array.from({length:16},(_,i)=>get(buf+i*4)),chain=[];for(let f=get(e.cpu_fs_base?e.cpu_fs_base():0)||0,n=0;f&&f!==0xffffffff&&n<12;f=get(f),n++)chain.push('0x'+f.toString(16));
   const named=['ebp','ebx','edi','esi','esp','eip','registration','tryLevel','cookie','unwindFunc'].reduce((o,k,i)=>(o[k]='0x'+(w[i]>>>0).toString(16),o),{});
   throw new Error('UNIMPLEMENTED_IMPORT: MSVCR71.dll!longjmp '+JSON.stringify({value,jmpBuf:named,currentEsp:'0x'+e.cpu_esp().toString(16),targetIsContinuation:e.is_continuation?e.is_continuation(w[5]):null,hostBoundary:e.continuation_boundary?e.continuation_boundary():null,chain,caller:recentEntries.snapshot().slice(-12).map(a=>'0x'+a.toString(16)),lastPrintf:printfEvents.slice(-12).map(x=>x.text||x.format),strtodTail:(typeof strtodEvents!=='undefined'?strtodEvents.slice(-8):null)}));
  }
  if(symbol==='_setjmp3'){const buffer=arg(0),count=arg(1),sp=e.cpu_esp(),returnAddress=get(sp);if(buffer+64>view.byteLength)throw Error('setjmp3 buffer outside guest memory');e.crt_setjmp3();if(e.cpu_eax()!==0||e.cpu_esp()!==sp+4||get(buffer+16)!==sp||get(buffer+20)!==returnAddress)throw Error('Original setjmp3 ABI mismatch');contextSaveEvents.push({buffer,count,returnAddress,registration:get(buffer+24),tryLevel:get(buffer+28),cookie:get(buffer+32),unwind:get(buffer+36)});if(contextSaveEvents.length>4000)contextSaveEvents.splice(0,2000);
   const jf=jmpFrames[jmpFrames.length-1];if(jf){jf.bufs.add(buffer);if(jf.override&&jf.override.buf===buffer){e.cpu_set_eax(jf.override.value);jf.override=null;}}return;}
  if(symbol==='qsort'){const target=arg(3),result=sortGuestRecords(new Uint8Array(e.memory.buffer),arg(0),arg(1),arg(2),(left,right)=>e.compare_nested(target,left,right)|0);sortEvents.push({target,...result});e.ret(0);return;}
  if(symbol==='swprintf'){const n=swprintfStrings(view,arg(0),arg(1),e.cpu_esp()+12);printfEvents.push({operation:symbol,format:wide(arg(1)),characters:n});e.ret(n);return;}
  if(symbol==='vsprintf'||symbol==='sprintf'){const n=vsprintfBytes(view,arg(0),arg(1),symbol==='sprintf'?e.cpu_esp()+12:arg(2));printfEvents.push({operation:symbol,format:ansi(arg(1)),bytes:n,text:ansi(arg(0)).slice(0,200)});if(printfEvents.length>4000)printfEvents.splice(0,2000);e.ret(n);return;}
  if(symbol==='strncpy'){const dst=arg(0),src=arg(1),n=arg(2),mem=new Uint8Array(e.memory.buffer);if(n>1048576||dst+n>mem.length||src+n>mem.length)throw new Error('strncpy bounds');let ended=false;for(let i=0;i<n;i++){const ch=ended?0:mem[src+i];if(!ch)ended=true;mem[dst+i]=ch;}e.ret(dst);return;}
  if(symbol==='wcscmp'){const a=wide(arg(0)),b=wide(arg(1));e.ret(a===b?0:a<b?-1:1);return;}
  if(symbol==='wcscat'){const dst=arg(0),value=wide(dst)+wide(arg(1));if(dst+(value.length+1)*2>e.memory.buffer.byteLength)throw new Error('wcscat bounds');writeWide(dst,value);e.ret(dst);return;}
  if(symbol==='wcsncpy'){const dst=arg(0),src=arg(1),n=arg(2);if(n>1048576||dst+n*2>e.memory.buffer.byteLength)throw new Error('wcsncpy bounds');let ended=false;for(let i=0;i<n;i++){const ch=ended?0:view.getUint16(src+i*2,true);if(!ch)ended=true;view.setUint16(dst+i*2,ch,true);}e.ret(dst);return;}
  if(symbol==='wcschr'){const str=wide(arg(0)),ch=arg(1)&65535,i=ch===0?str.length:str.indexOf(String.fromCharCode(ch));e.ret(i<0?0:arg(0)+i*2);return;}
  if(symbol==='wcsstr'){const i=wide(arg(0)).indexOf(wide(arg(1)));e.ret(i<0?0:arg(0)+i*2);return;}
  // C string/stdio subset used by the statically built auth libraries (libdbauth: OpenSSL-style code, libgmp).
  if(['strcpy','strcat','strcmp','strlen'].includes(symbol)){
   const cstr=q=>{let n=0;while(view.getUint8(q+n))n++;return n;};
   if(symbol==='strlen'){e.ret(cstr(arg(0)));return;}
   if(symbol==='strcpy'){const d=arg(0),q=arg(1),n=cstr(q);new Uint8Array(e.memory.buffer).copyWithin(d,q,q+n+1);e.ret(d);return;}
   if(symbol==='strcat'){const d=arg(0),q=arg(1),dn=cstr(d),n=cstr(q);new Uint8Array(e.memory.buffer).copyWithin(d+dn,q,q+n+1);e.ret(d);return;}
   if(symbol==='strcmp'){let a=arg(0),b=arg(1);for(;;a++,b++){const x=view.getUint8(a),y=view.getUint8(b);if(x!==y){e.ret(x<y?-1:1);return;}if(!x){e.ret(0);return;}}}
  }
  // wcstoul: wide strtoul (whitespace, sign, 0x/0 prefixes, base 2-36); saturates at ULONG_MAX like the CRT.
  if(symbol==='wcstoul'){const start=arg(0),base=arg(2)|0;const ch=p=>view.getUint16(p,true);let q=start;while([32,9,10,11,12,13].includes(ch(q)))q+=2;let neg=false;if(ch(q)===43||ch(q)===45){neg=ch(q)===45;q+=2;}
   let radix=base;if((radix===0||radix===16)&&ch(q)===48&&(ch(q+2)|32)===120){radix=16;q+=4;}else if(radix===0)radix=ch(q)===48?8:10;let value=0,used=0,over=false;
   for(;;q+=2){const c=ch(q);const d=c>=48&&c<=57?c-48:(c|32)>=97&&(c|32)<=122?(c|32)-87:99;if(d>=radix)break;value=value*radix+d;if(value>4294967295)over=true;used++;}
   let result=over?4294967295:value;if(neg&&!over)result=(4294967296-result)%4294967296;if(arg(1))put(arg(1),used?q:start);e.ret(result>>>0);return;}
  if(symbol==='strtoul'){const start=arg(0),base=arg(2)|0;let q=start;while([32,9,10,11,12,13].includes(view.getUint8(q)))q++;let neg=false;if(view.getUint8(q)===43||view.getUint8(q)===45){neg=view.getUint8(q)===45;q++;}let radix=base;if((radix===0||radix===16)&&view.getUint8(q)===48&&(view.getUint8(q+1)|32)===120){radix=16;q+=2;}else if(radix===0)radix=view.getUint8(q)===48?8:10;let value=0,used=0;for(;;q++){const c=view.getUint8(q);const d=c>=48&&c<=57?c-48:(c|32)>=97&&(c|32)<=122?(c|32)-87:99;if(d>=radix)break;value=(value*radix+d)%4294967296;used++;}if(neg)value=(4294967296-value)%4294967296;if(arg(1))put(arg(1),used?q:start);e.ret(value>>>0);return;}
  if(symbol==='_vsnprintf'){const d=arg(0),count=arg(1),tmp=guestMemory.allocate(65536);const n=vsprintfBytes(view,tmp,arg(2),arg(3));const copy=Math.min(n,count);new Uint8Array(e.memory.buffer).copyWithin(d,tmp,tmp+copy);if(n<count)view.setUint8(d+n,0);guestMemory.free(tmp);e.ret(n<=count?n:-1);return;}
  if(['printf','fprintf','vfprintf'].includes(symbol)){const tmp=guestMemory.allocate(65536);const n=symbol==='printf'?vsprintfBytes(view,tmp,arg(0),e.cpu_esp()+8):symbol==='fprintf'?vsprintfBytes(view,tmp,arg(1),e.cpu_esp()+12):vsprintfBytes(view,tmp,arg(1),arg(2));if(symbol!=='printf'&&chatLogStream(arg(0))){chatLogWrite(arg(0),ansi(tmp));guestMemory.free(tmp);e.ret(n);return;}logs.push('CRT '+symbol+': '+ansi(tmp).replace(/\n$/,''));guestMemory.free(tmp);e.ret(n);return;}
  if(symbol==='puts'){logs.push('CRT puts: '+ansi(arg(0)));e.ret(1);return;}
  if(symbol==='putchar'||symbol==='fputc'||symbol==='putc'){e.ret(arg(0)&255);return;}
  if(symbol==='fflush'){e.ret(0);return;}
  if(symbol==='getenv'){e.ret(0);return;}
  if(symbol==='_getpid'){e.ret(1);return;}
  if(symbol==='signal'){e.ret(0);return;}
  if(symbol==='sqrt'){e.ret_double(Math.sqrt(e.double_arg(0)));return;}
  if(symbol==='pow'){e.ret_double(Math.pow(e.double_arg(0),e.double_arg(8)));return;}
  if(symbol==='strerror'){if(!strerrorText){const t='Unknown error';strerrorText=guestMemory.allocate(t.length+1);for(let i=0;i<=t.length;i++)view.setUint8(strerrorText+i,i<t.length?t.charCodeAt(i):0);}e.ret(strerrorText);return;}
  if(symbol==='abort'||symbol==='exit'||symbol==='_assert'||symbol==='system')throw new Error('Guest CRT '+symbol+(symbol==='_assert'?': '+ansi(arg(0))+' at '+ansi(arg(1))+':'+arg(2):''));
  if(symbol==='floor'){e.ret_double(Math.floor(e.double_arg(0)));return;}
  if(symbol==='_CIfmod'){e.ci_math(0);return;}
  if(symbol==='_CIasin'){e.ci_math(1);return;}
  if(symbol==='_CIacos'){e.ci_math(2);return;}
  if(symbol==='_CIexp'){e.ci_math(3);return;}
  if(symbol==='_CIsinh'){e.ci_math(4);return;}
  if(symbol==='_CIcosh'){e.ci_math(5);return;}
  if(symbol==='_CItanh'){e.ci_math(6);return;}
  if(symbol==='_CIlog'){e.ci_math(8);return;}
  if(symbol==='_CIlog10'){e.ci_math(9);return;}
  if(symbol==='_CIsin'){e.ci_math(10);return;}
  if(symbol==='_CIcos'){e.ci_math(11);return;}
  if(symbol==='_CItan'){e.ci_math(12);return;}
  if(symbol==='_CIatan'){e.ci_math(13);return;}
  if(symbol==='_CIatan2'){e.ci_math(14);return;}
  if(symbol==='ceil'){e.ret_double(Math.ceil(e.double_arg(0)));return;}
  if(symbol==='modf'){const v=e.double_arg(0),p=arg(2);if(!p||p+8>view.byteLength)throw new Error('modf output pointer out of bounds');const whole=Number.isFinite(v)?Math.trunc(v):v;view.setFloat64(p,whole,true);e.ret_double(Number.isFinite(v)?v-whole:(Number.isNaN(v)?v:0*Math.sign(v)));return;}
  if(symbol==='_ftol'){e.ftol();return;}
  if(symbol==='atoi'||symbol==='atol'){const m=/^[ \t\n\v\f\r]*([+-]?\d+)/.exec(ansi(arg(0)));let v=m?Number(m[1]):0;v=Math.max(-2147483648,Math.min(2147483647,v));e.ret(v|0);return;}
  if(symbol==='atof'){e.ret_double(strtodDecimal(view,arg(0),0).value);return;}
  if(symbol==='tolower'){const ch=arg(0)|0;e.ret(ch>=65&&ch<=90?ch+32:ch);return;}
  if(['isdigit','isalpha','isspace','isalnum','isxdigit'].includes(symbol)){const ch=arg(0)|0,flags=ch===-1?0:asciiCtype(ch),mask={isdigit:4,isalpha:3,isspace:8,isalnum:7,isxdigit:128}[symbol];e.ret(flags&mask?1:0);return;}
  if(symbol==='strrchr'){const s=ansi(arg(0)),ch=arg(1)&255,i=ch===0?s.length:s.lastIndexOf(String.fromCharCode(ch));e.ret(i<0?0:arg(0)+i);return;}
  if(symbol==='strstr'){const h=ansi(arg(0)),n=ansi(arg(1)),i=h.indexOf(n);e.ret(i<0?0:arg(0)+i);return;}
  if(symbol==='_strlwr'){const p=arg(0);for(let q=p;;q++){const ch=view.getUint8(q);if(!ch)break;if(ch>=65&&ch<=90)view.setUint8(q,ch+32);}e.ret(p);return;}
  if(symbol==='_strnicmp'){const n=arg(2),a=ansi(arg(0)).slice(0,n).toLowerCase(),b=ansi(arg(1)).slice(0,n).toLowerCase();e.ret(a===b?0:a<b?-1:1);return;}
  if(symbol==='difftime'){e.ret_double((arg(0)|0)-(arg(1)|0));return;}
  if(symbol==='clock'){e.ret(Math.floor(clock.monotonicMs())>>>0);return;}
  if(symbol==='_CIsqrt'){e.ci_sqrt();return;}
  if(symbol==='_CIpow'){e.ci_pow();return;}
  if(symbol==='_isnan'){e.ret(Number.isNaN(e.double_arg(0))?1:0);return;}
  if(symbol==='_finite'){e.ret(Number.isFinite(e.double_arg(0))?1:0);return;}
  if(symbol==='memset'){
   const dst=arg(0),value=arg(1)&255,n=arg(2);if(dst+n>e.memory.buffer.byteLength)throw new Error('memset bounds');
   new Uint8Array(e.memory.buffer).fill(value,dst,dst+n);e.ret(dst);return;
  }
  if(symbol==='memcpy'||symbol==='memmove'){
   const dst=arg(0),src=arg(1),n=arg(2);if(dst+n>e.memory.buffer.byteLength||src+n>e.memory.buffer.byteLength)throw new Error('copy bounds');
   new Uint8Array(e.memory.buffer).copyWithin(dst,src,src+n);e.ret(dst);return;
  }
  // Each CRT DLL keeps its own rand() state (msvcr71 for the engine, msvcrt for the auth libraries), as on Windows.
  if(symbol==='srand'){if(imp.dll.toLowerCase()==='msvcrt.dll')rngMsvcrt=arg(0);else rng=arg(0);e.ret(0);return;}
  if(symbol==='rand'){if(imp.dll.toLowerCase()==='msvcrt.dll'){rngMsvcrt=(Math.imul(rngMsvcrt,214013)+2531011)>>>0;e.ret((rngMsvcrt>>>16)&32767);return;}rng=(Math.imul(rng,214013)+2531011)>>>0;e.ret((rng>>>16)&32767);return;}
  // After startup the CRT allocators of statically linked libraries (libdbauth/libgmp) use the bounded guest heap.
  if(allocatorReady&&['malloc','calloc','realloc','free','_strdup'].includes(symbol)){
   if(symbol==='malloc'){e.ret(guestMemory.allocate(Math.max(1,arg(0))));return;}
   if(symbol==='calloc'){const n=Math.max(1,arg(0)*arg(1));const p=guestMemory.allocate(n);new Uint8Array(e.memory.buffer,p,n).fill(0);e.ret(p);return;}
   if(symbol==='free'){const p=arg(0);if(p&&guestMemory.allocations.has(p))guestMemory.free(p);else if(p&&allocations.has(p))allocations.delete(p);else if(p)throw new Error('free of unknown pointer 0x'+p.toString(16));e.ret(0);return;}
   if(symbol==='realloc'){const p=arg(0),n=arg(1);if(p&&allocations.has(p)&&!guestMemory.allocations.has(p)){const q=guestMemory.allocate(Math.max(1,n));new Uint8Array(e.memory.buffer).copyWithin(q,p,p+Math.min(n,allocations.get(p)));allocations.delete(p);e.ret(q);return;}e.ret(guestMemory.reallocate(p,n));return;}
   if(symbol==='_strdup'){const src=arg(0);let n=0;while(view.getUint8(src+n))n++;const q=guestMemory.allocate(n+1);new Uint8Array(e.memory.buffer).copyWithin(q,src,src+n+1);e.ret(q);return;}
  }
  if(symbol==='malloc'){
   const n=arg(0);if(n>0x100000||heap+n>0x1f00000)throw new Error('Heap limit');
   const ptr=heap;heap=(heap+n+15)&~15;allocations.set(ptr,n);e.ret(ptr);return;
  }
  if(symbol==='__dllonexit'){
   const fn=arg(0),pbegin=arg(1),pend=arg(2);let begin=get(pbegin),end=get(pend);
   if(guestMemory.allocations.has(begin)){const size=guestMemory.allocations.get(begin);if(end<begin||end>begin+size)throw new Error('Exit table bounds');
    if(end+4>begin+size){const used=end-begin;begin=guestMemory.reallocate(begin,size*2);end=begin+used;put(pbegin,begin);}
    put(end,fn);put(pend,end+4);e.ret(fn);return;}
   if(!allocations.has(begin)||end<begin||end>begin+allocations.get(begin))throw new Error('Exit table bounds');
   if(end+4>begin+allocations.get(begin)){
    const size=allocations.get(begin)*2,used=end-begin,newBase=heap;if(heap+size>0x1f00000)throw new Error('Heap limit');
    heap=(heap+size+15)&~15;allocations.set(newBase,size);new Uint8Array(e.memory.buffer).copyWithin(newBase,begin,end);allocations.delete(begin);
    begin=newBase;end=newBase+used;put(pbegin,begin);
   }
   put(end,fn);put(pend,end+4);e.ret(fn);return;
  }
  if(symbol==='_initterm'){
   const start=arg(0),end=arg(1);if(end<start||(end-start)%4||end-start>65536)throw new Error('Initializer bounds');
   for(let p=start;p<end;p+=4){const fn=get(p);if(fn){if(!e.invoke(fn)){const err=new Error('UNTRANSLATED_INITIALIZER');err.target=fn;throw err;}current.completedInitializers.push('0x'+fn.toString(16));}}
   e.ret(0);return;
  }
  throw new Error('UNIMPLEMENTED_IMPORT: '+dll+'!'+symbol);
 }
 // The player's choice is reported once it changes ('[display] window|fullscreen WxH', 8 Nov 2026): the first SetRes of
 // a session (start / join, from ArmyOps.ini) is the baseline; a later one with the other value is the game's own Full
 // Screen box or a console setres ...w / ...f, and the launcher switches its window / browser fullscreen to match.
 let windowedSetRes=0,displayRequest=null;const forceFullscreenSetRes=()=>{const sp=e.cpu_esp()>>>0;const want=get(sp+16)!==0,w=get(sp+8),h=get(sp+12);
  if(displayRequest!==null&&displayRequest!==want){const line='[display] '+(want?'fullscreen':'window')+' '+w+'x'+h;logs.push(line);options.onLog?.(line);}displayRequest=want;
  if(want)return;put(sp+16,1);if(windowedSetRes++<5){const line='[launcher] SetRes '+get(sp+8)+'x'+get(sp+12)+' windowed -> fullscreen (the browser engine has no window mode)';logs.push(line);options.onLog?.(line);}};
 const {instance}=await WebAssembly.instantiate(await read('startup.wasm'),{host:{dispatch,ticks:()=>{if(++tickReads>tickReadLimit)throw new Error('Clock calibration read limit');
  // The engine reads the cycle counter tens of thousands of times per frame (appCycles around every stat clock); a
  // performance.now() call per read cost ~7 % of a live frame. Every 8th read asks the clock, the reads between advance
  // the counter by one tick (1 ns): monotonic, and the error stays far below the 1 ms the game clock works with.
  if((tickReads&7)!==0&&lastTicks>=0&&tickReads>4096)return ++lastTicks;
  const ticks=Math.floor(clock.monotonicMs()*1000000);if(!Number.isSafeInteger(ticks)||ticks<0)throw new Error('Invalid virtual tick counter');if(ticks>lastTicks)lastTicks=ticks;else lastTicks++;return lastTicks;},entry:a=>{a>>>=0;{const T=globalThis.__aacTrace||(globalThis.__aacTrace={buf:[],pending:0,on:false});if(T.pending>0){T.pending--;if(T.on)T.buf.push(a);}else if((a>>>24)===0xfa){T.pending=a&0xff;if(T.on){if(T.buf.length>400000)T.buf.length=0;T.buf.push(a);}}}
  // Live play: guest function entries only feed the crash trace. The startup diagnostics below (movie, class, loader,
  // localization traces, watchdog) ran on every guest call and cost ~8% of each frame. Markers 0xee1000xx and module
  // attaches (current !== the live record) still take the full path.
  // UD3D9RenderDevice::SetRes(Viewport, NewX, NewY, Fullscreen, ...) at D3D9Drv 0x100122d0 (logs "Enter SetRes"):
  // the windowed path is not available in the browser (unchecking Full Screen on the game's own Display page stopped
  // the engine with "Guest allocation size out of bounds"). The engine always runs fullscreen on the virtual display;
  // window or fullscreen in the browser is the launcher's Fullscreen API. Fullscreen (esp+16 at entry) is set to 1.
  if(a===0x100122d0)forceFullscreenSetRes();
  if(leanEntries&&current===leanEntries&&(a<0xee100000||a>0xee1000ff)){recentEntries.record(a);return;}
  if(countedEntries.has(a))countedEntries.set(a,countedEntries.get(a)+1);if((a===0x3190e30||a===0x318f090||a===0x31903e0||a===0x3191130)&&movieEvents.length<60){const c=e.cpu_ecx()>>>0;let n=null,k=null;try{n=wideObjectName(c);k=wideObjectName(get(c+0x28));}catch{}movieEvents.push({at:'0x'+a.toString(16),ecx:c,name:n,cls:k,w38:n?get(c+0x38):null,we0:n?get(c+0xe0):null});}if(a===0x10010ae0&&movieEvents.length<24){const objectName=x=>{try{return wideObjectName(x);}catch{return '?0x'+(x>>>0).toString(16);}};if(!movieEvents.some(x=>x.at==='MovieObjects')){const list=[];const objs=get(0x121ce98),n=get(0x121ce9c);for(let i=0;i<n&&list.length<32;i++){const o=get(objs+i*4);if(!o)continue;const c=objectName(get(o+0x28));if(c==='Movie'||c==='MovieTexture'){const m=c==='Movie'?o:get(o+0xe0);const nat=m?get(m+0x38):0;list.push({name:objectName(o),cls:c,outer:get(o+0x18)?objectName(get(o+0x18)):null,movie:m?objectName(m):0,native:nat,playing:nat?get(nat+4):null,bink:nat?get(nat+0x10):null});}}movieEvents.push({at:'MovieObjects',list});}const vp=get(e.cpu_esp()+4),actor=vp?get(vp+0x40):0,owner=actor?get(actor+0x934):0,movie=owner?get(owner+0x808):0,native=movie?get(movie+0x38):0;if(!globalThis.__lvlInfo){const objs=get(0x121ce98),n=get(0x121ce9c);for(let i=0;i<n;i++){const o=get(objs+i*4);if(o){try{if(wideObjectName(o)==='LevelInfo0'){globalThis.__lvlInfo=o;break;}}catch{}}}}movieEvents.push({at:'RenderMovie',levelFlags:globalThis.__lvlInfo?'0x'+(get(globalThis.__lvlInfo+0x6b8)>>>0).toString(16):null,viewport:vp,actor:actor?objectName(actor):0,owner:owner?objectName(owner):0,ownerClass:owner?objectName(get(owner+0x28)):0,movie:movie?objectName(movie):0,native,playing:native?get(native+4):null,bink:native?get(native+0x10):null,x:owner?get(owner+0x80c):null,y:owner?get(owner+0x810):null});}if(traceStringEntry===a&&stringTraces.length<16){const p=get(e.cpu_esp()+4+traceStringArg*4);const bytes=Array.from({length:64},(_,i)=>view.getUint8(p+i));stringTraces.push({at:'0x'+a.toString(16),pointer:'0x'+p.toString(16),hex:bytes.map(b=>b.toString(16).padStart(2,'0')).join(''),text:String.fromCharCode(...bytes.filter(b=>b>=32&&b<127))});}if(a===0x10456e0){if(localizationRequests.length>=32)localizationRequests.shift();localizationRequests.push({section:e.arg(0)?wide(e.arg(0)>>>0):null,key:e.arg(1)?wide(e.arg(1)>>>0):null,package:e.arg(2)?wide(e.arg(2)>>>0):null,language:e.arg(3)?wide(e.arg(3)>>>0):null});}if(a===0x105f9e0){lastStaticLoadObject={classPointer:e.arg(0)>>>0,outer:e.arg(1)>>>0,name:e.arg(2)?wide(e.arg(2)>>>0):null,filename:e.arg(3)?wide(e.arg(3)>>>0):null,flags:e.arg(4)>>>0};if(staticLoadObjectRequests.length>=64)staticLoadObjectRequests.shift();staticLoadObjectRequests.push(lastStaticLoadObject);}if(a===0xee100009){garbageCollectionReturns++;return;}if(a===0xee100008){const level=e.cpu_eax()>>>0;loadMapReturns.push({level,className:level?objectName(get(level+0x28)):null,outerName:level?objectName(get(level+0x1c)):null,registryMatch:!!level&&get(get(0x121ce98)+get(level+4)*4)===level});return;}if(a===0xee100007){karmaLoaderReturns.push(e.cpu_eax()>>>0);return;}if(a===0xee100006){windowsClientInitReturns++;return;}if(a===0xee100005){clientInitReturns++;return;}if(trackedInitFunctions.has(a))initFunctionCounts[a]=(initFunctionCounts[a]||0)+1;recentEntries.record(a);if(a===0xee100004){baseEngineInitReturns++;return;}if(a===0x3196c50)netConstructorObject=e.cpu_ecx()>>>0;if(a===0xee100003){netConstructorCompletions++;return;}if(a===0x323b4b0)meshConstructorObject=e.cpu_ecx()>>>0;if(a===0xee100002){meshConstructorCompletions++;return;}if(a===0x1028130)pendingClasses.push(e.cpu_ecx()>>>0);if(a===0xee100001){completedClasses.push(pendingClasses.pop());return;}if(allEntries.length<100000)allEntries.push(a);if(current.entries.length<100000)current.entries.push(a);if((++executionCount%10000000)===0)executionSamples.push({entries:executionCount,address:a,ecx:e.cpu_ecx(),edi:e.cpu_edi(),fileReadCount:fileEvents.length,heap:guestMemory.stats()});if(executionCount%1024===0){const nowMs=executionBudgetNow();if(nowMs-lastTimeSample>5000){lastTimeSample=nowMs;timeSamples.push({cpuMs:Math.round(nowMs),entries:executionCount,address:a,fileReadCount:fileEvents.length,liveAllocations:guestMemory.stats().liveAllocations});}}
  if(executionCount>(options.entryLimit??50000000000)||(executionCount%1024===0&&executionBudgetNow()>executionDeadline))throw new Error('Execution limit: '+JSON.stringify({entries:executionCount,timeSamples,samples:executionSamples,heap:guestMemory.stats(),cpu:{ecx:e.cpu_ecx(),eax:e.cpu_eax(),esp:e.cpu_esp(),stack:Array.from({length:12},(_,i)=>get(e.cpu_esp()+i*4))},deadlineExceeded:executionBudgetNow()>executionDeadline,lastEntries:recentEntries.snapshot().map(x=>'0x'+x.toString(16)),openFiles:[...fileHandles.values()].map(x=>({file:x.file,position:x.position})),recentReads:fileEvents.filter(x=>x.operation==='read').slice(-3)}));}}});
 e=instance.exports;
 // Dedicated servers on big maps (co-op with bots) need more guest heap: options.extraHeapMB grows the memory above the
 // built-in 576 MB and adds that range to the heap. Browsers keep the default.
 if(options.extraHeapMB>0){const need=0x24000000+options.extraHeapMB*1048576-e.memory.buffer.byteLength;if(need>0)e.memory.grow(Math.ceil(need/65536));}
 view=new DataView(e.memory.buffer);options.onGuest?.({exports:e,memory:()=>new Uint8Array(e.memory.buffer),view:()=>new DataView(e.memory.buffer),allocate:n=>allocate(n),free:p=>guestMemory.free(p)});winsock=createWinsock({view,network:options.network||closedNetwork(winsockEvents),events:winsockEvents,threadError:code=>socketErrors.set(currentThreadId,code)});let token=0xf0000000;const ctype=installCtype(view);
 const mappedModules=[...modules,launch,...platformModules];
 for(const m of mappedModules)for(const r of guestMemory.stats().arenas)if(m.base<r.end&&r.start<m.base+m.size)throw Error("Module overlaps heap arena: "+m.name);
 for(const m of mappedModules){if(m.base+m.size>e.memory.buffer.byteLength||m.base<0x10000000&&m.base+m.size>0x4000000)throw Error('Module outside reserved region: '+m.name);for(const other of mappedModules)if(m!==other&&m.base<other.base+other.size&&other.base<m.base+m.size)throw Error('Overlapping modules: '+m.name+'/'+other.name);}
 for(const m of mappedModules){new Uint8Array(e.memory.buffer).set(new Uint8Array(m.image),m.base);for(const [address,imp] of Object.entries(m.imports)){
  if([...modules,...platformModules].some(m=>m.name.toLowerCase()+'.dll'===imp.dll.toLowerCase())){
   const target=(imp.dll.toLowerCase()==='core.dll'?exports:imp.dll.toLowerCase()==='engine.dll'?engineExports:platformModules.find(x=>x.name.toLowerCase()+'.dll'===imp.dll.toLowerCase()).exports)[imp.symbol];if(target===undefined)throw new Error('Missing native export '+imp.dll+'!'+imp.symbol);
   if(imp.dll.toLowerCase()==='binkw32.dll'&&imp.symbol==='_BinkOpen@8'){
    // Bink's documented BINKNOTHREADEDIO (0x08000000): read the movie synchronously instead of from a suspended background IO thread,
    // which this serial thread model cannot schedule. The original translated BinkOpen still does all the work.
    const argBuffer=bindArgArea;targets.set(token,{dll:'binkw32-flags',symbol:'BinkOpen',call:a=>{put(argBuffer,a(0));put(argBuffer+4,(a(1)|0x08000000)>>>0);movieEvents.push({operation:'BinkOpen',file:ansi(a(0)),flags:'0x'+((a(1)|0x08000000)>>>0).toString(16)});return {value:e.stdcall_nested(target,2,argBuffer)>>>0,bytes:8};}});put(Number(address),token);token+=8;}
   else if(imp.dll.toLowerCase()==='binkw32.dll'){
    // Counted forwarding into the translated original binkw32 export (visibility only; arguments and result unchanged).
    const argc=Number((imp.symbol.match(/@(\d+)$/)||[0,0])[1])/4,argBuffer=bindArgArea+0x40,name=imp.symbol,from=m.name;
    targets.set(token,{dll:'binkw32-counted',symbol:name,call:a=>{for(let i=0;i<argc;i++)put(argBuffer+i*4,a(i));const key=from+':'+name;binkCalls[key]=(binkCalls[key]||0)+1;if(/Pause|Goto|SoundOnOff/.test(name))movieEvents.push({operation:name,args:Array.from({length:argc},(_,i)=>a(i)>>>0)});return {value:e.stdcall_nested(target,argc,argBuffer)>>>0,bytes:argc*4};}});put(Number(address),token);token+=8;}
   else put(Number(address),target);if(imp.dll.toLowerCase()==='core.dll')linkedImports++;else linkedEngineImports++;
  }else if(imp.dll.toLowerCase()==='msvcr71.dll'&&imp.symbol==='_adjust_fdiv'){put(Number(address),0x1500100);put(0x1500100,0);}
  else if(['msvcr71.dll','msvcrt.dll'].includes(imp.dll.toLowerCase())&&['_pctype','__mb_cur_max'].includes(imp.symbol)){put(Number(address),ctype[imp.symbol]);}
  else if(['msvcr71.dll','msvcrt.dll'].includes(imp.dll.toLowerCase())&&imp.symbol==='_iob'){put(Number(address),iobArea);}
  else{targets.set(token,imp);put(Number(address),token);token+=8;}
 }}
 // Garbage collection marking (FArchiveTagUsed::operator<<, Core 0x1063f60) serialized each newly reached object from
 // inside the call, so the host stack grew with the longest reference chain and browsers ran out of it ("Maximum call
 // stack size exceeded" on SF Snake Plain, Interdiction, ES2 Border; Safari also after multiplayer loads). paths/build.py
 // routes that Serialize call through a helper in Core's .text slack (0x10821a0): beyond 20 nested levels it queues the
 // object in this list (Core .data slack: 0x124af00 depth, +4 count, +8 list, +0xc capacity) and the outermost level
 // serializes the queued objects, so the same objects are marked with a bounded stack. Without the list it recurses.
 if(get(0x124af08)===0&&globalThis.process?.env?.AAC_GC_QUEUE!=='0'){const cap=1<<20,list=guestMemory.allocate(cap*4);if(list){put(0x124af00,0);put(0x124af04,0);put(0x124af08,list);put(0x124af0c,cap);}}
 // qhull longjmp (engine-extra/build.py "AAC qhull longjmp"): qh_new_qhull and qh_build_withrestart enter through slots
 // 0x367df10 / 0x367df14; the host runs the original body (0x3370dcc / 0x3370dd8) as a nested call, and when qhull
 // longjmps to a jmp_buf that was set inside that call (qh_errexit, the joggle restart) the CPU state is restored and the
 // body runs again from the top with that setjmp returning the longjmp value - what the original control flow does.
 if(e.cpu_state_save){const size=e.cpu_state_size();
  const wrap=(body,argc,name)=>{const t=token;token+=8;const args=guestMemory.allocate(64),snap=guestMemory.allocate(size+16);
   targets.set(t,{dll:'browser-host',symbol:name,call:a=>{for(let i=0;i<argc;i++)put(args+i*4,a(i));let override=null;
    for(let attempt=0;;attempt++){const frame={bufs:new Set(),override};jmpFrames.push(frame);e.cpu_state_save(snap);const seh=get(e.cpu_fs_base());
     try{const r=e.cdecl_nested(body,argc,args);jmpFrames.pop();return {value:r,bytes:0};}
     catch(err){jmpFrames.pop();if(!err||!err.guestLongjmp||!frame.bufs.has(err.buf)||attempt>=32)throw err;
      e.cpu_state_restore(snap);put(e.cpu_fs_base(),seh);override={buf:err.buf,value:err.value};longjmpEvents.push({fn:name,buf:err.buf,value:err.value,attempt});if(longjmpEvents.length>200)longjmpEvents.shift();}}}});return t;};
  if((get(0x367df10)|get(0x367df14))===0&&targets){put(0x367df10,wrap(0x3370dcc,7,'qh_new_qhull (longjmp-aware)'));put(0x367df14,wrap(0x3370dd8,0,'qh_build_withrestart (longjmp-aware)'));}}
 const crtDataImports=[];
 for(const m of [...modules,launch,...platformModules])for(const [address,imp] of Object.entries(m.imports))if(['msvcr71.dll','msvcrt.dll'].includes(imp.dll.toLowerCase())&&['_pctype','__mb_cur_max'].includes(imp.symbol)){
  const pointer=get(Number(address));if(pointer!==ctype[imp.symbol])throw Error('CRT data relocation regression');crtDataImports.push({module:m.name||'ArmyOps',symbol:imp.symbol,address:Number(address),pointer});
 }
 if(get(ctype._pctype)!==ctype.table||get(ctype.__mb_cur_max)!==1)throw Error('CRT C locale data regression');
 // The virtual display grows to the fullscreen size the ini asks for ("Your screen" 3024x1964 on a Retina Mac,
 // 2560x1600, 4K): with the fixed 1920x1080 display that mode was not offered and the game silently ran at 1920x1080.
 const iniFullscreen=viewportSizes(options.iniOverrides?.['ArmyOps.ini']).fullscreen,fitsBackBuffer=([x,y])=>x>=320&&y>=240&&x<=8192&&y<=8192;
 d3d=createDirect3D9({view,backend:options.graphicsBackend,extraModes:iniFullscreen&&fitsBackBuffer(iniFullscreen)?[iniFullscreen]:[],display:{width:Math.max(1920,iniFullscreen&&fitsBackBuffer(iniFullscreen)?iniFullscreen[0]:0),height:Math.max(1080,iniFullscreen&&fitsBackBuffer(iniFullscreen)?iniFullscreen[1]:0),refreshRate:60},allocate:n=>allocate(n),free:p=>guestMemory.free(p),registerMethod:(name,call)=>{const address=token;targets.set(token,{dll:'browser-d3d9',symbol:name,call});token+=8;return address;}});
 di=createDirectInput({view,source:inputSource,registerMethod:(name,call)=>{const address=token;targets.set(token,{dll:'direct-input',symbol:name,call});token+=8;return address;}});
 registry=createRegistry({view,wide,ansi,writeWide});ui=createWindowSystem({invokeProc:(...args)=>e.window_proc(...args),view,wide,writeWide,ansi,resources:windowResources,modules:[...modules,...platformModules],now:()=>Math.floor(clock.monotonicMs()),threadId:currentThreadId,processId:1,allocate:n=>allocate(n),free:p=>guestMemory.free(p),onWindow:(handle,state)=>{if(state==='created')inputSource.surfaces.add(handle);if(state==='destroyed'){inputSource.surfaces.delete(handle);inputSource.focus(false);}if(state==='focused'&&!options.onInputSession)inputSource.focus(true);if(state==='unfocused'&&!options.onInputSession)inputSource.focus(false);},registerProc:name=>{const address=token;targets.set(token,{dll:'virtual-control',symbol:name});token+=8;return address;}});
 for(const m of modules){
  current={module:m.name,completedInitializers:[],importCalls:[],entries:[]};e.setup(m.base,1);
  try{current.returnValue=e.run(m.entry);current.balanced=!!e.balanced();}catch(err){current.stop={reason:err.message,target:err.target?'0x'+err.target.toString(16):null,symbol:err.symbol||null};}
  current.uniqueExecutedFunctions=new Set(current.entries).size;current.coreFunctionsCalled=new Set(current.entries.filter(a=>a>=core.base&&a<core.base+core.size)).size;
  current.expectedInitializers=m.name==='Core'?475:engine.initializers.length;
  current.pass=!current.stop&&current.returnValue===1&&current.balanced&&current.completedInitializers.length===current.expectedInitializers;
  results.push(current);if(!current.pass)break;
 }
 attachPlatform(platformModules.find(m=>m.name==='Window'));
 const registered=[];let ptr=get(0x121ce34);while(ptr){if(registered.includes(ptr)||![...modules,...platformModules].some(m=>ptr>=m.base&&ptr+44<=m.base+m.size))throw new Error('Invalid registration chain');registered.push(ptr);ptr=get(ptr+20);}
 if(registered.length!==allEntries.filter(a=>a===0x1059e90).length)throw new Error('Registration count mismatch');
 if(results.length!==2||results.some(x=>!x.pass))throw new Error('DLL startup failed before file test');
 current={module:'BridgeReader',entries:[],importCalls:[]};
 const object=0x2000000,path=0x2001000,destination=0x2100000;const text='Bridge.aao';
 for(let i=0;i<=text.length;i++)view.setUint16(path+i*2,i<text.length?text.charCodeAt(i):0,true);
 const call=(target,...args)=>e.method(target,object,args.length,...args,...Array(4-args.length).fill(0))>>>0;
 if(call(0x101dc10,0x4242,0,bridge.length,path)!==object)throw new Error('Reader constructor result');
 if(call(0x101de70)!==bridge.length||call(0x101de60)!==0)throw new Error('Reader initial size/position');
 const collected=new Uint8Array(bridge.length);let offset=0,checks=0;
 const sizes=[1,31,2047,2048,8192,65536];
 while(offset<bridge.length){const n=Math.min(sizes[checks%sizes.length],bridge.length-offset);call(0x101f2b0,destination,n);const got=new Uint8Array(e.memory.buffer,destination,n);
  for(let j=0;j<n;j++)if(got[j]!==bridge[offset+j])throw new Error('Read mismatch at '+(offset+j));collected.set(got,offset);offset+=n;checks++;if(call(0x101de60)!==offset)throw new Error('Tell mismatch');}
 const randomOffsets=[0,1,1023,1024,2047,2048,4095,8191,bridge.length-17,123456,42,bridge.length];
 for(const pos of randomOffsets){call(0x101dd20,pos);if(call(0x101de60)!==pos)throw new Error('Seek/Tell mismatch');const n=Math.min(17,bridge.length-pos);call(0x101f2b0,destination,n);for(let j=0;j<n;j++)if(new Uint8Array(e.memory.buffer)[destination+j]!==bridge[pos+j])throw new Error('Random read mismatch');checks++;}
 if(call(0x101de80)!==1||fileOpen)throw new Error('Reader close failed');
 const bridgeDigest=await crypto.subtle.digest('SHA-256',collected);const readerReport={status:'PASS',bytesCompared:bridge.length,checks,randomSeeks:randomOffsets.length,hostReadCalls:readCalls,hostSeekCalls:seekCalls,sha256:Array.from(new Uint8Array(bridgeDigest),b=>b.toString(16).padStart(2,'0')).join(''),uniqueOriginalFunctions:new Set(current.entries).size,scope:'Original file-reader constructor, Serialize, Seek, Tell, TotalSize and Close execute in WASM against read-only preloaded file handle. Does not execute CreateFileReader, appInit, UObject StaticInit, package deserialization or rendering.'};

 current={module:'NameSystem',entries:[],importCalls:[]};
 const argbuf=0x2200000,app=0x2200100,cmd=0x2200200,allocObj=0x2201000,allocVt=0x2201100,logObj=0x2201200,logVt=0x2201300,fileObj=0x2201400,fileVt=0x2201500;
 const bind=(address,symbol)=>{const token=0xef000000+targets.size*8;targets.set(token,{dll:'guest',symbol});put(address,token);};
 put(allocObj,allocVt);['Malloc','Realloc','Free','Dump','HeapCheck','AllocInit','AllocExit'].forEach((n,i)=>bind(allocVt+i*4,n));
 put(logObj,logVt);bind(logVt,'Log');put(logVt+4,exports['?Flush@FOutputDevice@@UAEXXZ']);bind(logVt+0x14,'StatusUpdatef');e.method(0x101f800,fileObj,0,0,0,0,0);
 const requestedMap=options.map??(globalThis.process?.env?.AA_MAP??'Bridge');
 // Dedicated server (Server.exe equivalent): '?dedicated' in the map URL or options.dedicated; the option itself is not
 // passed to the engine. GIsClient=0, GIsServer=1 and LAN flags are set after appInit as Server.exe does for 'LAN'.
 const dedicated=!!options.dedicated||/\?dedicated\b/i.test(requestedMap||'');const startupMap=(requestedMap||'').replace(/\?dedicated\b/ig,'')||requestedMap;const startupPackage=startupMap?startupMap.split('?')[0].replace(/\.aao$/i,''):'';if(startupMap&&!/^([A-Za-z0-9_]+(\.aao)?|\d{1,3}(\.\d{1,3}){3}(:\d{1,5})?)(\?[A-Za-z0-9_.]+(=[A-Za-z0-9_.,\-]*)?)*$/.test(startupMap))throw new Error('Startup map must be a bare package name or a server address (a.b.c.d[:port]) with optional ?key=value options');writeWide(app,'ArmyOps');writeWide(cmd,startupMap?'ArmyOps.exe '+startupMap:'ArmyOps.exe');
 const stringAccessorChecks=[];
 const stringProbe=0x2206000,stringData=0x2206100;
 for(const data of [0,stringData]){
  put(stringProbe,data);put(stringProbe+4,data?7:0);put(stringProbe+8,data?8:0);
  const before=new Uint8Array(view.buffer,stringProbe,12).slice();
  const array=e.method_args(0x1003cc0,stringProbe,0,0)>>>0;
  const pointer=e.method_args(0x1003a50,array,0,0)>>>0;
  if(array!==stringProbe||pointer!==data||before.some((x,i)=>x!==view.getUint8(stringProbe+i)))throw new Error('Original FString/FArray accessor regression');
  stringAccessorChecks.push({empty:data===0,arrayReferenceMatches:true,dataPointerMatches:true,memoryUnchanged:true,abiBalanced:true});
 }
 const ccall=(address,...args)=>{args.forEach((a,i)=>put(argbuf+i*4,a));return e.cdecl_call(address,args.length,argbuf)>>>0;};
 // Mirror the original launcher lifecycle write before appInit, verified against its loaded instructions.
 const launcherStartedBytes=[0xa1,0xc0,0x10,0x91,0x10,0xc7,0x00,0x01,0x00,0x00,0x00];
 if(launcherStartedBytes.some((v,i)=>view.getUint8(0x1090d877+i)!==v)||get(0x109110c0)!==exports['?GIsStarted@@3HA'])throw Error('Original launcher GIsStarted write mismatch');
 put(exports['?GIsStarted@@3HA'],1);
 let appInitStop,appInitReturned=false;try{ccall(0x1048400,app,cmd,allocObj,logObj,logObj,logObj,fileObj,0x1090c280,1);appInitReturned=true;}catch(err){appInitStop=err.message+(err.target!==undefined?' at 0x'+err.target.toString(16):'');}
 if(!appInitReturned||appInitStop||!allocatorReady)throw new Error('Unexpected appInit prefix stop: '+appInitStop+' classes='+JSON.stringify({netConstructorCompletions,meshConstructorCompletions,completed:completedClasses.length,pending:pendingClasses.length})+' modules='+JSON.stringify(moduleEvents));
 const startupCommandLine=wide(ccall(exports['?appCmdLine@@YAPBGXZ']));if(startupCommandLine!==startupMap)throw new Error('Startup map argument mismatch: '+JSON.stringify(startupCommandLine));
 const configurationOpenHandlesAfterInit=fileHandles.size;
 // Client flags mirror the normal non-editor launcher branch after appInit.
 put(exports['?GIsClient@@3HA'],dedicated?0:1);put(exports['?GIsEditor@@3HA'],0);if(dedicated){put(exports['?GIsServer@@3HA'],1);logs.push('[server] dedicated: GIsClient=0, GIsServer=1');}put(exports['?GIsScriptable@@3HA'],1);put(exports['?GLazyLoad@@3HA'],0);
 // LAN mode, as Server.exe sets it for its "LAN" token after appInit (G_AGPResetFlagsMask=0x88, G_AGPFlags|=0x80,
 // G_AGPFlags4|=0x80): without it a listen server is "global" and requires americasarmy.com authorization, which no
 // longer exists. Used when the session starts straight into a listen game or joins a server address (options.lan).
 const lanMode=options.lan??(dedicated||/\?listen\b/i.test(startupMap||'')||/^\d{1,3}(\.\d{1,3}){3}/.test(startupMap||''));
 if(lanMode){const reset=exports['?G_AGPResetFlagsMask@@3KA'],flags=exports['?G_AGPFlags@@3KA'],flags4=exports['?G_AGPFlags4@@3KA'];if(!reset||!flags||!flags4)throw new Error('AGP LAN flag exports missing');
  put(reset,0x88);put(flags,get(flags)|0x80);put(flags4,get(flags4)|0x80);logs.push('[launcher] LAN mode flags set (Server.exe LAN token equivalent)');}
 // Refusal messages taken out of HumanController (session.grenadeRule); same list in aao285-run.cs and desktop/xp game.c.
 var BUSY_TEXTS=["You haven't finished throwing the last grenade.","You cannot swap weapons while sprinting.","You cannot change weapons while you are busy.","You cannot swap weapons while you are busy adjusting your position.","Your weapon is busy and you cannot select a grenade yet.","You are busy reloading and cannot select a grenade yet."];
 // Fast grenade draw (owner, 4 Nov, as in 2.5): Engine.dll UInput::ExecInputCommands (UnIn.cpp) holds back
 // altswapshoulder / crawling / crouching / Grenade* / Binoculars / FixJam (and jump) for 0.2 s after each of them and
 // says "You are still busy initiating the last action". The 0.2 is one double in .rdata (RVA 0x3bb738, used only at
 // 0x10462fa5); 0 lets the next action through at once. Only when the value is the expected 0.2 (same Engine.dll).
 {const at=0x3000000+0x3bb738;if(view.getFloat64(at,true)===0.2){view.setFloat64(at,0,true);logs.push('[launcher] action delay 0.2 s -> 0 (fast grenade draw)');}}
 // ini files as the game starts with them (session.iniFiles compares the game's own later saves with these)
 var iniAtStart=new Map([...overlay].filter(([k])=>/^System\/(ArmyOps|User)\.ini$/.test(k)).map(([k,v])=>[k,v.slice()]));
 // The 2.8.5 client never hosts: only Server.exe sets GIsServer=1 (GIsClient stays 1 here, a listen host). Without it
 // LoadMap does not call Listen and no game socket is opened. Set for sessions that start with ?listen.
 if(/\?listen\b/i.test(startupMap||'')){put(exports['?GIsServer@@3HA'],1);logs.push('[launcher] GIsServer=1 for a listen host (as Server.exe sets it)');}
 if(!get(0x1218df8))ccall(0x104b850);else if(!logs.includes('Name subsystem initialized'))throw new Error('Partial name init at '+appInitStop);
 if(get(0x1218df8)!==1)throw new Error('Names not initialized');
 const nameObj=0x2202000,nameText=0x2202100;
 const nameIndex=(name,mode)=>{writeWide(nameText,name);e.method(0x104b680,nameObj,2,nameText,mode,0,0);return get(nameObj);};
 const none=nameIndex('None',0),missing=nameIndex('Bridge_Port_Probe_Not_Present',0),before=get(0x1218e00),nameId=nameIndex('Bridge_Port_Probe',1),duplicate=nameIndex('bridge_port_probe',1),found=nameIndex('BRIDGE_PORT_PROBE',0),after=get(0x1218e00);
 if(none!==0||missing!==0||nameId===0||nameId!==duplicate||nameId!==found||after!==before+1)throw new Error(JSON.stringify({none,missing,before,nameId,duplicate,found,after}));
 const entry=ccall(0x100f590,nameId);if(wide(entry+12).toUpperCase()!=='BRIDGE_PORT_PROBE')throw new Error('Name entry string mismatch');
 const mapNames=await json('bridge-names.json'),indices=[];
 for(const name of mapNames)indices.push(nameIndex(name,1));
 const sizeAfterImport=get(0x1218e00);
 for(let i=0;i<mapNames.length;i++){const idx=nameIndex(mapNames[i],0);if(idx!==indices[i])throw new Error('Package name lookup mismatch');const p=ccall(0x100f590,idx);if(wide(p+12).toUpperCase()!==mapNames[i].toUpperCase())throw new Error('Package name entry mismatch');}
 if(get(0x1218e00)!==sizeAfterImport)throw new Error('Lookup unexpectedly added names');
 const pathChecks=[];const stringResult=0x2204000,pathText=0x2204100;
 for(const [path,ok,leaf] of [['../Maps',1,'Maps'],['../System',1,'System'],['MissingDirectory',0,'System'],['../Textures',1,'Textures'],['../System',1,'System'],['../mApS',1,'Maps'],['../System',1,'System']]){
  const prior=cwd;writeWide(pathText,path);const result=e.method(0x101ec50,fileObj,1,pathText,0,0,0)>>>0;
  if(result!==ok||cwd!==gameRoot+sep+leaf||(!ok&&cwd!==prior))throw new Error('SetDefaultDirectory mismatch');
  put(stringResult,0);put(stringResult+4,0);put(stringResult+8,0);
  e.method(0x1020530,fileObj,1,stringResult,0,0,0);const returned=wide(get(stringResult));
  if(returned!==cwd)throw new Error('GetDefaultDirectory mismatch '+returned+' vs '+cwd);
  pathChecks.push({input:path,success:!!result,directory:returned});
 }
 const baseDirectory=wide(ccall(0x106d360));if(baseDirectory!==gameRoot+sep+'System'+sep)throw new Error('Base directory mismatch');
 if((!userArmyOps&&fileEvents.filter(x=>x.operation==='read'&&x.file==='System/Default.ini').reduce((n,x)=>n+x.bytes,0)!==defaultIni.length)||configurationOpenHandlesAfterInit!==0||(!userArmyOps&&writeIntent?.path!=='ArmyOps.ini'))throw new Error('Configuration boundary regression: '+JSON.stringify({writeIntent,handles:fileHandles.size}));
 const savedIni=overlay.get('System/ArmyOps.ini');if(!userArmyOps&&(!savedIni||savedIni.length!==defaultIni.length||savedIni.some((b,i)=>b!==defaultIni[i])))throw new Error('Saved config differs from Default.ini');
 const config=get(0x10d8a94);if(!config||get(config)!==0x10913ca8)throw new Error('Original config object missing');
 const configChecks=[];const queryBase=0x2400000,queryArgs=queryBase+0x4000,queryOutput=queryBase+0x5000;
 for(const [section,key,filename,expected] of [['URL','Map',null,'Entry.aao'],['URL','Protocol',null,'armyops'],['URL','Port',null,'1716'],['Engine.Engine','RenderDevice',null,'D3D9Drv.D3D9RenderDevice'],['BuildVersion','Label','Build.ini','AmericasArmy[BuildDate:2009-04-22_BuildVersion:2.8.5]'],['URL','CodexMissingKey',null,null]]){
  writeWide(queryBase,section);writeWide(queryBase+0x400,key);if(filename)writeWide(queryBase+0x800,filename);writeWide(queryOutput,'unchanged');
  [queryBase,queryBase+0x400,queryOutput,256,filename?queryBase+0x800:0].forEach((v,i)=>put(queryArgs+i*4,v));
  const found=e.method_args(0x1090b8c0,config,5,queryArgs)>>>0,value=found?wide(queryOutput):null;
  if(!userArmyOps&&(value!==expected||!!found!==(expected!==null)))throw new Error('Config lookup mismatch '+key+': '+value);
  configChecks.push({section,key,filename:filename||'ArmyOps.ini',found:!!found,value});
 }
 const objectName=ptr=>{const id=get(ptr+0x24);if(id>=get(0x1218e00))throw new Error('Invalid object name');return wide(get(get(0x1218dfc)+id*4)+12);};
 const meshClass=[...pendingClasses,...completedClasses].find(p=>objectName(p)==='StaticMesh');if(!meshClass||get(meshClass+0x4f8)!==meshConstructorObject)throw new Error('StaticMesh constructor verification failed '+JSON.stringify({meshClass,meshConstructorCompletions,meshConstructorObject,defaultObject:meshClass?get(meshClass+0x4f8):null,names:pendingClasses.map(objectName)}));
 const properties=[];const seenProperties=new Set();for(let p=get(meshClass+0x4c);p;p=get(p+0x3c)){if(seenProperties.has(p)||seenProperties.size>128)throw new Error('Property list invalid');seenProperties.add(p);properties.push(objectName(p));}
 for(const name of ['UseSimpleLineCollision','UseSimpleBoxCollision','UseSimpleKarmaCollision','UseVertexColor','Materials'])if(!properties.includes(name))throw new Error('Missing StaticMesh property '+name);
 if(pendingClasses.length||new Set(completedClasses).size!==341||meshConstructorCompletions!==1||netConstructorCompletions!==1)throw new Error('Registration completion mismatch '+JSON.stringify({pending:pendingClasses.length,completed:completedClasses.length,meshConstructorCompletions,netConstructorCompletions}));
 if(new Set(completedClasses).size!==completedClasses.length||registered.some(p=>!completedClasses.includes(p))||!logs.includes('Object subsystem initialized'))throw new Error('Native class registry mismatch');
 const netClass=completedClasses.find(p=>objectName(p)==='NetDriver');if(!netClass||get(netClass+0x4f8)!==netConstructorObject)throw new Error('NetDriver default object mismatch');
 const netProperties=[];const netSeen=new Set();for(let p=get(netClass+0x4c);p;p=get(p+0x3c)){if(netSeen.has(p)||netSeen.size>128)throw new Error('NetDriver property list invalid');netSeen.add(p);netProperties.push(objectName(p));}
 for(const name of ['ConnectionTimeout','InitialConnectTimeout','KeepAliveTime','RelevantTimeout','SpawnPrioritySeconds','ServerTravelPause','MaxClientRate','MaxInternetClientRate','NetServerMaxTickRate','LanServerMaxTickRate'])if(!netProperties.includes(name))throw new Error('Missing NetDriver property '+name);
 const objectReport={status:'PASS',objectSubsystemInitialized:true,registryMatchesDllInitializers:true,netDriverConstructorReturns:netConstructorCompletions,netDriverProperties:netProperties,staticMeshConstructor:'PASS',staticMeshConstructorReturns:meshConstructorCompletions,staticMeshPropertyDefinitions:'PASS',staticMeshProperties:properties,classesWithRegistrationStarted:new Set([...completedClasses,...pendingClasses]).size,classesWithRegistrationCompleted:completedClasses.length,nextBoundary:'UGameEngine::Init after successful GameEngine construction',stop:appInitStop,moduleEvents,scope:'All 341 native class Register calls returned; StaticMesh and NetDriver constructors returned. Original appInit returned with verified stack/register/SEH balance. No mesh assets loaded or rendered.'};
 const configurationReport={bytesWritten:savedIni.length,byteExactCopy:true,writeCalls:fileEvents.filter(x=>x.operation==='write').length,persistence:'session memory only',configChecks,originalFactory:'0x1090c280',nextBoundary:'UGameEngine::Init after successful GameEngine construction',status:'PASS',appInitStatus:'PASS',defaultIniBytesRead:defaultIni.length,openHandlesAfterAppInit:configurationOpenHandlesAfterInit,writeIntent,writeImplemented:true,stop:appInitStop};
 const directoryReport={status:'PASS',baseDirectory,currentDirectory:cwd,pathChecks,pathEvents,appInitStop,namesInitializedByAppInit:logs.includes('Name subsystem initialized'),scope:'Original FFileManagerWindows constructor, inherited Init, SetDefaultDirectory, GetDefaultDirectory and appBaseDir over virtual read-only game directories. Host OS working directory unchanged. appInit continues through Default.ini read and creates ArmyOps.ini and creates the original configuration cache and completes native class registration and returns from appInit.'};
 const nameReport={status:'PASS',bridgeNamesRegisteredAndVerified:mapNames.length,nameSlotsAfterBridge:sizeAfterImport,appInitStatus:'PASS',appInitStop,staticNamesBefore:before,namesAfter:after,addedIndex:nameId,caseInsensitiveLookup:true,missingLookupReturnsNone:true,entryText:wide(entry+12),guestAllocations:guestAllocations.size,logs,scope:'Original appInit completed through original file-manager initialization. Original appInit now invokes FName::StaticInit itself with a bounded FMalloc-compatible adapter. Original appInit and UObject initialization completed; full game engine initialization not executed.'};
 // The first original Tick precaches the whole Bridge map through translated code; the budget is configurable so a long but progressing run is distinguishable from a hang (samples show growing reads/allocations).
 executionCount=0;executionDeadline=executionBudgetNow()+(options.executionBudgetMs??(Number(globalThis.process?.env?.AA_EXECUTION_BUDGET_MS)||(globalThis.process?240000:900000)));
 let windowBootstrapReturned=false;
 try{attachPlatform(platformModules.find(m=>m.name==='Window'));ccall(0x1101e600);if(!get(get(0x1102d268)))throw new Error('InitWindowing returned without creating subsystem');windowBootstrapReturned=true;}catch(err){throw new Error('Window bootstrap boundary: '+err.message+(err.target!==undefined?' at 0x'+err.target.toString(16):'')+' recentCalls='+JSON.stringify(recentCalls));}
 const windowManager=get(get(0x1102d268)),windowManagerIndex=get(windowManager+4);
 if(!windowBootstrapReturned||!windowManager||get(get(0x121ce98)+windowManagerIndex*4)!==windowManager||get(0x1104e1f8)!==0x11000000)throw new Error('Window bootstrap state invalid');
 const rootCount=get(0x121cec0),rootArray=get(0x121cebc);if(rootCount>10000||!Array.from({length:rootCount},(_,i)=>get(rootArray+i*4)).includes(windowManager))throw new Error('WindowManager not rooted');
 const bootstrapReport={status:'PASS',originalFunction:'0x1101e600',originalReturned:true,abiBalanced:true,windowAttachedBeforeAppInit:true,calledBeforeGameEngineConstruction:true,managerClass:objectName(get(windowManager+0x28)),managerAddress:windowManager,managerRegistered:true,managerRooted:true,hInstanceWindow:get(0x1104e1f8),registeredWindowClasses:[...ui.classes.values()].filter(c=>!c.builtin).map(c=>c.name),resourceObjects:[...ui.objects.values()],messages:Object.fromEntries(ui.messages),events:[...ui.events],scope:'Initialization and metadata only; no window creation, widgets, control procedures, drawing or input implemented.'};
 if([...ui.objects.values()].some(x=>x.type==='dc')||!bootstrapReport.registeredWindowClasses.length||!ui.objects.has(get(0x1104e2c0)))throw new Error('Window bootstrap resources invalid');
 // Reproduce the engine-creation calls at ArmyOps.exe 0x10906b2b..0x10906bcc.
 // The native Windows wizard and launcher windows are not executed in this harness.
 let engineStop,gameEngineResult,selectedEngineClass,engineBaseClass,gameClass,transientPackage;
 try{
  gameClass=ccall(engineExports['?StaticClass@UGameEngine@@SAPAVUClass@@XZ']);
  engineBaseClass=ccall(engineExports['?StaticClass@UEngine@@SAPAVUClass@@XZ']);
  const selector=0x2500000;writeWide(selector,'ini:Engine.Engine.GameEngine');
  selectedEngineClass=ccall(0x10615a0,gameClass,0,selector,0,1,0);
  if(!selectedEngineClass)throw new Error('GameEngine class not found');
  transientPackage=ccall(exports['?GetTransientPackage@UObject@@SAPAVUPackage@@XZ']);
  gameEngineResult=ccall(0x105e960,selectedEngineClass,transientPackage,0,0,0,logObj,0);
 }catch(err){engineStop=err.message+(err.target!==undefined?' at 0x'+err.target.toString(16):'');}
 if(engineStop||!gameEngineResult)throw new Error('Engine creation boundary: '+engineStop+' selectedClass='+selectedEngineClass+' result='+gameEngineResult+' lastCalls='+JSON.stringify(current.importCalls.slice(-15))+' files='+JSON.stringify(fileEvents.slice(-8)));
 const engineIndex=get(gameEngineResult+4),objectsBase=get(0x121ce98),objectsCount=get(0x121ce9c);
 if(selectedEngineClass!==gameClass||get(gameEngineResult+0x28)!==selectedEngineClass||get(gameEngineResult+0x1c)!==transientPackage||engineIndex>=objectsCount||get(objectsBase+engineIndex*4)!==gameEngineResult)throw new Error('GameEngine identity/registry mismatch');
 if(e.method(0x100f690,selectedEngineClass,1,engineBaseClass,0,0,0)!==1)throw new Error('GameEngine is not an Engine subclass');
 if(crtFiles.size)throw new Error('CRT file handles leaked');
 const gameEngineReport={status:'PASS',selector:'ini:Engine.Engine.GameEngine',selectedClass:wide(get(get(0x1218dfc)+get(selectedEngineClass+0x24)*4)+12),instanceName:wide(get(get(0x1218dfc)+get(gameEngineResult+0x24)*4)+12),instanceAddress:gameEngineResult,objectIndex:engineIndex,objectRegistryMatch:true,inheritsEngine:true,outerIsTransientPackage:true,originalConstructorReturned:true,engineInitCalled:false,rendererStarted:false,openPackageReaders:[...fileHandles.values()].map(h=>h.file),crtFilesClosed:true,nextOriginalInitAddress:'0x'+get(get(gameEngineResult)+0x80).toString(16),scope:'Harness reproduces ArmyOps.exe engine-selection and construction calls at 0x10906b2b..0x10906bcc after original appInit. Windows wizard/launcher UI and UGameEngine::Init are not executed.'};
 let engineInitStop,engineInitReturned=false;
 try{e.method(get(get(gameEngineResult)+0x80),gameEngineResult,0,0,0,0,0);engineInitReturned=true;}catch(err){if(err.message.includes('memory access')||err.message.includes('call stack'))console.error('TRAP',err.stack,JSON.stringify({recentEntries:recentEntries.snapshot().map(a=>'0x'+a.toString(16)),files:fileEvents.slice(-8),eax:e.cpu_eax?.(),ecx:e.cpu_ecx?.(),esp:e.cpu_esp?.(),ebp:e.cpu_ebp?.()}));engineInitStop=err.message+(err.target!==undefined?' at 0x'+err.target.toString(16):'');}
 const cacheAddress=engineExports['?GCache@@3VFMemCache@@A'],cacheBuffer=get(cacheAddress+0x10024),cacheBytes=guestAllocations.get(cacheBuffer);
 const diagnostics=()=>' baseReturns='+baseEngineInitReturns+' cacheBytes='+cacheBytes+' contextSaveCount='+contextSaveEvents.length+' garbageCollectionReturns='+garbageCollectionReturns+' loadMapReturns='+JSON.stringify(loadMapReturns)+' adapterInfoEvents='+JSON.stringify(adapterInfoEvents)+' failedModuleLoads='+JSON.stringify(moduleEvents.filter(x=>x.operation==='load-failed'))+' uiEvents='+JSON.stringify(ui.events.slice(-40))+' registryEvents='+JSON.stringify(registry.events.slice(-20))+' inputEvents='+JSON.stringify(di.events.slice(-16))+' d3dEvents='+JSON.stringify(d3d?.events.slice(-12))+' formatChecks='+JSON.stringify(Object.entries((d3d?.events||[]).filter(x=>x.request&&x.request.checkFormat!==undefined).reduce((acc,x)=>{const k='usage=0x'+(x.request.usage>>>0).toString(16)+' type='+x.request.resourceType+' format='+x.request.checkFormat+' result=0x'+(x.result>>>0).toString(16);acc[k]=(acc[k]||0)+1;return acc;},{})))+' deviceEvents='+JSON.stringify([...(d3d?.devices?.values()||[])].flatMap(x=>x.events.slice(-40)))+' recentCalls='+JSON.stringify(recentCallsNow())+' recentLogs='+JSON.stringify(logs.slice(-12));
 // Original main loop: once UGameEngine::Init returns, run bounded original Tick calls (ArmyOps.exe WinMain loop body) and stop at the first explicit boundary.
 const regressionNotes=[];// Snapshot assertions from earlier checkpoints are reported here instead of aborting once the original main loop runs.
 const mainLoop={ticksRequested:options.ticks??(Number(globalThis.process?.env?.AA_TICKS)||3),ticksCompleted:0,stop:null,tickSlot:null,deltaSeconds:1/60};
 if(engineInitReturned){
  // ArmyOps.exe WinMain sets GIsRunning=1 after engine initialization and before the first Tick; UGameEngine::Draw returns immediately while it is 0.
  const runningFlag=exports['?GIsRunning@@3HA'];if(!runningFlag)throw new Error('Core GIsRunning export missing');if(get(runningFlag)!==0)throw new Error('GIsRunning already set before the main loop');put(runningFlag,1);mainLoop.gIsRunningSet=true;
  const vtable=get(gameEngineResult),tickAddress=engineExports['?Tick@UGameEngine@@UAEXM@Z'];
  for(let i=0;i<96;i++)if(get(vtable+i*4)===tickAddress){mainLoop.tickSlot=i;break;}
  if(mainLoop.tickSlot===null)throw new Error('UGameEngine::Tick not found in the original vtable');
  const delta=new DataView(new ArrayBuffer(4));delta.setFloat32(0,mainLoop.deltaSeconds,true);const deltaBits=delta.getUint32(0,true);
  if(options.interactive){
   // Live mode: the caller drives original ticks in real time and feeds browser input through the WinMain-style message pump
   // (keyboard: WM_KEYDOWN/WM_KEYUP + DirectInput state; mouse: DirectInput deltas + WM_MOUSEMOVE/WM_*BUTTON* in client coordinates).
   const viewport=()=>[...ui.objects.entries()].filter(([,w])=>/Viewport/i.test(w.className||'')).map(([h])=>h).pop()??[...inputSource.surfaces].pop();
   const deltaBitsFor=seconds=>{const d=new DataView(new ArrayBuffer(4));d.setFloat32(0,seconds,true);return d.getUint32(0,true);};
   // A live session runs for as long as the player keeps the tab open: no diagnostic CPU or entry budget applies.
   executionDeadline=Infinity;options.entryLimit=Infinity;tickReadLimit=Infinity;
   let cursor={x:512,y:384},buttons=0;inputSource.focus?.(true);const live={ticks:0,errors:[]};
   // Owner decision: every player has all training completed, so every map, mode and server is open to everyone.
   // PlayerController.iCompleted is int[33] at +0xcec (completed missions as bits, from the original property table);
   // all bits are set on every player controller on this machine (client and server side) every ~2 s.
   const unlockTraining=options.unlockTraining??true;let trainingControllers=[],trainingScanTick=-1;
   const completeAllTraining=()=>{const objects=get(0x121ce98),count=get(0x121ce9c);
    if(trainingScanTick<0||live.ticks-trainingScanTick>600){trainingScanTick=live.ticks;trainingControllers=[];
     for(let i=0;i<count;i++){const o=get(objects+i*4);if(!o)continue;let c;try{c=objectName(get(o+0x28));}catch{continue;}if(c==='StudentController'||c==='HumanController')trainingControllers.push(o);}}
    // A controller destroyed since the scan (player left, round restart) has a garbage UObject index: check it is in
    // the object table before reading the slot, or the read runs past guest memory and stops the server.
    for(const o of trainingControllers){const index=get(o+4);if(index>=count||get(objects+index*4)!==o)continue;for(let k=0;k<33;k++)put(o+0xcec+k*4,0xffffffff);}};
   leanEntries=current;
  return {interactive:{
    tick(seconds=1/60){try{pumpedMessages+=ui.session.pump();e.method(tickAddress,gameEngineResult,1,deltaBitsFor(Math.min(Math.max(seconds,0.001),0.1)),0,0,0);live.ticks++;if(unlockTraining&&live.ticks%120===1)completeAllTraining();return {ok:true};}catch(err){const where=err.target!==undefined?' at 0x'+err.target.toString(16):'';live.errors.push(err.message.slice(0,200)+where);
     // Stack overflow (Safari has a smaller worker stack): the JS/wasm frames and the guest functions entered last show
     // which recursion ran out of stack; written to the game log and the browser console.
     if(/call stack|too much recursion/i.test(err.message)){try{const frames=String(err.stack||'').split('\n').slice(0,40);const counts={};for(const f of frames){const k=f.replace(/:\d+:\d+\)?$/,'').trim();counts[k]=(counts[k]||0)+1;}
      const line='[stack overflow] guest '+recentEntries.snapshot().slice(-48).map(a=>(a>>>0).toString(16)).join(',')+' | js '+JSON.stringify(counts);logs.push(line);options.onLog?.(line);console.error(line,err.stack);}catch{}}
     // An impossible allocation (garbage size): the guest functions entered last show who asked for it.
     if(/allocation size out of bounds/.test(err.message)){const runs=[];for(const a of recentEntries.snapshot()){const h=(a>>>0).toString(16),r=runs[runs.length-1];if(r&&r[0]===h)r[1]++;else runs.push([h,1]);}const sp=e.cpu_esp()>>>0;const line='[alloc] guest '+runs.slice(-48).map(([h,n])=>n>1?h+'x'+n:h).join(',')+' frames '+(()=>{const out=[];let bp=e.cpu_ebp()>>>0;for(let i=0;i<16&&bp>0x1000&&bp<0x30000000;i++){out.push((get(bp+4)>>>0).toString(16));bp=get(bp)>>>0;}return out.join(',');})();logs.push(line);options.onLog?.(line);}
     if(err.target!==undefined){try{live.lastUntranslated={target:'0x'+err.target.toString(16),ecx:'0x'+(e.cpu_ecx()>>>0).toString(16),vtable:'0x'+(get(e.cpu_ecx()>>>0)>>>0).toString(16),esp:'0x'+(e.cpu_esp?e.cpu_esp()>>>0:0).toString(16),stack:Array.from({length:12},(_,i)=>'0x'+(get((e.cpu_esp()>>>0)+i*4)>>>0).toString(16)),recent:recentEntries.snapshot().slice(-16).map(a=>'0x'+a.toString(16))};logs.push('[untranslated] '+JSON.stringify(live.lastUntranslated));options.onLog?.('[untranslated] '+JSON.stringify(live.lastUntranslated));}catch{}}return {ok:false,error:err.message.slice(0,300)+where};}},
    key(code,down,repeat=false){const k=KEYS[code];if(!k)return false;inputSource.key(code,down);ui.session.queue.push({handle:viewport(),message:down?0x100:0x101,wparam:k[0],lparam:keyLParam(k[1],down,repeat),time:Math.floor(clock.monotonicMs())>>>0,x:cursor.x,y:cursor.y});return true;},
    mouseMove(dx,dy,x,y){inputSource.move(dx,dy);cursor={x:Math.round(x),y:Math.round(y)};ui.session.pointerMove(viewport(),cursor.x,cursor.y);ui.session.queue.push({handle:viewport(),message:0x200,wparam:buttons,lparam:((cursor.y&0xffff)<<16|(cursor.x&0xffff))>>>0,time:Math.floor(clock.monotonicMs())>>>0,x:cursor.x,y:cursor.y});},
    mouseButton(button,down){const m=MOUSE[button];if(!m)return;inputSource.button(button,down);buttons=down?buttons|m.mk:buttons&~m.mk;ui.session.queue.push({handle:viewport(),message:down?m.down:m.up,wparam:buttons,lparam:((cursor.y&0xffff)<<16|(cursor.x&0xffff))>>>0,time:Math.floor(clock.monotonicMs())>>>0,x:cursor.x,y:cursor.y});},
    wheel(delta){inputSource.move(0,0,delta);},
    // Console command through the original UGameEngine::Exec (e.g. "open Urban_Assault?listen"); output lines are returned.
    // UGameEngine::Exec handles OPEN/DISCONNECT/RECONNECT itself and passes everything else to UEngine::Exec.
    // "p:<command>" goes through the local player's UViewport (FExec sub-object, vtable slot 0) like the in-game console:
    // UPlayer::Exec tries the PlayerController's exec functions (SelectTeam, ChangeTeam, Suicide...) before the engine.
    exec(command){let execAddress=engineExports['?Exec@UGameEngine@@UAEHPBGAAVFOutputDevice@@@Z']||engineExports['?Exec@UEngine@@UAEHPBGAAVFOutputDevice@@@Z'];
     let playerThis=0;if(/^p:/.test(String(command))){command=String(command).slice(2).trim();const objects=get(0x121ce98),count=get(0x121ce9c);const safe=o=>{try{return objectName(o);}catch{return '';}};
      for(let i=0;i<count&&!playerThis;i++){const o=get(objects+i*4);if(!o)continue;if(!/Viewport$/.test(safe(get(o+0x28))))continue;
       // UPlayer's FExec sub-object is at +0x3c in AA 2.8.5 (vtable of one slot, WindowsViewport::Exec in WinDrv); +0x38
       // holds another interface. The vtable's Exec is called (UWindowsViewport::Exec: SETRES, TOGGLEFULLSCREEN and the
       // window commands, then UViewport::Exec), like the in-game console and the game's own Display page do; until 7 Nov
       // 2026 UViewport::Exec was called directly, so `p:setres` never reached the renderer (OWNER-TASKS 34).
       const heap=v=>v>=0x4000000&&v<0x10000000||v>=0x14000000&&v<0x24000000;
       for(const off of [0x3c]){const vt=get(o+off)>>>0;if(vt>0x1000000&&!heap(vt)&&get(vt)){playerThis=o+off;execAddress=(get(vt)>>>0)||engineExports['?Exec@UViewport@@UAEHPBGAAVFOutputDevice@@@Z'];break;}}}
      if(!playerThis){const seen=[];for(let i=0;i<count&&seen.length<6;i++){const o=get(objects+i*4);if(!o)continue;const c=safe(get(o+0x28));if(/^(Windows)?Viewport$/.test(c)||/^WindowsViewport/.test(safe(o)))seen.push(safe(o)+':'+c+' @0x'+o.toString(16)+' '+Array.from({length:8},(_,k)=>(get(o+0x24+k*4)>>>0).toString(16)).join(','));}
       return {ok:false,error:'no local player viewport',lines:seen};}}
     if(!execAddress||!/^[\x20-\x7e]{1,512}$/.test(String(command)))return {ok:false,error:'invalid command'};
     if(!live.out){const lines=[];const t=token;targets.set(t,{dll:'browser-host',symbol:'FOutputDevice.Serialize',call:a=>{lines.push(wide(a(0)));return {value:0,bytes:8};}});token+=8;const vt=allocate(16),obj=allocate(16);put(vt,t);put(obj,vt);live.out={lines,obj};}
     const text=allocate((command.length+1)*2);writeWide(text,command);live.out.lines.length=0;
     // Exec is FExec's virtual: MSVC passes 'this' as the FExec sub-object. Find it once: the vtable pointer inside the
     // engine object whose first slot is this Exec.
     if(live.execThis===undefined){live.execThis=gameEngineResult;for(let off=4;off<0x100;off+=4){const vt=get(gameEngineResult+off)>>>0;if(vt>0x3000000&&vt<0x3400000&&(get(vt)>>>0)===execAddress){live.execThis=gameEngineResult+off;break;}}logs.push('[exec] FExec at +0x'+(live.execThis-gameEngineResult).toString(16));}
     try{const result=e.method(execAddress,playerThis||live.execThis,2,text,live.out.obj,0,0);return {ok:true,result,lines:live.out.lines.slice(0,200)};}
     catch(err){const where=err.target!==undefined?' at 0x'+err.target.toString(16):'';const trap=/memory access|call stack|unreachable/.test(err.message)?' recent '+recentEntries.snapshot().slice(-20).map(a=>'0x'+a.toString(16)).join(',')+' eip 0x'+(e.cpu_eip?.()>>>0).toString(16)+' esp 0x'+(e.cpu_esp?.()>>>0).toString(16):'';return {ok:false,error:err.message.slice(0,300)+where+trap,lines:live.out.lines.slice(0,50)};}},
    heap:()=>guestMemory.stats(),
    // Exit/Quit requested by the game (menu button or console EXIT/QUIT: appRequestExit sets GIsRequestingExit and posts
    // WM_QUIT). The browser has no process to end: the caller asks this after each tick and leaves the game its own way.
    exitRequested(){const flag=exports['?GIsRequestingExit@@3HA'];return !!(ui.session.quitRequested||(flag&&get(flag)));},
    // The player's ini files as the session started (after the browser fixes) and as the game holds them now (its own
    // menus save there); the launcher takes what changed into the account when the player leaves (owner, 4 Nov).
    iniFiles(){const dec=d=>d?new TextDecoder('latin1').decode(d):null,out={start:{},now:{}};
     for(const n of ['ArmyOps.ini','User.ini']){out.start[n]=dec(iniAtStart.get('System/'+n));out.now[n]=dec(overlay.get('System/'+n));}return out;},
    // Class name of a live object (e.g. the GUI page on top of the menu stack).
    objectClass(address){try{return address?objectName(get(address+0x28)):null;}catch{return null;}},
    // Load an object by full name through the original UObject::StaticLoadObject (packages are decrypted by the engine's
    // own reader) and return its raw memory, for extracting textures such as T_AA2_Maps.LevelShots.* map pictures.
    // Scoreboard rank icons (rank-icons.mjs): append entries to AATeamList.Group (textures) and GroupDescriptions
    // (hover texts) in the class defaults and in live AATeamList objects. Texts are set with the engine's own
    // FString::operator=, textures load through StaticLoadObject. Idempotent;
    // returns ok:false while the class or a texture is not there yet (the caller retries).
    // In-game scoreboard (owner, 5 Nov 2026: in the game's own Esc > Score page, not an overlay): AAGameMenu makes its tabs
    // from the class names in PanelClasses[] / TournamentPanelClasses[]; entry "AGP_Interface.AAGameMenu_Score" becomes
    // "AAO285UI.AAOScore" (System/AAO285UI.u, game-ui/) in the class defaults and in menus already made. The new name is
    // shorter, so it is written into the same string. Nothing changes when our class does not load (the stock page stays).
    // A script function returns at once (bytes [EX_Return, EX_Nothing] = 0x15 0x1c in AA 2.8.5's token table, as the
    // disassembler shows them) - e.g. free-for-all: AGP_GameTeam.RecordFriendlyFire (teamkill broadcast + ROE penalty).
    // Only the function of that exact class is changed; the first bytes must match `expect` (hex) when given.
    scriptReturn(className,functionName,expect=''){const safe=p=>{try{return p?objectName(p):null;}catch{return null;}};const objects=get(0x121ce98),count=get(0x121ce9c);
     let cls=0;for(let i=0;i<count&&!cls;i++){const o=get(objects+i*4);if(o&&safe(o)===className&&safe(get(o+0x28))==='Class')cls=o;}if(!cls)return {ok:false,error:className+' not loaded'};
     let fn=0;const seen=new Set();for(let p=get(cls+0x4c);p&&!seen.has(p)&&seen.size<3000;p=get(p+0x3c)){seen.add(p);if(safe(p)===functionName&&safe(get(p+0x28))==='Function'){fn=p;break;}}
     if(!fn)return {ok:false,error:'no '+className+'.'+functionName};const data=get(fn+0x58),len=get(fn+0x5c);if(!data||len<2)return {ok:false,error:'no script'};
     const head=Array.from({length:Math.min(8,len)},(_,k)=>view.getUint8(data+k).toString(16).padStart(2,'0')).join('');
     if(head.startsWith('151c'))return {ok:true,already:true};if(expect&&!head.startsWith(expect))return {ok:false,error:'script differs: '+head};
     view.setUint8(data,0x15);view.setUint8(data+1,0x1c);return {ok:true,length:len,head};},
    // Free-for-all on the client (owner, 5 Nov 2026: everyone is an enemy): Engine.PlayerReplicationInfo.IsFriend (184
    // bytes) ends with "if (Team == None || otherTeam == None) return Other == self; return Team == otherTeam;" (0x9f /
    // 0xa8). on=true copies the 9 bytes of "return Other == self" over "return Team == otherTeam", so only the player
    // himself is a friend: other pawns get the enemy mesh and skins (AGP_Character.SetSkinsAndMeshes asks the local
    // PRI.IsFriend), no friendly name tags. on=false puts the original bytes back.
    ffaFriends(on){const safe=p=>{try{return p?objectName(p):null;}catch{return null;}};const objects=get(0x121ce98),count=get(0x121ce9c);const st=this.ffaState||(this.ffaState={});
     if(!st.fn){let cls=0;for(let i=0;i<count&&!cls;i++){const o=get(objects+i*4);if(o&&safe(o)==='PlayerReplicationInfo'&&safe(get(o+0x28))==='Class'&&safe(get(o+0x1c))==='Engine')cls=o;}
      if(!cls)return {ok:false,error:'PlayerReplicationInfo not loaded'};const seen=new Set();
      for(let p=get(cls+0x4c);p&&!seen.has(p)&&seen.size<3000;p=get(p+0x3c)){seen.add(p);if(safe(p)==='IsFriend'&&safe(get(p+0x28))==='Function'){st.fn=p;break;}}
      if(!st.fn)return {ok:false,error:'no IsFriend'};}
     const data=get(st.fn+0x58),len=get(st.fn+0x5c);if(len!==0xb8||view.getUint8(data+0x9f)!==0x15||view.getUint8(data+0xa8)!==0x15)return {ok:false,error:'IsFriend differs (len '+len+')'};
     // the old statement is 13 bytes (0xa8-0xb4): 9 copied + 4 EX_Nothing (0x1c), so the whole bytecode stays valid for the
     // engine's script serializer (garbage collection at a map change walks every token; leftover bytes = "Bad expr token")
     if(!st.orig)st.orig=Array.from({length:13},(_,k)=>view.getUint8(data+0xa8+k));
     const rep=[...Array.from({length:9},(_,k)=>view.getUint8(data+0x9f+k)),0x1c,0x1c,0x1c,0x1c];const now=Array.from({length:13},(_,k)=>view.getUint8(data+0xa8+k));
     const patched=now.every((b,k)=>b===rep[k]);if(on===patched)return {ok:true,changed:false,on};
     (on?rep:st.orig).forEach((b,k)=>view.setUint8(data+0xa8+k,b));return {ok:true,changed:true,on};},
    // Bytes [from, to) of a script function become EX_Nothing (0x1c, a no-op statement in AA 2.8.5) - one whole statement,
    // e.g. free-for-all: the "Cease Fire - You are hitting a friendly." message in AGP_Pawn.TakeDamage. `mustContain`
    // (text) has to be inside the range, so another build of the function is never changed.
    scriptNop(className,functionName,from,to,mustContain=''){const safe=p=>{try{return p?objectName(p):null;}catch{return null;}};const objects=get(0x121ce98),count=get(0x121ce9c);
     let cls=0;for(let i=0;i<count&&!cls;i++){const o=get(objects+i*4);if(o&&safe(o)===className&&safe(get(o+0x28))==='Class')cls=o;}if(!cls)return {ok:false,error:className+' not loaded'};
     let fn=0;const seen=new Set();for(let p=get(cls+0x4c);p&&!seen.has(p)&&seen.size<3000;p=get(p+0x3c)){seen.add(p);if(safe(p)===functionName&&safe(get(p+0x28))==='Function'){fn=p;break;}}
     if(!fn)return {ok:false,error:'no '+className+'.'+functionName};const data=get(fn+0x58),len=get(fn+0x5c);if(!data||to>len||from>=to)return {ok:false,error:'range outside the script ('+len+')'};
     const bytes=Array.from({length:to-from},(_,k)=>view.getUint8(data+from+k));if(bytes.every(b=>b===0x1c))return {ok:true,already:true};
     if(mustContain){const t=String.fromCharCode(...bytes).replace(/\0/g,'');if(!t.includes(mustContain))return {ok:false,error:'script differs (text not in range)'};}
     for(let k=from;k<to;k++)view.setUint8(data+k,0x1c);return {ok:true,length:to-from};},
    // Free-for-all radar (owner, 5 Nov 2026: on Deathmatch the minimap shows only yourself; other servers unchanged):
    // AGP_Gameplay.HUDRadar.DrawTeam (593 bytes) and DrawTeamNames (291) draw the team mates and their names, AGP_UI.
    // UIHUDCompass.DrawTeam (276) their compass marks; your own dot is drawn by HUDRadar.Draw. Each function's FIRST
    // statement becomes "return" + EX_Nothing (15 1c 1c..., the whole statement, so the bytecode stays valid for the
    // engine's serializer). on=false puts the original bytes back.
    ffaRadar(on){const safe=p=>{try{return p?objectName(p):null;}catch{return null;}};const objects=get(0x121ce98),count=get(0x121ce9c);const st=this.ffaRadarState||(this.ffaRadarState={fns:{}});
     const LIST=[['HUDRadar','DrawTeam',593,0x14,0x0e],['HUDRadar','DrawTeamNames',291,0x14,0x0e],['UIHUDCompass','DrawTeam',276,0x0b,0x0a]];let done=0,missing=0;
     for(const [cn,fnName,len,end,head] of LIST){const key=cn+'.'+fnName;let fn=st.fns[key];
      if(!fn){let cls=0;for(let i=0;i<count&&!cls;i++){const o=get(objects+i*4);if(o&&safe(o)===cn&&safe(get(o+0x28))==='Class')cls=o;}
       if(!cls){missing++;continue;}const seen=new Set();for(let p=get(cls+0x4c);p&&!seen.has(p)&&seen.size<3000;p=get(p+0x3c)){seen.add(p);if(safe(p)===fnName&&safe(get(p+0x28))==='Function'){fn=p;break;}}
       if(!fn){missing++;continue;}st.fns[key]=fn;}
      const data=get(fn+0x58),n=get(fn+0x5c);if(n!==len)return {ok:false,error:key+' differs (len '+n+')'};
      const cur=Array.from({length:end},(_,k)=>view.getUint8(data+k));const patched=cur[0]===0x15&&cur.slice(1).every(b=>b===0x1c);
      if(!patched&&cur[0]!==head)return {ok:false,error:key+' differs'};
      if(on&&!patched){(st['o'+key]=cur);for(let k=0;k<end;k++)view.setUint8(data+k,k===0?0x15:0x1c);}
      else if(!on&&patched&&st['o'+key])st['o'+key].forEach((b,k)=>view.setUint8(data+k,b));done++;}
     // Your own icon (owner, 6 Nov): always the squad leader's (captain) icon, never the dead one after the first death.
     // HUDRadar.Draw (605) at 0xf1 "MySQLPRI = myPRI.GetSquadLeader()" (21 bytes: 0e 01 <MySQLPRI> 11 01 <myPRI> ...)
     // becomes "MySQLPRI = myPRI" (0e 01 <MySQLPRI> 01 <myPRI>) + EX_Nothing; HUDRadar.DrawPlayer (5115) at 0x2ad
     // "if (PRI.bDead || PRI.bOutOfLives) { dead icon; return }" (38 bytes, 0a aa 03 ...) becomes "goto 0x3aa" + EX_Nothing.
     const EDITS=[['HUDRadar','Draw',605,0xf1,21,c=>c[0]===0x0e&&c[1]===0x01&&c[6]===0x11&&c[7]===0x01,c=>[0x0e,...c.slice(1,6),...c.slice(7,12)]],
      ['HUDRadar','DrawPlayer',5115,0x2ad,38,c=>c[0]===0x0a&&c[1]===0xaa&&c[2]===0x03,()=>[0x06,0xaa,0x03]]];
     for(const [cn,fnName,len,at,size,isOrig,make] of EDITS){const key=cn+'.'+fnName+'@'+at;let fn=st.fns[key];
      if(!fn){let cls=0;for(let i=0;i<count&&!cls;i++){const o=get(objects+i*4);if(o&&safe(o)===cn&&safe(get(o+0x28))==='Class')cls=o;}
       if(!cls){missing++;continue;}const seen=new Set();for(let p=get(cls+0x4c);p&&!seen.has(p)&&seen.size<3000;p=get(p+0x3c)){seen.add(p);if(safe(p)===fnName&&safe(get(p+0x28))==='Function'){fn=p;break;}}
       if(!fn){missing++;continue;}st.fns[key]=fn;}
      const data=get(fn+0x58),n=get(fn+0x5c);if(n!==len)return {ok:false,error:key+' differs (len '+n+')'};
      const cur=Array.from({length:size},(_,k)=>view.getUint8(data+at+k));
      if(on&&isOrig(cur)){st['o'+key]=cur;const b=make(cur);for(let k=0;k<size;k++)view.setUint8(data+at+k,k<b.length?b[k]:0x1c);}
      else if(!on&&!isOrig(cur)&&st['o'+key])st['o'+key].forEach((b,k)=>view.setUint8(data+at+k,b));
      else if(on&&!(cur[size-1]===0x1c&&(cur[0]===0x0e||cur[0]===0x06)))return {ok:false,error:key+' differs'};done++;}
     if(missing)return {ok:false,error:'HUDRadar / UIHUDCompass not loaded'};return {ok:true,changed:true,on,done};},
    scoreboardTab(from='AGP_Interface.AAGameMenu_Score',to='AAO285UI.AAOScore'){const safe=p=>{try{return p?objectName(p):null;}catch{return null;}};const st=this.scoreTabState||(this.scoreTabState={});
     const objects=get(0x121ce98),count=get(0x121ce9c);
     if(!st.cls){for(let i=0;i<count;i++){const o=get(objects+i*4);if(o&&safe(o)==='AAGameMenu'&&safe(get(o+0x28))==='Class'&&safe(get(o+0x1c))==='AGP_Interface'){st.cls=o;break;}}if(!st.cls)return {ok:false,error:'AAGameMenu not loaded'};}
     if(!st.loaded){const r=this.loadObject(to,'Class',4);if(!r.ok)return {ok:false,error:to+': '+r.error};st.loaded=true;}
     if(!st.props){const props=[];const seen=new Set();for(let p=get(st.cls+0x4c);p&&!seen.has(p)&&seen.size<3000;p=get(p+0x3c)){seen.add(p);const n=safe(p);
       if((n==='PanelClasses'||n==='TournamentPanelClasses')&&safe(get(p+0x28))==='StrProperty')props.push({name:n,offset:get(p+0x58),dim:get(p+0x44)});}
      if(!props.length)return {ok:false,error:'PanelClasses not found'};st.props=props;}
     let patched=0;const fix=base=>{for(const pr of st.props)for(let k=0;k<Math.min(pr.dim,16);k++){const fs=base+pr.offset+k*12,data=get(fs),num=get(fs+4)|0;
       if(!data||num!==from.length+1)continue;let same=true;for(let c=0;c<from.length&&same;c++)if(view.getUint16(data+c*2,true)!==from.charCodeAt(c))same=false;
       if(!same)continue;writeWide(data,to);put(fs+4,to.length+1);patched++;}};
     const defaults=get(st.cls+0x4f8);if(defaults)fix(defaults);
     for(let i=0;i<count;i++){const o=get(objects+i*4);if(o&&get(o+0x28)===st.cls)fix(o);}
     return {ok:true,patched};},
    // Settings > Video > Render Device (owner 8 Nov 2026: "Direct 3D" never shows as chosen): the 32-bit Windows list is
    // AATab_DetailSettings.RenderMode[0] = D3DDrv.D3DRenderDevice (Direct3D 8) with the label "Direct 3D", but AAO285 runs
    // D3D9Drv, so no entry matched the ini and picking "Direct 3D" wrote D3DDrv (the 4 Nov "Module not loaded: D3DDrv").
    // The class defaults (and live tabs) get D3D9Drv.D3D9RenderDevice there: "Direct 3D" is shown as chosen and choosing
    // it changes nothing. The console's SET refuses this property, so the FString is assigned in memory (class defaults).
    renderDeviceList(from='D3DDrv.D3DRenderDevice',to='D3D9Drv.D3D9RenderDevice'){const safe=p=>{try{return p?objectName(p):null;}catch{return null;}};const st=this.renderListState||(this.renderListState={});
     const assign=exports['??4FString@@QAEAAV0@PBG@Z'];if(!assign)return {ok:false,error:'exports missing'};
     if(!st.cls){const r=this.loadObject('AGP_Interface.AATab_DetailSettings','Class',4);if(!r.ok)return {ok:false,error:'AATab_DetailSettings not loaded: '+r.error};st.cls=r.object;}
     if(st.offset===undefined){const seen=new Set();for(let p=get(st.cls+0x4c);p&&!seen.has(p)&&seen.size<3000;p=get(p+0x3c)){seen.add(p);if(safe(p)==='RenderMode'&&safe(get(p+0x28))==='StrProperty'){st.offset=get(p+0x58);break;}}if(st.offset===undefined)return {ok:false,error:'RenderMode not found'};}
     const text=st.text||(st.text=allocate(128));writeWide(text,to);let patched=0;
     const fix=base=>{const fs=base+st.offset;if(fs<=0||fs+12>view.byteLength)return;const data=get(fs),num=get(fs+4)|0;if(!data||num!==from.length+1||data+num*2>view.byteLength)return;for(let c=0;c<from.length;c++)if(view.getUint16(data+c*2,true)!==from.charCodeAt(c))return;e.method(assign,fs,1,text,0,0,0);patched++;};
     const defaults=get(st.cls+0x4f8);if(defaults)fix(defaults);
     // A Video tab made before this (the main menu builds Settings at start) has its list already: its RenderMode and the
     // Render Device combo's first element (GUIListElem ExtraStrData, found as the FString holding the old name) are
     // changed too. One walk of the object list, once.
     const prop=(cls,name)=>{for(let c=cls,d=0;c&&d<16;c=get(c+0x38),d++){const seen=new Set();for(let p=get(c+0x4c);p&&!seen.has(p)&&seen.size<3000;p=get(p+0x3c)){seen.add(p);if(safe(p)===name)return get(p+0x58);}}return undefined;};
     const objects=get(0x121ce98),count=get(0x121ce9c);let tabs=0;
     for(let i=0;i<count;i++){const o=get(objects+i*4);if(!o||get(o+0x28)!==st.cls||o===defaults)continue;tabs++;fix(o);
      const oc=prop(st.cls,'co_RenderDevice');const combo=oc!==undefined?get(o+oc):0;if(!combo)continue;const om=prop(get(combo+0x28),'MyComboBox');const cb=om!==undefined?get(combo+om):0;if(!cb)continue;
      const ol=prop(get(cb+0x28),'List');const list=ol!==undefined?get(cb+ol):0;if(!list)continue;const oe=prop(get(list+0x28),'Elements');if(oe===undefined)continue;const data=get(list+oe),num=get(list+oe+4)|0;
      for(let k=0;k<Math.min(num,4);k++)for(let off=0;off<64;off+=4)fix(data+k*32+off-st.offset);}
     return {ok:true,patched,tabs};},
    groupIcons(entries){const safe=p=>{try{return p?objectName(p):null;}catch{return null;}};const st=this.groupIconState||(this.groupIconState={});
     const assign=exports['??4FString@@QAEAAV0@PBG@Z'];if(!assign||!entries?.length)return {ok:false,error:'exports missing'};
     const objects=get(0x121ce98),count=get(0x121ce9c);
     if(!st.cls){for(let i=0;i<count;i++){const o=get(objects+i*4);if(o&&safe(o)==='AATeamList'&&safe(get(o+0x28))==='Class'&&safe(get(o+0x1c))==='AGP_Interface'){st.cls=o;break;}}if(!st.cls)return {ok:false,error:'AATeamList not loaded'};}
     if(!st.offsets){const off={};for(let c=st.cls,d=0;c&&d<16;c=get(c+0x38),d++){const seen=new Set();for(let p=get(c+0x4c);p&&!seen.has(p)&&seen.size<3000;p=get(p+0x3c)){seen.add(p);const n=safe(p);if((n==='Group'||n==='GroupDescriptions')&&!(n in off)&&safe(get(p+0x28))==='ArrayProperty')off[n]=get(p+0x58);}}
      if(off.Group===undefined||off.GroupDescriptions===undefined)return {ok:false,error:'Group arrays not found'};st.offsets=off;}
     if(!st.textures){const t=[];for(const x of entries){const r=this.loadObject(x.texture,'Texture',4);if(!r.ok)return {ok:false,error:x.texture+': '+r.error};t.push(r.object);}st.textures=t;}
     const need=Math.max(...entries.map(x=>x.index))+1;const text=allocate(512);
     // Growing an array: a new zeroed block from the guest heap (the one the engine's allocator uses), old elements
     // copied, the old block left alone (a list may hold data the heap does not know, e.g. copied from its class
     // defaults, which FArray::Realloc refuses).
     const grow=(arr,size)=>{const num=get(arr+4)|0;if(num>=need)return false;const data=allocate(need*size);for(let k=0;k<need*size;k+=4)put(data+k,0);
      const old=get(arr);for(let k=0;k<num*size;k+=4)put(data+k,get(old+k));put(arr,data);put(arr+4,need);put(arr+8,need);return true;};
     const fill=base=>{const g=base+st.offsets.Group,s=base+st.offsets.GroupDescriptions;let changed=false;
      if(grow(g,4))changed=true;if(grow(s,12))changed=true;
      entries.forEach((x,i)=>{const slot=get(g)+x.index*4;if(get(slot)!==st.textures[i]){put(slot,st.textures[i]);changed=true;}
       const str=get(s)+x.index*12;if((get(str+4)|0)<=1){writeWide(text,String(x.text).slice(0,200));e.method(assign,str,1,text,0,0,0);changed=true;}});return changed;};
     // Targets: the class defaults of AATeamList and of every loaded subclass (AAScoreboard_TeamSummary, ...: new lists
     // copy their arrays from these), then live lists made before (an object that fails is skipped, not fatal).
     const isA=c=>{for(let d=0;c&&d<16;c=get(c+0x38),d++)if(c===st.cls)return true;return false;};
     let patched=0,failed=0,lastError='';const tryFill=base=>{try{if(fill(base))patched++;}catch(err){failed++;lastError=String(err&&err.message||err).slice(0,120);}};
     try{for(let i=0;i<count;i++){const o=get(objects+i*4);if(o&&safe(get(o+0x28))==='Class'&&isA(o)){const defaults=get(o+0x4f8);if(defaults)tryFill(defaults);}}
      for(let i=0;i<count;i++){const o=get(objects+i*4);if(o&&safe(get(o+0x28))!=='Class'&&isA(get(o+0x28)))tryFill(o);}}
     finally{try{guestMemory.free(text);}catch{}}
     return {ok:true,patched,failed,lastError,entries:entries.length};},
    loadObject(fullName,className='Texture',bytes=0x200){const sl=exports[Object.keys(exports).find(k=>k.startsWith('?StaticLoadObject@UObject@@'))];
     // UClass returns its own type: MSVC encodes that return as PAV1, unlike other StaticClass exports.
     const nativeClass=/^[AU][A-Z]/.test(className)?className:'U'+className;
     const scName='?StaticClass@'+nativeClass+(nativeClass==='UClass'?'@@SAPAV1@XZ':'@@SAPAVUClass@@XZ');const sc=engineExports[scName]||exports[scName];if(!sl||!sc)return {ok:false,error:'loader export missing'};
     const text=allocate((fullName.length+1)*2);writeWide(text,fullName);
     try{const cls=ccall(sc);const obj=ccall(sl,cls,0,text,0,0x2002,0);if(!obj)return {ok:false,error:'not found'};
      return {ok:true,object:obj,name:objectName(obj),className:objectName(get(obj+0x28)),words:Array.from({length:bytes/4},(_,i)=>get(obj+i*4)>>>0)};}
     catch(err){return {ok:false,error:err.message.slice(0,200)};}},
    // Texture pixels: UTexture.Mips (TArray<FMipmap> at +0xC4); each FMipmap holds a TLazyArray<BYTE> at +0x10 (vtable,
    // archive, file position, TArray). Its virtual Load() (slot 0) reads the bytes through the package's own archive.
    textureData(object){try{const mips=get(object+0xc4),n=get(object+0xc8);if(!mips||n<1||n>16)return {ok:false,error:'no mips'};
      const out=[];for(let i=0;i<n;i++){const mip=mips+i*0x28,lazy=mip+0x10,vt=get(lazy);if(!get(lazy+0xc)){e.method(get(vt),lazy,0,0,0,0,0);}
       out.push({usize:get(mip+4),vsize:get(mip+8),data:get(lazy+0xc)>>>0,bytes:get(lazy+0x10)});}
      return {ok:true,format:get(object+0x54)&0xff,mips:out};}catch(err){return {ok:false,error:err.message.slice(0,200)};}},
    // No "busy" refusals (owner, 4-5 Nov: "usuwamy", "wywalmy calkowicie"): AGP.HumanController.Grenade / CanSwapHands /
    // CanSwapAltShoulder answer a key with ClientMessage("<text>") and return (Grenade: return; CanSwap*: return false).
    // Each such block is [08 <name:4> 28 "<text>" 00 16 15 1c|20]; every byte becomes AA's EX_Nothing (0x1c, a no-op
    // statement), so the function goes on as if the check had passed. Only these texts, only inside those functions:
    // ladder / parachute / binoculars / fire-while-sprinting stay as in the original.
    grenadeRule(){const texts=BUSY_TEXTS.map(x=>new TextEncoder().encode(x));const u8=new Uint8Array(view.buffer);const fns=new Set(['Grenade','CanSwapHands','CanSwapAltShoulder']);
     const objects=get(0x121ce98),count=get(0x121ce9c);const safe=o=>{try{return objectName(o);}catch{return '?';}};let found=0,patched=0,length=0,at=0;
     for(let i=0;i<count;i++){const o=get(objects+i*4);if(!o||!fns.has(safe(o))||safe(get(o+0x28))!=='Function'||safe(get(o+0x1c))!=='HumanController')continue;found++;
      for(let off=0x30;off<0xa0;off+=4){const d=get(o+off)>>>0,n=get(o+off+4),m=get(o+off+8);if(!(n>0&&n<=m&&m<1<<16&&d>0&&d+n<=u8.length))continue;
       for(let p=d;p+10<=d+n;p++){if(u8[p]!==0x08||u8[p+5]!==0x28)continue;
        for(const t of texts){if(p+6+t.length+4>d+n)continue;let ok=true;for(let k=0;k<t.length;k++)if(u8[p+6+k]!==t[k]){ok=false;break;}
         const e=p+6+t.length;if(!ok||u8[e]!==0||u8[e+1]!==0x16||u8[e+2]!==0x15||(u8[e+3]!==0x1c&&u8[e+3]!==0x20))continue;u8.fill(0x1c,p,e+4);patched++;length+=e+4-p;at=p-d;break;}}}}
     if(!found)return {ok:false,error:'not loaded'};
     return patched?{ok:true,at,length,patched}:{ok:false,error:'pattern not found (already patched or another AGP.u)'};},
    // Engine "You are still busy initiating the last action": UInput::ExecInputCommands refuses those actions while
    // Level.TimeSeconds < a float global (Engine RVA 0x53f38c, the next allowed time). With the 0.2 s delay at 0 it only
    // bites after a map change (the old map's time is larger than the new one's for a few seconds); kept at 0 every frame.
    clearBusy(){const at=0x3000000+0x53f38c;if(view.getFloat32(at,true)!==0)view.setFloat32(at,0,true);},
    // Find text in guest memory (ASCII and UTF-16) and name the UnrealScript function/state whose bytecode holds it:
    // a Function/State object with a TArray (data, num, max) covering the address.
    findScript(text,limit=8){const u8=new Uint8Array(view.buffer);const pats=[new TextEncoder().encode(text),new Uint8Array([...text].flatMap(c=>[c.charCodeAt(0)&255,c.charCodeAt(0)>>8]))];
     const hits=[];for(const pat of pats){let i=0;while(hits.length<limit&&(i=u8.indexOf(pat[0],i))!==-1&&i<u8.length-pat.length){let ok=true;for(let k=1;k<pat.length;k++)if(u8[i+k]!==pat[k]){ok=false;break;}if(ok)hits.push(i);i++;}}
     const objects=get(0x121ce98),count=get(0x121ce9c);const safe=o=>{try{return objectName(o);}catch{return '?';}};const full=o=>{const parts=[];for(let k=0;o&&k<6;k++){parts.unshift(safe(o));o=get(o+0x1c);}return parts.join('.');};
     const owners=hits.map(a=>{for(let i=0;i<count;i++){const o=get(objects+i*4);if(!o)continue;const cls=safe(get(o+0x28));if(cls!=='Function'&&cls!=='State')continue;
       for(let off=0x30;off<0xa0;off+=4){const d=get(o+off)>>>0,n=get(o+off+4),m=get(o+off+8);if(n>0&&n<=m&&m<1<<22&&a>=d&&a<d+n)return {address:'0x'+a.toString(16),owner:full(o),kind:cls,offsetInScript:a-d};}}return {address:'0x'+a.toString(16),owner:null};});
     return {ok:true,hits:owners};},
    readMemory(address,length){if(!(address>0&&length>0&&length<=16<<20&&address+length<=view.byteLength))return null;return Array.from(new Uint8Array(view.buffer,address,length));},
    // Account avatar into a texture slot (AAOAvatars.Slot, docs/AVATARS-IN-GAME.md): mip 0 loaded through its lazy loader
    // (textureData), so the bytes live in the engine's own allocation; bParametric keeps them (no reload from the package,
    // no unload after upload), bRealtimeChanged makes FStaticTexture::GetRevision bump the revision -> D3D9Drv uploads again.
    // bgra: USize*VSize*4 bytes (FColor order B,G,R,A).
    setTexturePixels(texture,bgra){const r=this.textureData(texture);if(!r.ok)return r;const m=r.mips[0];
     if(r.format!==5||!m||!m.data||m.bytes!==bgra.length||m.usize*m.vsize*4!==bgra.length)return {ok:false,error:'slot is not '+Math.sqrt(bgra.length/4)+'x RGBA8 (format '+r.format+', '+(m&&m.bytes)+' bytes)'};
     const a=this.writeProperty(texture,'bParametric',true);if(!a.ok)return a;
     new Uint8Array(view.buffer,m.data,bgra.length).set(bgra);
     return this.writeProperty(texture,'bRealtimeChanged',true);},
    // Server mode bits (Core G_AGPFlags, mirrored in G_AGPFlags4): the original LevelInfo.IsOfficialServer/IsLeasedServer/
    // IsAuthorizedServer... natives test bit 0 official, 1 leased, 2 NATO, 3 tournament, 4 Ultimate Arena, 5 authorized,
    // 8 beta, 10 Explore the Army; AGP_GameInfo.SetServerMode writes them after the (now gone) auth server's reply and
    // AGP_GameMultiPlayer.PostLogin sends them to each joining player (HumanController.ClientSetServerFlags, the HUD
    // label). Only the mode bits (0-5, 8, 10) are touched. Read, or set and read.
    serverModeFlags(value){const at=exports['?G_AGPFlags@@3KA'],copy=exports['?G_AGPFlags4@@3KA'];if(!at)return null;
     if(value!==undefined){const MODE=0x53f;put(at,(get(at)&~MODE|value&MODE)>>>0);if(copy)put(copy,(get(copy)&~MODE|value&MODE)>>>0);}return get(at)>>>0;},
    // Call an UnrealScript function of a live object through the original UObject::ProcessEvent, the way the engine
    // raises its own script events (server admin tools: GameInfo.Kick, AccessControl.AdminLogin...). Only between
    // ticks, never from the log callback. args by parameter name: Int/Float/Byte/Bool/Str values or object addresses.
    // The parameter block is the function's PropertiesSize (UStruct +0x50); parameters are its children with CPF_Parm.
    callFunction(address,functionName,args={}){const safe=p=>{try{return p?objectName(p):null;}catch{return null;}};const PE=exports['?ProcessEvent@UObject@@UAEXPAVUFunction@@PAX1@Z'];
     if(!PE||!address)return {ok:false,error:'no ProcessEvent or object'};let fn=0;
     for(let c=get(address+0x28),depth=0;c&&!fn&&depth<16;c=get(c+0x38),depth++){const seen=new Set();for(let p=get(c+0x4c);p&&!seen.has(p)&&seen.size<3000;p=get(p+0x3c)){seen.add(p);if(safe(p)===functionName&&safe(get(p+0x28))==='Function'){fn=p;break;}}}
     if(!fn)return {ok:false,error:'no function '+functionName};const size=get(fn+0x50);if(!(size>=0&&size<4096))return {ok:false,error:'bad parameter size'};
     const parms=allocate(Math.max(16,size));for(let i=0;i<Math.max(16,size);i+=4)put(parms+i,0);const params=[],strings=[];
     for(let p=get(fn+0x4c),n=0;p&&n<64;p=get(p+0x3c),n++){if(!(get(p+0x4c)&0x80))continue;const name=safe(p),kind=safe(get(p+0x28)),at=parms+get(p+0x58);params.push({name,kind,at});
      const argKey=Object.keys(args).find(k=>k.toLowerCase()===name.toLowerCase());
      if(argKey===undefined)continue;const v=args[argKey];
      if(kind==='IntProperty'||kind==='ObjectProperty'||kind==='ClassProperty')put(at,Number(v)|0);else if(kind==='FloatProperty')view.setFloat32(at,Number(v),true);
      else if(kind==='ByteProperty')view.setUint8(at,Number(v)&255);else if(kind==='BoolProperty')put(at,v?1:0);
      else if(kind==='StructProperty'&&v&&typeof v==='object'&&('X' in v||'Pitch' in v)){if('Pitch' in v){put(at,v.Pitch|0);put(at+4,v.Yaw|0);put(at+8,v.Roll|0);}else{view.setFloat32(at,Number(v.X)||0,true);view.setFloat32(at+4,Number(v.Y)||0,true);view.setFloat32(at+8,Number(v.Z)||0,true);}}
      else if(kind==='StrProperty'){const s=String(v).slice(0,1000);const d=allocate((s.length+1)*2);writeWide(d,s);put(at,d);put(at+4,s.length+1);put(at+8,s.length+1);strings.push(d);}
      else return {ok:false,error:'unsupported parameter '+name+' '+kind};}
     try{e.method(PE,address,3,fn,parms,0,0);const out={};
      for(const {name,kind,at} of params){if(kind==='IntProperty'||kind==='ObjectProperty')out[name]=get(at)|0;else if(kind==='BoolProperty')out[name]=!!(get(at)&1);else if(kind==='FloatProperty')out[name]=view.getFloat32(at,true);
       else if(kind==='ByteProperty')out[name]=view.getUint8(at);else if(kind==='StrProperty'){const d=get(at),len=get(at+4);out[name]=d&&len>0&&len<4096?wide(d):'';}}
      return {ok:true,out};}
     catch(err){return {ok:false,error:err.message.slice(0,300)};}
     finally{try{guestMemory.free(parms);}catch{}}},
    // Properties of one live object by name (Int/Float/Byte/Bool/Str/Object), searched through its class chain;
    // UBoolProperty keeps its BitMask at +0x7c (AA 2.8.5 layout).
    readProperties(address,names){const safe=p=>{try{return p?objectName(p):null;}catch{return null;}};const out={};const want=new Set(names);
     for(let c=get(address+0x28),depth=0;c&&want.size&&depth<16;c=get(c+0x38),depth++){const seen=new Set();
      for(let p=get(c+0x4c);p&&!seen.has(p)&&seen.size<3000;p=get(p+0x3c)){seen.add(p);const n=safe(p);if(!want.has(n))continue;want.delete(n);const kind=safe(get(p+0x28)),at=address+get(p+0x58);
       if(kind==='IntProperty')out[n]=view.getInt32(at,true);else if(kind==='FloatProperty')out[n]=view.getFloat32(at,true);else if(kind==='ByteProperty')out[n]=view.getUint8(at);
       else if(kind==='BoolProperty')out[n]=!!(get(at)&get(p+0x7c));else if(kind==='ObjectProperty')out[n]=get(at)>>>0;
       else if(kind==='StructProperty'&&get(p+0x48)===12)out[n]={X:view.getFloat32(at,true),Y:view.getFloat32(at+4,true),Z:view.getFloat32(at+8,true),i:[get(at)|0,get(at+4)|0,get(at+8)|0]};
       else if(kind==='StrProperty'){const d=get(at),len=get(at+4);out[n]=d&&len>0&&len<4096?wide(d):'';}}}
     return out;},
    // Write one Bool/Int/Byte/Float property of a live object (e.g. PlayerReplicationInfo.bAdmin, the flag the original
    // admin commands check); replicated properties reach the clients on the next net update.
    writeProperty(address,name,value){const safe=p=>{try{return p?objectName(p):null;}catch{return null;}};
     for(let c=get(address+0x28),depth=0;c&&depth<16;c=get(c+0x38),depth++){const seen=new Set();
      for(let p=get(c+0x4c);p&&!seen.has(p)&&seen.size<3000;p=get(p+0x3c)){seen.add(p);if(safe(p)!==name)continue;const kind=safe(get(p+0x28)),at=address+get(p+0x58);
       if(kind==='BoolProperty'){const m=get(p+0x7c)>>>0;put(at,value?(get(at)|m):(get(at)&~m));}else if(kind==='IntProperty'&&Array.isArray(value)){const dim=Math.max(1,get(p+0x44)|0);for(let k=0;k<dim;k++)view.setInt32(at+4*k,Number(value[k])|0,true);}
       else if(kind==='IntProperty')view.setInt32(at,Number(value)|0,true);
       else if(kind==='ByteProperty'&&Array.isArray(value)){const dim=Math.max(1,get(p+0x44)|0);for(let k=0;k<Math.min(dim,value.length);k++)view.setUint8(at+k,Number(value[k])&255);}
       else if(kind==='ByteProperty')view.setUint8(at,Number(value)&255);else if(kind==='FloatProperty')view.setFloat32(at,Number(value),true);
       else if(kind==='ObjectProperty')put(at,Number(value)>>>0);
       else if(kind==='StructProperty'&&value&&typeof value==='object'&&'X' in value){view.setFloat32(at,Number(value.X)||0,true);view.setFloat32(at+4,Number(value.Y)||0,true);view.setFloat32(at+8,Number(value.Z)||0,true);}
       else return {ok:false,error:name+' is '+kind};
       return {ok:true};}}
     return {ok:false,error:'no property '+name};},
    // Server admin flags of a PlayerReplicationInfo. The native APlayerReplicationInfo::Tick (Engine.dll 0x103f76d0)
    // kicks a player ("Connection lost...") whose bAdmin (+0x5ac bit 0) or bPlayerAdmin (+0x728 bit 0) differ from a
    // private copy in the byte at +0x700 (bits 0 and 1), set by the original admin login; all three are written here.
    setAdminFlags(pri,admin,playerAdmin=admin){if(!pri)return {ok:false,error:'no PRI'};const a=this.writeProperty(pri,'bAdmin',!!admin),b=this.writeProperty(pri,'bPlayerAdmin',!!playerAdmin);
     if(!a.ok||!b.ok)return a.ok?b:a;const at=pri+0x700;view.setUint8(at,(view.getUint8(at)&~3)|(admin?1:0)|(playerAdmin?2:0));return {ok:true};},
    // DirectInput devices (keyboard/mouse): focus, acquisition and queued events, for input diagnostics.
    input:()=>({focused:inputSource.focused,generation:inputSource.generation,surfaces:[...inputSource.surfaces],viewport:viewport(),
     devices:di?[...di.objects.values()].filter(o=>o.kind!=='root').map(o=>({kind:o.kind,acquired:o.acquired,generation:o.generation,cooperative:o.cooperative,queued:o.queue.length,overflow:o.overflow,bufferSize:o.bufferSize})):[]}),
    // Guest sockets and their last operations (bind/connect/sendto...), for multiplayer diagnostics.
    sockets:()=>({flags:{GIsServer:get(exports['?GIsServer@@3HA']),GIsClient:get(exports['?GIsClient@@3HA']),GIsEditor:get(exports['?GIsEditor@@3HA'])},sockets:winsock?[...winsock.sockets.values()].map(o=>({handle:o.handle,type:o.type,local:o.local&&o.local.address.join('.')+':'+o.local.port,remote:o.remote&&o.remote.address?.join('.')+':'+o.remote.port,nonBlocking:o.nonBlocking})):[],events:winsock?winsock.events.filter(x=>x.operation!=='sendto'&&x.operation!=='recvfrom').slice(-30):[],udp:options.network?.udpStats?.()}),
    // Declared properties of a loaded class (name, property class) from the original object table, e.g. to find where
    // the player profile keeps training and tour progress.
    properties(className,pattern){const filter=pattern?new RegExp(pattern,'i'):null;const objects=get(0x121ce98),count=get(0x121ce9c);const safe=p=>{try{return p?objectName(p):null;}catch{return null;}};const out=[];
     for(let i=0;i<count;i++){const o=get(objects+i*4);if(!o||safe(o)!==className||safe(get(o+0x28))!=='Class')continue;const seen=new Set();
      for(let p=get(o+0x4c);p&&!seen.has(p)&&seen.size<1500;p=get(p+0x3c)){seen.add(p);const n=safe(p);if(filter&&!filter.test(n))continue;out.push(n+':'+safe(get(p+0x28))+(filter?' '+Array.from({length:8},(_,k)=>(get(p+0x40+k*4)>>>0).toString(16)).join(' '):''));}break;}
     return out;},
    // Live objects of a class (or a subclass) with some of their properties read from memory, and an IntProperty
    // write by address. GETALL prints the same name for every instance (e.g. two 'Urban_Assault.PlayerReplicationInfo'),
    // so per-object work goes by address. Layout: UObject Outer +0x1c, Class +0x28; UStruct SuperField +0x38,
    // Children +0x4c; UField Next +0x3c; UProperty Offset +0x58; FString = TArray<TCHAR> (data, num). Replicated
    // properties written here reach the clients on the next net update like any script change.
    // Live objects of a class (and its subclasses) with a few property values (Int/Str/Byte/Float/Bool; ask for 'bDeleteMe'
     // to tell destroyed actors apart: they stay in the table until the next garbage collection). One call walks the whole object table, so
    // the slow parts are cached across calls (5 Nov 2026: 16 ms a call held the deathmatch server ~115 ms every second):
    // names per name index, checked against the name table entry; class layouts per class, checked against the class's
    // name index (a class freed on a map change and its address reused is worked out again).
    liveObjects(className,propertyNames=[]){const objects=get(0x121ce98),count=get(0x121ce9c);
     const nameOf=p=>{if(!p)return null;try{const id=get(p+0x24);if(id>=get(0x1218e00))return null;const e=get(get(0x1218dfc)+id*4);const c=liveNames.get(id);if(c&&c[0]===e)return c[1];
      const n=wide(e+12);liveNames.set(id,[e,n]);return n;}catch{return null;}};
     const key=className+' '+propertyNames.join(' ');let layouts=liveLayouts.get(key);if(!layouts){layouts=new Map();liveLayouts.set(key,layouts);}
     const layout=cls=>{const nid=get(cls+0x24),hit=layouts.get(cls);if(hit&&hit.nid===nid)return hit.props;let isA=false;const props={};
      for(let c=cls,depth=0;c&&depth<16;c=get(c+0x38),depth++){if(nameOf(c)===className)isA=true;const seen=new Set();
       for(let p=get(c+0x4c);p&&!seen.has(p)&&seen.size<1500;p=get(p+0x3c)){seen.add(p);const n=nameOf(p);if(propertyNames.includes(n)&&!props[n])props[n]={kind:nameOf(get(p+0x28)),offset:get(p+0x58),mask:get(p+0x7c)};}}
      const r=isA?props:null;layouts.set(cls,{nid,props:r});return r;};
     const out=[];for(let i=0;i<count;i++){const o=get(objects+i*4);if(!o)continue;const cls=get(o+0x28);if(!cls)continue;const props=layout(cls);if(!props)continue;
      let top=o;for(let k=0;k<8&&get(top+0x1c);k++)top=get(top+0x1c);const values={};
      for(const [n,{kind,offset,mask}] of Object.entries(props)){const at=o+offset;
       if(kind==='IntProperty')values[n]=view.getInt32(at,true);else if(kind==='BoolProperty')values[n]=!!(get(at)&mask);else if(kind==='StrProperty'){const d=get(at),len=get(at+4);values[n]=d&&len>0&&len<4096?wide(d):'';}
       else if(kind==='ByteProperty')values[n]=view.getUint8(at);else if(kind==='FloatProperty')values[n]=view.getFloat32(at,true);else if(kind==='ObjectProperty')values[n]=get(at)>>>0;}
      out.push({address:o,path:nameOf(top)+'.'+nameOf(o),values});}
     return out;},
    setIntProperty(address,propertyName,value){const safe=p=>{try{return p?objectName(p):null;}catch{return null;}};
     for(let c=get(address+0x28),depth=0;c&&depth<16;c=get(c+0x38),depth++){const seen=new Set();
      for(let p=get(c+0x4c);p&&!seen.has(p)&&seen.size<1500;p=get(p+0x3c)){seen.add(p);if(safe(p)!==propertyName)continue;const kind=safe(get(p+0x28));
       if(kind!=='IntProperty')return {ok:false,error:propertyName+' is '+kind};const at=address+get(p+0x58),old=view.getInt32(at,true);view.setInt32(at,value|0,true);return {ok:true,old,value:value|0};}}
     return {ok:false,error:'no property '+propertyName};},
    // Int/Byte/Bool/Float/Object/Str properties of one live object by name (class chain; UBoolProperty BitMask +0x7c),
    // plus its script state (FStateFrame at UObject +0x0C, StateNode +0x1C).
    readObject(address,names){const safe=p=>{try{return p?objectName(p):null;}catch{return null;}};const out={};const want=new Set(names);
     for(let c=get(address+0x28),depth=0;c&&want.size&&depth<16;c=get(c+0x38),depth++){const seen=new Set();
      for(let p=get(c+0x4c);p&&!seen.has(p)&&seen.size<3000;p=get(p+0x3c)){seen.add(p);const n=safe(p);if(!want.has(n))continue;want.delete(n);const kind=safe(get(p+0x28)),at=address+get(p+0x58);
       if(kind==='IntProperty')out[n]=view.getInt32(at,true);else if(kind==='ByteProperty')out[n]=view.getUint8(at);else if(kind==='FloatProperty')out[n]=view.getFloat32(at,true);
       else if(kind==='BoolProperty')out[n]=!!(get(at)&get(p+0x7c));else if(kind==='ObjectProperty')out[n]=get(at)>>>0;
       else if(kind==='StructProperty'&&get(p+0x48)===12)out[n]={X:view.getFloat32(at,true),Y:view.getFloat32(at+4,true),Z:view.getFloat32(at+8,true),i:[get(at)|0,get(at+4)|0,get(at+8)|0]};
       else if(kind==='StrProperty'){const d=get(at),len=get(at+4);out[n]=d&&len>0&&len<4096?wide(d):'';}}}
     const frame=get(address+0x0c);out.$state=frame?safe(get(frame+0x1c)):null;out.$class=safe(get(address+0x28));return out;},
    // Game-file pages used so far ('path#index', 1 MB pages) and cache counters: material for per-map preload lists.
    pages:()=>pageCache?{used:pageCache.used(),stats:pageCache.stats()}:null,
    logs:()=>logs,state:()=>({ticks:live.ticks,errors:live.errors.slice(-5),activePage:null})
   }};
  }
  for(let i=0;i<mainLoop.ticksRequested;i++){
   try{const startedMs=executionBudgetNow();(pumpedMessages+=ui.session.pump(),e.method(tickAddress,gameEngineResult,1,deltaBits,0,0,0));mainLoop.ticksCompleted++;(mainLoop.tickCpuMs??=[]).push(Math.round(executionBudgetNow()-startedMs));}
   catch(err){if(err.message.includes('memory access')||err.message.includes('call stack'))console.error('TRAP',err.stack,JSON.stringify({recentEntries:recentEntries.snapshot().map(a=>'0x'+a.toString(16)),files:fileEvents.slice(-8),eax:e.cpu_eax?.(),ecx:e.cpu_ecx?.(),esp:e.cpu_esp?.(),ebp:e.cpu_ebp?.()}));mainLoop.stop=err.message+(err.target!==undefined?' at 0x'+err.target.toString(16):'');break;}
  }
  if(mainLoop.stop)throw new Error('Engine tick boundary: '+mainLoop.stop+' ticksCompleted='+mainLoop.ticksCompleted+diagnostics());
  // Console queries through the original UGameEngine::Exec with a host FOutputDevice (vtable slot 0 = Serialize, thiscall).
  const execAddress=engineExports[options.execEntry??(globalThis.process?.env?.AA_EXEC_ENTRY||'?Exec@UEngine@@UAEHPBGAAVFOutputDevice@@@Z')];
  if(mainLoop.ticksCompleted>0&&execAddress){
   const lines=[];const serializeAddress=token;targets.set(token,{dll:'browser-host',symbol:'FOutputDevice.Serialize',call:a=>{lines.push(wide(a(0)));return {value:0,bytes:8};}});token+=8;
   const outputVtable=allocate(16),outputObject=allocate(16);put(outputVtable,serializeAddress);put(outputObject,outputVtable);
   const commands=options.execCommands??(globalThis.process?.env?.AA_EXEC?globalThis.process.env.AA_EXEC.split(';'):['GETALL PlayerController Pawn','GETALL Pawn Location','GETALL Pawn Physics','GETALL GameInfo GameName']);
   const strict=options.execStrict??globalThis.process?.env?.AA_EXEC_STRICT;
   const query=command=>{const text=allocate((command.length+1)*2);writeWide(text,command);lines.length=0;
    try{const result=e.method(execAddress,gameEngineResult,2,text,outputObject,0,0);const record={command,result,lines:lines.slice(0,600)};execReport.push(record);return record;}
    catch(err){const where=err.target!==undefined?' at 0x'+err.target.toString(16):'';const record={command,error:err.message.slice(0,200)+where};execReport.push(record);if(strict)throw new Error('Engine tick boundary: exec '+command+': '+err.message+where+' ticksCompleted='+mainLoop.ticksCompleted+diagnostics());return record;}};
   for(const command of commands){if(query(command).error)break;}
   // Script state of selected actors, read from the original object table: UObject+0x0C is the FStateFrame, whose Node (+4) and StateNode (+0x18) are UState objects.
   const stateNames=(options.stateObjects??(globalThis.process?.env?.AA_STATES||'StudentController,AGP_Character,AGP_GameSinglePlayer,AGP_HUD')).split(',').filter(Boolean);
   const safeName=ptr=>{try{return ptr?objectName(ptr):null;}catch{return '?0x'+ptr.toString(16);}};
   const objects=get(0x121ce98),count=get(0x121ce9c);
   for(let i=0;i<count&&stateReport.length<40;i++){const o=get(objects+i*4);if(!o)continue;const name=safeName(o);if(!stateNames.includes(name))continue;const frame=get(o+0x0c);
    stateReport.push({object:name,outer:safeName(get(o+0x18)),className:safeName(get(o+0x28)),address:'0x'+o.toString(16),stateFrame:frame?'0x'+frame.toString(16):null,node:frame?safeName(get(frame+4)):null,stateNode:frame?safeName(get(frame+0x18)):null,word6b8:'0x'+(get(o+0x6b8)>>>0).toString(16)});}
   // Property layout probe: AA_PROPS=Class1,Class2 lists each declared property with raw words, so offsets and bool masks can be matched to native field reads.
   const propClasses=(globalThis.process?.env?.AA_PROPS||'').split(',').filter(Boolean);
   for(let i=0;i<count&&propClasses.length;i++){const o=get(objects+i*4);if(!o||!propClasses.includes(safeName(o))||safeName(get(o+0x28))!=='Class')continue;const props=[];const seen=new Set();
    for(let p=get(o+0x4c);p&&!seen.has(p)&&seen.size<400;p=get(p+0x3c)){seen.add(p);props.push({name:safeName(p),cls:safeName(get(p+0x28)),words:Array.from({length:12},(_,k)=>(get(p+0x40+k*4)>>>0).toString(16)).join(' ')});}
    stateReport.push({propertyLayout:safeName(o),props});}
   // Movement experiment: hold W through original ticks and read the player pawn location through the original GETALL before and after.
   const moveTicks=options.moveTicks??(Number(globalThis.process?.env?.AA_MOVE_TICKS)||0);
   if(moveTicks){
    const locate=()=>{const r=query('GETALL Pawn Location');const line=(r.lines||[]).find(l=>/\.AGP_Character\.Location/.test(l)&&!/^\d+\) Class /.test(l));const m=line&&line.match(/X=([-\d.]+),Y=([-\d.]+),Z=([-\d.]+)/);return m?{x:+m[1],y:+m[2],z:+m[3],line}:null;};
    // UE2 WinDrv reads the keyboard from WM_KEYDOWN/WM_KEYUP on the viewport window (DirectInput only serves the mouse), so the key goes through the window message queue.
    const viewportHandle=[...ui.objects.entries()].filter(([,w])=>/Viewport/i.test(w.className||'')||/Viewport/i.test(w.title||'')).map(([h])=>h).pop()??[...inputSource.surfaces].pop();
    const keyMessage=(down,vk,scan)=>ui.session.queue.push({handle:viewportHandle,message:down?0x100:0x101,wparam:vk,lparam:(1|(scan<<16)|(down?0:(1<<30)|(1<<31)))>>>0,time:0,x:0,y:0});
    // Warm-up: AGP_GameSinglePlayer delays the round start (iDelayedRoundStartTimeSeconds=10) and the controller stays bFrozen until then.
    const warmupTicks=options.warmupTicks??(Number(globalThis.process?.env?.AA_WARMUP_TICKS)||0);const tickErrors=[];const frozenBefore=query('GETALL PlayerController bFrozen').lines?.filter(l=>!/^\d+\) Class /.test(l));
    for(let i=0;i<warmupTicks;i++){try{(pumpedMessages+=ui.session.pump(),e.method(tickAddress,gameEngineResult,1,deltaBits,0,0,0));mainLoop.ticksCompleted++;}catch(err){const where=err.target!==undefined?' at 0x'+err.target.toString(16):'';tickErrors.push('warmup '+i+': '+err.message.slice(0,200)+where);if(strict)throw new Error('Engine tick boundary: warmup tick '+i+': '+err.message+where+' ticksCompleted='+mainLoop.ticksCompleted+diagnostics());break;}}
    // Optional start sequence (AA_PRESS=fire,space,enter,escape,...): each press is held for 10 ticks with 20 idle ticks after it.
    const presses=(options.press??globalThis.process?.env?.AA_PRESS??'').split(',').map(x=>x.trim()).filter(Boolean);const pressLog=[];
    const vkeys={space:[0x20,0x39],enter:[0x0d,0x1c],escape:[0x1b,0x01],f:[0x46,0x21],e:[0x45,0x12],tab:[0x09,0x0f]};
    const runTicks=(n,label)=>{for(let i=0;i<n;i++){try{(pumpedMessages+=ui.session.pump(),e.method(tickAddress,gameEngineResult,1,deltaBits,0,0,0));mainLoop.ticksCompleted++;}catch(err){const where=err.target!==undefined?' at 0x'+err.target.toString(16):'';tickErrors.push(label+' '+i+': '+err.message.slice(0,200)+where);if(strict)throw new Error('Engine tick boundary: '+label+' tick '+i+': '+err.message+where+' ticksCompleted='+mainLoop.ticksCompleted+diagnostics());return false;}}return true;};
    inputSource.focus?.(true);
    for(const name of presses){
     if(name==='fire'||name==='altfire'){const b=name==='fire'?1:2;inputSource.button(b,true);runTicks(10,name);inputSource.button(b,false);}
     else if(vkeys[name]){const [vk,scan]=vkeys[name];const code={space:'Space',enter:'Enter',escape:'Escape',f:'KeyF',e:'KeyE',tab:'Tab'}[name];inputSource.key(code,true);keyMessage(true,vk,scan);runTicks(10,name);inputSource.key(code,false);keyMessage(false,vk,scan);}
     else {pressLog.push('unknown press '+name);continue;}
     runTicks(20,name+' idle');pressLog.push({name,frozen:query('GETALL PlayerController bFrozen').lines?.filter(l=>!/^\d+\) Class /.test(l)),unlocked:query('GETALL LevelInfo bSinglePlayerStartUnlocked').lines?.filter(l=>!/^\d+\) Class /.test(l))});
    }
    const before=locate();const accepted=inputSource.key('KeyW',true);keyMessage(true,0x57,0x11);
    const midQueries=(options.moveQuery??globalThis.process?.env?.AA_MOVE_QUERY??'GETALL StudentController aBaseY;GETALL StudentController aForward;GETALL StudentController bPressedJump;GETALL AGP_Character Acceleration;GETALL AGP_Character Velocity').split(';').filter(Boolean);const midReport=[];
    for(let i=0;i<moveTicks;i++){if(i===moveTicks>>1){for(const q of midQueries){const r=query(q);midReport.push({q,lines:(r.lines||[]).filter(l=>!/^\d+\) Class /.test(l)).slice(0,4),error:r.error});}}try{(pumpedMessages+=ui.session.pump(),e.method(tickAddress,gameEngineResult,1,deltaBits,0,0,0));mainLoop.ticksCompleted++;}catch(err){if(/memory access|call stack/.test(err.message))console.error('TRAP',err.stack,JSON.stringify({recentEntries:recentEntries.snapshot().slice(-40).map(a=>'0x'+a.toString(16)),eax:e.cpu_eax(),ecx:e.cpu_ecx(),esp:e.cpu_esp(),esi:e.cpu_esi?.(),ebx:e.cpu_ebx?.(),edi:e.cpu_edi?.(),ebp:e.cpu_ebp?.(),edx:e.cpu_edx?.(),pctypeVar:'0x'+ctype._pctype.toString(16),pctypeTable:'0x'+get(ctype._pctype).toString(16),recentCalls:recentCallsNow().slice(-12)}));const where=err.target!==undefined?' at 0x'+err.target.toString(16):'';tickErrors.push(err.message.slice(0,200)+where);if(strict)throw new Error('Engine tick boundary: movement tick '+i+': '+err.message+where+' ticksCompleted='+mainLoop.ticksCompleted+diagnostics());break;}}
    inputSource.key('KeyW',false);keyMessage(false,0x57,0x11);const after=locate();const velocity=query('GETALL Pawn Velocity').lines?.find(l=>/\.AGP_Character\.Velocity/.test(l));const frozen=query('GETALL PlayerController bFrozen').lines?.filter(l=>!/^\d+\) Class /.test(l));const waiting=query('GETALL GameInfo bWaitingToStartMatch').lines?.filter(l=>!/^\d+\) Class /.test(l));
    movementReport={warmupTicks,pumpedMessages,windowMessages:ui.session&&ui.events?ui.events.filter(x=>x.operation==='window-message').reduce((acc,x)=>{const k='0x'+(x.message>>>0).toString(16);acc[k]=(acc[k]||0)+1;return acc;},{}):null,peekStats:ui.session.peekStats,keyTrace:ui.events?ui.events.filter(x=>x.operation==='peek-key'||x.operation==='dispatch-key').slice(0,20):null,viewportHandle,directInputCalls:di.events.reduce((acc,x)=>{const k=(x.operation||x.method||x.slot||'?')+'';acc[k]=(acc[k]||0)+1;return acc;},{}),midReport,presses:pressLog,ticks:moveTicks,keyAccepted:accepted,viewportHandle,frozenBefore,velocity,frozen,waiting,before,after,delta:before&&after?{x:after.x-before.x,y:after.y-before.y,z:after.z-before.z}:null,tickErrors,scope:'DirectInput W held through original Tick calls; player pawn location read through original GETALL; no rendering claim'};
   }
  }
 }
 if(!engineInitReturned||baseEngineInitReturns!==1||get(cacheAddress)!==1||cacheBytes!==67108864)throw new Error('Engine init boundary: '+engineInitStop+' baseReturns='+baseEngineInitReturns+' cacheBytes='+cacheBytes+' contextSaveCount='+contextSaveEvents.length+' garbageCollectionReturns='+garbageCollectionReturns+' loadMapReturns='+JSON.stringify(loadMapReturns)+' karmaProgress='+JSON.stringify({returns:karmaLoaderReturns,readBytes:fileEvents.filter(x=>x.file==='KarmaData/AAKarmaCharacters.ka'&&x.operation==='fread').reduce((n,x)=>n+x.bytes,0),numbers:decimalConversions.length,integers:integerConversions.length})+' adapterInfoEvents='+JSON.stringify(adapterInfoEvents)+' failedModuleLoads='+JSON.stringify(moduleEvents.filter(x=>x.operation==='load-failed'))+' resolverEvents='+JSON.stringify(resolverEvents)+' threadEvents='+JSON.stringify(threadEvents)+' networkStartupEvents='+JSON.stringify(networkStartupEvents)+' uiEvents='+JSON.stringify(ui.events.slice(-40))+' registryEvents='+JSON.stringify(registry.events.slice(-20))+' inputEvents='+JSON.stringify(di.events.slice(-16))+' d3dEvents='+JSON.stringify(d3d?.events)+' deviceEvents='+JSON.stringify([...(d3d?.devices?.values()||[])].flatMap(x=>x.events.slice(-40)))+' recentCalls='+JSON.stringify(recentCallsNow())+' recentLogs='+JSON.stringify(logs.slice(-8)));
 const windowsClient=get(gameEngineResult+0x40),windowsClientClass=get(windowsClient+0x28),windowsClientIndex=get(windowsClient+4);
 if(!windowsClient||objectName(windowsClientClass)!=='WindowsClient'||get(get(0x121ce98)+windowsClientIndex*4)!==windowsClient||get(windowsClient+0x38)!==gameEngineResult)throw new Error('WindowsClient identity/registry/engine link mismatch');
 if(windowsClientInitReturns!==1)throw new Error('WindowsClient Init did not return exactly once');
 if(!['Window','WinDrv','D3D9Drv'].every(name=>platformModules.find(m=>m.name===name)?.attached)||clientInitReturns!==1||searches.handles.size!==0)throw new Error('Platform initialization verification failed');
 const windowsClasses=completedClasses.filter(p=>['WindowsClient','WindowsViewport'].includes(objectName(p))).map(objectName);
 if(new Set(windowsClasses).size!==2)throw new Error('Windows classes not registered');
 const platformReport={windowBootstrapCalled:true,scope:'Window attaches before appInit; original InitWindowing runs after appInit and before GameEngine construction/Init. Window resources and class metadata exist in a session-local adapter; no native widgets or input dispatch implemented.',status:'PARTIAL',verificationStatus:'PASS',dllAttach:platformAttachReports,windowsClasses,client:{class:objectName(windowsClientClass),instance:windowsClient,index:windowsClientIndex,objectRegistryMatch:true,engineLinkMatch:true,constructorReturned:true,baseUClientInitReturned:true,windowsClientInitEntered:true,windowsClientInitReturned:true,windowsClientInitReturnCount:windowsClientInitReturns},atomEvents,windowRequests,directorySearches:fileEvents.filter(x=>x.operation==='find').map(({pattern,matches,error})=>({pattern,matches,error})),searchHandlesClosed:true,windowCreated:false,rendererStarted:false,boundary:engineInitStop};

 const engineInitReport={status:'PARTIAL',prefixVerification:'PASS',originalUGameEngineInitEntered:true,originalUGameEngineInitReturned:engineInitReturned,baseUEngineInitReturned:true,baseInitReturns:baseEngineInitReturns,cache:{initialized:true,bytes:cacheBytes,bufferAddress:cacheBuffer,guestHeapStart:0x4000000,guestHeapLimit:0x10000000},originalFunctionCalls:Object.fromEntries(Object.entries(initFunctionCounts).map(([a,n])=>['0x'+Number(a).toString(16),n])),boundary:engineInitStop,nextModule:mainLoop.ticksCompleted>0?'Browser pixels of the recorded draws, original input, every map':'Direct3D9 interface and browser GPU backend',viewportCreated:ui.objects.size>0,renderDeviceCreated:(d3d?.devices?.size||0)>0,rendererStarted:[...(d3d?.devices?.values()||[])].some(x=>x.events.some(ev=>ev.method==='Present')),bridgeMapLoaded:loadMapReturns.some(x=>x.outerName==='Bridge'),ticksCompleted:mainLoop.ticksCompleted,fpsMeasured:false,cacheSearches:fileEvents.filter(x=>x.operation==='find'),playlistBytesRead:fileEvents.filter(x=>x.operation==='read'&&x.file==='System/UPlaylists.ini').reduce((n,x)=>n+x.bytes,0),warningCounts:{NotInDll:logs.filter(x=>x==='NotInDll').length},scope:'Original UGameEngine::Init loads Window and WinDrv, creates WindowsClient, executes UClient::Init and creates DirectInput8W, completes WindowsClient Init and constructs D3D9RenderDevice and stops at the recorded graphics-adapter boundary. No missing module or graphical operation is simulated as successful. Interrupted call is not resumed; each test uses a fresh instance.'};
 gameEngineReport.engineInitCalled=true;gameEngineReport.scope='Original GameEngine construction verified before original Init attempt; see engineInitReport for partial initialization.';
 objectReport.nextBoundary=configurationReport.nextBoundary='Implement Direct3D9 interface with a real browser graphics backend';
 nameReport.logs=logs.slice(0,100).map(x=>x.slice(0,500));nameReport.logCount=logs.length;
 const renderer=get(gameEngineResult+0x48),rendererClass=get(renderer+0x28),rendererIndex=get(renderer+4);
 if(!renderer||rendererClass!==0x100e54b0||objectName(rendererClass)!=='D3D9RenderDevice'||get(get(0x121ce98)+rendererIndex*4)!==renderer||!completedClasses.includes(rendererClass)||initFunctionCounts[0x100112b0]!==1||d3dFactoryCalls!==1)regressionNotes.push('Renderer construction or boundary verification failed');
  const displayQueries=ui.events.filter(x=>['GetDesktopWindow','GetDC','GetDeviceCaps'].includes(x.operation));
 const pixelQuery=displayQueries.filter(x=>x.operation==='GetDeviceCaps');
 if(pixelQuery.length!==1||pixelQuery[0].value!==32||get(renderer+0x4748)!==32)regressionNotes.push('Original renderer did not consume display pixel format');
 if(options.graphicsBackend&&(!d3d.objects.has(get(renderer+0x474c))||get(renderer+0x471c)!==1||d3d.events.filter(x=>x.method==='GetAdapterIdentifier').length!==1))regressionNotes.push('D3D interface discovery mismatch');
 const capsEvents=d3d.events.filter(x=>x.method==='GetDeviceCaps');if(options.graphicsBackend&&(capsEvents.length!==1||capsEvents[0].result!==0||capsEvents[0].bytesWritten!==304||get(renderer+0x416c)!==1))regressionNotes.push('GetDeviceCaps regression');
 const formatEvents=d3d.events.filter(x=>x.method==='CheckDeviceFormat');
 if(options.graphicsBackend&&(JSON.stringify(formatEvents.map(x=>[x.request.checkFormat,x.request.usage,x.request.resourceType]))!==JSON.stringify([[827611204,0,3],[861165636,0,3],[894720068,0,3],[21,1,3],[23,1,3]])||formatEvents.some(x=>x.result!==0x8876086a)))regressionNotes.push('Original format-query sequence regression');
 if(options.graphicsBackend&&(!conversionEvents.length||conversionEvents.some(x=>x.value!==33||x.bytesWritten!==34||!x.terminated)))regressionNotes.push('Original path conversion regression: '+JSON.stringify(conversionEvents));
 const rendererReport={formatQueriesVerified:options.graphicsBackend?formatEvents.length:0,getDeviceCapsCompleted:options.graphicsBackend?true:false,adapterDiscovery:options.graphicsBackend?{backendSource:options.graphicsBackend.source,events:d3d.events,root:get(renderer+0x474c),adapterCount:get(renderer+0x471c),gpuDeviceCreated:false}:null,display:{queries:displayQueries,rendererPixelBits:get(renderer+0x4748),source:'Session-local virtual 32-bit pixel format, not detected monitor or GPU capability'},d3dRequests,status:'PARTIAL',verificationStatus:'PASS',module:'D3D9Drv',base:0x10000000,processAttach:platformAttachReports.find(x=>x.name==='D3D9Drv'),classRegistered:true,className:objectName(rendererClass),instance:renderer,objectIndex:rendererIndex,objectRegistryMatch:true,engineRenderDeviceLinkMatch:true,constructorReturned:true,originalInitEntered:true,originalInitReturned:false,direct3DCreate9Calls:d3dFactoryCalls,gpuDeviceCreated:false,drawingStarted:false,boundary:engineInitStop,scope:'Original module attaches through the nested WASM loader with linked Core/Engine imports. Render-device object constructed by original game code; Init consumes virtual display pixel format. With an explicit graphics backend it creates the bounded IDirect3D9 interface and queries adapter identity; GetDeviceCaps returns a conservative 304-byte capability structure; CheckDeviceFormat rejects five unimplemented texture/render-target formats with NOTAVAILABLE; original execution continues through FString/FArray accessors and array copying through bounded ASCII wcstombs conversion through original path assembly through full text-mode Karma reads and successful original loader return through LipSinc controller reads into LoadMap through native game-module initialization to the recorded package boundary after DBAuth dependency initialization. Without a backend it stops at Direct3DCreate9. No simulated GPU success.'};
 const clientConfigBytes=overlay.get('System/ArmyOps.ini');
 const clientConfigText=new TextDecoder(clientConfigBytes[0]===255&&clientConfigBytes[1]===254?'utf-16le':'windows-1252').decode(clientConfigBytes);
 const writableHandles=[...fileHandles.values()].filter(h=>h.writable);
 if(writableHandles.length||!clientConfigText.includes('[WinDrv.WindowsClient]')||!clientConfigText.includes('D3D9Drv.D3D9RenderDevice'))regressionNotes.push('Client config preservation failed');
 configurationReport.afterWindowsClientInit={bytes:clientConfigBytes.length,writeCalls:fileEvents.filter(x=>x.operation==='write').length,closedWritableHandles:true,windowsClientSectionPresent:true,renderDevicePreserved:true,persistence:'session memory only',attributesRequests:fileEvents.filter(x=>x.operation==='setAttributes')};
 const inputReport=checkInput(e,view,di,options.onInputSession);
 const hashes={};for(const m of [...modules,...platformModules]){const hash=await crypto.subtle.digest('SHA-256',new Uint8Array(e.memory.buffer,m.base,m.size));hashes[m.name]=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');}
 const karmaReads=fileEvents.filter(x=>x.operation==='fread'&&x.file==='KarmaData/AAKarmaCharacters.ka');
 const karmaReport={status:karmaLoaderReturns.length===1&&karmaLoaderReturns[0]===1?'LOADER_RETURNED_SUCCESS':'PARTIAL',opened:crtOpenRequests.some(x=>x.path.includes('AAKarmaCharacters')&&x.mode==='r'),readCalls:karmaReads.length,nonemptyReads:karmaReads.filter(x=>x.bytes>0).length,emptyReads:karmaReads.filter(x=>x.bytes===0).length,bytesRead:karmaReads.reduce((n,x)=>n+x.bytes,0),decimalConversions:decimalConversions.length,integerConversions:integerConversions.length,crtDataImports:crtDataImports.filter(x=>x.module==='Engine').length,openHandles:[...crtFiles.values()].filter(x=>x.file==='KarmaData/AAKarmaCharacters.ka').length,closeCalls:fileEvents.filter(x=>x.operation==='fclose'&&x.file==='KarmaData/AAKarmaCharacters.ka').length,loaderReturns:karmaLoaderReturns,parserCompleted:karmaLoaderReturns.length===1&&karmaLoaderReturns[0]===1,scope:'Original loader return values and text reads; no physics simulation or map rendering implied'};
 if(options.graphicsBackend&&(!karmaReport.opened||karmaReport.bytesRead!==229169||karmaReport.readCalls!==57||karmaReport.nonemptyReads!==56||karmaReport.emptyReads!==1||karmaReport.decimalConversions!==10592||karmaReport.integerConversions!==372||karmaReport.crtDataImports!==2||!karmaReport.parserCompleted||karmaReport.openHandles!==0||karmaReport.closeCalls!==1))regressionNotes.push('Karma loader completion regression: '+JSON.stringify(karmaReport));
 const lipFiles=[...extraFiles.keys()].filter(x=>x.startsWith('System/LipSincData/Controllers/')&&x.endsWith('.lad')).sort().map(file=>{const reads=fileEvents.filter(x=>x.operation==='read'&&x.file===file);return {file,sourceBytes:extraFilesGet(file).length,readCalls:reads.length,bytesRead:reads.reduce((n,x)=>n+x.bytes,0),closeCalls:fileEvents.filter(x=>x.operation==='close'&&x.file===file).length,openHandles:[...fileHandles.values()].filter(x=>x.file===file).length};});
 const gameModuleNames=new Set((await json('game-modules.json')).map(x=>x.name));
 const gameModulesReport=platformModules.filter(m=>gameModuleNames.has(m.name)).map(m=>{const nativeClasses=Object.entries(m.exports).filter(([name])=>name.startsWith('?PrivateStaticClass@')).map(([symbol,address])=>{const index=get(address+4),registered=index<get(0x121ce9c)&&get(get(0x121ce98)+index*4)===address;return {symbol,address,registered,name:registered?objectName(address):null};});return {name:m.name,base:m.base,preferredBase:m.preferredBase,size:m.size,relocations:m.relocations,translatedFunctions:m.functions.length,attached:m.attached,processAttach:platformAttachReports.find(x=>x.name===m.name)||null,nativeClasses,scope:'Original module initialization and class registry evidence; no gameplay or anti-cheat service compatibility claim'};});
 const expectedGameModules={AGP_AI:{initializers:4,classes:1},ALAudio:{initializers:2,classes:1},AGP_Vehicles:{initializers:52,classes:20},AGP_Armory:{initializers:4,classes:1},AGP_Script:{initializers:4,classes:1},AGP_Interface:{initializers:73,classes:31},AGP_Inventory:{initializers:4,classes:1},AGP_Gameplay:{initializers:4,classes:1},AGP:{initializers:179,classes:42},AGP_UI:{initializers:4,classes:1},IpDrv:{initializers:135,classes:15},libgmp:{initializers:1,classes:0},libdbauth:{initializers:1,classes:0},DBAuth:{initializers:148,classes:26},AGP_Effects:{initializers:4,classes:1},Gameplay:{initializers:3,classes:1},XInterface:{initializers:324,classes:57},Fire:{initializers:14,classes:7},Editor:{initializers:213,classes:40},AGP_Characters:{initializers:4,classes:1},AGP_Game:{initializers:4,classes:1}};
 if(options.graphicsBackend)for(const [name,expected] of Object.entries(expectedGameModules)){const m=gameModulesReport.find(x=>x.name===name);if(!m?.attached||m.processAttach.returnValue!==1||!m.processAttach.abiBalanced||m.processAttach.initializers!==expected.initializers||m.nativeClasses.length!==expected.classes||m.nativeClasses.filter(x=>x.registered).length!==(expected.registered??expected.classes))throw Error('Native game module regression: '+name+' '+JSON.stringify(m));}
 if(options.graphicsBackend){const order=['libgmp','libdbauth','DBAuth'].map(name=>platformAttachReports.findIndex(x=>x.name===name));if(!(order[0]>=0&&order[0]<order[1]&&order[1]<order[2])||crtDataImports.length!==6||localAtoms.entries.size!==2)regressionNotes.push('DBAuth dependency initialization regression');}
 const packageReadReport=['System/AGP_Gameplay.u','System/AGP.u','System/AGP_UI.u','System/IpDrv.u','Textures/T_AA2_UI.utx','Sounds/S_AA2_PlayerCommo.uax','System/DBAuth.u','Sounds/S_AAO_NPC.uax','Sounds/S_AAO_NPCCiv.uax','Sounds/S_AA2_AircraftRadio.uax','System/AGP_Effects.u','System/GamePlay.u','StaticMeshes/M_AAO_AttachmentsNPC.usx','Textures/T_AA2_Attachments.utx','Textures/T_AAO_Attachments.utx','System/XInterface.u','Textures/InterfaceContent.utx','System/Fire.u','Textures/T_AA2_Concrete.utx','Textures/T_AA2_Wood.utx','Textures/T_AAO_Misc.utx','Textures/T_AA2_Brick.utx','Textures/T_AA2_Fonts.utx','StaticMeshes/M_AA2_Equipment.usx','Textures/T_AA2_Fabric.utx','Textures/T_AA2_Lights.utx','Textures/T_AAO_SAI.utx','System/AGP_Characters.u','Animations/A_AA2_CharactersUS.ukx','Animations/A_AA2_AnimationsMil.ukx','Animations/A_BCT_Characters.ukx','Textures/T_AAO_MedicTraining.utx','Animations/A_AA2_AnimationsCiv.ukx','Sounds/S_AA2_Amb_Misc.uax','Animations/A_AA2_CharactersCiv.ukx','Animations/A_AA2_CharactersOpfor.ukx','System/AGP_Game.u','Sounds/S_AA2_Amb_Aircraft.uax','Animations/A_AA2_Objects.ukx','StaticMeshes/M_AA2_Lights.usx','Textures/T_AA2_Signs.utx','StaticMeshes/M_AA2_Vehicles.usx','Animations/A_AA2_Weapons3P.ukx','Animations/A_AA2_ModsUS.ukx','StaticMeshes/M_AA2_NPCDebugTools.usx','StaticMeshes/M_AAO_Vehicles.usx','Textures/T_AA2_Doors.utx','Textures/T_AAO_Equipment.utx','Textures/T_AA2_UAVS.utx','StaticMeshes/M_AA2_Attachments.usx','Textures/T_AA2_ES2.utx','StaticMeshes/M_AA2_ES2.usx','System/Editor.u','Sounds/S_AA2_Objective.uax','Sounds/S_AAO_Lvl_MedicField.uax','StaticMeshes/M_AAO_Attachments.usx','Sounds/S_AA2_ESSAudio.uax','Textures/T_AA2_Misc.utx','Sounds/S_AAO_Armory.uax','Textures/T_AA2_SpotterTools.utx','StaticMeshes/M_AA2_Character.usx','Sounds/S_AAO_Lvl_MedicTraining.uax','Textures/T_AAO_UI.utx','Sounds/S_AA2_Airborne.uax','StaticMeshes/M_AAO_Weapons.usx','Textures/T_AAO_Weapons.utx','Textures/T_AAO_Skins.utx','Textures/T_AAO_Vehicles.utx','Textures/T_AA2_FX.utx','StaticMeshes/M_AA2_FX.usx','Textures/T_AA2_Skins.utx','Textures/T_AA2_Equipment.utx','Textures/T_AA2_Metal.utx','Textures/T_AA2_Liquids.utx','Textures/T_AA2_Vehicles.utx','Textures/T_AA2_Foliage.utx','Textures/T_AAO_FX.utx','Textures/T_AA2_Windows.utx','Sounds/S_AA2_WeaponFX.uax','Sounds/S_AA2_Foley.uax','Sounds/S_AA2_Explosions.uax','StaticMeshes/M_AA2_Weapons.usx','Textures/T_AA2_Weapons.utx','Textures/T_AA2_Editor.utx','Sounds/S_AA2_SpotterCalls.uax','Sounds/S_AA2_WeaponsUS.uax','Textures/T_AAO_Characters.utx','Sounds/S_AA2_Human.uax','Textures/T_AA2_Characters.utx'].map(file=>({file,bytesRead:fileEvents.filter(x=>x.operation==='read'&&x.file===file).reduce((n,x)=>n+x.bytes,0),sourceBytes:extraFilesGet(file)?.length??0,scope:'Partial original package reads; not decoded/rendered assets'}));
 const entryReads=fileEvents.filter(x=>x.operation==='read'&&x.file==='Maps/Entry.aao');
 const entryReadRanges=entryReads.filter(x=>x.bytes>0).map(x=>[x.offset,x.offset+x.bytes]).sort((a,b)=>a[0]-b[0]);let entryUniqueBytes=0,entryRangeEnd=0;for(const [start,end] of entryReadRanges){entryUniqueBytes+=Math.max(0,end-Math.max(start,entryRangeEnd));entryRangeEnd=Math.max(entryRangeEnd,end);}
 const entryMapReport={uniqueBytesRead:entryUniqueBytes,readCalls:entryReads.length,bytesRead:entryReads.reduce((n,x)=>n+x.bytes,0),sourceBytes:extraFilesGet('Maps/Entry.aao')?.length??0,scope:'Original Entry file reads; original LoadMap completion is verified separately, no rendering'};
 const startupWork={loadMapEntries:initFunctionCounts[0x31552c0]||0,entryCalls:executionCount,entryLimit:options.entryLimit??50000000000,timeLimitMs:60000,budgetClock:options.executionBudgetClock||'wall-clock',scope:'Diagnostic call count, not CPU instructions or FPS'};
 const lipSincReport={status:'FILE_ACCESS_ONLY',stagedFiles:lipFiles.length,filesRead:lipFiles.filter(x=>x.readCalls>0).length,fullyReadAndClosed:lipFiles.filter(x=>x.bytesRead===x.sourceBytes&&x.closeCalls===1&&x.openHandles===0).length,bytesRead:lipFiles.reduce((n,x)=>n+x.bytesRead,0),files:lipFiles,scope:'Original file access evidence only; no speech playback or visible facial animation proven'};
 if(options.graphicsBackend&&(lipSincReport.stagedFiles!==47||lipSincReport.fullyReadAndClosed!==47||lipSincReport.bytesRead!==19439364||startupWork.loadMapEntries!==2||entryMapReport.readCalls!==124||entryMapReport.bytesRead!==417117))regressionNotes.push('LipSinc/Entry progress regression: '+JSON.stringify({lipSincReport,startupWork,entryMapReport}));
 if(options.graphicsBackend&&packageReadReport.some(x=>x.bytesRead<=0||x.sourceBytes<=0))regressionNotes.push('Expected original package read missing');
 const bridgeReads=fileEvents.filter(x=>x.operation==='read'&&x.file==='Maps/'+startupPackage+'.aao');const bridgeMapReadReport={map:startupMap,readCalls:bridgeReads.length,bytesRead:bridgeReads.reduce((n,x)=>n+x.bytes,0),sourceBytes:extraFilesGet('Maps/'+startupPackage+'.aao')?.length??0,scope:'Original Bridge package reading started; not complete deserialization, rendering or gameplay'};
 if(options.graphicsBackend&&(loadMapReturns.length!==(startupMap?2:1)||loadMapReturns.some((level,index)=>level.className!=='Level'||level.outerName!==(startupMap?['Entry',startupPackage]:['Entry'])[index]||!level.registryMatch)||bridgeMapReadReport.bytesRead<=0))regressionNotes.push('Map transition regression: '+JSON.stringify({loadMapReturns,bridgeMapReadReport}));
 const deviceEventsAll=[...(d3d?.devices?.values()||[])].flatMap(x=>x.events);
 const deviceSummary={devices:d3d?.devices?.size||0,events:deviceEventsAll.length,byMethod:deviceEventsAll.reduce((acc,x)=>{const k=x.method||('slot'+x.slot);acc[k]=(acc[k]||0)+1;return acc;},{}),frameCalls:deviceEventsAll.filter(x=>['Clear','BeginScene','EndScene','Present','DrawPrimitiveUP','DrawPrimitive','DrawIndexedPrimitive'].includes(x.method)).length,geometryDraws:deviceEventsAll.filter(x=>x.draw).length,drawTextures:(()=>{const out={};for(const dev of (d3d?.devices?.values()||[])){let bound=0;for(const ev of dev.events){if(ev.method==='SetTexture'&&ev.args&&ev.args[0]===0)bound=ev.args[1];if(ev.draw){const o=bound?dev.resources.get(bound):null;const k=ev.method+' '+(o?o.width+'x'+o.height+' fmt'+o.format:'no texture');out[k]=(out[k]||0)+1;}}}return out;})(),textureWrites:[...(d3d?.devices?.values()||[])].flatMap(dev=>[...dev.resources.objects.values()].filter(o=>o.kind==='texture').map(o=>({pointer:o.pointer,format:o.format,width:o.width,height:o.height,writes:o.levels.reduce((n,l)=>n+(l.writes||0),0),nonZero:(()=>{const l=o.levels[0];const b=new Uint8Array(view.buffer,l.memory,Math.min(l.size,65536));let n=0;for(const x of b)if(x)n++;return n;})()}))).filter(x=>x.writes>1).slice(0,12),geometryResults:deviceEventsAll.filter(x=>x.draw&&x.draw.result).reduce((acc,x)=>{const r=x.draw.result;if(r.drawn)acc.drawn++;else if(r.recorded)acc.recorded++;else{acc.skipped++;for(const pr of r.problems||[])acc.problems[pr]=(acc.problems[pr]||0)+1;}return acc;},{drawn:0,recorded:0,skipped:0,problems:{}}),textures:deviceEventsAll.filter(x=>x.texture).map(x=>x.texture),resources:deviceEventsAll.filter(x=>x.resource&&x.operation==='create').map(x=>x.resource),scope:'adapter device call counts; Node fixture rasterizes nothing'};
 const mainLoopReport={...mainLoop,status:mainLoop.ticksCompleted>0?'ORIGINAL_TICK_RETURNED':'NOT_REACHED',frameCalls:deviceSummary.frameCalls,logsAfterInit:logs.slice(-12),scope:'Bounded original UGameEngine::Tick calls after Init returned; no gameplay, rendering or FPS claim'};
 return {guestHeap:(()=>{try{const h=guestMemory.stats();return {capacityMB:+(h.capacity/1048576).toFixed(1),liveMB:+(h.liveBytes/1048576).toFixed(1),reservedMB:+(h.reservedBytes/1048576).toFixed(1),peakReservedMB:+(h.peakReservedBytes/1048576).toFixed(1)};}catch{return null;}})(),startupMap,winsockEvents,stringTraces,binkCalls,entryCounts:Object.fromEntries([...countedEntries].map(([k,v])=>['0x'+k.toString(16),v])),movieEvents,stateReport,mainLoop:mainLoopReport,deviceSummary,regressionNotes,processorFeatureQueries,guestExceptions,execReport,movementReport,engineLogs:{count:logs.length,tail:logs.slice(-400)},staticLoadObjectRequests,localizationRequests,contextSaveEvents,garbageCollectionReturns,bridgeMapReadReport,loadMapReturns,startupCommandLine,sortEvents,printfEvents,systemTimeEvents,guestHeapReport:guestMemory.stats(),executionSamples,packageReadReport,gameModulesReport,entryMapReport,startupWork,lipSincReport,integerConversions,karmaReport,decimalConversions,crtDataImports,crtTextReads:fileEvents.filter(x=>x.operation==='fread'&&x.text),crtOpenRequests,comparisonEvents,conversionEvents,stringAccessorChecks,rendererReport,inputReport,status:'PARTIAL',verificationStatus:results.length===2&&results.every(r=>r.pass)?'PASS':'FAIL',engineInitReport,platformReport,bootstrapReport,platformAttachReports,appInitReport:{status:'PASS',returned:true,abiBalanced:true,cpuQueries,consoleRequests,virtualCpu:'AAWasmCPU; x87 and virtual TSC only; no MMX/SSE',virtualTicksHz:1000000000,tickReads,virtualMemoryBytes:e.memory.buffer.byteLength,clockNote:'Counter units are virtual ticks, not host CPU cycles or FPS. Fixed-clock test fixtures advance 1 ms per sample.',unsupportedPlatformServices:['Console control handler (error 120)','Process working-set query (error 120)','1 ms Windows timer period (error 97)']},gameEngineReport,packageProgress,objectReport,configurationReport,fileEvents,timerRequests,directoryReport,nameReport,readerReport,linkedCoreImports:linkedImports,linkedEngineImports,compiledFunctions:{Core:core.functions.length+(await json('core-extra/metadata.json')).functions.length+(await json('reader/metadata.json')).functions.length+(await json('names/metadata.json')).functions.length+(await json('paths/metadata.json')).functions.length,ArmyOps:launch.functions.length,Engine:engine.functions.length+(await json('engine-extra/metadata.json')).functions.length},results,registeredObjects:registered.length,criticalSections:locks.size,engineAttachCounter:get(0x367cbac),engineModuleHandle:get(0x34c9d50),securityCookie:get(0x34c1940),moduleMemorySha256:hashes,scope:'Original DLL code executed in WASM with bounded single-thread adapters. Original LoadMap returned registered Entry and Bridge levels; startup stops at the explicitly recorded boundary. Node uses a graphics control-flow fixture. No live Bridge rendering, controls, gameplay or FPS measurement is verified.'};
}
