"""Stable download names for aao285.gg ("AAO285 Launcher.zip" = Windows 10-11 installer + Classic for XP-8 inside,
macOS / Linux symlinks, stable.json with the SHA-256): built from latest.json in the downloads folder. Called every
5 minutes by serve-isolated.py (the backend runs as user aac, which owns /var/www/aao285/downloads), and by
deploy/downloads/stable-downloads.py by hand. Nothing is rebuilt when the versions did not change. See docs in that script."""
import json,os,hashlib,zipfile,tempfile,time,threading
DEFAULT_DIR='/var/www/aao285/downloads'
def sha(p):
    h=hashlib.sha256()
    with open(p,'rb') as f:
        for b in iter(lambda:f.read(1<<20),b''):h.update(b)
    return h.hexdigest()
def base(u):return os.path.basename(u or '')
def run(D=DEFAULT_DIR,log=print):
    """Rebuilds what changed; returns the list of actions (empty = nothing to do)."""
    try:L=json.load(open(os.path.join(D,'latest.json')))
    except Exception as e:log(f'stable downloads: latest.json unreadable: {e}');return []
    acts=[]
    win=base(L.get('win'));xp=base((L.get('xp') or {}).get('url'));wv=L.get('winVersion','');xv=(L.get('xp') or {}).get('version','')
    old={}
    try:old=json.load(open(os.path.join(D,'stable.json')))
    except Exception:pass
    out=dict(old);changed=False
    if win and xp and os.path.exists(os.path.join(D,win)) and os.path.exists(os.path.join(D,xp)):
        lz=old.get('launcherZip') or {}
        if lz.get('winVersion')!=wv or lz.get('xpVersion')!=xv or not os.path.exists(os.path.join(D,'AAO285-Launcher.zip')):
            readme=README.format(wv=wv,xv=xv)
            tmp=tempfile.NamedTemporaryFile(dir=D,prefix='.launcher-',suffix='.zip',delete=False);tmp.close()
            with zipfile.ZipFile(tmp.name,'w',zipfile.ZIP_DEFLATED) as z:
                z.writestr('AAO285 Launcher/README.txt',readme)
                z.write(os.path.join(D,win),f'AAO285 Launcher/Windows 10-11/{win}')
                z.write(os.path.join(D,xp),f'AAO285 Launcher/Windows XP-8 (Classic)/{xp}')
            os.chmod(tmp.name,0o644);os.replace(tmp.name,os.path.join(D,'AAO285-Launcher.zip'))
            p=os.path.join(D,'AAO285-Launcher.zip');out['launcherZip']={'sha256':sha(p),'size':os.path.getsize(p),'winVersion':wv,'xpVersion':xv,'winExe':win,'xpExe':xp,'at':int(time.time())};changed=True
            acts.append(f'built AAO285-Launcher.zip {wv} {xv}')
    else:acts.append(f'win or xp file missing in latest.json / on disk: {win} {xp}')
    # the Linux file is a .AppImage (0.3.6+) or a .zip: the stable name keeps the file's own extension, the other
    # variant is removed (7 Nov 2026: a .zip name served an AppImage); stable.json 'name' tells the page which one exists
    for key,stem,ver,shakey in (('mac','AAO285-Launcher-macOS','macVersion','macSha256'),('macIntel','AAO285-Launcher-macOS-Intel','macVersion','macIntelSha256'),('linux','AAO285-Launcher-Linux','linuxVersion','linuxSha256')):
        f=base(L.get(key))
        if not f or not os.path.exists(os.path.join(D,f)):continue
        ext='.AppImage' if f.lower().endswith('.appimage') else '.zip';name=stem+ext;p=os.path.join(D,name)
        for other in ('.zip','.AppImage'):
            q=os.path.join(D,stem+other)
            if other!=ext and os.path.islink(q):os.remove(q);changed=True;acts.append(f'removed {stem+other}')
        if os.path.islink(p) and os.readlink(p)==f and (old.get(key) or {}).get('file')==f and (old.get(key) or {}).get('name')==name:continue
        if os.path.lexists(p):os.remove(p)
        os.symlink(f,p);out[key]={'file':f,'name':name,'version':L.get(ver,''),'sha256':L.get(shakey,''),'size':os.path.getsize(os.path.join(D,f))};changed=True;acts.append(f'linked {name} -> {f}')
    if changed or not old:
        t=os.path.join(D,'.stable.json.tmp');json.dump(out,open(t,'w'),indent=1);os.chmod(t,0o644);os.replace(t,os.path.join(D,'stable.json'));acts.append('stable.json written')
    for a in acts:log('stable downloads: '+a)
    return acts
def start_loop(D=DEFAULT_DIR,every=300,log=print):
    """Background thread for the backend: run() every `every` seconds while the folder exists and is writable."""
    if not (os.path.isdir(D) and os.access(D,os.W_OK)):log(f'stable downloads: {D} not writable, loop off');return None
    def loop():
        while True:
            try:run(D,log)
            except Exception as e:log(f'stable downloads: {e}')
            time.sleep(every)
    t=threading.Thread(target=loop,name='stable-downloads',daemon=True);t.start();return t
README="""AAO285 Launcher - America's Army 2.8.5 (aao285.gg)
=====================================================

Windows 10-11\\AAO285-Setup-{wv}.exe          Windows 10 and 11, 64-bit: the AAO285 launcher (game files, servers,
                                            settings, Tracker, team voice). Run it once; it updates itself.
Windows XP-8 (Classic)\\AAO285-Classic-{xv}.exe  Windows XP SP3, Vista, 7, 8 (32-bit too): AAO285 Classic, a small
                                            launcher around the original ArmyOps.exe. No installation needed.

Both sign in with the same AAO285 account. Help and the sign-in code for Google/Discord accounts: https://play.aao285.gg

Windows SmartScreen may show "Windows protected your PC" the first time (an unsigned program with few downloads yet):
click "More info" and "Run anyway". Check the file first if you like - the SHA-256 of every file is on
https://aao285.gg/download/ .

-----------------------------------------------------

Windows 10-11\\AAO285-Setup-{wv}.exe          Windows 10 i 11, 64-bit: launcher AAO285 (pliki gry, serwery, ustawienia,
                                            Tracker, glos druzyny). Uruchom raz; aktualizuje sie sam.
Windows XP-8 (Classic)\\AAO285-Classic-{xv}.exe  Windows XP SP3, Vista, 7, 8 (takze 32-bit): AAO285 Classic, maly
                                            launcher wokol oryginalnego ArmyOps.exe. Bez instalacji.

Oba loguja sie tym samym kontem AAO285. Pomoc i kod logowania dla kont Google/Discord: https://play.aao285.gg

Windows SmartScreen moze za pierwszym razem pokazac "System Windows ochronil ten komputer" (program bez podpisu, jeszcze
z mala liczba pobran): kliknij "Wiecej informacji" i "Uruchom mimo to". Sumy SHA-256 kazdego pliku sa na
https://aao285.gg/download/ .
"""
if __name__=='__main__':
    import sys
    acts=run(sys.argv[1] if len(sys.argv)>1 else DEFAULT_DIR)
    if not acts:print('no change')
