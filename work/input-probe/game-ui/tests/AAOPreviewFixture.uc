// Design-only preview names from supplied HTML; never authenticated accounts.
// LOCAL LAYOUT TEST ONLY. Excluded from normal packages by build.py.
// Synthetic replicated actors exercise long names, signed points and roster scrolling.
class AAOLayoutFixture extends Mutator;
var PlayerReplicationInfo Fixtures[16];
var bool LoggedCountries;
var string PreviewNames[16];
var PlayerReplicationInfo Spectators[2];
var PlayerReplicationInfo Joining;
function PostBeginPlay()
{
 Super.PostBeginPlay();
 if (Role == ROLE_Authority) SetTimer(1, true);
}
function Timer()
{
 local int I, J;
 local bool Found;
 local GameReplicationInfo G;
 local PlayerReplicationInfo P;
 G = Level.Game.GameReplicationInfo;
 if (G == None || G.Teams[0] == None || G.Teams[1] == None) return;
 SetTimer(0, false);
 for (I = 0; I < 16; I++)
 {
  P = Spawn(class'PlayerReplicationInfo');
  if (P == None) continue;
  Fixtures[I] = P;
  P.PlayerID = 10000 + I; // Distinct fixture IDs, never production players.
  P.PlayerName = PreviewNames[I];
  P.Team = G.Teams[I % 2];
  P._iTrust = 10 + I * 3;
  P.Score_Total = 1000 - I * 75;
  P.Score_Objectives = I * 10;
  P.Score_Leadership = I;
  P.Score_Kills = I * 10;
  P.Score_Deaths = -I * 10;
  P.Score_ROE = -I * 5;
  P.Ping = I * 2;
  P.bDead = I % 3 == 0;
  // design preview: weapon class box, fireteam letter, medic
  if (I % 4 == 1) P.sCurrentWeaponClass = "Automatic Rifleman";
  else if (I % 7 == 3) P.sCurrentWeaponClass = "Sniper";
  else P.sCurrentWeaponClass = "Rifleman";
  if (I % 8 == 0) P.SquadName = ""; else if (I % 4 < 2) P.SquadName = "A"; else if (I % 4 == 2) P.SquadName = "B"; else P.SquadName = "C";
  P.bIsMedic = I == 4 || I == 9;
  Found = false;
  for (J = 0; J < G.PRIArray.Length; J++)
   if (G.PRIArray[J] == P) Found = true;
  if (!Found) G.AddPRI(P);
 }
 // Explicit spectator flags exercise both accepted states. A teamless joining
 // actor below must not appear merely because it has no team.
 for (I=0; I<2; I++)
 {
  P=Spawn(class'PlayerReplicationInfo');
  if (P==None) continue;
  Spectators[I]=P;
  P.PlayerID=20000+I;
  if (I==0) P.PlayerName="-=LGC=-Milo";
  else P.PlayerName=".NOOB^";
  P.Team=None;
  P.bIsSpectator=I%2==0;
  P.bOnlySpectator=I%2!=0;
  P._iTrust=10+I*8;
  P.bAdmin=I==0;
  Found=false;
  for (J=0; J<G.PRIArray.Length; J++)
   if (G.PRIArray[J]==P) Found=true;
  if (!Found) G.AddPRI(P);
 }
 Joining=Spawn(class'PlayerReplicationInfo');
 if (Joining!=None)
 {
  Joining.PlayerID=21000;
  Joining.PlayerName="TEST_JOINING_NOT_SPECTATOR";
  Joining.Team=None;
  Joining.bIsSpectator=false;
  Joining.bOnlySpectator=false;
  Found=false;
  for (J=0; J<G.PRIArray.Length; J++)
   if (G.PRIArray[J]==Joining) Found=true;
  if (!Found) G.AddPRI(Joining);
 }
 Log("AAO LAYOUT FIXTURE: DESIGN PREVIEW: 16 team players, 2 spectators, 1 joining; local only");
}
// Synthetic country coverage, invoked only by the fixture build's state timer.
function PopulateCountries(AAOGameState GameState)
{
 local int I;
 local string Codes[20];
 Codes[0]="AT"; Codes[1]="BE"; Codes[2]="BR"; Codes[3]="CZ";
 Codes[4]="DE"; Codes[5]="FI"; Codes[6]="FR"; Codes[7]="GB";
 Codes[8]="HU"; Codes[9]="IT"; Codes[10]="LT"; Codes[11]="NL";
 Codes[12]="PL"; Codes[13]="PT"; Codes[14]="RO"; Codes[15]="SE";
 Codes[16]="UA"; Codes[17]="US"; Codes[18]=""; Codes[19]="ZZ";
 for (I=0;I<16;I++)
 {
  if (Fixtures[I] == None) continue;
  GameState.UpdatePlayer(32+I,Fixtures[I],-1,-1);
  GameState.SetCountry(Fixtures[I],Codes[I%20]);
  if (I == 0 || I == 9) GameState.SetTier(Fixtures[I], 1);
  else if (I == 3 || I == 12) GameState.SetTier(Fixtures[I], 2);
  else if (I == 5 || I == 14) GameState.SetTier(Fixtures[I], 3);
  if (!LoggedCountries) Log("AAO FLAG SOURCE " $ Fixtures[I].PlayerName $ " slot=" $ GameState.PlayerSlot(Fixtures[I]) $ " code=" $ GameState.GetCountry(GameState.PlayerSlot(Fixtures[I])));
 }
 // Slots 16..27 leave space for the real local test client and team fixtures.
 for (I=0; I<2; I++)
 {
  if (Spectators[I]==None) continue;
  GameState.UpdatePlayer(16+I,Spectators[I],-1,-1);
  GameState.SetCountry(Spectators[I],Codes[(I+12)%20]);
  if (I == 0) GameState.SetTier(Spectators[I], 1);
 }
 LoggedCountries = Fixtures[0] != None;
}
function Destroyed()
{
 local int I;
 for (I = 0; I < 16; I++)
  if (Fixtures[I] != None) Fixtures[I].Destroy();
 for (I=0; I<2; I++)
  if (Spectators[I]!=None) Spectators[I].Destroy();
 if (Joining!=None) Joining.Destroy();
 Super.Destroyed();
}
defaultproperties
{
 PreviewNames(0)="H.Blacksmith"
 PreviewNames(1)="pr0patrio^-Xan-[PL]"
 PreviewNames(2)=".YOshii^"
 PreviewNames(3)="BMX=BRU$$ELS"
 PreviewNames(4)="zibi"
 PreviewNames(5)="motard"
 PreviewNames(6)=".Bart^"
 PreviewNames(7)="[AAT]madstoner"
 PreviewNames(8)="Showtime"
 PreviewNames(9)="Antibiotics"
 PreviewNames(10)="GrzesiX"
 PreviewNames(11)="watnc.star"
 PreviewNames(12)="xgamma"
 PreviewNames(13)="HiTsi[FIN]"
 PreviewNames(14)="[HT]TokyoBayCruise"
 PreviewNames(15)="NiaGaRaZe"
 bAddToServerPackages=True
}
