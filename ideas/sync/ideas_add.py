#!/usr/bin/env python3
"""Add one Oak Ideas idea. Stdlib only.

The web app URL and key come from the environment or a config file.
They are never printed. A successful run prints "added <id>" only.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
import uuid


CATEGORIES = {
    'growth': 'growth',
    'problem solving': 'problem-solving',
    'social media': 'social-media',
}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description='Add an idea to Oak Ideas.')
    parser.add_argument('--category', required=True, help='Growth, Problem Solving, or Social Media')
    parser.add_argument('--title', required=True)
    parser.add_argument('--note', default='')
    parser.add_argument('--by', required=True, help='Luca or Theo')
    parser.add_argument('--config', default='', help='File with the sync link, or url= and key= lines')
    args = parser.parse_args(argv)

    try:
        url, key = load_credentials(args.config)
    except ValueError as err:
        return fail(str(err))

    category = canonical_category(args.category)
    title = ' '.join(args.title.split())
    by = canonical_person(args.by)
    if not category:
        return fail('category must be Growth, Problem Solving or Social Media')
    if not title:
        return fail('title is required')
    if len(title) > 300:
        return fail('title is too long')
    if not by:
        return fail('by must be Luca or Theo')
    note = args.note.strip()
    if len(note) > 2000:
        return fail('note is too long')

    idea_id = str(uuid.uuid4())
    params = {
        'action': 'add',
        'key': key,
        'id': idea_id,
        'category': category,
        'title': title,
        'note': note,
        'by': by,
    }
    query = urllib.parse.urlencode(params)
    target = url + ('&' if '?' in url else '?') + query
    if len(target) > 7000:
        return fail('note is too long')

    req = urllib.request.Request(target, method='GET')
    try:
        with urllib.request.urlopen(req, timeout=60) as res:
            raw = res.read().decode('utf-8')
    except urllib.error.HTTPError as err:
        return fail('sync failed: HTTP ' + str(err.code))
    except urllib.error.URLError:
        return fail('sync failed: could not reach the sync service')

    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        return fail('sync failed: the sync service did not return JSON')
    if not isinstance(data, dict) or data.get('ok') is not True:
        message = data.get('error') if isinstance(data, dict) else ''
        return fail(public_error(str(message or 'rejected'), key))
    returned = str(data.get('id') or idea_id)
    print('added ' + returned)
    return 0


def canonical_category(value: str) -> str:
    text = ' '.join(value.strip().lower().replace('-', ' ').replace('_', ' ').split())
    return CATEGORIES.get(text, '')


def canonical_person(value: str) -> str:
    text = value.strip().lower()
    if text in ('luca', 'theo'):
        return text
    return ''


def load_credentials(path: str) -> tuple[str, str]:
    if path:
        with open(path, 'r', encoding='utf-8') as handle:
            text = handle.read()
        return parse_link(text)
    link = os.environ.get('IDEAS_SYNC_LINK', '').strip()
    if link:
        return parse_link(link)
    url = os.environ.get('IDEAS_SYNC_URL', '').strip()
    key = os.environ.get('IDEAS_SYNC_KEY', '').strip()
    if not url or not key:
        raise ValueError('set IDEAS_SYNC_URL and IDEAS_SYNC_KEY, or pass --config')
    return parse_link(url + '#' + key)


def parse_link(text: str) -> tuple[str, str]:
    raw = text.strip()
    if raw.lower().startswith('sync='):
        raw = raw[5:].strip()
    try:
        decoded = urllib.parse.unquote(raw)
    except Exception:
        decoded = raw
    if decoded.lower().startswith('https://') or decoded.lower().startswith('http://'):
        raw = decoded.strip()
    lines = [line.strip() for line in raw.splitlines() if line.strip()]
    url = ''
    key = ''
    if len(lines) >= 2 and '://' in lines[0] and '://' not in lines[1]:
        url = lines[0].split('=', 1)[-1].strip() if lines[0].split('=', 1)[0].lower() in ('url', 'ideas_sync_url') else lines[0]
        second = lines[1]
        key = second.split('=', 1)[-1].strip() if '=' in second else second
    elif '|' in raw:
        url, key = [part.strip() for part in raw.split('|', 1)]
    else:
        if '#' in raw:
            url, frag = raw.split('#', 1)
            key = frag[4:] if frag.startswith('key=') else frag
        else:
            url = raw
        parsed = urllib.parse.urlparse(url)
        qs = urllib.parse.parse_qs(parsed.query)
        if not key and 'key' in qs:
            key = qs['key'][0]
        url = urllib.parse.urlunparse(parsed._replace(query='', fragment=''))
    url = url.strip().rstrip('/')
    key = urllib.parse.unquote(key.strip())
    if not acceptable_url(url) or not valid_key(key):
        raise ValueError('the sync link must be the web app URL and the key')
    return url, key


def acceptable_url(url: str) -> bool:
    parsed = urllib.parse.urlparse(url)
    path = parsed.path.rstrip('/')
    if parsed.scheme == 'https' and parsed.netloc == 'script.google.com' and path.startswith('/macros/s/') and path.endswith('/exec'):
        return True
    host = parsed.hostname or ''
    if parsed.scheme == 'http' and host in ('127.0.0.1', 'localhost') and path.endswith('/exec'):
        return True
    return False


def valid_key(key: str) -> bool:
    if len(key) < 8 or len(key) > 200:
        return False
    return all(ch.isalnum() or ch in '_-' for ch in key)


def public_error(message: str, secret: str) -> str:
    text = (message or 'rejected').strip()
    if secret and secret in text:
        text = text.replace(secret, '')
    if 'http://' in text or 'https://' in text:
        return 'sync failed'
    return 'sync failed: ' + text[:180]


def fail(message: str) -> int:
    print(message, file=sys.stderr)
    return 1


if __name__ == '__main__':
    sys.exit(main())
