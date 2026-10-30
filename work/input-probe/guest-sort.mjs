// Comparators receive real guest record addresses; all record bytes move together.
export function sortGuestRecords(memory,base,count,size,compare) {
  if(!Number.isInteger(count)||count<0||count>1048576||!Number.isInteger(size)||size<=0)
    throw new RangeError('qsort dimensions');
  const bytes=count*size;
  if(!Number.isSafeInteger(bytes)||bytes>67108864)throw new RangeError('qsort size limit');
  if(count===0)return {count,bytes,comparisons:0};
  if(!Number.isInteger(base)||base<=0||base+bytes>memory.length)throw new RangeError('qsort memory bounds');
  if(count===1)return {count,bytes,comparisons:0};
  if(typeof compare!=='function')throw new TypeError('qsort comparator required');
  let comparisons=0;
  const order=Uint32Array.from({length:count},(_,i)=>i);
  order.sort((a,b)=>{comparisons++;const value=compare(base+a*size,base+b*size);if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new Error('qsort comparator result');return value;});
  const source=memory.slice(base,base+bytes);
  for(let i=0;i<count;i++)memory.set(source.subarray(order[i]*size,(order[i]+1)*size),base+i*size);
  return {count,bytes,comparisons};
}
