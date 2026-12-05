/* appnav.js : the 4-item main navigation: 🏠 Home · 📚 Notes · 🖨 Print · 🧰 Tools.  Loaded last (see the loader list in index.html).
   Phones: bottom bar. Wide screens: slim bar on the left.  It hides while a note is open in the reader and on the admin page.
   HOW IT WORKS: app.js is NOT changed. The old tabs (Get your file / Print status) are hidden, and body[data-v] = home | notes | print | tools
   decides which parts of the old first card (#s1) are visible:
     home  = Latest notes, pins, Notes button, topics, seat-plan button + quick launcher buttons
     tools = the editable list "Ready-made files" (add / remove / reorder with ✏️ Edit list), PDF tools, seat plan, and a ⋮ jump menu
     print = upload a file to print + "My prints" (found automatically from the logged-in ID)
   Open flows (cover page, upload, preview...) still use app.js's own cards. Saved (⭐) is a quick button on Home. */
(function () {
if (window.__appnav) return; window.__appnav = 1;
var d = document, $ = function (i) { return d.getElementById(i); };
var VIEW = "home", ids = ["home", "notes", "print", "tools"];
var st = d.createElement("style");
st.textContent =
  "#student>.tabs{display:none!important}" +
  "#nBar{display:none;position:fixed;left:0;right:0;bottom:0;z-index:9000;gap:6px;justify-content:space-around;padding:6px 10px calc(6px + env(safe-area-inset-bottom,0px));background:color-mix(in srgb,var(--panel,#fff) 94%,transparent);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border-top:1px solid var(--line,rgba(0,0,0,.12))}" +
  "#nBar button{flex:1;display:flex;flex-direction:column;align-items:center;gap:1px;margin:0;padding:6px 2px;border:0;border-radius:14px;background:none;color:var(--muted,#777);font:600 11px system-ui,sans-serif;cursor:pointer;box-shadow:none;transform:none;min-width:0}" +
  "#nBar button span{font-size:21px;line-height:1}#nBar button.on{color:var(--text,#222);background:color-mix(in srgb,var(--accent,#ff9ec4) 30%,transparent)}" +
  "@media (max-width:760px){#nBar{display:flex}body{padding-bottom:calc(76px + env(safe-area-inset-bottom,0px))}}" +
  "@media (min-width:761px){#nBar{display:flex;flex-direction:column;left:12px;right:auto;top:50%;bottom:auto;transform:translateY(-50%);width:68px;padding:8px 6px;gap:4px;border:1px solid var(--line,rgba(0,0,0,.12));border-radius:22px;box-shadow:0 6px 24px rgba(0,0,0,.16)}#nBar button{padding:9px 2px}}" +
  "@media (min-width:761px) and (max-width:1200px){body{padding-left:92px}}" +
  "body:has(.nv:not(.hidden)) #nBar,body:has(#admin:not(.hidden)) #nBar{display:none}" +
  /* which parts of the old first card show in which view */
  "body[data-v=home] #s1 .g-tools,body[data-v=home] #s1 .g-print,body[data-v=print] #s1 .g-home,body[data-v=print] #s1 .g-tools,body[data-v=tools] #s1 .g-home,body[data-v=tools] #s1 .g-print{display:none!important}" +
  "body:not([data-v=home]) #student>h1,body:not([data-v=home]) #student>.sub{display:none}body:not([data-v=home]) #spWrap{display:none!important}body:not([data-v=home]) #iab{display:none}" +
  "body[data-v=print].s1on #c1.hidden{display:block!important}body[data-v=tools] #c1.hidden,body[data-v=home] #c1.hidden{display:none}" +
  "#c1 .cidauto,#c1 .cidauto+#cid,#c1 label[for=cid].cidauto{display:none}" +
  ".hmq{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 14px}.hmq button{display:flex;flex-direction:column;align-items:center;gap:2px;margin:0;padding:12px 4px;border:2px solid color-mix(in srgb,var(--accent,#c9a0ff) 55%,var(--line,#ddd));border-radius:16px;background:var(--panel,#fff);color:inherit;font:700 13px system-ui,sans-serif;cursor:pointer;box-shadow:none}.hmq button span{font-size:24px;line-height:1.1}.hmq button:active{background:var(--line,#eee)}" +
  ".tlh{display:flex;align-items:center;gap:8px;margin:0 0 8px}.tlh b{flex:1;font-size:18px}.tlh button{margin:0;width:38px;height:38px;padding:0;border:2px solid var(--line,#ccc);border-radius:50%;background:var(--panel,#fff);color:inherit;font-size:20px;line-height:1;cursor:pointer;box-shadow:none}" +
  ".prh{margin:0 0 6px}.prh b{display:block;font-size:18px}.prh small{color:var(--muted,#777)}.prh .prgo{display:block;width:100%;height:auto;border-radius:14px;font-size:14px;line-height:1.3;margin:8px 0 12px;padding:12px;border:2px dashed var(--accent,#c9a0ff);border-radius:14px;background:var(--panel,#fff);color:inherit;font:600 14px system-ui,sans-serif;cursor:pointer;text-align:left;box-shadow:none}" +
  ".tmenu{position:fixed;z-index:10010;min-width:220px;max-width:calc(100vw - 16px);max-height:70vh;overflow:auto;box-sizing:border-box;background:var(--panel,#fff);color:var(--text,#222);border:1px solid var(--line,#ddd);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.3);padding:6px}.tmenu .mh{display:block;padding:6px 10px;font-size:12px;color:var(--muted,#777)}.tmenu button{display:block;width:100%;text-align:left;border:0;background:none;color:inherit;font:inherit;font-size:14px;padding:10px 12px;border-radius:9px;cursor:pointer;margin:0;box-shadow:none;transform:none}.tmenu button:active,.tmenu button:hover{background:var(--line,#eee)}" +
  "@keyframes tflash{0%{box-shadow:0 0 0 4px var(--accent,#c9a0ff)}100%{box-shadow:0 0 0 0 transparent}}.tflash{animation:tflash 1.4s ease-out}";
d.head.appendChild(st);

var bar = d.createElement("nav"); bar.id = "nBar"; bar.setAttribute("aria-label", "Main navigation");
bar.innerHTML = '<button type="button" data-g="home"><span>🏠</span>Home</button><button type="button" data-g="notes"><span>📚</span>Notes</button><button type="button" data-g="saved"><span>⭐</span>Saved</button><button type="button" data-g="print"><span>🖨</span>Print</button><button type="button" data-g="tools"><span>🧰</span>Tools</button>';
d.body.appendChild(bar);

function s1() { return $("s1"); }
function s1on() { var e = s1(); return !!(e && !e.classList.contains("hidden")); }
function inNotes() { var sn = $("sn"); return !!(sn && !sn.classList.contains("hidden")); }
function closeViewer() { var v = d.querySelector(".nv:not(.hidden)"), x = $("nvX"); if (v && x) x.click(); }
function closeMine() { if (window.__mine && window.__mine.visible()) window.__mine.close(); }
function click(el) { if (el) el.click(); }

/* ----- tag the parts of the old first card (#s1) by what they belong to ----- */
function tag() {
  var c = s1(); if (!c) return;
  [].forEach.call(c.children, function (e) {
    if (e.__g) return; var id = e.id || "", t = (e.textContent || "").slice(0, 80), g = "";
    if (/^(nStripBox|nPins|nOpen|nSyl|nOrg)$/.test(id) || id === "spWrap") g = "g-home";
    else if (/^(s1t|modeHint|opts|ppBlock|peBlock)$/.test(id)) g = "g-tools";
    else if (id === "upBlock") g = "g-print";
    else if (e.classList.contains("tiny") && /Your own file/.test(t)) g = "g-print";
    else if (e.classList.contains("tiny") && /PDF tools/.test(t)) g = "g-tools";
    else if (e.querySelector && (e.querySelector("button") && /Edit list|Done editing|Add to list/.test(t))) g = "g-tools";
    if (g) { e.classList.add(g); e.__g = g; }
  });
}
/* ----- Home: quick launcher buttons ----- */
function homeQuick() {
  var c = s1(); if (!c || $("hmQ")) return;
  var q = d.createElement("div"); q.id = "hmQ"; q.className = "hmq g-home";
  q.innerHTML = '<button type="button" data-q="notes"><span>📚</span>Notes</button><button type="button" data-q="print"><span>🖨</span>Print</button><button type="button" data-q="tools"><span>🧰</span>Tools</button><button type="button" data-q="seat"><span>🪑</span>Seat plan</button><button type="button" data-q="routine"><span>🗓</span>Exam routine</button>';
  var after = $("nOpen"); if (after && after.parentNode === c) c.insertBefore(q, after.nextSibling); else c.insertBefore(q, c.firstChild);
  q.__g = 1;
  q.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-q]"); if (!b) return; var k = b.getAttribute("data-q");
    if (k === "notes") go("notes"); else if (k === "print") go("print"); else if (k === "tools") go("tools");
    else if (k === "saved") { if (window.__mine) window.__mine.open(); }
    else if (k === "seat") click($("spGo"));
    else if (k === "routine") { var o = findOpt(/routine/i); if (o) o.click(); else go("tools"); }
  });
}
function findOpt(re) { var l = $("opts") ? $("opts").querySelectorAll(".opt") : []; for (var i = 0; i < l.length; i++) if (re.test(l[i].textContent)) return l[i]; return null; }
/* ----- Tools header with the ⋮ jump menu ----- */
function toolsHead() {
  var c = s1(); if (!c || $("tlH")) return;
  var h = d.createElement("div"); h.id = "tlH"; h.className = "tlh g-tools";
  h.innerHTML = '<b>🧰 Tools</b><button type="button" id="tlMore" title="Jump to…" aria-label="More">⋮</button>';
  c.insertBefore(h, c.firstChild); h.__g = 1;
  $("tlMore").onclick = function (e) { e.stopPropagation(); toolsMenu(this); };
}
function flash(el) { if (!el) return; el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.remove("tflash"); void el.offsetWidth; el.classList.add("tflash"); }
function toolsMenu(btn) {
  var old = d.querySelector(".tmenu"); if (old) { old.remove(); return; }
  var m = d.createElement("div"); m.className = "tmenu";
  m.innerHTML = '<span class="mh">Jump to…</span>';
  var items = [];   // the ready-made files come from the editable list, so ✏️ Edit list changes this menu too
  [].forEach.call($("opts") ? $("opts").querySelectorAll(".opt") : [], function (o) {
    var t = (o.querySelector(".tx") ? o.querySelector(".tx").firstChild && o.querySelector(".tx").textContent : o.textContent) || "";
    var nm = (o.querySelector(".tx") && o.querySelector(".tx").childNodes[1] ? o.querySelector(".tx").childNodes[1].textContent : t).trim().slice(0, 40);
    items.push(["📄 " + (nm || "File"), function () { flash(o); }]);
  });
  items.push(["🖼️ Photos → PDF", function () { flash($("ppBlock")); }]);
  items.push(["📄 Merge & arrange PDF", function () { flash($("peBlock")); }]);
  items.push(["🪑 Seat plan", function () { click($("spGo")); }]);
  items.push(["⭐ Saved", function () { if (window.__mine) window.__mine.open(); }]);
  var ed = $("s1") && [].filter.call($("s1").querySelectorAll("button"), function (b) { return /Edit list|Done editing/.test(b.textContent); })[0];
  if (ed) items.push([/Done/.test(ed.textContent) ? "✔ Done editing the list" : "✏️ Edit this list", function () { ed.click(); }]);
  items.forEach(function (x, i) { var b = d.createElement("button"); b.type = "button"; b.textContent = x[0]; b.onclick = function () { m.remove(); x[1](); }; m.appendChild(b); });
  d.body.appendChild(m);
  var r = btn.getBoundingClientRect(); m.style.top = Math.round(r.bottom + 4) + "px"; m.style.left = Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, r.right - m.offsetWidth)) + "px";
}
d.addEventListener("pointerdown", function (e) { var m = d.querySelector(".tmenu"); if (m && !(e.target.closest && (e.target.closest(".tmenu") || e.target.closest("#tlMore")))) m.remove(); });
/* ----- Print: header, "print a ready file" shortcut, and My prints for the logged-in ID ----- */
function printHead() {
  var c = s1(); if (!c || $("prH")) return;
  var h = d.createElement("div"); h.id = "prH"; h.className = "prh g-print";
  h.innerHTML = '<b>🖨 Print</b><small>Send a file to be printed, and see your prints below.</small><button type="button" class="prgo" id="prReady">📄 Print a ready-made file (cover page, routine…) ›</button>';
  c.insertBefore(h, c.firstChild); h.__g = 1;
  $("prReady").onclick = function () { go("tools"); };
  var up = $("upBlock"); if (up) { var dz = up.querySelector(".dz b"); if (dz) dz.textContent = "＋ Upload a file to print"; }
  var t = $("c1") && $("c1").querySelector("b"); if (t && /Print status/.test(t.textContent)) t.textContent = "📋 My prints";
}
var lastAuto = "";
function myPrints() {
  var id = ""; try { id = (window.__askId && window.__askId()) || ""; } catch (e) {}
  var c1 = $("c1"); if (!c1) return;
  var lab = c1.querySelector("label[for=cid]"), inp = $("cid"), btn = $("find");
  var auto = /^\d{8}$/.test(id);
  if (lab) lab.classList.toggle("cidauto", auto); if (inp) inp.classList.toggle("cidauto", auto);
  if (inp) inp.style.display = auto ? "none" : ""; if (lab) lab.style.display = auto ? "none" : "";
  if (btn) btn.textContent = auto ? "↻ Refresh my prints" : "Show my prints";
  var note = $("prNote"); if (!note) { note = d.createElement("div"); note.id = "prNote"; note.className = "tiny"; note.style.margin = "4px 0 6px"; var b0 = c1.querySelector("b"); b0.parentNode.insertBefore(note, b0.nextSibling); }
  note.textContent = auto ? "Showing prints of ID " + id + " (you are logged in)." : "Log in with your ID (picture at the top-right) to see them automatically, or type it here.";
  if (auto && inp && lastAuto !== id) { lastAuto = id; inp.value = id; if (btn) btn.click(); }
}
/* ----- switching views ----- */
function setView(v) {
  VIEW = v; d.body.setAttribute("data-v", v === "notes" ? VIEW_PREV() : v); mark(); d.body.classList.toggle("s1on", s1on());
  var t = $("s1t"); if (t && v === "tools") t.textContent = "Ready-made files";
  if (v === "print") { myPrints(); }
}
var PREV = "home"; function VIEW_PREV() { return PREV; }
function go(v) {
  closeViewer(); closeMine(); var m = d.querySelector(".tmenu"); if (m) m.remove();
  if (v === "notes") { if (!inNotes()) click($("nOpen")); window.scrollTo({ top: 0, behavior: "smooth" }); mark(); return; }
  PREV = v; if (inNotes() && $("nBack")) click($("nBack")); if (!s1on() && window.show) window.show(["s1"]);
  setView(v); window.scrollTo({ top: 0, behavior: "smooth" });
}
function mark() {
  var a = mineOpen() ? "saved" : inNotes() ? "notes" : d.body.getAttribute("data-v") || "home";
  [].forEach.call(bar.querySelectorAll("button[data-g]"), function (b) { b.classList.toggle("on", b.getAttribute("data-g") === a); });
}
bar.addEventListener("click", function (e) { var b = e.target.closest("button[data-g]"); if (!b) return; var g = b.getAttribute("data-g");
  if (g === "saved") { if (!window.__mine) return; if (mineOpen()) { closeMine(); mark(); return; } closeViewer(); var m = d.querySelector(".tmenu"); if (m) m.remove(); window.__mine.open(); mark(); return; }
  go(g); });

/* the app's own steps (e.g. after "Send to print" it opens My prints) keep the right tab lit */
var _show = window.show;
if (typeof _show === "function") window.show = function (a) { var r = _show.apply(this, arguments); try { if (a && a[0] === "c1") { PREV = "print"; setView("print"); } else { d.body.classList.toggle("s1on", s1on()); mark(); } } catch (x) {} return r; };

tag(); homeQuick(); toolsHead(); printHead(); tag();
PREV = "home"; d.body.setAttribute("data-v", "home");
setInterval(function () { tag(); d.body.classList.toggle("s1on", s1on()); mark(); if (VIEW === "print" && s1on()) myPrints(); }, 1000);
d.addEventListener("askid", function () { lastAuto = ""; if (VIEW === "print") myPrints(); });

/* ===== BACK: a floating "← Back" pill on every page except Home + the browser's / phone's Back button works inside the site ===== */
var gb = d.createElement("button"); gb.type = "button"; gb.id = "gBack"; gb.textContent = "← Back"; gb.setAttribute("aria-label", "Back"); (function () { var w = d.querySelector(".wrap"); if (w) w.insertBefore(gb, w.firstChild); else d.body.appendChild(gb); })();
var gs = d.createElement("style");
gs.textContent = "#gBack{display:none;position:sticky;top:8px;z-index:8990;width:fit-content;margin:0 0 6px;padding:7px 14px;border:2px solid var(--accent,#ff9ec4);border-radius:999px;background:var(--panel,#fff);color:var(--text,inherit);font:700 14px system-ui,sans-serif;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.3)}#gBack:active{transform:translateY(1px)}";
d.head.appendChild(gs);
function mineOpen() { return !!(window.__mine && window.__mine.visible && window.__mine.visible()); }
function vis(el) { return !!(el && !el.classList.contains("hidden")); }
function adminOpen() { return vis($("admin")); }
function canBack() { if (d.querySelector(".nv:not(.hidden)")) return false; return inNotes() || !s1on() || VIEW !== "home" || mineOpen() || adminOpen(); }
function paintBack() { gb.style.display = canBack() ? "block" : "none"; }
/* closes/steps back ONE layer; returns false when nothing is left to close (we are on Home) */
function goBack() {
  var ov, m = d.querySelector(".tmenu"); if (m) { m.remove(); return true; }
  if ((ov = d.querySelector(".pxe")) && ov.querySelector('[data-a="close"]')) { ov.querySelector('[data-a="close"]').click(); return true; }
  if ((ov = $("peov")) && vis(ov)) { $("peClose").click(); return true; }
  if ($("spOv")) { click($("spClose")); return true; }
  if ((ov = d.querySelector(".lbov,.edmo,.nmenu,.kpbox,.ak-mnu"))) { ov.remove(); return true; }
  if (vis($("askWin"))) { click($("akX")); return true; }
  if ($("askBar") && vis($("askBar"))) { click($("abX")); return true; }
  if (d.querySelector(".nv:not(.hidden)")) { closeViewer(); return true; }
  if (mineOpen()) { closeMine(); return true; }
  if (inNotes()) { if (window.__lib && window.__lib.back && window.__lib.back()) return true; click($("nBack")); setTimeout(function () { setView(PREV); paintBack(); }, 0); return true; }
  if (adminOpen()) { click($("toStudent")); return true; }
  if (!s1on()) {
    var map = [["s2", "back1"], ["s3", "back2"], ["su", "suBack"], ["sp", "ppBack"], ["se", "peBack"]];
    for (var i = 0; i < map.length; i++) if (vis($(map[i][0])) && $(map[i][1])) { click($(map[i][1])); return true; }
    if (window.show) window.show(["s1"]); return true;
  }
  if (VIEW !== "home") { go("home"); return true; }
  return false;
}
gb.onclick = function () { goBack(); setTimeout(paintBack, 50); };
/* browser / phone Back: one sentinel history entry stays above the base one; pressing Back lands on the base, we close one layer and put the sentinel back. At Home it really leaves. */
try {
  history.replaceState({ sb: 0 }, ""); history.pushState({ sb: 1 }, "");
  window.addEventListener("popstate", function (e) {
    if (!e.state || e.state.sb !== 0) return;
    if (goBack()) { history.pushState({ sb: 1 }, ""); setTimeout(paintBack, 50); } else history.back();
  });
} catch (x) {}
setInterval(paintBack, 400); paintBack();
})();