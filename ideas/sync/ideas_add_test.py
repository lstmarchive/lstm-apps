#!/usr/bin/env python3
"""The CLI adds an idea and does not print the sync URL or key."""
from __future__ import annotations

import json
import subprocess
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent
CLI = ROOT / 'ideas_add.py'
SECRET = 'super-secret-key-xyz'
URL_HOST = 'script.google.com'


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        parsed = urlparse(self.path)
        self.server.got = parse_qs(parsed.query, keep_blank_values=True)  # type: ignore[attr-defined]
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


def run(server, args, env):
    return subprocess.run(
        [sys.executable, str(CLI)] + args,
        env=env, capture_output=True, text=True, check=False,
    )


def main() -> int:
    server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        env = {
            'IDEAS_SYNC_URL': 'http://127.0.0.1:%d/exec' % port,
            'IDEAS_SYNC_KEY': SECRET,
            'PATH': '/usr/bin:/bin',
        }
        cases = [
            (['--category', 'Growth', '--title', 'Buy more Carhartt', '--note', 'Navy', '--by', 'Luca'],
             'growth', 'luca', 'Buy more Carhartt', 'Navy'),
            (['--category', 'Problem Solving', '--title', 'Fix the photos', '--by', 'Theo'],
             'problem-solving', 'theo', 'Fix the photos', ''),
            (['--category', 'Social Media', '--title', 'Post the depot run', '--note', 'Tuesday', '--by', 'luca'],
             'social-media', 'luca', 'Post the depot run', 'Tuesday'),
        ]
        for args, category, by, title, note in cases:
            proc = run(server, args, env)
            combined = proc.stdout + proc.stderr
            assert proc.returncode == 0, combined
            assert proc.stdout.startswith('added '), proc.stdout
            assert proc.stdout.strip().startswith('added ')
            assert '\n' not in proc.stdout.strip()
            assert SECRET not in combined
            assert '127.0.0.1' not in combined
            assert URL_HOST not in combined
            got = server.got  # type: ignore[attr-defined]
            assert got['category'] == [category], got
            assert got['by'] == [by]
            assert got['title'] == [title]
            assert got['note'] == [note]
            assert got['key'] == [SECRET]
            assert got['action'] == ['add']
            idea_id = proc.stdout.strip().split(' ', 1)[1]
            assert got['id'] == [idea_id]

        bad = run(server, ['--category', 'Sourcing', '--title', 'Nope', '--by', 'Luca'], env)
        assert bad.returncode == 1
        assert SECRET not in (bad.stdout + bad.stderr)
        assert 'Growth, Problem Solving or Social Media' in bad.stderr

        who = run(server, ['--category', 'Growth', '--title', 'Nope', '--by', 'Sam'], env)
        assert who.returncode == 1
        assert 'Luca or Theo' in who.stderr
        assert SECRET not in (who.stdout + who.stderr)
    finally:
        server.shutdown()
    print('ideas_add_test.py: ok')
    return 0


if __name__ == '__main__':
    sys.exit(main())
