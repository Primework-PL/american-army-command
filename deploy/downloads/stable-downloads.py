#!/usr/bin/env python3
"""Manual run of the stable download names (the backend does it every 5 minutes by itself since 7 Nov 2026):
  python3 /opt/aac/bin/stable-downloads.py [downloads dir]
Logic: work/input-probe/stable_downloads.py (copied to /opt/aac/repo/work/input-probe on the VDS)."""
import sys,os
sys.path.insert(0,'/opt/aac/repo/work/input-probe');sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','work','input-probe'))
import stable_downloads
acts=stable_downloads.run(sys.argv[1] if len(sys.argv)>1 else stable_downloads.DEFAULT_DIR)
if not acts:print('no change')
