import assert from 'node:assert/strict';import {createRenderStateTranslator} from './d3d-render-states.mjs';
let lost=false,calls=0;const gl={isContextLost:()=>lost};for(const n of ['NEVER','LESS','EQUAL','LEQUAL','GREATER','NOTEQUAL','GEQUAL','ALWAYS','ZERO','ONE','SRC_ALPHA','ONE_MINUS_SRC_ALPHA','DEPTH_TEST','BLEND','FUNC_ADD'])gl[n]=n;for(const n of ['enable','disable','depthMask','depthFunc','blendFunc','blendEquation'])gl[n]=()=>calls++;
const states=createRenderStateTranslator(gl),before=states.snapshot(),initialCalls=calls;
for(const [s,v] of [[999,1],[7,2],[14,-1],[27,3],[23,0],[19,99],[20,99],[171,2]])assert.throws(()=>states.set(s,v),/Unsupported/);
assert.deepEqual(states.snapshot(),before);assert.equal(calls,initialCalls);lost=true;assert.throws(()=>states.set(7,0),/context lost/);assert.deepEqual(states.snapshot(),before);assert.equal(calls,initialCalls);
console.log('PASS: unsupported state/value and context loss leave translator and GL state unchanged');
