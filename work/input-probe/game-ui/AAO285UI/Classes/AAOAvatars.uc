// Account avatars on the in-game player cards (owner, 9 Nov 2026: "jak ktos kliknie na czyjs profil to musi mu sie jego
// avatar pokazac"). Plan and engine facts: docs/AVATARS-IN-GAME.md.
//
// UnrealScript cannot decode a picture, so the pixels come from the client next to the script:
//  - the card asks for a player: WantId = PlayerID + 1 (Show, every frame while the card is open);
//  - the browser engine's worker (gpu-init-worker watchAvatars) or, later, aao285-run.exe --avatars sees WantId, downloads
//    /api/avatar/<name>, writes 64x64 pixels into Slot's mip 0, sets Slot.bParametric (never reloaded from the package)
//    and Slot.bRealtimeChanged (the renderer uploads it again), then writes ReadyId = WantId;
//  - the card draws Slot only while ReadyId == WantId, else the default soldier (no wrong face, no flicker).
// A player without an own avatar keeps the soldier (the client never sets ReadyId for the default picture).
// The native helper finds this object by the two marker ints right before WantId: keep the four ints together.
class AAOAvatars extends Object;

#exec TEXTURE IMPORT NAME=AvatarSlot FILE="Textures\AvatarSlot.tga" GROUP="UI" MIPS=OFF FLAGS=2

var int AvMagicA, AvMagicB, WantId, ReadyId;
var Texture Slot;
var FinalBlend SlotBlend;
// Tracker tab: any account by name (not only a player on this server). WantId is then negative (-1 - a hash of the
// name) and the client reads the name from here; an older client knows no negative id and leaves the soldier.
var string WantName;

// true when the slot holds this player's avatar now (also asks the client for it)
function bool Show(PlayerReplicationInfo P)
{
 if (P == None) return false;
 WantName = "";
 WantId = P.PlayerID + 1;
 return ReadyId != 0 && ReadyId == WantId;
}

function Draw(Canvas C, PlayerReplicationInfo P, float X, float Y, float Size)
{
 local byte OldStyle;
 local color OldColor;
 if (!Show(P) || Slot == None)
 {
  class'AAOArt'.static.DrawDefaultAvatar(C, X, Y, Size);
  return;
 }
 if (SlotBlend == None)
 {
  SlotBlend = new class'FinalBlend';
  SlotBlend.Material = Slot;
  SlotBlend.FrameBufferBlending = FB_AlphaBlend;
  SlotBlend.ZWrite = false;
  SlotBlend.ZTest = false;
 }
 OldStyle = C.Style; OldColor = C.DrawColor;
 C.Style = 1; C.DrawColor = class'Canvas'.static.MakeColor(255, 255, 255, 255);
 C.SetPos(X, Y); C.DrawTile(SlotBlend, Size, Size, 0, 0, 64, 64);
 C.Style = OldStyle; C.DrawColor = OldColor;
}

function bool ShowName(string N)
{
 local int I, H;
 if (N == "") return false;
 for (I = 0; I < Len(N); I++) H = (H * 31 + Asc(Mid(N, I, 1))) & 67108863;
 WantName = N;
 WantId = -1 - H;
 return ReadyId != 0 && ReadyId == WantId;
}
function DrawName(Canvas C, string N, float X, float Y, float Size)
{
 local byte OldStyle;
 local color OldColor;
 if (!ShowName(N) || Slot == None)
 {
  class'AAOArt'.static.DrawDefaultAvatar(C, X, Y, Size);
  return;
 }
 if (SlotBlend == None)
 {
  SlotBlend = new class'FinalBlend';
  SlotBlend.Material = Slot;
  SlotBlend.FrameBufferBlending = FB_AlphaBlend;
  SlotBlend.ZWrite = false;
  SlotBlend.ZTest = false;
 }
 OldStyle = C.Style; OldColor = C.DrawColor;
 C.Style = 1; C.DrawColor = class'Canvas'.static.MakeColor(255, 255, 255, 255);
 C.SetPos(X, Y); C.DrawTile(SlotBlend, Size, Size, 0, 0, 64, 64);
 C.Style = OldStyle; C.DrawColor = OldColor;
}

defaultproperties
{
 AvMagicA=1098273073
 AvMagicB=2051241547
 Slot=Texture'AAO285UI.UI.AvatarSlot'
}
