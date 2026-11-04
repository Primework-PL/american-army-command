"""Settings policy for ArmyOps.ini / User.ini (owner, 4 Nov 2026): values that give an unfair edge on AAO285 servers.

Back in the day PunkBuster enforced this on America's Army servers with `pb_sv_cvar "[section] key" IN/OUT/INCLUDE ...`
checks on Armyops.ini and User.ini (AAO25 manual; one documented check: Engine.PlayerController EnemyTurnSpeed must be
45000). PunkBuster is gone, so the launcher does it: the desktop app sends the files it is about to start ArmyOps.exe
with (and the files after the game closed), the browser launcher's custom ini files are checked when they are saved.

check_files({'ArmyOps.ini': text, 'User.ini': text}) -> (violations, fixed_files)
  violations: [{'file','section','key','value','rule','allowed','why'}]
  fixed_files: the same texts with every violation set back to its default value

Every rule names its section, because keys such as Brightness exist in several sections. Missing keys are fine (the
engine uses its defaults). Rules are deliberately few and clear: each one is an advantage over other players, not a
matter of taste (resolution, textures, mouse, music and keys are free).
"""
import re

# (file, section, key, kind, args, default, why)
#   min/max/range: numbers; eq: exact value (numbers compared as numbers, True/False case-insensitive)
RULES=[
 ('ArmyOps.ini','ALAudio.ALAudioSubsystem','AmbientVolume','min',0.10,'0.500000',
  'Ambient sound muted or nearly muted: map noise gone, footsteps and gunfire stand out'),
 ('User.ini','Engine.PlayerController','EnemyTurnSpeed','eq',45000,'45000',
  'Enemy turn speed changed (PunkBuster checked this on America\'s Army servers)'),
 ('User.ini','AGP.HumanController','EnemyTurnSpeed','eq',45000,'45000',
  'Enemy turn speed changed (PunkBuster checked this on America\'s Army servers)'),
 ('User.ini','Engine.PlayerController','DesiredFOV','eq',90,'90.000000','Field of view changed (the game uses 90)'),
 ('User.ini','Engine.PlayerController','DefaultFOV','eq',90,'90.000000','Field of view changed (the game uses 90)'),
 ('ArmyOps.ini','WinDrv.WindowsClient','Brightness','max',1.0,'0.800000','Brightness above the game\'s range: dark areas lit up'),
 ('ArmyOps.ini','WinDrv.WindowsClient','Gamma','max',2.5,'1.000000','Gamma above the game\'s range: dark areas lit up'),
 ('ArmyOps.ini','WinDrv.WindowsClient','Contrast','range',(0.0,1.0),'0.700000','Contrast outside the game\'s range'),
 ('ArmyOps.ini','WinDrv.WindowsClient','DecoLayers','eq',True,'True','Grass and bushes (deco layers) switched off: hidden players exposed'),
 ('ArmyOps.ini','WinDrv.WindowsClient','WeatherEffects','eq',True,'True','Rain and snow switched off'),
]
SECTION_RE=re.compile(r'^\[([^\]\r\n]+)\]\s*$',re.M)

def _sections(text):
 """[(name, body_start, body_end)] in file order."""
 heads=list(SECTION_RE.finditer(text));out=[]
 for i,m in enumerate(heads):out.append((m.group(1).strip(),m.end(),heads[i+1].start() if i+1<len(heads) else len(text)))
 return out
def _values(text,section,key):
 """Every value of key inside every [section] block (a file may repeat a section)."""
 vals=[];kre=re.compile(r'^'+re.escape(key)+r'\s*=\s*(.*?)\s*$',re.M|re.I)
 for name,a,b in _sections(text):
  # finditer with pos/endpos keeps absolute positions; the pattern anchors ^ at line starts inside the block
  if name.lower()==section.lower():vals+=[(m.group(1),m.start(1),m.end(1)) for m in kre.finditer(text,a,b)]
 return vals
def _num(v):
 try:return float(str(v).strip())
 except ValueError:return None
def _ok(kind,args,value):
 if kind=='eq':
  if isinstance(args,bool):return str(value).strip().lower()==('true' if args else 'false')
  n=_num(value);return n is not None and abs(n-args)<1e-6
 n=_num(value)
 if n is None:return False
 if kind=='min':return n>=args-1e-9
 if kind=='max':return n<=args+1e-9
 if kind=='range':return args[0]-1e-9<=n<=args[1]+1e-9
 return True
def _allowed(kind,args):
 if kind=='eq':return 'True' if args is True else 'False' if args is False else f'{args:g}'
 if kind=='min':return f'>= {args:g}'
 if kind=='max':return f'<= {args:g}'
 return f'{args[0]:g} - {args[1]:g}'

def check_files(files):
 """files: {'ArmyOps.ini': text, 'User.ini': text} (either may be missing)."""
 violations=[];fixed={}
 for name,text in (files or {}).items():
  if name not in ('ArmyOps.ini','User.ini') or not isinstance(text,str):continue
  edits=[]
  for f,section,key,kind,args,default,why in RULES:
   if f!=name:continue
   for value,a,b in _values(text,section,key):
    if not _ok(kind,args,value):
     violations.append({'file':name,'section':section,'key':key,'value':value[:40],'allowed':_allowed(kind,args),'default':default,'why':why})
     edits.append((a,b,default))
  for a,b,v in sorted(edits,reverse=True):text=text[:a]+v+text[b:]
  fixed[name]=text
 return violations,fixed

def summary(violations):
 """One line per setting for the staff report, e.g. 'AmbientVolume=0 (allowed >= 0.1)'."""
 seen=[];out=[]
 for v in violations:
  k=(v['section'],v['key'])
  if k in seen:continue
  seen.append(k);out.append(f"{v['key']}={v['value']} (allowed {v['allowed']}) [{v['section']}]")
 return out
