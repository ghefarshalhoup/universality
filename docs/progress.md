# Progress log

Newest first. Every session ends with an entry: what changed, what is open,
what to pick up next.

## 2026-12-03 — Session 3 (Claude, engineering + design)

**Changed**
- Werkstatt redesigned (see decisions): cyanotype identity, bundled fonts,
  three modes in the URL (`#mode=explore|pair|review`).
- Explore: pattern list, collapsible research filters, journeys, your walk;
  specimen plates; detail with scale breadcrumb, zoom-in parts, kin list.
- Pair view: stacked images crossfaded by the kinship-line slider, play and
  pause (reduced motion respected), swap sides, continue, evidence, image pickers.
- Light table: one candidate at a time, licence and source, keep/approve/drop
  with reason/skip, K/D/S/arrow keys, filmstrip, per-system filter.
- `serve.py`: save endpoints with header guard, validation and rollback.
  `collect.py` exposes `promote_ids()` / `dismiss_ids()`; `validate.py`
  exposes `run_checks()`.

**Tested**
- Screenshots of every mode, desktop and phone width, two critique passes
  (fixed: slashed zeros, thin pair line, mobile header overflow).
- Contrast: body text 11.6:1, secondary 5.7:1, signal 6.8:1 on the ground colour.
- Endpoints: guard refuses foreign requests, bad input rejected, rollback
  restores files when the contract would break, keyboard keep works.
- Collector tests and validator pass.

**Next**
- Ghefar: first live collection run, then review on the light table.
- Five-person rule now applies: show the vessel → root pair view to five
  people before adding Werkstatt features.
- Note: the cyanotype palette styles the Werkstatt tool only.
  `creative/visual.json` (the artwork's identity) is untouched and still a
  draft for the art direction track.

## 2026-12-03 — Session 2 (Claude, engineering)

**Changed**
- `scripts/collect.py`: search Openverse and Wikimedia Commons per system or
  per pattern; licence filter; duplicate detection (URL, source page,
  Commons file name, dismissed list); `list`, `promote`, `dismiss`.
- `creative/candidates.json` + `schemas/candidates.schema.json`.
- Schemas: assets `thumb_url`, `license_url`, engine `unknown`; systems
  `search_terms` (filled for the 14 branching systems).
- Validator checks candidates (cross-file schema refs, ND/NC rules, id clashes).
- Gallery shows candidates per system and uses thumbnails for cards.

**Tested**
- Offline only, with recorded-shape API responses: the cloud workspace cannot
  reach the APIs. The first real run on the laptop is the live test.

**Next**
- Ghefar: `py scripts/collect.py pattern branching --count 6`, review in the
  gallery, promote the best ~20, dismiss the rest.
- Research track: check licences on promoted images; verify branching sources.

## 2026-12-03 — Session 1 (Claude, engineering)

**Changed**
- Repository scaffold, `AGENTS.md`, docs.
- JSON Schemas for all seven data files (`schemas/`).
- Seed data: 50 systems, 18 patterns, 28 candidate relationships, 14 sources
  (all `checked: false`), a first-journey draft, a draft visual identity.
- `scripts/validate.py` (schemas + references + evidence + licence rules).
- `scripts/serve.py` and the Werkstatt gallery in `app/`.

**Open**
- No relationship is verified yet: every source needs opening and confirming.
- `creative/assets.json` is empty: no reference images collected yet.
- `creative/visual.json` is a placeholder, waiting for the art direction track.

**Next**
- Research track (ChatGPT): verify sources for the branching relationships
  (`rel_001`–`rel_005`, `rel_011`–`rel_013`); collect the first 20 licensed
  reference images into the media folder and add them to `assets.json`.
- Engineering track: wait for real assets before adding gallery features
  (five-person rule).
