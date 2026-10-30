import {probeGraphics} from './gpu-backend.mjs';
import {testEngine} from './test-core.mjs';
let started=false;
self.onmessage=async ({data})=>{
 if(started)return;started=true;
 try{
  if(!self.crossOriginIsolated)throw Error('Serwer musi wysyłać nagłówki izolacji COOP/COEP.');
  const canvas=data.canvas,probe=probeGraphics(canvas),gl=canvas.getContext('webgl2');
  self.postMessage({status:'RUNNING',message:'Test grafiki przeszedł. Trwa inicjalizacja oryginalnego silnika w workerze.',probe});
  const graphicsBackend={source:'Live worker WebGL2 context after verified draw/readback',available:()=>!gl.isContextLost()};
  const read=async n=>{const response=await fetch(new URL(n,import.meta.url),{cache:'no-store'});if(!response.ok)throw Error('Missing '+n);return response.arrayBuffer();};
  const r=await testEngine(read,undefined,{graphicsBackend});
  self.postMessage({status:r.status,verificationStatus:r.verificationStatus,scope:'Test inicjalizacji; brak potwierdzonego renderowania Bridge i sterowania grą',completedMapReturns:r.loadMapReturns,probe,renderer:r.rendererReport});
 }catch(error){self.postMessage({status:'FAIL',error:error.message});}
};
