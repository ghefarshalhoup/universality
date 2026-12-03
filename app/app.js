// Werkstatt — a minimal gallery over the shared data model.
// State is always: which system am I at, and which pattern am I following?
import { sketch } from "./glyphs.js";

const KINSHIP = ["mechanistic", "functional", "mathematical", "morphological"];
const STATUS = ["candidate", "verified", "rejected"];
const VERDICT_LABEL = { first_journey: "First journey", strong: "Strong", good: "Good", rhyme_only: "Rhyme only" };
const MOVE_LABEL = { start: "Start", scale_in: "Zoom in", scale_out: "Zoom out", system: "System", pattern: "Pattern", time: "Time" };

const state = {
  pattern: null,          // active pattern id, or null for all
  system: null,           // selected system id
  journey: null,          // selected journey id
  kinship: new Set(KINSHIP),
  status: new Set(STATUS),
  showContainers: false,
};

let D; // loaded data

async function loadJSON(path) {
  const res = await fetch(path, { cache: "no-store" });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

async function load() {
  const [systems, patterns, relationships, sources, assets, visual, journeys] = await Promise.all([
    "../knowledge/systems.json", "../knowledge/patterns.json", "../knowledge/relationships.json",
    "../knowledge/sources.json", "../creative/assets.json", "../creative/visual.json", "../creative/journeys.json",
  ].map(loadJSON));
  const candidates = await loadJSON("../creative/candidates.json").catch(() => ({ candidates: [] }));
  const byId = arr => Object.fromEntries(arr.map(x => [x.id, x]));
  D = {
    systems: systems.systems, sys: byId(systems.systems),
    patterns: patterns.patterns, pat: byId(patterns.patterns),
    rels: relationships.relationships,
    src: byId(sources.sources),
    assets: assets.assets,
    cands: candidates.candidates || [],
    visual,
    journeys: journeys.journeys, jour: byId(journeys.journeys),
  };
  D.children = {};
  for (const s of D.systems) if (s.parent) (D.children[s.parent] ||= []).push(s.id);
}

// ---------- helpers ----------
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (v === true) n.setAttribute(k, "");
    else if (v !== false && v != null) n.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null) n.append(k.nodeType ? k : document.createTextNode(k));
  return n;
};

const accent = pid => D.visual.patterns?.[pid]?.accent || D.visual.global.ink;

function formatLength(m) {
  if (m == null) return "";
  const ly = 9.4607e15;
  const fmt = (v, u) => `${+v.toPrecision(2)} ${u}`;
  if (m >= ly * 1e9) return fmt(m / ly / 1e9, "Gly");
  if (m >= ly * 1e6) return fmt(m / ly / 1e6, "Mly");
  if (m >= ly * 1e3) return fmt(m / ly / 1e3, "kly");
  if (m >= ly) return fmt(m / ly, "ly");
  if (m >= 1e3) return fmt(m / 1e3, "km");
  if (m >= 1) return fmt(m, "m");
  if (m >= 1e-2) return fmt(m * 100, "cm");
  if (m >= 1e-3) return fmt(m * 1e3, "mm");
  if (m >= 1e-6) return fmt(m * 1e6, "µm");
  return fmt(m * 1e9, "nm");
}
const scaleLabel = s => s.scale ? `${formatLength(s.scale.min_m)} – ${formatLength(s.scale.max_m)}` : "no physical scale";

function kinLine(level) {
  const style = D.visual.kinship?.[level] || {};
  const color = style.color || "#e8e6df";
  const props = {
    solid: { w: 1.5, dash: "", op: 1 }, strong: { w: 3, dash: "", op: 1 },
    dashed: { w: 1.5, dash: "4 3", op: 1 }, ghost: { w: 1.5, dash: "1 3", op: 0.6 },
  }[style.line || "solid"];
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("width", "26"); svg.setAttribute("height", "8"); svg.setAttribute("aria-hidden", "true");
  const line = document.createElementNS(ns, "line");
  Object.entries({ x1: 1, y1: 4, x2: 25, y2: 4, stroke: color, "stroke-width": props.w, "stroke-dasharray": props.dash, opacity: props.op, "stroke-linecap": "round" })
    .forEach(([k, v]) => line.setAttribute(k, v));
  svg.append(line);
  return svg;
}

const relsOf = sid => D.rels.filter(r => (r.source === sid || r.target === sid));
const visibleRel = r => state.kinship.has(r.kinship) && state.status.has(r.status);
const assetsOf = sid => D.assets.filter(a => a.systems.includes(sid))
  .sort((a, b) => Number(b.approved) - Number(a.approved));
const candidatesOf = sid => D.cands.filter(a => a.systems.includes(sid));
const assetSrc = a => a.thumb_url || (a.file ? `/media/${a.file}` : a.url);

function thumbFor(s, cls) {
  const asset = assetsOf(s.id)[0] || candidatesOf(s.id)[0];
  if (asset) {
    const img = el("img", { class: cls, src: assetSrc(asset), alt: asset.title, loading: "lazy" });
    img.addEventListener("error", () => img.replaceWith(canvasFor(s, cls)), { once: true });
    return img;
  }
  return canvasFor(s, cls);
}
function canvasFor(s, cls) {
  const c = el("canvas", { class: cls, role: "img", "aria-label": `Procedural sketch of ${s.name}` });
  const p = (state.pattern && s.patterns.includes(state.pattern)) ? state.pattern : s.patterns[0];
  sketch(c, s.id, p || "nested", p ? accent(p) : D.visual.global.muted);
  return c;
}

// ---------- URL state ----------
function writeHash() {
  const q = new URLSearchParams();
  if (state.pattern) q.set("pattern", state.pattern);
  if (state.system) q.set("system", state.system);
  if (state.journey) q.set("journey", state.journey);
  const h = q.toString();
  if (location.hash.slice(1) !== h) history.pushState(null, "", h ? `#${h}` : location.pathname);
}
function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  state.pattern = D.pat[q.get("pattern")] ? q.get("pattern") : null;
  state.system = D.sys[q.get("system")] ? q.get("system") : null;
  state.journey = D.jour[q.get("journey")] ? q.get("journey") : null;
}

function go(changes) { Object.assign(state, changes); writeHash(); render(); }

// ---------- render ----------
function renderStats() {
  const v = D.rels.filter(r => r.status === "verified").length;
  document.getElementById("stats").textContent =
    `${D.systems.length} systems · ${D.rels.length} relationships (${v} verified) · ${D.assets.length} image${D.assets.length === 1 ? "" : "s"} · ${D.cands.length} candidate${D.cands.length === 1 ? "" : "s"}`;
}

function renderPatterns() {
  const list = document.getElementById("pattern-list");
  list.replaceChildren();
  const used = D.patterns.filter(p => D.systems.some(s => s.patterns.includes(p.id)));
  const all = el("button", { "aria-pressed": String(!state.pattern), onclick: () => go({ pattern: null }) },
    el("span", { class: "dot", style: `background:${D.visual.global.ink}` }), "All patterns");
  list.append(el("li", {}, all));
  for (const p of used) {
    const n = D.systems.filter(s => s.patterns.includes(p.id)).length;
    list.append(el("li", {}, el("button", {
      "aria-pressed": String(state.pattern === p.id), title: p.principle,
      onclick: () => go({ pattern: state.pattern === p.id ? null : p.id }),
    }, el("span", { class: "dot", style: `background:${accent(p.id)}` }), p.name, el("span", { class: "count" }, n))));
  }
}

function renderFilters() {
  const make = (id, values, set, labelFn) => {
    const box = document.getElementById(id);
    box.replaceChildren(...values.map(v => {
      const input = el("input", { type: "checkbox", checked: set.has(v), onchange: e => {
        e.target.checked ? set.add(v) : set.delete(v); render();
      } });
      return el("label", { class: "check" }, input, labelFn(v), v);
    }));
  };
  make("kinship-filters", KINSHIP, state.kinship, v => kinLine(v));
  make("status-filters", STATUS, state.status, () => null);
  const cont = document.getElementById("show-containers");
  cont.checked = state.showContainers;
  cont.onchange = e => { state.showContainers = e.target.checked; render(); };

  const jl = document.getElementById("journey-list");
  jl.replaceChildren(...D.journeys.map(j => el("li", {}, el("button", {
    onclick: () => go({ journey: j.id, system: null }),
  }, j.title))));
}

function renderGallery() {
  const g = document.getElementById("gallery");
  let shown = D.systems.filter(s => state.showContainers || s.patterns.length);
  if (state.pattern) shown = shown.filter(s => s.patterns.includes(state.pattern));
  if (!shown.length) { g.replaceChildren(el("p", { class: "empty" }, "No systems match.")); return; }
  g.replaceChildren(...shown.map(s => {
    const links = relsOf(s.id).filter(visibleRel).length;
    return el("button", {
      class: "card", "aria-current": String(state.system === s.id),
      onclick: () => go({ system: s.id, journey: null }),
    },
      thumbFor(s, "thumb"),
      el("span", { class: "body" },
        el("span", { class: "name" }, s.name),
        el("span", { class: "meta" }, `${s.domain} · ${scaleLabel(s)}`),
        el("span", { class: "tag" }, links ? `${links} link${links > 1 ? "s" : ""}` : "no links yet"),
        el("span", { class: "chips" }, s.patterns.map(pid => el("span", {
          class: "chip", style: `color:${accent(pid)};border-color:${accent(pid)}55`,
        }, D.pat[pid]?.name || pid)))));
  }));
}

function relCard(r, sid) {
  const otherId = r.source === sid ? r.target : r.source;
  const other = D.sys[otherId];
  const sources = r.sources.map(id => D.src[id]).filter(Boolean);
  return el("div", { class: "rel" },
    el("div", { class: "head" },
      el("button", { class: "other", onclick: () => go({ system: otherId, pattern: r.pattern }), title: "System move" },
        `→ ${other?.name || otherId}`),
      el("span", { class: `badge ${r.status}` }, r.status),
      r.verdict === "first_journey" ? el("span", { class: "badge first_journey" }, "first journey") : null),
    el("div", { class: "line" }, kinLine(r.kinship), el("span", {}, r.kinship), el("span", {}, "·"),
      el("span", { style: `color:${accent(r.pattern)}` }, D.pat[r.pattern]?.name || r.pattern), el("span", {}, "·"), el("span", {}, VERDICT_LABEL[r.verdict])),
    r.visual_handle ? el("p", { class: "handle" }, r.visual_handle) : null,
    el("p", { class: "note" }, r.note),
    sources.length ? el("div", { class: "sources" }, "Sources: ",
      ...sources.flatMap((s, i) => [i ? ", " : "", el("a", { href: s.url, target: "_blank", rel: "noopener" },
        `${s.authors?.split(",")[0] || s.title} ${s.year || ""}`), s.checked ? " ✓" : " (unchecked)"])) : null);
}

function renderSystem(aside) {
  const s = D.sys[state.system];
  const children = (D.children[s.id] || []).map(id => D.sys[id]);
  const parent = s.parent ? D.sys[s.parent] : null;
  let rels = relsOf(s.id).filter(visibleRel);
  const following = state.pattern && s.patterns.includes(state.pattern) ? state.pattern : null;
  if (following) rels = rels.filter(r => r.pattern === following);
  const rank = { first_journey: 0, strong: 1, good: 2, rhyme_only: 3 };
  rels.sort((a, b) => KINSHIP.indexOf(a.kinship) - KINSHIP.indexOf(b.kinship) || rank[a.verdict] - rank[b.verdict]);
  const assets = assetsOf(s.id);
  const cands = candidatesOf(s.id);

  aside.replaceChildren(...[
    el("button", { class: "close", "aria-label": "Close", onclick: () => go({ system: null }) }, "×"),
    el("h2", {}, s.name),
    el("div", { class: "meta" }, `${s.domain} · ${scaleLabel(s)}`),
    thumbFor(s, "hero"),
    s.description ? el("p", { class: "desc" }, s.description) : null,

    el("h3", {}, "Scale moves"),
    el("div", { class: "moves" },
      parent ? el("button", { class: "move", onclick: () => go({ system: parent.id }) },
        el("span", { class: "kind" }, "Zoom out"), parent.name) : null,
      ...children.map(c => el("button", { class: "move", onclick: () => go({ system: c.id }) },
        el("span", { class: "kind" }, "Zoom in"), c.name)),
      !parent && !children.length ? el("p", { class: "desc" }, "No part-of links yet.") : null),

    s.patterns.length ? el("h3", {}, "Pattern moves") : null,
    s.patterns.length ? el("div", { class: "chips" }, s.patterns.map(pid => el("button", {
      class: "chip", "aria-pressed": String(following === pid),
      style: `color:${accent(pid)};border-color:${accent(pid)}${following === pid ? "" : "55"};${following === pid ? `background:${accent(pid)}22` : ""}`,
      onclick: () => go({ pattern: following === pid ? null : pid }),
    }, D.pat[pid]?.name || pid))) : null,

    el("h3", {}, following ? `System moves · following ${D.pat[following].name.toLowerCase()}` : "System moves"),
    rels.length ? el("div", {}, rels.map(r => relCard(r, s.id)))
      : el("p", { class: "desc" }, "No relationships match the current filters."),

    assets.length ? el("h3", {}, "Images") : null,
    assets.length ? el("div", { class: "assets" }, assets.map(a => el("figure", {},
      el("img", { src: assetSrc(a), alt: a.title, loading: "lazy" }),
      el("figcaption", {}, `${a.credit} · ${a.license}${a.engine === "generative_ai" ? " · AI" : ""}`)))) : null,

    cands.length ? el("h3", {}, `Candidates · ${cands.length} · not reviewed`) : null,
    cands.length ? el("p", { class: "desc" }, "Found by scripts/collect.py. Open the source to check licence and content, then promote or dismiss by id.") : null,
    cands.length ? el("div", { class: "assets" }, cands.map(a => el("figure", { class: "cand" },
      el("a", { href: a.source_url, target: "_blank", rel: "noopener", title: a.title },
        el("img", { src: assetSrc(a), alt: a.title, loading: "lazy", referrerpolicy: "no-referrer" })),
      el("figcaption", {}, `${a.license}${a.private_only ? " · private" : ""}`),
      el("button", { class: "cand-id", title: "Copy id", onclick: e => {
        navigator.clipboard?.writeText(a.id); e.currentTarget.textContent = "copied";
      } }, "copy id")))) : null,

    el("p", { class: "honest" }, "Kinship labels are claims. A relationship stays a candidate until a source someone actually opened supports it."),
  ].filter(Boolean));
}

function renderJourney(aside) {
  const j = D.jour[state.journey];
  aside.replaceChildren(
    el("button", { class: "close", "aria-label": "Close", onclick: () => go({ journey: null }) }, "×"),
    el("h2", {}, j.title),
    el("div", { class: "meta" }, `${j.status} · ${j.arc || ""}`),
    el("h3", {}, "Steps"),
    el("ol", { class: "steps" }, j.steps.map(st => {
      const rel = st.relationship ? D.rels.find(r => r.id === st.relationship) : null;
      return el("li", {}, el("button", { class: "move", onclick: () => go({ system: st.system, journey: null, pattern: st.pattern || state.pattern }) },
        el("span", { class: "kind" }, MOVE_LABEL[st.move]),
        el("span", {}, D.sys[st.system]?.name || st.system,
          rel ? el("span", { class: "desc" }, ` — ${rel.kinship}`) : null)),
        st.note ? el("p", { class: "desc" }, st.note) : null);
    })),
    el("p", { class: "honest" }, "Kinship is not transitive: every hop of a journey is labelled with its own level."),
  );
}

function renderDetail() {
  const aside = document.getElementById("detail");
  if (state.system) { aside.hidden = false; renderSystem(aside); aside.scrollTop = 0; }
  else if (state.journey) { aside.hidden = false; renderJourney(aside); }
  else { aside.hidden = true; aside.replaceChildren(); }
}

function render() {
  renderStats(); renderPatterns(); renderFilters(); renderGallery(); renderDetail();
}

window.addEventListener("popstate", () => { readHash(); render(); });

load().then(() => { readHash(); render(); }).catch(err => {
  document.getElementById("gallery").replaceChildren(el("p", { class: "empty" },
    `Could not load the data (${err.message}). Start the app with: python scripts/serve.py`));
});
