"use strict";
/* MySwitch UI. Talks to the Go side through window.go.main.App (Wails bindings). */

let api = null;
const S = { dash: null, detail: null, creds: [], route: [], tab: "overview", filter: "all", query: "", macSearch: { token: "", hits: [], loading: false, at: 0 }, modalOpen: false, consoleHist: [], showEndpoints: false };

// ---------- helpers ----------
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

function ago(t) {
  if (!t || t.startsWith("0001")) return "never";
  const s = Math.round((Date.now() - new Date(t)) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

const ICON = {
  dash: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/><path d="M7 7h.01M10 7h.01M7 17h.01M10 17h.01"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>',
  map: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="2.5"/><circle cx="19" cy="5" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M7.3 11 16.7 6M7.3 13l9.4 5"/></svg>',
  vlan: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/><path d="M8 4v4M14 10v4M11 16v4"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M9 5v14M15 5v14"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 5l12 7-12 7z"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  chip: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="1.5"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  cols: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16"/></svg>',
  globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
  term: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>',
  client: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>',
  port: '<svg viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="12" rx="1.5"/><path d="M8 18v-4h8v4M10 14v-3h4v3"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/></svg>',
  activity: '<svg viewBox="0 0 24 24"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',
  doc: '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>',
  download: '<svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
};

function csvCell(v) {
  const s = String(v ?? "");
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function toCSV(headers, rows) {
  return [headers.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))].join("\r\n") + "\r\n";
}
function csvSlug(s) {
  return String(s || "").trim().toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-|-$/g, "");
}
function csvDateStamp() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
async function exportCSV(filename, headers, rows) {
  if (!rows.length) { toast("Tidak ada data untuk di-export", true); return; }
  try {
    const p = await call("ExportText", filename, "\uFEFF" + toCSV(headers, rows));
    toast(`Exported ${rows.length} rows to ${p}`);
  } catch (e) {
    if (e.message !== "cancelled") toast(e.message, true);
  }
}

// copyText prefers the Wails clipboard: the web view's own clipboard API
// isn't available on every platform.
async function copyText(text) {
  try {
    if (window.runtime?.ClipboardSetText) {
      if (!(await window.runtime.ClipboardSetText(text))) throw new Error();
    } else await navigator.clipboard.writeText(text);
    toast(`Copied ${text}`);
  } catch {
    toast("Couldn't copy to the clipboard", true);
  }
}
// a value with a copy button; the click doesn't reach the row behind it
const copyable = (v) => `<span class="copyv"><span>${esc(v)}</span><button type="button" title="Copy ${esc(v)}" data-copy-text="${esc(v)}">${ICON.copy}</button></span>`;

function toast(text, err) {
  const t = document.createElement("div");
  t.className = "toast" + (err ? " err" : "");
  t.textContent = text;
  $("#toasts").appendChild(t);
  setTimeout(() => t.remove(), err ? 7000 : 3500);
}

async function call(fn, ...args) {
  try {
    return await api[fn](...args);
  } catch (e) {
    throw new Error(typeof e === "string" ? e : e?.message || String(e));
  }
}

// ---------- faceplate ----------
// SFP+SR, SFP+DA1, 1000SX, 1000LX, 100FX, 10GbE-LR…
function isFiber(p) { return p.cage === "sfp" || /sfp|xfp|qsfp|fiber|dac|(sr|lr|lrm|er|sx|lx|zx|lh|bx|fx|ex)\d*$/i.test(p.type || "") || /^Trk|^lag/i.test(p.name); }

function leds(ports, stp, big, optics) {
  const opt = Object.fromEntries((optics || []).map((o) => [o.port, o]));
  if (!ports || !ports.length) return `<div class="leds none">No port data yet</div>`;
  const blocking = new Set((stp?.ports || []).filter((p) => /Blocking|Discarding/.test(p.state)).map((p) => p.port));
  const phys = ports.filter((p) => !/^(Trk|lag)/i.test(p.name));
  // Laid out like the hardware (issue #14): each stack member on its own,
  // and within it the copper ports, the SFP ports and module ports (A1…)
  // as separate blocks with a gap between them.
  const member = (n) => (n.split("/").length > 1 ? n.split("/")[0] : "");
  const members = [...new Set(phys.map((p) => member(p.name)))];
  const stacked = members.length > 1;
  const isMod = (p) => /(^|\/)[A-Z]\d+$/i.test(p.name);
  // Dual-personality (combo) ports, such as 21-24 on a 2930M 24G, report
  // copper or fiber depending on what's plugged in. When fiber shows up only
  // among a member's last four ports, those four stay one block whatever is
  // in them, so the layout doesn't change with the media.
  // An empty SFP cage reports no type at all, so on its own it would look
  // like copper and split a row of SFP ports into pieces (#36, a 3810M 16SFP+
  // stack). A port without a type takes the kind of its neighbours instead.
  const fib = new Map();
  for (const m of members) {
    const ps = phys.filter((p) => member(p.name) === m && !isMod(p));
    const known = ps.map((p) => (p.cage || (p.type || "").trim() ? isFiber(p) : null));
    for (let i = 0; i < ps.length; i++) {
      let k = known[i];
      for (let j = i - 1; k === null && j >= 0; j--) k = known[j];
      for (let j = i + 1; k === null && j < ps.length; j++) k = known[j];
      fib.set(ps[i], !!k);
    }
  }
  const tail = new Set();
  for (const m of members) {
    const ps = phys.filter((p) => member(p.name) === m && !isMod(p));
    const first = ps.findIndex((p) => fib.get(p));
    if (ps.length > 8 && first >= 0 && first >= ps.length - 4) ps.slice(-4).forEach((p) => tail.add(p));
  }
  // module ports in a block per slot: A1-A4, then B1-B4
  const slot = (p) => (isMod(p) ? p.name.replace(/^.*\//, "")[0].toUpperCase() : "");
  const groups = [];
  for (const p of phys) {
    const m = member(p.name), mod = isMod(p), t = tail.has(p), f = t || mod || fib.get(p), sl = slot(p);
    const last = groups[groups.length - 1];
    if (!last || last.member !== m || last.fiber !== f || last.mod !== mod || last.tail !== t || last.slot !== sl) groups.push({ member: m, fiber: f, mod, tail: t, slot: sl, ports: [], first: !last || last.member !== m });
    groups[groups.length - 1].ports.push(p);
  }
  const html = groups.map((g) => {
    const rows = g.ports.length > 8 ? 2 : 1;
    const cells = g.ports.map((p) => {
      const cls = !p.enabled ? "x" : p.loop ? "l" : blocking.has(p.name) ? "b" : p.up ? "u" : "";
      const tip = `Port ${p.name}${p.description ? " · " + p.description : ""}: ${!p.enabled ? "disabled" : p.up ? "up" : "down"}${p.speed ? " " + p.speed : ""}${p.vlan ? ", VLAN " + p.vlan : ""}${blocking.has(p.name) ? ", STP blocking" : ""}${p.loop ? ", loop detected" : ""}${opt[p.name]?.rx?.length ? `, Rx ${opt[p.name].rx.map(dbm).join("/")} dBm` : ""}${p.poeMw ? `, PoE ${(p.poeMw / 1000).toFixed(1)} W` : ""}${p.uplink ? ", uplink" : ""}${p.trunk ? ", " + I18N.tr("trunk") + " " + p.trunk : ""}`;
      const num = p.name.includes("/") ? p.name.split("/").pop() : p.name;
      const isSel = S.portSel?.has(p.name);
      return `<i class="${cls}${big && isSel ? " selected" : ""}" data-port="${esc(p.name)}" data-n="${esc(num)}" ${big ? `onclick="togglePortSelect('${esc(p.name)}', event)"` : ""} title="${esc(tip)}">${big ? `<span class="pnum">${esc(num)}</span>` : ""}</i>`;
    }).join("");
    const grp = `<span class="ledgrp" style="--r:${rows}" title="${g.mod ? "Module ports" : g.tail ? "Combo and SFP ports" : g.fiber ? "SFP ports" : ""}">${cells}</span>`;
    return stacked && g.first ? `${groups[0] === g ? "" : "</div></div>"}<div class="ledmember">${big ? `<span class="ledmlabel">Member ${esc(g.member)}</span>` : ""}<div class="ledrow">${grp}` : grp;
  }).join("");
  return `<div class="leds${big ? " big" : ""}${stacked ? " stack" : ""}">${stacked ? html + "</div></div>" : html}</div>`;
}

// what the faceplate colours mean
function ledKey(ports) {
  const k = [["u", "Up"], ["", "Down"], ["x", "Disabled"], ["b", "STP blocking"]];
  if ((ports || []).some((p) => p.loop)) k.push(["l", "Loop"]);
  return `<span class="ledkey">${k.map(([c, l]) => `<span><i class="${c}"></i>${l}</span>`).join("")}</span>`;
}

// "12/48", plus how many of the rest are disabled rather than down; in the
// Switches table as "12/48/1" with the details on hover (#40)
function portsUp(s, compact) {
  const off = (s.ports || []).filter((p) => !p.enabled).length;
  if (compact) return `<span title="${s.portsUp}/${s.portsTotal} up${off ? ` · ${off} disabled` : ""}">${s.portsUp}/${s.portsTotal}${off ? `/<span class="offn">${off}</span>` : ""}</span>`;
  return `${s.portsUp}/${s.portsTotal}${off ? ` <span class="faint" title="${plural(off, "port")} disabled on the switch">· ${off} disabled</span>` : ""}`;
}

// ---------- site filter ----------
// One site picked in the sidebar narrows the dashboard, switch list, map,
// VLANs and firmware pages, so a change made there only reaches that site.
const NO_SITE = "\u0001none"; // switches without a site; can't clash with a typed name
try { S.site = localStorage.getItem("sd.site") || ""; } catch { S.site = ""; }
const siteOf = (v) => (v?.site || "").trim();
function siteNames() {
  return [...new Set((S.dash?.switches || []).map(siteOf).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}
const siteLabel = () => (S.site === NO_SITE ? "No site" : S.site);
function inSite(v) {
  if (!S.site) return true;
  return S.site === NO_SITE ? !siteOf(v) : siteOf(v) === S.site;
}
// the dashboard data narrowed to the site, with its counts worked out again
function siteDash() {
  const d = S.dash;
  if (!d || !S.site) return d;
  if (S.siteCache?.dash === d && S.siteCache.site === S.site) return S.siteCache.out;
  const sw = d.switches.filter(inSite), ids = new Set(sw.map((v) => v.id));
  // a network-wide issue names its switches in switchIds
  const issues = (d.issues || []).filter((i) => (i.switchId ? ids.has(i.switchId) : (i.switchIds || []).some((id) => ids.has(id))));
  const n = (f) => sw.filter(f).length;
  const out = { ...d, switches: sw, issues, total: sw.length,
    disabled: n((v) => v.disabled), unknown: n((v) => !v.disabled && !v.status.checked),
    online: n((v) => !v.disabled && v.status.checked && v.status.online), offline: n((v) => !v.disabled && v.status.checked && !v.status.online),
    collecting: n((v) => v.status.collecting),
    critical: issues.filter((i) => i.severity === "critical").length, warning: issues.filter((i) => i.severity === "warning").length,
    info: issues.filter((i) => i.severity !== "critical" && i.severity !== "warning").length };
  S.siteCache = { dash: d, site: S.site, out };
  return out;
}
// siteOnly keeps the entries (anything with a switch id) that belong to the site
function siteOnly(list) {
  if (!S.site) return list || [];
  const ids = new Set(siteDash().switches.map((v) => v.id));
  return (list || []).filter((x) => ids.has(x.id));
}
// The site field: free text, plus a list of the sites already in use. A
// <datalist> would do this, but the app's web view doesn't open its arrow.
async function saveAutoUpdate(on) {
  S.settings = { ...(S.settings || {}), noUpdateCheck: !on };
  try { await call("SaveSettings", S.settings); } catch (e) { toast(e.message, true); }
}

// Interface font and size from Settings (issue #25). Defaults change nothing.
const UI_FONTS = { "": null, system: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', verdana: 'Verdana, Tahoma, sans-serif' };
// A floating "back to top" button for whatever is scrolled far down: the
// page itself, or a table that scrolls on its own (issue #31).
(() => {
  let target = null;
  const btn = document.createElement("button");
  btn.className = "totop";
  btn.title = "Back to top";
  btn.innerHTML = "↑";
  btn.onclick = () => { target?.scrollTo({ top: 0, behavior: "smooth" }); };
  const place = () => { if (!document.body.contains(btn)) document.body.appendChild(btn); };
  document.addEventListener("scroll", (e) => {
    const el = e.target === document ? document.scrollingElement : e.target;
    if (!(el instanceof Element) || el.closest?.(".modal, .colmenu, pre")) return;
    place();
    if (el.scrollTop > 400) { target = el; btn.classList.add("on"); }
    else if (el === target) { btn.classList.remove("on"); target = null; }
  }, true);
  window.addEventListener("hashchange", () => { btn.classList.remove("on"); target = null; });
})();

// Ctrl + mouse wheel, Ctrl + = / - / 0 zoom the interface (issue #28), 75–150 %.
let zoomSave = null;
function zoomBy(step) {
  const cur = +S.settings?.uiScale || 100;
  const z = step === 0 ? 100 : Math.min(150, Math.max(75, cur + step));
  if (z === cur && step !== 0) return;
  S.settings = { ...(S.settings || {}), uiScale: z };
  applyLook(S.settings);
  if ($("#uiz")) { if (![...$("#uiz").options].some((o) => +o.value === z)) $("#uiz").insertAdjacentHTML("beforeend", `<option value="${z}">${z}%</option>`); $("#uiz").value = z; }
  toast(`Zoom ${z}%`);
  clearTimeout(zoomSave);
  zoomSave = setTimeout(() => call("SaveSettings", S.settings).catch(() => {}), 600);
}
window.addEventListener("wheel", (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoomBy(e.deltaY < 0 ? 5 : -5); }, { passive: false });
window.addEventListener("keydown", (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  if (e.key === "=" || e.key === "+") { e.preventDefault(); zoomBy(10); }
  else if (e.key === "-") { e.preventDefault(); zoomBy(-10); }
  else if (e.key === "0") { e.preventDefault(); zoomBy(0); }
});

function applyLook(set) {
  const r = document.documentElement;
  const f = UI_FONTS[set?.uiFont || ""];
  f ? r.style.setProperty("--sans", f) : r.style.removeProperty("--sans");
  const z = +set?.uiScale || 100;
  document.body.style.zoom = z === 100 ? "" : String(z / 100);
}

function splitTags(s) { return s.split(",").map((t) => t.trim()).filter(Boolean); }

function siteField(value) {
  const has = siteNames().length > 0;
  return `<label class="f"><span>Site</span><div class="combo"><input type="text" id="ss" value="${esc(value)}" autocomplete="off" spellcheck="false" ${has ? `placeholder="Pick a site or type a new one"` : ""}>
    ${has ? `<button type="button" class="combo-btn" tabindex="-1" title="Sites already in use"><svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button>` : ""}
    <div class="combo-list" hidden></div></div></label>`;
}
function wireSiteField(m) {
  const box = $(".combo", m);
  if (!box) return;
  const inp = $("input", box), list = $(".combo-list", box), btn = $(".combo-btn", box);
  const show = (all) => {
    const q = all ? "" : inp.value.trim().toLowerCase();
    const opts = siteNames().filter((s) => s.toLowerCase().includes(q));
    list.innerHTML = opts.map((s) => `<div class="combo-opt${s === inp.value.trim() ? " on" : ""}" data-v="${esc(s)}">${esc(s)}</div>`).join("");
    list.hidden = !opts.length;
  };
  const hide = () => { list.hidden = true; };
  // mousedown would take focus from the input and close the list before the click lands
  btn?.addEventListener("mousedown", (e) => e.preventDefault());
  btn?.addEventListener("click", (e) => { e.preventDefault(); if (list.hidden) { show(true); inp.focus(); } else hide(); });
  list.addEventListener("mousedown", (e) => {
    const o = e.target.closest("[data-v]");
    e.preventDefault();
    if (o) { inp.value = o.dataset.v; hide(); }
  });
  inp.addEventListener("input", () => show(false));
  inp.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" && list.hidden) { e.preventDefault(); show(true); }
    if (e.key === "Escape" && !list.hidden) { e.stopPropagation(); hide(); }
  });
  inp.addEventListener("blur", hide);
}

// the site name next to a page title, so it's clear the page is narrowed
const siteSub = () => (S.site ? `<span class="sub sitesub">${esc(siteLabel())}</span>` : "");
function setSite(v) {
  S.site = v;
  try { localStorage.setItem("sd.site", v); } catch {}
  // a selection made for another site must not carry over
  S.sel.clear();
  FW.sel.clear();
  SDMap.stop(S.route[0] === "map" || S.route[0] === "monitor");
  route();
}
function sitePicker() {
  const names = siteNames();
  if (!names.length) return "";
  const none = (S.dash?.switches || []).some((v) => !siteOf(v));
  const opt = (v, l) => `<option value="${esc(v)}" ${S.site === v ? "selected" : ""}>${esc(l)}</option>`;
  return `<label class="sitepick${S.site ? " on" : ""}" title="Show and change only this site's switches"><span>Site</span>
    <select onchange="setSite(this.value)">${opt("", "All sites")}${names.map((s) => opt(s, s)).join("")}${none ? opt(NO_SITE, "No site") : ""}</select></label>`;
}

// ---------- shell ----------
// The sidebar can fold down to its icons for wide tables and the map (issue #28).
const BRAND_LOGO = `<span class="brand-logo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="7" rx="2"/><rect x="2" y="13" width="20" height="7" rx="2"/><circle cx="6" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="9.5" cy="7.5" r="1" fill="currentColor" stroke="none"/><path d="M14 7.5h4"/><circle cx="6" cy="16.5" r="1" fill="currentColor" stroke="none"/><circle cx="9.5" cy="16.5" r="1" fill="currentColor" stroke="none"/><path d="M14 16.5h4"/></svg></span>`;

function navMini() { return !!swPref("sd-nav-mini", false); }
function toggleNav() { swSave("sd-nav-mini", !navMini()); renderSide(); }
function renderSide() {
  const r = S.route[0] || "dashboard";
  // a remembered site that no longer exists falls back to all sites
  if (S.dash && S.site && !(S.site === NO_SITE ? S.dash.switches.some((v) => !siteOf(v)) : siteNames().includes(S.site))) S.site = "";
  const sd = siteDash();
  const crit = sd?.critical || 0;
  const fwCount = (sd?.switches || []).filter((v) => !v.disabled && v.firmware?.available && !v.firmware?.staged).length;
  document.body.classList.toggle("navmini", navMini());
  const item = (key, icon, label, extra = "") =>
    `<button title="${label}" class="nav${r === key || (key === "switches" && r === "switch") ? " on" : ""}" data-go="#/${key}">${ICON[icon]}<span>${label}</span>${extra}</button>`;
  $("#side").innerHTML = `
    <div class="brand">${BRAND_LOGO}<div class="brand-txt"><b>MySwitch</b><small>ARUBA NOC</small></div><button class="ib navfold" title="${navMini() ? "Expand the sidebar" : "Collapse the sidebar"}" onclick="toggleNav()">${navMini() ? "»" : "«"}</button></div>
    ${sitePicker()}
    ${item("dashboard", "dash", "Dashboard", crit ? `<span class="count">${crit}</span>` : "")}
    ${item("monitor", "activity", "Monitor")}
    ${item("switches", "list", "Switches")}
    ${item("map", "map", "Network map")}
    ${item("vlans", "vlan", "VLANs")}
    ${item("ports", "port", "Ports")}
    ${item("clients", "client", "Clients")}
    ${item("configs", "doc", "Configs")}
    ${item("firmware", "chip", "Firmware", fwCount ? `<span class="count info">${fwCount}</span>` : "")}
    ${item("settings", "gear", "Settings")}
    <div class="side-foot">
      <button type="button" class="foot-pill nic-pill" onclick="openNICModal(false)" title="Pilih Network Adapter (Ethernet / Wi-Fi) untuk referensi scan & koneksi switch">
        <span>🔌</span>
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${S.activeNIC ? `${esc(S.activeNICName || "NIC")} · <b class="mono">${esc(S.activeNIC)}</b>` : `NIC: <b>Auto (Semua)</b>`}</span>
      </button>
      ${sd ? `<div class="foot-pill"><span class="dot up"></span><span><b>${sd.online}</b> / ${sd.total} online</span></div>` : ""}${sd?.collecting ? `<div style="margin-top:4px;color:var(--accent)">Collecting from ${plural(sd.collecting, "switch").replace("switchs", "switches")}…</div>` : ""}
    </div>`;
}

// URLs go through a data attribute, never into inline JavaScript
document.addEventListener("click", (e) => {
  const u = e.target.closest("[data-open-url]");
  if (u) openURL(u.dataset.openUrl);
  const c = e.target.closest("[data-copy-text]");
  if (c) { e.stopPropagation(); copyText(c.dataset.copyText); }
  // port access actions: names read from the switch stay out of inline JavaScript
  const a = e.target.closest("[data-pa]");
  if (a) {
    e.stopPropagation();
    const fn = { removeRadius, paEditOne, openRoleEditor, deleteRole }[a.dataset.pa];
    if (fn) fn(a.dataset.arg);
  }
});

document.addEventListener("click", (e) => {
  if (e.target.closest(".nogo")) return; // checkboxes and row buttons don't open the switch
  const go = e.target.closest("[data-go]");
  if (go) { e.preventDefault(); location.hash = go.dataset.go; }
});

window.addEventListener("hashchange", route);

async function route() {
  try {
    await showRoute();
  } catch (e) {
    showError("Opening " + (location.hash || "#/dashboard"), e);
  }
}

async function showRoute() {
  // a dialog belongs to the page it was opened on
  if (S.modalOpen) { $(".veil")?.remove(); S.modalOpen = false; }
  const h = location.hash.replace(/^#\/?/, "") || "dashboard";
  S.route = h.split("/").map(decodeURIComponent);
  if (S.route[0] !== "map") SDMap.stop(S.route[0] === "monitor");
  if (S.route[0] !== "monitor" && typeof stopMonitor === "function") stopMonitor(S.route[0] === "map");
  renderSide();
  const [page, a, b, c] = S.route;
  const main = $("#main");
  // a switch opened from another page goes back there, scrolled where it was (#33)
  S.scrollMem = S.scrollMem || {};
  if (S.here) S.scrollMem[S.here] = main.scrollTop;
  if (page !== "switch") S.from = location.hash || "#/dashboard";
  S.here = location.hash;
  main.scrollTop = 0;
  if (page === "switch") {
    S.tab = b || "overview";
    S.jumpPort = b === "ports" && c ? c : "";
    S.jumpConfigQuery = b === "config" && c ? c : "";
    await loadDetail(a);
  } else if (page === "switches") renderSwitches();
  else if (page === "monitor") renderMonitor();
  else if (page === "map") renderMap();
  else if (page === "vlans") await renderVLANs();
  else if (page === "ports") renderAllPorts();
  else if (page === "clients") await renderClients();
  else if (page === "configs") renderConfigSearch();
  else if (page === "firmware") renderFirmware();
  else if (page === "settings") renderSettings();
  else renderDashboard();
  if (S.restore === location.hash) main.scrollTop = S.scrollMem[location.hash] || 0;
  S.restore = null;
}
const BACK_TO = { dashboard: "Dashboard", monitor: "Monitor", switches: "Switches", map: "Network map", vlans: "VLANs", ports: "Ports", clients: "Clients", configs: "Configs", firmware: "Firmware" };
function goBack() {
  const to = S.from && S.from.replace(/^#\/?/, "").split("/")[0] in BACK_TO ? S.from : "#/switches";
  S.restore = to;
  location.hash = to;
}

async function refreshData() {
  S.dash = await call("GetDashboard");
  renderSide();
  if (S.modalOpen) return;
  const page = S.route[0] || "dashboard";
  if (page === "dashboard") renderDashboard();
  if (page === "switches") renderSwitches(true);
  if (page === "switch" && S.detail) {
    // these tabs follow every change; the others reload once a collection brings new data,
    // except where a redraw would throw away what the user is doing
    const live = ["overview", "stp", "ports", "neighbors", "logs"].includes(S.tab);
    const v = S.dash?.switches.find((x) => x.id === S.detail.id);
    const fresh = v?.summary?.collectedAt && v.summary.collectedAt !== S.detail.summary?.collectedAt;
    // typing in the Ports search: only its rows are redrawn, so the box keeps focus
    if (S.tab === "ports" && document.activeElement?.closest?.("#ptools")) call("GetSwitch", S.route[1]).then((d) => { S.detail = d; portRows(); }).catch(() => {});
    else if (live || (fresh && !["console", "config"].includes(S.tab))) loadDetail(S.route[1], true);
    updateDetailHead();
  }
  if (page === "map") SDMap.reload();
  if (page === "firmware") renderFirmware(true);
  if (page === "vlans") renderVLANs(true);
  if (page === "ports") allPortRows();
}

// ---------- dashboard ----------
function renderDashboard() {
  const d = siteDash();
  if (!d) return;
  const main = $("#main");
  if (!d.total) {
    main.innerHTML = `<div class="page"><div class="head"><h1>Dashboard</h1></div>
      <div class="panel"><div class="empty"><h3>No switches yet</h3>
      <p>Add your switches by address. MySwitch logs in over SSH, reads their state and keeps checking them.</p>
      <button class="btn primary" onclick="openSwitchModal()">${ICON.plus}Add switch</button>
      <button class="btn" onclick="openBulkModal()">Add many</button></div></div></div>`;
    return;
  }
  const pct = (n) => (d.total ? (n / d.total) * 100 : 0);
  const cats = {};
  for (const i of (d.issues || []).filter(sevMatch)) cats[i.category] = (cats[i.category] || 0) + 1;
  if (S.icat && !cats[S.icat]) S.icat = "";
  const refocus = document.activeElement?.id === "iq" ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
  const chip = (k, label, n) => `<button class="chip${S.filter === k ? " on" : ""}" onclick="S.filter='${k}';renderDashboard()">${label}${n !== undefined ? ` ${n}` : ""}</button>`;
  const bySev = { critical: 0, warning: 1, info: 2, "": 3 };
  // offline first, then by worst problem; disabled switches go last
  const rank = (v) => (v.disabled ? 2 : v.status.checked && !v.status.online ? 0 : 1);
  const plates = [...d.switches].sort((a, b) => rank(a) - rank(b) || bySev[a.worst || ""] - bySev[b.worst || ""]);
  main.innerHTML = `<div class="page dash-page">
    <div class="head"><h1>Dashboard</h1>${siteSub()}<span class="grow"></span>
      <button class="btn primary" onclick="refreshAll(this)">${ICON.refresh}Collect now</button></div>
    ${d.loading ? `<div class="panel" style="padding:10px 14px;margin-bottom:14px" role="status">Loading saved data… ${d.total - d.loading} of ${d.total} switches</div>` : ""}
    <div class="kpi-grid">
      <div class="kpi-card ok-card" onclick="S.swFilter='online';location.hash='#/switches'">
        <div class="kpi-top"><span class="kpi-lbl">Online Switches</span><span class="kpi-ico ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4 12 14.01l-3-3"/></svg></span></div>
        <div class="kpi-val ok">${d.online}<small> / ${d.total}</small></div>
        <div class="bar" style="height:5px;margin-top:10px"><i style="width:${pct(d.online)}%;background:linear-gradient(90deg,#10b981,#34d399)"></i></div>
      </div>
      <div class="kpi-card ${d.offline ? "crit-card" : ""}" onclick="S.swFilter='offline';location.hash='#/switches'">
        <div class="kpi-top"><span class="kpi-lbl">Offline</span><span class="kpi-ico ${d.offline ? "bad" : "faint"}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg></span></div>
        <div class="kpi-val ${d.offline ? "bad" : "muted"}">${d.offline}</div>
        <div class="kpi-sub">${d.offline ? "Unreachable via check" : "All switches reachable"}</div>
      </div>
      <div class="kpi-card ${d.critical ? "crit-card" : ""}" onclick="S.filter='critical';renderDashboard()">
        <div class="kpi-top"><span class="kpi-lbl">Critical Alerts</span><span class="kpi-ico ${d.critical ? "bad" : "faint"}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></span></div>
        <div class="kpi-val ${d.critical ? "bad" : "muted"}">${d.critical}</div>
        <div class="kpi-sub">${d.critical ? "Needs immediate attention" : "Zero critical issues"}</div>
      </div>
      <div class="kpi-card ${d.warning ? "warn-card" : ""}" onclick="S.filter='warning';renderDashboard()">
        <div class="kpi-top"><span class="kpi-lbl">Warnings</span><span class="kpi-ico ${d.warning ? "warnc" : "faint"}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></span></div>
        <div class="kpi-val ${d.warning ? "warnc" : "muted"}">${d.warning}</div>
        <div class="kpi-sub">${d.disabled ? `${d.disabled} paused · ` : ""}${d.info || 0} notes</div>
      </div>
    </div>
    <div class="dash">
      <section class="panel dash-col">
        <h2>Problems<span class="grow"></span><span class="chips">${chip("all", "Critical & warnings")}${chip("critical", "Critical", d.critical)}${chip("warning", "Warnings", d.warning)}${chip("info", "Notes", d.info)}</span></h2>
        <div class="ifilter"><span class="searchbox">${ICON.search}<input type="search" id="iq" placeholder="Filter problems  /" value="${esc(S.iq || "")}" title="Matches the problem, the switch name and the details, e.g. telnet, fan, core, optical"></span>
          <select id="icat"><option value="">All categories</option>${Object.keys(cats).sort().map((c) => `<option value="${esc(c)}" ${c === S.icat ? "selected" : ""}>${esc(c)} (${cats[c]})</option>`).join("")}</select>
          <span class="faint" id="icount"></span></div>
        <div class="issues-scroll" id="issuelist"></div>
      </section>
      <section class="panel dash-col">
        <h2>Switches<span class="grow"></span>${ledKey(d.switches.flatMap((v) => v.summary?.ports || []))}<span style="width:12px"></span><a data-go="#/switches" class="btn small" style="height:24px;font-size:12px">View all →</a></h2>
        <div class="rack issues-scroll">${plates.map(plate).join("")}</div>
      </section>
    </div></div>`;
  renderIssueList();
  const iq = $("#iq");
  iq.oninput = () => { S.iq = iq.value; renderIssueList(); };
  iq.onkeydown = (e) => { if (e.key === "Escape" && iq.value) { e.stopPropagation(); iq.value = S.iq = ""; renderIssueList(); } };
  $("#icat").onchange = (e) => { S.icat = e.target.value; renderIssueList(); };
  if (refocus) { iq.focus(); iq.setSelectionRange(refocus[0], refocus[1]); }
}

// the problems list on the dashboard: severity chips, a category and free text
function sevMatch(i) { return S.filter === "all" || !S.filter ? i.severity !== "info" : i.severity === S.filter; }
function renderIssueList() {
  const box = $("#issuelist");
  if (!box || !S.dash) return;
  const words = (S.iq || "").toLowerCase().split(/\s+/).filter(Boolean);
  const all = (siteDash().issues || []).filter(sevMatch);
  const list = all.filter((i) => (!S.icat || i.category === S.icat) &&
    words.every((w) => `${i.title} ${i.switchName} ${i.detail} ${i.category}`.toLowerCase().includes(w)));
  const filtered = words.length || S.icat;
  box.innerHTML = list.length ? list.map(issueRow).join("") : `<div class="empty"><h3>${filtered ? "No matches" : "Nothing to fix"}</h3><p>${filtered ? "No problems match this filter." : S.filter === "all" ? "No critical problems or warnings across your switches." : "No items in this category."}</p>${filtered ? `<button class="btn small" onclick="S.iq='';S.icat='';renderDashboard()">Clear filter</button>` : ""}</div>`;
  $("#icount").textContent = filtered ? `${list.length} of ${all.length}` : "";
}

function issueRow(i) {
  const go = i.switchId ? `data-go="#/switch/${i.switchId}"` : "";
  return `<div class="issue" ${go}><div class="issue-sev"><span class="sev ${i.severity}">${{ critical: "Critical", warning: "Warning", info: "Note" }[i.severity]}</span></div>
    <div class="issue-body"><div class="issue-head"><span class="t">${esc(i.title)}</span><span class="sw-pill">${esc(i.switchName)}</span></div>${i.detail ? `<div class="d">${esc(i.detail)}</div>` : ""}</div></div>`;
}

function statusDot(v) {
  if (!v.status.checked) return `<span class="dot" title="Not checked yet"></span>`;
  return v.status.online ? `<span class="dot up" title="Online"></span>` : `<span class="dot down" title="Offline"></span>`;
}

function plate(v) {
  const s = v.summary;
  const name = v.name || s?.hostname || v.host;
  const meta = v.disabled ? `<span class="faint">disabled</span>` : !v.status.online && v.status.checked ? `<span class="bad">offline ${ago(v.status.since)}</span>` :
    `<span class="ip-pill mono">${esc(v.host)}</span>${v.status.latencyMs ? ` <span class="faint" style="font-size:11.5px">${v.status.latencyMs} ms</span>` : ""}`;
  return `<div class="plate${v.disabled ? " off" : ""}" data-go="#/switch/${v.id}">
    <div class="nm">${v.disabled ? `<span class="dot"></span>` : statusDot(v)}<b>${esc(name)}</b>${v.worst ? `<span class="sev ${v.worst}">${(v.issues || []).length}</span>` : ""}${v.status.collecting ? `<span class="faint" style="font-size:12px">collecting</span>` : ""}</div>
    <div class="meta">${meta}</div>
    <div class="leds-wrap" style="grid-column:1/-1">${s?.ports?.length ? leds(s.ports, { ports: s.ports.filter((p) => p.blocking).map((p) => ({ port: p.name, state: "Blocking" })) }) : s ? `<div class="faint" style="font-size:12.5px">${esc(s.model || s.family)} ${s.portsTotal ? `· ${portsUp(s)} ports up` : ""}</div>` : `<div class="faint" style="font-size:12.5px">No data collected yet</div>`}</div>
  </div>`;
}

async function refreshAll(btn) {
  btn?.classList.add("spin");
  if (S.site) {
    const ids = siteDash().switches.filter((v) => !v.disabled).map((v) => v.id);
    await Promise.all(ids.map((id) => call("Refresh", id)));
    toast(`Collecting from ${siteLabel()}`);
  } else {
    await call("RefreshAll");
    toast("Collecting from all online switches");
  }
  setTimeout(() => btn?.classList.remove("spin"), 1500);
}

// ---------- switches list ----------
// search matches name, address, site, model, software, family, status words, any port's name/description, AND learned client MAC addresses
function extractMacToken(q) {
  const words = (q || "").trim().split(/\s+/).filter(Boolean);
  for (const w of words) {
    if (/^\d+(?:\.\d+)+$/.test(w)) continue; // IPv4 dotted decimal
    if (/^[0-9a-f]+(?:[:\-][0-9a-f]*)+$/i.test(w)) {
      const hex = w.replace(/[^0-9a-f]/gi, "");
      if (hex.length >= 4 && hex.length <= 12) return { raw: w, clean: hex.toLowerCase() };
    }
    if (/^[0-9a-f]{4}(?:\.[0-9a-f]*){1,2}$/i.test(w)) {
      const hex = w.replace(/[^0-9a-f]/gi, "");
      if (hex.length >= 4 && hex.length <= 12) return { raw: w, clean: hex.toLowerCase() };
    }
    if (/^[0-9a-f]{4,12}$/i.test(w)) {
      if ((/[a-f]/i.test(w) && /\d/.test(w)) || w.length >= 6) return { raw: w, clean: w.toLowerCase() };
    }
  }
  return null;
}
let macSearchTimer = null;
function effectiveMacHits() {
  let hits = S.macSearch?.hits || [];
  if (S.site && S.dash) {
    const ids = new Set(siteDash().switches.map((v) => v.id));
    hits = hits.filter((h) => ids.has(h.switchId));
  }
  const hasEdge = new Set(hits.filter((h) => h.edge).map((h) => h.mac));
  return hits.filter((h) => h.edge || !hasEdge.has(h.mac));
}
function macHitsForSwitch(v, q) {
  const tok = extractMacToken(q);
  if (!tok || S.macSearch?.token !== tok.clean) return [];
  return effectiveMacHits().filter((h) => h.switchId === v.id);
}
function scheduleMacLookup(q, page) {
  const tok = extractMacToken(q);
  if (!tok) {
    if (macSearchTimer) { clearTimeout(macSearchTimer); macSearchTimer = null; }
    S.macSearch = { token: "", hits: [], loading: false, at: 0 };
    return;
  }
  const fresh = S.macSearch && S.macSearch.token === tok.clean && (S.macSearch.loading || Date.now() - S.macSearch.at < 8000);
  if (fresh) return;
  if (macSearchTimer) clearTimeout(macSearchTimer);
  const clean = tok.clean;
  S.macSearch = { token: clean, hits: S.macSearch?.token === clean ? S.macSearch.hits : [], loading: true, at: Date.now() };
  macSearchTimer = setTimeout(async () => {
    macSearchTimer = null;
    try {
      const hits = await call("FindMAC", clean) || [];
      const curQ = page === "ports" ? S.apf?.q : S.query;
      if (extractMacToken(curQ)?.clean !== clean) return;
      S.macSearch = { token: clean, hits, loading: false, at: Date.now() };
      if (page === "ports" && S.route[0] === "ports") allPortRows(true);
      else if (page === "switches" && S.route[0] === "switches") renderSwitches(true, true);
    } catch {
      if (S.macSearch?.token === clean) S.macSearch.loading = false;
    }
  }, 110);
}
function switchBaseHay(v) {
  const s = v.summary || {};
  const state = v.disabled ? "disabled paused" : !v.status.checked ? "unknown" : v.status.online ? "online up" : "offline down";
  return [v.name, v.host, v.site, v.notes, ...(v.tags || []).map((t) => t + " #" + t), s.hostname, s.model, s.software, s.bootRom, s.family, s.serial, state, v.worst, v.worst ? "problem" : ""].join(" ").toLowerCase();
}
function matchingPorts(v, q) {
  const words = (q || "").toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const tok = extractMacToken(q);
  const hasMac = macHitsForSwitch(v, q).length > 0;
  const base = switchBaseHay(v);
  const need = words.filter((w) => !base.includes(w) && !(hasMac && tok && w === tok.raw.toLowerCase()));
  if (!need.length) return [];
  return (v.summary?.ports || []).filter((p) => {
    const ph = [p.name, p.description, p.trunk, p.speed, p.type].join(" ").toLowerCase();
    return need.every((w) => ph.includes(w));
  });
}
function switchMatches(v, q) {
  if (!q || !q.trim()) return true;
  const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const ports = (v.summary?.ports || []).map((p) => [p.name, p.description, p.trunk].join(" ")).join(" ").toLowerCase();
  const hay = switchBaseHay(v) + " " + ports;
  const tok = extractMacToken(q);
  const hasMac = macHitsForSwitch(v, q).length > 0;
  return words.every((w) => hay.includes(w) || (hasMac && tok && w === tok.raw.toLowerCase()));
}

// ---------- switch list columns (issue #25) ----------

// Size of the port panel on the Overview and Ports tabs (issues #28, #37), and
// whether port numbers show under the ports, remembered on this computer.
function ledZoom() { return +swPref("sd-led-zoom", 1) || 1; }
function setLedZoom(z) {
  swSave("sd-led-zoom", z);
  document.querySelectorAll(".ledzoom").forEach((e) => e.style.setProperty("--ledz", z));
  document.querySelectorAll(".seg button[data-z]").forEach((b) => b.classList.toggle("on", +b.dataset.z === z));
}
function setLedNums(on) {
  swSave("sd-led-nums", on);
  document.querySelectorAll(".ledzoom").forEach((e) => e.classList.toggle("nums", on));
}
function ledPanel(snap, extra = "") {
  const lz = ledZoom(), nums = !!swPref("sd-led-nums", false);
  return `<div class="ledzoom${nums ? " nums" : ""}" style="--ledz:${lz}">${leds(snap.ports, snap.stp, true, snap.optics)}</div>
    <div style="margin:8px 0 16px;display:flex;gap:16px;align-items:center;flex-wrap:wrap">${ledKey(snap.ports)}${extra}<span class="grow" style="flex:1"></span>
    <label class="check" style="font-size:13px" title="Show port numbers under the ports"><input type="checkbox" ${nums ? "checked" : ""} onchange="setLedNums(this.checked)"> Port numbers</label>
    <span class="seg" title="Size of the port panel">${[[1, "S"], [1.4, "M"], [1.8, "L"], [2.3, "XL"]].map(([z, l]) => `<button data-z="${z}" class="${lz === z ? "on" : ""}" onclick="setLedZoom(${z})">${l}</button>`).join("")}</span></div>`;
}
// Clicking a port on the Ports tab's panel goes to its row in the table (#37).
function goPortRow(name) {
  let tr = document.querySelector(`#ptbody tr[data-port="${CSS.escape(name)}"]`);
  if (!tr && S.pf) {
    S.pf.q = S.pf.status = S.pf.speed = "";
    document.querySelectorAll("#ptools input, #ptools select").forEach((e) => (e.value = ""));
    portRows();
    tr = document.querySelector(`#ptbody tr[data-port="${CSS.escape(name)}"]`);
  }
  if (!tr) return;
  tr.scrollIntoView({ block: "center", behavior: "smooth" });
  tr.classList.remove("flash");
  void tr.offsetWidth;
  tr.classList.add("flash");
}

// One short uptime format for every family (issue #27): "64d 19h", "5h 12m".
function fmtUptime(s) {
  const t = s?.uptimeSec;
  if (!t) return s?.uptime || "";
  const d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600), m = Math.floor((t % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
}

// IPv4 sorts by number (10.0.0.20 before 10.0.0.132); anything else by text.
function ipKey(h) {
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(h || "");
  return m ? m.slice(1).reduce((n, x) => n * 256 + +x, 0) : h || "";
}
const sevRank = { critical: 3, warning: 2, info: 1, note: 0 };
function cpuTip(o) {
  if (!o) return "";
  const parts = [];
  if (o.cpu1m != null && o.cpu1m >= 0) parts.push(`1m avg: ${o.cpu1m}%`);
  if (o.cpu5m != null && o.cpu5m >= 0) parts.push(`5m avg: ${o.cpu5m}%`);
  if (o.cpuInstant != null && o.cpuInstant >= 0) parts.push(`Instant (CLI): ${o.cpuInstant}%`);
  return parts.join(" · ");
}
const tagChips = (v) => (v.tags || []).map((t) => `<span class="tag link nogo" onclick="event.stopPropagation();filterTag(this.textContent)">${esc(t)}</span>`).join(" ");
const SW_COLS = [
  { id: "name", label: "Name", key: (v) => (v.name || v.summary?.hostname || "").toLowerCase(), cell: (v) => {
    const hits = S.query ? matchingPorts(v, S.query) : [];
    const mhits = S.query ? macHitsForSwitch(v, S.query) : [];
    const ppills = hits.slice(0, 3).map((p) => `<a class="tag mono nogo" style="margin-top:4px;margin-right:4px;color:var(--accent);border-color:rgba(56,189,248,.35);background:rgba(56,189,248,.1)" href="#/switch/${v.id}/ports/${encodeURIComponent(p.name)}" onclick="event.stopPropagation()" title="Buka port ${esc(p.name)}${p.description ? ' (' + esc(p.description) + ')' : ''}">${esc(p.name)}${p.description ? ': ' + esc(p.description) : ''}</a>`).join("");
    const mpills = mhits.slice(0, 3).map((h) => `<a class="tag mono nogo" style="margin-top:4px;margin-right:4px;color:var(--up);border-color:rgba(74,222,128,.35);background:rgba(74,222,128,.1)" href="#/switch/${v.id}/ports/${encodeURIComponent(h.port)}" onclick="event.stopPropagation()" title="Client MAC ${esc(h.mac)} di port ${esc(h.port)}${h.portName ? ' (' + esc(h.portName) + ')' : ''}${h.vlan ? ' · VLAN ' + h.vlan : ''}${h.edge ? '' : ' · Uplink ke ' + esc(h.uplink)}">MAC ${esc(h.mac)} → ${esc(h.port)}${h.portName ? ' (' + esc(h.portName) + ')' : ''}${!h.edge && h.uplink ? ' · uplink' : ''}</a>`).join("");
    const extra = Math.max(0, hits.length - 3) + Math.max(0, mhits.length - 3);
    const more = extra ? ` <span class="faint" style="font-size:11.5px">+${extra} more</span>` : "";
    return `${esc(v.name || v.summary?.hostname || "")}${v.disabled ? ` <span class="tag">disabled</span>` : ""}${hits.length || mhits.length ? `<div class="sw-porthits">${ppills}${mpills}${more}</div>` : ""}`;
  } },
  { id: "host", label: "Address", cls: "mono", key: (v) => ipKey(v.host), cell: (v) => esc(v.host) },
  { id: "site", label: "Site", key: (v) => v.site || "", cell: (v) => esc(v.site) },
  { id: "tags", label: "Tags", key: (v) => (v.tags || []).join(" ").toLowerCase(), cell: tagChips },
  { id: "model", label: "Model", cls: "ellip", key: (v) => v.summary?.model || "", cell: (v) => `<span title="${esc(v.summary?.family || "")}">${esc(v.summary?.model || "")}</span>` },
  { id: "serial", label: "Serial", cls: "mono", hidden: true, key: (v) => v.summary?.serial || "", cell: (v) => esc(v.summary?.serial || "") },
  { id: "software", label: "Software", cls: "mono", key: (v) => v.summary?.software || "", cell: (v) => esc(v.summary?.software || "") },
  { id: "bootrom", label: "Boot ROM", cls: "mono", hidden: true, key: (v) => v.summary?.bootRom || "", cell: (v) => esc(v.summary?.bootRom || "") },
  { id: "firmware", label: "Firmware", key: (v) => (canUpdate(v) ? 0 : 1), cell: (v) => fwCell(v) },
  { id: "cpu", label: "CPU", num: true, cls: "num", key: (v) => (v.summary?.cpu >= 0 ? v.summary.cpu : ""), cell: (v) => (v.summary?.cpu >= 0 ? `<span title="${esc(cpuTip(v.summary))}">${v.summary.cpu}%</span>` : "") },
  { id: "mem", label: "Mem", num: true, cls: "num", key: (v) => (v.summary?.memory >= 0 ? v.summary.memory : ""), cell: (v) => (v.summary?.memory >= 0 ? v.summary.memory + "%" : "") },
  { id: "ports", label: "Ports up", num: true, cls: "num", key: (v) => (v.summary?.portsTotal ? v.summary.portsUp : ""), cell: (v) => (v.summary?.portsTotal ? portsUp(v.summary, true) : "") },
  { id: "vlans", label: "VLANs", num: true, cls: "num", key: (v) => (v.summary?.vlans ? v.summary.vlans : ""), cell: (v) => (v.summary?.vlans ? `<a class="nogo" style="color:inherit" data-go="#/switch/${v.id}/vlans" title="Open the VLANs tab">${v.summary.vlans}</a>` : "") },
  { id: "uptime", label: "Uptime", hidden: true, key: (v) => v.summary?.uptimeSec || "", cell: (v) => `<span title="${esc(v.summary?.uptime || "")}">${esc(fmtUptime(v.summary))}</span>` },
  { id: "stp", label: "STP", key: (v) => v.summary?.stpRole || "", cell: (v) => esc(v.summary?.stpRole || "") },
  { id: "problems", label: "Problems", key: (v) => (v.worst ? sevRank[v.worst] * 1000 + (v.issues || []).length : ""), cell: (v) => (v.worst ? `<span class="sev ${v.worst}">${(v.issues || []).length}</span>` : "") },
  { id: "collected", label: "Collected", cls: "faint", key: (v) => (v.summary?.collectedAt ? -new Date(v.summary.collectedAt).getTime() : ""), cell: (v) => (v.status.collecting ? "now" : ago(v.summary?.collectedAt)) },
];

function swPref(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch { return def; } }
function swSave(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
// the user's column order; columns added in later versions go where they're defined
function swOrdered() {
  const order = swPref("sd-cols-order", []);
  const pos = (c) => { const i = order.indexOf(c.id); return i < 0 ? SW_COLS.indexOf(c) + 0.5 : i; };
  return order.length ? [...SW_COLS].sort((a, b) => pos(a) - pos(b)) : SW_COLS;
}
// Drag a header's right edge to resize the column (issue #28).
function colResize(e, id) {
  e.preventDefault();
  e.stopPropagation();
  const th = e.target.closest("th");
  const x0 = e.clientX, w0 = th.getBoundingClientRect().width;
  let w = w0;
  const move = (ev) => { w = Math.max(40, Math.round(w0 + ev.clientX - x0)); th.style.width = th.style.minWidth = th.style.maxWidth = w + "px"; };
  const up = () => {
    document.removeEventListener("mousemove", move);
    document.removeEventListener("mouseup", up);
    const ws = swPref("sd-cols-width", {});
    ws[id] = w;
    swSave("sd-cols-width", ws);
    renderSwitches(true);
  };
  document.addEventListener("mousemove", move);
  document.addEventListener("mouseup", up);
}
// Drag a header onto another to move the column (issue #28).
function wireColumnDrag() {
  const head = document.querySelector(".swlist thead");
  if (!head) return;
  let from = null;
  head.addEventListener("dragstart", (e) => { const th = e.target.closest("th[data-col]"); if (!th) return; from = th.dataset.col; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", from); });
  head.addEventListener("dragover", (e) => { const th = e.target.closest("th[data-col]"); if (from && th) { e.preventDefault(); head.querySelectorAll(".dropat").forEach((x) => x.classList.remove("dropat")); th.classList.add("dropat"); } });
  head.addEventListener("dragleave", (e) => e.target.closest?.("th")?.classList.remove("dropat"));
  head.addEventListener("drop", (e) => {
    const th = e.target.closest("th[data-col]");
    if (!from || !th || th.dataset.col === from) return;
    e.preventDefault();
    const ids = swOrdered().map((c) => c.id).filter((x) => x !== from);
    ids.splice(ids.indexOf(th.dataset.col), 0, from);
    swSave("sd-cols-order", ids);
    from = null;
    renderSwitches(true);
  });
  head.addEventListener("dragend", () => { from = null; head.querySelectorAll(".dropat").forEach((x) => x.classList.remove("dropat")); });
}

function swHidden() { return new Set(swPref("sd-cols-hidden", SW_COLS.filter((c) => c.hidden).map((c) => c.id))); }
function swSort() { return swPref("sd-cols-sort", { col: "name", dir: 1 }); }
function sortSwitches(id) {
  const s = swSort();
  swSave("sd-cols-sort", s.col === id ? { col: id, dir: -s.dir } : { col: id, dir: 1 });
  renderSwitches(true);
}
function filterTag(t) {
  S.query = "#" + t.toLowerCase();
  if (location.hash !== "#/switches") { location.hash = "#/switches"; return; }
  if ($("#swsearch")) $("#swsearch").value = S.query;
  renderSwitches(true);
}
function openColumns(btn) {
  document.querySelector(".colmenu")?.remove();
  const hidden = swHidden();
  const menu = document.createElement("div");
  menu.className = "colmenu";
  menu.innerHTML = `<div class="faint" style="font-size:12px;padding:4px 8px 6px">Columns</div>` + swOrdered().map((c) => `<label class="check"><input type="checkbox" data-col="${c.id}" ${hidden.has(c.id) ? "" : "checked"}> ${esc(c.label)}</label>`).join("") +
    `<div style="padding:6px 8px 2px"><a onclick="swSave('sd-cols-hidden', SW_COLS.filter((c) => c.hidden).map((c) => c.id));swSave('sd-cols-order', []);swSave('sd-cols-width', {});document.querySelector('.colmenu')?.remove();renderSwitches(true)">Reset columns</a></div>`;
  document.body.appendChild(menu);
  const r = btn.getBoundingClientRect();
  menu.style.top = r.bottom + 4 + "px";
  menu.style.left = Math.max(8, r.right - menu.offsetWidth) + "px";
  menu.addEventListener("change", (e) => {
    const h = swHidden();
    e.target.checked ? h.delete(e.target.dataset.col) : h.add(e.target.dataset.col);
    swSave("sd-cols-hidden", [...h]);
    renderSwitches(true);
  });
  setTimeout(() => document.addEventListener("click", function off(e) { if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener("click", off); } }), 0);
}

S.sel = new Set();
S.swFilter = S.swFilter || "";
const switchesWord = (n) => `${n} switch${n === 1 ? "" : "es"}`;

function setSwFilter(f) {
  S.swFilter = f;
  renderSwitches(true);
}

function renderSwitches(soft, noMacFetch) {
  const d = siteDash();
  if (!d) return;
  if (!noMacFetch) scheduleMacLookup(S.query, "switches");
  let rows = d.switches.filter((v) => switchMatches(v, S.query));
  if (S.swFilter === "online") {
    rows = rows.filter((v) => !v.disabled && v.status.checked && v.status.online);
  } else if (S.swFilter === "offline") {
    rows = rows.filter((v) => !v.disabled && ((v.status.checked && !v.status.online) || (!v.status.online && !v.summary)));
  } else if (S.swFilter === "disabled") {
    rows = rows.filter((v) => v.disabled);
  }
  const ids = new Set(d.switches.map((v) => v.id));
  for (const id of S.sel) if (!ids.has(id)) S.sel.delete(id);
  const allOn = rows.length > 0 && rows.every((v) => S.sel.has(v.id));
  const cols = swOrdered().filter((c) => !swHidden().has(c.id));
  const widths = swPref("sd-cols-width", {});
  const wst = (c) => (widths[c.id] ? ` style="width:${widths[c.id]}px;min-width:${widths[c.id]}px;max-width:${widths[c.id]}px"` : "");
  const srt = swSort();
  const sc = SW_COLS.find((c) => c.id === srt.col);
  if (sc) {
    const k = sc.key;
    rows.sort((a, b) => {
      const x = k(a), y = k(b);
      const e = x === "" || x === undefined || x === null, f = y === "" || y === undefined || y === null;
      if (e !== f) return e ? 1 : -1; // empty values last either way
      const r = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: "base" });
      return srt.dir * r || (ipKey(a.host) - ipKey(b.host));
    });
  }
  const th = (c) => `<th class="${c.num ? "num " : ""}sortable${srt.col === c.id ? " sorted" : ""}" data-col="${c.id}" draggable="true" onclick="sortSwitches('${c.id}')" title="Sort by ${esc(c.label)}. Drag to move, drag the edge to resize."${wst(c)}>${esc(c.label)}${srt.col === c.id ? `<span class="arrow">${srt.dir > 0 ? "▲" : "▼"}</span>` : ""}<span class="colgrip" onmousedown="colResize(event, '${c.id}')" onclick="event.stopPropagation()"></span></th>`;
  const table = `<table class="swlist"><thead><tr>
      <th class="cb nogo"><input type="checkbox" title="Select all shown" ${allOn ? "checked" : ""} onchange="selectAll(this.checked)"></th>
      <th></th>${cols.map(th).join("")}<th></th></tr></thead><tbody>
    ${rows.map((v) => {
      return `<tr class="click${v.disabled ? " off" : ""}${S.sel.has(v.id) ? " picked" : ""}" data-go="#/switch/${v.id}">
      <td class="cb nogo"><input type="checkbox" ${S.sel.has(v.id) ? "checked" : ""} onchange="toggleSel('${v.id}', this.checked)"></td>
      <td>${v.disabled ? `<span class="dot" title="Disabled"></span>` : statusDot(v)}</td>
      ${cols.map((c) => `<td class="${c.cls || ""}${widths[c.id] ? " fixw" : ""}"${widths[c.id] ? ` style="max-width:${widths[c.id]}px"` : ""}>${c.cell(v)}</td>`).join("")}
      <td class="acts nogo">${v.cloud ? `<span class="ib" style="visibility:hidden">${ICON.globe}</span>` : `<button class="ib" title="Open the web interface" onclick="openWeb('${v.id}')">${ICON.globe}</button>`}${v.cloud || v.web ? `<span class="ib" style="visibility:hidden">${ICON.term}</span>` : `<button class="ib" title="Open in your SSH client" onclick="openSSH('${v.id}')">${ICON.term}</button>`}${canUpdate(v) ? `<button class="ib" title="Update firmware to ${esc(v.firmware.available)}" onclick="openUpgradeDialog(['${v.id}'])">${ICON.up}</button>` : `<span class="ib" style="visibility:hidden">${ICON.up}</span>`}<button class="ib" title="${v.disabled ? "Enable" : "Disable"}" onclick="setDisabled(['${v.id}'], ${!v.disabled})">${v.disabled ? ICON.play : ICON.pause}</button><button class="ib danger" title="Delete" onclick="deleteSwitches(['${v.id}'])">${ICON.trash}</button></td></tr>`;
    }).join("")}</tbody></table>
    ${rows.length ? "" : `<div class="empty">No switches match “${esc(S.query)}”. <a onclick="clearSearch()">Clear search</a></div>`}`;
  const n = S.sel.size;
  const bar = n ? `<div class="selbar"><b>${n} selected</b><span class="grow"></span>
      <button class="btn small" onclick="openMany([...S.sel], 'web')" title="Open each selected switch's web interface in the browser">${ICON.globe}Web</button>
      <button class="btn small" onclick="openMany([...S.sel], 'ssh')" title="Open an SSH session to each selected switch">${ICON.term}SSH</button>
      <button class="btn small" onclick="refreshSel()">${ICON.refresh}Collect now</button>
      <button class="btn small" onclick="openUpgradeDialog([...S.sel])">${ICON.up}Update firmware</button>
      <button class="btn small" onclick="setDisabled([...S.sel], true)">${ICON.pause}Disable</button>
      <button class="btn small" onclick="setDisabled([...S.sel], false)">${ICON.play}Enable</button>
      <button class="btn small danger" onclick="deleteSwitches([...S.sel])">${ICON.trash}Delete</button>
      <button class="btn small" onclick="S.sel.clear();renderSwitches(true)">Clear</button></div>` : "";
  const filterTabs = `
    <div class="sw-filter-tabs" style="display:flex;gap:8px;margin-bottom:12px;font-size:13px">
      <button class="btn small ${!S.swFilter ? "primary" : ""}" onclick="setSwFilter('')">All (${d.total})</button>
      <button class="btn small ${S.swFilter === "online" ? "primary" : ""}" onclick="setSwFilter('online')" style="color:#4ade80">Online (${d.online})</button>
      ${d.offline ? `<button class="btn small ${S.swFilter === "offline" ? "primary" : ""}" onclick="setSwFilter('offline')" style="color:#f87171">Offline (${d.offline})</button>` : ""}
      ${d.disabled ? `<button class="btn small ${S.swFilter === "disabled" ? "primary" : ""}" onclick="setSwFilter('disabled')" style="color:#94a3b8">Disabled (${d.disabled})</button>` : ""}
    </div>`;
  const counts = `${d.total}${d.disabled ? ` <span class="faint">(${d.disabled} disabled)</span>` : ""}${S.query ? ` <span class="faint">${rows.length} shown</span>` : ""}`;
  if (soft && $("#swtable")) {
    $("#swtable").innerHTML = d.total ? table : emptyList();
    $("#selbar").innerHTML = bar;
    $("#swcount").innerHTML = counts;
    if ($("#swfilterwrap")) $("#swfilterwrap").innerHTML = filterTabs;
    wireColumnDrag();
    return;
  }
  $("#main").innerHTML = `<div class="page">
    <div class="head"><h1>Switches</h1>${siteSub()}<span class="sub" id="swcount">${counts}</span><span class="grow"></span>
      <span class="searchbox">${ICON.search}<input type="search" id="swsearch" placeholder="Search switch, IP, port, MAC…  /" value="${esc(S.query)}" oninput="S.query=this.value;renderSwitches(true)" title="Name, address, site, tag, model, software, port desc/name, or client MAC (e.g. aa:bb:cc or 9abc). Also: online, offline, disabled, problem"></span>
      <button class="btn" title="Export visible switches to CSV (Excel-ready)" onclick="exportSwitchesCSV()">${ICON.download}CSV</button>
      <button class="btn" title="Choose columns" onclick="event.stopPropagation();openColumns(this)">${ICON.cols}Columns</button>
      <button class="btn" onclick="openTemplatesManagerModal()" title="Kelola config template switch (tanpa IP bentrok)">🧩 Templates</button>
      ${d.offline > 0 ? `<button class="btn danger" onclick="deleteOfflineSwitches()" title="Delete all unreachable switches">${ICON.trash}Delete offline (${d.offline})</button>` : ""}
      <button class="btn" onclick="openSubnetScanModal()" title="Scan subnet dari NIC/Ethernet terpilih untuk temukan switch aktif">🔍 Scan Subnet</button>
      <button class="btn" onclick="openBulkModal()">Add many</button>
      <button class="btn primary" onclick="openSwitchModal()">${ICON.plus}Add switch</button></div>
    <div id="selbar">${bar}</div>
    <div id="swfilterwrap">${filterTabs}</div>
    <div class="panel" id="swtable">${d.total ? table : emptyList()}</div></div>`;
  wireColumnDrag();
}

function emptyList() {
  return `<div class="empty"><h3>No switches yet</h3><p>Add one by address, or paste a list with Add many.</p></div>`;
}

function clearSearch() {
  S.query = "";
  S.swFilter = "";
  S.macSearch = { token: "", hits: [], loading: false, at: 0 };
  if ($("#swsearch")) $("#swsearch").value = "";
  renderSwitches(true, true);
}

function exportSwitchesCSV() {
  const d = siteDash();
  if (!d) return;
  let rows = d.switches.filter((v) => switchMatches(v, S.query));
  if (S.swFilter === "online") rows = rows.filter((v) => !v.disabled && v.status.checked && v.status.online);
  else if (S.swFilter === "offline") rows = rows.filter((v) => !v.disabled && ((v.status.checked && !v.status.online) || (!v.status.online && !v.summary)));
  else if (S.swFilter === "disabled") rows = rows.filter((v) => v.disabled);
  const headers = ["Name", "Address", "Site", "Tags", "Status", "Family", "Model", "Serial", "Software", "CPU %", "CPU 1m %", "CPU 5m %", "Memory %", "Ports Up", "Ports Total", "VLANs", "Uptime", "STP Role", "Worst Issue", "Issue Count"];
  const data = rows.map((v) => {
    const s = v.summary || {};
    const status = v.disabled ? "Disabled" : !v.status.checked ? "Unknown" : v.status.online ? "Online" : "Offline";
    return [
      v.name || s.hostname || "", v.host, v.site || "", (v.tags || []).join("; "), status, s.family || "", s.model || "",
      s.serial || "", s.software || "", s.cpu >= 0 ? s.cpu : "", s.cpu1m ?? "", s.cpu5m ?? "", s.memory >= 0 ? s.memory : "",
      s.portsTotal ? s.portsUp : "", s.portsTotal || "", s.vlans || "", fmtUptime(s), s.stpRole || "", v.worst || "", v.issues || 0,
    ];
  });
  const suffix = S.site ? `-${csvSlug(siteLabel())}` : "";
  exportCSV(`switches${suffix}-${csvDateStamp()}.csv`, headers, data);
}

async function deleteOfflineSwitches() {
  const d = siteDash();
  if (!d || !d.offline) {
    toast("No offline switches to delete");
    return;
  }
  const count = d.offline;
  if (!(await askConfirm(`Hapus semua ${count} switch yang offline / tidak bisa diakses?\n\nSwitch yang tidak merespon (misalnya IP kosong hasil scan IP range) akan dihapus dari MySwitch.`, "Delete offline"))) return;
  try {
    const deleted = await call("DeleteOffline", S.site || "");
    toast(`Berhasil menghapus ${deleted || count} switch offline`);
    S.dash = await call("GetDashboard");
    renderSide();
    renderSwitches(true);
  } catch (err) {
    toast(err.message, true);
  }
}

function toggleSel(id, on) {
  on ? S.sel.add(id) : S.sel.delete(id);
  renderSwitches(true);
}

function selectAll(on) {
  for (const v of siteDash().switches.filter((v) => switchMatches(v, S.query))) on ? S.sel.add(v.id) : S.sel.delete(v.id);
  renderSwitches(true);
}

function nameOf(id) {
  const v = S.dash.switches.find((x) => x.id === id);
  return v ? v.name || v.summary?.hostname || v.host : id;
}

async function setDisabled(ids, disabled) {
  if (!ids.length) return;
  try {
    await call("SetDisabled", ids, disabled);
    toast(`${disabled ? "Disabled" : "Enabled"} ${ids.length === 1 ? nameOf(ids[0]) : switchesWord(ids.length)}`);
    S.dash = await call("GetDashboard");
    renderSide();
    if ((S.route[0] || "") === "switches") renderSwitches(true);
    else if (S.route[0] === "switch") loadDetail(S.route[1]);
  } catch (e) { toast(e.message, true); }
}

async function deleteSwitches(ids) {
  if (!ids.length) return;
  const what = ids.length === 1 ? nameOf(ids[0]) : switchesWord(ids.length);
  if (!(await askConfirm(`Delete ${what} from MySwitch, with their saved configs? The switches themselves aren't changed.`))) return;
  try {
    await call("DeleteSwitches", ids);
    ids.forEach((id) => S.sel.delete(id));
    toast(`Deleted ${what}`);
    S.dash = await call("GetDashboard");
    renderSide();
    if (S.route[0] === "switch") location.hash = "#/switches";
    else renderSwitches(true);
  } catch (e) { toast(e.message, true); }
}

async function refreshSel() {
  const ids = [...S.sel].filter((id) => !S.dash.switches.find((v) => v.id === id)?.disabled);
  for (const id of ids) await call("Refresh", id);
  toast(`Collecting from ${switchesWord(ids.length)}`);
}

// ---------- switch detail ----------
async function loadDetail(id, soft) {
  if (!soft || S.lastDetailId !== id) {
    S.portSel?.clear();
    S.lastDetailId = id;
  }
  try {
    S.detail = await call("GetSwitch", id);
  } catch (e) {
    $("#main").innerHTML = `<div class="page"><div class="empty"><h3>Switch not found</h3><a data-go="#/switches">Back to switches</a></div></div>`;
    return;
  }
  renderDetail(soft);
}

function updateDetailHead() {
  const v = S.dash?.switches.find((x) => x.id === S.detail.id);
  if (v && $("#detail-status")) $("#detail-status").innerHTML = detailStatus(v);
}

function detailStatus(v) {
  return detailState(v) + (v.unsaved && !v.disabled ? ` <span class="unsaved" title="MySwitch sent changes without saving them. They are lost if the switch restarts.">Unsaved changes<button class="btn small" onclick="saveConfig('${v.id}', this)">Save</button></span>` : "");
}
function detailState(v) {
  if (v.disabled) return `<span class="faint">Disabled</span>`;
  if (v.status.collecting) return `<span class="faint">Collecting…</span>`;
  if (!v.status.checked) return `<span class="faint">${S.settings?.checkMethod === "off" ? "Not checked" : "Checking…"}</span>`;
  if (v.cloud) return v.status.online ? `<span class="ok">Online</span> <span class="faint">via Instant On</span>` : `<span class="bad">Offline since ${new Date(v.status.since).toLocaleString()}</span>`;
  return v.status.online ? `<span class="ok">Online</span> <span class="faint">${v.status.latencyMs} ms</span>` : `<span class="bad">Offline since ${new Date(v.status.since).toLocaleString()}</span>`;
}

const TABS = [["overview", "Overview"], ["stp", "Spanning tree"], ["ports", "Ports"], ["vlans", "VLANs"], ["access", "Port access"], ["neighbors", "Neighbors"], ["config", "Config"], ["logs", "Logs"], ["console", "Console"], ["raw", "Raw output"]];
// Instant On cloud switches: only what the portal provides
const CLOUD_TABS = ["overview", "ports", "neighbors"];
// Instant On in local management: everything the web interface reports
const WEB_TABS = ["overview", "stp", "ports", "vlans", "neighbors", "logs"];
const tabsFor = (d) => (d.cloud ? TABS.filter(([k]) => CLOUD_TABS.includes(k)) : d.web ? TABS.filter(([k]) => WEB_TABS.includes(k)) : TABS);

function renderDetail(soft) {
  const d = S.detail, snap = d.snapshot, s = d.summary;
  const name = d.name || s?.hostname || d.host;
  const counts = { vlans: snap?.vlans?.length, access: snap?.portAccess?.ports?.length, neighbors: snap?.neighbors?.length, ports: snap?.ports?.length };
  if ((d.cloud && !CLOUD_TABS.includes(S.tab)) || (d.web && !WEB_TABS.includes(S.tab))) S.tab = "overview";
  const body = snap ? tabBody(S.tab, d, snap) : noDataYet(d);
  const tabs = tabsFor(d).map(([k, l]) => `<button class="tab${S.tab === k ? " on" : ""}" data-go="#/switch/${d.id}/${k}">${l}${counts[k] ? `<span class="n">${counts[k]}</span>` : ""}</button>`).join("");
  if (soft && $("#tabbody")) {
    $("#tabbody").innerHTML = body;
    $("#detail-status").innerHTML = detailStatus(d);
    $(".tabs").innerHTML = tabs;
    return;
  }
  const banners = [];
  if (d.disabled) banners.push(`<div class="banner" style="background:rgba(139,149,167,.08);border-color:var(--line)"><div class="grow"><b>This switch is disabled.</b> MySwitch doesn't check or read it and raises no problems for it. The data below is from its last reading.</div><button class="btn" onclick="setDisabled(['${d.id}'], false)">${ICON.play}Enable</button></div>`);
  if (d.status.hostKeyChanged) banners.push(`<div class="banner"><div class="grow"><b>${d.web ? "The switch's identity changed." : "The SSH host key changed."}</b> ${d.web ? "It presented a different HTTPS certificate, or stopped offering encrypted login." : ""} MySwitch stopped connecting to protect your credentials. If this switch was replaced or reset, trust the new key.</div><button class="btn" onclick="trustKey()">Trust new key</button></div>`);
  if (!d.web && !d.cloud && d.family === "instant-on") {
    const others = (S.dash?.switches || []).filter((v) => !v.web && !v.cloud && v.family === "instant-on").length;
    banners.push(`<div class="banner"><div class="grow"><b>Instant On switches have no SSH.</b> Read this one through its web interface instead, with the same login.</div><button class="btn" onclick="useWeb(['${d.id}'])">Use web interface</button>${others > 1 ? `<button class="btn" onclick="useWeb([])">All ${others} Instant On switches</button>` : ""}</div>`);
  }
  if (d.status.authFailed && d.cloud) banners.push(`<div class="banner"><div class="grow"><b>Instant On sign-in failed.</b> ${esc(d.status.collectError)}</div><button class="btn" data-go="#/settings">Open settings</button></div>`);
  else if (d.status.authFailed) banners.push(`<div class="banner"><div class="grow"><b>Login failed.</b> ${esc(d.status.collectError)}. Fix the credentials, then collect again.</div><button class="btn" onclick="openSwitchModal(S.detail)">Edit switch</button></div>`);
  $("#main").innerHTML = `<div class="page">
    <div class="head"><button class="btn small" onclick="goBack()" title="Back">${ICON.back}</button><h1>${esc(name)}</h1><span id="detail-status">${detailStatus(d)}</span><span class="grow"></span>
      ${d.cloud || d.web || d.family === "instant-on" ? "" : `<button class="btn" onclick="openSaveTemplateModal('${d.id}')" title="Simpan konfigurasi switch ini sebagai Template (tanpa IP address & hostname)">💾 Save Template</button>`}
      ${d.cloud || d.web || d.family === "instant-on" ? "" : `<button class="btn" onclick="openApplyTemplateModal('${d.id}')" title="Terapkan Template konfigurasi ke switch ini">🧩 Apply Template</button>`}
      ${d.cloud ? "" : `<button class="btn" onclick="openWeb('${d.id}')" title="Open the switch's web interface in your browser">${ICON.globe}Web</button>`}
      ${d.cloud || d.web ? "" : `<button class="btn" onclick="openSSH('${d.id}')" title="Open in your SSH client">${ICON.term}SSH</button>`}
      ${d.disabled ? "" : `<button class="btn" onclick="collectOne(this)">${ICON.refresh}Collect now</button>`}
      <button class="btn" onclick="setDisabled(['${d.id}'], ${!d.disabled})">${d.disabled ? ICON.play + "Enable" : ICON.pause + "Disable"}</button>
      <button class="btn" onclick="openSwitchModal(S.detail)">Edit</button></div>
    <div class="idline">${d.cloud ? `<span><b>Instant On cloud</b></span>${d.host ? `<span class="mono">${esc(d.host)}</span>` : ""}` : d.web ? `<span class="mono"><b>${esc(d.host)}</b></span><span>Web interface${d.port === 443 ? " (HTTPS)" : d.port === 80 ? " (HTTP)" : ":" + d.port}</span>` : `<span class="mono"><b>${esc(d.host)}</b>${d.port !== 22 ? ":" + d.port : ""}</span>`}
      ${s ? `${d.cloud ? "" : `<span>${esc(s.family)}</span>`}<span><b>${esc(s.model || "Unknown model")}</b></span><span class="mono">${esc(s.software)}</span><span title="${esc(s.uptime || "")}">Up ${esc(fmtUptime(s) || "?")}</span>` : ""}
      ${d.site ? `<span>Site <b>${esc(d.site)}</b></span>` : ""}
      ${s ? `<span class="faint">Collected ${ago(s.collectedAt)}${snap?.duration ? ` in ${snap.duration}` : ""}</span>` : ""}</div>
    ${banners.join("")}
    <div class="tabs">${tabs}</div>
    <div id="tabbody">${body}</div></div>`;
  afterTab();
}

function cloudCard(snap) {
  const c = snap.cloud;
  const health = { good: `<span class="ok">Good</span>`, warning: `<span class="warnc">Warning</span>`, critical: `<span class="bad">Critical</span>` }[c.health] || `<span class="faint">${esc(c.health || "unknown")}</span>`;
  const loops = (snap.ports || []).filter((p) => p.loop).map((p) => p.name);
  return `<section class="panel"><h2>Instant On</h2><div class="body"><dl class="kv">
    <dt>Site</dt><dd>${esc(c.site)}</dd><dt>Health</dt><dd>${health}</dd>
    <dt>Firmware</dt><dd>${c.upToDate === false ? `<span class="warnc">Update available</span>` : c.upToDate ? `<span class="ok">Up to date</span>` : `<span class="faint">unknown</span>`}</dd>
    <dt>Wired clients</dt><dd>${c.clients}</dd>
    ${c.poeBudgetW ? `<dt>PoE</dt><dd>${meter(Math.round((c.poeUsedW / c.poeBudgetW) * 100), 90)} <span class="faint">${Math.round(c.poeUsedW)} of ${Math.round(c.poeBudgetW)} W</span></dd>` : ""}
    <dt>Loops</dt><dd>${loops.length ? `<span class="bad">Ports ${esc(loops.join(", "))}</span>` : `<span class="ok">None detected</span>`}</dd>
    <dt>Alerts</dt><dd>${c.alerts?.length ? c.alerts.length : `<span class="ok">None</span>`}</dd>
  </dl><p class="faint" style="font-size:12.5px;margin:10px 0 0">Read from the Instant On portal. Configuration changes are made in the Instant On app or portal.</p></div></section>`;
}

async function useWeb(ids) {
  try {
    const n = await call("UseWebInterface", ids);
    toast(`${plural(n, "switch").replace("switchs", "switches")} now read through the web interface. Reading now.`);
    if (S.detail) loadDetail(S.detail.id);
  } catch (e) { toast(e.message, true); }
}

function noDataYet(d) {
  return `<div class="panel"><div class="empty"><h3>No data collected yet</h3>
    <p>${d.status.collectError ? esc(d.status.collectError) : d.status.online || (!d.status.checked && S.settings?.checkMethod === "off") ? (S.settings?.collectInterval ? "Collection starts automatically. Use Collect now to start it immediately." : "Use Collect now to read it.") : d.cloud ? "Waiting for the Instant On portal." : d.web ? "The switch isn't answering on its web port right now." : "The switch isn't answering on SSH right now."}</p>
    <button class="btn" onclick="collectOne()">${ICON.refresh}Collect now</button></div></div>`;
}

async function collectOne(btn) {
  btn?.classList.add("spin");
  await call("Refresh", S.detail.id);
  toast("Collecting from " + (S.detail.name || S.detail.host));
  setTimeout(() => btn?.classList.remove("spin"), 1500);
}

async function trustKey() {
  await call("TrustHostKey", S.detail.id);
  toast("New host key will be trusted on the next connection");
}

function tabBody(tab, d, snap) {
  switch (tab) {
    case "stp": return tabSTP(snap);
    case "ports": return tabPorts(snap);
    case "vlans": return tabVLANs(d, snap);
    case "access": return tabAccess(d, snap);
    case "neighbors": return tabNeighbors(snap);
    case "config": return tabConfig(d, snap);
    case "logs": return tabLogs(snap);
    case "console": return tabConsole(d);
    case "raw": return tabRaw(snap);
    default: return tabOverview(d, snap);
  }
}

function meter(v, warn) {
  if (v === undefined || v < 0) return `<span class="faint">unknown</span>`;
  const c = v >= warn ? "var(--crit)" : v >= warn * 0.75 ? "var(--warn)" : "var(--up)";
  return `<span class="meter"><span class="track"><i style="width:${Math.min(v, 100)}%;background:${c}"></i></span>${v}%</span>`;
}

function checkRow(good, text, detail) {
  const ico = good === null ? `<span class="ico faint">–</span>` : good ? `<span class="ico ok">✓</span>` : `<span class="ico bad">✕</span>`;
  return `<div class="check-row">${ico}<span>${text}${detail ? ` <span class="faint">${esc(detail)}</span>` : ""}</span></div>`;
}

function tabOverview(d, snap) {
  const f = snap.facts, st = snap.stp, sec = snap.security, set = S.settings || { cpuWarn: 80, memWarn: 90 };
  const isS = snap.family === "aos-s";
  const env = snap.env || [];
  if (set.hardwarePhotos && f.model) setTimeout(() => frontPhoto(f.model), 0);
  return `${ledPanel(snap)}
  <div id="frontphoto"></div>
  <div class="grid2">
    <section class="panel"><h2>Problems on this switch</h2>
      ${d.issues?.length ? d.issues.map(issueRow).join("") : `<div class="empty" style="padding:22px"><h3>Nothing to fix</h3></div>`}</section>
    <section class="panel"><h2>System</h2><div class="body"><dl class="kv">
      <dt>Hostname</dt><dd>${esc(f.hostname)}</dd><dt>Model</dt><dd>${esc(f.model)}</dd><dt>Serial</dt><dd class="mono">${esc(f.serial)}</dd>
      <dt>Base MAC</dt><dd class="mono">${esc(f.baseMac)}</dd><dt>Software</dt><dd class="mono">${esc(f.software)}</dd><dt>Uptime</dt><dd title="${esc(f.uptime)}">${esc(fmtUptime(d.summary) || f.uptime)}</dd>
      ${f.cpu < 0 && f.memory < 0 ? "" : `<dt>CPU</dt><dd>${meter(f.cpu, set.cpuWarn)}${cpuTip(f) ? `<div class="faint" style="font-size:11.5px;margin-top:3px">${esc(cpuTip(f))}</div>` : ""}</dd><dt>Memory</dt><dd>${meter(f.memory, set.memWarn)}</dd>`}
      ${f.powerMaxW > 0 ? `<dt>Power / PSU</dt><dd>${meter(Math.min(100, Math.round((f.powerUsedW / f.powerMaxW) * 100)), 80)}<div class="faint" style="font-size:11.5px;margin-top:3px">${Math.round(f.powerUsedW)} W / ${Math.round(f.powerMaxW)} W</div></dd>` : ""}
      ${f.location ? `<dt>Location</dt><dd>${esc(f.location)}</dd>` : ""}${f.contact ? `<dt>Contact</dt><dd>${esc(f.contact)}</dd>` : ""}
      ${f.configSaved !== undefined && f.configSaved !== null ? `<dt>Startup config</dt><dd>${f.configSaved ? `<span class="ok">Saved</span>` : `<span class="warnc">Unsaved changes</span>`}</dd>` : ""}
    </dl></div></section>
    ${firmwareCard(d)}
    ${danteReadinessCard(d, snap)}
    ${poeSchedulesCard(d, snap)}
    ${snap.cloud ? cloudCard(snap) : `<section class="panel"><h2>Management access</h2><div class="body">
      ${snap.web ? checkRow(d.port === 443 ? true : null, d.port === 443 ? "Read over HTTPS" : "Read over plain HTTP", d.port === 443 ? "" : "set the port to 443 to use HTTPS") : checkRow(sec.sshEnabled, "SSH enabled", sec.sshPort ? "port " + sec.sshPort + (sec.sshVersion ? ", version " + sec.sshVersion : "") : "")}
      ${checkRow(!sec.telnetEnabled, sec.telnetEnabled ? "Telnet is enabled" : "Telnet disabled", portSeen(sec.telnetPort, 23))}
      ${isS ? checkRow(!sec.httpPlain, sec.httpPlain ? "Plain HTTP web management enabled" : "Plain HTTP disabled", portSeen(sec.httpPort, 80)) : ""}
      ${checkRow(sec.httpsEnabled ? true : null, sec.httpsEnabled ? "HTTPS web management" : "HTTPS not configured")}
      ${checkRow(sec.snmpCommunities?.length ? !sec.snmpDefault : null, sec.snmpCommunities?.length ? (sec.snmpDefault ? "Default SNMP community configured" : "SNMP communities set") : "SNMP not configured", sec.snmpCommunities?.length ? plural(sec.snmpCommunities.length, "community").replace("communitys", "communities") : "")}
      ${isS ? checkRow(sec.managerPassword, sec.managerPassword ? "Manager password set" : "No manager password") : ""}
      ${checkRow(sec.ntpServers?.length > 0, sec.ntpServers?.length ? "Time sync" : "No NTP/SNTP server", (sec.ntpServers || []).join(", "))}
      ${checkRow(sec.logServers?.length ? true : null, sec.logServers?.length ? "Remote syslog" : "No syslog server", (sec.logServers || []).join(", "))}
      ${snap.web ? "" : checkRow(sec.aaa?.length ? true : null, sec.aaa?.length ? "RADIUS/TACACS+ configured" : "Local accounts only")}
    </div></section>`}
    <section class="panel"><h2>Spanning tree<span class="grow"></span>${snap.cloud ? "" : `<a data-go="#/switch/${d.id}/stp" style="font-weight:400;font-size:13px">Details</a>`}</h2><div class="body"><dl class="kv">
      <dt>Status</dt><dd>${!st.known ? `<span class="faint">unknown</span>` : st.enabled ? `<span class="ok">Enabled</span>` : `<span class="bad">Disabled</span>`}</dd>
      ${st.enabled ? `<dt>Mode</dt><dd>${esc(st.mode)}</dd><dt>Role</dt><dd>${st.isRoot ? "Root bridge" : snap.cloud ? "Member" : "Member, root port " + esc(st.rootPort || "?")}</dd>
      <dt>Priority</dt><dd>${esc(st.bridgePriority || "?")}${st.rootPriority ? ` <span class="faint">(root ${esc(st.rootPriority)})</span>` : ""}</dd>
      ${snap.cloud ? "" : `<dt>Topology changes</dt><dd>${st.topologyChanges}${st.lastChange ? ` <span class="faint">last ${esc(st.lastChange)}</span>` : ""}</dd>`}` : ""}
    </dl></div></section>
    ${snap.stack ? `<section class="panel"><h2>Stack</h2><div class="body">
      <div class="check-row"><span class="ico faint">–</span><span>${esc(snap.stack.topology || "")} ${snap.stack.topology ? "topology" : ""}${snap.stack.status ? `, ${esc(snap.stack.status.toLowerCase())}` : ""}</span></div>
      ${snap.stack.members.map((mb) => checkRow(mb.ok, `Member ${esc(mb.id)}: ${esc(mb.status)}`, [mb.model, mb.mac].filter(Boolean).join(" · "))).join("")}</div></section>` : ""}
    ${env.length ? `<section class="panel"><h2>Hardware</h2><div class="body">${env.map((e) => checkRow(e.ok, { fan: "Fan", psu: "Power supply", temp: "Temperature" }[e.kind] + " " + esc(e.name), e.status)).join("")}</div></section>` : ""}
    ${snap.errors?.length ? `<section class="panel"><h2>Collection notes</h2><div class="body faint" style="font-size:13px">${snap.errors.map(esc).join("<br>")}</div></section>` : ""}
  </div>`;
}

// The model's front panel photo from the NetBox device type library, when
// "Show front panel photos" is on. Fetched once per model, then from disk.
const photos = new Map();
async function frontPhoto(model) {
  let url = photos.get(model);
  if (url === undefined) {
    try { url = await window.go.main.App.HardwarePhoto(model); } catch { url = ""; }
    photos.set(model, url);
  }
  const box = document.getElementById("frontphoto");
  if (!box || !url) return;
  box.innerHTML = `<section class="panel frontphoto"><h2>Front panel</h2><div class="body"><img src="${url}" alt="Front panel of ${esc(model)}">
    <p class="faint">Photo: NetBox device type library (CC0)</p></div></section>`;
}

function danteReadinessCard(d, snap) {
  if (!snap || snap.family === "instant-on") return "";
  const audioVlans = (snap.vlans || []).filter((v) => v.id !== 1 && (v.untagged?.length || 0) + (v.tagged?.length || 0) > 0 && isDanteVLAN(v));
  const qos = snap.qos || {};
  if (!audioVlans.length && qos.globalTrust !== "dscp" && !qos.scheduleProfile) return "";
  const isCX = snap.family === "aos-cx";
  const globalDSCP = qos.globalTrust === "dscp";
  const portByName = Object.fromEntries((snap.ports || []).map((p) => [p.name, p]));
  const audioPortSet = new Set();
  for (const v of audioVlans) {
    for (const p of v.untagged || []) audioPortSet.add(p);
    for (const p of v.tagged || []) audioPortSet.add(p);
  }
  const audioPorts = [...audioPortSet].map((n) => portByName[n]).filter(Boolean);
  let trustOk = globalDSCP, trustDetail = globalDSCP ? (isCX ? "Global qos trust dscp" : "Global diff-services active") : "Not enabled";
  if (isCX && !globalDSCP && audioPorts.length) {
    const cnt = audioPorts.filter((p) => p.qosTrust === "dscp").length;
    trustOk = cnt === audioPorts.length;
    trustDetail = `${cnt}/${audioPorts.length} audio/uplink ports trust DSCP`;
  }
  const dscpMapOk = qos.dscp56Priority === 7 && qos.dscp46Priority === 6;
  const d8Note = qos.dscp8Priority >= 0 ? `, 8→${qos.dscp8Priority} (Low)` : "";
  const dscpDetail = dscpMapOk ? `DSCP 56→7 (PTP), 46→6 (Audio)${d8Note}`
    : [qos.dscp56Priority >= 0 ? `56→${qos.dscp56Priority}` : "56=default", qos.dscp46Priority >= 0 ? `46→${qos.dscp46Priority}` : "46=default"].join(", ");
  const strictOk = isCX ? !!qos.strictTopQueues : true;
  const strictDetail = isCX ? (qos.strictTopQueues ? `schedule-profile ${qos.scheduleProfile || "strict"}` : "Default DWRR — strict queue recommended") : "AOS-S hardware strict queues";
  const igmpAllOn = audioVlans.length ? audioVlans.every((v) => v.igmpSnooping) : null;
  const sapActive = audioVlans.some((v) => (v.igmpStaticGroups || []).includes("239.255.255.255"));
  const igmpDetail = audioVlans.length
    ? audioVlans.map((v) => `VLAN ${v.id}${v.description ? ` (${v.description})` : ""}: ${v.igmpSnooping ? (v.igmpQuerier ? "IGMP+Q" : "On") : "Off"}`).join(" · ") + (sapActive ? " · 📢 AES67 SAP" : "")
    : "No audio VLAN detected";
  const eeeOnPorts = audioPorts.filter((p) => p.eeeOn);
  const eeeOk = eeeOnPorts.length === 0;
  const eeeDetail = eeeOnPorts.length ? `EEE active on: ${eeeOnPorts.map((p) => p.name).join(", ")}` : (qos.globalEeeOff || audioPorts.some((p) => p.eeeOff) ? "EEE explicitly disabled" : isCX ? "EEE off by default (AOS-CX)" : "Check / disable EEE on audio ports");
  return `<section class="panel"><h2>🎵 Dante AV Readiness<span class="grow"></span><button class="btn small" onclick="openFleetDanteModal(${audioVlans[0]?.id || ""})" title="Atur profil Dante AV sekaligus lintas banyak switch">🌐 Multi-Switch</button> <button class="btn small primary" onclick="openDanteProfileModal()">Configure Dante Profile</button></h2><div class="body">
    ${checkRow(trustOk, "DSCP Trust", trustDetail)}
    ${checkRow(dscpMapOk ? true : null, "DSCP Priority Map (56 PTP / 46 Audio)", dscpDetail)}
    ${checkRow(strictOk ? true : null, "Strict Priority Queue", strictDetail)}
    ${checkRow(igmpAllOn, "IGMP Snooping (Multicast)", igmpDetail)}
    ${checkRow(eeeOk ? (qos.globalEeeOff || audioPorts.some((p) => p.eeeOff) || isCX ? true : null) : false, "Energy-Efficient Ethernet (EEE)", eeeDetail)}
  </div></section>`;
}

function poeSchedulesCard(d, snap) {
  if (!snap || snap.family === "instant-on" || snap.cloud || snap.web) return "";
  const list = snap.poeSchedules || [];
  return `<section class="panel"><h2>⏰ PoE Schedules${list.length ? `&nbsp;<span class="faint" style="font-weight:400">(${list.length})</span>` : ""}<span class="grow"></span><button class="btn small primary" onclick="openPoEScheduleModal()">${list.length ? "⏰ Kelola Jadwal PoE" : "+ Buat Jadwal PoE"}</button></h2><div class="body">
    ${list.length ? list.map((sc) => `<div class="check-row" style="justify-content:space-between;gap:8px;border-bottom:1px solid var(--line-soft);padding:7px 0">
      <div>
        <b>${esc(sc.name || sc.id)}</b> <span class="tag mono" style="margin-left:4px">Port ${esc(sc.portsLabel || compress(sc.ports || []))}</span>
        ${sc.enabled ? `<span class="sev okchip" style="font-size:10.5px;margin-left:4px">Aktif</span>` : `<span class="sev warning" style="font-size:10.5px;margin-left:4px">Dijeda</span>`}
        <div class="faint" style="font-size:12px;margin-top:2px">${esc(sc.summary || "")}</div>
      </div>
      <button class="btn small" onclick="openPoEScheduleModal(null, '${esc(sc.id)}')">Edit</button>
    </div>`).join("") : `<div class="faint" style="font-size:12.5px">Belum ada jadwal PoE otomatis di switch ini. Buat jadwal agar switch menyalakan/mematikan PoE otomatis sesuai hari &amp; jam (tetap jalan walau aplikasi ditutup).</div>`}
  </div></section>`;
}

// what MySwitch saw when it tried the port itself
function portSeen(state, port) {
  return { open: `port ${port} answers`, closed: `port ${port} refused`, filtered: `no answer on port ${port}`, redirect: `port ${port} only redirects to HTTPS` }[state] || "";
}

function tabSTP(snap) {
  const st = snap.stp;
  if (!st.known) return `<div class="panel"><div class="empty"><h3>No spanning-tree data</h3><p>The switch didn't answer "show spanning-tree". Check Raw output.</p></div></div>`;
  return `<div class="grid2" style="margin-bottom:16px"><section class="panel"><h2>Bridge</h2><div class="body"><dl class="kv">
    <dt>Status</dt><dd>${st.enabled ? `<span class="ok">Enabled</span>` : `<span class="bad">Disabled</span>`}</dd><dt>Mode</dt><dd>${esc(st.mode)}</dd>
    <dt>This bridge</dt><dd class="mono">${esc(st.bridgeMac)} <span class="faint">priority ${esc(st.bridgePriority)}</span></dd>
    <dt>Root bridge</dt><dd class="mono">${esc(st.rootMac)} <span class="faint">priority ${esc(st.rootPriority)}</span></dd>
    <dt>Role</dt><dd>${st.isRoot ? "This switch is root" : "Root reached via port " + esc(st.rootPort)}</dd>
    <dt>Topology changes</dt><dd>${st.topologyChanges}</dd><dt>Last change</dt><dd>${esc(st.lastChange || "-")}</dd></dl></div></section></div>
    <section class="panel"><h2>Ports in spanning tree</h2>${st.ports?.length ? `<table><thead><tr><th>Port</th><th>Role</th><th>State</th><th class="num">Cost</th></tr></thead><tbody>
    ${st.ports.filter((p) => p.role !== "Disabled").map((p) => `<tr><td class="mono">${esc(p.port)}</td><td>${esc(p.role)}</td><td class="${/Blocking|Discarding/.test(p.state) ? "warnc" : p.state === "Forwarding" ? "ok" : ""}">${esc(p.state)}</td><td class="num">${esc(p.cost)}</td></tr>`).join("")}
    </tbody></table><div class="faint" style="padding:8px 12px;font-size:12.5px">${st.ports.filter((p) => p.role === "Disabled").length} disabled ports hidden</div>` : `<div class="empty">No port table in the output.</div>`}</section>`;
}

function portLess(a, b) {
  return String(a).localeCompare(String(b), undefined, { numeric: true });
}

function togglePortSelect(port, ev) {
  if (ev && typeof ev.stopPropagation === "function") ev.stopPropagation();
  S.portSel = S.portSel || new Set();
  const onPortsTab = S.route && S.route[0] === "switch" && S.route[2] === "ports";
  const switchId = S.detail?.id || (S.route && S.route[0] === "switch" ? S.route[1] : null);
  if (!onPortsTab && switchId) {
    S.portSel.clear();
    S.portSel.add(port);
    location.hash = `#/switch/${switchId}/ports`;
    return;
  }
  if (S.portSel.has(port)) S.portSel.delete(port);
  else S.portSel.add(port);
  renderDetail(true);
}

function clearPortSel() {
  S.portSel?.clear();
  renderDetail(true);
}

function selectAllPorts(on) {
  S.portSel = S.portSel || new Set();
  const snap = S.detail?.snapshot;
  if (!snap?.ports) return;
  if (on) {
    for (const p of snap.ports) S.portSel.add(p.name);
  } else {
    S.portSel.clear();
  }
  renderDetail(true);
}

function tabPorts(snap) {
  const p = snap.ports || [];
  const canEdit = snap.family !== "instant-on" && p.length;
  const speeds = [...new Set(p.map((x) => x.speed).filter(Boolean))].sort();
  if (S.pf?.id !== S.detail?.id) S.pf = { id: S.detail?.id, q: "", status: "", speed: "" };
  const f = S.pf;
  if (f.speed && !speeds.includes(f.speed)) f.speed = "";
  S.portSel = S.portSel || new Set();
  const selCount = S.portSel.size;
  const allPicked = p.length > 0 && p.every((x) => S.portSel.has(x.name));

  const selBar = selCount > 0 ? `
    <div class="port-sel-bar">
      <span style="font-weight:600;color:#38bdf8">${selCount} port(s) selected:</span>
      <span class="mono" style="font-size:13px;max-width:440px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${[...S.portSel].sort(portLess).join(", ")}</span>
      <span class="grow" style="flex:1"></span>
      ${canEdit && selCount === 1 ? `<button class="btn small" onclick="openCableDiagModal([...S.portSel][0])" title="Run copper TDR cable test (Open/Short/Distance)">🔬 Cable Test</button>` : ""}
      ${canEdit ? `<button class="btn small" onclick="openPortAdminModal([...S.portSel])">⏻ Enable/Disable</button>` : ""}
      ${canEdit ? `<button class="btn small" onclick="openPortPoEModal([...S.portSel])">⚡ PoE Power</button>` : ""}
      ${canEdit ? `<button class="btn small" onclick="openPoEScheduleModal([...S.portSel])">⏰ Jadwal PoE</button>` : ""}
      ${canEdit ? `<button class="btn primary small" onclick="openPortVLANModal([...S.portSel])">⚙️ Configure VLAN</button>` : ""}
      <button class="btn small" onclick="clearPortSel()">Clear</button>
    </div>` : "";

  const schedCnt = (snap.poeSchedules || []).length;
  return `<div class="ledclick">${ledPanel(snap)}</div>${selBar}${opticsPanel(snap)}<section class="panel">
    <h2 id="ptools">Ports<span class="grow"></span>
      <input type="search" class="psearch" placeholder="Search port, name, MAC, vendor…" value="${esc(f.q)}" oninput="S.pf.q=this.value;portRows()">
      <select onchange="S.pf.status=this.value;portRows()"><option value="">Any status</option>${["Up", "Down", "Disabled"].map((v) => `<option ${f.status === v ? "selected" : ""}>${v}</option>`).join("")}</select>
      <select onchange="S.pf.speed=this.value;portRows()"><option value="">Any speed</option>${speeds.map((v) => `<option ${f.speed === v ? "selected" : ""}>${esc(v)}</option>`).join("")}</select>
      <button class="btn small" onclick="exportSwitchPortsCSV()" title="Export ports of this switch to CSV">${ICON.download}CSV</button>
      ${canEdit ? `<button class="btn small" onclick="openPortNames()">${ICON.edit}Edit names</button>` : ""}
      ${canEdit ? `<button class="btn small" onclick="openPortAdminModal([...S.portSel])" ${selCount ? "" : "disabled"} title="Enable, disable (shutdown), or bounce selected ports">⏻ Admin ${selCount ? `(${selCount})` : ""}</button>` : ""}
      ${canEdit ? `<button class="btn small" onclick="openPortPoEModal([...S.portSel])" ${selCount ? "" : "disabled"}>⚡ PoE ${selCount ? `(${selCount})` : ""}</button>` : ""}
      ${canEdit ? `<button class="btn small" onclick="openPoEScheduleModal([...S.portSel])" title="Atur jadwal otomatis PoE ON/OFF berdasarkan hari & jam langsung di dalam switch">⏰ PoE Schedule${schedCnt ? ` (${schedCnt})` : ""}</button>` : ""}
      ${canEdit ? `<button class="btn primary small" onclick="openPortVLANModal([...S.portSel])" ${selCount ? "" : "disabled"}>⚙️ Configure VLAN ${selCount ? `(${selCount})` : ""}</button>` : ""}</h2>
    <table class="ptable"><thead><tr><th style="width:32px"><input type="checkbox" title="Select all ports" ${allPicked ? "checked" : ""} onchange="selectAllPorts(this.checked)"></th><th>Port</th><th>Name</th><th>Status</th><th>Speed</th><th>Type</th><th>VLANs</th><th>MAC</th><th></th></tr></thead><tbody id="ptbody">${portRowsHTML(snap)}</tbody></table></section>`;
}

// a disabled port is down too; say which, so a shut port isn't taken for a dead link
const portState = (x) => (!x.enabled ? ["x", "Disabled", ""] : x.up ? ["u", "Up", "ok"] : ["", "Down", "faint"]);

const PROAV_VENDOR_RE = /audinate|dante|yamaha|shure|qsc|q-sys|allen\s*&?\s*heath|audiotonix|biamp|crestron|extron|blackmagic|novastar|ma lighting|focusrite|sennheiser|neutrik|solid state logic|digico|behringer|midas|l-acoustics|d&b|meyer sound|clear-com|riedel|ross video|newtek|vizrt|birddog|kiloview|ptzoptics/i;
function vendorChip(v, compact) {
  if (!v) return "";
  const cls = PROAV_VENDOR_RE.test(v) ? "vchip proav" : v === "Private / Randomized" ? "vchip priv" : "vchip";
  return `<span class="${cls}"${compact ? ' style="font-size:10.5px;padding:0 5px"' : ""}>${esc(v)}</span>`;
}

function portMACs(snap) {
  const m = {};
  for (const e of snap.macs || []) {
    (m[e.port] = m[e.port] || []).push({ mac: e.mac, vendor: e.vendor || "" });
  }
  return m;
}

// Rows of the Ports table, filtered by the search box and the two lists (#33).
function portRowsHTML(snap) {
  const memb = portVLANs(snap), macs = portMACs(snap);
  const schedByPort = {};
  for (const sc of snap.poeSchedules || []) {
    if (!sc.enabled) continue;
    for (const pn of sc.ports || []) {
      schedByPort[pn] = schedByPort[pn] || [];
      schedByPort[pn].push(`${sc.name || sc.id}: ${sc.summary || ""}`);
    }
  }
  const canEdit = snap.family !== "instant-on";
  const f = S.pf || {};
  const q = (f.q || "").trim().toLowerCase(), qmac = q.replace(/[^0-9a-f]/g, "");
  const qwords = q.split(/\s+/).filter(Boolean);
  S.portSel = S.portSel || new Set();
  const rows = (snap.ports || []).filter((x) => {
    const [, label] = portState(x);
    if (f.status && label !== f.status) return false;
    if (f.speed && x.speed !== f.speed) return false;
    if (!q) return true;
    const ms = macs[x.name] || [];
    const vendors = ms.map((m) => m.vendor).filter(Boolean).join(" ");
    const hay = [x.name, x.description, label, x.speed, x.type, memb[x.name] || x.vlan, x.qosTrust ? "qos " + x.qosTrust : "", vendors].join(" ").toLowerCase();
    return qwords.every((w) => hay.includes(w)) || (qmac.length >= 4 && ms.some((m) => m.mac.replace(/:/g, "").includes(qmac)));
  });
  if (!rows.length) return `<tr><td colspan="9" class="faint" style="text-align:center;padding:18px">No port matches</td></tr>`;
  return rows.map((x) => {
    const [c, label, cls] = portState(x);
    const ms = macs[x.name] || [];
    const isSel = S.portSel.has(x.name);
    const name = canEdit
      ? `<td class="pname" title="${x.description ? "Click to copy, double-click to rename" : "Click to rename"}" data-port="${esc(x.name)}" onclick="portNameClick(this)" ondblclick="clearTimeout(S.clk);openPortNames(this.dataset.port)">${esc(x.description)}</td>`
      : `<td class="pname" title="Click to copy" onclick="if(this.textContent)copyText(this.textContent)">${esc(x.description)}</td>`;
    let mac = "";
    if (ms.length === 1) {
      mac = `<a class="mono" onclick="macMenu(this,'${ms[0].mac}')">${esc(ms[0].mac)}</a>${ms[0].vendor ? `<div style="margin-top:2px">${vendorChip(ms[0].vendor, true)}</div>` : ""}`;
    } else if (ms.length > 1) {
      const uniqV = [...new Set(ms.map((m) => m.vendor).filter(Boolean))];
      const matchedV = q ? uniqV.find((v) => qwords.some((w) => v.toLowerCase().includes(w))) : "";
      const showV = matchedV || (uniqV.length === 1 ? uniqV[0] : "");
      mac = `<a onclick="macList(this,'${esc(x.name)}')">${ms.length} MACs</a>${showV ? `<div style="margin-top:2px">${vendorChip(showV, true)}</div>` : ""}`;
    }
    const poeBadge = x.poeOff ? ` <span class="tag" style="color:var(--warn);border-color:rgba(245,158,11,.35);background:rgba(245,158,11,.12)" title="PoE disabled on this port">PoE Off</span>` : x.poeMw ? ` <span class="tag" style="color:var(--up)">${(x.poeMw / 1000).toFixed(1)}W</span>` : "";
    const schedBadge = schedByPort[x.name] ? ` <span class="tag" style="color:#38bdf8;border-color:rgba(56,189,248,.35);background:rgba(56,189,248,.12);cursor:pointer" title="${esc(schedByPort[x.name].join(" | "))}" onclick="openPoEScheduleModal(['${esc(x.name)}'])">⏰ Sched</span>` : "";
    const qosBadge = x.qosTrust ? ` <span class="tag" style="${x.qosTrust === "dscp" ? "color:#38bdf8;border-color:rgba(56,189,248,.35);background:rgba(56,189,248,.12)" : ""}" title="QoS trust ${esc(x.qosTrust)} active on this port">QoS: ${esc(x.qosTrust.toUpperCase())}</span>` : "";
    const eeeBadge = x.eeeOn ? ` <span class="tag" style="color:var(--warn);border-color:rgba(245,158,11,.35);background:rgba(245,158,11,.12)" title="Energy-Efficient Ethernet enabled (not recommended for Dante)">EEE On</span>` : "";
    const isFiber = x.cage === "sfp" || /sfp|fiber|1000sx|1000lx|100fx|10gbe-(?:sr|lr|er)|dac/i.test(x.type || "");
    const tdrBtn = isFiber
      ? `<button class="btn small" disabled title="TDR cable test hanya untuk port tembaga (RJ45), bukan SFP/Fiber">🔬</button>`
      : `<button class="btn small" onclick="openCableDiagModal('${esc(x.name)}')" title="Test kabel RJ45 (TDR) pada port ${esc(x.name)}">🔬</button>`;
    return `<tr data-port="${esc(x.name)}" class="${isSel ? "port-picked" : ""}">
      <td class="cb nogo"><input type="checkbox" ${isSel ? "checked" : ""} onchange="togglePortSelect('${esc(x.name)}')"></td>
      <td class="mono"><b>${esc(x.name)}</b></td>${name}<td class="${cls}"><span class="ledkey" style="color:inherit;font-size:inherit"><span><i class="${c}"></i>${label}</span></span>${poeBadge}${schedBadge}</td>
      <td>${esc(x.speed)}</td><td>${esc(x.type)}</td><td class="mono">${esc(memb[x.name] || x.vlan || "")}${qosBadge}${eeeBadge}</td><td>${mac}</td>
      <td style="text-align:right;white-space:nowrap">${canEdit ? `${tdrBtn} <button class="btn small" onclick="openPortAdminModal(['${esc(x.name)}'])" title="Enable, disable (shutdown), or bounce port ${esc(x.name)}">⏻</button> <button class="btn small" onclick="openPortPoEModal(['${esc(x.name)}'])" title="Manage PoE power on port ${esc(x.name)}">⚡ PoE</button> <button class="btn small" onclick="openPortVLANModal(['${esc(x.name)}'])" title="Configure VLAN on port ${esc(x.name)}">Edit VLAN</button>` : ""}</td></tr>`;
  }).join("");
}
function portRows() {
  const b = $("#ptbody");
  if (b && S.detail?.snapshot) b.innerHTML = portRowsHTML(S.detail.snapshot);
}
function exportSwitchPortsCSV() {
  const d = S.detail, snap = d?.snapshot;
  if (!snap) return;
  const memb = portVLANs(snap), macs = portMACs(snap), f = S.pf || {};
  const q = (f.q || "").trim().toLowerCase(), qmac = q.replace(/[^0-9a-f]/g, ""), qwords = q.split(/\s+/).filter(Boolean);
  const rows = (snap.ports || []).filter((x) => {
    const [, label] = portState(x);
    if (f.status && label !== f.status) return false;
    if (f.speed && x.speed !== f.speed) return false;
    if (!q) return true;
    const ms = macs[x.name] || [];
    const vendors = ms.map((m) => m.vendor).filter(Boolean).join(" ");
    const hay = [x.name, x.description, label, x.speed, x.type, memb[x.name] || x.vlan, x.qosTrust ? "qos " + x.qosTrust : "", vendors].join(" ").toLowerCase();
    return qwords.every((w) => hay.includes(w)) || (qmac.length >= 4 && ms.some((m) => m.mac.replace(/:/g, "").includes(qmac)));
  });
  const headers = ["Port", "Trunk", "Description", "Status", "Speed", "Type", "VLANs", "QoS Trust", "PoE", "EEE", "MACs", "Vendors"];
  const data = rows.map((x) => {
    const [, label] = portState(x);
    const poe = x.poeOff ? "Disabled" : x.poeMw ? `${(x.poeMw / 1000).toFixed(1)}W` : "";
    const eee = x.eeeOff ? "Off" : x.eeeOn ? "On" : "";
    const ms = macs[x.name] || [];
    const uniqV = [...new Set(ms.map((m) => m.vendor).filter(Boolean))];
    return [x.name, x.trunk || "", x.description || "", label, x.speed || "", x.type || "", memb[x.name] || x.vlan || "", x.qosTrust || "", poe, eee, ms.map((m) => m.mac).join("; "), uniqV.join("; ")];
  });
  const swName = csvSlug(snap.facts?.hostname || d.name || d.host);
  exportCSV(`ports-${swName}-${csvDateStamp()}.csv`, headers, data);
}
// one click copies the name, two open the editor; the copy waits so a double click doesn't also copy
function portNameClick(td) {
  if (!td.textContent) { openPortNames(td.dataset.port); return; }
  delayCopy(td.textContent);
}
function delayCopy(text) {
  clearTimeout(S.clk);
  S.clk = setTimeout(() => copyText(text), 250);
}

// popMenu opens a small menu by an element; it closes on the next click elsewhere.
function popMenu(anchor, html) {
  document.querySelector(".colmenu")?.remove();
  const menu = document.createElement("div");
  menu.className = "colmenu";
  menu.innerHTML = html;
  document.body.appendChild(menu);
  const r = anchor.getBoundingClientRect();
  menu.style.top = Math.min(r.bottom + 4, window.innerHeight - menu.offsetHeight - 8) + "px";
  menu.style.left = Math.max(8, Math.min(r.left, window.innerWidth - menu.offsetWidth - 8)) + "px";
  menu.addEventListener("click", (e) => { if (e.target.closest("[data-copy]")) { copyText(e.target.closest("[data-copy]").dataset.copy); menu.remove(); } });
  setTimeout(() => document.addEventListener("click", function off(e) { if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener("click", off); } }), 0);
  return menu;
}

// The ways people write a MAC address (#33).
function macFormats(mac) {
  const h = mac.toLowerCase().replace(/[^0-9a-f]/g, "");
  if (h.length !== 12) return [["As shown", mac]];
  const pairs = h.match(/../g), quads = h.match(/..../g);
  return [
    ["Colon (Aruba, Linux)", pairs.join(":")],
    ["Hyphen (Windows)", pairs.join("-").toUpperCase()],
    ["Dotted (Cisco)", quads.join(".")],
    ["HPE (AOS-S)", h.slice(0, 6) + "-" + h.slice(6)],
    ["Plain", h],
    ["Plain, uppercase", h.toUpperCase()],
  ];
}
function macMenu(anchor, mac) {
  popMenu(anchor, `<div class="faint" style="font-size:12px;padding:4px 8px 6px">Copy ${esc(mac)} as</div>` +
    macFormats(mac).map(([k, v]) => `<div class="menuitem" data-copy="${esc(v)}"><span>${esc(k)}</span><span class="mono faint">${esc(v)}</span></div>`).join(""));
}
function macList(anchor, port) {
  const ms = portMACs(S.detail.snapshot)[port] || [];
  const menu = popMenu(anchor, `<div class="faint" style="font-size:12px;padding:4px 8px 6px">${ms.length} MACs on port ${esc(port)}</div><div style="max-height:300px;overflow:auto">` +
    ms.map((m) => `<div class="menuitem" data-mac="${esc(m.mac)}"><span class="mono">${esc(m.mac)}</span>${m.vendor ? `<span style="margin-left:10px">${vendorChip(m.vendor, true)}</span>` : ""}</div>`).join("") + "</div>");
  menu.addEventListener("click", (e) => { const it = e.target.closest("[data-mac]"); if (it) { e.stopPropagation(); macMenu(anchor, it.dataset.mac); } });
}

// Transceivers with their optical levels. Thresholds are the optic's own when
// it reports them (AOS-CX); AOS-S shows its recent alarms instead.
const dbm = (v) => (v === undefined || v === null ? "" : v <= -40 ? "no light" : v.toFixed(1));
function opticJudge(o, upPorts) {
  const rx = o.rx?.length ? Math.min(...o.rx) : null;
  const lt = (a, b) => a !== null && b !== undefined && b !== null && a <= b;
  const gt = (a, b) => a !== null && b !== undefined && b !== null && a >= b;
  const flags = (o.alarms || []).map((a) => a.toLowerCase());
  if (!o.dom) return ["faint", "No DOM"];
  if (upPorts && upPorts[o.port] === false && (rx === null || rx <= -40)) return ["faint", "Not connected"];
  if (lt(rx, o.rxLowAlarm) || gt(rx, o.rxHighAlarm) || (!o.recent && flags.some((f) => f.includes("alarm")))) return ["bad", "Alarm"];
  if (lt(rx, o.rxLowWarn) || gt(rx, o.rxHighWarn) || flags.length) return ["warnc", o.recent ? "Recent alarm" : "Warning"];
  if (rx !== null && rx <= -40) return ["warnc", "No light"];
  return rx !== null ? ["ok", "OK"] : ["faint", ""];
}
function opticsPanel(snap) {
  const o = snap.optics || [];
  if (!o.length) return "";
  const up = Object.fromEntries((snap.ports || []).map((p) => [p.name, p.up]));
  const rng = (lo, hi) => (lo !== undefined && lo !== null ? `${dbm(lo)} to ${hi !== undefined && hi !== null ? dbm(hi) : "?"}` : "");
  return `<section class="panel" style="margin-bottom:16px"><h2>Optics<span class="grow"></span><span class="faint" style="font-weight:400;font-size:12.5px">Power in dBm</span></h2>
    <table><thead><tr><th>Port</th><th>Type</th><th class="num">Rx</th><th class="num">Tx</th><th>Rx warning range</th><th class="num">Temp</th><th>Status</th><th>Serial</th></tr></thead><tbody>
    ${o.map((x) => {
      const [cls, label] = opticJudge(x, up);
      const lanes = (v) => (v?.length > 1 ? v.map(dbm).join(" / ") : dbm(v?.[0]));
      return `<tr><td class="mono">${esc(x.port)}</td><td>${esc(x.type)}${x.model ? ` <span class="faint">${esc(x.model)}</span>` : ""}</td>
        <td class="num mono ${cls === "bad" || cls === "warnc" ? cls : ""}">${lanes(x.rx)}</td><td class="num mono">${lanes(x.tx)}</td>
        <td class="mono faint">${rng(x.rxLowWarn, x.rxHighWarn)}</td><td class="num">${x.tempC !== undefined && x.tempC !== null ? x.tempC.toFixed(0) + "°C" : ""}</td>
        <td class="${cls}">${label}${x.alarms?.length ? ` <span class="faint" style="font-size:12px">${esc(x.alarms.join(", "))}</span>` : ""}</td><td class="mono faint">${esc(x.serial || "")}</td></tr>`;
    }).join("")}</tbody></table></section>`;
}

function portVLANs(snap) {
  const m = {};
  for (const v of snap.vlans || []) {
    for (const p of v.untagged || []) m[p] = (m[p] ? m[p] + " " : "") + v.id + "u";
    for (const p of v.tagged || []) m[p] = (m[p] ? m[p] + " " : "") + v.id + "t";
  }
  return m;
}

function compress(ports) {
  if (!ports?.length) return "";
  const groups = new Map();
  const other = [];
  for (const p of ports) {
    const m = /^(.*?)(\d+)$/.exec(p);
    if (!m) { other.push(p); continue; }
    if (!groups.has(m[1])) groups.set(m[1], []);
    groups.get(m[1]).push(+m[2]);
  }
  const parts = [];
  for (const [pre, ns] of groups) {
    ns.sort((a, b) => a - b);
    let s = ns[0], prev = ns[0];
    const emit = () => parts.push(s === prev ? pre + s : `${pre}${s}-${pre}${prev}`);
    for (const n of ns.slice(1)) { if (n === prev + 1) { prev = n; continue; } emit(); s = prev = n; }
    emit();
  }
  return parts.concat(other).join(", ");
}

function isAudioVLANName(nameOrVlan) {
  const s = typeof nameOrVlan === "object" && nameOrVlan !== null
    ? `${nameOrVlan.name || ""} ${nameOrVlan.description || ""}`
    : String(nameOrVlan || "");
  return /\b(dante|sound|audio|aes67|avb|mcast|multicast|multimedia|broadcast|camera|cam|sdi|iptv|stream|shure|qsys|video|ndi)\b|dante|sound|audio|multimedia|ndi|video/i.test(s);
}
function isDanteVLAN(nameOrVlan) {
  const s = typeof nameOrVlan === "object" && nameOrVlan !== null
    ? `${nameOrVlan.name || ""} ${nameOrVlan.description || ""}`
    : String(nameOrVlan || "");
  return /\b(dante|sound|audio|aes67|avb|shure|qsys|yamaha)\b|dante|sound|audio|aes67/i.test(s);
}
function isNDIVLAN(nameOrVlan) {
  const s = typeof nameOrVlan === "object" && nameOrVlan !== null
    ? `${nameOrVlan.name || ""} ${nameOrVlan.description || ""}`
    : String(nameOrVlan || "");
  return /\b(ndi|multimedia|video|broadcast|camera|cam|sdi|iptv|stream|mcast|multicast)\b|multimedia|ndi|video/i.test(s);
}
function vlanNameLabel(v) {
  if (!v) return "";
  const nm = v.name || "";
  const desc = v.description || "";
  if (desc && (!nm || nm.toLowerCase() === "vlan" + v.id)) return nm ? `${nm} (${desc})` : desc;
  if (desc && desc.toLowerCase() !== nm.toLowerCase()) return `${nm} · ${desc}`;
  return nm;
}
function igmpBadge(v, snap) {
  if (!v || !v.igmpKnown || snap?.family === "instant-on") return `<span class="faint">—</span>`;
  const stGroups = v.igmpStaticGroups || [];
  const hasSAP = stGroups.includes("239.255.255.255");
  const otherStatic = stGroups.filter((g) => g !== "239.255.255.255");
  const stBadge = (hasSAP ? ` <span class="sev info" title="Audinate AES67 SAP Discovery (239.255.255.255 UDP 9875) aktif — standar normal &amp; aman (&lt;5 kbps)">📢 AES67 SAP</span>` : "") +
    (otherStatic.length ? ` <span class="sev warning" title="Static IGMP group memaksa stream terus mengalir ke port ini walau tanpa receiver: ${esc(otherStatic.join(", "))}">📌 static: ${esc(otherStatic.join(", "))}</span>` : "");
  if (v.igmpSnooping && v.igmpQuerier) return `<span class="sev okchip" title="IGMP Snooping and IGMP Querier are both enabled">IGMP + Querier</span>${stBadge}`;
  if (v.igmpSnooping) return `<span class="sev info" title="IGMP Snooping is enabled">IGMP On</span>${stBadge}`;
  if (v.igmpQuerier) return `<span class="sev warning" title="IGMP Querier is enabled without IGMP Snooping">Querier only</span>${stBadge}`;
  const hasPorts = (v.untagged?.length || 0) + (v.tagged?.length || 0) > 0;
  if (v.id !== 1 && hasPorts && isAudioVLANName(v)) {
    return `<span class="sev warning" title="NDI/Audio/Multicast VLAN has IGMP Snooping off — multicast streams will flood all ports!">IGMP Off</span>${stBadge}`;
  }
  return `<span class="faint" style="font-size:12px" title="IGMP Snooping is off">Off</span>${stBadge}`;
}
function tabVLANs(d, snap) {
  const v = snap.vlans || [];
  const canEdit = snap.family !== "instant-on";
  return `<section class="panel"><h2>VLANs<span class="grow"></span>${canEdit ? `<button class="btn small" onclick="openNDIMulticastModal()" title="Optimalkan IGMP Snooping, 1 Core Querier &amp; bersihkan static-group untuk NDI / Multimedia di seluruh switch">🎬 NDI Multicast Profile</button> <button class="btn small" onclick="openDanteProfileModal()" title="Apply Aruba Dante AV Profile (QoS DSCP, Strict Priority, IGMP, EEE)">🎵 Dante AV Profile</button> <button class="btn small primary" onclick="openVLANEditor()">${ICON.plus}New VLAN</button>` : `<span class="faint" style="font-weight:400;font-size:13px">Instant On VLANs are changed ${d.web ? "on the switch's web page" : "in the Instant On app or portal"}</span>`}</h2>
    ${v.length ? `<table><thead><tr><th class="num">ID</th><th>Name</th><th>IP address</th><th>Untagged</th><th>Tagged</th><th>Multicast</th><th></th></tr></thead><tbody>
    ${v.map((x) => `<tr${canEdit ? ` class="click" title="Double-click to edit" ondblclick="clearTimeout(S.clk);openVLANEditor(${x.id})"` : ""}><td class="num mono">${x.id}</td><td class="pname" title="Click to copy" onclick="if(this.textContent)delayCopy(this.textContent)">${esc(vlanNameLabel(x))}</td><td class="mono">${esc(x.ip)}</td><td class="mono">${esc(compress(x.untagged))}</td><td class="mono">${esc(compress(x.tagged))}</td><td style="white-space:nowrap">${igmpBadge(x, snap)}</td>
      <td style="white-space:nowrap;text-align:right">${canEdit ? `<button class="btn small" onclick="openVLANEditor(${x.id})">Edit</button> ${x.id !== 1 ? `<button class="btn small danger" onclick="deleteVLAN(${x.id})">Delete</button>` : ""}` : ""}</td></tr>`).join("")}
    </tbody></table>` : `<div class="empty">No VLANs found in the configuration.</div>`}</section>`;
}

function tabNeighbors(snap) {
  const n = snap.neighbors || [];
  const byIP = new Map((S.dash?.switches || []).map((s) => [s.host, s]));
  const byName = new Map((S.dash?.switches || []).map((s) => [(s.summary?.hostname || s.name || "").toLowerCase(), s]));
  return `<section class="panel">${n.length ? `<table><thead><tr><th>Local port</th><th>Neighbor</th><th>Remote port</th><th>Address</th><th>Protocol</th><th>Capabilities</th><th>Description</th></tr></thead><tbody>
    ${n.map((x) => {
      const known = byIP.get(x.mgmtIp) || byName.get((x.sysName || "").toLowerCase());
      return `<tr><td class="mono">${esc(x.localPort)}</td><td>${known ? `<a data-go="#/switch/${known.id}">${esc(x.sysName)}</a>` : esc(x.sysName || x.chassisId)}</td><td class="mono">${esc(x.portDescr && /^[0-9a-f]{2}([ :-]?[0-9a-f]{2}){5}$/i.test(x.portId) ? x.portDescr : x.portId)}</td>
      <td class="mono">${esc(x.mgmtIp)}</td><td>${x.protocol === "cloud" ? "Instant On" : x.protocol.toUpperCase()}</td><td>${esc(x.capabilities)}</td><td class="faint" style="max-width:340px">${esc(x.description)}</td></tr>`;
    }).join("")}</tbody></table>` : `<div class="empty"><h3>No LLDP or CDP neighbors</h3><p>Make sure LLDP is enabled on this switch and its peers.</p></div>`}</section>`;
}

function tabLogs(snap) {
  const l = snap.logs || [];
  const sev = { E: ["Error", "critical"], M: ["Major", "critical"], W: ["Warning", "warning"], I: ["Info", ""], D: ["Debug", ""] };
  return `<section class="panel">${l.length ? `<table><tbody>${l.map((x) => `<tr><td style="width:84px">${sev[x.severity]?.[1] ? `<span class="sev ${sev[x.severity][1]}">${sev[x.severity][0]}</span>` : `<span class="faint">${sev[x.severity]?.[0] || x.severity}</span>`}</td><td class="mono" style="user-select:text">${esc(x.text)}</td></tr>`).join("")}</tbody></table>` : `<div class="empty">No log lines collected.</div>`}</section>`;
}

let cfgView = { name: "", text: "", compare: "", cmpText: "", search: "", onlyChanges: true };

function tabConfig(d, snap) {
  if (!cfgView.text || cfgView.forId !== d.id) {
    cfgView = { forId: d.id, name: "", text: snap.runningConfig || "", compare: "", cmpText: "", search: "", onlyChanges: true };
  }
  if (S.jumpConfigQuery) {
    cfgView.search = S.jumpConfigQuery;
    cfgView.compare = "";
    cfgView.cmpText = "";
    S.jumpConfigQuery = "";
  }
  const backups = d.backups || [];
  const prevBackup = backups.find((b) => b.name !== cfgView.name);
  const list = [`<div class="${!cfgView.name ? "on" : ""}" onclick="showBackup('')">Running config<div class="faint" style="font-size:12px">${ago(snap.collectedAt)}</div></div>`]
    .concat(backups.map((b) => `<div class="${cfgView.name === b.name ? "on" : ""}" onclick="showBackup('${b.name}')">${new Date(b.at).toLocaleString()}<div class="faint" style="font-size:12px">${(b.size / 1024).toFixed(1)} KB</div></div>`));
  return `<div class="split"><section class="panel"><h2>Saved copies</h2><div class="list-pick">${list.join("")}</div>
    <div class="faint" style="padding:10px 12px;font-size:12.5px">A copy is kept each time the config changes.</div></section>
    <section><div class="row" style="margin-bottom:10px;align-items:center;flex-wrap:wrap;gap:8px">
      <input type="search" id="cfgsearch" placeholder="Find in config" value="${esc(cfgView.search)}" oninput="cfgView.search=this.value;drawConfig()">
      <select id="cfgcmp" onchange="compareBackup(this.value)" style="max-width:250px"><option value="">Compare with…</option>${backups.filter((b) => b.name !== cfgView.name).map((b) => `<option value="${b.name}" ${cfgView.compare === b.name ? "selected" : ""}>${new Date(b.at).toLocaleString()}</option>`).join("")}</select>
      ${prevBackup ? `<span style="flex:none"><button class="btn small" onclick="comparePrevBackup()" title="Compare with most recent previous saved backup">Diff vs previous</button></span>` : ""}
      <span style="flex:none"><button class="btn" onclick="exportConfig()">Save as file</button></span></div>
      <div id="cfgdiffbar"></div>
      <pre class="code mono" id="cfgpre"></pre></section></div>`;
}

async function showBackup(name) {
  cfgView.name = name;
  cfgView.compare = "";
  cfgView.cmpText = "";
  cfgView.text = name ? await call("GetBackup", S.detail.id, name) : S.detail.snapshot.runningConfig;
  $("#tabbody").innerHTML = tabConfig(S.detail, S.detail.snapshot);
  afterTab();
}

async function comparePrevBackup() {
  const backups = S.detail?.backups || [];
  const prev = backups.find((b) => b.name !== cfgView.name);
  if (!prev) { toast("Belum ada backup pembanding"); return; }
  const sel = $("#cfgcmp");
  if (sel) sel.value = prev.name;
  await compareBackup(prev.name);
}

async function compareBackup(name) {
  cfgView.compare = name;
  cfgView.cmpText = name ? await call("GetBackup", S.detail.id, name) : "";
  drawConfig();
}

function buildDiffHunks(ops, context = 3) {
  const marked = new Array(ops.length).fill(false);
  for (let i = 0; i < ops.length; i++) {
    if (ops[i][0] !== " ") {
      for (let k = Math.max(0, i - context); k <= Math.min(ops.length - 1, i + context); k++) marked[k] = true;
    }
  }
  const chunks = [];
  let lineA = 1, lineB = 1, inGap = false;
  for (let i = 0; i < ops.length; i++) {
    const [t, l] = ops[i];
    if (marked[i]) {
      if (inGap || !chunks.length) chunks.push(["@", `@@ -${lineA} +${lineB} @@`]);
      chunks.push([t, l, lineA, lineB]);
      inGap = false;
    } else {
      inGap = true;
    }
    if (t !== "+") lineA++;
    if (t !== "-") lineB++;
  }
  return chunks;
}

function drawConfig() {
  const pre = $("#cfgpre");
  const bar = $("#cfgdiffbar");
  if (!pre) return;
  if (cfgView.compare) {
    const ops = diffLines((cfgView.cmpText || "").split("\n"), (cfgView.text || "").split("\n"));
    let added = 0, removed = 0;
    for (const [t] of ops) { if (t === "+") added++; else if (t === "-") removed++; }
    if (bar) {
      bar.innerHTML = `<div class="row" style="align-items:center;gap:12px;margin-bottom:8px;padding:7px 12px;border-radius:8px;background:rgba(15,23,42,.6);border:1px solid var(--line);font-size:12.5px">
        <span><b>Config Diff:</b> <span class="ok">+${added} added</span> / <span class="bad">-${removed} removed</span></span>
        <label class="check" style="margin:0"><input type="checkbox" ${cfgView.onlyChanges ? "checked" : ""} onchange="cfgView.onlyChanges=this.checked;drawConfig()"> Changes only (±3 lines)</label>
        <span class="grow"></span>
        ${added + removed > 0 ? `<button class="btn small" onclick="exportConfigDiff()">${ICON.download}Export diff</button>` : ""}
        <button class="btn small" onclick="compareBackup('');if($('#cfgcmp'))$('#cfgcmp').value=''">Exit diff</button>
      </div>`;
    }
    if (added + removed === 0) {
      pre.innerHTML = `<span class="faint">No differences between these two configurations.</span>`;
      return;
    }
    const items = cfgView.onlyChanges ? buildDiffHunks(ops, 3) : ops;
    pre.innerHTML = items.map(([t, l]) => {
      if (t === "@") return `<span style="display:block;color:var(--accent);background:rgba(56,189,248,.1);padding:2px 6px;margin:6px 0 2px;border-radius:4px">${esc(l)}</span>`;
      if (t === "+") return `<span class="add">+ ${esc(l)}</span>`;
      if (t === "-") return `<span class="del">- ${esc(l)}</span>`;
      return `  ${esc(l)}\n`;
    }).join("");
    return;
  }
  if (bar) bar.innerHTML = "";
  const q = cfgView.search.trim();
  let html = esc(cfgView.text || "No configuration collected.");
  if (q) html = html.replace(new RegExp(esc(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), (m) => `<mark>${m}</mark>`);
  pre.innerHTML = html;
  pre.querySelector("mark")?.scrollIntoView({ block: "center" });
}

async function exportConfigDiff() {
  const d = S.detail;
  if (!d || !cfgView.compare) return;
  const ops = diffLines((cfgView.cmpText || "").split("\n"), (cfgView.text || "").split("\n"));
  const items = cfgView.onlyChanges ? buildDiffHunks(ops, 3) : ops;
  const txt = items.map(([t, l]) => (t === "@" ? l : `${t} ${l}`)).join("\n") + "\n";
  const name = `${(d.summary?.hostname || d.name || d.host).replace(/[^\w.-]/g, "_")}-diff.patch`;
  try {
    const p = await call("ExportText", name, txt);
    toast("Saved diff to " + p);
  } catch (e) { if (e.message !== "cancelled") toast(e.message, true); }
}

// small LCS diff; configs are a few thousand lines at most
function diffLines(a, b) {
  const n = a.length, m = b.length;
  if (n * m > 9e6) return [["-", `(${n} lines)`], ["+", `(${m} lines) too large to compare here`]];
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { out.push([" ", a[i]]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) out.push(["-", a[i++]]);
    else out.push(["+", b[j++]]);
  }
  while (i < n) out.push(["-", a[i++]]);
  while (j < m) out.push(["+", b[j++]]);
  return out;
}

async function exportConfig() {
  const d = S.detail;
  const name = `${(d.summary?.hostname || d.name || d.host).replace(/[^\w.-]/g, "_")}-${cfgView.name ? cfgView.name.replace(".cfg", "") : "running"}.cfg`;
  try {
    const p = await call("ExportText", name, cfgView.text);
    toast("Saved to " + p);
  } catch (e) { if (e.message !== "cancelled") toast(e.message, true); }
}

function tabConsole(d) {
  return `<section class="panel"><h2>Run a command<span class="grow"></span><span class="faint" style="font-weight:400;font-size:13px">Read-only: show, ping and traceroute</span></h2><div class="body">
    <form class="row" onsubmit="runCmd(event)" style="align-items:center"><input type="text" id="cmd" class="mono" placeholder="show interfaces brief" autocomplete="off" spellcheck="false" onkeydown="cmdHistory(event)"><span style="flex:none"><button class="btn primary" id="runbtn">Run</button></span></form>
    <div style="height:12px"></div><pre class="code mono console-out" id="cmdout">${esc(S.consoleOut || "Output appears here.")}</pre></div></section>`;
}

let histPos = -1;
function cmdHistory(e) {
  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
  e.preventDefault();
  const h = S.consoleHist;
  if (!h.length) return;
  histPos = e.key === "ArrowUp" ? Math.min(histPos + 1, h.length - 1) : Math.max(histPos - 1, -1);
  e.target.value = histPos < 0 ? "" : h[histPos];
}

async function runCmd(e) {
  e.preventDefault();
  const cmd = $("#cmd").value.trim();
  if (!cmd) return;
  S.consoleHist = [cmd, ...S.consoleHist.filter((c) => c !== cmd)].slice(0, 50);
  histPos = -1;
  const btn = $("#runbtn");
  btn.disabled = true;
  $("#cmdout").textContent = "Running " + cmd + " …";
  try {
    S.consoleOut = `# ${cmd}\n` + (await call("RunCommand", S.detail.id, cmd));
  } catch (err) {
    S.consoleOut = `# ${cmd}\n${err.message}`;
  }
  btn.disabled = false;
  if ($("#cmdout")) $("#cmdout").textContent = S.consoleOut;
}

function tabRaw(snap) {
  const keys = Object.keys(snap.raw || {});
  const cur = S.rawKey && keys.includes(S.rawKey) ? S.rawKey : keys[0];
  return `<div class="split"><section class="panel"><div class="list-pick">${keys.map((k) => `<div class="${k === cur ? "on" : ""}" onclick="S.rawKey='${k}';$('#tabbody').innerHTML=tabRaw(S.detail.snapshot)">${esc(k)}</div>`).join("")}</div></section>
    <pre class="code mono">${esc(snap.raw?.[cur] || "(empty)")}</pre></div>`;
}

function afterTab() {
  if (S.tab === "config") drawConfig();
  if (S.tab === "console") $("#cmd")?.focus();
  if (S.tab === "ports" && S.jumpPort) {
    const jp = S.jumpPort;
    S.jumpPort = "";
    requestAnimationFrame(() => goPortRow(jp));
  }
}

// ---------- port names (issue #32) ----------
// Every port's name in one list. "Fill from LLDP" takes the name of the device
// LLDP sees on a port, for ports without a name or named from LLDP before;
// names typed by hand are left alone.
async function openPortNames(focus) {
  const snap = S.detail.snapshot;
  const ports = (snap.ports || []).slice();
  const nb = {};
  for (const n of snap.neighbors || []) if (n.sysName && !nb[n.localPort]) nb[n.localPort] = n.sysName;
  let sugg = [];
  try { sugg = (await call("PortNameSuggestions", S.detail.id)) || []; } catch (e) { /* the list still works without */ }
  const fromLLDP = new Set();
  const m = modal(`<h2>Port names</h2><div class="body">
    <div class="row" style="align-items:center;margin-bottom:10px"><span class="muted" style="font-size:13px">Up to 64 characters; " ? and \\ can't be used.</span><span class="grow"></span>
      <button class="btn small" style="flex:0 0 auto" id="pnlldp" ${sugg.length ? "" : "disabled"} title="${sugg.length ? "" : "No port without a name has an LLDP neighbor"}">Fill from LLDP${sugg.length ? `<span> (${sugg.length})</span>` : ""}</button></div>
    <div class="fwscroll" style="max-height:52vh"><table><thead><tr><th>Port</th><th>Neighbor</th><th style="width:55%">Name</th></tr></thead><tbody>
    ${ports.map((x) => `<tr><td class="mono">${esc(x.name)}</td><td class="faint">${esc(nb[x.name] || "")}</td>
      <td style="padding-top:4px;padding-bottom:4px"><input type="text" class="pn" data-p="${esc(x.name)}" maxlength="64" value="${esc(x.description || "")}" style="width:100%"${x.name === focus ? " autofocus" : ""}></td></tr>`).join("")}
    </tbody></table></div>
    <div style="height:14px"></div><label class="check"><input type="checkbox" id="pnsave" ${S.saveMem === false ? "" : "checked"} data-savemem> Save to startup config (write memory)</label>
    <div id="pnerr"></div></div>
    <div class="foot"><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="pnprev">Review changes</button></div>`, true);
  const input = (p) => [...m.querySelectorAll("input.pn")].find((i) => i.dataset.p === p);
  m.querySelector("tbody").addEventListener("input", (e) => { if (e.target.dataset.p) fromLLDP.delete(e.target.dataset.p); });
  $("#pnlldp", m).onclick = () => {
    for (const s of sugg) {
      const i = input(s.port);
      if (i && i.value === (s.current || "")) {
        i.value = s.name;
        i.classList.add("lldp");
        fromLLDP.add(s.port);
      }
    }
  };
  $("#pnprev", m).onclick = async () => {
    const names = {};
    for (const x of ports) {
      const v = input(x.name).value.trim();
      if (v !== (x.description || "")) names[x.name] = v;
    }
    if (!Object.keys(names).length) {
      $("#pnerr", m).innerHTML = `<div class="msg err">Nothing changed.</div>`;
      return;
    }
    const ch = { names, lldp: [...fromLLDP].filter((p) => p in names), save: $("#pnsave", m).checked };
    try {
      const cmds = await call("PreviewPortNames", S.detail.id, ch);
      closeModal();
      confirmCommands(ch, cmds, "ApplyPortNames");
    } catch (e) {
      $("#pnerr", m).innerHTML = `<div class="msg err">${esc(e.message)}</div>`;
    }
  };
}

// ---------- VLAN editor ----------
function openVLANEditor(id) {
  const snap = S.detail.snapshot;
  const existing = id ? snap.vlans.find((v) => v.id === id) : null;
  const ports = new Set((snap.ports || []).map((p) => p.name));
  for (const v of snap.vlans || []) for (const p of [...(v.tagged || []), ...(v.untagged || [])]) ports.add(p);
  const order = [...ports].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const state = {};
  for (const p of order) state[p] = "";
  if (existing) {
    for (const p of existing.untagged || []) state[p] = "U";
    for (const p of existing.tagged || []) state[p] = "T";
  }
  const orig = { ...state };
  const origIgmp = !!existing?.igmpSnooping;
  const origQry = !!existing?.igmpQuerier;
  const m = modal(`<h2>${existing ? `Edit VLAN ${id}` : "New VLAN"}</h2><div class="body">
    <div class="row"><label class="f" style="flex:0 0 120px"><span>VLAN ID</span><input type="number" id="vid" min="1" max="4094" value="${id || ""}" ${existing ? "disabled" : ""}></label>
      <label class="f"><span>Name</span><input type="text" id="vname" maxlength="32" value="${esc(existing?.name || "")}"></label></div>
    <div class="muted" style="font-size:13px">Click a port to cycle: untagged, tagged, not a member.</div>
    <div class="legend"><span><i style="background:var(--up)"></i>Untagged (access)</span><span><i style="background:var(--info)"></i>Tagged (trunk)</span></div>
    <div class="portpick" id="pp">${order.map((p) => `<button type="button" class="pp ${state[p]}" data-p="${esc(p)}">${esc(p)}${state[p] ? `<sup>${state[p]}</sup>` : ""}</button>`).join("")}</div>
    <div class="row" style="margin-top:12px;gap:18px;flex-wrap:wrap;align-items:center">
      <label class="check"><input type="checkbox" id="vigmp" ${origIgmp ? "checked" : ""}> Enable IGMP Snooping <span class="faint">(NDI / Dante / multicast)</span></label>
      <label class="check"><input type="checkbox" id="vqry" ${origQry ? "checked" : ""}> Enable IGMP Querier <span class="faint">(set on ONLY 1 core switch per VLAN)</span></label>
    </div>
    ${(existing?.igmpStaticGroups || []).length ? `<div class="msg warnm" style="margin-top:10px">
      <div><b>📌 Static IGMP Group aktif di VLAN ini:</b> <span class="faint">(centang bila ingin menghapus agar grup multicast tidak dipaksa mengalir terus tanpa receiver)</span></div>
      <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:6px">
        ${existing.igmpStaticGroups.map((g) => `<label class="check"><input type="checkbox" data-rm-static="${esc(g)}"> Hapus <code>ip igmp static-group ${esc(g)}</code></label>`).join("")}
      </div>
    </div>` : ""}
    <div style="height:10px"></div><label class="check"><input type="checkbox" id="vsave" ${S.saveMem === false ? "" : "checked"} data-savemem> Save to startup config (write memory)</label>
    <div id="verr"></div></div>
    <div class="foot"><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="vprev">Review changes</button></div>`, true);
  $("#pp", m).addEventListener("click", (e) => {
    const b = e.target.closest(".pp");
    if (!b) return;
    const p = b.dataset.p;
    state[p] = { "": "U", U: "T", T: "" }[state[p]];
    b.className = "pp " + state[p];
    b.innerHTML = esc(p) + (state[p] ? `<sup>${state[p]}</sup>` : "");
  });
  $("#vprev", m).onclick = async () => {
    const ch = {
      action: existing ? "update" : "create",
      id: +$("#vid", m).value,
      name: $("#vname", m).value.trim() !== (existing?.name || "") ? $("#vname", m).value.trim() : "",
      addUntagged: order.filter((p) => state[p] === "U" && orig[p] !== "U"),
      addTagged: order.filter((p) => state[p] === "T" && orig[p] !== "T"),
      removePorts: order.filter((p) => state[p] === "" && orig[p] !== ""),
      save: $("#vsave", m).checked,
    };
    const igmpNow = $("#vigmp", m).checked;
    const qryNow = $("#vqry", m).checked;
    if (existing) {
      if (igmpNow !== origIgmp) ch.igmpSnooping = igmpNow;
      if (qryNow !== origQry) ch.igmpQuerier = qryNow;
    } else {
      if (igmpNow) ch.igmpSnooping = true;
      if (qryNow) ch.igmpQuerier = true;
    }
    const rmStatic = $$("[data-rm-static]:checked", m).map((el) => el.dataset.rmStatic);
    if (rmStatic.length) ch.removeStaticGroups = rmStatic;
    if (existing && !ch.name && !ch.addUntagged.length && !ch.addTagged.length && !ch.removePorts.length && ch.igmpSnooping === undefined && ch.igmpQuerier === undefined && !rmStatic.length) {
      $("#verr", m).innerHTML = `<div class="msg err">Nothing changed.</div>`;
      return;
    }
    try {
      const cmds = await call("PreviewVLAN", S.detail.id, ch);
      closeModal();
      confirmCommands(ch, cmds);
    } catch (e) {
      $("#verr", m).innerHTML = `<div class="msg err">${esc(e.message)}</div>`;
    }
  };
}

function deleteVLAN(id) {
  const ch = { action: "delete", id, save: true };
  call("PreviewVLAN", S.detail.id, ch).then((cmds) => confirmCommands(ch, cmds)).catch((e) => toast(e.message, true));
}

// note is optional HTML shown as a warning above the commands.
function confirmCommands(ch, cmds, method = "ApplyVLAN", note = "") {
  const name = S.detail.name || S.detail.summary?.hostname || S.detail.host;
  const glob = ch.globalDot1x ?? ch.globalMacAuth;
  const apply = ch.action === "delete" ? "Delete VLAN" : ch.removeServer ? "Remove server" : ch.deleteRole ? "Delete role" : glob !== undefined ? (glob ? "Turn on" : "Turn off") : "Apply to switch";
  const title = ch.action === "delete" ? `Delete VLAN ${ch.id}` : ch.removeServer ? `Remove RADIUS server ${esc(ch.removeServer)}` : ch.deleteRole ? `Delete role ${esc(ch.deleteRole)}`
    : glob !== undefined ? `Turn ${ch.globalDot1x !== undefined ? "802.1X" : "MAC authentication"} ${glob ? "on" : "off"} for the switch` : "Review changes";
  const m = modal(`<h2>${title}</h2><div class="body">
    <p class="muted" style="margin-top:0">These lines will be sent to <b style="color:var(--text)">${esc(name)}</b>. Sending stops at the first line the switch rejects${ch.save ? ", and nothing is saved to startup config in that case" : ""}.</p>
    ${note ? `<div class="msg warnm" style="margin-bottom:10px">${note}</div>` : ""}
    <pre class="code mono" id="vtx">${esc(cmds.join("\n"))}</pre><div id="vres"></div></div>
    <div class="foot"><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="vapply">${apply}</button></div>`, true);
  $("#vapply", m).onclick = async () => {
    const b = $("#vapply", m);
    b.disabled = true;
    b.textContent = "Sending…";
    try {
      const r = await call(method, S.detail.id, ch);
      $("#vtx", m).textContent = r.transcript.join("\n");
      $("#vres", m).innerHTML = r.ok ? `<div class="msg okm">Done. The switch is being re-read.</div>` : `<div class="msg err">${esc(r.error)}</div>`;
      // show the accepted change behind the dialog now; the re-read confirms it later
      if (r.ok) {
        if (S.portSel) S.portSel.clear();
        loadDetail(S.detail.id, true);
      }
      b.remove();
      $("[data-close]", m).textContent = "Close";
    } catch (e) {
      $("#vres", m).innerHTML = `<div class="msg err">${esc(e.message)}</div>`;
      b.disabled = false;
      b.textContent = "Try again";
    }
  };
}

async function openPortVLANModal(ports) {
  if (!ports || !ports.length) {
    toast("Pilih setidaknya satu port terlebih dahulu");
    return;
  }
  const sw = S.detail;
  if (!sw) return;
  const snap = sw.snapshot || {};
  const vlans = snap.vlans || [];
  const memb = portVLANs(snap);
  const isCX = snap.family === "aos-cx";

  // Try to detect default values from first selected port
  const firstPort = ports[0];
  const firstObj = (snap.ports || []).find((p) => p.name === firstPort);
  const initialQoS = firstObj?.qosTrust || "";
  const initialNoEEE = !!firstObj?.eeeOff;
  const firstMemb = memb[firstPort] || "";
  let initialMode = "access";
  let initialVLAN = 1;
  let initialTagged = "";

  if (firstMemb.includes("t")) {
    initialMode = "trunk";
  }
  // Find untagged VLAN of firstPort
  for (const v of vlans) {
    if (v.untagged?.includes(firstPort)) {
      initialVLAN = v.id;
      break;
    }
  }
  // Find tagged VLANs of firstPort
  const taggedList = [];
  for (const v of vlans) {
    if (v.tagged?.includes(firstPort)) taggedList.push(v.id);
  }
  if (taggedList.length) initialTagged = taggedList.join(", ");

  const vlanOptions = vlans.length
    ? vlans.map((v) => `<option value="${v.id}" ${v.id === initialVLAN ? "selected" : ""}>${v.id} ${v.name ? `(${esc(v.name)})` : ""}</option>`).join("")
    : `<option value="1">1 (DEFAULT)</option>`;

  const m = modal(`<h2>Configure VLAN - ${ports.length === 1 ? 'Port ' + esc(ports[0]) : esc(ports.length) + ' Ports'}</h2><div class="body">
    <p class="muted" style="margin-top:0">Port(s): <b class="mono" style="color:var(--text)">${esc(ports.join(', '))}</b> pada switch <b style="color:var(--text)">${esc(sw.name || sw.summary?.hostname || sw.host)}</b></p>
    
    <div style="margin-bottom:14px">
      <span style="display:block;font-size:12.5px;color:var(--muted);margin-bottom:6px">VLAN Mode:</span>
      <div class="seg" id="pvmode">
        <button type="button" class="${initialMode === "access" ? "on" : ""}" id="btnModeAccess">Access (Untagged)</button>
        <button type="button" class="${initialMode === "trunk" ? "on" : ""}" id="btnModeTrunk">Trunk (Tagged / Native)</button>
      </div>
    </div>

    <div id="pvAccessWrap" style="${initialMode === "access" ? "" : "display:none"}">
      <label class="f"><span>Access VLAN</span>
        <select id="pvAccessVLAN">${vlanOptions}<option value="__custom">+ Custom VLAN ID...</option></select>
      </label>
      <input type="number" id="pvCustomVLAN" placeholder="Masukkan VLAN ID baru (1-4094)" min="1" max="4094" style="display:none;margin-top:6px">
      <p class="faint" style="font-size:12px;margin:4px 0 12px">Traffic pada port yang dipilih akan menjadi untagged member pada VLAN ini.</p>
    </div>

    <div id="pvTrunkWrap" style="${initialMode === "trunk" ? "" : "display:none"}">
      <label class="f"><span>Native VLAN (Untagged / PVID)</span>
        <select id="pvNativeVLAN">${vlanOptions}</select>
      </label>
      <label class="f" style="margin-top:8px"><span>Allowed Tagged VLANs</span>
        <input type="text" id="pvTaggedVLANs" class="mono" placeholder="contoh: 10, 20, 30 atau biarkan kosong" value="${esc(initialTagged)}">
      </label>
      <div style="display:flex;gap:6px;margin-top:4px;flex-wrap:wrap">
        <label class="check" style="font-size:12px"><input type="checkbox" id="pvTagAll"> Allow all VLANs</label>
      </div>
      <p class="faint" style="font-size:12px;margin:6px 0 12px">Pada mode Trunk, port dapat melewatkan beberapa VLAN tagged (802.1Q). Frame untagged akan masuk ke Native VLAN.</p>
    </div>

    <div style="margin:10px 0 12px;padding:10px 12px;border-radius:8px;background:rgba(15,23,42,.6);border:1px solid var(--line)">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;flex-wrap:wrap">
        <span style="font-size:12.5px;font-weight:500;color:var(--text)">QoS Trust &amp; EEE (Audio DANTE / VoIP) <span id="pvDanteAuto"></span></span>
        <button type="button" class="btn small" id="btnDanteQoS" title="Aktifkan QoS DSCP + matikan EEE untuk jaringan audio DANTE">🎵 Dante Preset (DSCP + No EEE)</button>
      </div>
      <select id="pvQoS">
        <option value="" ${initialQoS === "" ? "selected" : ""}>Tidak diubah (Keep current)</option>
        <option value="dscp" ${initialQoS === "dscp" ? "selected" : ""}>DSCP — ${isCX ? "qos trust dscp (Recommended for DANTE)" : "qos type-of-service diff-services (Global switch)"}</option>
        ${isCX ? `<option value="cos" ${initialQoS === "cos" ? "selected" : ""}>CoS — qos trust cos</option>` : ""}
        <option value="none" ${initialQoS === "none" ? "selected" : ""}>${isCX ? "None — qos trust none" : "Disable DiffServ — no qos type-of-service"}</option>
        ${isCX ? `<option value="default">Reset ke default switch (no qos trust)</option>` : ""}
      </select>
      <label class="check" style="margin-top:8px"><input type="checkbox" id="pvNoEEE" ${initialNoEEE ? "checked" : ""}> Disable Energy-Efficient Ethernet (<code>no energy-efficient-ethernet</code>) <span class="faint">— cegah clock jitter Dante</span></label>
      <p class="faint" style="font-size:11.5px;margin:5px 0 0">${isCX ? "Memilih VLAN Sound / DANTE otomatis mengaktifkan <b>DSCP</b> dan <b>Disable EEE</b>. Mengubah EEE dapat me-reset link singkat (~1 detik)." : "Switch AOS-S mengirim <code>qos type-of-service diff-services</code> secara global dan <code>no energy-efficient-ethernet</code> di port terpilih."}</p>
    </div>

    <label class="check" style="margin-top:8px"><input type="checkbox" id="pvSave" ${S.saveConfig !== false ? "checked" : ""}> Save to startup config (write memory)</label>
    <p class="faint" style="font-size:11.5px;margin:4px 0 0">💡 Uncheck <i>write memory</i> jika ingin ganti VLAN secara instan (&lt;0.5 detik) tanpa menunggu penyimpanan flash switch.</p>
    <div id="pverr"></div>
  </div>
  <div class="foot">
    <span class="grow"></span>
    <button class="btn" data-close>Cancel</button>
    <button class="btn primary" id="pvPreviewBtn">Review changes</button>
  </div>`, true);

  const selAccess = $("#pvAccessVLAN", m);
  const custAccess = $("#pvCustomVLAN", m);
  let userTouchedQoS = false;
  const vlanById = Object.fromEntries(vlans.map((v) => [v.id, v]));
  const selectedAudioVLAN = () => {
    const isAccess = $("#btnModeAccess", m).classList.contains("on");
    const ids = [];
    if (isAccess) {
      const v = parseInt(selAccess.value === "__custom" ? custAccess.value : selAccess.value, 10);
      if (!isNaN(v)) ids.push(v);
    } else {
      const nv = parseInt($("#pvNativeVLAN", m).value, 10);
      if (!isNaN(nv)) ids.push(nv);
      for (const tok of ($("#pvTaggedVLANs", m).value || "").split(",")) {
        const n = parseInt(tok.trim(), 10);
        if (!isNaN(n)) ids.push(n);
      }
    }
    for (const vid of ids) {
      const obj = vlanById[vid];
      if (obj && isAudioVLANName(obj.name)) return obj;
    }
    return null;
  };
  const syncDanteAuto = () => {
    const av = selectedAudioVLAN();
    const badge = $("#pvDanteAuto", m);
    if (av) {
      if (!userTouchedQoS) {
        $("#pvQoS", m).value = "dscp";
        $("#pvNoEEE", m).checked = true;
      }
      badge.innerHTML = `<span class="sev okchip" style="font-size:11px;margin-left:6px">✨ Auto Dante (${esc(av.name || "VLAN " + av.id)})</span>`;
    } else {
      if (!userTouchedQoS) {
        $("#pvQoS", m).value = initialQoS;
        $("#pvNoEEE", m).checked = initialNoEEE;
      }
      badge.innerHTML = "";
    }
  };

  const switchMode = (mode) => {
    $("#btnModeAccess", m).classList.toggle("on", mode === "access");
    $("#btnModeTrunk", m).classList.toggle("on", mode === "trunk");
    $("#pvAccessWrap", m).style.display = mode === "access" ? "" : "none";
    $("#pvTrunkWrap", m).style.display = mode === "trunk" ? "" : "none";
    syncDanteAuto();
  };

  $("#btnModeAccess", m).onclick = () => switchMode("access");
  $("#btnModeTrunk", m).onclick = () => switchMode("trunk");

  selAccess.onchange = () => {
    custAccess.style.display = selAccess.value === "__custom" ? "block" : "none";
    if (selAccess.value === "__custom") custAccess.focus();
    syncDanteAuto();
  };
  $("#pvNativeVLAN", m).onchange = syncDanteAuto;

  const tagAllCb = $("#pvTagAll", m);
  const tagInput = $("#pvTaggedVLANs", m);
  tagAllCb.onchange = () => {
    tagInput.disabled = tagAllCb.checked;
    if (tagAllCb.checked) tagInput.value = "all";
    else tagInput.value = initialTagged;
    syncDanteAuto();
  };
  tagInput.oninput = syncDanteAuto;
  $("#pvQoS", m).onchange = () => { userTouchedQoS = true; };
  $("#pvNoEEE", m).onchange = () => { userTouchedQoS = true; };
  $("#btnDanteQoS", m).onclick = () => {
    userTouchedQoS = true;
    $("#pvQoS", m).value = "dscp";
    $("#pvNoEEE", m).checked = true;
    $("#pvDanteAuto", m).innerHTML = `<span class="sev info" style="font-size:11px;margin-left:6px">🎵 Dante Preset</span>`;
  };
  syncDanteAuto();

  $("#pvPreviewBtn", m).onclick = async () => {
    const isAccess = $("#btnModeAccess", m).classList.contains("on");
    const mode = isAccess ? "access" : "trunk";
    let accessVlan = 1;
    if (mode === "access") {
      if (selAccess.value === "__custom") {
        accessVlan = parseInt(custAccess.value, 10);
      } else {
        accessVlan = parseInt(selAccess.value, 10);
      }
      if (isNaN(accessVlan) || accessVlan < 1 || accessVlan > 4094) {
        $("#pverr", m).innerHTML = `<div class="msg err">VLAN ID harus antara 1 dan 4094.</div>`;
        return;
      }
    } else {
      accessVlan = parseInt($("#pvNativeVLAN", m).value, 10) || 1;
    }

    const tagAll = tagAllCb.checked || tagInput.value.trim().toLowerCase() === "all";
    let taggedVlans = [];
    if (mode === "trunk" && !tagAll) {
      const raw = tagInput.value.trim();
      if (raw) {
        const parts = raw.split(/[\s,]+/);
        for (const p of parts) {
          if (!p) continue;
          if (p.includes("-")) {
            const [lo, hi] = p.split("-").map(Number);
            if (!isNaN(lo) && !isNaN(hi) && lo <= hi) {
              for (let i = lo; i <= hi; i++) taggedVlans.push(i);
            }
          } else {
            const n = parseInt(p, 10);
            if (!isNaN(n)) taggedVlans.push(n);
          }
        }
      }
    }

    const wantNoEEE = $("#pvNoEEE", m).checked;
    const portByName = Object.fromEntries((snap.ports || []).map((p) => [p.name, p]));
    const allAlreadyEEEOff = ports.every((pn) => !!portByName[pn]?.eeeOff);
    const req = {
      ports: ports,
      mode: mode,
      accessVlan: accessVlan,
      taggedVlans: taggedVlans,
      tagAll: tagAll,
      qosTrust: $("#pvQoS", m).value,
      save: $("#pvSave", m).checked,
    };
    if (wantNoEEE && !allAlreadyEEEOff) req.disableEee = true;
    else if (!wantNoEEE && initialNoEEE) req.disableEee = false;

    S.saveConfig = $("#pvSave", m).checked;
    try {
      const cmds = await call("PreviewPortVLAN", sw.id, req);
      closeModal();
      confirmCommands(req, cmds, "ApplyPortVLAN");
    } catch (err) {
      $("#pverr", m).innerHTML = `<div class="msg err">${esc(err.message)}</div>`;
    }
  };
}

async function openPortPoEModal(ports) {
  if (!ports || !ports.length) {
    toast("Pilih setidaknya satu port terlebih dahulu");
    return;
  }
  const sw = S.detail;
  if (!sw) return;
  const snap = sw.snapshot || {};
  const portMap = Object.fromEntries((snap.ports || []).map((p) => [p.name, p]));
  const firstObj = portMap[ports[0]];
  const initialAction = firstObj?.poeOff ? "on" : "off";

  const m = modal(`<h2>⚡ PoE Power Control - ${ports.length === 1 ? "Port " + esc(ports[0]) : esc(ports.length) + " Ports"}</h2><div class="body">
    <p class="muted" style="margin-top:0">Port(s): <b class="mono" style="color:var(--text)">${esc(ports.join(", "))}</b> pada switch <b style="color:var(--text)">${esc(sw.name || sw.summary?.hostname || sw.host)}</b></p>
    <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px">
      <label class="check" style="padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:rgba(16,185,129,.06)">
        <input type="radio" name="poeAct" value="on" ${initialAction === "on" ? "checked" : ""}>
        <div><b style="color:var(--up)">⚡ Turn PoE ON (Nyalakan PoE)</b><div class="faint" style="font-size:12px">Mengaktifkan suplai daya PoE pada port (<code>power-over-ethernet</code>)</div></div>
      </label>
      <label class="check" style="padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:rgba(244,63,94,.06)">
        <input type="radio" name="poeAct" value="off" ${initialAction === "off" ? "checked" : ""}>
        <div><b style="color:var(--crit)">🔌 Turn PoE OFF (Matikan PoE)</b><div class="faint" style="font-size:12px">Memutus suplai daya PoE pada port (<code>no power-over-ethernet</code>)</div></div>
      </label>
      <label class="check" style="padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:rgba(56,189,248,.06)">
        <input type="radio" name="poeAct" value="bounce">
        <div><b style="color:var(--accent)">🔄 Restart / Bounce PoE (Matikan lalu Nyalakan)</b><div class="faint" style="font-size:12px">Memutus daya sejenak lalu menyalakan kembali untuk me-restart Access Point / CCTV / IP Phone</div></div>
      </label>
    </div>
    <label class="check" style="margin-top:8px"><input type="checkbox" id="poeSave" ${S.saveConfig !== false ? "checked" : ""}> Save to startup config (write memory)</label>
    <p class="faint" style="font-size:11.5px;margin:4px 0 0">💡 Uncheck <i>write memory</i> jika ingin eksekusi instan (&lt;0.5 detik) tanpa menunggu penyimpanan flash switch.</p>
    <div id="poeerr"></div>
  </div>
  <div class="foot">
    <button class="btn" id="poeToSchedBtn" title="Atur jadwal otomatis PoE ON/OFF berdasarkan hari & jam">⏰ Buat Jadwal PoE…</button>
    <span class="grow"></span>
    <button class="btn" data-close>Cancel</button>
    <button class="btn primary" id="poePreviewBtn">Review changes</button>
  </div>`, true);

  $("#poeToSchedBtn", m).onclick = () => {
    closeModal();
    openPoEScheduleModal(ports);
  };

  $("#poePreviewBtn", m).onclick = async () => {
    const action = $("input[name=poeAct]:checked", m)?.value || "on";
    const save = $("#poeSave", m).checked;
    S.saveConfig = save;
    const req = { ports, action, save };
    try {
      const cmds = await call("PreviewPortPoE", sw.id, req);
      closeModal();
      confirmCommands(req, cmds, "ApplyPortPoE");
    } catch (err) {
      $("#poeerr", m).innerHTML = `<div class="msg err">${esc(err.message)}</div>`;
    }
  };
}

async function openPoEScheduleModal(preselectedPorts, editId) {
  const sw = S.detail;
  if (!sw || !sw.snapshot) return;
  const snap = sw.snapshot;
  if (snap.family === "instant-on" || sw.cloud || sw.web) {
    toast("PoE Schedule via CLI hanya didukung pada switch Aruba AOS-CX & AOS-S (SSH)", true);
    return;
  }
  const isCX = snap.family === "aos-cx";
  const schedules = snap.poeSchedules || [];
  const allPorts = snap.ports || [];
  const portByName = Object.fromEntries(allPorts.map((p) => [p.name, p]));
  const infra = paInfra(snap);
  const isFiberPort = (p) => p.cage === "sfp" || /sfp|fiber|1000sx|1000lx|100fx|10gbe-(?:sr|lr|er)|dac/i.test(p.type || "");
  const copperPorts = allPorts.filter((p) => !isFiberPort(p)).map((p) => p.name);

  let editingId = "";
  const pickedPorts = new Set((preselectedPorts || []).filter((pn) => portByName[pn] && !isFiberPort(portByName[pn])));
  const pickedDays = new Set([6]); // default Sabtu (Saturday)
  const todayISO = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  let lastClock = null;

  const DAY_LABELS = [
    [0, "Minggu"],
    [1, "Senin"],
    [2, "Selasa"],
    [3, "Rabu"],
    [4, "Kamis"],
    [5, "Jumat"],
    [6, "Sabtu"],
  ];

  const m = modal(`<h2>⏰ Native Switch PoE Scheduler — ${esc(sw.name || snap.facts?.hostname || sw.host)}</h2><div class="body">
    <p class="muted" style="margin-top:0;font-size:12.8px">Jadwal disimpan <b>langsung di dalam sistem switch Aruba (${isCX ? "AOS-CX job + schedule" : "AOS-S job scheduler"})</b>. Sekali disimpan, switch akan menyalakan/mematikan PoE secara mandiri walaupun aplikasi MySwitch &amp; PC dalam keadaan mati.</p>

    <div id="psClockBox" class="clock-box">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <span class="faint">🕒 Memeriksa jam, hari, tanggal &amp; timezone langsung dari switch…</span>
        <button type="button" class="btn small" id="psRefreshClock">🔄 Cek Ulang Jam</button>
      </div>
    </div>

    ${schedules.length ? `<div style="margin-bottom:16px">
      <div style="font-size:13px;font-weight:600;margin-bottom:6px">📋 Jadwal PoE Tersimpan di Switch (${schedules.length})</div>
      <div style="border:1px solid var(--line);border-radius:8px;overflow:hidden">
        <table><thead><tr><th>Nama Jadwal</th><th>Port</th><th>Waktu &amp; Pengulangan</th><th>Status</th><th style="text-align:right">Aksi</th></tr></thead><tbody>
          ${schedules.map((sc) => `<tr>
            <td><b>${esc(sc.name || sc.id)}</b>${sc.managedByMs ? "" : ` <span class="faint" style="font-size:11px">(CLI)</span>`}</td>
            <td class="mono">${esc(sc.portsLabel || compress(sc.ports || []))}</td>
            <td style="font-size:12.5px">${esc(sc.summary || "")}</td>
            <td>${sc.enabled ? `<span class="sev okchip">Aktif</span>` : `<span class="sev warning">Dijeda</span>`}</td>
            <td style="text-align:right;white-space:nowrap">
              <button type="button" class="btn small" data-ps-edit="${esc(sc.id)}">✏️ Edit</button>
              <button type="button" class="btn small" data-ps-toggle="${esc(sc.id)}" data-ps-dis="${sc.enabled ? "1" : "0"}">${sc.enabled ? "⏸ Jeda" : "▶ Aktifkan"}</button>
              <button type="button" class="btn small danger" data-ps-del="${esc(sc.id)}">🗑 Hapus</button>
            </td>
          </tr>`).join("")}
        </tbody></table>
      </div>
    </div>` : ""}

    <div style="padding:14px;border:1px solid var(--line);border-radius:8px;background:rgba(15,23,42,.45)">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px">
        <div style="font-size:13.5px;font-weight:600" id="psFormTitle">➕ Buat Jadwal PoE Baru</div>
        <button type="button" class="btn small" id="psResetEdit" style="display:none">Batal Edit (Buat Baru)</button>
      </div>

      <div class="row">
        <label class="f" style="flex:1.2"><span>Nama Jadwal</span>
          <input type="text" id="psName" placeholder="contoh: Sabtu Kantor, AP Ruang Rapat, CCTV" maxlength="36">
        </label>
        <label class="f" style="flex:1.4"><span>Mode Aksi PoE</span>
          <select id="psMode">
            <option value="window">Rentang Jam: Nyalakan PoE (ON) → Matikan PoE (OFF)</option>
            <option value="off">Hanya Matikan PoE (OFF) pada Jam Tertentu</option>
            <option value="on">Hanya Nyalakan PoE (ON) pada Jam Tertentu</option>
            <option value="cycle">Restart / Power-Cycle PoE (Mati sejenak lalu Nyala)</option>
          </select>
        </label>
      </div>

      <div class="row" style="align-items:flex-end">
        <label class="f" id="psOnWrap"><span>⚡ Jam Nyala PoE (ON)</span>
          <input type="time" id="psOnTime" value="08:00" class="mono">
        </label>
        <label class="f" id="psOffWrap"><span>🔌 Jam Mati PoE (OFF)</span>
          <input type="time" id="psOffTime" value="17:00" class="mono">
        </label>
        <label class="f" style="flex:1.4"><span>Tipe Pengulangan Hari / Tanggal</span>
          <select id="psRec">
            <option value="weekly">Mingguan — Pilih Hari Bebas Custom</option>
            <option value="daily">Setiap Hari (Senin s/d Minggu)</option>
            <option value="monthly">Bulanan — Tiap Tanggal Tertentu (1–31)</option>
            <option value="once">Satu Kali Saja — Pilih Tanggal Kalender</option>
          </select>
        </label>
      </div>
      <div id="psOvernightHint" style="display:none;margin:-4px 0 10px;font-size:12px;color:#67e8f9">🌙 <b>Lintas Tengah Malam:</b> Karena Jam Mati lebih awal dari Jam Nyala, switch otomatis mematikan PoE pada keesokan harinya!</div>

      <div id="psWeeklyWrap" style="margin-bottom:12px">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px">
          <span style="font-size:12.5px;color:var(--muted)">Pilih Hari (bisa pilih 1 hari atau kombinasi hari apa saja):</span>
          <span class="chips">
            <button type="button" class="chip" data-daypreset="sat">Sabtu Saja</button>
            <button type="button" class="chip" data-daypreset="sun">Minggu Saja</button>
            <button type="button" class="chip" data-daypreset="weekend">Sabtu &amp; Minggu</button>
            <button type="button" class="chip" data-daypreset="weekday">Senin–Jumat</button>
            <button type="button" class="chip" data-daypreset="all">Semua Hari</button>
          </span>
        </div>
        <div class="day-pills" id="psDays">
          ${DAY_LABELS.map(([d, lbl]) => `<button type="button" class="day-pill${pickedDays.has(d) ? " on" : ""}" data-day="${d}">${lbl}</button>`).join("")}
        </div>
      </div>

      <div id="psMonthlyWrap" style="display:none;margin-bottom:12px">
        <label class="f" style="max-width:240px"><span>Tanggal Setiap Bulan (1 – 31)</span>
          <input type="number" id="psMonthDay" min="1" max="31" value="1" class="mono">
        </label>
      </div>

      <div id="psOnceWrap" style="display:none;margin-bottom:12px">
        <label class="f" style="max-width:240px"><span>Tanggal Pelaksanaan</span>
          <input type="date" id="psOnceDate" value="${todayISO}" class="mono">
        </label>
      </div>

      <div style="margin-top:8px">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:6px">
          <span style="font-size:12.5px;color:var(--muted)">Pilih Port PoE (<b id="psPortCount" style="color:var(--text)">0</b> port dipilih):</span>
          <span class="chips">
            <button type="button" class="chip" id="psPickCopper">Semua RJ45 (${copperPorts.length})</button>
            <button type="button" class="chip" id="psPickActivePoe">Port PoE Aktif</button>
            <button type="button" class="chip" id="psPickEdge">Port Edge (Non-Uplink)</button>
            <button type="button" class="chip" id="psPickClear">Bersihkan</button>
          </span>
        </div>
        <div class="portpick" id="psPortsGrid" style="max-height:150px;overflow-y:auto;padding:8px;border:1px solid var(--line);border-radius:8px;background:rgba(11,17,32,.55)">
          ${allPorts.map((p) => {
            const fiber = isFiberPort(p);
            const sel = pickedPorts.has(p.name);
            const inf = infra[p.name];
            const tip = [
              `Port ${p.name}`,
              p.description ? `(${p.description})` : "",
              fiber ? "— Port SFP/Fiber (tidak menyuplai PoE)" : p.poeMw ? `— PoE ${(p.poeMw / 1000).toFixed(1)}W` : p.poeOff ? "— PoE Off" : "",
              inf ? `— Terhubung ke ${inf}` : "",
            ].filter(Boolean).join(" ");
            return `<button type="button" class="pp pa${sel ? " sel" : ""}${inf ? " infra" : ""}${!p.up ? " down" : ""}" data-psport="${esc(p.name)}" ${fiber ? "disabled style=\"opacity:.28;cursor:not-allowed\"" : ""} title="${esc(tip)}">${esc(p.name)}<sup>${fiber ? "SFP" : p.poeMw ? "⚡" : p.poeOff ? "OFF" : "&nbsp;"}</sup></button>`;
          }).join("")}
        </div>
        <div id="psInfraWarn" style="margin-top:8px"></div>
      </div>

      <label class="check" style="margin-top:10px"><input type="checkbox" id="psSave" ${S.saveConfig !== false ? "checked" : ""}> Save to startup config (write memory)</label>
      <div id="pserr"></div>
    </div>
  </div>
  <div class="foot">
    <span class="grow"></span>
    <button class="btn" data-close>Tutup</button>
    <button class="btn primary" id="psPreviewBtn">Review CLI &amp; Simpan Jadwal</button>
  </div>`, true);

  const renderClockBox = (st, errMsg) => {
    const box = $("#psClockBox", m);
    if (!box) return;
    if (errMsg) {
      box.className = "clock-box warn";
      box.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <div><b style="color:var(--warn)">⚠️ Gagal membaca jam live switch:</b> <span class="faint">${esc(errMsg)}</span></div>
        <button type="button" class="btn small" id="psRefreshClock">🔄 Coba Lagi</button>
      </div>
      <label class="check" style="margin-top:8px"><input type="checkbox" id="psSyncClock" checked> <span>Sinkronkan jam, tanggal &amp; timezone switch dengan PC ini saat menyimpan jadwal</span></label>
      <div class="row" style="margin-top:8px;margin-bottom:0">
        ${isCX ? `<label class="f"><span>Timezone Switch (IANA)</span><input type="text" id="psTz" class="mono" value="Asia/Jakarta"></label>` : ""}
        <label class="f"><span>NTP Server (opsional)</span><input type="text" id="psNtp" class="mono" value="${esc((snap.security?.ntpServers || [])[0] || "")}" placeholder="contoh: pool.ntp.org"></label>
      </div>`;
      $("#psRefreshClock", box).onclick = checkClockNow;
      return;
    }
    lastClock = st;
    box.className = "clock-box " + (st.inSync ? "ok" : "warn");
    const ntpInfo = st.ntpServers?.length ? `NTP: ${st.ntpServers.join(", ")}` : "Belum ada NTP server";
    const tzBadge = st.switchTimezone ? ` (${st.switchTimezone})` : "";
    box.innerHTML = `<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap">
      <div>
        <div style="font-weight:600;color:${st.inSync ? "#a8e8c8" : "#fcd34d"}">
          ${st.inSync ? "✅ Jam, Hari &amp; Tanggal Switch Akurat (Sinkron dengan PC)" : "⚠️ Perhatian: Jam / Hari / Tanggal Switch Belum Sinkron!"}
        </div>
        <div style="font-size:12.5px;margin-top:4px;display:flex;flex-wrap:wrap;gap:6px 18px">
          <span>🕒 <b>Jam Switch:</b> <span class="mono">${esc(st.switchWeekday ? st.switchWeekday + ", " : "")}${esc(st.switchTimeStr || st.raw || "?")}${esc(tzBadge)}</span></span>
          <span>💻 <b>Jam PC Ini:</b> <span class="mono">${esc(st.pcWeekday)}, ${esc(st.pcTimeStr)} (${esc(st.pcTimezone)})</span></span>
          <span class="faint">🌐 ${esc(ntpInfo)}</span>
        </div>
        ${st.warning ? `<div style="font-size:12px;color:#fde68a;margin-top:5px">${esc(st.warning)}</div>` : ""}
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button type="button" class="btn small" id="psRefreshClock">🔄 Cek Ulang</button>
        <button type="button" class="btn small ${st.inSync ? "" : "primary"}" id="psSyncNowBtn">🕒 Sinkronkan Jam Sekarang</button>
      </div>
    </div>
    <div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(148,163,184,.16)">
      <label class="check"><input type="checkbox" id="psSyncClock" ${st.inSync ? "" : "checked"}> <span><b>Ikut update jam, tanggal &amp; timezone switch otomatis</b> saat menyimpan jadwal PoE di bawah</span></label>
      <div class="row" id="psClockFields" style="margin-top:8px;margin-bottom:0;${st.inSync ? "display:none" : ""}">
        ${isCX ? `<label class="f"><span>Timezone Switch (AOS-CX)</span><input type="text" id="psTz" class="mono" value="${esc(st.suggestedTz || "Asia/Jakarta")}" placeholder="Asia/Jakarta"></label>` : `<label class="f"><span>Timezone Offset (AOS-S)</span><input type="text" class="mono" value="UTC${st.pcOffsetMin >= 0 ? "+" : ""}${st.pcOffsetMin / 60} (${st.pcOffsetMin} menit)" disabled></label>`}
        <label class="f"><span>NTP Server (opsional, agar jam tetap akurat ke depannya)</span><input type="text" id="psNtp" class="mono" value="${esc((st.ntpServers || [])[0] || "")}" placeholder="contoh: id.pool.ntp.org atau IP Gateway"></label>
      </div>
    </div>`;

    $("#psRefreshClock", box).onclick = checkClockNow;
    $("#psSyncClock", box).onchange = (e) => {
      const cf = $("#psClockFields", box);
      if (cf) cf.style.display = e.target.checked || !st.inSync ? "" : "none";
    };
    $("#psSyncNowBtn", box).onclick = async () => {
      const req = {
        timezone: isCX ? ($("#psTz", box)?.value.trim() || st.suggestedTz || "Asia/Jakarta") : "",
        ntpServer: $("#psNtp", box)?.value.trim() || "",
        save: $("#psSave", m)?.checked !== false,
      };
      try {
        const cmds = await call("PreviewClockSync", sw.id, req);
        closeModal();
        confirmCommands(req, cmds, "ApplyClockSync", "Jam, tanggal, dan timezone switch akan disesuaikan mengikuti waktu lokal komputer ini.");
      } catch (err) {
        $("#pserr", m).innerHTML = `<div class="msg err">${esc(err.message)}</div>`;
      }
    };
  };

  async function checkClockNow() {
    const box = $("#psClockBox", m);
    if (box) box.innerHTML = `<span class="faint">🕒 Menghubungi switch untuk mengecek jam &amp; tanggal aktual (<code>${isCX ? "show clock" : "show time"}</code>)…</span>`;
    try {
      const st = await call("CheckSwitchClock", sw.id);
      renderClockBox(st, "");
    } catch (err) {
      renderClockBox(null, err.message || String(err));
    }
  }
  checkClockNow();

  const updateFormVisibility = () => {
    const mode = $("#psMode", m).value;
    const rec = $("#psRec", m).value;
    $("#psOnWrap", m).style.display = (mode === "window" || mode === "on" || mode === "cycle") ? "" : "none";
    $("#psOffWrap", m).style.display = (mode === "window" || mode === "off") ? "" : "none";
    $("#psOnWrap span", m).textContent = mode === "cycle" ? "🔄 Jam Restart / Power-Cycle PoE" : "⚡ Jam Nyala PoE (ON)";
    $("#psWeeklyWrap", m).style.display = rec === "weekly" ? "" : "none";
    $("#psMonthlyWrap", m).style.display = rec === "monthly" ? "" : "none";
    $("#psOnceWrap", m).style.display = rec === "once" ? "" : "none";

    const onV = $("#psOnTime", m).value;
    const offV = $("#psOffTime", m).value;
    const isOvernight = mode === "window" && onV && offV && offV < onV;
    $("#psOvernightHint", m).style.display = isOvernight ? "" : "none";
  };

  const refreshPortUI = () => {
    $$("#psPortsGrid [data-psport]", m).forEach((b) => b.classList.toggle("sel", pickedPorts.has(b.dataset.psport)));
    $("#psPortCount", m).textContent = String(pickedPorts.size);
    const risky = [...pickedPorts].filter((p) => infra[p]).sort(portLess);
    $("#psInfraWarn", m).innerHTML = risky.length
      ? `<div class="msg warnm">⚠️ Port <b>${esc(risky.map((p) => `${p} (${infra[p]})`).join(", "))}</b> terdeteksi terhubung ke perangkat jaringan/AP. Pastikan memang perangkat tersebut yang ingin dijadwalkan PoE-nya.</div>`
      : "";
  };

  const refreshDaysUI = () => {
    $$("#psDays .day-pill", m).forEach((b) => b.classList.toggle("on", pickedDays.has(+b.dataset.day)));
  };

  const loadScheduleIntoForm = (sc) => {
    if (!sc) return;
    editingId = sc.id;
    $("#psFormTitle", m).textContent = `✏️ Edit Jadwal PoE: ${sc.name || sc.id}`;
    $("#psResetEdit", m).style.display = "";
    $("#psName", m).value = sc.name || sc.id;
    $("#psMode", m).value = sc.actionMode || "window";
    if (sc.onTime) $("#psOnTime", m).value = sc.onTime;
    if (sc.offTime) $("#psOffTime", m).value = sc.offTime;
    $("#psRec", m).value = sc.recurrence || "weekly";
    pickedDays.clear();
    for (const d of (sc.days && sc.days.length ? sc.days : [6])) pickedDays.add(d);
    if (sc.monthDay) $("#psMonthDay", m).value = sc.monthDay;
    if (sc.onceDate) $("#psOnceDate", m).value = sc.onceDate;
    pickedPorts.clear();
    for (const p of sc.ports || []) {
      if (portByName[p] && !isFiberPort(portByName[p])) pickedPorts.add(p);
    }
    refreshDaysUI();
    refreshPortUI();
    updateFormVisibility();
    $("#psName", m).focus();
  };

  $("#psResetEdit", m).onclick = () => {
    editingId = "";
    $("#psFormTitle", m).textContent = "➕ Buat Jadwal PoE Baru";
    $("#psResetEdit", m).style.display = "none";
    $("#psName", m).value = "";
  };

  $("#psMode", m).onchange = updateFormVisibility;
  $("#psRec", m).onchange = updateFormVisibility;
  $("#psOnTime", m).onchange = updateFormVisibility;
  $("#psOffTime", m).onchange = updateFormVisibility;

  $("#psDays", m).onclick = (e) => {
    const b = e.target.closest(".day-pill");
    if (!b) return;
    const d = +b.dataset.day;
    if (pickedDays.has(d)) pickedDays.delete(d);
    else pickedDays.add(d);
    refreshDaysUI();
  };

  m.addEventListener("click", async (e) => {
    const preset = e.target.closest("[data-daypreset]");
    if (preset) {
      const k = preset.dataset.daypreset;
      pickedDays.clear();
      const map = { sat: [6], sun: [0], weekend: [0, 6], weekday: [1, 2, 3, 4, 5], all: [0, 1, 2, 3, 4, 5, 6] };
      for (const d of map[k] || [6]) pickedDays.add(d);
      refreshDaysUI();
      return;
    }
    const pBtn = e.target.closest("[data-psport]");
    if (pBtn && !pBtn.disabled) {
      const pn = pBtn.dataset.psport;
      if (pickedPorts.has(pn)) pickedPorts.delete(pn);
      else pickedPorts.add(pn);
      refreshPortUI();
      return;
    }
    const edBtn = e.target.closest("[data-ps-edit]");
    if (edBtn) {
      const sc = schedules.find((x) => x.id === edBtn.dataset.psEdit);
      loadScheduleIntoForm(sc);
      return;
    }
    const tgBtn = e.target.closest("[data-ps-toggle]");
    if (tgBtn) {
      const disable = tgBtn.dataset.psDis === "1";
      const req = { id: tgBtn.dataset.psToggle, disable, save: $("#psSave", m).checked };
      try {
        const cmds = await call("PreviewDeletePoESchedule", sw.id, req);
        closeModal();
        confirmCommands(req, cmds, "ApplyDeletePoESchedule", disable ? "Jadwal PoE akan dijeda sementara (tetap tersimpan di switch)." : "Jadwal PoE akan diaktifkan kembali.");
      } catch (err) {
        $("#pserr", m).innerHTML = `<div class="msg err">${esc(err.message)}</div>`;
      }
      return;
    }
    const delBtn = e.target.closest("[data-ps-del]");
    if (delBtn) {
      const req = { id: delBtn.dataset.psDel, save: $("#psSave", m).checked };
      try {
        const cmds = await call("PreviewDeletePoESchedule", sw.id, req);
        closeModal();
        confirmCommands(req, cmds, "ApplyDeletePoESchedule", "Jadwal PoE ini akan dihapus dari konfigurasi switch.");
      } catch (err) {
        $("#pserr", m).innerHTML = `<div class="msg err">${esc(err.message)}</div>`;
      }
    }
  });

  $("#psPickCopper", m).onclick = () => { copperPorts.forEach((p) => pickedPorts.add(p)); refreshPortUI(); };
  $("#psPickActivePoe", m).onclick = () => {
    pickedPorts.clear();
    allPorts.filter((p) => p.poeMw > 0 && !isFiberPort(p)).forEach((p) => pickedPorts.add(p.name));
    if (!pickedPorts.size) toast("Tidak ada port dengan beban PoE aktif yang terdeteksi saat ini");
    refreshPortUI();
  };
  $("#psPickEdge", m).onclick = () => {
    pickedPorts.clear();
    copperPorts.filter((p) => !infra[p]).forEach((p) => pickedPorts.add(p));
    refreshPortUI();
  };
  $("#psPickClear", m).onclick = () => { pickedPorts.clear(); refreshPortUI(); };

  updateFormVisibility();
  refreshPortUI();
  if (editId) {
    const target = schedules.find((x) => x.id === editId);
    if (target) loadScheduleIntoForm(target);
  }

  $("#psPreviewBtn", m).onclick = async () => {
    const name = $("#psName", m).value.trim() || "Jadwal PoE";
    const mode = $("#psMode", m).value;
    const rec = $("#psRec", m).value;
    const ports = [...pickedPorts].sort(portLess);
    if (!ports.length) {
      $("#pserr", m).innerHTML = `<div class="msg err">Pilih minimal 1 port PoE terlebih dahulu.</div>`;
      return;
    }
    if (rec === "weekly" && !pickedDays.size) {
      $("#pserr", m).innerHTML = `<div class="msg err">Pilih minimal 1 hari untuk jadwal mingguan.</div>`;
      return;
    }
    const syncClock = !!$("#psSyncClock", m)?.checked;
    const timezone = isCX ? ($("#psTz", m)?.value.trim() || lastClock?.suggestedTz || "Asia/Jakarta") : "";
    const ntpServer = $("#psNtp", m)?.value.trim() || "";
    const save = $("#psSave", m).checked;
    S.saveConfig = save;

    const req = {
      schedule: {
        id: editingId || "",
        name,
        ports,
        actionMode: mode,
        onTime: $("#psOnTime", m).value,
        offTime: $("#psOffTime", m).value,
        recurrence: rec,
        days: [...pickedDays].sort((a, b) => a - b),
        monthDay: parseInt($("#psMonthDay", m).value, 10) || 1,
        onceDate: $("#psOnceDate", m).value,
        enabled: true,
      },
      syncClock,
      timezone,
      ntpServer,
      save,
    };

    try {
      const cmds = await call("PreviewPoESchedule", sw.id, req);
      closeModal();
      const noteParts = [];
      if (syncClock) noteParts.push("🕒 Jam, tanggal &amp; timezone switch akan disinkronkan bersama jadwal ini.");
      else if (lastClock && !lastClock.inSync) noteParts.push("⚠️ Jam switch terdeteksi belum sinkron dengan PC — pastikan jam switch sudah sesuai agar jadwal tidak meleset!");
      noteParts.push("⏰ Jadwal PoE disimpan langsung di dalam switch dan tetap berjalan otomatis meski aplikasi ditutup.");
      confirmCommands(req, cmds, "ApplyPoESchedule", noteParts.join("<br>"));
    } catch (err) {
      $("#pserr", m).innerHTML = `<div class="msg err">${esc(err.message)}</div>`;
    }
  };
}

async function openPortAdminModal(ports) {
  if (!ports || !ports.length) {
    toast("Pilih setidaknya satu port terlebih dahulu");
    return;
  }
  const sw = S.detail;
  if (!sw) return;
  const snap = sw.snapshot || {};
  const isCX = snap.family === "aos-cx";
  const portMap = Object.fromEntries((snap.ports || []).map((p) => [p.name, p]));
  const infra = paInfra(snap);
  const infraHits = ports.filter((p) => infra[p]);
  const firstObj = portMap[ports[0]];
  const initialAction = firstObj && !firstObj.enabled ? "enable" : "disable";

  const m = modal(`<h2>⏻ Port Admin Control - ${ports.length === 1 ? "Port " + esc(ports[0]) : esc(ports.length) + " Ports"}</h2><div class="body">
    <p class="muted" style="margin-top:0">Port(s): <b class="mono" style="color:var(--text)">${esc(ports.join(", "))}</b> pada switch <b style="color:var(--text)">${esc(sw.name || sw.summary?.hostname || sw.host)}</b></p>
    ${infraHits.length ? `<div class="msg warnm" style="margin-bottom:12px">⚠️ Perhatian: port <b>${esc(infraHits.join(", "))}</b> terhubung ke perangkat jaringan (${esc(infraHits.map((p) => `${p} → ${infra[p]}`).join(", "))}). Mematikan uplink bisa memutus akses ke switch lain!</div>` : ""}
    <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px">
      <label class="check" style="padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:rgba(16,185,129,.06)">
        <input type="radio" name="admAct" value="enable" ${initialAction === "enable" ? "checked" : ""}>
        <div><b style="color:var(--up)">✅ Enable Port (Aktifkan Port)</b><div class="faint" style="font-size:12px">Menghidupkan port secara administratif (<code>${isCX ? "no shutdown" : "enable"}</code>)</div></div>
      </label>
      <label class="check" style="padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:rgba(244,63,94,.06)">
        <input type="radio" name="admAct" value="disable" ${initialAction === "disable" ? "checked" : ""}>
        <div><b style="color:var(--crit)">⛔ Disable / Shutdown Port (Matikan Port)</b><div class="faint" style="font-size:12px">Mematikan link port (<code>${isCX ? "shutdown" : "disable"}</code>) — berguna untuk isolasi loop / perangkat bermasalah</div></div>
      </label>
      <label class="check" style="padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:rgba(56,189,248,.06)">
        <input type="radio" name="admAct" value="bounce">
        <div><b style="color:var(--accent)">🔄 Bounce / Restart Link (Matikan lalu Aktifkan Ulang)</b><div class="faint" style="font-size:12px">Reset negosiasi link Ethernet untuk perangkat non-PoE seperti PC, mixer audio, atau Dante</div></div>
      </label>
    </div>
    <label class="check" style="margin-top:8px"><input type="checkbox" id="admSave" ${S.saveConfig !== false ? "checked" : ""}> Save to startup config (write memory)</label>
    <p class="faint" style="font-size:11.5px;margin:4px 0 0">💡 Uncheck <i>write memory</i> untuk eksekusi instan (&lt;0.5 detik).</p>
    <div id="admerr"></div>
  </div>
  <div class="foot">
    <span class="grow"></span>
    <button class="btn" data-close>Cancel</button>
    <button class="btn primary" id="admPreviewBtn">Review changes</button>
  </div>`, true);

  $("#admPreviewBtn", m).onclick = async () => {
    const action = $("input[name=admAct]:checked", m)?.value || "enable";
    const save = $("#admSave", m).checked;
    S.saveConfig = save;
    const req = { ports, action, save };
    const warnNote = infraHits.length && action !== "enable"
      ? `Port uplink/perangkat jaringan terpilih: <b>${esc(infraHits.map((p) => `${p} (${infra[p]})`).join(", "))}</b>. Pastikan Anda tidak memutus jalur manajemen ke switch ini.`
      : "";
    try {
      const cmds = await call("PreviewPortAdmin", sw.id, req);
      closeModal();
      confirmCommands(req, cmds, "ApplyPortAdmin", warnNote);
    } catch (err) {
      $("#admerr", m).innerHTML = `<div class="msg err">${esc(err.message)}</div>`;
    }
  };
}

async function openDanteProfileModal() {
  const sw = S.detail;
  if (!sw || !sw.snapshot) return;
  const snap = sw.snapshot;
  if (snap.family === "instant-on") {
    toast("Instant On diatur melalui portal/web Instant On", true);
    return;
  }
  const isCX = snap.family === "aos-cx";
  const vlans = snap.vlans || [];
  const qos = snap.qos || {};
  const portByName = Object.fromEntries((snap.ports || []).map((p) => [p.name, p]));
  const pickedVlans = new Set(vlans.filter((v) => v.id !== 1 && isDanteVLAN(v)).map((v) => v.id));
  const anyQuerierOn = vlans.some((v) => pickedVlans.has(v.id) && v.igmpQuerier);
  const anySAPOn = vlans.some((v) => pickedVlans.has(v.id) && (v.igmpStaticGroups || []).includes("239.255.255.255"));

  const portsForPicked = () => {
    const s = new Set();
    for (const v of vlans) {
      if (!pickedVlans.has(v.id)) continue;
      for (const p of v.untagged || []) s.add(p);
      for (const p of v.tagged || []) s.add(p);
    }
    return [...s].sort(portLess);
  };

  const hasExplicitEEE = portsForPicked().some((pn) => portByName[pn]?.eeeOn);
  const m = modal(`<h2>🎵 Aruba Dante AV Profile — ${esc(sw.name || snap.facts?.hostname || sw.host)}</h2><div class="body">
    <p class="muted" style="margin-top:0">Terapkan standar resmi QoS &amp; Multicast Audinate Dante (${isCX ? "AOS-CX" : "AOS-S"}) secara transparan. Semua baris CLI akan ditampilkan dulu sebelum dieksekusi.</p>
    <div style="margin-bottom:12px">
      <div style="font-size:12.5px;font-weight:500;margin-bottom:6px">1. Pilih VLAN Audio / Sound / DANTE di switch ini:</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;max-height:110px;overflow:auto;padding:8px;border:1px solid var(--line);border-radius:8px;background:rgba(15,23,42,.5)" id="dpVlans">
        ${vlans.length ? vlans.map((v) => `<label class="check" style="padding:4px 8px;border:1px solid var(--line);border-radius:6px;background:rgba(30,41,59,.45);font-size:12.5px"><input type="checkbox" data-dvlan="${v.id}" ${pickedVlans.has(v.id) ? "checked" : ""}> <span class="mono">${v.id}</span> ${esc(vlanNameLabel(v))}</label>`).join("") : `<span class="faint">Belum ada VLAN terbaca</span>`}
      </div>
      <div class="faint" style="font-size:12px;margin-top:5px" id="dpPortInfo"></div>
    </div>

    <div style="font-size:12.5px;font-weight:500;margin-bottom:6px">2. Pengaturan Profil Dante AV (Standar Resmi Audinate):</div>
    <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px">
      <label class="check"><input type="checkbox" id="dpGlobalTrust" checked> <span><b>DSCP Trust Global</b> — <code>${isCX ? "qos trust dscp" : "qos type-of-service diff-services"}</code> <span class="faint">(direkomendasikan agar semua port Dante &amp; uplink langsung trust DSCP)</span></span></label>
      ${isCX ? `<label class="check" id="dpPortTrustRow" style="display:none"><input type="checkbox" id="dpPortTrust" checked> <span><b>Per-Port DSCP Trust</b> — <code>qos trust dscp</code> hanya pada port VLAN terpilih</span></label>` : ""}
      <label class="check"><input type="checkbox" id="dpDscpMap" checked> <span><b>Prioritas Dante DSCP Map</b> — <code>DSCP 56 (CS7/PTP Clock) → Queue 7</code> &amp; <code>DSCP 46 (EF/Audio) → Queue 6</code></span></label>
      <label class="check"><input type="checkbox" id="dpDscp8" checked> <span><b>Dante Control / Low Priority Map</b> — <code>DSCP 8 (CS1) → Queue 1</code> <span class="faint">(rekomendasi Audinate agar trafik monitoring tidak mengganggu antrean clock/audio)</span></span></label>
      ${isCX ? `<label class="check"><input type="checkbox" id="dpStrict" ${qos.strictTopQueues ? "" : "checked"}> <span><b>Strict Priority Queue</b> — buat &amp; terapkan <code>qos schedule-profile dante_strict</code> (Queue 0–7 strict priority)${qos.strictTopQueues ? ` <span class="sev okchip" style="font-size:11px">sudah aktif: ${esc(qos.scheduleProfile)}</span>` : ""}</span></label>` : ""}
      <label class="check"><input type="checkbox" id="dpIgmp" checked> <span><b>IGMP Snooping</b> pada VLAN Audio terpilih <span class="faint">(cegah multicast audio &amp; PTP clock membanjiri port yang tidak butuh)</span></span></label>
      <label class="check"><input type="checkbox" id="dpQuerier" ${anyQuerierOn ? "checked" : ""}> <span><b>IGMP Querier (Mode Core Switch)</b> pada VLAN terpilih <span class="faint">— ⚠️ centang HANYA di 1 Core Switch per VLAN! (Jika tidak dicentang pada AOS-S, otomatis mengirim <code>no ip igmp querier</code>)</span></span></label>
      <div id="dpCoreOpts" style="margin-left:24px;padding:8px 10px;border-left:2px solid #38bdf8;background:rgba(14,165,233,.07);border-radius:0 6px 6px 0;display:${anyQuerierOn ? "flex" : "none"};flex-direction:column;gap:6px">
        <label class="check"><input type="checkbox" id="dpQInterval" checked> <span>Set <code>ip igmp querier interval 30</code> <span class="faint">(menjaga tabel PTP 224.0.1.129 &amp; multicast audio tetap segar)</span></span></label>
        <label class="check"><input type="checkbox" id="dpSAP" ${anySAPOn ? "checked" : ""}> <span><b>📢 Aktifkan AES67 / SAP Discovery</b> (<code>ip igmp static-group 239.255.255.255</code>) <span class="faint">(standar Audinate UDP 9875 agar pengumuman stream AES67 selalu tertarik ke Core)</span></span></label>
      </div>
      <label class="check"><input type="checkbox" id="dpNoEEE" ${(!isCX || hasExplicitEEE) ? "checked" : ""}> <span><b>Disable Energy-Efficient Ethernet (EEE)</b> (<code>no energy-efficient-ethernet</code>) pada port VLAN terpilih <span class="faint">— dapat me-reset link ~1-2 detik pada port yg berubah${isCX ? " (AOS-CX default EEE sudah off)" : ""}</span></span></label>
      <label class="check"><input type="checkbox" id="dpJumbo"> <span><b>Enable Jumbo Frames / MTU</b> (<code>${isCX ? "mtu 9198" : "jumbo"}</code>) <span class="faint">— opsional: aktifkan jika jaringan juga dipakai untuk Video-over-IP / NAS</span></span></label>
    </div>

    <label class="check"><input type="checkbox" id="dpSave" ${S.saveConfig !== false ? "checked" : ""}> Save to startup config (write memory)</label>
    <div id="dperr"></div>
  </div>
  <div class="foot">
    <button class="btn" id="dpToFleet" title="Terapkan profil Dante sekaligus ke banyak switch di jaringan">🌐 Buka Multi-Switch Dante Fleet…</button>
    <span class="grow"></span>
    <button class="btn" data-close>Cancel</button>
    <button class="btn primary" id="dpPreviewBtn">Review CLI changes</button>
  </div>`, true);

  $("#dpToFleet", m).onclick = () => {
    const firstVid = [...pickedVlans][0] || 0;
    closeModal();
    openFleetDanteModal(firstVid);
  };
  $("#dpQuerier", m).onchange = (e) => {
    $("#dpCoreOpts", m).style.display = e.target.checked ? "flex" : "none";
  };

  const refreshInfo = () => {
    const ps = portsForPicked();
    const needEEE = ps.filter((pn) => !portByName[pn]?.eeeOff);
    $("#dpPortInfo", m).innerHTML = ps.length
      ? `Port terkait (${ps.length}): <span class="mono">${esc(compress(ps))}</span>${needEEE.length < ps.length ? ` · ${ps.length - needEEE.length} port sudah No-EEE` : ""}`
      : `Tidak ada port anggota pada VLAN terpilih (pengaturan global tetap bisa diterapkan).`;
    if (isCX && $("#dpPortTrustRow", m)) {
      $("#dpPortTrustRow", m).style.display = $("#dpGlobalTrust", m).checked ? "none" : "";
    }
  };
  $("#dpVlans", m).addEventListener("change", (e) => {
    const cb = e.target.closest("[data-dvlan]");
    if (!cb) return;
    const id = +cb.dataset.dvlan;
    cb.checked ? pickedVlans.add(id) : pickedVlans.delete(id);
    refreshInfo();
  });
  $("#dpGlobalTrust", m).onchange = refreshInfo;
  refreshInfo();

  $("#dpPreviewBtn", m).onclick = async () => {
    const vlanIds = [...pickedVlans].sort((a, b) => a - b);
    const allPorts = portsForPicked();
    const globalTrust = $("#dpGlobalTrust", m).checked;
    const portTrust = isCX ? (!globalTrust && $("#dpPortTrust", m).checked) : false;
    const disableEee = $("#dpNoEEE", m).checked;
    const jumboMtu = $("#dpJumbo", m).checked;
    const igmpOn = $("#dpIgmp", m).checked && vlanIds.length > 0;
    const querierOn = $("#dpQuerier", m).checked && vlanIds.length > 0;
    const targetPorts = (disableEee && !portTrust && !jumboMtu)
      ? allPorts.filter((pn) => !portByName[pn]?.eeeOff)
      : allPorts;
    const req = {
      vlanIds,
      ports: targetPorts,
      globalTrust,
      portTrust,
      dscpMap: $("#dpDscpMap", m).checked,
      dscp8Low: $("#dpDscp8", m).checked,
      strictSchedule: isCX ? $("#dpStrict", m).checked : false,
      igmpSnooping: igmpOn,
      igmpQuerier: querierOn,
      disableQuerier: !querierOn && vlanIds.length > 0 && (!isCX || anyQuerierOn),
      querierInterval: querierOn && $("#dpQInterval", m).checked ? 30 : 0,
      aes67Sap: querierOn && $("#dpSAP", m).checked,
      disableEee: disableEee && targetPorts.length > 0,
      jumboMtu,
      save: $("#dpSave", m).checked,
    };
    S.saveConfig = req.save;
    try {
      const cmds = await call("PreviewDanteProfile", sw.id, req);
      closeModal();
      const note = req.disableEee
        ? `Perintah <code>no energy-efficient-ethernet</code> pada ${targetPorts.length} port dapat menyebabkan link reset singkat (1–2 detik).`
        : "";
      confirmCommands(req, cmds, "ApplyDanteProfile", note);
    } catch (err) {
      $("#dperr", m).innerHTML = `<div class="msg err">${esc(err.message)}</div>`;
    }
  };
}

function renderCableDiagResult(res) {
  if (!res) return "";
  const cls = res.health === "ok" ? "okm" : res.health === "open" ? "warnm" : res.health === "fault" ? "err" : "warnm";
  const icon = res.health === "ok" ? "✅" : res.health === "open" ? "🔌" : res.health === "fault" ? "❌" : "ℹ️";
  const pairs = res.pairs || [];
  const hasImp = pairs.some((p) => p.impedance);
  const hasMdi = pairs.some((p) => p.mdiMode);
  const statusPill = (p) => {
    const sl = (p.status || "").toLowerCase();
    if (p.ok) return `<span class="sev okchip">${esc(p.status)}</span>`;
    if (sl.includes("open")) return `<span class="sev warning">${esc(p.status)}</span>`;
    return `<span class="sev critical">${esc(p.status)}</span>`;
  };
  const table = pairs.length ? `<table style="margin-top:10px"><thead><tr><th>Pinout Pair</th><th>Status</th><th>Distance / Length</th>${hasImp ? "<th>Impedance (Ω)</th>" : ""}${hasMdi ? "<th>MDI</th>" : ""}</tr></thead><tbody>
    ${pairs.map((p) => `<tr><td class="mono"><b>${esc(p.pair)}</b></td><td>${statusPill(p)}</td><td class="mono">${esc(p.distance || "—")}</td>${hasImp ? `<td class="mono">${esc(p.impedance || "—")}</td>` : ""}${hasMdi ? `<td class="mono">${esc(p.mdiMode || "—")}</td>` : ""}</tr>`).join("")}
  </tbody></table>` : "";
  const raw = res.raw ? `<details style="margin-top:12px"><summary class="faint" style="cursor:pointer;font-size:12.5px">Raw CLI output</summary><pre class="code mono" style="margin-top:6px;max-height:200px">${esc(res.raw)}</pre></details>` : "";
  return `<div class="msg ${cls}" style="margin-top:10px">${icon} <b>${esc(res.summary || "Cable test finished.")}</b></div>${table}${raw}`;
}

async function openCableDiagModal(port) {
  const sw = S.detail;
  if (!sw || !sw.snapshot || !port) return;
  const snap = sw.snapshot;
  if (snap.family === "instant-on") {
    toast("Cable diagnostics tidak didukung lewat SSH pada Instant On", true);
    return;
  }
  const isCX = snap.family === "aos-cx";
  const pObj = (snap.ports || []).find((p) => p.name === port);
  const infra = paInfra(snap)[port];
  const previewCmd = isCX ? `diag cable-diagnostic test ${port}\ndiag cable-diagnostic show ${port}` : `test cable-diagnostics ${port}\nshow cable-diagnostics`;

  const m = modal(`<h2>🔬 Cable Diagnostics (TDR) — Port ${esc(port)}</h2><div class="body">
    <p class="muted" style="margin-top:0">Switch: <b style="color:var(--text)">${esc(sw.name || snap.facts?.hostname || sw.host)}</b> · Port: <b class="mono" style="color:var(--text)">${esc(port)}</b>${pObj?.description ? ` (${esc(pObj.description)})` : ""}${pObj?.speed ? ` · ${esc(pObj.speed)}` : ""}</p>
    ${infra ? `<div class="msg err" style="margin-bottom:10px">⚠️ <b>Peringatan Uplink:</b> Port ini terhubung ke <b>${esc(infra)}</b>! Menjalankan TDR akan memutus link selama beberapa detik dan bisa memutus koneksi ke switch/AP di belakangnya.</div>` : ""}
    <div class="msg warnm" style="margin-bottom:10px">Test TDR mengukur 4 pair kabel tembaga RJ45 (<i>OK / Open / Short / jarak putus dalam meter</i>). Link pada port ini akan terputus singkat sekitar <b>3–8 detik</b> saat pengujian berjalan.</div>
    <div class="faint" style="font-size:12px;margin-bottom:4px">Perintah CLI yang akan dijalankan (on-demand, 0% beban saat idle):</div>
    <pre class="code mono" style="margin:0 0 10px">${esc(previewCmd)}</pre>
    <div id="tdrres"></div>
  </div>
  <div class="foot">
    <span class="grow"></span>
    <button class="btn" data-close>Close</button>
    <button class="btn primary" id="tdrrun">🔬 Run Cable Test</button>
  </div>`, true);

  const runBtn = $("#tdrrun", m);
  runBtn.onclick = async () => {
    runBtn.disabled = true;
    runBtn.textContent = "Testing cable…";
    $("#tdrres", m).innerHTML = `<div class="faint" style="padding:10px 0">Menjalankan pengujian TDR pada port <b class="mono">${esc(port)}</b> (tunggu ±3–8 detik)…</div>`;
    try {
      const res = await call("RunCableDiag", sw.id, port);
      $("#tdrres", m).innerHTML = renderCableDiagResult(res);
      runBtn.textContent = "🔬 Test again";
    } catch (err) {
      $("#tdrres", m).innerHTML = `<div class="msg err">${esc(err.message)}</div>`;
      runBtn.textContent = "🔬 Retry Test";
    } finally {
      runBtn.disabled = false;
    }
  };
}

// ---------- port access (802.1X / MAC authentication) ----------
function paPorts(snap) {
  const names = (snap.ports || []).map((p) => p.name);
  for (const a of snap.portAccess?.ports || []) if (!names.includes(a.port)) names.push(a.port);
  return names;
}
// ports that lead to other network gear: a login there can cut the link
function paInfra(snap) {
  const m = {};
  for (const n of snap.neighbors || []) if (/bridge|router|wlan|access.?point/i.test(n.capabilities || "")) m[n.localPort] = n.sysName || n.chassisId || "a neighbor";
  return m;
}
const reauthText = (s) => (!s ? "Off" : s % 3600 === 0 ? `${s / 3600} h` : s % 60 === 0 ? `${s / 60} min` : `${s} s`);
// AOS-CX role slots on a port: [config name, label, short tag]
const ROLE_SLOTS = [["auth-role", "After login", "Auth"], ["reject-role", "Login rejected", "Reject"], ["critical-role", "RADIUS unreachable", "Critical"], ["preauth-role", "Before login", "Pre-auth"]];
const roleTags = (a) => ROLE_SLOTS.filter(([k]) => a.roles?.[k]).map(([k, l, s]) => `<span class="rtag" title="${l}"><i>${s}</i>${esc(a.roles[k])}</span>`).join("");
const paClass = (a) => (a?.dot1x && a?.macAuth ? "ab" : a?.dot1x ? "a1" : a?.macAuth ? "am" : "");
const paBadge = (a) => (a?.dot1x && a?.macAuth ? "1X+M" : a?.dot1x ? "1X" : a?.macAuth ? "MAC" : "");

function tabAccess(d, snap) {
  const pa = snap.portAccess;
  if (!pa) return `<section class="panel"><div class="empty"><h3>Port access isn't available here</h3><p>802.1X and MAC authentication are managed on AOS-S and AOS-CX switches over SSH.${snap.family === "aos-s" || snap.family === "aos-cx" ? " Collect this switch again to read its setup." : ""}</p></div></section>`;
  const cx = snap.family === "aos-cx";
  const all = paPorts(snap);
  if (S.paFor !== d.id) { S.paFor = d.id; S.paSel = new Set(); S.paq = ""; }
  for (const p of S.paSel) if (!all.includes(p)) S.paSel.delete(p);
  const by = Object.fromEntries((pa.ports || []).map((a) => [a.port, a]));
  const info = Object.fromEntries((snap.ports || []).map((p) => [p.name, p]));
  const infra = paInfra(snap);
  const servers = pa.servers || [];
  const n1x = pa.ports.filter((a) => a.dot1x).length, nmac = pa.ports.filter((a) => a.macAuth).length;
  const open = all.length - pa.ports.length;
  const glob = (on, kind) => `${on ? `<span class="sev okchip">On for the switch</span>` : `<span class="sev warning">Off for the switch</span>`}
    <button class="btn small" onclick="paGlobal('${kind}', ${!on})">${on ? "Turn off" : "Turn on"}</button>`;
  const stat = (v, l, sub, cls = "") => `<div class="pastat"><div class="v ${cls}">${v}</div><div class="l">${l}</div><div class="s">${sub}</div></div>`;
  const onPort = {};
  for (const c of pa.clients || []) onPort[c.port] = (onPort[c.port] || 0) + 1;
  const tile = (p) => {
    const a = by[p], up = info[p]?.up;
    const tip = `Port ${p}${a ? `: ${[a.dot1x && "802.1X", a.macAuth && "MAC authentication"].filter(Boolean).join(" + ")}` : ": no login asked"}${onPort[p] ? `, ${plural(onPort[p], "client")}` : ""}${infra[p] ? `, connects to ${infra[p]}` : ""}${info[p] && !up ? ", link down" : ""}${info[p]?.description ? " (" + info[p].description + ")" : ""}`;
    return `<button type="button" class="pp pa ${paClass(a)}${S.paSel.has(p) ? " sel" : ""}${infra[p] ? " infra" : ""}${info[p] && !up ? " down" : ""}" data-p="${esc(p)}" title="${esc(tip)}">${esc(p)}<sup>${paBadge(a) || "&nbsp;"}</sup></button>`;
  };
  const onoff = (v) => (v ? `<span class="sev okchip">On</span>` : `<span class="faint">–</span>`);
  return `<div class="pastats">
      ${stat(servers.length, plural(servers.length, "RADIUS server").replace(/^\d+ /, ""), servers.length ? `<span class="faint">${esc(servers.map((s) => s.host).join(", "))}</span>` : `<span class="warnc">Nobody can log in without one</span>`, servers.length ? "" : "warnc")}
      ${stat(n1x, "Ports with 802.1X", glob(pa.dot1xOn, "dot1x"))}
      ${stat(nmac, "Ports with MAC authentication", cx ? glob(pa.macAuthOn, "mac") : `<span class="faint">Turned on per port</span>`)}
      ${stat(open, "Open ports", `<span class="faint">No login asked</span>`)}
    </div>
    <section class="panel" style="margin-bottom:16px"><h2>RADIUS servers<span class="grow"></span><button class="btn small primary" onclick="openRadiusEditor()">${ICON.plus}Add server</button></h2>
    ${servers.length ? `<table><thead><tr><th>Server</th>${cx ? "<th>VRF</th>" : ""}<th>Shared secret</th><th></th></tr></thead><tbody>
      ${servers.map((s) => `<tr><td class="mono">${esc(s.host)}</td>${cx ? `<td class="mono">${esc(s.vrf || "default")}</td>` : ""}<td>${s.hasKey ? `<span class="ok">Set</span>` : `<span class="warnc">Not set</span>`}</td>
        <td style="text-align:right"><button class="btn small danger" data-pa="removeRadius" data-arg="${esc(s.host)}">Remove</button></td></tr>`).join("")}</tbody></table>`
    : `<div class="empty" style="padding:22px"><h3>No RADIUS server</h3><p>802.1X and MAC authentication check every login with a RADIUS server, such as ClearPass or Microsoft NPS. Add one before turning them on.</p></div>`}</section>
    ${cx ? rolesPanel(snap, pa) : ""}
    <section class="panel"><h2>Ports<span class="grow"></span>
      <span class="chips" style="font-weight:400"><button class="chip" onclick="paSelect('all')">All</button><button class="chip" onclick="paSelect('open')">Open edge ports</button><button class="chip" onclick="paSelect('auth')">With login</button><button class="chip" onclick="paSelect('none')">None</button></span>
      <button class="btn small primary" id="paedit" onclick="openPortAccessEditor()" ${S.paSel.size ? "" : "disabled"}>${S.paSel.size ? `Edit ${plural(S.paSel.size, "port")}` : "Select ports to edit"}</button></h2>
      <div class="body">
        <div class="legend" style="margin-top:0"><span><i style="background:rgba(76,195,138,.55)"></i>802.1X</span><span><i style="background:rgba(110,168,254,.55)"></i>MAC authentication</span><span><i style="background:linear-gradient(135deg,rgba(76,195,138,.7) 50%,rgba(110,168,254,.7) 50%)"></i>Both</span><span><i style="background:var(--warn);border-radius:50%;width:7px;height:7px"></i>Links to a switch or AP</span><span class="faint">Click ports to select, Shift-click for a range</span></div>
        <div class="portpick" id="pagrid" onclick="paClick(event)">${all.map(tile).join("")}</div>
      </div>
      ${pa.ports.length ? `<table><thead><tr><th>Port</th><th>802.1X</th><th>MAC auth</th><th class="num">Client limit</th><th>Re-authentication</th>${cx ? "<th>Roles</th>" : "<th>Unauth VLAN</th>"}<th>Link</th><th>Description</th></tr></thead><tbody>
        ${pa.ports.map((a) => `<tr class="click" data-pa="paEditOne" data-arg="${esc(a.port)}"><td class="mono">${esc(a.port)}</td><td>${onoff(a.dot1x)}</td><td>${onoff(a.macAuth)}</td>
          <td class="num">${a.clientLimit || `<span class="faint">default</span>`}</td><td>${a.reauthPeriod ? "Every " + reauthText(a.reauthPeriod) : `<span class="faint">Off</span>`}</td>
          ${cx ? `<td>${roleTags(a) || `<span class="faint">–</span>`}</td>` : `<td class="mono">${a.unauthVlan || `<span class="faint">–</span>`}</td>`}
          <td class="${info[a.port]?.up ? "ok" : "faint"}">${info[a.port] ? (info[a.port].up ? "Up" : "Down") : ""}</td><td>${esc(info[a.port]?.description || "")}</td></tr>`).join("")}</tbody></table>`
      : `<div class="empty" style="padding:18px;border-top:1px solid var(--line-soft)">No port asks for a login yet. Select ports above and turn on 802.1X or MAC authentication.</div>`}
    </section>
    ${cx ? clientsPanel(snap, pa) : ""}`;
}

// ---------- connected clients (AOS-CX show port-access clients) ----------
const METHOD = { dot1x: "802.1X", "mac-auth": "MAC auth", "device-profile": "Device profile", "port-security": "Port security" };
function clientStatus(s) {
  const t = (s || "").toLowerCase();
  const cls = /success|authenticated|authorized|applied/.test(t) && !/unauth|not /.test(t) ? "okchip" : /progress|pending|held|connecting/.test(t) ? "info" : t ? "critical" : "";
  return t ? `<span class="sev ${cls}">${esc(s)}</span>` : `<span class="faint">–</span>`;
}
function clientVLAN(c, snap) {
  if (!c.vlan && !c.tagged) return `<span class="faint">–</span>`;
  const name = (snap.vlans || []).find((v) => String(v.id) === c.vlan)?.name || "";
  return `${c.vlan ? `<span class="mono">${esc(c.vlan)}</span>${name ? ` <span class="faint">${esc(name)}</span>` : ""}` : ""}${c.tagged ? `<span class="vlk">Tagged</span><span class="mono">${esc(c.tagged)}</span>` : ""}`;
}
function clientsPanel(snap, pa) {
  const cs = pa.clients || [];
  const t = cs.length > 5 ? (S.paq || "").trim().toLowerCase() : ""; // the filter box only shows above 5
  const head = `<h2>Connected clients&nbsp;<span class="faint" style="font-weight:400">${cs.length}</span><span class="grow"></span>
    <span class="faint" style="font-size:12.5px;font-weight:400">Read ${ago(pa.clientsAt)}</span>
    ${cs.length > 5 ? `<span class="searchbox" style="font-weight:400">${ICON.search}<input type="search" id="paq" placeholder="Filter clients" value="${esc(S.paq || "")}" oninput="paFilter(this.value)" style="width:200px"></span>` : ""}
    <button class="btn small" id="pacref" onclick="refreshPortClients()">${ICON.refresh}Refresh</button></h2>`;
  if (!pa.clientsRead) return `<section class="panel" style="margin-top:16px">${head}<div class="empty" style="padding:22px"><h3>Clients weren't read</h3><p>The switch didn't answer <span class="mono">show port-access clients</span> at the last collection. Click Refresh to try again.</p></div></section>`;
  if (!cs.length) return `<section class="panel" style="margin-top:16px">${head}<div class="empty" style="padding:22px"><h3>No clients</h3><p>Nobody is logged in on a port with 802.1X or MAC authentication right now.</p></div></section>`;
  const rows = [...cs].sort((a, b) => a.port.localeCompare(b.port, undefined, { numeric: true }) || a.mac.localeCompare(b.mac))
    .map((c) => [c, [c.port, c.mac, c.user, c.ip, METHOD[c.method] || c.method, c.status, c.role, c.vlan].join(" ").toLowerCase()]);
  const hit = (q) => !t || q.includes(t);
  return `<section class="panel" style="margin-top:16px">${head}
    <table id="pactab"><thead><tr><th>Port</th><th>Device</th><th>IP address</th><th>Login</th><th>Status</th><th>Role</th><th>VLAN</th><th>Connected</th></tr></thead><tbody>
    ${rows.map(([c, q]) => `<tr data-q="${esc(q)}"${hit(q) ? "" : ` style="display:none"`}>
      <td class="mono">${esc(c.port)}</td>
      <td><span class="mono">${copyable(c.mac)}</span>${c.user && c.user !== c.mac ? `<div class="faint" style="font-size:12.5px">${esc(c.user)}</div>` : ""}</td>
      <td class="mono">${esc(c.ip || "")}</td>
      <td>${esc(METHOD[c.method] || c.method || "")}</td>
      <td>${clientStatus(c.status)}</td>
      <td>${c.role ? `<span class="mono">${esc(c.role)}</span>${c.roleStatus && !/applied/i.test(c.roleStatus) ? ` <span class="sev warning" title="Role status">${esc(c.roleStatus)}</span>` : ""}` : `<span class="faint">–</span>`}</td>
      <td>${clientVLAN(c, snap)}</td>
      <td class="faint">${esc(c.session || "")}</td></tr>`).join("")}</tbody></table>
    <div class="empty" id="pacnone" style="padding:14px;${rows.some(([, q]) => hit(q)) ? "display:none" : ""}">No client matches the filter.</div></section>`;
}
// filters rows in place, so typing doesn't re-render the page and lose focus
function paFilter(q) {
  S.paq = q;
  const t = q.trim().toLowerCase();
  let shown = 0;
  for (const r of $$("#pactab tbody tr")) {
    const on = !t || r.dataset.q.includes(t);
    r.style.display = on ? "" : "none";
    shown += on;
  }
  const none = $("#pacnone");
  if (none) none.style.display = shown ? "none" : "";
}
async function refreshPortClients() {
  const b = $("#pacref");
  if (b) { b.disabled = true; b.lastChild.textContent = "Reading…"; }
  try {
    await call("RefreshPortClients", S.detail.id);
    await loadDetail(S.detail.id, true);
  } catch (e) {
    toast(e.message, true);
    if (b) { b.disabled = false; b.lastChild.textContent = "Refresh"; }
  }
}

// A role's VLANs as the switch knows them. The access or native VLAN may be
// given by number, by name, or both; a trunk role adds tagged VLANs.
function roleVLAN(r, snap) {
  const id = r.vlan || (snap.vlans || []).find((v) => v.name === r.vlanName)?.id || 0;
  const name = r.vlanName || (snap.vlans || []).find((v) => v.id === id)?.name || "";
  const mode = r.vlanMode === "trunk" || r.vlanMode === "native" ? "trunk" : "access";
  // the untagged VLAN is in the allowed list too; it's shown once, as untagged
  const tagged = (r.tagged || []).filter((t) => t !== id);
  return { id, name, mode, tagged, set: !!(r.vlan || r.vlanName || tagged.length) };
}
const roleVLANText = (r, snap) => {
  const v = roleVLAN(r, snap), u = [v.id, v.name].filter(Boolean).join(" ");
  if (!v.set) return "";
  if (v.mode === "access") return "VLAN " + u;
  return [u && "untagged " + u, v.tagged.length && "tagged " + compress(v.tagged.map(String))].filter(Boolean).join(", ");
};
function roleVLANCell(r, snap) {
  const v = roleVLAN(r, snap);
  if (!v.set) return `<span class="faint">–</span>`;
  const u = v.id || v.name ? `<span class="mono">${v.id || ""}</span> <span class="faint">${esc(v.name)}</span>` : "";
  if (v.mode === "access") return `<span class="tag" title="vlan access">Single VLAN</span> ${u}`;
  return `<span class="tag" title="vlan trunk native / vlan trunk allowed">Trunk</span>
    ${u ? `<span class="vlk">Untagged</span>${u}` : ""}${v.tagged.length ? `<span class="vlk">Tagged</span><span class="mono">${esc(compress(v.tagged.map(String)))}</span>` : ""}`;
}

function rolesPanel(snap, pa) {
  const roles = pa.roles || [];
  const used = (name) => (pa.ports || []).filter((a) => Object.values(a.roles || {}).includes(name)).map((a) => a.port);
  return `<section class="panel" style="margin-bottom:16px"><h2>Roles<span class="grow"></span><button class="btn small primary" onclick="openRoleEditor()">${ICON.plus}New role</button></h2>
    ${roles.length ? `<table><thead><tr><th>Role</th><th>VLAN</th><th>Description</th><th>Used on</th><th></th></tr></thead><tbody>
      ${roles.map((r) => {
        const u = used(r.name);
        return `<tr><td class="mono">${esc(r.name)}</td><td>${roleVLANCell(r, snap)}</td>
          <td>${esc(r.description || "")}</td><td class="mono">${u.length ? esc(compress(u)) : `<span class="faint" style="font-family:var(--sans)">Not used</span>`}</td>
          <td style="text-align:right;white-space:nowrap"><button class="btn small" data-pa="openRoleEditor" data-arg="${esc(r.name)}">Edit</button>
          <button class="btn small danger" data-pa="deleteRole" data-arg="${esc(r.name)}" ${u.length ? `disabled title="Used on ports ${esc(compress(u))}"` : ""}>Delete</button></td></tr>`;
      }).join("")}</tbody></table>`
    : `<div class="empty" style="padding:22px"><h3>No roles yet</h3><p>A role decides which VLAN a client lands in: after it logs in, when its login is rejected, while the RADIUS server can't be reached, or before it logs in. AOS-CX has none by default. Create one, then assign it to ports.</p></div>`}</section>`;
}

function openRoleEditor(name) {
  const snap = S.detail.snapshot, existing = name ? (snap.portAccess.roles || []).find((r) => r.name === name) : null;
  const was = existing ? roleVLAN(existing, snap) : { id: 0, mode: "access", tagged: [] };
  const vlans = snap.vlans || [];
  const opts = (sel) => `<option value="0">None</option>${vlans.map((v) => `<option value="${v.id}" ${sel === v.id ? "selected" : ""}>${v.id}${v.name ? " · " + esc(v.name) : ""}</option>`).join("")}`;
  const tagged = new Set(was.tagged);
  const m = modal(`<h2>${existing ? `Edit role ${esc(name)}` : "New role"}</h2><div class="body">
    <div class="row"><label class="f"><span>Name</span><input type="text" id="rlname" maxlength="64" value="${esc(name || "")}" ${existing ? "disabled" : ""} placeholder="RoleLan" spellcheck="false"></label>
      <label class="f"><span>Description</span><input type="text" id="rldesc" maxlength="64" value="${esc(existing?.description || "")}" placeholder="Optional"></label></div>
    <div class="pafield" style="grid-template-columns:150px auto 1fr;border-top:1px solid var(--line-soft)"><b>VLANs</b>
      <div class="seg" id="rlmode"><button type="button" data-v="access" class="${was.mode === "access" ? "on" : ""}">Single VLAN</button><button type="button" data-v="trunk" class="${was.mode === "trunk" ? "on" : ""}">Trunk</button></div>
      <span class="now" id="rlhint"></span></div>
    <div id="rlacc" style="margin-top:14px"><label class="f" style="max-width:320px"><span>VLAN (untagged)</span><select id="rlvlan">${opts(was.mode === "access" ? was.id : 0)}</select></label></div>
    <div id="rltrk" style="margin-top:14px">
      <label class="f" style="max-width:320px"><span>Untagged VLAN (native)</span><select id="rlnative">${opts(was.mode === "trunk" ? was.id : 0)}</select></label>
      <div class="muted" style="font-size:13px;margin-bottom:6px">Tagged VLANs <span class="faint">· click to add or remove. The untagged VLAN (green, marked U) is always allowed on the trunk too.</span></div>
      <div class="portpick" id="rltag">${vlans.map((v) => `<button type="button" class="pp vl${tagged.has(v.id) ? " T" : ""}" data-v="${v.id}" title="${esc(v.name || "")}">${v.id}${v.name ? `<small>${esc(v.name)}</small>` : ""}</button>`).join("")}</div>
      ${was.tagged.filter((id) => !vlans.some((v) => v.id === id)).length ? `<div class="faint" style="font-size:12.5px;margin-top:6px">Also tagged, but not on this switch: ${esc(compress(was.tagged.filter((id) => !vlans.some((v) => v.id === id)).map(String)))}</div>` : ""}
    </div>
    <div style="height:12px"></div><label class="check"><input type="checkbox" id="rlsave" ${S.saveMem === false ? "" : "checked"} data-savemem> Save to startup config (write memory)</label>
    <div id="rlerr"></div></div>
    <div class="foot"><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="rlprev">Review changes</button></div>`, true);
  const mode = () => $("#rlmode .on", m).dataset.v;
  const show = () => {
    $("#rlacc", m).style.display = mode() === "access" ? "" : "none";
    $("#rltrk", m).style.display = mode() === "trunk" ? "" : "none";
    $("#rlhint", m).textContent = mode() === "access"
      ? "The port gets one VLAN, untagged (vlan access). For a PC or printer."
      : "The port gets an untagged VLAN plus tagged VLANs (vlan trunk native / allowed). For a phone with a PC behind it, or an AP.";
  };
  // the untagged VLAN is always allowed on the trunk, so its tile shows as tagged and stays on
  const paintNative = () => {
    const native = +$("#rlnative", m).value;
    $$("#rltag .pp", m).forEach((b) => {
      const id = +b.dataset.v;
      b.classList.toggle("N", id === native);
      b.classList.toggle("T", id === native || tagged.has(id));
      b.title = id === native ? "Untagged VLAN: always allowed on the trunk" : b.dataset.name;
    });
  };
  $$("#rltag .pp", m).forEach((b) => { b.dataset.name = b.title; });
  paintNative();
  $("#rlnative", m).addEventListener("change", paintNative);
  show();
  $("#rlmode", m).addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    $$("#rlmode button", m).forEach((x) => x.classList.toggle("on", x === b));
    show();
  });
  $("#rltag", m).addEventListener("click", (e) => {
    const b = e.target.closest(".pp");
    if (!b || b.classList.contains("N")) return;
    const id = +b.dataset.v;
    tagged.has(id) ? tagged.delete(id) : tagged.add(id);
    b.classList.toggle("T", tagged.has(id));
  });
  $("#rlprev", m).onclick = async () => {
    const md = mode(), vlan = +$(md === "access" ? "#rlvlan" : "#rlnative", m).value;
    // unchanged: send the VLAN back as the switch has it, so a VLAN given by name stays that way
    const same = existing && vlan === was.id && md === was.mode;
    const ch = { setRole: { name: $("#rlname", m).value.trim(), description: $("#rldesc", m).value.trim(), vlanMode: md,
      vlan: same ? existing.vlan || 0 : vlan, vlanName: same ? existing.vlanName || "" : "",
      // the untagged VLAN goes in the allowed list as well, or the switch drops its traffic
      tagged: md === "trunk" ? [...new Set([...tagged, ...(vlan ? [vlan] : [])])].sort((a, b) => a - b) : [] }, save: $("#rlsave", m).checked };
    if (!existing && (snap.portAccess.roles || []).some((r) => r.name === ch.setRole.name)) {
      $("#rlerr", m).innerHTML = `<div class="msg err">Role ${esc(ch.setRole.name)} already exists. Edit it from the list instead.</div>`;
      return;
    }
    try {
      const cmds = await call("PreviewPortAccess", S.detail.id, ch);
      closeModal();
      confirmCommands(ch, cmds, "ApplyPortAccess");
    } catch (e) {
      $("#rlerr", m).innerHTML = `<div class="msg err">${esc(e.message)}</div>`;
    }
  };
}

function deleteRole(name) {
  const ch = { deleteRole: name, save: true };
  call("PreviewPortAccess", S.detail.id, ch).then((cmds) => confirmCommands(ch, cmds, "ApplyPortAccess")).catch((e) => toast(e.message, true));
}

function paClick(e) {
  const b = e.target.closest(".pp");
  if (!b) return;
  const p = b.dataset.p, all = paPorts(S.detail.snapshot);
  if (e.shiftKey && S.paLast && all.includes(S.paLast)) {
    const [i, j] = [all.indexOf(S.paLast), all.indexOf(p)].sort((x, y) => x - y);
    const add = !S.paSel.has(p);
    for (const q of all.slice(i, j + 1)) add ? S.paSel.add(q) : S.paSel.delete(q);
  } else {
    S.paSel.has(p) ? S.paSel.delete(p) : S.paSel.add(p);
  }
  S.paLast = p;
  $$("#pagrid .pp").forEach((x) => x.classList.toggle("sel", S.paSel.has(x.dataset.p)));
  const ed = $("#paedit");
  ed.disabled = !S.paSel.size;
  ed.textContent = S.paSel.size ? `Edit ${plural(S.paSel.size, "port")}` : "Select ports to edit";
}

function paSelect(kind) {
  const snap = S.detail.snapshot, pa = snap.portAccess, infra = paInfra(snap);
  const auth = new Set((pa.ports || []).map((a) => a.port));
  const all = paPorts(snap);
  S.paSel = new Set(kind === "all" ? all : kind === "auth" ? [...auth] : kind === "open" ? all.filter((p) => !auth.has(p) && !infra[p]) : []);
  $("#tabbody").innerHTML = tabAccess(S.detail, snap);
}

function paEditOne(p) {
  S.paSel = new Set([p]);
  $("#tabbody").innerHTML = tabAccess(S.detail, S.detail.snapshot);
  openPortAccessEditor();
}

function openPortAccessEditor() {
  const snap = S.detail.snapshot, pa = snap.portAccess, cx = snap.family === "aos-cx";
  const all = paPorts(snap);
  const ports = all.filter((p) => S.paSel.has(p));
  if (!ports.length) return;
  const by = Object.fromEntries((pa.ports || []).map((a) => [a.port, a]));
  const infra = paInfra(snap);
  const now = (k) => {
    const n = ports.filter((p) => by[p]?.[k]).length;
    return n === 0 ? "Off on all" : n === ports.length ? "On on all" : `On on ${n} of ${ports.length}`;
  };
  const seg = (k) => `<div class="seg" data-k="${k}"><button type="button" data-v="" class="on">Keep</button><button type="button" data-v="1">On</button><button type="button" data-v="0">Off</button></div>`;
  const vlans = (snap.vlans || []).filter((v) => v.id !== 1);
  const roles = pa.roles || [];
  const keepRole = (k) => {
    const vals = [...new Set(ports.map((p) => by[p]?.roles?.[k] || ""))];
    return vals.length === 1 ? `Keep (${esc(vals[0] || "none")})` : "Keep (differs per port)";
  };
  const m = modal(`<h2>Port access on ${ports.length === 1 ? "port " + esc(ports[0]) : plural(ports.length, "port")}</h2><div class="body">
    ${ports.length > 1 ? `<div class="mono faint" style="font-size:12.5px;margin:-4px 0 12px;user-select:text">${esc(all.length === ports.length ? "All ports" : ports.join(", "))}</div>` : ""}
    <div class="pafield"><b>802.1X</b>${seg("dot1x")}<span class="now">${now("dot1x")}. Users and devices log in with their own account.</span></div>
    <div class="pafield"><b>MAC authentication</b>${seg("macAuth")}<span class="now">${now("macAuth")}. The device's MAC address is checked, for printers, phones and APs.</span></div>
    <div id="paoptsoff" class="faint" style="font-size:13px;margin-top:14px"></div>
    <div id="paopts">
    <div class="row" style="margin-top:16px">
      <label class="f"><span>Client limit</span><input type="number" id="palimit" min="0" max="${cx ? 256 : 32}" placeholder="Keep"></label>
      <label class="f"><span>Re-authentication</span><select id="pareauth"><option value="">Keep</option><option value="0">Off</option><option value="1800">Every 30 min</option><option value="3600">Every hour</option><option value="14400">Every 4 hours</option><option value="28800">Every 8 hours</option><option value="86400">Every 24 hours</option></select></label>
      ${cx ? "" : `<label class="f"><span>Unauthenticated VLAN</span><select id="paunauth"><option value="">Keep</option><option value="0">None</option>${vlans.map((v) => `<option value="${v.id}">${v.id}${v.name ? " · " + esc(v.name) : ""}</option>`).join("")}</select></label>`}
    </div>
    <div class="faint" style="font-size:12.5px;margin-top:-4px">Leave a field on Keep to leave it as it is. A client limit of 0 goes back to the switch default.${cx ? "" : " Clients that fail or skip the login are placed in the unauthenticated VLAN."}</div>
    ${cx ? `<div class="pasub">Roles<span class="faint">Which role, and so which VLAN, a client gets in each situation</span></div>
      ${roles.length ? "" : `<div class="msg warnm" style="margin-bottom:10px">This switch has no roles yet. Create them under Roles on the Port access tab first.</div>`}
      <div class="rolegrid">${ROLE_SLOTS.map(([k, l]) => `<label class="f"><span>${l}</span><select data-role="${k}"><option value="__keep">${keepRole(k)}</option><option value="">None</option>${roles.map((r) => `<option value="${esc(r.name)}">${esc(r.name)}${roleVLANText(r, snap) ? " · " + esc(roleVLANText(r, snap)) : ""}</option>`).join("")}</select></label>`).join("")}</div>` : ""}
    </div>
    <div id="pawarn" style="margin-top:12px"></div>
    <div style="height:10px"></div><label class="check"><input type="checkbox" id="pasave" ${S.saveMem === false ? "" : "checked"} data-savemem> Save to startup config (write memory)</label>
    <div id="paerr"></div></div>
    <div class="foot"><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="paprev">Review changes</button></div>`, true);
  const val = (k) => $(`.seg[data-k="${k}"] .on`, m).dataset.v;
  // whether a port still asks for a login once the toggles are applied
  const willAuth = (p) => (val("dot1x") === "" ? !!by[p]?.dot1x : val("dot1x") === "1") || (val("macAuth") === "" ? !!by[p]?.macAuth : val("macAuth") === "1");
  // options only mean something on a port with a login, so they show once every selected port has one
  const opts = () => {
    const open = ports.filter((p) => !willAuth(p));
    $("#paopts", m).style.display = open.length ? "none" : "";
    $("#paoptsoff", m).textContent = !open.length ? ""
      : open.length === ports.length ? `Turn on 802.1X or MAC authentication to set the client limit, re-authentication${cx ? " and roles" : " and unauthenticated VLAN"}.`
      : `${open.length === 1 ? "Port" : "Ports"} ${compress(open)} ${open.length === 1 ? "doesn't" : "don't"} ask for a login. Turn 802.1X or MAC authentication on for every selected port to change the other options.`;
    if (open.length) {
      // hidden fields go back to Keep, so nothing unseen is sent
      $("#palimit", m).value = "";
      for (const s of $$("#paopts select", m)) s.selectedIndex = 0;
    }
  };
  const warn = () => {
    const turnOn = val("dot1x") === "1" || val("macAuth") === "1";
    const risky = ports.filter((p) => infra[p]);
    const w = [];
    // AOS-CX keeps these on the interface; the backend removes them with the login
    const cleared = cx ? ports.filter((p) => !willAuth(p) && (by[p]?.dot1x || by[p]?.macAuth) && (by[p]?.clientLimit || Object.keys(by[p]?.roles || {}).length)) : [];
    if (cleared.length) w.push(`<div class="msg warnm">${cleared.length === 1 ? "Port" : "Ports"} <b>${esc(compress(cleared))}</b> will no longer ask for a login, so the roles and client limit set there are removed too.</div>`);
    if (turnOn && risky.length) w.push(`<div class="msg warnm"><b>${esc(risky.map((p) => `${p} (${infra[p]})`).join(", "))}</b> ${risky.length === 1 ? "links" : "link"} to another switch or access point. A login on ${risky.length === 1 ? "that port" : "those ports"} can cut the link, and with it MySwitch's own connection.</div>`);
    if (turnOn && !(pa.servers || []).length) w.push(`<div class="msg warnm">No RADIUS server is set, so nobody on these ports will be able to log in. Add a server first.</div>`);
    $("#pawarn", m).innerHTML = w.join("");
  };
  m.addEventListener("click", (e) => {
    const b = e.target.closest(".seg button");
    if (!b) return;
    b.parentElement.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    opts();
    warn();
  });
  opts();
  $("#paprev", m).onclick = async () => {
    const tri = (k) => (val(k) === "" ? null : val(k) === "1");
    const num = (v) => (v === "" || v === undefined ? null : +v);
    const ch = {
      ports, dot1x: tri("dot1x"), macAuth: tri("macAuth"),
      clientLimit: num($("#palimit", m).value.trim()), reauthPeriod: num($("#pareauth", m).value),
      unauthVlan: cx ? null : num($("#paunauth", m).value), save: $("#pasave", m).checked, roles: null,
    };
    for (const s of $$("select[data-role]", m)) if (s.value !== "__keep") { ch.roles = ch.roles || {}; ch.roles[s.dataset.role] = s.value; }
    if ([ch.dot1x, ch.macAuth, ch.clientLimit, ch.reauthPeriod, ch.unauthVlan, ch.roles].every((v) => v === null)) {
      $("#paerr", m).innerHTML = `<div class="msg err">Nothing changed.</div>`;
      return;
    }
    try {
      const cmds = await call("PreviewPortAccess", S.detail.id, ch);
      closeModal();
      confirmCommands(ch, cmds, "ApplyPortAccess");
    } catch (e) {
      $("#paerr", m).innerHTML = `<div class="msg err">${esc(e.message)}</div>`;
    }
  };
}

function openRadiusEditor() {
  const cx = S.detail.snapshot.family === "aos-cx";
  const m = modal(`<h2>Add RADIUS server</h2><div class="body">
    <p class="muted" style="margin-top:0;font-size:13px">The switch sends every 802.1X and MAC authentication login to this server, such as ClearPass or Microsoft NPS. Add the switch as a client there with the same shared secret.</p>
    <div class="row"><label class="f"><span>Server IP address or host name</span><input type="text" id="rhost" placeholder="10.0.0.5" autocomplete="off" spellcheck="false"></label>
      ${cx ? `<label class="f" style="flex:0 0 160px"><span>VRF</span><input type="text" id="rvrf" placeholder="default" spellcheck="false"></label>` : ""}</div>
    <label class="f"><span>Shared secret</span><input type="password" id="rkey" maxlength="64" autocomplete="new-password"></label>
    <label class="check"><input type="checkbox" id="rshow"> Show secret</label>
    <div style="height:10px"></div><label class="check"><input type="checkbox" id="rsave" ${S.saveMem === false ? "" : "checked"} data-savemem> Save to startup config (write memory)</label>
    <div id="rerr"></div></div>
    <div class="foot"><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="rprev">Review changes</button></div>`);
  $("#rshow", m).onchange = (e) => { $("#rkey", m).type = e.target.checked ? "text" : "password"; };
  $("#rprev", m).onclick = async () => {
    const ch = { addServer: { host: $("#rhost", m).value.trim(), key: $("#rkey", m).value, vrf: cx ? $("#rvrf", m).value.trim() : "" }, save: $("#rsave", m).checked };
    try {
      const cmds = await call("PreviewPortAccess", S.detail.id, ch);
      closeModal();
      confirmCommands(ch, cmds, "ApplyPortAccess");
    } catch (e) {
      $("#rerr", m).innerHTML = `<div class="msg err">${esc(e.message)}</div>`;
    }
  };
}

// paGlobal turns 802.1X or MAC authentication on or off for the whole switch.
function paGlobal(kind, on) {
  const pa = S.detail.snapshot.portAccess;
  const label = kind === "dot1x" ? "802.1X" : "MAC authentication";
  const ports = (pa.ports || []).filter((a) => (kind === "dot1x" ? a.dot1x : a.macAuth)).map((a) => a.port);
  const ch = { [kind === "dot1x" ? "globalDot1x" : "globalMacAuth"]: on, save: true };
  let note = "";
  if (!on && ports.length) note = `${plural(ports.length, "port")} (${esc(compress(ports))}) stop checking logins with ${label}. Devices there may then reach the network without logging in. The port settings stay, and come back when you turn it on again.`;
  else if (!on) note = `No port uses ${label} now, so nothing changes until a port is given it.`;
  else if (!(pa.servers || []).length) note = `There's no RADIUS server yet, so no ${label} login can succeed. Add one first.`;
  else if (!ports.length) note = `No port uses ${label} yet. Turn it on per port below to ask for a login.`;
  call("PreviewPortAccess", S.detail.id, ch).then((cmds) => confirmCommands(ch, cmds, "ApplyPortAccess", note)).catch((e) => toast(e.message, true));
}

function removeRadius(host) {
  const ch = { removeServer: host, save: true };
  call("PreviewPortAccess", S.detail.id, ch).then((cmds) => confirmCommands(ch, cmds, "ApplyPortAccess")).catch((e) => toast(e.message, true));
}

// ---------- modals ----------
// The "Save to startup config" box keeps its last state for the rest of the
// session (#38): untick it once while renaming 20 ports, and tick it again on
// the last one, or save from the switch page.
document.addEventListener("change", (e) => { if (e.target.matches?.("input[data-savemem]")) S.saveMem = e.target.checked; });
async function saveConfig(id, btn) {
  if (btn) btn.disabled = true;
  try {
    await call("SaveConfig", id);
    toast(I18N.tr("Saved to startup config"));
    S.dash = await call("GetDashboard");
    if (S.detail?.id === id) loadDetail(id, true);
  } catch (e) {
    toast(e.message, true);
    if (btn) btn.disabled = false;
  }
}

function modal(html, wide) {
  closeModal();
  const v = document.createElement("div");
  v.className = "veil";
  v.innerHTML = `<div class="modal${wide ? " wide" : ""}" role="dialog">${html}</div>`;
  // only a click that starts and ends outside the dialog closes it: selecting
  // text by dragging past the edge of a field ends on the backdrop too (#36)
  let downOut = false;
  v.addEventListener("mousedown", (e) => { downOut = e.target === v; });
  v.addEventListener("click", (e) => { if ((e.target === v && downOut) || e.target.closest("[data-close]")) closeModal(); });
  document.body.appendChild(v);
  S.modalOpen = true;
  // [autofocus] picks the field to start in, e.g. the port that was clicked (#35)
  setTimeout(() => {
    const f = v.querySelector("[autofocus]") || v.querySelector("input:not([disabled]),select,textarea");
    if (!f) return;
    f.focus();
    if (f.hasAttribute("autofocus")) { f.select?.(); f.scrollIntoView({ block: "center" }); }
  }, 30);
  return v;
}
// askConfirm replaces window.confirm(), which the app's embedded web view on
// macOS doesn't show (it answers "cancel" at once). It opens above any open
// dialog and leaves that dialog as it is.
function askConfirm(text, okLabel = "Delete", danger = true) {
  return new Promise((resolve) => {
    const v = document.createElement("div");
    v.className = "cveil";
    v.innerHTML = `<div class="modal" role="alertdialog" style="max-width:440px"><div class="body"><p style="margin:0;line-height:1.5">${esc(text)}</p></div>
      <div class="foot"><span class="grow"></span><button class="btn" data-no>Cancel</button><button class="btn ${danger ? "danger" : "primary"}" data-yes>${esc(okLabel)}</button></div></div>`;
    const done = (ok) => { document.removeEventListener("keydown", key, true); v.remove(); resolve(ok); };
    const key = (e) => {
      if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); done(false); }
      if (e.key === "Enter") { e.stopPropagation(); e.preventDefault(); done(true); }
    };
    let downOut = false;
    v.addEventListener("mousedown", (e) => { downOut = e.target === v; });
    v.addEventListener("click", (e) => { if ((e.target === v && downOut) || e.target.closest("[data-no]")) done(false); else if (e.target.closest("[data-yes]")) done(true); });
    document.addEventListener("keydown", key, true);
    document.body.appendChild(v);
    setTimeout(() => v.querySelector("[data-yes]")?.focus(), 30);
  });
}

function closeModal() {
  $(".veil")?.remove();
  if (S.modalOpen) { S.modalOpen = false; refreshData(); }
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && S.modalOpen) closeModal();
  const box = $("#swsearch") || $("#iq");
  if (e.key === "/" && !S.modalOpen && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && box) { e.preventDefault(); box.focus(); }
});

function credOptions(sel, kind = "") {
  return S.creds.filter((c) => (c.kind || "") === kind).map((c) => `<option value="${c.id}" ${c.id === sel ? "selected" : ""}>${esc(c.name)} (${esc(c.username)})</option>`).join("") + `<option value="__new">${kind ? "New Instant On account…" : "New credentials…"}</option>`;
}
const sshCreds = () => S.creds.filter((c) => !c.kind);
const cloudCreds = () => S.creds.filter((c) => c.kind === "instanton");
const FAMILIES = [["auto", "Detect automatically"], ["aos-cx", "AOS-CX"], ["aos-s", "AOS-S / ProCurve"]];
const BULK_FAMILIES = [...FAMILIES, ["instant-on", "Instant On (web interface, port 443)"]];
const SWITCH_TYPES = [...FAMILIES, ["instant-on", "Instant On (web interface)"]];

const addChips = (on) => `<div class="chips" style="margin-bottom:14px">${[["ssh", "Over SSH", "openSwitchModal()"], ["web", "Instant On (local)", "openSwitchModal(null, 'web')"], ["cloud", "Instant On cloud", "openCloudModal()"]].map(([k, l, f]) => `<button class="chip${k === on ? " on" : ""}" ${k === on ? "" : `onclick="${f}"`}>${l}</button>`).join("")}</div>`;

async function openSwitchModal(sw, mode) {
  if (sw?.cloud) return openCloudEdit(sw);
  // Instant On 1830/1930/1960 have no SSH: picking Instant On as the type
  // reads the switch through its web interface instead
  let web = mode === "web" || !!sw?.web || sw?.family === "instant-on";
  S.creds = await call("Credentials");
  const e = sw || { port: web ? 443 : 22, family: web ? "instant-on" : "auto", credentialId: sshCreds()[0]?.id };
  const m = modal(`<h2>${sw ? "Edit switch" : "Add switch"}</h2><div class="body">
    ${sw ? "" : addChips(web ? "web" : "ssh")}
    <p class="muted" id="webinfo" style="font-size:13px;margin-top:0;${web ? "" : "display:none"}">For Instant On switches in local management mode. MySwitch signs in to the switch's own web page with its admin login and reads it from there.</p>
    <div class="row"><label class="f"><span>Address</span><input type="text" id="sh" class="mono" placeholder="10.0.0.11" value="${esc(e.host || "")}"></label>
      <label class="f" style="flex:0 0 90px"><span id="splabel">${web ? "Port" : "SSH port"}</span><input type="number" id="sp" value="${web && (!e.port || e.port === 22) ? 443 : e.port || 22}"></label></div>
    <p class="faint" id="webhint" style="font-size:12.5px;margin:-4px 0 12px;${web ? "" : "display:none"}">443 for HTTPS, or 80 if the switch only answers on HTTP. Test connection tries the other one too.</p>
    <label class="f"><span>Name <span class="faint">(optional, the hostname is used otherwise)</span></span><input type="text" id="sn" value="${esc(e.name || "")}"></label>
    <div class="row"><label class="f"><span>Credentials</span><select id="sc">${credOptions(e.credentialId)}</select></label>
      <label class="f"><span>Switch type</span><select id="sf">${SWITCH_TYPES.map(([k, l]) => `<option value="${k}" ${k === (web ? "instant-on" : e.family || "auto") ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>
    <div id="newcred" style="display:none" class="row"><label class="f"><span>Username</span><input type="text" id="cu" value="admin"></label><label class="f"><span>Password</span><input type="password" id="cp"></label></div>
    ${siteField(sw ? e.site || "" : S.site && S.site !== NO_SITE ? S.site : "")}
    <label class="f"><span>Tags <span class="faint">(comma separated, such as core, access, building A)</span></span><input type="text" id="st" value="${esc((e.tags || []).join(", "))}"></label>
    <label class="f"><span>Notes</span><input type="text" id="so" value="${esc(e.notes || "")}"></label>
    <div id="smsg"></div></div>
    <div class="foot">${sw ? `<button class="btn danger" id="sdel">Remove</button>` : ""}<span class="grow"></span><button class="btn" id="stest">Test connection</button><button class="btn" data-close>Cancel</button><button class="btn primary" id="ssave">${sw ? "Save" : "Add switch"}</button></div>`);
  wireSiteField(m);
  const sc = $("#sc", m);
  $("#sf", m).onchange = () => {
    web = $("#sf", m).value === "instant-on";
    $("#webinfo", m).style.display = $("#webhint", m).style.display = web ? "" : "none";
    $("#splabel", m).textContent = web ? "Port" : "SSH port";
    const sp = $("#sp", m);
    if (web && (+sp.value === 22 || !sp.value)) sp.value = 443;
    if (!web && (+sp.value === 443 || +sp.value === 80)) sp.value = 22;
    const chips = $(".chips", m);
    if (chips) chips.outerHTML = addChips(web ? "web" : "ssh");
  };
  const toggle = () => ($("#newcred", m).style.display = sc.value === "__new" || !sshCreds().length ? "flex" : "none");
  sc.onchange = toggle;
  if (!sshCreds().length) sc.value = "__new";
  toggle();
  const msg = (t, ok) => ($("#smsg", m).innerHTML = `<div class="msg ${ok ? "okm" : "err"}">${esc(t)}</div>`);
  const collect = async () => {
    let cid = sc.value;
    if (cid === "__new") {
      const c = await call("SaveCredential", { name: $("#cu", m).value.trim(), username: $("#cu", m).value.trim(), password: $("#cp", m).value });
      S.creds = await call("Credentials");
      sc.innerHTML = credOptions(c.id);
      sc.value = c.id;
      toggle();
      cid = c.id;
    }
    return { ...(sw || {}), host: $("#sh", m).value.trim(), port: +$("#sp", m).value || (web ? 443 : 22), name: $("#sn", m).value.trim(), credentialId: cid, family: web ? "instant-on" : $("#sf", m).value, web, site: $("#ss", m).value.trim(), tags: splitTags($("#st", m).value), notes: $("#so", m).value.trim() };
  };
  $("#stest", m).onclick = async () => {
    const b = $("#stest", m);
    b.disabled = true;
    b.textContent = "Connecting…";
    try { msg(await call("TestSwitch", await collect()), true); } catch (err) { msg(err.message); }
    b.disabled = false;
    b.textContent = "Test connection";
  };
  $("#ssave", m).onclick = async () => {
    try {
      const saved = await call("SaveSwitch", await collect());
      closeModal();
      toast(sw ? "Saved" : "Added " + saved.host + ". Collecting now.");
      if (!sw) location.hash = "#/switch/" + saved.id;
      else loadDetail(saved.id);
    } catch (err) { msg(err.message); }
  };
  if (sw) $("#sdel", m).onclick = async () => {
    if (!(await askConfirm(`Remove ${sw.name || sw.host} and its saved configs from MySwitch? The switch itself isn't changed.`, "Remove"))) return;
    await call("DeleteSwitch", sw.id);
    closeModal();
    location.hash = "#/switches";
  };
}

// Instant On switches managed from the cloud have no SSH; they're read from
// the Instant On portal with an Instant On account.
async function openCloudModal() {
  S.creds = await call("Credentials");
  const first = cloudCreds()[0]?.id;
  const m = modal(`<h2>Add switch</h2><div class="body">
    ${addChips("cloud")}
    <p class="muted" style="font-size:13px;margin-top:0">For Instant On switches managed in the Instant On app or portal. MySwitch signs in to the portal with your Instant On account and reads the switches from there.</p>
    <label class="f"><span>Instant On account</span><select id="ic">${credOptions(first, "instanton")}</select></label>
    <div id="inew" class="row" style="display:none"><label class="f"><span>Email</span><input type="text" id="iu" autocomplete="off"></label><label class="f"><span>Password</span><input type="password" id="ip"></label></div>
    <p class="faint" id="ihint" style="font-size:12.5px;margin:-4px 0 12px;display:none">Two-step verification has to be off for this account. A separate view-only account works well.</p>
    <div id="ilist"></div><div id="imsg"></div></div>
    <div class="foot"><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn" id="ifind">Find switches</button><button class="btn primary" id="iadd" disabled>Add switches</button></div>`, true);
  const ic = $("#ic", m);
  const toggle = () => {
    const show = ic.value === "__new" || !cloudCreds().length;
    $("#inew", m).style.display = show ? "flex" : "none";
    $("#ihint", m).style.display = show ? "block" : "none";
  };
  if (!cloudCreds().length) ic.value = "__new";
  ic.onchange = () => { toggle(); $("#ilist", m).innerHTML = ""; $("#iadd", m).disabled = true; };
  toggle();
  const msg = (t, ok) => ($("#imsg", m).innerHTML = t ? `<div class="msg ${ok ? "okm" : "err"}">${esc(t)}</div>` : "");
  let sites = [];
  const account = async () => {
    if (ic.value !== "__new") return ic.value;
    const email = $("#iu", m).value.trim();
    const c = await call("SaveCredential", { name: email, username: email, password: $("#ip", m).value, kind: "instanton" });
    S.creds = await call("Credentials");
    ic.innerHTML = credOptions(c.id, "instanton");
    ic.value = c.id;
    toggle();
    return c.id;
  };
  const picked = () => [...m.querySelectorAll("input[data-dev]:checked")];
  const sync = () => {
    const n = picked().length;
    $("#iadd", m).disabled = !n;
    $("#iadd", m).textContent = n ? `Add ${n} switch${n === 1 ? "" : "es"}` : "Add switches";
  };
  $("#ifind", m).onclick = async () => {
    const b = $("#ifind", m);
    b.disabled = true;
    b.textContent = "Signing in…";
    msg("");
    try {
      const cid = await account();
      sites = await call("DiscoverCloud", cid);
      const total = sites.reduce((n, s) => n + s.switches.length, 0);
      $("#ilist", m).innerHTML = !sites.length ? `<div class="empty">This account has no sites.</div>` : sites.map((s, si) => `
        <div class="cloudsite"><div class="cloudsite-h"><b>${esc(s.name)}</b><span class="faint">${s.error ? esc(s.error) : plural(s.switches.length, "switch").replace("switchs", "switches")}</span></div>
        ${s.switches.map((d, di) => `<label class="check-row${d.addedAs ? " faint" : ""}"><input type="checkbox" data-dev="${si}:${di}" ${d.addedAs ? "disabled" : "checked"}>
          <span class="dot ${d.online ? "up" : "down"}"></span><span style="flex:1">${esc(d.name)} <span class="faint">${esc(d.model)}</span></span>
          <span class="mono faint">${esc(d.ip || "")}</span>${d.addedAs ? `<span class="faint" style="font-size:12px">already added</span>` : ""}</label>`).join("")}</div>`).join("");
      m.querySelectorAll("input[data-dev]").forEach((x) => (x.onchange = sync));
      sync();
      if (!total) msg("No switches found on this account's sites.");
    } catch (err) { msg(err.message); }
    b.disabled = false;
    b.textContent = "Find switches";
  };
  $("#iadd", m).onclick = async () => {
    const picks = picked().map((x) => {
      const [si, di] = x.dataset.dev.split(":").map(Number);
      const s = sites[si], d = s.switches[di];
      return { siteId: s.id, siteName: s.name, deviceId: d.deviceId, name: d.name, ip: d.ip };
    });
    try {
      const n = await call("AddCloud", ic.value, picks);
      closeModal();
      toast(`Added ${plural(n, "switch").replace("switchs", "switches")} from Instant On`);
      location.hash = "#/switches";
    } catch (err) { msg(err.message); }
  };
}

async function openCloudEdit(sw) {
  S.creds = await call("Credentials");
  const m = modal(`<h2>Edit switch</h2><div class="body">
    <p class="muted" style="font-size:13px;margin-top:0">Read from the Instant On portal: site <b>${esc(sw.cloud.siteName)}</b>, device <span class="mono">${esc(sw.cloud.deviceId)}</span>.</p>
    <label class="f"><span>Name <span class="faint">(optional, the portal name is used otherwise)</span></span><input type="text" id="en" value="${esc(sw.name || "")}"></label>
    <label class="f"><span>Instant On account</span><select id="ec">${credOptions(sw.credentialId, "instanton").replace(/<option value="__new">.*?<\/option>/, "")}</select></label>
    <label class="f"><span>Tags <span class="faint">(comma separated)</span></span><input type="text" id="et" value="${esc((sw.tags || []).join(", "))}"></label>
    <label class="f"><span>Notes</span><input type="text" id="eo" value="${esc(sw.notes || "")}"></label><div id="emsg"></div></div>
    <div class="foot"><button class="btn danger" id="edel">Remove</button><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="esave">Save</button></div>`);
  $("#esave", m).onclick = async () => {
    try {
      await call("SaveSwitch", { ...sw, name: $("#en", m).value.trim(), credentialId: $("#ec", m).value, tags: splitTags($("#et", m).value), notes: $("#eo", m).value.trim() });
      closeModal();
      toast("Saved");
      loadDetail(sw.id);
    } catch (err) { $("#emsg", m).innerHTML = `<div class="msg err">${esc(err.message)}</div>`; }
  };
  $("#edel", m).onclick = async () => {
    if (!(await askConfirm(`Remove ${sw.name || sw.host} from MySwitch? Nothing changes on the switch or in Instant On.`, "Remove"))) return;
    await call("DeleteSwitch", sw.id);
    closeModal();
    location.hash = "#/switches";
  };
}

async function openBulkModal() {
  S.creds = await call("Credentials");
  const m = modal(`<h2>Add many switches</h2><div class="body">
    <label class="f"><span>One switch per line: address, "name, address", IP range (e.g. 10.0.0.2 - 10.0.0.50 or 10.0.0.2-50), or CIDR (10.0.0.0/24)</span>
    <textarea id="bt" rows="9" placeholder="10.0.0.2 - 10.0.0.50&#10;10.0.0.0/24&#10;core-cx, 10.0.0.1&#10;10.0.10.1-50"></textarea></label>
    <div id="brangeCount" class="faint" style="font-size:12.5px;margin:-4px 0 8px;min-height:16px;color:#8fb3ff"></div>
    <div class="row"><label class="f"><span>Credentials</span><select id="bc">${credOptions(sshCreds()[0]?.id)}</select></label>
      <label class="f"><span>Switch type</span><select id="bf">${BULK_FAMILIES.map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label></div>
    <div id="bnew" class="row" style="display:none"><label class="f"><span>Username</span><input type="text" id="bu" value="admin"></label><label class="f"><span>Password</span><input type="password" id="bp"></label></div>
    <label class="f"><span>Site</span><input type="text" id="bs"></label><div id="bmsg"></div></div>
    <div class="foot"><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="bgo">Add switches</button></div>`);
  const bc = $("#bc", m);
  const bt = $("#bt", m);
  const bcount = $("#brangeCount", m);

  const updateRangeCount = () => {
    if (!bt || !bcount) return;
    const lines = bt.value.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
    let total = 0;
    for (const l of lines) {
      const mCIDR = l.match(/(\d+\.\d+\.\d+\.\d+)\/(\d+)/);
      const mRange = l.match(/(\d+\.\d+\.\d+\.\d+)\s*(?:-|to|\.\.)\s*(\d+\.\d+\.\d+\.\d+|\d+)/i);
      if (mCIDR) {
        const pfx = parseInt(mCIDR[2], 10);
        if (pfx >= 24 && pfx <= 32) {
          total += Math.min(1024, Math.max(1, Math.pow(2, 32 - pfx) - (pfx <= 30 ? 2 : 0)));
        } else {
          total += 1;
        }
      } else if (mRange) {
        const fromLast = parseInt(mRange[1].split(".")[3], 10);
        const toLast = mRange[2].includes(".") ? parseInt(mRange[2].split(".")[3], 10) : parseInt(mRange[2], 10);
        if (!isNaN(fromLast) && !isNaN(toLast)) {
          total += Math.min(1024, Math.abs(toLast - fromLast) + 1);
        } else {
          total += 1;
        }
      } else {
        total += 1;
      }
    }
    bcount.textContent = total > 1 ? `Estimasi: ~${total} switches akan ditambahkan` : (total === 1 ? `1 switch akan ditambahkan` : "");
  };
  bt.addEventListener("input", updateRangeCount);
  const toggle = () => ($("#bnew", m).style.display = bc.value === "__new" || !sshCreds().length ? "flex" : "none");
  if (!sshCreds().length) bc.value = "__new";
  bc.onchange = toggle;
  toggle();
  $("#bgo", m).onclick = async () => {
    try {
      let cid = bc.value;
      if (cid === "__new") cid = (await call("SaveCredential", { name: $("#bu", m).value.trim(), username: $("#bu", m).value.trim(), password: $("#bp", m).value })).id;
      const r = await call("BulkAdd", $("#bt", m).value, cid, $("#bs", m).value.trim(), $("#bf", m).value);
      if (r.errors?.length) {
        $("#bmsg", m).innerHTML = `<div class="msg err">Added ${r.added}. Skipped:<br>${r.errors.map(esc).join("<br>")}</div>`;
      } else {
        closeModal();
        toast(`Added ${plural(r.added, "switch").replace("switchs", "switches")}. Collecting now.`);
        location.hash = "#/dashboard";
      }
    } catch (err) { $("#bmsg", m).innerHTML = `<div class="msg err">${esc(err.message)}</div>`; }
  };
}

// ---------- network map ----------
const MAP_LEGEND_DEFAULT = `<span><i style="border-color:#5d7088"></i>Link</span><span><i style="border-color:var(--warn);border-top-style:dashed"></i>STP blocking</span><span><i style="border-color:var(--crit)"></i>Port down</span><span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#38bdf8;margin-right:4px"></span>Tx / <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#34d399;margin:0 4px"></span>Rx live flow</span><span>Hover/klik switch untuk detail</span>`;

function toggleMapTraffic(btn) {
  const on = SDMap.toggleTraffic();
  if (btn) {
    btn.classList.toggle("primary", on);
    btn.innerHTML = `${ICON.activity}<span>${on ? "Live traffic: ON" : "Live traffic: OFF"}</span>`;
  }
}

function setMapVLAN(val) {
  S.mapVlan = Number(val) > 0 ? Number(val) : 0;
  const sel = $("#mapvlan");
  if (sel) sel.classList.toggle("active", S.mapVlan > 0);
  SDMap.setHighlightVlan(S.mapVlan);
}

function updateMapVlanSelect(topo, activeVid) {
  const sel = $("#mapvlan");
  if (!sel) return;
  const vlans = topo?.vlans || [];
  sel.innerHTML = `<option value="0">Highlight VLAN: Off</option>` +
    vlans.map((v) => `<option value="${v.id}"${v.id === activeVid ? " selected" : ""}>VLAN ${v.id}${v.name ? " — " + esc(v.name) : ""} (${v.count})</option>`).join("");
  sel.value = String(activeVid || 0);
  sel.classList.toggle("active", activeVid > 0);
}

function updateMapVlanUI(vid, stats, topo) {
  const leg = $("#maplegend");
  const st = $("#mapstat");
  if (!vid || !stats) {
    if (leg) leg.innerHTML = MAP_LEGEND_DEFAULT;
    if (st && S.mapBaseStat) st.textContent = S.mapBaseStat;
    return;
  }
  const info = (topo?.vlans || []).find((v) => v.id === vid);
  const vTitle = `VLAN ${vid}${info?.name ? " (" + info.name + ")" : ""}`;
  if (leg) {
    leg.innerHTML = `<span><i style="border-color:#22d3ee;border-top-width:3px"></i>${esc(vTitle)} OK</span>` +
      `<span><i style="border-color:var(--crit);border-top-style:dashed;border-top-width:3px"></i>1-side tag (lupa tag)</span>` +
      `<span><i style="border-color:var(--warn);border-top-style:dashed;border-top-width:3px"></i>STP blocking</span>` +
      `<span><i style="border-color:var(--crit);border-top-width:3px"></i>Port down</span>` +
      `<span><i style="border-color:rgba(245,158,11,.6);border-top-style:dotted"></i>Not tagged</span>`;
  }
  if (st) {
    const parts = [`${vTitle}: ${stats.switches} switch`, `${stats.activeTrunks} trunk aktif`];
    if (stats.mismatches) parts.push(`⚠ ${stats.mismatches} 1-side tag`);
    if (stats.blocking) parts.push(`${stats.blocking} STP blk`);
    if (stats.down) parts.push(`${stats.down} down`);
    if (stats.untagged) parts.push(`${stats.untagged} untagged trunk`);
    st.textContent = parts.join(" · ");
  }
}

function renderMap() {
  const tfOn = swPref("ms-map-traffic", true) !== false;
  $("#main").innerHTML = `<div class="page full"><div class="mapwrap">
    <canvas id="map"></canvas>
    <div class="maptools"><h1>Network map</h1>${siteSub()}
      <select class="mapvlan${S.mapVlan ? " active" : ""}" id="mapvlan" onchange="setMapVLAN(this.value)" title="Highlight jalur VLAN di seluruh switch & kabel trunk"><option value="0">Highlight VLAN: Off</option></select>
      <button class="btn small" onclick="SDMap.fit()">Fit to window</button>
      <button class="btn small" onclick="SDMap.relayout()">Arrange again</button>
      <button class="btn small${tfOn ? " primary" : ""}" id="maptf" onclick="toggleMapTraffic(this)" title="Tampilkan animasi aliran & bitrate traffic live antar-switch">${ICON.activity}<span>${tfOn ? "Live traffic: ON" : "Live traffic: OFF"}</span></button>
      <label class="check btn small"><input type="checkbox" ${S.showEndpoints ? "checked" : ""} onchange="S.showEndpoints=this.checked;SDMap.reload()"> Phones and hosts</label>
      <span id="maphidden">${mapHiddenBtn()}</span>
      <span style="flex:1"></span><span class="faint" id="mapstat" style="font-size:13px"></span></div>
    <div class="maplegend" id="maplegend">${MAP_LEGEND_DEFAULT}</div>
    <div class="panel mapcard" id="mapcard" style="display:none"></div></div></div>`;
  SDMap.start($("#map"), {
    highlightVlan: S.mapVlan || 0,
    load: async () => siteTopo(S.mapAll = await call("GetTopology", S.showEndpoints)),
    loadTraffic: async () => call("GetMapTelemetry", S.showEndpoints),
    keepLive: (on) => call("MonitorLive", on ? 10 : 0).catch(() => {}),
    onTraffic: (n, topo, tf) => { if (n) showMapCard(n, topo, tf); },
    onTopo: (topo, curVid) => {
      S.mapVlan = curVid || 0;
      updateMapVlanSelect(topo, S.mapVlan);
      if (!S.mapVlan) updateMapVlanUI(0, null, topo);
    },
    onVlanChange: (vid, stats, topo) => {
      S.mapVlan = vid || 0;
      updateMapVlanUI(vid, stats, topo);
    },
    // the map only saves what it shows, so positions of other sites' nodes are added back
    saveLayout: (l) => {
      const shown = new Set(siteTopo(S.mapAll).nodes.map((n) => n.id)), keep = {};
      for (const n of S.mapAll?.nodes || []) if (n.x != null && !shown.has(n.id)) keep[n.id] = { x: n.x, y: n.y };
      return call("SaveLayout", { ...keep, ...l });
    },
    select: showMapCard,
    status: (t) => { S.mapBaseStat = t; const el = $("#mapstat"); if (el && !S.mapVlan) el.textContent = t; },
  });
}

// Devices hidden from the map (#33), by id, with the label to list them by.
const mapHidden = () => swPref("sd-map-hidden", {});
// whole kinds of devices hidden at once, e.g. every access point (#37)
const mapHiddenKinds = () => swPref("sd-map-hidden-kinds", []);
const HIDE_KINDS = [["ap", "Hide all access points"], ["external-switch", "Hide all other switches"], ["router", "Hide all routers and firewalls"]];
function mapHiddenBtn() {
  const n = Object.keys(mapHidden()).length + mapHiddenKinds().length;
  const undo = S.mapUndo ? `<button class="btn small" onclick="mapUndoShow()" title="Hide again what Show all brought back">Undo show all</button> ` : "";
  return `${undo}<button class="btn small" onclick="mapHiddenMenu(this)">${n ? `Hidden (${n})` : "Hide…"}</button>`;
}
function mapRefreshHidden() {
  const b = $("#maphidden");
  if (b) b.innerHTML = mapHiddenBtn();
  SDMap.reload();
}
function hideOnMap(id, label, hide) {
  const h = mapHidden();
  if (hide) h[id] = label; else delete h[id];
  swSave("sd-map-hidden", h);
  if (hide) { showMapCard(null); S.mapUndo = null; }
  mapRefreshHidden();
}
function hideKindOnMap(kind, hide) {
  const k = mapHiddenKinds().filter((x) => x !== kind);
  if (hide) { k.push(kind); S.mapUndo = null; }
  swSave("sd-map-hidden-kinds", k);
  mapRefreshHidden();
}
function mapUndoShow() {
  if (!S.mapUndo) return;
  swSave("sd-map-hidden", S.mapUndo.ids);
  swSave("sd-map-hidden-kinds", S.mapUndo.kinds);
  S.mapUndo = null;
  mapRefreshHidden();
}
function mapHiddenMenu(btn) {
  const h = mapHidden(), kinds = mapHiddenKinds();
  const count = {};
  for (const n of S.mapAll?.nodes || []) if (!n.managed) count[n.kind] = (count[n.kind] || 0) + 1;
  const kindRows = HIDE_KINDS.filter(([k]) => count[k] || kinds.includes(k)).map(([k, label]) =>
    `<label class="menuitem" style="justify-content:flex-start;gap:8px"><input type="checkbox" data-kind="${k}" ${kinds.includes(k) ? "checked" : ""}><span>${esc(label)}</span><span class="faint" style="margin-left:auto">${count[k] || 0}</span></label>`).join("");
  const ids = Object.entries(h);
  const menu = popMenu(btn, (kindRows ? `<div class="faint" style="font-size:12px;padding:4px 8px 6px">By type</div>${kindRows}` : "") +
    (ids.length ? `<div class="faint" style="font-size:12px;padding:10px 8px 6px">Hidden one by one</div><div style="max-height:260px;overflow:auto">` +
      ids.map(([id, label]) => `<div class="menuitem" data-unhide="${esc(id)}"><span>${esc(label || id)}</span><span class="faint">Show</span></div>`).join("") + "</div>" : "") +
    (ids.length || kinds.length ? `<div style="padding:8px 8px 2px"><a data-unhide="*">Show all</a></div>` : "") +
    (!kindRows && !ids.length ? `<div class="faint" style="font-size:12.5px;padding:4px 8px;max-width:260px">Select a device on the map and click Hide from map to leave it off.</div>` : ""));
  menu.addEventListener("change", (e) => { const k = e.target.dataset.kind; if (k) hideKindOnMap(k, e.target.checked); });
  menu.addEventListener("click", (e) => {
    const u = e.target.closest("[data-unhide]");
    if (!u) return;
    if (u.dataset.unhide === "*") {
      // Show all can be undone: hiding 80 devices one by one shouldn't be lost to one click
      S.mapUndo = { ids: mapHidden(), kinds: mapHiddenKinds() };
      swSave("sd-map-hidden", {});
      swSave("sd-map-hidden-kinds", []);
      mapRefreshHidden();
    } else hideOnMap(u.dataset.unhide, "", false);
    menu.remove();
  });
}

// siteTopo keeps the site's switches, the devices they see, and the links between those
function siteTopo(t) {
  const hidden = mapHidden(), kinds = new Set(mapHiddenKinds());
  if (t && (Object.keys(hidden).length || kinds.size)) {
    const gone = new Set(t.nodes.filter((n) => n.id in hidden || (!n.managed && kinds.has(n.kind))).map((n) => n.id));
    t = { ...t, nodes: t.nodes.filter((n) => !gone.has(n.id)), edges: t.edges.filter((e) => !gone.has(e.from) && !gone.has(e.to)) };
  }
  if (!S.site || !t) return t || { nodes: [], edges: [], vlans: [] };
  const mine = new Set(siteDash().switches.map((v) => v.id));
  const keep = new Set(mine);
  for (const e of t.edges) {
    if (mine.has(e.from)) keep.add(e.to);
    if (mine.has(e.to)) keep.add(e.from);
  }
  // another site's switch seen over a link isn't drawn; its link goes too
  const byId = new Map(t.nodes.map((n) => [n.id, n]));
  for (const id of [...keep]) if (byId.get(id)?.managed && !mine.has(id)) keep.delete(id);
  const keptNodes = t.nodes.filter((n) => keep.has(n.id));
  const keptEdges = t.edges.filter((e) => keep.has(e.from) && keep.has(e.to));
  const vCount = new Map();
  for (const n of keptNodes) {
    if (!n.managed) continue;
    for (const vid of n.vlans || []) vCount.set(vid, (vCount.get(vid) || 0) + 1);
  }
  const vlans = (t.vlans || []).filter((v) => vCount.has(v.id)).map((v) => ({ ...v, count: vCount.get(v.id) }));
  return { ...t, nodes: keptNodes, edges: keptEdges, vlans };
}

function showMapCard(n, topo, tf) {
  const c = $("#mapcard");
  if (!c) return;
  if (!n) { c.style.display = "none"; return; }
  const bps = (v) => (typeof fmtBps === "function" ? fmtBps(v) : Math.round(v || 0) + " bps");
  const nt = tf?.nodes?.[n.id];
  const hv = typeof SDMap !== "undefined" && SDMap.getHighlightVlan ? SDMap.getHighlightVlan() : 0;
  const links = topo.edges.filter((e) => e.from === n.id || e.to === n.id).map((e) => {
    const isFrom = e.from === n.id;
    const mine = isFrom ? e.fromPort : e.toPort, other = isFrom ? e.to : e.from, theirs = isFrom ? e.toPort : e.fromPort;
    const on = topo.nodes.find((x) => x.id === other);
    const lt = tf?.edges?.[e.id];
    let rate = "";
    if (lt?.live && (lt.rx > 0 || lt.tx > 0)) {
      const outB = isFrom ? lt.tx : lt.rx, inB = isFrom ? lt.rx : lt.tx;
      rate = `<div class="mono" style="font-size:11px;margin-top:2px"><span style="color:#38bdf8">↑${bps(outB)}</span> <span style="color:#34d399">↓${bps(inB)}</span>${lt.util >= 1 ? ` <span class="faint">(${Math.round(lt.util)}%)</span>` : ""}</div>`;
    }
    let vline = "";
    if (hv > 0 && SDMap.edgeVlanState) {
      const a = topo.nodes.find((x) => x.id === e.from), b = topo.nodes.find((x) => x.id === e.to);
      const vst = SDMap.edgeVlanState(e, a, b, hv);
      if (vst === "active" || vst === "leaf-active") {
        vline = `<div style="font-size:11px;margin-top:2px;color:#22d3ee">● VLAN ${hv} aktif</div>`;
      } else if (vst === "mismatch") {
        const onA = (e.fromVlans || []).includes(hv);
        const miss = onA ? `${b?.label || e.to} (${e.toPort})` : `${a?.label || e.from} (${e.fromPort})`;
        vline = `<div style="font-size:11px;margin-top:2px;color:var(--crit)">⚠ VLAN ${hv} lupa di-tag di ${esc(miss)}</div>`;
      } else if (vst === "blocking") {
        vline = `<div style="font-size:11px;margin-top:2px;color:var(--warn)">⚠ VLAN ${hv} diblokir STP</div>`;
      } else if (vst === "down") {
        vline = `<div style="font-size:11px;margin-top:2px;color:var(--crit)">✕ Link down (VLAN ${hv})</div>`;
      } else if (vst === "untagged") {
        vline = `<div style="font-size:11px;margin-top:2px;color:var(--warn)">○ VLAN ${hv} belum di-tag di trunk</div>`;
      }
    }
    const peerLabel = on?.label || on?.vendor || other;
    return `<tr><td class="mono">${esc(mine)}</td><td>${esc(peerLabel)}${!on?.managed && on?.vendor && peerLabel !== on.vendor ? ` <span class="faint" style="font-size:11px">(${esc(on.vendor)})</span>` : ""}${vline}${rate}</td><td class="mono">${esc(theirs)}</td></tr>`;
  });
  const liveLine = nt?.live ? `<div style="margin-top:4px;font-size:12px">${nt.cpu >= 0 ? `<span title="${esc(cpuTip(nt))}">CPU <b>${nt.cpu}%</b>${nt.cpu5m != null ? ` <span class="faint">(5m ${nt.cpu5m}%)</span>` : ""}</span> ` : ""}${nt.memory >= 0 ? `<span class="faint">· Mem ${nt.memory}%</span> ` : ""}${nt.hasTraffic ? `<span style="color:#34d399">· ↓${bps(nt.rx)}</span> <span style="color:#38bdf8">↑${bps(nt.tx)}</span>` : ""}</div>` : "";
  const vendorLine = !n.managed && n.vendor ? `<div style="margin-top:4px">${vendorChip(n.vendor)}</div>` : "";
  const macLine = !n.managed && n.mac && n.mac !== n.label ? `<div class="mono faint" style="font-size:11.5px;margin-top:2px">MAC ${esc(n.mac)}</div>` : "";
  c.style.display = "block";
  c.innerHTML = `<h3>${esc(n.label || n.vendor || n.mac || n.id)}</h3><div class="muted" style="font-size:13px;margin-bottom:10px">${n.managed ? (n.online ? `<span class="ok">Online</span>` : `<span class="bad">Offline</span>`) + " " : ""}<span class="mono">${esc(n.host)}</span>${vendorLine}${macLine}${n.model ? "<br>" + esc(n.model) : ""}${n.stpRoot ? "<br>Spanning-tree root" : ""}${liveLine}</div>
    ${links.length ? `<table style="font-size:13px"><thead><tr><th style="padding:4px 6px">Port</th><th style="padding:4px 6px">To</th><th style="padding:4px 6px">Port</th></tr></thead><tbody>${links.join("").replaceAll("<td", '<td style="padding:4px 6px"')}</tbody></table>` : ""}
    ${n.managed ? "" : `<div class="faint" style="font-size:12.5px;margin-top:10px">Seen by LLDP/CDP, not in your inventory.</div>`}
    <div style="margin-top:12px;display:flex;gap:8px">${n.managed ? `<button class="btn small primary" data-go="#/switch/${n.id}">Open switch</button>` : ""}<button class="btn small" id="maphide" title="Leave this device off the map. Hidden devices can be shown again from the Hidden button.">Hide from map</button></div>`;
  $("#maphide", c).onclick = () => hideOnMap(n.id, n.label || n.vendor || n.mac || n.id, true);
}

// ---------- VLAN matrix ----------
// commonName is the name most switches give a VLAN.
function commonName(data, id) {
  const names = {};
  data.forEach((s) => { const v = (s.vlans || []).find((x) => x.id === id); if (v?.name) names[v.name] = (names[v.name] || 0) + 1; });
  return { common: Object.entries(names).sort((a, b) => b[1] - a[1])[0]?.[0] || "", names };
}

// a 1.0.7 setting had only a custom command
function sshPick(set) { return set.sshClient || (set.sshCommand ? "custom" : ""); }
function sshClientHint() {
  const v = $("#sshk")?.value;
  if (!v && v !== "") return;
  $("#sshcw").style.display = v === "custom" ? "" : "none";
  const c = (S.sshClients || []).find((x) => x.id === v);
  $("#sshhint").textContent = c ? c.command + (c.found ? "" : "  ← not installed here") : "";
}

// The switch's own web interface. HTTPS, except an Instant On switch that
// MySwitch reads over plain HTTP on port 80.
function openWeb(id) {
  const v = (S.dash?.switches || []).find((x) => x.id === id) || (S.detail?.id === id ? S.detail : null);
  if (!v || !v.host) return;
  const host = v.host.includes(":") && !v.host.startsWith("[") ? `[${v.host}]` : v.host;
  // what MySwitch saw on the switch: HTTPS on, or only plain HTTP (issue #25)
  const seen = v.summary?.webScheme;
  const scheme = v.web ? (v.port === 80 ? "http" : "https") : seen || "https";
  const port = v.web && v.port && v.port !== 80 && v.port !== 443 ? ":" + v.port : "";
  openURL(`${scheme}://${host}${port}/`);
}

async function openSSH(id) {
  try { await call("OpenSSH", id); } catch (e) { toast(e.message || String(e), true); }
}

// Web or SSH for several switches at once (#39). Instant On cloud switches
// have neither, web-managed ones have no SSH. A short pause between them keeps
// the browser and the SSH client from dropping some.
async function openMany(ids, what) {
  const vs = ids.map((id) => (S.dash?.switches || []).find((v) => v.id === id)).filter((v) => v && v.host && !v.cloud && !(what === "ssh" && v.web));
  if (!vs.length) { toast(what === "ssh" ? "None of these switches is reached over SSH" : "None of these switches has a web interface", true); return; }
  if (vs.length > 10 && !(await askConfirm(what === "ssh" ? `Open ${vs.length} SSH sessions?` : `Open ${vs.length} browser tabs?`, "Open", false))) return;
  for (const v of vs) {
    what === "ssh" ? await openSSH(v.id) : openWeb(v.id);
    await new Promise((r) => setTimeout(r, 250));
  }
}

// ---------- clients: where is this MAC plugged in? ----------

async function renderClients() {
  $("#main").innerHTML = `<div class="page"><div class="head"><h1>Clients</h1>${siteSub()}<span class="grow"></span><button class="btn" id="clcsv" title="Export visible clients to CSV">${ICON.download}Export CSV</button></div>
    <div class="panel" style="padding:16px 18px">
      <div class="ifilter"><span class="searchbox">${ICON.search}<input type="search" id="macq" placeholder="Filter by MAC, vendor (e.g. audinate, yamaha, shure), switch, port or VLAN" value="${esc(S.macq || "")}" autofocus></span>
        <button class="btn" id="macgo">Find path</button></div>
      <p class="faint" style="font-size:13px;margin:10px 0 0">Each device is listed once with automatic offline MAC vendor detection. Click an address, or type one and press Find path, to see every switch that learned it.</p>
    </div>
    <div id="macpath"></div><div id="macres"><div class="panel"><div class="empty"><p>Reading the address tables…</p></div></div></div></div>`;
  let all = [];
  try { all = await call("Clients") || []; } catch (e) { toast(e.message, true); }
  if (S.site) { const ids = new Set(siteDash().switches.map((v) => v.id)); all = all.filter((h) => ids.has(h.switchId)); }
  const LIMIT = 1000;
  let lastHits = all;
  const list = () => {
    const raw = $("#macq").value.trim();
    S.macq = raw;
    const q = raw.toLowerCase();
    const qwords = q.split(/\s+/).filter(Boolean);
    const hex = q.replace(/[^0-9a-f]/g, "");
    const hits = !q ? all : all.filter((h) => {
      if (qwords.length === 1 && hex.length >= 2 && h.mac.replace(/:/g, "").includes(hex)) return true;
      const hay = [h.mac, h.mac.replace(/:/g, ""), h.vendor || "", h.switchName, h.port, h.portName || "", h.vlan || ""].join(" ").toLowerCase();
      return qwords.every((w) => {
        if (hay.includes(w)) return true;
        const whex = w.replace(/[^0-9a-f]/g, "");
        return whex.length >= 4 && /^[0-9a-f:.-]+$/i.test(w) && h.mac.replace(/:/g, "").includes(whex);
      });
    });
    lastHits = hits;
    if (!all.length) {
      $("#macres").innerHTML = `<div class="panel"><div class="empty"><h3>No addresses yet</h3><p>Address tables are read with every collection. Collect your switches once and the devices behind them show up here.</p></div></div>`;
      return;
    }
    if (!hits.length) {
      $("#macres").innerHTML = `<div class="panel"><div class="empty"><h3>Not found</h3><p>No switch has learned ${esc(raw)}. Address tables are read with every collection, so a device that was quiet for a few minutes may have aged out.</p></div></div>`;
      return;
    }
    const rows = hits.slice(0, LIMIT).map((h) => `<tr class="${h.edge ? "edge" : ""}">
      <td class="mono"><a onclick="macPath('${h.mac}')">${esc(h.mac)}</a></td>
      <td>${h.vendor ? vendorChip(h.vendor) : `<span class="faint">—</span>`}</td>
      <td><a data-go="#/switch/${h.switchId}/ports">${esc(h.switchName)}</a></td>
      <td class="mono">${esc(h.port)}${h.portName ? ` <span class="faint">${esc(h.portName)}</span>` : ""}</td>
      <td class="num">${esc(h.vlan || "")}</td>
      <td>${h.edge ? `<span class="ok">Edge port</span>${h.others ? ` <span class="faint">${h.others} more on this port</span>` : ""}` : `<span class="faint">Uplink to ${esc(h.uplink)}</span>`}</td>
      <td class="num faint">${h.seen > 1 ? h.seen : ""}</td></tr>`);
    $("#macres").innerHTML = `<div class="panel"><table><thead><tr><th>MAC address</th><th>Vendor</th><th>Switch</th><th>Port</th><th class="num">VLAN</th><th>Where</th><th class="num" title="Switches that learned this address">Seen on</th></tr></thead><tbody>${rows.join("")}</tbody></table>
      <div class="faint" style="padding:10px 16px;font-size:12.5px">${hits.length > LIMIT ? `Showing ${LIMIT} of ${hits.length} addresses. Type to narrow the list.` : `${hits.length} of ${all.length} addresses`}</div></div>`;
  };
  $("#macq").addEventListener("input", list);
  $("#macq").addEventListener("keydown", (e) => { if (e.key === "Enter") macPath($("#macq").value.trim()); });
  $("#macgo").onclick = () => macPath($("#macq").value.trim());
  $("#clcsv").onclick = () => {
    const headers = ["MAC Address", "Vendor", "Switch", "Port", "Port Name", "VLAN", "Where", "Seen On Switches"];
    const data = lastHits.map((h) => [h.mac, h.vendor || "", h.switchName, h.port, h.portName || "", h.vlan || "", h.edge ? "Edge port" : `Uplink to ${h.uplink || ""}`, h.seen || 1]);
    const suffix = S.site ? `-${csvSlug(siteLabel())}` : "";
    exportCSV(`clients${suffix}-${csvDateStamp()}.csv`, headers, data);
  };
  list();
}

// ---------- global config search (zero SSH — searches in-memory running-configs) ----------
let gcsTimer = null;
function renderConfigSearch() {
  const st = S.gcs || (S.gcs = { q: "", regex: false, hits: [] });
  const presets = ["vlan 20", "qos trust", "qos dscp-map", "igmp", "energy-efficient", "ntp", "snmp", "shutdown"];
  $("#main").innerHTML = `<div class="page">
    <div class="head"><h1>Configs</h1>${siteSub()}<span class="sub" id="gcscount"></span><span class="grow"></span>
      <button class="btn" id="gcscsv" title="Export matching config lines to CSV">${ICON.download}Export CSV</button></div>
    <div class="panel" style="padding:16px 18px;margin-bottom:16px">
      <div class="ifilter" style="flex-wrap:wrap;gap:10px">
        <span class="searchbox" style="flex:1;min-width:260px">${ICON.search}<input type="search" id="gcsq" placeholder="Search across all switches' running-config (e.g. vlan 20, dscp, igmp, ntp)…" value="${esc(st.q)}" autofocus></span>
        <label class="check" style="margin:0"><input type="checkbox" id="gcsre" ${st.regex ? "checked" : ""}> Regex</label>
        <button class="btn primary" id="gcsgo">Search</button>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:10px">
        <span class="faint" style="font-size:12px">Quick search:</span>
        ${presets.map((p) => `<button type="button" class="btn small" data-gpreset="${esc(p)}">${esc(p)}</button>`).join("")}
      </div>
      <p class="faint" style="font-size:12.5px;margin:8px 0 0">Searches cached running-configs in RAM across all collected switches with <b>0% SSH load</b>.</p>
    </div>
    <div id="gcsres"></div>
  </div>`;

  const highlightLine = (text, q, useRe) => {
    const safe = esc(text);
    if (!q) return safe;
    try {
      const re = useRe ? new RegExp(q, "gi") : new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
      return text.replace(re, (m) => `\u0000${m}\u0001`).split("\u0000").map((part, i) => {
        if (i === 0) return esc(part);
        const [hit, rest] = part.split("\u0001");
        return `<mark>${esc(hit)}</mark>${esc(rest || "")}`;
      }).join("");
    } catch { return safe; }
  };

  const runSearch = async () => {
    const q = ($("#gcsq")?.value || "").trim();
    const useRe = !!$("#gcsre")?.checked;
    st.q = q;
    st.regex = useRe;
    const box = $("#gcsres"), cnt = $("#gcscount");
    if (!box) return;
    if (!q) {
      st.hits = [];
      if (cnt) cnt.textContent = "";
      box.innerHTML = `<div class="panel"><div class="empty"><h3>Search all switch configurations</h3><p>Type a keyword or click a quick preset above to find matching lines across every switch instantly.</p></div></div>`;
      return;
    }
    try {
      const siteArg = S.site === NO_SITE ? "__none__" : (S.site || "");
      const hits = await call("SearchConfigs", q, useRe, siteArg) || [];
      if (($("#gcsq")?.value || "").trim() !== q) return;
      st.hits = hits;
      const totalMatches = hits.reduce((a, h) => a + (h.totalLines || 0), 0);
      if (cnt) cnt.textContent = hits.length ? `${totalMatches} line${totalMatches === 1 ? "" : "s"} in ${switchesWord(hits.length)}` : "0 matches";
      if (!hits.length) {
        box.innerHTML = `<div class="panel"><div class="empty"><h3>No matches for “${esc(q)}”</h3><p>No collected running-config${S.site ? " at " + esc(siteLabel()) : ""} contains that text.</p></div></div>`;
        return;
      }
      box.innerHTML = hits.map((h) => `<section class="panel" style="margin-bottom:12px">
        <h2 style="font-size:14.5px">
          <a data-go="#/switch/${h.switchId}/config/${encodeURIComponent(q)}" style="color:inherit">${esc(h.switchName)}</a>
          <span class="faint mono" style="font-size:12.5px;margin-left:8px">${esc(h.host)}</span>
          ${h.family ? `<span class="tag" style="margin-left:6px">${esc(h.family)}</span>` : ""}
          ${h.site ? `<span class="tag" style="margin-left:4px">${esc(h.site)}</span>` : ""}
          <span class="grow"></span>
          <span class="faint" style="font-size:12.5px;font-weight:400;margin-right:8px">${h.totalLines} match${h.totalLines === 1 ? "" : "es"}${h.totalLines > h.lines.length ? ` (showing ${h.lines.length})` : ""}</span>
          <a class="btn small" data-go="#/switch/${h.switchId}/config/${encodeURIComponent(q)}">Open Config →</a>
        </h2>
        <pre class="code mono" style="margin:0;border:0;border-radius:0;max-height:260px">${h.lines.map((l) => `<span class="faint" style="display:inline-block;min-width:44px;user-select:none">${String(l.line).padStart(4, " ")} │ </span>${highlightLine(l.text, q, useRe)}`).join("\n")}</pre>
      </section>`).join("");
    } catch (e) {
      if (cnt) cnt.textContent = "";
      box.innerHTML = `<div class="msg err">${esc(e.message)}</div>`;
    }
  };

  $("#gcsq").addEventListener("input", () => {
    if (gcsTimer) clearTimeout(gcsTimer);
    gcsTimer = setTimeout(runSearch, 160);
  });
  $("#gcsq").addEventListener("keydown", (e) => { if (e.key === "Enter") { if (gcsTimer) clearTimeout(gcsTimer); runSearch(); } });
  $("#gcsre").onchange = runSearch;
  $("#gcsgo").onclick = runSearch;
  $("#gcscsv").onclick = () => {
    const headers = ["Switch", "Address", "Site", "Family", "Line", "Config Line"];
    const rows = [];
    for (const h of st.hits || []) for (const l of h.lines || []) rows.push([h.switchName, h.host, h.site || "", h.family || "", l.line, l.text]);
    exportCSV(`config-search-${csvSlug(st.q || "results")}-${csvDateStamp()}.csv`, headers, rows);
  };
  for (const b of $$("[data-gpreset]")) {
    b.onclick = () => { $("#gcsq").value = b.dataset.gpreset; runSearch(); };
  }
  runSearch();
}

// ---------- every port of every switch (#33) ----------
function renderAllPorts() {
  const f = S.apf || (S.apf = { q: "", status: "", speed: "" });
  const speeds = [...new Set(siteDash().switches.flatMap((v) => (v.summary?.ports || []).map((p) => p.speed)).filter(Boolean))].sort();
  $("#main").innerHTML = `<div class="page"><div class="head"><h1>Ports</h1>${siteSub()}<span class="grow"></span><button class="btn" onclick="exportAllPortsCSV()" title="Export visible ports to CSV">${ICON.download}Export CSV</button></div>
    <div class="panel" style="padding:14px 18px;margin-bottom:16px"><div class="ifilter">
      <span class="searchbox">${ICON.search}<input type="search" id="apq" placeholder="Search port, name, switch, MAC, vendor (e.g. audinate, yamaha), speed…" value="${esc(f.q)}" autofocus title="Switch, port, description, speed, vendor (e.g. audinate, yamaha, shure), or client MAC"></span>
      <select id="aps"><option value="">Any status</option>${["Up", "Down", "Disabled"].map((v) => `<option ${f.status === v ? "selected" : ""}>${v}</option>`).join("")}</select>
      <select id="apv"><option value="">Any speed</option>${speeds.map((v) => `<option ${f.speed === v ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></div>
      <p class="faint" style="font-size:13px;margin:10px 0 0">Every port of every switch, from the last time each switch was read. Click a switch to open its Ports tab.</p></div>
    <div id="apres"></div></div>`;
  $("#apq").addEventListener("input", (e) => { f.q = e.target.value; allPortRows(); });
  $("#aps").onchange = (e) => { f.status = e.target.value; allPortRows(); };
  $("#apv").onchange = (e) => { f.speed = e.target.value; allPortRows(); };
  allPortRows();
  call("Clients").then((cls) => {
    const m = new Map();
    for (const h of cls || []) {
      const k = `${h.switchId}::${h.port}`;
      if (!m.has(k)) m.set(k, []);
      m.get(k).push({ mac: h.mac, vendor: h.vendor || "" });
    }
    S.portClientMap = m;
    if (S.route[0] === "ports") allPortRows(true);
  }).catch(() => {});
}
function allPortRows(noMacFetch) {
  const box = $("#apres");
  if (!box) return;
  const f = S.apf, q = f.q.trim().toLowerCase(), qwords = q.split(/\s+/).filter(Boolean), LIMIT = 1500;
  if (!noMacFetch) scheduleMacLookup(f.q, "ports");
  const tok = extractMacToken(f.q);
  const macBySP = new Map();
  if (tok && S.macSearch?.token === tok.clean) {
    for (const h of effectiveMacHits()) {
      const k = `${h.switchId}::${h.port}`;
      if (!macBySP.has(k)) macBySP.set(k, []);
      macBySP.get(k).push(h);
    }
  }
  const clientMap = S.portClientMap || new Map();
  const all = [];
  for (const v of siteDash().switches) for (const p of v.summary?.ports || []) all.push([v, p]);
  const hits = all.filter(([v, p]) => {
    const [, label] = portState(p);
    if (f.status && label !== f.status) return false;
    if (f.speed && p.speed !== f.speed) return false;
    if (!qwords.length) return true;
    const spKey = `${v.id}::${p.name}`;
    const cls = clientMap.get(spKey) || [];
    const clientHay = cls.map((c) => `${c.vendor} ${c.mac} ${c.mac.replace(/:/g, "")}`).join(" ");
    const hay = [v.name, v.summary?.hostname, v.host, p.name, p.description, label, p.speed, p.type, p.trunk, clientHay].join(" ").toLowerCase();
    const macs = macBySP.get(spKey);
    return qwords.every((w) => hay.includes(w) || (macs?.length && tok && w === tok.raw.toLowerCase()));
  });
  if (!all.length) { box.innerHTML = `<div class="panel"><div class="empty"><h3>No ports yet</h3><p>Ports show up here once switches have been read.</p></div></div>`; return; }
  box.innerHTML = `<div class="panel"><div class="fwscroll" style="max-height:calc(100vh - 290px)"><table><thead><tr><th>Switch</th><th>Port</th><th>Name</th><th>Status</th><th>Speed</th><th>Type</th></tr></thead><tbody>
    ${hits.slice(0, LIMIT).map(([v, p]) => {
      const [c, label, cls] = portState(p);
      const spKey = `${v.id}::${p.name}`;
      const macs = macBySP.get(spKey) || [];
      const clients = clientMap.get(spKey) || [];
      let badge = "";
      if (macs.length) {
        const vTxt = macs[0].vendor ? ` · ${macs[0].vendor}` : "";
        badge = ` <span class="tag mono" style="margin-left:6px;color:var(--up);border-color:rgba(74,222,128,.35);background:rgba(74,222,128,.1)" title="${esc(macs.map((m) => m.mac + (m.vendor ? " (" + m.vendor + ")" : "")).join(", "))}">MAC ${esc(macs[0].mac)}${esc(vTxt)}${macs.length > 1 ? ` +${macs.length - 1}` : ""}</span>`;
      } else if (clients.length) {
        const uniqV = [...new Set(clients.map((x) => x.vendor).filter(Boolean))];
        const matchedV = qwords.length ? uniqV.find((vn) => qwords.some((w) => vn.toLowerCase().includes(w))) : "";
        const pickV = matchedV || (uniqV.length === 1 ? uniqV[0] : "");
        if (pickV) {
          const tip = clients.map((x) => x.mac + (x.vendor ? ` (${x.vendor})` : "")).join(", ");
          badge = ` <span style="margin-left:6px" title="${esc(tip)}">${vendorChip(pickV, true)}${uniqV.length > 1 ? ` <span class="faint" style="font-size:11px">+${uniqV.length - 1}</span>` : ""}</span>`;
        }
      }
      return `<tr class="click" data-go="#/switch/${v.id}/ports/${encodeURIComponent(p.name)}"><td><a data-go="#/switch/${v.id}/ports/${encodeURIComponent(p.name)}">${esc(v.summary?.hostname || v.name || v.host)}</a></td><td class="mono">${esc(p.name)}${p.trunk ? ` <span class="faint">${esc(p.trunk)}</span>` : ""}</td>
        <td class="pname">${p.description ? `<span class="nogo" title="Click to copy" onclick="event.stopPropagation();copyText(this.textContent)">${esc(p.description)}</span>` : ""}${badge}</td>
        <td class="${cls}"><span class="ledkey" style="color:inherit;font-size:inherit"><span><i class="${c}"></i>${label}</span></span></td><td>${esc(p.speed)}</td><td>${esc(p.type)}</td></tr>`;
    }).join("") || `<tr><td colspan="6" class="faint" style="text-align:center;padding:18px">No port matches</td></tr>`}</tbody></table></div>
    <div class="faint" style="padding:10px 16px;font-size:12.5px">${hits.length > LIMIT ? `Showing ${LIMIT} of ${hits.length} ports. Type to narrow the list.` : `${hits.length} of ${all.length} ports`}</div></div>`;
  S.apLastHits = hits;
}
function exportAllPortsCSV() {
  const hits = S.apLastHits || [];
  const clientMap = S.portClientMap || new Map();
  const headers = ["Switch", "Address", "Site", "Port", "Trunk", "Description", "Status", "Speed", "Type", "Vendors"];
  const data = hits.map(([v, p]) => {
    const [, label] = portState(p);
    const clients = clientMap.get(`${v.id}::${p.name}`) || [];
    const vendors = [...new Set(clients.map((c) => c.vendor).filter(Boolean))].join("; ");
    return [v.summary?.hostname || v.name || v.host, v.host, v.site || "", p.name, p.trunk || "", p.description || "", label, p.speed || "", p.type || "", vendors];
  });
  const suffix = S.site ? `-${csvSlug(siteLabel())}` : "";
  exportCSV(`ports${suffix}-${csvDateStamp()}.csv`, headers, data);
}

// Every switch that learned one address: the edge port first, then the uplinks on the way.
async function macPath(q) {
  const box = $("#macpath");
  if (!box) return;
  if (q.replace(/[^0-9a-f]/gi, "").length < 4) { box.innerHTML = `<p class="faint">Type at least four hex digits of the address.</p>`; return; }
  let hits;
  try { hits = await call("FindMAC", q) || []; } catch (e) { toast(e.message, true); return; }
  if (S.site) { const ids = new Set(siteDash().switches.map((v) => v.id)); hits = hits.filter((h) => ids.has(h.switchId)); }
  if (!hits.length) { box.innerHTML = `<div class="panel"><div class="empty"><h3>Not found</h3><p>No switch has learned ${esc(q)}.</p></div></div>`; return; }
  const rows = hits.map((h) => `<tr class="${h.edge ? "edge" : ""}">
    <td class="mono">${esc(h.mac)}</td>
    <td>${h.vendor ? vendorChip(h.vendor) : `<span class="faint">—</span>`}</td>
    <td><a data-go="#/switch/${h.switchId}/ports">${esc(h.switchName)}</a></td>
    <td class="mono">${esc(h.port)}${h.portName ? ` <span class="faint">${esc(h.portName)}</span>` : ""}</td>
    <td class="num">${esc(h.vlan || "")}</td>
    <td>${h.edge ? `<span class="ok">Edge port</span>${h.others ? ` <span class="faint">${h.others} more on this port</span>` : ""}` : `<span class="faint">Uplink to ${esc(h.uplink)}</span>`}</td></tr>`);
  box.innerHTML = `<section class="panel" style="margin-bottom:18px"><h2>Path of ${esc(hits[0].mac)}${hits[0].vendor ? ` <span style="margin-left:8px">${vendorChip(hits[0].vendor)}</span>` : ""}<span class="grow"></span><button class="btn small" onclick="$('#macpath').innerHTML=''">Close</button></h2>
    <table><thead><tr><th>MAC address</th><th>Vendor</th><th>Switch</th><th>Port</th><th class="num">VLAN</th><th>Where</th></tr></thead><tbody>${rows.join("")}</tbody></table></section>`;
  box.scrollIntoView({ block: "nearest" });
}

async function renderVLANs(soft) {
  // only the selected site's switches: they're the ones the editors below may change
  const data = siteOnly(await call("VLANOverview"));
  data.forEach((s) => { s.vlans = s.vlans || []; });
  S.vlanData = data;
  if (soft && (S.modalOpen || S.route[0] !== "vlans")) return;
  if (!data.length) {
    $("#main").innerHTML = `<div class="page"><div class="head"><h1>VLANs</h1>${siteSub()}</div><div class="panel"><div class="empty"><h3>No VLAN data yet</h3><p>VLANs appear here once ${S.site ? "this site's " : ""}switches have been collected.</p></div></div></div>`;
    return;
  }
  const scroll = $("#vlmx") ? [$("#vlmx").scrollLeft, $("#vlmx").scrollTop] : null;
  const canEdit = data.some((s) => s.editable);
  const ids = [...new Set(data.flatMap((s) => s.vlans.map((v) => v.id)))].sort((a, b) => a - b);
  const rows = ids.map((id) => {
    const { common, names } = commonName(data, id);
    const descs = [...new Set(data.map((s) => s.vlans.find((x) => x.id === id)?.description || "").filter(Boolean))];
    const descHint = descs.length && (!common || common.toLowerCase() === "vlan" + id || !descs.some((d) => d.toLowerCase() === common.toLowerCase())) ? descs[0] : "";
    const igKnown = data.filter((s) => s.vlans.some((x) => x.id === id && x.igmpKnown));
    const igOn = igKnown.filter((s) => s.vlans.find((x) => x.id === id)?.igmpSnooping);
    const qOn = igKnown.filter((s) => s.vlans.find((x) => x.id === id)?.igmpQuerier);
    const staticSws = data.filter((s) => (s.vlans.find((x) => x.id === id)?.igmpStaticGroups || []).length > 0);
    const isMcastVlan = id !== 1 && (igOn.length > 0 || qOn.length > 0 || isAudioVLANName(`${common} ${descHint}`));
    const cells = data.map((s) => {
      const v = s.vlans.find((x) => x.id === id);
      if (!v) return `<td class="faint">·</td>`;
      const n = (v.untagged?.length || 0) + (v.tagged?.length || 0);
      const diff = v.name && common && v.name !== common;
      const missingIgmpOnSwitch = isMcastVlan && n > 0 && v.igmpKnown && !v.igmpSnooping && igOn.length > 0;
      const stNote = v.igmpStaticGroups?.length ? `, static-group: ${v.igmpStaticGroups.join(",")}` : "";
      const igTip = v.igmpKnown ? (v.igmpSnooping ? (v.igmpQuerier ? ", IGMP+Querier" : ", IGMP On") : ", ⚠️ IGMP Off (flooding)") : "";
      return `<td><a class="cellv ${missingIgmpOnSwitch || diff ? "diff" : "has"}" data-go="#/switch/${s.id}/vlans" title="${esc(vlanNameLabel(v))}: ${v.untagged?.length || 0} untagged, ${v.tagged?.length || 0} tagged${diff ? " (name differs)" : ""}${igTip}${esc(stNote)}">${n || "–"}</a></td>`;
    }).join("");
    const mism = Object.keys(names).length > 1;
    let igTag = "";
    if (igOn.length > 0 || qOn.length > 0) {
      const partial = igOn.length < igKnown.length;
      const dupQ = qOn.length > 1;
      const cls = (partial || dupQ || qOn.length === 0) ? (partial || dupQ ? "warning" : "info") : "okchip";
      const qTxt = qOn.length > 1 ? ` · ⚠ ${qOn.length}Q` : qOn.length === 1 ? " · Q" : "";
      const tip = [
        `IGMP Snooping aktif di ${igOn.length} dari ${igKnown.length} switch`,
        partial ? `(${igKnown.length - igOn.length} switch masih IGMP Off — klik untuk optimasi NDI/Multicast!)` : "",
        dupQ ? `⚠️ Ada ${qOn.length} IGMP Querier sekaligus (${qOn.map((s) => s.name).join(", ")}) — sebaiknya hanya 1 Core!` : qOn.length === 1 ? `Querier: ${qOn[0].name}` : "Belum ada IGMP Querier",
      ].filter(Boolean).join(" · ");
      igTag = ` <span class="sev ${cls}" style="cursor:pointer" onclick="openNDIMulticastModal(${id})" title="${esc(tip)}">IGMP ${igOn.length}/${igKnown.length}${qTxt}</span>`;
    } else if (igKnown.length > 0 && id !== 1 && isAudioVLANName(`${common} ${descHint}`)) {
      igTag = ` <span class="sev warning" style="cursor:pointer" onclick="openNDIMulticastModal(${id})" title="NDI/Audio/Multicast VLAN has IGMP Snooping off on all ${igKnown.length} switches — click to configure">IGMP Off</span>`;
    }
    if (staticSws.length > 0) {
      const sapSws = staticSws.filter((s) => (s.vlans.find((x) => x.id === id)?.igmpStaticGroups || []).includes("239.255.255.255"));
      const nonSapSws = staticSws.filter((s) => (s.vlans.find((x) => x.id === id)?.igmpStaticGroups || []).some((g) => g !== "239.255.255.255"));
      if (sapSws.length > 0) {
        igTag += ` <span class="sev info" style="cursor:pointer" onclick="openFleetDanteModal(${id})" title="Audinate AES67 SAP Discovery (239.255.255.255) aktif pada: ${esc(sapSws.map((s) => s.name).join(", "))}">📢 AES67 SAP</span>`;
      }
      if (nonSapSws.length > 0) {
        const stTip = nonSapSws.map((s) => `${s.name}: ${(s.vlans.find((x) => x.id === id)?.igmpStaticGroups || []).filter((g) => g !== "239.255.255.255").join(", ")}`).join(" | ");
        igTag += ` <span class="sev warning" style="cursor:pointer" onclick="openNDIMulticastModal(${id})" title="Static IGMP group aktif (${esc(stTip)}) — klik untuk periksa">📌 static-group</span>`;
      }
    }
    const isDanteRow = id !== 1 && isDanteVLAN(`${common} ${descHint}`);
    const del = id !== 1 && data.some((s) => s.editable && s.vlans.some((x) => x.id === id));
    const quickBtn = isDanteRow
      ? `<button class="btn small" onclick="openFleetDanteModal(${id})" title="Atur profil Audinate Dante AV (QoS, Queue, IGMP, AES67 SAP, EEE) pada VLAN ${id}">🎵 Dante</button> `
      : (isMcastVlan || staticSws.length ? `<button class="btn small" onclick="openNDIMulticastModal(${id})" title="Optimalkan IGMP Snooping &amp; Querier pada VLAN ${id}">🎬 NDI</button> ` : "");
    const edit = canEdit ? `<td style="text-align:right;white-space:nowrap">${quickBtn}<button class="btn small" onclick="openNetVLAN(${id})">Edit</button>${del ? ` <button class="btn small danger" onclick="openNetVLANDelete(${id})">Delete</button>` : ""}</td>` : "";
    return `<tr><td><span class="mono">${id}</span> ${esc(common)}${descHint ? ` <span class="faint">(${esc(descHint)})</span>` : ""}${mism ? ` <span class="sev warning" title="${esc(Object.keys(names).join(", "))}">names differ</span>` : ""}${igTag}</td>${cells}${edit}</tr>`;
  });
  $("#main").innerHTML = `<div class="page"><div class="head"><h1>VLANs</h1>${siteSub()}<span class="sub">${ids.length} across ${plural(data.length, "switch").replace("switchs", "switches")}</span><span class="grow"></span>
      ${canEdit ? `<button class="btn" onclick="openFleetDanteModal()" title="Terapkan standar Audinate Dante AV (QoS DSCP 56/46/8, Strict Queue, IGMP, AES67 SAP, No EEE) ke banyak switch sekaligus">🎵 Dante AV Profile</button>` : ""}
      ${canEdit ? `<button class="btn" onclick="openNDIMulticastModal()" title="Optimalkan IGMP Snooping, 1 Core Querier &amp; bersihkan static-group untuk NDI / Multimedia di semua switch">🎬 NDI Multicast Profile</button>` : ""}
      <button class="btn" onclick="exportVLANMatrixCSV()" title="Export VLAN matrix to CSV">${ICON.download}Export CSV</button>
      ${canEdit ? `<button class="btn primary" onclick="openNetVLAN()">${ICON.plus}New VLAN</button>` : ""}</div>
    <p class="muted" style="margin-top:-6px">Each cell shows how many ports carry the VLAN on that switch. Click one to edit it there${canEdit ? ", or use Edit to change the VLAN on every switch at once" : ""}.</p>
    <div class="panel vlmx" id="vlmx" title=""><table class="matrix"><thead><tr><th>VLAN</th>${data.map((s) => `<th><a data-go="#/switch/${s.id}/vlans" style="color:inherit" title="${esc(s.family)}${s.editable ? "" : ": VLANs " + esc(s.readOnly)}">${esc(s.name)}</a></th>`).join("")}${canEdit ? "<th></th>" : ""}</tr></thead><tbody>${rows.join("")}</tbody></table></div></div>`;
  if (scroll) [$("#vlmx").scrollLeft, $("#vlmx").scrollTop] = scroll;
  dragPan($("#vlmx"));
}

function exportVLANMatrixCSV() {
  const data = S.vlanData || [];
  if (!data.length) return;
  const ids = [...new Set(data.flatMap((s) => s.vlans.map((v) => v.id)))].sort((a, b) => a - b);
  const headers = ["VLAN ID", "Name", "IGMP Snooping On", "IGMP Querier", ...data.map((s) => s.name)];
  const rows = ids.map((id) => {
    const { common } = commonName(data, id);
    const igKnown = data.filter((s) => s.vlans.some((x) => x.id === id && x.igmpKnown));
    const igOn = igKnown.filter((s) => s.vlans.find((x) => x.id === id)?.igmpSnooping).length;
    const qOn = igKnown.filter((s) => s.vlans.find((x) => x.id === id)?.igmpQuerier).length;
    const cells = data.map((s) => {
      const v = s.vlans.find((x) => x.id === id);
      if (!v) return "";
      const u = v.untagged?.length || 0, t = v.tagged?.length || 0;
      const ig = v.igmpKnown ? (v.igmpSnooping ? (v.igmpQuerier ? " [IGMP+Q]" : " [IGMP]") : " [no IGMP]") : "";
      return `${u}U/${t}T${ig}`;
    });
    return [id, common, igKnown.length ? `${igOn}/${igKnown.length}` : "", qOn || "", ...cells];
  });
  const suffix = S.site ? `-${csvSlug(siteLabel())}` : "";
  exportCSV(`vlans${suffix}-${csvDateStamp()}.csv`, headers, rows);
}

// Hold the middle mouse button (or Space with the left one) and drag to pan a
// wide table in any direction (#39); the wheel keeps scrolling up and down,
// Shift+wheel sideways.
let panSpace = false;
addEventListener("keydown", (e) => { if (e.code === "Space" && e.target === document.body && document.querySelector("[data-pan]")) { panSpace = true; e.preventDefault(); } });
addEventListener("keyup", (e) => { if (e.code === "Space") panSpace = false; });
function dragPan(el) {
  if (!el || el.dataset.pan) return;
  el.dataset.pan = "1";
  el.addEventListener("mousedown", (e) => {
    if (!(e.button === 1 || (e.button === 0 && panSpace))) return;
    e.preventDefault();
    const x = e.clientX, y = e.clientY, l = el.scrollLeft, t = el.scrollTop;
    el.classList.add("panning");
    const move = (ev) => { el.scrollLeft = l - (ev.clientX - x); el.scrollTop = t - (ev.clientY - y); };
    const up = () => { el.classList.remove("panning"); removeEventListener("mousemove", move); removeEventListener("mouseup", up); };
    addEventListener("mousemove", move);
    addEventListener("mouseup", up);
  });
  // no autoscroll circle or paste on middle click
  el.addEventListener("auxclick", (e) => { if (e.button === 1) e.preventDefault(); });
}

// With all sites shown, the multi-switch editors mark each switch's site and
// warn when the change spans several, since one VLAN ID can mean different things per site.
function siteOfId(id) { return siteOf((S.dash?.switches || []).find((v) => v.id === id)); }
const siteTag = (id) => (!S.site && siteNames().length > 1 ? ` <span class="tag">${esc(siteOfId(id) || "No site")}</span>` : "");
function sitesNote(ids) {
  if (S.site) return `<div class="muted" style="font-size:13px;margin-bottom:8px">Only switches on site <b style="color:var(--text)">${esc(siteLabel())}</b> are listed.</div>`;
  const n = new Set(ids.map((id) => siteOfId(id) || NO_SITE)).size;
  return n > 1 ? `<div class="msg warnm" style="margin-bottom:10px">These switches are on ${n} sites, and a VLAN ID can mean something different on each. Pick a site in the sidebar to change only that site.</div>` : "";
}

// ---------- network-wide VLAN editor ----------
// The VLAN's name and which switches carry it are set once; each switch then
// gets the create, rename or delete it needs. Port membership differs per
// switch and stays on each switch's VLANs tab.
function netVLANPlan(s, id, name, want, save, igmpMode) {
  const v = (s.vlans || []).find((x) => x.id === id);
  const igmp = igmpMode === "on" ? true : igmpMode === "off" ? false : undefined;
  if (want && !v) {
    const ch = { action: "create", id, name, save };
    if (igmp !== undefined) ch.igmpSnooping = igmp;
    return ch;
  }
  if (!want && v) return { action: "delete", id, save };
  if (want && v) {
    const rename = !!(name && v.name !== name);
    const igmpChg = igmp !== undefined && (!v.igmpKnown || !!v.igmpSnooping !== igmp);
    if (rename || igmpChg) {
      const ch = { action: "update", id, save };
      if (rename) ch.name = name;
      if (igmpChg) ch.igmpSnooping = igmp;
      return ch;
    }
  }
  return null;
}

function netVLANLabel(s, ch) {
  if (!ch) return `<span class="faint">no change</span>`;
  if (ch.action === "create") return `<span class="sev okchip">add${ch.igmpSnooping === true ? " + IGMP" : ""}</span>`;
  if (ch.action === "update") {
    const parts = [];
    if (ch.name) parts.push("rename");
    if (ch.igmpSnooping === true) parts.push("IGMP on");
    if (ch.igmpSnooping === false) parts.push("IGMP off");
    if (ch.igmpQuerier === true) parts.push("Querier on");
    if (ch.igmpQuerier === false) parts.push("Querier off");
    if (ch.removeStaticGroups?.length) parts.push(`-static (${ch.removeStaticGroups.length})`);
    return `<span class="sev info">${esc(parts.join(" + ") || "update")}</span>`;
  }
  const v = s.vlans.find((x) => x.id === ch.id);
  const n = (v?.untagged?.length || 0) + (v?.tagged?.length || 0);
  return `<span class="sev critical">remove</span>${n ? ` <span class="faint" style="font-size:12px">from ${plural(n, "port")}</span>` : ""}`;
}

function openNetVLAN(id) {
  const data = S.vlanData || [];
  const isNew = !id;
  const common = isNew ? "" : commonName(data, id).common;
  const has = (s, vid) => (s.vlans || []).some((x) => x.id === vid);
  const want = {};
  for (const s of data) want[s.id] = isNew ? s.editable : has(s, id);
  const m = modal(`<h2>${isNew ? "New VLAN on several switches" : `VLAN ${id} on all switches`}${S.site ? ` at ${esc(siteLabel())}` : ""}</h2><div class="body">
    ${sitesNote(data.map((s) => s.id))}
    <div class="row"><label class="f" style="flex:0 0 120px"><span>VLAN ID</span><input type="number" id="nvid" min="1" max="4094" value="${id || ""}" ${isNew ? "" : "disabled"}></label>
      <label class="f"><span>Name</span><input type="text" id="nvname" maxlength="32" value="${esc(common)}" placeholder="${isNew ? "" : "leave empty to keep each switch's name"}"></label>
      <label class="f" style="flex:0 0 185px"><span>IGMP Snooping</span><select id="nvigmp"><option value="">Keep unchanged</option><option value="on">Enable IGMP Snooping</option><option value="off">Disable IGMP Snooping</option></select></label></div>
    <div class="muted" style="font-size:13px;margin-bottom:8px">Tick the switches that should carry this VLAN. Ports stay as they are; set port membership on each switch's VLANs tab.</div>
    <table><thead><tr><th style="width:28px"><input type="checkbox" id="nvall" title="All switches that can be changed"></th><th>Switch</th><th>Now</th><th>Change</th></tr></thead><tbody id="nvrows"></tbody></table>
    <div style="height:14px"></div><label class="check"><input type="checkbox" id="nvsave" ${S.saveMem === false ? "" : "checked"} data-savemem> Save to startup config (write memory)</label>
    <div id="nverr"></div></div>
    <div class="foot"><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="nvprev">Review changes</button></div>`, true);
  const vid = () => +$("#nvid", m).value;
  const plans = () => {
    const name = $("#nvname", m).value.trim(), save = $("#nvsave", m).checked, igmpMode = $("#nvigmp", m).value;
    return data.map((s) => ({ s, ch: s.editable && vid() ? netVLANPlan(s, vid(), name, want[s.id], save, igmpMode) : null }));
  };
  const draw = () => {
    const v = vid();
    $("#nvrows", m).innerHTML = plans().map(({ s, ch }) => {
      const cur = (s.vlans || []).find((x) => x.id === v);
      const locked = !s.editable || (v === 1 && cur); // VLAN 1 can't be deleted
      const igNote = cur && cur.igmpKnown ? (cur.igmpSnooping ? ` <span class="sev info" style="font-size:11px">IGMP${cur.igmpQuerier ? "+Q" : ""}</span>` : ` <span class="faint" style="font-size:11px">no IGMP</span>`) : "";
      const now = cur ? (cur.name ? esc(cur.name) : `<span class="faint">no name</span>`) + igNote : `<span class="faint">not present</span>`;
      return `<tr><td><input type="checkbox" data-s="${s.id}" ${want[s.id] ? "checked" : ""} ${locked ? "disabled" : ""}></td>
        <td>${esc(s.name)} <span class="faint" style="font-size:12px">${esc(s.family)}</span>${siteTag(s.id)}${s.online ? "" : ` <span class="sev warning">offline</span>`}</td>
        <td>${v ? now : ""}</td><td>${s.editable ? (v ? netVLANLabel(s, ch) : "") : `<span class="faint" style="font-size:12px">VLANs ${esc(s.readOnly)}</span>`}</td></tr>`;
    }).join("");
    const ed = data.filter((s) => s.editable);
    $("#nvall", m).checked = ed.length > 0 && ed.every((s) => want[s.id]);
  };
  $("#nvrows", m).addEventListener("change", (e) => {
    const c = e.target.closest("[data-s]");
    if (c) { want[c.dataset.s] = c.checked; draw(); }
  });
  $("#nvall", m).onchange = (e) => {
    for (const s of data) if (s.editable && !(vid() === 1 && has(s, 1))) want[s.id] = e.target.checked;
    draw();
  };
  $("#nvid", m).oninput = () => {
    for (const s of data) want[s.id] = s.editable; // a new VLAN goes on every switch that can take it
    draw();
  };
  $("#nvname", m).oninput = draw;
  $("#nvigmp", m).onchange = draw;
  $("#nvsave", m).onchange = draw;
  $("#nvprev", m).onclick = async () => {
    const err = (t) => { $("#nverr", m).innerHTML = `<div class="msg err">${esc(t)}</div>`; };
    const v = vid();
    if (!(v >= 1 && v <= 4094)) return err("VLAN ID must be 1-4094.");
    if (isNew && data.some((s) => has(s, v))) return err(`VLAN ${v} already exists on some switches. Close this and use Edit on its row instead.`);
    const todo = plans().filter((p) => p.ch);
    if (!todo.length) return err("Nothing changed.");
    const b = $("#nvprev", m);
    b.disabled = true;
    const previews = await Promise.all(todo.map(async (p) => {
      try { return { ...p, cmds: await call("PreviewVLAN", p.s.id, p.ch) }; } catch (e) { return { ...p, error: e.message }; }
    }));
    netVLANReview(v, previews);
  };
  draw();
}

// Deletes a VLAN from the ticked switches. Only switches that carry it and can
// be changed are offered; the review step is the same as for edits.
function openNetVLANDelete(id) {
  const data = (S.vlanData || []).filter((s) => (s.vlans || []).some((x) => x.id === id));
  const name = commonName(data, id).common;
  const pick = {};
  for (const s of data) pick[s.id] = s.editable;
  const m = modal(`<h2>Delete VLAN ${id}${name ? ` (${esc(name)})` : ""}${S.site ? ` at ${esc(siteLabel())}` : ""}</h2><div class="body">
    ${sitesNote(data.map((s) => s.id))}
    <div class="muted" style="font-size:13px;margin-bottom:8px">Tick the switches to delete this VLAN from. Ports that carry it lose it.</div>
    <table><thead><tr><th style="width:28px"><input type="checkbox" id="ndall" title="All switches that can be changed"></th><th>Switch</th><th>Name</th><th>Ports</th></tr></thead><tbody id="ndrows"></tbody></table>
    <div style="height:14px"></div><label class="check"><input type="checkbox" id="ndsave" ${S.saveMem === false ? "" : "checked"} data-savemem> Save to startup config (write memory)</label>
    <div id="nderr"></div></div>
    <div class="foot"><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn danger" id="ndprev">Review changes</button></div>`, true);
  const draw = () => {
    $("#ndrows", m).innerHTML = data.map((s) => {
      const v = s.vlans.find((x) => x.id === id);
      const n = (v.untagged?.length || 0) + (v.tagged?.length || 0);
      return `<tr><td><input type="checkbox" data-s="${s.id}" ${pick[s.id] ? "checked" : ""} ${s.editable ? "" : "disabled"}></td>
        <td>${esc(s.name)} <span class="faint" style="font-size:12px">${esc(s.family)}</span>${siteTag(s.id)}${s.online ? "" : ` <span class="sev warning">offline</span>`}</td>
        <td>${v.name ? esc(v.name) : `<span class="faint">no name</span>`}</td>
        <td>${s.editable ? (n ? plural(n, "port") : `<span class="faint">none</span>`) : `<span class="faint" style="font-size:12px">VLANs ${esc(s.readOnly)}</span>`}</td></tr>`;
    }).join("");
    const ed = data.filter((s) => s.editable);
    $("#ndall", m).checked = ed.length > 0 && ed.every((s) => pick[s.id]);
  };
  $("#ndrows", m).addEventListener("change", (e) => {
    const c = e.target.closest("[data-s]");
    if (c) { pick[c.dataset.s] = c.checked; draw(); }
  });
  $("#ndall", m).onchange = (e) => {
    for (const s of data) if (s.editable) pick[s.id] = e.target.checked;
    draw();
  };
  $("#ndprev", m).onclick = async () => {
    const save = $("#ndsave", m).checked;
    const todo = data.filter((s) => s.editable && pick[s.id]).map((s) => ({ s, ch: { action: "delete", id, save } }));
    if (!todo.length) { $("#nderr", m).innerHTML = `<div class="msg err">Tick at least one switch.</div>`; return; }
    $("#ndprev", m).disabled = true;
    const previews = await Promise.all(todo.map(async (p) => {
      try { return { ...p, cmds: await call("PreviewVLAN", p.s.id, p.ch) }; } catch (e) { return { ...p, error: e.message }; }
    }));
    netVLANReview(id, previews);
  };
  draw();
}

function netVLANReview(id, items) {
  const ok = items.filter((p) => !p.error);
  const removes = ok.filter((p) => p.ch.action === "delete").length;
  const block = (p, i) => `<div class="panel" style="margin:0 0 10px;padding:10px 12px">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><b>${esc(p.s.name)}</b>${siteTag(p.s.id)}${netVLANLabel(p.s, p.ch)}<span class="grow" style="flex:1"></span><span id="nvst${i}"></span></div>
      ${p.error ? `<div class="msg err">${esc(p.error)}. This switch is skipped.</div>` : `<pre class="code mono" id="nvtx${i}" style="margin:0">${esc(p.cmds.join("\n"))}</pre>`}</div>`;
  const m = modal(`<h2>Review VLAN ${id} changes${S.site ? ` at ${esc(siteLabel())}` : ""}</h2><div class="body">
    ${S.site ? "" : sitesNote(ok.map((p) => p.s.id))}
    <p class="muted" style="margin-top:0">${plural(ok.length, "switch").replace("switchs", "switches")} will be changed one after the other. On each switch, sending stops at the first line it rejects${ok[0]?.ch.save ? ", and nothing is saved to startup config there" : ""}. A failure on one switch doesn't stop the others.</p>
    ${removes ? `<div class="msg err" style="margin-bottom:12px">VLAN ${id} is removed from ${plural(removes, "switch").replace("switchs", "switches")}. Ports that carried it lose it.</div>` : ""}
    ${items.map(block).join("")}<div id="nvres"></div></div>
    <div class="foot"><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="nvapply" ${ok.length ? "" : "disabled"}>Apply to ${plural(ok.length, "switch").replace("switchs", "switches")}</button></div>`, true);
  $("#nvapply", m).onclick = async () => {
    const b = $("#nvapply", m);
    b.disabled = true;
    b.textContent = "Sending…";
    $("[data-close]", m).disabled = true;
    let good = 0;
    for (const [i, p] of items.entries()) {
      if (p.error) continue;
      const st = $(`#nvst${i}`, m);
      st.innerHTML = `<span class="faint">sending…</span>`;
      try {
        const r = await call("ApplyVLAN", p.s.id, p.ch);
        $(`#nvtx${i}`, m).textContent = r.transcript.join("\n");
        st.innerHTML = r.ok ? `<span class="sev okchip">done</span>` : `<span class="sev critical" title="${esc(r.error)}">failed</span>`;
        if (!r.ok) $(`#nvtx${i}`, m).insertAdjacentHTML("afterend", `<div class="msg err">${esc(r.error)}</div>`);
        if (r.ok) good++;
      } catch (e) {
        st.innerHTML = `<span class="sev critical">failed</span>`;
        $(`#nvtx${i}`, m).insertAdjacentHTML("afterend", `<div class="msg err">${esc(e.message)}</div>`);
      }
    }
    $("#nvres", m).innerHTML = good === ok.length
      ? `<div class="msg okm">Done on ${plural(good, "switch").replace("switchs", "switches")}. They're being re-read.</div>`
      : `<div class="msg err">${good} of ${ok.length} switches changed. See the errors above.</div>`;
    b.remove();
    const c = $("[data-close]", m);
    c.disabled = false;
    c.textContent = "Close";
  };
}

// ---------- NDI & Multicast Fleet Optimizer (1-click IGMP Snooping + Single Core Querier + Static-Group Check) ----------
async function openNDIMulticastModal(preselectVid) {
  let data = [];
  try {
    data = siteOnly(await call("VLANOverview"));
  } catch (e) {
    toast(e.message, true);
    return;
  }
  data.forEach((s) => { s.vlans = s.vlans || []; });
  S.vlanData = data;
  if (!data.length) {
    toast("Belum ada data VLAN dari switch yang terkumpul", true);
    return;
  }

  const allIds = [...new Set(data.flatMap((s) => s.vlans.map((v) => v.id)))].filter((id) => id !== 1).sort((a, b) => a - b);
  if (!allIds.length) {
    toast("Belum ada VLAN selain VLAN 1 yang terdeteksi", true);
    return;
  }

  const vlanMeta = (vid) => {
    const { common } = commonName(data, vid);
    const descs = [...new Set(data.map((s) => s.vlans.find((x) => x.id === vid)?.description || "").filter(Boolean))];
    const desc = descs[0] || "";
    const carriers = data.filter((s) => s.vlans.some((x) => x.id === vid));
    const igKnown = carriers.filter((s) => s.vlans.find((x) => x.id === vid)?.igmpKnown);
    const igOn = igKnown.filter((s) => s.vlans.find((x) => x.id === vid)?.igmpSnooping);
    const queriers = igKnown.filter((s) => s.vlans.find((x) => x.id === vid)?.igmpQuerier);
    const statics = [];
    for (const s of carriers) {
      const v = s.vlans.find((x) => x.id === vid);
      for (const g of v?.igmpStaticGroups || []) statics.push({ swId: s.id, swName: s.name, group: g });
    }
    const labelText = `${common || ""}${desc && desc.toLowerCase() !== (common || "").toLowerCase() ? (common ? " · " + desc : desc) : ""}`;
    const ndiMatch = isNDIVLAN(labelText);
    const audioMatch = isAudioVLANName(labelText);
    const score = (ndiMatch ? 100 : 0) + (audioMatch ? 50 : 0) + (igOn.length > 0 && igOn.length < igKnown.length ? 40 : 0) + (queriers.length > 1 ? 30 : 0) + (statics.length ? 20 : 0);
    return { vid, common, desc, labelText, carriers, igKnown, igOn, queriers, statics, score };
  };

  const metas = allIds.map(vlanMeta);
  const sortedMetas = [...metas].sort((a, b) => b.score - a.score || a.vid - b.vid);
  let activeVid = preselectVid && allIds.includes(preselectVid) ? preselectVid : sortedMetas[0].vid;
  const pickSw = {};

  const defaultCoreFor = (meta) => {
    // Prefer an existing querier that also has an SVI IP address (like Core 8360), else first existing querier, else "__keep"
    const qWithIP = meta.queriers.find((s) => s.vlans.find((x) => x.id === meta.vid)?.ip);
    if (qWithIP) return qWithIP.id;
    if (meta.queriers.length === 1) return meta.queriers[0].id;
    if (meta.queriers.length > 1) return meta.queriers[0].id;
    const anyWithIP = meta.carriers.find((s) => s.editable && s.vlans.find((x) => x.id === meta.vid)?.ip);
    return anyWithIP ? anyWithIP.id : "__keep";
  };

  const m = modal(`<h2>🎬 NDI &amp; Pro-AV Multicast Profile${S.site ? ` — ${esc(siteLabel())}` : ""}</h2><div class="body">
    ${sitesNote(data.map((s) => s.id))}
    <p class="muted" style="margin-top:0;font-size:12.8px">Cegah stream video <b>NDI (239.255.x.x)</b> &amp; audio multicast membanjiri semua port switch: aktifkan <b>IGMP Snooping</b> di seluruh switch yang membawa VLAN tersebut, pastikan hanya ada <b>1 Core Switch sebagai IGMP Querier</b>, dan periksa <code>ip igmp static-group</code>.</p>

    <div class="row" style="align-items:flex-end">
      <label class="f" style="flex:1.3"><span>1. Pilih VLAN NDI / Multimedia / Multicast</span>
        <select id="ndiVid">
          ${sortedMetas.map((mt) => {
            const st = mt.igKnown.length ? ` [IGMP ${mt.igOn.length}/${mt.igKnown.length}${mt.queriers.length ? ` · ${mt.queriers.length}Q` : ""}]` : "";
            return `<option value="${mt.vid}" ${mt.vid === activeVid ? "selected" : ""}>VLAN ${mt.vid}${mt.labelText ? " — " + esc(mt.labelText) : ""}${esc(st)}</option>`;
          }).join("")}
        </select>
      </label>
      <label class="f" style="flex:1.2"><span>2. Core Switch (IGMP Querier Tunggal)</span>
        <select id="ndiCore"></select>
      </label>
    </div>

    <div id="ndiSummaryBar" style="margin-bottom:12px"></div>

    <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:rgba(15,23,42,.5)">
      <label class="check"><input type="checkbox" id="ndiSingleQ" checked> <span><b>Pastikan hanya 1 IGMP Querier di VLAN ini</b> — otomatis matikan Querier di switch access lain <span class="faint">(penting untuk switch AOS-S yang menyalakan querier secara default saat <code>ip igmp</code> diaktifkan)</span></span></label>
      <div id="ndiStaticBox" style="display:none;padding-top:6px;border-top:1px solid var(--line-soft)">
        <label class="check"><input type="checkbox" id="ndiRmStatic"> <span id="ndiRmStaticLbl"></span></label>
      </div>
    </div>

    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:6px">
      <span style="font-size:12.5px;color:var(--muted)">3. Switch yang membawa VLAN ini (<b id="ndiSelCnt" style="color:var(--text)">0</b> dipilih untuk diterapkan):</span>
      <span class="chips">
        <button type="button" class="chip" id="ndiPickPilot" title="Coba terapkan di 2 switch dulu untuk verifikasi aman">🧪 Pilih 2 Switch Uji Coba</button>
        <button type="button" class="chip" id="ndiPickNeed">⚡ Pilih Semua yang Belum Optimal</button>
        <button type="button" class="chip" id="ndiPickNone">Bersihkan</button>
      </span>
    </div>

    <div class="fwscroll" style="max-height:40vh;border:1px solid var(--line);border-radius:8px">
      <table><thead><tr><th style="width:28px"><input type="checkbox" id="ndiAll"></th><th>Switch</th><th>Port VLAN</th><th>Status Multicast Saat Ini</th><th>Perubahan CLI</th></tr></thead>
      <tbody id="ndiRows"></tbody></table>
    </div>

    <label class="check" style="margin-top:12px"><input type="checkbox" id="ndiSave" ${S.saveMem === false ? "" : "checked"} data-savemem> Save to startup config (write memory)</label>
    <div id="ndiErr"></div>
  </div>
  <div class="foot">
    <span class="grow"></span>
    <button class="btn" data-close>Cancel</button>
    <button class="btn primary" id="ndiPrevBtn">Review CLI Changes</button>
  </div>`, true);

  const buildPlanForSwitch = (s, vid, coreId, singleQ, rmStatic, save) => {
    if (!s.editable) return null;
    const v = (s.vlans || []).find((x) => x.id === vid);
    if (!v) return null;
    const isAoss = /aos-s/i.test(s.family || "");
    const isCore = coreId !== "__keep" && s.id === coreId;
    const ch = { action: "update", id: vid, save };
    let changed = false;

    if (!v.igmpKnown || !v.igmpSnooping) {
      ch.igmpSnooping = true;
      changed = true;
    }
    if (isCore) {
      if (!v.igmpQuerier) {
        ch.igmpQuerier = true;
        changed = true;
      }
    } else if (singleQ && coreId !== "__keep") {
      // On AOS-S, enabling "ip igmp" turns querier ON unless "no ip igmp querier" is also sent!
      if (v.igmpQuerier || (isAoss && ch.igmpSnooping === true)) {
        ch.igmpQuerier = false;
        changed = true;
      }
    } else if (singleQ && coreId === "__keep" && isAoss && ch.igmpSnooping === true && !v.igmpQuerier) {
      ch.igmpQuerier = false;
      changed = true;
    }
    if (rmStatic && v.igmpStaticGroups?.length) {
      ch.removeStaticGroups = [...v.igmpStaticGroups];
      changed = true;
    }
    return changed ? ch : null;
  };

  const populateCoreDropdown = (meta) => {
    const sel = $("#ndiCore", m);
    const defCore = defaultCoreFor(meta);
    const opts = [`<option value="__keep" ${defCore === "__keep" ? "selected" : ""}>Biarkan Querier sesuai kondisi saat ini</option>`]
      .concat(meta.carriers.filter((s) => s.editable).map((s) => {
        const v = s.vlans.find((x) => x.id === meta.vid);
        const badges = [
          v?.igmpQuerier ? "Querier Aktif" : "",
          v?.ip ? `SVI ${v.ip}` : "",
          s.family || "",
        ].filter(Boolean).join(" · ");
        return `<option value="${s.id}" ${s.id === defCore ? "selected" : ""}>${esc(s.name)}${badges ? ` (${esc(badges)})` : ""}</option>`;
      }));
    sel.innerHTML = opts.join("");
  };

  const resetPicksToNeeded = () => {
    const vid = +$("#ndiVid", m).value;
    const coreId = $("#ndiCore", m).value;
    const singleQ = $("#ndiSingleQ", m).checked;
    const rmStatic = $("#ndiRmStatic", m)?.checked || false;
    const save = $("#ndiSave", m).checked;
    for (const s of data) {
      pickSw[s.id] = !!buildPlanForSwitch(s, vid, coreId, singleQ, rmStatic, save);
    }
  };

  const drawTable = () => {
    const vid = +$("#ndiVid", m).value;
    const meta = vlanMeta(vid);
    const coreId = $("#ndiCore", m).value;
    const singleQ = $("#ndiSingleQ", m).checked;
    const rmStatic = $("#ndiRmStatic", m)?.checked || false;
    const save = $("#ndiSave", m).checked;

    const missingCnt = meta.igKnown.length - meta.igOn.length;
    const dupQ = meta.queriers.length > 1;
    const sumParts = [];
    if (missingCnt > 0) {
      sumParts.push(`⚠️ <b>${missingCnt} dari ${meta.igKnown.length} switch</b> belum mengaktifkan IGMP Snooping pada VLAN ${vid} (traffic NDI/multicast membanjiri semua port di switch tersebut).`);
    } else if (meta.igKnown.length > 0) {
      sumParts.push(`✅ Seluruh <b>${meta.igOn.length}/${meta.igKnown.length} switch</b> sudah mengaktifkan IGMP Snooping.`);
    }
    if (dupQ) {
      sumParts.push(`⚠️ Terdeteksi <b>${meta.queriers.length} IGMP Querier</b> sekaligus (${esc(meta.queriers.map((x) => x.name).join(", "))}) — sebaiknya hanya 1 Core Switch!`);
    } else if (meta.queriers.length === 1) {
      sumParts.push(`✅ IGMP Querier tunggal aktif di <b>${esc(meta.queriers[0].name)}</b>.`);
    } else {
      sumParts.push(`ℹ️ Belum ada IGMP Querier terdeteksi di switch (pilih 1 Core Switch di atas agar stream NDI tidak putus setelah 3–5 menit).`);
    }
    $("#ndiSummaryBar", m).innerHTML = `<div class="msg ${missingCnt > 0 || dupQ ? "warnm" : "okm"}" style="margin:0">${sumParts.join("<br>")}</div>`;

    const stBox = $("#ndiStaticBox", m);
    const nonSapStatics = meta.statics.filter((x) => x.group !== "239.255.255.255");
    const sapStatics = meta.statics.filter((x) => x.group === "239.255.255.255");
    if (nonSapStatics.length > 0) {
      stBox.style.display = "";
      const descList = nonSapStatics.map((x) => `${x.swName} (<code>${esc(x.group)}</code>)`).join(", ");
      $("#ndiRmStaticLbl", m).innerHTML = `🧹 Hapus <b>ip igmp static-group</b> non-standar pada ${descList} <span class="faint">(grup AES67 SAP 239.255.255.255 tidak akan dihapus)</span>`;
    } else if (sapStatics.length > 0) {
      stBox.style.display = "";
      $("#ndiRmStaticLbl", m).innerHTML = `📢 Terdeteksi <code>239.255.255.255</code> (<b>Audinate AES67 SAP Discovery</b> — standar resmi audio, aman &lt;5 kbps). <span class="faint">Biarkan tidak dicentang kecuali Anda yakin tidak memakai AES67.</span>`;
    } else {
      stBox.style.display = "none";
      if ($("#ndiRmStatic", m)) $("#ndiRmStatic", m).checked = false;
    }

    let selCount = 0;
    const needIds = [];
    $("#ndiRows", m).innerHTML = meta.carriers.map((s) => {
      const v = s.vlans.find((x) => x.id === vid);
      const pCount = (v?.untagged?.length || 0) + (v?.tagged?.length || 0);
      const ch = buildPlanForSwitch(s, vid, coreId, singleQ, rmStatic, save);
      if (ch) needIds.push(s.id);
      const checked = !!(ch && pickSw[s.id]);
      if (checked) selCount++;
      const curBadges = [];
      if (!v?.igmpKnown) curBadges.push(`<span class="faint">Unknown</span>`);
      else if (v.igmpSnooping && v.igmpQuerier) curBadges.push(`<span class="sev okchip">IGMP + Querier</span>`);
      else if (v.igmpSnooping) curBadges.push(`<span class="sev info">IGMP On</span>`);
      else if (v.igmpQuerier) curBadges.push(`<span class="sev warning">Querier Only</span>`);
      else curBadges.push(`<span class="sev warning">IGMP Off (Flood)</span>`);
      if (v?.ip) curBadges.push(`<span class="tag mono">${esc(v.ip)}</span>`);
      for (const g of v?.igmpStaticGroups || []) {
        curBadges.push(g === "239.255.255.255" ? `<span class="sev info">📢 AES67 SAP</span>` : `<span class="sev warning">📌 ${esc(g)}</span>`);
      }

      const planCell = !s.editable
        ? `<span class="faint" style="font-size:12px">${esc(s.readOnly)}</span>`
        : ch ? netVLANLabel(s, ch) : `<span class="ok" style="font-size:12.5px">✓ Sudah optimal</span>`;

      return `<tr>
        <td><input type="checkbox" data-ndisw="${s.id}" ${checked ? "checked" : ""} ${!s.editable || !ch ? "disabled" : ""}></td>
        <td><b>${esc(s.name)}</b> <span class="faint" style="font-size:12px">${esc(s.family)}</span>${siteTag(s.id)}${s.online ? "" : ` <span class="sev warning">offline</span>`}</td>
        <td class="mono">${pCount ? `${v.untagged?.length || 0}U / ${v.tagged?.length || 0}T` : `<span class="faint">0 port</span>`}</td>
        <td>${curBadges.join(" ")}</td>
        <td>${planCell}</td>
      </tr>`;
    }).join("");

    $("#ndiSelCnt", m).textContent = String(selCount);
    $("#ndiAll", m).checked = needIds.length > 0 && needIds.every((id) => pickSw[id]);
    $("#ndiPrevBtn", m).disabled = selCount === 0;
  };

  populateCoreDropdown(vlanMeta(activeVid));
  resetPicksToNeeded();
  drawTable();

  $("#ndiVid", m).onchange = () => {
    activeVid = +$("#ndiVid", m).value;
    populateCoreDropdown(vlanMeta(activeVid));
    resetPicksToNeeded();
    drawTable();
  };
  $("#ndiCore", m).onchange = () => { resetPicksToNeeded(); drawTable(); };
  $("#ndiSingleQ", m).onchange = () => { resetPicksToNeeded(); drawTable(); };
  $("#ndiRmStatic", m).onchange = () => { resetPicksToNeeded(); drawTable(); };
  $("#ndiSave", m).onchange = drawTable;

  $("#ndiRows", m).addEventListener("change", (e) => {
    const cb = e.target.closest("[data-ndisw]");
    if (!cb) return;
    pickSw[cb.dataset.ndisw] = cb.checked;
    drawTable();
  });
  $("#ndiAll", m).onchange = (e) => {
    for (const s of data) pickSw[s.id] = e.target.checked;
    drawTable();
  };
  $("#ndiPickNeed", m).onclick = () => { resetPicksToNeeded(); drawTable(); };
  $("#ndiPickNone", m).onclick = () => { for (const s of data) pickSw[s.id] = false; drawTable(); };
  $("#ndiPickPilot", m).onclick = () => {
    const vid = +$("#ndiVid", m).value;
    const coreId = $("#ndiCore", m).value;
    const singleQ = $("#ndiSingleQ", m).checked;
    const rmStatic = $("#ndiRmStatic", m)?.checked || false;
    const save = $("#ndiSave", m).checked;
    let count = 0;
    for (const s of data) {
      const need = !!buildPlanForSwitch(s, vid, coreId, singleQ, rmStatic, save);
      if (need && s.online && count < 2) {
        pickSw[s.id] = true;
        count++;
      } else {
        pickSw[s.id] = false;
      }
    }
    if (!count) toast("Semua switch online pada VLAN ini sudah optimal!");
    drawTable();
  };

  $("#ndiPrevBtn", m).onclick = async () => {
    const vid = +$("#ndiVid", m).value;
    const coreId = $("#ndiCore", m).value;
    const singleQ = $("#ndiSingleQ", m).checked;
    const rmStatic = $("#ndiRmStatic", m)?.checked || false;
    const save = $("#ndiSave", m).checked;
    const todo = [];
    for (const s of data) {
      if (!pickSw[s.id]) continue;
      const ch = buildPlanForSwitch(s, vid, coreId, singleQ, rmStatic, save);
      if (ch) todo.push({ s, ch });
    }
    if (!todo.length) {
      $("#ndiErr", m).innerHTML = `<div class="msg err">Pilih minimal 1 switch yang membutuhkan perubahan.</div>`;
      return;
    }
    $("#ndiPrevBtn", m).disabled = true;
    const previews = await Promise.all(todo.map(async (p) => {
      try { return { ...p, cmds: await call("PreviewVLAN", p.s.id, p.ch) }; } catch (e) { return { ...p, error: e.message }; }
    }));
    netVLANReview(vid, previews);
  };
}

// ---------- Fleet Dante AV Profile (Multi-Switch Audinate QoS + IGMP + Single Core Querier + AES67 SAP + EEE) ----------
async function openFleetDanteModal(preselectVid) {
  let data = [];
  try {
    data = siteOnly(await call("VLANOverview"));
  } catch (e) {
    toast(e.message, true);
    return;
  }
  data.forEach((s) => { s.vlans = s.vlans || []; s.ports = s.ports || []; });
  S.vlanData = data;
  if (!data.length) {
    toast("Belum ada data VLAN dari switch yang terkumpul", true);
    return;
  }

  const allIds = [...new Set(data.flatMap((s) => s.vlans.map((v) => v.id)))].filter((id) => id !== 1).sort((a, b) => a - b);
  if (!allIds.length) {
    toast("Belum ada VLAN selain VLAN 1 yang terdeteksi", true);
    return;
  }

  const isFiberPort = (p) => p.cage === "sfp" || /sfp|fiber|1000sx|1000lx|100fx|10gbe-(?:sr|lr|er)|dac/i.test(p.type || "");

  const danteMeta = (vid) => {
    const { common } = commonName(data, vid);
    const descs = [...new Set(data.map((s) => s.vlans.find((x) => x.id === vid)?.description || "").filter(Boolean))];
    const desc = descs[0] || "";
    const carriers = data.filter((s) => s.vlans.some((x) => x.id === vid));
    const igKnown = carriers.filter((s) => s.vlans.find((x) => x.id === vid)?.igmpKnown);
    const igOn = igKnown.filter((s) => s.vlans.find((x) => x.id === vid)?.igmpSnooping);
    const queriers = igKnown.filter((s) => s.vlans.find((x) => x.id === vid)?.igmpQuerier);
    const hasSAP = carriers.some((s) => (s.vlans.find((x) => x.id === vid)?.igmpStaticGroups || []).includes("239.255.255.255"));
    const labelText = `${common || ""}${desc && desc.toLowerCase() !== (common || "").toLowerCase() ? (common ? " · " + desc : desc) : ""}`;
    const score = (isDanteVLAN(labelText) ? 200 : 0) + (hasSAP ? 80 : 0) + (isAudioVLANName(labelText) ? 40 : 0) + (igOn.length > 0 ? 15 : 0);
    return { vid, common, desc, labelText, carriers, igKnown, igOn, queriers, hasSAP, score };
  };

  const metas = allIds.map(danteMeta);
  const sortedMetas = [...metas].sort((a, b) => b.score - a.score || a.vid - b.vid);
  let activeVid = preselectVid && allIds.includes(preselectVid) ? preselectVid : sortedMetas[0].vid;
  const pickSw = {};

  const defaultCoreFor = (meta) => {
    const qWithSAP = meta.queriers.find((s) => (s.vlans.find((x) => x.id === meta.vid)?.igmpStaticGroups || []).includes("239.255.255.255"));
    if (qWithSAP) return qWithSAP.id;
    const qWithIP = meta.queriers.find((s) => s.vlans.find((x) => x.id === meta.vid)?.ip);
    if (qWithIP) return qWithIP.id;
    if (meta.queriers.length >= 1) return meta.queriers[0].id;
    const anyWithIP = meta.carriers.find((s) => s.editable && s.vlans.find((x) => x.id === meta.vid)?.ip);
    return anyWithIP ? anyWithIP.id : "__keep";
  };

  const initMeta = danteMeta(activeVid);
  const m = modal(`<h2>🎵 Fleet Dante AV Profile — Multi-Switch Optimizer${S.site ? ` (${esc(siteLabel())})` : ""}</h2><div class="body">
    ${sitesNote(data.map((s) => s.id))}
    <p class="muted" style="margin-top:0;font-size:12.8px">Terapkan standar resmi <b>Audinate Dante &amp; AES67</b> ke seluruh switch yang membawa VLAN Sound/Audio sekaligus: <b>QoS DSCP (56 PTP → Q7, 46 Audio → Q6, 8 Low → Q1)</b>, <b>Strict Priority</b>, <b>IGMP Snooping</b>, <b>1 Core Querier + AES67 SAP (239.255.255.255)</b>, serta <b>Disable EEE</b>.</p>

    <div class="row" style="align-items:flex-end">
      <label class="f" style="flex:1.3"><span>1. Pilih VLAN Sound / Dante / Audio</span>
        <select id="fdVid">
          ${sortedMetas.map((mt) => {
            const st = mt.igKnown.length ? ` [IGMP ${mt.igOn.length}/${mt.igKnown.length}${mt.queriers.length ? ` · ${mt.queriers.length}Q` : ""}${mt.hasSAP ? " · SAP" : ""}]` : "";
            return `<option value="${mt.vid}" ${mt.vid === activeVid ? "selected" : ""}>VLAN ${mt.vid}${mt.labelText ? " — " + esc(mt.labelText) : ""}${esc(st)}</option>`;
          }).join("")}
        </select>
      </label>
      <label class="f" style="flex:1.2"><span>2. Core Switch (IGMP Querier Tunggal)</span>
        <select id="fdCore"></select>
      </label>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:6px 16px;margin-bottom:12px;padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:rgba(15,23,42,.5)">
      <label class="check"><input type="checkbox" id="fdQoS" checked> <span><b>QoS DSCP Trust + Dante Priority Map</b> <span class="faint">(56→Q7 PTP, 46→Q6 Audio, 8→Q1 Low)</span></span></label>
      <label class="check"><input type="checkbox" id="fdStrict" checked> <span><b>Strict Priority Queue</b> <span class="faint">(<code>dante_strict</code> pada AOS-CX)</span></span></label>
      <label class="check"><input type="checkbox" id="fdIgmp" checked> <span><b>IGMP Snooping + Kunci 1 Core Querier</b> <span class="faint">(otomatis <code>no ip igmp querier</code> di switch access)</span></span></label>
      <label class="check"><input type="checkbox" id="fdSAP" ${initMeta.hasSAP ? "checked" : ""}> <span><b>📢 AES67 SAP di Core Switch</b> <span class="faint">(<code>239.255.255.255</code> + <code>interval 30</code>)</span></span></label>
      <label class="check"><input type="checkbox" id="fdNoEEE" checked> <span><b>Disable EEE pada Port Audio Tembaga</b> <span class="faint">(cegah jitter/drop PTP clock)</span></span></label>
    </div>

    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:6px">
      <span style="font-size:12.5px;color:var(--muted)">3. Switch pada VLAN ini (<b id="fdSelCnt" style="color:var(--text)">0</b> dipilih):</span>
      <span class="chips">
        <button type="button" class="chip" id="fdPickPilot">🧪 Pilih 2 Switch Uji Coba</button>
        <button type="button" class="chip" id="fdPickNeed">⚡ Pilih Semua yang Belum Optimal</button>
        <button type="button" class="chip" id="fdPickAll">Pilih Semua Switch</button>
        <button type="button" class="chip" id="fdPickNone">Bersihkan</button>
      </span>
    </div>

    <div class="fwscroll" style="max-height:40vh;border:1px solid var(--line);border-radius:8px">
      <table><thead><tr><th style="width:28px"><input type="checkbox" id="fdAll"></th><th>Switch</th><th>Port Audio</th><th>Kesiapan Dante Saat Ini</th><th>Perubahan yang Akan Dikirim</th></tr></thead>
      <tbody id="fdRows"></tbody></table>
    </div>

    <label class="check" style="margin-top:12px"><input type="checkbox" id="fdSave" ${S.saveMem === false ? "" : "checked"} data-savemem> Save to startup config (write memory)</label>
    <div id="fdErr"></div>
  </div>
  <div class="foot">
    <span class="grow"></span>
    <button class="btn" data-close>Cancel</button>
    <button class="btn primary" id="fdPrevBtn">Review CLI Changes</button>
  </div>`, true);

  const buildDanteReqFor = (s, vid) => {
    if (!s.editable) return null;
    const v = (s.vlans || []).find((x) => x.id === vid);
    if (!v) return null;
    const isCX = /aos-cx/i.test(s.family || "");
    const isAOSS = /aos-s/i.test(s.family || "");
    const qos = s.qos || {};
    const coreId = $("#fdCore", m).value;
    const isCore = coreId !== "__keep" && s.id === coreId;

    const wantQoS = $("#fdQoS", m).checked;
    const wantStrict = $("#fdStrict", m).checked;
    const wantIgmp = $("#fdIgmp", m).checked;
    const wantSAP = $("#fdSAP", m).checked;
    const wantNoEEE = $("#fdNoEEE", m).checked;
    const save = $("#fdSave", m).checked;

    const portByName = Object.fromEntries((s.ports || []).map((p) => [p.name, p]));
    const memberSet = new Set([...(v.untagged || []), ...(v.tagged || [])]);
    const copperMembers = [...memberSet].filter((pn) => portByName[pn] && !isFiberPort(portByName[pn])).sort(portLess);

    const needTrust = wantQoS && qos.globalTrust !== "dscp";
    const needMap = wantQoS && (qos.dscp56Priority !== 7 || qos.dscp46Priority !== 6);
    const needMap8 = wantQoS && qos.dscp8Priority !== 1;
    const needStrict = wantStrict && isCX && !qos.strictTopQueues;
    const needIgmp = wantIgmp && (!v.igmpKnown || !v.igmpSnooping);
    const needQuerierOn = wantIgmp && isCore && !v.igmpQuerier;
    const needQuerierOff = wantIgmp && !isCore && coreId !== "__keep" && (v.igmpQuerier || (isAOSS && needIgmp));
    const hasSAPNow = (v.igmpStaticGroups || []).includes("239.255.255.255");
    const needSAP = wantSAP && isCore && !hasSAPNow;
    const eeeTargetPorts = wantNoEEE
      ? copperMembers.filter((pn) => isCX ? !!portByName[pn]?.eeeOn : !portByName[pn]?.eeeOff)
      : [];
    const needEEE = eeeTargetPorts.length > 0;

    if (!needTrust && !needMap && !needMap8 && !needStrict && !needIgmp && !needQuerierOn && !needQuerierOff && !needSAP && !needEEE) {
      return null;
    }

    const summary = [];
    if (needTrust) summary.push("DSCP Trust");
    if (needMap || needMap8) summary.push("DSCP Map");
    if (needStrict) summary.push("Strict Queue");
    if (needIgmp) summary.push("IGMP On");
    if (needQuerierOn) summary.push("Core Querier");
    if (needQuerierOff) summary.push("Querier Off");
    if (needSAP) summary.push("AES67 SAP");
    if (needEEE) summary.push(`No-EEE (${eeeTargetPorts.length}p)`);

    return {
      summary,
      req: {
        vlanIds: [vid],
        ports: eeeTargetPorts,
        globalTrust: needTrust,
        portTrust: false,
        dscpMap: needMap,
        dscp8Low: needMap8,
        strictSchedule: needStrict,
        igmpSnooping: needIgmp || (isAOSS && (needQuerierOn || needQuerierOff || needSAP) && !v.igmpSnooping),
        igmpQuerier: needQuerierOn || (isCore && needSAP && v.igmpQuerier),
        disableQuerier: needQuerierOff,
        querierInterval: (needQuerierOn || (isCore && needSAP)) ? 30 : 0,
        aes67Sap: needSAP,
        disableEee: needEEE,
        jumboMtu: false,
        save,
      },
    };
  };

  const populateCore = (meta) => {
    const defCore = defaultCoreFor(meta);
    $("#fdCore", m).innerHTML = [`<option value="__keep" ${defCore === "__keep" ? "selected" : ""}>Biarkan Querier sesuai kondisi saat ini</option>`]
      .concat(meta.carriers.filter((s) => s.editable).map((s) => {
        const v = s.vlans.find((x) => x.id === meta.vid);
        const tags = [v?.igmpQuerier ? "Querier" : "", v?.ip ? `SVI ${v.ip}` : "", (v?.igmpStaticGroups || []).includes("239.255.255.255") ? "AES67 SAP" : "", s.family || ""].filter(Boolean).join(" · ");
        return `<option value="${s.id}" ${s.id === defCore ? "selected" : ""}>${esc(s.name)}${tags ? ` (${esc(tags)})` : ""}</option>`;
      })).join("");
  };

  const resetNeedPicks = () => {
    const vid = +$("#fdVid", m).value;
    for (const s of data) pickSw[s.id] = !!buildDanteReqFor(s, vid);
  };

  const drawRows = () => {
    const vid = +$("#fdVid", m).value;
    const meta = danteMeta(vid);
    let selCount = 0;
    const needIds = [];

    $("#fdRows", m).innerHTML = meta.carriers.map((s) => {
      const v = s.vlans.find((x) => x.id === vid);
      const pCount = (v?.untagged?.length || 0) + (v?.tagged?.length || 0);
      const qos = s.qos || {};
      const isCX = /aos-cx/i.test(s.family || "");
      const plan = buildDanteReqFor(s, vid);
      if (plan) needIds.push(s.id);
      const checked = !!(plan && pickSw[s.id]);
      if (checked) selCount++;

      const stChips = [];
      stChips.push(qos.globalTrust === "dscp" ? `<span class="sev okchip">DSCP</span>` : `<span class="sev warning">No DSCP</span>`);
      if (qos.dscp56Priority === 7 && qos.dscp46Priority === 6) stChips.push(`<span class="sev okchip">56/46${qos.dscp8Priority === 1 ? "/8" : ""}</span>`);
      if (isCX) stChips.push(qos.strictTopQueues ? `<span class="sev okchip">Strict</span>` : `<span class="sev info">DWRR</span>`);
      stChips.push(v?.igmpSnooping ? `<span class="sev ${v.igmpQuerier ? "okchip" : "info"}">IGMP${v.igmpQuerier ? "+Q" : ""}</span>` : `<span class="sev warning">IGMP Off</span>`);
      if ((v?.igmpStaticGroups || []).includes("239.255.255.255")) stChips.push(`<span class="sev info">📢 SAP</span>`);

      const changeCell = !s.editable
        ? `<span class="faint" style="font-size:12px">${esc(s.readOnly)}</span>`
        : plan ? `<span class="sev info">${esc(plan.summary.join(" + "))}</span>` : `<span class="ok" style="font-size:12.5px">✓ Dante Optimal</span>`;

      return `<tr>
        <td><input type="checkbox" data-fdsw="${s.id}" ${checked ? "checked" : ""} ${!s.editable || !plan ? "disabled" : ""}></td>
        <td><b>${esc(s.name)}</b> <span class="faint" style="font-size:12px">${esc(s.family)}</span>${siteTag(s.id)}${s.online ? "" : ` <span class="sev warning">offline</span>`}</td>
        <td class="mono">${pCount ? `${v.untagged?.length || 0}U / ${v.tagged?.length || 0}T` : `<span class="faint">0 port</span>`}</td>
        <td>${stChips.join(" ")}</td>
        <td>${changeCell}</td>
      </tr>`;
    }).join("");

    $("#fdSelCnt", m).textContent = String(selCount);
    $("#fdAll", m).checked = needIds.length > 0 && needIds.every((id) => pickSw[id]);
    $("#fdPrevBtn", m).disabled = selCount === 0;
  };

  populateCore(initMeta);
  resetNeedPicks();
  drawRows();

  $("#fdVid", m).onchange = () => {
    activeVid = +$("#fdVid", m).value;
    const mt = danteMeta(activeVid);
    $("#fdSAP", m).checked = mt.hasSAP;
    populateCore(mt);
    resetNeedPicks();
    drawRows();
  };
  for (const sel of ["#fdCore", "#fdQoS", "#fdStrict", "#fdIgmp", "#fdSAP", "#fdNoEEE"]) {
    $(sel, m).onchange = () => { resetNeedPicks(); drawRows(); };
  }
  $("#fdSave", m).onchange = drawRows;

  $("#fdRows", m).addEventListener("change", (e) => {
    const cb = e.target.closest("[data-fdsw]");
    if (!cb) return;
    pickSw[cb.dataset.fdsw] = cb.checked;
    drawRows();
  });
  $("#fdAll", m).onchange = (e) => {
    for (const s of data) pickSw[s.id] = e.target.checked;
    drawRows();
  };
  $("#fdPickNeed", m).onclick = () => { resetNeedPicks(); drawRows(); };
  $("#fdPickAll", m).onclick = () => { for (const s of data) pickSw[s.id] = true; drawRows(); };
  $("#fdPickNone", m).onclick = () => { for (const s of data) pickSw[s.id] = false; drawRows(); };
  $("#fdPickPilot", m).onclick = () => {
    const vid = +$("#fdVid", m).value;
    let cnt = 0;
    for (const s of data) {
      const need = !!buildDanteReqFor(s, vid);
      if (need && s.online && cnt < 2) { pickSw[s.id] = true; cnt++; }
      else pickSw[s.id] = false;
    }
    if (!cnt) toast("Semua switch online pada VLAN ini sudah optimal!");
    drawRows();
  };

  $("#fdPrevBtn", m).onclick = async () => {
    const vid = +$("#fdVid", m).value;
    const todo = [];
    for (const s of data) {
      if (!pickSw[s.id]) continue;
      const plan = buildDanteReqFor(s, vid);
      if (plan) todo.push({ s, plan });
    }
    if (!todo.length) {
      $("#fdErr", m).innerHTML = `<div class="msg err">Pilih minimal 1 switch yang membutuhkan perubahan.</div>`;
      return;
    }
    $("#fdPrevBtn", m).disabled = true;
    const items = await Promise.all(todo.map(async (t) => {
      try { return { ...t, cmds: await call("PreviewDanteProfile", t.s.id, t.plan.req) }; }
      catch (e) { return { ...t, error: e.message }; }
    }));
    fleetDanteReview(vid, items);
  };
}

function fleetDanteReview(vid, items) {
  const ok = items.filter((p) => !p.error);
  const block = (p, i) => `<div class="panel" style="margin:0 0 10px;padding:10px 12px">
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><b>${esc(p.s.name)}</b>${siteTag(p.s.id)} <span class="sev info">${esc(p.plan.summary.join(" + "))}</span><span class="grow" style="flex:1"></span><span id="fdst${i}"></span></div>
    ${p.error ? `<div class="msg err">${esc(p.error)}. Switch ini dilewati.</div>` : `<pre class="code mono" id="fdtx${i}" style="margin:0">${esc(p.cmds.join("\n"))}</pre>`}</div>`;
  const m = modal(`<h2>Review Dante AV Profile — VLAN ${vid}${S.site ? ` at ${esc(siteLabel())}` : ""}</h2><div class="body">
    ${S.site ? "" : sitesNote(ok.map((p) => p.s.id))}
    <p class="muted" style="margin-top:0">${plural(ok.length, "switch").replace("switchs", "switches")} akan dikonfigurasi satu per satu. Perubahan <code>no energy-efficient-ethernet</code> pada port yang baru diubah dapat me-reset link singkat (~1–2 detik).</p>
    ${items.map(block).join("")}<div id="fdres"></div></div>
    <div class="foot"><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="fdapply" ${ok.length ? "" : "disabled"}>Apply to ${plural(ok.length, "switch").replace("switchs", "switches")}</button></div>`, true);

  $("#fdapply", m).onclick = async () => {
    const b = $("#fdapply", m);
    b.disabled = true;
    b.textContent = "Sending…";
    $("[data-close]", m).disabled = true;
    let good = 0;
    for (const [i, p] of items.entries()) {
      if (p.error) continue;
      const st = $(`#fdst${i}`, m);
      st.innerHTML = `<span class="faint">sending…</span>`;
      try {
        const r = await call("ApplyDanteProfile", p.s.id, p.plan.req);
        $(`#fdtx${i}`, m).textContent = r.transcript.join("\n");
        st.innerHTML = r.ok ? `<span class="sev okchip">done</span>` : `<span class="sev critical" title="${esc(r.error)}">failed</span>`;
        if (!r.ok) $(`#fdtx${i}`, m).insertAdjacentHTML("afterend", `<div class="msg err">${esc(r.error)}</div>`);
        if (r.ok) good++;
      } catch (e) {
        st.innerHTML = `<span class="sev critical">failed</span>`;
        $(`#fdtx${i}`, m).insertAdjacentHTML("afterend", `<div class="msg err">${esc(e.message)}</div>`);
      }
    }
    $("#fdres", m).innerHTML = good === ok.length
      ? `<div class="msg okm">Selesai diterapkan pada ${plural(good, "switch").replace("switchs", "switches")}. Data switch sedang dibaca ulang.</div>`
      : `<div class="msg err">${good} dari ${ok.length} switch berhasil diubah. Periksa pesan error di atas.</div>`;
    b.remove();
    const c = $("[data-close]", m);
    c.disabled = false;
    c.textContent = "Close";
  };
}

// ---------- settings ----------
async function renderSettings() {
  S.creds = await call("Credentials");
  S.settings = await call("GetSettings");
  const set = S.settings;
  const ver = await call("Version");
  const df = await call("DataFolder");
  const lk = await call("AppLock");
  S.sshClients = await call("SSHClients").catch(() => []);
  const langs = await I18N.languages(api);
  const cur = S.settings.language || "";
  $("#main").innerHTML = `<div class="page"><div class="head"><h1>Settings</h1></div>
    <section class="panel" style="margin-bottom:18px"><h2>Language</h2><div class="body">
      <div class="row" style="align-items:flex-end"><label class="f"><span>Interface language</span><select id="lang" onchange="setLanguage(this.value)" data-notr>
          <option value="" ${cur === "" ? "selected" : ""}>Automatic (${esc(langName(langs, I18N.code))})</option>
          ${langs.map((l) => `<option value="${esc(l.code)}" ${cur === l.code ? "selected" : ""}>${esc(l.name)}${l.status === "draft" ? " " + I18N.tr("· draft") : ""}${l.own ? " " + I18N.tr("· your file") : ""}</option>`).join("")}</select></label>
        <span style="flex:none;display:flex;gap:6px;margin-bottom:14px"><button class="btn" onclick="call('OpenTranslationsFolder')">Translation files</button></span></div>
      <p class="faint" style="font-size:12.5px;margin:-4px 0 0">Custom translation files can be placed in the translations folder. Switch output, configs and addresses always stay as the switch sends them.</p></div></section>
    <section class="panel" style="margin-bottom:18px"><h2>Credentials<span class="grow"></span><button class="btn small" onclick="editCred()">${ICON.plus}Add</button></h2>
      ${S.creds.length ? `<table><tbody>${S.creds.map((c) => `<tr><td>${esc(c.name)}${c.kind === "instanton" ? ' <span class="faint">Instant On account</span>' : ""}</td><td class="mono">${esc(c.username)}</td><td style="text-align:right"><button class="btn small" onclick="editCred('${c.id}')">Edit</button> <button class="btn small danger" onclick="delCred('${c.id}')">Remove</button></td></tr>`).join("")}</tbody></table>` : `<div class="empty">No credentials yet. They're added when you add your first switch.</div>`}
      <div class="faint" style="padding:10px 16px;font-size:12.5px">Passwords are encrypted on this computer and never shown again.</div></section>
    <section class="panel"><h2>Monitoring</h2><div class="body">
      <div class="row"><label class="f"><span>Status check</span><select id="cm" onchange="checkMethodHint()">
          <option value="port" ${set.checkMethod === "port" ? "selected" : ""}>SSH port</option>
          <option value="ping" ${set.checkMethod === "ping" ? "selected" : ""}>Ping (ICMP)</option>
          <option value="off" ${set.checkMethod === "off" ? "selected" : ""}>Off</option></select></label>
        <label class="f"><span>Check every (seconds)</span><input type="number" id="pi" min="5" value="${set.pingInterval}" ${set.checkMethod === "off" ? "disabled" : ""}></label></div>
      <p class="faint" id="cmhint" style="font-size:12.5px;margin:-6px 0 14px">${checkMethodText(set.checkMethod)}</p>
      <div class="row"><label class="f"><span>Read switches over SSH every (minutes, 0 = only on demand)</span><input type="number" id="ci" min="0" value="${set.collectInterval}"></label><span></span></div>
      <div class="row"><label class="f"><span>Switches read at the same time</span><input type="number" id="pa" min="1" max="16" value="${set.parallel}"></label>
        <label class="f"><span>Config copies kept per switch</span><input type="number" id="kb" min="1" value="${set.keepBackups}"></label></div>
      <div class="row"><label class="f"><span>Warn above CPU %</span><input type="number" id="cw" value="${set.cpuWarn}"></label>
        <label class="f"><span>Warn above memory %</span><input type="number" id="mw" value="${set.memWarn}"></label></div>
      <label class="check" style="margin-bottom:18px"><input type="checkbox" id="is" ${set.ignoreSnmp ? "checked" : ""}> Don't flag default SNMP communities</label>
      <label class="check" style="margin-bottom:4px"><input type="checkbox" id="hp" ${set.hardwarePhotos ? "checked" : ""}> Show front panel photos</label>
      <p class="faint" style="font-size:12.5px;margin:0 0 18px 24px">Downloaded once per model from the NetBox device type library on GitHub.</p>
      <label class="check" style="margin-bottom:4px"><input type="checkbox" id="apn" ${set.autoPortNames ? "checked" : ""}> Name ports after their LLDP neighbors automatically</label>
      <p class="faint" style="font-size:12.5px;margin:0 0 18px 24px">Each time a switch is read, ports without a name get the name of the device LLDP sees on them, and the config is saved. Names you set yourself are never changed.</p>
      <div class="row"><label class="f"><span>SSH client for the SSH button</span><select id="sshk" onchange="sshClientHint()">
          <option value="">Automatic (this computer's terminal)</option>
          ${(S.sshClients || []).map((c) => `<option value="${esc(c.id)}" ${sshPick(set) === c.id ? "selected" : ""}>${esc(c.name)}${c.found ? "" : " (not found)"}</option>`).join("")}
          <option value="custom" ${sshPick(set) === "custom" ? "selected" : ""}>Custom command</option></select></label><span></span></div>
      <label class="f" id="sshcw" style="margin-bottom:4px;${sshPick(set) === "custom" ? "" : "display:none"}"><span>Command</span><input type="text" id="sshc" class="mono" value="${esc(set.sshCommand || "")}" placeholder="putty.exe -ssh {dest} -P {port}"></label>
      <p class="faint mono" id="sshhint" style="font-size:12px;margin:0 0 4px"></p>
      <p class="faint" style="font-size:12.5px;margin:0 0 18px">{host}, {port}, {user}, {dest} (user@host), {url} (ssh://…) and {name} are filled in for each switch. The password is never passed on.</p>
      <div class="row"><label class="f"><span>Interface font</span><select id="uif" onchange="applyLook({uiFont:this.value,uiScale:$('#uiz').value})">
          <option value="" ${!set.uiFont ? "selected" : ""}>IBM Plex Sans (default)</option>
          <option value="system" ${set.uiFont === "system" ? "selected" : ""}>This computer's font</option>
          <option value="verdana" ${set.uiFont === "verdana" ? "selected" : ""}>Verdana (wide, easy to read)</option></select></label>
        <label class="f"><span>Interface size</span><select id="uiz" onchange="applyLook({uiFont:$('#uif').value,uiScale:this.value})">
          ${[...new Set([75, 90, 100, 110, 125, 150, +set.uiScale || 100])].sort((a, b) => a - b).map((z) => `<option value="${z}" ${(+set.uiScale || 100) === z ? "selected" : ""}>${z}%${z === 100 ? " (default)" : ""}</option>`).join("")}</select></label></div>
      <p class="faint" style="font-size:12.5px;margin:-8px 0 18px">Also with Ctrl + mouse wheel, or Ctrl + plus, minus and 0 (⌘ on a Mac).</p>
      <div style="border-top:1px solid var(--line-soft);padding-top:14px;margin-bottom:16px"><b style="font-weight:600">Automatic firmware updates</b>
        <p class="faint" style="font-size:12.5px;margin:4px 0 10px">Uses the newest image in the firmware library for each switch. MySwitch has to be running for this.</p>
        <label class="check" style="margin-bottom:6px"><input type="radio" name="fa" value="off" ${set.firmwareAuto === "off" ? "checked" : ""}> Off</label>
        <label class="check" style="margin-bottom:6px"><input type="radio" name="fa" value="stage" ${set.firmwareAuto === "stage" ? "checked" : ""}> Copy new firmware to the spare bank, but don't reboot</label>
        <label class="check" style="margin-bottom:10px"><input type="radio" name="fa" value="install" ${set.firmwareAuto === "install" ? "checked" : ""}> Install: copy any time, reboot one switch at a time during the maintenance window</label>
        <div class="row" style="max-width:360px"><label class="f"><span>Window starts</span><input type="text" id="ws" class="mono" value="${esc(set.windowStart)}" placeholder="02:00"></label>
          <label class="f"><span>Window ends</span><input type="text" id="we" class="mono" value="${esc(set.windowEnd)}" placeholder="05:00"></label></div>
        <div class="row" style="max-width:360px;margin-top:4px"><label class="f"><span>Wait between reboots (seconds)</span><input type="number" id="rp" min="0" max="3600" value="${+set.rebootPause || 0}"></label><span></span></div>
        <p class="faint" style="font-size:12.5px;margin:0">When several switches are updated with a reboot, those furthest from the core go first, one at a time. After a switch is back, MySwitch waits this long before the next one restarts, so spanning tree can settle. If a switch doesn't come back properly, the reboots still waiting stop.</p></div>
      <button class="btn primary" onclick="saveSettings()">Save settings</button></div></section>
    <section class="panel" style="margin-top:18px"><h2>App password<span class="grow"></span>${lk.enabled ? `<span class="okchip sev" style="font-weight:400">On</span>` : `<span class="faint" style="font-weight:400;font-size:13px">Off</span>`}</h2><div class="body">
      <p class="muted" style="font-size:13px;margin:0 0 12px">Optional. With a password, MySwitch asks for it when it starts, and the saved switch passwords can't be read without it, not even from the data folder. Without one, anyone who can use this computer account can open MySwitch.</p>
      ${lk.enabled ? `<div class="row" style="align-items:flex-end;max-width:560px"><label class="f"><span>Lock the window after</span><select id="la" onchange="saveLockAfter()">
          ${[0, 5, 15, 30, 60, 240].map((n) => `<option value="${n}" ${n === (lk.lockAfter || 0) ? "selected" : ""}>${n ? (n < 60 ? n + " minutes idle" : n / 60 + (n === 60 ? " hour" : " hours") + " idle") : "Never while running"}</option>`).join("")}</select></label>
          <span style="flex:none;display:flex;gap:6px;margin-bottom:14px"><button class="btn" onclick="lockNow()">Lock now</button></span></div>
        <div style="display:flex;gap:8px"><button class="btn" onclick="openAppPassword('change')">Change password…</button><button class="btn danger" onclick="openAppPassword('remove')">Turn off…</button></div>`
      : `<button class="btn primary" onclick="openAppPassword('set')">Set a password…</button>`}</div></section>
    <section class="panel" style="margin-top:18px"><h2>Data</h2><div class="body">
      <label class="f"><span>Data folder${df.custom ? "" : ' <span class="faint">(default)</span>'}</span>
        <div class="row" style="align-items:center"><input type="text" class="mono" readonly value="${esc(df.path)}"><span style="flex:none;display:flex;gap:6px">
        <button class="btn" onclick="pickDataFolder()">Change…</button><button class="btn" onclick="call('OpenDataFolder')">Open</button>
        ${df.custom ? `<button class="btn" onclick="resetDataFolder()">Use default</button>` : ""}</span></div></label>
      <p class="faint" style="font-size:12.5px;margin:-4px 0 18px">Holds your switches, encrypted credentials, saved configs and map layout. A folder on another disk or a synced drive works; the encryption key travels with it.</p>
      <div class="row" style="align-items:stretch">
        <div class="panel" style="padding:14px 16px;background:var(--panel-2)"><b style="font-weight:600">Export to another computer</b>
          <p class="muted" style="font-size:13px;margin:6px 0 12px">Saves everything to one .sdbak file. Passwords inside are protected by a passphrase you choose here and need again when importing.</p>
          <button class="btn primary" onclick="openExport()">Export…</button></div>
        <div class="panel" style="padding:14px 16px;background:var(--panel-2)"><b style="font-weight:600">Import from a file</b>
          <p class="muted" style="font-size:13px;margin:6px 0 12px">Add the switches from a .sdbak file to this computer, or replace everything here with its contents.</p>
          <button class="btn" onclick="openImport()">Import…</button></div>
      </div></div></section>
    <section class="panel about" style="margin-top:18px"><div class="body" style="display:flex;align-items:center;gap:18px">
      <div style="font-size:28px">${BRAND_LOGO}</div>
      <div><b>MySwitch ${esc(ver)}</b>
        <div class="muted" style="font-size:13px;margin-top:2px">Aruba Network Operations Center · Custom Edition</div>
        <label class="check" style="margin-top:12px"><input type="checkbox" id="autoupd" ${set.noUpdateCheck ? "" : "checked"} onchange="saveAutoUpdate(this.checked)"> Check for new versions automatically <span class="faint">(asks GitHub every few hours; nothing about you or your switches is sent)</span></label>
        <div style="margin-top:10px;display:flex;gap:10px;align-items:center"><button class="btn small" onclick="checkUpdate(this)">${ICON.refresh}Check for updates</button><span id="updres" class="muted" style="font-size:13px"></span></div></div>
    </div></section></div>`;
  sshClientHint();
}

// ---------- language ----------
function langName(list, code) { return (list.find((l) => l.code === code) || { name: "English" }).name; }

async function setLanguage(code) {
  try {
    await call("SaveSettings", { ...S.settings, language: code });
    S.settings = await call("GetSettings");
    await I18N.use(code, api);
    renderSide();
    await renderSettings();
  } catch (e) { toast(e.message, true); }
}

// ---------- optional app password (#13) ----------
function openAppPassword(mode) {
  const title = { set: "Set an app password", change: "Change the app password", remove: "Turn off the app password" }[mode];
  const m = modal(`<h2>${title}</h2><div class="body">
    ${mode !== "set" ? `<label class="f"><span>Current password</span><input type="password" id="ap0" autocomplete="current-password"></label>` : ""}
    ${mode !== "remove" ? `<div class="row"><label class="f"><span>New password</span><input type="password" id="ap1" autocomplete="new-password"></label>
      <label class="f"><span>Repeat it</span><input type="password" id="ap2" autocomplete="new-password"></label></div>
      <p class="faint" style="font-size:12.5px;margin:-4px 0 0">At least 8 characters. There's no way to recover it: if it's forgotten, the saved switch passwords have to be entered again.</p>`
    : `<p class="muted" style="margin:0">MySwitch will open without asking, and the key for the saved switch passwords goes back to being protected only by your computer account.</p>`}
    <div id="apmsg"></div></div>
    <div class="foot"><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn ${mode === "remove" ? "danger" : "primary"}" id="apgo">${mode === "remove" ? "Turn off" : "Save password"}</button></div>`);
  setTimeout(() => $("input", m)?.focus(), 30);
  $("#apgo", m).onclick = async () => {
    const err = (t) => ($("#apmsg", m).innerHTML = `<div class="msg err">${esc(t)}</div>`);
    const cur = $("#ap0", m)?.value || "";
    let next = "";
    if (mode !== "remove") {
      next = $("#ap1", m).value;
      if (next.length < 8) return err("Use at least 8 characters.");
      if (next !== $("#ap2", m).value) return err("The passwords don't match.");
    }
    try {
      await call("SetAppPassword", cur, next);
      closeModal();
      toast(mode === "remove" ? "App password turned off" : "App password saved");
      setupIdleLock();
      renderSettings();
    } catch (e) { err(e.message); }
  };
}

async function saveLockAfter() {
  try {
    await call("SaveSettings", { ...S.settings, lockAfter: +$("#la").value });
    S.settings = await call("GetSettings");
    setupIdleLock();
    toast("Saved");
  } catch (e) { toast(e.message, true); }
}

async function lockNow() {
  await call("LockNow");
  await showLock(await call("AppLock"));
}

// Shows the lock screen and resolves once the right password is entered.
function showLock(info) {
  return new Promise((resolve) => {
    closeModal();
    $("#lockscreen")?.remove();
    const v = document.createElement("div");
    v.id = "lockscreen";
    v.className = "lockscreen";
    v.innerHTML = `<form class="lockbox" autocomplete="off">
      <div class="brand" style="justify-content:center;margin-bottom:12px">${BRAND_LOGO}<b style="font-size:22px">MySwitch</b></div>
      <h2>MySwitch is locked</h2>
      <p class="muted">${info.starting ? "Enter the app password to open your switches." : "Enter the app password to continue."}</p>
      <input type="password" id="lkp" placeholder="App password" autocomplete="current-password">
      <div id="lkmsg"></div>
      <button class="btn primary" id="lkgo" type="submit">Unlock</button>
      ${info.starting ? `<a class="faint" id="lkforgot" style="font-size:12.5px;margin-top:6px;cursor:pointer">Forgot the password?</a>` : ""}
    </form>`;
    document.body.appendChild(v);
    const inp = $("#lkp", v);
    setTimeout(() => inp.focus(), 30);
    $("form", v).onsubmit = async (e) => {
      e.preventDefault();
      const b = $("#lkgo", v);
      b.disabled = true; b.textContent = "Checking…";
      try {
        await call("Unlock", inp.value);
        v.remove();
        resolve();
      } catch (err) {
        $("#lkmsg", v).innerHTML = `<div class="msg err">${esc(err.message === "wrong password" ? "That's not the password." : err.message)}</div>`;
        inp.value = ""; inp.focus();
        b.disabled = false; b.textContent = "Unlock";
      }
    };
    const f = $("#lkforgot", v);
    if (f) f.onclick = () => {
      $("#lkmsg", v).innerHTML = `<div class="msg warnm" style="text-align:left">Without the password, the saved switch passwords can't be read. MySwitch can start over without it: your switches, settings, config copies and map stay, but every saved password is cleared and has to be entered again under Settings → Credentials.
        <div style="margin-top:10px"><button class="btn danger small" type="button" id="lkreset">Clear saved passwords and open</button></div></div>`;
      $("#lkreset", v).onclick = async () => {
        try { await call("ForgetAppPassword"); v.remove(); toast("App password removed. Enter the switch passwords again under Settings → Credentials.", true); resolve(); }
        catch (err) { toast(err.message, true); }
      };
    };
  });
}

// Locks the window after the idle time set in Settings.
let idleTimer = null;
function setupIdleLock() {
  clearTimeout(idleTimer);
  call("AppLock").then((info) => {
    S.lockAfter = info.enabled ? info.lockAfter : 0;
    bumpIdle();
  }).catch(() => {});
}
function bumpIdle() {
  clearTimeout(idleTimer);
  if (!S.lockAfter || $("#lockscreen")) return;
  idleTimer = setTimeout(() => lockNow().then(bumpIdle), S.lockAfter * 60000);
}
for (const ev of ["mousemove", "keydown", "mousedown", "wheel"]) document.addEventListener(ev, () => { if (S.lockAfter) bumpIdle(); }, { passive: true });

// ---------- data folder, export, import ----------
async function pickDataFolder() {
  let info;
  try { info = await call("PickDataFolder"); } catch (e) { toast(e.message, true); return; }
  if (!info) return;
  confirmFolder(info, false);
}

async function resetDataFolder() {
  confirmFolder(await call("DefaultFolderInfo"), true);
}

function confirmFolder(info, isDefault) {
  if (info.same) { toast("That's already the data folder"); return; }
  if (!info.writable) { toast("MySwitch can't write to " + info.path, true); return; }
  const where = isDefault ? "the default folder" : "this folder";
  const choices = info.hasData
    ? `<p>${isDefault ? "The default folder" : "This folder"} already has MySwitch data with ${plural(info.switches, "switch").replace("switchs", "switches")}.</p>
       <label class="check" style="margin-bottom:8px"><input type="radio" name="fm" value="use" checked> Use the data that's there</label>
       <label class="check"><input type="radio" name="fm" value="move"> Replace it with my current data</label>`
    : `<p>Your current data will be copied to ${where}.</p>
       <label class="check" style="margin-bottom:8px"><input type="radio" name="fm" value="move" checked> Move it, and remove it from the old folder</label>
       <label class="check"><input type="radio" name="fm" value="copy"> Copy it, and leave the old folder as it is</label>`;
  const m = modal(`<h2>Change data folder</h2><div class="body"><p class="mono" style="margin-top:0;user-select:text;word-break:break-all">${esc(info.path)}</p>${choices}<div id="fmsg"></div></div>
    <div class="foot"><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="fgo">Switch folder</button></div>`);
  $("#fgo", m).onclick = async () => {
    const mode = $("input[name=fm]:checked", m).value;
    const b = $("#fgo", m);
    b.disabled = true; b.textContent = "Switching…";
    try {
      await call("ChangeDataFolder", info.path, mode);
      closeModal();
      toast("Now using " + info.path);
      renderSettings();
    } catch (e) {
      $("#fmsg", m).innerHTML = `<div class="msg err">${esc(e.message)}</div>`;
      b.disabled = false; b.textContent = "Switch folder";
    }
  };
}

function openExport() {
  const m = modal(`<h2>Export to another computer</h2><div class="body">
    <div class="row"><label class="f"><span>Passphrase</span><input type="password" id="ep1" autocomplete="new-password"></label>
    <label class="f"><span>Repeat passphrase</span><input type="password" id="ep2" autocomplete="new-password"></label></div>
    <p class="faint" style="font-size:12.5px;margin:-4px 0 14px">At least 8 characters. Without it, the passwords in the file can't be read, so keep it somewhere safe.</p>
    <label class="check"><input type="checkbox" id="eh" checked> Include saved configs and last readings</label><div id="emsg"></div></div>
    <div class="foot"><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="ego">Export…</button></div>`);
  $("#ego", m).onclick = async () => {
    const p1 = $("#ep1", m).value, p2 = $("#ep2", m).value;
    const err = (t) => ($("#emsg", m).innerHTML = `<div class="msg err">${esc(t)}</div>`);
    if (p1.length < 8) return err("Use at least 8 characters.");
    if (p1 !== p2) return err("The passphrases don't match.");
    try {
      const path = await call("ExportData", p1, $("#eh", m).checked);
      closeModal();
      toast("Exported to " + path);
    } catch (e) { if (e.message !== "cancelled") err(e.message); }
  };
}

async function openImport() {
  let path;
  try { path = await call("PickImportFile"); } catch (e) { toast(e.message, true); return; }
  if (!path) return;
  const m = modal(`<h2>Import from a file</h2><div class="body">
    <p class="mono" style="margin-top:0;user-select:text;word-break:break-all">${esc(path)}</p>
    <label class="f"><span>Passphrase used for the export</span><input type="password" id="ip" autocomplete="off"></label>
    <div id="iinfo"></div>
    <label class="check" style="margin-bottom:8px"><input type="radio" name="im" value="merge" checked> Add its switches to the ones here <span class="faint">(switches already here are skipped)</span></label>
    <label class="check"><input type="radio" name="im" value="replace"> Replace everything here with the file's contents</label>
    <div id="imsg"></div></div>
    <div class="foot"><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="igo">Import</button></div>`);
  const err = (t) => ($("#imsg", m).innerHTML = `<div class="msg err">${esc(t)}</div>`);
  $("#ip", m).onchange = async () => {
    try {
      const i = await call("InspectImport", path, $("#ip", m).value);
      $("#iinfo", m).innerHTML = `<p class="muted" style="font-size:13px;margin:-4px 0 14px">${plural(i.switches, "switch").replace("switchs", "switches")}, exported ${new Date(i.createdAt).toLocaleString()}${i.history ? ", with saved configs" : ""}.</p>`;
      $("#imsg", m).innerHTML = "";
    } catch (e) { err(e.message); }
  };
  $("#igo", m).onclick = async () => {
    const mode = $("input[name=im]:checked", m).value;
    if (mode === "replace" && !(await askConfirm("Replace all switches, credentials and settings on this computer with the file's contents?", "Replace"))) return;
    try {
      const r = await call("ImportData", path, $("#ip", m).value, mode);
      closeModal();
      toast(`Imported ${plural(r.added, "switch").replace("switchs", "switches")}${r.skipped?.length ? `, skipped ${r.skipped.length} already here` : ""}`);
      location.hash = "#/dashboard";
    } catch (e) { err(e.message === "wrong passphrase" ? "That passphrase doesn't open this file." : e.message); }
  };
}

function checkMethodText(m) {
  if (m === "ping") return "Pings each switch. Opens no SSH connections, but ping (ICMP) has to reach the switches.";
  if (m === "off") return "No background checks. Online and offline only change when a switch is read, on the schedule below or with Collect now.";
  return "Opens a connection to each switch's SSH port. Switches log every check as an SSH connection.";
}

function checkMethodHint() {
  const m = $("#cm").value;
  $("#cmhint").textContent = checkMethodText(m);
  $("#pi").disabled = m === "off";
}

async function saveSettings() {
  try {
    await call("SaveSettings", { ...S.settings, checkMethod: $("#cm").value, pingInterval: +$("#pi").value, collectInterval: +$("#ci").value, parallel: +$("#pa").value, keepBackups: +$("#kb").value, cpuWarn: +$("#cw").value, memWarn: +$("#mw").value, ignoreSnmp: $("#is").checked, hardwarePhotos: $("#hp").checked, autoPortNames: $("#apn").checked, firmwareAuto: $("input[name=fa]:checked").value, windowStart: $("#ws").value.trim(), windowEnd: $("#we").value.trim(), rebootPause: Math.max(0, +$("#rp").value || 0), lockAfter: S.settings.lockAfter || 0, language: S.settings.language || "", sshClient: $("#sshk").value, sshCommand: $("#sshc").value.trim(), uiFont: $("#uif").value, uiScale: +$("#uiz").value });
    S.settings = await call("GetSettings");
    toast("Settings saved");
  } catch (e) { toast(e.message, true); }
}

function editCred(id) {
  const c = S.creds.find((x) => x.id === id) || {};
  const m = modal(`<h2>${id ? "Edit credentials" : "Add credentials"}</h2><div class="body">
    <label class="f"><span>Name</span><input type="text" id="cn" value="${esc(c.name || "")}" placeholder="Core switches"></label>
    <div class="row"><label class="f"><span>Username</span><input type="text" id="cu2" value="${esc(c.username || "")}"></label>
    <label class="f"><span>Password${id ? ' <span class="faint">(leave empty to keep)</span>' : ""}</span><input type="password" id="cp2"></label></div><div id="cmsg"></div></div>
    <div class="foot"><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="csave">Save</button></div>`);
  $("#csave", m).onclick = async () => {
    try {
      await call("SaveCredential", { id: id || "", name: $("#cn", m).value.trim(), username: $("#cu2", m).value.trim(), password: $("#cp2", m).value, kind: c.kind || "" });
      closeModal();
      renderSettings();
    } catch (e) { $("#cmsg", m).innerHTML = `<div class="msg err">${esc(e.message)}</div>`; }
  };
}

async function delCred(id) {
  const c = S.creds.find((x) => x.id === id);
  if (!(await askConfirm(`Remove the credentials "${c?.name || ""}"? Switches still using them have to be moved to other credentials first.`, "Remove"))) return;
  try { await call("DeleteCredential", id); renderSettings(); } catch (e) { toast(e.message, true); }
}

// ---------- app updates ----------
function openURL(u) { call("OpenURL", u).catch(() => {}); }

function skippedVersion() {
  try { return localStorage.getItem("sd-skip-version") || ""; } catch { return ""; }
}

function showUpdate(u, force) {
  const bar = $("#updbar");
  if (!bar || !u?.available) return;
  if (!force && skippedVersion() === u.latest) return;
  S.update = u;
  bar.innerHTML = `<div class="updbar"><b>MySwitch ${esc(u.latest)} is available.</b><span>You have ${esc(u.current)}.</span><span class="grow"></span>
    <button class="ubtn" data-open-url="${esc(u.url)}">Download update</button>
    <button class="ulink" onclick="hideUpdate()">Later</button></div>`;
  $("#content").classList.add("hasupd");
}

function hideUpdate() {
  try { localStorage.setItem("sd-skip-version", S.update?.latest || ""); } catch {}
  $("#updbar").innerHTML = "";
  $("#content").classList.remove("hasupd");
}

async function checkUpdate(btn) {
  btn?.classList.add("spin");
  const res = $("#updres");
  try {
    const u = await call("CheckForUpdate");
    if (u.available) {
      showUpdate(u, true);
      if (res) res.innerHTML = `Version ${esc(u.latest)} is available.`;
    } else if (res) res.textContent = `You're on the latest version (${u.current}).`;
  } catch (e) { if (res) res.textContent = e.message; }
  btn?.classList.remove("spin");
}

// ---------- boot ----------
// showError puts an error on the page instead of leaving it blank, with the
// details to share with the IT administrator.
function showError(where, e) {
  console.error(where, e);
  const msg = `${where}: ${e?.message || e}${e?.stack ? "\n\n" + e.stack : ""}\n\nMySwitch ${S.version || ""} · ${navigator.userAgent}`;
  const box = document.createElement("div");
  box.className = "page";
  box.innerHTML = `<div class="panel" style="max-width:820px"><h2>Something went wrong</h2><div class="body">
    <p class="muted" style="margin-top:0">This page couldn't be shown. Please copy the details below and contact your IT Administrator.</p>
    <pre class="code mono" style="white-space:pre-wrap;max-height:260px;overflow:auto"></pre>
    <button class="btn" data-copy>Copy details</button> <button class="btn" data-go="#/dashboard">Back to dashboard</button></div></div>`;
  $("pre", box).textContent = msg;
  $("[data-copy]", box).onclick = () => navigator.clipboard?.writeText(msg).then(() => toast("Copied"));
  const main = $("#main");
  main.innerHTML = "";
  main.appendChild(box);
}

window.addEventListener("unhandledrejection", (e) => toast("Error: " + (e.reason?.message || e.reason), true));
window.addEventListener("error", (e) => toast("Error: " + e.message, true));

// ---------- network adapter (NIC) picker & fast subnet scanner ----------

async function refreshNICState() {
  try {
    S.nics = (await call("ListNICs")) || [];
    S.activeNIC = (await call("GetActiveNIC")) || "";
    const hit = S.nics.find((n) => n.ip === S.activeNIC);
    S.activeNICName = hit ? hit.name : (S.settings?.bindNic || "");
    renderSide();
  } catch {}
}

async function openNICModal(isStartup) {
  await refreshNICState();
  const nics = S.nics || [];
  let pickedIP = S.activeNIC || "";
  if (isStartup && !pickedIP && nics.length > 0) {
    const eth = nics.find((n) => n.kind === "ethernet") || nics[0];
    pickedIP = eth ? eth.ip : "";
  }
  const m = modal(`<h2>🔌 Pilih Network Adapter (Ethernet / Wi-Fi)<span class="grow"></span><button type="button" class="btn small" id="nicRefBtn">${ICON.refresh}Refresh</button></h2>
    <div class="body">
      <p class="muted" style="margin-top:0">Pilih kartu jaringan (NIC) yang terhubung ke jaringan switch Anda sebagai referensi <b>Scan Subnet</b> dan jalur koneksi <b>SSH / Web</b>:</p>
      <div class="nic-list" id="nicList"></div>
      <label class="check" style="margin-top:4px"><input type="checkbox" id="nicSkip" ${S.settings?.skipStartupNic ? "checked" : ""}> <span>Jangan tampilkan otomatis saat baru buka aplikasi <span class="faint">(bisa diganti kapan saja di pojok kiri bawah)</span></span></label>
      <div id="nicMsg"></div>
    </div>
    <div class="foot">
      ${isStartup ? `<button class="btn" data-close>Lewati</button>` : `<button class="btn" data-close>Cancel</button>`}
      <span class="grow"></span>
      <button class="btn" id="nicScanBtn">🔍 Gunakan &amp; Scan Subnet Ini</button>
      <button class="btn primary" id="nicApplyBtn">Gunakan Adapter Ini</button>
    </div>`, true);

  const drawCards = () => {
    const box = $("#nicList", m);
    if (!box) return;
    const rows = (S.nics || []).map((n) => {
      const on = pickedIP === n.ip;
      const badgeLabel = n.kind === "wifi" ? "Wi-Fi" : n.kind === "virtual" ? "Virtual" : "Ethernet";
      return `<label class="nic-card${on ? " on" : ""}" data-ip="${esc(n.ip)}">
        <input type="radio" name="nicpick" value="${esc(n.ip)}" ${on ? "checked" : ""}>
        <div style="flex:1;min-width:0">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <b>${esc(n.name)}</b>
            <span class="nic-badge ${esc(n.kind)}">${badgeLabel}</span>
            <span class="mono" style="color:#38bdf8;font-weight:600">${esc(n.ip)}</span>
          </div>
          <div class="faint" style="font-size:12px;margin-top:3px">
            Subnet <span class="mono">${esc(n.cidr)}</span> · Scan Range <span class="mono">${esc(n.rangeHint)}</span>${n.mac ? ` · MAC <span class="mono">${esc(n.mac)}</span>` : ""}
          </div>
        </div>
      </label>`;
    });
    const autoOn = !pickedIP;
    rows.push(`<label class="nic-card${autoOn ? " on" : ""}" data-ip="">
      <input type="radio" name="nicpick" value="" ${autoOn ? "checked" : ""}>
      <div style="flex:1;min-width:0">
        <div style="display:flex;align-items:center;gap:8px">
          <b>Auto (Semua Interface / Default OS)</b>
          <span class="nic-badge virtual">Default</span>
        </div>
        <div class="faint" style="font-size:12px;margin-top:3px">Gunakan tabel routing bawaan sistem operasi tanpa mengunci ke 1 kartu jaringan tertentu.</div>
      </div>
    </label>`);
    box.innerHTML = rows.join("");
    for (const card of $$(".nic-card", box)) {
      card.onclick = () => {
        pickedIP = card.dataset.ip || "";
        drawCards();
      };
    }
  };
  drawCards();

  $("#nicRefBtn", m).onclick = async () => {
    await refreshNICState();
    drawCards();
    toast("Daftar Network Adapter diperbarui");
  };

  const applyChoice = async (openScanner) => {
    const nic = (S.nics || []).find((n) => n.ip === pickedIP);
    const skip = $("#nicSkip", m).checked;
    try {
      await call("SetActiveNIC", pickedIP, nic ? nic.name : "", skip);
      S.activeNIC = pickedIP;
      S.activeNICName = nic ? nic.name : "";
      if (S.settings) {
        S.settings.bindIp = pickedIP;
        S.settings.bindNic = S.activeNICName;
        S.settings.skipStartupNic = skip;
      }
      renderSide();
      closeModal();
      toast(nic ? `Menggunakan adapter ${nic.name} (${nic.ip})` : "Menggunakan mode NIC: Auto (Default OS)");
      if (openScanner) {
        const range = nic ? nic.rangeHint : (S.nics?.[0]?.rangeHint || "10.0.0.1 - 10.0.0.254");
        openSubnetScanModal(range, true);
      }
    } catch (e) {
      $("#nicMsg", m).innerHTML = `<div class="msg err">${esc(e.message)}</div>`;
    }
  };

  $("#nicApplyBtn", m).onclick = () => applyChoice(false);
  $("#nicScanBtn", m).onclick = () => applyChoice(true);
}

async function openSubnetScanModal(initialTarget, autoStart) {
  await refreshNICState();
  S.creds = await call("Credentials").catch(() => []);
  const activeNic = (S.nics || []).find((n) => n.ip === S.activeNIC) || (S.nics || [])[0];
  const defTarget = initialTarget || (activeNic ? activeNic.rangeHint : "10.0.0.1 - 10.0.0.254");
  let discovered = [];

  const m = modal(`<h2>🔍 Scan Subnet Switch Aktif</h2>
    <div class="body">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;font-size:12.5px">
        <span class="faint">Adapter Aktif:</span>
        <span class="tag" style="color:#38bdf8;border-color:rgba(56,189,248,.35);background:rgba(56,189,248,.1)">🔌 ${S.activeNIC ? `${esc(S.activeNICName || "NIC")} (${esc(S.activeNIC)})` : "Auto (Default OS)"}</span>
        <button type="button" class="btn small" id="scChangeNic">Ganti NIC…</button>
        ${(S.nics || []).length > 1 ? `<span class="faint" style="margin-left:4px">Isi cepat subnet:</span>` + (S.nics || []).slice(0, 3).map((n) => `<button type="button" class="btn small" data-fill-range="${esc(n.rangeHint)}">${esc(n.name)} (${esc(n.cidr)})</button>`).join("") : ""}
      </div>
      <div class="row" style="align-items:flex-end;margin-bottom:12px">
        <label class="f" style="flex:1;margin:0"><span>Range IP atau Subnet CIDR yang akan di-scan (port SSH 22 / HTTPS 443 / HTTP 80)</span>
          <input type="text" id="scTarget" class="mono" value="${esc(defTarget)}" placeholder="10.0.0.1 - 10.0.0.254 atau 10.0.0.0/24">
        </label>
        <button type="button" class="btn primary" id="scRunBtn" style="height:34px">🔍 Scan Sekarang</button>
      </div>
      <div id="scResults"><div class="panel"><div class="empty" style="padding:20px"><p class="muted">Klik <b>Scan Sekarang</b> untuk mencari perangkat switch yang aktif di subnet ini.</p></div></div></div>
      <div id="scAddForm" style="display:none;margin-top:14px;padding-top:12px;border-top:1px solid var(--line-soft)">
        <div class="row">
          <label class="f"><span>Credentials</span><select id="scCred">${credOptions(sshCreds()[0]?.id)}</select></label>
          <label class="f"><span>Site (opsional)</span><input type="text" id="scSite" value="${esc(S.site && S.site !== NO_SITE ? S.site : "")}" placeholder="e.g. Building-A"></label>
        </div>
        <div id="scNewCred" class="row" style="display:none">
          <label class="f"><span>Username</span><input type="text" id="scUser" value="admin"></label>
          <label class="f"><span>Password</span><input type="password" id="scPass"></label>
        </div>
      </div>
      <div id="scMsg"></div>
    </div>
    <div class="foot">
      <span class="grow"></span>
      <button class="btn" data-close>Close</button>
      <button class="btn primary" id="scAddBtn" style="display:none">Add Selected Switches</button>
    </div>`, true);

  $("#scChangeNic", m).onclick = () => { closeModal(); openNICModal(false); };
  for (const b of $$("[data-fill-range]", m)) {
    b.onclick = () => { $("#scTarget", m).value = b.dataset.fillRange; };
  }
  const scCred = $("#scCred", m);
  const toggleCred = () => { $("#scNewCred", m).style.display = scCred.value === "__new" || !sshCreds().length ? "flex" : "none"; };
  if (!sshCreds().length) scCred.value = "__new";
  scCred.onchange = toggleCred;
  toggleCred();

  const runScan = async () => {
    const target = $("#scTarget", m).value.trim();
    const btn = $("#scRunBtn", m);
    const resBox = $("#scResults", m);
    if (!target) return;
    btn.disabled = true;
    btn.textContent = "Scanning…";
    $("#scMsg", m).innerHTML = "";
    resBox.innerHTML = `<div class="panel"><div class="empty" style="padding:24px"><h3>Scanning ${esc(target)}…</h3><p class="muted">Mengecek hingga 254 IP secara paralel pada port 22, 443, dan 80 (±2–3 detik)…</p></div></div>`;
    try {
      discovered = (await call("ScanSubnet", target)) || [];
      if (!discovered.length) {
        resBox.innerHTML = `<div class="panel"><div class="empty" style="padding:22px"><h3>Tidak ada switch ditemukan</h3><p class="muted">Tidak ada perangkat yang merespons pada port 22, 443, atau 80 di <b>${esc(target)}</b>. Pastikan kabel LAN / adapter NIC sudah benar.</p></div></div>`;
        $("#scAddForm", m).style.display = "none";
        $("#scAddBtn", m).style.display = "none";
        return;
      }
      const newCount = discovered.filter((d) => !d.existingId).length;
      const famLabel = (f) => ({ "aos-cx": "Aruba AOS-CX", "aos-s": "Aruba AOS-S", "instant-on": "Web / Instant On" }[f] || "Auto-detect (SSH)");
      resBox.innerHTML = `<div class="panel"><div style="max-height:240px;overflow:auto"><table>
        <thead><tr><th style="width:32px"><input type="checkbox" id="scAll" ${newCount ? "checked" : ""}></th><th>IP Address</th><th>Open Ports</th><th>Detected Type</th><th>Switch Name (opsional)</th></tr></thead>
        <tbody>${discovered.map((h, i) => `<tr>
          <td><input type="checkbox" class="sc-pick" data-idx="${i}" ${h.existingId ? "disabled" : "checked"}></td>
          <td class="mono"><b>${esc(h.ip)}</b></td>
          <td class="mono">${(h.ports || []).map((p) => `<span class="tag">${p === 22 ? "SSH 22" : p === 443 ? "HTTPS 443" : "HTTP 80"}</span>`).join(" ")}</td>
          <td>${h.existingId ? `<span class="sev okchip">Sudah ada (${esc(h.existingName)})</span>` : `<span class="vchip proav" title="${esc(h.sshBanner || "")}">${esc(famLabel(h.familyGuess))}</span>`}</td>
          <td>${h.existingId ? `<span class="faint">—</span>` : `<input type="text" class="sc-name" data-idx="${i}" placeholder="Auto dari hostname" style="height:26px;font-size:12.5px;width:160px">`}</td>
        </tr>`).join("")}</tbody></table></div>
        <div class="faint" style="padding:8px 14px;font-size:12px">Ditemukan ${discovered.length} perangkat aktif (${newCount} perangkat baru siap ditambahkan).</div></div>`;
      const allCb = $("#scAll", m);
      if (allCb) {
        allCb.onchange = () => {
          for (const cb of $$(".sc-pick", m)) if (!cb.disabled) cb.checked = allCb.checked;
        };
      }
      $("#scAddForm", m).style.display = newCount ? "" : "none";
      $("#scAddBtn", m).style.display = newCount ? "" : "none";
    } catch (e) {
      resBox.innerHTML = `<div class="msg err">${esc(e.message)}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = "🔍 Scan Sekarang";
    }
  };

  $("#scRunBtn", m).onclick = runScan;
  $("#scTarget", m).addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); runScan(); } });

  $("#scAddBtn", m).onclick = async () => {
    const picks = $$(".sc-pick:checked", m).map((cb) => +cb.dataset.idx);
    if (!picks.length) {
      $("#scMsg", m).innerHTML = `<div class="msg err">Pilih minimal 1 switch untuk ditambahkan.</div>`;
      return;
    }
    try {
      let cid = scCred.value;
      if (cid === "__new") {
        cid = (await call("SaveCredential", { name: $("#scUser", m).value.trim(), username: $("#scUser", m).value.trim(), password: $("#scPass", m).value })).id;
      }
      const site = $("#scSite", m).value.trim();
      let added = 0;
      for (const idx of picks) {
        const h = discovered[idx];
        const nameInp = $(`.sc-name[data-idx="${idx}"]`, m);
        const customName = nameInp ? nameInp.value.trim() : "";
        await call("SaveSwitch", {
          name: customName,
          host: h.ip,
          port: h.webOnly ? (h.ports.includes(443) ? 443 : 80) : 22,
          web: !!h.webOnly,
          family: h.familyGuess || "",
          credentialId: cid,
          site,
        });
        added++;
      }
      closeModal();
      toast(`Berhasil menambahkan ${added} switch. Sedang membaca data…`);
      location.hash = "#/switches";
    } catch (e) {
      $("#scMsg", m).innerHTML = `<div class="msg err">${esc(e.message)}</div>`;
    }
  };

  if (autoStart) runScan();
}

// ---------- switch configuration templates (IP-free provisioning) ----------

async function openSaveTemplateModal(switchId) {
  const sw = S.detail?.id === switchId ? S.detail : (S.dash?.switches || []).find((x) => x.id === switchId);
  const snap = S.detail?.id === switchId ? S.detail.snapshot : null;
  const baseName = sw ? (sw.name || sw.summary?.hostname || sw.host) : "Switch";
  const vlanCount = snap?.vlans?.length || sw?.summary?.vlans || 0;
  const portCount = snap?.ports?.length || sw?.summary?.portsTotal || 0;

  const m = modal(`<h2>💾 Save Switch as Template</h2>
    <div class="body">
      <p class="muted" style="margin-top:0">Simpan konfigurasi <b>${esc(baseName)}</b> sebagai Template siap pakai untuk switch baru. <b>IP Address management, Default Gateway, dan Hostname lama otomatis dikosongkan</b> agar tidak bentrok.</p>
      <div class="msg okm" style="margin-bottom:12px">
        ✅ Tercakup: <b>${vlanCount} VLAN</b>, <b>IGMP Snooping</b>, <b>Dante QoS / EEE</b>, <b>Jumbo MTU</b>, <b>STP / NTP</b>, dan <b>${portCount} Port mapping</b>.<br>
        🛡️ Dikosongkan otomatis: <code>ip address</code>, <code>ip default-gateway</code>, <code>hostname</code>, MAC &amp; SSH keys.
      </div>
      <label class="f"><span>Nama Template</span><input type="text" id="tplName" value="${esc(baseName)} Template" autofocus></label>
      <label class="f"><span>Catatan / Deskripsi (opsional)</span><input type="text" id="tplNotes" placeholder="Contoh: Standar Switch 24-Port Audio Dante + VLAN"></label>
      <div id="tplSaveMsg"></div>
    </div>
    <div class="foot">
      <span class="grow"></span>
      <button class="btn" data-close>Cancel</button>
      <button class="btn" id="tplSaveExportBtn">📤 Simpan &amp; Export .cfg (Untuk Console)</button>
      <button class="btn primary" id="tplSaveBtn">💾 Simpan Template</button>
    </div>`);

  const saveTpl = async (openExport) => {
    const name = $("#tplName", m).value.trim();
    const notes = $("#tplNotes", m).value.trim();
    if (!name) {
      $("#tplSaveMsg", m).innerHTML = `<div class="msg err">Masukkan nama template.</div>`;
      return;
    }
    try {
      const saved = await call("SaveSwitchAsTemplate", switchId, name, notes);
      closeModal();
      toast(`Template "${saved.name}" berhasil disimpan (${saved.vlans?.length || 0} VLAN, tanpa IP address).`);
      if (openExport) openExportTemplateCfgModal(saved.id);
    } catch (e) {
      $("#tplSaveMsg", m).innerHTML = `<div class="msg err">${esc(e.message)}</div>`;
    }
  };
  $("#tplSaveBtn", m).onclick = () => saveTpl(false);
  $("#tplSaveExportBtn", m).onclick = () => saveTpl(true);
}

async function openApplyTemplateModal(switchId) {
  const templates = (await call("Templates").catch(() => [])) || [];
  if (!templates.length) {
    toast("Belum ada template. Klik 'Save Template' pada salah satu switch atau buat di menu Templates.", true);
    openTemplatesManagerModal();
    return;
  }
  const sw = S.detail?.id === switchId ? S.detail : (S.dash?.switches || []).find((x) => x.id === switchId);
  if (!sw) return;
  const snap = S.detail?.id === switchId ? S.detail.snapshot : null;
  const swName = sw.name || snap?.facts?.hostname || sw.host;
  const isCX = (snap?.family || sw.family) === "aos-cx";

  // Detect probable uplink ports via LLDP neighbors so the user can protect them with 1 checkbox
  const uplinkPorts = [];
  for (const nb of snap?.neighbors || []) {
    if (/bridge|switch|router/i.test(nb.capabilities || "") && nb.localPort && !uplinkPorts.includes(nb.localPort)) {
      uplinkPorts.push(nb.localPort);
    }
  }

  const m = modal(`<h2>🧩 Apply Config Template — ${esc(swName)}</h2>
    <div class="body">
      <p class="muted" style="margin-top:0">Terapkan template konfigurasi ke <b>${esc(swName)}</b> (<span class="mono">${esc(sw.host)}</span>). IP address switch ini <b>tidak akan diubah</b> sehingga koneksi tetap aman.</p>
      <div class="row">
        <label class="f" style="flex:1.3"><span>Pilih Template</span>
          <select id="atTpl">${templates.map((t) => `<option value="${esc(t.id)}">${esc(t.name)} (${t.vlans?.length || 0} VLANs${t.sourceModel ? " · " + esc(t.sourceModel) : ""})</option>`).join("")}</select>
        </label>
        <label class="f" style="flex:1"><span>Hostname Baru (kosongkan jika tidak ganti)</span>
          <input type="text" id="atHost" placeholder="Tetap: ${esc(snap?.facts?.hostname || swName)}">
        </label>
      </div>
      <div id="atSummary" class="faint" style="font-size:12px;margin:-4px 0 12px"></div>

      <div style="font-size:12.5px;font-weight:500;margin-bottom:6px">Komponen yang akan diterapkan ke switch ini:</div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px">
        <label class="check"><input type="checkbox" id="atVlans" checked> <span><b>Daftar VLAN &amp; Nama VLAN</b> <span class="faint">(tanpa menyentuh IP address VLAN)</span></span></label>
        <label class="check"><input type="checkbox" id="atIgmp" checked> <span><b>IGMP Snooping</b> sesuai pengaturan VLAN di template</span></label>
        <label class="check" style="margin-left:22px"><input type="checkbox" id="atQuerier"> <span>Jadikan switch ini <b>IGMP Querier</b> <span class="faint">(⚠️ biarkan OFF untuk switch baru/edge agar tidak bentrok dengan Core)</span></span></label>
        <label class="check"><input type="checkbox" id="atDante" checked> <span><b>Dante QoS &amp; Audio Profile</b> <span class="faint">(DSCP Trust, DSCP 56→7 &amp; 46→6, Strict Priority, Disable EEE)</span></span></label>
        <label class="check"><input type="checkbox" id="atJumbo"> <span><b>Enable Jumbo Frames / MTU</b> (<code>${isCX ? "mtu 9198" : "jumbo"}</code>) <span class="faint">— aktifkan jika dipakai untuk Video-over-IP (NDI / NAS)</span></span></label>
        <label class="check"><input type="checkbox" id="atSys" checked> <span><b>Global System Settings</b> <span class="faint">(Spanning Tree &amp; NTP Server)</span></span></label>
        <label class="check"><input type="checkbox" id="atPortVlans"> <span><b>Clone Port VLAN Assignments (Untagged / Tagged per port)</b> <span class="faint">— otomatis memetakan nomor port yang cocok</span></span></label>
        <label class="check"><input type="checkbox" id="atPortNames"> <span><b>Clone Port Descriptions / Names</b></span></label>
      </div>

      <label class="f"><span>Jangan ubah port berikut (Skip Uplink / Management Port, pisahkan dengan koma)</span>
        <input type="text" id="atSkip" class="mono" value="${esc(uplinkPorts.join(", "))}" placeholder="Contoh: 1/1/24 atau 24">
      </label>
      <label class="check"><input type="checkbox" id="atSave" checked> Save to startup config (write memory)</label>
      <div id="atMsg"></div>
    </div>
    <div class="foot">
      <button class="btn" id="atExportCfgBtn" title="Export file .cfg atau copy perintah CLI untuk paste via kabel Console">📤 Export .cfg / Console CLI</button>
      <span class="grow"></span>
      <button class="btn" data-close>Cancel</button>
      <button class="btn primary" id="atPreviewBtn">Review CLI changes</button>
    </div>`, true);

  $("#atExportCfgBtn", m).onclick = () => {
    const tid = $("#atTpl", m).value;
    closeModal();
    openExportTemplateCfgModal(tid);
  };

  const syncTplInfo = () => {
    const t = templates.find((x) => x.id === $("#atTpl", m).value) || templates[0];
    if (!t) return;
    $("#atDante", m).checked = !!t.danteQos;
    $("#atJumbo", m).checked = !!t.jumboMtu;
    const vList = (t.vlans || []).map((v) => `${v.id}${v.name ? " (" + v.name + ")" : ""}`).slice(0, 8).join(", ");
    $("#atSummary", m).innerHTML = `${t.notes ? `<b>${esc(t.notes)}</b> · ` : ""}VLANs: <span class="mono">${esc(vList)}${(t.vlans?.length || 0) > 8 ? "…" : ""}</span> · ${t.ports?.length || 0} ports di template`;
  };
  $("#atTpl", m).onchange = syncTplInfo;
  syncTplInfo();

  $("#atPreviewBtn", m).onclick = async () => {
    const skipPorts = $("#atSkip", m).value.split(",").map((s) => s.trim()).filter(Boolean);
    const req = {
      templateId: $("#atTpl", m).value,
      newHostname: $("#atHost", m).value.trim(),
      includeVlans: $("#atVlans", m).checked,
      includeIgmp: $("#atIgmp", m).checked,
      igmpQuerier: $("#atQuerier", m).checked,
      includeDanteQos: $("#atDante", m).checked,
      jumboMtu: $("#atJumbo", m).checked,
      includeSystem: $("#atSys", m).checked,
      includePortVlans: $("#atPortVlans", m).checked,
      includePortNames: $("#atPortNames", m).checked,
      skipPorts,
      save: $("#atSave", m).checked,
    };
    try {
      const cmds = await call("PreviewTemplate", switchId, req);
      closeModal();
      const note = `🛡️ <b>Aman dari konflik IP:</b> Tidak ada perintah <code>ip address</code> atau <code>ip default-gateway</code> di dalam template ini.`;
      confirmCommands(req, cmds, "ApplyTemplate", note);
    } catch (e) {
      $("#atMsg", m).innerHTML = `<div class="msg err">${esc(e.message)}</div>`;
    }
  };
}

async function openTemplatesManagerModal() {
  let list = (await call("Templates").catch(() => [])) || [];
  const m = modal(`<h2>🧩 Switch Config Templates (No-IP Provisioning)</h2>
    <div class="body">
      <p class="muted" style="margin-top:0">Template menyimpan standar VLAN, IGMP Snooping, Dante QoS, Jumbo MTU, dan Port mapping <b>tanpa IP address</b> sehingga aman di-restore ke switch baru mana pun.</p>
      <div id="tmList"></div>
      <details style="margin-top:14px;border:1px solid var(--line);border-radius:8px;padding:10px 14px;background:rgba(15,23,42,.45)">
        <summary style="cursor:pointer;font-weight:500">➕ Buat Template Baru dari Paste Running-Config / File .cfg</summary>
        <div style="margin-top:10px">
          <div class="row">
            <label class="f"><span>Nama Template</span><input type="text" id="tmNewName" placeholder="Contoh: Standar Stage 24-Port Dante"></label>
            <label class="f"><span>Catatan</span><input type="text" id="tmNewNotes" placeholder="VLAN Audio + Dante QoS"></label>
          </div>
          <label class="f"><span>Paste isi <code>show running-config</code> (AOS-CX atau AOS-S) — semua baris <code>ip address</code> &amp; <code>hostname</code> akan dibuang otomatis:</span>
            <textarea id="tmNewCfg" class="mono" rows="7" placeholder="vlan 20&#10;   name Audio&#10;   ip igmp&#10;qos trust dscp..."></textarea>
          </label>
          <button type="button" class="btn primary small" id="tmCreateBtn">Simpan Template dari Config</button>
        </div>
      </details>
      <div id="tmMsg" style="margin-top:8px"></div>
    </div>
    <div class="foot">
      <span class="grow"></span>
      <button class="btn" data-close>Close</button>
    </div>`, true);

  const draw = () => {
    const box = $("#tmList", m);
    if (!box) return;
    if (!list.length) {
      box.innerHTML = `<div class="panel"><div class="empty" style="padding:20px"><h3>Belum ada Template</h3><p class="muted">Buka salah satu switch lalu klik <b>💾 Save Template</b>, atau buat dari teks <code>running-config</code> di bawah.</p></div></div>`;
      return;
    }
    box.innerHTML = `<div class="panel"><table><thead><tr><th>Template</th><th>Source</th><th>VLANs</th><th>Features</th><th>Ports</th><th></th></tr></thead><tbody>
      ${list.map((t) => `<tr>
        <td><b>${esc(t.name)}</b>${t.notes ? `<div class="faint" style="font-size:12px">${esc(t.notes)}</div>` : ""}</td>
        <td class="faint">${esc(t.sourceModel || t.sourceFamily || "Custom")}</td>
        <td class="mono">${(t.vlans || []).map((v) => v.id).join(", ") || "—"}</td>
        <td>
          ${t.danteQos ? `<span class="vchip proav">Dante QoS</span> ` : ""}
          ${t.jumboMtu ? `<span class="vchip">Jumbo MTU</span> ` : ""}
          ${(t.vlans || []).some((v) => v.igmpSnooping) ? `<span class="vchip">IGMP</span>` : ""}
        </td>
        <td class="num">${t.ports?.length || 0}</td>
        <td style="text-align:right;white-space:nowrap">
          <button class="btn small primary" data-exp-tpl="${esc(t.id)}" title="Export file .cfg atau Copy CLI untuk paste via kabel Console">📤 Export .cfg / Console CLI</button>
          <button class="btn small danger" data-del-tpl="${esc(t.id)}" title="Hapus template">${ICON.trash}</button>
        </td>
      </tr>`).join("")}
    </tbody></table></div>`;
    for (const b of $$("[data-exp-tpl]", box)) {
      b.onclick = () => {
        const id = b.dataset.expTpl;
        closeModal();
        openExportTemplateCfgModal(id);
      };
    }
    for (const b of $$("[data-del-tpl]", box)) {
      b.onclick = async () => {
        await call("DeleteTemplate", b.dataset.delTpl);
        list = (await call("Templates").catch(() => [])) || [];
        draw();
        toast("Template dihapus");
      };
    }
  };
  draw();

  $("#tmCreateBtn", m).onclick = async () => {
    const name = $("#tmNewName", m).value.trim();
    const notes = $("#tmNewNotes", m).value.trim();
    const cfg = $("#tmNewCfg", m).value.trim();
    if (!name || !cfg) {
      $("#tmMsg", m).innerHTML = `<div class="msg err">Masukkan Nama Template dan isi konfigurasi.</div>`;
      return;
    }
    try {
      const saved = await call("SaveConfigTextAsTemplate", name, notes, cfg);
      $("#tmNewName", m).value = "";
      $("#tmNewNotes", m).value = "";
      $("#tmNewCfg", m).value = "";
      $("#tmMsg", m).innerHTML = `<div class="msg okm">Template "${esc(saved.name)}" berhasil dibuat (${saved.vlans?.length || 0} VLAN, ${saved.ports?.length || 0} port, 0 IP address).</div>`;
      list = (await call("Templates").catch(() => [])) || [];
      draw();
    } catch (e) {
      $("#tmMsg", m).innerHTML = `<div class="msg err">${esc(e.message)}</div>`;
    }
  };
}

async function openExportTemplateCfgModal(initialTemplateId) {
  const templates = (await call("Templates").catch(() => [])) || [];
  if (!templates.length) {
    toast("Belum ada template untuk di-export.", true);
    return;
  }
  const initTpl = templates.find((t) => t.id === initialTemplateId) || templates[0];
  let currentLines = [];

  const m = modal(`<h2>📤 Export File .cfg / Console CLI (Provisioning Switch Baru)</h2>
    <div class="body">
      <p class="muted" style="margin-top:0">Generate file <code>.cfg</code> atau skrip perintah CLI siap pakai untuk dimasukkan manual lewat <b>kabel Console (PuTTY / TeraTerm / Terminal)</b> atau menu Restore pada switch baru.</p>
      <div class="row">
        <label class="f" style="flex:1.4"><span>Pilih Template</span>
          <select id="ecTpl">${templates.map((t) => `<option value="${esc(t.id)}"${t.id === initTpl.id ? " selected" : ""}>${esc(t.name)} (${t.vlans?.length || 0} VLANs)</option>`).join("")}</select>
        </label>
        <label class="f" style="flex:1.2"><span>Target Seri Switch Baru</span>
          <select id="ecFam">
            <option value="aos-cx"${initTpl.sourceFamily !== "aos-s" ? " selected" : ""}>Aruba AOS-CX (6000 / 6100 / 6200 / 6300)</option>
            <option value="aos-s"${initTpl.sourceFamily === "aos-s" ? " selected" : ""}>Aruba AOS-S / ProCurve (2530 / 2540 / 2930F)</option>
          </select>
        </label>
        <label class="f" style="flex:0.9"><span>Jumlah Port Switch Baru</span>
          <select id="ecPorts">
            <option value="0">Ikuti Template (${initTpl.ports?.length || 24} port)</option>
            <option value="8">8-Port</option>
            <option value="12">12-Port</option>
            <option value="16">16-Port</option>
            <option value="24">24-Port</option>
            <option value="28">28-Port (24 + 4 SFP)</option>
            <option value="48">48-Port</option>
            <option value="52">52-Port (48 + 4 SFP)</option>
          </select>
        </label>
      </div>

      <div class="row">
        <label class="f" style="flex:1"><span>Hostname Switch Baru (opsional)</span>
          <input type="text" id="ecHost" placeholder="Contoh: SW-STAGE-02 (kosongkan jika tanpa hostname)">
        </label>
        <label class="f" style="flex:0.5"><span>Mgmt VLAN</span>
          <input type="number" id="ecMgmtVlan" value="1" min="1" max="4094">
        </label>
        <label class="f" style="flex:1.1"><span>IP Address Baru (kosongkan = Tanpa IP)</span>
          <input type="text" id="ecIp" class="mono" placeholder="Kosong = No IP (atau isi mis. 10.0.0.15/24)">
        </label>
        <label class="f" style="flex:0.9"><span>Default Gateway (opsional)</span>
          <input type="text" id="ecGw" class="mono" placeholder="Contoh: 10.0.0.1">
        </label>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:6px 12px;margin:4px 0 12px;padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:rgba(15,23,42,.45)">
        <label class="check"><input type="checkbox" id="ecVlans" checked> <span><b>Daftar VLAN &amp; Nama VLAN</b></span></label>
        <label class="check"><input type="checkbox" id="ecIgmp" checked> <span><b>IGMP Snooping</b> per VLAN</span></label>
        <label class="check"><input type="checkbox" id="ecQuerier"> <span><b>IGMP Querier</b> (Hanya Core)</span></label>
        <label class="check"><input type="checkbox" id="ecDante" ${initTpl.danteQos ? "checked" : ""}> <span><b>Dante QoS &amp; Disable EEE</b></span></label>
        <label class="check"><input type="checkbox" id="ecJumbo" ${initTpl.jumboMtu ? "checked" : ""}> <span><b>Jumbo Frames / MTU (9198)</b></span></label>
        <label class="check"><input type="checkbox" id="ecSys" checked> <span><b>Spanning Tree &amp; NTP</b></span></label>
        <label class="check"><input type="checkbox" id="ecPortVlans" checked> <span><b>Port VLANs (Untagged/Tagged)</b></span></label>
        <label class="check"><input type="checkbox" id="ecPortNames" checked> <span><b>Port Descriptions / Names</b></span></label>
        <label class="check"><input type="checkbox" id="ecSave" checked> <span><b>Sertakan <code>write memory</code></b></span></label>
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
        <span style="font-size:12.5px;font-weight:500">Preview Isi File <code>.cfg</code> / Skrip Console CLI:</span>
        <span class="faint" style="font-size:12px" id="ecCount"></span>
      </div>
      <pre class="code mono" id="ecPreview" style="max-height:220px;margin:0"></pre>
      <div id="ecMsg" style="margin-top:8px"></div>
    </div>
    <div class="foot">
      <button class="btn" id="ecBackBtn">← Daftar Template</button>
      <span class="grow"></span>
      <button class="btn" data-close>Close</button>
      <button class="btn" id="ecCopyBtn">📋 Copy CLI (Paste ke Console)</button>
      <button class="btn primary" id="ecSaveFileBtn">${ICON.download}Export File .cfg</button>
    </div>`, true);

  $("#ecBackBtn", m).onclick = () => {
    closeModal();
    openTemplatesManagerModal();
  };

  const buildReq = () => ({
    templateId: $("#ecTpl", m).value,
    targetFamily: $("#ecFam", m).value,
    targetPortCount: +$("#ecPorts", m).value || 0,
    newHostname: $("#ecHost", m).value.trim(),
    mgmtVlan: +$("#ecMgmtVlan", m).value || 1,
    newIp: $("#ecIp", m).value.trim(),
    newGateway: $("#ecGw", m).value.trim(),
    includeVlans: $("#ecVlans", m).checked,
    includeIgmp: $("#ecIgmp", m).checked,
    igmpQuerier: $("#ecQuerier", m).checked,
    includeDanteQos: $("#ecDante", m).checked,
    jumboMtu: $("#ecJumbo", m).checked,
    includeSystem: $("#ecSys", m).checked,
    includePortVlans: $("#ecPortVlans", m).checked,
    includePortNames: $("#ecPortNames", m).checked,
    save: $("#ecSave", m).checked,
  });

  const refreshPreview = async () => {
    const req = buildReq();
    try {
      currentLines = (await call("GenerateTemplateConfig", req)) || [];
      $("#ecPreview", m).textContent = currentLines.join("\n");
      $("#ecCount", m).innerHTML = `${currentLines.length} baris perintah · ${req.newIp ? `<span style="color:#38bdf8">Dengan IP baru (${esc(req.newIp)})</span>` : `<span class="ok">100% Tanpa IP Address</span>`}`;
      $("#ecMsg", m).innerHTML = "";
    } catch (e) {
      currentLines = [];
      $("#ecPreview", m).textContent = "";
      $("#ecMsg", m).innerHTML = `<div class="msg err">${esc(e.message)}</div>`;
    }
  };

  $("#ecTpl", m).onchange = () => {
    const t = templates.find((x) => x.id === $("#ecTpl", m).value);
    if (t) {
      if (t.sourceFamily === "aos-s" || t.sourceFamily === "aos-cx") $("#ecFam", m).value = t.sourceFamily;
      $("#ecDante", m).checked = !!t.danteQos;
      $("#ecJumbo", m).checked = !!t.jumboMtu;
    }
    refreshPreview();
  };
  for (const sel of ["#ecFam", "#ecPorts", "#ecHost", "#ecMgmtVlan", "#ecIp", "#ecGw", "#ecVlans", "#ecIgmp", "#ecQuerier", "#ecDante", "#ecJumbo", "#ecSys", "#ecPortVlans", "#ecPortNames", "#ecSave"]) {
    const el = $(sel, m);
    if (el) {
      el.addEventListener("input", refreshPreview);
      el.addEventListener("change", refreshPreview);
    }
  }
  refreshPreview();

  $("#ecCopyBtn", m).onclick = () => {
    if (!currentLines.length) return;
    copyText(currentLines.join("\n") + "\n");
  };

  $("#ecSaveFileBtn", m).onclick = async () => {
    if (!currentLines.length) return;
    const t = templates.find((x) => x.id === $("#ecTpl", m).value) || initTpl;
    const host = $("#ecHost", m).value.trim();
    const fam = $("#ecFam", m).value;
    const slug = csvSlug(host || t.name || "switch-template");
    const fname = `${slug}-${fam}.cfg`;
    try {
      const p = await call("ExportText", fname, currentLines.join("\n") + "\n");
      toast(`File konfigurasi disimpan ke ${p}`);
    } catch (e) {
      if (e.message !== "cancelled") toast(e.message, true);
    }
  };
}

async function boot() {
  try {
    await start();
  } catch (e) {
    try { renderSide(); } catch {}
    showError("Starting MySwitch", e);
  }
}

async function start() {
  try { renderSide(); } catch {}
  // On a slow start (many switches, a busy computer) the backend can take a
  // few seconds to connect; wait up to 30 s and say so.
  for (let i = 0; i < 1000 && !window.go?.main?.App; i++) {
    if (i === 40) $("#main").innerHTML = `<div class="page"><div class="empty"><h3>Starting MySwitch…</h3></div></div>`;
    await new Promise((r) => setTimeout(r, 30));
  }
  api = window.go?.main?.App;
  if (!api) {
    $("#main").innerHTML = `<div class="page"><div class="empty"><h3>Can't reach the MySwitch backend</h3><p>Open this page through the MySwitch app.</p></div></div>`;
    return;
  }
  // the language first, so even the lock screen is in it
  S.settings = await call("GetSettings").catch(() => ({}));
  applyLook(S.settings);
  if (typeof I18N !== "undefined" && I18N?.use) {
    await I18N.use(S.settings.language || "", api).catch(() => {});
  }
  // optional app password: nothing is loaded before it's entered
  const lock = await call("AppLock").catch(() => null);
  if (lock?.locked) await showLock(lock);
  S.version = await call("Version").catch(() => "");
  const plat = await call("Platform");
  if (plat === "darwin") document.documentElement.style.setProperty("--top", "22px");
  S.settings = await call("GetSettings");
  await refreshNICState();
  // never leave the window empty without a word if the first load is slow
  const slow = setTimeout(() => { $("#main").innerHTML = `<div class="page"><div class="empty"><h3>Loading the dashboard…</h3></div></div>`; }, 2000);
  S.dash = await call("GetDashboard").finally(() => clearTimeout(slow));
  window.runtime?.EventsOn?.("changed", () => refreshData().catch(() => {}));
  window.runtime?.EventsOn?.("firmware-download", (p) => { if (FW.dl) { FW.dl = p; drawDl(); } });
  window.runtime?.EventsOn?.("update-available", showUpdate);
  call("LastUpdateCheck").then((u) => u && showUpdate(u)).catch(() => {});
  const notice = await call("StartupNotice").catch(() => "");
  if (notice) toast(notice, true);
  // keep relative times fresh even when nothing changes
  setInterval(() => { if (!S.modalOpen && (S.route[0] || "dashboard") === "dashboard") renderDashboard(); }, 30000);
  setupIdleLock();
  route();
  if (!S.settings?.skipStartupNic) {
    setTimeout(() => openNICModal(true), 80);
  }
}
boot();
