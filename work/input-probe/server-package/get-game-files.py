#!/usr/bin/env python3
"""Downloads (or checks) the America's Army 2.8.5 game files an AAO285 server needs, from aao285.gg.

  python3 get-game-files.py                 # into ./game (about 4.4 GB), resumes where it stopped, verifies SHA-256
  python3 get-game-files.py --check         # only verify what is there, download nothing
  python3 get-game-files.py --dir /srv/aao285/game --jobs 6
  python3 get-game-files.py --from /path/to/another/game   # copy from a game root you already have (no download)

The list of files (game-manifest.json) comes from https://aao285.gg/downloads/server/ and changes only when the game
root on aao285.gg changes; run this again after a server update to get what is new. The files are the ones the U.S.
Army released free of charge in 2009 plus the AAO285 engine build (startup.wasm and the module data). Python 3.8+,
nothing to install. Interrupt with Ctrl-C and run again: finished files are kept, half files are resumed.
"""
import argparse,hashlib,json,os,shutil,sys,threading,time,urllib.request,urllib.error,urllib.parse
from queue import Queue

DEFAULT_MANIFEST='https://aao285.gg/downloads/server/game-manifest.json'
UA='AAO285-server-installer/1.0 (+https://aao285.gg/host/)'

def sha256_of(p):
    h=hashlib.sha256()
    with open(p,'rb') as f:
        for b in iter(lambda:f.read(1<<20),b''):h.update(b)
    return h.hexdigest()

def fetch_json(url):
    with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':UA,'Cache-Control':'no-cache'}),timeout=60) as r:return json.loads(r.read())

def download(url,dest,size,sha,tries=5):
    """Resumable download to dest.part, verified, then renamed. Returns True when the file is right."""
    part=dest+'.part';os.makedirs(os.path.dirname(dest) or '.',exist_ok=True)
    for attempt in range(1,tries+1):
        have=os.path.getsize(part) if os.path.exists(part) else 0
        if have>size:os.remove(part);have=0
        try:
            if have<size or not os.path.exists(part):  # also empty (0-byte) files, else .part never exists
                req=urllib.request.Request(url,headers={'User-Agent':UA,**({'Range':f'bytes={have}-'} if have else {})})
                with urllib.request.urlopen(req,timeout=120) as r,open(part,'ab' if have and r.status==206 else 'wb') as f:
                    if have and r.status!=206:have=0
                    for b in iter(lambda:r.read(1<<20),b''):f.write(b)
            if os.path.getsize(part)!=size:raise OSError(f'size {os.path.getsize(part)} != {size}')
            if sha256_of(part)!=sha:os.remove(part);raise OSError('checksum mismatch, downloading again')
            os.replace(part,dest);return True
        except (urllib.error.URLError,OSError) as e:
            if attempt==tries:print(f'\n  FAILED {dest}: {e}',file=sys.stderr);return False
            time.sleep(min(30,2**attempt))
    return False

def main():
    ap=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--dir',default='game',help='where the game files go (default ./game)')
    ap.add_argument('--manifest',default=DEFAULT_MANIFEST,help='manifest URL or a local file')
    ap.add_argument('--jobs',type=int,default=4,help='parallel downloads (default 4)')
    ap.add_argument('--check',action='store_true',help='verify only, download nothing')
    ap.add_argument('--from',dest='src',help='copy the files from this game root instead of downloading')
    a=ap.parse_args()
    man=json.load(open(a.manifest)) if os.path.exists(a.manifest) else fetch_json(a.manifest)
    files=man['files'];base=man['base'];total=man.get('bytes') or sum(f['size'] for f in files)
    print(f"AAO285 game files: {len(files)} files, {total/1e9:.2f} GB, manifest {man.get('version','?')} -> {os.path.abspath(a.dir)}")
    todo=[];ok=0;bad=0;t0=time.time()
    for f in files:
        dest=os.path.join(a.dir,*f['path'].split('/'))
        if os.path.exists(dest) and os.path.getsize(dest)==f['size']:
            if a.check:
                if sha256_of(dest)==f['sha256']:ok+=1
                else:bad+=1;print('  wrong checksum:',f['path'])
            else:ok+=1
            continue
        if a.check:bad+=1;print('  missing:',f['path']);continue
        todo.append((f,dest))
    if a.check:
        print(f'checked: {ok} ok, {bad} missing or wrong');sys.exit(1 if bad else 0)
    need=sum(f['size'] for f,_ in todo)
    if not todo:print('everything is already there');return
    print(f'{len(todo)} files to get, {need/1e9:.2f} GB')
    if a.src:
        for f,dest in todo:
            s=os.path.join(a.src,*f['path'].split('/'))
            if os.path.exists(s) and os.path.getsize(s)==f['size'] and sha256_of(s)==f['sha256']:
                os.makedirs(os.path.dirname(dest) or '.',exist_ok=True);shutil.copyfile(s,dest);ok+=1
            else:bad+=1;print('  not in --from or different:',f['path'])
        print(f'copied {ok-len(files)+len(todo)}, problems {bad}');sys.exit(1 if bad else 0)
    q=Queue();done={'n':0,'bytes':0,'fail':0};lock=threading.Lock()
    for item in todo:q.put(item)
    def worker():
        while True:
            try:f,dest=q.get_nowait()
            except Exception:return
            # quote the path: names like "Help/Official U.S. Army Web Site.url" have spaces (http.client refuses them)
            try:good=download(base+urllib.parse.quote(f['path']),dest,f['size'],f['sha256'])
            except Exception as e:print(f"\n{f['path']}: {e}",file=sys.stderr);good=False
            with lock:
                done['n']+=1;done['bytes']+=f['size'] if good else 0;done['fail']+=0 if good else 1
                el=max(1e-6,time.time()-t0);print(f"\r  {done['n']}/{len(todo)}  {done['bytes']/1e9:.2f}/{need/1e9:.2f} GB  {done['bytes']/el/1e6:.1f} MB/s   {f['path'][:60]:60}",end='',flush=True)
            q.task_done()
    ts=[threading.Thread(target=worker,daemon=True) for _ in range(max(1,a.jobs))]
    for t in ts:t.start()
    try:
        for t in ts:t.join()
    except KeyboardInterrupt:print('\ninterrupted: run again to resume');sys.exit(130)
    print()
    if done['fail']:print(f"{done['fail']} file(s) failed: run again");sys.exit(1)
    print(f'done in {time.time()-t0:.0f} s: the game files are complete. Start the server (README.md).')

if __name__=='__main__':main()
