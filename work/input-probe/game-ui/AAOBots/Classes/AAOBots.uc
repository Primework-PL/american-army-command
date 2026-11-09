//=============================================================================
// AAOBots: Deathmatch bots (owner, 9 Nov 2026: "boty AI inteligentne poruszajace sie jak prawdziwi gracze, tylko na
// deathmatch"). Server-only mutator (not a ServerPackage: players download nothing). aa-server.mjs adds it with
// AddMutator, writes SpawnLoc / SpawnRot / TeamID / BotName (vectors cannot be passed to a function through the session)
// and calls SpawnBot(); the game's own NPC soldier code (NPCPlayerStart.CreateNPC) makes the controller and the armed pawn.
// "te boty tez musza jakos figurowac oficjalnie na listach tabel i nazywac sie Ruble, Marshal, Apollo, Bober, Gunman":
// every bot gets a player card (AGP_PlayerReplicationInfo, bBot, team 0 = the Deathmatch team) under its name, so the
// score tables list it and the game counts its kills / deaths. The card is kept per name across respawns (one row each).
//=============================================================================
class AAOBots extends Mutator;

var vector SpawnLoc;
var rotator SpawnRot;
var int TeamID;
var string BotName;
var string LastError;
var Controller LastBot;
var int Made;
var array<PlayerReplicationInfo> Cards;

function PlayerReplicationInfo CardFor(string N, Controller C)
{
	local int i;
	local PlayerReplicationInfo P;
	for (i = 0; i < Cards.Length; i++)
		if (Cards[i] != None && Cards[i].PlayerName ~= N)
		{
			P = Cards[i];
			P.SetOwner(C);
			return P;
		}
	P = Spawn(class'AGP_PlayerReplicationInfo', C);
	if (P == None) return None;
	P.PlayerName = N;
	P.PlayerID = 9000 + Cards.Length;
	P.bBot = true;
	Cards[Cards.Length] = P;
	return P;
}

// N = the bot's name: strings reach the game only as a function parameter through the session (writeProperty of a
// StrProperty does nothing), so BotName is set here.
function bool SpawnBot(optional string N)
{
	local AAOBotStart S;
	local Controller C;
	local PlayerReplicationInfo P;
	LastError = "";
	LastBot = None;
	if (N != "") BotName = N;
	S = Spawn(class'AAOBotStart',,, SpawnLoc, SpawnRot);
	// the spot taken (a pawn or a wall right there): a little higher, then a step to each side (owner 9 Nov: bots did not come back)
	if (S == None) S = Spawn(class'AAOBotStart',,, SpawnLoc + vect(0,0,48), SpawnRot);
	if (S == None) S = Spawn(class'AAOBotStart',,, SpawnLoc + vect(90,0,30), SpawnRot);
	if (S == None) S = Spawn(class'AAOBotStart',,, SpawnLoc + vect(-90,0,30), SpawnRot);
	if (S == None) S = Spawn(class'AAOBotStart',,, SpawnLoc + vect(0,90,30), SpawnRot);
	if (S == None) S = Spawn(class'AAOBotStart',,, SpawnLoc + vect(0,-90,30), SpawnRot);
	if (S == None) { LastError = "start spot not spawned"; return false; }
	S.iNPCTeamID = TeamID;
	C = S.CreateNPC(true, SpawnLoc, SpawnRot, false);
	if (C == None) { LastError = "CreateNPC returned None"; S.Destroy(); return false; }
	LastBot = C;
	Made++;
	if (BotName != "")
	{
		P = CardFor(BotName, C);
		if (P != None)
		{
			C.PlayerReplicationInfo = P;
			P.bOutOfLives = false;
			// the game clears bDead only for players: the score table showed respawned bots as dead ('Alive 2 / 6')
			if (AGP_PlayerReplicationInfo(P) != None) AGP_PlayerReplicationInfo(P).bDead = false;
			P.bIsSpectator = false;
			// the other team: a player who kills a bot gets a kill, not a teamkill (owner 9 Nov 06:20: zibi 8 kills = score -320)
			if (Level.GRI != None && Level.GRI.Teams[1] != None) P.Team = Level.GRI.Teams[1];
			if (C.Pawn != None) C.Pawn.PlayerReplicationInfo = P;
			// AA's PlayerReplicationInfo does not add itself to the list the score tables read
			if (Level.GRI != None) Level.GRI.AddPRI(P);
		}
		else LastError = "no player card";
	}
	if (C.Pawn == None) { LastError = "controller without pawn"; return false; }
	return LastError == "";
}

defaultproperties
{
	TeamID=2
}
