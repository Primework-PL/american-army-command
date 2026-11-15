"""AAO5 tracker (owner 15 Nov 2026): a SEPARATE tracker for AAO5, the new game on UE5. It never touches the AAO285 tracker,
stats or ranking ("tracker aao5 nie potrzebny na trackerze aao285, to inne gry").

Data: DATA/aao5_tracker.json, one snapshot per account and install. The AAO5 launcher reports the signed-in player's
own entry from the game's tracker.json (cumulative counters) after each game session. Totals are the sum over the
player's installs, and a snapshot only ever grows (a smaller counter = the game's file was reset -> treated as a new base).
Name and country always come from the account, never from the client. Routes (report: AAO5 account token, aao5_accounts.py):
  GET  /api/aao5/players          ranking (humans only, the game reports no bots)
  GET  /api/aao5/player/<name>    one player
  POST /api/aao5/report           {install, build, player:{total,kills,deaths,headshots,leadership,objectives,roe,rounds,
                                    rounds_won,matches,matches_won,best_round,seconds,recent:[...],maps:{...}}}
Trust: the game runs on the player's PC (bots, no server yet), so the numbers are client-reported; caps below stop
absurd values. Network play will move reporting to the AAO5 game servers.
"""
import json
import os
import re
import threading
import time

COUNTERS = ('total', 'kills', 'deaths', 'headshots', 'leadership', 'objectives', 'roe', 'rounds', 'rounds_won',
            'matches', 'matches_won', 'seconds')
MAP_COUNTERS = ('score', 'kills', 'deaths', 'rounds', 'seconds')


class Aao5Error(Exception):
    def __init__(self, status, msg):
        super().__init__(msg)
        self.status = status


def _int(v, lo=-10**7, hi=10**8):
    try:
        return max(lo, min(hi, int(v)))
    except (TypeError, ValueError):
        return 0


class Aao5Tracker:
    def __init__(self, path):
        self.path = str(path)
        self.lock = threading.Lock()
        try:
            with open(self.path, encoding='utf-8') as f:
                self.data = json.load(f)
        except (OSError, ValueError):
            self.data = {'note': 'AAO5 tracker (aao5_tracker.py), separate from the AAO285 tracker', 'players': {}}

    def _save(self):
        tmp = self.path + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as f:
            json.dump(self.data, f, ensure_ascii=False)
        os.replace(tmp, self.path)
        try:
            os.chmod(self.path, 0o600)
        except OSError:
            pass

    def report(self, user, body):
        p = body.get('player')
        if not isinstance(p, dict):
            raise Aao5Error(400, 'player missing')
        install = re.sub(r'[^A-Za-z0-9_-]', '', str(body.get('install') or 'default'))[:40] or 'default'
        snap = {k: _int(p.get(k), -10**7 if k in ('total', 'roe') else 0) for k in COUNTERS}
        # sanity caps: a round is at most 10 min; kills / headshots per second of play
        if snap['seconds'] > 0 and snap['kills'] > snap['seconds'] or snap['headshots'] > snap['kills'] or snap['rounds_won'] > snap['rounds']:
            raise Aao5Error(400, 'implausible numbers')
        snap['best_round'] = _int(p.get('best_round'), 0, 100)
        maps = {}
        for name, m in list((p.get('maps') or {}).items())[:20]:
            if isinstance(m, dict):
                maps[str(name)[:40]] = {k: _int(m.get(k), -10**7 if k == 'score' else 0) for k in MAP_COUNTERS}
        snap['maps'] = maps
        recent = []
        for r in list(p.get('recent') or [])[:20]:
            if isinstance(r, dict):
                recent.append({'date': str(r.get('date') or '')[:16], 'map': str(r.get('map') or '')[:40], 'won': bool(r.get('won')),
                               **{k: _int(r.get(k), -10**6 if k == 'score' else 0) for k in ('score', 'kills', 'deaths', 'rounds', 'seconds')}})
        snap['recent'] = recent
        snap['build'] = str(body.get('build') or '')[:40]
        snap['at'] = int(time.time())
        with self.lock:
            pl = self.data['players'].setdefault(str(user['id']), {'first_seen': time.strftime('%Y-%m-%d'), 'installs': {}})
            pl['name'] = user.get('username')
            pl['country'] = user.get('country') or ''
            old = pl['installs'].get(install)
            if old and any(snap[k] < old.get(k, 0) for k in ('kills', 'deaths', 'rounds', 'seconds')):
                # the game's file was reset on that PC: keep what was counted before as a frozen base
                pl.setdefault('frozen', []).append({k: old.get(k, 0) for k in COUNTERS})
            pl['installs'][install] = snap
            self._save()
        return {'ok': True}

    def _view(self, pl):
        parts = list(pl.get('installs', {}).values()) + list(pl.get('frozen', []))
        v = {k: sum(_int(x.get(k)) for x in parts) for k in COUNTERS}
        v['best_round'] = max([_int(x.get('best_round')) for x in parts] or [0])
        maps = {}
        for x in pl.get('installs', {}).values():
            for n, m in (x.get('maps') or {}).items():
                t = maps.setdefault(n, {k: 0 for k in MAP_COUNTERS})
                for k in MAP_COUNTERS:
                    t[k] += _int(m.get(k))
        recent = sorted([r for x in pl.get('installs', {}).values() for r in x.get('recent', [])], key=lambda r: r.get('date', ''), reverse=True)[:20]
        v.update({'name': pl.get('name'), 'country': pl.get('country'), 'first_seen': pl.get('first_seen'), 'bot': False, 'maps': maps, 'recent': recent})
        return v

    def players(self):
        with self.lock:
            return [self._view(p) for p in self.data['players'].values() if p.get('name')]

    def player(self, name):
        n = str(name or '').lower()
        for v in self.players():
            if str(v['name']).lower() == n:
                return v
        raise Aao5Error(404, 'no such AAO5 player')


_ACCOUNTS = None


def handle(h, method, path, token, accounts, tracker):
    """Called from serve-isolated.py _api for /api/aao5/*; h = the request handler. AAO5 accounts (sign in with
    aao285.gg, aao5_accounts.py) live next to the tracker data; their routes are tried first."""
    import urllib.parse
    global _ACCOUNTS
    if _ACCOUNTS is None:
        import aao5_accounts
        _ACCOUNTS = aao5_accounts.Aao5Accounts(os.path.join(os.path.dirname(tracker.path), 'aao5_accounts.json'))
    import aao5_accounts
    if path in aao5_accounts.AUTH_PATHS:
        return aao5_accounts.handle(h, method, path, token, accounts, _ACCOUNTS, tracker)
    try:
        if method == 'GET' and path == '/api/aao5/players':
            return h._json(200, {'players': tracker.players()})
        if method == 'GET' and path.startswith('/api/aao5/player/'):
            return h._json(200, tracker.player(urllib.parse.unquote(path.rsplit('/', 1)[1])))
        return h._json(404, {'error': 'not found'})
    except Aao5Error as e:
        return h._json(e.status, {'error': str(e)})
    except Exception as e:  # AccountError (401 not signed in, bans) and bad JSON
        return h._json(getattr(e, 'status', 400), {'error': str(e)})
