//=============================================================================
// AAOBotStart: a start spot for one Deathmatch bot, spawned at run time (the stock NPCPlayerStart is placed in co-op maps
// by the level designer; Deathmatch maps have none). Server only, never replicated.
//=============================================================================
class AAOBotStart extends NPCPlayerStartGrunt;

defaultproperties
{
	bStatic=False
	bNoDelete=False
	RemoteRole=ROLE_None
	bEnabled=True
	ControllerClass=Class'AAOBotController'
}
