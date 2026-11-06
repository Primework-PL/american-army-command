#!/usr/bin/env python3
"""Root helper for the admin console (installed as /opt/aac/bin/aac-control, run by aac-control.service when a
request appears in /opt/aac/control). Only whitelisted actions on aac-game@<id> units; requests are validated again
here, results go to /opt/aac/control/done/. The web process never runs systemctl with privileges itself."""
import json,os,re,shutil,subprocess,time
from pathlib import Path
CONTROL=Path('/opt/aac/control');SERVERS=Path('/opt/aac/servers');DONE=CONTROL/'done'
SID=re.compile(r'^[a-z0-9]{2,12}$');MM_ID=re.compile(r'^mm[0-9]{1,2}$');MM_NAME=re.compile(r'^AAO285\.gg \| Ranked (1v1|4v4|5v5) #\d{1,9}$');MAP=re.compile(r'^[A-Za-z0-9_]{2,40}$');BAD=set('\n\r="$`\\')
def run(*a):return subprocess.run(['systemctl',*a],capture_output=True,text=True,timeout=60)
DONE.mkdir(parents=True,exist_ok=True)
for req in sorted(CONTROL.glob('*.json')):
    result={'at':int(time.time())}
    try:
        r=json.loads(req.read_text());act=r.get('action');sid=str(r.get('id',''))
        if not SID.match(sid):raise ValueError('bad id')
        env=SERVERS/f'{sid}.env';unit=f'aac-game@{sid}'
        if act in ('start','stop','restart'):
            if not env.exists():raise ValueError('no such server')
            p=run(act,unit);result.update(ok=p.returncode==0,out=p.stderr[-300:])
        elif act=='create':
            mp,name=str(r.get('map','')),str(r.get('name',''))
            if not MAP.match(mp) or not name.strip() or any(c in BAD for c in name) or len(name)>60:raise ValueError('bad map or name')
            if env.exists():raise ValueError('server id already used')
            # /opt/aac/servers belongs to aac: never follow a link planted there (O_NOFOLLOW, O_EXCL), so this root
            # helper cannot be made to write or chown a file elsewhere.
            if env.is_symlink():raise ValueError('server id already used')
            fd=os.open(env,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW,0o644)
            with os.fdopen(fd,'w') as f:f.write(f'AAC_MAP={mp}\nAAC_NAME={name}\n')
            import pwd,grp;os.chown(env,pwd.getpwnam('aac').pw_uid,grp.getgrnam('aac').gr_gid,follow_symlinks=False)
            p=run('enable','--now',unit);result.update(ok=p.returncode==0,out=p.stderr[-300:])
        elif act=='match':
            # Ranked match server (matchmaking.py PoolAllocator): only the reserved ids mm1..mm99. Every value is checked
            # here again; the .env is rewritten from scratch (old one unlinked, then O_EXCL|O_NOFOLLOW, root:aac 0640) and
            # the unit restarted with it.
            if not MM_ID.match(sid):raise ValueError('not a match server id')
            mp,name=str(r.get('map','')),str(r.get('name',''))
            if not MAP.match(mp) or not MM_NAME.match(name):raise ValueError('bad map or name')
            vals={'AAC_MAP':mp,'AAC_NAME':name,'AAC_MATCH_ID':str(r.get('matchId','')),'AAC_MATCH_KEY':str(r.get('matchKey','')),
                  'AAC_GAME_PASSWORD':str(r.get('password','')),'AAC_TIME_LIMIT':str(r.get('timeLimit','')),'AAC_ROUNDS':str(r.get('rounds','')),
                  'AAC_TEAM_SIZE':str(r.get('teamSize','')),'AAC_MAX_PLAYERS':str(r.get('maxPlayers','')),'AAC_CONTROL_PORT':str(r.get('controlPort','')),
                  # fixed for every match server: the in-game Score table (AAO285UI) and no badge groups on the stock scoreboard
                  'AAC_GAME_UI':'0','AAC_BADGE_GROUPS':'dev=1,owner=1,rank=0','AAC_BADGE_SYNC':'0'}
            checks={'AAC_MATCH_ID':r'^\d{1,9}$','AAC_MATCH_KEY':r'^[0-9a-f]{32}$','AAC_GAME_PASSWORD':r'^[0-9a-f]{8,16}$','AAC_TIME_LIMIT':r'^([1-9]|[1-5][0-9]|60)$',
                    'AAC_ROUNDS':r'^([1-9]|[12][0-9]|30)$','AAC_TEAM_SIZE':r'^[1-8]$','AAC_MAX_PLAYERS':r'^([2-9]|1[0-6])$','AAC_CONTROL_PORT':r'^188[1-9][0-9]$'}
            for k,rx in checks.items():
                if not re.match(rx,vals[k]):raise ValueError('bad '+k)
            if env.is_symlink() or (env.exists() and not env.is_file()):raise ValueError('bad env file')
            if env.exists():env.unlink()
            fd=os.open(env,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW,0o640)
            with os.fdopen(fd,'w') as f:f.write(''.join(f'{k}={v}\n' for k,v in vals.items()))
            import grp;os.chown(env,0,grp.getgrnam('aac').gr_gid,follow_symlinks=False)
            p=run('restart',unit);result.update(ok=p.returncode==0,out=p.stderr[-300:])
        elif act=='matchstop':
            if not MM_ID.match(sid):raise ValueError('not a match server id')
            p=run('stop',unit);result.update(ok=p.returncode==0,out=p.stderr[-300:])
        elif act=='remove':
            if not env.exists():raise ValueError('no such server')
            p=run('disable','--now',unit);env.rename(env.with_suffix('.removed'));result.update(ok=p.returncode==0,out=p.stderr[-300:])
        else:raise ValueError('bad action')
        result.update(request=r)
    except Exception as e:result.update(ok=False,error=str(e))
    (DONE/req.name).write_text(json.dumps(result));req.unlink()
