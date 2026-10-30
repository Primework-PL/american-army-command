// Narrow D3D9 render-state translation. Callers must reject all unlisted states.
export function createRenderStateTranslator(gl){
 const values=new Map([[7,1],[14,1],[23,4],[27,0],[19,2],[20,1],[171,1]]);
 const compares=()=>[0,gl.NEVER,gl.LESS,gl.EQUAL,gl.LEQUAL,gl.GREATER,gl.NOTEQUAL,gl.GEQUAL,gl.ALWAYS];
 const factors=()=>new Map([[1,gl.ZERO],[2,gl.ONE],[5,gl.SRC_ALPHA],[6,gl.ONE_MINUS_SRC_ALPHA]]);
 const blend=()=>gl.blendFunc(factors().get(values.get(19)),factors().get(values.get(20)));
 function set(state,value){
  if(!values.has(state))throw new Error('Unsupported D3D render state '+state);
  if([7,14,27].includes(state)&&![0,1].includes(value))throw new Error('Unsupported boolean render state');
  if(state===23&&(!Number.isInteger(value)||value<1||value>8))throw new Error('Unsupported depth comparison');
  if([19,20].includes(state)&&!factors().has(value))throw new Error('Unsupported blend factor');
  if(state===171&&value!==1)throw new Error('Unsupported blend operation');
  if(gl.isContextLost())throw new Error('Browser graphics context lost');
  values.set(state,value);
  if(state===7||state===27){const capability=state===7?gl.DEPTH_TEST:gl.BLEND;value?gl.enable(capability):gl.disable(capability);}
  else if(state===14)gl.depthMask(!!value);
  else if(state===23)gl.depthFunc(compares()[value]);
  else if(state===19||state===20)blend();
  else if(state===171)gl.blendEquation(gl.FUNC_ADD);
 }
 // Full initialization makes results independent of a prior probe's GL state.
 for(const [state,value] of [...values])set(state,value);
 return {set,snapshot:()=>Object.fromEntries(values)};
}
