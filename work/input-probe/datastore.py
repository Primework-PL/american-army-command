"""Storage for the service's data (accounts, PAC, stats): one SQLite database, or the old JSON files.

Owner, 5 Nov 2026: move player data into a real database. The modules keep their in-memory model (self.data, a
dict of collections) and call Store.load() / Store.save(data); this module decides where it lives.

SQLite mode (production): the folder of the data files holds `aac.db` (or the one-time marker `aac.db.migrate`).
- One table `docs(store, coll, k, v)`: every entry of a top-level dict is its own row (an account, a session, a
  player's stats record), as JSON; other top-level values (lists, numbers) are one row each (coll '').
- save() runs one transaction that writes only the rows that changed and deletes the removed ones, so a crash in the
  middle leaves the previous state, never a half-written file. WAL journal, synchronous=FULL, file mode 600.
- First start: an empty store imports its old JSON file (aa-<name>.json), records it in `migrations` and renames the
  file to aa-<name>.json.migrated (kept as the pre-migration copy).
- A consistent copy for the nightly backup: aac-snapshot.db (SQLite online backup) at most every 6 hours.
JSON mode (tests, local development, any folder without aac.db): the same atomic JSON file as before.
Read-only SQL for staff: `SELECT k, json_extract(v,'$.username') FROM docs WHERE store='accounts' AND coll='users'`."""
import json,os,re,sqlite3,threading,time
from pathlib import Path

DB_NAME='aac.db';MARKER='aac.db.migrate';SNAPSHOT='aac-snapshot.db';SNAPSHOT_EVERY=6*3600
DICT_MARK='{"__dict__":1}'      # a top-level dict (kept even when it is empty)
LIST_MARK='{"__list__":1}'      # a top-level list stored one row per item (Store(list_rows=...))
_conns={};_glock=threading.Lock()

def sqlite_db(path):
    """The aac.db that serves this data file's folder, or None (JSON mode)."""
    d=Path(path).resolve().parent
    return str(d/DB_NAME) if (d/DB_NAME).exists() or (d/MARKER).exists() else None

def _open(db):
    with _glock:
        hit=_conns.get(db)
        if hit:return hit
        new=not os.path.exists(db)
        c=sqlite3.connect(db,check_same_thread=False,isolation_level=None,timeout=10)
        if new:os.chmod(db,0o600)
        c.execute('PRAGMA journal_mode=WAL');c.execute('PRAGMA synchronous=FULL');c.execute('PRAGMA busy_timeout=10000')
        c.execute('CREATE TABLE IF NOT EXISTS docs(store TEXT NOT NULL,coll TEXT NOT NULL,k TEXT NOT NULL,v TEXT NOT NULL,'
                  'PRIMARY KEY(store,coll,k)) WITHOUT ROWID')
        c.execute('CREATE TABLE IF NOT EXISTS migrations(store TEXT PRIMARY KEY,source TEXT,at INTEGER,rows INTEGER)')
        hit=_conns[db]={'conn':c,'lock':threading.RLock(),'snap':0}
        return hit

def _dump(v):return json.dumps(v,separators=(',',':'),ensure_ascii=False)

class Store:
    def __init__(self,path,name=None,list_rows=()):
        """list_rows: top-level lists kept one row per item (chat messages, reports...), so adding one item writes one
        row. Other lists are one row each (PAC's long sign-in list is trimmed from the front, which would move every row)."""
        self.list_rows=set(list_rows)
        self.path=Path(path) if path else None
        self.name=name or (re.sub(r'^aa-','',self.path.stem) if self.path else '')
        self.db=sqlite_db(self.path) if self.path else None
        self._last={}

    @property
    def kind(self):return 'sqlite' if self.db else 'json'

    def load(self):
        """The stored data (dict) or None when there is none yet."""
        if not self.path:return None
        if not self.db:return json.loads(self.path.read_text()) if self.path.exists() else None
        h=_open(self.db);c=h['conn']
        with h['lock']:
            rows=c.execute('SELECT coll,k,v FROM docs WHERE store=? ORDER BY coll,k',(self.name,)).fetchall()
            done=c.execute('SELECT 1 FROM migrations WHERE store=?',(self.name,)).fetchone()
            if not rows and not done:
                data=json.loads(self.path.read_text()) if self.path.exists() else None
                n=self._write(data) if isinstance(data,dict) else 0
                c.execute('INSERT OR REPLACE INTO migrations VALUES(?,?,?,?)',(self.name,str(self.path) if data is not None else '',int(time.time()),n))
                if data is not None:
                    os.replace(self.path,str(self.path)+'.migrated')
                    print(f'datastore: {self.path.name} -> {DB_NAME} ({n} rows)',flush=True)
                return data
        data={}
        for coll,k,v in rows:
            if coll=='':
                if v==DICT_MARK:data.setdefault(k,{})
                elif v==LIST_MARK:data.setdefault(k,[])
                else:data[k]=json.loads(v)
            elif isinstance(data.get(coll),list):data[coll].append(json.loads(v))
            else:data.setdefault(coll,{})[k]=json.loads(v)
            self._last[(coll,k)]=v
        return data

    def save(self,data):
        if not self.path:return
        if not self.db:
            tmp=self.path.with_suffix('.tmp');tmp.write_text(json.dumps(data,indent=1));os.chmod(tmp,0o600);os.replace(tmp,self.path);return
        self._write(data)

    def _write(self,data):
        cur={}
        for name,val in data.items():
            if isinstance(val,dict):
                cur[('',name)]=DICT_MARK
                for k,v in val.items():cur[(name,str(k))]=_dump(v)
            elif isinstance(val,list) and name in self.list_rows:
                cur[('',name)]=LIST_MARK
                for i,v in enumerate(val):cur[(name,'%09d'%i)]=_dump(v)
            else:cur[('',name)]=_dump(val)
        h=_open(self.db);c=h['conn']
        with h['lock']:
            c.execute('BEGIN IMMEDIATE')
            try:
                up=[(self.name,coll,k,v) for (coll,k),v in cur.items() if self._last.get((coll,k))!=v]
                gone=[(self.name,coll,k) for (coll,k) in self._last.keys()-cur.keys()]
                if up:c.executemany('INSERT INTO docs(store,coll,k,v) VALUES(?,?,?,?) ON CONFLICT(store,coll,k) DO UPDATE SET v=excluded.v',up)
                if gone:c.executemany('DELETE FROM docs WHERE store=? AND coll=? AND k=?',gone)
                c.execute('COMMIT')
            except BaseException:
                c.execute('ROLLBACK');raise
            self._last=cur
            self._snapshot(h)
        return len(cur)

    def _snapshot(self,h):
        """Consistent copy for the file backup (aac-snapshot.db next to aac.db), at most every 6 hours."""
        now=time.time()
        if now-h['snap']<SNAPSHOT_EVERY:return
        h['snap']=now
        try:
            out=os.path.join(os.path.dirname(self.db),SNAPSHOT);tmp=out+'.tmp'
            if os.path.exists(tmp):os.remove(tmp)
            dst=sqlite3.connect(tmp);h['conn'].backup(dst);dst.close();os.chmod(tmp,0o600);os.replace(tmp,out)
        except Exception as e:print('datastore: snapshot failed',repr(e),flush=True)
