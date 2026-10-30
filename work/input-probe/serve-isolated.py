"""Local-only development server with isolation required by worker waits."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
import argparse,json,re
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(Path(__file__).resolve().parent),**kwargs)
 def do_POST(self):
  if self.path!='/__test-result':self.send_error(404);return
  try:
   length=int(self.headers.get('Content-Length','0'))
   if not 0<length<=1048576:raise ValueError('Invalid report size')
   result=json.loads(self.rfile.read(length))
   run_id=result.get('runId','')
   if not re.fullmatch(r'[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}',run_id):raise ValueError('Invalid run ID')
   if result.get('status') not in ['RUNNING','PARTIAL','FAIL','PASS']:raise ValueError('Invalid status')
   destination=Path(__file__).resolve().parents[2]/'outputs'/('browser-init-'+run_id+'.json')
   destination.write_text(json.dumps(result,indent=2)+'\n')
  except (ValueError,TypeError,AttributeError) as error:self.send_error(400,str(error));return
  self.send_response(204);self.end_headers()
 def end_headers(self):
  self.send_header('Cross-Origin-Opener-Policy','same-origin')
  self.send_header('Cross-Origin-Embedder-Policy','require-corp')
  self.send_header('Cache-Control','no-store')
  super().end_headers()
if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=8766);args=parser.parse_args()
 print(f'http://127.0.0.1:{args.port}/gpu-init.html',flush=True)
 ThreadingHTTPServer(('127.0.0.1',args.port),Handler).serve_forever()
