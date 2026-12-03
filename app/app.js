// Werkstatt — explore the graph, face two systems in the pair view,
// and decide on candidate images at the light table.
// State always answers: which system am I at, and which pattern am I following?
import { sketch } from "./glyphs.js";

const KINSHIP = ["mechanistic", "functional", "mathematical", "morphological"];
const STATUS = ["candidate", "verified", "rejected"];
const VERDICT = { first_journey: "First journey", strong: "Strong", good: "Good", rhyme_only: "Rhyme only" };
const MOVE = { start: "Start", scale_in: "Zoom in", scale_out: "Zoom out", system: "Move to", pattern: "Follow pattern", time: "Let it grow" };
const DROP_REASONS = ["Off topic", "Poor quality", "Licence unclear", "Duplicate in practice", "Misleading for the kinship"];
const COLOR = { deep: "#0b2033", print: "#edf1ea", faded: "#8dafc4" };

const state = {
  mode: "explore", pattern: null, system: null, journey: null,
  rel: null, from: null, t: 0, pick: {},           // pair view
  rs: null, ri: 0,                                  // light table: system filter, index
  kinship: new Set(KINSHIP), status: new Set(STATUS), showContainers: false,
};
let D;
const walk = [];

// ---------------------------------------------------------------- data
async function loadJSON(path, fallback) {
  try {
    const res = await fetch(path, { cache: "no-store" });
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return await res.json();
  } catch (err) {
    if (fallback !== undefined) return fallback;
    throw err;
  }
}

async function load() {
  const [systems, patterns, relationships, sources, assets, journeys, candidates] = await Promise.all([
    loadJSON("../knowledge/systems.json"), loadJSON("../knowledge/patterns.json"),
    loadJSON("../knowledge/relationships.json"), loadJSON("../knowledge/sources.json"),
    loadJSON("../creative/assets.json"), loadJSON("../creative/journeys.json"),
    loadJSON("../creative/candidates.json", { candidates: [] }),
  ]);
  const byId = arr => Object.fromEntries(arr.map(x => [x.id, x]));
  D = {
    systems: systems.systems, sys: byId(systems.systems),
    patterns: patterns.patterns, pat: byId(patterns.patterns),
    rels: relationships.relationships, rel: byId(relationships.relationships),
    src: byId(sources.sources),
    assets: assets.assets, cands: candidates.candidates || [],
    journeys: journeys.journeys, jour: byId(journeys.journeys),
    children: {},
  };
  for (const s of D.systems) if (s.parent) (D.children[s.parent] ||= []).push(s.id);
}

// ---------------------------------------------------------------- helpers
function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (v === true) n.setAttribute(k, "");
    else if (v !== false && v != null) n.setAttribute(k, v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) n.append(k.nodeType ? k : document.createTextNode(k));
  return n;
}

function formatLength(m) {
  const ly = 9.4607e15, f = (v, u) => `${+v.toPrecision(2)} ${u}`;
  if (m >= ly * 1e9) return f(m / ly / 1e9, "billion light-years");
  if (m >= ly * 1e6) return f(m / ly / 1e6, "million light-years");
  if (m >= ly * 1e3) return f(m / ly / 1e3, "thousand light-years");
  if (m >= ly) return f(m / ly, "light-years");
  if (m >= 1e3) return f(m / 1e3, "km");
  if (m >= 1) return f(m, "m");
  if (m >= 1e-2) return f(m * 100, "cm");
  if (m >= 1e-3) return f(m * 1e3, "mm");
  if (m >= 1e-6) return f(m * 1e6, "µm");
  return f(m * 1e9, "nm");
}
const scaleText = s => s.scale ? `${formatLength(s.scale.min_m)} to ${formatLength(s.scale.max_m)}` : "No physical scale";
const patName = id => D.pat[id]?.name || id;

const relsOf = sid => D.rels.filter(r => r.source === sid || r.target === sid);
const visibleRel = r => state.kinship.has(r.kinship) && state.status.has(r.status);
const other = (r, sid) => (r.source === sid ? r.target : r.source);
const assetsOf = sid => D.assets.filter(a => a.systems.includes(sid)).sort((a, b) => Number(b.approved) - Number(a.approved));
const candsOf = sid => D.cands.filter(a => a.systems.includes(sid));
const imgSrc = a => a.thumb_url || (a.file ? `/media/${a.file}` : a.url);
const ancestors = sid => { const out = []; let s = D.sys[sid]; while (s) { out.unshift(s); s = D.sys[s.parent]; } return out; };

// Line styles: the kinship level is drawn, not only named.
const LINE = {
  mechanistic: { w: 2, dash: "" },
  functional: { w: 4, dash: "" },
  mathematical: { w: 2, dash: "7 6" },
  morphological: { w: 2, dash: "1 7", op: 0.75 },
};
function kinGlyph(level, width = 34) {
  const ns = "http://www.w3.org/2000/svg", st = LINE[level];
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("width", width); svg.setAttribute("height", 10); svg.setAttribute("aria-hidden", "true");
  const l = document.createElementNS(ns, "line");
  for (const [k, v] of Object.entries({ x1: 2, y1: 5, x2: width - 2, y2: 5, stroke: COLOR.print, "stroke-width": st.w,
    "stroke-dasharray": st.dash, "stroke-linecap": "round", opacity: st.op || 1 })) l.setAttribute(k, v);
  svg.append(l);
  return svg;
}

// A plate shows a real image, or says plainly that there is none yet.
function plate(s, preferred, cls = "plate") {
  const a = preferred || assetsOf(s.id)[0] || candsOf(s.id)[0];
  if (a) {
    const img = el("img", { src: imgSrc(a), alt: `${s.name}: ${a.title}`, loading: "lazy", referrerpolicy: "no-referrer" });
    const p = el("div", { class: cls }, img);
    img.addEventListener("error", () => p.replaceWith(blankPlate(s, cls)), { once: true });
    return p;
  }
  return blankPlate(s, cls);
}
function blankPlate(s, cls = "plate") {
  const pid = s.patterns[0];
  const c = el("canvas", { "aria-hidden": "true" });
  sketch(c, pid || "nested", pid || "nested", COLOR.faded, COLOR.deep);
  return el("div", { class: `${cls} blank`, role: "img", "aria-label": `${s.name}: no image yet` },
    c, el("span", { class: "blank-label" }, pid ? `No image yet, ${patName(pid).toLowerCase()}` : "No image yet"));
}

// Append nested lists of nodes, skipping empty slots.
const put = (box, ...items) => box.append(...items.flat(Infinity).filter(x => x != null && x !== false));

function toast(msg, isError = false) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.classList.toggle("error", isError); t.hidden = false;
  clearTimeout(toast.timer); toast.timer = setTimeout(() => (t.hidden = true), isError ? 6000 : 2600);
}

// ---------------------------------------------------------------- URL state
const KEYS = ["mode", "pattern", "system", "journey", "rel", "from", "rs"];
function writeHash(replace = false) {
  const q = new URLSearchParams();
  for (const k of KEYS) if (state[k] && !(k === "mode" && state[k] === "explore")) q.set(k, state[k]);
  const h = q.toString(), url = h ? `#${h}` : location.pathname;
  if (location.hash.slice(1) !== h) (replace ? history.replaceState : history.pushState).call(history, null, "", url);
}
function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  state.mode = ["explore", "pair", "review"].includes(q.get("mode")) ? q.get("mode") : "explore";
  state.pattern = D.pat[q.get("pattern")] ? q.get("pattern") : null;
  state.system = D.sys[q.get("system")] ? q.get("system") : null;
  state.journey = D.jour[q.get("journey")] ? q.get("journey") : null;
  state.rel = D.rel[q.get("rel")] ? q.get("rel") : null;
  state.from = D.sys[q.get("from")] ? q.get("from") : null;
  state.rs = D.sys[q.get("rs")] ? q.get("rs") : null;
  if (state.mode === "pair" && !state.rel) state.mode = "explore";
}
function go(changes, { replace = false } = {}) {
  if (changes.system && changes.system !== state.system) remember(changes.system);
  if (changes.rel && changes.rel !== state.rel) { state.t = 0; state.pick = {}; }
  Object.assign(state, changes);
  writeHash(replace); render();
}
function remember(sid) {
  if (walk[walk.length - 1] !== sid) walk.push(sid);
  if (walk.length > 9) walk.shift();
}

// ---------------------------------------------------------------- render
const main = () => document.getElementById("main");

function renderBar() {
  for (const a of document.querySelectorAll(".modes a")) {
    const on = a.dataset.mode === (state.mode === "pair" ? "explore" : state.mode);
    if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  }
  const n = D.cands.length, badge = document.getElementById("waiting-count");
  badge.hidden = !n; badge.textContent = n;
  badge.setAttribute("aria-label", `${n} images waiting`);
}

function render() {
  renderBar();
  main().onkeydown = null;
  if (state.mode === "pair") renderPair();
  else if (state.mode === "review") renderTable();
  else renderExplore();
}

// ---------- explore
function renderExplore() {
  const used = D.patterns.filter(p => D.systems.some(s => s.patterns.includes(p.id)));
  const count = pid => D.systems.filter(s => s.patterns.includes(pid)).length;

  const rail = el("nav", { class: "rail", "aria-label": "Filters" },
    el("section", { class: "patterns" },
      el("h2", {}, "Patterns"),
      el("ul", {},
        el("li", {}, el("button", { "aria-pressed": String(!state.pattern), onclick: () => go({ pattern: null }) },
          el("span", {}, "All systems"), el("span", { class: "n" }, D.systems.filter(s => s.patterns.length).length))),
        used.map(p => el("li", {}, el("button", {
          "aria-pressed": String(state.pattern === p.id), title: p.principle,
          onclick: () => go({ pattern: state.pattern === p.id ? null : p.id }),
        }, el("span", {}, p.name), el("span", { class: "n" }, count(p.id))))))),

    el("section", { class: "collapsible" },
      el("details", {},
        el("summary", {}, "Research filters"),
        el("div", { class: "group" }, el("p", {}, "Kinship"),
          KINSHIP.map(k => el("label", { class: "check" },
            el("input", { type: "checkbox", checked: state.kinship.has(k), onchange: e => { e.target.checked ? state.kinship.add(k) : state.kinship.delete(k); render(); } }),
            kinGlyph(k, 28), k))),
        el("div", { class: "group" }, el("p", {}, "Evidence"),
          STATUS.map(k => el("label", { class: "check" },
            el("input", { type: "checkbox", checked: state.status.has(k), onchange: e => { e.target.checked ? state.status.add(k) : state.status.delete(k); render(); } }),
            k))),
        el("label", { class: "check" },
          el("input", { type: "checkbox", checked: state.showContainers, onchange: e => { state.showContainers = e.target.checked; render(); } }),
          "Show whole systems (body, tree, Earth)"))),

    el("section", { class: "collapsible" },
      el("h2", {}, "Journeys"),
      el("ul", {}, D.journeys.map(j => el("li", {}, el("button", {
        "aria-pressed": String(state.journey === j.id), onclick: () => go({ journey: j.id, system: null }),
      }, el("span", {}, j.title)))))),

    walk.length > 1 ? el("section", { class: "walk collapsible" },
      el("h2", {}, "Your walk"),
      el("ol", {}, walk.map(id => el("li", {}, el("button", { onclick: () => go({ system: id, journey: null }) }, D.sys[id].name))))) : null,

    el("section", { class: "collapsible" }, el("p", { class: "thesis" }, "Diversity is what we perceive. Unity is what we discover.")),
  );

  let shown = D.systems.filter(s => state.showContainers || s.patterns.length || s.id === state.system);
  if (state.pattern) shown = shown.filter(s => s.patterns.includes(state.pattern));
  const grid = el("section", { class: "grid", "aria-label": state.pattern ? `${patName(state.pattern)} systems` : "All systems" },
    shown.length ? shown.map(s => {
      const links = relsOf(s.id).filter(visibleRel).length, waiting = candsOf(s.id).length;
      return el("button", { class: "specimen", "aria-current": String(state.system === s.id), onclick: () => go({ system: s.id, journey: null }) },
        plate(s),
        el("span", {},
          el("span", { class: "name" }, s.name),
          el("span", { class: "sub" }, scaleText(s)),
          el("span", { class: "sub" }, links ? `${links} ${links === 1 ? "link" : "links"}` : "No links yet"),
          waiting ? el("span", { class: "todo" }, `${waiting} ${waiting === 1 ? "image" : "images"} to review`) : null));
    }) : el("p", { class: "empty" }, "No systems match these filters."));

  const detail = el("aside", { class: "detail", "aria-label": "Selected", hidden: !(state.system || state.journey) });
  if (state.system) fillSystem(detail);
  else if (state.journey) fillJourney(detail);

  main().replaceChildren(el("div", { class: "explore" }, rail, grid, detail));
  if (state.system && matchMedia("(max-width: 960px)").matches) detail.scrollIntoView({ block: "start" });
}

function fillSystem(box) {
  const s = D.sys[state.system];
  const kids = (D.children[s.id] || []).map(id => D.sys[id]);
  const following = state.pattern && s.patterns.includes(state.pattern) ? state.pattern : null;
  const rank = { first_journey: 0, strong: 1, good: 2, rhyme_only: 3 };
  const rels = relsOf(s.id).filter(visibleRel).filter(r => !following || r.pattern === following)
    .sort((a, b) => KINSHIP.indexOf(a.kinship) - KINSHIP.indexOf(b.kinship) || rank[a.verdict] - rank[b.verdict]);
  const lib = assetsOf(s.id), waiting = candsOf(s.id);

  put(box,
    el("button", { class: "close", onclick: () => go({ system: null }) }, "Close"),
    el("ol", { class: "crumbs", "aria-label": "Where this sits" },
      ancestors(s.id).map((a, i, arr) => el("li", {}, i === arr.length - 1
        ? el("span", { "aria-current": "location" }, a.name)
        : el("button", { onclick: () => go({ system: a.id }) }, a.name)))),
    el("h2", {}, s.name),
    el("p", { class: "sub" }, `${scaleText(s)}, ${s.domain.replace("_", " ")}`),
    plate(s),
    s.description ? el("p", { class: "prose" }, s.description) : null,

    kids.length ? [el("h3", {}, "Zoom in"), el("div", { class: "parts" }, kids.map(k => el("button", { class: "pill", onclick: () => go({ system: k.id }) }, k.name)))] : null,

    s.patterns.length > 1 ? [el("h3", {}, "Follow a pattern"), el("div", { class: "parts" }, s.patterns.map(pid => el("button", {
      class: "pill", "aria-pressed": String(following === pid), onclick: () => go({ pattern: following === pid ? null : pid }),
    }, patName(pid))))] : null,

    el("h3", {}, following ? `Kin in ${patName(following).toLowerCase()}` : "Kin"),
    rels.length ? el("div", { class: "links" }, rels.map(r => {
      const o = D.sys[other(r, s.id)];
      return el("button", { class: "link", onclick: () => go({ mode: "pair", rel: r.id, from: s.id }) },
        el("span", { class: "other" }, o.name),
        el("span", { class: "state" }, r.verdict === "first_journey" ? el("span", { class: "first" }, "First journey") : VERDICT[r.verdict], el("br"), r.status === "verified" ? "Verified" : "Unverified"),
        el("span", { class: "kin" }, kinGlyph(r.kinship), `${r.kinship}, ${patName(r.pattern).toLowerCase()}`));
    })) : el("p", { class: "quiet" }, "No kin match the current filters."),

    lib.length ? [el("h3", {}, "In the library"), el("div", { class: "library" }, lib.map(a => el("figure", {},
      plate(s, a), el("figcaption", {}, `${a.license}${a.approved ? ", approved" : ", not yet approved"}`))))] : null,
    waiting.length ? el("button", { class: "to-review", onclick: () => go({ mode: "review", rs: s.id, system: null }) },
      `${waiting.length} ${waiting.length === 1 ? "image is" : "images are"} waiting on the light table`) : null,

    el("p", { class: "honest" }, "Kinship labels are claims. A link stays unverified until a source someone actually opened supports it."),
  );
}

function fillJourney(box) {
  const j = D.jour[state.journey];
  put(box,
    el("button", { class: "close", onclick: () => go({ journey: null }) }, "Close"),
    el("h2", {}, j.title),
    el("p", { class: "sub" }, j.arc || ""),
    el("div", { class: "links" }, j.steps.map((st, i) => {
      const r = st.relationship ? D.rel[st.relationship] : null;
      const prev = i ? j.steps[i - 1].system : null;
      return el("button", { class: "link", onclick: () => r && prev ? go({ mode: "pair", rel: r.id, from: prev }) : go({ system: st.system, journey: null }) },
        el("span", { class: "other" }, D.sys[st.system]?.name || st.system),
        el("span", { class: "state" }, MOVE[st.move]),
        el("span", { class: "kin" }, r ? [kinGlyph(r.kinship), r.kinship] : (st.note || "")));
    })),
    el("p", { class: "honest" }, "Kinship is not transitive. Every step of a journey carries its own level."),
  );
}

// ---------- pair view
function renderPair() {
  const r = D.rel[state.rel];
  const aId = state.from && (state.from === r.source || state.from === r.target) ? state.from : r.source;
  const bId = other(r, aId), A = D.sys[aId], B = D.sys[bId];
  const choices = sid => [...assetsOf(sid), ...candsOf(sid)];
  const pickFor = sid => choices(sid).find(x => x.id === state.pick[sid]) || choices(sid)[0];

  const layer = (s, a, top) => {
    const p = plate(s, a);
    const box = el("div", { class: `layer${p.classList.contains("blank") ? " blank" : ""}` }, ...p.childNodes);
    if (top) box.style.opacity = state.t;
    return box;
  };
  const top = layer(B, pickFor(bId), true);
  const stage = el("div", { class: "stage", role: "img", "aria-label": `${A.name} becoming ${B.name}` }, layer(A, pickFor(aId), false), top);

  // The kinship line is the transition control.
  const ns = "http://www.w3.org/2000/svg", st = LINE[r.kinship];
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("aria-hidden", "true");
  const mk = (tag, attrs) => { const n = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); svg.append(n); return n; };
  const scaleDash = d => d.split(" ").map(x => x * 1.75).join(" ");
  mk("line", { x1: "1%", y1: "50%", x2: "99%", y2: "50%", stroke: COLOR.print, "stroke-width": st.w * 1.75,
    "stroke-dasharray": scaleDash(st.dash), "stroke-linecap": "round", opacity: st.op || 1 });
  const knob = mk("circle", { class: "knob", cx: `${1 + state.t * 98}%`, cy: "50%", r: 12, fill: COLOR.deep, stroke: COLOR.print, "stroke-width": 2.5 });
  const input = el("input", { type: "range", min: 0, max: 1000, value: Math.round(state.t * 1000),
    "aria-label": `Transition from ${A.name} to ${B.name}`, "aria-valuetext": `${Math.round(state.t * 100)}% ${B.name}` });
  const setT = t => {
    state.t = Math.min(1, Math.max(0, t)); top.style.opacity = state.t;
    knob.setAttribute("cx", `${1 + state.t * 98}%`); input.value = Math.round(state.t * 1000);
    input.setAttribute("aria-valuetext", `${Math.round(state.t * 100)}% ${B.name}`);
  };
  input.addEventListener("input", () => { stopPlay(); setT(input.value / 1000); });

  let raf = null;
  const playBtn = el("button", { class: "btn primary" }, "Play the transition");
  const stopPlay = () => { if (raf) cancelAnimationFrame(raf); raf = null; playBtn.textContent = "Play the transition"; };
  const play = () => {
    if (raf) return stopPlay();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setT(state.t < 0.5 ? 1 : 0); return; }
    const t0 = performance.now(), from = state.t, to = from < 0.5 ? 1 : 0, dur = 3200;
    playBtn.textContent = "Pause";
    const step = now => {
      const k = Math.min(1, (now - t0) / dur), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      setT(from + (to - from) * e);
      if (k < 1) raf = requestAnimationFrame(step); else stopPlay();
    };
    raf = requestAnimationFrame(step);
  };
  playBtn.addEventListener("click", play);

  const sources = r.sources.map(id => D.src[id]).filter(Boolean);
  const picker = (s, sid) => el("div", { class: "picker" },
    el("h3", {}, `Image for ${s.name}`),
    choices(sid).length ? el("div", { class: "row" }, choices(sid).map(a => el("button", {
      class: a.id.startsWith("cand_") ? "cand" : "", "aria-pressed": String(pickFor(sid)?.id === a.id),
      title: `${a.title}${a.id.startsWith("cand_") ? " (not reviewed)" : ""}`,
      onclick: () => { state.pick[sid] = a.id; renderPair(); },
    }, el("img", { src: imgSrc(a), alt: a.title, loading: "lazy", referrerpolicy: "no-referrer" }))))
      : el("p", { class: "quiet" }, "No images yet. Collect some, then review them on the light table."));

  main().replaceChildren(el("section", { class: "pair", "aria-label": "Pair view" },
    el("button", { class: "back", onclick: () => go({ mode: "explore", system: aId, rel: null, from: null }) }, `Back to ${A.name}`),
    stage,
    el("div", { class: "span" },
      el("button", { class: "end a", onclick: () => { stopPlay(); setT(0); } }, A.name),
      el("div", { class: "line-slider" }, input, svg),
      el("button", { class: "end b", onclick: () => { stopPlay(); setT(1); } }, B.name)),
    el("p", { class: "kin-caption" }, el("strong", {}, `${r.kinship[0].toUpperCase()}${r.kinship.slice(1)} kinship`), ` in ${patName(r.pattern).toLowerCase()}. ${r.status === "verified" ? "Verified." : "Not yet verified."}`),
    el("div", { class: "pair-actions" },
      playBtn,
      el("button", { class: "btn", onclick: () => go({ mode: "explore", system: bId, rel: null, from: null }) }, `Continue to ${B.name}`),
      el("button", { class: "btn", onclick: () => go({ from: bId }, { replace: true }) }, "Swap sides")),
    el("div", { class: "notes" },
      el("div", {},
        el("h3", {}, "What carries across"),
        r.visual_handle ? el("p", { class: "handle" }, r.visual_handle) : null,
        el("p", { class: "prose" }, r.note)),
      el("div", {},
        el("h3", {}, "Evidence"),
        sources.length ? el("ul", {}, sources.map(s => el("li", {},
          el("a", { href: s.url, target: "_blank", rel: "noopener" }, `${s.authors?.split(",")[0] || s.title} ${s.year || ""}`.trim()),
          s.checked ? ", checked" : ", not yet checked"))) : el("p", { class: "quiet" }, "No sources yet."),
        el("p", { class: "quiet", style: "margin-top:10px" }, `${VERDICT[r.verdict]} as a creative choice.`))),
    el("div", { class: "pickers" }, picker(A, aId), picker(B, bId)),
  ));
}

// ---------- light table
function queue() { return D.cands.filter(c => !state.rs || c.systems.includes(state.rs)); }

function renderTable() {
  const q = queue();
  const counts = {};
  for (const c of D.cands) for (const s of c.systems) counts[s] = (counts[s] || 0) + 1;
  const filter = el("label", { class: "field" }, "Showing",
    el("select", { onchange: e => { state.ri = 0; go({ rs: e.target.value || null }, { replace: true }); } },
      el("option", { value: "" }, `All systems (${D.cands.length})`),
      Object.keys(counts).sort((a, b) => D.sys[a].name.localeCompare(D.sys[b].name)).map(sid =>
        el("option", { value: sid, selected: state.rs === sid }, `${D.sys[sid].name} (${counts[sid]})`))));

  if (!q.length) {
    main().replaceChildren(el("section", { class: "empty-table" },
      el("h2", {}, state.rs ? `Nothing left to review for ${D.sys[state.rs].name}.` : "Nothing waiting on the light table."),
      el("p", { class: "quiet" }, "Find openly licensed images for every branching system, then come back here:"),
      el("code", {}, "py scripts/collect.py pattern branching --count 6"),
      state.rs ? el("p", {}, el("button", { class: "btn", style: "margin-top:16px", onclick: () => go({ rs: null }) }, "Show all systems")) : null));
    return;
  }
  state.ri = Math.min(state.ri, q.length - 1);
  const c = q[state.ri], s = D.sys[c.systems[0]];
  const approve = el("input", { type: "checkbox", disabled: c.private_only });
  const reason = el("select", {}, DROP_REASONS.map(r => el("option", {}, r)));

  main().replaceChildren(el("section", { class: "table", "aria-label": "Light table" },
    el("div", { class: "viewer" }, el("div", { class: "plate" },
      el("img", { src: imgSrc(c), alt: c.title, referrerpolicy: "no-referrer" }))),
    el("div", { class: "side" },
      el("p", { class: "count" }, `${state.ri + 1} of ${q.length} waiting`),
      filter,
      el("h2", { class: "sys" }, s.name),
      el("p", { class: "title" }, c.title),
      el("dl", {},
        el("dt", {}, "Licence"), el("dd", {}, c.license, c.private_only ? el("span", { class: "private" }, " (non-commercial: private study only)") : null),
        el("dt", {}, "Credit"), el("dd", {}, c.credit),
        el("dt", {}, "Source"), el("dd", {}, el("a", { href: c.source_url, target: "_blank", rel: "noopener" }, "Open the source page"), " to check the licence"),
        el("dt", {}, "Full size"), el("dd", {}, el("a", { href: c.url, target: "_blank", rel: "noopener" }, "Open image"))),
      el("div", { class: "decide" },
        el("button", { class: "btn primary", onclick: () => decide("keep", approve.checked) }, "Keep in library", el("kbd", {}, "K")),
        el("label", { class: "check" }, approve, c.private_only ? "Cannot be approved (non-commercial)" : "Licence checked, approve for published work"),
        el("button", { class: "btn drop", onclick: () => decide("drop", false, reason.value) }, "Drop for good", el("kbd", {}, "D")),
        el("label", { class: "field" }, "Reason for dropping", reason),
        el("button", { class: "btn", onclick: () => move(1) }, "Skip for now", el("kbd", {}, "S")))),
    el("div", { class: "strip", role: "list", "aria-label": "Waiting images" }, q.map((x, i) => el("button", {
      role: "listitem", "aria-current": String(i === state.ri), "aria-label": `${i + 1}: ${x.title}`,
      onclick: () => { state.ri = i; renderTable(); },
    }, el("img", { src: imgSrc(x), alt: "", loading: "lazy", referrerpolicy: "no-referrer" })))),
  ));
  main().querySelector(".strip [aria-current='true']")?.scrollIntoView({ inline: "center", block: "nearest" });
}

function move(d) {
  const n = queue().length;
  if (!n) return;
  state.ri = (state.ri + d + n) % n; renderTable();
}

async function decide(kind, approve = false, reason = null) {
  const c = queue()[state.ri];
  if (!c) return;
  try {
    const res = await fetch(kind === "keep" ? "/api/promote" : "/api/dismiss", {
      method: "POST", headers: { "Content-Type": "application/json", "X-Universality": "1" },
      body: JSON.stringify(kind === "keep" ? { ids: [c.id], approve } : { ids: [c.id], reason }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.ok) throw new Error(body.error || `The server answered ${res.status}. Start it with py scripts/serve.py.`);
  } catch (err) {
    toast(/fetch/i.test(err.message) ? "Saving needs the Werkstatt server: py scripts/serve.py" : err.message, true);
    return;
  }
  D.cands = D.cands.filter(x => x.id !== c.id);
  if (kind === "keep") D.assets.push({ ...c, id: c.id.replace(/^cand_/, ""), approved: approve && !c.private_only });
  toast(kind === "keep" ? "Kept in the library" : "Dropped for good");
  renderBar(); renderTable();
}

document.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = e.target.tagName;
  if (state.mode === "pair" && e.key === " " && !["INPUT", "BUTTON", "A", "SELECT"].includes(tag)) {
    e.preventDefault(); main().querySelector(".pair-actions .btn.primary")?.click(); return;
  }
  if (state.mode !== "review") return;
  if (["SELECT", "TEXTAREA"].includes(tag) || (tag === "INPUT" && e.target.type !== "checkbox")) return;
  const k = e.key.toLowerCase();
  if (k === "k") { e.preventDefault(); decide("keep", main().querySelector(".decide input[type=checkbox]")?.checked); }
  else if (k === "d") { e.preventDefault(); decide("drop", false, main().querySelector(".decide select")?.value); }
  else if (k === "s" || e.key === "ArrowRight") { e.preventDefault(); move(1); }
  else if (e.key === "ArrowLeft") { e.preventDefault(); move(-1); }
});

window.addEventListener("popstate", () => { readHash(); render(); });

load().then(() => {
  readHash();
  if (state.system) remember(state.system);
  render();
}).catch(err => {
  main().replaceChildren(el("section", { class: "empty-table" },
    el("h2", {}, "The Werkstatt could not load its data."),
    el("p", { class: "quiet" }, `${err.message}. Start it from the project folder with:`),
    el("code", {}, "py scripts/serve.py")));
});
