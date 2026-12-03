# Decisions

Newest first. One line of reasoning each. Changing a decision means adding a
new row, not editing an old one.

| Date | Decision | Why |
| --- | --- | --- |
| 2026-12-03 | Werkstatt visual identity: cyanotype palette, Source Serif 4 + Atkinson Hyperlegible (bundled, OFL) | Grounded in the subject (Atkins' botanical sun prints, the X-ray convention) instead of generic dark-UI defaults; works offline. |
| 2026-12-03 | Numbers set in the serif | Atkinson's slashed zero made "10 mm" read as "1Ø mm"; Ø means diameter. |
| 2026-12-03 | Three modes: Explore, pair view, light table; the kinship line is the pair view's transition slider | The relationship is the content, so it gets the one bold element; review needed a dedicated, keyboard-first mode. |
| 2026-12-03 | `serve.py` gains POST /api/promote and /api/dismiss, guarded by a custom header, validated with rollback | Keep/drop from the browser without the terminal; a foreign page cannot trigger writes; a write can never leave the data invalid. |
| 2026-12-03 | Placeholders show a faint pattern mark and "No image yet", never a fake image of the system | The old identical tree sketches implied a sameness the kinship labels do not claim. |
| 2026-12-03 | Image collection via Openverse + Wikimedia Commons APIs into `creative/candidates.json`; promote/dismiss by hand | Keeps unreviewed material apart from the curated library; no downloads, so no media in Git. |
| 2026-12-03 | Accept only CC0, PD, CC BY, CC BY-SA by default; ND never; NC only with `--allow-nc` as `private_only` | Adaptations are the point of the project; NC blocks publishing. |
| 2026-12-03 | Assets gain `thumb_url`, `license_url` and engine `unknown`; systems gain `search_terms` | Thumbnails keep the gallery light; engine stays unknown until a person reviews the image. |
| 2026-12-03 | Gallery is plain HTML/CSS/JS with no build step; a stdlib Python server maps the external media folder | Runs on an older laptop; nothing to install but Python. React/TypeScript can come later if the app outgrows this. |
| 2026-12-03 | The 28 transitions from the Systems & Transitions sheet enter as `candidate` relationships | Their sources have not been verified yet. |
| 2026-12-03 | Media files live outside Git; `creative/assets.json` is the manifest | Keeps the repository small and avoids redistributing licensed images. |
| 2026-12-03 | Every generated asset records provenance (parents, prompt, model, date) | Lets the creative graph emerge from data later at the cost of one field now. |
| 2026-12-03 | Knowledge (`knowledge/`) and presentation (`creative/`) are separate files | Restyle the whole experience without touching the science. |
| 2026-12-03 | Kinship is one of four levels: mechanistic, functional, mathematical, morphological | One vocabulary before there are hundreds of links. |
| 2026-12-03 | A relationship is `verified` only with a source someone actually opened | AI checking AI is not verification. |
| 2026-12-03 | Kinship is not transitive; generated journeys label every hop | Prevents chains of rhymes from posing as discoveries. |
| 2026-12-03 | Scientific evidence establishes kinship; photography, AI, procedural code and simulation only communicate it | None of the visual engines is proof. |
| 2026-12-03 | Two tracks in parallel, with the five-person rule | Engineering is the comfortable track; the rule keeps the art moving. |
| 2026-12-03 | 3 hours per week, reduced scope, GitHub from day one | Protect the project's longevity over initial speed. |
| 2026-12-03 | Three spaces: Atlas, Werkstatt, Experience, on one data model | Research, practice and artwork stay connected. |
| 2026-11-30 | Morph the generator, not the geometry (for procedural transitions) | Topology differs between systems; shared generators make transitions continuous. |
| 2026-11-30 | First journey: body → vessels → roots → tree | Starts from something intimate; strongest functional kinship. |
