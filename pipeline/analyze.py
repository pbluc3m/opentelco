#!/usr/bin/env python3
"""Compute the observatory metrics from the cloned histories.

Usage: python pipeline/analyze.py [--repos .cache/repos] [--cut YYYY-MM-DD] [--out data]

Method (same as in the accompanying article):
- Non-merge commits on all branches and tags, dated by committer date (UTC); de-duplicated by hash within a project.
- A project is abandoned if it has had no commits in the 365 days before the cut-off date.
- Commits are classified as 'ai' (explicit AI attribution: trailer, banner or AI-agent author; a lower bound),
  'bot' (automation bots) or 'human' (config/signals.yaml).
- Authors are counted by e-mail address, in memory only: no e-mail, name or hash is ever written.
Outputs: data/latest/*.json and data/history/<cut>.json (per-project summary, used to report weekly changes).
"""
import argparse, collections, datetime as dt, json, os, re, subprocess, yaml

ap = argparse.ArgumentParser()
ap.add_argument('--repos', default='.cache/repos'); ap.add_argument('--cut', default=None); ap.add_argument('--out', default='data')
a = ap.parse_args()
cut = dt.date.fromisoformat(a.cut) if a.cut else dt.datetime.now(dt.timezone.utc).date()
P = yaml.safe_load(open('projects.yaml'))
S = yaml.safe_load(open('config/signals.yaml'))
TRAILER = re.compile(r'^\s*' + S['ai_trailer_keys'] + r'\s*:.*' + S['ai_tools'], re.I | re.M)
BANNER = re.compile(S['ai_banner'], re.I); AGENT = re.compile(S['ai_agent'], re.I); BOT = re.compile(S['bot'], re.I)
SEP = '\x1e'
lo = dt.datetime(1995, 1, 1, tzinfo=dt.timezone.utc).timestamp()
hi = dt.datetime.combine(cut + dt.timedelta(days=1), dt.time(), tzinfo=dt.timezone.utc).timestamp()
day = lambda ts: dt.datetime.fromtimestamp(ts, dt.timezone.utc).date()
quarter = lambda d: f'{d.year}Q{(d.month - 1) // 3 + 1}'
FIRST_Q = 2016

def commits_of(urls):
    """hash -> (ts, author_key, cls). author_key only lives in memory."""
    seen = {}
    for url in urls:
        d = os.path.join(a.repos, url.split('://', 1)[1].removesuffix('.git') + '.git')
        if not os.path.isdir(d): print('missing clone:', url); continue
        o = subprocess.run(['git', '-C', d, 'log', '--all', '--no-merges', f'--format={SEP}%H%x09%ct%x09%ae%x09%an%x09%ce%x09%cn%n%B'],
                           capture_output=True, text=True, errors='replace').stdout
        for rec in o.split(SEP)[1:]:
            head, _, body = rec.partition('\n')
            h, ts, ae, an, ce, cn = (head.split('\t') + [''] * 6)[:6]
            if h in seen: continue
            ts = int(ts)
            if not lo <= ts < hi: continue
            who = ae + ' ' + an
            if TRAILER.search(body) or BANNER.search(body) or AGENT.search(who + ' ' + ce + ' ' + cn): c = 'ai'
            elif BOT.search(who): c = 'bot'
            else: c = 'human'
            seen[h] = (ts, ae.strip().lower(), c)
    return seen

projects, yearly_layer, mq = [], collections.defaultdict(collections.Counter), collections.defaultdict(collections.Counter)
total = 0
for p in P:
    cm = commits_of(p['repos']); total += len(cm)
    r = {k: p.get(k) for k in ('id', 'name', 'layer', 'segment', 'telco_specific', 'in_2016_review', 'foundation', 'lineage', 'successor') if p.get(k) is not None}
    r['repos'] = p['repos']
    if not cm:
        r.update(status='no-data', commits=0); projects.append(r); continue
    ds = [(day(ts), au, c) for ts, au, c in cm.values()]
    first, last = min(d for d, _, _ in ds), max(d for d, _, _ in ds)
    y = collections.Counter(d.year for d, _, _ in ds)
    w12 = [(d, au, c) for d, au, c in ds if (cut - d).days < 365]
    w90 = [(d, au, c) for d, au, c in ds if (cut - d).days < 91]
    in16 = {d.month for d, _, _ in ds if d.year == 2016}
    idle = (cut - last).days
    r.update(first_commit=first.isoformat(), last_commit=last.isoformat(), days_since_last=idle,
             status='active' if idle <= 365 else 'abandoned', commits=len(ds),
             commits_12m=len(w12), authors_12m=len({au for _, au, c in w12 if c == 'human'}),
             bot_12m=sum(c == 'bot' for _, _, c in w12), ai_12m=sum(c == 'ai' for _, _, c in w12),
             commits_90d=len(w90), ai_90d=sum(c == 'ai' for _, _, c in w90),
             active_2016=len(in16) >= 2, yearly={str(k): y[k] for k in sorted(y)})
    projects.append(r)
    for d, _, c in ds:
        yearly_layer[d.year][p['layer']] += 1
        if d.year >= FIRST_Q:
            mq[('telco' if p['telco_specific'] else 'general', quarter(d))][c] += 1
    print(f"{p['id']:24s} {len(ds):7d} commits  {r['status']}", flush=True)

byid = {r['id']: r for r in projects}
for r in projects:  # an abandoned project whose successor is active lives on
    s = r.get('successor')
    if r['status'] == 'abandoned' and s in byid and byid[s].get('status') == 'active': r['status'] = 'continued'

def share(sel, k_num, k_den):
    n = sum(r.get(k_num, 0) for r in projects if sel(r)); d = sum(r.get(k_den, 0) for r in projects if sel(r)); return round(100 * n / d, 1) if d else 0
cohort = [r for r in projects if r.get('in_2016_review')]
summary = dict(
    cut=cut.isoformat(), generated=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'),
    projects=len(projects), repositories=sum(len(r['repos']) for r in projects), commits=total,
    first_year=min(yearly_layer), active=sum(r['status'] == 'active' for r in projects),
    abandoned=sum(r['status'] == 'abandoned' for r in projects), continued=sum(r['status'] == 'continued' for r in projects),
    ai_share_90d_telco=share(lambda r: r.get('telco_specific'), 'ai_90d', 'commits_90d'),
    ai_share_90d_general=share(lambda r: not r.get('telco_specific'), 'ai_90d', 'commits_90d'),
    projects_with_ai_90d=sum(1 for r in projects if r.get('ai_90d')),
    cohort_2016=dict(n=len(cohort), **collections.Counter(r['status'] for r in cohort)))
layers = ['Network functions', 'Testing, emulation & labs', 'Orchestration & automation', 'Cloud platform & SDN', 'Packet processing', 'Radio hardware & SDR']
yl = dict(layers=layers, years=sorted(yearly_layer), values={L: [yearly_layer[y][L] for y in sorted(yearly_layer)] for L in layers})
qs = sorted({q for _, q in mq})
mqo = dict(quarters=qs, **{g: {c: [mq[(g, q)][c] for q in qs] for c in ('human', 'bot', 'ai')} for g in ('telco', 'general')})

os.makedirs(f'{a.out}/latest', exist_ok=True); os.makedirs(f'{a.out}/history', exist_ok=True)
def dump(path, obj): json.dump(obj, open(path, 'w'), indent=1, ensure_ascii=False)
dump(f'{a.out}/latest/projects.json', projects); dump(f'{a.out}/latest/summary.json', summary)
dump(f'{a.out}/latest/layers_yearly.json', yl); dump(f'{a.out}/latest/machine_quarterly.json', mqo)
dump(f'{a.out}/history/{cut.isoformat()}.json', {r['id']: {k: r.get(k) for k in ('status', 'last_commit', 'commits_12m', 'authors_12m', 'ai_12m')} for r in projects})
print(json.dumps(summary, indent=1))
