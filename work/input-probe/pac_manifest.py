"""Builds pac-manifest.json next to files.json: the SHA-256 of every game file players install (docs/PAC-PLAN.md,
layer 2). The desktop app compares the files it is about to start ArmyOps.exe with against it.

  python3 pac_manifest.py <game root>        e.g. /opt/aac/game-root (reads files.json + raw-files/, writes pac-manifest.json)

Re-run after any change under raw-files/ (with files.json). Files that are listed but missing are left out.
"""
import hashlib,json,os,sys,time

def build(root):
 sizes={}
 for name in ('files.json','files-extra.json'):
  p=os.path.join(root,name)
  if os.path.exists(p):
   with open(p) as f:sizes.update(json.load(f))
 out={};missing=0
 for rel,size in sorted(sizes.items()):
  p=os.path.join(root,'raw-files',*rel.split('/'))
  try:
   h=hashlib.sha256()
   with open(p,'rb') as f:
    for chunk in iter(lambda:f.read(1<<20),b''):h.update(chunk)
   out[rel]={'size':os.path.getsize(p),'sha256':h.hexdigest()}
  except OSError:missing+=1
 return {'format':1,'generated':int(time.time()),'files':out},missing

if __name__=='__main__':
 root=sys.argv[1] if len(sys.argv)>1 else '.'
 m,missing=build(root)
 tmp=os.path.join(root,'pac-manifest.json.tmp')
 with open(tmp,'w') as f:json.dump(m,f,separators=(',',':'))
 os.replace(tmp,os.path.join(root,'pac-manifest.json'))
 print(f"pac-manifest.json: {len(m['files'])} files, {missing} listed but missing")
