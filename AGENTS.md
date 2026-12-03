# AGENTS.md — read this first

Rules for every AI session (Claude, ChatGPT, Codex, others) working on this
repository. The repository is the project's shared memory: no conversation is
the sole keeper of important knowledge.

## Start and end of every session

1. **Start:** read `docs/progress.md` (latest entries) and `docs/decisions.md`.
2. **End:** add a dated entry to `docs/progress.md`: what changed, what is
   open, what the next session should pick up. New decisions go in
   `docs/decisions.md` with a one-line reason.
3. Run `python scripts/validate.py` before every commit. It must pass.

## Roles

| Who | Track | Owns |
| --- | --- | --- |
| Ghefar (human) | Creative director | Vision, taste, final approval of everything published |
| Claude / Codex | Engineering | `app/`, `scripts/`, `schemas/`, repository upkeep |
| ChatGPT | Research and art direction | Content of `knowledge/`, reference images, visual identity proposals |

Engineering does not invent scientific content. Research does not change
schemas without recording a decision. Either may propose; the human approves.

## The data contract

- `knowledge/` holds what is **true**: `systems.json`, `patterns.json`,
  `relationships.json`, `sources.json`.
- `creative/` holds how it **looks**: `assets.json` (media manifest),
  `visual.json` (art direction), `journeys.json` (sequences of moves).
- Never put colours, prompts or styling in `knowledge/`. Never put scientific
  claims in `creative/`.
- Ids are `snake_case`, unique, and never reused. Rename the `name`, not the `id`.

## Kinship — exactly four levels

`mechanistic` · `functional` · `mathematical` · `morphological`

No other values (not "structural", not "visual"). Each relationship gets the
**highest level the evidence supports**, never higher.

Kinship is **not transitive**: A↔B and B↔C say nothing about A↔C. Generated
journeys must label every hop with its own kinship level.

## Evidence rules

- New relationships start as `"status": "candidate"`.
- A relationship may be set to `"verified"` only when it cites at least one
  source in `sources.json` whose `checked` is `true`, meaning a person or a
  tool actually opened the page and confirmed it supports the claim.
- Never cite a source you have not opened. AI-proposed citations stay
  `"checked": false` until confirmed.
- `"rejected"` relationships stay in the file with a `note` explaining why, so
  the mistake is not proposed again.

## Media and licensing

- Image and video **files never go in Git.** They live in the external media
  folder; `creative/assets.json` records them.
- Every asset needs `source_url`, `license` and `credit`.
- Prefer open licences: CC0, public domain, CC BY, CC BY-SA. `CC BY-NC*` is
  allowed for private study only and must be marked `"private_only": true`.
- Every generated asset records `provenance`: parent assets, prompt, model,
  date. Generated images are artwork, never evidence.
- New reference images enter through `scripts/collect.py` as **candidates**
  (`creative/candidates.json`, always `approved: false`). Only the human
  promotes them to `assets.json` and sets `approved`. Do not hand-edit
  candidates into assets, and never re-add a dismissed image.
- Search API results are licence *claims*. Open the source page before
  promoting; Commons licences can be wrong for multi-licensed files.

## Engineering constraints

- Must run on an older laptop: no local AI inference, no heavy simulation, no
  build step. Plain HTML/CSS/JS in `app/`, Python standard library in
  `scripts/` (plus `jsonschema` for validation).
- Lazy-load images, prefer thumbnails, keep dependencies near zero.
- Scope is fixed by `docs/roadmap.md`. Anything beyond it goes to the
  "Deferred" list, not into the code.
