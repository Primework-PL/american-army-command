// Spawn through the engine's script lifecycle, before any players join.
class AAOBootstrap extends Mutator;
function PostBeginPlay()
{
 local AAOGameState G;
 Super.PostBeginPlay();
 if (Role != ROLE_Authority) return;
 foreach DynamicActors(class'AAOGameState', G) return;
 G = Spawn(class'AAOGameState');
 if (G == None) Log("AAO285 UI: state spawn failed");
 else Log("AAO285 UI: state spawned");
}

defaultproperties
{
 bAddToServerPackages=True
}
