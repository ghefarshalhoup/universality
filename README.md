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
| **Werkstatt** (Workshop) | Collect, compare, stylize and connect imagery | Minimal gallery in `app/` |
| **Experience** | Finished interactive journeys | Phase II: one journey |

## Quick start

Requirements: Python 3.10+ and a browser. No build step, no Node.

```bash
pip install -r requirements.txt        # one dependency: jsonschema
python scripts/validate.py             # check the data contract
python scripts/serve.py                # open http://localhost:8000/app/
python scripts/serve.py --media ~/UniversalityMedia   # show your local images
```

## Repository layout

```
AGENTS.md            Rules every AI session reads first
docs/                Vision, roadmap, decisions, progress log
knowledge/           What is true: systems, patterns, relationships, sources
creative/            How it looks: assets manifest, visual identity, journeys
schemas/             JSON Schemas — the data contract
scripts/             validate.py, serve.py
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
