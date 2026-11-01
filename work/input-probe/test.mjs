import fs from 'node:fs';
import {readFile,writeFile} from 'node:fs/promises';import {testEngine} from './test-core.mjs';import {createFixtureDevice} from './d3d-fixture.mjs';
const read=async n=>{const b=await readFile(new URL(n,import.meta.url));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
const graphicsBackend={source:'Node control-flow fixture; no live GPU',available:()=>true,createDevice:parameters=>createFixtureDevice(parameters)};
const executionBudgetNow=()=>{const t=process.cpuUsage();return (t.user+t.system)/1000};
const diagnosticOptions={graphicsBackend,executionBudgetNow,executionBudgetClock:'Node process CPU time; excludes host suspension'};
let fixedTick=123456.789,wrapTick=4294967301;
const r=await testEngine(read,{unixMs:()=>1793318400000,monotonicMs:()=>fixedTick++},diagnosticOptions);console.error('MAINLOOP',JSON.stringify({mainLoop:r.mainLoop,deviceSummary:r.deviceSummary,regressionNotes:r.regressionNotes.map(x=>x.slice(0,160))},null,1));fs.writeFileSync(new URL('./latest-engine-logs'+(process.env.AA_RUN_TAG?'-'+process.env.AA_RUN_TAG.replace(/[^A-Za-z0-9_-]/g,''):'')+'.json',import.meta.url),JSON.stringify({engineLogs:r.engineLogs,guestExceptions:r.guestExceptions,execReport:r.execReport,movementReport:r.movementReport,stateReport:r.stateReport,binkCalls:r.binkCalls,stringTraces:r.stringTraces,winsockEvents:r.winsockEvents?.slice(-80),entryCounts:r.entryCounts,movieEvents:r.movieEvents},null,1));if(r.verificationStatus!=='PASS'||r.engineAttachCounter!==1||r.engineModuleHandle!==0x3000000)throw new Error('Sequential startup failed: verificationStatus='+r.verificationStatus);
const otherRuns=[];
for(const [label,clock] of [['live',undefined],['tick-wrap',{unixMs:()=>0,monotonicMs:()=>wrapTick++}]]){
 const test=await testEngine(read,clock,diagnosticOptions);if(test.verificationStatus!=='PASS'||test.registeredObjects!==341||test.engineAttachCounter!==1)throw new Error('Clock variant failed: '+label);
 otherRuns.push({label,renderer:test.rendererReport,input:test.inputReport,engineInit:test.engineInitReport,platform:test.platformReport,bootstrap:test.bootstrapReport,gameEngineCreated:test.gameEngineReport.originalConstructorReturned,objectRegistryMatch:test.gameEngineReport.objectRegistryMatch,appInitReturned:test.appInitReport.returned,abiBalanced:test.appInitReport.abiBalanced,tickReads:test.appInitReport.tickReads,status:test.status,registeredObjects:test.registeredObjects,securityCookie:test.securityCookie});
}
r.clockVariants=otherRuns;
await writeFile(new URL('../../outputs/aa285-continuation-checkpoint-report.json',import.meta.url),JSON.stringify(r,null,2));console.log(JSON.stringify({status:r.status,verificationStatus:r.verificationStatus,engineInit:r.engineInitReport,platform:r.platformReport,bootstrap:r.bootstrapReport,clockVariants:r.clockVariants,moduleMemorySha256:r.moduleMemorySha256},null,2));
