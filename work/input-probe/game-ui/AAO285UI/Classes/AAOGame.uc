// Test (MAC 7 Nov): a game class inside AAO285UI. Started with ?game=AAO285UI.AAOGame the engine loads this package
// before Listen (like a URL mutator does through bAddToServerPackages) without any mutator on the URL, so the
// package should enter the net package map and native clients load it. Behaviour = AGP_GameTeamObjective unchanged.
class AAOGame extends AGP_GameTeamObjective;

defaultproperties
{
}
