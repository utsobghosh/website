/* library.js : the NEW Notes view. The "My website notes" folder in Google Drive IS the library; this file shows it and (admin) changes Drive from the website.
   Loaded by notes.js. It does NOTHING until the Script property FM_ON = 1 (code.gs answers "off" and the old Notes stays exactly as it was).
   Folders:   a folder directly in the main folder = a SUBJECT button, a folder inside a subject = a TAB, deeper = a FOLDER card that opens on its own.
              Each folder can be changed: Show as (subject / tab / folder / hidden) and "inside shows as". A Drive SHORTCUT shows the live contents of the folder it points to.
   Settings:  saved in the "Lib" tab of your sheet by the Drive id of the item (a rename or move in Drive never loses them).
   Files:     every file is also put into notes.js's FILES list (as "D/<id>.<ext>"), so the PDF viewer, Saved (star), pins and the Latest-notes strip keep working.
   Admin:     rename, move, delete (to Drive's trash), new folder, shortcut, upload (no size limit, straight to Drive), order, icon, colour. Every action happens in Drive for real. */
(function () {
if (window.__lib) return;
var C = window.__notesCtx;
if (!C || typeof SCRIPT_URL === "undefined") return;
var $ = function (i) { return document.getElementById(i); };
var L = window.__lib = { on: false };
var T = null, TX = {}, LIB = {}, IDX = {}, KIDS = {}, CNT = {}, root = "", ORIG = null, OLDOPEN = null, CK = "libCache";
var S = { path: [], tab: "files", sel: {}, selMode: false, q: "" };

function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function pin() { try { return sessionStorage.getItem("pin") || ""; } catch (e) { return ""; } }
function admin() { try { return !!pin() && sessionStorage.getItem("role") !== "viewer"; } catch (e) { return false; } }
function get(q) { return fetch(SCRIPT_URL + "?" + q).then(function (r) { return r.json(); }); }
function post(b) { return fetch(SCRIPT_URL, { method: "POST", body: JSON.stringify(b) }).then(function (r) { return r.json(); }); }
function real(i) { return String(i).split("~")[0]; }
function nat(a, b) { return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" }); }
function lib(i) { return LIB[real(i)] || {}; }
function name(i) { var n = IDX[i]; return n ? n.n : ""; }
function mb(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB"; }
function when(t) { return new Date(t).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }); }

// ---------- data ----------
function ord(n) { var o = lib(n.i).o; return typeof o === "number" ? o : 1e9; }
function setData(t, items) {
  T = t; LIB = items || {}; root = t.root; IDX = {}; KIDS = {}; CNT = {};
  IDX[root] = { i: root, n: "Notes", f: 1 };
  t.nodes.forEach(function (n) { IDX[n.i] = n; (KIDS[n.p] = KIDS[n.p] || []).push(n); });
  Object.keys(KIDS).forEach(function (k) { KIDS[k].sort(function (a, b) { var x = ord(a), y = ord(b); return x !== y ? x - y : nat(a.n, b.n); }); });
}
function soleSemester(i) { var n = IDX[i]; if (!n || !n.f || n.p !== root) return false; var k = (KIDS[root] || []).filter(function (x) { return admin() || lib(x.i).as !== "hide"; }); return k.length === 1 && k[0].i === i; }
var SEM = /^(\d+([._-]\d+)?|(sem(ester)?|term|year|yr|level|batch)\s*[-_.]?\s*\d+([._-]\d+)?)$/i;
function semLike() { var k = (KIDS[root] || []).filter(function (x) { return x.f && (admin() || lib(x.i).as !== "hide"); }); return k.length > 1 && k.every(function (x) { return SEM.test(String(x.n).trim()); }); }   // automatic: 2 or more folders named like a semester
function kidsRole() { return "folder"; }   // every folder is just a folder: you open it, and its folders are cards on the right
function role() { return "folder"; }
function hid(i) { var k = i, g = 0; while (k && k !== root && g++ < 30) { if (lib(k).as === "hide") return true; var n = IDX[k]; k = n ? n.p : null; } return false; }
function count(i) {
  if (CNT[i] !== undefined) return CNT[i];
  var n = 0, adm = admin(); (KIDS[i] || []).forEach(function (k) { if (!adm && lib(k.i).as === "hide") return; n += k.f ? count(k.i) : 1; });
  return (CNT[i] = n);
}
var MIME = { "application/pdf": "pdf", "video/mp4": "mp4", "image/jpeg": "jpg", "image/png": "png", "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx", "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx", "application/vnd.google-apps.document": "pdf", "application/vnd.google-apps.presentation": "pdf", "application/vnd.google-apps.spreadsheet": "pdf" };
function ext(n) { var m = /\.([A-Za-z0-9]{1,5})$/.exec(n.n || ""); return m ? m[1].toLowerCase() : (MIME[n.m] || ""); }
function fid(n) { return n.sc ? n.r : real(n.i); }
function pOf(n) { var e = ext(n); return "D/" + fid(n) + (e ? "." + e : ""); }   // ends with the extension: the viewer decides what to do by it
function disp(nm) { var b = String(nm).replace(/\.[^.]+$/, ""), m = /^(-?\d+)_(.+)$/.exec(b); if (!m) return b; var rest = m[2], k = rest.indexOf("_"); return (k > 0 && k < rest.length - 1 ? rest.slice(k + 1) : rest).trim() || b; }
function viewable(p) { return /\.(pdf|jpe?g|png|webp|gif)$/i.test(p); }
function driveUrl(n) { return n.f ? "https://drive.google.com/drive/folders/" + (n.sc ? n.r : real(n.i)) : "https://drive.google.com/file/d/" + encodeURIComponent(fid(n)) + "/view"; }
function icon(n) { var e = ext(n); return e === "pdf" ? '<span class="npdf">PDF</span>' : /^(mp4|m4v|mov|webm|mkv|avi|3gp)$/.test(e) ? "🎬" : /^(mp3|wav|m4a|ogg|aac)$/.test(e) ? "🎧" : /^(jpe?g|png|webp|gif|bmp)$/.test(e) ? "🖼️" : /^(docx?|rtf)$/.test(e) ? "📝" : /^(pptx?)$/.test(e) ? "📊" : /^(xlsx?|csv)$/.test(e) ? "📈" : /^(zip|rar|7z)$/.test(e) ? "🗜️" : "📄"; }
function pathText(i) { var a = [], k = i, g = 0; while (k && k !== root && g++ < 30) { a.unshift(name(k)); var n = IDX[k]; k = n ? n.p : null; } return a.join(" › "); }

// ---------- the files go into notes.js's list (viewer, Saved, pins, Latest strip) ----------
function feed() {
  var out = [], seen = {}, adm = admin();
  T.nodes.forEach(function (n) {
    if (n.f) return; if (!adm && hid(n.i)) return;
    var p = pOf(n); if (seen[p]) return; seen[p] = 1;
    var b = String(n.n).replace(/\.[^.]+$/, ""), m = /^(-?\d+)_(.+)$/.exec(b);
    out.push({ p: p, id: fid(n), x: 1, m: n.m || "", t: n.t || 0, s: n.s || 0, nm: disp(n.n), pr: m ? +m[1] : null, sj: "", pn: false, lib: 1 });
  });
  if (!ORIG) ORIG = C.FILES;
  C.FILES = out; out.forEach(function (f) { C.eff(f); }); C.refreshAll();
}

// ---------- loading ----------
function readCache() { try { var c = JSON.parse(localStorage.getItem(CK) || "null"); return c && c.tree && c.tree.nodes ? c : null; } catch (e) { return null; } }
function writeCache() { try { localStorage.setItem(CK, JSON.stringify({ tree: T, lib: LIB, tx: TX })); } catch (e) {} }
function load(fresh) {
  var q = "tree=1" + (fresh && admin() ? "&fresh=1&pin=" + encodeURIComponent(pin()) : "");
  return Promise.all([get(q), get("lib=1"), get("libtext=1").catch(function () { return null; })]).then(function (r) {
    var t = r[0], l = r[1];
    if (r[2] && r[2].ok) TX = r[2].items || {};
    if (t && t.ok) { setData(t.tree, l && l.ok ? l.items : LIB); writeCache(); activate(); feed(); return true; }
    if (t && t.error === "off") { off(); return false; }
    throw new Error((t && t.error) || "No answer from the server.");
  });
}
function off() { try { localStorage.removeItem(CK); } catch (e) {} if (!L.on) return; L.on = false; document.body.classList.remove("lbOn", "lbNotes"); if (ORIG) { C.FILES = ORIG; ORIG = null; C.refreshAll(); } if (OLDOPEN) $("nOpen").onclick = OLDOPEN; }
function activate() {
  if (L.on) return; L.on = true;
  css(); document.body.classList.add("lbOn");
  if (!$("lib")) { var d = document.createElement("div"); d.id = "lib"; $("sn").appendChild(d); d.addEventListener("click", onClick); d.addEventListener("input", onInput); dndInit(d); }
  OLDOPEN = $("nOpen").onclick; $("nOpen").onclick = L.open;
  window.__driveLate = function () {};
  var _s = window.show; window.show = function (ids) { _s(ids); document.body.classList.toggle("lbNotes", ids.indexOf("sn") >= 0); };
}
function visible() { var sn = $("sn"); return L.on && sn && !sn.classList.contains("hidden"); }
// "Other files" (the AiContext folder) drawn as a page like any Notes folder
function paintOther(el) {
  el.innerHTML = '<div id="lbHead"><div class="lbcrumb"><button type="button" class="lbc" data-a="crumb" data-k="-1">🏠 Notes</button><span class="lbsep" aria-hidden="true">›</span><button type="button" class="lbc now">📁 Other files</button></div></div><div id="lbBody">Loading…</div>';
  window.__aiCtx.list().then(function (files) {
    var b = $("lbBody"); if (!S.other || !b) return;
    b.innerHTML = files.length ? '<div class="nflist">' + files.map(function (f) { return '<div class="nfw lbr"><a class="nf" href="#" data-other="' + esc(f.id) + '" data-n="' + esc(f.n) + '" data-img="' + (f.img ? 1 : "") + '"><b>' + (f.img ? "🖼️ " : "📄 ") + esc(f.n) + "</b><small>" + esc(f.dir) + "</small></a></div>"; }).join("") + "</div>" : "No files to show right now.";
  });
}
L.showOther = function () { S.other = true; S.path = []; S.q = ""; S.selMode = false; S.sel = {}; window.show(["sn"]); paint(); };
L.where = function () {   // compact label for the Admin "Where" panel (last 2 folders, O(1), no DOM work)
  if (S.other) return "Other files";
  var n = S.path.length; if (!n) return "";
  var a = name(S.path[n - 1]), b = n > 1 ? name(S.path[n - 2]) : "";
  var s = b && a ? b + " \u203a " + a : (a || b);
  return s.length > 56 ? s.slice(0, 55) + "\u2026" : s;
};
L.reveal = function (id) { var n = IDX[id]; if (!T || !n) return; L.seen = true; window.show(["sn"]); go(n.f ? id : n.p); };   // shows the folder of a file without opening the file
L.open = function (fresh) {
  if (fresh !== true && L.seen && !visible()) { window.show(["sn"]); paint(); return; }   // coming back: stay where you were
  L.seen = true; S.other = false;
  S.path = []; S.tab = "files"; S.q = ""; S.selMode = false; S.sel = {}; autoSel();
  window.show(["sn"]); paint();
  var done = ""; try { done = sessionStorage.getItem("libFresh") || ""; } catch (e) {}
  if (admin() && !done) { try { sessionStorage.setItem("libFresh", "1"); } catch (e) {} note("Reading Drive…"); load(true).then(function () { paint(); note("Up to date ✓"); }).catch(fail); }
};

L.back = function () {   // one step up inside Notes; false = already at the top (the caller then leaves Notes)
  if (!visible()) return false;
  if (S.other) { S.other = false; paint(); return true; }
  if (S.selMode) { S.selMode = false; S.sel = {}; paint(); return true; }
  if (S.q) { S.q = ""; paint(); return true; }
  if (!S.path.length) return false;   // already at the top (Notes): the caller leaves Notes
  S.path = S.path.slice(0, -1); S.tab = "files"; S.sel = {}; paint(); return true;
};
// ---------- what is shown ----------
function cur() { return S.path.length ? S.path[S.path.length - 1] : root; }
function view(x, plain) {
  var v = { groups: [], subjects: [], tabs: [], cards: [], files: [] }, isS = x !== root && role(x) === "subject", adm = admin();
  (KIDS[x] || []).forEach(function (k) {
    if (lib(k.i).as === "hide" && !adm) return;
    if (!k.f) { v.files.push(k); return; }   // (files are sorted by priority below)
    var r = role(k.i);
    if (r === "group" && !plain) v.groups.push(k); else if (r === "subject" && !plain) v.subjects.push(k); else if (r === "tab" && isS && !plain) v.tabs.push(k); else v.cards.push(k);
  });
  v.files.sort(function (a, b) { return prOf(a) - prOf(b); });   // ⭐ priority groups first (1 = most important), the rest keep their order
  return v;
}
function prOf(n) { var f = C.fileOf ? C.fileOf(pOf(n)) : null; return f && f.pr != null ? f.pr : 1e9; }
function shown() { var v = view(cur()); return S.tab !== "files" && v.tabs.some(function (t) { return t.i === S.tab; }) ? S.tab : cur(); }   // the folder whose files you see now (the selected tab, or this folder)
function go(id) {
  S.other = false;
  var a = [], k = id, g = 0; while (k && k !== root && g++ < 30) { a.unshift(k); var n = IDX[k]; k = n ? n.p : null; }
  S.tab = "files"; S.q = "";
  if (a.length > 1 && role(id) === "tab" && role(a[a.length - 2]) === "subject") { S.tab = id; a.pop(); }
  S.path = a; S.sel = {}; autoSel(); a.concat(S.path).forEach(function (k) { if (role(k) === "group") { try { localStorage.setItem("notesGroup", k); } catch (e) {} } }); paint();
}

// ---------- drawing ----------
function colFolder() { var ch = [root].concat(S.path), best = ""; ch.forEach(function (f) { if (kidsRole(f) === "subject" && view(f).subjects.length) best = f; }); return best; }   // the folder whose sub-folders are the subject buttons on the left (root, or any deeper folder set to "Subject buttons")
function twoCol() { return sideList().length > 0; }
function lastGroup() { try { return localStorage.getItem("notesGroup") || ""; } catch (e) { return ""; } }
function autoSel() { for (var g = 0; g < 4; g++) { var gs = view(cur()).groups; if (gs.length) { var pk = gs.filter(function (x) { return x.i === lastGroup(); })[0] || gs[0]; S.path.push(pk.i); S.tab = "files"; continue; } var cf = colFolder(); if (!cf) return; var last = S.path.length ? S.path[S.path.length - 1] : root; if (last !== cf) return; var sb = view(cf).subjects; if (!sb.length) return; S.path.push(sb[0].i); S.tab = "files"; } }   // opening a container picks its first subject   // root's folders are subject buttons -> the old look: subject column on the left, content on the right
var SIDEOFF = false; try { SIDEOFF = localStorage.getItem("notesSide") === "0"; } catch (e) {}
var VMODE = "cmp"; try { if (localStorage.getItem("notesView") === "det") VMODE = "det"; } catch (e) {}
function paint() {
  if (L.syncUrl) setTimeout(L.syncUrl, 0);
  if (!visible()) return; var el = $("lib");
  if (E && E.f === cur() && !S.q && !S.other && $("lbEd") && $("lbEd").getAttribute("data-f") === E.f) return;
  if (S.other) { paintOther(el); return; }
  el.innerHTML = '<div id="lbHead">' + headHtml() + '</div>' + groupsHtml() + togHtml() + '<div class="lbtwo' + (twoCol() ? "" : " lbone") + (SIDEOFF ? " lbcol" : "") + '"><div class="lbcats" id="lbCats">' + catsHtml() + '</div><div id="lbBody">' + bodyHtml() + '</div></div><div class="lbft">Google Drive link of this folder: <button type="button" data-a="dcopy">Copy link</button> · <button type="button" data-a="dopen">Open in Drive</button></div><div id="lbBar"></div>'; barHtml(); lbPeek();
}
function lbPhone() { try { return window.matchMedia("(max-width:760px),(orientation:portrait)").matches || document.documentElement.classList.contains("kn"); } catch (e) { return false; } }   // "kn" = docked Chat / Ask AI squeezed the page to phone width
function lbPeek() {   // phone: tuck the folder list away to the left, so only its right edge shows
  if (!lbPhone()) return; var t = document.querySelector("#lib .lbtwo:not(.lbone):not(.lbcol)"); if (!t) return;
  var go = function () { t.scrollLeft = t.scrollWidth; }; go(); if (window.requestAnimationFrame) requestAnimationFrame(go); setTimeout(go, 250);
}
function renderBody() {
  if (E && E.f === cur() && !S.q && $("lbEd") && $("lbEd").getAttribute("data-f") === E.f) return;
  var t = document.querySelector("#lib .lbtwo"), tucked = !t || t.scrollLeft >= t.scrollWidth - t.clientWidth - 3;
  var b = $("lbBody"); if (b) b.innerHTML = bodyHtml(); var c = $("lbCats"); if (c) c.innerHTML = catsHtml(); barHtml(); if (tucked) lbPeek();
}
function togHtml() { return twoCol() ? '<div class="lbtogrow"><button type="button" class="lbtog" data-a="side" aria-expanded="' + (!SIDEOFF) + '">' + (SIDEOFF ? "▶ Show list" : "◀ Hide list") + "</button></div>" : ""; }
function grpFolder() { var best = ""; [root].concat(S.path).forEach(function (f) { if (view(f).groups.length) best = f; }); return best; }
function groupsHtml() {   // the switcher row: one chip per group (semester); choosing one swaps the subject buttons on the left
  var gf = grpFolder(); if (!gf) return "";
  return '<div class="lbgrps">' + view(gf).groups.map(function (n) { var l = lib(n.i), st = l.co ? ' style="--c:' + esc(cv(l.co)) + '"' : "";
    return '<div class="lbw lbgw"><button type="button" class="lbgrp' + (l.ef ? " lbe-" + l.ef : "") + (l.as === "hide" ? " dim" : "") + (S.path.indexOf(n.i) >= 0 ? " on" : "") + pick(n.i) + '" data-go="' + esc(n.i) + '" data-id="' + esc(n.i) + '"' + st + "><i>" + esc(l.ic || "🗂️") + "</i> " + esc(n.n) + "</button>" + more(n.i) + "</div>"; }).join("") + "</div>";
}
function sideFolder() { if (!S.path.length) return ""; var n = IDX[cur()]; return n ? n.p : ""; }   // the left list = the siblings of the open folder (so you can jump to another one at the same level)
function sideList() {
  var sf = sideFolder(), adm = admin(); if (!sf) return [];
  return (KIDS[sf] || []).filter(function (k) { return k.f && (adm || lib(k.i).as !== "hide"); });
}
function catsHtml() { return sideList().map(subHtml).join(""); }
function folderUrl() { var x = shown(), n = IDX[x]; return "https://drive.google.com/drive/folders/" + (n ? (n.sc ? n.r : real(x)) : x); }   // the Drive link of the folder whose files you see now
function headHtml() {
  var cr = ['<button type="button" class="lbc' + (S.path.length ? "" : " now") + '" data-a="crumb" data-k="-1">🏠 Notes</button>'];
  S.path.forEach(function (id, k) { cr.push('<button type="button" class="lbc' + (k === S.path.length - 1 ? " now" : "") + '" data-a="crumb" data-k="' + k + '">' + esc(name(id)) + "</button>"); });
  var h = '<div class="lbcrumb">' + cr.join('<span class="lbsep" aria-hidden="true">›</span>') + '<button type="button" class="lbb lbsh2" data-a="sharehere" title="Share a link to this folder" aria-label="Share"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" style="vertical-align:-4px;flex:none"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4.2M8.6 13.4l6.8 4.2"/></svg> Share</button>' + (admin() ? '<button type="button" class="lbb lbrf" data-a="refresh" title="Read Drive again" aria-label="Refresh">↻ Refresh</button><button type="button" class="lbb lbrf" style="margin-left:0!important" data-a="links" title="Update share links" aria-label="Update share links">🔗 Update links</button>' : '') + '</div>';
  h += '<input type="search" class="lbsrch" id="lbQ" placeholder="🔍 Search all notes…" autocomplete="off" value="' + esc(S.q) + '">';
  if (admin()) h += '<div class="lbadm"><button type="button" data-a="manage">⚙ Manage</button><button type="button" data-a="upload">＋ Upload</button><button type="button" data-a="mkdir">＋ Folder</button><button type="button" data-a="link">🔗 Add link</button><small style="align-self:center;opacity:.75">Tips: drag on empty space to select several · drag a file or folder onto a folder to move it</small></div>';
  return h;
}
function barHtml() {
  var b = $("lbBar"); if (!b) return; var n = Object.keys(S.sel).filter(function (k) { return S.sel[k]; }).length;
  b.innerHTML = S.selMode ? '<div class="lbsel"><b>' + n + " selected</b><button type=\"button\" data-a=\"selmove\">Move to…</button><button type=\"button\" data-a=\"selshort\">Shortcut to…</button><button type=\"button\" data-a=\"sellook\">🎨 Icon &amp; colour</button><button type=\"button\" data-a=\"selhide\">🙈 Hide / show</button><button type=\"button\" data-a=\"seldel\">Delete</button><button type=\"button\" data-a=\"selx\">Done</button></div>" : "";
}
function pick(i) { return S.selMode ? " lbpk" + (S.sel[i] ? " lbon" : "") : ""; }
function more(i) { return admin() ? '<button type="button" class="lbm" data-m="' + esc(i) + '" aria-label="More">⋮</button>' : ""; }
function subHtml(n) {
  var l = lib(n.i), st = l.co ? ' style="--c:' + esc(cv(l.co)) + '"' : "";
  return '<div class="lbw"><button type="button" class="lbsub' + (l.ef ? " lbe-" + l.ef : "") + (l.as === "hide" ? " dim" : "") + (S.path.indexOf(n.i) >= 0 ? " on" : "") + pick(n.i) + '" data-go="' + esc(n.i) + '" data-id="' + esc(n.i) + '"' + st + "><i>" + esc(l.ic || "📁") + "</i> <span class=\"lbn\"><bdi>" + esc(n.n) + (n.sc ? " 🔗" : "") + "</bdi></span> <small>(" + count(n.i) + ")</small></button>" + more(n.i) + "</div>";
}
function cardHtml(n) {
  var l = lib(n.i), st = l.co ? ' style="--c:' + esc(cv(l.co)) + '"' : "";
  return '<div class="lbw"><button type="button" class="lbcard' + (l.ef ? " lbe-" + l.ef : "") + (l.as === "hide" ? " dim" : "") + pick(n.i) + '" data-go="' + esc(n.i) + '" data-id="' + esc(n.i) + '"' + st + "><i>" + esc(l.ic || "📁") + "</i> <b>" + esc(n.n) + (n.sc ? " 🔗" : "") + "</b> <small>(" + count(n.i) + ")</small></button>" + more(n.i) + "</div>";
}
function fileHtml(n, where) {
  var p = pOf(n), ff = C.fileOf ? C.fileOf(p) : null, pf = ff && ff.pr != null ? ff.pr : 0, star = !!(window.__mine && window.__mine.has && window.__mine.has(p)), e = ext(n), dim = lib(n.i).as === "hide", E = e ? " (" + e.toUpperCase() + ")" : "", url = driveUrl(n), nm = disp(n.n);
  var sub = [e.toUpperCase(), n.t ? when(n.t) : "", n.s ? mb(n.s) : ""].filter(Boolean).join(" · ") + (where ? " · " + where : "");
  var dl = "https://drive.google.com/uc?export=download&id=" + encodeURIComponent(fid(n));
  return '<div class="nfw lbr' + (admin() ? " lbA" : "") + (dim ? " dim" : "") + pick(n.i) + '" data-id="' + esc(n.i) + '"><button type="button" class="nft" data-more="1" title="Open / download…" aria-label="Show open and download buttons">⋯</button>' +
    '<button type="button" class="nfs' + (star ? " on" : "") + '" data-star="' + esc(p) + '" aria-label="Save to My shortcuts">' + (star ? "★" : "☆") + '</button><button type="button" class="nfs lbshare" data-share="' + esc(n.i) + '" aria-label="Share link" title="Share link"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" style="vertical-align:-4px;flex:none"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4.2M8.6 13.4l6.8 4.2"/></svg></button>' + more(n.i) +
    '<a class="nf' + (pf ? " pr" : "") + '"' + (pf ? ' style="--pc:' + esc(C.pcol(pf)) + '" data-pr="' + pf + '"' : "") + ' target="_blank" rel="noopener" data-p="' + esc(p) + '" data-n="' + esc(nm) + '" href="' + esc(viewable(p) ? "#" : url) + '"><b>' + icon(n) + " " + esc(nm) + (n.sc ? " 🔗" : "") + "</b><small>" + esc(sub) + "</small></a>" +
    '<div class="nfb">' + (viewable(p) ? '<a class="nfa nfv" target="_blank" rel="noopener" data-p="' + esc(p) + '" data-n="' + esc(nm) + '" href="#">📖 View here' + E + "</a>" : "") + '<a class="nfa" target="_blank" rel="noopener" href="' + esc(url) + '">↗ Open' + E + '</a><a class="nfa" target="_blank" rel="noopener" href="' + esc(dl) + '">⬇ Download' + E + '</a><button type="button" class="nfa" data-cp="' + esc(url) + '">🔗 Copy link</button></div></div>';
}
function filesBlock(files, where) {
  if (!files.length) return "";
  return '<div class="nview"><b>' + files.length + " file" + (files.length === 1 ? "" : "s") + '</b><span><button type="button" data-view="cmp" class="' + (VMODE === "cmp" ? "on" : "") + '">▦ Compact</button><button type="button" data-view="det" class="' + (VMODE === "det" ? "on" : "") + '">☰ Detailed</button></span></div><div class="nflist' + (VMODE === "cmp" ? " cmp" : "") + (where ? " qs" : "") + '">' + files.map(function (n) { return fileHtml(n, where ? pathText(n.p) : ""); }).join("") + "</div>";
}
function subjOf(i) { var k = i, g = 0; while (k && k !== root && g++ < 30) { if (role(k) === "subject") return k; var n = IDX[k]; k = n ? n.p : null; } return ""; }
function viaLink(i) { var k = i, g = 0; while (k && k !== root && g++ < 30) { var n = IDX[k]; if (!n) return false; if (n.sc) return true; k = n.p; } return false; }   // true when the folder is a linked (shortcut) folder or is inside one
function infoFor(i) { var ni = lib(i).ni; if (ni === "off" || (ni !== "on" && viaLink(i))) return [];   // per-folder switch (Manage > Tabs & text): on = always, off = never, empty = by name but not inside linked folders
  var kw = String(name(i)).trim().toLowerCase(); return (window.NOTES_INFO || []).filter(function (e) { return (e.keys || []).some(function (k) { return String(k).toLowerCase() === kw; }) || String(e.cat || "").toLowerCase() === kw; }); }   // topics / complexity blocks of a subject (notes-info.js or typed on the website) found by the folder's name
function infoBox(e) { var I = window.NOTES_INFO || []; return '<div class="nsyl nsylbcancel">' + (e.title ? "<b>" + (e.tab ? "⏱️ " : "📋 ") + esc(e.title) + "</b>" : "") + (C.cpBtn ? C.cpBtn('data-cpi="' + I.indexOf(e) + '"') : "") + (C.bodyHtml ? C.bodyHtml(e) : "") + "</div>"; }
function txOf(i) { return TX[real(i)] || []; }
function txHtml(s, noFrame) {
  var out = [], ul = false, P = txParse(s), bx = P.bx;
  s = P.map(function (b) { return b.r ? "\u0002" + JSON.stringify({ r: b.r, bc: b.bc || "", hd: b.hd || 0, ti: b.ti || "" }) : b.s; }).join("\n");
  function inl(x) {
    return esc(x).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\[([iu])\](.+?)\[\/\1\]/g, "<$1>$2</$1>").replace(/\[c=(#[0-9a-fA-F]{6}|@[a-z]+)\](.+?)\[\/c\]/g, function (m, c, t) { return '<span data-tc="' + c + '" style="color:' + cvT(c) + '">' + t + "</span>"; }).replace(/\[h=(#[0-9a-fA-F]{6}|@[a-z]+)\](.+?)\[\/h\]/g, function (m, c, t) { return '<span data-hl="' + c + '" style="background:' + cvH(c) + ';border-radius:3px;padding:0 2px">' + t + "</span>"; }).replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<]+)/g, function (m, t, u, bare) { return '<a href="' + (u || bare) + '" target="_blank" rel="noopener">' + (t || bare) + "</a>"; });
  }
  String(s || "").split(/\r?\n/).forEach(function (ln) {
    if (ln.charAt(0) === "\u0002") { if (ul) { out.push("</ul>"); ul = false; } var T = JSON.parse(ln.slice(1)); out.push('<div class="lbtw"><table class="lbtb"' + (T.bc ? ' data-bc="' + T.bc + '" style="--tb:' + cv(T.bc) + '"' : "") + (T.hd ? ' data-hd="0"' : "") + ">" + (T.ti ? '<tr class="lbtir"><th colspan="' + T.r[0].length + '">' + inl(T.ti) + "</th></tr>" : "") + T.r.map(function (r, i) { var g = (i || T.hd) ? "td" : "th"; return "<tr>" + r.map(function (c) { return "<" + g + ">" + inl(c) + "</" + g + ">"; }).join("") + "</tr>"; }).join("") + "</table></div>"); return; }
    var o = /^\s*(\d{1,3})[.)]\s+(.*)$/.exec(ln);
    if (o) { if (ul) { out.push("</ul>"); ul = false; } var li = "<li>" + inl(o[2]) + "</li></ol>", last = out[out.length - 1] || ""; if (last.indexOf("<ol") === 0) out[out.length - 1] = last.slice(0, -5) + li; else out.push('<ol start="' + o[1] + '">' + li); return; }
    var m = /^\s*[-•*]\s+(.*)$/.exec(ln), h = /^\s*#{1,3}\s+(.*)$/.exec(ln);
    if (m) { if (!ul) { out.push("<ul>"); ul = true; } out.push("<li>" + inl(m[1]) + "</li>"); return; }
    if (ul) { out.push("</ul>"); ul = false; }
    if (h) out.push("<h4>" + inl(h[1]) + "</h4>"); else if (ln.trim()) out.push("<p>" + inl(ln) + "</p>");
  });
  if (ul) out.push("</ul>");
  var html = out.join("");
  return bx && !noFrame ? '<div class="lbfr"' + (window.__boxAttrs ? window.__boxAttrs(bx) : "") + ' style="' + esc(lbBoxCss(bx)) + '">' + html + "</div>" : html;
}
function txBox(c) { return '<div class="nsyl lbtx">' + (admin() ? '<button type="button" class="lbtxe" data-a="txedit" data-k="' + esc(c.id) + '">✏️ Edit</button>' : "") + (c.t && /^[ud]/.test(c.id) ? "<b>" + esc(c.t) + "</b>" : "") + txHtml(c.b) + "</div>"; }
function bodyHtml() {
  if (!T) return '<p class="lbnone">Loading…</p>';
  if (S.q) return searchHtml();
  if (E && E.f === cur()) return edHtml();
  var x = cur(), v = view(x), h = "", c = v, isS = x !== root, blocks = isS ? infoFor(x) : [], tops = blocks.filter(function (e) { return !e.tab; }), cxs = blocks.filter(function (e) { return e.tab; }), all = isS ? txOf(x) : [], cust = all.filter(function (c) { return !/^[ud]/.test(c.id); }), nu = all.filter(function (c) { return /^u/.test(c.id); }), nd = all.filter(function (c) { return /^d/.test(c.id); });   // first letter of the id = where it shows: own tab, top (u) or bottom (d) of Files
  if (isS && admin()) h = '<button type="button" class="lbenew" data-a="txfiles">+ Write on Files</button> <button type="button" class="lbenew" data-a="txnew">+ New tab</button>';
  if (v.subjects.length && !twoCol()) h += '<div class="lbsubs">' + v.subjects.map(subHtml).join("") + "</div>";
  var own = v.files.length || v.cards.length || nu.length || nd.length;   // the subject's own files / folders: a "Files" tab exists ONLY when there are other tabs next to it
  if (v.tabs.length || tops.length || cxs.length || cust.length) {
    var first = v.tabs.length ? v.tabs[0].i : tops.length ? "__tp" : cxs.length ? "__cx" : "__x_" + cust[0].id;
    var okT = (S.tab === "files" && own) || (S.tab === "__tp" && tops.length) || (S.tab === "__cx" && cxs.length) || cust.some(function (c) { return "__x_" + c.id === S.tab; }) || v.tabs.some(function (t) { return t.i === S.tab; });
    if (!okT) S.tab = own ? "files" : first;
    h += '<div class="lbtabs">' + (own ? '<button type="button" class="' + (S.tab === "files" ? "on" : "") + '" data-tab="files">📄 Files <small>(' + v.files.length + ")</small></button>" : "") +
      v.tabs.map(function (t) { return '<button type="button" class="' + (S.tab === t.i ? "on" : "") + (lib(t.i).as === "hide" ? " dim" : "") + '" data-tab="' + esc(t.i) + '">' + esc(lib(t.i).ic ? lib(t.i).ic + " " : "") + esc(t.n) + " <small>(" + count(t.i) + ")</small></button>"; }).join("") +
      (tops.length ? '<button type="button" class="' + (S.tab === "__tp" ? "on" : "") + '" data-tab="__tp">📋 Topics</button>' : "") + (cxs.length ? '<button type="button" class="' + (S.tab === "__cx" ? "on" : "") + '" data-tab="__cx">⏱️ ' + esc(cxs[0].lbl || "Complexity") + "</button>" : "") + cust.map(function (c) { return '<button type="button" class="' + (S.tab === "__x_" + c.id ? "on" : "") + '" data-tab="__x_' + esc(c.id) + '">📝 ' + esc(c.t || "Notes") + "</button>"; }).join("") + "</div>";
    if (S.tab === "__tp") return h + tops.map(infoBox).join("");
    if (S.tab === "__cx") return h + cxs.map(infoBox).join("");
    var ct = cust.filter(function (c) { return "__x_" + c.id === S.tab; })[0]; if (ct) return h + txBox(ct);
    if (S.tab !== "files") c = view(S.tab, true);
  }
  if (c === v) h += nu.map(txBox).join("");
  if (c.cards.length) h += '<div class="lbcards">' + c.cards.map(cardHtml).join("") + "</div>";
  h += filesBlock(c.files, "");
  if (c === v) h += nd.map(txBox).join("");
  if (c === v && S.tab === "files" && tops.length) h += tops.map(infoBox).join("");   // topics stay visible under the notes, like before
  if ((!twoCol() ? !v.subjects.length : true) && !c.cards.length && !c.files.length && !(c === v && (tops.length || nu.length || nd.length))) h += '<p class="lbnone">' + (twoCol() && !S.path.length ? "👈 Choose one on the left." : x === root ? "Nothing here yet." : "This folder is empty.") + (admin() ? " Use ⚙ Manage above." : "") + "</p>";
  return h;
}
function searchHtml() {
  var ws = S.q.toLowerCase().split(/\s+/).filter(Boolean), res = [], adm = admin();
  T.nodes.forEach(function (n) { if (res.length >= 80) return; if (!adm && hid(n.i)) return; var nm = n.n.toLowerCase(); if (ws.every(function (w) { return nm.indexOf(w) >= 0; })) res.push(n); });
  if (!res.length) return '<p class="lbnone">No notes match “' + esc(S.q) + "”.</p>";
  var fo = res.filter(function (n) { return n.f; }), fi = res.filter(function (n) { return !n.f; });
  return (fo.length ? '<div class="lbcards">' + fo.map(cardHtml).join("") + "</div>" : "") + filesBlock(fi, 1);
}

// ---------- clicks ----------
function onInput(e) { if (e.target.id === "lbQ") { S.q = e.target.value.trim(); renderBody(); } }
function onClick(e) {
  var t = e.target, it = t.closest("[data-id]");
  if (S.other) {
    var f = t.closest("[data-other]"); e.preventDefault();
    if (f) window.__openCtxFile(f.getAttribute("data-other"), f.getAttribute("data-n"), !!f.getAttribute("data-img"));
    else if (t.closest('[data-a="crumb"]')) { S.other = false; paint(); }
    return;
  }
  if (S.selMode && it && !t.closest(".lbm,.nfs")) { e.preventDefault(); e.stopPropagation(); var id = it.getAttribute("data-id"); S.sel[id] = !S.sel[id]; renderBody(); return; }
  var vw = t.closest("[data-view]"); if (vw) { VMODE = vw.getAttribute("data-view"); try { localStorage.setItem("notesView", VMODE); } catch (x) {} var y = window.pageYOffset; renderBody(); window.scrollTo(0, y); return; }
  var mo = t.closest("[data-more]"); if (mo) { var w = mo.closest(".nfw"); if (w) { var on = w.classList.toggle("open"); mo.textContent = on ? "▴" : "⋯"; } return; }
  var m = t.closest("[data-m]"); if (m) { e.preventDefault(); itemMenu(m.getAttribute("data-m")); return; }
  var g = t.closest("[data-go]"); if (g) { go(g.getAttribute("data-go")); return; }
  var tb = t.closest("[data-tab]"); if (tb) { S.tab = tb.getAttribute("data-tab"); renderBody(); return; }
  var a = t.closest("[data-a]"); if (!a) return; var k = a.getAttribute("data-a");
  if (k === "up") { if (!L.back()) $("nBack").click(); }
  else if (k === "dopen") window.open(folderUrl(), "_blank");
  else if (k === "dcopy") { var du = folderUrl(); (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(du) : Promise.reject()).then(function () { note("Drive link copied ✓"); }, function () { prompt("Copy this link", du); }); }
  else if (k === "crumb") { var ck = +a.getAttribute("data-k"); S.path = S.path.slice(0, ck + 1); S.tab = "files"; S.q = ""; S.sel = {}; if (ck >= 0 || view(root).groups.length) autoSel(); paint(); }
  else if (k === "side") { SIDEOFF = !SIDEOFF; try { localStorage.setItem("notesSide", SIDEOFF ? "0" : "1"); } catch (x) {} var tw = document.querySelector("#lib .lbtwo"); if (tw) tw.classList.toggle("lbcol", SIDEOFF); if (!SIDEOFF) lbPeek(); a.textContent = SIDEOFF ? "▶ Show list" : "◀ Hide list"; a.setAttribute("aria-expanded", String(!SIDEOFF)); }
  else if (k === "sharehere") { var cc = cur(); window.__shareLink(cc && cc !== root ? window.__fileLink(fid(IDX[cc] || { i: cc })) : location.origin + location.pathname + "?p=notes", cc && cc !== root ? name(cc) : "Notes"); }
  else if (k === "refresh") { note("Reading Drive…"); load(true).then(function () { paint(); note("Up to date ✓"); }).catch(fail); }
  else if (!admin()) return; else if (k === "links") { if (window.__updateShare) window.__updateShare(); }
  else if (k === "txnew") txEdit(cur(), null, "t");
  else if (k === "txfiles") txEdit(cur(), null, "u");
  else if (k === "txedit") txEdit(cur(), a.getAttribute("data-k"));
  else if (k === "manage") manageMenu(shown());
  else if (k === "link") linkDlg(shown());
  else if (k === "upload") pickFiles(shown());
  else if (k === "mkdir") mkdir(shown());
  else if (k === "select") { S.selMode = !S.selMode; S.sel = {}; paint(); }
  else if (k === "folder") folderMenu(shown());
  else if (k === "selx") { S.selMode = false; S.sel = {}; paint(); }
  else if (k === "selmove") moveDlg(selected());
  else if (k === "selshort") shortDlg(selected());
  else if (k === "sellook") { var sl = selected(); if (sl.length) lookDlg(sl); else note("Select something first."); }
  else if (k === "selhide") { var sh = selected(); if (!sh.length) { note("Select something first."); return; } var hide = sh.some(function (i) { return lib(i).as !== "hide"; }); setLib(sh.map(function (i) { return { id: i, set: { as: hide ? "hide" : null } }; })).then(function () { note(hide ? "Hidden from students ✓" : "Shown to students ✓"); paint(); }).catch(fail); }
  else if (k === "seldel") del(selected());
}
function adminDlg(fn) {   // opens a dialog of notes-admin.js (e.g. the ⭐ Priority order board) and repaints when it is closed
  var A = window.__notesAdmin; if (!A || !A[fn]) { note("notes-admin.js is not loaded.", 1); return; }
  A[fn](); var t = setInterval(function () { if (!document.querySelector(".edmo")) { clearInterval(t); paint(); } }, 400);
}
function driveId(u) { u = String(u || "").trim(); var m = /\/(?:folders|d)\/([\w-]{10,})/.exec(u) || /[?&]id=([\w-]{10,})/.exec(u) || /^([\w-]{20,})$/.exec(u); return m ? m[1] : ""; }
function linkDlg(x) {   // paste a Drive link (file or folder): it is added INSIDE the folder you are in
  var u = prompt("Paste the Google Drive link (file or folder).\nIt will be added in “" + (x === root ? "Notes" : name(x)) + "”."); if (!u) return;
  var id = driveId(u); if (!id) { note("That is not a Drive link.", 1); return; }
  note("Adding link…"); fm("shortcut", { target: id, parent: x }).then(changed).then(function () { note("Link added ✓"); }).catch(fail);
}
function manageMenu(x) {   // grouped: Add · Organize · This folder
  var it = [], isRoot = x === root, n = IDX[x];
  it.push(["Add"]);
  it.push(["＋ Upload files here", function () { pickFiles(x); }]);
  it.push(["＋ New folder here", function () { mkdir(x); }]);
  it.push(["🔗 Add a Drive link here", function () { linkDlg(x); }]);
  it.push(["Organize"]);
  it.push([S.selMode ? "✖ Stop selecting" : "☑ Select several (move, shortcut, delete)", function () { S.selMode = !S.selMode; S.sel = {}; paint(); }]);
  it.push(["↕ Change the order here", function () { reorder(x); }]);
  it.push(["⭐ Priority colours", function () { adminDlg("prioDlg"); }]);
  if (!isRoot) {
    it.push(["This folder"]);
    it.push(["✏️ Rename", function () { rename(x); }]);
    it.push(["📝 Tabs & text on this folder…", function () { txMenu(cur()); }]);
    var nsel = selected();
    if (S.selMode && nsel.length) it.push(["🎨 Icon & colour of the " + nsel.length + " selected", function () { lookDlg(nsel); }]);
    it.push(["🎨 Icon & colour of this folder", function () { lookDlg(x); }]);
    it.push(["🔗 Also show this folder inside another folder…", function () { shortDlg([x]); }]);
    it.push(["📋 Topics list here: " + ({ on: "always", off: "never" }[lib(x).ni] || "automatic") + "  (tap to change)", function () { var nx = { "": "on", on: "off", off: "" }[lib(x).ni || ""]; setLib([{ id: x, set: { ni: nx || null } }]).then(function () { note("Topics list here: " + (nx === "on" ? "always" : nx === "off" ? "never" : "automatic")); paint(); }).catch(fail); }]);
    it.push([lib(x).as === "hide" ? "👁 Show to students" : "🙈 Hide from students", function () { setLib([{ id: x, set: { as: lib(x).as === "hide" ? null : "hide" } }]).then(function () { feed(); paint(); }).catch(fail); }]);
    it.push(["📂 Move this folder…", function () { moveDlg([x]); }]);
    it.push(["↗ Open in Drive", function () { window.open("https://drive.google.com/drive/folders/" + (n.sc ? n.r : real(x)), "_blank"); }]);
    it.push(["🗑 Delete this folder…", function () { del([x]); }, "lbred"]);
  } else it.push(["↗ Open Notes in Drive", function () { window.open("https://drive.google.com/drive/folders/" + x, "_blank"); }]);
  it.push(["↻ Refresh from Drive", function () { note("Reading Drive…"); load(true).then(function () { paint(); note("Up to date ✓"); }).catch(fail); }]);
  sheet("⚙ Manage · " + (isRoot ? "Notes" : name(x)), it);
}
function selected() { return Object.keys(S.sel).filter(function (k) { return S.sel[k] && IDX[k]; }); }

// ---------- small windows ----------
function closeSheet() { var o = $("lbSheet"); if (o) o.remove(); }
function sheet(title, items) {
  closeSheet(); var o = document.createElement("div"); o.className = "lbov"; o.id = "lbSheet";
  o.innerHTML = '<div class="lbsheet"><b>' + esc(title) + "</b>" + items.map(function (it, i) { if (!it[1]) return '<div class="lbhd">' + esc(it[0]) + "</div>"; return '<button type="button" data-i="' + i + '"' + (it[2] ? ' class="' + it[2] + '"' : "") + ">" + esc(it[0]).replace("📤", '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" style="vertical-align:-4px;flex:none"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4.2M8.6 13.4l6.8 4.2"/></svg>') + "</button>"; }).join("") + '<button type="button" data-i="x" class="lbcancel">Cancel</button></div>';
  o.addEventListener("click", function (e) { var b = e.target.closest("button"); if (e.target === o || (b && b.getAttribute("data-i") === "x")) { closeSheet(); return; } if (!b) return; var f = items[+b.getAttribute("data-i")]; closeSheet(); if (f && f[1]) f[1](); });
  document.body.appendChild(o);
}
var NT = 0;
function note(t, bad) { var d = $("lbNote"); if (!d) { d = document.createElement("div"); d.id = "lbNote"; document.body.appendChild(d); } d.textContent = t; d.className = "show" + (bad ? " bad" : ""); clearTimeout(NT); NT = setTimeout(function () { d.className = ""; }, bad ? 6000 : 2500); }
function fail(e) { var m = String((e && e.message) || e || "Something went wrong."); if (/insufficient|permission|forbidden|not have access|403/i.test(m)) m = "Google says this account has no access to that folder. Share the folder (Viewer is enough, Editor to change it) with the Google account that owns your Apps Script, then try again."; note("⚠️ " + m, 1); }

// ---------- admin actions (they happen in Drive for real) ----------
function fm(op, a) { return post(Object.assign({ action: "fm", pin: pin(), op: op }, a)).then(function (r) { if (!r || !r.ok) throw new Error(r && r.error === "pin" ? "The admin PIN was not accepted." : r && r.error === "off" ? "The new library is switched off (Script property FM_ON)." : (r && r.error) || "No answer from the server."); return r; }); }
function setLib(rows) {
  rows.forEach(function (rw) { var id = real(rw.id), c = LIB[id] || (LIB[id] = {}); Object.keys(rw.set).forEach(function (k) { var v = rw.set[k]; if (v === null || v === "" || v === false) delete c[k]; else c[k] = v === true ? 1 : v; }); if (!Object.keys(c).length) delete LIB[id]; });
  CNT = {}; writeCache();
  var parts = []; for (var q = 0; q < rows.length; q += 250) parts.push(rows.slice(q, q + 250));   // the server takes at most 300 per save
  return parts.reduce(function (pr, part) { return pr.then(function () { return post({ action: "lib", pin: pin(), rows: part }).then(function (r) { if (!r || !r.ok) throw new Error(r && r.error === "pin" ? "The admin PIN was not accepted." : (r && r.error) || "Could not save."); }); }); }, Promise.resolve());
}
function changed() { return load(true).then(function () { CNT = {}; S.sel = {}; S.selMode = false; paint(); }); }
function rename(id) { var n = IDX[id], v = prompt("New name", n.n); if (v == null || !v.trim() || v === n.n) return; note("Renaming…"); fm("rename", { id: id, name: v }).then(changed).then(function () { note("Renamed ✓"); }).catch(fail); }
function del(ids) {
  if (!ids.length) return; var one = ids.length === 1 ? "“" + name(ids[0]) + "”" : ids.length + " items", fold = ids.some(function (i) { return IDX[i] && IDX[i].f; });
  if (!confirm("Delete " + one + (fold ? " and everything inside" : "") + "?\nIt goes to Drive's trash, so you can bring it back from there for about 30 days.")) return;
  note("Deleting…"); fm("trash", { ids: ids }).then(changed).then(function () { note("Moved to Drive's trash ✓"); }).catch(fail);
}
function mkdir(parent) { var v = prompt("Name of the new folder"); if (!v || !v.trim()) return; note("Creating…"); fm("mkdir", { parent: parent, name: v }).then(changed).then(function () { note("Folder created ✓"); }).catch(fail); }
// ---------- admin: drag a file / folder (or all ticked ones) onto a folder to move it, like in Windows ----------
function dndInit(d) {
  var ids = null;
  function inside(i, anc) { var k = i, g = 0; while (k && g++ < 40) { if (k === anc) return true; var n = IDX[k]; if (!n) return false; k = n.p; } return false; }
  function targetOf(t) {   // the folder under the pointer: a folder button/card, or a crumb of the path
    var c = t.closest && t.closest("[data-a=crumb]"); if (c) { var k = +c.getAttribute("data-k"); return k < 0 ? root : S.path[k]; }
    var g = t.closest && t.closest("[data-go]"); return g ? g.getAttribute("data-go") : null;
  }
  function ok(to) { return !!(to && ids && ids.length && ids.some(function (i) { return !inside(to, i) && (IDX[i] && IDX[i].p !== to); })); }
  function clear() { [].forEach.call(d.querySelectorAll(".lbdrop"), function (e) { e.classList.remove("lbdrop"); }); }
  // drag on empty space to draw a selection box (like Windows): everything the box touches gets ticked; then drag one of them to move all
  var rb = null, rbEnd = 0, box = null;
  function rbItems() { return [].slice.call(rb.scope.querySelectorAll("[data-id]")); }
  function rbPaint() {
    var x1 = Math.min(rb.x0, rb.x), y1 = Math.min(rb.y0, rb.y), x2 = Math.max(rb.x0, rb.x), y2 = Math.max(rb.y0, rb.y);
    box.style.cssText = "left:" + x1 + "px;top:" + y1 + "px;width:" + (x2 - x1) + "px;height:" + (y2 - y1) + "px";
    rbItems().forEach(function (el) { var r = el.getBoundingClientRect(), id = el.getAttribute("data-id"), hit = r.right >= x1 && r.left <= x2 && r.bottom >= y1 && r.top <= y2; S.sel[id] = hit || !!rb.keep[id]; el.classList.toggle("lbon", !!S.sel[id]); });
    barHtml();
  }
  (d.parentNode || d).addEventListener("pointerdown", function (e) {
    if (e.pointerType !== "mouse" || e.button !== 0 || !admin() || ids) return;
    if (e.target.closest("[data-id],button,a,input,textarea,select,label,#lbEd,.lbsel,#lbBar,.lbov,#lbNote,#lbUp")) return;
    var sc = e.target.closest("#lbCats") || $("lbBody"); if (!sc) return;
    rb = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, scope: sc, on: false, keep: e.ctrlKey || e.shiftKey ? Object.assign({}, S.sel) : {} };
  });
  document.addEventListener("pointermove", function (e) {
    if (!rb) return; rb.x = e.clientX; rb.y = e.clientY;
    if (!rb.on) { if (Math.abs(rb.x - rb.x0) + Math.abs(rb.y - rb.y0) < 6) return; rb.on = true; if (!S.selMode) { S.selMode = true; S.sel = {}; renderBody(); } box = document.createElement("div"); box.id = "lbRB"; document.body.appendChild(box); document.body.classList.add("lbrb"); }
    rbPaint();
  });
  function rbStop() { if (!rb) return; var was = rb.on, ctrl = rb.keep && Object.keys(rb.keep).length; rb = null; if (!was && S.selMode && !ctrl) { S.selMode = false; S.sel = {}; renderBody(); barHtml(); return; }   // a plain click on empty space leaves selecting mode
   if (box) { box.remove(); box = null; } document.body.classList.remove("lbrb"); if (was) { rbEnd = Date.now(); if (!Object.keys(S.sel).some(function (k) { return S.sel[k]; })) { S.selMode = false; S.sel = {}; renderBody(); } barHtml(); } }
  document.addEventListener("pointerup", rbStop); document.addEventListener("pointercancel", rbStop);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && S.selMode && !$("lbPick") && admin()) { S.selMode = false; S.sel = {}; renderBody(); barHtml(); } });   // Esc leaves selecting mode
  d.addEventListener("click", function (e) { if (Date.now() - rbEnd < 300) { e.stopPropagation(); e.preventDefault(); } }, true);
  d.addEventListener("pointerdown", function (e) { if (e.pointerType !== "mouse" || !admin()) return; var it = e.target.closest("[data-id]"); if (it && !e.target.closest("input,textarea,.lbm,.nfs,[data-more],.nfb")) it.setAttribute("draggable", "true"); });
  d.addEventListener("dragstart", function (e) {
    if (!admin()) return; var it = e.target.closest && e.target.closest("[data-id]"); if (!it) return; var id = it.getAttribute("data-id");
    ids = S.sel[id] ? Object.keys(S.sel).filter(function (k) { return S.sel[k]; }) : [id];
    try { e.dataTransfer.setData("text/plain", ids.length === 1 ? name(id) : ids.length + " items"); e.dataTransfer.effectAllowed = "move"; } catch (x) {}
    it.classList.add("lbdrag");
  });
  d.addEventListener("dragover", function (e) { if (!ids) return; var to = targetOf(e.target); clear(); if (ok(to)) { e.preventDefault(); try { e.dataTransfer.dropEffect = "move"; } catch (x) {} var el = e.target.closest("[data-a=crumb],[data-go]"); if (el) el.classList.add("lbdrop"); } });
  d.addEventListener("dragleave", function (e) { if (!d.contains(e.relatedTarget)) clear(); });
  d.addEventListener("dragend", function () { ids = null; clear(); [].forEach.call(d.querySelectorAll(".lbdrag"), function (e) { e.classList.remove("lbdrag"); }); [].forEach.call(d.querySelectorAll("[draggable]"), function (e) { e.removeAttribute("draggable"); }); });
  d.addEventListener("drop", function (e) {
    if (!ids) return; var to = targetOf(e.target); clear(); if (!ok(to)) return; e.preventDefault();
    var mv = ids.filter(function (i) { return !inside(to, i) && IDX[i] && IDX[i].p !== to; }), tn = to === root ? "Notes" : name(to); ids = null;
    var what = mv.length === 1 ? "“" + name(mv[0]) + "”" : mv.length + " items (" + mv.slice(0, 3).map(name).join(", ") + (mv.length > 3 ? ", …" : "") + ")";
    if (!confirm("Move " + what + " to “" + tn + "”?")) return;
    note("Moving…"); fm("move", { ids: mv, to: to }).then(changed).then(function () { note("Moved to “" + tn + "” ✓"); }).catch(fail);
  });
}
function moveDlg(ids) { if (!ids.length) return; folderPicker("Move " + (ids.length === 1 ? "“" + name(ids[0]) + "”" : ids.length + " items") + " to…", ids, function (to) { note("Moving…"); fm("move", { ids: ids, to: to }).then(changed).then(function () { note("Moved ✓"); }).catch(fail); }); }
function shortDlg(ids) {
  if (!ids.length) return;
  folderPicker("Add a shortcut to " + (ids.length === 1 ? "“" + name(ids[0]) + "”" : ids.length + " items") + " in…", [], function (to, nm) {
    note("Adding shortcut…"); var p = Promise.resolve(); ids.forEach(function (id) { p = p.then(function () { return fm("shortcut", { target: IDX[id].sc ? IDX[id].r : real(id), parent: to, name: nm || IDX[id].n }); }); });
    p.then(changed).then(function () { note("Shortcut added ✓"); }).catch(fail);
  }, ids.length === 1 ? { label: "Name of the shortcut", val: IDX[ids[0]].n } : null);
}
function folderPicker(title, exclude, cb, opt) {   // pick a folder: type to search every folder, or tap through the folders
  var at = root, w = "", ex = {}, o = document.createElement("div"); exclude.forEach(function (i) { ex[i] = 1; }); o.className = "lbov"; o.id = "lbPick";
  function crumbs() { var p = [], k = at; while (k && k !== root && p.length < 30) { p.unshift(k); k = IDX[k] ? IDX[k].p : null; } return [root].concat(p).map(function (i) { return '<button type="button" data-f="' + esc(i) + '" class="lbpkc2">' + esc(i === root ? "📚 Notes" : name(i)) + "</button>"; }).join(" › "); }
  function where(i) { var p = [], k = IDX[i] && IDX[i].p; while (k && k !== root && p.length < 6) { p.unshift(name(k)); k = IDX[k] ? IDX[k].p : null; } return p.join(" › "); }
  function rows() {
    var L = w ? Object.keys(IDX).filter(function (i) { return i !== root && IDX[i].f && !ex[i] && name(i).toLowerCase().indexOf(w) >= 0; }).slice(0, 60).map(function (i) { return IDX[i]; }) : (KIDS[at] || []).filter(function (k) { return k.f && !ex[k.i]; });
    return L.map(function (k) { return '<button type="button" class="lbpkrow" data-f="' + esc(k.i) + '"><span>' + (k.sc ? "🔗 " : "📁 ") + esc(k.n) + (w && where(k.i) ? "<small>in " + esc(where(k.i)) + "</small>" : "") + "</span><b>›</b></button>"; }).join("") || '<div class="lbhd">' + (w ? "No folder with that name." : "No folders in here. You can still choose this one.") + "</div>";
  }
  function draw(keep) {
    var f = keep && o.querySelector(".lbpks2"), val = f ? f.value : "", nm = o.querySelector("#lbPkN"), nv = nm ? nm.value : opt && opt.val || "";
    o.innerHTML = '<div class="lbsheet" style="width:min(720px,96vw);max-width:none;max-height:92vh"><b>' + esc(title) + '</b><input class="lbpks2" placeholder="🔍 Type a folder name to find it anywhere" style="width:100%;box-sizing:border-box;margin:6px 0;padding:12px;font-size:16px">' + (w ? "" : '<div class="lbpkcr">' + crumbs() + "</div>") + '<div class="lbpick" style="height:52vh;max-height:none;overflow:auto">' + rows() + "</div>" +
      (opt ? '<label class="lbhd">' + esc(opt.label) + '</label><input id="lbPkN" maxlength="80" style="width:100%;box-sizing:border-box;padding:10px;font-size:16px" value="' + esc(nv) + '">' : "") +
      '<div class="lbrow"><button type="button" data-k="new">＋ New folder</button><button type="button" class="p" data-k="ok">Choose “' + esc(at === root ? "Notes" : name(at)) + '”</button><button type="button" data-k="x">Cancel</button></div></div>';
    var s2 = o.querySelector(".lbpks2"); s2.value = val; if (keep) { s2.focus(); s2.setSelectionRange(val.length, val.length); }
  }
  draw();
  o.addEventListener("input", function (e) { if (e.target.classList.contains("lbpks2")) { w = e.target.value.trim().toLowerCase(); var L = o.querySelector(".lbpick"); L.innerHTML = rows(); var c = o.querySelector(".lbpkcr"); if (c) c.hidden = !!w; } });
  o.addEventListener("click", function (e) {
    var f = e.target.closest("[data-f]"), k = e.target.closest("[data-k]");
    if (f) { at = f.getAttribute("data-f"); w = ""; draw(); return; }
    if (e.target === o || (k && k.getAttribute("data-k") === "x")) { o.remove(); return; }
    if (k && k.getAttribute("data-k") === "ok") { var nm = o.querySelector("#lbPkN"); o.remove(); cb(at, nm ? nm.value.trim() : ""); }
    if (k && k.getAttribute("data-k") === "new") { var v = prompt("Name of the new folder"); if (!v || !v.trim()) return; note("Creating…"); fm("mkdir", { parent: at, name: v }).then(function (r) { return load(true).then(function () { at = r.id; w = ""; draw(); note("Folder created ✓"); }); }).catch(fail); }
  });
  document.body.appendChild(o);
}
function txMenu(id) {   // your own tabs / texts on a folder + the switch for the built-in Topics / Complexity
  if (id === root) { note("Open a folder first.", 1); return; }
  var it = [["Your own tabs on “" + name(id) + "”"]], ni = lib(id).ni || "";
  txOf(id).forEach(function (c) { it.push(["✏️ " + (c.t || "(no title)"), function () { txEdit(id, c.id); }]); });
  it.push(["＋ Add a tab or text", function () { txEdit(id, null); }]);
  it.push(["Built-in Topics / Complexity (found by the folder name)"]);
  [["", "Automatic (by name, but not inside linked folders)"], ["on", "Always show here"], ["off", "Never show here"]].forEach(function (o) {
    it.push([(ni === o[0] ? "✓ " : "") + o[1], function () { setLib([{ id: id, set: { ni: o[0] || null } }]).then(function () { paint(); }).catch(fail); }]);
  });
  sheet("📝 Tabs & text · " + name(id), it);
}
// ---------- folder text + tables, edited right on the page ----------
var E = null;
function txParse(s) {   // saved text -> blocks: {s: text} or {r: table rows}; table lines look like | a | b |
  var out = [], cur = null, pend = "", pendH = 0, pendT = "", bx = "";
  String(s || "").split(/\r?\n/).forEach(function (ln) {
    var bm = /^\[bx=(.*)\]\s*$/.exec(ln); if (bm) { bx = bm[1]; return; }
    var tm = /^\[tb=(#[0-9a-fA-F]{6}|@[a-z]+)\]\s*$/.exec(ln); if (tm) { pend = tm[1]; return; }
    if (/^\[hd=0\]\s*$/.test(ln)) { pendH = 1; return; }
    var im = /^\[ti=(.*)\]\s*$/.exec(ln); if (im) { pendT = im[1]; return; }
    if (/^\s*\|.*\|\s*$/.test(ln)) {
      if (!cur || !cur.r) { out.push(cur = { r: [], bc: pend, hd: pendH, ti: pendT }); pend = ""; pendH = 0; pendT = ""; }
      cur.r.push(ln.trim().replace(/\\\|/g, "\u0001").slice(1, -1).split("|").map(function (c) { return c.replace(/\u0001/g, "|").trim(); }));
    } else if (cur && !cur.r) cur.s += "\n" + ln;
    else if (ln.trim()) out.push(cur = { s: ln });
    else cur = null;
  });
  out.forEach(function (b) { if (b.r) { var n = Math.max.apply(null, b.r.map(function (r) { return r.length; })); b.r.forEach(function (r) { while (r.length < n) r.push(""); }); } else b.s = b.s.replace(/\s+$/, ""); });
  out.bx = bx; return out;
}
function lbBoxCss(bx) { return window.__boxCss ? window.__boxCss(bx) : ""; }   // the frame around a whole text (a design from the button sheet)
function txJoin(bl) {
  return bl.map(function (b) { return b.r ? (b.bc ? "[tb=" + b.bc + "]\n" : "") + (b.hd ? "[hd=0]\n" : "") + (b.ti ? "[ti=" + b.ti + "]\n" : "") + b.r.map(function (r) { return "| " + r.map(function (c) { return String(c).replace(/\s*\n\s*/g, " ").replace(/\|/g, "\\|"); }).join(" | ") + " |"; }).join("\n") : b.s; }).filter(function (t) { return t.trim(); }).join("\n\n");
}
function edHtmlOf(h) { var d = document.createElement("div"); d.innerHTML = h; return d; }
function edRead(root) {   // the page (HTML) -> the saved text format
  var out = [], line = "";
  function flush() { if (line.trim()) out.push(line.replace(/\u00a0/g, " ").replace(/\s+$/, "")); line = ""; }
  function wrap(x, a, b) { return x.trim() ? a + x + b : x; }
  function inl(n) {
    if (n.nodeType === 3) return n.nodeValue.replace(/\n/g, " ");
    if (n.nodeType !== 1) return "";
    if (String(n.tagName).toLowerCase() === "svg") return "";
    if (n.tagName === "BR") return "\n";
    var x = [].map.call(n.childNodes, inl).join(""), t = n.tagName, st = n.style;
    if (t === "A") { var u = n.getAttribute("href") || ""; return /^https?:\/\//.test(u) && u !== x.trim() ? "[" + x + "](" + u + ")" : x; }
    var tcv = n.getAttribute("data-tc"), hlv = n.getAttribute("data-hl");
    if (hlv && hlv !== "none" && x.indexOf("[h=") < 0) x = wrap(x, "[h=" + hlv + "]", "[/h]");
    if (tcv && tcv !== "none" && x.indexOf("[c=") < 0) x = wrap(x, "[c=" + tcv + "]", "[/c]");
    if (t === "U" || /underline/.test(st.textDecoration)) x = wrap(x, "[u]", "[/u]");
    if (t === "I" || t === "EM" || st.fontStyle === "italic") x = wrap(x, "[i]", "[/i]");
    if (t === "B" || t === "STRONG" || /bold|[6-9]00/.test(st.fontWeight)) x = wrap(x, "**", "**");
    return x;
  }
  function add(s) { s.split("\n").forEach(function (p, i) { if (i) flush(); line += p; }); }
  function walk(n) {
    var t = n.tagName; if (n.nodeType === 1 && String(t).toLowerCase() === "svg") return;
    if (t === "TABLE") { flush(); var ttl = n.querySelector("tr.lbtir"), r = [].filter.call(n.rows, function (tr) { return !tr.classList.contains("lbtir"); }).map(function (tr) { return [].map.call(tr.cells, function (c) { return [].map.call(c.childNodes, inl).join("").replace(/\n+/g, " ").replace(/\u00a0/g, " ").trim(); }); }); if (r.length) out.push("", txJoin([{ r: r, bc: n.getAttribute("data-bc") || "", hd: n.getAttribute("data-hd") === "0" ? 1 : 0, ti: ttl ? [].map.call(ttl.cells[0].childNodes, inl).join("").replace(/\n+/g, " ").replace(/\u00a0/g, " ").trim() : "" }]), ""); }
    else if (/^H[1-6]$/.test(t)) { flush(); add("## " + [].map.call(n.childNodes, inl).join("").trim()); flush(); }
    else if (t === "UL" || t === "OL") { flush(); var k = +n.getAttribute("start") || 1; [].forEach.call(n.children, function (li) { if (/^(UL|OL)$/.test(li.tagName)) return walk(li); line = t === "OL" ? k++ + ". " : "- "; [].forEach.call(li.childNodes, function (c) { if (/^(UL|OL|TABLE)$/.test(c.tagName)) walk(c); else if (/^(DIV|P)$/.test(c.tagName)) add([].map.call(c.childNodes, inl).join("")); else add(inl(c)); }); flush(); }); }
    else if (/^(DIV|P)$/.test(t)) { flush(); [].forEach.call(n.childNodes, walk); flush(); }
    else if (t === "SPAN" && n.querySelector("div,p,ul,ol,table")) [].forEach.call(n.childNodes, walk);
    else add(inl(n));
  }
  [].forEach.call(root.childNodes, walk); flush();
  var res = out.join("\n").replace(/\n{3,}/g, "\n\n").trim(), fx = root.getAttribute && root.getAttribute("data-bx");
  return fx ? "[bx=" + fx + "]\n" + res : res;
}
function edDirty() { return !!E && JSON.stringify([E.t, edRead(edHtmlOf(E.html)), E.place, E.bx || ""]) !== E.orig; }
function edBtn(op, label, title, cls) { return '<button type="button" data-e="' + op + '" title="' + title + '" aria-label="' + title + '"' + (cls ? ' class="' + cls + '"' : "") + ">" + label + "</button>"; }
function edHtml() {
  return '<div id="lbEd" data-f="' + esc(E.f) + '"><div class="lbebar"><div>' + edBtn("save", "Save", "Save", "p") + edBtn("cancel", "Cancel", "Cancel") + edBtn("undo", "↶", "Undo") + edBtn("redo", "↷", "Redo") +
    edBtn("head", "Heading", "Heading on or off") + edBtn("bold", "<b>B</b>", "Bold") + edBtn("italic", "<i>I</i>", "Italic") + edBtn("underline", "<u>U</u>", "Underline") + edBtn("frame", "🖼 Frame", "A border, colour or pattern around this whole text") + edBtn("tcol", "<span style=\"color:var(--accent)\">A</span> Text colour", "Colour of the letters") + edBtn("hcol", "🖍 Highlight", "Colour behind the letters") + edBtn("ul", "• List", "Bullet list") + edBtn("ol", "1. List", "Numbered list") + edBtn("table", "▦ Table ▾", "Insert a table") + edBtn("knife", "🔪 Cut", "Knife: swipe to split a table") + edBtn("link", "🔗 Link", "Add a link") +
    '</div><div class="lbgrid" hidden>' + edGrid() + '</div><div class="lbett" hidden>' + edBtn("row", "+ Row", "Add a row below") + edBtn("col", "+ Column", "Add a column on the right") + edBtn("xrow", "− Row", "Delete this row") + edBtn("xcol", "− Column", "Delete this column") + edBtn("ttl", "Title row", "Add or remove a full-width title row on top") + edBtn("hdr", "Header row", "Turn the shaded first row on or off") + edBtn("tbc", "▦ Border colour", "Colour of this table's lines") + edBtn("xtable", "Delete table", "Delete this table", "lbred") + "</div></div>" +
    (E.home ? "" : '<label class="lbepl">Show in <select>' + [["t", "Its own tab"], ["u", "Files tab, above the files"], ["d", "Files tab, below the files"]].map(function (o) { return '<option value="' + o[0] + '"' + (E.place === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + '</select></label><input class="lbet" maxlength="60" placeholder="Tab name" aria-label="Tab name"' + (E.place === "t" ? "" : " hidden") + ' value="' + esc(E.t) + '">') + '<div class="lbpage nsyl" contenteditable="true" data-ph="Start writing…"' + (E.bx ? ' data-bx="' + esc(E.bx) + '"' + (window.__boxAttrs ? window.__boxAttrs(E.bx) : "") + ' style="' + esc(lbBoxCss(E.bx)) + '"' : "") + ">" + E.html + "</div>" +
    (E.old ? edBtn("deltab", "Delete tab", "Delete this tab", "lbred") : "") + "</div>";
}
function edDraw() { var b = $("lbBody"); if (!b || !E || E.f !== cur()) return; b.innerHTML = edHtml(); }
function txEdit(id, tid, place) {
  closeSheet();
  if (edDirty() && !confirm("Throw away the unsaved changes in the other tab?")) return;
  var c = txOf(id).filter(function (t) { return t.id === tid; })[0];
  E = { f: id, id: c ? c.id : "t" + Date.now().toString(36), old: !!c, place: c ? (/^[ud]/.test(c.id) ? c.id.charAt(0) : "t") : place || "t", t: c ? c.t : "", html: (c ? txHtml(c.b, 1) : "") || "<p><br></p>", bx: c ? txParse(c.b).bx || "" : "" };
  if (E.place !== "t" && E.t) { E.html = "<h4>" + esc(E.t) + "</h4>" + E.html; E.t = ""; }
  E.orig = JSON.stringify([E.t, edRead(edHtmlOf(E.html)), E.place, E.bx || ""]);
  if (cur() !== id) { go(id); if (cur() !== id) { S.path.push(id); paint(); } }
  edDraw();
}
// Home buttons: walk through the folders, tick several files / folders, then add them all at once
window.__pickMany = function (done) {
  if (!T) { alert("Notes are still loading. Try again in a moment."); return; }
  css();
  var at = root, w = "", sel = [], m = document.createElement("div"); m.className = "modal";
  var SIZES = [["s", "Small"], ["m", "Medium"], ["w", "Wide"], ["f", "Full width"]], PLACES = [["top", "Top of Home"], ["a:nStripBox", "Under Latest notes"], ["a:nPins", "Under Pinned"], ["a:nOpen", "Under the Notes card"], ["a:nSyl", "Under Topics"], ["end", "Bottom"]];
  m.innerHTML = '<div class="mbox lbpk"><div class="lbpkc"></div><input class="lbpks" placeholder="Search all folders"><div class="lbpkl"></div><div class="lbpkt"></div><div class="lbpkb"><button type="button" class="p" data-k="ok"></button> <button type="button" class="s" data-k="x">Cancel</button></div></div>';
  document.body.appendChild(m);
  function q(c) { return m.querySelector(c); }
  function opt(L, v) { return L.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === v ? " selected" : "") + ">" + o[1] + "</option>"; }).join(""); }
  function has(i) { return sel.filter(function (x) { return x.i === i; })[0]; }
  function list() {
    var path = [], k = at; while (k && k !== root && path.length < 30) { path.unshift(k); k = IDX[k] ? IDX[k].p : null; }
    q(".lbpkc").innerHTML = [root].concat(path).map(function (i) { return '<button type="button" data-go="' + esc(i) + '">' + esc(name(i)) + "</button>"; }).join(" › ");
    var L = w ? Object.keys(IDX).filter(function (i) { return i !== root && name(i).toLowerCase().indexOf(w) >= 0; }).slice(0, 80).map(function (i) { return IDX[i]; }) : KIDS[at] || [];
    q(".lbpkl").innerHTML = L.map(function (n) {
      var label = (n.f ? "📁 " : "📄 ") + esc(n.n) + (w && n.p !== root ? " <small>in " + esc(name(n.p)) + "</small>" : "");
      return '<div class="lbpkr"><input type="checkbox" data-c="' + esc(n.i) + '"' + (has(n.i) ? " checked" : "") + ' aria-label="Select">' + (n.f ? '<button type="button" data-go="' + esc(n.i) + '">' + label + " ›</button>" : '<button type="button" data-t="' + esc(n.i) + '">' + label + "</button>") + "</div>";
    }).join("") || "<small>Nothing here.</small>";
  }
  function tray() {
    q(".lbpkt").innerHTML = sel.map(function (x, k) { return '<div class="lbpkx" data-n="' + k + '"><span>' + (x.f ? "📁" : "📄") + '</span><input maxlength="40" value="' + esc(x.l) + '" aria-label="Button name"><select data-s="z" aria-label="Size">' + opt(SIZES, x.z) + '</select><select data-s="p" aria-label="Place">' + opt(PLACES, x.p) + '</select><button type="button" data-rm="' + k + '" aria-label="Remove">✕</button></div>'; }).join("");
    var b = q('[data-k="ok"]'); b.textContent = sel.length ? "Add " + sel.length + " button" + (sel.length > 1 ? "s" : "") : "Tick files or folders"; b.disabled = !sel.length;
  }
  function toggle(i) {
    var n = IDX[i], x = has(i), last = sel[sel.length - 1];
    if (x) sel.splice(sel.indexOf(x), 1); else sel.push({ i: i, f: !!n.f, l: String(n.f ? n.n : n.n.replace(/\.[A-Za-z0-9]{2,5}$/, "")).slice(0, 40), z: last ? last.z : "w", p: last ? last.p : "top" });
    list(); tray();
  }
  m.addEventListener("click", function (e) {
    var t = e.target.closest("button"); if (!t) { if (e.target.type === "checkbox") toggle(e.target.getAttribute("data-c")); return; }
    var go2 = t.getAttribute("data-go"), k = t.getAttribute("data-k"), rm = t.getAttribute("data-rm");
    if (go2) { at = go2; w = q(".lbpks").value = ""; list(); }
    else if (t.getAttribute("data-t")) toggle(t.getAttribute("data-t"));
    else if (rm) { sel.splice(+rm, 1); list(); tray(); }
    else if (k === "x") { if (!sel.length || confirm("Throw away your selection?")) m.remove(); }
    else if (k === "ok") { t.disabled = true; t.textContent = "Saving…"; done(sel.map(function (x) { return { l: x.l.trim() || "Open", z: x.z, p: x.p, i: x.f ? "📁" : "📄", v: x.f ? "#lbf=" + x.i : "https://drive.google.com/file/d/" + real(x.i) + "/view" }; })).then(function (ok) { if (ok) m.remove(); else tray(); }); }
  });
  m.addEventListener("input", function (e) {
    var t = e.target; if (t.className === "lbpks") { w = t.value.trim().toLowerCase(); list(); return; }
    var row = t.closest(".lbpkx"); if (row) sel[+row.getAttribute("data-n")][t.getAttribute("data-s") || "l"] = t.value;
  });
  list(); tray();
};
window.__docs = {
  busy: function () { return !!(E && E.home); },
  html: function (s) { css(); return txHtml(s); },
  edit: function (host, body, done, after, del) {   // done(text) saves (true = saved), done(null) = cancelled
    if (edDirty() && !confirm("Throw away your other unsaved changes?")) return;
    css(); E = { home: true, old: !!del, del: del, f: "__home", place: "t", t: "", done: done, after: after, html: (body ? txHtml(body, 1) : "") || "<p><br></p>", bx: body ? txParse(body).bx || "" : "" };
    E.orig = JSON.stringify([E.t, edRead(edHtmlOf(E.html)), E.place, E.bx || ""]); host.innerHTML = edHtml(); edPage().focus();
  }
};
setTimeout(function () { if (window.__hbRender) window.__hbRender(); }, 0);
function edGrid() { var h = ""; for (var r = 1; r <= 8; r++) for (var c = 1; c <= 8; c++) h += '<button type="button" data-e="g:' + r + ":" + c + '" aria-label="' + r + " rows, " + c + ' columns"></button>'; return h + "<small>Pick a size</small>"; }
function edCol(tb, at) { [].forEach.call(tb.rows, function (row) { if (row.classList.contains("lbtir")) { row.cells[0].colSpan++; return; } var n = document.createElement(row.cells[0].tagName); n.innerHTML = "<br>"; row.insertBefore(n, row.cells[at] || null); }); }
document.addEventListener("pointerover", function (e) {   // light up the size under the finger / mouse
  var b = E && e.target.closest && e.target.closest("#lbEd .lbgrid button"); if (!b) return; var z = b.getAttribute("data-e").split(":");
  [].forEach.call(b.parentNode.querySelectorAll("button"), function (x) { var y = x.getAttribute("data-e").split(":"); x.classList.toggle("on", +y[1] <= +z[1] && +y[2] <= +z[2]); });
  b.parentNode.querySelector("small").textContent = z[1] + " × " + z[2] + " (rows × columns)";
});
var KN = null;
document.addEventListener("pointerdown", function (e) { var c = E && E.knife && e.target.closest && e.target.closest("#lbEd .lbpage td, #lbEd .lbpage th"); KN = c ? { c: c, x: e.clientX, y: e.clientY } : null; if (c) e.preventDefault(); });
document.addEventListener("pointerup", function (e) {   // knife: a down stroke splits into columns, a sideways stroke into rows
  var k = KN; KN = null; if (!k || !E) return;
  var dx = Math.abs(e.clientX - k.x), dy = Math.abs(e.clientY - k.y); if (Math.max(dx, dy) < 12) return;
  var r = k.c.getBoundingClientRect(), tb = k.c.closest("table");
  if (dy > dx) edCol(tb, k.c.cellIndex + (k.x < r.left + r.width / 2 ? 0 : 1));
  else { var tr = k.c.parentNode, n = edRow(k.c); if (k.y < r.top + r.height / 2 && tr.rowIndex) tr.parentNode.insertBefore(n, tr); }
  edSync();
});
function edPage() { return document.querySelector("#lbEd .lbpage"); }
function edCellNow() {
  var s = window.getSelection(), n = s && s.anchorNode, el = n && (n.nodeType === 1 ? n : n.parentNode), c = el && el.closest("td,th"), p = edPage();
  return c && p && p.contains(c) ? c : null;
}
function edCaret(el) { var s = window.getSelection(), r = document.createRange(); r.selectNodeContents(el); r.collapse(true); s.removeAllRanges(); s.addRange(r); }
function edSync() { var p = edPage(); if (E && p) E.html = p.innerHTML; }
function edTableHtml(rows) { return '<div class="lbtw"><table class="lbtb">' + rows.map(function (r, y) { var g = y ? "td" : "th"; return "<tr>" + r.map(function (c) { return "<" + g + ">" + (c ? esc(c) : "<br>") + "</" + g + ">"; }).join("") + "</tr>"; }).join("") + "</table></div><p><br></p>"; }
function edRow(cell) {   // a new empty row under this cell's row
  var tr = cell.parentNode, n = document.createElement("tr"), cnt = [].reduce.call(tr.parentNode.rows, function (m, r) { return r.classList.contains("lbtir") ? m : Math.max(m, r.cells.length); }, 0);
  for (var q = 0; q < cnt; q++) n.insertCell().innerHTML = "<br>";
  tr.parentNode.insertBefore(n, tr.nextSibling); return n;
}
function edClick(op) {
  if (op === "cancel") { if (edDirty() && !confirm("Throw away your changes?")) return; var h = E.home ? E.done : null; E = null; if (h) h(null); else paint(); return; }
  if (op === "save" && E.home) { var me = E, sb = document.querySelector('#lbEd [data-e="save"]'); if (me.saving) return; me.saving = true; sb.textContent = "Saving…"; me.done(edRead(edPage())).then(function (ok) { me.saving = false; sb.textContent = "Save"; if (ok && E === me) { E = null; me.after(); } }); return; }
  if (op === "deltab" && E.home) { if (confirm("Delete this block?")) { var dl = E.del; E = null; dl(); } return; }
  if (op === "knife") { E.knife = !E.knife; edPage().classList.toggle("lbknife", E.knife); document.querySelector('#lbEd [data-e="knife"]').classList.toggle("p", E.knife); if (E.knife) note("Swipe across a cell: down = new column, sideways = new row"); return; }
  if (op === "table") { var gr = document.querySelector("#lbEd .lbgrid"); if (edCellNow()) note("Put the cursor outside the table first."); else gr.hidden = !gr.hidden; return; }
  if (op === "save") {
    var body = edRead(edPage()), title = E.place === "t" ? E.t.trim() : "";
    if (!title && !body) { note(E.place === "t" ? "Type a tab name or some text first." : "Type some text first.", 1); return; }
    var next = txOf(E.f).slice(), at = next.map(function (c) { return c.id; }).indexOf(E.id), c = { id: E.place + E.id.slice(1), t: title || (E.place === "t" ? "Notes" : ""), b: body };
    if (at >= 0) next[at] = c; else next.push(c);
    txSave(E.f, next, E.place === "t" ? c.id : ""); return;
  }
  if (op === "deltab") { if (confirm("Delete this whole tab?")) txSave(E.f, txOf(E.f).filter(function (c) { return c.id !== E.id; }), ""); return; }
  if (op === "frame") {
    if (!window.__design) { note("Still loading, try again in a moment."); return; }
    window.__design(E.bx || "", function (spec) { E.bx = spec; var pg = edPage(); if (spec) pg.setAttribute("data-bx", spec); else pg.removeAttribute("data-bx"); if (window.__boxApply) window.__boxApply(pg, spec || ""); edSync(); });
    return;
  }
  if (op === "tcol" || op === "hcol" || op === "tbc") { edPal(op); return; }
  var p = edPage(), sel = window.getSelection(), cell = edCellNow();
  if (!sel.rangeCount || !p.contains(sel.anchorNode)) p.focus();
  function cmd(a, v) { document.execCommand(a, false, v || null); }
  document.execCommand("styleWithCSS", false, false);
  if (op === "undo" || op === "redo" || op === "bold" || op === "italic" || op === "underline") cmd(op);
  else if (op === "ul") cmd("insertUnorderedList");
  else if (op === "ol") cmd("insertOrderedList");
  else if (op === "head") cmd("formatBlock", /^h[1-6]$/i.test(document.queryCommandValue("formatBlock")) ? "<p>" : "<h4>");
  else if (op.charAt(0) === "g") { var z = op.split(":"), rows = []; for (var a = 0; a < +z[1]; a++) rows.push(new Array(+z[2]).fill("")); document.querySelector("#lbEd .lbgrid").hidden = true; cmd("insertHTML", edTableHtml(rows)); }
  else if (op === "link") {
    var r = sel.getRangeAt(0).cloneRange(), u = prompt("Paste the link", "https://"); if (!u || !/^https?:\/\/\S+$/.test(u)) return;
    p.focus(); sel.removeAllRanges(); sel.addRange(r);
    if (r.collapsed) cmd("insertHTML", '<a href="' + esc(u) + '">' + esc(u) + "</a>"); else cmd("createLink", u);
  } else if (cell) {
    var tr = cell.parentNode, tb = tr.closest("table"), x = cell.cellIndex;
    if (op === "row") edCaret(edRow(cell).cells[x]);
    else if (op === "col") edCol(tb, x + 1);
    else if (op === "xrow" && tb.rows.length > 1) { if (!tr.textContent.trim() || confirm("Delete this row?")) tr.remove(); }
    else if (op === "xcol" && tr.cells.length > 1) { if (confirm("Delete this column?")) [].forEach.call(tb.rows, function (row) { if (row.classList.contains("lbtir")) { if (row.cells[0].colSpan > 1) row.cells[0].colSpan--; } else if (row.cells[x]) row.deleteCell(x); }); }
    else if (op === "ttl") { var t0 = tb.rows[0]; if (t0 && t0.classList.contains("lbtir")) t0.remove(); else { var nr = tb.insertRow(0), th = document.createElement("th"); nr.className = "lbtir"; th.colSpan = Math.max(1, tb.rows[1] ? tb.rows[1].cells.length : 1); th.innerHTML = "<br>"; nr.appendChild(th); edCaret(th); } }
    else if (op === "hdr") { var hr = [].filter.call(tb.rows, function (r) { return !r.classList.contains("lbtir"); })[0], off = tb.getAttribute("data-hd") !== "0"; if (hr) { if (off) tb.setAttribute("data-hd", "0"); else tb.removeAttribute("data-hd"); [].slice.call(hr.cells).forEach(function (c) { var nc = document.createElement(off ? "td" : "th"); nc.innerHTML = c.innerHTML; hr.replaceChild(nc, c); }); } }
    else if (op === "xtable") { if (confirm("Delete this table?")) (tb.closest(".lbtw") || tb).remove(); }
  }
  edSync(); edTools();
}
function edPal(kind) {   // colour palette with samples, so you see what you get
  var bar = document.querySelector("#lbEd .lbebar"), old = bar.querySelector(".lbpal"); if (old) { old.remove(); return; }
  var sel = window.getSelection(); E.rng = sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null; E.pk = kind; E.ptb = kind === "tbc" && edCellNow() ? edCellNow().closest("table") : null;
  if (kind !== "tbc" && (!E.rng || E.rng.collapsed)) { note("Select some words first, then pick a colour."); return; }
  if (kind === "tbc" && !E.ptb) { note("Click inside the table first."); return; }
  var T = kind === "tcol", H = kind === "hcol";
  var TH = T ? [["@text", "Normal"], ["@accentd", "Accent"], ["@accent", "Bright accent"], ["@muted", "Grey"], ["@okd", "Green"], ["@badd", "Red"]] : H ? [["@accentl", "Accent soft"], ["@accentm", "Accent"], ["@okl", "Green"], ["@badl", "Red"], ["@mutedl", "Grey"]] : [["@accent", "Accent"], ["@text", "Text"], ["@muted", "Grey"], ["@ok", "Green"], ["@bad", "Red"]],
    FX = [["#e53935", "Red"], ["#fb8c00", "Orange"], ["#fdd835", "Yellow"], ["#43a047", "Green"], ["#00acc1", "Teal"], ["#1e88e5", "Blue"], ["#8e24aa", "Purple"], ["#d81b60", "Pink"]];
  function chip(c) { var st = T ? "color:" + cvT(c[0]) : H ? "background:" + cvH(c[0]) : "border:3px solid " + cv(c[0]); return '<button type="button" class="lbpc" data-pc="' + c[0] + '"><span style="' + st + '">' + (kind === "tbc" ? "▦" : "Aa") + "</span><small>" + c[1] + "</small></button>"; }
  var p = document.createElement("div"); p.className = "lbpal";
  p.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>' + (T ? "Text colour · colours the letters" : H ? "Highlight · colours the background behind the letters" : "Table border colour") + '</b><button type="button" class="lbpw lbrm" data-pc="">✕ Remove ' + (T ? "text colour" : H ? "highlight" : "colour") + '</button></div>' +
    '<div class="lbhd">Matches your theme (changes with the theme, always readable)</div><div>' + TH.map(chip).join("") + '</div><div class="lbhd">Fixed colours' + (T ? " (blended slightly with the theme text so they stay readable)" : H ? " (see-through, so the letters stay readable)" : "") + '</div><div>' + FX.map(chip).join("") + '</div>' +
    '<div class="lbhd">Any colour: pick it, then press the button</div><div><input type="color" id="lbPalC" value="#1e88e5"> <button type="button" class="lbpw" data-pc="#custom">Use this colour</button></div>';
  bar.appendChild(p);
}
function edWrap(rg, attr, tok, css) {   // wrap just the selected words in a coloured span (works across several lines too)
  var root = rg.commonAncestorContainer, nodes = [];
  if (root.nodeType === 3) nodes = [root];
  else { var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n; while ((n = tw.nextNode())) if (rg.intersectsNode(n)) nodes.push(n); }
  nodes.forEach(function (t) {
    var a = t === rg.startContainer ? rg.startOffset : 0, b = t === rg.endContainer ? rg.endOffset : t.nodeValue.length;
    if (b <= a || !t.nodeValue.slice(a, b).trim()) return;
    var r2 = document.createRange(); r2.setStart(t, a); r2.setEnd(t, b); var sp = document.createElement("span"); sp.setAttribute(attr, tok); sp.style.cssText = css; r2.surroundContents(sp);
  });
}
function edPalApply(tok) {
  var bar = document.querySelector("#lbEd .lbebar");
  if (tok === "#custom") tok = document.getElementById("lbPalC").value;
  if (E.pk === "tbc") { if (E.ptb) { if (tok) { E.ptb.setAttribute("data-bc", tok); E.ptb.style.setProperty("--tb", cv(tok)); } else { E.ptb.removeAttribute("data-bc"); E.ptb.style.removeProperty("--tb"); } } }
  else if (E.rng) {
    var tc = E.pk === "tcol";
    edWrap(E.rng, tc ? "data-tc" : "data-hl", tok || "none", tc ? "color:" + (tok ? cvT(tok) : "inherit") : "background:" + (tok ? cvH(tok) + ";border-radius:3px;padding:0 2px" : "transparent"));
  }
  var pl = bar.querySelector(".lbpal"); if (pl) pl.remove(); edSync();
}
function edTools() { var t = document.querySelector("#lbEd .lbett"); if (t) t.hidden = !edCellNow(); }
document.addEventListener("selectionchange", function () { if (E) edTools(); });
document.addEventListener("mousedown", function (e) { if (E && e.target.closest && e.target.closest("#lbEd [data-e], #lbEd .lbpal [data-pc]")) e.preventDefault(); });
document.addEventListener("click", function (e) { var b = E && e.target.closest && e.target.closest("#lbEd .lbpal [data-pc]"); if (b) edPalApply(b.getAttribute("data-pc")); });   // keeps the text selected while a toolbar button is pressed
document.addEventListener("click", function (e) { var b = E && e.target.closest && e.target.closest("#lbEd [data-e]"); if (b) edClick(b.getAttribute("data-e")); else if (E && e.target.closest && e.target.closest("#lbEd a")) e.preventDefault(); });
document.addEventListener("input", function (e) {
  var t = e.target; if (!E || !t.closest || !t.closest("#lbEd")) return;
  if (t.tagName === "SELECT") { E.place = t.value; document.querySelector("#lbEd .lbet").hidden = t.value !== "t"; } else if (t.classList.contains("lbet")) E.t = t.value; else edSync();
});
document.addEventListener("keydown", function (e) {   // in a table: Tab = next cell, Enter = cell below (both add a row at the end)
  if (!E || e.isComposing || (e.key !== "Tab" && e.key !== "Enter")) return;
  var cell = edCellNow(); if (!cell) return; e.preventDefault();
  var tb = cell.closest("table"), all = [].slice.call(tb.querySelectorAll("th,td")), tr = cell.parentNode, to;
  if (e.key === "Tab") { to = all[all.indexOf(cell) + (e.shiftKey ? -1 : 1)]; if (!to && !e.shiftKey) to = edRow(cell).cells[0]; }
  else to = (tb.rows[tr.rowIndex + 1] || edRow(cell)).cells[cell.cellIndex];
  if (to) edCaret(to); edSync();
});
document.addEventListener("paste", function (e) {   // paste clean text; cells copied from Excel / Word become a table
  var t = e.target.nodeType === 1 ? e.target : e.target.parentNode; if (!E || !t || !t.closest("#lbEd .lbpage")) return; e.preventDefault();
  var tx = (e.clipboardData || window.clipboardData).getData("text").replace(/\r/g, "").replace(/\n+$/, "");
  if (!edCellNow() && tx.split("\n").every(function (l) { return l.indexOf("\t") >= 0; })) document.execCommand("insertHTML", false, edTableHtml(tx.split("\n").map(function (l) { return l.split("\t"); })));
  else document.execCommand("insertText", false, edCellNow() ? tx.replace(/[\t\n]+/g, " ") : tx);
});
window.addEventListener("beforeunload", function (e) { if (edDirty()) { e.preventDefault(); e.returnValue = ""; } });
function txSave(id, tabs, openId) {
  note("Saving…");
  post({ action: "libtext", pin: pin(), id: id, tabs: tabs }).then(function (r) {
    if (!r || !r.ok) throw new Error(r && r.error === "pin" ? "The admin PIN was not accepted." : r && r.error === "action" ? "code.gs is not updated yet: paste the new code.gs and deploy a new version." : (r && r.error) || "Could not save.");
    var k = real(id); if (tabs.length) TX[k] = tabs; else delete TX[k];
    if (E && E.f === id) E = null; writeCache(); S.tab = openId ? "__x_" + openId : "files"; paint(); note("Saved ✓");
  }).catch(fail);
}
// ---------- used by the front page "Topics" buttons (notes.js): name of an item, open it, choose one ----------
L.info = function (id) { var n = IDX[id]; return n ? { n: n.f ? n.n : disp(n.n), f: !!n.f } : null; };
L.pathOf = function (id) { var n = IDX[id]; return n && !n.f ? pOf(n) : ""; };   // the path of a Notes file (the chat AI reads it with __nvBytes)
L.files = function () {   // every visible Notes file, flat: [{id, n: name, d: folder path, p: path for __nvBytes, v: true when the AI can read it (pdf / picture), false = it can only be sent (video ...)}]. Files inside a folder named "bin" are left out.
  var out = []; if (!T) return out;
  function skip(n) { var g = 0; for (var x = n; x && x.i !== root && g++ < 20; x = IDX[x.p]) { if (x.f && /^bin$/i.test(String(x.n).trim())) return true; if (!admin() && lib(x.i).as === "hide") return true; } return false; }
  function dir(n) { var a = [], p = IDX[n.p], g = 0; while (p && p.i !== root && g++ < 20) { a.unshift(disp(p.n)); p = IDX[p.p]; } return a.join("/"); }
  T.nodes.forEach(function (n) { if (n.f || n.sc || skip(n)) return; var p = pOf(n); out.push({ id: n.i, n: disp(n.n), d: dir(n), p: p, v: viewable(p), sz: n.s || 0 }); });
  return out;
};
L.reload = function () { return load(true); };   // the admin's refresh button of the Ask AI reloads the Notes tree with it
L.folders = function () {   // { "folder/path": folder id } (the AI shows the text the admin wrote on a folder next to its files)
  var out = {}; if (!T) return out;
  T.nodes.forEach(function (n) { if (!n.f || n.sc || n.i === root) return; var a = [n], p = IDX[n.p], g = 0, bad = false; while (p && p.i !== root && g++ < 20) { a.unshift(p); p = IDX[p.p]; } a.forEach(function (x) { if (/^bin$/i.test(String(x.n).trim())) bad = true; }); if (!bad) out[a.map(function (x) { return disp(x.n); }).join("/")] = n.i; });
  return out;
};
L.syncUrl = function () {   // the address bar shows the folder you are in
  if (!visible() || !window.__urlSet) return; var c = cur();
  window.__urlSet({ p: "notes", nf: c && c !== root ? fid(IDX[c] || { i: c }) : "", tool: "" });
};
L.openFile = function (id) {   // like goTo, but with the viewer already open the page behind stays where it is
  var n = IDX[id];
  if (!n || n.f || !(window.__nvOpen && window.__nvOpen()) || !viewable(pOf(n))) { L.goTo(id); return; }
  var a = document.createElement("a"); a.className = "nfv"; a.href = "#"; a.style.display = "none"; a.setAttribute("data-p", pOf(n)); a.setAttribute("data-n", disp(n.n)); document.body.appendChild(a); a.click(); a.remove();
};
L.goTo = function (id) {   // a folder opens in Notes; a file opens in the viewer (or in Drive when it cannot be shown here)
  var n = IDX[id]; if (!T || !n) { note("That folder or file is not in Notes (any more).", 1); return; }
  window.show(["sn"]);
  if (n.f) { go(id); return; }
  go(n.p);
  var p = pOf(n);
  if (viewable(p)) setTimeout(function () { var a = document.createElement("a"); a.className = "nfv"; a.href = "#"; a.style.display = "none"; a.setAttribute("data-p", p); a.setAttribute("data-n", disp(n.n)); document.body.appendChild(a); a.click(); a.remove(); }, 0);
  else window.open(driveUrl(n), "_blank");
};
document.addEventListener("click", function (e) {   // 📤 on a file: share a link that opens it in this website
  var b = e.target.closest && e.target.closest("[data-share]"); if (!b) return; e.preventDefault(); e.stopPropagation();
  var n = IDX[b.getAttribute("data-share")]; if (!n || !window.__shareLink) return;
  window.__shareLink(window.__fileLink(fid(n)), disp(n.n));
}, true);
(function openShared() {   // a shared link (?nf=<Drive file id>) opens the file in the viewer over the Home page; it keeps working after the file is moved in Drive
  var m = /[?&]nf=([\w-]{10,})/.exec(window.__url0 || location.search) || /^#nf=([\w-]{10,})/.exec(location.hash); if (!m) return; var tries = 0, done = false;
  function off() { if (window.__splashOff) window.__splashOff(); }
  function show1(p, name) { done = true; window.show(["s1"]); (function go(t) { if (!window.__nvOpen && t < 40) { setTimeout(function () { go(t + 1); }, 100); return; } var a = document.createElement("a"); a.className = "nfv"; a.href = "#"; a.style.display = "none"; a.setAttribute("data-p", p); a.setAttribute("data-n", name); document.body.appendChild(a); a.click(); a.remove(); off(); })(0); window.__urlOn = true; }
  // the share list already knows the file's name, so a file can open before the folders have loaded
  if (window.__shareReady) window.__shareReady.then(function (l) { var nm = String((l && l[m[1]]) || "").replace(/^\S+ /, ""); if (!done && viewable(nm)) show1("D/" + m[1] + "." + ext({ n: nm }), disp(nm)); });
  (function wait() {
    if (done) return;
    if (!T) { if (tries++ < 80) setTimeout(wait, 250); return; }
    var n = null; T.nodes.forEach(function (x) { if (!n && !x.sc && fid(x) === m[1]) n = x; }); if (!n) T.nodes.forEach(function (x) { if (!n && fid(x) === m[1]) n = x; });
    if (!n) { off(); note("That file is not on this website any more.", 1); return; }
    var p = pOf(n);
    if (!n.f && viewable(p)) { show1(p, disp(n.n)); return; }
    L.goTo(n.i); off();
    window.__urlOn = true;
  })();
})();
L.pick = function (cb) {   // a small tree of Notes: tap a folder or a file, then Choose -> cb({id, n, f})
  if (!T) { note("Notes are still loading, try again in a moment.", 1); return; }
  var open = {}, sel = "", o = document.createElement("div"); o.className = "lbov"; o.id = "lbPk2";
  function rows(id, d, out) {
    (KIDS[id] || []).forEach(function (k) {
      var isF = !!k.f, hasKids = isF && (KIDS[k.i] || []).length;
      out.push('<div class="lbpr" style="padding-left:' + (4 + d * 16) + 'px">' + (hasKids ? '<button type="button" class="lbpt" data-t="' + esc(k.i) + '">' + (open[k.i] ? "▾" : "▸") + "</button>" : '<span class="lbpt"></span>') + '<button type="button" class="lbpn' + (sel === k.i ? " on" : "") + '" data-f="' + esc(k.i) + '">' + (isF ? (k.sc ? "🔗 " : "📁 ") : "📄 ") + esc(isF ? k.n : disp(k.n)) + "</button></div>");
      if (isF && open[k.i]) rows(k.i, d + 1, out);
    });
  }
  function draw() {
    var out = [], old = o.querySelector(".lbpick"), top = old ? old.scrollTop : 0; rows(root, 0, out);
    o.innerHTML = '<div class="lbsheet lbwide"><b>Choose a folder or file</b><div class="lbpick">' + (out.join("") || '<p class="lbnone">Nothing in Notes yet.</p>') + '</div><div class="lbrow"><button type="button" data-k="x">Cancel</button><button type="button" class="p" data-k="ok">Choose</button></div></div>';
    o.querySelector(".lbpick").scrollTop = top;
  }
  o.addEventListener("click", function (e) {
    var t = e.target.closest("[data-t]"), f = e.target.closest("[data-f]"), k = e.target.closest("[data-k]");
    if (t) { var i = t.getAttribute("data-t"); open[i] = !open[i]; draw(); return; }
    if (f) { sel = f.getAttribute("data-f"); draw(); return; }
    if (e.target === o || (k && k.getAttribute("data-k") === "x")) { o.remove(); return; }
    if (k && k.getAttribute("data-k") === "ok") { if (!sel || !IDX[sel]) { note("Tap a folder or a file first.", 1); return; } var n = IDX[sel]; o.remove(); cb({ id: sel, n: n.f ? n.n : disp(n.n), f: !!n.f }); }
  });
  draw(); document.body.appendChild(o);
};
function showAs(id) {
  var cur = lib(id).as || "", opts = [["group", "A group you switch to (e.g. a semester)"], ["subject", "A subject button (left side)"], ["folder", "A folder you open"], ["hide", "Hidden from students"]];
  sheet("Show “" + name(id) + "” as", opts.map(function (o) { return [(cur === o[0] ? "✓ " : "") + o[1], function () { setLib([{ id: id, set: { as: o[0] } }]).then(function () { paint(); }).catch(fail); }]; }).concat([[(cur ? "" : "✓ ") + "Automatic (by where it is)", function () { setLib([{ id: id, set: { as: null } }]).then(function () { paint(); }).catch(fail); }]]));
}
function kidsAs(id) {
  var cur = lib(id).ka || "", opts = [["group", "Groups (a switcher, e.g. semesters: each shows its own subjects)"], ["subject", "Subject buttons (left side)"], ["folder", "Folders"]];
  sheet("Folders inside “" + name(id) + "” show as", opts.map(function (o) { return [(cur === o[0] ? "✓ " : "") + o[1], function () { setLib([{ id: id, set: { ka: o[0] } }]).then(function () { paint(); }).catch(fail); }]; }).concat([[(cur ? "" : "✓ ") + "Automatic", function () { setLib([{ id: id, set: { ka: null } }]).then(function () { paint(); }).catch(fail); }]]));
}
var CVM = { accentd: "color-mix(in srgb,var(--accent) 55%,var(--text))", accentl: "color-mix(in srgb,var(--accent) 28%,transparent)", accentm: "color-mix(in srgb,var(--accent) 50%,transparent)", okd: "color-mix(in srgb,var(--ok) 65%,var(--text))", okl: "color-mix(in srgb,var(--ok) 28%,transparent)", badd: "color-mix(in srgb,var(--bad) 65%,var(--text))", badl: "color-mix(in srgb,var(--bad) 28%,transparent)", mutedl: "color-mix(in srgb,var(--muted) 28%,transparent)" };
function cv(c) { c = String(c || ""); if (c.charAt(0) !== "@") return c; var k = c.slice(1); return CVM[k] || "var(--" + k + ")"; }   // @accent etc. follow the theme
function cvT(c) { c = String(c || ""); return c.charAt(0) === "@" ? cv(c) : "color-mix(in srgb," + c + " 78%,var(--text))"; }   // text colour: fixed colours are blended a little with the theme text so they stay readable
function cvH(c) { c = String(c || ""); return c.charAt(0) === "@" ? cv(c) : "color-mix(in srgb," + c + " 42%,transparent)"; }   // highlight: see-through, so the letters stay readable
function lookDlg(ids) {
  ids = Array.isArray(ids) ? ids : [ids]; var id = ids[0], many = ids.length > 1, who = many ? ids.length + " selected items" : name(id);   // icon, colour and an effect for a folder, with a live preview (effects are plain CSS, no animation, so no lag)
  var ICONS = "📁 📂 📚 📖 📝 🗒️ 📋 📌 ⭐ 🔥 ✅ ⚠️ 🎯 💡 🧠 🎓 🧮 ➗ 🔢 📐 📏 📊 📈 🔬 🧪 🧬 ⚡ 🔌 🔋 💻 🖥️ ⌨️ 📡 ⚙️ 🛠️ 🔧 ⚖️ 🏛️ 📜 🌍 🧩 🎨 📅 🗂️ 🧾 ✏️ 🚀 🏆 ❤️ 🔒".split(" "),
    COLS = [["#e53935", "Red"], ["#fb8c00", "Orange"], ["#fdd835", "Yellow"], ["#43a047", "Green"], ["#00acc1", "Teal"], ["#1e88e5", "Blue"], ["#8e24aa", "Purple"], ["#d81b60", "Pink"], ["#6d4c41", "Brown"], ["#546e7a", "Grey"], ["@accent", "Theme: accent"], ["@text", "Theme: text"], ["@ok", "Theme: green"], ["@bad", "Theme: red"], ["@muted", "Theme: muted"]],
    EFS = [["", "Normal"], ["soft", "Soft fill"], ["solid", "Solid"], ["grad", "Gradient"], ["out", "Outline"], ["dash", "Dashed"], ["dbl", "Double line"], ["glow", "Glow"], ["lift", "3D lift"], ["tab", "Side tab"], ["sq", "Square"], ["pill", "Pill"], ["plain", "Underline"]],
    ic = lib(id).ic || "", co = lib(id).co || "", ef = lib(id).ef || "", o = document.createElement("div"); o.className = "lbov"; o.id = "lbLook";
  function chip(cls, text, extra) { return '<span class="lbsub ' + cls + '" style="' + (co ? "--c:" + cv(co) + ";" : "") + 'display:inline-flex;align-items:center;gap:8px;pointer-events:none;' + (extra || "") + '">' + text + "</span>"; }
  function draw() {
    o.innerHTML = '<div class="lbsheet lbwide" style="width:min(820px,96vw);max-width:none;max-height:92vh;overflow:auto"><b style="font-size:18px">Icon, colour & effect · ' + esc(who) + '</b><div style="padding:14px;margin:8px 0;border-radius:14px;background:color-mix(in srgb,var(--text,#000) 5%,transparent)">' + chip(ef ? "lbe-" + ef : "", '<span style="font-size:26px">' + (ic ? esc(ic) : "📁") + "</span><b>" + esc(who) + "</b>", "font-size:18px;padding:10px 16px") + ' <small>preview</small></div>' +
      '<div class="lbhd">Icon (tap one, or type your own)</div><div style="display:flex;flex-wrap:wrap;gap:6px">' + ICONS.map(function (e) { return '<button type="button" data-ic="' + e + '" style="width:46px;height:46px;font-size:22px;padding:0;margin:0;' + (e === ic ? "outline:3px solid var(--accent)" : "") + '">' + e + "</button>"; }).join("") + '<button type="button" data-ic="" style="height:46px;margin:0">Normal</button><input id="lbIcIn" maxlength="4" placeholder="or paste an emoji" style="width:150px;height:46px;box-sizing:border-box" value="' + esc(ic) + '"></div>' +
      '<div class="lbhd">Colour</div><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">' + COLS.map(function (c) { return '<button type="button" data-co="' + c[0] + '" style="margin:0;padding:10px 14px;border-left:14px solid ' + cv(c[0]) + ';' + (c[0] === co ? "outline:3px solid var(--accent)" : "") + '">' + c[1] + "</button>"; }).join("") + '<label style="display:flex;align-items:center;gap:6px;margin:0"><input type="color" id="lbCo" value="' + (/^#[0-9a-f]{6}$/i.test(co) ? co : "#1e88e5") + '" style="width:56px;height:46px;padding:0;border:0;background:none;cursor:pointer"> any colour</label><button type="button" data-co="" style="margin:0;padding:10px 14px">No colour</button></div>' +
      '<div class="lbhd">Effect (try them, the preview above changes)</div><div style="display:flex;flex-wrap:wrap;gap:10px">' + EFS.map(function (e) { return '<button type="button" data-ef="' + e[0] + '" style="margin:0;background:none;border:0;padding:2px;' + (e[0] === ef ? "outline:3px solid var(--accent);border-radius:12px" : "") + '">' + chip(e[0] ? "lbe-" + e[0] : "", esc(e[1]), "padding:8px 14px") + "</button>"; }).join("") + "</div>" +
      '<div class="lbrow" style="margin-top:14px"><button type="button" class="p" data-k="ok" style="padding:12px 24px">Save</button><button type="button" data-k="x" style="padding:12px 24px">Cancel</button></div></div>';
  }
  draw(); document.body.appendChild(o);
  o.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (e.target === o) { o.remove(); return; } if (!b) return;
    if (b.hasAttribute("data-ic")) { ic = b.getAttribute("data-ic"); draw(); }
    else if (b.hasAttribute("data-co")) { co = b.getAttribute("data-co"); if (co && !ef) ef = "soft"; draw(); }
    else if (b.hasAttribute("data-ef")) { ef = b.getAttribute("data-ef"); draw(); }
    else if (b.getAttribute("data-k") === "x") o.remove();
    else if (b.getAttribute("data-k") === "ok") { var t = o.querySelector("#lbIcIn").value.trim(); if (t) ic = t; setLib(ids.map(function (i) { return { id: i, set: { ic: Array.from(ic).slice(0, 2).join("") || null, co: co || null, ef: ef || null } }; })).then(function () { o.remove(); paint(); }).catch(fail); }
  });
  o.addEventListener("input", function (e) { if (e.target.id !== "lbCo") return; co = e.target.value; var pc = o.querySelector(".lbsub"); if (!ef) { ef = "soft"; pc.classList.add("lbe-soft"); } [].forEach.call(o.querySelectorAll(".lbsub"), function (c) { c.style.setProperty("--c", co); }); });
  o.addEventListener("input", function (e) { if (e.target.id === "lbIcIn") ic = e.target.value.trim(); });
}
function iconAsk(id) { var v = prompt("An emoji for this (leave empty for the normal one)", lib(id).ic || ""); if (v == null) return; setLib([{ id: id, set: { ic: v.trim().slice(0, 4) || null } }]).then(function () { paint(); }).catch(fail); }
function colourAsk(id) {
  var cs = ["#e53935", "#fb8c00", "#fdd835", "#43a047", "#1e88e5", "#8e24aa", "#d81b60", "#546e7a"];
  sheet("Colour of “" + name(id) + "”", cs.map(function (c) { return ["● " + c, function () { setLib([{ id: id, set: { co: c } }]).then(function () { paint(); }).catch(fail); }]; }).concat([["No colour", function () { setLib([{ id: id, set: { co: null } }]).then(function () { paint(); }).catch(fail); }]]));
}
function reorder(x) {
  var list = (KIDS[x] || []).slice(), o = document.createElement("div"); o.className = "lbov"; o.id = "lbOrd";
  function draw() { o.innerHTML = '<div class="lbsheet lbwide"><b>Order of the items in “' + esc(x === root ? "Notes" : name(x)) + '”</b><div class="lbpick">' + list.map(function (n, i) { return '<div class="lbor"><span>' + (n.f ? "📁 " : "") + esc(n.n) + '</span><button type="button" data-u="' + i + '">▲</button><button type="button" data-d="' + i + '">▼</button></div>'; }).join("") + '</div><div class="lbrow"><button type="button" class="p" data-k="ok">Save order</button><button type="button" data-k="x">Cancel</button></div></div>'; }
  draw();
  o.addEventListener("click", function (e) {
    var u = e.target.closest("[data-u]"), d = e.target.closest("[data-d]"), k = e.target.closest("[data-k]");
    if (u) { var i = +u.getAttribute("data-u"); if (i > 0) { list.splice(i - 1, 0, list.splice(i, 1)[0]); draw(); } return; }
    if (d) { var j = +d.getAttribute("data-d"); if (j < list.length - 1) { list.splice(j + 1, 0, list.splice(j, 1)[0]); draw(); } return; }
    if (e.target === o || (k && k.getAttribute("data-k") === "x")) { o.remove(); return; }
    if (k && k.getAttribute("data-k") === "ok") { o.remove(); setData(T, LIB); setLib(list.map(function (n, i) { return { id: n.i, set: { o: (i + 1) * 10 } }; })).then(function () { setData(T, LIB); paint(); note("Order saved ✓"); }).catch(fail); }
  });
  document.body.appendChild(o);
}
function itemMenu(id) {
  var n = IDX[id]; if (!n) return; var p = n.f ? "" : pOf(n), it = [], adm = admin();
  if (n.f) { it.push(["Open", function () { go(id); }]); it.push(["Open in Drive", function () { window.open(driveUrl(n), "_blank"); }]); }
  else {
    var f = C.fileOf ? C.fileOf(p) : null, star = !!(window.__mine && window.__mine.has && window.__mine.has(p));
    it.push(["Open", function () { var a = document.querySelector('#lib a.nf[data-p="' + p.replace(/"/g, '\\"') + '"]'); if (a) a.click(); }]);
    it.push(["Open in Drive", function () { window.open(driveUrl(n), "_blank"); }]);
    it.push(["Download", function () { window.open("https://drive.google.com/uc?export=download&id=" + encodeURIComponent(fid(n)), "_blank"); }]);
    it.push(["Copy link", function () { var u = driveUrl(n); (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { note("Link copied ✓"); }, function () { prompt("Copy this link", u); }); }]);
    it.push([star ? "★ Remove from Saved" : "☆ Save to Saved", function () { if (window.__mine) window.__mine.toggle(p); }]);
    if (adm) it.push([f && f.pinned ? "Unpin from Home" : "📌 Pin on Home", function () { C.metaSet(p, { pin: f && f.pinned ? "" : 1 }); }]);
  }
  if (adm) {
    it.push(["Rename…", function () { rename(id); }]);
    it.push(["Move to…", function () { moveDlg([id]); }]);
    it.push(["Add a shortcut to…", function () { shortDlg([id]); }]);
    if (n.f) it.push(["Icon & colour…", function () { lookDlg(id); }]);
    it.push([lib(id).as === "hide" ? "Show to students" : "Hide from students", function () { setLib([{ id: id, set: { as: lib(id).as === "hide" ? null : "hide" } }]).then(function () { feed(); paint(); }).catch(fail); }]);
    it.push(["Delete…", function () { del([id]); }, "lbred"]);
  }
  sheet(disp(n.n), it);
}
function folderMenu(x) {
  var isRoot = x === root, n = IDX[x], it = [];
  it.push(["＋ Upload files here", function () { pickFiles(x); }]);
  it.push(["＋ New folder here", function () { mkdir(x); }]);
  it.push(["↕ Order of the items here", function () { reorder(x); }]);
  it.push(["Folders inside show as…", function () { kidsAs(x); }]);
  if (!isRoot) it.push(["📤 Share link of this folder", function () { window.__shareLink(window.__fileLink(fid(IDX[x] || { i: x })), name(x)); }]);
  if (!isRoot) { it.push(["Show this folder as…", function () { showAs(x); }]); it.push(["Rename…", function () { rename(x); }]); it.push(["Move to…", function () { moveDlg([x]); }]); it.push(["🎨 Icon & colour…", function () { lookDlg(x); }]); }
  if (!isRoot) it.push(["Tabs & text…", function () { txMenu(cur()); }]);
  it.push(["Open in Drive", function () { window.open("https://drive.google.com/drive/folders/" + (isRoot ? x : (n.sc ? n.r : real(x))), "_blank"); }]);
  it.push(["Clean up unused settings", function () { note("Cleaning…"); post({ action: "libclean", pin: pin() }).then(function (r) { if (!r || !r.ok) throw new Error((r && r.error) || "Could not clean."); return load(true); }).then(function () { paint(); note("Cleaned ✓"); }).catch(fail); }]);
  if (!isRoot) it.push(["Delete this folder…", function () { del([x]); }, "lbred"]);
  sheet(isRoot ? "Notes (main folder)" : name(x), it);
}

// ---------- upload: straight from the browser to Drive, in chunks, any size ----------
function pickFiles(parent) { var i = document.createElement("input"); i.type = "file"; i.multiple = true; i.onchange = function () { if (i.files.length) uploadFiles([].slice.call(i.files), parent); }; i.click(); }
function putFile(url, f, prog) {
  var CH = 8 * 1048576;
  return new Promise(function (res, rej) {
    var pos = 0, tries = 0;
    function send() {
      var end = Math.min(pos + CH, f.size), x = new XMLHttpRequest();
      x.open("PUT", url); if (f.size > 0) x.setRequestHeader("Content-Range", "bytes " + pos + "-" + (end - 1) + "/" + f.size);
      x.upload.onprogress = function (e) { prog(Math.min(f.size, pos + e.loaded)); };
      x.onload = function () {
        if (x.status === 200 || x.status === 201) { prog(f.size); res(); }
        else if (x.status === 308 && end < f.size) { var m = /bytes=0-(\d+)/.exec(x.getResponseHeader("Range") || ""); pos = m ? +m[1] + 1 : end; tries = 0; prog(pos); send(); }
        else if (x.status >= 500 && tries++ < 3) setTimeout(send, 1500 * tries);
        else rej(new Error("Drive answered " + x.status));
      };
      x.onerror = function () { if (tries++ < 2) setTimeout(send, 1500); else rej(new Error("the browser was not allowed to send the file to Drive (or the connection dropped)")); };
      x.send(f.size > 0 ? f.slice(pos, end) : null);
    }
    send();
  });
}
function upPanel() {
  var p = $("lbUp"); if (!p) { p = document.createElement("div"); p.id = "lbUp"; p.innerHTML = '<div class="lbuph"><b>Uploading</b><button type="button" aria-label="Close">✕</button></div><div class="lbupl"></div>'; p.querySelector("button").onclick = function () { p.remove(); }; document.body.appendChild(p); }
  return p;
}
function uploadFiles(files, parent) {
  var pn = IDX[parent], folderId = pn ? (pn.sc ? pn.r : real(parent)) : parent, panel = upPanel(), list = panel.querySelector(".lbupl"), ok = 0, chain = Promise.resolve();
  files.forEach(function (f) {
    var r = document.createElement("div"); r.className = "lbur"; r.innerHTML = "<span>" + esc(f.name) + " <small>" + mb(f.size) + '</small></span><div class="lbbar"><i></i></div><em>waiting…</em>'; list.appendChild(r);
    var bar = r.querySelector("i"), st = r.querySelector("em");
    chain = chain.then(function () {
      st.textContent = "starting…";
      return fm("upload_start", { parent: parent, name: f.name, mime: f.type || "application/octet-stream", size: f.size, origin: location.origin }).then(function (u) { st.textContent = "uploading…"; return putFile(u.url, f, function (b) { bar.style.width = (f.size ? Math.round(b / f.size * 100) : 100) + "%"; st.textContent = f.size ? Math.round(b / f.size * 100) + "%" : "…"; }); });
    }).then(function () { ok++; bar.style.width = "100%"; st.textContent = "done ✓"; r.className += " ok"; }, function (e) {
      r.className += " bad"; st.innerHTML = "could not upload (" + esc((e && e.message) || e) + "). Put this file in <b>" + esc(pathText(parent) || "Notes") + '</b> by hand: <a target="_blank" rel="noopener" href="https://drive.google.com/drive/folders/' + esc(folderId) + '">Open that folder in Drive</a>';
    });
  });
  chain.then(function () { if (ok) changed().then(function () { note(ok + " file" + (ok === 1 ? "" : "s") + " uploaded ✓"); }).catch(fail); });
}

// ---------- look ----------
function css() {
  if ($("lbCss")) return; var s = document.createElement("style"); s.id = "lbCss";
  s.textContent =
    ".lbtw{overflow-x:auto;margin:6px 0}.lbtb{border-collapse:collapse;min-width:60%}.nfs.lbshare{right:46px;font-size:19px}.nflist.cmp .nfs.lbshare{right:66px;font-size:16px}.nfw.org .nfs.lbshare{right:84px}.nflist.cmp .nfw.org .nfs.lbshare{right:100px}.nfw .nf{padding-right:84px}.nfw.org .nf{padding-right:126px}.lbcrumb .lbsh2{margin-left:auto!important;margin-right:6px}.lbcrumb .lbsh2+.lbrf{margin-left:0!important}.lbpal{flex:1 0 100%;padding:8px 10px;margin-top:6px;border:1px solid var(--line,#ccc);border-radius:12px;background:var(--panel)}.lbebar>div.lbpal{display:block}#lbEd .lbpal button.lbpc{width:88px;min-width:0;height:auto;display:inline-flex;flex-direction:column;align-items:center;gap:3px;border-radius:12px;margin:3px;padding:8px 4px}.lbpc span{font-size:19px;font-weight:700;padding:0 10px;border-radius:5px;line-height:1.4}.lbpc small{font-size:11px;opacity:.85}#lbEd .lbpal button.lbrm{color:#e53935;font-weight:700}.lbpage p,.lbtx p,.nsyl p{margin:0 0 .3em!important;line-height:1.45!important}.lbpage h4,.lbtx h4{margin:.5em 0 .2em!important}.lbpage ul,.lbpage ol,.lbtx ul,.lbtx ol{margin:.2em 0!important}.lbpage a,.lbtx a,.lbtb a{color:color-mix(in srgb,var(--accent) 55%,var(--text))}.lbtb .lbtir th{background:color-mix(in srgb,var(--accent) 32%,transparent);text-align:center;font-size:1.05em}#lbEd .lbpal button.lbpw{width:auto;height:auto;border-radius:999px;padding:6px 12px;background:var(--panel)}#lbPalC{width:56px;height:40px;padding:0;border:0;background:none;vertical-align:middle}.lbtw{overflow-x:auto}.lbtb{width:100%;min-width:0}.lbfr{margin:4px 0}.lbtb th,.lbtb td{border:1.5px solid var(--tb,color-mix(in srgb,currentColor 55%,transparent));padding:3px 6px;line-height:1.3;text-align:left;vertical-align:middle;min-width:0;overflow-wrap:break-word}.lbtb td a,.lbtb th a{overflow-wrap:anywhere;word-break:break-all}.lbtb td *,.lbtb th *{margin:0}.lbtb th{background:color-mix(in srgb,var(--accent) 22%,transparent)}.lbtb [contenteditable]:focus{outline:2px solid var(--accent2,#8a4dff);outline-offset:-2px}" +
    ".lbebar{position:sticky;top:0;z-index:5;display:flex;gap:6px;flex-wrap:wrap;padding:8px 0;background:var(--panel)}#lbEd button,.lbenew{padding:7px 12px;border:1px solid var(--line);border-radius:10px;background:var(--panel);color:inherit;font:inherit;font-size:13px;font-weight:600;cursor:pointer;margin:0}#lbEd button.p{background:var(--accent);border-color:var(--accent);color:var(--onaccent,#fff)}#lbEd button.lbred{color:#e53935;margin-left:auto}.lbenew{margin:0 0 8px;border-style:dashed}" +
    ".lbepl{display:block;margin:6px 0;font-size:14px;font-weight:600}.lbepl select{font:inherit;padding:6px;border-radius:8px;border:1px solid var(--line);background:var(--panel);color:inherit;max-width:100%}#lbEd{width:100%;text-align:left}.lbgrid{display:grid!important;grid-template-columns:repeat(8,26px);gap:3px;margin-top:6px}.lbgrid[hidden]{display:none!important}#lbEd .lbgrid button{min-width:0;width:26px;height:26px;padding:0;border-radius:4px;border:1.5px solid color-mix(in srgb,currentColor 45%,transparent)}#lbEd .lbgrid button.on{background:var(--accent)}.lbgrid small{grid-column:1/-1}.lbknife{cursor:crosshair;touch-action:none;user-select:none}.mbox.lbpk{width:min(620px,94vw);max-width:none;max-height:90vh;overflow:auto;text-align:left}.lbpk input[type=checkbox]{width:20px;height:20px;flex:0 0 auto;margin:0}.lbpkc button,.lbpkr button{background:none;border:0;color:inherit;font:inherit;cursor:pointer;padding:6px}.lbpks{width:100%;box-sizing:border-box;margin:6px 0}.lbpkl{height:34vh;overflow:auto;border:1px solid var(--line);border-radius:10px}.lbpkr{display:flex;gap:8px;align-items:center;padding:2px 10px}.lbpkr button{flex:1;text-align:left;overflow-wrap:anywhere}.lbpkx{display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin-top:8px}.lbpkx input{flex:1 1 160px;min-width:0;margin:0}.lbpkx select{font:inherit;font-size:13px;max-width:45%}.lbpkb{position:sticky;bottom:0;padding-top:8px;background:var(--panel)}.lbebar>div{display:flex;gap:4px;flex-wrap:wrap}.lbebar>div[hidden]{display:none}.lbebar>.lbett{margin-top:4px}#lbEd button{min-width:36px}.lbet{width:100%;box-sizing:border-box;padding:10px;margin:0 0 8px;border:0;border-bottom:2px solid var(--line);background:transparent;color:inherit;font:700 20px system-ui,sans-serif}.lbpage{min-height:45vh;padding:18px!important;margin:0 0 10px;border:1px solid var(--line);border-radius:6px;background:var(--panel);font-size:16px;line-height:1.6;outline:0;cursor:text;overflow-wrap:break-word;box-shadow:0 2px 10px rgba(0,0,0,.18)}.lbpage:focus{border-color:var(--accent2,#8a4dff)}" +
    "body.lbOn #sn .nhead,body.lbOn #sn #nSearch,body.lbOn #sn .nwrap,body.lbOn #sn .handnote{display:none!important}body.lbNotes #student>h1,body.lbNotes #student>.sub,body.lbNotes #student>.tabs{display:none}" +
    "#lib .lbdrop{outline:3px dashed var(--accent,#c9a0ff)!important;outline-offset:2px;background:color-mix(in srgb,var(--accent,#c9a0ff) 35%,var(--panel,#fff))!important}#lib .lbdrag{opacity:.45}#lbBar:has(.lbsel){height:76px}#lbRB{position:fixed;z-index:9995;pointer-events:none;border:1.5px solid var(--accent2,#8a4dff);background:color-mix(in srgb,var(--accent2,#8a4dff) 18%,transparent)}body.lbrb{user-select:none;-webkit-user-select:none}#lib .lbft{margin:14px 2px 0;padding-top:8px;border-top:1px dashed var(--line);font-size:13px;opacity:.85}#lib .lbft button{background:none;border:0;box-shadow:none;padding:0;margin:0 2px;font:inherit;font-weight:700;color:inherit;text-decoration:underline;cursor:pointer}#lib{margin-top:0}.lbrf{margin-left:auto!important;padding:3px 11px!important;font-size:16px}body.lbNotes #sn{padding-top:10px}.lbtop{display:flex;gap:8px;margin:0 0 6px}#lib .lbtop .lbb[data-a=up]{display:none}.lbb{padding:8px 12px;border:2px solid var(--line);border-radius:12px;background:var(--panel);color:inherit;font:inherit;font-weight:600;cursor:pointer;margin:0}.lbtop .lbb:last-child{margin-left:auto}" +
    ".lbcrumb{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 10px;font-size:14px}.lbc{border:2px solid color-mix(in srgb,var(--accent) 45%,var(--line));background:var(--panel);color:var(--text);font:700 14px system-ui,sans-serif;padding:6px 14px;border-radius:999px;cursor:pointer;margin:0;box-shadow:0 1px 3px rgba(0,0,0,.12);max-width:46vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lbc:hover{background:color-mix(in srgb,var(--accent) 18%,var(--panel))}.lbc:active{transform:scale(.96)}.lbc.now{background:var(--accent);border-color:var(--accent);color:var(--onacc,#fff);cursor:default}.lbsep{font-size:18px;font-weight:700;color:var(--accent);line-height:1}" +
    ".lbsrch{width:100%;box-sizing:border-box;margin:0 0 8px;padding:10px 14px;border:2px solid var(--line);border-radius:14px;background:var(--panel);color:inherit;font:inherit;font-size:15px;outline:0}.lbsrch:focus{border-color:var(--accent2,#8a4dff)}" +
    ".lbadm{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px;padding:6px;border:1px dashed var(--accent2,#8a4dff);border-radius:12px}.lbhint{font-size:12px;color:var(--muted)}.lbadm{align-items:center}.lbadm button{padding:6px 10px;border:1px solid var(--line);border-radius:999px;background:var(--panel);color:inherit;font:inherit;font-size:13px;font-weight:600;cursor:pointer;margin:0}" +
    ".lbsubs,.lbcards{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:0 0 12px}.lbw{position:relative}" +
    ".lbsub,.lbcard{width:100%;box-sizing:border-box;padding:12px 10px;border:2px solid color-mix(in srgb,var(--c,var(--accent)) 55%,var(--line));border-radius:14px;background:var(--panel);color:inherit;font:inherit;font-weight:600;text-align:left;cursor:pointer;margin:0;display:flex;align-items:center;gap:6px;flex-wrap:wrap}.lbsub i,.lbcard i{font-style:normal}.lbsub small,.lbcard small{opacity:.65;font-weight:400}.lbcard b{font-weight:600;flex:1 1 60%;word-break:break-word}.lbsub{padding-right:34px}.lbcard{padding-right:34px}" +
    ".lbsub:active,.lbcard:active{background:var(--line)}.dim{opacity:.5}.lbpk{outline:3px dashed var(--accent2,#8a4dff);outline-offset:-3px}.lbpk.lbon{outline-style:solid;background:color-mix(in srgb,var(--accent) 25%,var(--panel))!important}" +
    ".lbm{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:30px;height:34px;padding:0;margin:0;border:0;background:none;color:var(--muted);font-size:20px;line-height:1;cursor:pointer;box-shadow:none}.lbr .lbm{right:6px}.lbm{z-index:3}.nfw .lbm{border:1.5px solid var(--accent2,#8a4dff);border-radius:50%;background:var(--panel,#fff);color:var(--text,inherit)}" +
    ".lbtabs{display:flex;gap:2px;flex-wrap:wrap;border-bottom:1px solid var(--line);margin:0 0 10px}.lbtabs button{padding:8px 10px;border:0;border-bottom:3px solid transparent;border-radius:8px 8px 0 0;background:none;color:inherit;font:inherit;font-size:13px;font-weight:600;cursor:pointer;margin:0}.lbtabs button.on{border-bottom-color:var(--accent)}.lbtabs small{opacity:.6;font-weight:400}" +
    ".lbgrps{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 10px}.lbgw{flex:0 0 auto}.lbgrp{padding:8px 14px;border:2px solid color-mix(in srgb,var(--c,var(--accent)) 55%,var(--line));border-radius:999px;background:var(--panel);color:inherit;font:700 14px system-ui,sans-serif;cursor:pointer;margin:0;box-shadow:none}.lbgrp.on{background:color-mix(in srgb,var(--c,var(--accent)) 45%,var(--panel))}.lbpkrow{display:flex;justify-content:space-between;align-items:center;width:100%;text-align:left;padding:14px 12px!important;margin:0 0 4px!important;font-size:16px!important}.lbpkrow small{display:block;opacity:.65;font-size:12px}.lbpkcr{margin:4px 0;font-size:14px}.lbpkc2{background:none!important;border:0!important;box-shadow:none!important;padding:4px 2px!important;margin:0!important;color:inherit;font:inherit;text-decoration:underline;cursor:pointer}.lbsub,.lbcard,.lbgrp{border-color:var(--c,var(--line))!important;background:color-mix(in srgb,var(--c,var(--panel)) 22%,var(--panel))}.lbsub[style*=--c],.lbcard[style*=--c]{border-left-width:8px}.lbe-soft:not(.on){background:color-mix(in srgb,var(--c,var(--accent)) 35%,var(--panel))!important}.lbe-solid:not(.on){background:var(--c,var(--accent))!important;color:#fff!important;border-color:var(--c,var(--accent))!important}.lbe-grad:not(.on){background:linear-gradient(135deg,var(--c,var(--accent)),color-mix(in srgb,var(--c,var(--accent)) 35%,#fff))!important;color:#fff!important;border-color:transparent!important}.lbe-out:not(.on){background:transparent!important;border:3px solid var(--c,var(--accent))!important}.lbe-dash:not(.on){border-style:dashed!important;border-width:2.5px!important}.lbe-dbl:not(.on){border-style:double!important;border-width:6px!important}.lbe-glow:not(.on){box-shadow:0 0 12px var(--c,var(--accent))!important}.lbe-lift:not(.on){box-shadow:0 4px 0 var(--c,var(--accent))!important;transform:translateY(-2px)}.lbe-tab:not(.on){border-left:12px solid var(--c,var(--accent))!important;border-radius:6px!important}.lbe-sq:not(.on){border-radius:3px!important}.lbe-pill:not(.on){border-radius:999px!important}.lbe-plain:not(.on){background:transparent!important;border-color:transparent!important;text-decoration:underline;text-decoration-color:var(--c,var(--accent));text-decoration-thickness:3px}.lbgw .lbm{position:static;margin-left:2px}.lbsub,.lbcard{padding:6px 10px!important;font-size:14px!important;line-height:1.2!important;border-width:1.5px!important;border-radius:11px!important}.lbsub small,.lbcard small{font-size:12px}.lbcards{grid-template-columns:repeat(auto-fill,minmax(170px,1fr))!important;gap:6px!important}.lbcard{display:flex!important;align-items:center;gap:6px;text-align:left}.lbcard b{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lbcard small{margin-left:0;white-space:nowrap}.lbsubs{gap:6px!important}@media (min-width:761px) and (orientation:landscape){.lbcats{flex:0 0 clamp(200px,30%,320px)!important;gap:5px!important}.lbtogrow{margin:0 0 6px}}.lbw>.lbm{position:absolute!important;top:0!important;bottom:0!important;right:2px!important;height:auto!important;width:28px!important;min-height:0!important;margin:0!important;padding:0!important;transform:none!important;display:flex!important;align-items:center;justify-content:center;z-index:2;line-height:1}.lbw:has(>.lbm)>.lbsub,.lbw:has(>.lbm)>.lbcard{padding-right:30px!important}.lbtwo:not(.lbone) .lbcats{box-sizing:border-box;padding:8px;border:2px solid color-mix(in srgb,var(--accent) 40%,var(--line));border-radius:16px;background:color-mix(in srgb,var(--accent) 7%,var(--panel))}.lbtwo:not(.lbone)>#lbBody{padding-left:6px}@media (min-width:761px) and (orientation:landscape){.lbtwo:not(.lbone){gap:14px}}@media (max-width:760px),(orientation:portrait){.lbtwo:not(.lbone) .lbcats{padding:6px}.lbtwo:not(.lbone){gap:8px}}.lbtwo.lbcol .lbcats{padding-left:0!important;padding-right:0!important;border-width:0!important}#lbSheet .lbcancel{position:static!important;float:none!important;inset:auto!important;width:auto!important}@media (min-width:761px) and (orientation:landscape){#lbSheet{align-items:center}#lbSheet .lbsheet{border-radius:18px}}.lbcard,.lbsub{flex-wrap:nowrap!important}.lbcards,.lbsubs{align-items:start}#lbSheet .lbsheet{display:grid;grid-template-columns:1fr 1fr;gap:5px;width:min(640px,100%);max-height:94vh;padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px))}#lbSheet .lbsheet>b,#lbSheet .lbhd,#lbSheet .lbcancel{grid-column:1/-1}#lbSheet .lbsheet>b{padding:0 4px 2px}#lbSheet .lbsheet button{padding:8px 10px!important;min-height:0!important;height:auto!important;font-size:14px!important;line-height:1.25!important;border-radius:10px;margin:0!important}#lbSheet .lbhd{padding:6px 4px 0}@media (max-width:340px){#lbSheet .lbsheet{grid-template-columns:1fr}}.lbhd{padding:10px 6px 2px;font:700 11px system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;opacity:.6}.lbtogrow{margin:0 0 8px}.lbtog{padding:6px 12px;border:2px solid var(--line);border-radius:999px;background:var(--panel);color:inherit;font:700 13px system-ui,sans-serif;cursor:pointer;margin:0;box-shadow:none}.lbcats{min-width:0;transition:flex-basis .3s ease,max-height .3s ease,opacity .25s ease,margin .3s ease;max-height:2000px;overflow:hidden}.lbtwo.lbcol .lbcats{flex-basis:0%!important;margin-right:-10px;opacity:0;pointer-events:none}@media (max-width:760px),(orientation:portrait){.lbtwo.lbcol .lbcats{max-height:0;margin:0;flex-basis:auto!important}}.lbnone{opacity:.7;margin:14px 4px}.lbtwo{display:flex;gap:10px;align-items:flex-start}.lbcats{flex:0 0 34%;display:flex;flex-direction:column;gap:8px}#lbBody{flex:1;min-width:0}.lbone .lbcats{display:none}.lbsub.on{background:var(--accent);border-color:var(--accent);color:var(--onacc,#fff)}.lbtt{flex:1;text-align:center}@media (max-width:760px),(orientation:portrait){.lbtwo{flex-direction:column}.lbcats{flex:none;width:100%;flex-direction:row;flex-wrap:wrap;gap:6px}.lbcats .lbw{flex:0 0 auto}.lbcats .lbsub{padding:7px 12px;border-radius:999px;font-size:13px}}#lib .nflist{display:block}#lib .nflist.cmp{display:grid}#lib .nflist .nfw{margin-bottom:8px}#lib .nflist.cmp .nfw{margin:0}#lib .nflist:not(.cmp) .nfb{display:grid}#lib .lbA .lbm{right:4px;top:5px;transform:none;height:28px;width:28px;font-size:18px}#lib .nflist:not(.cmp) .lbA .lbm{top:50%;transform:translateY(-50%);right:6px}#lib .nflist.cmp .lbA .nft{right:34px}#lib .nflist.cmp .lbA .nfs{right:62px}#lib .nflist.cmp .lbA .nf{padding-right:96px}#lib .nflist:not(.cmp) .lbA .nfs{right:44px}#lib .nflist:not(.cmp) .lbA .nf{padding-right:84px}" +
    ".lbsel{position:fixed;left:50%;transform:translateX(-50%);width:max-content;max-width:calc(100vw - 24px);bottom:12px;z-index:30;display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:10px;padding:8px;border:2px solid var(--accent2,#8a4dff);border-radius:14px;background:var(--panel);box-shadow:0 4px 18px rgba(0,0,0,.3)}.lbsel b{flex:1 0 100%}.lbsel button{padding:8px 12px;border:1px solid var(--line);border-radius:10px;background:var(--panel);color:inherit;font:inherit;font-weight:600;cursor:pointer;margin:0}" +
    ".lbov{position:fixed;inset:0;z-index:10020;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center}.lbsheet{width:min(460px,100%);max-height:86vh;overflow:auto;box-sizing:border-box;background:var(--panel,#fff);color:var(--text,#222);border-radius:18px 18px 0 0;padding:12px;display:flex;flex-direction:column;gap:6px;padding-bottom:calc(12px + env(safe-area-inset-bottom,0px))}.lbsheet>b{padding:2px 6px 6px;word-break:break-word}" +
    ".lbsheet button{padding:12px;border:1px solid var(--line);border-radius:12px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;margin:0;box-shadow:none;transform:none}.lbsheet button:active{background:var(--line)}.lbsheet .lbred{color:#e53935;font-weight:700}.lbsheet .lbcancel{text-align:center;font-weight:600}.lbwide{width:min(560px,100%)}" +
    ".lbpick{display:flex;flex-direction:column;gap:4px;max-height:48vh;overflow:auto}.lbpick button.on{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 22%,transparent);font-weight:700}.lbrow{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}.lbrow .p{background:var(--accent);color:var(--onacc,#fff);border-color:transparent;font-weight:700}.lbor{display:flex;gap:6px;align-items:center}.lbor span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lbor button{width:44px;text-align:center;padding:8px}" +
    "#lbNote{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:10030;max-width:88vw;padding:9px 16px;border-radius:999px;background:#2b2540;color:#fff;font:600 14px system-ui,sans-serif;opacity:0;pointer-events:none;transition:opacity .2s}#lbNote.show{opacity:1}#lbNote.bad{background:#b3261e;border-radius:14px}" +
    "#lbUp{position:fixed;left:8px;right:8px;bottom:8px;z-index:10025;max-width:520px;margin:0 auto;background:var(--panel,#fff);color:var(--text,#222);border:2px solid var(--accent2,#8a4dff);border-radius:14px;box-shadow:0 8px 26px rgba(0,0,0,.35);padding:8px 10px;max-height:46vh;overflow:auto}.lbuph{display:flex;justify-content:space-between;align-items:center}.lbuph button{border:0;background:none;color:inherit;font-size:18px;cursor:pointer;margin:0}.lbur{padding:6px 0;border-top:1px solid var(--line);font-size:13px}.lbur span{display:block;word-break:break-word}.lbbar{height:6px;border-radius:99px;background:var(--line);margin:4px 0}.lbbar i{display:block;height:100%;width:0;border-radius:99px;background:var(--accent)}.lbur em{font-style:normal;opacity:.8}.lbur.ok em{color:#2e7d32}.lbur.bad em{color:#b3261e;opacity:1}.lbur a{color:var(--accent2,#8a4dff)}";
  // folder cards: no "..." any more. Each card is as wide as its name needs; a very long name wraps onto a second line (the card grows taller)
  s.textContent += ".lbcards{display:flex!important;flex-wrap:wrap;align-items:flex-start}.lbcards>.lbw{flex:0 1 auto;max-width:100%}.lbcard{width:auto!important;max-width:100%}.lbcard b{flex:0 1 auto!important;overflow:visible!important;text-overflow:clip!important;white-space:normal!important;word-break:break-word;overflow-wrap:anywhere}.lbtx{position:relative}.lbtx>b{display:block;font-size:17px;margin:0 0 8px}.lbtx h4{margin:14px 0 4px}.lbtx p{margin:6px 0}.lbtx ul{margin:6px 0 6px 20px;padding:0}.lbtxe{float:right;margin:0 0 6px 8px;padding:4px 10px;border:1px solid var(--line);border-radius:999px;background:var(--panel);color:inherit;font:inherit;font-size:12px;cursor:pointer}#lbTx input,#lbTx textarea{width:100%;box-sizing:border-box;padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--panel);color:inherit;font:inherit}#lbTx textarea{min-height:40vh;resize:vertical}";
  s.textContent += "#lbPk2 .lbpr{display:flex;align-items:center;gap:4px}#lbPk2 .lbpt{flex:0 0 30px;text-align:center;padding:6px 0!important;border:0!important;background:none!important;color:inherit}#lbPk2 .lbpn{flex:1;min-width:0;text-align:left;padding:8px 10px!important;word-break:break-word}#lbPk2 .lbpn.on{border-color:var(--accent)!important;background:color-mix(in srgb,var(--accent) 25%,var(--panel))!important}";

  // ---- small breadcrumb on EVERY screen size (Notes > folder > folder): thin outline instead of a thick border, so it takes almost no space ----
  s.textContent += "#lib .lbcrumb{gap:2px;row-gap:3px;margin:0 0 6px;font-size:12px}" +
    "#lib .lbc{border:0!important;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--accent) 40%,var(--line))!important;background:transparent!important;padding:2px 10px!important;font-size:12px!important;font-weight:600!important;line-height:1.35!important;max-width:40vw}" +
    "#lib .lbc.now{box-shadow:none!important;background:var(--accent)!important}#lib .lbsep{font-size:12px;font-weight:600;margin:0 1px}#lib .lbrf{padding:2px 9px!important;font-size:13px!important;line-height:1.35!important;border-width:1px!important;border-radius:999px!important;box-shadow:none!important}";
  // ---- phone / portrait layout (a drawer, like the sketch): the folder list sits to the LEFT of the screen and only its right edge peeks in; swipe right to pull it out and read the full names, swipe back (or tap a button) to tuck it away. "Hide list" hides it completely. ----
  s.textContent += "@media (max-width:760px),(orientation:portrait){" +
    "#lib .lbcrumb{gap:0;row-gap:3px;margin:0 0 6px;font-size:12px}" +
    "#lib .lbc{border:0!important;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--accent) 40%,var(--line))!important;background:transparent!important;padding:2px 9px!important;font-size:12px!important;font-weight:600!important;line-height:1.35!important;max-width:34vw}" +
    "#lib .lbc.now{box-shadow:none!important;background:var(--accent)!important}#lib .lbsep{font-size:12px;margin:0 1px}#lib .lbrf{padding:2px 9px!important;font-size:13px!important;line-height:1.35!important}" +
    "#lib .lbtog{padding:3px 10px;font-size:12px;border-width:1px}#lib .lbtogrow{margin:0 0 6px}" +
    "#lib .lbtwo:not(.lbone){--pk:84px;display:flex!important;flex-direction:row!important;align-items:flex-start!important;gap:8px!important;overflow-x:auto!important;overflow-y:hidden!important;scroll-snap-type:x mandatory;overscroll-behavior-x:contain;scrollbar-width:none}" +
    "#lib .lbtwo:not(.lbone)::-webkit-scrollbar{display:none}" +
    "#lib .lbtwo:not(.lbone) #lbBody{flex:0 0 calc(100% - var(--pk))!important;min-width:0;scroll-snap-align:end}" +
    "#lib .lbtwo:not(.lbone) .lbcats{display:grid!important;grid-template-columns:minmax(0,max-content);align-content:start;gap:6px!important;flex:0 0 auto!important;width:max-content!important;max-width:calc(100% - 24px)!important;box-sizing:border-box;padding:8px!important;overflow:visible!important;max-height:none!important;border-radius:16px;scroll-snap-align:start;" +
      "background:color-mix(in srgb,var(--accent) 16%,var(--panel))!important;border:2px solid color-mix(in srgb,var(--accent) 50%,var(--line))!important}" +
    "#lib .lbcats::after{content:'swipe →';justify-self:end;font:700 10px system-ui,sans-serif;opacity:.6;padding:2px 4px 0 0;order:99}" +
    "#lib .lbcats .lbw{flex:none!important;width:auto!important;min-width:100%!important}" +
    "#lib .lbcats .lbsub{display:flex!important;align-items:center;gap:8px!important;width:100%!important;max-width:none!important;min-width:0!important;box-sizing:border-box;padding:8px 8px 8px 10px!important;font-size:13px!important;font-weight:600;border:0!important;border-radius:10px!important;white-space:nowrap;flex-wrap:nowrap!important;" +
      "background:color-mix(in srgb,var(--accent) 24%,var(--panel))!important;color:inherit!important}" +
    "#lib .lbcats .lbsub .lbn{order:0;flex:0 1 auto;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;direction:rtl;text-align:right}#lib .lbcats .lbsub .lbn bdi{direction:ltr}#lib .lbcats .lbsub i,#lib .lbcats .lbsub small{flex:none}" +
    "#lib .lbcats .lbsub i{order:-2;font-size:17px}#lib .lbcats .lbsub small{order:-1;margin-right:auto;opacity:.75;font-size:12px}#lib .lbcats .lbsub:not(:has(small)) i{margin-right:auto}" +
    "#lib .lbcats .lbsub.on{background:var(--accent)!important;color:var(--onacc,#fff)!important;font-weight:800;box-shadow:0 2px 6px rgba(0,0,0,.25)}" +
    "#lib .lbcats .lbw>.lbm{right:auto!important;left:2px!important}#lib .lbcats .lbw:has(>.lbm)>.lbsub{padding-left:32px!important}" +
    "#lib .lbtwo.lbcol{overflow:visible!important}#lib .lbtwo.lbcol .lbcats{display:none!important}#lib .lbtwo.lbcol #lbBody{flex-basis:100%!important}" +
    "#lib .lbcard{box-shadow:0 2px 6px rgba(0,0,0,.1)}#lib .lbcard i{font-size:18px}" +
    "#lib .lbcards::before{content:'📂 Folders in here';display:block;flex:0 0 100%;font:700 10px system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;opacity:.6;margin:0 0 -2px}" +
    "}";
  document.head.appendChild(s);
  try {   // the phone rules above only answer to the real screen size; copy them as "html.kn ..." so they also apply when the docked windows squeeze the page
    var sh = s.sheet, n0 = sh.cssRules.length, i, j, r, x;
    for (i = 0; i < n0; i++) {
      r = sh.cssRules[i]; if (r.type !== 4 || !/orientation:\s*portrait/.test(r.media.mediaText)) continue;
      for (j = 0; j < r.cssRules.length; j++) { x = r.cssRules[j]; if (x.type !== 1) continue; try { sh.insertRule(x.selectorText.split(",").map(function (p) { return "html.kn " + p.trim(); }).join(",") + "{" + x.style.cssText + "}", sh.cssRules.length); } catch (e2) {} }
    }
  } catch (e) {}
}

// ---------- start ----------
(function () {
  var root = document.documentElement, kn0 = root.classList.contains("kn");
  try { new MutationObserver(function () { var k = root.classList.contains("kn"); if (k === kn0) return; kn0 = k; if (visible()) setTimeout(lbPeek, 60); }).observe(root, { attributes: true, attributeFilter: ["class"] }); } catch (e) {}
  var t = null, x0 = 0, s0 = 0, moved = false;   // mouse: drag the folder list in / out (like a swipe)
  document.addEventListener("pointerdown", function (e) {
    if (e.pointerType !== "mouse" || e.button !== 0 || !lbPhone()) return;
    var c = e.target.closest && e.target.closest("#lib .lbcats"); if (!c) return; t = c.closest(".lbtwo"); if (!t || t.classList.contains("lbone")) { t = null; return; }
    x0 = e.clientX; s0 = t.scrollLeft; moved = false;
  });
  document.addEventListener("pointermove", function (e) {
    if (!t) return; var dx = e.clientX - x0; if (!moved && Math.abs(dx) < 6) return;
    if (!moved) { moved = true; t.style.scrollSnapType = "none"; }
    t.scrollLeft = s0 - dx; e.preventDefault();
  });
  function end() {
    if (!t) return; var w = t; t = null; if (!moved) return;
    var max = w.scrollWidth - w.clientWidth; w.style.scrollSnapType = ""; w.scrollTo({ left: w.scrollLeft > max / 2 ? max : 0, behavior: "smooth" });
    var stop = function (ev) { ev.stopPropagation(); ev.preventDefault(); }; document.addEventListener("click", stop, { capture: true, once: true }); setTimeout(function () { document.removeEventListener("click", stop, true); }, 50);
  }
  document.addEventListener("pointerup", end); document.addEventListener("pointercancel", end);
})();
window.addEventListener("rolechange", function () { CNT = {}; if (L.on && T) { feed(); paint(); } });
document.addEventListener("minechange", function () { if (visible()) renderBody(); });
var c0 = readCache(); if (c0) { TX = c0.tx || {}; setData(c0.tree, c0.lib); activate(); feed(); }
load(false).then(function (okk) { if (okk && visible()) paint(); }).catch(function () {});
})();