#!/usr/bin/env python3
"""Validate the Universality data contract.

Checks, in order:
  1. Every data file parses and matches its JSON Schema (needs `jsonschema`).
  2. Ids are unique within each file.
  3. Every reference points to something that exists
     (parents, patterns, relationship ends, sources, assets, journeys).
  4. Graph sanity: no part-of cycles, no self-links, no duplicate links.
  5. Evidence rules: a `verified` relationship cites a source with checked=true;
     a `rejected` one explains itself in its note.
  6. Media rules: NC licences are private_only; generated assets have provenance;
     files are referenced by path, never stored in the repository.

Exit code 0 = all good, 1 = errors. Warnings never fail the run.
Usage:  python scripts/validate.py [--quiet]
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

FILES = {
    "systems": ("knowledge/systems.json", "schemas/systems.schema.json"),
    "patterns": ("knowledge/patterns.json", "schemas/patterns.schema.json"),
    "relationships": ("knowledge/relationships.json", "schemas/relationships.schema.json"),
    "sources": ("knowledge/sources.json", "schemas/sources.schema.json"),
    "assets": ("creative/assets.json", "schemas/assets.schema.json"),
    "candidates": ("creative/candidates.json", "schemas/candidates.schema.json"),
    "visual": ("creative/visual.json", "schemas/visual.schema.json"),
    "journeys": ("creative/journeys.json", "schemas/journeys.schema.json"),
}

MEDIA_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".tif", ".tiff",
                    ".mp4", ".mov", ".webm", ".raw"}


class Report:
    def __init__(self) -> None:
        self.errors: list[str] = []
        self.warnings: list[str] = []

    def error(self, where: str, msg: str) -> None:
        self.errors.append(f"{where}: {msg}")

    def warn(self, where: str, msg: str) -> None:
        self.warnings.append(f"{where}: {msg}")


def load(report: Report) -> dict:
    data = {}
    for key, (path, _) in FILES.items():
        try:
            data[key] = json.loads((ROOT / path).read_text(encoding="utf-8"))
        except FileNotFoundError:
            report.error(path, "file is missing")
        except json.JSONDecodeError as exc:
            report.error(path, f"invalid JSON at line {exc.lineno}: {exc.msg}")
    return data


def check_schemas(data: dict, report: Report) -> None:
    try:
        from jsonschema import Draft202012Validator
        from referencing import Registry, Resource
    except ImportError:
        report.warn("schemas", "jsonschema not installed; skipping schema checks "
                    "(pip install -r requirements.txt)")
        return
    schemas = {k: json.loads((ROOT / sp).read_text(encoding="utf-8")) for k, (_, sp) in FILES.items()}
    registry = Registry().with_resources((s["$id"], Resource.from_contents(s)) for s in schemas.values())
    for key, (path, schema_path) in FILES.items():
        if key not in data:
            continue
        validator = Draft202012Validator(schemas[key], registry=registry)
        for err in sorted(validator.iter_errors(data[key]), key=lambda e: list(e.path)):
            loc = "/".join(str(p) for p in err.path) or "(root)"
            report.error(f"{path} {loc}", err.message)


def index(items: list, where: str, report: Report) -> dict:
    out = {}
    for item in items:
        iid = item.get("id")
        if iid in out:
            report.error(where, f"duplicate id '{iid}'")
        out[iid] = item
    return out


def check_references(data: dict, report: Report) -> None:
    systems = index(data.get("systems", {}).get("systems", []), "systems.json", report)
    patterns = index(data.get("patterns", {}).get("patterns", []), "patterns.json", report)
    rels = index(data.get("relationships", {}).get("relationships", []), "relationships.json", report)
    sources = index(data.get("sources", {}).get("sources", []), "sources.json", report)
    assets = index(data.get("assets", {}).get("assets", []), "assets.json", report)
    candidates = index(data.get("candidates", {}).get("candidates", []), "candidates.json", report)
    for cid in set(assets) & set(candidates):
        report.error("candidates.json", f"id '{cid}' is also in assets.json")
    journeys = data.get("journeys", {}).get("journeys", [])

    # Systems: parents and patterns exist; no part-of cycles.
    for sid, s in systems.items():
        where = f"systems.json {sid}"
        parent = s.get("parent")
        if parent is not None and parent not in systems:
            report.error(where, f"parent '{parent}' does not exist")
        for p in s.get("patterns", []):
            if p not in patterns:
                report.error(where, f"pattern '{p}' does not exist")
        scale = s.get("scale")
        if scale and scale["min_m"] > scale["max_m"]:
            report.error(where, "scale.min_m is larger than scale.max_m")
        seen, node = {sid}, parent
        while node is not None and node in systems:
            if node in seen:
                report.error(where, "part-of cycle through its parents")
                break
            seen.add(node)
            node = systems[node].get("parent")

    # Relationships: ends, pattern, sources, evidence rules, duplicates.
    pairs = {}
    for rid, r in rels.items():
        where = f"relationships.json {rid}"
        a, b, pat = r.get("source"), r.get("target"), r.get("pattern")
        for end in (a, b):
            if end not in systems:
                report.error(where, f"system '{end}' does not exist")
        if a == b:
            report.error(where, "links a system to itself")
        if pat not in patterns:
            report.error(where, f"pattern '{pat}' does not exist")
        else:
            for end in (a, b):
                if end in systems and pat not in systems[end].get("patterns", []):
                    report.warn(where, f"'{end}' does not list pattern '{pat}' in systems.json")
        key = (frozenset((a, b)), pat)
        if key in pairs:
            report.error(where, f"duplicates {pairs[key]} (same two systems, same pattern)")
        pairs[key] = rid
        for src in r.get("sources", []):
            if src not in sources:
                report.error(where, f"source '{src}' does not exist")
        status = r.get("status")
        if status == "verified":
            checked = [s for s in r.get("sources", []) if sources.get(s, {}).get("checked")]
            if not checked:
                report.error(where, "is 'verified' but cites no source with checked=true")
        if status == "rejected" and len(r.get("note", "").strip()) < 10:
            report.error(where, "is 'rejected' without a note explaining why")
        if r.get("verdict") == "rhyme_only" and r.get("kinship") != "morphological":
            report.warn(where, "verdict 'rhyme_only' but kinship is not 'morphological'")

    # Assets and candidates: systems, patterns, parents exist; licence and provenance rules.
    for fname, items in (("assets.json", assets), ("candidates.json", candidates)):
        for aid, a in items.items():
            where = f"{fname} {aid}"
            for s in a.get("systems", []):
                if s not in systems:
                    report.error(where, f"system '{s}' does not exist")
            for p in a.get("patterns", []):
                if p not in patterns:
                    report.error(where, f"pattern '{p}' does not exist")
            lic = a.get("license", "").upper()
            if "-ND" in lic:
                report.error(where, f"licence '{a.get('license')}' forbids adaptations (ND)")
            if "-NC" in lic and not a.get("private_only"):
                report.error(where, f"licence '{a.get('license')}' is non-commercial: set private_only to true")
            if a.get("private_only") and a.get("approved"):
                report.warn(where, "is private_only but approved for published work")
            prov = a.get("provenance")
            if prov:
                for parent in prov.get("parents", []):
                    if parent not in assets:
                        report.error(where, f"provenance parent '{parent}' does not exist in assets.json")
            f = a.get("file")
            if f and (ROOT / f).exists():
                report.error(where, f"file '{f}' resolves inside the repository; media belong in the external folder")

    # Journeys: every step refers to real things; moves are consistent.
    for j in journeys:
        jid = j.get("id")
        prev = None
        for i, step in enumerate(j.get("steps", [])):
            where = f"journeys.json {jid} step {i}"
            sys_id = step.get("system")
            if sys_id not in systems:
                report.error(where, f"system '{sys_id}' does not exist")
            rel = step.get("relationship")
            if rel is not None:
                if rel not in rels:
                    report.error(where, f"relationship '{rel}' does not exist")
                elif prev and {prev, sys_id} != {rels[rel]["source"], rels[rel]["target"]}:
                    report.error(where, f"relationship '{rel}' does not connect '{prev}' and '{sys_id}'")
            pat = step.get("pattern")
            if pat is not None and pat not in patterns:
                report.error(where, f"pattern '{pat}' does not exist")
            asset = step.get("asset")
            if asset is not None and asset not in assets:
                report.error(where, f"asset '{asset}' does not exist")
            move = step.get("move")
            if prev and sys_id in systems and prev in systems:
                if move == "scale_in" and systems[sys_id].get("parent") != prev:
                    report.warn(where, f"scale_in: '{sys_id}' is not a direct part of '{prev}'")
                if move == "scale_out" and systems[prev].get("parent") != sys_id:
                    report.warn(where, f"scale_out: '{sys_id}' is not the parent of '{prev}'")
                if move == "system" and rel is None:
                    report.error(where, "a 'system' move needs a relationship")
            if i == 0 and move != "start":
                report.warn(where, "first step is usually 'start'")
            prev = sys_id

    # Visual: pattern keys exist.
    for key in data.get("visual", {}).get("patterns", {}):
        if key not in patterns:
            report.error(f"visual.json patterns.{key}", "pattern does not exist")
    for key in data.get("visual", {}).get("systems", {}):
        if key not in systems:
            report.error(f"visual.json systems.{key}", "system does not exist")


def check_no_media_in_repo(report: Report) -> None:
    for path in ROOT.rglob("*"):
        if ".git" in path.parts:
            continue
        if path.suffix.lower() in MEDIA_EXTENSIONS:
            report.error(str(path.relative_to(ROOT)), "media file inside the repository (move it to the media folder)")


def summary(data: dict) -> str:
    rels = data.get("relationships", {}).get("relationships", [])
    by_status = {s: sum(1 for r in rels if r.get("status") == s) for s in ("candidate", "verified", "rejected")}
    srcs = data.get("sources", {}).get("sources", [])
    return (f"{len(data.get('systems', {}).get('systems', []))} systems · "
            f"{len(data.get('patterns', {}).get('patterns', []))} patterns · "
            f"{len(rels)} relationships ({by_status['verified']} verified, {by_status['candidate']} candidate, "
            f"{by_status['rejected']} rejected) · "
            f"{len(srcs)} sources ({sum(1 for s in srcs if s.get('checked'))} checked) · "
            f"{len(data.get('assets', {}).get('assets', []))} assets · "
            f"{len(data.get('candidates', {}).get('candidates', []))} candidates · "
            f"{len(data.get('journeys', {}).get('journeys', []))} journeys")


def run_checks() -> tuple[dict, Report]:
    """Run every check; used by main() and by the gallery's save endpoints."""
    report = Report()
    data = load(report)
    check_schemas(data, report)
    check_references(data, report)
    check_no_media_in_repo(report)
    return data, report


def main() -> int:
    quiet = "--quiet" in sys.argv
    data, report = run_checks()

    if not quiet:
        print(summary(data))
    for w in report.warnings:
        print(f"  warning  {w}")
    for e in report.errors:
        print(f"  ERROR    {e}")
    if report.errors:
        print(f"\n{len(report.errors)} error(s). Fix them before committing.")
        return 1
    print("OK — the data contract holds.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
