"""AAO5 server list (owner 15 Nov 2026): the AAO5 launcher shows ONLY AAO5 servers ("AO5 jest totalnie innym launcherem,
totalnie inną grą ... serwery tylko i wyłącznie stworzone w związku z nową grą, z nową mapą"). Separate from the AAO285
server list (/api/servers), kept in memory: a server is listed while it sends a heartbeat (every 20 s, gone after 60 s).

  POST /api/aao5/servers/heartbeat   Authorization: Bearer <AAO5 account token> (a player hosting from the AAO5 launcher)
       {port, name, map, players, max, version, password:bool}  -> {ok, address}
       the address is the caller's public IP (X-Real-IP from nginx) + port: nobody can list someone else's machine.
  POST /api/aao5/servers/stop        same token: removes that host's servers
  GET  /api/aao5/servers             -> {servers:[{id, name, map, address, players, max, version, password, host, official, age}]}
Official AAO5 servers (VDS) will use a server key later, like the AAO285 game servers do.
"""
import re
import threading
import time

TTL = 60
NAME_RE = re.compile(r'[^\w \-\[\]\.\^=|#:()]', re.UNICODE)


class Aao5Servers:
    def __init__(self):
        self.lock = threading.Lock()
        self.servers = {}

    def _clean(self):
        now = time.time()
        for k in [k for k, s in self.servers.items() if now - s['seen'] > TTL]:
            del self.servers[k]

    def heartbeat(self, account, ip, body):
        try:
            port = int(body.get('port'))
        except (TypeError, ValueError):
            port = 0
        if not 1024 <= port <= 65535:
            raise ValueError('port 1024-65535')
        name = NAME_RE.sub('', str(body.get('name') or f"{account['name']}'s game"))[:48].strip() or f"{account['name']}'s game"
        s = {'name': name, 'map': str(body.get('map') or 'Urban Assault')[:40], 'address': f'{ip}:{port}',
             'players': max(0, min(64, int(body.get('players') or 0))), 'max': max(1, min(64, int(body.get('max') or 26))),
             'version': str(body.get('version') or '')[:24], 'password': bool(body.get('password')),
             'host': account['name'], 'host_id': account['id'], 'official': False, 'seen': time.time()}
        key = f'{account["id"]}:{port}'
        with self.lock:
            self._clean()
            if key not in self.servers and sum(1 for v in self.servers.values() if v['host_id'] == account['id']) >= 2:
                raise ValueError('at most 2 servers per account')
            first = self.servers.get(key, {}).get('since', time.time())
            self.servers[key] = {**s, 'since': first}
        return {'ok': True, 'address': s['address']}

    def stop(self, account):
        with self.lock:
            for k in [k for k, v in self.servers.items() if v['host_id'] == account['id']]:
                del self.servers[k]
        return {'ok': True}

    def listing(self):
        now = time.time()
        with self.lock:
            self._clean()
            out = [{'id': k, **{f: v[f] for f in ('name', 'map', 'address', 'players', 'max', 'version', 'password', 'host', 'official')},
                    'age': int(now - v['since'])} for k, v in self.servers.items()]
        return sorted(out, key=lambda s: (not s['official'], -s['players'], s['name'].lower()))
