# Open Telco Observatory

**Can we build a mobile network with open components?** This observatory tracks the open-source projects
that make it possible (RAN, core, RAN control, IMS, network exposure, testing, orchestration and the
platforms underneath), and updates their activity, survival and AI attribution every week.

**Website:** https://pbluc3m.github.io/opentelco/

## What it measures
For each project in [`projects.yaml`](projects.yaml) we retrieve the commit history of its repositories
(no file contents) and compute, every Monday:
- activity: non-merge commits on all branches, per year and in the last 12 months, and number of authors;
- status: a project is *abandoned* after 12 months without commits, and *continued* if its successor is active;
- who signs the commits: automation bots vs. commits that explicitly credit an AI tool (a lower bound,
  see [`config/signals.yaml`](config/signals.yaml)).

Authors are counted by e-mail address in memory only: no e-mail, name or hash is published.
Commits are a proxy of development effort, not of quality or adoption.

## Add or fix a project
See [CONTRIBUTING.md](CONTRIBUTING.md). In short: edit `projects.yaml` and open a pull request.

## Run it locally
```sh
python -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python pipeline/fetch.py          # clone/update histories into .cache/repos (~1 GB)
.venv/bin/python pipeline/analyze.py        # metrics -> data/latest, data/history
.venv/bin/python pipeline/build.py          # static site -> _site/
python -m http.server -d _site
```

## Origin
The observatory extends a ten-year retrospective of the open-source projects that we reviewed in 2016
(`in_2016_review: true`). The data used in the article are a frozen snapshot of this repository
(DOI to be added).

## Licenses
Code: [MIT](LICENSE). Data (`data/`, `projects.yaml`): [CC BY 4.0](LICENSE-DATA).
Please cite as indicated in [CITATION.cff](CITATION.cff).

## Authors
Pablo Serrano (Universidad Carlos III de Madrid), Andres Garcia-Saavedra, Yan Grunenberger.
