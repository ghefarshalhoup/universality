# Progress log

Newest first. Every session ends with an entry: what changed, what is open,
what to pick up next.

## 2026-12-03 — Session 3 (Codex, branching research and art direction)

**Changed**

- Reviewed `rel_001`–`rel_005` and `rel_011`–`rel_013` against opened studies.
  Verified `rel_001`, `002`, `004`, `005`, `011`, and `012` at their recorded
  levels. Retinal vessels–lightning is morphological. Delta channels and leaf
  xylem both distribute from an inlet. Both mathematical comparisons,
  `rel_003` and `rel_013`, remain candidates.
- Added 12 source records and confirmed four existing records. The register
  records the scope of each check, including cases limited to an abstract.
- Rewrote `search_terms` for all 14 branching systems, giving each three
  targeted queries. The collector tries them in order and can fill its per-source
  quota from the first hit set, so put the preferred subject and view first.
- Documented 20 individually licence-checked leads and a proposed eight-second
  morph in [branching-research.md](branching-research.md). The gallery collector
  and asset manifests remain as they were. Existing local candidates remain in
  Ghefar's checkout, and image promotion is a human review step.

**Tested**

- Ghefar's earlier generic `tree_roots` dry run returned 10 combined results
  with nothing written. The local checkout now contains 83 candidates from
  separate collection work.
- After a restricted-network attempt failed to resolve both providers, live
  dry runs compared query variants. The final `pattern branching --count 6
  --dry-run` returned 66 results across all 14 systems and wrote no records.
  `tree with exposed roots` returned six exposed-root photos from both providers
  combined, without the paintings or architecture in the generic run. The hand
  vessel search returned four, including the 1896 angiogram. Surface veins
  yielded one anatomy plate. Results elsewhere still include loosely related or
  off-topic material. The dry-run total counts results per system.
- The repository validator passes with 50 systems, 18 patterns, 28 relationships
  (6 verified), 26 sources (16 checked), and the unchanged committed manifests.
  The updated data also pass with the 83 existing local candidates loaded.

**Open and next**

- Compare the existing candidates with the shortlist in the Werkstatt. Ghefar
  can approve the two inputs for a matched still study. Render and show the
  first morph to five people before adding gallery features.
- A specimen-level comparison with standard DLA is still needed for `rel_003`.
  A common model or metric tested on measured arbors and crowns is still needed
  for `rel_013`.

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
