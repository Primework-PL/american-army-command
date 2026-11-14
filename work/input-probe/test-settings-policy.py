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

# compat_files: the renderer and viewport manager the AAO285 builds have; bad viewport sizes back to 1024x768
from settings_policy import compat_files
ENG="[URL]\r\nMap=Entry.aao\r\n\r\n[Engine.Engine]\r\n;RenderDevice=D3DDrv.D3DRenderDevice\r\nRenderDevice=D3DDrv.D3DRenderDevice\r\nViewportManager=SDLDrv.SDLClient\r\n\r\n[WinDrv.WindowsClient]\r\nFullscreenViewportX=3024\r\nFullscreenViewportY=big\r\nWindowedViewportX=1280.0\r\n\r\n[Editor.EditorEngine]\r\nRenderDevice=D3DDrv.D3DRenderDevice\r\n"
c,f=compat_files({'ArmyOps.ini':ENG,'User.ini':USER})
a2=f['ArmyOps.ini']
assert [x['key'] for x in c]==['RenderDevice','ViewportManager','FullscreenViewportY'],c
assert '\r\nRenderDevice=D3D9Drv.D3D9RenderDevice\r\n' in a2 and ';RenderDevice=D3DDrv.D3DRenderDevice' in a2  # comment kept
assert 'ViewportManager=WinDrv.WindowsClient' in a2 and 'FullscreenViewportX=3024' in a2 and 'FullscreenViewportY=768' in a2 and 'WindowedViewportX=1280\r' in a2
assert a2.endswith('[Editor.EditorEngine]\r\nRenderDevice=D3DDrv.D3DRenderDevice\r\n')  # other sections untouched
assert f['User.ini']==USER and compat_files(f)==([],f)  # idempotent
c,f=compat_files({'ArmyOps.ini':'[Engine.Engine]\nLanguage=int\n'});assert 'RenderDevice=D3D9Drv.D3D9RenderDevice' in f['ArmyOps.ini'] and len(c)==2,c  # missing keys added
c,f=compat_files({'ArmyOps.ini':'[URL]\nMap=Entry.aao\n'});assert '[Engine.Engine]\nRenderDevice=D3D9Drv.D3D9RenderDevice\nViewportManager=WinDrv.WindowsClient\n' in f['ArmyOps.ini'],f
assert compat_files({})==([],{}) and compat_files(None)==([],{}) and compat_files({'User.ini':'x'})==([],{'User.ini':'x'})
print('settings policy: ok')
# 5 Nov 2026: HUD made visible again (custom colour alpha 0, hidden / transparent engine HUD); lowered textures and
# D3D9 detail restored to the 2.8.5 defaults in the account copy.
import settings_policy as SP
u='[Engine.HUD]\nbHideHUD=True\nHudOpacity=20.000000\n[AGP.AGP_HUD]\nbUsingCustomHUDColor=True\nCustomHUDAlpha=0.000000\n'
a='[Engine.Engine]\nRenderDevice=D3D9Drv.D3D9RenderDevice\nViewportManager=WinDrv.WindowsClient\n[WinDrv.WindowsClient]\nTextureDetailWorld=Low\nTextureDetailTerrain=Lower\nTextureDetailLightmap=UltraHigh\nTextureDetailWeaponSkin=Normal\n[D3D9Drv.D3D9RenderDevice]\nDetailTextures=False\nHighDetailActors=True\n'
ch,fx=SP.compat_files({'User.ini':u,'ArmyOps.ini':a})
assert 'CustomHUDAlpha=255.000000' in fx['User.ini'] and 'bHideHUD=False' in fx['User.ini'] and 'HudOpacity=255.000000' in fx['User.ini'],fx['User.ini']
# 15 Nov 2026: the player's own (lowered) texture levels and D3D9 detail stay
assert 'TextureDetailWorld=Low' in fx['ArmyOps.ini'] and 'TextureDetailTerrain=Lower' in fx['ArmyOps.ini'] and 'DetailTextures=False' in fx['ArmyOps.ini'],fx['ArmyOps.ini']
# a visible custom colour and default-quality files stay as they are
ch2,fx2=SP.compat_files({'User.ini':'[AGP.AGP_HUD]\nbUsingCustomHUDColor=True\nCustomHUDAlpha=180.000000\n'});assert ch2==[] and 'CustomHUDAlpha=180' in fx2['User.ini']
ch3,_=SP.compat_files({'User.ini':'[AGP.AGP_HUD]\nbUsingCustomHUDColor=False\nCustomHUDAlpha=0.000000\n'});assert ch3==[]
print('PASS settings policy 5 Nov: HUD visible again, textures and D3D9 detail back to the defaults')
ch4,fx4=SP.compat_files({'User.ini':'[Engine.Player]\nConfiguredInternetSpeed=9636\nConfiguredLanSpeed=20000\n'});assert 'ConfiguredInternetSpeed=20000' in fx4['User.ini'] and len(ch4)==1
ch5,_=SP.compat_files({'User.ini':'[Engine.Player]\nConfiguredInternetSpeed=25000\n'});assert ch5==[]
print('PASS settings policy: player network speed at least 20000')
