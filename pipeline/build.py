#!/usr/bin/env python3
"""Assemble the static site in _site/: the web/ files plus data/latest/*.json, and the list of
changes since the previous weekly snapshot (data/latest/changes.json).
Usage: python pipeline/build.py"""
import glob, json, os, shutil
hist = sorted(glob.glob('data/history/*.json'))
changes = dict(since=None, to=None, items=[])
if hist:
    cur = json.load(open(hist[-1])); changes['to'] = os.path.basename(hist[-1])[:-5]
    if len(hist) > 1:
        prev = json.load(open(hist[-2])); changes['since'] = os.path.basename(hist[-2])[:-5]
        for pid, r in cur.items():
            p = prev.get(pid)
            if p is None: changes['items'].append(dict(id=pid, kind='added'))
            elif p.get('status') != r.get('status'): changes['items'].append(dict(id=pid, kind='status', before=p.get('status'), after=r.get('status')))
        for pid in prev:
            if pid not in cur: changes['items'].append(dict(id=pid, kind='removed'))
json.dump(changes, open('data/latest/changes.json', 'w'), indent=1)
shutil.rmtree('_site', ignore_errors=True)
shutil.copytree('web', '_site')
shutil.copytree('data/latest', '_site/data')
for f in ('projects.yaml', 'LICENSE', 'LICENSE-DATA'):
    if os.path.exists(f): shutil.copy(f, '_site/')
print('site built in _site/;', len(changes['items']), 'changes since', changes['since'])
