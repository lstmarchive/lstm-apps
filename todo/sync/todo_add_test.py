#!/usr/bin/env python3
"""The CLI adds a task and does not print the sync URL or key."""
from __future__ import annotations

import json
import subprocess
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent
CLI = ROOT / 'todo_add.py'
SECRET = 'super-secret-key-xyz'
URL_HOST = 'script.google.com'


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        parsed = urlparse(self.path)
        self.server.got = parse_qs(parsed.query)  # type: ignore[attr-defined]
        body = json.dumps({
            'ok': True,
            'id': self.server.got.get('id', [''])[0],
            'duplicate': False,
        }).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'text/plain')
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        return


def main() -> int:
    server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        env = {
            'TODO_SYNC_URL': 'http://127.0.0.1:%d/exec' % port,
            'TODO_SYNC_KEY': SECRET,
            'PATH': '/usr/bin:/bin',
        }
        proc = subprocess.run(
            [sys.executable, str(CLI), '--tab', 'Oak Garms', '--list', 'Longer tasks',
             '--title', 'Call the factory', '--notes', 'Navy cloth'],
            env=env, capture_output=True, text=True, check=False,
        )
        combined = proc.stdout + proc.stderr
        assert proc.returncode == 0, combined
        assert proc.stdout.startswith('added '), proc.stdout
        assert SECRET not in combined
        assert '127.0.0.1' not in combined
        assert URL_HOST not in combined
        got = server.got  # type: ignore[attr-defined]
        assert got['tab'] == ['Oak Garms']
        assert got['list'] == ['longer']
        assert got['title'] == ['Call the factory']
        assert got['notes'] == ['Navy cloth']
        assert got['key'] == [SECRET]
        assert got['action'] == ['add']

        bad = subprocess.run(
            [sys.executable, str(CLI), '--tab', 'Oak Garms', '--list', 'weekly', '--title', 'Nope'],
            env=env, capture_output=True, text=True, check=False,
        )
        assert bad.returncode == 1
        assert SECRET not in (bad.stdout + bad.stderr)
        assert 'list must be today or longer' in bad.stderr
    finally:
        server.shutdown()
    print('todo_add_test.py: ok')
    return 0


if __name__ == '__main__':
    sys.exit(main())
