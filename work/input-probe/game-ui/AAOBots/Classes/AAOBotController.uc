//=============================================================================
// AAOBotController: the body of a Deathmatch bot (owner, 9 Nov 2026: "zrob mu mozg", 06:20: "malo chodza ... mozg jak
// orzeszek ... maja jak czlowiek domyslic sie jak sie chodzi po mapie, strzela, wychylki ... miedzy soba tez niech
// strzelaja bo tu jest kazdy na kazdego").
//
// It is the game's own NPC soldier (NPCGruntController: aiming, shooting, reloading, cover reactions) plus:
// - eyes and ears for EVERY pawn: the NPC sight only reports human players, so a bot never fought another bot. Every
//   ~0.3 s the bot looks for the nearest pawn it can see (in front, about 140 degrees, clear line) or hear (running or
//   close behind it) and makes it its target (SetDesiredTarget -> the NPC's Targeting state aims and fires);
// - moving in a fight: every 2-4.5 s it side-steps across the enemy's line of fire while still facing it (strafe),
//   sometimes crouches, and leans out left / right between steps;
// - walking a route: bot-brain.mjs (server) plans routes on the map learned from players and writes the next point into
//   MoveGoal + bumps MoveSerial; the bot runs there with the engine's MoveTo;
// - getting unstuck: no progress for 1.2 s on a route -> a short run in a free direction, the brain picks a new route.
//=============================================================================
class AAOBotController extends NPCGruntController;

var vector MoveGoal;
var int MoveSerial;
var int DoneSerial;
var bool bWalkMove;
// NPCGruntController never sets the NPC pawn's own speed (only AgentController does): fNPC_Speed stays 0 and the pawn
// does not move at all, even with MoveTo running (Dev test 9 Nov 05:10: 300 -> runs at its GroundSpeed 220)
var float RunSpeed;
var float NextLook, NextDodge, NextLean, LeanUntil, StuckCheck;
var vector LastPos, SideGoal;
var int Stucks;

function KeepSpeed()
{
	if (AGP_Pawn(Pawn) != None && AGP_Pawn(Pawn).fNPC_Speed <= 0)
	{
		AGP_Pawn(Pawn).fNPC_RunSpeed = RunSpeed;
		AGP_Pawn(Pawn).fNPC_Speed = RunSpeed;
	}
}

function vector EyeOf(Pawn P)
{
	return P.Location + vect(0,0,1) * P.BaseEyeHeight;
}

// can this bot notice P right now (sight in front, hearing close or running nearby)
function bool Notices(Pawn P)
{
	local float D;
	local vector Dir;
	if (P == None || P == Pawn || P.Health <= 0 || P.bDeleteMe) return false;
	D = VSize(P.Location - Pawn.Location);
	if (D > 7500) return false;
	Dir = Normal(P.Location - Pawn.Location);
	if (D > 700 && (Dir dot vector(Pawn.Rotation)) < 0.34)
	{
		// behind it: only heard (running / jumping within 18 m)
		if (D > 1000 || VSize(P.Velocity) < 160) return false;
	}
	return FastTrace(EyeOf(P), EyeOf(Pawn)) || FastTrace(P.Location, EyeOf(Pawn));
}

function LookAround()
{
	local Pawn P, Best;
	local float D, BD;
	if (Enemy != None && Enemy.Health > 0 && !Enemy.bDeleteMe && Notices(Enemy)) return;
	BD = 1000000;
	foreach DynamicActors(class'Pawn', P)
		if (Notices(P))
		{
			D = VSize(P.Location - Pawn.Location);
			if (D < BD) { BD = D; Best = P; }
		}
	if (Best != None && Best != Enemy) SetDesiredTarget(Best);
}

function LeanSomeWay()
{
	local AGP_Pawn A;
	A = AGP_Pawn(Pawn);
	if (A == None) return;
	if (FRand() < 0.35) A.ResetLean();
	else if (FRand() < 0.5) A.LeanLeft(true);
	else A.LeanRight(true);
	LeanUntil = Level.TimeSeconds + 0.8 + FRand() * 1.4;
}

// a side step across the enemy's line of fire, only onto free floor
function bool PickSideStep()
{
	local vector Side, Dest;
	local int Try;
	if (Enemy == None) return false;
	Side = Normal(Normal(Enemy.Location - Pawn.Location) cross vect(0,0,1));
	for (Try = 0; Try < 2; Try++)
	{
		if ((FRand() < 0.5) == (Try == 0)) Side = -Side;
		Dest = Pawn.Location + Side * (170 + FRand() * 230) + Normal(Enemy.Location - Pawn.Location) * (FRand() * 160 - 60);
		if (FastTrace(Dest, Pawn.Location) && !FastTrace(Dest - vect(0,0,160), Dest))
		{
			SideGoal = Dest;
			return true;
		}
	}
	return false;
}

function Unstick()
{
	local vector Dest;
	local int Try;
	for (Try = 0; Try < 6; Try++)
	{
		Dest = Pawn.Location + VRand() * (220 + FRand() * 200);
		Dest.Z = Pawn.Location.Z;
		if (FastTrace(Dest, Pawn.Location) && !FastTrace(Dest - vect(0,0,180), Dest))
		{
			SideGoal = Dest;
			DoneSerial = MoveSerial;
			GotoState('AAOUnstick');
			return;
		}
	}
	DoneSerial = MoveSerial;
	GotoState('SearchForTarget');
}

function Tick(float DeltaTime)
{
	Super.Tick(DeltaTime);
	if (Pawn == None || Pawn.Health <= 0) return;
	KeepSpeed();
	if (Level.TimeSeconds >= NextLook)
	{
		NextLook = Level.TimeSeconds + 0.25 + FRand() * 0.15;
		LookAround();
	}
	if (Enemy != None && Enemy.Health > 0 && !Enemy.bDeleteMe)
	{
		if (Level.TimeSeconds >= NextLean) { NextLean = Level.TimeSeconds + 1.6 + FRand() * 2.6; LeanSomeWay(); }
		if (Level.TimeSeconds >= NextDodge && !IsInState('AAODodge'))
		{
			NextDodge = Level.TimeSeconds + 1.8 + FRand() * 2.7;
			if (PickSideStep()) GotoState('AAODodge');
		}
		return;
	}
	if (LeanUntil > 0 && Level.TimeSeconds > LeanUntil && AGP_Pawn(Pawn) != None) { AGP_Pawn(Pawn).ResetLean(); LeanUntil = 0; }
	if (IsInState('AAOMove'))
	{
		if (Level.TimeSeconds >= StuckCheck)
		{
			StuckCheck = Level.TimeSeconds + 1.2;
			if (VSize(Pawn.Location - LastPos) < 40) { Stucks++; Unstick(); }
			LastPos = Pawn.Location;
		}
		return;
	}
	if (MoveSerial != DoneSerial && !IsInState('AAODodge') && !IsInState('AAOUnstick'))
	{
		LastPos = Pawn.Location;
		StuckCheck = Level.TimeSeconds + 1.2;
		GotoState('AAOMove');
	}
}

state AAOMove
{
Begin:
	DoneSerial = MoveSerial;
	KeepSpeed();
	if (Pawn != None)
		MoveTo(MoveGoal, None, bWalkMove);
	if (MoveSerial != DoneSerial)
		Goto('Begin');
	GotoState('SearchForTarget');
}

// strafe: run sideways while facing the enemy, sometimes crouch, then back to the NPC's own aiming and firing
state AAODodge
{
Begin:
	KeepSpeed();
	if (Pawn != None && Pawn.bIsCrouched) Pawn.ShouldCrouch(false);
	MoveTo(SideGoal, Enemy, false);
	if (Pawn != None && FRand() < 0.25) Pawn.ShouldCrouch(true);
	if (Enemy != None && Enemy.Health > 0)
	{
		Focus = Enemy;
		NPCChangeState('Targeting', 'ShootTarget');
	}
	else
		GotoState('SearchForTarget');
}

state AAOUnstick
{
Begin:
	KeepSpeed();
	MoveTo(SideGoal, None, false);
	GotoState('SearchForTarget');
}

defaultproperties
{
	RunSpeed=300
}
