# Universality

*Diversity is what we perceive. Unity is what we discover.*
*Vielfalt nehmen wir wahr. Einheit entdecken wir.*

A personal artistic instrument for exploring recurring patterns across natural
systems — branching, spirals, networks, tessellations — and the transformations
between them. Not a startup, not a product: a growing knowledge graph, a visual
library and a small set of tools for composing experiences.

## Three spaces, one data model

| Space | Purpose | Status |
| --- | --- | --- |
| **Atlas** | Navigate systems, patterns and their kinship | Deferred (Phase III) |
| **Werkstatt** (Workshop) | Collect, compare, stylize and connect imagery | `app/`: Explore, pair view, light table |
| **Experience** | Finished interactive journeys | Phase II: one journey |

## Quick start

Requirements: Python 3.10+ and a browser. No build step, no Node.

```bash
pip install -r requirements.txt        # one dependency: jsonschema
python scripts/validate.py             # check the data contract
python scripts/serve.py                # open http://localhost:8000/app/
python scripts/serve.py --media ~/UniversalityMedia   # show your local images
```

On Windows, use `py` instead of `python` if `python` opens the Microsoft Store.

## Collecting reference images

`scripts/collect.py` searches Openverse and Wikimedia Commons for openly
licensed images and writes **candidates** to `creative/candidates.json`. Nothing
is downloaded: candidates point at remote images and thumbnails.

```bash
py scripts/collect.py search --system tree_roots --count 12
py scripts/collect.py search --system lightning --query "lightning strike night" --count 8
py scripts/collect.py pattern branching --count 6      # every branching system
py scripts/collect.py list --system tree_roots
py scripts/collect.py promote <candidate id>           # → creative/assets.json, approved=false
py scripts/collect.py dismiss <candidate id> --reason "off topic"
```

Only licences that allow adaptations are accepted (CC0, public domain, CC BY,
CC BY-SA). `--allow-nc` adds non-commercial images, marked `private_only`.
Duplicates are skipped across sources, across runs and against dismissed
images. Review candidates on the **light table** in the Werkstatt (`K` keep, `D` drop,
`S` or → skip, ← back). Open the source page to confirm licence and content
first. Keeping moves an image into the library; dropping remembers it so it
is never proposed again. The CLI `promote` and `dismiss` do the same.

## The Werkstatt

- **Explore:** systems by pattern, with a breadcrumb for scale and a trail of
  your walk. Open a system to see its kin.
- **Pair view:** two systems face each other. The kinship line is drawn in
  its level's style (solid, heavy, dashed, dotted) and is itself the slider
  that crossfades one image into the other. Pick which images to compare.
- **Light table:** review candidates one by one. Saving goes through
  `serve.py`, which validates every write and restores the files if the data
  contract would break.

Design: cyanotype (Anna Atkins' sun prints). Type: Source Serif 4 and
Atkinson Hyperlegible, bundled in `app/fonts/` under the SIL Open Font Licence.

## Repository layout

```
AGENTS.md            Rules every AI session reads first
docs/                Vision, roadmap, decisions, progress log
knowledge/           What is true: systems, patterns, relationships, sources
creative/            How it looks: assets, candidates, visual identity, journeys
schemas/             JSON Schemas — the data contract
scripts/             validate.py, serve.py, collect.py
app/                 The Werkstatt gallery (plain HTML/CSS/JS)
```

## Media live outside Git

Images and videos are **not** committed. They live in an external media folder
(backed up separately). `creative/assets.json` records each file's path,
source, licence and provenance. Point the server at that folder with `--media`.

## The four kinship levels

Every relationship between two systems carries exactly one of:

| Level | Shared | Example |
| --- | --- | --- |
| `mechanistic` | The generative process itself | Lightning → Lichtenberg figure |
| `functional` | Purpose or physical constraint | Blood vessels → roots |
| `mathematical` | Abstract structure or geometry | Honeycomb → basalt columns |
| `morphological` | Shape only (a poetic rhyme) | Hurricane → spiral galaxy |

Scientific evidence establishes the kinship. Visual engines only communicate it.
