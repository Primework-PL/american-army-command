// Which map is what kind (owner, 12 Nov 2026: "lista map przypisana do trybu ... serwer COOP tylko mapy COOP z botami,
// serwer PvP standardowe mapy PvP w tym ES2"). Source: the map census of 12 Nov 2026 (aa-server AAC_MAP_CENSUS=1, every
// multiplayer map of the 2.8.5 game root loaded on a dedicated server; docs/MAPS-STATUS.md "Map census"):
//  - CO-OP = the level carries start points for the game's own enemy AI (NPCPlayerStartGrunt / NCO / Commando ...);
//  - ES2 (Every Soldier a Sensor) = the level carries ES2 objects (AGP_CoopESSObjective / AGP_ESSObjective, ES2Trigger).
//    ES2 is not a separate map file in 2.8.5 except ES2 Bridge / ES2 Border / ES2 McKenna: SF Courtyard, SF Hospital,
//    SF Extraction and Urban Assault carry the objects in their normal file. They stay PvP maps with their own rules.
//  - Civilians alone (District, SF Hospital SE, SF Hospital, SF Extraction, SF Refinery) do not make a co-op map.
// The map vote (map-vote.mjs through aa-server.mjs) offers only the maps of the server's own kind.
// Owner, 14 Nov 2026: the kinds are NOT mixed, each has its own server: "Coop to walka z botami, ES2 to ES2, Public to
// mapy klasyczne". So: kind 'coop' = the AI maps without ES2; kind 'es2' = the ES2 map files (ES2 Border, with its AI,
// goes there by the owner's pick); every other kind = the classic maps. Urban Assault, SF Courtyard, SF Hospital and
// SF Extraction carry ES2 objects inside but are classic maps and stay on Public.
// Owner, 14 Nov 2026 later: "zrob wszystkie mapy ... urban assault mout mackenna i inne": the ES2 server offers EVERY
// multiplayer map with ES2 objects: the two ES2 files + the four classic maps that carry the objects (they stay on
// Public too: there they are the classic maps, the same file). ES2 McKenna is not one of them: it has one player start
// (AGP_PlayerStart, single-player advanced training, UModel -list 14 Nov); MOUT McKenna has no ES2 objects.
export const COOP_MAPS=['SFSnakePlain','Interdiction'];
export const ES2_MAPS=['ES2Bridge','ES2Border'];                                   // ES2 server only
export const ES2_CLASSIC_MAPS=['Urban_Assault','SFCourtyard','SFhospital','SFextraction'];  // ES2 server AND Public
// Maps that do not run on a dedicated server (census: the engine stops) or are not multiplayer maps: never offered.
export const NOT_VOTABLE=['Recruiting_Station','ES2McKenna','Entry','Entry2'];
// Maps a server may offer without a preload list of its own (server-control knownMaps): every co-op map and every ES2
// map. Their files must still be in the game root.
export const EXTRA_KNOWN=[...new Set([...COOP_MAPS,...ES2_MAPS,...ES2_CLASSIC_MAPS])];
// The names players know (the launcher's free-roam titles); other maps: the file name with spaces.
const TITLES={Bridge:'Bridge Crossing',FLS:'FLS Assault',JRTC_Farm:'JRTC Farm Raid',Pipeline_SF:'SF Pipeline',Tunnel:'Collapsed Tunnel',
 ES2Border:'ES2 Border',ES2Bridge:'ES2 Bridge',ES2McKenna:'ES2 McKenna',SFCourtyard:'SF Courtyard',SFDockside:'SF Dockside',SFHospitalSE:'SF Hospital SE',
 SFPCR:'SF PCR',SFSnakePlain:'SF Snake Plain',SFWaterTreatment:'SF Water Treatment',SFarctic:'SF Arctic',SFblizzard:'SF Blizzard',SFcsar:'SF CSAR',
 SFextraction:'SF Extraction',SFhospital:'SF Hospital',SFoasis:'SF Oasis',SFrecon:'SF Recon',SFsandstorm:'SF Sandstorm',SFtaiga:'SF Taiga',SFvillage:'SF Village',
 SMU_GH_RiverVillage:'River Village',SMU_GH_SFFloodgate:'SF Floodgate',SMU_GH_SFOldTown:'SF Old Town',SMU_GH_SFRefinery:'SF Refinery',Pool_day:'Pool Day'};
const low=list=>new Set(list.map(m=>m.toLowerCase()));
const coop=low(COOP_MAPS),es2=low(ES2_MAPS),es2classic=low(ES2_CLASSIC_MAPS),never=low(NOT_VOTABLE),titles=new Map(Object.entries(TITLES).map(([k,v])=>[k.toLowerCase(),v]));
export const isCoopMap=m=>coop.has(String(m).toLowerCase());
export const isES2Map=m=>es2.has(String(m).toLowerCase());
// every map the ES2 server offers (ES2 files + classic maps with ES2 objects)
export const hasES2=m=>isES2Map(m)||es2classic.has(String(m).toLowerCase());
export const mapTitle=m=>titles.get(String(m).toLowerCase())||String(m).replace(/_/g,' ');
// The kind a map belongs to: 'coop', 'es2' or 'classic'.
export const mapKind=m=>isCoopMap(m)?'coop':isES2Map(m)?'es2':'classic';
// The map group a server kind offers: coop -> 'coop', es2 -> 'es2', anything else (standard, mapvote, ffa ...) -> 'classic'.
export const kindGroup=kind=>{const k=String(kind||'').toLowerCase();return k==='coop'||k==='es2'?k:'classic';};
// The maps of a list that fit a server kind. Coop: AI maps only; ES2: every map with ES2 objects; classic: the rest
// (incl. the classic maps that carry ES2 objects). Maps that cannot run are dropped for every kind.
export function mapsForKind(maps,kind){const want=kindGroup(kind);
 return (maps||[]).filter(m=>typeof m==='string'&&!never.has(m.toLowerCase())&&(want==='es2'?hasES2(m):mapKind(m)===want));}
// The line a player sees in maplist: the title; on the ES2 server the classic maps get "ES2 " in front, like the ES2
// files ("ES2 Urban Assault", owner 14 Nov 2026), the same name the server list shows (serve-isolated server_map_title).
export const voteTitle=(m,kind)=>{const t=mapTitle(m);return kindGroup(kind)==='es2'&&!/^ES2/i.test(t)?'ES2 '+t:t;};
// The header of maplist per server kind.
export const listTitle=kind=>({coop:'Co-op maps',es2:'ES2 maps'})[kindGroup(kind)]||'Maps';
