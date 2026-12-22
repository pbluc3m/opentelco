#!/usr/bin/env python3
"""Clone or update the commit history (no trees, no files) of every repository in projects.yaml.
Usage: python pipeline/fetch.py [--repos .cache/repos] [--jobs 8]"""
import argparse, os, subprocess, concurrent.futures as cf, yaml
ap = argparse.ArgumentParser(); ap.add_argument('--repos', default='.cache/repos'); ap.add_argument('--jobs', type=int, default=8)
a = ap.parse_args()
urls = sorted({u for p in yaml.safe_load(open('projects.yaml')) for u in p['repos']})
env = dict(os.environ, GIT_TERMINAL_PROMPT='0')
def path(url): return os.path.join(a.repos, url.split('://', 1)[1].removesuffix('.git') + '.git')
def one(url):
    d = path(url)
    try:
        if os.path.isdir(d):
            cmd = ['git', '-C', d, 'fetch', '-q', '--prune', '--filter=tree:0', 'origin', '+refs/heads/*:refs/heads/*', '+refs/tags/*:refs/tags/*']; tag = 'updated'
        else:
            os.makedirs(os.path.dirname(d), exist_ok=True)
            cmd = ['git', 'clone', '-q', '--bare', '--filter=tree:0', url, d]; tag = 'cloned'
        p = subprocess.run(cmd, env=env, capture_output=True, text=True, timeout=3600)
        if p.returncode:
            if tag == 'cloned': subprocess.run(['rm', '-rf', d])
            return f'FAIL {url}: {(p.stderr.strip().splitlines() or [p.returncode])[-1]}'
        return f'{tag} {url}'
    except subprocess.TimeoutExpired:
        return f'FAIL {url}: timeout'
fails = 0
with cf.ThreadPoolExecutor(a.jobs) as ex:
    for r in ex.map(one, urls):
        print(r, flush=True); fails += r.startswith('FAIL')
print(f'{len(urls)} repositories, {fails} failures')
