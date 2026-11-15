"""Builds AAOBots.u (Deathmatch bots, AAOBots/Classes; server only, players never download it) with the game's own
compiler (tools/aao285-ucc), like build.py does for AAO285UI.u.
UCC_GAME = the scratch game copy (on the office PC C:/AAC/ucc/game). The output goes to game-ui/build/AAOBots.u."""
import hashlib, os, pathlib, shutil, subprocess, sys
HERE = pathlib.Path(__file__).resolve().parent
GAME = pathlib.Path(os.environ.get('UCC_GAME', os.path.expanduser('~/Documents/AAC-dev-scratch/ucc/game')))
dst = GAME / 'AAOBots/Classes'
shutil.rmtree(GAME / 'AAOBots', ignore_errors=True); dst.mkdir(parents=True)
for f in (HERE / 'AAOBots/Classes').glob('*.uc'): shutil.copy(f, dst / f.name)
ini = GAME / 'System/ArmyOps.ini'; t = ini.read_text('latin1')
if 'EditPackages=AAOBots' not in t:
    i = t.index('EditPackages=AAO285UI') if 'EditPackages=AAO285UI' in t else t.index('EditPackages=FSTS')
    j = t.index('\n', i); ini.write_text(t[:j + 1] + 'EditPackages=AAOBots\r\n' + t[j + 1:], 'latin1')
u = GAME / 'System/AAOBots.u'
if u.exists(): u.unlink()
log = GAME / 'System/make-bots.txt'
cmd = [str(GAME / 'System' / 'aao285-ucc.exe'), 'make', '-noforcenative'] if os.name == 'nt' else ['wine', 'aao285-ucc.exe', 'make', '-noforcenative']
with open(log, 'w') as f: subprocess.run(cmd, cwd=GAME / 'System', stdout=f, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, timeout=600)
text = log.read_text('latin1', errors='replace')
errs = [l for l in text.splitlines() if 'Error' in l or 'Warning' in l]
for l in errs[:40]: print(l)
if not u.exists() or 'Success' not in text: sys.exit('build failed, see ' + str(log))
# server only for real (owner 15 Nov 2026: native clients crashed in LoadMap on the bots server): PKG_ServerSideOnly
# (0x4) keeps the package out of the net package map, so players never need it
import struct; d = bytearray(u.read_bytes()); struct.pack_into('<I', d, 8, struct.unpack_from('<I', d, 8)[0] | 0x4); u.write_bytes(bytes(d))
out = HERE / 'build'; out.mkdir(exist_ok=True); shutil.copy(u, out / 'AAOBots.u')
print('AAOBots.u', u.stat().st_size, 'bytes sha256', hashlib.sha256(u.read_bytes()).hexdigest())
