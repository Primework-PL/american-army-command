//=============================================================================
// AAOBots: Deathmatch bots (owner, 9 Nov 2026: "boty AI inteligentne poruszajace sie jak prawdziwi gracze, tylko na
// deathmatch"). Server-only mutator (not a ServerPackage: players download nothing). aa-server.mjs adds it with
// AddMutator, writes SpawnLoc / SpawnRot / TeamID (vectors cannot be passed to a function through the session) and calls
// SpawnBot(); the game's own NPC soldier code (NPCPlayerStart.CreateNPC) makes the controller and the armed pawn.
// Step 1 of the bot work: prove that a stock NPC can be made on a Deathmatch map at run time.
//=============================================================================
class AAOBots extends Mutator;

var vector SpawnLoc;
var rotator SpawnRot;
var int TeamID;
var string LastError;
var Controller LastBot;
var int Made;

function bool SpawnBot()
{
	local AAOBotStart S;
	local Controller C;
	LastError = "";
	LastBot = None;
	S = Spawn(class'AAOBotStart',,, SpawnLoc, SpawnRot);
	if (S == None) { LastError = "start spot not spawned"; return false; }
	S.iNPCTeamID = TeamID;
	C = S.CreateNPC(true, SpawnLoc, SpawnRot, true);
	if (C == None) { LastError = "CreateNPC returned None"; S.Destroy(); return false; }
	LastBot = C;
	Made++;
	if (C.Pawn == None) { LastError = "controller without pawn"; return false; }
	return true;
}

defaultproperties
{
	TeamID=2
}
