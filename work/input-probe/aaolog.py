"""AAO285 shared log format, server side (docs/LOGGING-PLAN.md, docs/LOGGING.md). The same format and the same masking
rules live in aaolog.mjs (Node game servers, Discord bot, browser, Electron); aaolog-vectors.json holds the cases both
must pass.

One event = one JSON line:
 timestamp (UTC, ISO 8601, ms), level (DEBUG INFO WARN ERROR FATAL), platform, service, client_version, session_id,
 request_id, account_id, event (dotted name: http.request, auth.login_failed ...), message, data.
Empty optional fields are left out.

Where lines go: with AAC_LOG_DIR set (the VDS: /var/log/aao285) into <dir>/<service>/<stream>.log, rotated by logrotate
(the file is reopened by itself when it was moved away); ERROR and FATAL also go to stderr, so the journal still shows
them. Without AAC_LOG_DIR (local runs, tests) every line goes to stdout.

Privacy: every string and every data key passes mask() before it is written: passwords, tokens, cookies, keys and codes
become ***, e-mail addresses keep the first letter and the domain (k***@example.com). Logging never raises."""
import datetime,json,math,os,re,sys,threading,time,traceback
LEVELS={'DEBUG':10,'INFO':20,'WARN':30,'ERROR':40,'FATAL':50}
MAX_STRING=2000;MAX_ITEMS=100;MAX_DEPTH=6;MAX_LINE=16384
# data keys whose value is never written
SECRET_KEY=re.compile(r'passw(or)?d|passwd|(^|[-_.])pass$|^pwd$|secret|token|cookie|authorization|^auth$|signature|(api|server|tracker|private|host|admin)[-_]?key|^key$|(login|auth|reset|verify|confirm|invite|step[-_]?up)[-_]?code|^otp$',re.I)
_EMAIL=re.compile(r'([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})')
_BEARER=re.compile(r'\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+',re.I)
_PAIR=re.compile(r'\b((?:[A-Za-z]+_)*(?:password|passwd|pwd|token|secret|key|code|sig|signature))=([^&\s"\';]+)',re.I)
_COOKIE=re.compile(r'\b((?:Set-)?Cookie)\s*:\s*[^\r\n]+',re.I)
_ID=re.compile(r'[A-Za-z0-9_-]{8,64}')
def valid_id(value):
 """A session or request ID that came from outside (X-AAO-Session): letters, digits, - and _, 8 to 64 characters."""
 return isinstance(value,str) and _ID.fullmatch(value) is not None
def scrub(text):
 """Secrets and e-mail addresses inside free text (messages, URLs, stack traces)."""
 text=_COOKIE.sub(lambda m:m.group(1)+': ***',text);text=_BEARER.sub(lambda m:m.group(1)+' ***',text)
 text=_PAIR.sub(lambda m:m.group(1)+'=***',text);return _EMAIL.sub(lambda m:m.group(1)+'***@'+m.group(2),text)
def _text(value):
 value=scrub(value);return value if len(value)<=MAX_STRING else value[:MAX_STRING]+'...(+%d)'%(len(value)-MAX_STRING)
def mask(value,depth=0):
 """A copy of value that is safe to write: secret keys blanked, strings scrubbed and cut, containers bounded."""
 if value is None or isinstance(value,bool):return value
 if isinstance(value,int):return value
 if isinstance(value,float):return value if math.isfinite(value) else str(value)
 if isinstance(value,str):return _text(value)
 if isinstance(value,(bytes,bytearray,memoryview)):return '<%d bytes>'%len(value)
 if depth>=MAX_DEPTH:return '<depth>'
 if isinstance(value,dict):
  out={}
  for i,(k,v) in enumerate(value.items()):
   if i>=MAX_ITEMS:out['...']='+%d'%(len(value)-MAX_ITEMS);break
   k=str(k);out[k]='***' if SECRET_KEY.search(k) and v is not None and v is not False and v!='' else mask(v,depth+1)
  return out
 if isinstance(value,(list,tuple,set,frozenset)):
  items=list(value);out=[mask(v,depth+1) for v in items[:MAX_ITEMS]]
  if len(items)>MAX_ITEMS:out.append('...+%d'%(len(items)-MAX_ITEMS))
  return out
 if isinstance(value,BaseException):return error_data(value)
 return _text(str(value))
def error_data(error):
 """An exception as data: type, message and the stack (scrubbed like every other text)."""
 stack=''.join(traceback.format_exception(type(error),error,error.__traceback__))
 return {'type':type(error).__name__,'message':_text(str(error)),'stack':_text(stack)}
def timestamp(now=None):
 now=time.time() if now is None else now;ms=int(round(now*1000))
 return datetime.datetime.fromtimestamp(ms//1000,datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S')+'.%03dZ'%(ms%1000)
def record(level,event,message='',data=None,*,platform='server',service='',client_version=None,session_id=None,request_id=None,account_id=None,now=None):
 """The event as an ordered dict in the shared format (already masked)."""
 r={'timestamp':timestamp(now),'level':level if level in LEVELS else 'INFO','platform':str(platform),'service':str(service)}
 for k,v in (('client_version',client_version),('session_id',session_id),('request_id',request_id),('account_id',account_id)):
  if v not in (None,''):r[k]=_text(str(v))[:128]
 r['event']=str(event)[:128];r['message']=_text(str(message or ''))
 if data not in (None,{},[]):r['data']=mask(data)
 return r
def encode(r):
 """One line, never longer than MAX_LINE: oversized data is replaced by a note about its size."""
 line=json.dumps(r,ensure_ascii=False,separators=(',',':'),default=str)
 if len(line)>MAX_LINE:
  r=dict(r);r['data']={'truncated':True,'size':len(line)};line=json.dumps(r,ensure_ascii=False,separators=(',',':'),default=str)
 return line+'\n'
class _File:
 """Append-only log file that survives logrotate: when the path no longer points at the open file (checked at most
 once a second), it is opened again."""
 def __init__(self,path):self.path=path;self.f=None;self.id=None;self.checked=0.0;self.lock=threading.Lock()
 def write(self,line):
  with self.lock:
   now=time.monotonic()
   if self.f is None or now-self.checked>=1:
    self.checked=now
    try:st=os.stat(self.path);same=self.f is not None and (st.st_ino,st.st_dev)==self.id
    except OSError:same=False
    if not same:
     if self.f is not None:
      try:self.f.close()
      except OSError:pass
     os.makedirs(os.path.dirname(self.path),exist_ok=True)
     self.f=open(self.path,'a',encoding='utf-8',newline='\n');st=os.fstat(self.f.fileno());self.id=(st.st_ino,st.st_dev)
   self.f.write(line);self.f.flush()
_FILES={};_FILES_LOCK=threading.Lock()
def _file(path):
 with _FILES_LOCK:
  if path not in _FILES:_FILES[path]=_File(path)
  return _FILES[path]
_CTX=threading.local()
def bind(**fields):
 """Fields for every line this thread writes from now on (one HTTP request = one thread): session_id, request_id,
 account_id, client_version, platform. None removes a field."""
 d=getattr(_CTX,'fields',None)
 if d is None:d=_CTX.fields={}
 for k,v in fields.items():
  if v in (None,''):d.pop(k,None)
  else:d[k]=v
def unbind():_CTX.fields={}
def bound():return dict(getattr(_CTX,'fields',None) or {})
_SAFE=re.compile(r'[^A-Za-z0-9_.-]')
class Logger:
 def __init__(self,service,stream='app',platform='server',version=None,directory=None,level=None,out=None):
  self.service=_SAFE.sub('_',str(service));self.stream_name=_SAFE.sub('_',str(stream));self.platform=platform;self.version=version
  self.directory=os.environ.get('AAC_LOG_DIR','') if directory is None else directory
  self.level=LEVELS.get(str(level or os.environ.get('AAC_LOG_LEVEL','INFO')).upper(),20);self.out=out
 def stream(self,name):
  """The same service writing to another file: LOG.stream('security') -> <dir>/<service>/security.log."""
  return Logger(self.service,name,self.platform,self.version,self.directory,None,self.out)._level(self.level)
 def _level(self,level):self.level=level;return self
 def path(self):return os.path.join(self.directory,self.service,self.stream_name+'.log') if self.directory else ''
 def log(self,level,event,message='',data=None,**fields):
  try:
   if LEVELS.get(level,20)<self.level:return None
   f={'platform':self.platform,'client_version':self.version,**bound(),**{k:v for k,v in fields.items() if v is not None}}
   r=record(level,event,message,data,service=self.service,platform=f.get('platform') or self.platform,client_version=f.get('client_version'),
            session_id=f.get('session_id'),request_id=f.get('request_id'),account_id=f.get('account_id'),now=f.get('now'))
   line=encode(r)
   if self.out is not None:self.out.write(line);getattr(self.out,'flush',lambda:None)()
   elif self.directory:
    _file(self.path()).write(line)
    if LEVELS[r['level']]>=40:sys.stderr.write(line);sys.stderr.flush()
   else:sys.stdout.write(line);sys.stdout.flush()
   return r
  except Exception as error:
   # a broken disk or a strange value must never take the request down with it
   try:sys.stderr.write('aaolog: %s %s (%s: %s)\n'%(level,str(event)[:128],type(error).__name__,error));sys.stderr.flush()
   except Exception:pass
   return None
 def debug(self,event,message='',data=None,**f):return self.log('DEBUG',event,message,data,**f)
 def info(self,event,message='',data=None,**f):return self.log('INFO',event,message,data,**f)
 def warn(self,event,message='',data=None,**f):return self.log('WARN',event,message,data,**f)
 def error(self,event,message='',data=None,**f):return self.log('ERROR',event,message,data,**f)
 def fatal(self,event,message='',data=None,**f):return self.log('FATAL',event,message,data,**f)
 def exception(self,event,message='',error=None,data=None,level='ERROR',**f):
  """An error with its stack trace: call inside except, or pass the exception."""
  error=error if error is not None else sys.exc_info()[1];d=dict(data or {})
  if error is not None:d['error']=error_data(error)
  return self.log(level,event,message or (str(error) if error is not None else ''),d,**f)
