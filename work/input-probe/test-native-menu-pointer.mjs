import assert from 'node:assert/strict';
import {syncNativeMenuPointer} from './native-menu-pointer.mjs';
const state={ActivePage:200,MouseX:10,MouseY:20};
let writes=[],kind='GUIController',failY=false;
const session={objectClass:()=>kind,readObject:()=>({...state}),writeProperty:(_c,key,value)=>{
 writes.push([key,value]);if(failY&&key==='MouseY')return {ok:false};state[key]=value;return {ok:true};
}};
const move={x:420,y:310,dx:90,dy:12,locked:false};
assert.equal(syncNativeMenuPointer(session,100,move),true);
assert.deepEqual([state.MouseX,state.MouseY],[420,310]);
for(const m of [{...move,locked:true},{...move,locked:undefined},{...move,x:NaN},{...move,y:Infinity}]){
 writes=[];assert.equal(syncNativeMenuPointer(session,100,m),false);assert.equal(writes.length,0);
}
state.ActivePage=0;assert.equal(syncNativeMenuPointer(session,100,move),false);
state.ActivePage=200;kind='PlayerController';assert.equal(syncNativeMenuPointer(session,100,move),false);
kind='GUIController';state.MouseX=17;failY=true;
assert.equal(syncNativeMenuPointer(session,100,move),false);assert.equal(state.MouseX,17);
assert.equal(syncNativeMenuPointer(session,0,move),false);
assert.equal(syncNativeMenuPointer({objectClass(){throw Error('destroyed');}},100,move),false);
console.log('PASS native menu pointer: unlocked menu alignment, captured gameplay untouched, closed/stale controller, invalid coordinates, failed write rollback');
