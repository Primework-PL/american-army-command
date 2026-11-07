#!/usr/bin/env python3
"""Stable download names for aao285.gg (owner, 7 Nov 2026: "AAO285 Launcher.zip", the same name every release, so the
download counts and the reputation of our files add up instead of starting from zero with every version number).

Reads /var/www/aao285/downloads/latest.json and keeps next to it:
  AAO285-Launcher.zip            "AAO285 Launcher/Windows 10-11/AAO285-Setup-<v>.exe" + "Windows XP-8 (Classic)/AAO285-Classic-<v>.exe" + README.txt
  AAO285-Launcher-macOS.zip      -> the Apple silicon zip (symlink)
  AAO285-Launcher-macOS-Intel.zip-> the Intel zip (symlink)
  AAO285-Launcher-Linux.zip      -> the Linux zip (symlink)
  stable.json                    {"launcherZip": {sha256, size, winVersion, xpVersion}, "mac": ..., ...} for the download page
nginx sends them with Content-Disposition "AAO285 Launcher.zip" etc. (spaces in the saved file name, dashes in the URL).
Run after every upload of a new version (part of the release steps, on the VDS): python3 /opt/aac/bin/stable-downloads.py && chown aac:aac /var/www/aao285/downloads/AAO285-Launcher*.zip /var/www/aao285/downloads/stable.json
Nothing is rebuilt when the versions did not change."""
import json,os,sys,hashlib,zipfile,tempfile,time
D='/var/www/aao285/downloads';L=json.load(open(os.path.join(D,'latest.json')))
def sha(p):
    h=hashlib.sha256()
    with open(p,'rb') as f:
        for b in iter(lambda:f.read(1<<20),b''):h.update(b)
    return h.hexdigest()
def base(u):return os.path.basename(u or '')
win=base(L.get('win'));xp=base((L.get('xp') or {}).get('url'));wv=L.get('winVersion','');xv=(L.get('xp') or {}).get('version','')
old={}
try:old=json.load(open(os.path.join(D,'stable.json')))
except Exception:pass
out=dict(old);changed=False
# 1. the Windows zip with both launchers inside
if win and xp and os.path.exists(os.path.join(D,win)) and os.path.exists(os.path.join(D,xp)):
    lz=old.get('launcherZip') or {}
    if lz.get('winVersion')!=wv or lz.get('xpVersion')!=xv or not os.path.exists(os.path.join(D,'AAO285-Launcher.zip')):
        readme=f"""AAO285 Launcher - America's Army 2.8.5 (aao285.gg)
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
                                            Tracker, głos drużyny). Uruchom raz; aktualizuje się sam.
Windows XP-8 (Classic)\\AAO285-Classic-{xv}.exe  Windows XP SP3, Vista, 7, 8 (także 32-bit): AAO285 Classic, mały
                                            launcher wokół oryginalnego ArmyOps.exe. Bez instalacji.

Oba logują się tym samym kontem AAO285. Pomoc i kod logowania dla kont Google/Discord: https://play.aao285.gg

Windows SmartScreen może za pierwszym razem pokazać "System Windows ochronił ten komputer" (program bez podpisu, jeszcze
z małą liczbą pobrań): kliknij "Więcej informacji" i "Uruchom mimo to". Sumy SHA-256 każdego pliku są na
https://aao285.gg/download/ .
"""
        tmp=tempfile.NamedTemporaryFile(dir=D,prefix='.launcher-',suffix='.zip',delete=False);tmp.close()
        with zipfile.ZipFile(tmp.name,'w',zipfile.ZIP_DEFLATED) as z:
            z.writestr('AAO285 Launcher/README.txt',readme)
            z.write(os.path.join(D,win),f'AAO285 Launcher/Windows 10-11/{win}')
            z.write(os.path.join(D,xp),f'AAO285 Launcher/Windows XP-8 (Classic)/{xp}')
        os.chmod(tmp.name,0o644);os.replace(tmp.name,os.path.join(D,'AAO285-Launcher.zip'))
        p=os.path.join(D,'AAO285-Launcher.zip');out['launcherZip']={'sha256':sha(p),'size':os.path.getsize(p),'winVersion':wv,'xpVersion':xv,'winExe':win,'xpExe':xp,'at':int(time.time())};changed=True
        print('built AAO285-Launcher.zip',wv,xv)
else:print('win or xp file missing in latest.json / on disk',win,xp,file=sys.stderr)
# 2. symlinks for the other platforms
for key,name,ver,shakey in (('mac','AAO285-Launcher-macOS.zip','macVersion','macSha256'),('macIntel','AAO285-Launcher-macOS-Intel.zip','macVersion','macIntelSha256'),('linux','AAO285-Launcher-Linux.zip','linuxVersion','linuxSha256')):
    f=base(L.get(key));p=os.path.join(D,name)
    if not f or not os.path.exists(os.path.join(D,f)):continue
    if os.path.islink(p) and os.readlink(p)==f and (old.get(key) or {}).get('file')==f:continue
    if os.path.lexists(p):os.remove(p)
    os.symlink(f,p);out[key]={'file':f,'version':L.get(ver,''),'sha256':L.get(shakey,''),'size':os.path.getsize(os.path.join(D,f))};changed=True;print('linked',name,'->',f)
if changed or not old:
    t=os.path.join(D,'.stable.json.tmp');json.dump(out,open(t,'w'),indent=1);os.chmod(t,0o644);os.replace(t,os.path.join(D,'stable.json'));print('stable.json written')
else:print('no change')
