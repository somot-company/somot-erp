"""Private Unix-socket OCR service; images never leave this server."""
import base64
import json
import os
import signal
import socketserver
import stat
from pathlib import Path
from rapid_engine import RapidProofReader

MAX_REQUEST=22*1024*1024
reader=RapidProofReader()
class Handler(socketserver.StreamRequestHandler):
    def handle(self):
        self.connection.settimeout(30)
        try:
            line=self.rfile.readline(MAX_REQUEST+1)
            if len(line)>MAX_REQUEST or not line.endswith(b'\n'):raise ValueError('Request too large')
            request=json.loads(line)
            content=base64.b64decode(request['image'],validate=True)
            output={'result':reader.read(content)}
        except Exception:
            output={'error':'OCR processing failed; check image and worker health.'}
        self.wfile.write(json.dumps(output,ensure_ascii=False).encode()+b'\n')

if __name__=='__main__':
    runtime=Path(os.environ.get('XDG_RUNTIME_DIR','/run/user/%s'%os.getuid()))
    path=runtime/'somot-proof-rapid.sock'
    if path.exists():
        if not stat.S_ISSOCK(path.stat().st_mode):raise RuntimeError('Expected a Unix socket')
        path.unlink()
    with socketserver.UnixStreamServer(str(path),Handler) as server:
        path.chmod(0o600)
        server.serve_forever(poll_interval=.5)
