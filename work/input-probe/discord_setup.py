#!/usr/bin/env python3
"""Build (and later re-align) the AAO285.gg Discord server from discord_layout.py through the Discord REST API.

  DISCORD_BOT_TOKEN=... python3 discord_setup.py --guild 1566948590142881822            # dry run: prints the plan
  DISCORD_BOT_TOKEN=... python3 discord_setup.py --guild 1566948590142881822 --apply    # creates / updates
  ... --apply --out /opt/aac/repo/outputs/discord.json                                 # where the backend reads it

Idempotent: roles, categories and channels are matched by name (channel names without their emoji prefix too, so a
renamed emoji does not duplicate a channel); missing ones are created, topics, slow mode, forum tags and permission
overwrites are brought in line, nothing is ever deleted. Then it: creates one webhook per 'webhook' channel (the
backend posts through them, discord_notify.py), a permanent invite on #welcome (OWNER-TASKS 25), pins the rules and
the welcome text when those channels are empty, tries to switch the guild to a Community server (forum channels need
it; falls back to text channels and says so), and writes everything the backend needs to --out (mode 600: the
webhook URLs are secrets). The bot needs Administrator for the first run (docs/DISCORD.md). Standard library only.
"""
import argparse,json,os,re,sys,time,urllib.request,urllib.error
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import discord_layout as L

API='https://discord.com/api/v10'

class DiscordAPI:
    """Thin REST client: JSON in and out, Discord's rate limits honoured (429 -> sleep retry_after and retry)."""
    def __init__(self,token,log=print,opener=None):
        self.token=token;self.log=log;self.calls=0
        self.opener=opener or (lambda req:urllib.request.urlopen(req,timeout=30))
    def __call__(self,method,path,body=None,ok=(200,201,204)):
        for attempt in range(6):
            data=None if body is None else json.dumps(body).encode()
            req=urllib.request.Request(API+path,data=data,method=method,headers={'Authorization':'Bot '+self.token,'Content-Type':'application/json','User-Agent':'AAO285Bot (https://aao285.gg, 1.0)'})
            self.calls+=1
            try:
                with self.opener(req) as r:
                    raw=r.read();status=r.status
            except urllib.error.HTTPError as e:
                raw=e.read();status=e.code
            j=json.loads(raw) if raw else None
            if status==429:
                wait=float((j or {}).get('retry_after') or 1);self.log(f'  rate limited, waiting {wait:.1f}s');time.sleep(wait+0.2);continue
            if status in ok:return j
            raise RuntimeError(f'{method} {path} -> {status}: {json.dumps(j)[:300] if j else raw[:300]}')
        raise RuntimeError(f'{method} {path}: still rate limited after 6 tries')

def plain(name):
    """Channel name without the leading emoji and dash: '📜-rules' -> 'rules'. Used to match renamed channels."""
    return re.sub(r'^[^a-z0-9]+','',name.lower()).strip('-')

class Setup:
    def __init__(self,api,guild_id,apply=False,log=print):
        self.api=api;self.gid=guild_id;self.apply=apply;self.log=log
        self.roles={};self.chans={};self.webhooks={};self.result={'guildId':guild_id,'roles':{},'channels':{},'webhooks':{},'invite':None,'community':False}
    def say(self,what):self.log(('  ' if self.apply else '  [dry] ')+what)
    # ---- roles ----
    def ensure_roles(self):
        have={r['name'].lower():r for r in self.api('GET',f'/guilds/{self.gid}/roles')}
        for spec in L.ROLES:
            r=have.get(spec['name'].lower()) or next((have[a.lower()] for a in spec.get('aliases',()) if a.lower() in have),None)  # aliases: names from earlier builds
            want={'name':spec['name'],'color':spec['color'],'hoist':spec['hoist'],'mentionable':spec['mentionable'],'permissions':str(spec['permissions'])}
            if not r:
                self.say(f"create role {spec['name']}")
                r=self.api('POST',f'/guilds/{self.gid}/roles',want) if self.apply else {'id':'new:'+spec['key'],**want}
            elif any(str(r.get(k))!=str(v) for k,v in want.items()):
                self.say(f"update role {spec['name']}")
                if self.apply:r=self.api('PATCH',f'/guilds/{self.gid}/roles/{r["id"]}',want)
            self.roles[spec['key']]=r['id'];self.result['roles'][spec['key']]=r['id']
        self.roles['everyone']=self.gid
        # Order: as in the layout, top first, right under the bot's own role (a bot can only manage roles below its own).
        if self.apply:
            # The bot's own (managed) role is the ceiling: our roles go right under it, in layout order.
            mine=[r for r in self.api('GET',f'/guilds/{self.gid}/roles') if (r.get('tags') or {}).get('bot_id')]
            top=max([r['position'] for r in mine] or [len(L.ROLES)+1])
            order=[{'id':self.roles[spec['key']],'position':max(1,top-1-i)} for i,spec in enumerate(L.ROLES)]
            try:self.api('PATCH',f'/guilds/{self.gid}/roles',order);self.say('role order set')
            except RuntimeError as e:self.say('role order not set (drag the bot role to the top in Server Settings > Roles): '+str(e)[:120])
    def overwrites(self,preset):
        out=[]
        for who,p in L.PRESETS[preset].items():
            rid=self.roles.get(who)
            if rid is None:continue
            out.append({'id':rid,'type':0,'allow':str(p.get('allow',0)),'deny':str(p.get('deny',0))})
        return out
    # ---- channels ----
    def ensure_channels(self,only=None):
        """only: channel keys to touch (the first pass makes just what Community needs); None = the whole layout."""
        existing=self.api('GET',f'/guilds/{self.gid}/channels')
        cats={c['name'].lower():c for c in existing if c['type']==L.CATEGORY}
        others=[c for c in existing if c['type']!=L.CATEGORY]
        pos=0
        for cat in L.LAYOUT:
            c=cats.get(cat['name'].lower()) or next((x for x in cats.values() if plain(x['name'])==plain(cat['name'])),None)
            ow=self.overwrites(cat['preset'])
            if not c:
                self.say(f"create category {cat['name']}")
                c=self.api('POST',f'/guilds/{self.gid}/channels',{'name':cat['name'],'type':L.CATEGORY,'position':pos,'permission_overwrites':ow}) if self.apply else {'id':'new:'+cat['name'],'name':cat['name']}
            elif self.apply:self.api('PATCH',f'/channels/{c["id"]}',{'name':cat['name'],'position':pos,'permission_overwrites':ow})
            pos+=1
            for i,ch in enumerate(cat['channels']):
                if only and ch['key'] not in only:continue
                want_type=ch['type']
                if want_type in (L.FORUM,L.ANNOUNCEMENT) and not self.result['community']:want_type=L.TEXT  # forums and news need Community
                found=next((x for x in others if plain(x['name'])==plain(ch['name']) and (x['type']==want_type or (x['type'],want_type) in ((L.TEXT,L.FORUM),(L.TEXT,L.ANNOUNCEMENT),(L.ANNOUNCEMENT,L.TEXT)))),None)
                body={'name':ch['name'],'type':want_type,'parent_id':c['id'],'position':i,'permission_overwrites':self.overwrites(ch.get('preset') or cat['preset'])}
                if want_type!=L.VOICE:body['topic']=ch.get('topic','')[:1024]
                if ch.get('slowmode'):body['rate_limit_per_user']=ch['slowmode']
                if want_type==L.FORUM:
                    body['available_tags']=[{'name':t,'moderated':t in ('Confirmed','Fixed','Verified','Rejected','Solved','Planned','Done','Lifted','Upheld','Reviewing')} for t in ch.get('tags',[])]
                    body['default_sort_order']=0  # latest activity
                if not found:
                    self.say(f"create #{ch['name']} ({ {0:'text',2:'voice',5:'news',15:'forum'}[want_type]})")
                    found=self.api('POST',f'/guilds/{self.gid}/channels',body) if self.apply else {'id':'new:'+ch['key'],**body}
                elif found['type']==L.TEXT and want_type==L.FORUM:
                    self.say(f"#{ch['name']} exists as a text channel; Discord cannot turn it into a forum. Delete it in Discord and run again, or keep it as text.")
                else:
                    patch={k:v for k,v in body.items() if k!='type'}
                    if found['type']!=want_type and want_type in (L.TEXT,L.ANNOUNCEMENT) and found['type'] in (L.TEXT,L.ANNOUNCEMENT):patch['type']=want_type  # text <-> news converts
                    if want_type==L.FORUM:  # tags: keep the ids Discord gave to tags that already exist
                        old={t['name'].lower():t for t in found.get('available_tags') or []}
                        patch['available_tags']=[old.get(t['name'].lower(),t) for t in body['available_tags']]
                    self.say(f"align #{ch['name']}")
                    if self.apply:found=self.api('PATCH',f'/channels/{found["id"]}',patch)
                self.chans[ch['key']]=found['id'];self.result['channels'][ch['key']]=found['id']
                if ch.get('afk') and self.apply:self.api('PATCH',f'/guilds/{self.gid}',{'afk_channel_id':found['id'],'afk_timeout':900})
    # ---- community (forums, announcement channels, onboarding) ----
    def try_community(self):
        g=self.api('GET',f'/guilds/{self.gid}')
        feats=g.get('features') or []
        if 'COMMUNITY' in feats:self.result['community']=True;self.say('community: already on');return
        if not self.apply:self.say('community: would enable (needs #rules and #staff-updates first)');return
        # Community needs a rules channel and a public updates channel; both exist after the first ensure_channels pass.
        if 'rules' not in self.chans or 'staff_updates' not in self.chans:return
        try:
            self.api('PATCH',f'/guilds/{self.gid}',{'features':sorted(set(feats)|{'COMMUNITY'}),'rules_channel_id':self.chans['rules'],'public_updates_channel_id':self.chans['staff_updates'],
                                                   'verification_level':1,'explicit_content_filter':2,'default_message_notifications':1})
            self.result['community']=True;self.say('community: enabled (forums and announcement channels available)')
        except RuntimeError as e:
            self.say('community: could not enable, forums stay text channels. Server Settings > Community > Enable, then run again. '+str(e)[:160])
    # ---- webhooks, invite, pins ----
    def remove_old(self):
        """Roles and channels that left the layout (discord_layout.REMOVED_*): a role nobody holds, an empty channel, an empty category."""
        roles=self.api('GET',f'/guilds/{self.gid}/roles');chans=self.api('GET',f'/guilds/{self.gid}/channels')
        gone=[r for r in roles if r['name'] in L.REMOVED_ROLES]
        if gone:
            members=self.api('GET',f'/guilds/{self.gid}/members?limit=1000') if self.apply else []
            for r in gone:
                holders=[m for m in members if r['id'] in (m.get('roles') or [])]
                if holders:self.say(f"keep role {r['name']}: {len(holders)} member(s) still have it");continue
                self.say(f"delete role {r['name']}")
                if self.apply:self.api('DELETE',f'/guilds/{self.gid}/roles/{r["id"]}')
        for c in chans:
            if c['type']==L.CATEGORY or (c['name'] not in L.REMOVED_CHANNELS and plain(c['name']) not in L.REMOVED_CHANNELS):continue
            if self.apply and c['type'] in (L.TEXT,L.ANNOUNCEMENT) and self.api('GET',f'/channels/{c["id"]}/messages?limit=1'):self.say(f"keep #{c['name']}: it has messages");continue
            self.say(f"delete #{c['name']}")
            if self.apply:self.api('DELETE',f'/channels/{c["id"]}')
        chans=self.api('GET',f'/guilds/{self.gid}/channels') if self.apply else chans
        for c in chans:
            if c['type']!=L.CATEGORY or c['name'] not in L.REMOVED_CHANNELS:continue
            if any(x.get('parent_id')==c['id'] for x in chans):self.say(f"keep category {c['name']}: not empty");continue
            self.say(f"delete category {c['name']}")
            if self.apply:self.api('DELETE',f'/channels/{c["id"]}')
    _avatar_data=False
    def _avatar(self):
        """The bot's own avatar as a data URI (webhooks show it too), None when the bot has none / no network."""
        if self._avatar_data is False:
            self._avatar_data=None
            try:
                import base64,urllib.request
                me=self.api('GET','/users/@me')
                if me.get('avatar'):
                    req=urllib.request.Request(f"https://cdn.discordapp.com/avatars/{me['id']}/{me['avatar']}.png?size=512",headers={'User-Agent':'DiscordBot (aao285, 1.0)'})
                    self._avatar_data='data:image/png;base64,'+base64.b64encode(urllib.request.urlopen(req,timeout=20).read()).decode()
            except Exception as e:self.say(f'webhook avatar: {e}')
        return self._avatar_data
    def ensure_webhooks(self):
        for wkey,ckey in L.webhooks().items():
            cid=self.chans.get(ckey)
            if cid is None:continue
            if not self.apply:self.say(f'webhook {wkey} on #{ckey}');self.result['webhooks'][wkey]={'id':'new','token':'dry','channel':cid};continue
            have=[w for w in self.api('GET',f'/channels/{cid}/webhooks') if w.get('name')=='AAO285 '+wkey and w.get('token')]
            w=have[0] if have else self.api('POST',f'/channels/{cid}/webhooks',{'name':'AAO285 '+wkey})
            self.say(f"webhook {wkey} on #{ckey}: {'kept' if have else 'created'}")
            # the bot's AAO285 picture on every webhook (owner, 14 Nov 2026: "co to ma byc ze bez avatarow")
            if not w.get('avatar') and self._avatar():self.api('PATCH',f"/webhooks/{w['id']}/{w['token']}",{'avatar':self._avatar()})
            self.result['webhooks'][wkey]={'id':w['id'],'token':w['token'],'channel':cid}
    def ensure_invite(self):
        cid=next((self.chans[ch['key']] for _,ch in L.channels() if ch.get('invite') and ch['key'] in self.chans),None)
        if cid is None:return
        if not self.apply:self.say('permanent invite on #welcome');return
        inv=[i for i in self.api('GET',f'/guilds/{self.gid}/invites') if i.get('max_age')==0 and not i.get('temporary') and (i.get('channel') or {}).get('id')==cid]
        i=inv[0] if inv else self.api('POST',f'/channels/{cid}/invites',{'max_age':0,'max_uses':0,'unique':False})
        self.result['invite']='https://discord.gg/'+i['code'];self.say('permanent invite: '+self.result['invite'])
    def ensure_pins(self):
        for key,text in L.PINNED.items():
            cid=self.chans.get(key)
            if cid is None:continue
            text=re.sub(r'<#\{(\w+)\}>',lambda m:f"<#{self.chans[m.group(1)]}>" if m.group(1) in self.chans else '#'+m.group(1),text)
            if not self.apply:self.say(f'pin the {key} text ({len(text)} chars) if #{key} is empty');continue
            ch=self.api('GET',f'/channels/{cid}')
            if ch.get('type')==L.FORUM:
                have=[t for t in (self.api('GET',f'/guilds/{self.gid}/threads/active').get('threads') or []) if t.get('parent_id')==cid and t.get('name')=='📌 Read me first']
                if have:continue
                th=self.api('POST',f'/channels/{cid}/threads',{'name':'📌 Read me first','message':{'content':text[:2000],'allowed_mentions':{'parse':[]}}})
                try:self.api('PATCH',f'/channels/{th["id"]}',{'flags':2})   # pinned forum post
                except RuntimeError:pass
                self.say(f'forum #{key}: "Read me first" thread posted');continue
            if self.api('GET',f'/channels/{cid}/messages?limit=1'):self.say(f'#{key} already has messages, not posting');continue
            msg=self.api('POST',f'/channels/{cid}/messages',{'content':text[:2000],'allowed_mentions':{'parse':[]}})
            self.api('PUT',f'/channels/{cid}/pins/{msg["id"]}',None);self.say(f'posted and pinned the {key} text')
    def run(self,out):
        g=self.api('GET',f'/guilds/{self.gid}')
        self.log(f"Guild: {g['name']} ({self.gid}) features={g.get('features')}")
        self.ensure_roles()
        if not self.apply:self.try_community()   # dry run: only reads whether Community is on
        if self.apply and not self.result.get('community'):
            self.ensure_channels(only=('rules','staff_updates'))  # Community needs a rules and an updates channel first
            self.try_community()
        self.ensure_channels()
        self.remove_old()
        self.ensure_webhooks();self.ensure_invite();self.ensure_pins()
        self.result['builtAt']=int(time.time())
        if self.apply and out:
            # keep what the backend added to the file: the board message ids and the bot token (set-discord.sh)
            try:prev=json.load(open(out))
            except Exception:prev={}
            for k in ('board','bot'):
                if prev.get(k):self.result[k]=prev[k]
            tmp=out+'.tmp';json.dump(self.result,open(tmp,'w'),indent=1);os.chmod(tmp,0o600);os.replace(tmp,out)
            self.log('written: '+out)
        self.log(f'API calls: {self.api.calls}')
        return self.result

def main(argv=None):
    ap=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--guild',required=True,help='guild (server) id; Developer Mode > right-click the server > Copy Server ID')
    ap.add_argument('--apply',action='store_true',help='really create / update (default: print the plan)')
    ap.add_argument('--out',default=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','outputs','discord.json'),help='config file the backend reads (default outputs/discord.json)')
    a=ap.parse_args(argv)
    token=os.environ.get('DISCORD_BOT_TOKEN','').strip()
    if not token:sys.exit('DISCORD_BOT_TOKEN is not set (Developer Portal > Bot > Reset Token)')
    Setup(DiscordAPI(token),a.guild,apply=a.apply).run(os.path.abspath(a.out) if a.apply else None)
if __name__=='__main__':main()
