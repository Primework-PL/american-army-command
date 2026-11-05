// LOCAL LAYOUT TEST ONLY. Excluded from normal packages by build.py.
// Synthetic replicated actors exercise long names, signed points and roster scrolling.
class AAOLayoutFixture extends Mutator;
var PlayerReplicationInfo Fixtures[32];
var bool LoggedCountries;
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
 for (I = 0; I < 32; I++)
 {
  P = Spawn(class'PlayerReplicationInfo');
  if (P == None) continue;
  Fixtures[I] = P;
  P.PlayerID = 10000 + I; // Distinct fixture IDs, never production players.
  P.PlayerName = "TEST_" $ string(I + 1) $ "_Layout_Player";
  if (I == 31) P.PlayerName = "TEST_32_Last_Player_With_Long_Name";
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
  Found = false;
  for (J = 0; J < G.PRIArray.Length; J++)
   if (G.PRIArray[J] == P) Found = true;
  if (!Found) G.AddPRI(P);
 }
 Log("AAO LAYOUT FIXTURE: 32 synthetic players; local visual test only");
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
 for (I=0;I<32;I++)
 {
  if (Fixtures[I] == None) continue;
  GameState.UpdatePlayer(32+I,Fixtures[I],-1,-1);
  GameState.SetCountry(Fixtures[I],Codes[I%20]);
  if (!LoggedCountries) Log("AAO FLAG SOURCE " $ Fixtures[I].PlayerName $ " slot=" $ GameState.PlayerSlot(Fixtures[I]) $ " code=" $ GameState.GetCountry(GameState.PlayerSlot(Fixtures[I])));
 }
 LoggedCountries = Fixtures[0] != None;
}
function Destroyed()
{
 local int I;
 for (I = 0; I < 32; I++)
  if (Fixtures[I] != None) Fixtures[I].Destroy();
 Super.Destroyed();
}
defaultproperties
{
 bAddToServerPackages=True
}
