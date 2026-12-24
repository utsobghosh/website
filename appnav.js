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
  "#nBar button{position:relative}#nBar .nBdg{display:none;position:absolute;top:2px;right:calc(50% - 22px);min-width:16px;height:16px;padding:0 4px;box-sizing:border-box;border-radius:8px;background:#e53935;color:#fff;font:700 10px/16px system-ui,sans-serif;text-align:center;font-style:normal}" +
  "#nBar button span{font-size:21px;line-height:1}#nBar button.on{color:var(--text,#222);background:color-mix(in srgb,var(--accent,#ff9ec4) 30%,transparent)}" +
  "@media (max-width:760px){#nBar{display:flex}body{padding-bottom:calc(76px + env(safe-area-inset-bottom,0px))}}" +
  "@media (min-width:761px){#nBar{display:flex;flex-direction:column;left:12px;right:auto;top:50%;bottom:auto;transform:translateY(-50%);width:68px;padding:8px 6px;gap:4px;border:1px solid var(--line,rgba(0,0,0,.12));border-radius:22px;box-shadow:0 6px 24px rgba(0,0,0,.16)}#nBar button{padding:9px 2px}}" +
  "@media (min-width:761px) and (max-width:1200px){body{padding-left:92px}}" +
  "body:has(.nv:not(.hidden)) #nBar,body:has(#admin:not(.hidden)) #nBar{display:none}" +
  /* which parts of the old first card show in which view */
  "body[data-v=home] #s1 .g-tools,body[data-v=home] #s1 .g-print,body[data-v=print] #s1 .g-home,body[data-v=print] #s1 .g-tools,body[data-v=tools] #s1 .g-home,body[data-v=tools] #s1 .g-print{display:none!important}" +
  "body[data-v=home] #s1 .g-tp{display:none!important}body[data-v=print] #s1:not(.hidden){display:flex;flex-direction:column}" +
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
bar.innerHTML = '<button type="button" data-g="home"><span>🏠</span>Home</button><button type="button" data-g="notes"><span>📚</span>Notes</button><button type="button" data-g="saved"><span>⭐</span>Saved</button><button type="button" data-g="print"><span>🖨</span>Print</button><button type="button" data-g="chat"><span>💬</span>Chat<i class="nBdg"></i></button><button type="button" data-g="tools"><span>🧰</span>Tools</button>';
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
    else if (id === "opts") { g = "g-tp"; e.style.order = 4; }
    else if (/^(s1t|modeHint|ppBlock|peBlock)$/.test(id)) g = "g-tools";
    else if (id === "upBlock") { g = "g-print"; e.style.order = 2; }
    else if (e.classList.contains("tiny") && /Your own file/.test(t)) { g = "g-print"; e.style.order = 1; }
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
/* ===== SIZE OF THE READY-MADE LIST: Big (full-width rows) or Small (compact tiles), like Notes' Compact / Detailed. Saved in the browser. ===== */
function tvGet() { try { var v = localStorage.getItem("toolsView"); return v === "cmp" || v === "det" ? v : "def"; } catch (e) { return "def"; } }   // def = use the sizes you (admin) chose, det = everything Big, cmp = everything Small
function tvApply() {
  var o = $("opts"); if (!o) return;
  var tv = tvGet(), g = tv === "cmp" ? "small" : "big";
  [].forEach.call(o.querySelectorAll("button.opt[data-oid]"), function (b) {
    var id = b.getAttribute("data-oid"), ov = TFS[id] || "", sz = tv === "def" ? ((ov === "big" || ov === "small") ? ov : "big") : g;
    b.classList.toggle("tsz-b", sz === "big"); b.classList.toggle("tsz-s", sz === "small");
  });
  [].forEach.call(o.querySelectorAll(".tfold > .tfh"), function (h) { h.classList.toggle("tsz-s", tv === "cmp"); });   // the folders follow the switch too
  var bar = $("tvBar"); if (bar) [].forEach.call(bar.querySelectorAll("[data-tv]"), function (x) { x.classList.toggle("on", x.getAttribute("data-tv") === tv); });
}
window.__tfGetSize = function (id) { return TFS[id] || ""; };   // "" = Auto (follows the Size switch), "big" or "small"
window.__tfSetSize = function (id, val) {   // admin: size of ONE button
  var prev = JSON.parse(JSON.stringify(TFS));
  if (val === "big" || val === "small") TFS[id] = val; else delete TFS[id];
  saveTFS(); tvApply();
  tfSave(tfClone()).then(function (ok) { if (!ok) { TFS = prev; saveTFS(); tvApply(); } });   // saving failed: put the old size back
};
function toolsView() {
  var c = s1(), o = $("opts"); if (!c || !o || $("tvBar")) return;
  var b = d.createElement("div"); b.id = "tvBar"; b.className = "tvbar g-tp";
  b.innerHTML = '<span style="margin:0;display:inline-flex;align-items:center;gap:4px">📏 Size of the list</span><span><button type="button" data-tv="def" title="The sizes chosen by Utsob">⚙ Default</button><button type="button" data-tv="det">☰ Big</button><button type="button" data-tv="cmp">▦ Small</button></span>';
  c.insertBefore(b, o);
  b.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target.closest("[data-tv]") : null; if (!t) return;
    try { localStorage.setItem("toolsView", t.getAttribute("data-tv")); } catch (x) {}
    tvApply();
  });
  tvApply();
}
function flash(el) { if (!el) return; el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.remove("tflash"); void el.offsetWidth; el.classList.add("tflash"); }
function toolsMenu(btn) {
  var old = d.querySelector(".tmenu"); if (old) { old.remove(); return; }
  var m = d.createElement("div"); m.className = "tmenu";
  m.innerHTML = '<span class="mh">Jump to…</span>';
  var items = [];   // the ready-made files come from the editable list, so ✏️ Edit list changes this menu too
  [].forEach.call($("opts") ? $("opts").querySelectorAll(".opt") : [], function (o) {
    var tfe = o.closest && o.closest(".tfold"); if (o.classList.contains("tfh") || (tfe && (tfe.style.display === "none" || o.closest(".tfb.tfc")))) return;   // folders: skip the folder line, and files in a closed / hidden folder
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
d.addEventListener("pointerdown", function (e) { var m = d.querySelector(".tmenu"); if (m && !(e.target.closest && (e.target.closest(".tmenu") || e.target.closest("#tlMore") || e.target.closest("#nBar")))) m.remove(); });
/* ----- Tools: upload your own file to convert (same file picker + same upload flow as Print, only the wording is about converting) ----- */
var upFromTools = false;
function toolsUpload() {
  var c = s1(); if (!c || $("tuBlock") || !$("upPick")) return;
  var pdfH = null; [].forEach.call(c.children, function (e) { if (!pdfH && e.classList && e.classList.contains("tiny") && /PDF tools/.test(e.textContent || "")) pdfH = e; });
  var hd = d.createElement("div"); hd.className = "tiny g-tools"; hd.style.cssText = "margin:14px 0 6px;font-weight:600"; hd.textContent = "\ud83d\udd04 Convert your own file"; hd.__g = "g-tools";
  var bx = d.createElement("div"); bx.id = "tuBlock"; bx.className = "upbox g-tools"; bx.__g = "g-tools";
  bx.innerHTML = '<label class="dz" for="upPick">\ud83d\udd04 <b>\uff0b Upload a file to convert</b><small>PDF \u00b7 Word \u00b7 PowerPoint \u00b7 photos \u00b7 upload it, then download the converted file</small></label>';
  c.insertBefore(hd, pdfH); c.insertBefore(bx, pdfH);
}
d.addEventListener("click", function (e) { var l = e.target.closest && e.target.closest("label[for=upPick]"); if (l) upFromTools = !!l.closest(".g-tools"); }, true);
setInterval(function () { var su = $("su"); if (su && !su.classList.contains("hidden")) { var b = su.querySelector("b"); if (b) { var w = upFromTools ? "\ud83d\udd04 Convert your file" : "Upload your file"; if (b.textContent !== w && /^(Upload your file|\ud83d\udd04 Convert your file)$/.test(b.textContent)) b.textContent = w; } } }, 400);
/* ----- Print: header, "print a ready file" shortcut, and My prints for the logged-in ID ----- */
function printHead() {
  var c = s1(); if (!c || $("prH")) return;
  var h = d.createElement("div"); h.id = "prH"; h.className = "prh g-print";
  h.innerHTML = '<b>🖨 Print</b><small>Send a file to be printed, and see your prints below.</small>';
  c.insertBefore(h, c.firstChild); h.__g = 1;
  var rl = d.createElement("div"); rl.id = "prRL"; rl.className = "tiny g-print"; rl.style.cssText = "order:3;margin:16px 0 6px;padding-top:10px;border-top:1px solid #8884;font-weight:600"; rl.textContent = "📄 Ready-made files (cover page, routine…)"; c.insertBefore(rl, h.nextSibling); rl.__g = 1;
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
/* ----- sidebar actions: AI full screen, PDF editors menu, any page by url ----- */
var sx = d.createElement("style");
sx.textContent = ".sfov{position:fixed;inset:0;z-index:9600;background:var(--bg,#fff);display:flex;flex-direction:column}.sfov iframe{flex:1;border:0;width:100%;background:var(--bg,#fff)}.sfov .sfx{align-self:flex-start;margin:8px;padding:7px 14px;border:2px solid var(--accent,#ff9ec4);border-radius:999px;background:var(--panel,#fff);color:var(--text,inherit);font:700 14px system-ui,sans-serif;cursor:pointer}";
d.head.appendChild(sx);
function leaveAll() { closeViewer(); closeMine(); var m = d.querySelector(".tmenu"); if (m) m.remove(); }
function openAI() { leaveAll(); if (window.__askFull) window.__askFull(); }   // ask-bear.js opens its chat window maximized
/* ===== SLIDE-OUT MENU (☰, top-left): the place for extra buttons. The 5-tab bar stays as it is.
   The order of this list = the order in the menu (move a line to reorder it). To ADD a button, add a line:
     { icon: "🧪", label: "Name", desc: "small text", url: "page.html" }      -> opens that page full screen (← Back closes it)
     { icon: "🧰", label: "Name", go: "tools" }                              -> jumps to Home / Notes / Saved / Print / Tools
     { icon: "📄", label: "Name", tool: "peOpen" }                            -> opens a tool of the Tools page (by its button id)
     { icon: "🤖", label: "AI",   act: "ai" }                                -> built-in: AI full screen
     { icon: "📑", label: "Group", sub: [ { icon:"📄", label:"Item", url:"x.html" }, ... ] }   -> a folder that opens inside the menu */
var MENU_ITEMS = [
  { icon: "🤖", label: "AI", desc: "Ask the AI", act: "ai" },
  { icon: "📁", label: "Other files", desc: "Calendar, routine and more", act: "files" },
  { icon: "📑", label: "PDF editors", desc: "Make, merge and arrange PDFs", sub: [
      { icon: "🖼️", label: "Photos → PDF", tool: "ppOpen" },
      { icon: "📄", label: "Merge & arrange PDF", tool: "peOpen" } ] }
];
var sd = d.createElement("style");
sd.textContent = "#nMenuBtn{position:fixed;left:15px;top:66px;z-index:8995;width:42px;height:42px;padding:0;margin:0;border-radius:50%;border:1px solid var(--line,rgba(0,0,0,.12));background:color-mix(in srgb,var(--panel,#fff) 94%,transparent);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:var(--text,#222);font-size:20px;line-height:1;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.25)}" +
  "body:has(.nv:not(.hidden)) #nMenuBtn,body:has(#admin:not(.hidden)) #nMenuBtn{display:none}" +
  "@media (max-width:760px){.wrap{margin-top:48px}}" +
  ".sdb{position:fixed;inset:0;z-index:9700;background:rgba(0,0,0,.4);opacity:0;transition:opacity .2s}.sdb.on{opacity:1}" +
  ".sdw{position:fixed;top:0;bottom:0;left:0;z-index:9710;width:min(300px,86vw);box-sizing:border-box;transform:translateX(-100%);transition:transform .22s;background:var(--panel,#fff);color:var(--text,#222);padding:calc(14px + env(safe-area-inset-top,0px)) 12px calc(16px + env(safe-area-inset-bottom,0px));overflow:auto;border-radius:0 20px 20px 0;box-shadow:6px 0 30px rgba(0,0,0,.35);font-family:system-ui,sans-serif}.sdw.on{transform:none}" +
  ".sdw .sdh{display:flex;align-items:center;margin:0 0 8px}.sdw .sdh b{flex:1;font-size:18px;padding-left:6px}.sdw .sdh button{margin:0;width:36px;height:36px;padding:0;border-radius:50%;border:2px solid var(--line,#ccc);background:none;color:inherit;font-size:16px;cursor:pointer;box-shadow:none}" +
  ".sdw button.si{display:flex;align-items:center;gap:12px;width:100%;text-align:left;margin:2px 0;padding:11px 12px;border:0;border-radius:12px;background:none;color:inherit;font:600 15px system-ui,sans-serif;cursor:pointer;box-shadow:none;transform:none}.sdw button.si:hover,.sdw button.si:active{background:color-mix(in srgb,var(--accent,#ff9ec4) 28%,transparent)}" +
  ".sdw .ic{font-size:22px;width:28px;text-align:center;flex:none}.sdw .si small{display:block;font-weight:400;font-size:12px;color:var(--muted,#777)}.sdw .car{margin-left:auto;transition:transform .15s}.sdw .si.open .car{transform:rotate(90deg)}.sdw .sub{display:none;margin:0 0 4px 22px;padding-left:8px;border-left:2px solid var(--line,#ddd)}.sdw .sub.open{display:block}.sdw .sub button.si{font-size:14px;padding:9px 10px}";
d.head.appendChild(sd);
var mb = d.createElement("button"); mb.type = "button"; mb.id = "nMenuBtn"; mb.setAttribute("aria-label", "Menu"); mb.textContent = "☰"; d.body.appendChild(mb);
function closeDrawer(now) { var w = d.querySelector(".sdw"), k = d.querySelector(".sdb"); if (!w) return false; if (now) { w.remove(); if (k) k.remove(); return true; } w.classList.remove("on"); if (k) k.classList.remove("on"); setTimeout(function () { w.remove(); if (k) k.remove(); }, 230); return true; }
function runItem(it) {
  closeDrawer(true);
  if (it.act === "ai") openAI(); else if (it.act === "files") { if (window.__aiCtx) window.__aiCtx.browse(); } else if (it.url) openUrl(it);
  else if (it.tool) { go("tools"); setTimeout(function () { click($(it.tool)); }, 30); }
  else if (it.go) click(bar.querySelector('button[data-g="' + it.go + '"]'));
}
function drawerBtn(it, host) {
  var b = d.createElement("button"); b.type = "button"; b.className = "si";
  b.innerHTML = '<span class="ic"></span><span class="tx"></span>' + (it.sub ? '<span class="car">›</span>' : '');
  b.querySelector(".ic").textContent = it.icon || "•";
  var tx = b.querySelector(".tx"); tx.appendChild(d.createTextNode(it.label)); if (it.desc) { var sm = d.createElement("small"); sm.textContent = it.desc; tx.appendChild(sm); }
  host.appendChild(b);
  if (it.sub) { var box = d.createElement("div"); box.className = "sub"; host.appendChild(box); it.sub.forEach(function (x) { drawerBtn(x, box); }); b.onclick = function () { b.classList.toggle("open"); box.classList.toggle("open"); }; }
  else b.onclick = function () { runItem(it); };
}
function openDrawer() {
  if (closeDrawer(true)) return;
  var k = d.createElement("div"), w = d.createElement("div"); k.className = "sdb"; w.className = "sdw"; w.setAttribute("role", "dialog"); w.setAttribute("aria-label", "Menu");
  w.innerHTML = '<div class="sdh"><b>☰ Menu</b><button type="button" aria-label="Close">✕</button></div>';
  MENU_ITEMS.forEach(function (it) { drawerBtn(it, w); });
  w.querySelector(".sdh button").onclick = function () { closeDrawer(); }; k.onclick = function () { closeDrawer(); };
  d.body.appendChild(k); d.body.appendChild(w); void w.offsetWidth; k.classList.add("on"); w.classList.add("on");
}
mb.onclick = openDrawer;
d.addEventListener("keydown", function (e) { if (e.key === "Escape") closeDrawer(); });
function openUrl(it) {
  leaveAll(); var o = d.createElement("div"); o.className = "sfov";
  var x = d.createElement("button"); x.type = "button"; x.className = "sfx"; x.textContent = "← Back"; x.onclick = function () { o.remove(); };
  var f = d.createElement("iframe"); f.src = it.url; f.title = it.label;
  o.appendChild(x); o.appendChild(f); d.body.appendChild(o);
}
/* ===== HOME BUTTONS: the buttons under "Notes by ..." on Home. Admin: ➕ Add button / ✏️ Edit buttons (move up / down, edit, remove).
   Saved in the Google Sheet (tab "HomeButtons") through code.gs, so every visitor sees the same buttons. No code change needed. ===== */
var hbst = d.createElement("style");
hbst.textContent = ".hmG{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 8px}.hmG .hmc{display:inline-flex;align-items:center;gap:3px;max-width:100%}" +
  ".hmG .hb{display:inline-flex;align-items:center;gap:6px;width:auto;max-width:100%;box-sizing:border-box;margin:0;padding:6px 12px;border:1.5px solid color-mix(in srgb,var(--accent,#c9a0ff) 55%,var(--line,#ddd));border-radius:999px;background:var(--panel,#fff);color:inherit;font:600 13px system-ui,sans-serif;line-height:1.2;cursor:pointer;box-shadow:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hmG .hb span{font-size:16px;line-height:1}.hmG .hb:active{background:var(--line,#eee)}" +
  ".hmG .hbe{display:inline-flex;gap:2px}.hmG .hbe button,.hbar button{margin:0;padding:2px 8px;border:1px solid var(--line,#ccc);border-radius:999px;background:var(--panel,#fff);color:inherit;font:600 11px system-ui,sans-serif;cursor:pointer;box-shadow:none}.hmG .hbe button:disabled{opacity:.35}.hb.hv-lift,.hb.hv-grow,.hb.hv-glow,.hb.hv-tilt{transition:transform .15s,box-shadow .15s}.hb.hv-lift:hover{transform:translateY(-4px)}.hb.hv-grow:hover{transform:scale(1.05)}.hb.hv-tilt:hover{transform:rotate(-2deg) scale(1.03)}.hb.hv-glow:hover{box-shadow:0 0 18px var(--hc,var(--accent,#c9a0ff))!important}.hb.hs-out{background:transparent!important;border:2px solid var(--hc,var(--accent))!important;color:inherit!important}.hb.hs-soft{background:color-mix(in srgb,var(--hc,var(--accent)) 22%,var(--panel))!important;border:1.5px solid color-mix(in srgb,var(--hc,var(--accent)) 65%,transparent)!important}.hb.hs-solid{background:var(--hc,var(--accent))!important;color:#fff!important;border:0!important;text-shadow:0 1px 2px rgba(0,0,0,.35)}.hb.hs-grad{background:linear-gradient(135deg,var(--hc,var(--accent)),color-mix(in srgb,var(--hc,var(--accent)) 40%,#fff))!important;color:#fff!important;border:0!important;text-shadow:0 1px 2px rgba(0,0,0,.35)}.hb.hs-glow{border:2px solid var(--hc,var(--accent))!important;box-shadow:0 0 14px var(--hc,var(--accent)),inset 0 0 4px var(--hc,var(--accent))!important}.hb.hs-text{background:transparent!important;border:0!important;box-shadow:none!important;text-decoration:underline;color:var(--hc,inherit)!important}.hb.hsh-p{border-radius:999px!important}.hb.hsh-s{border-radius:4px!important}.hb .hpv{object-fit:contain;border-radius:4px;flex:none;background:#fff;border:1px solid var(--accent2,#6b73c8);box-sizing:border-box;box-shadow:0 2px 6px rgba(0,0,0,.3);width:46px;height:64px}.hb .hpv.pv-s{width:30px;height:42px}.hb .hpv.pv-b{width:68px;height:94px}.hmc .hb.hp{padding:5px 12px!important;min-height:0!important;gap:10px!important;font-size:16px!important;font-weight:700;border:1.5px solid var(--accent2,#6b73c8)!important;box-shadow:none!important}.tfold>.tfh.tsz-s{padding:8px 12px!important;min-height:0!important}.tfold>.tfh.tsz-s small{display:none!important}.tfold>.tfh.tsz-s .tx{font-size:14px}.tfe button,.tfe select,.tfe a{margin:0!important;padding:1px 9px!important;font-size:12px!important;font-weight:600;border-width:1px!important;border-radius:999px;box-shadow:none!important;min-height:0!important;height:auto!important}.tfe{gap:4px!important;margin:2px 0 0!important}.hmG .hbe select{margin:0;padding:1px 2px;border:1px solid var(--line,#ccc);border-radius:999px;background:var(--panel,#fff);color:inherit;font:600 11px system-ui,sans-serif;max-width:82px}.hmG .hmc.hed{position:relative;margin-top:12px}.hmG .hmc.hed .hbe{position:absolute!important;top:-12px;right:8px;flex:none!important;flex-wrap:nowrap!important;gap:2px;padding:2px 3px;border-radius:999px;background:var(--panel,#fff);box-shadow:0 1px 5px rgba(0,0,0,.35);z-index:3}.hmG .hmc.hed .hbe button{padding:1px 6px}.hmG .hmc.hed .hbsel{position:absolute;top:-10px;left:50px;z-index:3;width:22px;height:22px;margin:0;cursor:pointer}.hmG .hmc.hed .hbh{position:absolute;top:-12px;left:8px;z-index:3;padding:1px 6px;font-size:12px;border-radius:999px;background:var(--panel,#fff);box-shadow:0 1px 5px rgba(0,0,0,.35)}" +
  ".hbar{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;align-items:center;margin:2px 0 8px}.hbar small{color:var(--muted,#777);font-size:11px;margin-right:auto}.hbar button{padding:4px 10px;font-size:12px}.hbar button.p{border-color:var(--accent,#c9a0ff)}";
hbst.textContent += ".hmG.hmE{min-height:32px;padding:3px 4px;border:1.5px dashed var(--line,#bbb);border-radius:14px}.hmG.hmOver{border-color:var(--accent,#c9a0ff);background:color-mix(in srgb,var(--accent,#c9a0ff) 20%,transparent)}.hmd{font-size:11px;color:var(--muted,#888);padding:3px 8px}.hmG .hbh{margin:0;padding:4px 6px;border:0;background:none;color:inherit;font-size:16px;line-height:1;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;box-shadow:none}";
hbst.textContent += ".hmG .hmc.z-m,.hmG .hmc.z-w,.hmG .hmc.z-f{display:flex;flex-wrap:wrap;align-items:center;gap:4px}.hmG .hmc.z-m{flex:0 0 calc((100% - 12px)/3)}.hmG .hmc.z-w{flex:0 0 calc((100% - 6px)/2)}.hmG .hmc.z-f{flex:0 0 100%}" +
  ".hmG .hmc .hb.z-m,.hmG .hmc .hb.z-w,.hmG .hmc .hb.z-f{flex:1 1 0;min-width:0;justify-content:flex-start}.hmG .hmc .hb.z-m{padding:12px 14px;font-size:14px;border-radius:16px}.hmG .hmc .hb.z-m span{font-size:20px}" +
  ".hmG .hmc .hb.z-w{padding:16px 18px;font-size:16px;border-radius:20px}.hmG .hmc .hb.z-w span{font-size:24px}" +
  ".hmG .hmc .hb.z-f{padding:20px 22px;gap:14px;font-size:22px;font-weight:800;border:0;border-radius:24px;min-height:84px;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.25);background:linear-gradient(135deg,var(--accent),var(--accent2,#8a4dff));box-shadow:0 5px 0 rgba(0,0,0,.22),0 10px 20px var(--shadow)}.hmG .hmc .hb.z-f span{font-size:36px}.hmG .hmc .hb.z-f::after{content:'›';margin-left:auto;font-size:34px;line-height:1}" +
  ".hmG .hmc .hb.z-m,.hmG .hmc .hb.z-w,.hmG .hmc .hb.z-f{white-space:normal;overflow-wrap:anywhere;line-height:1.2;text-align:left}.hmG .hmc .hb.z-m span,.hmG .hmc .hb.z-w span,.hmG .hmc .hb.z-f span,.hmG .hmc .hb.z-f::after{flex:none}@media(max-width:380px){.hmG .hmc .hb.z-f{padding:16px;gap:10px;font-size:18px;min-height:72px}.hmG .hmc .hb.z-f span{font-size:30px}.hmG .hmc .hb.z-f::after{font-size:28px}}" +
  ".hmG .hmc.z-m .hbe,.hmG .hmc.z-w .hbe,.hmG .hmc.z-f .hbe{flex:0 0 100%;justify-content:center;flex-wrap:wrap}@media(max-width:520px){.hmG .hmc.z-m{flex-basis:calc((100% - 6px)/2)}}" +
  "#svPill{position:fixed;left:12px;bottom:12px;z-index:9990;display:flex;align-items:center;gap:6px;max-width:calc(100vw - 24px);padding:9px 14px;border:1.5px solid var(--accent2,#8a4dff);border-radius:999px;background:var(--panel,#fff);color:var(--text,#222);font:700 13px system-ui,sans-serif;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.3)}body.stv #spWrap,body.stv #hmBar{display:none!important}";
d.head.appendChild(hbst);
var HB = null, HEDIT = false, HK = "homeBtns", lastAdm = false;
try { HB = JSON.parse(localStorage.getItem(HK) || "null"); } catch (e) {}
var GO_NAMES = [["home", "🏠 Home"], ["notes", "📚 Notes"], ["saved", "⭐ Saved"], ["print", "🖨 Print"], ["tools", "🧰 Tools"]];
var TOOL_NAMES = [["ppOpen", "🖼️ Photos → PDF"], ["peOpen", "📄 Merge & arrange PDF"], ["spGo", "🪑 Seat plan"]];
function hbUrl(v) {   // "drive.google.com/x" or "www.site.com" -> https://...  (a page of this site like "mypage.html" or "/x" stays as it is)
  v = String(v == null ? "" : v).trim();
  if (!v || /^[a-z][a-z0-9+.-]*:/i.test(v) || /^[\/#?.]/.test(v)) return v;
  if (/^\/\//.test(v)) return "https:" + v;
  var h = /^([^\/?#]+)/.exec(v)[1];
  if (/^www\./i.test(h) || (/^[\w-]+(\.[\w-]+)+(:\d+)?$/.test(h) && !/\.(html?|pdf|php|png|jpe?g|gif|webp|js|css|txt|json|docx?|pptx?|xlsx?)$/i.test(h))) return "https://" + v;
  return v;
}
function hbList() { return Array.isArray(HB) ? HB : []; }
function adminPin() { try { return sessionStorage.getItem("role") === "viewer" ? "" : (sessionStorage.getItem("pin") || ""); } catch (e) { return ""; } }
function E(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function toolsList() {   // the ready-made files and cover pages of the Tools list: [id, title]
  var out = []; [].forEach.call(($("opts") || d).querySelectorAll("button.opt[data-oid]"), function (b) {
    var tx = b.querySelector(".tx"), t = tx && tx.childNodes[1] ? tx.childNodes[1].textContent : (b.textContent || "");
    out.push([b.getAttribute("data-oid"), String(t).trim()]);
  }); return out;
}
function hbLoad() {
  if (typeof SCRIPT_URL === "undefined") return;
  fetch(SCRIPT_URL + "?home=1").then(function (r) { return r.json(); }).then(function (r) {
    if (r && r.ok) { HB = r.items; try { localStorage.setItem(HK, JSON.stringify(HB)); } catch (e) {} hbRender(); }
  }).catch(function () {});
}
function runHome(it) {
  leaveAll();
  if (it.t === "url" && String(it.v).indexOf("#lbf=") === 0) { if (window.__lib && window.__lib.reveal) window.__lib.reveal(it.v.slice(5)); }
  else if (it.t === "url") { var uu = hbUrl(it.v); if (/^\s*(javascript|data|vbscript):/i.test(uu)) return; if (it.nt) window.open(uu, "_blank", "noopener"); else openUrl({ url: uu, label: it.l }); }
  else if (it.t === "go") click(bar.querySelector('button[data-g="' + it.v + '"]'));
  else if (it.t === "tool") { if (it.v === "spGo") click($("spGo")); else { go("tools"); setTimeout(function () { click($(it.v)); }, 30); } }
  else if (it.t === "item") {
    var o = [].filter.call(($("opts") || d).querySelectorAll("button.opt[data-oid]"), function (b) { return b.getAttribute("data-oid") === it.v; })[0];
    if (o) o.click(); else alert("This button points to a file that is not in the Tools list any more.");
  }
  else if (it.t === "ai") openAI();
}
var HD = null;   // the button being dragged
var HZ = [["s", "Small"], ["m", "Medium"], ["w", "Wide"], ["f", "Full"]];   // button sizes: small pill / 3 per row / 2 per row / full width like the Notes card
function hbZ(it) { return /^[smwf]$/.test(String(it && it.z || "")) ? it.z : "w"; }
function hbSlotOf(it) { var p = String(it && it.p || ""); return /^(top|end|[ab]:[\w-]{1,40})$/.test(p) ? p : "a:nOpen"; }   // saved place ("a:nOpen" = right under the Notes card, as before)
function hbBlocks() {   // the parts of Home, top to bottom (vis = the ones showing now)
  var c = s1(), all = [], vis = [];
  if (c) [].forEach.call(c.children, function (el) { if (/^(nStripBox|nPins|nOpen|nSyl|nOrg|spWrap)$/.test(el.id || "")) { all.push(el); if (el.offsetHeight) vis.push(el); } });
  return { all: all, vis: vis.length ? vis : all };
}
function hbGapIdx(k, B) {   // gap 0 = very top, gap n = bottom, gap g = just above the g-th part of Home
  var n = B.vis.length; if (k === "top") return 0; if (k === "end") return n;
  var m = /^([ab]):(.+)$/.exec(k), ids = B.all.map(function (e) { return e.id; }), ix = m ? ids.indexOf(m[2]) : -1;
  if (ix < 0) { m = ["", "a", "nOpen"]; ix = ids.indexOf("nOpen"); if (ix < 0) return 0; }
  var pos = m[1] === "a" ? ix + 1 : ix, g = 0;
  B.vis.forEach(function (e) { if (ids.indexOf(e.id) < pos) g++; });
  return g;
}
function hbGapKey(g, B) { return g <= 0 ? "top" : g >= B.vis.length ? "end" : "b:" + B.vis[g].id; }
function hbKeyOf(it, B) { return hbGapKey(hbGapIdx(hbSlotOf(it), B), B); }
function hbPlace(g, k, c) {
  var m = /^([ab]):(.+)$/.exec(k), ref = m ? $(m[2]) : null; if (ref && ref.parentNode !== c) ref = null;
  if (k === "end") { g.style.order = 9; c.appendChild(g); }
  else if (k === "top") { var f = $("nStripBox"); c.insertBefore(g, f && f.parentNode === c ? f : c.firstChild); }
  else if (m && ref) c.insertBefore(g, m[1] === "b" ? ref : ref.nextSibling);
  else { var n = $("nOpen"); c.insertBefore(g, n && n.parentNode === c ? n.nextSibling : c.firstChild); }
}
function hbMoveTo(list, id, key, atStart) {   // new list with the button moved into another place (first or last there)
  var B = hbBlocks(), n = list.filter(function (x) { return x.id !== id; }), o = list.filter(function (x) { return x.id === id; })[0]; if (!o) return list;
  var it = {}; for (var q in o) it[q] = o[q]; it.p = key;
  var ix = []; n.forEach(function (x, i) { if (hbKeyOf(x, B) === key) ix.push(i); });
  n.splice(atStart ? (ix.length ? ix[0] : n.length) : (ix.length ? ix[ix.length - 1] + 1 : n.length), 0, it); return n;
}
function hbStep(id, dir) {   // the ↑ ↓ buttons: one step through the buttons of the same place, then on into the next place
  var list = hbList(), B = hbBlocks(), me = list.filter(function (x) { return x.id === id; })[0]; if (!me) return;
  var k = hbKeyOf(me, B), g = hbGapIdx(k, B), peers = list.filter(function (x) { return hbKeyOf(x, B) === k; }), pos = peers.indexOf(me), j = pos + dir;
  if (j >= 0 && j < peers.length) { var n = list.slice(), a = list.indexOf(me), b = list.indexOf(peers[j]); n[a] = peers[j]; n[b] = me; hbSave(n); }
  else if (dir < 0 && g > 0) hbSave(hbMoveTo(list, id, hbGapKey(g - 1, B), false));
  else if (dir > 0 && g < B.vis.length) hbSave(hbMoveTo(list, id, hbGapKey(g + 1, B), true));
}
function hbDrag(e, id, cell) {
  if (HD || (e.button != null && e.button > 0)) return; e.preventDefault();
  var r = cell.getBoundingClientRect(), gh = cell.cloneNode(true);
  gh.className = "hmc hmGhost"; gh.style.cssText = "position:fixed;left:" + r.left + "px;top:" + r.top + "px;z-index:10020;pointer-events:none;opacity:.9;margin:0;background:var(--panel,#fff);border-radius:999px;box-shadow:0 6px 18px rgba(0,0,0,.35)";
  d.body.appendChild(gh); cell.style.opacity = ".3";
  HD = { id: id, cell: cell, gh: gh, dx: e.clientX - r.left, dy: e.clientY - r.top, key: null, before: null };
  d.addEventListener("pointermove", hbDMove); d.addEventListener("pointerup", hbDEnd); d.addEventListener("pointercancel", hbDStop);
  hbDMove(e);
}
function hbDMove(e) {
  if (!HD) return; HD.gh.style.left = (e.clientX - HD.dx) + "px"; HD.gh.style.top = (e.clientY - HD.dy) + "px";
  var c = s1(), best = null, bd = 1e9; if (!c) return;
  [].forEach.call(c.children, function (g) {
    if (!g.classList.contains("hmG")) return; g.classList.remove("hmOver");
    var r = g.getBoundingClientRect(), dd = e.clientY < r.top ? r.top - e.clientY : e.clientY > r.bottom ? e.clientY - r.bottom : 0; if (dd < bd) { bd = dd; best = g; }
  });
  HD.key = null; HD.before = null;
  if (best) {
    best.classList.add("hmOver"); HD.key = best.getAttribute("data-k");
    var cells = [].filter.call(best.querySelectorAll(".hmc"), function (x) { return x !== HD.cell; });
    for (var j = 0; j < cells.length; j++) { var r2 = cells[j].getBoundingClientRect(); if (e.clientY < r2.top || (e.clientY <= r2.bottom && e.clientX < r2.left + r2.width / 2)) { HD.before = cells[j].getAttribute("data-id"); break; } }
  }
  if (e.clientY < 70) window.scrollBy(0, -14); else if (e.clientY > window.innerHeight - 70) window.scrollBy(0, 14);   // near the screen edge: scroll while dragging
}
function hbDStop() {
  d.removeEventListener("pointermove", hbDMove); d.removeEventListener("pointerup", hbDEnd); d.removeEventListener("pointercancel", hbDStop);
  if (HD) { try { HD.gh.remove(); HD.cell.style.opacity = ""; } catch (x) {} var c = s1(); if (c) [].forEach.call(c.querySelectorAll(".hmOver"), function (g) { g.classList.remove("hmOver"); }); }
  var h = HD; HD = null; return h;
}
function hbDEnd() {
  var h = hbDStop(); if (!h || !h.key) return;
  var list = hbList(), B = hbBlocks(), o = list.filter(function (x) { return x.id === h.id; })[0]; if (!o) return;
  var n = list.filter(function (x) { return x.id !== h.id; }), it = {}; for (var q in o) it[q] = o[q]; it.p = h.key;
  var at = h.before ? n.map(function (x) { return x.id; }).indexOf(h.before) : -1;
  if (at < 0) { var ix = []; n.forEach(function (x, i) { if (hbKeyOf(x, B) === h.key) ix.push(i); }); at = ix.length ? ix[ix.length - 1] + 1 : n.length; }
  n.splice(at, 0, it);
  if (JSON.stringify(n) !== JSON.stringify(list)) hbSave(n); else hbRender();
}
var HFO = window.ResizeObserver ? new ResizeObserver(function (es) { es.forEach(function (e) { var b = e.target, w = Math.round(e.contentRect.width); if (b.__fw !== w) { b.__fw = w; hbFit1(b); } }); }) : null;
function hbFit1(b) {   // the Home button text uses at most 2 lines; if it needs more (or a word is wider than the button) the text gets smaller, down to 11px
  b.style.fontSize = ""; b.style.overflowWrap = "";
  if (!b.offsetWidth) return;
  var tn = null, i; for (i = 0; i < b.childNodes.length; i++) if (b.childNodes[i].nodeType === 3) tn = b.childNodes[i];
  if (!tn) return;
  var fs = parseFloat(getComputedStyle(b).fontSize) || 14;
  function bad() { var r = d.createRange(), tops = {}, n = 0; r.selectNodeContents(tn); [].forEach.call(r.getClientRects(), function (q) { var k = Math.round(q.top); if (!tops[k]) { tops[k] = 1; n++; } }); return n > 2 || b.scrollWidth > b.clientWidth + 1; }
  b.style.overflowWrap = "normal";
  while (bad() && fs > 11) { fs -= 1; b.style.fontSize = fs + "px"; }
  b.style.overflowWrap = "";   // still too long at 11px: a break inside a word is the last resort
}
function hbFit() { [].forEach.call(d.querySelectorAll(".hmG .hb.z-m, .hmG .hb.z-w, .hmG .hb.z-f"), function (b) { if (HFO) HFO.observe(b); hbFit1(b); }); }
window.__hbRender = function () { hbRender(); };
function hbText(it, host) {   // write a text / table block in place (it = null for a new one)
  if (!window.__docs) { alert("Still loading, try again in a moment."); return; }
  var fresh = !it, box = host || d.createElement("div"), c = s1(), id = it ? it.id : "h" + Date.now().toString(36);
  if (fresh) c.insertBefore(box, c.firstChild);
  window.__docs.edit(box, it ? it.v : "", function (body) {
    if (body === null) { if (fresh) box.remove(); setTimeout(hbRender, 0); return; }
    if (!body) { alert("Write something first."); return Promise.resolve(false); }
    if (body.length > 8000) { alert("Too long for one block. Split it into two."); return Promise.resolve(false); }
    var n = hbList().slice(), x = { id: id, i: "", l: "Text", t: "text", v: body, nt: 0, p: it ? it.p : "top", z: "f" };
    var at = n.map(function (y) { return y.id; }).indexOf(x.id); if (at >= 0) n[at] = x; else n.unshift(x);
    return hbSave(n);
  }, function () { if (fresh) box.remove(); hbRender(); }, it ? function () { hbSave(hbList().filter(function (y) { return y.id !== id; })); } : null);
  box.scrollIntoView({ block: "nearest" });
}
function hbPick() {   // several files / folders -> several buttons in one go
  if (!window.__pickMany) { alert("Still loading, try again in a moment."); return; }
  window.__pickMany(function (items) {
    var add = items.map(function (x, k) { return { id: "h" + Date.now().toString(36) + k, i: x.i, l: x.l, t: "url", v: x.v, nt: 0, p: x.p, z: x.z }; }), n = add.concat(hbList());
    if (n.length > 100) { alert("Too many buttons (100 is the most)."); return Promise.resolve(false); }
    return hbSave(n);
  });
}
var HPV = 0;
var HSEL = {}, HLOOK = null;
function hbMulti() {   // the bar for several selected buttons: move, resize, copy / paste a look, delete
  var ids = Object.keys(HSEL).filter(function (i) { return hbList().some(function (x) { return x.id === i; }); }), bar = d.getElementById("hbMulti");
  if (!HEDIT || !ids.length) { if (bar) bar.remove(); if (!HEDIT) HSEL = {}; return; }
  if (!bar) { bar = d.createElement("div"); bar.id = "hbMulti"; bar.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:16px;z-index:9999;max-width:96vw;display:flex;gap:6px;flex-wrap:wrap;align-items:center;justify-content:center;padding:10px 14px;border-radius:16px;background:var(--panel,#fff);color:var(--text,#000);border:2px solid var(--accent,#c9a0ff);box-shadow:0 6px 24px rgba(0,0,0,.4)"; d.body.appendChild(bar); }
  var PL = [["top", "Top of Home"], ["a:nStripBox", "Under Latest notes"], ["a:nPins", "Under Pinned"], ["a:nOpen", "Under the Notes card"], ["a:nSyl", "Under Topics"], ["end", "Bottom"]], one = ids.length === 1;
  function op(l, v) { return '<option value="' + v + '">' + l + "</option>"; }
  bar.innerHTML = "<b>" + ids.length + " selected</b><select id=\"hbmP\" aria-label=\"Move\"><option value=\"\">Move to…</option>" + PL.map(function (p) { return op(p[1], p[0]); }).join("") + '</select><select id="hbmZ" aria-label="Size"><option value="">Size…</option>' + op("Small", "s") + op("Medium", "m") + op("Wide", "w") + op("Full width", "f") + "</select>" +
    '<button type="button" data-m="copy"' + (one ? "" : " disabled") + '>📋 Copy look</button><button type="button" data-m="paste"' + (HLOOK ? "" : " disabled") + '>📌 Paste look</button><button type="button" data-m="look">🎨 Edit look…</button><button type="button" data-m="del">🗑 Delete</button><button type="button" data-m="all">☑ All</button><button type="button" data-m="x">✕ Clear</button>';
  [].forEach.call(bar.querySelectorAll("button,select"), function (e) { e.style.cssText = "margin:0;padding:6px 12px;border:1.5px solid var(--line,#ccc);border-radius:999px;background:var(--panel,#fff);color:inherit;font:600 13px system-ui,sans-serif;cursor:pointer"; });
  function upd(fn) { var n = hbList().map(function (x) { return HSEL[x.id] ? fn(x) : x; }); return hbSave(n); }
  bar.onchange = function (e) {
    if (e.target.id === "hbmP" && e.target.value) { var v = e.target.value; upd(function (x) { return Object.assign({}, x, { p: v }); }).then(function () { hbMulti(); }); }
    if (e.target.id === "hbmZ" && e.target.value) { var z = e.target.value; upd(function (x) { return x.t === "text" ? x : Object.assign({}, x, { z: z }); }).then(function () { hbMulti(); }); }
  };
  bar.onclick = function (e) {
    var b = e.target.closest("button"), k = b && b.getAttribute("data-m"); if (!k) return;
    if (k === "copy") { var s = hbList().filter(function (x) { return HSEL[x.id]; })[0]; HLOOK = { c: s.c || "", st: s.st || "", sh: s.sh || "", lk: s.lk || "" }; hbMulti(); b = d.querySelector('#hbMulti [data-m="paste"]'); if (b) b.textContent = "📌 Paste look ✓ copied"; }
    else if (k === "paste" && HLOOK) upd(function (x) { return x.t === "text" ? x : Object.assign({}, x, HLOOK); });
    else if (k === "look") { var first = hbList().map(function (x) { return x.id; }).filter(function (i) { return HSEL[i]; }); hbEditor(hbList().map(function (x) { return x.id; }).indexOf(first[0]), first); }
    else if (k === "del") { if (confirm("Delete " + ids.length + " button" + (ids.length > 1 ? "s" : "") + "?")) hbSave(hbList().filter(function (x) { return !HSEL[x.id]; })).then(function () { HSEL = {}; hbMulti(); }); }
    else if (k === "all") { hbList().forEach(function (x) { HSEL[x.id] = 1; }); hbRender(); }
    else if (k === "x") { HSEL = {}; hbRender(); }
  };
}
function hbCol(v) { v = String(v || ""); return v.charAt(0) === "@" ? "var(--" + v.slice(1) + ")" : v; }   // @accent etc. follow the theme
function lkParse(s) { var o = {}; String(s || "").split(";").forEach(function (p) { var k = p.split("="); if (k[0] && k[1] !== undefined && k[1] !== "") o[k[0]] = k[1]; }); return o; }
function hbLook(b, it, ic) {   // every button look option, as plain CSS (no animation, so no lag)
  b.classList.add.apply(b.classList, ["hb"].concat(it.st || it.c ? ["hs-" + (it.st || "soft")] : [], it.sh ? ["hsh-" + it.sh] : []));
  if (it.c) b.style.setProperty("--hc", hbCol(it.c));
  var k = lkParse(it.lk), S = function (p, v) { b.style.setProperty(p, v, "important"); };
  if (k.bg) S("background-color", hbCol(k.bg));
  if (k.bp === "dots") { S("background-image", "radial-gradient(rgba(0,0,0,.22) 1.6px,transparent 1.7px)"); S("background-size", "11px 11px"); }
  else if (k.bp === "stripes") { S("background-image", "repeating-linear-gradient(45deg,rgba(255,255,255,.22) 0 8px,transparent 8px 16px)"); }
  else if (k.bp === "grid") { S("background-image", "linear-gradient(rgba(0,0,0,.14) 1px,transparent 1px),linear-gradient(90deg,rgba(0,0,0,.14) 1px,transparent 1px)"); S("background-size", "14px 14px"); }
  if (k.tc) S("color", hbCol(k.tc));
  if (k.fs) S("font-size", { s: "13px", m: "15px", l: "18px", x: "23px", h: "30px" }[k.fs] || "15px");
  if (k.fw) S("font-weight", { n: "400", b: "700", h: "900" }[k.fw] || "700");
  if (k.fi) S("font-style", "italic");
  if (k.tt) S("text-transform", "uppercase"), S("letter-spacing", ".05em");
  if (k.al) { S("justify-content", { l: "flex-start", c: "center", r: "flex-end" }[k.al] || "flex-start"); S("text-align", { l: "left", c: "center", r: "right" }[k.al] || "left"); }
  if (k.bw !== undefined || k.bc || k.bs) S("border", ({ 0: 0, 1: 1, 2: 2, 3: 3.5, 4: 6 }[k.bw === undefined ? 2 : k.bw]) + "px " + (k.bs || "solid") + " " + (hbCol(k.bc) || "var(--hc,var(--accent,#c9a0ff))"));
  if (k.shd) S("box-shadow", { n: "none", soft: "0 2px 8px rgba(0,0,0,.28)", strong: "0 8px 20px rgba(0,0,0,.5)", glow: "0 0 14px var(--hc,var(--accent,#c9a0ff))", d3: "0 4px 0 var(--hc,var(--accent,#c9a0ff))", inner: "inset 0 0 12px rgba(0,0,0,.35)" }[k.shd] || "none");
  if (k.pd) S("padding", { c: "3px 9px", r: "14px 20px", x: "24px 30px" }[k.pd] || "6px 12px");
  if (k.ip === "t") { S("flex-direction", "column"); S("text-align", "center"); S("justify-content", "center"); S("gap", "4px"); }
  if (k.hv) b.classList.add("hv-" + k.hv);
  if (ic && k.is && ic.tagName !== "IMG") ic.style.fontSize = { s: "14px", m: "18px", l: "26px", x: "36px", h: "52px" }[k.is] || "18px";
}
function hbRender() {
  setTimeout(hbMulti, 0);
  var c = s1(); if (!c || HD || (window.__docs && window.__docs.busy())) return;
  [].slice.call(c.children).forEach(function (x) { if (x.classList.contains("hmG") || x.id === "hmB" || x.id === "hmBar") x.remove(); });
  var adm = !!adminPin(), list = hbList(); if (!adm) HEDIT = false;
  var B = hbBlocks(), groups = {}, keys = [], editing = HEDIT && adm;
  for (var gi = 0; gi <= B.vis.length; gi++) { var kk = hbGapKey(gi, B); if (keys.indexOf(kk) < 0) keys.push(kk); }
  list.forEach(function (it, i) { var k = hbKeyOf(it, B); (groups[k] = groups[k] || []).push(i); });
  keys.forEach(function (k) {
    var idx = groups[k] || []; if (!idx.length && !editing) return;
    var g = d.createElement("div"); g.className = "hmG g-home" + (editing ? " hmE" : ""); g.__g = 1; g.setAttribute("data-k", k);
    if (!idx.length) { var dz = d.createElement("span"); dz.className = "hmd"; dz.textContent = "⬇ drop a button here"; g.appendChild(dz); }
    idx.forEach(function (i, pos) {
      var it = list[i], cell = d.createElement("span"), b = d.createElement("button"), ic = d.createElement("span");
      var z = hbZ(it); cell.className = "hmc z-" + z; cell.setAttribute("data-id", it.id); b.type = "button"; b.className = "z-" + z; ic.textContent = it.i || "🔗";
      var pv = it.t === "item" && !it.nt ? d.querySelector('#opts button.opt[data-oid="' + String(it.v).replace(/"/g, "") + '"] img.thumb') : null;
      if (pv && pv.getAttribute("src") && !pv.hidden) { ic = d.createElement("img"); ic.className = "hpv pv-" + (it.pv || "m"); ic.alt = ""; ic.src = pv.getAttribute("src"); b.classList.add("hp"); }
      else if (it.t === "item" && !it.nt && HPV < 4) { HPV++; setTimeout(hbRender, 1500); }   // the pictures may still be loading
      hbLook(b, it, ic); b.appendChild(ic); b.appendChild(d.createTextNode(it.l)); b.title = it.l;
      b.onclick = function () { if (!HEDIT) runHome(it); };
      if (editing) {
        var hd = d.createElement("button"); hd.type = "button"; hd.className = "hbh"; hd.textContent = "⠿"; hd.title = "Drag to move"; hd.setAttribute("aria-label", "Drag to move"); hd.onpointerdown = function (e) { hbDrag(e, it.id, cell); }; cell.appendChild(hd);
        var ck = d.createElement("input"); ck.type = "checkbox"; ck.className = "hbsel"; ck.title = "Select (then use the bar at the bottom)"; ck.checked = !!HSEL[it.id]; ck.onchange = function () { if (ck.checked) HSEL[it.id] = 1; else delete HSEL[it.id]; hbMulti(); }; cell.appendChild(ck);
      }
      if (it.t === "text") {
        cell.className = "hmc z-f hmtx"; cell.style.cssText = "flex:1 0 100%;width:100%"; b = d.createElement("div"); b.className = "nsyl"; b.style.cssText = "width:100%;text-align:left"; if (window.__docs) b.innerHTML = window.__docs.html(it.v); else b.textContent = it.v;
        if (adm && !editing) { var te = d.createElement("button"); te.type = "button"; te.className = "nlkb"; te.textContent = "✏️ Edit"; te.onclick = function () { hbText(it, cell); };
          var bar = d.createElement("div"); bar.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"; bar.appendChild(te);
          [["↑ Up", function () { hbStep(it.id, -1); }], ["↓ Down", function () { hbStep(it.id, 1); }], ["⠿ Drag", function () { HEDIT = true; hbRender(); }], ["🗑 Delete", function () { if (confirm("Delete this block?")) hbSave(hbList().filter(function (y) { return y.id !== it.id; })); }]].forEach(function (a) { var x = d.createElement("button"); x.type = "button"; x.className = "nlkb"; x.textContent = a[0]; x.onclick = a[1]; bar.appendChild(x); });
          b.appendChild(bar); }
      }
      cell.appendChild(b);
      if (editing) {
        cell.classList.add("hed"); var e = d.createElement("span"); e.className = "hbe";
        function mk(txt, fn, dis) { var x = d.createElement("button"); x.type = "button"; x.textContent = txt; x.disabled = !!dis; x.onclick = fn; e.appendChild(x); }
        var gx = keys.indexOf(k);
        mk("↑", function () { hbStep(it.id, -1); }, pos === 0 && gx === 0); mk("↓", function () { hbStep(it.id, 1); }, pos === idx.length - 1 && gx === keys.length - 1);
        if (it.t === "item" && !it.nt) { var ps = d.createElement("select"); ps.setAttribute("aria-label", "Preview size"); ps.title = "Preview picture size"; ps.innerHTML = [["s", "Small"], ["m", "Medium"], ["b", "Big"]].map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === (it.pv || "m") ? " selected" : "") + ">Preview: " + x[1] + "</option>"; }).join(""); ps.onchange = function () { var n = list.slice(); n[i] = {}; for (var q in it) n[i][q] = it[q]; n[i].pv = ps.value; hbSave(n); }; e.appendChild(ps); }
        if (it.t !== "text") { var sz = d.createElement("select"); sz.setAttribute("aria-label", "Size"); sz.title = "Size"; sz.innerHTML = HZ.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === z ? " selected" : "") + ">" + x[1] + "</option>"; }).join(""); sz.onchange = function () { var n = list.slice(); n[i] = {}; for (var q in it) n[i][q] = it[q]; n[i].z = sz.value; hbSave(n); }; e.appendChild(sz); }
        mk("✏️", function () { if (it.t === "text") hbText(it, cell); else hbEditor(i); });
        mk("✕", function () { if (confirm("Remove the button “" + it.l + "”?")) { var n = list.slice(); n.splice(i, 1); hbSave(n); } });
        cell.appendChild(e);
      }
      g.appendChild(cell);
    });
    hbPlace(g, k, c);
  });
  if (adm) {   // the two small admin buttons sit at the bottom of Home, so they never push the other parts down
    var bar2 = d.createElement("div"); bar2.id = "hmBar"; bar2.className = "hbar g-home"; bar2.__g = 1; bar2.style.order = 9;
    var sm = d.createElement("small"); sm.textContent = editing ? "🧩 Drag ⠿ to move a button, or press ↑ ↓" : "🧩 Home buttons"; bar2.appendChild(sm);
    var sv = d.createElement("button"); sv.type = "button"; sv.textContent = "👁 Student view"; sv.title = "Hide every editor, like a student sees it"; sv.onclick = svEnter; bar2.appendChild(sv);
    var add = d.createElement("button"); add.type = "button"; add.className = "p"; add.textContent = "➕ Add button"; add.onclick = function () { hbEditor(-1); };
    var ed = d.createElement("button"); ed.type = "button"; ed.textContent = HEDIT ? "✔ Done editing" : "✏️ Edit buttons"; ed.onclick = function () { HEDIT = !HEDIT; hbRender(); };
    var tx = d.createElement("button"); tx.type = "button"; tx.textContent = "➕ Add text / table"; tx.onclick = function () { hbText(null); };
    var pk = d.createElement("button"); pk.type = "button"; pk.textContent = "📂 Add from Notes"; pk.onclick = hbPick;
    bar2.appendChild(add); bar2.appendChild(pk); bar2.appendChild(tx); bar2.appendChild(ed); c.appendChild(bar2);
  }
  hbFit();
}
async function hbSave(list) {
  var p = adminPin(); if (!p) { alert("Open the admin page once in this tab (it asks the admin PIN), then try again."); return false; }
  var old = HB; HB = list; hbRender();
  try {
    var r = await (await fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "home", pin: p, items: list }) })).json();
    if (r && r.error === "pin") { try { sessionStorage.removeItem("pin"); } catch (e) {} throw new Error("Wrong PIN"); }
    if (!r || !r.ok) throw new Error("The Google script does not have the Home buttons part yet (put the new code.gs in Apps Script and deploy a New version)");
    var back = r.items || list, stale = list.some(function (x) { var y = back.filter(function (q) { return q.id === x.id; })[0]; return y && ((x.z && y.z !== x.z) || (x.p && y.p !== x.p)); });
    if (stale) {   // the Google script is an OLD version: it throws away the size / place, so the button would jump back after a reload
      HB = list; if (!window.__hbStale) { window.__hbStale = 1; alert("Saved, but your Google script is the OLD version, so the button's size/place is NOT stored and will jump back when you reload.\n\nFix: open Apps Script, paste the new code.gs, then Deploy > Manage deployments > pencil > Version: New version > Deploy."); }
    } else HB = back;
    try { localStorage.setItem(HK, JSON.stringify(HB)); } catch (e) {} hbRender(); return true;
  } catch (e) { HB = old; hbRender(); alert("Could not save: " + (e && e.message || e)); return false; }
}
function hbEditor(idx, bulk) {
  var cur = idx >= 0 ? hbList()[idx] : { i: "", l: "", t: "item", v: "", nt: 0 };
  var m = d.createElement("div"); m.className = "modal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true");
  if (!d.getElementById("hbPcss")) { var st0 = d.createElement("style"); st0.id = "hbPcss"; st0.textContent = ".hbpw{display:grid;grid-template-columns:minmax(230px,300px) 1fr;gap:22px}@media(max-width:760px){.hbpw{grid-template-columns:1fr}}.hbpl{position:sticky;top:0;align-self:start;padding:14px;border-radius:14px;background:color-mix(in srgb,var(--text,#000) 6%,transparent)}.hbtabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}.hbtabs button,.hbpn .hbps button,.hbpn [data-rc]{margin:0;padding:7px 14px;border:1.5px solid var(--line,#ccc);border-radius:999px;background:var(--panel,#fff);color:inherit;font:600 13px system-ui,sans-serif;cursor:pointer}.hbtabs button.on{background:var(--accent,#c9a0ff);border-color:var(--accent,#c9a0ff);color:var(--onacc,#fff)}.hbpn[hidden]{display:none}.hbgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px}.hbgrid label,.hbpn>label{font-size:12px;font-weight:700;opacity:.75;display:block;margin:0 0 3px}.hbgrid select,.hbgrid input[type=text]{width:100%;box-sizing:border-box}.hbps{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}.hbpn h4{margin:14px 0 6px;font-size:13px;opacity:.7}"; d.head.appendChild(st0); }
  m.innerHTML = '<div class="mbox" style="text-align:left;max-height:94vh;overflow:auto;width:min(1020px,97vw);max-width:none;padding:22px 28px;box-sizing:border-box"><h3 style="margin:0 0 12px">' + (idx >= 0 ? "✏️ Button properties" : "➕ New button") + '</h3><div class="hbpw"><div class="hbpl"><div class="tiny" style="margin:0 0 8px">Live preview</div><div class="hmG"><div class="hmc z-w" id="hbPvw" style="flex:1 0 100%"></div></div><div class="tiny" style="margin-top:10px">Everything you change shows here first.</div></div><div class="hbpr"><div class="hbtabs"><button type="button" data-tab="g" class="on">General</button><button type="button" data-tab="l">Look</button><button type="button" data-tab="t">Text &amp; icon</button><button type="button" data-tab="e">Size &amp; effects</button></div>' +
    '<div class="hbpn" data-pn="g"><label for="hbI">Icon (an emoji)</label><input id="hbI" maxlength="8" placeholder="e.g. 📄"><label for="hbL">Name on the button</label><input id="hbL" maxlength="40" placeholder="e.g. Math cover page"><label for="hbT">What does it open?</label><select id="hbT"><option value="item">A ready-made file / cover page (from Tools)</option><option value="file">Files / folders from Notes</option><option value="url">A page, HTML file or link</option><option value="go">A tab of this site</option><option value="tool">A tool</option><option value="ai">The AI chat</option></select><div id="hbV"></div></div>' +
    '<div class="hbpn" data-pn="l" hidden><h4 style="margin-top:0">Ready-made looks (tap one, then change anything)</h4><div class="hbps" id="hbPs"></div><div class="hbgrid">' + '<div><label for="hbSt">Style</label><select id="hbSt"><option value="">Normal</option><option value="soft">Soft colour fill</option><option value="solid">Solid colour</option><option value="grad">Colour gradient</option><option value="out">Outline only</option><option value="glow">Glowing</option><option value="text">Just text</option></select></div>' + '<div><label for="hbSh">Shape</label><select id="hbSh"><option value="">Rounded</option><option value="p">Pill</option><option value="s">Square corners</option></select></div>' + '<div><label>Background colour</label><div style="display:flex;gap:6px;align-items:center"><input type="color" id="hbBg" value="#888888" data-on="" style="width:60px;height:38px;padding:0;border:0;background:none;cursor:pointer"><select id="hbBgT" title="Colour that follows the theme"><option value="">Custom</option><option value="accent">Theme: accent</option><option value="text">Theme: text</option><option value="panel">Theme: panel</option><option value="muted">Theme: muted</option><option value="ok">Theme: green</option><option value="bad">Theme: red</option></select><button type="button" data-rc="hbBg">None</button></div></div>' + '<div><label>Border colour</label><div style="display:flex;gap:6px;align-items:center"><input type="color" id="hbBc" value="#888888" data-on="" style="width:60px;height:38px;padding:0;border:0;background:none;cursor:pointer"><select id="hbBcT" title="Colour that follows the theme"><option value="">Custom</option><option value="accent">Theme: accent</option><option value="text">Theme: text</option><option value="panel">Theme: panel</option><option value="muted">Theme: muted</option><option value="ok">Theme: green</option><option value="bad">Theme: red</option></select><button type="button" data-rc="hbBc">None</button></div></div>' + '<div><label for="hbBw">Border thickness</label><select id="hbBw"><option value="">Default</option><option value="0">None</option><option value="1">Thin</option><option value="2">Medium</option><option value="3">Thick</option><option value="4">Very thick</option></select></div>' + '<div><label for="hbBs">Border line</label><select id="hbBs"><option value="">Solid</option><option value="dashed">Dashed</option><option value="dotted">Dotted</option><option value="double">Double</option></select></div>' + '<div><label for="hbShd">Shadow</label><select id="hbShd"><option value="">Default</option><option value="n">None</option><option value="soft">Soft</option><option value="strong">Strong</option><option value="glow">Colour glow</option><option value="d3">3D edge</option><option value="inner">Inside shadow</option></select></div>' + '<div><label for="hbBp">Pattern</label><select id="hbBp"><option value="">None</option><option value="dots">Dots</option><option value="stripes">Stripes</option><option value="grid">Grid</option></select></div>' + '</div><h4>Main colour</h4><div id="hbCs" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"></div></div>' +
    '<div class="hbpn" data-pn="t" hidden><div class="hbgrid">' + '<div><label for="hbFs">Text size</label><select id="hbFs"><option value="">Normal</option><option value="s">Small</option><option value="m">Medium</option><option value="l">Large</option><option value="x">Extra large</option><option value="h">Huge</option></select></div>' + '<div><label for="hbFw">Text weight</label><select id="hbFw"><option value="">Normal</option><option value="n">Light</option><option value="b">Bold</option><option value="h">Extra bold</option></select></div>' + '<div><label>Text colour</label><div style="display:flex;gap:6px;align-items:center"><input type="color" id="hbTc" value="#888888" data-on="" style="width:60px;height:38px;padding:0;border:0;background:none;cursor:pointer"><select id="hbTcT" title="Colour that follows the theme"><option value="">Custom</option><option value="accent">Theme: accent</option><option value="text">Theme: text</option><option value="panel">Theme: panel</option><option value="muted">Theme: muted</option><option value="ok">Theme: green</option><option value="bad">Theme: red</option></select><button type="button" data-rc="hbTc">None</button></div></div>' + '<div><label for="hbAl">Text position</label><select id="hbAl"><option value="">Default</option><option value="l">Left</option><option value="c">Centre</option><option value="r">Right</option></select></div>' + '<div><label for="hbIs">Icon size</label><select id="hbIs"><option value="">Normal</option><option value="s">Small</option><option value="m">Medium</option><option value="l">Large</option><option value="x">Extra large</option><option value="h">Huge</option></select></div>' + '<div><label for="hbIp">Icon position</label><select id="hbIp"><option value="">Beside the name</option><option value="t">Above the name</option></select></div>' + '<div><label>Style</label><label style="display:flex;gap:6px;align-items:center;font-weight:400"><input type="checkbox" id="hbFi" style="width:auto;margin:0"> Italic</label><label style="display:flex;gap:6px;align-items:center;font-weight:400"><input type="checkbox" id="hbTt" style="width:auto;margin:0"> CAPITALS</label></div></div></div>' +
    '<div class="hbpn" data-pn="e" hidden><div class="hbgrid">' + '<div><label for="hbZ">Button size</label><select id="hbZ"><option value="s">Small (a little pill)</option><option value="m">Medium (3 in a row)</option><option value="w">Wide (2 in a row)</option><option value="f">Full width (big, like the Notes card)</option></select></div>' + '<div><label for="hbPd">Spacing inside</label><select id="hbPd"><option value="">Normal</option><option value="c">Compact</option><option value="r">Roomy</option><option value="x">Very roomy</option></select></div>' + '<div><label for="hbHv">When you hover or touch</label><select id="hbHv"><option value="">Nothing</option><option value="lift">Lift up</option><option value="grow">Grow a little</option><option value="tilt">Tilt</option><option value="glow">Glow</option></select></div>' + '</div></div>' +
    (idx < 0 ? '<div class="tiny" style="margin-top:12px">The new button appears at the very top of Home. Then drag it (or press ↑ ↓) in ✏️ Edit buttons to put it where you want.</div>' : '') +
    '</div></div><div class="errmsg hidden" id="hbE"></div><div style="margin-top:14px"><button class="p" id="hbS" type="button" style="padding:12px 26px">Save</button> <button class="s" id="hbX" type="button" style="padding:12px 26px">Cancel</button></div></div>';
  d.body.appendChild(m);
  var q = function (i) { return m.querySelector("#" + i); };
  function opts(list, sel) { return list.map(function (x) { return '<option value="' + E(x[0]) + '"' + (x[0] === sel ? " selected" : "") + '>' + E(x[1]) + '</option>'; }).join(""); }
  function paintV() {
    var t = q("hbT").value, h = "", same = cur.t === t;
    if (t === "item") { var L = toolsList(); if (same && cur.v && !L.some(function (x) { return x[0] === cur.v; })) L.push([cur.v, "(missing) " + cur.v]); h = '<label for="hbPvs">Preview size</label><select id="hbPvs"' + ">" + [["s", "Small"], ["m", "Medium"], ["b", "Big"]].map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === (cur.pv || "m") ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + '</select><label style="display:flex;gap:8px;align-items:center;margin:8px 0"><input type="checkbox" id="hbPv" style="width:auto;margin:0"' + (cur.t === "item" && cur.nt ? "" : " checked") + '> <span>Show the preview picture on the button</span></label><label for="hbVv">Which file?</label><select id="hbVv">' + (L.length ? opts(L, same ? cur.v : "") : '<option value="">(no files in Tools yet)</option>') + '</select><div class="tiny">New cover pages are added in Tools with “✏️ Edit list” → “➕ Add to list”, then put here.</div>'; }
    else if (t === "url") h = '<label for="hbVv">Page address</label><input id="hbVv" placeholder="mypage.html or https://…"><label style="display:flex;gap:8px;align-items:flex-start;margin-top:8px"><input type="checkbox" id="hbNt" style="width:auto;margin:3px 0 0"> <span>Open in a new browser tab (use this for Google Forms and other sites that cannot open inside this site)</span></label>';
    else if (t === "go") h = '<label for="hbVv">Which tab?</label><select id="hbVv">' + opts(GO_NAMES, same ? cur.v : "") + '</select>';
    else if (t === "tool") h = '<label for="hbVv">Which tool?</label><select id="hbVv">' + opts(TOOL_NAMES, same ? cur.v : "") + '</select>';
    else h = '<div class="tiny" style="margin-top:6px">Opens the AI chat full screen.</div>';
    q("hbV").innerHTML = h;
    if (t === "url" && same) { q("hbVv").value = cur.v || ""; q("hbNt").checked = !!cur.nt; }
  }
  var col = cur.c || "";
  function paintC() { q("hbCs").innerHTML = [["", "No colour"], ["#e53935", "Red"], ["#fb8c00", "Orange"], ["#fdd835", "Yellow"], ["#43a047", "Green"], ["#00acc1", "Teal"], ["#1e88e5", "Blue"], ["#8e24aa", "Purple"], ["#d81b60", "Pink"], ["#546e7a", "Grey"], ["@accent", "Theme: accent"], ["@text", "Theme: text"], ["@ok", "Theme: green"], ["@bad", "Theme: red"], ["@muted", "Theme: muted"]].map(function (c) { return '<button type="button" class="hbcw" data-c="' + c[0] + '" title="' + c[1] + '" style="min-width:38px;height:38px;border-radius:50%;padding:0;margin:0;border:3px solid ' + (c[0] === col ? "var(--text,#000)" : "transparent") + ";background:" + (hbCol(c[0]) || "var(--panel)") + ';font-size:10px">' + (c[0] ? (c[0].charAt(0) === "@" ? "T" : "") : "∅") + "</button>"; }).join("") + '<label style="display:flex;align-items:center;gap:6px;margin:0;font-size:13px"><input type="color" id="hbCc" value="' + (/^#[0-9a-f]{6}$/i.test(col) ? col : "#1e88e5") + '" style="width:48px;height:34px;padding:0;border:0;background:none;cursor:pointer"> any colour</label>'; }
  q("hbCs").onclick = function (e) { var b = e.target.closest("button"); if (b) { col = b.getAttribute("data-c"); if (col && !q("hbSt").value) q("hbSt").value = "soft"; paintC(); } };
  q("hbCs").onchange = function (e) { if (e.target.id === "hbCc") { col = e.target.value; if (!q("hbSt").value) q("hbSt").value = "soft"; paintC(); } };
  q("hbSt").value = cur.st || ""; q("hbSh").value = cur.sh || ""; paintC();
  q("hbI").value = cur.i || ""; q("hbL").value = cur.l || ""; q("hbZ").value = hbZ(cur); q("hbT").value = cur.t; paintV();
  q("hbT").onchange = function () { if (q("hbT").value === "file") { m.remove(); hbPick(); } else paintV(); };
  var LKC = [["bg", "hbBg", 1], ["bc", "hbBc", 1], ["tc", "hbTc", 1], ["bw", "hbBw"], ["bs", "hbBs"], ["shd", "hbShd"], ["bp", "hbBp"], ["fs", "hbFs"], ["fw", "hbFw"], ["al", "hbAl"], ["is", "hbIs"], ["ip", "hbIp"], ["pd", "hbPd"], ["hv", "hbHv"]];
  function setLook(k) {
    LKC.forEach(function (c) { var e = q(c[1]), v = k[c[0]] || ""; if (c[2]) { var th = q(c[1] + "T"), hx = /^#[0-9a-fA-F]{6}$/.test(v); e.value = hx ? v : "#888888"; e.setAttribute("data-on", hx ? "1" : ""); th.value = v.charAt(0) === "@" ? v.slice(1) : ""; } else e.value = v; });
    q("hbFi").checked = !!k.fi; q("hbTt").checked = !!k.tt;
  }
  function lkStr() {
    var o = []; LKC.forEach(function (c) { var e = q(c[1]); if (c[2]) { var tv = q(c[1] + "T").value; if (tv) o.push(c[0] + "=@" + tv); else if (e.getAttribute("data-on") === "1") o.push(c[0] + "=" + e.value); } else if (e.value !== "") o.push(c[0] + "=" + e.value); });
    if (q("hbFi").checked) o.push("fi=1"); if (q("hbTt").checked) o.push("tt=1"); return o.join(";");
  }
  function pvUpdate() {
    var host = q("hbPvw"), z = q("hbZ").value, it0 = { c: col, st: q("hbSt").value, sh: q("hbSh").value, lk: lkStr() }, b = d.createElement("button"), ic = d.createElement("span");
    host.className = "hmc z-" + z; b.type = "button"; b.className = "z-" + z; ic.textContent = q("hbI").value.trim() || "🔗";
    hbLook(b, it0, ic); b.appendChild(ic); b.appendChild(d.createTextNode(q("hbL").value.trim() || "Your button")); host.innerHTML = ""; host.appendChild(b);
  }
  var PS = [["✨ Neon", { c: "#00e5ff", st: "glow", lk: "bg=#101020;tc=#00e5ff;bw=2;shd=glow;fw=b;hv=glow" }], ["🏷️ Sticker", { c: "#fdd835", st: "solid", sh: "p", lk: "tc=#222222;bw=3;bc=#222222;shd=d3;fw=h;hv=lift" }], ["🍬 Candy", { c: "#d81b60", st: "grad", sh: "p", lk: "fw=b;shd=soft;hv=grow" }], ["🌑 Dark glass", { c: "#546e7a", st: "soft", lk: "bg=#1b1f2a;tc=#ffffff;bw=1;shd=soft" }], ["🚨 Alert", { c: "#e53935", st: "solid", lk: "fw=h;tt=1;shd=strong;hv=tilt" }], ["📓 Notebook", { c: "#1e88e5", st: "out", lk: "bs=dashed;bw=2;bp=dots;fs=l" }], ["🟩 Tile", { c: "#43a047", st: "soft", sh: "s", lk: "ip=t;is=h;al=c;pd=r;fw=b;hv=lift" }], ["📝 Plain link", { st: "text", lk: "fw=b" }], ["↺ Reset", {}]];
  q("hbPs").innerHTML = PS.map(function (p, k) { return '<button type="button" data-ps="' + k + '">' + p[0] + "</button>"; }).join("");
  setLook(lkParse(cur.lk));
  m.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.hasAttribute("data-tab")) { [].forEach.call(m.querySelectorAll("[data-tab]"), function (x) { x.classList.toggle("on", x === b); }); [].forEach.call(m.querySelectorAll("[data-pn]"), function (x) { x.hidden = x.getAttribute("data-pn") !== b.getAttribute("data-tab"); }); }
    else if (b.hasAttribute("data-rc")) { var ce = q(b.getAttribute("data-rc")); ce.setAttribute("data-on", ""); ce.value = "#888888"; q(b.getAttribute("data-rc") + "T").value = ""; }
    else if (b.hasAttribute("data-ps")) { var p = PS[+b.getAttribute("data-ps")][1]; col = p.c || ""; q("hbSt").value = p.st || ""; q("hbSh").value = p.sh || ""; setLook(lkParse(p.lk)); paintC(); }
    setTimeout(pvUpdate, 0);
  });
  m.addEventListener("input", function (e) { if (e.target.type === "color") { e.target.setAttribute("data-on", "1"); var ts = q(e.target.id + "T"); if (ts) ts.value = ""; } setTimeout(pvUpdate, 0); });
  m.addEventListener("change", function () { setTimeout(pvUpdate, 0); });
  if (bulk) { m.querySelector("h3").textContent = "🎨 Look of " + bulk.length + " buttons (changes only the look, not names or targets)"; m.querySelector("[data-tab=g]").hidden = true; m.querySelector("[data-pn=g]").hidden = true; m.querySelector("[data-tab=l]").click(); }
  pvUpdate();
  function bad(t) { var e = q("hbE"); e.textContent = t; e.classList.remove("hidden"); }
  q("hbX").onclick = function () { m.remove(); };
  m.addEventListener("click", function (e) { if (e.target === m) m.remove(); });
  q("hbS").onclick = async function () {
    if (bulk) { var lookv = { c: col, st: q("hbSt").value, sh: q("hbSh").value, lk: lkStr() }, nb = hbList().map(function (x) { return bulk.indexOf(x.id) >= 0 && x.t !== "text" ? Object.assign({}, x, lookv) : x; }); this.disabled = true; this.textContent = "Saving…"; if (await hbSave(nb)) m.remove(); else { this.disabled = false; this.textContent = "Save"; } return; }
    var t = q("hbT").value, l = q("hbL").value.trim(), v = q("hbVv") ? q("hbVv").value.trim() : ""; if (t === "url") v = hbUrl(v);
    if (!l) { bad("Please type the name of the button."); q("hbL").focus(); return; }
    if (t !== "ai" && !v) { bad(t === "url" ? "Please type the page address." : "Please choose something to open."); return; }
    if (t === "url" && /^\s*(javascript|data|vbscript):/i.test(v)) { bad("This kind of address is not allowed."); return; }
    var it = { id: idx >= 0 ? cur.id : "h" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), i: q("hbI").value.trim(), l: l, t: t, v: t === "ai" ? "" : v, pv: t === "item" && q("hbPvs") ? q("hbPvs").value : "", nt: t === "url" && q("hbNt").checked ? 1 : (t === "item" && q("hbPv") && !q("hbPv").checked ? 1 : 0), c: col, st: q("hbSt").value, sh: q("hbSh").value, lk: lkStr(), p: idx >= 0 ? (cur.p || "a:nOpen") : "top", z: q("hbZ").value };
    var n = hbList().slice(); if (idx >= 0) n[idx] = it; else n.unshift(it);
    if (n.length > 100) { bad("Too many buttons (100 is the most)."); return; }
    this.disabled = true; this.textContent = "Saving…";
    if (await hbSave(n)) m.remove(); else { this.disabled = false; this.textContent = "Save"; }
  };
  setTimeout(function () { try { q("hbL").focus(); } catch (e) {} }, 40);
}
/* ===== TOOLS FOLDERS: group files of the Tools list ("Ready-made files") into folders, e.g. "Deleted" for last semester's files.
   Admin: ✏️ Edit list -> 📁 New folder, and 📁 Move on every file. A file inside a folder is not deleted, it just leaves the main list.
   Saved in the Google Sheet (tab "ToolFolders") through code.gs, so every visitor sees the same folders. No code change needed. ===== */
var tfst = d.createElement("style");
tfst.textContent = ".tfold{margin:0 0 8px}.tfold>.tfh{width:100%}.tfold .tfh small{display:block}.tfb{margin:6px 0 4px 10px;padding-left:10px;border-left:3px solid var(--accent,#c9a0ff)}.tfb.tfc{display:none}.tfe{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;margin:4px 0 0}.tfm button.tfr{display:block;width:100%;margin:4px 0;padding:10px;text-align:left}";
d.head.appendChild(tfst);
var TF = null, TFK = "toolFolders", TFS = {}, TFSK = "toolSizes", TFOPEN = {}, TFTH = {}, TFSEQ = 0, tfMO = null;
try { TF = JSON.parse(localStorage.getItem(TFK) || "null"); } catch (e) {}
try { TFS = JSON.parse(localStorage.getItem(TFSK) || "{}") || {}; } catch (e) {}
function saveTFS() { try { localStorage.setItem(TFSK, JSON.stringify(TFS)); } catch (e) {} }
var TF_DEFAULT = [{ id: "fdeleted", n: "Deleted", i: "🗑️", h: 1, items: ["exam-routine", "math-cover"] }];   // shown until the first time the admin changes the folders
function tfList() { return Array.isArray(TF) ? TF : TF_DEFAULT; }
function tfClone() { return JSON.parse(JSON.stringify(tfList())); }
function tfBtn(txt, fn, dis) { var b = d.createElement("button"); b.type = "button"; b.className = "s"; b.textContent = txt; b.style.cssText = "padding:4px 10px;margin:0"; b.disabled = !!dis; b.onclick = fn; return b; }
function tfNewId() { return "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
function tfLoad() {
  if (typeof SCRIPT_URL === "undefined") return;
  fetch(SCRIPT_URL + "?tfold=1").then(function (r) { return r.json(); }).then(function (r) {
    if (r && r.ok) { TF = r.items; if (r.sizes && typeof r.sizes === "object") { TFS = r.sizes; saveTFS(); } try { localStorage.setItem(TFK, JSON.stringify(TF)); } catch (e) {} tfRender(); }
  }).catch(function () {});
}
async function tfSave(list) {
  var p = adminPin(); if (!p) { alert("Open the admin page once in this tab (it asks the admin PIN), then try again."); return false; }
  var old = TF; TF = list; tfRender();
  try {
    var r = await (await fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "tfold", pin: p, items: list, sizes: TFS }) })).json();
    if (r && r.error === "pin") { try { sessionStorage.removeItem("pin"); } catch (e) {} throw new Error("Wrong PIN"); }
    if (!r || !r.ok) throw new Error("The Google script does not have the Tools folders part yet (put the new code.gs in Apps Script and deploy a New version)");
    TF = r.items || list; if (r.sizes && typeof r.sizes === "object") { TFS = r.sizes; saveTFS(); } try { localStorage.setItem(TFK, JSON.stringify(TF)); } catch (e) {} tfRender(); return true;
  } catch (e) { TF = old; tfRender(); alert("Could not save: " + (e && e.message || e)); return false; }
}
function tfAskFolder(cur) {
  var n = prompt("Folder name", cur ? cur.n : ""); if (n === null || !n.trim()) return null;
  var i = prompt("Icon (an emoji, empty = 📁)", cur ? cur.i : "📁"); if (i === null) return null;
  return { n: n.trim().slice(0, 40), i: Array.from(i.trim() || "📁").slice(0, 4).join("") };
}
function tfNewFolder() { var a = tfAskFolder(null); if (!a) return; var L = tfClone(); L.push({ id: tfNewId(), n: a.n, i: a.i, h: 0, items: [] }); tfSave(L); }
function tfMoveTo(oid, fid) {
  var L = tfClone(); L.forEach(function (f) { f.items = f.items.filter(function (x) { return x !== oid; }); });
  if (fid === "new") { var a = tfAskFolder(null); if (!a) return; var f = { id: tfNewId(), n: a.n, i: a.i, h: 0, items: [oid] }; TFOPEN[f.id] = true; L.push(f); }
  else if (fid) { var t = L.filter(function (f) { return f.id === fid; })[0]; if (t) { t.items.push(oid); TFOPEN[fid] = true; } }
  tfSave(L);
}
function tfPick(oid) {
  var m = d.createElement("div"); m.className = "modal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true");
  m.innerHTML = '<div class="mbox tfm" style="text-align:left;max-height:92vh;overflow:auto"><h3 style="margin:0 0 8px">📁 Move to…</h3><div id="tfL"></div><div style="margin-top:10px"><button class="s" id="tfX" type="button">Cancel</button></div></div>';
  d.body.appendChild(m);
  var here = tfMine(oid), L = m.querySelector("#tfL");
  function row(txt, fid, on) { var b = d.createElement("button"); b.type = "button"; b.className = "s tfr"; b.textContent = txt + (on ? "  ✓" : ""); b.onclick = function () { m.remove(); if (!on) tfMoveTo(oid, fid); }; L.appendChild(b); }
  row("📄 Main list (outside folders)", null, !here);
  tfList().forEach(function (f) { row((f.i || "📁") + " " + f.n, f.id, here && here.id === f.id); });
  row("➕ New folder…", "new", false);
  m.querySelector("#tfX").onclick = function () { m.remove(); };
  m.addEventListener("click", function (e) { if (e.target === m) m.remove(); });
}
function tfMine(oid) { var L = tfList(); for (var i = 0; i < L.length; i++) if (L[i].items.indexOf(oid) >= 0) return L[i]; return null; }
function tfRender() {
  var box = $("opts"); if (!box) return;
  if (tfMO) tfMO.disconnect();
  try { tfDo(box); } catch (e) { try { console.error(e); } catch (x) {} }
  if (tfMO) tfMO.observe(box, { childList: true });
}
function tfDo(box) {
  if (typeof tvApply === "function") tvApply();
  [].forEach.call(box.querySelectorAll("img.thumb[data-t]"), function (im) {   // a re-drawn list loses its small pictures: put them back
    var k = im.getAttribute("data-t"), s = im.getAttribute("src");
    if (s) TFTH[k] = s; else if (TFTH[k]) { im.src = TFTH[k]; im.hidden = false; }
  });
  var units = [];
  [].forEach.call(box.querySelectorAll("button.opt[data-oid]"), function (b) {
    if (b.__o == null) b.__o = TFSEQ++;
    var c = b.nextElementSibling; if (!(c && c.tagName === "DIV" && !c.classList.contains("tfold") && c.firstElementChild && /^↑/.test(c.firstElementChild.textContent))) c = null;
    units.push({ b: b, c: c, id: b.getAttribute("data-oid") });
  });
  units.sort(function (a, b) { return a.b.__o - b.b.__o; });
  units.forEach(function (u) { u.b.remove(); if (u.c) u.c.remove(); });
  [].forEach.call(box.querySelectorAll(".tfold"), function (f) { f.remove(); });
  var bar = [].filter.call(box.children, function (x) { return x.tagName === "DIV" && x.querySelector("button") && /Edit list|Done editing/.test(x.textContent); }).pop() || null;
  var edit = !!(bar && /Done editing/.test(bar.textContent)), adm = !!adminPin();
  if (bar && edit && !bar.__nf) { bar.__nf = 1; bar.insertBefore(tfBtn("📁 New folder", tfNewFolder), bar.firstChild); }
  var L = tfList(), inF = {}, folders = [];
  function mv(c, id) { if (c && !c.__mv) { c.__mv = 1; c.appendChild(tfBtn("📁 Move", function () { tfPick(id); })); } }
  L.forEach(function (f, fi) {
    var mem = []; units.forEach(function (u) { if (!inF[u.id] && f.items.indexOf(u.id) >= 0) { inF[u.id] = 1; mem.push(u); } });
    var el = d.createElement("div"); el.className = "tfold"; el.setAttribute("data-f", f.id);
    if (f.h && !adm) el.style.display = "none";
    var open = !!TFOPEN[f.id], hd = d.createElement("button"); hd.type = "button"; hd.className = "opt tfh";
    hd.innerHTML = '<span class="tx"><b class="n">' + E(f.i || "📁") + '</b> ' + E(f.n) + '<small>' + mem.length + (mem.length === 1 ? " file" : " files") + (f.h ? " · hidden from students" : "") + " · tap to " + (open ? "close" : "open") + '</small></span>';
    hd.onclick = function () { TFOPEN[f.id] = !TFOPEN[f.id]; tfRender(); };
    el.appendChild(hd);
    if (edit && adm) {
      var ce = d.createElement("div"); ce.className = "tfe";
      var swap = function (j) { var n = tfClone(), t = n[fi]; n[fi] = n[j]; n[j] = t; tfSave(n); };
      ce.appendChild(tfBtn("↑", function () { swap(fi - 1); }, fi === 0)); ce.appendChild(tfBtn("↓", function () { swap(fi + 1); }, fi === L.length - 1));
      ce.appendChild(tfBtn("✏️ Rename", function () { var a = tfAskFolder(f); if (!a) return; var n = tfClone(); n[fi].n = a.n; n[fi].i = a.i; tfSave(n); }));
      ce.appendChild(tfBtn(f.h ? "👁 Show to students" : "🙈 Hide from students", function () { var n = tfClone(); n[fi].h = f.h ? 0 : 1; tfSave(n); }));
      ce.appendChild(tfBtn("✕ Delete folder", function () { if (confirm("Delete the folder “" + f.n + "”?\n\nIts " + mem.length + " file(s) go back to the main list. Nothing is erased.")) { var n = tfClone(); n.splice(fi, 1); tfSave(n); } }));
      el.appendChild(ce);
    }
    var body = d.createElement("div"); body.className = "tfb" + (open ? "" : " tfc");
    mem.forEach(function (u) { body.appendChild(u.b); if (u.c) { mv(u.c, u.id); body.appendChild(u.c); } });
    if (!mem.length) body.innerHTML = '<div class="tiny">Empty. In ✏️ Edit list, press 📁 Move on a file to put it here.</div>';
    el.appendChild(body); folders.push(el);
  });
  var n = 0;
  units.forEach(function (u) {
    if (inF[u.id]) return;
    var nn = u.b.querySelector(".n"); if (nn) nn.textContent = (++n) + ".";
    box.insertBefore(u.b, bar); if (u.c) { mv(u.c, u.id); box.insertBefore(u.c, bar); }
  });
  folders.forEach(function (el) { box.insertBefore(el, bar); });
  tvApply();
}
function tfInit() {
  var box = $("opts"); if (!box) return;
  tfMO = new MutationObserver(function () { tfRender(); });
  tfRender(); tfLoad();
}
/* ===== STUDENT VIEW: one switch that hides EVERY editor (Organize, Pins, Add note, Edit list, Home buttons, seat-plan...) without reloading.
   It uses the site's own "viewer" role, so all pages obey it. Press "Hide" on the Organize bar or "👁 Student view" on the Home buttons bar; the little pill at the bottom-left brings the editors back. ===== */
function svGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
function svSet(k, v) { try { if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} }
function svOn() { return svGet("svPrev") !== null && svGet("role") === "viewer"; }
function svPill() {
  var el = $("svPill");
  if (!svOn()) { if (el) el.remove(); return; }
  if (el) return;
  el = d.createElement("button"); el.type = "button"; el.id = "svPill"; el.textContent = "🙈 Student view · tap to show the editors"; el.onclick = svExit; d.body.appendChild(el);
}
function svRefresh() {
  d.body.classList.toggle("stv", svOn());
  try { window.dispatchEvent(new Event("rolechange")); } catch (e) {}
  try { if (window.__renderOpts) window.__renderOpts(); } catch (e) {}
  try { hbRender(); } catch (e) {}
  svPill();
}
function svEnter() { if (svOn() || !svGet("pin") || svGet("role") === "viewer") return; svSet("svPrev", svGet("role") || ""); svSet("role", "viewer"); svRefresh(); }
function svExit() { var pr = svGet("svPrev"); if (pr === null) return; svSet("role", pr || null); svSet("svPrev", null); svSet("orgHide", null); svRefresh(); }
d.addEventListener("click", function (e) {   // the existing "Hide" of the Organize bar now also hides all the other editors
  var t = e.target && e.target.closest ? e.target.closest("#nOrgT") : null;
  if (t && /hide/i.test(t.textContent || "")) setTimeout(svEnter, 0);
}, true);
function svInit() { d.body.classList.toggle("stv", svOn()); svPill(); }
/* ===== TEDDY BEAR on phones: it sat BEHIND the bottom bar (the bar is above it), so touches hit the bar and never the bear. Lift it above the bar, and park it just above the bar so it does not cover the buttons. Other screens (menu, full-screen pages, pop-ups) stay above it. ===== */
var bst = d.createElement("style"); bst.textContent = "#bear{z-index:9100!important}.bsay,.bprop,.bflash,.petstar,.puff{z-index:9101!important}";   // the bear was z-index 40, the bottom bar 9000
d.head.appendChild(bst);
function bearLift() {
  var b = $("bear"), n = $("nBar"); if (!b || !n || !n.offsetHeight || b.style.display === "none") return;
  var r = b.getBoundingClientRect(), nt = n.getBoundingClientRect().top;
  if (r.bottom > nt - 2 && r.top > 0) b.style.top = Math.max(4, Math.round(nt - r.height - 6)) + "px";
}
setTimeout(bearLift, 1800); window.addEventListener("resize", function () { setTimeout(bearLift, 400); });
/* ----- switching views ----- */
function setView(v) {
  VIEW = v; d.body.setAttribute("data-v", v === "notes" ? VIEW_PREV() : v); mark(); d.body.classList.toggle("s1on", s1on());
  var t = $("s1t"); if (t && v === "tools") t.textContent = "Ready-made files";
  if (v === "print") { myPrints(); }
}
var PREV = "home"; function VIEW_PREV() { return PREV; }
function go(v) {
  closeViewer(); closeMine(); var m = d.querySelector(".tmenu"); if (m) m.remove();
  if (v === "notes") {
    var was = inNotes(), L = window.__lib;
    if (!was) click($("nOpen")); else if (L && L.on) L.open(true);   // pressing Notes while in Notes = start again
    window.scrollTo(0, was ? 0 : window.__notesY || 0); mark(); return;
  }
  if (inNotes()) window.__notesY = window.pageYOffset;
  PREV = v; if (inNotes() && $("nBack")) click($("nBack")); if (!s1on() && window.show) window.show(["s1"]);
  setView(v); window.scrollTo({ top: 0, behavior: "smooth" });
}
function mark() {
  var a = mineOpen() ? "saved" : inNotes() ? "notes" : d.body.getAttribute("data-v") || "home";
  [].forEach.call(bar.querySelectorAll("button[data-g]"), function (b) { b.classList.toggle("on", b.getAttribute("data-g") === a); });
}
bar.addEventListener("click", function (e) { var b = e.target.closest("button[data-g]"); if (!b) return; var g = b.getAttribute("data-g");
  if (g === "saved") { if (!window.__mine) return; if (mineOpen()) { closeMine(); mark(); return; } closeViewer(); var m = d.querySelector(".tmenu"); if (m) m.remove(); window.__mine.open(); mark(); return; }
  if (g === "chat") { if (window.__groupChat) window.__groupChat.toggle(); return; }   /* 💬 group chat (chat.js) */
  go(g); });
window.addEventListener("gc-unread", function (e) { var n = (e.detail && e.detail.n) || 0, i = bar.querySelector("[data-g=chat] .nBdg"); if (i) { i.textContent = n > 99 ? "99+" : String(n); i.style.display = n ? "block" : "none"; } });

/* the app's own steps (e.g. after "Send to print" it opens My prints) keep the right tab lit */
var _show = window.show;
if (typeof _show === "function") window.show = function (a) { var r = _show.apply(this, arguments); try { if (a && a[0] === "c1") { PREV = "print"; setView("print"); } else { d.body.classList.toggle("s1on", s1on()); mark(); } } catch (x) {} return r; };

tag(); toolsHead(); toolsView(); toolsUpload(); printHead(); tag(); hbRender(); hbLoad(); tfInit(); svInit();   /* homeQuick() (the 5 buttons in the middle of Home) is switched off: the Home buttons will become an editable list */
PREV = "home"; d.body.setAttribute("data-v", "home");
setInterval(function () { var am = !!adminPin(); if (!HD && (am !== lastAdm || (am && !$("hmBar")) || (hbList().length && !d.querySelector(".hmG")))) { lastAdm = am; hbRender(); } tag(); d.body.classList.toggle("s1on", s1on()); mark(); if (VIEW === "print" && s1on()) myPrints(); }, 1000);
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
  if (d.querySelector(".sdw")) { closeDrawer(true); return true; }
  if ((ov = d.querySelector(".pxe")) && ov.querySelector('[data-a="close"]')) { ov.querySelector('[data-a="close"]').click(); return true; }
  if ((ov = $("peov")) && vis(ov)) { $("peClose").click(); return true; }
  if ($("spOv")) { click($("spClose")); return true; }
  if ((ov = d.querySelector(".sfov,.lbov,.edmo,.nmenu,.kpbox,.ak-mnu"))) { ov.remove(); return true; }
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