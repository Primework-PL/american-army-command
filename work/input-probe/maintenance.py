"""Update / maintenance announcement (owner, 4 Nov; docs/UPDATES-PLAN.md step 1).

Staff start it in the admin console (Servers > Announce update): N minutes (1-30), an optional note, and whether the
public game servers restart at the end. From then on:
- every game server shows it in game (AdminSay through its control channel): at the start and at 5 min, 3 min, 1 min,
  30 s and 10 s before the end: "UPDATE: this server restarts in 4 min. Rejoin afterwards ...";
- every open launcher shows a bar with the countdown (the /api/servers answer carries it) and the lobby chat gets one
  announcement line;
- matchmaking starts no new queue entries (a player can still finish the match he is in);
- at the end the public servers (not the ones hosting a running ranked match: those finish their match first and
  restart when it is over) restart through aac-control, and are listed again about 30 s later.
Cancel stops all of it (servers get "update cancelled"). The state survives a restart of the launcher process.
"""
import json,os,threading,time

MARKS=(300,180,60,30,10)


def fmt_left(s):
    s=max(0,int(round(s)))
    if s>=60:m=(s+30)//60;return f'{m} min'
    return f'{s} s'


class MaintenanceError(Exception):
    def __init__(self,status,message):super().__init__(message);self.status=status


class Maintenance:
    def __init__(self,path,admin=None,chat=None,mm=None,log=print,clock=time.time):
        self.path=path;self.admin=admin;self.chat=chat;self.mm=mm;self.log=log;self.clock=clock;self.lock=threading.Lock()
        self.state=None;self.thread=None
        try:
            with open(path) as f:self.state=json.load(f) or None
        except (OSError,ValueError):self.state=None

    def _save(self):
        if not self.path:return
        tmp=self.path+'.tmp'
        with open(tmp,'w') as f:json.dump(self.state,f)
        os.replace(tmp,self.path)

    # ---------- servers ----------
    def server_ids(self):
        d=getattr(self.admin,'servers_dir',None)
        try:return sorted(p.stem for p in d.glob('*.env')) if d else []
        except OSError:return []

    def busy_servers(self):
        """Servers hosting a ranked match that has not ended: they finish it before they restart."""
        out=set()
        try:
            ms=(self.mm.data.get('matches') or {}) if self.mm else {}
            for m in (ms.values() if isinstance(ms,dict) else ms):
                if m.get('status') in ('starting','live','veto','ready') and isinstance(m.get('server'),dict) and m['server'].get('id'):out.add(m['server']['id'])
        except Exception:pass
        return out

    def say(self,text):
        for sid in self.server_ids():
            try:self.admin._channel(sid,{'action':'say','text':text,'by':'AAO285'})
            except Exception as e:self.log('maintenance: say',sid,str(e)[:120])

    # ---------- staff ----------
    def start(self,minutes,note,restart,by):
        try:minutes=float(minutes)
        except (TypeError,ValueError):raise MaintenanceError(400,'Minutes: 1 to 30')
        if not 1<=minutes<=30:raise MaintenanceError(400,'Minutes: 1 to 30')
        note=' '.join(str(note or '').split())[:120]
        now=self.clock()
        with self.lock:
            self.state={'at':int(now+minutes*60),'started':int(now),'note':note,'restart':bool(restart),'by':str(by),'marks':[],'done':False,'restarted':[]}
            self._save()
        left=fmt_left(minutes*60)
        self.say(f'UPDATE: this server restarts in {left}. Rejoin afterwards (the AAO285 launcher updates itself).'+(f' {note}' if note else '') if restart
                 else f'UPDATE in {left}: please update the AAO285 launcher after your round.'+(f' {note}' if note else ''))
        if self.chat:
            try:self.chat.announce(f'Update in {left}: game servers restart'+(' at the end' if restart else ' later')+'. Your launcher updates itself.'+(f' {note}' if note else ''))
            except Exception as e:self.log('maintenance: chat',str(e)[:120])
        d=getattr(self.admin,'discord',None)
        if d:
            try:d.maintenance(('Game servers restart' if restart else 'Launcher update')+(f': {note}' if note else '.'),at=self.state['at'])
            except Exception as e:self.log('maintenance: discord',str(e)[:120])
        self.ensure_thread();return self.public()

    def cancel(self,by):
        with self.lock:
            had=self.state and not self.state.get('done')
            self.state=None;self._save()
        if had:self.say('The announced update is cancelled. Play on.')
        return {'ok':True}

    # ---------- everyone ----------
    def active(self):
        s=self.state;return bool(s and not s.get('done') and s['at']>self.clock()-5)

    def public(self):
        s=self.state
        if not s:return None
        left=s['at']-self.clock()
        if s.get('done') and left<-180:return None
        return {'at':s['at'],'secondsLeft':max(0,int(left)),'note':s.get('note',''),'restart':s.get('restart',False),'done':bool(s.get('done'))}

    def check_queue(self):
        if self.active():
            raise MaintenanceError(503,f'An update starts in {fmt_left(self.state["at"]-self.clock())}: new matches start after it.')

    # ---------- the countdown ----------
    def tick(self):
        s=self.state
        if not s:return
        left=s['at']-self.clock()
        if not s.get('done'):
            for m in MARKS:
                if left<=m and m not in s['marks'] and s['at']-s['started']>m+5:
                    s['marks'].append(m);self._save()
                    self.say(f'UPDATE: this server restarts in {fmt_left(m)}. Rejoin afterwards.' if s.get('restart') else f'UPDATE in {fmt_left(m)}.')
                    break
            if left<=0:
                s['done']=True;busy=self.busy_servers()
                if s.get('restart'):
                    for sid in self.server_ids():
                        if sid in busy:continue
                        try:self.admin._control('restart',sid,'maintenance');s['restarted'].append(sid)
                        except Exception as e:self.log('maintenance: restart',sid,str(e)[:120])
                    s['waiting']=sorted(busy)
                self._save();self.log('maintenance: done, restarted',s.get('restarted'),'waiting for matches',s.get('waiting'))
        elif s.get('restart') and s.get('waiting'):
            # servers that hosted a ranked match restart once their match is over
            busy=self.busy_servers()
            for sid in list(s['waiting']):
                if sid not in busy:
                    try:self.admin._control('restart',sid,'maintenance');s['restarted'].append(sid)
                    except Exception as e:self.log('maintenance: restart',sid,str(e)[:120])
                    s['waiting'].remove(sid);self._save()

    def ensure_thread(self):
        if self.thread and self.thread.is_alive():return
        def loop():
            while True:
                try:self.tick()
                except Exception as e:self.log('maintenance tick',str(e)[:200])
                time.sleep(2)
        self.thread=threading.Thread(target=loop,daemon=True,name='maintenance');self.thread.start()
