// Tracker and personnel jacket, shared by the launcher (play.aao285.gg, #/tracker, #/tracker/<name>) and the website
// (aao285.gg/tracker/, /tracker/<name>). One render code and one stylesheet (tracker-ui.css) so both look the same.
// The website gets byte-identical copies in site/tracker/ (node work/input-probe/sync-site-tracker.mjs; the test
// test-tracker-ui.mjs fails when they differ). Texts are strings.json keys (TRACKER_KEYS); the site gets them as
// site/tracker/tracker-strings.json from the same sync.
//
// createTrackerUI(ctx) needs: t(key,vars), lang(), nf(value,digits), el(tag,cls,text), api(path) -> JSON (throws with
// .status), asset(path) -> URL under launcher/assets, flagImg(code,alt), countryName(code), paintAvatar(el,user),
// mapThumbEl(map), fillCountries(select,value), hrefPlayer(name), hrefClan(tag), shareUrl(name).
// Optional (launcher only): me(), roleBadge(badge,cls), jacketActions(p,acts,{iconBtn,btnEl,own}) appends buttons,
// sidePanels(p,side,{panel,emptyEl,i18nEl,own}), jacketMeta(p,own,meta) appends the clan line (clans.mjs; without it the
// jacket shows the clan link or the "No clans yet" placeholder from clanLine below).

export const TRACKER_KEYS=['tracker','mapRankingOf','honor','honorN','honorToNext','maxHonor','notRankedYet','noSuchPlayer','statsUnavailable','personnelJacket',
 'online','offline','onlineInGameC','player_name_history','today','share_profile','copied','copyFailed','kills','deaths','kdLabel','score','perHour',
 'underHour','noRoundsShort','roundsN','activity','popularity','experience','hours_played_in_the_last_30_days_100_at_30_h','popularityHint',
 'total_playtime_100_at_400_h','daily_score','bestDay','last30','noRoundsYet','enter_a_map_name','mapsN','noMapsYet','noMapMatch','map_2','time',
 'hide','details','last_seen','time_played','filterWith','jkWithShort','match_history','noMatchesYet','noMatchMatch','server_and_map','played','kdPair','kdr',
 'length','withN','load_more_matches','lastTracked','service_record','in_service_since','playtime','playtimeDay','longest_session','rounds_played',
 'last_online','last_server','coop_missions','community_maps','noRoundsShortFull','player_banner','bannerHint','copy_bbcode','copy_link',
 'america_s_army_2_8_5','players_2','ranks','clans','search_player','searchClan','country','all_countries','all_maps','all_time','30_days','7_days',
 'trackingN','trackingNone','pageInfo','player','clanCol','members','avg_honor','rank_2','honorFrom','noClansMatch','noClansYet',
 'no_players_match_these_filters','noTrackerYet','previous','next','show_me','killsKd','noClanYet','roleDev','role_owner','role_head_admin',
 'role_game_admin','role_moderator','role_chat_mod','role_player',
 'stats_over_time','sot7d','sot30d','sot90d','sotAll','sotCustom','sotFrom','sotTo','sotRange','sotMetric','sotDate','sotTotal','sotRounds','sotPlayedN',
 'sotBest','sotNoData','sotWeekOf','sotPerDay','sotPerWeek','sotPerMonth','sotHonorAll','sotChart','sotShowMore','sotHint',
 'medals','noMedalsYet','mdTier1','mdTier2','mdTier3','mdProgress','md_founder','md_topTen','md_elite','md_marksman','md_service','md_veteran','md_leader','md_mapExpert','md_conduct','mdd_founder','mdd_topTen','mdd_elite','mdd_marksman','mdd_service','mdd_veteran','mdd_leader','mdd_mapExpert','mdd_conduct'];

// Ranked tab (matchmaking leaderboard per mode and season, /api/stats/ranked): its texts.
// Ban banner on the jacket (owner 4 Nov): permanent / until a date, PAC (cheating) or staff.
export const BAN_KEYS=['jkBannedPerm','jkBannedUntil','jkBannedPac','jkBannedStaff'];TRACKER_KEYS.push(...BAN_KEYS);
// PAC Anticheat 1.0 (owner 4 Nov, after AntiCheat Inc's AA2 history): PAC tab (search by name, GUID, 8-digit GUID) and the
// PAC panel on every jacket: status blue clean / red cheater / orange linked, GUIDs, ban history.
export const PAC_KEYS=['pacTab','pacLead','pacSearchPh','pacClean','pacCheater','pacLinked','pacLegClean','pacLegCheater','pacLegLinked','pacGuid','pacGuid8',
 'pacStatus','pacBans','pacNoBans','pacTypeAnticheat','pacTypeBan','pacPermanent','pacUntilD','pacLifted','pacEnded','pacNoMatch','pacTypeMore','pacBannedNow','pacPanel','pacFrom'];TRACKER_KEYS.push(...PAC_KEYS);
// Comments on the jacket (comments.py): read by everyone, written in the launcher by signed-in players.
export const COMMENT_KEYS=['cmTitle','cmEmpty','cmPlaceholder','cmSend','cmDelete','cmReport','cmReported','cmSignIn'];TRACKER_KEYS.push(...COMMENT_KEYS);
// Tabbed jacket (5 Nov 2026): tabs, public / matchmaking cards, medal book, map medals, friends.
export const JACKET_KEYS=['back','jkNoRankedYet','jkTabDM','jkDmNone','jkDmWins','jkPodiums','jkBestMatch','jkKillsMatch','jkPlace','jkDmRecent','jkDmMaps','jkDmAll','jkHsRate','jkDmApart','jkInTracker','jkTimePlayed','jkHonorProg','jkHonorMax','jkTabOverview','jkTabStats','jkTabMatches','jkTabMedals','jkTabMaps','jkTabFriends','jkPublic','jkMM','jkMMNone','jkPlacementLeft',
 'jkRecent','jkFullHistory','jkRankedMatches','jkEarned','jkNextTier','jkComplete','jkMapMedals','jkMapRounds','jkNoFriends','jkLast','jkPeak','jkMedalsCount',
 'jkRounds','jkHours','jkSrcNote','jkTrackerPos','jkWin','jkLoss','jkDraw','jkModeLevel','jkMoreSoon',
 'jkHeadshots','jkGrenadeKills','jkBestRound','jkMultiRounds','jkObjectives','jkWins','jkCatAll','jkCatCombat','jkCatObjectives','jkCatCareer','jkMapStars',
 'md_multiKill','mdd_multiKill','md_headhunter','mdd_headhunter','md_grenadier','mdd_grenadier','md_objective','mdd_objective','md_winner','mdd_winner',
 'jkType','jkResult','jkPublicShort','jkRoundsMatches','jkWinRate','jkHsPct','jkTracked','jkLast5','jkLatestMedals','jkAllMedals','jkK3','jkK5','jkK10','jkKillsHour','jkMedalsOf','jkMapMaster','jkClan','jkScoreHour',
 'md_mmPlaced','mdd_mmPlaced','md_mmLevel','mdd_mmLevel','md_mmWins','mdd_mmWins','md_mapRounds','md_mapMulti','md_mapObjective','md_mapWins','md_mapHeadshots',
 // match page (owner, 7 Nov 2026): one finished round with everyone who was on the server
 'jkMatch','jkMatchDetails','jkMatchPlayersN','jkMatchRoster','jkTeamN','jkNoTeam','jkNotTracked','jkNoSuchMatch','jkGuest','jkMatchOlder',
 // jacket actions (owner, 7 Nov 2026): Share everywhere, Report on the website too (opens the launcher); 'status' column (8 Nov)
 'reportPlayer','status'];
export const RANKED_KEYS=['tkrTab','tkrLead','tkrElo','tkrLevel','tkrMatches','tkrWld','tkrWin','tkrNone','tkrSeason'];TRACKER_KEYS.push(...RANKED_KEYS);TRACKER_KEYS.push(...JACKET_KEYS);
const SVG='http://www.w3.org/2000/svg';
const svgEl=(html,cls,label)=>{const s=document.createElementNS(SVG,'svg');s.setAttribute('viewBox','0 0 24 24');if(cls)s.setAttribute('class',cls);
 if(label){s.setAttribute('role','img');s.setAttribute('aria-label',label);}else s.setAttribute('aria-hidden','true');s.innerHTML=html;return s;};
const ICONS={share:'<path fill="currentColor" d="M18 16.1c-.8 0-1.5.3-2 .8l-7.1-4.2c.1-.2.1-.5.1-.7s0-.5-.1-.7L16 7.2c.5.5 1.2.8 2 .8 1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3c0 .2 0 .5.1.7L8 9.8C7.5 9.3 6.8 9 6 9c-1.7 0-3 1.3-3 3s1.3 3 3 3c.8 0 1.5-.3 2-.8l7.1 4.2c-.1.2-.1.4-.1.6 0 1.6 1.3 2.9 2.9 2.9s2.9-1.3 2.9-2.9-1.2-2.9-2.8-2.9z"/>',
 edit:'<path fill="currentColor" d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25zm17.7-10.2a1 1 0 0 0 0-1.42l-2.33-2.33a1 1 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>',
 friend:'<path fill="currentColor" d="M15 12c2.2 0 4-1.8 4-4s-1.8-4-4-4-4 1.8-4 4 1.8 4 4 4zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.7 0-8 1.3-8 4v2h16v-2c0-2.7-5.3-4-8-4z"/>',
 flag:'<path fill="currentColor" d="M14.4 6 14 4H5v17h2v-7h5.6l.4 2h7V6z"/>',
 chat:'<path fill="currentColor" d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z"/>',
 shield:'<path fill="currentColor" d="M12 1 3 5v6c0 5.6 3.8 10.7 9 12 5.2-1.3 9-6.4 9-12V5l-9-4z"/>',
 // clan buttons on the jacket (clans.mjs): Create clan (group), Invitations (envelope)
 group:'<path fill="currentColor" d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/>',
 mail:'<path fill="currentColor" d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z"/>'};
// Trophy for places 1-3 (gold, silver, bronze): cup with handles, star on the bowl, stepped base.
const CUP={1:['#ffe08a','#d9a441','#8a5a12'],2:['#f2f4f7','#aeb6bf','#5d656e'],3:['#f3c49a','#c58a5a','#6e4321']};
let cupN=0;
export function trophy(pos,size=22,label=''){const [hi,mid,lo]=CUP[pos]||CUP[3];const id='tkc'+(++cupN);
 const s=svgEl(`<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset=".55" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></linearGradient></defs>`+
  `<path fill="url(#${id})" d="M6 2.5h12v1.6h3.1v2.3c0 2.9-2.1 5.1-4.9 5.5A6.3 6.3 0 0 1 13 15.1v2.3h2.8c.9 0 1.6.7 1.6 1.6v1.2H6.6V19c0-.9.7-1.6 1.6-1.6H11v-2.3a6.3 6.3 0 0 1-3.2-3.2C5 11.5 2.9 9.3 2.9 6.4V4.1H6zm-1.4 3.3v.6c0 1.7 1.1 3.1 2.6 3.6A9 9 0 0 1 6 5.8zm14.8 0H18a9 9 0 0 1-1.2 4.2c1.5-.5 2.6-1.9 2.6-3.6z"/>`+
  `<path fill="${lo}" opacity=".55" d="m12 5.3 1.1 2.2 2.4.3-1.8 1.7.5 2.4-2.2-1.2-2.2 1.2.5-2.4-1.8-1.7 2.4-.3z"/>`,'trophy t'+pos,label);
 s.setAttribute('width',size);s.setAttribute('height',size);return s;}

// Medals (stats_api.py 'medals', medals.py): our own ribbons, a rack like on a dress uniform. Tier 1-3 = bronze / silver /
// gold stars on the ribbon, single awards have none. Shared by the jacket (launcher and website) and the in-game player
// card (scoreboard.mjs). Hover / focus shows name, tier, what it is for and the progress to the next tier.
const RIBBON={founder:[['#1e3a5f',2],['#e9ecef',1],['#b3261e',2],['#e9ecef',1],['#1e3a5f',2]],topTen:[['#b8862f',2],['#fff3cf',1],['#b8862f',2]],
 elite:[['#141414',1],['#b3261e',1],['#141414',2],['#b3261e',1],['#141414',1]],marksman:[['#2d4a2b',3],['#d9a441',1],['#2d4a2b',3]],
 service:[['#8a1f1f',2],['#e9ecef',1],['#1f3a8a',2],['#e9ecef',1],['#8a1f1f',2]],veteran:[['#5b3a1e',2],['#c9a26b',3],['#5b3a1e',2]],
 leader:[['#1f3a8a',2],['#d9a441',1],['#1f3a8a',1],['#d9a441',1],['#1f3a8a',2]],mapExpert:[['#3f6b5a',2],['#e8e2c8',1],['#3f6b5a',2]],
 conduct:[['#6b1d2a',3],['#e9ecef',1],['#6b1d2a',3]]};
const MEDAL_TEXT={founder:['md_founder','mdd_founder'],topTen:['md_topTen','mdd_topTen'],elite:['md_elite','mdd_elite'],marksman:['md_marksman','mdd_marksman'],
 service:['md_service','mdd_service'],veteran:['md_veteran','mdd_veteran'],leader:['md_leader','mdd_leader'],mapExpert:['md_mapExpert','mdd_mapExpert'],conduct:['md_conduct','mdd_conduct'],
 multiKill:['md_multiKill','mdd_multiKill'],headhunter:['md_headhunter','mdd_headhunter'],grenadier:['md_grenadier','mdd_grenadier'],objective:['md_objective','mdd_objective'],winner:['md_winner','mdd_winner'],
 mmPlaced:['md_mmPlaced','mdd_mmPlaced'],mmLevel:['md_mmLevel','mdd_mmLevel'],mmWins:['md_mmWins','mdd_mmWins'],
 mapRounds:['md_mapRounds','md_mapRounds'],mapMulti:['md_mapMulti','md_mapMulti'],mapObjective:['md_mapObjective','md_mapObjective'],mapWins:['md_mapWins','md_mapWins'],mapHeadshots:['md_mapHeadshots','md_mapHeadshots']};
const TIER_TEXT=[null,'mdTier1','mdTier2','mdTier3'];
const STAR_C=['#d9a441','#b0793b','#c9cfd6','#e8bd68'];
function ribbonSvg(id,tier){const st=RIBBON[id]||[['#555',1]],sum=st.reduce((a,[,w])=>a+w,0);let x=0,r='';
 for(const [c,w] of st){const ww=44*w/sum;r+='<rect x="'+x.toFixed(2)+'" y="0" width="'+(ww+0.05).toFixed(2)+'" height="14" fill="'+c+'"/>';x+=ww;}
 const star=(cx,c)=>'<polygon points="'+[0,1,2,3,4,5,6,7,8,9].map(i=>{const a=Math.PI/2*3+i*Math.PI/5,rr=i%2?1.7:4;return (cx+rr*Math.cos(a)).toFixed(2)+','+(7+rr*Math.sin(a)).toFixed(2);}).join(' ')+'" fill="'+c+'" stroke="rgba(0,0,0,.45)" stroke-width=".5"/>';
 for(let i=0;i<tier;i++)r+=star(22+(i-(tier-1)/2)*9,STAR_C[tier]);
 return '<svg viewBox="0 0 44 14" width="44" height="14" aria-hidden="true">'+r+'<rect x=".5" y=".5" width="43" height="13" fill="none" stroke="rgba(0,0,0,.5)"/></svg>';}
const EMBLEM_SHAPE={hex:'<path d="M50 6l38 22v44L50 94 12 72V28z"/>',shield:'<path d="M50 6l38 12v26c0 26-17 41-38 50C29 85 12 70 12 44V18z"/>',round:'<circle cx="50" cy="50" r="44"/>',star:'<path d="M50 4l12 26 28 3-21 19 6 28-25-14-25 14 6-28L10 33l28-3z"/>'};
const EMBLEM_GLYPH={kills:'<path d="M30 66l36-36M44 30h22v22" stroke="#141619" stroke-width="7" fill="none" stroke-linecap="round"/>',
 head:'<g fill="none" stroke="#141619" stroke-width="5"><circle cx="50" cy="48" r="13"/><path d="M50 28v9M50 59v9M30 48h9M61 48h9"/></g>',
 time:'<g fill="none" stroke="#141619" stroke-width="5"><circle cx="50" cy="48" r="16"/><path d="M50 38v11l7 5"/></g>',
 rounds:'<g fill="#141619"><rect x="34" y="33" width="7" height="30" rx="3"/><rect x="46" y="33" width="7" height="30" rx="3"/><rect x="58" y="33" width="7" height="30" rx="3"/></g>',
 win:'<path d="M36 30h28v8a14 14 0 0 1-28 0zM46 52h8v8h6v6H40v-6h6z" fill="#141619"/>',
 star:'<path d="M50 28l6 13 14 1-11 9 4 14-13-8-13 8 4-14-11-9 14-1z" fill="#141619"/>',
 shield:'<path d="M50 28l18 6v12c0 12-8 19-18 23-10-4-18-11-18-23V34z" fill="#141619"/>',
 map:'<path d="M32 34l12-5 12 5 12-5v32l-12 5-12-5-12 5z" fill="#141619"/>',
 multi:'<g fill="#141619"><circle cx="37" cy="40" r="6"/><circle cx="50" cy="40" r="6"/><circle cx="63" cy="40" r="6"/><rect x="33" y="52" width="34" height="8" rx="3"/></g>',
 grenade:'<g fill="#141619"><ellipse cx="50" cy="52" rx="12" ry="15"/><rect x="45" y="30" width="10" height="8" rx="2"/><path d="M55 33l9-5" stroke="#141619" stroke-width="4"/></g>',
 obj:'<path d="M40 28v40M40 30h22l-6 8 6 8H40" fill="#141619" stroke="#141619" stroke-width="4" stroke-linejoin="round"/>'};
// medal id -> glyph, shape
export const MEDAL_ART={founder:['star','star'],topTen:['win','star'],elite:['head','hex'],marksman:['kills','hex'],service:['time','hex'],veteran:['rounds','hex'],
 leader:['shield','shield'],mapExpert:['map','round'],conduct:['shield','shield'],mapRounds:['rounds','hex'],
 multiKill:['multi','hex'],headhunter:['head','round'],grenadier:['grenade','round'],objective:['obj','shield'],winner:['win','shield'],
 mmPlaced:['star','star'],mmLevel:['win','star'],mmWins:['win','hex'],mapMulti:['multi','hex'],mapObjective:['obj','hex'],mapWins:['win','hex'],mapHeadshots:['head','hex']};
// Medals tab categories
const MEDAL_CAT={multiKill:'combat',marksman:'combat',headhunter:'combat',grenadier:'combat',elite:'combat',objective:'objectives',winner:'objectives',leader:'objectives',
 founder:'career',topTen:'career',service:'career',veteran:'career',mapExpert:'career',conduct:'career',mmPlaced:'mm',mmLevel:'mm',mmWins:'mm'};
let emblemN=0;
export function medalEmblem(id,tier){const [g,sh]=MEDAL_ART[id]||['star','round'],c=['#5d636b','#c07a45','#c9d2da','#e9b84e'][tier]||'#5d636b',d=['#2c3035','#6e4123','#6f7881','#8a6420'][tier]||'#2c3035',k='tkm'+(++emblemN),p=EMBLEM_SHAPE[sh];
 let stars='';for(let i=0;i<tier;i++)stars+='<path transform="translate('+(50+(i-(tier-1)/2)*11)+' 84)" d="M0-5l1.5 3.3 3.6.3-2.7 2.4.8 3.5L0 2.6l-3.2 1.9.8-3.5L-5.1-1.4l3.6-.3z" fill="#141619"/>';
 return '<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="'+k+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+c+'"/><stop offset="1" stop-color="'+d+'"/></linearGradient></defs><g fill="url(#'+k+')">'+p+'</g><g fill="none" stroke="rgba(255,255,255,.3)" stroke-width="2" transform="translate(50 50) scale(.86) translate(-50 -50)">'+p+'</g>'+(EMBLEM_GLYPH[g]||'')+stars+'</svg>';}
export function medalRack(list,{el,t,nf}){const rack=el('div','medal-rack');
 for(const m of list||[]){if(!RIBBON[m.id])continue;const b=el('span','medal');b.tabIndex=0;b.innerHTML=ribbonSvg(m.id,m.tier||0);
  const [nk,dk]=MEDAL_TEXT[m.id],name=t(nk)+(m.tier?' · '+t(TIER_TEXT[m.tier]):''),tip=el('span','medal-tip');tip.append(el('strong','',name),el('span','',t(dk)));
  if(m.next)tip.append(el('span','medal-prog',t('mdProgress',{v:nf(Math.floor(m.value)),n:nf(m.next)})));
  b.setAttribute('aria-label',name);b.appendChild(tip);rack.appendChild(b);}
 return rack;}

// Search fields (owner, 8 Nov 2026): the browser must never type the saved player name into them and nothing may put the
// cursor there by itself (on a phone that pops the keyboard). The field stays read-only until the player touches / clicks
// / tabs into it, so autofill has nowhere to write; autocomplete is off and the name is not login-like.
export function guardSearch(i){if(!i||i.dataset.guarded)return i;i.dataset.guarded='1';i.setAttribute('autocomplete','off');i.setAttribute('autocorrect','off');
 i.setAttribute('autocapitalize','off');i.spellcheck=false;if(i.type==='search'&&(!i.name||/user|name|login|email/i.test(i.name)))i.name='q-'+Math.random().toString(36).slice(2,8);
 i.setAttribute('data-lpignore','true');i.setAttribute('data-1p-ignore','');i.readOnly=true;
 const open=()=>{i.readOnly=false;};i.addEventListener('pointerdown',open);i.addEventListener('keydown',open);i.addEventListener('focus',()=>{if(i.matches(':focus-visible'))open();});
 i.addEventListener('blur',()=>{if(!i.value)i.readOnly=true;});return i;}

export function createTrackerUI(ctx){
 const {t,el,nf,api}=ctx;const lang=()=>ctx.lang();const me=()=>ctx.me?.()||null;
 const i18nEl=(tag,cls,key)=>{const e=el(tag,cls,t(key));e.dataset.i18n=key;return e;};
 const fmtN=v=>v==null?'-':nf(v);
 const fmtKD=v=>v==null?'-':nf(v,2);
 // K/D ("frag rate") is what players play for: a coloured chip, red below 1, orange to 1.69, light green to 1.99, green from 2.
 const kdTier=v=>v==null?'kd-none':v<1?'kd-low':v<1.7?'kd-mid':v<2?'kd-good':'kd-top';
 const kdEl=(v,extra='')=>el('span','kd-chip '+kdTier(v)+(extra?' '+extra:''),fmtKD(v));
 // Time played in whole hours (owner, 14 Nov 2026: "same godziny"), minutes only under one hour.
 const hm=(sec)=>{const s_=sec||0;return s_>=3600?nf(Math.floor(s_/3600))+' h':Math.round(s_/60)+' min';};
 // Big numbers short on the podium: 970k, 1.25M (owner, 14 Nov 2026)
 const shortN=v=>{v=Number(v||0);const a=Math.abs(v);return a>=1e6?(v/1e6).toFixed(a>=1e7?1:2).replace(/\.?0+$/,'')+'M':a>=1e4?Math.round(v/1e3)+'k':nf(v);};
 const loc=()=>lang()==='en'?'en-US':lang();
 const dateStr=ts=>ts?new Date(ts*1000).toLocaleDateString(loc(),{day:'numeric',month:'short',year:'numeric'}):'-';
 const dateTime=ts=>ts?new Date(ts*1000).toLocaleString(loc(),{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'-';
 const playerLink=(name,cls='plink')=>{const a=el('a',cls,name);a.href=ctx.hrefPlayer(name);return a;};
 const clanLink=(tag,text)=>{const a=el('a','plink',text);a.href=ctx.hrefClan(tag);return a;};
 const insignia=(r,size=24)=>{const i=el('img','insignia');i.src=ctx.asset('ranks/'+(r?.icon||'recruit')+'.svg');i.alt=r?.name||'';i.title=r?.name||'';i.width=i.height=size;return i;};
 const meterEl=(p,color)=>{const m=el('span','meter');const b=el('span');b.style.width=Math.max(0,Math.min(100,p||0))+'%';if(color)b.style.background=color;m.appendChild(b);return m;};
 const emptyEl=key=>el('p','empty-state',t(key));
 const panel=(cls,title,...kids)=>{const s=el('section','panel '+(cls||''));if(title){const h=el('div','panel-head');h.appendChild(typeof title==='string'?el('h2','',title):title);s.appendChild(h);}s.append(...kids);return s;};
 const btnEl=(cls,key,onclick)=>{const b=i18nEl('button','btn '+cls,key);b.type='button';if(onclick)b.onclick=onclick;return b;};
 const iconBtn=(cls,icon,label,fn)=>{const b=el('button','btn icon-btn '+cls);b.type='button';b.append(svgEl(ICONS[icon]),el('span','',label));b.setAttribute('aria-label',label);b.onclick=fn;return b;};
 async function copyText(btn,text){try{await navigator.clipboard.writeText(text);btn.textContent=t('copied');}catch{btn.textContent=t('copyFailed');}const k=btn.dataset.i18n;setTimeout(()=>{btn.textContent=t(k);},2000);}
 // Country: always the real flag (ISO code; "uk" is the United Kingdom flag "gb").
 const code=c=>{const x=String(c||'').trim().toLowerCase();return x==='uk'?'gb':/^[a-z]{2}$/.test(x)?x:'';};
 const flag=(c,withTitle=true)=>{const k=code(c);if(!k)return null;const i=ctx.flagImg(k,withTitle?ctx.countryName(k):'');if(withTitle)i.title=ctx.countryName(k);return i;};
 // Honor in a rounded badge (size s = rows, m = podium and banner, l = jacket).
 const honorBadge=(level,size='s')=>{const b=el('span','honor-badge hb-'+size+' mono',String(level??'-'));b.title=t('honorN',{n:level??'-'});return b;};
 // Places 1-3: a trophy (gold, silver, bronze); then the number.
 const posEl=pos=>{const s=el('span','mono pos'+(pos<=3?' top p'+pos:''));if(pos<=3){s.appendChild(trophy(pos,22,'#'+pos));s.title='#'+pos;}else s.textContent=String(pos);return s;};
 const roleBadge=(b,cls='')=>{if(ctx.roleBadge)return ctx.roleBadge(b,cls);if(!b||!b.tag)return null;const k=b.dev?'dev':b.role==='owner'?'owner':/admin/.test(b.role)?'admin':'mod';
  const s=el('span','role-badge '+k+(cls?' '+cls:''),b.tag);s.title=t(b.dev?'roleDev':'role_'+b.role);return s;};
 // Clan line in the jacket: the clan, or the "No clans yet" placeholder (ctx.jacketMeta replaces it with the clan block).
 const clanLine=p=>{if(p.clan)return clanLink(p.clan.tag,'['+p.clan.tag+'] '+p.clan.name);return el('span','no-clan',t('noClanYet'));};

 // Stats over time (personnel jacket): range presets / custom dates, map, metric; one gold line with a wash, a crosshair
 // tooltip (mouse, touch and arrow keys) and the same numbers in the table below (stats_timeline.py answers).
 const SOT_METRICS=[['score','score'],['kills','kills'],['kd','kdLabel'],['honor','honor'],['time','time']];
 const sot={range:'30d',from:'',to:'',metric:'score'};let sotReq=0,sotRO=null;
 const sv=(tag,attrs={})=>{const e=document.createElementNS(SVG,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;};
 const dayDate=s=>new Date(s+'T00:00:00Z');
 const dayShort=s=>dayDate(s).toLocaleDateString(loc(),{day:'numeric',month:'short',timeZone:'UTC'});
 const dayLong=s=>dayDate(s).toLocaleDateString(loc(),{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
 const bucketLabel=(r,b)=>b==='week'?t('sotWeekOf',{d:dayShort(r.start)}):b==='month'?dayDate(r.start).toLocaleDateString(loc(),{month:'long',year:'numeric',timeZone:'UTC'}):dayLong(r.start);
 const sotValue=(r,m)=>m==='kd'?r.kd:m==='honor'?r.honor.level+(r.honor.level>=110?0:(r.honor.percent||0)/100):m==='time'?r.seconds/3600:r[m];
 const sotFmt=(v,m)=>v==null?'-':m==='kd'?fmtKD(v):m==='time'?hm(v*3600):m==='honor'?String(Math.floor(v)):nf(v);
 // Clean axis steps (1, 2, 2.5, 5 x 10^k); honor counts in whole levels.
 const niceStep=x=>{if(!(x>0))return 1;const p=10**Math.floor(Math.log10(x)),f=x/p;return (f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*p;};
 const tickFmt=(v,m)=>m==='kd'?nf(v,v%1?1:0):m==='time'?nf(v,v%1?1:0)+' h':Math.abs(v)>=10000?nf(v/1000,v%1000?1:0)+'K':nf(v);
 function statsOverTime(p){
  const pnl=el('section','panel sot'),head=el('div','panel-head'),info=el('span','hint sot-info');head.append(i18nEl('h2','','stats_over_time'),info);
  // One filter row above the chart: range, custom dates, map, metric.
  const bar=el('div','sot-filters');
  const rng=el('div','seg sot-range');rng.setAttribute('role','group');rng.setAttribute('aria-label',t('sotRange'));
  for(const [k,l] of [['7d','sot7d'],['30d','sot30d'],['90d','sot90d'],['all','sotAll'],['custom','sotCustom']]){const b=i18nEl('button','btn',l);b.type='button';b.dataset.v=k;
   b.onclick=()=>{sot.range=k;if(k==='custom'&&cur){fromI.value=sot.from||cur.from;toI.value=sot.to||cur.to;}paintFilters();if(k!=='custom'||(fromI.value&&toI.value))load();};rng.appendChild(b);}
  const custom=el('div','sot-custom'),fromI=el('input','input input-s sot-date'),toI=el('input','input input-s sot-date');
  for(const [inp,key] of [[fromI,'sotFrom'],[toI,'sotTo']]){inp.type='date';inp.setAttribute('aria-label',t(key));inp.max=new Date().toISOString().slice(0,10);
   inp.onchange=()=>{if(fromI.value&&toI.value&&fromI.value<=toI.value){sot.from=fromI.value;sot.to=toI.value;load();}};}
  custom.append(fromI,el('span','hint','–'),toI);
  // Map picker: the server browser's drop-down style (picture + name), all maps first.
  let mapV='';const pick=el('div','sot-pick'),pbtn=el('button','input sot-pick-btn'),pop=el('div','sot-pick-pop hidden');pbtn.type='button';
  pbtn.setAttribute('aria-haspopup','listbox');pbtn.setAttribute('aria-expanded','false');pbtn.setAttribute('aria-label',t('map_2'));pop.setAttribute('role','listbox');pick.append(pbtn,pop);
  const closePop=focus=>{pop.classList.add('hidden');pbtn.setAttribute('aria-expanded','false');if(focus)pbtn.focus();};
  const paintPick=maps=>{pbtn.replaceChildren();if(mapV)pbtn.append(ctx.mapThumbEl(mapV));pbtn.append(el('span','pk-t',mapV||t('all_maps')),el('i','pk-caret'));
   pop.replaceChildren(...['',...maps].map(m=>{const o=el('button','sot-opt'+(m===mapV?' on':''));o.type='button';o.setAttribute('role','option');o.setAttribute('aria-selected',String(m===mapV));
    if(m)o.append(ctx.mapThumbEl(m));o.append(el('span','pk-t',m||t('all_maps')));o.onclick=()=>{mapV=m;closePop(true);load();};return o;}));};
  pbtn.onclick=e=>{e.stopPropagation();const open=pop.classList.contains('hidden');pop.classList.toggle('hidden',!open);pbtn.setAttribute('aria-expanded',String(open));if(open)(pop.querySelector('.on')||pop.firstChild)?.focus();};
  pop.onkeydown=e=>{const o=[...pop.children],i=o.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();closePop(true);}
   else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();o[Math.max(0,Math.min(o.length-1,i+(e.key==='ArrowDown'?1:-1)))]?.focus();}};
  document.addEventListener('click',e=>{if(!pick.contains(e.target))closePop();});
  const met=el('div','seg sot-metric');met.setAttribute('role','group');met.setAttribute('aria-label',t('sotMetric'));
  for(const [k,l] of SOT_METRICS){const b=i18nEl('button','btn',l);b.type='button';b.dataset.v=k;b.onclick=()=>{sot.metric=k;paintFilters();draw();};met.appendChild(b);}
  bar.append(rng,custom,pick,met);
  const paintFilters=()=>{for(const b of rng.children)b.setAttribute('aria-pressed',String(b.dataset.v===sot.range));for(const b of met.children)b.setAttribute('aria-pressed',String(b.dataset.v===sot.metric));custom.classList.toggle('hidden',sot.range!=='custom');};
  const chartBox=el('div','sot-chart'),note=el('p','hint sot-note'),table=el('div','sot-table');pnl.append(head,bar,chartBox,note,table);
  let cur=null,shown=7;
  async function load(){const req=++sotReq;pnl.classList.add('loading');
   const qs=new URLSearchParams(sot.range==='custom'?{from:fromI.value,to:toI.value}:{range:sot.range});if(mapV)qs.set('map',mapV);
   let d;try{d=await api('stats/player/'+encodeURIComponent(p.name)+'/timeline?'+qs);}catch{d=null;}
   if(req!==sotReq)return;pnl.classList.remove('loading');cur=d;shown=7;paintPick(d?.maps||p.maps.map(m=>m.map));draw();}
  function draw(){const d=cur;if(!d){info.textContent='';note.textContent='';table.replaceChildren();return chartBox.replaceChildren(emptyEl('statsUnavailable'));}
   const m=sot.metric,rows=d.rows,played=d.totals.days>0;
   info.textContent=played?t('sotPlayedN',{n:nf(d.totals.days)})+(d.best?' · '+t('sotBest',{n:nf(d.best.score),d:bucketLabel(d.best,d.bucket)}):''):dayLong(d.from)+' – '+dayLong(d.to);
   note.textContent=m==='honor'&&d.map?t('sotHonorAll'):'';
   if(!played){chartBox.replaceChildren(emptyEl('sotNoData'));table.replaceChildren();return;}
   chartBox.replaceChildren(chartEl(d,m));drawTable(d);}
  // Chart: width follows the panel (redrawn on resize), one axis, hairline grid, 2px gold line + 10% wash.
  function chartEl(d,m){const W=Math.max(280,Math.round(chartBox.clientWidth||pnl.clientWidth||600)),H=W<520?190:230,L=W<520?40:52,R=14,T=14,B=28,pw=W-L-R,ph=H-T-B;
   const rows=d.rows,n=rows.length,vals=rows.map(r=>!r.played&&m!=='honor'?(m==='kd'?null:0):sotValue(r,m));
   const real=vals.filter(v=>v!=null);let lo=0,hi=Math.max(...real,0);
   if(m==='honor'){lo=Math.floor(Math.min(...real));hi=Math.max(lo+1,Math.ceil(Math.max(...real)));}
   const step=m==='honor'?Math.max(1,Math.ceil((hi-lo)/4)):niceStep((hi-lo)/4||1);hi=lo+Math.max(1,Math.ceil((hi-lo)/step))*step;
   const x=i=>L+(n===1?pw/2:i*pw/(n-1)),y=v=>T+ph-(v-lo)/(hi-lo)*ph;
   const svg=sv('svg',{viewBox:`0 0 ${W} ${H}`,width:W,height:H,class:'sot-svg','aria-hidden':'true'});
   for(let v=lo;v<=hi+1e-9;v+=step){const yy=Math.round(y(v))+.5;svg.append(sv('line',{x1:L,x2:W-R,y1:yy,y2:yy,class:'sot-grid'}));
    const tx=sv('text',{x:L-8,y:yy+4,class:'sot-tick','text-anchor':'end'});tx.textContent=tickFmt(+v.toFixed(4),m);svg.append(tx);}
   const nl=Math.min(n,Math.max(2,Math.floor(pw/96)));const idx=[...new Set(Array.from({length:nl},(_,k)=>Math.round(k*(n-1)/Math.max(1,nl-1))))];
   for(const i of idx){const tx=sv('text',{x:x(i),y:H-8,class:'sot-tick','text-anchor':n===1?'middle':i===0?'start':i===n-1?'end':'middle'});tx.textContent=d.bucket==='month'?dayDate(rows[i].start).toLocaleDateString(loc(),{month:'short',timeZone:'UTC'}):dayShort(rows[i].start);svg.append(tx);}
   // Runs of known values (K/D has gaps on days without play); a lone point is a dot.
   const runs=[];let run=[];vals.forEach((v,i)=>{if(v==null){if(run.length)runs.push(run);run=[];}else run.push(i);});if(run.length)runs.push(run);
   const base=y(lo);
   for(const r of runs){if(r.length>1){const pts=r.map(i=>x(i).toFixed(1)+','+y(vals[i]).toFixed(1));
     svg.append(sv('path',{d:'M'+x(r[0]).toFixed(1)+','+base+'L'+pts.join('L')+'L'+x(r[r.length-1]).toFixed(1)+','+base+'Z',class:'sot-area'}),sv('path',{d:'M'+pts.join('L'),class:'sot-line'}));}}
   const dots=n<=45||(m==='kd'&&n<=120);for(const r of runs)for(const i of r)if(r.length===1||(dots&&rows[i].played&&m!=='honor'))svg.append(sv('circle',{cx:x(i),cy:y(vals[i]),r:4,class:'sot-dot'}));
   // Crosshair + focus dot + tooltip; snaps to the nearest bucket.
   const cross=sv('line',{y1:T,y2:T+ph,class:'sot-cross hidden'}),fdot=sv('circle',{r:5,class:'sot-dot sot-focus hidden'});svg.append(cross,fdot);
   const wrap=el('div','sot-plot'),tip=el('div','sot-tip hidden');tip.setAttribute('aria-live','polite');wrap.append(svg,tip);wrap.tabIndex=0;wrap.setAttribute('role','img');
   const mName=t(SOT_METRICS.find(x=>x[0]===m)[1]);wrap.setAttribute('aria-label',t('sotChart',{m:mName,b:t(d.bucket==='week'?'sotPerWeek':d.bucket==='month'?'sotPerMonth':'sotPerDay'),f:dayLong(d.from),t:dayLong(d.to)}));
   wrap.title=t('sotHint');let act=-1;
   const show=i=>{act=Math.max(0,Math.min(n-1,i));const r=rows[act],v=vals[act],cx=x(act);cross.setAttribute('x1',cx);cross.setAttribute('x2',cx);cross.classList.remove('hidden');
    if(v!=null){fdot.setAttribute('cx',cx);fdot.setAttribute('cy',y(v));fdot.classList.remove('hidden');}else fdot.classList.add('hidden');
    const val=el('strong','sot-tv mono',sotFmt(v,m)),sub=el('span','sot-tm',mName);const top=el('div','sot-tt');top.append(val,sub);
    const lines=[];if(r.played){lines.push(t('kdPair')+' '+nf(r.kills)+' / '+nf(r.deaths)+(r.kd!=null?' · '+fmtKD(r.kd):''),(m==='score'?'':t('score')+' '+nf(r.score)+' · ')+t('sotRounds')+' '+nf(r.rounds),...(m==='time'?[]:[t('time')+' '+hm(r.seconds)]));}
    lines.push(t('honorN',{n:r.honor.level}));tip.replaceChildren(el('span','sot-td',bucketLabel(r,d.bucket)),top,...lines.map(s=>el('span','sot-tl',s)));
    tip.classList.remove('hidden');const tw=tip.offsetWidth||160,left=cx/W*wrap.clientWidth;tip.style.left=Math.max(0,Math.min(wrap.clientWidth-tw,left+(left>wrap.clientWidth/2?-tw-12:12)))+'px';};
   const hide=()=>{act=-1;cross.classList.add('hidden');fdot.classList.add('hidden');tip.classList.add('hidden');};
   const at=e=>{const b=svg.getBoundingClientRect();const px=(e.clientX-b.left)*W/b.width;return n===1?0:Math.round((px-L)/pw*(n-1));};
   wrap.onpointermove=e=>show(at(e));wrap.onpointerdown=e=>show(at(e));wrap.onpointerleave=e=>{if(e.pointerType==='mouse')hide();};
   wrap.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();show((act<0?n-1:act)+(e.key==='ArrowRight'?1:-1));}else if(e.key==='Home'){e.preventDefault();show(0);}else if(e.key==='End'){e.preventDefault();show(n-1);}else if(e.key==='Escape')hide();};
   wrap.onblur=hide;return wrap;}
  // Table: the buckets with play, newest first, and the totals of the range.
  function drawTable(d){const cols=[['sotDate',''],['score','r'],['kills','r xxs'],['deaths','r xs'],['kdLabel','r'],['sotRounds','r opt'],['time','r'],['honor','r opt']];
   const hd=el('div','sot-row sot-hd');for(const [k,c] of cols)hd.appendChild(i18nEl('span','label '+c,k));
   const list=d.rows.filter(r=>r.played).reverse();
   const line=(label,r,cls)=>{const row=el('div','sot-row'+(cls?' '+cls:''));const hc=el('span','r opt');if(r.honor)hc.appendChild(honorBadge(r.honor.level));
    row.append(el('span','sot-d',label),el('span','mono r sc',nf(r.score)),el('span','mono r k xxs',nf(r.kills)),el('span','mono r d xs',nf(r.deaths)),kdEl(r.kd,'r'),el('span','mono r opt',nf(r.rounds)),el('span','mono r',hm(r.seconds)),hc);return row;};
   const oneYear=d.from.slice(0,4)===d.to.slice(0,4),rowLabel=r=>d.bucket==='day'&&oneYear?dayShort(r.start):bucketLabel(r,d.bucket);
   const out=[hd,...list.slice(0,shown).map(r=>line(rowLabel(r),r))];
   out.push(line(t('sotTotal'),{...d.totals,honor:d.honor.end},'sot-tot'));table.replaceChildren(...out);
   if(list.length>shown){const more=btnEl('btn-link sot-more','sotShowMore',()=>{shown+=14;drawTable(d);});table.appendChild(more);}}
  sotRO?.disconnect();if(typeof ResizeObserver==='function'){let w=0;sotRO=new ResizeObserver(()=>{const nw=chartBox.clientWidth;if(cur&&nw&&Math.abs(nw-w)>4){w=nw;draw();}});sotRO.observe(chartBox);}
  paintFilters();paintPick(p.maps.map(m=>m.map));load();return pnl;}

 // Player profile: personnel jacket
 let jacketReq=0,jacketTab='overview';
 let jacketLast=null;  // the jacket on screen (kept for a re-render)
 async function renderJacket(box,name){const req=++jacketReq;jacketLast={box,name};
  let p;try{p=await api('stats/player/'+encodeURIComponent(name));}catch(err){if(req!==jacketReq)return;box.replaceChildren(i18nEl('p','eyebrow','tracker'),panel('','',emptyEl(err.status===404?'noSuchPlayer':'statsUnavailable')));return;}
  if(req!==jacketReq)return;const s=p.stats,u=me(),own=!!u&&u.username===p.name;
  // Rows with a stored match (m.mid, tracker.py _log_match) open the match page: the server name is a link and the whole
  // row is clickable; older rounds (before 7 Nov 2026) have no roster and stay as they are.
  const matchLink=(m,inner)=>{if(!m.mid||!ctx.hrefMatch)return inner;const a=el('a','jk-mlink');a.href=ctx.hrefMatch(m.mid);a.title=t('jkMatchDetails');a.appendChild(inner);
   const row=()=>inner.closest('tr,.hrow');queueMicrotask(()=>{const r=row();if(!r)return;r.classList.add('jk-open');r.title=t('jkMatchDetails');r.onclick=e=>{if(e.target.closest('a,button'))return;a.click();};});return a;};
  // Header: avatar with an online dot; name, staff badge, earlier names behind a small arrow; one line with rank,
  // country, clan and status; icon buttons. Honor box: honor badge, one bar, what is left to the next level.
  const av=el('span','avatar s128');ctx.paintAvatar(av,{username:p.name,avatar:p.avatar});
  const avWrap=el('div','jacket-av');avWrap.append(av,el('span','status-dot '+(p.online?'on':'off')));avWrap.title=p.online?t('online'):t('offline');
  const nameRow=el('div','name-row');nameRow.appendChild(el('h1','jacket-name'+(p.badge&&(p.badge.dev||p.badge.role==='owner')?' staff-red':''),p.name));{const rb=roleBadge(p.badge,'big');if(rb)nameRow.appendChild(rb);}
  // Banned players: a red line under the name for everyone (permanent or until a date; PAC = anti-cheat).
  const banLine=p.banned?(()=>{const b=el('div','jacket-ban');b.setAttribute('role','status');b.append(el('strong','',p.banned.permanent?t('jkBannedPerm'):t('jkBannedUntil',{d:dateStr(p.banned.until)})),el('span','',t(p.banned.pac?'jkBannedPac':'jkBannedStaff')));return b;})():null;
  const earlier=(p.nameHistory||[]).filter(h=>!h.current);
  if(earlier.length){const hw=el('div','hist-wrap'),hb2=el('button','hist-arrow');hb2.type='button';hb2.title=t('player_name_history');hb2.setAttribute('aria-expanded','false');hb2.textContent='▾';
   const pop=el('div','hist-pop glass hidden');pop.appendChild(i18nEl('span','label','player_name_history'));
   for(const h of earlier){const it=el('div','hist-item');it.append(el('span','hn',h.name),el('span','hd',dateStr(h.from)+' – '+(h.to?dateStr(h.to):t('today'))));pop.appendChild(it);}
   hb2.onclick=()=>{const hidden=pop.classList.toggle('hidden');hb2.setAttribute('aria-expanded',String(!hidden));hb2.classList.toggle('open',!hidden);};hw.append(hb2,pop);nameRow.appendChild(hw);}
  const meta=el('div','jacket-meta');const rk=el('span','rank-chip');rk.append(insignia(s.rank,22),el('span','',s.rank.name));meta.appendChild(rk);
  {const f=flag(p.country,false);if(f){const c=el('span','with-flag');c.append(f,ctx.countryName(code(p.country)));meta.appendChild(c);}}
  if(ctx.jacketMeta)ctx.jacketMeta(p,own,meta);else meta.appendChild(clanLine(p));
  meta.appendChild(el('span',p.online?'status-on':'status-off',p.inGame?t('onlineInGameC'):p.online?t('online'):t('offline')));
  const acts=el('div','jacket-actions');
  ctx.jacketActions?.(p,acts,{iconBtn,btnEl,own});
  const who=el('div','jacket-who');who.append(nameRow,...(banLine?[banLine]:[]),meta,acts);
  const left=el('div','jacket-id');left.append(avWrap,who);
  // Honor box: the level in a badge, one bar, what is left (or Max honor); global/country position in the corner.
  const hb=el('div','honor-box'),hh=el('div','between');
  const posTxt=el('span','label hb-pos');
  if(p.positions){if(p.positions.global<=3)posTxt.appendChild(trophy(p.positions.global,18));posTxt.append('#'+nf(p.positions.global));
   if(p.positions.country&&code(p.country)){posTxt.append(' · ');const f=flag(p.country);if(f)posTxt.appendChild(f);posTxt.append('#'+nf(p.positions.country));}}
  else posTxt.textContent=t('notRankedYet');
  hh.append(i18nEl('span','label','honor'),posTxt);
  const hl=el('div','honor-line');const nb=el('div','honor-bar');nb.append(meterEl(s.honor.percent,'var(--aac-honor)'),el('span','hint',s.honor.need?t('honorToNext',{p:Math.floor(s.honor.percent),n:nf(s.honor.toGo),h:s.honor.level+1}):t('maxHonor')));
  hl.append(honorBadge(s.honor.level,'l'),nb);hb.append(hh,hl);
  const head=el('section','panel jacket-head');head.append(left,hb);
  // Headline stats
  const tile=(label,val,cls,sub)=>{const x=el('div','stat-tile');x.append(i18nEl('span','label',label),el('span','big mono '+cls,val),el('span','hint',sub));return x;};
  const per=v=>v==null?(p.tracked?t('underHour'):t('noRoundsShort')):t('perHour',{n:nf(v)});
  const tiles=el('div','stat-tiles');tiles.append(tile('kills',fmtN(s.kills),'k',per(s.killsPerHour)),tile('deaths',fmtN(s.deaths),'d',per(s.deathsPerHour)),
   tile('kdLabel',p.tracked?fmtKD(s.kd):'-',p.tracked?'kdv '+kdTier(s.kd):'',p.tracked?t('roundsN',{n:nf(s.rounds)}):t('noRoundsShort')),tile('score',fmtN(s.score),'sc',per(s.scorePerHour)));
  // Indicators
  const ind=el('div','ind-row');
  for(const [k,label,hint,color] of [['activity','activity','hours_played_in_the_last_30_days_100_at_30_h','var(--aac-activity)'],['popularity','popularity','popularityHint','var(--aac-popularity)'],['experience','experience','total_playtime_100_at_400_h','var(--aac-experience)']]){
   // one compact chip per indicator (Battle Tracker look); the explanation is the tooltip
   const x=el('div','ind-chip'),ic=el('img','ind-ico');ic.src=ctx.asset('icons/'+k+'.svg');ic.alt='';x.title=t(hint);
   const pct=el('span','mono ind-pct',nf(s.indicators[k],0)+'%');pct.style.color=color;x.append(ic,i18nEl('span','ind-name',label),meterEl(s.indicators[k],color),pct);ind.appendChild(x);}
  // Stats over time (replaced the Daily score bars on 2026-11-03): its own panel, data from .../timeline
  const dailyPanel=statsOverTime(p);
  const MSTEPS=p.mapMedalSteps||[100,500,1000];
  const mapMedalsEl=m=>{const list=m.medals||[(()=>{const r=Number(m.rounds)||0;return {id:'mapRounds',tier:MSTEPS.filter(x=>r>=x).length,value:r,steps:MSTEPS};})()];
   const c=el('span','map-medals');let stars=0;
   for(const x of list){stars+=x.tier;const em=el('span','mm-em');em.innerHTML=medalEmblem(x.id,x.tier);const next=x.steps[Math.min(x.tier,x.steps.length-1)];
    em.title=t(MEDAL_TEXT[x.id]?.[0]||'medal')+(x.tier?' · '+t(TIER_TEXT[x.tier]):'')+': '+nf(x.value)+(x.tier>=x.steps.length?'':' / '+nf(next));c.appendChild(em);}
   c.appendChild(el('span','hint mono',t('jkMapStars',{v:stars,n:list.length*3})));return c;};
  // Maps (Battletracker style: numbers plus activity (red), popularity (green) and experience (blue) bars)
  const mapsPanel=el('section','panel'),mHead=el('div','panel-head'),mSearch=guardSearch(el('input','input input-s'));mSearch.type='search';mSearch.placeholder=t('enter_a_map_name');mSearch.setAttribute('aria-label',mSearch.placeholder);
  mHead.append(el('h2','',t('mapsN',{n:p.maps.length})),mSearch);const mList=el('div','maps-list');mapsPanel.append(mHead,mList);let openMap=null;
  const drawMaps=()=>{const q=mSearch.value.trim().toLowerCase();const list=p.maps.filter(m=>!q||m.map.toLowerCase().includes(q));
   if(!p.maps.length)return mList.replaceChildren(emptyEl('noMapsYet'));if(!list.length)return mList.replaceChildren(emptyEl('noMapMatch'));
   const head=el('div','mrow mrow-head');head.append(i18nEl('span','label','map_2'),el('span'),i18nEl('span','label r','score'),i18nEl('span','label r','kills'),i18nEl('span','label r','deaths'),i18nEl('span','label r','kdLabel'),i18nEl('span','label r','jkRounds'),i18nEl('span','label','jkMapMedals'),i18nEl('span','label r','time'));
   mList.replaceChildren(head,...list.map(m=>{const wrap=el('div','map-item'+(openMap===m.map?' open':''));const row=el('div','mrow');
    const bar=(k,cls)=>{const b=el('span','mbar '+cls);b.title=t(k)+': '+Math.round(m.indicators?.[k]||0)+'%';const f=el('i');f.style.width=(m.indicators?.[k]||0)+'%';b.appendChild(f);return b;};
    const nm=el('a','mname',m.map);nm.href=ctx.hrefMap?ctx.hrefMap(m.map):'#';nm.title=t('mapRankingOf',{m:m.map});
    row.append(ctx.mapThumbEl(m.map),nm,el('span','mono r sc',fmtN(m.score)),el('span','mono r k',fmtN(m.kills)),el('span','mono r d',m.deaths==null?'-':fmtN(m.deaths)),kdEl(m.kd,'r'),
     el('span','mono r',fmtN(m.rounds)),mapMedalsEl(m),el('span','mono r',hm(m.seconds)));wrap.appendChild(row);
    return wrap;}));};
  mSearch.oninput=drawMaps;drawMaps();
  // Match history
  const mhPanel=el('section','panel'),mhHead=el('div','panel-head'),mhFilter=guardSearch(el('input','input input-s'));mhFilter.type='search';mhFilter.placeholder=t('filterWith');mhFilter.setAttribute('aria-label',mhFilter.placeholder);
  mhHead.append(i18nEl('h2','','match_history'),mhFilter);const mhList=el('div','match-list'),mhFoot=el('div','panel-foot');mhPanel.append(mhHead,mhList,mhFoot);let shown=10;
  const drawMatches=()=>{const q=mhFilter.value.trim().toLowerCase();const list=p.matches.filter(m=>!q||(m.with||[]).some(n=>n.toLowerCase().includes(q)));
   if(!p.matches.length)mhList.replaceChildren(emptyEl('noMatchesYet'));else if(!list.length)mhList.replaceChildren(emptyEl('noMatchMatch'));
   else{const head=el('div','hrow hrow-head');for(const [k,c] of [['server_and_map',''],['played',''],['score','r'],['kdPair','r'],['kdr','r'],['length','r']])head.appendChild(i18nEl('span','label '+c,k));head.prepend(el('span'));
    mhList.replaceChildren(head,...list.slice(0,shown).map(m=>{const r=el('div','hrow'),w=el('div','who');w.append(matchLink(m,el('span','sm',m.server)),el('span','hint',m.map));if((m.with||[]).length)w.title=t('withN',{n:m.with.join(', ')});
     r.append(ctx.mapThumbEl(m.map),w,el('span','hint',dateTime(m.at)),el('span','mono r sc',fmtN(m.score)),el('span','mono r',m.kills+' / '+m.deaths),kdEl(m.deaths?m.kills/m.deaths:m.kills,'r'),el('span','mono r',hm(m.seconds)));return r;}));}
   mhFoot.replaceChildren();if(list.length>shown){mhFoot.appendChild(btnEl('btn-outline','load_more_matches',()=>{shown+=10;drawMatches();}));}
   const lt=el('span','hint');lt.textContent=p.lastTracked?t('lastTracked',{s:p.lastTracked.server+' · '+p.lastTracked.map,d:dateTime(p.lastTracked.at)}):'';mhFoot.appendChild(lt);};
  mhFilter.oninput=()=>{shown=10;drawMatches();};drawMatches();
  // Side column
  const kv=rows=>{const box=el('div','kv');for(const [k,v,link] of rows){const r=el('div','kv-row');r.appendChild(i18nEl('span','k',k));const val=el('span','v');if(link)val.appendChild(link);else val.textContent=v;r.appendChild(val);box.appendChild(r);}return box;};
  const days=Math.max(1,(Date.now()/1000-p.created)/86400);
  const service=panel('',i18nEl('h2','','service_record'),kv([['in_service_since',dateStr(p.created)],['playtime',p.tracked?t('playtimeDay',{h:nf(Math.round(s.hours)),d:nf(s.hours/days,2)}):'0 h'],
   ['longest_session',p.longestSession?hm(p.longestSession,':').replace('m',''):'-'],['last_online',p.online?t('online'):p.lastSeen?dateTime(p.lastSeen):'-'],['last_server',p.lastTracked?.server||'-']]));
  const side=el('aside','jacket-side');side.appendChild(service);
  side.appendChild(panel('medals-panel',i18nEl('h2','','medals'),p.medals?.length?medalRack(p.medals,{el,t,nf}):emptyEl('noMedalsYet')));
  ctx.sidePanels?.(p,side,{panel,emptyEl,i18nEl,own});
  const url=ctx.shareUrl(p.name);
  const banner=el('div','banner');const bi=el('div','bi');bi.append(insignia(s.rank,28));const bt=el('div','bt');bt.append(el('span','bn',p.name),el('span','bs',s.rank.name+' · '+t('honorN',{n:s.honor.level})));
  const bk=el('div','bk mono');bk.append(el('span','',p.tracked?'K/D '+fmtKD(s.kd):''),el('span','',nf(Math.round(s.hours))+' h'+(p.positions?' · #'+p.positions.global:'')));banner.append(bi,bt,bk);
  const bbBtn=btnEl('btn-outline btn-xs','copy_bbcode',()=>copyText(bbBtn,'[url='+url+']'+p.name+' · '+s.rank.name+' · '+t('honorN',{n:s.honor.level})+'[/url]'));
  const lnBtn=btnEl('btn-outline btn-xs','copy_link',()=>copyText(lnBtn,url));const bRow=el('div','btn-line');bRow.append(bbBtn,lnBtn);
  side.appendChild(panel('',i18nEl('h2','','player_banner'),banner,i18nEl('p','hint','bannerHint'),bRow));
  side.insertBefore(pacPanel(p.name,panel),side.firstChild);
  {
  // ===== Layout 1:1 with design/profile-v2-proposal.html (owner, 5 Nov 2026) =====
  side.querySelector('.mm-jacket')?.remove();   // matchmaking has its own card and header box now
  side.querySelector('.medals-panel')?.remove(); // medals: Latest medals card + Medals tab
  const book0=p.medalBook||(p.medals||[]).map(m=>({id:m.id,tier:m.tier||3,value:m.value,steps:[]}));
  const rd=p.ranked,modes=rd?.ratings?Object.entries(rd.ratings):[];
  const mmR=modes.map(([,r])=>r),mmBest=Math.max(0,...mmR.map(r=>r.level||0)),mmWinsN=mmR.reduce((a,r)=>a+(r.wins||0),0);
  const book=rd?[...book0,{id:'mmPlaced',tier:mmR.some(r=>r.elo!=null)?3:0,value:0,steps:[]},{id:'mmLevel',tier:[4,7,10].filter(x=>mmBest>=x).length,value:mmBest,steps:[4,7,10]},
   {id:'mmWins',tier:[10,50,200].filter(x=>mmWinsN>=x).length,value:mmWinsN,steps:[10,50,200]}]:book0;
  const earned=book.filter(m=>m.tier>0),earnedN=earned.length;
  const best=modes.filter(([,r])=>r.elo!=null).sort((a,b)=>b[1].elo-a[1].elo)[0];
  const cb=p.combat||{};
  const ringC=['#9aa3ad','#9aa3ad','#a3bf6b','#a3bf6b','#d9c441','#d9c441','#d9a441','#e8903f','#e8903f','#f07a74','#f07a74'];
  const ring=(lv,size=46)=>{const w=el('span','jk-lvl');w.style.width=w.style.height=size+'px';w.style.fontSize=Math.round(size*.41)+'px';const c=ringC[lv||0]||'#9aa3ad';
   w.innerHTML='<svg viewBox="0 0 46 46"><circle cx="23" cy="23" r="20" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="4"/>'+(lv?'<circle cx="23" cy="23" r="20" fill="none" stroke="'+c+'" stroke-width="4" stroke-linecap="round" stroke-dasharray="'+(125.6*lv/10)+' 200" transform="rotate(-90 23 23)"/>':'')+'</svg>';
   w.appendChild(el('span','',lv?String(lv):'-')).style.color=lv?c:'var(--aac-faint)';return w;};
  const medalCard=m=>{const tiered=m.steps.length>0,done=tiered?m.tier>=m.steps.length:m.tier>0,next=tiered?m.steps[Math.min(m.tier,m.steps.length-1)]:null;
   const c=el('div','jk-medal'+(m.tier>0?' earned':' locked'));c.appendChild(el('div','jk-got',m.tier>0?t('jkEarned'):''));const em=el('div','jk-em');em.innerHTML=medalEmblem(m.id,tiered?m.tier:(m.tier>0?3:0));
   c.append(em,el('div','jk-mt',t(MEDAL_TEXT[m.id][0])),el('div','jk-md',t(MEDAL_TEXT[m.id][1])));
   if(tiered){const tr=el('div','jk-tiers');for(let i=0;i<m.steps.length;i++)tr.appendChild(el('b',i<m.tier?'t'+(i+1):''));c.appendChild(tr);
    c.appendChild(meterEl(done?100:100*Math.min(m.value,next)/next,'var(--aac-gold)'));const ft=el('div','jk-mp mono');ft.append(el('span','',done?t('jkComplete'):t('jkNextTier',{t:t(TIER_TEXT[m.tier+1]),n:nf(next)})),el('span','',nf(Math.floor(Math.min(m.value,next)))+' / '+nf(next)));c.appendChild(ft);}
   return c;};
  const card=(cls,titleKey,right,...kids)=>{const c=el('section','jk-card '+(cls||''));const hd=el('div','jk-chead');hd.appendChild(i18nEl('h2','',titleKey));if(right)hd.appendChild(right);c.append(hd,...kids);return c;};
  const linkTab=(key,tab)=>{const a=i18nEl('button','jk-link',key);a.type='button';a.onclick=()=>showTab(tab);return a;};
  // --- hero + id card ---
  // Hero strip with a Back button (owner, 6 Nov 2026): back to where the player was opened from (tracker list, chat,
  // server list...); ctx.back() in the launcher, the browser history (or the tracker list) on the website
  const hero=el('div','jk-hero');
  // the player's own banner (Edit profile > Profile banner, 1200 x 300, owner 7 Nov 2026) under a dark wash; else the default strip
  if(p.banner){hero.classList.add('own');hero.style.backgroundImage='linear-gradient(180deg,rgba(11,12,14,.08) 30%,rgba(11,12,14,.82)),url("'+p.banner+'")';}
  {const bk=el('button','jk-back');bk.type='button';bk.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
   bk.appendChild(el('span','',t('back')));bk.onclick=()=>{if(ctx.back)ctx.back();else if(history.length>1)history.back();else location.href=ctx.hrefTracker?.()||'/tracker';};hero.appendChild(bk);}
  const idc=el('section','jk-idcard'),idrow=el('div','jk-idrow');
  const avBox=el('div','jk-avatar');const av2=el('span','avatar');ctx.paintAvatar(av2,{username:p.name,avatar:p.avatar});avBox.appendChild(av2);{const f=flag(p.country);if(f){f.classList.add('jk-flag');avBox.appendChild(f);}}
  const who=el('div','jk-who');const nm=el('div','jk-name');nm.appendChild(el('span','jk-nm'+(p.badge&&(p.badge.dev||p.badge.role==='owner')?' staff-red':''),p.name));
  {const rb=roleBadge(p.badge);if(rb){rb.classList.add('jk-tag');nm.appendChild(rb);}}
  // Tracker position (owner, 6 Nov 2026): a trophy for #1 / #2 / #3, "#N in Tracker" for everyone else; no Founder tag
  {const g=p.positions?.global;if(g){const tb=el('span','jk-tag jk-pos'+(g<=3?' jk-pos'+g:''));
   if(g<=3)tb.innerHTML='<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M7 3h10v2h3v3a5 5 0 0 1-4.6 5A5 5 0 0 1 13 15.9V18h3v3H8v-3h3v-2.1A5 5 0 0 1 8.6 13 5 5 0 0 1 4 8V5h3zm-1 4v1a3 3 0 0 0 1.4 2.5A8 8 0 0 1 7 8V7zm11 0v1a8 8 0 0 1-.4 2.5A3 3 0 0 0 18 8V7z"/></svg>';
   tb.appendChild(el('span','',t('jkInTracker',{n:nf(g)})));nm.appendChild(tb);}}
  {const hw=nameRow.querySelector('.hist-wrap');if(hw)nm.appendChild(hw);}
  // Status (owner, 6 Nov 2026): only "Online" (green, with a green dot) or "Offline" (grey, no dot); last seen, in service
  // since and the clan line show in a small card on hover / focus instead of three lines under the name.
  const sub=el('div','jk-sub');
  {const st=el('span','jk-status'+(p.online?' on':''));st.tabIndex=0;st.appendChild(el('span','jk-status-tx',p.online?t('online'):t('offline')));
   const tip=el('span','jk-status-tip');tip.setAttribute('role','tooltip');
   const row=(label,value)=>{const r=el('span','jk-tip-row');r.append(el('span','jk-tip-l',label),value instanceof Node?value:el('span','jk-tip-v',value));return r;};
   if(!p.online&&p.lastSeen)tip.appendChild(row(t('last_seen'),dateTime(p.lastSeen)));
   tip.appendChild(row(t('in_service_since'),dateStr(p.created)));
   {const cl=el('span','jk-tip-v jk-clan');if(ctx.jacketMeta){const tmp=el('span');ctx.jacketMeta(p,own,tmp);cl.append(...tmp.childNodes);}else cl.appendChild(clanLine(p));tip.appendChild(row(t('clanCol'),cl));}
   st.appendChild(tip);sub.appendChild(st);}
  who.append(nm,...(banLine?[banLine]:[]),sub);
  const right=el('div','jk-rankbox');
  // no rank / matchmaking chip here (owner, 6 Nov 2026): honor is the strip below, matchmaking is its own card
  // Top-right corner of the ID card (owner, 7 Nov 2026): the launcher's buttons (Edit profile / Add friend / message / staff /
  // Report), then Share everywhere; on the website (nobody is signed in) Report opens the launcher's report dialog (ctx.reportHref).
  {const a2=el('div','jk-actions');a2.append(...acts.childNodes);
   const sh=iconBtn('btn-outline','share',t('share_profile'),()=>copyText(sh.lastChild,url));sh.lastChild.dataset.i18n='share_profile';a2.appendChild(sh);
   if(ctx.reportHref&&!me()){const a=el('a','btn btn-outline btn-report icon-btn');a.href=ctx.reportHref(p.name);a.title=t('reportPlayer');a.append(svgEl(ICONS.flag),el('span','',t('reportPlayer')));a2.appendChild(a);}
   right.appendChild(a2);}
  idrow.append(avBox,who,right);
  const TABS=[ ['overview','jkTabOverview'],['stats','jkTabStats'],['matches','jkTabMatches'],['deathmatch','jkTabDM',p.ffa?String(p.ffa.matches):''],['medals','jkTabMedals',earnedN+' / '+book.length],['maps','jkTabMaps',String(p.maps.length)],['friends','jkTabFriends',String((p.friends||[]).length)]];
  const tabBar=el('nav','jk-tabs');tabBar.setAttribute('role','tablist');
  // Honor (owner, 6 Nov): rank and honor written out, a bar from this honor level to the next, the score still needed
  const honorStrip=el('div','jk-honor');
  {const h=s.honor,max=!h.need,pct=max?100:Math.max(0,Math.min(100,Math.floor(h.percent||0)));
   const rk=el('div','jk-hrank');const tx=el('div');tx.append(el('div','jk-rt',s.rank.name),el('div','label jk-rl',t('honorN',{n:h.level})));rk.append(insignia(s.rank,40),tx);
   const bar=el('div','jk-hbar');const lv=(n,cls)=>el('span','jk-hlv mono '+cls,String(n));
   const track=el('div','jk-htrack');const fill=el('i');fill.style.width=pct+'%';track.append(fill,el('span','jk-hpct mono',pct+'%'));
   bar.append(lv(h.level,'cur'),track,lv(max?h.level:h.level+1,'nxt'));
   bar.title=max?t('jkHonorMax'):t('jkHonorProg',{n:nf(h.toGo),h:h.level+1});track.setAttribute('aria-label',bar.title);
   honorStrip.append(rk,bar);}
  idc.append(idrow,honorStrip,tabBar);
  // --- shared rows: recent / full match table (public + ranked) ---
  const allMatches=[...p.matches.map(m=>({at:m.at,server:m.server,map:m.map,kda:m.kills+' / '+m.deaths,mm:false,with:m.with||[],mid:m.mid})),
   ...((rd?.matches)||[]).filter(m=>m.status==='finished'||m.outcome).map(m=>({at:m.at,server:'Ranked '+m.mode+' #'+m.id,map:m.map,kda:m.kills==null?'-':m.kills+' / '+m.deaths,mm:true,score:m.score,outcome:m.outcome,delta:m.delta,with:[]}))].sort((a,b)=>b.at-a.at);
  const matchTable=list=>{const tb=el('table','jk-tbl');const hr=el('tr');for(const [k,c] of [ ['sotDate',''],['server_and_map',''],['jkType',''],['jkResult','r'],['kdPair','r'],['tkrElo','r']])hr.appendChild(i18nEl('th','label '+c,k));tb.appendChild(hr);
   if(!list.length){const tr=el('tr');const td=el('td');td.colSpan=6;td.appendChild(emptyEl('noMatchesYet'));tr.appendChild(td);tb.appendChild(tr);return tb;}
   for(const m of list){const tr=el('tr',m.outcome==='win'?'win':m.outcome==='loss'?'loss':'');
    // the whole row opens the round with everyone who was on the server (owner, 15 Nov 2026: "recent matches nie dzialaja")
    if(m.mid&&ctx.hrefMatch){tr.classList.add('jk-mrow-open');tr.tabIndex=0;const go=()=>{const h=ctx.hrefMatch(m.mid);if(h.startsWith('#'))location.hash=h.slice(1);else location.href=h;};   // launcher #/match/..., site /tracker/match/...
     tr.onclick=e=>{if(!e.target.closest('a'))go();};tr.onkeydown=e=>{if(e.key==='Enter')go();};}
    const d=new Date(m.at*1000);const dc=el('td');dc.append(el('b','',d.toLocaleDateString(loc(),{day:'numeric',month:'short'})),el('div','jk-mapn',d.toLocaleTimeString(loc(),{hour:'2-digit',minute:'2-digit'})));
    const sc=el('td');const mc=el('div','jk-mapcell');const w=el('div');w.append(matchLink(m,el('div','jk-srv',m.server)),el('div','jk-mapn',m.map));
    // who was there with the player: names (profiles), the first five and "+N"
    if(m.with.length){const wl=el('div','jk-with');wl.append(el('span','jk-with-l',t('jkWithShort')));
     for(const n of m.with.slice(0,5))wl.appendChild(playerLink(n,'plink jk-with-n'));if(m.with.length>5)wl.appendChild(el('span','jk-with-more','+'+(m.with.length-5)));
     wl.title=t('withN',{n:m.with.join(', ')});w.appendChild(wl);}
    mc.append(ctx.mapThumbEl(m.map),w);sc.appendChild(mc);
    const ty=el('td');ty.appendChild(el('span','jk-type '+(m.mm?'mm':'pub'),m.mm?t('jkMM'):t('jkPublicShort')));
    const rs=el('td','r');if(m.score){const s2=el('span','jk-score');s2.append(el('span',m.outcome==='win'?'a':'b',String(m.score[0])),el('span','jk-sep',' : '),String(m.score[1]));rs.appendChild(s2);}else rs.appendChild(el('span','jk-mapn','-'));
    const el2=el('td','r');el2.appendChild(m.delta==null?el('span','jk-elo z','-'):el('span','jk-elo '+(m.delta>0?'up':'down'),(m.delta>0?'+':'')+m.delta));
    tr.append(dc,sc,ty,rs,el('td','r mono',m.kda),el2);tb.appendChild(tr);}
   return tb;};
  // --- OVERVIEW ---
  const winRate=s.rounds?Math.min(100,Math.round(100*(cb.wins||0)/s.rounds)):null,hsPct=s.kills?Math.round(100*(cb.headshots||0)/s.kills):null;
  const tile6=(v,key,color)=>{const x=el('div','jk-tile');const vv=el('div','jk-v mono',v);if(color)vv.style.color=color;x.append(vv,i18nEl('div','jk-k',key));return x;};
  // Overview tiles (owner, 6 Nov 2026): kills, deaths, K/D, score, time played (no rounds); headshots, win rate and medals
  // stay in the Stats and Medals tabs
  const tilesO=el('div','jk-tiles');tilesO.append(tile6(fmtN(s.kills),'kills','var(--aac-online)'),tile6(fmtN(s.deaths),'deaths','var(--aac-error-text)'),
   tile6(p.tracked?fmtKD(s.kd):'-','kdLabel',p.tracked&&s.kd!=null?(s.kd<1?'var(--aac-error-text)':s.kd<1.7?'#e8903f':'var(--aac-online)'):''),tile6(fmtN(s.score),'score','var(--aac-gold-text)'),
   tile6(hm((s.hours||0)*3600),'jkTimePlayed'));
  const kv4=rows=>{const k=el('div','jk-kv');for(const [v,key,cls] of rows){const x=el('div');x.append(el('b','mono'+(cls?' '+cls:''),v),i18nEl('span','',key));k.appendChild(x);}return k;};
  // K/D in the mode cards coloured like everywhere else (owner, 8 Nov 2026): red under 1, green from 2.
  const kdCls=v=>v==null?'':'kdv '+kdTier(v);
  const pubCard=card('jk-mode','jkPublic',null);
  {const big=el('div','jk-big');const tx=el('div');const hn=el('div','jk-mapn',t('honorN',{n:s.honor.level})+(s.honor.need?' · '+Math.floor(s.honor.percent)+'%':''));hn.title=s.honor.need?t('jkHonorProg',{n:nf(s.honor.toGo),h:s.honor.level+1}):t('jkHonorMax');
   tx.append(el('div','jk-bign',s.rank.name),hn);big.append(insignia(s.rank,52),tx);
   pubCard.append(big,kv4([[p.tracked?nf(s.kills):'-','kills'],[p.tracked?fmtKD(s.kd):'-','kdLabel',p.tracked?kdCls(s.kd):''],[nf(Math.round(s.hours))+' h','jkHours']]));}
  const mmCard=card('jk-mode mm','jkMM',el('span','label',rd?.season?.name||''));
  {const big=el('div','jk-big');const tx=el('div');
   if(best){const [mode,r]=best;tx.append(el('div','jk-bign mono',nf(r.elo)),el('div','jk-mapn',t('jkModeLevel',{m:mode,l:r.level})+(r.peak?' · '+t('jkPeak',{n:nf(r.peak)}):'')));big.append(ring(r.level,58),tx);}
   else{tx.append(i18nEl('div','jk-bign sm','jkNoRankedYet'));big.append(ring(0,58),tx);}   // one short line (owner, 6 Nov 2026)
   const mmM=mmR.reduce((a,r)=>a+(r.matches||0),0),mmW=mmR.reduce((a,r)=>a+(r.wins||0),0);
   const mk=((rd?.matches)||[]).reduce((a,m)=>a+(m.kills||0),0),md=((rd?.matches)||[]).reduce((a,m)=>a+(m.deaths||0),0);
   const k=kv4([[nf(mmM),'tkrMatches'],[mmM?Math.round(100*mmW/mmM)+'%':'-','jkWinRate'],[md||mk?fmtKD(md?mk/md:mk):'-','kdLabel',md||mk?kdCls(md?mk/md:mk):'']]);
   mmCard.append(big,k);}
  // Deathmatch (owner, 6 Nov 2026): tracked on its own (stats_api 'ffa'), a third mode card here and its own tab
  const fx=p.ffa,kdCol=v=>v==null?'':v<1?'var(--aac-error-text)':v<1.7?'#e8903f':'var(--aac-online)';
  const dmIcon=sz=>{const b=el('div','jk-dmbadge');b.style.width=b.style.height=sz+'px';b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.2"/><path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5"/><circle cx="12" cy="12" r="1.3" class="dot"/></svg>';return b;};
  const dmCard=card('jk-mode dm','jkTabDM',linkTab('jkDmAll','deathmatch'));
  {const big=el('div','jk-big');const tx=el('div');
   if(fx){tx.append(el('div','jk-bign mono',nf(fx.wins)),el('div','jk-mapn',t('jkDmWins')+' · '+nf(fx.matches)+' '+t('tkrMatches').toLowerCase()+' · top 3: '+nf(fx.podiums)));}
   else tx.append(i18nEl('div','jk-bign','jkTabDM'),i18nEl('div','jk-mapn','jkDmNone'));
   big.append(dmIcon(58),tx);
   dmCard.append(big,kv4([[fx?nf(fx.kills):'-','kills'],[fx?fmtKD(fx.kd):'-','kdLabel',fx?kdCls(fx.kd):''],[fx&&fx.matches?Math.round(100*fx.wins/fx.matches)+'%':'-','jkWinRate']]));}
  const split=el('div','jk-split three');split.append(pubCard,mmCard,dmCard);
  const latest=card('','jkLatestMedals',linkTab('jkAllMedals','medals'));{const g=el('div','jk-medals jk-medals2');const pick=[...earned].sort((a,b)=>b.tier-a.tier).slice(0,2);if(pick.length)g.append(...pick.map(medalCard));else g.appendChild(emptyEl('noMedalsYet'));latest.appendChild(g);}
  const clanCard=card('','jkClan',null);{const row=el('div','jk-clanrow');if(p.clan){const lg=el('div','jk-clanlogo',p.clan.logo?'':p.clan.tag);if(p.clan.logo){const li=el('img');li.src=p.clan.logo;li.alt='';lg.classList.add('pic');lg.appendChild(li);}   // the clan's own avatar (12 Nov 2026), else its tag
   const tx=el('div');const cn=el('div','jk-clann');{const cf=flag(p.clan.country);if(cf)cn.appendChild(cf);}cn.appendChild(clanLink(p.clan.tag,p.clan.name));tx.append(cn,el('div','jk-mapn','['+p.clan.tag+']'+(p.clan.role?' · '+p.clan.role:'')));row.append(lg,tx);}else row.appendChild(clanLine(p));clanCard.appendChild(row);}
  const recent=card('','jkRecent',linkTab('jkFullHistory','matches'),matchTable(allMatches.slice(0,5)));
  const left=el('div','jk-col');left.append(clanCard,...side.children);
  const rightC=el('div','jk-col');rightC.append(recent,commentsPanel(p.name,panel));
  const grid=el('div','jk-grid');grid.append(left,rightC);
  // Where the numbers come from (owner, 14 Nov 2026): AATracker.net profile (aatracker_sync.py) summed with our tracker
  let srcEl=null;const src=p.sources;
  if(src&&src.aatracker){const a=src.aatracker;srcEl=el('details','jk-src');const sm=el('summary','jk-src-sum',t('jkSrcNote'));srcEl.appendChild(sm);
   const body=el('div','jk-src-body');const lnk=el('a','jk-src-name',a.name||'AATracker.net');if(a.url){lnk.href=a.url;lnk.target='_blank';lnk.rel='noopener noreferrer';}
   body.append(lnk,kv4([[nf(a.kills||0),'kills'],[nf(a.deaths||0),'deaths'],[fmtKD(a.deaths?a.kills/a.deaths:a.kills||0),'kdLabel',kdCls(a.deaths?a.kills/a.deaths:a.kills||0)]]));srcEl.appendChild(body);}
  const views={overview:[tilesO,...(srcEl?[srcEl]:[]),split,grid]};
  // --- STATS ---
  const ctiles=el('div','jk-tiles');ctiles.append(tile6(fmtN(s.kills),'kills','var(--aac-online)'),tile6(fmtN(s.deaths),'deaths','var(--aac-error-text)'),tile6(fmtN(s.score),'score','var(--aac-gold-text)'),
   tile6(fmtN(cb.bestRound),'jkBestRound'),tile6(fmtN(cb.headshots),'jkHeadshots'),tile6(fmtN(cb.grenadeKills),'jkGrenadeKills'));
  const ctiles2=el('div','jk-tiles');ctiles2.append(tile6(fmtN(cb.objectives),'jkObjectives'),tile6(fmtN(cb.wins),'jkWins'),tile6(nf(cb.multi3||0),'jkK3'),tile6(nf(cb.multi5||0),'jkK5'),tile6(nf(cb.multi10||0),'jkK10'),tile6(per(s.killsPerHour),'jkKillsHour'));
  views.stats=[ctiles,ctiles2,ind,dailyPanel];
  // --- MATCHES ---
  const mCard=el('section','jk-card');{const hd=el('div','jk-chead');hd.appendChild(i18nEl('h2','','match_history'));const seg=el('div','jk-seg');let f='all';const body2=el('div');
   const fq=el('input','input input-s jk-mfind');fq.type='search';fq.placeholder=t('filterWith');fq.setAttribute('aria-label',t('filterWith'));
   const has=(m,q)=>!q||m.with.some(n=>n.toLowerCase().includes(q))||String(m.server).toLowerCase().includes(q)||String(m.map).toLowerCase().includes(q);
   const draw=()=>{const q=fq.value.trim().toLowerCase();const list=allMatches.filter(m=>(f==='all'||(f==='mm')===m.mm)&&has(m,q));
    body2.replaceChildren(q&&!list.length?emptyEl('noMatchMatch'):matchTable(list));};fq.addEventListener('input',draw);
   for(const [k,key] of [ ['all','jkCatAll'],['pub','jkPublic'],['mm','jkMM']]){const b=i18nEl('button',k===f?'on':'',key);b.type='button';b.onclick=()=>{f=k;for(const x of seg.children)x.classList.toggle('on',x===b);draw();};seg.appendChild(b);}
   hd.append(fq,seg);mCard.append(hd,body2);draw();}
  views.matches=[mCard];
  // --- DEATHMATCH ---
  {const head=card('jk-dmhead','jkDmAll',el('span','label',t('jkDmApart')));
   if(!fx){head.appendChild(emptyEl('jkDmNone'));views.deathmatch=[head];}
   else{const r1=el('div','jk-tiles');r1.append(tile6(fmtN(fx.kills),'kills','var(--aac-online)'),tile6(fmtN(fx.deaths),'deaths','var(--aac-error-text)'),tile6(fmtKD(fx.kd),'kdLabel',kdCol(fx.kd)),
     tile6(fmtN(fx.wins),'jkDmWins','var(--aac-gold-text)'),tile6(fmtN(fx.matches),'tkrMatches'));
    const r2=el('div','jk-tiles');r2.append(tile6(hm(fx.seconds),'jkTimePlayed'),tile6(fmtN(fx.bestMatch),'jkBestMatch'),tile6(fmtN(fx.podiums),'jkPodiums'),
     tile6(fx.matches?(fx.kills/fx.matches).toFixed(1):'-','jkKillsMatch'),tile6(fx.kills?Math.round(100*fx.headshots/fx.kills)+'%':'-','jkHsRate'));
    head.append(r1,r2);
    const place=m=>{const b=el('span','jk-place p'+Math.min(4,m.place||4),'#'+(m.place||'-'));if(m.players)b.title=t('jkPlace')+' '+m.place+' / '+m.players;return b;};
    const tb=el('table','jk-tbl');const hr=el('tr');for(const [k,c] of [['sotDate',''],['map_2',''],['jkPlace',''],['kdPair','r'],['kdLabel','r']])hr.appendChild(i18nEl('th','label '+c,k));tb.appendChild(hr);
    if(!fx.recent.length){const tr=el('tr');const td=el('td');td.colSpan=5;td.appendChild(emptyEl('noMatchesYet'));tr.appendChild(td);tb.appendChild(tr);}
    for(const m of fx.recent){const tr=el('tr',m.win?'win':'');if(m.with?.length)tr.title=t('withN',{n:m.with.join(', ')});
     const d=new Date(m.at*1000);const dc=el('td');dc.append(el('b','',d.toLocaleDateString(loc(),{day:'numeric',month:'short'})),el('div','jk-mapn',d.toLocaleTimeString(loc(),{hour:'2-digit',minute:'2-digit'})));
     const mc=el('div','jk-mapcell');mc.append(ctx.mapThumbEl(m.map),matchLink(m,el('div','jk-srv',m.map)));const sc=el('td');sc.appendChild(mc);
     const pc=el('td');pc.append(place(m),el('span','jk-mapn',m.players?' / '+m.players:''));
     tr.append(dc,sc,pc,el('td','r mono',m.kills+' / '+m.deaths),el('td','r mono',fmtKD(m.deaths?m.kills/m.deaths:m.kills)));tb.appendChild(tr);}
    const recentC=card('','jkDmRecent',null,tb);
    const mt=el('table','jk-tbl');const mh=el('tr');for(const [k,c] of [['map_2',''],['tkrMatches','r'],['kills','r'],['deaths','r'],['kdLabel','r'],['jkBestMatch','r']])mh.appendChild(i18nEl('th','label '+c,k));mt.appendChild(mh);
    for(const m of fx.maps){const tr=el('tr');const mc=el('div','jk-mapcell');mc.append(ctx.mapThumbEl(m.map),el('div','jk-srv',m.map));const sc=el('td');sc.appendChild(mc);
     const kd=el('td','r mono',fmtKD(m.kd));kd.style.color=kdCol(m.kd);tr.append(sc,el('td','r mono',nf(m.matches)),el('td','r mono',nf(m.kills)),el('td','r mono',nf(m.deaths)),kd,el('td','r mono',nf(m.bestMatch)));mt.appendChild(tr);}
    const mapsC=card('','jkDmMaps',null,mt);
    views.deathmatch=[head,recentC,mapsC];}}
  // --- MEDALS ---
  const mPanel=el('section','jk-card');{const hd=el('div','jk-chead');const pr=el('div','jk-prog');pr.append(el('span','mono',earnedN+' / '+book.length),meterEl(book.length?100*earnedN/book.length:0,'var(--aac-gold)'));hd.append(el('h2','',t('jkMedalsOf',{n:p.name})),pr);
   const bar=el('div','jk-chead');const cats=el('div','jk-seg');let cat='all';const g=el('div','jk-medals');
   const drawBook=()=>g.replaceChildren(...[...book].filter(m=>cat==='all'||MEDAL_CAT[m.id]===cat).sort((a,b)=>(b.tier>0)-(a.tier>0)).map(medalCard));
   for(const [k,key] of [ ['all','jkCatAll'],['combat','jkCatCombat'],['objectives','jkCatObjectives'],['career','jkCatCareer'],['mm','jkMM']]){if(k==='mm'&&!rd)continue;
    const b=i18nEl('button',k===cat?'on':'',key);b.type='button';b.onclick=()=>{cat=k;for(const x of cats.children)x.classList.toggle('on',x===b);drawBook();};cats.appendChild(b);}
   bar.append(cats,i18nEl('span','label','jkMoreSoon'));drawBook();mPanel.append(hd,bar,g);}
  views.medals=[mPanel];
  // --- MAPS: a card per map with its numbers and its 5 medals ---
  const MAPI=[['mapRounds','rounds',[100,500,1000]],['mapMulti','bestRound',[3,5,10]],['mapObjective','objectives',[10,50,200]],['mapWins','wins',[25,100,250]],['mapHeadshots','headshots',[50,250,1000]]];
  // Maps (owner 5 Nov: a list, each row opens a panel with the map's data and its 5 medals)
  const mapsCard=el('section','jk-card');{const hd=el('div','jk-chead');const q=guardSearch(el('input','input input-s'));q.type='search';q.placeholder=t('enter_a_map_name');q.setAttribute('aria-label',q.placeholder);hd.append(el('h2','',t('mapsN',{n:p.maps.length})),q);
   const list=el('div','jk-mlist');let open=null;
   const medsOf=m=>m.medals||MAPI.map(([id,k,st])=>{const v=Number(m[k])||0;return {id,tier:st.filter(x=>v>=x).length,value:v,steps:st};});
   const perH=(v,sec)=>sec>=3600?nf(Math.round(v/(sec/3600))):'-';
   const draw=()=>{const qs=q.value.trim().toLowerCase();const ms=p.maps.filter(m=>!qs||m.map.toLowerCase().includes(qs));
    if(!p.maps.length)return list.replaceChildren(emptyEl('noMapsYet'));if(!ms.length)return list.replaceChildren(emptyEl('noMapMatch'));
    const head=el('div','jk-mrow jk-mrow-head');for(const [k,c] of [ ['map_2',''],['score','r'],['kills','r'],['deaths','r'],['kdLabel','r'],['jkRounds','r'],['time','r'],['jkMapMedals','']])head.appendChild(i18nEl('span','label '+c,k));head.prepend(el('span'));head.appendChild(el('span'));
    list.replaceChildren(head,...ms.map(m=>{const meds=medsOf(m),stars=meds.reduce((a,x)=>a+x.tier,0),isOpen=open===m.map;
     const item=el('div','jk-mitem'+(isOpen?' open':''));const row=el('button','jk-mrow');row.type='button';row.setAttribute('aria-expanded',String(isOpen));
     const mini=el('span','jk-mmini');for(const x of meds){const e2=el('span','');e2.innerHTML=medalEmblem(x.id,x.tier);mini.appendChild(e2);}mini.appendChild(el('span','jk-stars mono'+(stars>=meds.length*3?' full':''),stars+' / '+meds.length*3));
     const chev=el('span','jk-chev');chev.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
     row.append(ctx.mapThumbEl(m.map),el('span','jk-mname',m.map),el('span','mono r jk-sc',fmtN(m.score)),el('span','mono r jk-kc',fmtN(m.kills)),el('span','mono r jk-dc',m.deaths==null?'-':fmtN(m.deaths)),kdEl(m.kd,'r'),el('span','mono r',fmtN(m.rounds)),el('span','mono r',hm(m.seconds)),mini,chev);
     // details: a banner with the map picture, numbers per hour and the medals with progress
     const det=el('div','jk-mdet');const inner=el('div','jk-mdet-in');
     const ban=el('div','jk-mban');const bg=ctx.mapThumbEl(m.map);bg.classList.add('jk-mapbg');const bt=el('div','jk-mbant');const ln=el('a','jk-mlink',t('mapRankingOf',{m:m.map}));ln.href=ctx.hrefMap?ctx.hrefMap(m.map):'#';
     bt.append(el('h3','',m.map),el('span','jk-mapn',m.lastAt?t('last_seen')+' '+dateTime(m.lastAt)+(m.lastServer?' · '+m.lastServer:''):''),ln);ban.append(bg,bt,el('span','jk-tag '+(stars>=15?'jk-tag-gold':'jk-tag-dim')+' jk-mast',stars>=15?t('jkMapMaster'):stars+' / '+meds.length*3));
     const nums=el('div','jk-mnums');for(const [v,key,col] of [ [perH(m.score,m.seconds),'jkScoreHour','var(--aac-gold-text)'],[perH(m.kills,m.seconds),'jkKillsHour','var(--aac-online)'],[fmtN(m.bestRound),'jkBestRound',''],[fmtN(m.headshots),'jkHeadshots',''],[fmtN(m.objectives),'jkObjectives',''],[fmtN(m.wins),'jkWins','']]){const x=el('div');const b=el('b','mono',v);if(col)b.style.color=col;x.append(b,i18nEl('span','',key));nums.appendChild(x);}
     const mg=el('div','jk-mmeds');for(const x of meds){const done=x.tier>=x.steps.length,next=x.steps[Math.min(x.tier,x.steps.length-1)];const r=el('div','jk-mmed'+(x.tier?' earned':''));const em=el('div','jk-mmem');em.innerHTML=medalEmblem(x.id,x.tier);
      const tx=el('div','jk-mmtx');const top=el('div','jk-mmtop');top.append(el('span','',t(MEDAL_TEXT[x.id][0])),el('span','mono jk-mmv',nf(Math.min(x.value,next))+' / '+nf(next)));
      const pips=el('div','mm-pips');for(let i=0;i<3;i++)pips.appendChild(el('b',i<x.tier?'t'+(i+1):''));tx.append(top,meterEl(done?100:100*Math.min(x.value,next)/next,'var(--aac-gold)'),pips);r.append(em,tx);mg.appendChild(r);}
     inner.append(ban,nums,mg);det.appendChild(inner);
     row.onclick=()=>{const was=item.classList.contains('open');for(const o of list.querySelectorAll('.jk-mitem.open')){o.classList.remove('open');o.querySelector('.jk-mrow').setAttribute('aria-expanded','false');}
      if(!was){item.classList.add('open');row.setAttribute('aria-expanded','true');open=m.map;}else open=null;};
     item.append(row,det);return item;}));};
   q.oninput=draw;draw();mapsCard.append(hd,list);}
  views.maps=[mapsCard];
  // --- FRIENDS ---
  const fCard=el('section','jk-card');{const hd=el('div','jk-chead');hd.appendChild(i18nEl('h2','','jkTabFriends'));fCard.appendChild(hd);const fr=p.friends||[];
   if(!fr.length)fCard.appendChild(emptyEl('jkNoFriends'));else{const g=el('div','jk-friends');for(const n of fr){const a=el('a','jk-friend');a.href=ctx.hrefPlayer(n);const avw=el('span','jk-fav');const av3=el('span','avatar');ctx.paintAvatar(av3,{username:n});avw.appendChild(av3);
     const st=el('span','jk-fs','');a.append(avw,el('span','jk-fn',n),st);g.appendChild(a);
     api('profile/'+encodeURIComponent(n)).then(pr=>{if(!pr)return;ctx.paintAvatar(av3,pr);const f=flag(pr.country);if(f){f.classList.add('jk-flag');avw.appendChild(f);}st.textContent=pr.online?t('online'):t('offline');st.classList.toggle('on',!!pr.online);}).catch(()=>{});}
    fCard.appendChild(g);}}
  views.friends=[fCard];
  const body=el('div','jk-body');
  const showTab=k=>{if(!views[k])k='overview';jacketTab=k;for(const b of tabBar.children)b.setAttribute('aria-selected',String(b.dataset.tab===k));body.replaceChildren(...views[k]);if(k==='stats')window.dispatchEvent(new Event('resize'));};
  for(const [k,key,n] of TABS){const b=el('button','jk-tab');b.type='button';b.setAttribute('role','tab');b.dataset.tab=k;b.appendChild(i18nEl('span','',key));if(n)b.appendChild(el('small','mono',n));b.onclick=()=>showTab(k);tabBar.appendChild(b);}
  box.replaceChildren(hero,idc,body);box.classList.add('jk-page');showTab(jacketTab);return;}
  }

 // Tab icons (owner, 8 Nov 2026): players, rank chevrons, clan flag, ranked trophy; PAC is the shield in the three PAC colours
 // (blue clean, red cheater, orange linked).
 const TAB_ICONS={players:'<path fill="currentColor" d="M15.5 11a3.5 3.5 0 1 0-3.5-3.5A3.5 3.5 0 0 0 15.5 11zM8 12a3 3 0 1 0-3-3 3 3 0 0 0 3 3zm7.5 1.5c-2.5 0-7.5 1.2-7.5 3.7V20h15v-2.8c0-2.5-5-3.7-7.5-3.7zM8 14c-.4 0-.9 0-1.3.1C4.3 14.4 2 15.5 2 17.3V20h4.5v-2.8c0-1.2.5-2.3 1.5-3.2z"/>',
  ranks:'<path fill="currentColor" d="M12 3 3 9.2l1.8 1.9L12 6.4l7.2 4.7L21 9.2zm0 6.4L3 15.6l1.8 1.9 7.2-4.7 7.2 4.7 1.8-1.9z"/>',
  clans:'<path fill="currentColor" d="M5 3h2v18H5zm3 1h11l-2.4 4.5L19 13H8z"/>',
  ranked:'<path fill="currentColor" d="M7 3h10v2h3v3a5 5 0 0 1-4.6 5A5 5 0 0 1 13 15.9V18h3v3H8v-3h3v-2.1A5 5 0 0 1 8.6 13 5 5 0 0 1 4 8V5h3zm-1 4v1a3 3 0 0 0 1.4 2.5A8 8 0 0 1 7 8V7zm11 0v1a8 8 0 0 1-.4 2.5A3 3 0 0 0 18 8V7z"/>'};
 let pacIcoN=0;
 const tabIcon=k=>{if(k!=='pac')return svgEl(TAB_ICONS[k],'tab-ico');const id='tkpac'+(++pacIcoN);
  return svgEl('<defs><clipPath id="'+id+'"><path d="M12 2 4 5v6c0 5.2 3.4 9.6 8 11 4.6-1.4 8-5.8 8-11V5z"/></clipPath></defs><g clip-path="url(#'+id+')"><rect x="2" y="2" width="20" height="7.4" fill="#79b4f2"/><rect x="2" y="9.4" width="20" height="5.6" fill="#f08a7e"/><rect x="2" y="15" width="20" height="8" fill="#f0aa5c"/></g>','tab-ico tab-ico-pac');};

 // Drop-down picker (server-browser style) for the Tracker filters: a button with the current choice, a pop-up list of
 // options (flag / map picture + name), keyboard: arrows, Escape. pick.paint(items,value,allLabel,render) redraws it.
 function makePick(cls,label){const pick=el('div','sot-pick '+cls),btn=el('button','input sot-pick-btn'),pop=el('div','sot-pick-pop hidden');btn.type='button';
  btn.setAttribute('aria-haspopup','listbox');btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-label',label);pop.setAttribute('role','listbox');pop.setAttribute('aria-label',label);pick.append(btn,pop);
  const close=focus=>{pop.classList.add('hidden');btn.setAttribute('aria-expanded','false');if(focus)btn.focus();};
  btn.onclick=e=>{e.stopPropagation();const open=pop.classList.contains('hidden');for(const o of (rkBox||document).querySelectorAll('.filters .sot-pick-pop'))o.classList.add('hidden');
   pop.classList.toggle('hidden',!open);btn.setAttribute('aria-expanded',String(open));if(open)(pop.querySelector('.on')||pop.firstChild)?.focus();};
  pop.onkeydown=e=>{const o=[...pop.children],i=o.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();close(true);}
   else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();o[Math.max(0,Math.min(o.length-1,i+(e.key==='ArrowDown'?1:-1)))]?.focus();}};
  document.addEventListener('click',e=>{if(!pick.contains(e.target))close();});
  pick.paint=(items,value,allLabel,render)=>{btn.replaceChildren();const cur=items.find(i=>i.v===value);btn.append(...(cur?render(cur):[el('span','pk-t',allLabel)]),el('i','pk-caret'));
   pop.replaceChildren(...[{v:'',n:allLabel},...items].map(i=>{const o=el('button','sot-opt'+(i.v===value?' on':''));o.type='button';o.setAttribute('role','option');o.setAttribute('aria-selected',String(i.v===value));
    o.append(...(i.v?render(i):[el('span','pk-t',allLabel)]));o.onclick=()=>{close(true);pick.onpick?.(i.v);};return o;}));};
  return pick;}
 // Countries for the picker: the launcher's / website's country list (fillCountries) read once per language.
 let cItems=null,cLang='';const countryItems=()=>{if(cItems&&cLang===lang())return cItems;const tmp=el('select');ctx.fillCountries(tmp,'');cItems=[...tmp.options].filter(o=>o.value).map(o=>({v:o.value,n:o.textContent}));cLang=lang();return cItems;};

 // Tracker: Players / Ranks / Clans
 const rk={tab:'players',period:'all',country:'',map:'',q:'',page:1,sort:null};let rkReq=0,rkData=null,rkBox=null;const $=s=>rkBox.querySelector(s),$$=s=>[...rkBox.querySelectorAll(s)];
 function renderTracker(box){rkBox=box;
  if(!box.dataset.built){box.dataset.built='1';
   const head=el('div','rank-head'),title=el('div');const lead=el('p','lead-s tk-lead');title.append(i18nEl('p','eyebrow','america_s_army_2_8_5'),i18nEl('h1','page-title','tracker'),lead);
   const tabs=el('div','seg seg-lg tk-tabs');tabs.setAttribute('role','tablist');for(const [k,l] of [['players','players_2'],['ranks','ranks'],['clans','clans'],['ranked','tkrTab'],['pac','pacTab']]){const b=i18nEl('button','btn',l);b.type='button';b.dataset.tab=k;b.setAttribute('role','tab');b.prepend(tabIcon(k));b.onclick=()=>{rk.tab=k;rk.page=1;rk.sort=null;if(k!=='ranked')rkdOff();if(k!=='pac')pacOff();loadTracker();};tabs.appendChild(b);}
   head.append(title,tabs);const podium=el('div','podium tk-podium');
   const pan=el('section','panel rank-panel'),f=el('div','filters');
   const q=guardSearch(el('input','input tk-search'));q.type='search';q.dataset.i18nPlaceholder='search_player';q.placeholder=t('search_player');let tm=0;q.oninput=()=>{clearTimeout(tm);tm=setTimeout(()=>{rk.q=q.value.trim();rk.page=1;loadTracker();},250);};
   // country and map as drop-down pickers with flags / map pictures, like the server browser (owner, 8 Nov 2026)
   const c=makePick('tk-country',t('country'));c.onpick=v=>{rk.country=v;rk.page=1;loadTracker();};
   const m=makePick('tk-map',t('map_2'));m.onpick=v=>{rk.map=v;rk.page=1;loadTracker();};
   const per=el('div','seg tk-period');for(const [k,l] of [['all','all_time'],['30d','30_days'],['7d','7_days']]){const b=i18nEl('button','btn',l);b.type='button';b.dataset.v=k;b.onclick=()=>{rk.period=k;rk.page=1;loadTracker();};per.appendChild(b);}
   const info=el('span','hint rk-info');f.append(q,c,m,per,info);
   const table=el('div','rk-table rk-zebra');const foot=el('div','rk-foot');pan.append(f,table,foot);box.append(head,podium,pan);}
  return loadTracker();}
 async function loadTracker(){if(rk.tab==='ranked')return loadRanked();if(rk.tab==='pac')return loadPac();const req=++rkReq;const qs=new URLSearchParams({tab:rk.tab,period:rk.period,country:rk.country,map:rk.map,q:rk.q,page:rk.page});
  let d;try{d=await api('stats/tracker?'+qs);}catch{d=null;}if(req!==rkReq)return;rkData=d;drawTracker();}
 function drawTracker(){if(rk.tab==='ranked')return drawRanked();if(rk.tab==='pac')return drawPac();const d=rkData;if(!rkBox)return;
  $$('.tk-tabs [data-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===rk.tab)));$$('.tk-period [data-v]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===rk.period)));
  $('.tk-lead').textContent=d?(d.totals.players?t('trackingN',{p:nf(d.totals.players),k:nf(d.totals.kills)}):t('trackingNone')):t('statsUnavailable');
  $('.tk-country').paint(countryItems(),rk.country,t('all_countries'),i=>[ctx.flagImg(i.v,''),el('span','pk-t',i.n)]);
  $('.tk-map').paint((d?.maps||[]).map(x=>({v:x,n:x})),rk.map,t('all_maps'),i=>[ctx.mapThumbEl(i.v),el('span','pk-t',i.n)]);
  const players=rk.tab==='players';$('.tk-search').placeholder=t(rk.tab==='clans'?'searchClan':'search_player');
  for(const s of ['.tk-search','.tk-country','.tk-map','.tk-period'])$(s).classList.toggle('hidden',rk.tab==='ranks');
  $('.rk-info').textContent='';   // "Page 1 of 2 · 25 per page" dropped (owner, 8 Nov 2026); the pager below is enough
  const table=$('.rk-table'),foot=$('.rk-foot'),pod=$('.tk-podium');foot.replaceChildren();pod.replaceChildren();table.classList.add('rk-zebra');
  if(!d)return table.replaceChildren(emptyEl('statsUnavailable'));
  // players (owner, 7 Nov 2026): Honor LEFT, before the player, like the in-game score table
  const cols=rk.tab==='players'?[['#','pos',''],['status','online','c'],['honor','honor','r h'],['player','name',''],['kills','kills','r k'],['deaths','deaths','r d'],['kdLabel','kd','r'],['score','score','r sc'],['time_played','seconds','r']]
   :rk.tab==='clans'?[['#','position',''],['clanCol','tag',''],['members','members','r'],['avg_honor','avgHonor','c h'],['kills','kills','r k'],['deaths','deaths','r d'],['kdLabel','kd','r'],['score','score','r sc'],['time','seconds','r']]
   :[['rank_2','score',''],['','name',''],['honorFrom','score','c h'],['players_2','players','r'],['activity','a','r'],['popularity','p','r'],['experience','e','r']];
  let rows=[...d.rows];if(rk.sort&&rk.tab!=='ranks'){const [k,dir]=rk.sort;rows.sort((a,b)=>((a[k]>b[k])-(a[k]<b[k]))*dir);}
  // headers (owner, 6 Nov 2026): every sortable column shows a sort icon, the active one its direction, hover colours it
  const head=el('div','rk-row rk-'+rk.tab+' rk-hd');for(const [l,k,c] of cols){const key=k==='pos'?'position':k;const b=el('button','label '+c.split(' ')[0],l==='#'?'#':l?t(l):'');b.type='button';
   if(rk.tab!=='ranks'&&k!=='name'){b.classList.add('sortable');const on=rk.sort?.[0]===key;if(on)b.classList.add('on',rk.sort[1]===-1?'desc':'asc');
    b.insertAdjacentHTML('beforeend','<i class="sort-ico" aria-hidden="true"><svg viewBox="0 0 10 14"><path class="up" d="M5 1.5 8.5 6h-7z"/><path class="dn" d="M5 12.5 1.5 8h7z"/></svg></i>');
    b.setAttribute('aria-sort',on?(rk.sort[1]===-1?'descending':'ascending'):'none');
    b.onclick=()=>{rk.sort=[key,rk.sort?.[0]===key&&rk.sort[1]===-1?1:-1];drawTracker();};}else b.disabled=true;head.appendChild(b);}
  if(!rows.length){table.replaceChildren(head,emptyEl(rk.tab==='clans'?(d.totals.players?'noClansMatch':'noClansYet'):(d.totals.players?'no_players_match_these_filters':'noTrackerYet')));}
  else table.replaceChildren(head,...rows.map(r=>{const row=el('div','rk-row rk-'+rk.tab);
   // players (owner, 8 Nov 2026, the in-game Score table as the model): honor number with the rank insignia right after it,
   // then flag + nick; rows zebra-striped (tracker-ui.css .rk-zebra)
   if(rk.tab==='players'){const n=el('span','pl');const f=flag(r.country);if(f)n.appendChild(f);n.append(playerLink(r.name));if(me()?.username===r.name)row.classList.add('me');if(r.position<=3)row.classList.add('top'+r.position);
    const hc=el('span','hn-cell');hc.append(honorBadge(r.honor),insignia(r.rank,22));
    // status (owner, 8 Nov 2026): public online indicator, a ring when in game
    const st=el('span','c');{const dot=el('i','st-dot '+(r.inGame?'game':r.online?'on':'off'));dot.title=r.inGame?t('onlineInGameC'):r.online?t('online'):t('offline');dot.setAttribute('aria-label',dot.title);st.appendChild(dot);}
    row.append(posEl(r.position),st,hc,n,el('span','mono r k',nf(r.kills)),el('span','mono r d',nf(r.deaths)),kdEl(r.kd,'r'),el('span','mono r sc',nf(r.score)),el('span','mono r',hm(r.seconds)));}
   else if(rk.tab==='clans'){const n=el('span','pl');if(r.logo){const li=el('img','tk-clanlogo');li.src=r.logo;li.alt='';n.appendChild(li);}else if(rows.some(x=>x.logo))n.appendChild(el('span','tk-clanlogo none'));const f=flag(r.country);   // the clan's avatar; an empty slot keeps the flags in one lineif(f)n.appendChild(f);n.appendChild(clanLink(r.tag,'['+r.tag+'] '+r.name));
    const hc=el('span','c');hc.appendChild(honorBadge(r.avgHonor));
    row.append(posEl(r.position),n,el('span','mono r',String(r.members)),hc,el('span','mono r k',nf(r.kills)),el('span','mono r d',nf(r.deaths)),kdEl(r.kd,'r'),el('span','mono r sc',nf(r.score)),el('span','mono r',nf(Math.round((r.seconds||0)/3600))+' h'));}
   else{const ind=k=>{const w=el('span','r ind');if(r.indicators[k]==null)w.textContent='-';else w.appendChild(meterEl(r.indicators[k],'var(--aac-'+k+')'));return w;};
    const hc=el('span','c');hc.appendChild(honorBadge(String(r.score)+(r.score===110?'':'+')));
    row.append(insignia(r,28),el('span','pl',r.name+' · '+r.abbr),hc,el('span','mono r',nf(r.players)),ind('activity'),ind('popularity'),ind('experience'));}
   return row;}));
  // Podium: top 3 of the players list, each with its trophy
  // top 3 (owner, 6 Nov 2026): avatar, name, rank + honor, then kills (green) / deaths (red) / K/D; one calm card each
  // Podium (owner, 8 Nov 2026, his mock-up): 1st in the middle and taller, 2nd left, 3rd right; each card: ordinal top-left,
  // trophy top-right, big avatar with the flag in its bottom-right corner, rank icon + nick, Honor under it, the K/D as the
  // headline number, then Kills / Deaths / Score / Time played as four equal cells.
  if(players&&rk.page===1&&!rk.q&&d.rows.length)for(const r of d.rows.slice(0,3)){const c=el('div','pod pod'+r.position);
   const ord=el('span','pod-ord');ord.append(el('b','',String(r.position)),el('i','',lang()==='en'?['st','nd','rd'][r.position-1]:'.'));ord.title='#'+r.position;
   const cup=el('span','pod-cup');cup.appendChild(trophy(r.position,r.position===1?34:28,'#'+r.position));
   const avw=el('span','pod-av');const av=el('span','avatar');ctx.paintAvatar(av,{username:r.name,avatar:r.avatar});avw.appendChild(av);{const f=flag(r.country);if(f){f.classList.add('pod-flag');avw.appendChild(f);}}
   const w=el('div','pw');const nm=el('div','pn');nm.append(insignia(r.rank,24),playerLink(r.name));
   const hon=el('span','pod-honor');hon.append(el('b','mono',nf(r.honor)),i18nEl('i','','honor'));hon.title=t('honorN',{n:r.honor});w.append(nm,hon);
   const kd=el('div','pod-kd');kd.append(el('b','mono kdv '+kdTier(r.kd),fmtKD(r.kd)),i18nEl('span','','kdLabel'));
   const st=el('div','pod-stats');const cell=(v,key,cls)=>{const x=el('span','pod-cell '+cls);x.append(el('b','mono',v),i18nEl('span','',key));return x;};
   st.append(cell(nf(r.kills),'kills','k'),cell(nf(r.deaths),'deaths','d'),cell(shortN(r.score),'score','sc'),cell(hm(r.seconds),'time_played',''));
   c.append(ord,cup,avw,w,kd,st);pod.appendChild(c);}
  // Pager and Show me
  if(players&&d.pages>1){const pg=el('div','pager');const add=(label,page,cur)=>{const b=el('button','btn btn-page'+(cur?' cur':''),label);b.type='button';b.disabled=page<1||page>d.pages;b.onclick=()=>{rk.page=page;loadTracker();};pg.appendChild(b);};
   add(t('previous'),d.page-1);const pages=[...new Set([1,d.page-1,d.page,d.page+1,d.pages])].filter(x=>x>=1&&x<=d.pages).sort((a,b)=>a-b);let prev=0;
   for(const x of pages){if(x-prev>1)pg.appendChild(el('span','hint','...'));add(String(x),x,x===d.page);prev=x;}add(t('next'),d.page+1);foot.appendChild(pg);}
  if(players&&d.me){const sm=el('div','show-me');sm.append(el('span','mono pos top','#'+d.me.position),insignia(d.me.rank,24),el('span','n',d.me.name),honorBadge(d.me.honor),el('span','mono hint',nf(d.me.kills)+' '+t('kills').toLowerCase()),kdEl(d.me.kd));   // K/D chip in the tier colours (owner, 8 Nov 2026)
   if(d.me.page)sm.appendChild(btnEl('btn-link','show_me',()=>{rk.page=d.me.page;loadTracker();}));foot.appendChild(sm);}}

 // Ranked tab: Elo leaderboard of the matchmaking (matchmaking.py) per mode (1v1 / 4v4 / 5v5) and season; only players
 // past their placement matches are listed. Own functions so the other tabs stay as they are.
 const rkd={mode:'5v5',season:'',page:1};let rkdData=null;
 async function loadRanked(){const req=++rkReq;let d;try{d=await api('stats/ranked?'+new URLSearchParams({mode:rkd.mode,season:rkd.season,page:rkd.page}));}catch{d=null;}if(req!==rkReq)return;rkdData=d;drawRanked();}
 const levelChip=lv=>el('span','tkr-lv mono tkr-lv'+lv,String(lv));
 function drawRanked(){if(!rkBox)return;const d=rkdData;
  $$('.tk-tabs [data-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===rk.tab)));
  for(const s of ['.tk-search','.tk-country','.tk-map','.tk-period'])$(s).classList.add('hidden');$('.rk-info').textContent='';
  $('.tk-lead').textContent=d?t('tkrLead',{s:d.season?.name||'',n:d.placement}):t('statsUnavailable');
  const f=$('.filters');let bar=f.querySelector('.tkr-bar');if(!bar){bar=el('div','tkr-bar');f.prepend(bar);}
  const seg=el('div','seg');for(const m of ['1v1','4v4','5v5']){const b=el('button','btn',m);b.type='button';b.setAttribute('aria-pressed',String(m===rkd.mode));b.onclick=()=>{rkd.mode=m;rkd.page=1;loadRanked();};seg.appendChild(b);}
  const sel=el('select','input');sel.setAttribute('aria-label',t('tkrSeason'));for(const s of [...(d?.seasons||[])].reverse())sel.appendChild(Object.assign(el('option','',s.name),{value:String(s.id)}));
  sel.value=String(d?.season?.id||'');sel.onchange=()=>{rkd.season=sel.value;rkd.page=1;loadRanked();};bar.replaceChildren(seg,sel);
  const table=$('.rk-table'),foot=$('.rk-foot'),pod=$('.tk-podium');foot.replaceChildren();pod.replaceChildren();
  if(!d)return table.replaceChildren(emptyEl('statsUnavailable'));
  const head=el('div','rk-row rk-ranked rk-hd');for(const [l,c] of [['#',''],['player',''],['tkrLevel','c'],['tkrElo','r'],['tkrMatches','r'],['tkrWld','r'],['tkrWin','r']]){const b=el('button','label '+c,l==='#'?'#':t(l));b.type='button';b.disabled=true;head.appendChild(b);}
  if(!d.rows.length)return table.replaceChildren(head,emptyEl('tkrNone'));
  table.replaceChildren(head,...d.rows.map(r=>{const row=el('div','rk-row rk-ranked');const n=el('span','pl');const fl=flag(r.country);if(fl)n.appendChild(fl);n.appendChild(playerLink(r.name));
   if(me()?.username===r.name)row.classList.add('me');if(r.position<=3)row.classList.add('top'+r.position);const lc=el('span','c');lc.appendChild(levelChip(r.level));
   row.append(posEl(r.position),n,lc,el('span','mono r',nf(r.elo)),el('span','mono r',nf(r.matches)),el('span','mono r',r.wins+'-'+r.losses+'-'+r.draws),el('span','mono r',r.winRate+'%'));return row;}));
  if(d.pages>1){const pg=el('div','pager');const add=(label,page,cur)=>{const b=el('button','btn btn-page'+(cur?' cur':''),label);b.type='button';b.disabled=page<1||page>d.pages;b.onclick=()=>{rkd.page=page;loadRanked();};pg.appendChild(b);};
   add(t('previous'),d.page-1);add(String(d.page),d.page,true);add(t('next'),d.page+1);foot.appendChild(pg);}}
 // the other tabs remove the ranked filter bar again
 const rkdOff=()=>{rkBox?.querySelector('.tkr-bar')?.remove();};

 // ---------- comments on the jacket ----------
 function commentsPanel(name,panel){const list=el('div','cm-list');const box=panel('cm-panel',i18nEl('h2','','cmTitle'),list);
  const load=()=>api('comments/'+encodeURIComponent(name)).then(d=>{const rows=d.comments.map(c=>{const r=el('div','cm-row');const head=el('div','cm-head');
    const who=el('a','cm-who',c.author);who.href=ctx.hrefPlayer(c.author);const f=c.country&&flag(c.country);if(f)head.appendChild(f);head.append(who,el('span','hint mono',dateTime(c.at)));
    if(me()&&ctx.post){if(c.canDelete){const del=el('button','btn btn-link btn-xs',t('cmDelete'));del.type='button';del.onclick=async()=>{del.disabled=true;await ctx.post('comments/'+encodeURIComponent(name)+'/delete',{id:c.id}).catch(()=>{});load();};head.appendChild(del);}
     if(c.author!==me().username){const rp=el('button','btn btn-link btn-xs',t('cmReport'));rp.type='button';rp.onclick=async()=>{rp.disabled=true;await ctx.post('comments/'+encodeURIComponent(name)+'/report',{id:c.id}).catch(()=>{});rp.textContent=t('cmReported');};head.appendChild(rp);}}
    r.append(head,el('p','cm-text',c.text));return r;});
   list.replaceChildren(...(rows.length?rows:[i18nEl('p','hint','cmEmpty')]));
   const old=box.querySelector('.cm-form');if(old)old.remove();
   if(me()&&ctx.post&&d.canComment){const f=el('form','cm-form');const inp=el('input','input');inp.maxLength=300;inp.placeholder=t('cmPlaceholder');inp.setAttribute('aria-label',t('cmPlaceholder'));
    const go=el('button','btn btn-primary btn-small',t('cmSend'));go.type='submit';const er=el('p','cm-err hint');
    f.onsubmit=async e=>{e.preventDefault();const v=inp.value.trim();if(!v)return;go.disabled=true;try{await ctx.post('comments/'+encodeURIComponent(name),{text:v});inp.value='';load();}catch(x){er.textContent=x.message;}finally{go.disabled=false;}};
    f.append(inp,go,er);box.appendChild(f);}
   else if(!me()&&!box.querySelector('.cm-signin'))box.appendChild(i18nEl('p','hint cm-signin','cmSignIn'));}).catch(()=>list.replaceChildren(i18nEl('p','hint','statsUnavailable')));
  load();return box;}
 // ---------- PAC Anticheat 1.0 ----------
 const pacChip=(st,big)=>el('span','pac-chip pac-'+st+(big?' big':''),t(st==='cheater'?'pacCheater':st==='linked'?'pacLinked':'pacClean'));
 const pacLegend=()=>{const l=el('div','pac-legend');for(const [k,st] of [['pacLegClean','clean'],['pacLegCheater','cheater'],['pacLegLinked','linked']]){const r=el('span','pac-leg');r.append(pacChip(st),el('span','hint',t(k)));l.appendChild(r);}return l;};
 const banRow=b=>{const r=el('div','pac-ban'+(b.active?' on':''));const head=el('div','pac-ban-h');
  head.append(el('span','tag '+(b.type==='anticheat'?'pac-t-ac':'pac-t-ban'),t(b.type==='anticheat'?'pacTypeAnticheat':'pacTypeBan')),el('span','mono hint',dateStr(b.at)),
   el('span','pac-ban-st'+(b.active?' on':''),b.active?(b.until?t('pacUntilD',{d:dateStr(b.until)}):t('pacPermanent')):b.lifted?t('pacLifted'):t('pacEnded')));
  r.append(head,el('div','pac-ban-r',String(b.reason||'').replace(/^PAC (Anticheat|Ban): /,'')),el('div','hint',t('pacFrom',{who:b.by||'Staff'})));return r;};
 function pacPanel(name,panel){const body=el('div','pac-body');body.appendChild(el('p','hint','...'));const box=panel('pac-panel',i18nEl('h2','','pacPanel'),body);
  api('pac/player/'+encodeURIComponent(name)).then(d=>{const top=el('div','pac-top');top.append(pacChip(d.status,true));const g=el('div','pac-guid');
   // short GUID only (owner, 6 Nov 2026); the full one stays in the PAC tab search
   g.append(el('span','label',t('pacGuid8')),el('span','mono',String(d.guid8||'-').slice(0,8)));top.appendChild(g);
   const list=el('div','pac-bans');list.appendChild(i18nEl('h3','pac-h','pacBans'));if(!d.bans.length)list.appendChild(i18nEl('p','hint','pacNoBans'));else for(const b of d.bans)list.appendChild(banRow(b));
   body.replaceChildren(top,list);}).catch(()=>body.replaceChildren(i18nEl('p','hint','statsUnavailable')));return box;}
 const pac={q:''};let pacData=null;
 async function loadPac(){const req=++rkReq;let d=null;if(pac.q.length>=2){try{d=await api('pac/search?'+new URLSearchParams({q:pac.q}));}catch{d={results:[],error:true};}}if(req!==rkReq)return;pacData=d;drawPac();}
 const pacOff=()=>{const b=rkBox&&rkBox.querySelector('.pac-bar');if(b)b.parentNode.removeChild(b);};
 function drawPac(){if(!rkBox)return;$$('.tk-tabs [data-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===rk.tab)));
  for(const s of ['.tk-search','.tk-country','.tk-map','.tk-period'])$(s).classList.add('hidden');$('.rk-info').textContent='';$('.tk-lead').textContent=t('pacLead');
  const f=$('.filters');let bar=f.querySelector('.pac-bar');
  if(!bar){bar=el('div','pac-bar');const q=guardSearch(el('input','input pac-q'));q.type='search';q.placeholder=t('pacSearchPh');q.setAttribute('aria-label',t('pacSearchPh'));q.value=pac.q;let tm=0;
   q.oninput=()=>{clearTimeout(tm);tm=setTimeout(()=>{pac.q=q.value.trim();loadPac();},300);};bar.append(q,pacLegend());f.prepend(bar);}   // no auto focus (owner, 8 Nov 2026)
  const table=$('.rk-table'),foot=$('.rk-foot'),pod=$('.tk-podium');foot.replaceChildren();pod.replaceChildren();
  if(!pacData){table.replaceChildren(el('p','hint pac-intro',t('pacTypeMore')));return;}
  if(!pacData.results.length){table.replaceChildren(emptyEl(pacData.error?'statsUnavailable':'pacNoMatch'));return;}
  const head=el('div','rk-row rk-pac rk-hd');for(const l of ['player','pacGuid8','pacStatus','pacBans']){const b=el('button','label',t(l));b.type='button';b.disabled=true;head.appendChild(b);}
  table.replaceChildren(head,...pacData.results.map(r=>{const row=el('div','rk-row rk-pac');const n=el('span','pl');n.appendChild(playerLink(r.name));const st=el('span','');st.appendChild(pacChip(r.status));
   const bn=el('span','');if(r.banned)bn.appendChild(el('span','tag '+(r.banType==='anticheat'?'pac-t-ac':'pac-t-ban'),t('pacBannedNow')));row.append(n,el('span','mono',r.guid8),st,bn);return row;}));}
 // setTab: open the Tracker on a tab (e.g. clans.mjs "See all clans"); the caller then shows the Tracker page.
 const setTab=tab=>{rk.tab=tab;rk.page=1;rk.sort=null;};
 // setMap: the player ranking for one map (the map name in a jacket links here: ctx.hrefMap)
 const setMap=map=>{rk.tab='players';rk.map=String(map||'');rk.page=1;rk.sort=null;};
 // Match page (owner, 7 Nov 2026): one finished round from /api/stats/match/<id>: server, map, when, how many were on the
 // server, then everyone who was there (flag, name, rank) with the tracked players' score, kills, deaths, K/D and time;
 // public rounds by team, deathmatch by place. Players who joined mid-round are listed without numbers.
 async function renderMatch(box,mid){const req=++jacketReq;jacketLast=null;
  let m;try{m=await api('stats/match/'+encodeURIComponent(mid));}catch(err){if(req!==jacketReq)return;box.replaceChildren(i18nEl('p','eyebrow','jkMatch'),panel('','',emptyEl(err.status===404?'jkNoSuchMatch':'statsUnavailable')));return;}
  if(req!==jacketReq)return;const ffa=m.mode==='ffa',rows=m.players||[];
  const hero=el('div','jk-hero');
  {const bk=el('button','jk-back');bk.type='button';bk.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
   bk.appendChild(el('span','',t('back')));bk.onclick=()=>{if(ctx.back)ctx.back();else if(history.length>1)history.back();else location.href=ctx.hrefTracker?.()||'/tracker';};hero.appendChild(bk);}
  const head=el('section','jk-idcard jk-mhead');const th=ctx.mapThumbEl(m.map);th.classList.add('jk-mthumb');
  const who=el('div','jk-mwho');who.append(i18nEl('p','eyebrow','jkMatch'),el('h1','jacket-name',m.map));
  const meta=el('div','jacket-meta');meta.append(el('span','jk-msrv',m.server),el('span','',dateTime(m.at)),el('span','jk-type '+(ffa?'dm':'pub'),t(ffa?'jkTabDM':'jkPublicShort')),el('span','',t('jkMatchPlayersN',{n:m.n||rows.length})));
  const secs=Math.max(0,...rows.map(r=>r.seconds||0));if(secs)meta.appendChild(el('span','mono',hm(secs)));
  who.appendChild(meta);head.append(th,who);
  const table=list=>{const tb=el('table','jk-tbl jk-mtbl');const hr=el('tr');
   for(const [k,c] of (ffa?[['jkPlace',''],['player',''],['score','r'],['kills','r'],['deaths','r'],['kdLabel','r'],['time','r']]:[['player',''],['score','r'],['kills','r'],['deaths','r'],['kdLabel','r'],['time','r']]))hr.appendChild(i18nEl('th','label '+c,k));tb.appendChild(hr);
   for(const r of list){const tr=el('tr',r.win?'win':'');const tracked=r.kills!=null;
    if(ffa){const pc=el('td');if(r.place){const b=el('span','jk-place p'+Math.min(4,r.place),'#'+r.place);pc.appendChild(b);}else pc.appendChild(el('span','jk-mapn','-'));tr.appendChild(pc);}
    const nc=el('td');const cell=el('div','jk-mplayer');{const f=flag(r.country);if(f)cell.appendChild(f);else cell.appendChild(el('span','flag-gap'));}
    if(r.account){cell.appendChild(playerLink(r.name));if(r.rank)cell.appendChild(insignia(r.rank,20));}else{cell.append(el('span','jk-mguest',r.name),el('span','jk-mapn',t('jkGuest')));}
    if(!tracked&&r.account)cell.appendChild(el('span','jk-mapn jk-mnt',t('jkNotTracked')));nc.appendChild(cell);
    const kd=tracked?(r.kd!=null?r.kd:(r.deaths?r.kills/r.deaths:r.kills)):null;
    tr.append(nc,el('td','r mono',tracked?fmtN(r.score):'-'),el('td','r mono',tracked?fmtN(r.kills):'-'),el('td','r mono',tracked?fmtN(r.deaths):'-'),(()=>{const c=el('td','r');c.appendChild(tracked?kdEl(kd):el('span','jk-mapn','-'));return c;})(),el('td','r mono',tracked?hm(r.seconds):'-'));
    tb.appendChild(tr);}
   return tb;};
  const cards=[];const mcard=(title,n,body)=>{const c=el('section','jk-card');const hd=el('div','jk-chead');hd.append(el('h2','',title),n==null?el('span'):el('span','label',String(n)));c.append(hd,body);return c;};
  if(ffa)cards.push(mcard(t('jkMatchRoster'),rows.length,table(rows)));
  else{const teams=[[0,rows.filter(r=>r.team===0)],[1,rows.filter(r=>r.team===1)],[null,rows.filter(r=>r.team!==0&&r.team!==1)]].filter(([,l])=>l.length);
   if(!teams.length)cards.push(mcard(t('jkMatchRoster'),null,emptyEl('jkMatchOlder')));
   for(const [ti,list] of teams)cards.push(mcard(ti==null?t('jkNoTeam'):t('jkTeamN',{n:ti+1}),list.length,table(list)));}
  box.replaceChildren(hero,head,...cards);return m;}
 return {renderJacket,renderMatch,renderTracker,setTab,setMap,redraw:()=>{if(rkData)drawTracker();},honorBadge,trophy,flag};}
