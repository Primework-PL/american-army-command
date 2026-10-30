// Requires a worker (or Node). Browsers forbid Atomics.wait on the UI thread.
// A scheduler is still required for sleeps that must let another guest run.
export function sleepGuest(milliseconds){
 if(!Number.isInteger(milliseconds)||milliseconds<0||milliseconds>30000)throw Error('GUEST_SLEEP_DURATION_UNSUPPORTED');
 if(typeof SharedArrayBuffer==='undefined')throw Error('GUEST_SLEEP_REQUIRES_ISOLATED_WORKER');
 const signal=new Int32Array(new SharedArrayBuffer(4));
 let result;
 try{result=Atomics.wait(signal,0,0,milliseconds);}catch(error){throw Error('GUEST_SLEEP_REQUIRES_WORKER: '+error.message);}
 if(result!=='timed-out')throw Error('GUEST_SLEEP_UNEXPECTED_WAKE');
}
