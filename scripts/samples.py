"""
Receives pictures from the page /lab/out and saves them. For the samples in the phone's list of widgets:

    python scripts/samples.py                      (leave it running)
    npm run web, then open /lab/out?save=http://127.0.0.1:8099
    (or on the emulator, in a build with EXPO_PUBLIC_LAB=1: mioamore://lab/out?save=http://10.0.2.2:8099)

Another folder as the first argument, to look at them first.
"""
import pathlib
import re
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = pathlib.Path(__file__).resolve().parent.parent
OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / 'modules/home-screen/android/src/main/res/drawable-nodpi'


class Save(BaseHTTPRequestHandler):
    # A phone keeps the line open for the next picture.
    protocol_version = 'HTTP/1.1'

    def do_POST(self):
        name = re.sub(r'[^a-z0-9_.-]', '_', self.path.lstrip('/').lower())
        data = self.rfile.read(int(self.headers['Content-Length']))
        OUT.mkdir(parents=True, exist_ok=True)
        (OUT / name).write_bytes(data)
        print(f'{name}: {len(data) // 1024} KB', flush=True)
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Content-Length', '0')
        self.end_headers()

    def log_message(self, *_):
        pass


print(f'saving to {OUT}', flush=True)
ThreadingHTTPServer(('127.0.0.1', 8099), Save).serve_forever()
