#!/usr/bin/env python3
"""Collect candidate reference images from Openverse and Wikimedia Commons.

Standard library only. Nothing is downloaded: candidates point at remote
image URLs and thumbnails, so no media ever lands in the repository.

Commands
  search    Find images for one system
            py scripts/collect.py search --system tree_roots --count 12
            py scripts/collect.py search --system lightning --query "lightning strike night" --count 8
  pattern   Run `search` for every system that has a pattern (start with branching)
            py scripts/collect.py pattern branching --count 6
  list      Show candidates, optionally for one system
            py scripts/collect.py list --system tree_roots
  promote   Move reviewed candidates into creative/assets.json (still approved=false
            unless you pass --approve)
            py scripts/collect.py promote cand_tree_roots_commons_1a2b3c4d
  dismiss   Remove candidates and remember them so they are never proposed again
            py scripts/collect.py dismiss cand_tree_roots_openverse_9f8e7d6c

Licences
  Only licences that permit adaptations are accepted: CC0, Public Domain,
  CC BY, CC BY-SA. No-derivatives (ND) licences are always rejected.
  --allow-nc also accepts non-commercial licences, marked private_only=true
  (study only, never in published work — see AGENTS.md).
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import html
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SYSTEMS = ROOT / "knowledge" / "systems.json"
ASSETS = ROOT / "creative" / "assets.json"
CANDIDATES = ROOT / "creative" / "candidates.json"

USER_AGENT = "UniversalityCollector/0.1 (https://github.com/ghefarshalhoup/universality; personal art research)"
OPENVERSE = "https://api.openverse.org/v1/images/"
COMMONS = "https://commons.wikimedia.org/w/api.php"
TIMEOUT = 25


# ---------------------------------------------------------------- HTTP

def http_get_json(url: str, params: dict) -> dict:
    """GET a JSON document. One polite retry on rate limiting."""
    full = f"{url}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(full, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    for attempt in range(2):
        try:
            with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            if exc.code == 429 and attempt == 0:
                wait = int(exc.headers.get("Retry-After", "10") or 10)
                print(f"    rate limited, waiting {wait}s …")
                time.sleep(min(wait, 60))
                continue
            raise
    raise RuntimeError("unreachable")


# ---------------------------------------------------------------- licences

def normalize_license(code: str | None, version: str | None = None) -> str | None:
    """Return an SPDX-like id (CC-BY-SA-4.0, CC0-1.0, PD) or None if unknown."""
    if not code:
        return None
    c = code.strip().lower().replace("_", "-")
    if c in {"cc0", "cc-zero", "cc0-1.0"} or c.startswith("cc0"):
        return "CC0-1.0"
    if c in {"pdm", "pd", "public domain", "public-domain"} or c.startswith("pd-") or "public domain" in c:
        return "PD"
    c = re.sub(r"^cc[ -]", "", c)
    m = re.match(r"^(by(?:-nc)?(?:-sa|-nd)?)(?:[ -]?([\d.]+))?", c.replace(" ", "-"))
    if not m:
        return None
    ver = m.group(2) or (version or "").strip() or None
    base = "CC-" + m.group(1).upper()
    return f"{base}-{ver}" if ver else base


def license_ok(lic: str | None, allow_nc: bool) -> tuple[bool, bool]:
    """(accepted, private_only)."""
    if lic is None:
        return False, False
    if "-ND" in lic:
        return False, False
    if "-NC" in lic:
        return (True, True) if allow_nc else (False, False)
    return True, False


# ---------------------------------------------------------------- dedup

def norm_url(u: str | None) -> str | None:
    if not u:
        return None
    p = urllib.parse.urlsplit(u.strip())
    return urllib.parse.urlunsplit((p.scheme.lower().replace("http", "https", 1) if p.scheme == "http" else p.scheme.lower(),
                                    p.netloc.lower(), p.path.rstrip("/"), "", ""))


def commons_filename(u: str | None) -> str | None:
    """'File:Lightning_over_Oradea.jpg' style key for anything hosted on Wikimedia."""
    if not u:
        return None
    p = urllib.parse.urlsplit(u)
    if "wikimedia.org" not in p.netloc and "wikipedia.org" not in p.netloc:
        return None
    path = urllib.parse.unquote(p.path)
    if "/File:" in path:
        name = path.split("/File:", 1)[1]
    elif "upload.wikimedia.org" in p.netloc:
        parts = path.split("/")
        name = parts[-2] if "/thumb/" in path and len(parts) > 2 else parts[-1]
    else:
        return None
    return "file:" + name.replace(" ", "_").lower()


def keys_for(record: dict) -> set[str]:
    keys = set()
    for field in ("url", "source_url"):
        u = record.get(field)
        for k in (norm_url(u), commons_filename(u)):
            if k:
                keys.add(k)
    # A Commons thumbnail names its original file, so it identifies the image too.
    k = commons_filename(record.get("thumb_url"))
    if k:
        keys.add(k)
    return keys


# ---------------------------------------------------------------- sources

def search_openverse(query: str, want: int, allow_nc: bool) -> list[dict]:
    licenses = "cc0,pdm,by,by-sa" + (",by-nc,by-nc-sa" if allow_nc else "")
    out, page = [], 1
    while len(out) < want and page <= 5:
        data = http_get_json(OPENVERSE, {"q": query, "license": licenses, "page_size": 20, "page": page,
                                         "mature": "false"})
        results = data.get("results", [])
        for r in results:
            lic = normalize_license(r.get("license"), r.get("license_version"))
            ok, private = license_ok(lic, allow_nc)
            if not ok or not r.get("url"):
                continue
            creator = (r.get("creator") or "unknown creator").strip()
            provider = r.get("source") or r.get("provider") or "openverse"
            out.append({
                "source": "openverse",
                "title": (r.get("title") or "untitled").strip()[:200],
                "url": r["url"],
                "thumb_url": r.get("thumbnail"),
                "source_url": r.get("foreign_landing_url") or r["url"],
                "license": lic,
                "license_url": r.get("license_url"),
                "credit": f"{creator} ({provider}, via Openverse)",
                "private_only": private,
            })
        if not results or page >= int(data.get("page_count", page)):
            break
        page += 1
    return out


def _strip_html(s: str | None) -> str:
    return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()


def search_commons(query: str, want: int, allow_nc: bool) -> list[dict]:
    out, offset = [], 0
    while len(out) < want and offset < 250:
        params = {
            "action": "query", "format": "json", "formatversion": "2",
            "generator": "search", "gsrsearch": f"{query} filetype:bitmap", "gsrnamespace": 6,
            "gsrlimit": 40, "gsroffset": offset,
            "prop": "imageinfo", "iiprop": "url|extmetadata|mime", "iiurlwidth": 480,
        }
        data = http_get_json(COMMONS, params)
        pages = sorted(data.get("query", {}).get("pages", []), key=lambda p: p.get("index", 0))
        for p in pages:
            info = (p.get("imageinfo") or [{}])[0]
            meta = info.get("extmetadata", {})
            val = lambda k: (meta.get(k) or {}).get("value")
            lic = normalize_license(val("LicenseShortName")) or normalize_license(val("License"))
            ok, private = license_ok(lic, allow_nc)
            if not ok or not info.get("url") or not str(info.get("mime", "image/")).startswith("image/"):
                continue
            artist = _strip_html(val("Artist")) or _strip_html(val("Credit")) or "unknown creator"
            title = _strip_html(val("ObjectName")) or p.get("title", "").removeprefix("File:")
            out.append({
                "source": "commons",
                "title": title[:200] or "untitled",
                "url": info["url"],
                "thumb_url": info.get("thumburl"),
                "source_url": info.get("descriptionurl") or info["url"],
                "license": lic,
                "license_url": val("LicenseUrl"),
                "credit": f"{artist[:150]} (Wikimedia Commons)",
                "private_only": private,
            })
        cont = data.get("continue", {}).get("gsroffset")
        if cont is None:
            break
        offset = int(cont)
    return out


SOURCES = {"openverse": search_openverse, "commons": search_commons}


# ---------------------------------------------------------------- files

def read_json(path: Path, default: dict) -> dict:
    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path: Path, obj: dict) -> None:
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def load_state():
    systems = {s["id"]: s for s in read_json(SYSTEMS, {"systems": []})["systems"]}
    assets = read_json(ASSETS, {"schema_version": 1, "assets": []})
    cands = read_json(CANDIDATES, {"schema_version": 1, "candidates": [], "dismissed": []})
    cands.setdefault("candidates", []); cands.setdefault("dismissed", [])
    return systems, assets, cands


def known_keys(assets: dict, cands: dict) -> set[str]:
    keys = set()
    for rec in assets["assets"] + cands["candidates"]:
        keys |= keys_for(rec)
    for d in cands["dismissed"]:
        keys |= keys_for(d)
    return keys


def candidate_id(system_id: str, source: str, source_url: str) -> str:
    h = hashlib.sha1(source_url.encode("utf-8")).hexdigest()[:8]
    return f"cand_{system_id}_{source}_{h}"


def to_record(hit: dict, system: dict, pattern: str | None, query: str) -> dict:
    today = dt.date.today().isoformat()
    rec = {
        "id": candidate_id(system["id"], hit["source"], hit["source_url"]),
        "kind": "reference",
        "engine": "unknown",
        "file": None,
        "url": hit["url"],
        "thumb_url": hit["thumb_url"],
        "title": hit["title"],
        "systems": [system["id"]],
        "patterns": [pattern] if pattern else list(system.get("patterns", []))[:1],
        "source_url": hit["source_url"],
        "license": hit["license"],
        "license_url": hit["license_url"],
        "credit": hit["credit"],
        "private_only": hit["private_only"],
        "approved": False,
        "notes": f"Candidate from {hit['source']} for query '{query}' on {today}. Engine and licence unreviewed.",
    }
    return {k: v for k, v in rec.items() if v is not None or k == "file"}


# ---------------------------------------------------------------- commands

def cmd_search(args, systems, assets, cands, quiet=False) -> int:
    system = systems.get(args.system)
    if system is None:
        sys.exit(f"Unknown system '{args.system}'. See knowledge/systems.json.")
    pattern = args.pattern or (system["patterns"][0] if system["patterns"] else None)
    if pattern and pattern not in system["patterns"]:
        sys.exit(f"System '{system['id']}' does not list pattern '{pattern}'.")
    queries = [args.query] if args.query else (system.get("search_terms") or [system["name"]])
    sources = [s.strip() for s in args.sources.split(",") if s.strip()]
    seen = known_keys(assets, cands)
    per_source = max(1, -(-args.count // len(sources)))  # ceil

    found: dict[str, list[dict]] = {s: [] for s in sources}
    skipped_dupes = 0
    for src in sources:
        for q in queries:
            if len(found[src]) >= per_source:
                break
            print(f"  {src:9s} « {q} »")
            try:
                hits = SOURCES[src](q, per_source * 2, args.allow_nc)
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
                print(f"    {src} failed: {exc}")
                continue
            for h in hits:
                ks = keys_for(h)
                if ks & seen:
                    skipped_dupes += 1
                    continue
                seen |= ks
                found[src].append(to_record(h, system, pattern, q))
                if len(found[src]) >= per_source:
                    break

    # Interleave sources, then cut to the requested count.
    new, i = [], 0
    while len(new) < args.count and any(i < len(v) for v in found.values()):
        for v in found.values():
            if i < len(v) and len(new) < args.count:
                new.append(v[i])
        i += 1

    for rec in new:
        flag = "  [private: NC]" if rec["private_only"] else ""
        print(f"    + {rec['id']}  {rec['license']:14s} {rec['title'][:60]}{flag}")
    print(f"  {system['name']}: {len(new)} new candidate(s), {skipped_dupes} duplicate(s) skipped.")
    if args.dry_run:
        print("  (dry run: nothing written)")
        return len(new)
    cands["candidates"].extend(new)
    write_json(CANDIDATES, cands)
    return len(new)


def cmd_pattern(args, systems, assets, cands) -> None:
    targets = [s for s in systems.values() if args.pattern_id in s.get("patterns", [])]
    if not targets:
        sys.exit(f"No system lists pattern '{args.pattern_id}'.")
    total = 0
    for s in targets:
        print(f"\n{s['name']} ({s['id']})")
        sub = argparse.Namespace(system=s["id"], query=None, count=args.count, sources=args.sources,
                                 allow_nc=args.allow_nc, dry_run=args.dry_run, pattern=args.pattern_id)
        total += cmd_search(sub, systems, assets, cands)
        time.sleep(1)  # be polite to both APIs
    print(f"\nDone: {total} new candidate(s) across {len(targets)} systems → creative/candidates.json")


def cmd_list(args, systems, assets, cands) -> None:
    rows = [c for c in cands["candidates"] if not args.system or args.system in c["systems"]]
    for c in rows:
        print(f"{c['id']}\n    {c['license']:14s} {c['title'][:70]}\n    {c['source_url']}")
    print(f"{len(rows)} candidate(s).")


def _take(cands, ids):
    want = set(ids)
    taken = [c for c in cands["candidates"] if c["id"] in want]
    missing = want - {c["id"] for c in taken}
    if missing:
        raise ValueError(f"Not in candidates: {', '.join(sorted(missing))}")
    cands["candidates"] = [c for c in cands["candidates"] if c["id"] not in want]
    return taken


def promote_ids(ids, approve: bool = False) -> list[str]:
    """Move candidates into assets.json. Returns the new asset ids. Raises ValueError."""
    _, assets, cands = load_state()
    taken = _take(cands, ids)
    new_ids = []
    for c in taken:
        c["id"] = c["id"].removeprefix("cand_")
        c["approved"] = bool(approve) and not c["private_only"]
        c["notes"] = c.get("notes", "") + f" Promoted {dt.date.today().isoformat()}."
        if any(a["id"] == c["id"] for a in assets["assets"]):
            raise ValueError(f"An asset with id '{c['id']}' already exists.")
        assets["assets"].append(c)
        new_ids.append(c["id"])
    write_json(ASSETS, assets)
    write_json(CANDIDATES, cands)
    return new_ids


def dismiss_ids(ids, reason: str | None = None) -> int:
    """Remove candidates and remember them so they are never proposed again. Raises ValueError."""
    _, _, cands = load_state()
    taken = _take(cands, ids)
    for c in taken:
        cands["dismissed"].append({"url": c["url"], "source_url": c["source_url"],
                                   "reason": reason or "dismissed in review"})
    write_json(CANDIDATES, cands)
    return len(taken)


def cmd_promote(args, systems, assets, cands) -> None:
    try:
        new_ids = promote_ids(args.ids, args.approve)
    except ValueError as exc:
        sys.exit(str(exc))
    print(f"Promoted {len(new_ids)} candidate(s) to creative/assets.json"
          + (" (approved)" if args.approve else " (approved=false: review, then set approved)"))


def cmd_dismiss(args, systems, assets, cands) -> None:
    try:
        n = dismiss_ids(args.ids, args.reason)
    except ValueError as exc:
        sys.exit(str(exc))
    print(f"Dismissed {n} candidate(s); they will not be proposed again.")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)

    def common(p):
        p.add_argument("--count", type=int, default=12, help="images wanted (default 12)")
        p.add_argument("--sources", default="openverse,commons", help="comma list: openverse,commons")
        p.add_argument("--allow-nc", action="store_true", help="also accept NC licences (private_only)")
        p.add_argument("--dry-run", action="store_true", help="show results, write nothing")

    s = sub.add_parser("search", help="find images for one system")
    s.add_argument("--system", required=True)
    s.add_argument("--query", help="search words (default: the system's search_terms or name)")
    s.add_argument("--pattern", help="pattern id to tag (default: the system's first pattern)")
    common(s)

    p = sub.add_parser("pattern", help="search for every system with a pattern")
    p.add_argument("pattern_id")
    common(p)

    l = sub.add_parser("list", help="show candidates")
    l.add_argument("--system")

    pr = sub.add_parser("promote", help="move candidates into assets.json")
    pr.add_argument("ids", nargs="+")
    pr.add_argument("--approve", action="store_true", help="also mark approved (never for NC)")

    d = sub.add_parser("dismiss", help="drop candidates for good")
    d.add_argument("ids", nargs="+")
    d.add_argument("--reason")

    args = ap.parse_args()
    if args.cmd in {"search", "pattern"} and args.count < 1:
        sys.exit("--count must be at least 1")
    if args.cmd in {"search", "pattern"}:
        bad = [x for x in args.sources.split(",") if x.strip() and x.strip() not in SOURCES]
        if bad:
            sys.exit(f"Unknown source(s): {', '.join(bad)}")
    state = load_state()
    {"search": cmd_search, "pattern": cmd_pattern, "list": cmd_list,
     "promote": cmd_promote, "dismiss": cmd_dismiss}[args.cmd](args, *state)


if __name__ == "__main__":
    main()
