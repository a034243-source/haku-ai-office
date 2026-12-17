import sys,os,re
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
root=sys.argv[1]
class H(SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=root,**k)
    def end_headers(s): s.send_header('Cache-Control','no-store'); super().end_headers()
    def do_POST(s):
        n=os.path.basename(s.path)
        if not re.fullmatch(r'[a-z]+\.png',n): s.send_error(400); return
        open(os.path.join(root,'out',n),'wb').write(s.rfile.read(int(s.headers['Content-Length'])))
        s.send_response(200); s.end_headers(); s.wfile.write(b'ok')
    def log_message(s,*a): pass
ThreadingHTTPServer(('127.0.0.1',3211),H).serve_forever()
