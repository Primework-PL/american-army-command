// Rank icons on the in-game scoreboard (owner, 4 Nov). The scoreboard (Esc / F1) draws one per-player icon after the
// class icons: AATeamList.Group[PRI.GetGroup()] (AGP_Interface, a dynamic array of 25 textures in the stock package,
// GetGroupIcon returns None when the index is past its end), driven by the replicated byte PlayerReplicationInfo._Group.
// Every player shows the rank of his account (aac_stats.RANKS by honor); the owner and developers show the same rank
// with the AA Dev Team mark in the corner (one slot per player, so the two are one combined texture).
//
// The textures live in our own package Textures/AAO285_Ranks.utx (served from the game root, made by
// tools: rank-icons-package below). The stock array has 25 entries; browser clients get entries 25..50 appended at
// run time by the game runtime (test-core.mjs groupIcons, from gpu-init-worker.mjs). Native ArmyOps.exe clients keep
// the stock array: for them indices past 24 draw no icon (no error, GetGroupIcon checks Group.Length).
//
// Indices 25..37 = ranks, 38..50 = rank + DEV. None of them is in the set with side effects (1, 2, 3, 7, 20 make
// PRI.SuperUser() true; 160/161/180 are remapped by GetGroup()).
export const RANKS=[
 ['recruit','Recruit',10],['pvt','Private',20],['pfc','Private First Class',30],['cpl','Corporal',40],
 ['sgt','Sergeant',50],['ssg','Staff Sergeant',60],['sfc','Sergeant First Class',70],['msg','Master Sergeant',80],
 ['sgm','Sergeant Major',90],['1lt','Lieutenant',100],['cpt','Captain',104],['maj','Major',107],['gen','General',110]];
export const RANK_GROUP_BASE=25,RANK_DEV_GROUP_BASE=RANK_GROUP_BASE+RANKS.length;
export const ICON_PACKAGE='AAO285_Ranks';

// Rank number (0 = Recruit .. 12 = General) for an honor level, as aac_stats.rank().
export const rankOf=honor=>{const lv=Math.max(10,Math.min(110,Math.round(Number(honor)||0)));let i=0;RANKS.forEach((r,k)=>{if(lv>=r[2])i=k;});return i;};
// Group value for a player: his rank icon, or rank + DEV for the owner / developers.
export const rankGroup=(honor,dev=false)=>(dev?RANK_DEV_GROUP_BASE:RANK_GROUP_BASE)+rankOf(honor);

// Entries the browser client appends to AATeamList.Group / GroupDescriptions (hover text = rank name).
export const groupIconEntries=()=>[
 ...RANKS.map(([icon,name],i)=>({index:RANK_GROUP_BASE+i,texture:`${ICON_PACKAGE}.rank_${icon}`,text:name})),
 ...RANKS.map(([icon,name],i)=>({index:RANK_DEV_GROUP_BASE+i,texture:`${ICON_PACKAGE}.rankdev_${icon}`,text:name+' - AAO285 Dev Team'}))];
