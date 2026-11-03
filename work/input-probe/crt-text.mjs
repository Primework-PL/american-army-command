// Read-only Windows text stream. Positions are opaque physical-byte cookies.
export function createTextReader(data){
 let position=0,eof=false;const cookies=new Set([0]);
 const next=()=>{if(position>=data.length||data[position]===26){eof=true;return -1;}let c=data[position++];if(c===13&&data[position]===10){position++;c=10;}return c;};
 return {get position(){return position},get eof(){return eof},// fgets: up to max characters, stopping after a newline (kept), like the CRT.
  line(max){const out=[];while(out.length<max){const c=next();if(c<0)break;out.push(c);if(c===10)break;}return Uint8Array.from(out);},
  read(count){if(!Number.isSafeInteger(count)||count<0)throw Error('Invalid text read count');const out=[];while(out.length<count){const c=next();if(c<0)break;out.push(c);}return Uint8Array.from(out);},tell(){cookies.add(position);return position;},seek(offset,origin){let target;if(origin===0&&(offset===0||cookies.has(offset)))target=offset;else if(origin===1&&offset===0)target=position;else if(origin===2&&offset===0)target=data.length;else throw Error('CRT_TEXT_SEEK_UNSUPPORTED');position=target;eof=false;return 0;}};
}
