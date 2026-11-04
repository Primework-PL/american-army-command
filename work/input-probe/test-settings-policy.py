"""Tests for settings_policy.py (python3 work/input-probe/test-settings-policy.py)."""
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from settings_policy import check_files,summary

ARMY="""[WinDrv.WindowsClient]
Brightness=0.800000
Contrast=0.700000
Gamma=1.000000
DecoLayers=True
WeatherEffects=True

[SDLDrv.SDLClient]
Brightness=3.0
DecoLayers=False

[ALAudio.ALAudioSubsystem]
MusicVolume=0.250000
AmbientVolume=0.500000
SoundVolume=0.500000

[Engine.AmbientSound]
AmbientVolume=0.25
"""
USER="""[Engine.PlayerController]
DesiredFOV=90.000000
DefaultFOV=90.000000
EnemyTurnSpeed=45000

[AGP.HumanController]
EnemyTurnSpeed=45000
sSavedUserName=zibi
"""
# defaults pass; other sections with the same keys are not checked
v,f=check_files({'ArmyOps.ini':ARMY,'User.ini':USER})
assert v==[],v
assert f['ArmyOps.ini']==ARMY and f['User.ini']==USER

# the owner's example: AmbientVolume 0
bad=ARMY.replace('AmbientVolume=0.500000','AmbientVolume=0')
v,f=check_files({'ArmyOps.ini':bad})
assert len(v)==1 and v[0]['key']=='AmbientVolume' and v[0]['value']=='0',v
assert 'AmbientVolume=0.500000' in f['ArmyOps.ini'] and 'AmbientVolume=0.25' in f['ArmyOps.ini']
assert summary(v)==['AmbientVolume=0 (allowed >= 0.1) [ALAudio.ALAudioSubsystem]'],summary(v)

# several at once, case-insensitive booleans, both controllers, spaces around =
bad=ARMY.replace('Brightness=0.800000','Brightness=1.6').replace('DecoLayers=True','DecoLayers=false',1).replace('WeatherEffects=True','WeatherEffects = False')
badu=USER.replace('DesiredFOV=90.000000','DesiredFOV=110').replace('[AGP.HumanController]\nEnemyTurnSpeed=45000','[AGP.HumanController]\nEnemyTurnSpeed=90000')
v,f=check_files({'ArmyOps.ini':bad,'User.ini':badu})
keys=sorted(x['section']+' '+x['key'] for x in v)
assert keys==['AGP.HumanController EnemyTurnSpeed','Engine.PlayerController DesiredFOV','WinDrv.WindowsClient Brightness','WinDrv.WindowsClient DecoLayers','WinDrv.WindowsClient WeatherEffects'],keys
v2,_=check_files(f);assert v2==[],v2  # fixed files pass
assert 'sSavedUserName=zibi' in f['User.ini'] and 'Brightness=3.0' in f['ArmyOps.ini']  # untouched lines stay

# garbage values are violations, not crashes; unknown files are ignored
v,_=check_files({'ArmyOps.ini':ARMY.replace('AmbientVolume=0.500000','AmbientVolume=loud'),'Other.ini':'x'})
assert [x['key'] for x in v]==['AmbientVolume'],v
assert check_files({})==([],{}) and check_files(None)==([],{})
print('settings policy: ok')
