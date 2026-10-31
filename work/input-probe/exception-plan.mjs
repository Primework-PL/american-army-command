// Read-only selection for the MSVC x86 pointer-exception shape used by the guest.
// This does not unwind frames, execute handlers, or suppress exceptions.
export function inspectPointerCatch(view,frame,throwInfo){
 const u=a=>{if(!Number.isSafeInteger(a)||a<0||a+4>view.byteLength)throw Error('Exception metadata bounds');return view.getUint32(a,true)};
 const text=a=>{let s='';for(let i=0;i<256;i++){if(a+i>=view.byteLength)throw Error('Exception type bounds');const c=view.getUint8(a+i);if(!c)return s;s+=String.fromCharCode(c)}throw Error('Exception type length')};
 const count=(v,max)=>{if(v>max)throw Error('Exception metadata count');return v};
 const handler=u(frame+4),state=u(frame+8)|0;
 if(handler+10>view.byteLength||view.getUint8(handler)!==0xb8||view.getUint8(handler+5)!==0xe9)throw Error('Unsupported exception handler thunk');
 const info=u(handler+1);if(u(info)!==0x19930520)throw Error('Unsupported exception metadata version');
 const maxState=count(u(info+4),256),unwind=u(info+8),tries=count(u(info+12),64),tryMap=u(info+16);
 if(state<0||state>=maxState)throw Error('Inactive exception state');
 const types=u(throwInfo+12),typeCount=count(u(types),64),thrown=[];
 for(let i=0;i<typeCount;i++){const ct=u(types+4+i*4);thrown.push({properties:u(ct),type:u(ct+4),name:text(u(ct+4)+8),mdisp:u(ct+8)|0,pdisp:u(ct+12)|0,vdisp:u(ct+16)|0,size:u(ct+20),copy:u(ct+24)})}
 for(let i=0;i<tries;i++){
  const t=tryMap+i*20,low=u(t)|0,high=u(t+4)|0,catchHigh=u(t+8)|0,n=count(u(t+12),64),catches=u(t+16);
  if(state<low||state>high)continue;
  for(let j=0;j<n;j++){
   const h=catches+j*16,flags=u(h),type=u(h+4);if(!type)throw Error('Catch-all transfer unsupported');
   const name=text(type+8),match=thrown.find(x=>x.name===name);if(!match)continue;
   if(!(match.properties&1)||match.size!==4||match.mdisp!==0||match.pdisp!==-1||match.copy!==0||!name.startsWith('.P'))throw Error('Unsupported exception copy semantics');
   if(flags&~1)throw Error('Unsupported catch qualifiers');
   const actions=[];let s=state;const seen=new Set();while(s>=low){if(s>=maxState||seen.has(s))throw Error('Invalid unwind state chain');seen.add(s);const next=u(unwind+s*8)|0,action=u(unwind+s*8+4);if(action)actions.push(action);s=next;}
   return {frame,handler,info,state,tryLow:low,tryHigh:high,catchHigh,typeName:name,catchAddress:u(h+12),catchOffset:u(h+8)|0,unwindActions:actions,targetState:s};
  }
 }
 return null;
}
