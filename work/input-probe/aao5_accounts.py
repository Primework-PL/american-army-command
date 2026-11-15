"""AAO5 accounts (owner 15 Nov 2026): AAO5 has its OWN player accounts, created by signing in with the aao285.gg
account and confirming, like "Sign in with Google" ("nowe konto powinno sie utworzyc poprzez zalogowanie przez
AAO285.gg i potwierdzenie"). An OAuth 2.0 authorization-code flow with PKCE for a native app (RFC 8252):

  1. the AAO5 launcher opens   GET  /api/aao5/authorize?client_id=aao5-launcher&redirect_uri=http://127.0.0.1:<port>/aao5/callback
                                      &state=..&code_challenge=..&code_challenge_method=S256
     -> a consent page on play.aao285.gg: sign in with the aao285.gg account if needed, choose the AAO5 name, Allow
  2. the page                  POST /api/aao5/authorize  (aao285.gg session cookie) -> {redirect: <redirect_uri>?code=..&state=..}
  3. the launcher              POST /api/aao5/token {code, code_verifier, redirect_uri} -> {token, account}
     (first time: the AAO5 account is created, linked to the aao285.gg account; later: the same account)
  4. the launcher              GET  /api/aao5/me, POST /api/aao5/name, POST /api/aao5/report  with  Authorization: Bearer <token>
AAO5 data (accounts, names, stats) is kept apart from the AAO285 accounts / tracker: DATA/aao5_accounts.json.
The aao285.gg password never reaches the launcher; the AAO5 token only works for /api/aao5/*.
"""
import base64
import hashlib
import json
import os
import re
import secrets
import threading
import time

CLIENT_ID = 'aao5-launcher'
REDIRECT_RE = re.compile(r'^http://(127\.0\.0\.1|localhost):\d{2,5}/aao5/callback$')
NAME_RE = re.compile(r'^[A-Za-z0-9_\-\[\]\.\^=|]{3,20}$')
CODE_TTL = 300
AUTH_PATHS = {'/api/aao5/authorize', '/api/aao5/consent-info', '/api/aao5/token', '/api/aao5/me', '/api/aao5/name', '/api/aao5/sign-out', '/api/aao5/report',
              '/api/aao5/servers', '/api/aao5/servers/heartbeat', '/api/aao5/servers/stop'}


class AuthError(Exception):
    def __init__(self, status, msg):
        super().__init__(msg)
        self.status = status


def _h(s):
    return hashlib.sha256(s.encode()).hexdigest()


class Aao5Accounts:
    def __init__(self, path):
        self.path = str(path)
        self.lock = threading.Lock()
        try:
            with open(self.path, encoding='utf-8') as f:
                self.data = json.load(f)
        except (OSError, ValueError):
            self.data = {'note': 'AAO5 accounts (aao5_accounts.py), linked to aao285.gg accounts', 'accounts': {}, 'codes': {}}

    def _save(self):
        tmp = self.path + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as f:
            json.dump(self.data, f, ensure_ascii=False)
        os.replace(tmp, self.path)
        try:
            os.chmod(self.path, 0o600)
        except OSError:
            pass

    def _by_user(self, uid):
        return next((a for a in self.data['accounts'].values() if a['user'] == uid), None)

    def _name_taken(self, name, except_id=None):
        n = name.lower()
        return any(a['name'].lower() == n and a['id'] != except_id for a in self.data['accounts'].values())

    def public(self, a):
        return {'id': a['id'], 'name': a['name'], 'country': a.get('country') or '', 'created': a['created'], 'aao285': a.get('aao285_name')}

    def preview(self, user):
        """For the consent page: the existing AAO5 account of this aao285.gg user, or the name it would get."""
        a = self._by_user(user['id'])
        if a:
            return {'exists': True, 'account': self.public(a)}
        return {'exists': False, 'suggested': user['username'] if not self._name_taken(user['username']) else ''}

    def authorize(self, user, body):
        if body.get('client_id') != CLIENT_ID:
            raise AuthError(400, 'unknown client')
        redirect = str(body.get('redirect_uri') or '')
        if not REDIRECT_RE.match(redirect):
            raise AuthError(400, 'bad redirect_uri')
        challenge = str(body.get('code_challenge') or '')
        if not re.fullmatch(r'[A-Za-z0-9_-]{43,128}', challenge):
            raise AuthError(400, 'PKCE code_challenge (S256) required')
        name = str(body.get('name') or '').strip()
        with self.lock:
            existing = self._by_user(user['id'])
            if not existing:
                if not NAME_RE.match(name):
                    raise AuthError(400, 'AAO5 name: 3 to 20 characters, letters, digits and _ - [ ] . ^ = |')
                if self._name_taken(name):
                    raise AuthError(409, 'That AAO5 name is taken')
            code = secrets.token_urlsafe(32)
            now = time.time()
            self.data['codes'] = {k: v for k, v in self.data['codes'].items() if v['exp'] > now}
            self.data['codes'][_h(code)] = {'user': user['id'], 'username': user['username'], 'country': user.get('country') or '',
                                            'name': name, 'challenge': challenge, 'redirect': redirect, 'exp': now + CODE_TTL}
            self._save()
        state = re.sub(r'[^A-Za-z0-9_-]', '', str(body.get('state') or ''))[:128]
        return {'redirect': f'{redirect}?code={code}&state={state}'}

    def token(self, body):
        code = str(body.get('code') or '')
        verifier = str(body.get('code_verifier') or '')
        with self.lock:
            c = self.data['codes'].pop(_h(code), None)
            self._save()
            if not c or c['exp'] < time.time():
                raise AuthError(400, 'invalid or expired code')
            if str(body.get('redirect_uri') or '') != c['redirect']:
                raise AuthError(400, 'redirect_uri mismatch')
            calc = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b'=').decode()
            if not secrets.compare_digest(calc, c['challenge']):
                raise AuthError(400, 'PKCE verification failed')
            a = self._by_user(c['user'])
            created = False
            if not a:
                if self._name_taken(c['name']):
                    raise AuthError(409, 'That AAO5 name is taken')
                aid = secrets.token_hex(8)
                a = {'id': aid, 'user': c['user'], 'aao285_name': c['username'], 'name': c['name'], 'country': c['country'],
                     'created': int(time.time()), 'tokens': []}
                self.data['accounts'][aid] = a
                created = True
            a['aao285_name'] = c['username']
            a['country'] = c['country'] or a.get('country')
            tok = secrets.token_urlsafe(40)
            a['tokens'] = (a.get('tokens') or [])[-9:] + [{'h': _h(tok), 'at': int(time.time())}]   # up to 10 installs
            self._save()
        return {'token': tok, 'created': created, 'account': self.public(a)}

    def by_token(self, token):
        h = _h(token or '')
        with self.lock:
            for a in self.data['accounts'].values():
                if any(t['h'] == h for t in a.get('tokens') or []):
                    return a
        raise AuthError(401, 'AAO5: not signed in')

    def rename(self, a, name):
        name = str(name or '').strip()
        if not NAME_RE.match(name):
            raise AuthError(400, 'AAO5 name: 3 to 20 characters, letters, digits and _ - [ ] . ^ = |')
        with self.lock:
            if self._name_taken(name, a['id']):
                raise AuthError(409, 'That AAO5 name is taken')
            a['name'] = name
            self._save()
        return self.public(a)

    def sign_out(self, a, token):
        with self.lock:
            a['tokens'] = [t for t in a.get('tokens') or [] if t['h'] != _h(token)]
            self._save()
        return {'ok': True}


CONSENT_HTML = r"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sign in to AAO5 with AAO285.gg</title><link rel="stylesheet" href="/launcher/fonts.css">
<style>
:root{--btn:linear-gradient(180deg,#24433a 0%,#20392f 46%,#1a2d29 54%,#162523 100%);--sage:#a8c69c;--cream:#f3ecd9;--gold:#d9b134;--red:#e8705f}
*{box-sizing:border-box}html,body{margin:0;min-height:100%;background:#0b0d0c;color:var(--cream);font:15px/1.5 Inter,system-ui,sans-serif}
body{display:grid;place-items:center;min-height:100vh;background:radial-gradient(ellipse at top,#1d3128 0%,#0b0d0c 70%)}
.card{width:min(440px,92vw);padding:28px 30px;border-radius:10px;background:rgba(24,38,32,.75);box-shadow:inset 0 0 0 1px rgba(168,198,156,.2),0 24px 70px rgba(0,0,0,.5)}
.top{display:flex;align-items:center;gap:14px;margin-bottom:18px}.top b{font:700 28px/1 'Barlow Condensed',sans-serif;letter-spacing:.04em}
.top small{display:block;font:600 11px 'Barlow Condensed',sans-serif;letter-spacing:.3em;color:var(--sage);text-transform:uppercase}
.badge{width:52px;height:52px;border-radius:10px;display:grid;place-items:center;font:700 18px 'Barlow Condensed',sans-serif;color:var(--gold);background:var(--btn);box-shadow:0 0 0 1px #3d4d46}
h1{font:700 24px/1.1 'Barlow Condensed',sans-serif;letter-spacing:.04em;text-transform:uppercase;margin:0 0 10px}
p{color:#c9d6bf;margin:0 0 14px}.who{padding:10px 12px;border-radius:6px;background:rgba(0,0,0,.3);margin-bottom:14px}.who b{color:var(--gold)}
ul{margin:0 0 16px;padding-left:18px;color:#c9d6bf}li{margin:3px 0}
label{display:block;font:700 12px 'Barlow Condensed',sans-serif;letter-spacing:.16em;color:var(--sage);text-transform:uppercase;margin:12px 0 5px}
input{width:100%;height:44px;padding:0 12px;border:0;border-radius:6px;background:rgba(4,8,6,.6);color:var(--cream);font:500 15px Inter,sans-serif;box-shadow:inset 0 0 0 1px rgba(168,198,156,.22);outline:none}
input:focus{box-shadow:inset 0 0 0 1.5px var(--gold)}
.row{display:flex;gap:10px;margin-top:18px}.btn{flex:1;height:46px;border:0;border-radius:6px;cursor:pointer;font:700 15px 'Barlow Condensed',sans-serif;letter-spacing:.16em;text-transform:uppercase}
.ok{background:linear-gradient(180deg,#e8c35a,#c99b22);color:#1b1505}.no{background:var(--btn);color:var(--sage);box-shadow:0 0 0 1px #3d4d46}
.err{color:var(--red);min-height:20px;margin-top:10px;font-size:14px}.hint{font-size:12px;color:#8fa988;margin-top:5px}a{color:var(--gold)}
[hidden]{display:none!important}
</style></head><body><div class="card">
<div class="top"><span class="badge">AAO5</span><div><small>America's Army</small><b>AAO5</b></div></div>
<section id="login" hidden><h1>Sign in with AAO285.gg</h1><p>AAO5 uses your <b>aao285.gg</b> account to create your AAO5 account. Your password stays on aao285.gg.</p>
<label>AAO285 player name</label><input id="u" autocomplete="username"><label>Password</label><input id="pw" type="password" autocomplete="current-password">
<div class="row"><button class="btn ok" id="signin">Sign in</button></div><p class="hint" style="margin-top:12px">Forgot your password? <a href="/launcher.html" target="_blank">Reset it on aao285.gg</a></p></section>
<section id="consent" hidden><h1 id="ctitle">Create your AAO5 account</h1>
<div class="who">Signed in on aao285.gg as <b id="me"></b></div>
<p><b>AAO5</b> (the new America's Army on Unreal Engine 5) will get:</p>
<ul><li>your aao285.gg player name and country</li><li>a separate AAO5 account, AAO5 name and AAO5 tracker</li></ul>
<p>It will <b>not</b> get your password, e-mail or your AAO285 stats.</p>
<div id="namebox"><label>Your AAO5 name</label><input id="name" maxlength="20" autocomplete="off" spellcheck="false"><div class="hint">3 to 20 characters. You can change it later in the AAO5 launcher.</div></div>
<div class="row"><button class="btn no" id="deny">Cancel</button><button class="btn ok" id="allow">Allow</button></div></section>
<div class="err" id="err"></div></div>
<script>
const q=new URLSearchParams(location.search),$=s=>document.querySelector(s),err=t=>$('#err').textContent=t||'';
const post=(p,b)=>fetch(p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(async r=>({s:r.status,b:await r.json().catch(()=>({}))}));
async function start(){err();const r=await fetch('/api/aao5/consent-info').then(async r=>({s:r.status,b:await r.json().catch(()=>({}))}));
 if(r.s===401){$('#login').hidden=false;$('#consent').hidden=true;$('#u').focus();return}
 if(r.s!==200){err(r.b.error||'Error '+r.s);return}
 $('#login').hidden=true;$('#consent').hidden=false;$('#me').textContent=r.b.user;
 if(r.b.exists){$('#ctitle').textContent='Sign in to AAO5';$('#namebox').hidden=true;$('#allow').textContent='Continue as '+r.b.account.name}
 else $('#name').value=r.b.suggested||''}
$('#signin').onclick=async()=>{err();const r=await post('/api/login',{username:$('#u').value.trim(),password:$('#pw').value});if(r.s===200)start();else err(r.b.error||'Sign-in failed')};
$('#pw').onkeydown=e=>{if(e.key==='Enter')$('#signin').click()};
$('#deny').onclick=()=>{const u=q.get('redirect_uri');if(/^http:\/\/(127\.0\.0\.1|localhost):\d+\/aao5\/callback$/.test(u||''))location.href=u+'?error=access_denied&state='+encodeURIComponent(q.get('state')||'');};
$('#allow').onclick=async()=>{err();const r=await post('/api/aao5/authorize',{client_id:q.get('client_id'),redirect_uri:q.get('redirect_uri'),state:q.get('state'),
 code_challenge:q.get('code_challenge'),name:$('#name').value.trim()});if(r.s===200&&r.b.redirect)location.href=r.b.redirect;else err(r.b.error||'Error '+r.s)};
start();
</script></body></html>"""


_SERVERS = None


def handle(h, method, path, token, accounts, aao5, tracker):
    """/api/aao5/authorize|consent-info|token|me|name|sign-out; returns None when the path is not an auth route."""
    try:
        if method == 'GET' and path == '/api/aao5/authorize':
            return h._send(200, CONSENT_HTML, 'text/html; charset=utf-8', headers=[('Cache-Control', 'no-store'), ('X-Frame-Options', 'DENY')])
        if method == 'GET' and path == '/api/aao5/consent-info':
            u = accounts.user(token)
            return h._json(200, {'user': u['username'], **aao5.preview(u)})
        if method == 'POST' and path == '/api/aao5/authorize':
            u = accounts.user(token)
            return h._json(200, aao5.authorize(u, h._body()))
        if method == 'POST' and path == '/api/aao5/token':
            return h._json(200, aao5.token(h._body()))
        bearer = (h.headers.get('Authorization') or '')
        bearer = bearer[7:].strip() if bearer.lower().startswith('bearer ') else ''
        if method == 'GET' and path == '/api/aao5/me':
            return h._json(200, aao5.public(aao5.by_token(bearer)))
        if method == 'POST' and path == '/api/aao5/name':
            return h._json(200, aao5.rename(aao5.by_token(bearer), h._body().get('name')))
        if method == 'POST' and path == '/api/aao5/sign-out':
            return h._json(200, aao5.sign_out(aao5.by_token(bearer), bearer))
        if path.startswith('/api/aao5/servers'):   # AAO5-only server list (aao5_servers.py)
            global _SERVERS
            if _SERVERS is None:
                import aao5_servers
                _SERVERS = aao5_servers.Aao5Servers()
            if method == 'GET' and path == '/api/aao5/servers':
                return h._json(200, {'servers': _SERVERS.listing()})
            if method == 'POST' and path == '/api/aao5/servers/heartbeat':
                try:
                    return h._json(200, _SERVERS.heartbeat(aao5.by_token(bearer), h._ip(), h._body()))
                except ValueError as e:
                    return h._json(400, {'error': str(e)})
            if method == 'POST' and path == '/api/aao5/servers/stop':
                return h._json(200, _SERVERS.stop(aao5.by_token(bearer)))
        if method == 'POST' and path == '/api/aao5/report':
            a = aao5.by_token(bearer)
            return h._json(200, tracker.report({'id': 'aao5:' + a['id'], 'username': a['name'], 'country': a.get('country')}, h._body()))
        return h._json(405, {'error': 'method not allowed'})
    except AuthError as e:
        return h._json(e.status, {'error': str(e)})
    except Exception as e:  # AccountError (401 / bans), bad JSON
        return h._json(getattr(e, 'status', 400), {'error': str(e)})
