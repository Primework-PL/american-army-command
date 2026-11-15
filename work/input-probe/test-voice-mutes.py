# Score page voice mutes + reports from the game (owner 15 Nov 2026): voice.Mutes, the AACAct path through
# AAOBootstrap / aa-server, the launcher's voice following the backend's list.
import os,re,sys,tempfile
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
from voice import Mutes,VoiceError

d=tempfile.mkdtemp();p=os.path.join(d,'m.json')
m=Mutes(p)
assert m.get('Ann')=={'names':[],'all':False}
assert m.act('Ann','vmute','Bob')['names']==['Bob']
assert m.act('ann','vmute','bob')['names']==['bob'],'case-insensitive, no duplicate'
assert m.act('Ann','vmute','Cid')['names']==['bob','Cid']
assert m.act('Ann','vunmute','BOB')['names']==['Cid']
assert m.act('Ann','vmuteall','1')['all'] is True
# saved and read back
assert Mutes(p).get('ANN')=={'names':['Cid'],'all':True}
assert m.act('Ann','vmuteall','0')=={'names':['Cid'],'all':False}
assert m.act('Ann','vmuteclear')=={'names':[],'all':False} and 'ann' not in m.by
for bad in (('Ann','vmute','Ann'),('Ann','vmute',''),('Ann','kick','Bob'),('','vmute','Bob')):
    try:m.act(*bad);raise SystemExit('accepted '+repr(bad))
    except VoiceError as e:assert e.status==400
for i in range(50):m.act('Ann','vmute',f'P{i}')
assert len(m.get('Ann')['names'])==Mutes.MAX and m.get('Ann')['names'][-1]=='P49'
print('PASS voice mutes: per account, case-insensitive, saved, all voice off, bounded')

src=lambda f:open(os.path.join(HERE,f),encoding='latin-1').read()
B=src('game-ui/AAO285UI/Classes/AAOBootstrap.uc')
assert 'Log("AACAct " $ Sender.PlayerReplicationInfo.PlayerName' in B and 'Left(U, 7) == "REPORT "' in B
A=src('aa-server.mjs')
rx=re.search(r"/\^AACAct \(\.\{1,40\}\?\) :: \(\.\{1,80\}\)\$/",A);assert rx,'aa-server reads AACAct lines'
line='AACAct [AAO285.gg]Foo Bar :: report cheat Some Guy'
mm=re.match(r'^AACAct (.{1,40}?) :: (.{1,80})$',line);assert mm.group(1)=='[AAO285.gg]Foo Bar' and mm.group(2)=='report cheat Some Guy'
assert "'/api/server/act'" in A
S=src('serve-isolated.py')
assert "path=='/api/server/act'" in S and "path=='/api/voice/mutes'" in S and 'DISCORD.player_report(_report_post(' in S
H=src('game-ui/AAO285UI/Classes/AAOVoiceHud.uc')
assert 'var config array<string> MutedNames;' in H and 'if (HearsNot(P)) return false;' in H
SC=src('game-ui/AAO285UI/Classes/AAOScore.uc')
assert 'Mutate("aao report " $ ReportKey[I] $ " " $ P.PlayerName)' in SC
assert SC.count("AAOIcons'.static.Draw(C, 15,")>=2,'talking = radio icon in both skins'
assert '"MUTED"' not in SC,'muted = red crossed speaker, no text tag'
assert 'else if (Button == 1) CardTracker(P.PlayerName);' in SC and SC.count('T("qv_trackerbtn")')==2 and 'qv_votekick' not in SC,'Tracker instead of Vote kick'
assert 'ShowTabOf(TrackerTab);' in SC
V=open(os.path.join(HERE,'launcher','voice.mjs'),encoding='utf-8').read()
assert "api('voice/mutes')" in V and 'a.muted=isMuted(a.dataset.who)' in V
print('PASS game -> server -> backend path for mutes and reports, radio icon, launcher voice follows the list')
