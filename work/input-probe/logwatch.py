"""aac-logwatch: Discord alerts from the logs (docs/LOGGING.md). A small process of its own, so it also sees the backend
or a game server going down.

It follows every /var/log/aao285/<service>/*.log file (aaolog format) and the state of the systemd units, and posts to
the staff alerts channel (webhook "staff" of outputs/discord.json = 🚨│staff-alerts, or AAC_ALERTS_WEBHOOK):
  - a FATAL line (a crash): at once, with a ping of the alert role (AAC_ALERTS_PING_ROLE, a key of discord.json roles;
    default dev);
  - an error burst: more than BURST_LIMIT ERROR lines of one service within a minute;
  - a game server that crashed or ended with an error (server.crash, server.exit, server.start_failed);
  - a new crash report from a player (client.crash_report);
  - a unit that is down for two checks in a row, that came back, or that systemd had to restart.
Limits: the same alert at most once in 10 minutes, at most 6 messages in 10 minutes in total; what was held back is
counted in the next message. Planned restarts: aac-safe-restart touches /run/aac-maintenance (AAC_MAINTENANCE_FILE);
for MAINTENANCE_SECONDS after that no unit alert is sent. Nothing here changes a server: it only reads logs and `systemctl show`.

  python3 logwatch.py                run (systemd unit aac-logwatch)
  python3 logwatch.py --dry-run      print the alerts instead of posting
  python3 logwatch.py --test         post one test message and exit"""
import argparse,glob,json,os,subprocess,sys,time,urllib.request,urllib.error
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
import aaolog
BURST_LIMIT=20;BURST_WINDOW=60;SAME_COOLDOWN=600;TOTAL_LIMIT=6;TOTAL_WINDOW=600;DOWN_CHECKS=2
CRASH_EVENTS=('server.crash','server.exit','server.start_failed','thread.crash')
MAINTENANCE_SECONDS=300
def maintenance(path=None,now=None):
 """True while a planned restart is running (aac-safe-restart touched the marker file in the last five minutes)."""
 try:return (now or time.time())-os.stat(path or os.environ.get('AAC_MAINTENANCE_FILE','/run/aac-maintenance')).st_mtime<MAINTENANCE_SECONDS
 except OSError:return False
DEFAULT_UNITS='aac-launcher,aac-game@pl1,aac-game@pl2,aac-dm-preview,aac-voice,aac-discord-bot'
RED=0xD9453B;ORANGE=0xE0922F;GREEN=0x4CAF6A
def cut(text,n):text=str(text or '');return text if len(text)<=n else text[:n-1]+'…'
class Tail:
 """New lines of the log files under a directory. Files that exist at the start are followed from their end; a file
 that appears later (or a rotated one's successor) is read from its beginning."""
 def __init__(self,directory,pattern='*/*.log'):self.directory=directory;self.pattern=pattern;self.files={};self.first=True
 def read(self):
  out=[]
  for path in sorted(glob.glob(os.path.join(self.directory,self.pattern))):
   try:st=os.stat(path)
   except OSError:continue
   ident=(st.st_ino,st.st_dev);f=self.files.get(path)
   if f is None or f['id']!=ident or st.st_size<f['pos']:
    f=self.files[path]={'id':ident,'pos':st.st_size if (self.first and f is None) else 0,'rest':b''}
   if st.st_size<=f['pos']:continue
   try:
    with open(path,'rb') as h:h.seek(f['pos']);data=h.read(4*1024*1024)
   except OSError:continue
   f['pos']+=len(data);data=f['rest']+data;lines=data.split(b'\n');f['rest']=lines.pop()
   for line in lines:
    try:r=json.loads(line)
    except ValueError:continue
    if isinstance(r,dict):out.append(r)
  self.first=False
  for path in [p for p in self.files if not os.path.exists(p)]:del self.files[path]
  return out
def unit_states(units):
 """{unit: (ActiveState, NRestarts)} from one `systemctl show`; {} when systemctl is not there (local runs)."""
 if not units:return {}
 try:out=subprocess.run(['systemctl','show','-p','Id,ActiveState,NRestarts','--',*[u if '.' in u else u+'.service' for u in units]],capture_output=True,text=True,timeout=10).stdout
 except (OSError,subprocess.SubprocessError):return {}
 states={}
 for block in out.strip().split('\n\n'):
  d=dict(x.split('=',1) for x in block.splitlines() if '=' in x)
  if d.get('Id'):states[d['Id'].removesuffix('.service')]=(d.get('ActiveState','unknown'),int(d.get('NRestarts') or 0))
 return states
class Watch:
 def __init__(self,post,now=time.time,ping=''):
  self.post=post;self.now=now;self.ping=ping;self.errors={};self.last={};self.sent=[];self.held=0;self.units={};self.bad={};self.fatal_at={}
 # --- limits
 def alert(self,key,title,text,color=RED,ping=False):
  now=self.now()
  self.sent=[t for t in self.sent if now-t<TOTAL_WINDOW]
  if now-self.last.get(key,-1e12)<SAME_COOLDOWN or len(self.sent)>=TOTAL_LIMIT:self.held+=1;return False
  self.last[key]=now;self.sent.append(now)
  if self.held:text+=f'\n(+{self.held} more alert(s) held back by the limits)';self.held=0
  self.post({'title':cut(title,240),'text':cut(text,1800),'color':color,'ping':self.ping if ping else ''});return True
 # --- log lines
 def line(self,r):
  level=r.get('level');event=str(r.get('event') or '');service=str(r.get('service') or '?');data=r.get('data') if isinstance(r.get('data'),dict) else {}
  if service=='logwatch':return
  where=f"{service} · {r.get('timestamp','')}"+(f" · session {r['session_id']}" if r.get('session_id') else '')+(f" · request {r['request_id']}" if r.get('request_id') else '')
  if level=='FATAL':
   self.fatal_at[service]=self.now()
   return self.alert(('fatal',service,event),f'💥 FATAL on {service}: {event}',f"{cut(r.get('message'),900)}\n{where}",RED,ping=True)
  # a crash writes its FATAL line and then the exit line: one alert, not two
  if event=='server.exit' and self.now()-self.fatal_at.get(service,-1e12)<60:return None
  if event in CRASH_EVENTS:
   return self.alert(('crash',service,event),f'💥 {service}: {event}',f"{cut(r.get('message'),900)}\n{where}",RED,ping=True)
  if event=='client.crash_report':
   return self.alert(('report',data.get('id') or r.get('session_id') or r.get('timestamp')),'🧾 New crash report from a player',f"{cut(r.get('message'),600)}\nplatform {r.get('platform')} · version {r.get('client_version') or '?'} · account {r.get('account_id') or '?'}\n{where}",ORANGE)
  if level=='ERROR':
   now=self.now();q=[t for t in self.errors.get(service,[]) if now-t<BURST_WINDOW];q.append(now);self.errors[service]=q
   if len(q)>BURST_LIMIT:
    return self.alert(('burst',service),f'🔥 Error burst on {service}: {len(q)} errors in a minute',f"last: {event}: {cut(r.get('message'),700)}\n{where}",ORANGE)
  return None
 # --- systemd units
 def states(self,states,planned=False):
  for unit,(state,restarts) in states.items():
   old=self.units.get(unit);self.units[unit]=(state,restarts)
   # a planned restart (aac-safe-restart): states are remembered, nothing is counted and nothing is sent
   if planned:self.bad.pop(unit,None);continue
   if state=='active':
    if self.bad.pop(unit,0)>=DOWN_CHECKS:self.alert(('up',unit),f'✅ {unit} is running again','',GREEN)
    elif old and restarts>old[1]:self.alert(('restart',unit),f'♻️ {unit} was restarted by systemd',f'{restarts-old[1]} restart(s) since the last check (it stopped by itself: a crash or an exit with an error). Look at its log.',ORANGE,ping=True)
   else:
    n=self.bad[unit]=self.bad.get(unit,0)+1
    # the first sight of a unit that is already down counts too (the watcher itself may have just started)
    if n==DOWN_CHECKS:self.alert(('down',unit),f'🛑 {unit} is DOWN ({state})','Two checks in a row. A planned restart shows here only when it takes longer than the checks.',RED,ping=True)
def webhook_url():
 """AAC_ALERTS_WEBHOOK, or the "staff" webhook of discord.json (the channel the backend's staff notices go to)."""
 url=os.environ.get('AAC_ALERTS_WEBHOOK','').strip();roles={}
 path=os.environ.get('AAC_DISCORD_JSON') or os.path.join(HERE,'..','..','outputs','discord.json')
 try:
  cfg=json.load(open(path,encoding='utf-8'));roles=cfg.get('roles') or {};w=(cfg.get('webhooks') or {}).get('staff') or {}
  if not url and w.get('id') and w.get('token'):url=f"https://discord.com/api/webhooks/{w['id']}/{w['token']}"
 except (OSError,ValueError):pass
 return url,str(roles.get(os.environ.get('AAC_ALERTS_PING_ROLE','dev')) or '')
def discord_post(url,alert,log=None):
 body={'username':'AAO285 Alerts','allowed_mentions':{'roles':[alert['ping']]} if alert.get('ping') else {'parse':[]},
       'content':f"<@&{alert['ping']}>" if alert.get('ping') else '','embeds':[{'title':alert['title'],'description':alert.get('text') or '','color':alert.get('color',RED)}]}
 req=urllib.request.Request(url,data=json.dumps(body).encode(),method='POST',headers={'Content-Type':'application/json','User-Agent':'AAO285Bot (https://aao285.gg, 1.0)'})
 for attempt in range(3):
  try:urllib.request.urlopen(req,timeout=10).read();return True
  except urllib.error.HTTPError as e:
   if e.code==429:
    try:wait=float(json.loads(e.read() or b'{}').get('retry_after') or 2)
    except ValueError:wait=2
    time.sleep(min(30,wait));continue
   if log:log.warn('alert.post_failed',f'Discord answered {e.code}',{'title':alert['title']})
   return False
  except (OSError,ValueError) as e:
   if log:log.warn('alert.post_failed',str(e),{'title':alert['title']})
   time.sleep(2)
 return False
def main():
 p=argparse.ArgumentParser();p.add_argument('--dry-run',action='store_true');p.add_argument('--test',action='store_true')
 p.add_argument('--dir',default=os.environ.get('AAC_LOG_DIR') or '/var/log/aao285');p.add_argument('--interval',type=float,default=5.0)
 a=p.parse_args();log=aaolog.Logger('logwatch',directory=a.dir if os.path.isdir(a.dir) else '');url,ping=webhook_url()
 units=[u.strip() for u in os.environ.get('AAC_WATCH_UNITS',DEFAULT_UNITS).split(',') if u.strip()]
 def post(alert):
  log.info('alert.sent',alert['title'],{'text':alert.get('text'),'ping':bool(alert.get('ping'))})
  if a.dry_run or not url:print(json.dumps(alert,ensure_ascii=False),flush=True)
  else:discord_post(url,alert,log)
 if a.test:
  post({'title':'🧪 AAO285 alerts: test message','text':'aac-logwatch can post here. Nobody was pinged.','color':GREEN,'ping':''});return
 if not url and not a.dry_run:log.warn('alert.no_webhook','no alerts webhook (AAC_ALERTS_WEBHOOK or discord.json webhooks.staff): alerts are only printed')
 w=Watch(post,ping=ping);tail=Tail(a.dir);last_units=0.0
 log.info('logwatch.start','watching '+a.dir,{'units':units,'webhook':bool(url),'ping':bool(ping),'dry_run':a.dry_run})
 while True:
  try:
   for r in tail.read():w.line(r)
   if time.time()-last_units>=15:last_units=time.time();w.states(unit_states(units),planned=maintenance())
  except Exception as e:log.exception('logwatch.error',str(e),e)
  time.sleep(a.interval)
if __name__=='__main__':
 try:main()
 except KeyboardInterrupt:pass
