# Progress log

Newest first. Every session ends with an entry: what changed, what is open,
what to pick up next.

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
