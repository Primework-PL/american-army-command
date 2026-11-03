#!/usr/bin/env python3
"""Root helper for the admin console (installed as /opt/aac/bin/aac-control, run by aac-control.service when a
request appears in /opt/aac/control). Only whitelisted actions on aac-game@<id> units; requests are validated again
here, results go to /opt/aac/control/done/. The web process never runs systemctl with privileges itself."""
import json,os,re,shutil,subprocess,time
from pathlib import Path
CONTROL=Path('/opt/aac/control');SERVERS=Path('/opt/aac/servers');DONE=CONTROL/'done'
SID=re.compile(r'^[a-z0-9]{2,12}$');MAP=re.compile(r'^[A-Za-z0-9_]{2,40}$');BAD=set('\n\r="$`\\')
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
        elif act=='remove':
            if not env.exists():raise ValueError('no such server')
            p=run('disable','--now',unit);env.rename(env.with_suffix('.removed'));result.update(ok=p.returncode==0,out=p.stderr[-300:])
        else:raise ValueError('bad action')
        result.update(request=r)
    except Exception as e:result.update(ok=False,error=str(e))
    (DONE/req.name).write_text(json.dumps(result));req.unlink()
