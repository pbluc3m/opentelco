# Contributing

## Adding a project
A project can be added if it is:
1. **open source**, with a public version-control history (any public git host);
2. **relevant to build, operate or test a mobile network** (e.g., RAN, core, RAN control, IMS, network
   exposure, SIM/eSIM tools, testing and emulation, deployment recipes, orchestration), or a platform
   component specifically used for that purpose;
3. **more than a personal experiment**: e.g., used beyond its authors, or backed by an organization.

To add it, append an entry to [`projects.yaml`](projects.yaml):
```yaml
- id: core-myproject            # unique; prefix = area (ran, ric, core, ims, exp, sim, test, lab, orch, vim, virt, sdn, dp, hw)
  name: MyProject
  layer: Network functions      # see the list at the top of projects.yaml
  segment: Core network         # only for Network functions and Testing, emulation & labs
  telco_specific: true
  foundation: ...               # optional
  successor: ...                # optional: id of the project that continues it
  repos:
  - https://github.com/org/myproject.git
```
Do not set `in_2016_review` (it identifies the projects of the original 2016 snapshot).
The weekly update will include it; its full history is analyzed, not only the commits after it was added.

## Fixing data
If a project moved (e.g., to a new organization or foundation), add the new repository to `repos`
rather than replacing the old one, so that its history is kept; commits are de-duplicated by hash.

## Bot and AI patterns
The patterns are in [`config/signals.yaml`](config/signals.yaml). Pull requests that add new AI tools or
bots are welcome; please indicate an example commit.
