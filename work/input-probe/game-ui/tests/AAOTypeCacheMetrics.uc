// Test-only access to inherited baked metrics: avoids UE2's 255-byte context limit.
class AAOTypeCacheMetrics extends AAOType;
static function float Metric(int Face, int Code)
{
 return default.Advance[Face*95+Code-32];
}
