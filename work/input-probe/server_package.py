"""The self-service server package for aao285.gg/downloads (owner, 7 Nov 2026: people run their own servers with full
control, so the package with the server, its configuration and the instructions must be complete and stay complete
whenever the server changes).

Two things are published under <downloads>/server/:
  aao285-server-<version>.zip   the dedicated server: aa-server.mjs and every module it imports (found by following
                                the imports from aa-server.mjs, so a new module is never forgotten), plus the files of
                                work/input-probe/server-package/ (README, start scripts, systemd unit, server.env
                                example, get-game-files.py). <version> = date + short hash of the contents: a changed
                                file = a new zip; nothing changes = nothing rebuilt.
  game-manifest.json            every file of the game root a server needs (path, size, sha256) and the URL base;
  game/<path>                   symlinks into the game root for exactly those files (nothing else of the game root
                                is reachable), so get-game-files.py downloads, resumes and verifies them one by one.
  server.json                   what the site, the launcher and the installer read: version, zip, sha256, size, the
                                manifest (files, bytes), built-at. Served with CORS for play (nginx snippet).

Runs inside the backend every 10 minutes (start_loop, like stable_downloads) and by hand:
  python3 server_package.py --downloads /var/www/aao285/downloads --game-root /opt/aac/game-root [--repo .]
Hashing 4 GB is cached in <downloads>/server/.hash-cache.json by (path, size, mtime). Standard library only.
"""
import argparse,hashlib,json,os,re,threading,time,zipfile
from pathlib import Path

HERE=Path(__file__).resolve().parent
PACKAGE_DIR_NAME='aao285-server'
ENTRY='aa-server.mjs'
# Game-root rules (docs/SERVER-HOSTING.md): what the engine reads at run time, nothing from the build or the logs.
TOP_KEEP_EXT=('.json','.ini','.bin','.wasm')
TOP_SKIP=re.compile(r'^(latest-engine-logs.*\.json|last-build\.json|pre-chunks\.wasm|startup-before-saveconfig\.wasm|.*\.prev|NEXT\.txt|.*-staged.*\.json|raw-files\.json\.bak)$')
DIR_KEEP_EXT=('.json','.bin','.wasm')
EXTRA_DIRS=('core-extra','engine-extra','launch','names','paths','reader','window','objects')
RAW_DIR='raw-files'

def sha256_of(p,chunk=1<<20):
    h=hashlib.sha256()
    with open(p,'rb') as f:
        for b in iter(lambda:f.read(chunk),b''):h.update(b)
    return h.hexdigest()

def code_files(repo=HERE):
    """aa-server.mjs and every local module it imports, transitively (relative './x.mjs' imports)."""
    seen={};todo=[Path(repo)/ENTRY]
    while todo:
        f=todo.pop()
        if f in seen or not f.exists():continue
        s=f.read_text(encoding='utf-8',errors='replace');seen[f]=f.stat().st_size
        for m in re.finditer(r"""(?:from\s*|import\s*\(\s*)['"](\./[^'"]+)['"]""",s):
            todo.append((f.parent/m.group(1)).resolve())
    return sorted(seen)

def module_dirs(game_root):
    """Directories of the game modules (game-modules.json 'name' -> lower-case directory) plus the fixed data dirs."""
    out=set(EXTRA_DIRS)
    try:
        for m in json.load(open(Path(game_root)/'game-modules.json')):
            n=str(m.get('name','')).lower()
            if n and (Path(game_root)/n).is_dir():out.add(n)
    except Exception:pass
    return sorted(d for d in out if (Path(game_root)/d).is_dir())

def game_files(game_root):
    """Relative paths (posix) of every file a server needs from the game root."""
    g=Path(game_root);out=[]
    for f in sorted(g.iterdir()):
        if f.is_file() and f.suffix.lower() in TOP_KEEP_EXT and not TOP_SKIP.match(f.name):out.append(f.name)
    for d in module_dirs(g):
        for f in sorted((g/d).rglob('*')):
            if f.is_file() and f.suffix.lower() in DIR_KEEP_EXT:out.append(f.relative_to(g).as_posix())
    raw=g/RAW_DIR
    if raw.is_dir():
        for f in sorted(raw.rglob('*')):
            if f.is_file() and not f.name.startswith('.'):out.append(f.relative_to(g).as_posix())
    return out

class HashCache:
    def __init__(self,path):
        self.path=Path(path);self.dirty=False
        try:self.data=json.load(open(self.path))
        except Exception:self.data={}
    def get(self,p):
        st=os.stat(p);k=str(p);e=self.data.get(k)
        if e and e['size']==st.st_size and e['mtime']==int(st.st_mtime):return e['sha256'],st.st_size
        h=sha256_of(p);self.data[k]={'size':st.st_size,'mtime':int(st.st_mtime),'sha256':h};self.dirty=True;return h,st.st_size
    def save(self):
        if not self.dirty:return
        tmp=self.path.with_suffix('.tmp');tmp.write_text(json.dumps(self.data));os.replace(tmp,self.path);self.dirty=False

def build(downloads,game_root,repo=HERE,base_url='https://aao285.gg/downloads/server',log=print,now=None):
    """Builds or refreshes <downloads>/server/. Returns the list of actions (empty = nothing changed)."""
    now=now or time.time();D=Path(downloads)/'server';D.mkdir(parents=True,exist_ok=True);os.chmod(D,0o755);acts=[]   # nginx (another user) must read it
    try:prev=json.load(open(D/'server.json'))
    except Exception:prev={}
    # ---- the server zip ----
    pkg_src=Path(repo)/'server-package';files=code_files(repo);extras=sorted(p for p in pkg_src.rglob('*') if p.is_file()) if pkg_src.is_dir() else []
    h=hashlib.sha256()
    for f in files+extras:h.update(f.name.encode()+b'\0'+f.read_bytes()+b'\0')
    code_hash=h.hexdigest()[:10];version=time.strftime('%Y.%m.%d',time.gmtime(now))+'-'+code_hash
    zip_name=f'aao285-server-{version}.zip'
    if prev.get('codeHash')!=code_hash or not (D/zip_name).exists():
        tmp=D/('.'+zip_name+'.tmp')
        with zipfile.ZipFile(tmp,'w',zipfile.ZIP_DEFLATED) as z:
            z.writestr(f'{PACKAGE_DIR_NAME}/VERSION',version+'\n')
            for f in files:z.write(f,f'{PACKAGE_DIR_NAME}/engine/{f.name}')
            for f in extras:z.write(f,f'{PACKAGE_DIR_NAME}/{f.relative_to(pkg_src).as_posix()}')
        os.chmod(tmp,0o644);os.replace(tmp,D/zip_name)
        for old in D.glob('aao285-server-*.zip'):
            if old.name!=zip_name:old.unlink()
        acts.append(f'built {zip_name} ({len(files)} modules, {len(extras)} package files)')
    else:version=prev.get('version',version)
    zip_path=D/zip_name
    # ---- the game manifest and the symlink farm ----
    cache=HashCache(D/'.hash-cache.json');g=Path(game_root);rel=game_files(g);entries=[];total=0
    for r in rel:
        sha,size=cache.get(g/r);entries.append({'path':r,'size':size,'sha256':sha});total+=size
    cache.save()
    man_hash=hashlib.sha256(json.dumps(entries,sort_keys=True).encode()).hexdigest()[:12]
    if (prev.get('game') or {}).get('hash')!=man_hash or not (D/'game-manifest.json').exists():
        farm=D/'game';farm.mkdir(exist_ok=True);os.chmod(farm,0o755);want={r for r in rel}
        for link in list(farm.rglob('*')):
            if link.is_symlink() and link.relative_to(farm).as_posix() not in want:link.unlink()
        for r in rel:
            link=farm/r
            if not link.parent.exists():
                link.parent.mkdir(parents=True,exist_ok=True)
                for q in list(link.parent.parents)[:len(r.split('/'))-1]+[link.parent]:os.chmod(q,0o755)
            target=(g/r).resolve()
            if link.is_symlink() and os.readlink(link)==str(target):continue
            if link.exists() or link.is_symlink():link.unlink()
            link.symlink_to(target)
        man={'version':man_hash,'base':base_url+'/game/','files':entries,'bytes':total,'count':len(entries),'builtAt':int(now)}
        tmp=D/'.game-manifest.json.tmp';tmp.write_text(json.dumps(man,indent=0));os.chmod(tmp,0o644);os.replace(tmp,D/'game-manifest.json')
        acts.append(f'game manifest {man_hash}: {len(entries)} files, {total/1e9:.2f} GB')
    # ---- server.json ----
    info={'version':version,'codeHash':code_hash,'zip':f'{base_url}/{zip_name}','zipName':zip_name,'sha256':sha256_of(zip_path),'size':zip_path.stat().st_size,
          'modules':sorted(f.name for f in files),'game':{'hash':man_hash,'manifest':base_url+'/game-manifest.json','files':len(entries),'bytes':total},
          'guide':'https://aao285.gg/host/','builtAt':int(now)}
    if {k:v for k,v in info.items() if k!='builtAt'}!={k:v for k,v in prev.items() if k!='builtAt'}:
        tmp=D/'.server.json.tmp';tmp.write_text(json.dumps(info,indent=1));os.chmod(tmp,0o644);os.replace(tmp,D/'server.json');acts.append('server.json updated')
    for a in acts:log('server package: '+a)
    return acts

def start_loop(downloads,game_root,every=600,log=print,first_after=120):
    if not game_root or not os.path.isdir(game_root) or not (os.path.isdir(downloads) and os.access(downloads,os.W_OK)):log(f'server package: loop off ({downloads}, {game_root})');return None
    def loop():
        time.sleep(first_after)
        while True:
            try:build(downloads,game_root,log=log)
            except Exception as e:log(f'server package: {e}')
            time.sleep(every)
    t=threading.Thread(target=loop,name='server-package',daemon=True);t.start();return t

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--downloads',default='/var/www/aao285/downloads');ap.add_argument('--game-root',default=os.environ.get('AAC_GAME_ROOT','/opt/aac/game-root'))
    ap.add_argument('--repo',default=str(HERE));ap.add_argument('--base-url',default='https://aao285.gg/downloads/server')
    a=ap.parse_args();acts=build(a.downloads,a.game_root,a.repo,a.base_url)
    print('nothing to do' if not acts else f'{len(acts)} change(s)')
