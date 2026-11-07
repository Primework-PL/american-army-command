"""The AAO285.gg Discord server layout (docs/DISCORD.md): roles, categories, channels, the rules and welcome texts.

Pure data, shared by discord_setup.py (builds the server through the Discord REST API) and the tests. Modelled on what
the America's Army community uses on aao25.com (news, support, honor claims, clans / matches, anti-cheat, maps, lounge),
laid out for Discord: a read-only Headquarters, a live board the backend keeps current, forums for anything that needs
a thread (support, bugs, ideas, clans, honor claims, ban appeals), one channel per site language, and a private staff
area that also receives the backend's alerts. Keys (`key`) are stable names the backend uses (discord_notify.py);
the display names can change freely.
"""
# Discord permission bits (https://discord.com/developers/docs/topics/permissions)
P=dict(CREATE_INSTANT_INVITE=1<<0,KICK_MEMBERS=1<<1,BAN_MEMBERS=1<<2,ADMINISTRATOR=1<<3,MANAGE_CHANNELS=1<<4,MANAGE_GUILD=1<<5,
       ADD_REACTIONS=1<<6,VIEW_AUDIT_LOG=1<<7,PRIORITY_SPEAKER=1<<8,STREAM=1<<9,VIEW_CHANNEL=1<<10,SEND_MESSAGES=1<<11,SEND_TTS=1<<12,
       MANAGE_MESSAGES=1<<13,EMBED_LINKS=1<<14,ATTACH_FILES=1<<15,READ_MESSAGE_HISTORY=1<<16,MENTION_EVERYONE=1<<17,USE_EXTERNAL_EMOJIS=1<<18,
       CONNECT=1<<20,SPEAK=1<<21,MUTE_MEMBERS=1<<22,DEAFEN_MEMBERS=1<<23,MOVE_MEMBERS=1<<24,USE_VAD=1<<25,CHANGE_NICKNAME=1<<26,
       MANAGE_NICKNAMES=1<<27,MANAGE_ROLES=1<<28,MANAGE_WEBHOOKS=1<<29,MANAGE_EMOJIS=1<<30,USE_APPLICATION_COMMANDS=1<<31,
       MANAGE_EVENTS=1<<33,MANAGE_THREADS=1<<34,CREATE_PUBLIC_THREADS=1<<35,CREATE_PRIVATE_THREADS=1<<36,USE_EXTERNAL_STICKERS=1<<37,
       SEND_MESSAGES_IN_THREADS=1<<38,MODERATE_MEMBERS=1<<40)
def bits(*names):
    v=0
    for n in names:v|=P[n]
    return v

# Channel types
TEXT,VOICE,CATEGORY,ANNOUNCEMENT,FORUM=0,2,4,5,15

MODERATE=bits('KICK_MEMBERS','BAN_MEMBERS','MODERATE_MEMBERS','MANAGE_MESSAGES','MANAGE_THREADS','MANAGE_NICKNAMES','VIEW_AUDIT_LOG',
              'MUTE_MEMBERS','DEAFEN_MEMBERS','MOVE_MEMBERS','MANAGE_EVENTS','MENTION_EVERYONE')
# Roles, top first (Discord keeps the order by position). color: 0xRRGGBB, hoist: shown as its own group in the member list.
ROLES=[
 {'key':'command','name':'⭐ Command','aliases':['Command'],'color':0xB22222,'hoist':True,'permissions':bits('ADMINISTRATOR'),'mentionable':True,
  'about':'The owner and the admins (play roles owner, head_admin, game_admin).'},
 {'key':'staff','name':'🛡️ Staff','aliases':['Staff'],'color':0x1F8B4C,'hoist':True,'permissions':MODERATE,'mentionable':True,
  'about':'Moderators (play roles moderator, chat_mod). Can kick, ban, time out, clean messages and threads.'},
 {'key':'developer','name':'🔧 Developer','aliases':['Developer'],'color':0x3498DB,'hoist':True,'permissions':0,'mentionable':True,'about':'People who build AAO285.gg (given by hand).'},
 {'key':'host','name':'🖥️ Server Host','aliases':['Server Host'],'color':0x9B59B6,'hoist':False,'permissions':0,'mentionable':True,'about':'Admins of authorized third-party game servers (given by hand).'},
 {'key':'vip','name':'💎 VIP','aliases':['VIP'],'color':0xC9A227,'hoist':True,'permissions':0,'mentionable':False,'about':'VIP accounts of play.aao285.gg (automatic for linked accounts).'},
 {'key':'general','name':'🌟 General','color':0xFFD700,'hoist':False,'permissions':0,'mentionable':False,'about':'Honor 110 (automatic).'},
 {'key':'officer','name':'🎖️ Officer','color':0xE5B80B,'hoist':False,'permissions':0,'mentionable':False,'about':'Lieutenant, Captain, Major: honor 100 to 109 (automatic).'},
 {'key':'nco','name':'🪖 NCO','color':0x8FA86B,'hoist':False,'permissions':0,'mentionable':False,'about':'Sergeant to Sergeant Major: honor 50 to 99 (automatic).'},
 {'key':'enlisted','name':'🎽 Enlisted','color':0x6B7F52,'hoist':False,'permissions':0,'mentionable':False,'about':'Private to Corporal: honor 20 to 49 (automatic).'},
 {'key':'veteran','name':'🏅 Veteran','aliases':['Veteran'],'color':0x8B6914,'hoist':False,'permissions':0,'mentionable':False,'about':'Claimed an original AATracker account, honor from the 2.8.5 days (automatic).'},
 {'key':'clan_leader','name':'🏳️ Clan Leader','aliases':['Clan Leader'],'color':0xE67E22,'hoist':False,'permissions':0,'mentionable':True,'about':'Leads a clan registered on play.aao285.gg (automatic).'},
 {'key':'soldier','name':'🥾 Soldier','aliases':['Soldier'],'color':0x4B5320,'hoist':False,'permissions':0,'mentionable':False,'about':'Linked a play.aao285.gg account or read the rules (onboarding). Everyone else is a recruit (@everyone).'},
 {'key':'bot','name':'🤖 Bot','aliases':['Bot'],'color':0x5865F2,'hoist':False,'permissions':bits('MANAGE_WEBHOOKS','MANAGE_CHANNELS','MANAGE_ROLES','SEND_MESSAGES','EMBED_LINKS','ATTACH_FILES','READ_MESSAGE_HISTORY','VIEW_CHANNEL','CREATE_INSTANT_INVITE','MANAGE_MESSAGES','MENTION_EVERYONE'),
  'mentionable':False,'about':'The AAO285 bot (the launcher backend posts, Claude Code answers in #claude).'},
]
# Roles the backend gives and takes automatically for linked accounts (discord_roles.py); the others are given by hand.
AUTO_ROLES=('command','staff','vip','general','officer','nco','enlisted','veteran','clan_leader','soldier')
# Honor level -> rank tier role (aac_stats.RANKS): Recruit (10-19) has no tier role, only Soldier.
RANK_TIERS=[(110,'general'),(100,'officer'),(50,'nco'),(20,'enlisted')]

# Permission presets for channels. 'readonly': everyone reads and reacts, only staff and the bot write.
# 'staff': hidden from everyone except Command, Staff, Developer and the bot. 'open': Discord defaults.
PRESETS={
 'open':{},
 'readonly':{'everyone':{'deny':bits('SEND_MESSAGES','CREATE_PUBLIC_THREADS','CREATE_PRIVATE_THREADS','SEND_MESSAGES_IN_THREADS')},
             'staff':{'allow':bits('SEND_MESSAGES','SEND_MESSAGES_IN_THREADS','CREATE_PUBLIC_THREADS')},
             'command':{'allow':bits('SEND_MESSAGES','SEND_MESSAGES_IN_THREADS','CREATE_PUBLIC_THREADS')},
             'bot':{'allow':bits('SEND_MESSAGES','SEND_MESSAGES_IN_THREADS','CREATE_PUBLIC_THREADS')}},
 'staff':{'everyone':{'deny':bits('VIEW_CHANNEL')},'staff':{'allow':bits('VIEW_CHANNEL')},'command':{'allow':bits('VIEW_CHANNEL')},
          'developer':{'allow':bits('VIEW_CHANNEL')},'bot':{'allow':bits('VIEW_CHANNEL')}},
 'hosts':{'everyone':{'deny':bits('VIEW_CHANNEL')},'host':{'allow':bits('VIEW_CHANNEL')},'staff':{'allow':bits('VIEW_CHANNEL')},
          'command':{'allow':bits('VIEW_CHANNEL')},'developer':{'allow':bits('VIEW_CHANNEL')},'bot':{'allow':bits('VIEW_CHANNEL')}},
}

# Categories and their channels. Forums carry 'tags' (post tags). 'webhook': the backend posts there (discord_notify.py key).
# 'slowmode': seconds between messages of one member. 'nsfw' never. Topics are what the member sees under the channel name.
LAYOUT=[
 {'name':'🏛️ HEADQUARTERS','preset':'readonly','channels':[
  {'key':'rules','name':'📜│rules','type':TEXT,'topic':'Rules of engagement for AAO285.gg: the game, the servers and this Discord. Read them once. Hooah.'},
  {'key':'welcome','name':'👋│welcome','type':TEXT,'topic':'Start here: how to play America\'s Army 2.8.5 in the browser, on PC, Mac, Linux or your phone. play.aao285.gg','invite':True},
  {'key':'announcements','name':'📢│announcements','type':ANNOUNCEMENT,'topic':'News from Command. Follow this channel to get it in your own server.','webhook':'announcements'},
  {'key':'patch_notes','name':'🧾│patch-notes','type':ANNOUNCEMENT,'topic':'What changed in the launcher, the servers and the site. Newest on top.','webhook':'patch_notes'},
  {'key':'downloads','name':'⬇️│downloads','type':TEXT,'topic':'Official downloads only: launcher for Windows, macOS, Linux, the Classic XP launcher and the Android app. aao285.gg/download'},
  {'key':'roles','name':'🎖️│roles','type':TEXT,'topic':'Pick your language and platform roles here.'},
 ]},
 {'name':'📡 LIVE','preset':'readonly','channels':[
  {'key':'status','name':'🟢│server-status','type':TEXT,'topic':'Every official and authorized server right now: map, players, who is on. Updated every minute by the AAO285 bot.','webhook':'status'},
  {'key':'ranked','name':'🏆│ranked-results','type':TEXT,'topic':'Finished ranked matches (1v1, 4v4, 5v5): score, players, Elo. Posted by the AAO285 bot.','webhook':'ranked'},
  {'key':'anticheat','name':'🛡️│anti-cheat','type':TEXT,'topic':'PAC Anticheat verdicts: permanent bans for cheating, posted by the bot. Appeals: the ban-appeals forum.','webhook':'anticheat'},
  {'key':'events','name':'📅│events','type':TEXT,'topic':'Tournaments, scrim nights, map nights. Staff post, everyone can react.'},
 ]},
 {'name':'🎖️ BARRACKS','preset':'open','channels':[
  {'key':'general','name':'💬│general','type':TEXT,'topic':'Anything America\'s Army. English here; your language has its own channel below.','slowmode':3},
  {'key':'lfg','name':'🎮│looking-for-game','type':TEXT,'topic':'"Anyone up for Bridge?" Say which server and when. The bot shows who is online in #server-status.'},
  {'key':'introductions','name':'🪖│introductions','type':TEXT,'topic':'New here? Say hi: where you played 2.8.5 before, your old clan, your favourite map.'},
  {'key':'clans','name':'🏳️│clans','type':FORUM,'topic':'Clan information and recruitment. One post per clan: tag, name, country, Discord, how to join.','webhook':'clans',
   'tags':['Recruiting','Looking for a clan','Clan info','Clan war']},
  {'key':'scrims','name':'⚔️│matches-and-scrims','type':FORUM,'topic':'Arrange matches and scrims: clan vs clan, pickup games, mixes.','tags':['Scrim','Clan war','Pickup','Result']},
  {'key':'media','name':'📸│media','type':TEXT,'topic':'Screenshots, clips, old photos from the 2.8.5 days. Keep it America\'s Army.'},
  {'key':'mess_hall','name':'☕│mess-hall','type':TEXT,'topic':'Off-topic. Coffee, hardware, other games. Rules still apply.','slowmode':3},
 ]},
 {'name':'🛠️ SUPPORT','preset':'open','channels':[
  {'key':'support','name':'🆘│support','type':FORUM,'topic':'Launcher, game, account or connection trouble: one post per problem, with your platform and what you saw.',
   'tags':['Windows','macOS','Linux','Phone','Classic XP','Account','Connection','Solved']},
  {'key':'bugs','name':'🐛│bug-reports','type':FORUM,'topic':'Something broken? Post it here or use "Report a bug" in the launcher (staff see both).','webhook':'bugs',
   'tags':['Crash','Graphics','Sound','Controls','Network','Website','Account','Confirmed','Fixed']},
  {'key':'ideas','name':'💡│ideas','type':FORUM,'topic':'Suggestions for the game, the launcher, the servers and the site. One idea per post, vote with reactions.','tags':['Game','Launcher','Servers','Website','Planned','Done']},
  {'key':'honor_claims','name':'🎖️│honor-claims','type':FORUM,'topic':'Played 2.8.5 back in the day? Claim your imported AATracker account and its honor. Staff verify who you are.','tags':['New claim','Verified','Rejected']},
  {'key':'hosting','name':'🖥️│server-hosting','type':TEXT,'topic':'For people running their own 2.8.5 server with us: docs/SERVER-HOSTING.md, keys, server classes.','preset':'hosts'},
 ]},
 {'name':'🗺️ PROJECT','preset':'open','channels':[
  {'key':'dev_log','name':'🧪│dev-log','type':TEXT,'topic':'What the developers are working on, in their own words. Questions welcome in threads.','webhook':'dev_log'},
  {'key':'maps','name':'🗺️│maps-and-mods','type':TEXT,'topic':'Community maps (the 11 that run in free roam), map ideas, the original 2.8.5 map rotation.'},
  {'key':'appeals','name':'🤝│ban-appeals','type':FORUM,'topic':'Banned and think it was wrong? One post: your player name, the server, when. Staff answer in the thread.','tags':['Open','Reviewing','Lifted','Upheld']},
 ]},
 {'name':'🌍 INTERNATIONAL','preset':'open','channels':[
  {'key':'lang_pl','name':'🇵🇱│polska','type':TEXT,'topic':'Kanał po polsku. Zasady te same co wszędzie. Hooah.'},
  {'key':'lang_de','name':'🇩🇪│deutsch','type':TEXT,'topic':'Kanal auf Deutsch. Gleiche Regeln wie überall.'},
  {'key':'lang_nl','name':'🇳🇱│nederlands','type':TEXT,'topic':'Nederlandstalig kanaal. Dezelfde regels als overal.'},
  {'key':'lang_cs','name':'🇨🇿│cesky','type':TEXT,'topic':'Český kanál. Stejná pravidla jako všude.'},
  {'key':'lang_hr','name':'🇭🇷│hrvatski','type':TEXT,'topic':'Kanal na hrvatskom. Ista pravila kao i svugdje.'},
  {'key':'lang_es','name':'🇪🇸│espanol','type':TEXT,'topic':'Canal en español. Las mismas reglas que en todas partes.'},
  {'key':'lang_fr','name':'🇫🇷│francais','type':TEXT,'topic':'Salon en français. Mêmes règles que partout.'},
 ]},
 {'name':'🔊 VOICE','preset':'open','channels':[
  {'key':'voice_lobby','name':'Lobby','type':VOICE},
  {'key':'voice_alpha','name':'Squad Alpha','type':VOICE},
  {'key':'voice_bravo','name':'Squad Bravo','type':VOICE},
  {'key':'voice_charlie','name':'Squad Charlie','type':VOICE},
  {'key':'voice_match1','name':'Match Room 1','type':VOICE},
  {'key':'voice_match2','name':'Match Room 2','type':VOICE},
  {'key':'voice_afk','name':'AFK','type':VOICE,'afk':True},
 ]},
 {'name':'🔒 STAFF','preset':'staff','channels':[
  {'key':'staff_chat','name':'💬│staff-chat','type':TEXT,'topic':'Staff only.'},
  {'key':'staff_alerts','name':'🚨│staff-alerts','type':TEXT,'topic':'The backend posts here: new bug reports, player reports, accounts waiting for review, PAC bans, maintenance.','webhook':'staff'},
  {'key':'staff_updates','name':'📰│staff-updates','type':TEXT,'topic':'Discord\'s own notices for moderators (community updates channel).'},
  {'key':'claude','name':'🤖│claude','type':TEXT,'topic':'Claude Code (the project assistant) listens here. Ask about the servers, the code, the plan.'},
 ]},
]

def channels():
    """Every channel of the layout with its category name: [(category, channel)]."""
    return [(c['name'],ch) for c in LAYOUT for ch in c['channels']]
def webhooks():
    """Webhook keys the backend posts with: {key: channel key}."""
    return {ch['webhook']:ch['key'] for _,ch in channels() if ch.get('webhook')}

RULES='''# 📜 Rules of engagement — AAO285.gg
America's Army 2.8.5 is a team game about honor. The same spirit holds here.

**1. Respect.** No insults, no hate, no harassment, no politics. Trash talk stays friendly.
**2. One language per channel.** English in the main channels; your language has its own channel under INTERNATIONAL.
**3. No cheats, no cheat talk.** PAC Anticheat bans are permanent. Sharing cheats, "configs" that change the game, or asking for them = ban here and in the game. Appeals: **ban-appeals** forum, one post, no drama.
**4. Right place.** Trouble → **support** forum. Broken thing → **bug-reports**. Idea → **ideas**. Looking for players → **looking-for-game**.
**5. Official downloads only.** Only links from **downloads** and aao285.gg. Never run files from private messages.
**6. Staff decisions are final.** Disagree in private, politely. Impersonating staff = ban.
**7. Discord's Terms of Service and Community Guidelines apply.** 13+ only.

Report a player with "Report" in the launcher or @Staff here. Staff see the player's chat, you need not copy it.
React with ✅ when you have read this. Hooah.'''

WELCOME='''# 👋 Welcome to AAO285.gg
The original **America's Army 2.8.5** (2005-2009 era, "Bridge", "Pipeline", "SF Hospital") playable again — in the browser, on Windows, macOS, Linux and on your phone, all on the same servers.

**Play now:** https://play.aao285.gg — sign in or make an account, press Join.
**Downloads:** <#{downloads}> (launcher for your system, the Classic launcher for Windows XP, Android).
**Who is online:** <#{status}> — the board updates every minute. Tracker and ranks: https://aao285.gg/tracker
**Need help:** <#{support}> forum. **Found a bug:** <#{bugs}> or "Report a bug" in the launcher.
**Played 2.8.5 before?** Your old AATracker honor may be waiting: <#{honor_claims}>.
**Clans:** register yours on play.aao285.gg, then post in <#{clans}>.

Read <#{rules}> once, pick your language in <#{roles}>, say hi in <#{introductions}>. Hooah.'''

# Posts the setup pins when a channel is empty: {channel key: text}; <#{key}> is replaced by the channel mention.
PINNED={'rules':RULES,'welcome':WELCOME}
