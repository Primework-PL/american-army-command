// AAO285 Discord bot (gateway side; docs/DISCORD.md §5). The launcher backend posts through webhooks; this process does
// what needs a live connection: it welcomes every new member in #welcome (short, varied, America's Army style), tells
// the backend to give the member his roles at once when his play account is already linked, and runs the ban-appeal
// form: /appeal (or the button pinned in #ban-appeals) opens a Discord modal, the answers become a thread in the
// (honor claims, 14 Nov 2026: /honorclaim or the button pinned in #honor-claims opens a form; the backend files the claim in
// the same queue as the launcher's and opens its post in #honor-claims, where the player adds the screenshot)
// staff 🎫 tickets forum (tag Appeal) and the player gets a DM; staff answer with /reply inside that thread (DM to the
// player) and close it with /close. /link explains how to link the play account. Standard discord.js v14.
// Config: DISCORD_BOT_TOKEN and AAC_DISCORD_GUILD (/etc/aac/discord.env), AAC_DISCORD_JSON (outputs/discord.json for the
// channel ids), AAC_BACKEND (http://127.0.0.1:8767), AAC_TRACKER_KEY (/etc/aac/tracker.env) for /api/discord/joined.
import fs from 'node:fs';
import {Client, GatewayIntentBits, Partials, REST, Routes, SlashCommandBuilder, ModalBuilder, TextInputBuilder, TextInputStyle,
  ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, ChannelType, PermissionFlagsBits} from 'discord.js';

const TOKEN=process.env.DISCORD_BOT_TOKEN, GUILD=process.env.AAC_DISCORD_GUILD||'1566948590142881822';
const CFG_PATH=process.env.AAC_DISCORD_JSON||'/opt/aac/repo/outputs/discord.json';
const BACKEND=process.env.AAC_BACKEND||'http://127.0.0.1:8767';
const TRACKER_KEY=process.env.AAC_TRACKER_KEY||'';
if(!TOKEN){console.error('DISCORD_BOT_TOKEN missing');process.exit(1);}
const log=(...a)=>console.log(new Date().toISOString().slice(11,19),...a);
const cfg=()=>{try{return JSON.parse(fs.readFileSync(CFG_PATH,'utf8'));}catch(e){log('config unreadable',e.message);return {};}};
const chan=key=>(cfg().channels||{})[key];
const roleId=key=>(cfg().roles||{})[key];

// Short greetings, America's Army flavour; {u} = the member mention. One is picked at random, never the last one again.
const GREETINGS=[
 'Welcome aboard, {u}. Report to #welcome for your orders. Hooah!',
 'Attention on deck: {u} just joined the unit.',
 '{u} has enlisted. Basic training starts at https://play.aao285.gg',
 'Fresh boots in the barracks: {u}. Read #rules, then see you on the server.',
 'Roger that, {u} is in. Link your AAO285 account in Edit profile to get your rank here.',
 'New soldier on the roster: {u}. Grab a rifle, stay honourable.',
 'Hooah, {u}! The 2.8.5 servers are live, the Bridge is waiting.',
 '{u} reporting for duty. Welcome to AAO285.gg.',
 'Incoming: {u}. Welcome, and mind the ROE.',
 'Welcome, {u}. Squad up in #looking-for-game when you are ready.',
 '{u} joined the ranks. Play free at https://play.aao285.gg, from the browser or the launcher.',
 'Eyes on {u}: a new soldier in the field. Welcome!',
];
let lastGreeting=-1;
const greeting=u=>{let i;do i=Math.floor(Math.random()*GREETINGS.length);while(i===lastGreeting&&GREETINGS.length>1);lastGreeting=i;return GREETINGS[i].replace('{u}',u);};

const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMembers],partials:[Partials.Channel]});

// ---- slash commands (guild-scoped: live at once) ----
const commands=[
 new SlashCommandBuilder().setName('appeal').setDescription('Appeal a ban (opens a short form; the staff answer by DM)'),
 new SlashCommandBuilder().setName('honorclaim').setDescription('Your AATracker stats did not sync? Claim them (short form, then post a screenshot)'),
 new SlashCommandBuilder().setName('link').setDescription('How to link your play.aao285.gg account and get your rank roles'),
 new SlashCommandBuilder().setName('reply').setDescription('Staff: answer the player of this ticket by DM').addStringOption(o=>o.setName('text').setDescription('The answer').setRequired(true).setMaxLength(1500)).setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),
 new SlashCommandBuilder().setName('close').setDescription('Staff: close this ticket').addStringOption(o=>o.setName('outcome').setDescription('Outcome').setRequired(true).addChoices({name:'Ban lifted',value:'lifted'},{name:'Ban upheld',value:'upheld'},{name:'Done',value:'done'})).setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),
].map(c=>c.toJSON());

async function registerCommands(){
 const rest=new REST({version:'10'}).setToken(TOKEN);
 await rest.put(Routes.applicationGuildCommands(client.user.id,GUILD),{body:commands});log('commands registered',commands.map(c=>c.name).join(', '));
}

// ---- the appeal form ----
const appealModal=()=>new ModalBuilder().setCustomId('appeal:form').setTitle('Ban appeal · AAO285').addComponents(
 new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('player').setLabel('Your player name on play.aao285.gg').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(40)),
 new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('where').setLabel('Which server, and when (date, time)').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(120)),
 new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('what').setLabel('What the ban says (reason / code)').setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(120)),
 new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('why').setLabel('Why you think it was wrong').setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(1500)),
);

// ---- the honor claim form (honor_claims.py on the backend) ----
const claimModal=()=>new ModalBuilder().setCustomId('claim:form').setTitle('Honor claim · AAO285').addComponents(
 new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('player').setLabel('Your player name on play.aao285.gg').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(19)),
 new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('aat').setLabel('Your AATracker nickname (or profile link)').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(120)),
 new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('note').setLabel('Anything that helps (old nicknames, clans)').setStyle(TextInputStyle.Paragraph).setRequired(false).setMaxLength(1000)),
);
async function sendClaim(inter){
 const f=k=>inter.fields.getTextInputValue(k)||'';
 if(!TRACKER_KEY)return inter.reply({content:'The claim desk is not set up yet. Use the launcher: avatar → Honor claim.',ephemeral:true});
 await inter.deferReply({ephemeral:true});
 let r,j={};
 try{r=await fetch(BACKEND+'/api/discord/honor-claim',{method:'POST',headers:{'Content-Type':'application/json','X-Tracker-Key':TRACKER_KEY},
   body:JSON.stringify({discordId:inter.user.id,discordName:inter.user.username,player:f('player').trim(),aatName:f('aat').trim(),note:f('note')})});j=await r.json().catch(()=>({}));}
 catch(e){log('claim: backend',e.message);return inter.editReply('The claim desk is not reachable right now; try again in a few minutes.');}
 if(!r.ok)return inter.editReply(`❌ ${j.error||'The claim was not accepted.'}`);
 log('honor claim',inter.user.username,j.player,'->',j.aatName,'#'+j.id);
 inter.user.send(`✅ AAO285: your honor claim **#${j.id}** (${j.player} → AATracker ${j.aatName}) was received. Post your screenshot in its thread in #honor-claims; you will get the answer in this chat.`).catch(()=>{});
 await inter.editReply(`✅ Claim **#${j.id}** received: **${j.player}** → AATracker **${j.aatName}**.\nA post opens in <#${chan('honor_claims')}> in a moment: **post your screenshot from the game there** (it should show you playing under that nickname). The staff answer in that post; you also see the status in the launcher (avatar → Honor claim).`);
}

async function ticketsForum(){const id=chan('tickets');if(!id)return null;const ch=await client.channels.fetch(id).catch(()=>null);return ch&&ch.type===ChannelType.GuildForum?ch:null;}
const tagId=(forum,name)=>(forum.availableTags.find(t=>t.name===name)||{}).id;

async function openAppeal(inter){
 const forum=await ticketsForum();
 if(!forum)return inter.reply({content:'The appeal desk is not set up yet. Write to admin@aao285.gg.',ephemeral:true});
 const f=k=>inter.fields.getTextInputValue(k)||'';
 const embed=new EmbedBuilder().setColor(0xE67E22).setTitle(`🤝 Appeal: ${f('player').slice(0,40)}`)
  .setDescription(f('why').slice(0,1500))
  .addFields({name:'Server / when',value:f('where').slice(0,120)||'-',inline:true},{name:'Ban says',value:f('what').slice(0,120)||'-',inline:true},{name:'Discord',value:`${inter.user} (${inter.user.id})`,inline:false})
  .setFooter({text:'Reply to the player with /reply inside this thread · close with /close'}).setTimestamp();
 const tags=[tagId(forum,'Appeal'),tagId(forum,'Open')].filter(Boolean);
 const thread=await forum.threads.create({name:`Appeal: ${f('player').slice(0,40)} (${inter.user.username})`.slice(0,95),message:{embeds:[embed]},appliedTags:tags,reason:'ban appeal form'});
 appeals.set(thread.id,inter.user.id);saveAppeals();
 await inter.reply({content:`Your appeal is in (ticket **${thread.name}**). A staff member who did not give the ban will look at it and answer you here by DM. One appeal per ban, please.`,ephemeral:true});
 inter.user.send(`✅ AAO285: your ban appeal for **${f('player')}** was received. You will get the answer in this chat.`).catch(()=>{});
 log('appeal',inter.user.username,thread.id);
}

// appellant per ticket thread, kept on disk so /reply works after a restart
const APPEALS_PATH=process.env.AAC_APPEALS_JSON||'/opt/aac/repo/outputs/discord-appeals.json';
const appeals=new Map(Object.entries((()=>{try{return JSON.parse(fs.readFileSync(APPEALS_PATH,'utf8'));}catch{return {};}})()));
const saveAppeals=()=>{try{fs.writeFileSync(APPEALS_PATH,JSON.stringify(Object.fromEntries(appeals)),{mode:0o600});}catch(e){log('appeals save',e.message);}};

async function staffReply(inter){
 const uid=appeals.get(inter.channelId);
 if(!uid)return inter.reply({content:'Use /reply inside an appeal ticket thread.',ephemeral:true});
 const text=inter.options.getString('text');
 const user=await client.users.fetch(uid).catch(()=>null);
 if(!user)return inter.reply({content:'The player left Discord; no DM possible.',ephemeral:true});
 const ok=await user.send(`📨 **AAO285 staff** about your appeal:\n${text}`).then(()=>true).catch(()=>false);
 await inter.reply({content:ok?`Sent to ${user.username} by DM:\n> ${text}`:`${user.username} does not accept DMs; answer in the game or by mail.`});
}
async function closeTicket(inter){
 const forum=await ticketsForum();const th=inter.channel;
 if(!th||!th.isThread()||!forum||th.parentId!==forum.id)return inter.reply({content:'Use /close inside a ticket thread.',ephemeral:true});
 const outcome=inter.options.getString('outcome');const uid=appeals.get(th.id);
 const tags=th.appliedTags.filter(t=>t!==tagId(forum,'Open')&&t!==tagId(forum,'In progress'));const done=tagId(forum,'Done');if(done)tags.push(done);
 await th.setAppliedTags(tags.slice(0,5)).catch(()=>{});
 if(uid){const u=await client.users.fetch(uid).catch(()=>null);const msg={lifted:'✅ Your appeal was accepted: the ban is lifted. Welcome back, keep it honourable.',upheld:'⛔ Your appeal was reviewed and the ban stays. This decision is final.',done:'📁 Your ticket was closed.'}[outcome];if(u&&msg)u.send('**AAO285 staff**: '+msg).catch(()=>{});}
 await inter.reply({content:`Closed: ${outcome}.`});await th.setArchived(true).catch(()=>{});
}

// ---- the member joined: welcome + roles at once when the account is linked ----
async function joined(member){
 const wid=chan('welcome');
 try{const ch=wid&&await client.channels.fetch(wid);if(ch)await ch.send({content:greeting(member.toString()),allowedMentions:{users:[member.id]}});}catch(e){log('welcome failed',e.message);}
 if(!TRACKER_KEY)return;
 try{
  const r=await fetch(BACKEND+'/api/discord/joined',{method:'POST',headers:{'Content-Type':'application/json','X-Tracker-Key':TRACKER_KEY},body:JSON.stringify({id:member.id})});
  const j=await r.json().catch(()=>({}));log('joined',member.user.username,j.linked?'linked: roles synced':'not linked');
 }catch(e){log('joined: backend',e.message);}
}

client.on('guildMemberAdd',m=>{if(m.guild.id===GUILD)joined(m);});
client.on('interactionCreate',async inter=>{
 try{
  if(inter.isChatInputCommand()){
   if(inter.commandName==='appeal')return inter.showModal(appealModal());
   if(inter.commandName==='honorclaim')return inter.showModal(claimModal());
   if(inter.commandName==='link')return inter.reply({content:'Link your play.aao285.gg account to get your roles here (rank, VIP, Veteran, clan):\n1. Sign in at https://play.aao285.gg\n2. Edit profile → Sign-in → **Link Discord**\nThe roles follow within a minute, and stay in step with your honor.',ephemeral:true});
   if(inter.commandName==='reply')return staffReply(inter);
   if(inter.commandName==='close')return closeTicket(inter);
  }
  if(inter.isButton()&&inter.customId==='appeal:open')return inter.showModal(appealModal());
  if(inter.isButton()&&inter.customId==='claim:open')return inter.showModal(claimModal());
  if(inter.isModalSubmit()&&inter.customId==='claim:form')return sendClaim(inter);
  if(inter.isModalSubmit()&&inter.customId==='appeal:form')return openAppeal(inter);
 }catch(e){log('interaction failed',e.message);if(!inter.replied&&!inter.deferred)inter.reply({content:'Something went wrong; try again or write to admin@aao285.gg.',ephemeral:true}).catch(()=>{});}
});

// the "Open an appeal" button, pinned once in #ban-appeals (a forum: as a pinned post "📌 How to appeal")
async function ensureAppealButton(){
 const id=chan('appeals');if(!id)return;const ch=await client.channels.fetch(id).catch(()=>null);if(!ch)return;
 const row=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('appeal:open').setLabel('Open an appeal').setStyle(ButtonStyle.Primary).setEmoji('🤝'));
 const text='**Banned and think it was wrong?** Press the button (or type `/appeal` anywhere): a short form, one post. A staff member who did not give the ban reviews it and answers you by DM. One appeal per ban; the answer is final. PAC Anticheat: https://aao285.gg/anticheat/';
 if(ch.type===ChannelType.GuildForum){
  const active=await ch.threads.fetchActive().catch(()=>({threads:new Map()}));
  if([...active.threads.values()].some(t=>t.name==='📌 How to appeal'))return;
  const th=await ch.threads.create({name:'📌 How to appeal',message:{content:text,components:[row]},reason:'appeal button'});await th.pin().catch(()=>{});log('appeal button posted');
 }else{
  const pins=await ch.messages.fetchPinned().catch(()=>new Map());
  if([...pins.values()].some(m=>m.author.id===client.user.id&&m.components.length))return;
  const m=await ch.send({content:text,components:[row]});await m.pin().catch(()=>{});log('appeal button posted');
 }
}

// the "Send an honor claim" button, pinned once in #honor-claims (a forum: the post "📌 How to claim")
async function ensureClaimButton(){
 const id=chan('honor_claims');if(!id)return;const ch=await client.channels.fetch(id).catch(()=>null);if(!ch||ch.type!==ChannelType.GuildForum)return;
 const active=await ch.threads.fetchActive().catch(()=>({threads:new Map()}));
 if([...active.threads.values()].some(t=>t.name==='📌 How to claim'))return;
 const row=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('claim:open').setLabel('Send an honor claim').setStyle(ButtonStyle.Primary).setEmoji('🎖️'));
 const text='**Your AATracker.net stats did not sync to AAO285.gg?** Press the button (or type `/honorclaim`): your play.aao285.gg player name and your AATracker nickname. A post opens here: add a **screenshot from the game** that shows you playing under that nickname. The staff check it and link your kills, deaths and honor to your profile.\nNo account yet? Register free at https://play.aao285.gg. The same form is in the launcher: avatar → Honor claim. Questions: write to zibi.';
 const th=await ch.threads.create({name:'📌 How to claim',message:{content:text,components:[row]},reason:'honor claim button'});await th.pin().catch(()=>{});log('claim button posted');
}

client.once('clientReady',async()=>{log('ready as',client.user.tag);try{await registerCommands();await ensureAppealButton();await ensureClaimButton();}catch(e){log('startup',e.message);}});
client.on('error',e=>log('client error',e.message));
process.on('unhandledRejection',e=>log('unhandled',e?.message||e));
client.login(TOKEN);
