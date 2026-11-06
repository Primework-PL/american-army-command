"""Brute-force and abuse limits for the launcher API (docs/SECURITY.md). Standard library only, in memory (a restart
clears them, which is fine: they only have to slow an attacker down, the real defence is the password hash).

Sign-in: failed attempts are counted per address (and per address + account). Up to FREE failures in WINDOW seconds
are free; after that every further attempt from that address has to wait an exponentially growing delay (2, 4, 8 ... up
to MAX_DELAY seconds) counted from the last failure. Per account name (from any address) the allowance is larger
(ACCOUNT_FREE) and the delay short (ACCOUNT_MAX_DELAY), so a guesser spread over many addresses is slowed down but
nobody can lock a player out of his account for long by typing wrong passwords for him. A successful sign-in clears
that account's counters. A real player who mistypes a few times never notices.
Sign-up: at most REGISTER_PER_HOUR new accounts per address per hour and REGISTER_PER_DAY per day (each one costs a
600k-round password hash and a rewrite of the accounts file). Only accounts actually created count, so a player who
picks a taken name a few times is not held back; nginx limits the raw request rate (docs/SECURITY.md).
"""
import threading,time
FREE=5;WINDOW=900;MAX_DELAY=900;ACCOUNT_FREE=30;ACCOUNT_MAX_DELAY=60;REGISTER_PER_HOUR=2;REGISTER_PER_DAY=4   # owner, 6 Nov 2026: far fewer accounts per address (was 10 / 30)
class Limited(Exception):
 def __init__(self,retry_after):super().__init__(f'Too many attempts, try again in {int(retry_after)+1} s');self.retry_after=int(retry_after)+1
class AuthLimiter:
 def __init__(self,free=FREE,window=WINDOW,max_delay=MAX_DELAY):
  self.free=free;self.window=window;self.max_delay=max_delay;self.fails={};self.registers={};self.lock=threading.Lock()
 def _wait(self,key,now,free=None,max_delay=None):
  free=self.free if free is None else free;max_delay=self.max_delay if max_delay is None else max_delay
  f=[t for t in self.fails.get(key,[]) if now-t<self.window]
  if f:self.fails[key]=f
  else:self.fails.pop(key,None)
  if len(f)<free:return 0
  delay=min(max_delay,2**min(30,len(f)-free+1))
  return max(0,f[-1]+delay-now)
 def check(self,ip,name,now=None):
  """Raises Limited when this address or this account must wait before the next sign-in attempt."""
  now=now or time.time()
  with self.lock:
   n=str(name or '').lower()
   w=max(self._wait('ip:'+str(ip),now),self._wait('pair:'+str(ip)+'|'+n,now),self._wait('user:'+n,now,ACCOUNT_FREE,ACCOUNT_MAX_DELAY))
   if len(self.fails)>50000:self.fails.clear()  # memory bound under a distributed attack
  if w>0:raise Limited(w)
 def failed(self,ip,name,now=None):
  now=now or time.time()
  with self.lock:
   n=str(name or '').lower()
   for k in ('ip:'+str(ip),'pair:'+str(ip)+'|'+n,'user:'+n):self.fails.setdefault(k,[]).append(now);self.fails[k]=self.fails[k][-64:]
 def succeeded(self,ip,name):
  n=str(name or '').lower()
  with self.lock:self.fails.pop('user:'+n,None);self.fails.pop('pair:'+str(ip)+'|'+n,None)
 # Sign-in codes (POST /api/login-code/redeem): there is no account name to count against, so only per address, on
 # their own key ('code:'): FREE wrong codes in WINDOW, then the same exponential backoff as wrong passwords.
 def code_check(self,ip,now=None):
  now=now or time.time()
  with self.lock:
   w=self._wait('code:'+str(ip),now)
   if len(self.fails)>50000:self.fails.clear()
  if w>0:raise Limited(w)
 def code_failed(self,ip,now=None):
  with self.lock:k='code:'+str(ip);self.fails.setdefault(k,[]).append(now or time.time());self.fails[k]=self.fails[k][-64:]
 def register_check(self,ip,now=None):
  """Raises Limited when this address used up its hourly or daily allowance of new accounts."""
  now=now or time.time()
  with self.lock:
   r=[t for t in self.registers.get(ip,[]) if now-t<86400];hour=[t for t in r if now-t<3600]
   if r:self.registers[ip]=r
   else:self.registers.pop(ip,None)
  if len(hour)>=REGISTER_PER_HOUR:raise Limited(hour[0]+3600-now)
  if len(r)>=REGISTER_PER_DAY:raise Limited(r[0]+86400-now)
 def registered(self,ip,now=None):
  with self.lock:
   self.registers.setdefault(ip,[]).append(now or time.time())
   if len(self.registers)>50000:self.registers={ip:self.registers[ip]}
