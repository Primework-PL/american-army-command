// Test-only commandlet: copy into the scratch package after a normal build, then
// compile and run AAO285UI.AAOTypeCacheTest. Never include in the shipped package.
class AAOTypeCacheTest extends Commandlet;
var int Failures, Checks;
function Check(bool Condition, string Label)
{
 Checks++;
 if (!Condition) { Failures++; Log("Error: font cache " $ Label); }
}
event int Main(string Params)
{
 local int Face, Code;
 local float Expected;
 local string S;
 Check(class'AAOType'.static.Supports(""), "empty coverage");
 Check(class'AAOType'.static.Width("",0,2) == 0, "empty width");
 // These two one-character strings deliberately share the sampled hash bucket.
 Check(class'AAOType'.static.TextSlot("A",0) == class'AAOType'.static.TextSlot(Chr(321),0), "collision fixture");
 Check(class'AAOType'.static.Supports("A"), "ASCII before collision");
 Check(!class'AAOType'.static.Supports(Chr(321)), "Unicode collision");
 Check(!class'AAOType'.static.Supports(Chr(321)), "cached Unicode fallback");
 Check(class'AAOType'.static.Supports("A"), "ASCII after collision");
 Check(!class'AAOType'.static.Supports(Chr(31)), "lower boundary");
 Check(!class'AAOType'.static.Supports(Chr(127)), "upper boundary");
 for (Face=0;Face<13;Face++)
  for (Code=32;Code<=126;Code++)
  {
   S = Chr(Code) $ "A0";
   // Independent expected sum from the three baked glyph metrics.
   Expected = class'AAOTypeCacheMetrics'.static.Metric(Face,Code) +
    class'AAOTypeCacheMetrics'.static.Metric(Face,65) + class'AAOTypeCacheMetrics'.static.Metric(Face,48);
   Check(class'AAOType'.static.Supports(S), "ASCII coverage");
   Check(class'AAOType'.static.Width(S,Face) == Expected, "cold width");
   Check(class'AAOType'.static.Width(S,Face) == Expected, "warm width");
   Check(class'AAOType'.static.Width(S,Face,2) == Expected+4, "tracking change");
   Check(class'AAOType'.static.Width(S,Face,-1) == Expected-2, "negative tracking");
   Check(class'AAOType'.static.Width(S,Face) == Expected, "tracking reset");
  }
 Check(class'AAOType'.static.Width("ABC",-1) == class'AAOType'.static.Width("ABC",0), "lower face clamp");
 Check(class'AAOType'.static.Width("ABC",99) == class'AAOType'.static.Width("ABC",12), "upper face clamp");
 if (Failures == 0) Log("PASS native font cache: " $ Checks $ " checks");
 else Log("Error: font cache failures=" $ Failures);
 return Failures;
}
defaultproperties
{
 IsClient=False
 IsServer=False
 IsEditor=True
 LogToStdout=True
}
