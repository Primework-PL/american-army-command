import {createRenderStateTranslator} from './d3d-render-states.mjs';
// Node control-flow device backend: records what the original renderer asks for. It never rasterizes anything.
export function createFixtureDevice(parameters={}){
 const calls=[];let disposed=false;
 const gl={isContextLost:()=>false};
 for(const name of ['NEVER','LESS','EQUAL','LEQUAL','GREATER','NOTEQUAL','GEQUAL','ALWAYS','ZERO','ONE','SRC_ALPHA','ONE_MINUS_SRC_ALPHA','DEPTH_TEST','BLEND','FUNC_ADD','SRC_COLOR','ONE_MINUS_SRC_COLOR','DST_ALPHA','ONE_MINUS_DST_ALPHA','DST_COLOR','ONE_MINUS_DST_COLOR','SRC_ALPHA_SATURATE','FUNC_SUBTRACT','FUNC_REVERSE_SUBTRACT','MIN','MAX'])gl[name]=name;
 for(const name of ['enable','disable','depthMask','depthFunc','blendFunc','blendEquation'])gl[name]=(...args)=>calls.push({gl:name,args});
 const states=createRenderStateTranslator(gl);
 const ready=()=>!disposed;
 const guard=()=>{if(!ready())throw new Error('Device lost');};
 return {
  source:'Node control-flow fixture; no live GPU',parameters,calls,ready,states,
  clear(flags,color,z){guard();calls.push({operation:'clear',flags,color:color>>>0,z});},
  draw(vertices){guard();calls.push({operation:'draw',vertices:vertices.length});},
  drawBuffers(payload,summary){guard();calls.push({operation:'drawBuffers',...(summary||payload),streams:payload.vertexBuffer?.size,indices:payload.indexBuffer?.size});return {recorded:true,scope:'fixture records draws; nothing rasterised'};},
  releaseResource(resource){calls.push({operation:'release',kind:resource.kind,pointer:resource.pointer});},
  present(){guard();calls.push({operation:'present'});},
  readback(region){guard();calls.push({operation:'readback',...region});return null;},
  pixel(){throw new Error('Fixture device has no pixels');},
  dispose(){if(disposed)return;disposed=true;calls.push({operation:'dispose'});}
 };
}
