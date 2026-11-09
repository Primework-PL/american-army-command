#!/usr/bin/env python3
"""Push the LIVE AAO285 launcher builds to itch.io (owner, 9 Nov 2026: one stable download link).

Page: https://aao285.itch.io/aao285-launcher  (target aao285/aao285-launcher)
Only the launcher goes to itch.io, never game files: the launcher downloads those from our servers and
updates itself from https://aao285.gg/downloads/latest.json, so an old copy from itch still updates.

What it does:
  1. reads latest.json, downloads the builds it points to (plus the stable AAO285-Launcher.zip for Windows,
     which holds the Windows 10-11 installer, Classic for XP-8 and the README),
  2. checks every file against the SHA-256 in latest.json (stops on any mismatch),
  3. butler push per channel with --userversion = that platform's version:
       windows   -> AAO285-Launcher.zip unpacked (Setup + Classic + README)
       mac       -> Apple Silicon zip      mac-intel -> Intel zip
       linux     -> AppImage
       android   -> APK (sideload; itch.io tags the channel Android)
     butler skips a channel whose files did not change.

Usage:  python tools/itch_push.py [--dry-run] [--only windows,linux] [--workdir DIR]
Needs:  butler (https://itch.io/docs/butler/) logged in once with `butler login`;
        BUTLER (env) or ~/bin/butler/butler.exe or butler on PATH.
"""
import argparse, hashlib, json, os, shutil, subprocess, sys, tempfile, urllib.request, zipfile

TARGET = 'aao285/aao285-launcher'
FEED = 'https://aao285.gg/downloads/latest.json'
LAUNCHER_ZIP = 'https://aao285.gg/downloads/AAO285-Launcher.zip'
UA = {'User-Agent': 'aao285-itch-push'}


def butler_path():
    for p in (os.environ.get('BUTLER'), os.path.expanduser('~/bin/butler/butler.exe'),
              os.path.expanduser('~/bin/butler/butler'), shutil.which('butler')):
        if p and os.path.isfile(p):
            return p
    sys.exit('butler not found: install it (https://itch.io/docs/butler/) or set BUTLER=path')


def fetch(url, dest):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r, open(dest, 'wb') as f:
        shutil.copyfileobj(r, f, 1 << 20)
    return dest


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry-run', action='store_true', help='download + verify only, show what butler would push')
    ap.add_argument('--only', default='', help='comma list of channels (windows,mac,mac-intel,linux,android)')
    ap.add_argument('--workdir', default='', help='where to keep the downloads (default: a temp folder)')
    a = ap.parse_args()
    only = {c.strip() for c in a.only.split(',') if c.strip()}
    work = a.workdir or tempfile.mkdtemp(prefix='aao285-itch-')
    os.makedirs(work, exist_ok=True)
    feed = json.loads(urllib.request.urlopen(urllib.request.Request(FEED, headers=UA), timeout=30).read())
    ver = feed.get('version')
    plan = [  # channel, url key, sha key, version key
        ('windows', 'win', 'winSha256', 'winVersion'),
        ('mac', 'mac', 'macSha256', 'macVersion'),
        ('mac-intel', 'macIntel', 'macIntelSha256', 'macVersion'),
        ('linux', 'linux', 'linuxSha256', 'linuxVersion'),
        ('android', 'android', 'androidSha256', 'androidVersion'),
    ]
    pushes = []
    for ch, uk, sk, vk in plan:
        if only and ch not in only:
            continue
        url, want = feed.get(uk), feed.get(sk)
        if not url or not want:
            print(f'{ch}: not in latest.json, skipped')
            continue
        d = os.path.join(work, ch)
        os.makedirs(d, exist_ok=True)
        f = fetch(url, os.path.join(d, os.path.basename(url)))
        if sha256(f) != want:
            sys.exit(f'{ch}: SHA-256 mismatch for {url}, nothing pushed')
        print(f'{ch}: {os.path.basename(url)} verified')
        src = f
        if ch == 'windows':
            # the stable zip must carry exactly this installer (same bytes), else push the bare installer
            z = fetch(LAUNCHER_ZIP, os.path.join(work, 'AAO285-Launcher.zip'))
            pkg = os.path.join(work, 'windows-pkg')
            shutil.rmtree(pkg, ignore_errors=True)
            with zipfile.ZipFile(z) as zz:
                zz.extractall(pkg)
            inner = [os.path.join(r, n) for r, _, ns in os.walk(pkg) for n in ns if n == os.path.basename(url)]
            if inner and sha256(inner[0]) == want:
                src = pkg
                print('windows: AAO285-Launcher.zip carries the same installer, pushing Setup + Classic + README')
            else:
                src = d
                print('windows: AAO285-Launcher.zip differs from latest.json, pushing the installer alone')
        pushes.append((ch, src, feed.get(vk) or ver))
    if not pushes:
        sys.exit('nothing to push')
    butler = butler_path()
    for ch, src, v in pushes:
        cmd = [butler, 'push', src, f'{TARGET}:{ch}', '--userversion', v]
        if a.dry_run:
            cmd = [butler, 'push', '--dry-run', src, f'{TARGET}:{ch}', '--userversion', v]
        print('>', ' '.join(cmd))
        subprocess.run(cmd, check=True)
    print('done:', ', '.join(f'{c} {v}' for c, _, v in pushes), '| workdir', work)


if __name__ == '__main__':
    main()
