// Diagnostic event lists that keep only the newest entries. The emulation records every device call, socket operation
// and window message for diagnostics; unbounded, those lists grew by megabytes per second during play until the
// browser killed the page (Safari: "page reloaded because it used too much memory").
// push() appends as usual; once the list holds twice `keep` entries the oldest half is dropped in one splice.
export function cappedLog(keep=4096,items=[]){
 const log=items;const push=Array.prototype.push;
 // One value per call is the rule (every device call and draw): no rest array for it.
 Object.defineProperty(log,'push',{value(value){if(arguments.length===1)push.call(this,value);else push.apply(this,arguments);if(this.length>keep*2)this.splice(0,this.length-keep);return this.length;},enumerable:false,writable:true,configurable:true});
 return log;
}
