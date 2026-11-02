// OpenAL 1.1 for the original ALAudio.dll (it loads DefOpenAL32.dll and resolves every al*/alc* entry with
// GetProcAddress). The state machine lives here, next to the guest, so queries the game makes (source state, processed
// stream buffers, buffer sizes) are answered synchronously and in game time; playback itself is described as a list of
// operations that the page plays through WebAudio (see audio-player.mjs). All entries are cdecl (AL_APIENTRY on Windows).
const AL={NO_ERROR:0,INVALID_NAME:0xA001,INVALID_ENUM:0xA002,INVALID_VALUE:0xA003,INVALID_OPERATION:0xA004,OUT_OF_MEMORY:0xA005,
 INITIAL:0x1011,PLAYING:0x1012,PAUSED:0x1013,STOPPED:0x1014};
const P={SOURCE_RELATIVE:0x202,CONE_INNER_ANGLE:0x1001,CONE_OUTER_ANGLE:0x1002,PITCH:0x1003,POSITION:0x1004,DIRECTION:0x1005,VELOCITY:0x1006,
 LOOPING:0x1007,BUFFER:0x1009,GAIN:0x100A,MIN_GAIN:0x100D,MAX_GAIN:0x100E,ORIENTATION:0x100F,SOURCE_STATE:0x1010,BUFFERS_QUEUED:0x1015,
 BUFFERS_PROCESSED:0x1016,REFERENCE_DISTANCE:0x1020,ROLLOFF_FACTOR:0x1021,CONE_OUTER_GAIN:0x1022,MAX_DISTANCE:0x1023,SEC_OFFSET:0x1024,
 SAMPLE_OFFSET:0x1025,BYTE_OFFSET:0x1026,SOURCE_TYPE:0x1027,FREQUENCY:0x2001,BITS:0x2002,CHANNELS:0x2003,SIZE:0x2004,
 DOPPLER_FACTOR:0xC000,DOPPLER_VELOCITY:0xC001,SPEED_OF_SOUND:0xC003,DISTANCE_MODEL:0xD000};
const FORMATS={0x1100:[1,8],0x1101:[1,16],0x1102:[2,8],0x1103:[2,16]};
const ENUMS={AL_NONE:0,AL_FALSE:0,AL_TRUE:1,AL_SOURCE_RELATIVE:0x202,AL_PITCH:0x1003,AL_POSITION:0x1004,AL_DIRECTION:0x1005,AL_VELOCITY:0x1006,AL_LOOPING:0x1007,
 AL_BUFFER:0x1009,AL_GAIN:0x100A,AL_MIN_GAIN:0x100D,AL_MAX_GAIN:0x100E,AL_ORIENTATION:0x100F,AL_SOURCE_STATE:0x1010,AL_INITIAL:0x1011,AL_PLAYING:0x1012,
 AL_PAUSED:0x1013,AL_STOPPED:0x1014,AL_BUFFERS_QUEUED:0x1015,AL_BUFFERS_PROCESSED:0x1016,AL_REFERENCE_DISTANCE:0x1020,AL_ROLLOFF_FACTOR:0x1021,
 AL_MAX_DISTANCE:0x1023,AL_SEC_OFFSET:0x1024,AL_FORMAT_MONO8:0x1100,AL_FORMAT_MONO16:0x1101,AL_FORMAT_STEREO8:0x1102,AL_FORMAT_STEREO16:0x1103,
 AL_FREQUENCY:0x2001,AL_BITS:0x2002,AL_CHANNELS:0x2003,AL_SIZE:0x2004,AL_NO_ERROR:0,AL_INVALID_NAME:0xA001,AL_INVALID_ENUM:0xA002,AL_INVALID_VALUE:0xA003,
 AL_INVALID_OPERATION:0xA004,AL_OUT_OF_MEMORY:0xA005,AL_VENDOR:0xB001,AL_VERSION:0xB002,AL_RENDERER:0xB003,AL_EXTENSIONS:0xB004,
 AL_INVERSE_DISTANCE:0xD001,AL_INVERSE_DISTANCE_CLAMPED:0xD002,AL_LINEAR_DISTANCE:0xD003,AL_LINEAR_DISTANCE_CLAMPED:0xD004,
 ALC_FREQUENCY:0x1007,ALC_REFRESH:0x1008,ALC_SYNC:0x1009,ALC_MONO_SOURCES:0x1010,ALC_STEREO_SOURCES:0x1011};
export const OPENAL_FUNCTIONS=['alBufferData','alDeleteBuffers','alDeleteSources','alDisable','alDistanceModel','alDopplerFactor','alDopplerVelocity','alEnable',
 'alGenBuffers','alGenSources','alGetBoolean','alGetBooleanv','alGetBufferf','alGetBufferi','alGetDouble','alGetDoublev','alGetEnumValue','alGetError','alGetFloat',
 'alGetFloatv','alGetInteger','alGetIntegerv','alGetListener3f','alGetListenerf','alGetListenerfv','alGetListeneri','alGetProcAddress','alGetSourcef','alGetSourcefv',
 'alGetSourcei','alGetSourceiv','alGetString','alIsBuffer','alIsEnabled','alIsExtensionPresent','alIsSource','alListener3f','alListenerf','alListenerfv','alListeneri',
 'alSource3f','alSourcePause','alSourcePausev','alSourcePlay','alSourcePlayv','alSourceQueueBuffers','alSourceRewind','alSourceRewindv','alSourceStop','alSourceStopv',
 'alSourceUnqueueBuffers','alSourcef','alSourcefv','alSourcei','alSource3i','alSpeedOfSound','alcCaptureCloseDevice','alcCaptureOpenDevice','alcCaptureSamples',
 'alcCaptureStart','alcCaptureStop','alcCloseDevice','alcCreateContext','alcDestroyContext','alcGetContextsDevice','alcGetCurrentContext','alcGetEnumValue',
 'alcGetError','alcGetIntegerv','alcGetProcAddress','alcGetString','alcIsExtensionPresent','alcMakeContextCurrent','alcOpenDevice','alcProcessContext','alcSuspendContext'];

/** view: guest DataView getter; allocate(n): guest memory; register(name, fn(arg) -> {value}|{double}) -> address;
 *  now(): seconds (game clock); emit(op): playback operation for the page; maxSources: like a sound card's voices. */
export function createOpenAL({view,allocate,register,now,emit=()=>{},maxSources=32}){
 const v=()=>view();const u32=p=>v().getUint32(p,true),i32=p=>v().getInt32(p,true),f32=p=>v().getFloat32(p,true);
 const putI=(p,x)=>{if(p)v().setInt32(p,x|0,true);},putF=(p,x)=>{if(p)v().setFloat32(p,x,true);};
 const asFloat=x=>{const b=new DataView(new ArrayBuffer(4));b.setUint32(0,x>>>0,true);return b.getFloat32(0,true);};
 const ansi=p=>{let s='';if(!p)return s;for(let i=0;i<256;i++){const c=v().getUint8(p+i);if(!c)break;s+=String.fromCharCode(c);}return s;};
 const strings=new Map();const cstr=(text,double=false)=>{const key=text+(double?'\0\0':'');if(strings.has(key))return strings.get(key);
  const p=allocate(text.length+2);for(let i=0;i<text.length;i++)v().setUint8(p+i,text.charCodeAt(i)&255);v().setUint8(p+text.length,0);v().setUint8(p+text.length+1,0);strings.set(key,p);return p;};
 let error=AL.NO_ERROR,alcError=0;const fail=code=>{if(error===AL.NO_ERROR)error=code;};
 const DEVICE_NAME='AAC WebAudio',device=allocate(16),context=allocate(16);let current=0,deviceOpen=false;
 const buffers=new Map(),sources=new Map();let nextBuffer=1,nextSource=1;
 const listener={position:[0,0,0],velocity:[0,0,0],orientation:[0,0,-1,0,1,0],gain:1};
 const globals={distanceModel:0xD002,dopplerFactor:1,dopplerVelocity:1,speedOfSound:343.3};
 const stats={buffers:0,bytes:0,plays:0,sources:0};
 const newSource=()=>({state:AL.INITIAL,buffer:0,queue:[],processedBase:0,gain:1,pitch:1,position:[0,0,0],velocity:[0,0,0],direction:[0,0,0],
  looping:false,relative:false,referenceDistance:1,rolloffFactor:1,maxDistance:3.4e38,minGain:0,maxGain:1,startedAt:0,offset:0,pausedOffset:0});
 const duration=id=>{const b=buffers.get(id);return b?b.frames/b.frequency:0;};
 // Seconds played since the last start, in source time (pitch speeds playback up).
 const elapsed=s=>s.state===AL.PLAYING?s.offset+(now()-s.startedAt)*Math.max(0.01,s.pitch):s.state===AL.PAUSED?s.pausedOffset:0;
 const queueList=s=>s.queue.length?s.queue:(s.buffer?[s.buffer]:[]);
 // Settle a playing source: stop it when its non-looping data ran out, count processed queue entries.
 const settle=s=>{if(s.state!==AL.PLAYING)return;const list=queueList(s);const total=list.reduce((n,id)=>n+duration(id),0);
  if(!s.looping&&elapsed(s)>=total){s.state=AL.STOPPED;s.processedBase=list.length;emit({op:'ended',source:s.id});}};
 const processed=s=>{const list=queueList(s);if(!s.queue.length)return s.state===AL.STOPPED?list.length:0;if(s.state===AL.STOPPED||s.state===AL.INITIAL&&s.processedBase)return s.queue.length;
  if(s.state!==AL.PLAYING&&s.state!==AL.PAUSED)return 0;if(s.looping)return 0;let t=elapsed(s),n=0;for(const id of s.queue){const d=duration(id);if(t>=d&&d>0){t-=d;n++;}else break;}return n;};
 const source=id=>{const s=sources.get(id);if(!s)fail(AL.INVALID_NAME);return s;};
 const update=(s,fields)=>emit({op:'update',source:s.id,...fields});
 const vec=p=>[f32(p),f32(p+4),f32(p+8)];
 const play=s=>{settle(s);const list=queueList(s);if(!list.length){s.state=AL.STOPPED;return;}
  if(s.state!==AL.PAUSED){s.offset=0;s.processedBase=0;}else s.offset=s.pausedOffset;s.state=AL.PLAYING;s.startedAt=now();stats.plays++;
  emit({op:'play',source:s.id,buffers:list.slice(),offset:s.offset,looping:s.looping,gain:s.gain,pitch:s.pitch,position:s.position,relative:s.relative,
   referenceDistance:s.referenceDistance,rolloffFactor:s.rolloffFactor,maxDistance:s.maxDistance});};
 const stop=s=>{if(s.state===AL.PLAYING||s.state===AL.PAUSED){s.state=AL.STOPPED;s.processedBase=queueList(s).length;emit({op:'stop',source:s.id});}else if(s.state===AL.INITIAL)s.state=AL.STOPPED;};
 const pause=s=>{if(s.state===AL.PLAYING){s.pausedOffset=elapsed(s);s.state=AL.PAUSED;emit({op:'pause',source:s.id});}};
 const rewind=s=>{if(s.state!==AL.INITIAL){emit({op:'stop',source:s.id});s.state=AL.INITIAL;s.offset=0;s.pausedOffset=0;s.processedBase=0;}};
 const setSourceF=(s,param,x)=>{switch(param){case P.GAIN:s.gain=x;update(s,{gain:x});break;case P.PITCH:if(s.state===AL.PLAYING){s.offset=elapsed(s);s.startedAt=now();}s.pitch=x;update(s,{pitch:x});break;
  case P.REFERENCE_DISTANCE:s.referenceDistance=x;update(s,{referenceDistance:x});break;case P.ROLLOFF_FACTOR:s.rolloffFactor=x;update(s,{rolloffFactor:x});break;
  case P.MAX_DISTANCE:s.maxDistance=x;update(s,{maxDistance:x});break;case P.MIN_GAIN:s.minGain=x;break;case P.MAX_GAIN:s.maxGain=x;break;
  case P.SEC_OFFSET:s.offset=x;if(s.state===AL.PLAYING)play(s);break;case P.CONE_INNER_ANGLE:case P.CONE_OUTER_ANGLE:case P.CONE_OUTER_GAIN:break;default:fail(AL.INVALID_ENUM);}};
 const setSource3=(s,param,x,y,z)=>{if(param===P.POSITION){s.position=[x,y,z];update(s,{position:s.position});}else if(param===P.VELOCITY)s.velocity=[x,y,z];else if(param===P.DIRECTION)s.direction=[x,y,z];else fail(AL.INVALID_ENUM);};
 const setSourceI=(s,param,x)=>{switch(param){case P.LOOPING:s.looping=!!x;update(s,{looping:s.looping});break;case P.SOURCE_RELATIVE:s.relative=!!x;update(s,{relative:s.relative});break;
  case P.BUFFER:if(s.state===AL.PLAYING||s.state===AL.PAUSED){fail(AL.INVALID_OPERATION);break;}if(x&&!buffers.has(x)){fail(AL.INVALID_VALUE);break;}s.buffer=x;s.queue=[];s.processedBase=0;s.state=AL.INITIAL;break;
  case P.SEC_OFFSET:setSourceF(s,param,x);break;case P.CONE_INNER_ANGLE:case P.CONE_OUTER_ANGLE:break;case P.REFERENCE_DISTANCE:case P.ROLLOFF_FACTOR:case P.MAX_DISTANCE:setSourceF(s,param,x);break;default:fail(AL.INVALID_ENUM);}};
 const getSourceI=(s,param)=>{settle(s);switch(param){case P.SOURCE_STATE:return s.state;case P.BUFFER:return s.buffer||(s.queue[0]??0);case P.LOOPING:return s.looping?1:0;
  case P.SOURCE_RELATIVE:return s.relative?1:0;case P.BUFFERS_QUEUED:return queueList(s).length;case P.BUFFERS_PROCESSED:return processed(s);
  case P.SAMPLE_OFFSET:{const b=buffers.get(queueList(s)[0]);return b?Math.floor(elapsed(s)*b.frequency):0;}case P.BYTE_OFFSET:{const b=buffers.get(queueList(s)[0]);return b?Math.floor(elapsed(s)*b.frequency)*b.channels*b.bits/8:0;}
  case P.SEC_OFFSET:return Math.floor(elapsed(s));case P.SOURCE_TYPE:return s.queue.length?0x1029:s.buffer?0x1028:0x1030;default:fail(AL.INVALID_ENUM);return 0;}};
 const getSourceF=(s,param)=>{switch(param){case P.GAIN:return s.gain;case P.PITCH:return s.pitch;case P.REFERENCE_DISTANCE:return s.referenceDistance;case P.ROLLOFF_FACTOR:return s.rolloffFactor;
  case P.MAX_DISTANCE:return s.maxDistance;case P.MIN_GAIN:return s.minGain;case P.MAX_GAIN:return s.maxGain;case P.SEC_OFFSET:settle(s);return elapsed(s);default:return getSourceI(s,param);}};
 const each=(n,p,fn)=>{for(let i=0;i<n;i++)fn(u32(p+i*4));};
 const fns={
  // ---- context ----
  alcOpenDevice:a=>{const name=ansi(a(0));if(name&&!/^(AAC WebAudio|DirectSound3D|DirectSound|Generic Software|Generic Hardware|MMSYSTEM)$/i.test(name)&&name!==DEVICE_NAME){}deviceOpen=true;return {value:device};},
  alcCloseDevice:a=>{deviceOpen=false;return {value:1};},
  alcCreateContext:a=>{if(a(0)!==device){alcError=0xA001;return {value:0};}return {value:context};},
  alcMakeContextCurrent:a=>{current=a(0);return {value:1};},alcProcessContext:()=>({value:0}),alcSuspendContext:()=>({value:0}),
  alcDestroyContext:a=>{if(current===a(0))current=0;for(const s of sources.values())stop(s);return {value:0};},
  alcGetCurrentContext:()=>({value:current}),alcGetContextsDevice:()=>({value:device}),
  alcGetError:()=>{const e=alcError;alcError=0;return {value:e};},
  alcGetString:a=>{const p=a(1);const text={0x1004:DEVICE_NAME,0x1005:DEVICE_NAME,0x1006:'ALC_ENUMERATION_EXT ALC_EXT_CAPTURE',0x310:'',0x311:'',0:'No Error',0xA001:'Invalid Device',0xA002:'Invalid Context',0xA003:'Invalid Enum',0xA004:'Invalid Value',0xA005:'Out of Memory'}[p];
   if(p===0x1005&&!a(0))return {value:cstr(DEVICE_NAME,true)};return {value:text===undefined?0:cstr(text)};},
  alcGetIntegerv:a=>{const param=a(1),size=a(2),out=a(3);if(!out||size<1)return {value:0};
   const values={0x1000:[1],0x1001:[1],0x1002:[1],0x1003:[0],0x1007:[44100],0x1008:[60],0x1009:[0],0x1010:[maxSources-4],0x1011:[4],0x312:[0]}[param];
   if(values)values.slice(0,size).forEach((x,i)=>putI(out+i*4,x));else alcError=0xA003;return {value:0};},
  alcIsExtensionPresent:a=>({value:/^(ALC_ENUMERATION_EXT)$/i.test(ansi(a(1)))?1:0}),
  alcGetProcAddress:a=>({value:resolve(ansi(a(1)))}),alcGetEnumValue:a=>({value:ENUMS[ansi(a(1))]??0}),
  alcCaptureOpenDevice:()=>({value:0}),alcCaptureCloseDevice:()=>({value:0}),alcCaptureStart:()=>({value:0}),alcCaptureStop:()=>({value:0}),alcCaptureSamples:()=>({value:0}),
  // ---- state ----
  alGetError:()=>{const e=error;error=AL.NO_ERROR;return {value:e};},
  alEnable:()=>({value:0}),alDisable:()=>({value:0}),alIsEnabled:()=>({value:0}),
  alGetString:a=>{const text={0xB001:'American Army Command',0xB002:'1.1',0xB003:'WebAudio',0xB004:'',0:'No Error',0xA001:'Invalid Name',0xA002:'Invalid Enum',0xA003:'Invalid Value',0xA004:'Invalid Operation',0xA005:'Out of Memory'}[a(0)];
   if(text===undefined){fail(AL.INVALID_ENUM);return {value:0};}return {value:cstr(text)};},
  alIsExtensionPresent:a=>({value:0}),alGetProcAddress:a=>({value:resolve(ansi(a(0)))}),alGetEnumValue:a=>({value:ENUMS[ansi(a(0))]??0}),
  alDistanceModel:a=>{globals.distanceModel=a(0);emit({op:'distanceModel',model:a(0)});return {value:0};},
  alDopplerFactor:a=>{globals.dopplerFactor=asFloat(a(0));return {value:0};},alDopplerVelocity:a=>{globals.dopplerVelocity=asFloat(a(0));return {value:0};},
  alSpeedOfSound:a=>{globals.speedOfSound=asFloat(a(0));return {value:0};},
  alGetInteger:a=>({value:a(0)===P.DISTANCE_MODEL?globals.distanceModel:0}),alGetIntegerv:a=>{putI(a(1),a(0)===P.DISTANCE_MODEL?globals.distanceModel:0);return {value:0};},
  alGetBoolean:()=>({value:0}),alGetBooleanv:a=>{if(a(1))v().setUint8(a(1),0);return {value:0};},
  alGetFloat:a=>({double:a(0)===P.DOPPLER_FACTOR?globals.dopplerFactor:a(0)===P.DOPPLER_VELOCITY?globals.dopplerVelocity:a(0)===P.SPEED_OF_SOUND?globals.speedOfSound:0}),
  alGetFloatv:a=>{putF(a(1),a(0)===P.DOPPLER_FACTOR?globals.dopplerFactor:a(0)===P.DOPPLER_VELOCITY?globals.dopplerVelocity:globals.speedOfSound);return {value:0};},
  alGetDouble:a=>({double:0}),alGetDoublev:a=>{if(a(1))v().setFloat64(a(1),0,true);return {value:0};},
  // ---- listener ----
  alListenerf:a=>{if(a(0)===P.GAIN){listener.gain=asFloat(a(1));emit({op:'listener',gain:listener.gain});}return {value:0};},
  alListener3f:a=>{const x=[asFloat(a(1)),asFloat(a(2)),asFloat(a(3))];if(a(0)===P.POSITION){listener.position=x;emit({op:'listener',position:x});}else if(a(0)===P.VELOCITY)listener.velocity=x;return {value:0};},
  alListenerfv:a=>{const p=a(1);if(!p)return {value:0};if(a(0)===P.ORIENTATION){listener.orientation=[0,1,2,3,4,5].map(i=>f32(p+i*4));emit({op:'listener',orientation:listener.orientation});}
   else if(a(0)===P.POSITION){listener.position=vec(p);emit({op:'listener',position:listener.position});}else if(a(0)===P.VELOCITY)listener.velocity=vec(p);else if(a(0)===P.GAIN){listener.gain=f32(p);emit({op:'listener',gain:listener.gain});}return {value:0};},
  alListeneri:()=>({value:0}),
  alGetListenerf:a=>{putF(a(1),a(0)===P.GAIN?listener.gain:0);return {value:0};},
  alGetListener3f:a=>{const x=a(0)===P.VELOCITY?listener.velocity:listener.position;putF(a(1),x[0]);putF(a(2),x[1]);putF(a(3),x[2]);return {value:0};},
  alGetListenerfv:a=>{const x=a(0)===P.ORIENTATION?listener.orientation:a(0)===P.VELOCITY?listener.velocity:a(0)===P.GAIN?[listener.gain]:listener.position;x.forEach((y,i)=>putF(a(1)+i*4,y));return {value:0};},
  alGetListeneri:a=>{putI(a(1),0);return {value:0};},
  // ---- buffers ----
  alGenBuffers:a=>{each(a(0),a(1),()=>{});for(let i=0;i<a(0);i++){const id=nextBuffer++;buffers.set(id,{frames:0,frequency:22050,channels:1,bits:16,size:0});v().setUint32(a(1)+i*4,id,true);}return {value:0};},
  alDeleteBuffers:a=>{each(a(0),a(1),id=>{if(buffers.delete(id))emit({op:'deleteBuffer',buffer:id});});return {value:0};},
  alIsBuffer:a=>({value:buffers.has(a(0))?1:0}),
  alBufferData:a=>{const id=a(0),format=FORMATS[a(1)],data=a(2),size=a(3),frequency=a(4);const b=buffers.get(id);
   if(!b){fail(AL.INVALID_NAME);return {value:0};}if(!format||frequency<=0||size<0){fail(AL.INVALID_VALUE);return {value:0};}
   const [channels,bits]=format,frames=Math.floor(size/(channels*bits/8));Object.assign(b,{frames,frequency,channels,bits,size});stats.buffers++;stats.bytes+=size;
   // PCM to float planes for WebAudio (8-bit is unsigned, 16-bit signed little-endian).
   const planes=Array.from({length:channels},()=>new Float32Array(frames));const dv=v();
   if(bits===16)for(let f=0;f<frames;f++)for(let c=0;c<channels;c++)planes[c][f]=dv.getInt16(data+(f*channels+c)*2,true)/32768;
   else for(let f=0;f<frames;f++)for(let c=0;c<channels;c++)planes[c][f]=(dv.getUint8(data+f*channels+c)-128)/128;
   emit({op:'buffer',buffer:id,frequency,planes});return {value:0};},
  alGetBufferi:a=>{const b=buffers.get(a(0));if(!b){fail(AL.INVALID_NAME);return {value:0};}putI(a(2),{[P.FREQUENCY]:b.frequency,[P.BITS]:b.bits,[P.CHANNELS]:b.channels,[P.SIZE]:b.size}[a(1)]??0);return {value:0};},
  alGetBufferf:a=>{const b=buffers.get(a(0));putF(a(2),b&&a(1)===P.FREQUENCY?b.frequency:0);return {value:0};},
  // ---- sources ----
  alGenSources:a=>{const n=a(0);if(sources.size+n>maxSources){fail(AL.OUT_OF_MEMORY);return {value:0};}
   for(let i=0;i<n;i++){const id=nextSource++;sources.set(id,{...newSource(),id});v().setUint32(a(1)+i*4,id,true);}stats.sources=sources.size;return {value:0};},
  alDeleteSources:a=>{each(a(0),a(1),id=>{const s=sources.get(id);if(s){stop(s);sources.delete(id);emit({op:'deleteSource',source:id});}});stats.sources=sources.size;return {value:0};},
  alIsSource:a=>({value:sources.has(a(0))?1:0}),
  alSourcef:a=>{const s=source(a(0));if(s)setSourceF(s,a(1),asFloat(a(2)));return {value:0};},
  alSource3f:a=>{const s=source(a(0));if(s)setSource3(s,a(1),asFloat(a(2)),asFloat(a(3)),asFloat(a(4)));return {value:0};},
  alSourcefv:a=>{const s=source(a(0));if(s&&a(2)){if([P.POSITION,P.VELOCITY,P.DIRECTION].includes(a(1))){const x=vec(a(2));setSource3(s,a(1),...x);}else setSourceF(s,a(1),f32(a(2)));}return {value:0};},
  alSourcei:a=>{const s=source(a(0));if(s)setSourceI(s,a(1),a(2)|0);return {value:0};},
  alSource3i:a=>{const s=source(a(0));if(s)setSource3(s,a(1),a(2)|0,a(3)|0,a(4)|0);return {value:0};},
  alGetSourcei:a=>{const s=source(a(0));putI(a(2),s?getSourceI(s,a(1)):0);return {value:0};},
  alGetSourceiv:a=>{const s=source(a(0));putI(a(2),s?getSourceI(s,a(1)):0);return {value:0};},
  alGetSourcef:a=>{const s=source(a(0));putF(a(2),s?getSourceF(s,a(1)):0);return {value:0};},
  alGetSourcefv:a=>{const s=source(a(0));if(s&&a(2)){const x=a(1)===P.POSITION?s.position:a(1)===P.VELOCITY?s.velocity:a(1)===P.DIRECTION?s.direction:[getSourceF(s,a(1))];x.forEach((y,i)=>putF(a(2)+i*4,y));}return {value:0};},
  alSourcePlay:a=>{const s=source(a(0));if(s)play(s);return {value:0};},alSourceStop:a=>{const s=source(a(0));if(s)stop(s);return {value:0};},
  alSourcePause:a=>{const s=source(a(0));if(s)pause(s);return {value:0};},alSourceRewind:a=>{const s=source(a(0));if(s)rewind(s);return {value:0};},
  alSourcePlayv:a=>{each(a(0),a(1),id=>{const s=source(id);if(s)play(s);});return {value:0};},alSourceStopv:a=>{each(a(0),a(1),id=>{const s=source(id);if(s)stop(s);});return {value:0};},
  alSourcePausev:a=>{each(a(0),a(1),id=>{const s=source(id);if(s)pause(s);});return {value:0};},alSourceRewindv:a=>{each(a(0),a(1),id=>{const s=source(id);if(s)rewind(s);});return {value:0};},
  // Streaming (music, voice): queued buffers play back to back; processed ones can be unqueued and refilled.
  alSourceQueueBuffers:a=>{const s=source(a(0));if(!s)return {value:0};if(s.buffer&&!s.queue.length){s.queue=[s.buffer];}s.buffer=0;
   const added=[];each(a(1),a(2),id=>{if(buffers.has(id)){s.queue.push(id);added.push(id);}else fail(AL.INVALID_NAME);});
   if(s.state===AL.PLAYING&&added.length)emit({op:'queue',source:s.id,buffers:added});
   if(s.state===AL.STOPPED&&added.length&&s.processedBase>=s.queue.length-added.length){/* stays stopped until played again */}return {value:0};},
  alSourceUnqueueBuffers:a=>{const s=source(a(0));if(!s)return {value:0};settle(s);const n=a(1),done=processed(s);if(n>done){fail(AL.INVALID_VALUE);return {value:0};}
   const removed=s.queue.splice(0,n);removed.forEach((id,i)=>v().setUint32(a(2)+i*4,id,true));
   if(s.state===AL.PLAYING){s.offset=Math.max(0,elapsed(s)-removed.reduce((t,id)=>t+duration(id),0));s.startedAt=now();}
   if(s.state===AL.STOPPED)s.processedBase=Math.max(0,s.processedBase-n);emit({op:'unqueue',source:s.id,count:n});return {value:0};},
 };
 const addresses=new Map();
 const resolve=name=>{if(addresses.has(name))return addresses.get(name);const fn=fns[name];if(!fn)return 0;const address=register(name,fn);addresses.set(name,address);return address;};
 for(const name of OPENAL_FUNCTIONS)resolve(name);
 return {exports:Object.fromEntries(addresses),resolve,state:()=>({deviceOpen,current,buffers:buffers.size,sources:sources.size,listener,...stats}),
  // For tests: run any entry with an argument array.
  call:(name,args)=>fns[name](i=>args[i]>>>0)};
}
