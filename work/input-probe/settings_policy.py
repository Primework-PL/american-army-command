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

# Engine drivers the AAO285 builds provide (owner report 4 Nov 2026): the browser engine has only D3D9Drv translated,
# the Mac runtime runs ArmyOps.exe through DXVK's d3d9, and D3D9Drv is the 2.8.5 default on Windows. A saved ArmyOps.ini
# that came back from the original game with RenderDevice=D3DDrv.D3DRenderDevice (Direct3D 8) made the next browser
# start fail with "Module not loaded: C:\AA285\System\D3DDrv". These are compatibility fixes, not banned settings:
# they are applied silently (no Anticheat report) whenever ini files are saved to an account or loaded from one.
# (section, key, required value). Viewport sizes must be whole numbers in range (else the 2.8.5 default 1024x768).
DRIVERS=[('Engine.Engine','RenderDevice','D3D9Drv.D3D9RenderDevice'),('Engine.Engine','ViewportManager','WinDrv.WindowsClient')]
VIEWPORT_KEYS={'WindowedViewportX':'1024','WindowedViewportY':'768','FullscreenViewportX':'1024','FullscreenViewportY':'768','MenuViewportX':'1024','MenuViewportY':'768'}
VIEWPORT_MIN,VIEWPORT_MAX=320,8192
# Owner, 5 Nov 2026 ("settings changed by themselves, the map looked worse"): a phone preset or the launcher's texture
# setting used to be written into the account's ArmyOps.ini and from there into the original game on the PC. The
# account copy keeps the full 2.8.5 quality: lowered texture levels go back to the default, D3D9 detail back on.
# (The browser and phones still lower them at start-up, without saving.)
TEXTURE_KEYS=('TextureDetailInterface','TextureDetailTerrain','TextureDetailWeaponSkin','TextureDetailPlayerSkin','TextureDetailWorld','TextureDetailRenderMap')
TEXTURE_LOW={'lower','low','verylow','ultralow'};TEXTURE_DEFAULT='Normal'
D3D9_DETAIL=('DetailTextures','HighDetailActors','SuperHighDetailActors')
# A player's HUD must stay visible (owner, 5 Nov 2026: one player had no ammo, weapon or health on screen): a custom HUD
# colour with alpha 0 ([AGP.AGP_HUD] CustomHUDAlpha) or a hidden / transparent engine HUD is set back to visible.
HUD_MIN_ALPHA=60
# Network speed of the player (2.8.5 default 9636 bytes/s made movement choppy; servers allow 20000 since 5 Nov 2026).
NETSPEED_MIN=20000

def compat_files(files):
 """files: {'ArmyOps.ini': text, ...} -> (changes, fixed_files). changes: [{'file','section','key','value','fixed'}].
 Only ArmyOps.ini is touched; User.ini and unknown names pass through unchanged."""
 changes=[];fixed=dict(files or {})
 u=fixed.get('User.ini')
 if isinstance(u,str):
  edits=[]
  custom=any(v.strip().lower()=='true' for v,_,_ in _values(u,'AGP.AGP_HUD','bUsingCustomHUDColor'))
  for section,key,low,want,only in (('AGP.AGP_HUD','CustomHUDAlpha',HUD_MIN_ALPHA,'255.000000',custom),('Engine.HUD','HudOpacity',HUD_MIN_ALPHA,'255.000000',True)):
   for value,a,b in _values(u,section,key):
    n=_num(value)
    if only and n is not None and n<low:changes.append({'file':'User.ini','section':section,'key':key,'value':value[:60],'fixed':want});edits.append((a,b,want))
  for value,a,b in _values(u,'Engine.HUD','bHideHUD'):
   if value.strip().lower()=='true':changes.append({'file':'User.ini','section':'Engine.HUD','key':'bHideHUD','value':value,'fixed':'False'});edits.append((a,b,'False'))
  for value,a,b in _values(u,'Engine.Player','ConfiguredInternetSpeed'):
   n=_num(value)
   if n is not None and n<NETSPEED_MIN:changes.append({'file':'User.ini','section':'Engine.Player','key':'ConfiguredInternetSpeed','value':value[:20],'fixed':str(NETSPEED_MIN)});edits.append((a,b,str(NETSPEED_MIN)))
  for a,b,v in sorted(edits,reverse=True):u=u[:a]+v+u[b:]
  fixed['User.ini']=u
 text=fixed.get('ArmyOps.ini')
 if not isinstance(text,str):return changes,fixed
 nl='\r\n' if '\r\n' in text else '\n'
 edits=[]
 for section,key,want in DRIVERS:
  vals=_values(text,section,key)
  for value,a,b in vals:
   if value!=want:changes.append({'file':'ArmyOps.ini','section':section,'key':key,'value':value[:60],'fixed':want});edits.append((a,b,want))
  if not vals:
   head=next(((n,a) for n,a,_ in _sections(text) if n.lower()==section.lower()),None)
   if head:edits.append((head[1],head[1],nl+key+'='+want));changes.append({'file':'ArmyOps.ini','section':section,'key':key,'value':None,'fixed':want})
 for key in TEXTURE_KEYS:
  for value,a,b in _values(text,'WinDrv.WindowsClient',key):
   if value.strip().lower() in TEXTURE_LOW:changes.append({'file':'ArmyOps.ini','section':'WinDrv.WindowsClient','key':key,'value':value[:60],'fixed':TEXTURE_DEFAULT});edits.append((a,b,TEXTURE_DEFAULT))
 for key in D3D9_DETAIL:
  for value,a,b in _values(text,'D3D9Drv.D3D9RenderDevice',key):
   if value.strip().lower()=='false':changes.append({'file':'ArmyOps.ini','section':'D3D9Drv.D3D9RenderDevice','key':key,'value':value,'fixed':'True'});edits.append((a,b,'True'))
 for key,default in VIEWPORT_KEYS.items():
  for value,a,b in _values(text,'WinDrv.WindowsClient',key):
   n=_num(value)
   if n is None or n!=int(n) or not VIEWPORT_MIN<=n<=VIEWPORT_MAX:
    changes.append({'file':'ArmyOps.ini','section':'WinDrv.WindowsClient','key':key,'value':value[:60],'fixed':default});edits.append((a,b,default))
   elif value!=str(int(n)):edits.append((a,b,str(int(n))))
 for a,b,v in sorted(edits,key=lambda e:(e[0],e[1]),reverse=True):text=text[:a]+v+text[b:]
 if not any(n.lower()=='engine.engine' for n,_,_ in _sections(text)):
  text=text.rstrip()+nl+nl+'[Engine.Engine]'+nl+''.join(k+'='+v+nl for _,k,v in DRIVERS)
  changes+=[{'file':'ArmyOps.ini','section':s,'key':k,'value':None,'fixed':v} for s,k,v in DRIVERS]
 fixed['ArmyOps.ini']=text
 return changes,fixed
