import {probeGraphics} from './gpu-backend.mjs';import {createDeviceBackend} from './d3d-device.mjs';
import {testEngine} from './test-core.mjs';
let started=false;
const runId=crypto.randomUUID();
async function report(result){
 self.postMessage(result);
 try{
  const response=await fetch(new URL('__test-result',import.meta.url),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({runId,...result})});
  if(!response.ok)self.postMessage({status:'REPORT_ERROR',error:'Nie udało się zapisać wyniku testu: HTTP '+response.status,result});
 }catch(error){self.postMessage({status:'REPORT_ERROR',error:error.message,result});}
}
self.onmessage=async ({data})=>{
 if(started)return;started=true;
 let probe=null;
 try{
  if(!self.crossOriginIsolated)throw Error('Serwer musi wysyłać nagłówki izolacji COOP/COEP.');
  const canvas=data.canvas;probe=probeGraphics(canvas);const gl=canvas.getContext('webgl2');
  await report({status:'RUNNING',message:'Test grafiki przeszedł. Trwa inicjalizacja oryginalnego silnika w workerze.',probe});
  const graphicsBackend={source:'Live worker WebGL2 context after verified draw/readback',available:()=>!gl.isContextLost(),createDevice:parameters=>{canvas.width=parameters.width;canvas.height=parameters.height;return createDeviceBackend(canvas);}};
  const read=async n=>{const response=await fetch(new URL(n,import.meta.url),{cache:'no-store'});if(!response.ok)throw Error('Missing '+n);return response.arrayBuffer();};
  let logCount=0;const onLog=line=>{logCount++;self.postMessage({status:'LOG',line,count:logCount});};
  const r=await testEngine(read,undefined,{graphicsBackend,ticks:data.ticks,map:data.map,press:data.press,moveTicks:data.after,onLog});
  await report({status:r.status,verificationStatus:r.verificationStatus,scope:'Test inicjalizacji; brak potwierdzonego renderowania Bridge i sterowania grą',completedMapReturns:r.loadMapReturns,probe,renderer:r.rendererReport,mainLoop:r.mainLoop,deviceSummary:r.deviceSummary,regressionNotes:r.regressionNotes});
 }catch(error){await report({status:'FAIL',error:error.message,probe});}
};
