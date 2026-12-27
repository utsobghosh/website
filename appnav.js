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
  { icon: "share", label: "Share this page", desc: "Send a link to what is open now", act: "share" },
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
  if (it.act === "share") { if (window.__shareLink) window.__shareLink(location.href); } else if (it.act === "ai") openAI(); else if (it.act === "files") { if (window.__aiCtx) window.__aiCtx.browse(); } else if (it.url) openUrl(it);
  else if (it.tool) { go("tools"); setTimeout(function () { click($(it.tool)); }, 30); }
  else if (it.go) click(bar.querySelector('button[data-g="' + it.go + '"]'));
}
function drawerBtn(it, host) {
  var b = d.createElement("button"); b.type = "button"; b.className = "si";
  b.innerHTML = '<span class="ic"></span><span class="tx"></span>' + (it.sub ? '<span class="car">›</span>' : '');
  b.querySelector(".ic").textContent = it.icon || "•";
  if (it.icon === "share") b.querySelector(".ic").innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" style="vertical-align:-4px;flex:none"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4.2M8.6 13.4l6.8 4.2"/></svg>';
  var tx = b.querySelector(".tx"); tx.appendChild(d.createTextNode(it.label)); if (it.desc) { var sm = d.createElement("small"); sm.textContent = it.desc; tx.appendChild(sm); }
  host.appendChild(b);
  if (it.sub) { var box = d.createElement("div"); box.className = "sub"; host.appendChild(box); it.sub.forEach(function (x) { drawerBtn(x, box); }); b.onclick = function () { b.classList.toggle("open"); box.classList.toggle("open"); }; }
  else b.onclick = function () { runItem(it); };
}
var sharing = false;
function updateShare() {
  if (sharing) return;
  sharing = true;   // the server checks the admin PIN again
  var say = function (m) { if (window.__toast) window.__toast(m); else alert(m); };
  say("Updating share links…");
  fetch(SCRIPT_URL, { method: "POST", body: JSON.stringify({ action: "sharepages", pin: svGet("pin") || "" }) }).then(function (r) { return r.json(); }).then(function (r) {
    if (!r || !r.ok) throw new Error(r && r.error || "no answer");
    sharing = false; alert(r.changed || r.removed ? "Done: " + r.changed + " added or renamed, " + r.removed + " removed. The new links work in a few minutes (reload the page then)." : "Share links are already up to date.");
  }).catch(function (e) { sharing = false; alert("Could not update share links: " + e.message); });
}
window.__updateShare = updateShare;   // used by the admin Update links button in library.js
function openDrawer() {
  if (closeDrawer(true)) return;
  var k = d.createElement("div"), w = d.createElement("div"); k.className = "sdb"; w.className = "sdw"; w.setAttribute("role", "dialog"); w.setAttribute("aria-label", "Menu");
  w.innerHTML = '<div class="sdh"><b>☰ Menu</b><button type="button" aria-label="Close">✕</button></div>';
  MENU_ITEMS.forEach(function (it) { drawerBtn(it, w); });
  w.querySelector(".sdh button").onclick = function () { closeDrawer(); };
  // ✕ sits exactly where ☰ was tapped, so the same spot opens and closes the menu
  var r = mb.getBoundingClientRect(), x = w.querySelector(".sdh button"), h = w.querySelector(".sdh");
  if (r.width) {
    w.querySelector(".sdh b").textContent = "Menu";
    x.style.cssText = "position:absolute;left:" + r.left + "px;top:" + r.top + "px;width:" + r.width + "px;height:" + r.height + "px;margin:0;transform:none";
    w.style.paddingTop = r.top + "px"; h.style.height = r.height + "px";
    if (r.left < 60) h.style.paddingLeft = (r.left + r.width) + "px";   // title moves right of the ✕
  }
 k.onclick = function () { closeDrawer(); };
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
  ".hmG .hbe{display:inline-flex;gap:2px}.hmG .hbe button,.hbar button{margin:0;padding:2px 8px;border:1px solid var(--line,#ccc);border-radius:999px;background:var(--panel,#fff);color:inherit;font:600 11px system-ui,sans-serif;cursor:pointer;box-shadow:none}.hmG .hbe button:disabled{opacity:.35}.hb.hv-lift,.hb.hv-grow,.hb.hv-glow,.hb.hv-tilt{transition:transform .15s,box-shadow .15s}.hb.hv-lift:hover{transform:translateY(-4px)}.hb.hv-grow:hover{transform:scale(1.05)}.hb.hv-tilt:hover{transform:rotate(-2deg) scale(1.03)}.hb.hv-glow:hover{box-shadow:0 0 18px var(--hc,var(--accent,#c9a0ff))!important}.hmG .hb:not([class*=hs-]){border:1.5px solid color-mix(in srgb,var(--accent,#c9a0ff) 60%,transparent)}.hb.hs-out{background:transparent!important;border:2px solid var(--hc,var(--accent))!important;color:inherit!important}.hb.hs-soft{background:color-mix(in srgb,var(--hc,var(--accent)) 22%,var(--panel))!important;border:1.5px solid color-mix(in srgb,var(--hc,var(--accent)) 65%,transparent)!important}.hb.hs-solid{background:var(--hc,var(--accent))!important;color:#fff!important;border:0!important;text-shadow:0 1px 2px rgba(0,0,0,.35)}.hb.hs-grad{background:linear-gradient(135deg,var(--hc,var(--accent)),color-mix(in srgb,var(--hc,var(--accent)) 40%,#fff))!important;color:#fff!important;border:0!important;text-shadow:0 1px 2px rgba(0,0,0,.35)}.hb.hs-glow{border:2px solid var(--hc,var(--accent))!important;box-shadow:0 0 14px var(--hc,var(--accent)),inset 0 0 4px var(--hc,var(--accent))!important}.hb.hs-text{background:transparent!important;border:0!important;box-shadow:none!important;text-decoration:underline;color:var(--hc,inherit)!important}.hb.hsh-p{border-radius:999px!important}.hb.hsh-s{border-radius:4px!important}.hb .hpv{object-fit:contain;border-radius:4px;flex:none;background:#fff;border:1px solid var(--accent2,#6b73c8);box-sizing:border-box;box-shadow:0 2px 6px rgba(0,0,0,.3);width:46px;height:64px}.hb .hpv.pv-s{width:30px;height:42px}.hb .hpv.pv-b{width:68px;height:94px}.hmc .hb.hp{padding:5px 12px!important;min-height:0!important;gap:10px!important;font-size:16px!important;font-weight:700;border:1.5px solid var(--accent2,#6b73c8)!important;box-shadow:none!important}.tfold>.tfh.tsz-s{padding:8px 12px!important;min-height:0!important}.tfold>.tfh.tsz-s small{display:none!important}.tfold>.tfh.tsz-s .tx{font-size:14px}.tfe button,.tfe select,.tfe a{margin:0!important;padding:1px 9px!important;font-size:12px!important;font-weight:600;border-width:1px!important;border-radius:999px;box-shadow:none!important;min-height:0!important;height:auto!important}.tfe{gap:4px!important;margin:2px 0 0!important}.hmG .hbe select{margin:0;padding:1px 2px;border:1px solid var(--line,#ccc);border-radius:999px;background:var(--panel,#fff);color:inherit;font:600 11px system-ui,sans-serif;max-width:82px}.hmG .hmc.hed{position:relative;margin-top:12px}.hmG .hmc.hed .hbe{position:absolute!important;top:-12px;right:8px;flex:none!important;flex-wrap:nowrap!important;gap:2px;padding:2px 3px;border-radius:999px;background:var(--panel,#fff);box-shadow:0 1px 5px rgba(0,0,0,.35);z-index:3}.hmG .hmc.hed .hbe button{padding:1px 6px}.hmG .hmc.hed .hbsel{padding:0;border:2px solid var(--accent,#c9a0ff);border-radius:6px;background:var(--panel,#fff);color:inherit;font-size:14px;line-height:1;box-shadow:none}.hmG .hmc.hed .hbsel.on{background:var(--accent,#c9a0ff);color:var(--onacc,#fff)}.hmG .hmc.hed .hbsel{position:absolute;top:-10px;left:50px;z-index:3;width:22px;height:22px;margin:0;cursor:pointer}.hmG .hmc.hed .hbh{position:absolute;top:-12px;left:8px;z-index:3;padding:1px 6px;font-size:12px;border-radius:999px;background:var(--panel,#fff);box-shadow:0 1px 5px rgba(0,0,0,.35)}" +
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
  var grp = HSEL[h.id] && Object.keys(HSEL).length > 1 ? HSEL : null;   // several selected: they all move together
  var moving = list.filter(function (x) { return grp ? grp[x.id] : x.id === h.id; }), n = list.filter(function (x) { return moving.indexOf(x) < 0; });
  var its = moving.map(function (m0) { var c0 = {}; for (var q in m0) c0[q] = m0[q]; c0.p = h.key; return c0; }), it = its[0];
  var bf = h.before; if (bf && grp && grp[bf]) { var li = list.map(function (x) { return x.id; }), bi = li.indexOf(bf); bf = null; for (var bj = bi + 1; bj < li.length; bj++) if (!grp[li[bj]]) { bf = li[bj]; break; } }
  var at = bf ? n.map(function (x) { return x.id; }).indexOf(bf) : -1;
  if (at < 0) { var ix = []; n.forEach(function (x, i) { if (hbKeyOf(x, B) === h.key) ix.push(i); }); at = ix.length ? ix[ix.length - 1] + 1 : n.length; }
  n.splice.apply(n, [at, 0].concat(its));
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
window.__boxCss = function (spec) { if (!spec) return ""; var o = lkParse(spec), el = d.createElement("div"); hbBox(el, { c: o.c || "", st: o.st || "", sh: o.sh || "", lk: spec }); return el.getAttribute("style") || ""; };
window.__design = function (spec, done) {   // opens the design sheet for a frame; done(newSpec | "")
  var o = lkParse(spec); hbEditor(-1, null, { look: { c: o.c || "", st: o.st || "", sh: o.sh || "", lk: spec || "" }, onSave: function (L) { done(L ? [L.c && "c=" + L.c, L.st && "st=" + L.st, L.sh && "sh=" + L.sh, L.lk].filter(Boolean).join(";") : ""); } });
};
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
function hbTrashDlg() {
  var tr = []; try { tr = JSON.parse(localStorage.getItem("hbTrash") || "[]"); } catch (e) {}
  var m = d.createElement("div"); m.className = "modal"; d.body.appendChild(m);
  function draw() {
    m.innerHTML = '<div class="mbox" style="text-align:left;max-height:90vh;overflow:auto;width:min(640px,96vw);max-width:none"><h3 style="margin:0 0 10px">↩ Deleted buttons</h3>' + (tr.length ? tr.map(function (x, k) { return '<div style="display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line,#ccc)"><span style="font-size:20px">' + E(x.t === "text" ? "📝" : (x.i || "🔗")) + '</span><span style="flex:1;overflow-wrap:anywhere">' + E(x.t === "text" ? String(x.v).slice(0, 60) : x.l) + '</span><button type="button" class="p" data-r="' + k + '">Bring back</button><button type="button" class="s" data-f="' + k + '">Forget</button></div>'; }).join("") : "<p>Nothing deleted yet. Buttons you delete in this browser appear here.</p>") + '<div style="margin-top:12px"><button class="s" type="button" data-x="1">Close</button></div></div>';
  }
  draw();
  m.onclick = function (e) {
    var b = e.target.closest("button"); if (!b) { if (e.target === m) m.remove(); return; }
    if (b.hasAttribute("data-x")) m.remove();
    else if (b.hasAttribute("data-f")) { tr.splice(+b.getAttribute("data-f"), 1); localStorage.setItem("hbTrash", JSON.stringify(tr)); draw(); }
    else if (b.hasAttribute("data-r")) { var x = tr[+b.getAttribute("data-r")]; if (hbList().some(function (y) { return y.id === x.id; })) x = Object.assign({}, x, { id: "h" + Date.now().toString(36) }); x = Object.assign({}, x, { p: "top" }); hbSave([x].concat(hbList())).then(function (ok) { if (ok) { tr = tr.filter(function (y) { return y.id !== x.id; }); localStorage.setItem("hbTrash", JSON.stringify(tr)); m.remove(); } }); }
  };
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
    else if (k === "paste" && HLOOK) upd(function (x) { return Object.assign({}, x, HLOOK); });
    else if (k === "look") { var first = hbList().map(function (x) { return x.id; }).filter(function (i) { return HSEL[i]; }); hbEditor(hbList().map(function (x) { return x.id; }).indexOf(first[0]), first); }
    else if (k === "del") { if (confirm("Delete " + ids.length + " button" + (ids.length > 1 ? "s" : "") + "?")) hbSave(hbList().filter(function (x) { return !HSEL[x.id]; })).then(function () { HSEL = {}; hbMulti(); }); }
    else if (k === "all") { hbList().forEach(function (x) { HSEL[x.id] = 1; }); hbRender(); }
    else if (k === "x") { HSEL = {}; hbRender(); }
  };
}
var HCM = { accentd: "color-mix(in srgb,var(--accent) 55%,var(--text))", accentl: "color-mix(in srgb,var(--accent) 28%,transparent)", okd: "color-mix(in srgb,var(--ok) 65%,var(--text))", badd: "color-mix(in srgb,var(--bad) 65%,var(--text))" };
function hbCol(v) {   // #hex, or a theme colour like @accent, @accent-d30 (30% darker), @accent-l40 (40% brighter)
  v = String(v || ""); if (v === "auto") return ""; if (v.charAt(0) !== "@") return v;
  var m = /^@([a-z]+)(?:-([dl])(\d{1,2}))?$/.exec(v); if (!m) return ""; var base = HCM[m[1]] || "var(--" + m[1] + ")";
  return m[2] ? "color-mix(in srgb," + base + " " + (100 - m[3]) + "%," + (m[2] === "d" ? "black" : "white") + ")" : base;
}
function hbAuto(css) {   // black or white text, whichever is readable on this colour
  var t = d.createElement("i"); t.style.color = css; d.body.appendChild(t); var c = getComputedStyle(t).color; t.remove();
  var n = (c.match(/[\d.]+/g) || []).map(Number), f = /^color\(/.test(c) ? 255 : 1, L = (0.299 * n[0] * f + 0.587 * n[1] * f + 0.114 * n[2] * f) / 255;
  return L > 0.58 ? "#111111" : "#ffffff";
}
var MOTIF = {   // little pictures (28 x 14) that repeat along a border
  heart: function (c) { return '<path d="M14 12.6C4.5 7 6 1.6 10.2 2.1c1.9.2 3.8 1.8 3.8 3.3 0-1.5 1.9-3.1 3.8-3.3C22 1.6 23.5 7 14 12.6z" fill="' + c[0] + '"/>'; },
  star: function (c) { var p = []; for (var i = 0; i < 10; i++) { var r = i % 2 ? 2.6 : 6, an = -Math.PI / 2 + i * Math.PI / 5; p.push((14 + r * Math.cos(an)).toFixed(1) + "," + (7.3 + r * Math.sin(an)).toFixed(1)); } return '<polygon points="' + p.join(" ") + '" fill="' + c[0] + '"/>'; },
  sparkle: function (c) { return '<polygon points="14,0.8 15.7,5.3 20.2,7 15.7,8.7 14,13.2 12.3,8.7 7.8,7 12.3,5.3" fill="' + c[0] + '"/>'; },
  flower: function (c) { var s = ""; for (var i = 0; i < 5; i++) { var an = i * 2 * Math.PI / 5; s += '<circle cx="' + (14 + 3.7 * Math.cos(an)).toFixed(1) + '" cy="' + (7 + 3.7 * Math.sin(an)).toFixed(1) + '" r="2.5" fill="' + c[0] + '"/>'; } return s + '<circle cx="14" cy="7" r="2" fill="' + (c[1] || "#ffd36b") + '"/>'; },
  paw: function (c) { return '<g fill="' + c[0] + '"><ellipse cx="14" cy="9.3" rx="4.3" ry="3.3"/><circle cx="8.8" cy="5.2" r="1.8"/><circle cx="12.2" cy="2.8" r="1.8"/><circle cx="15.8" cy="2.8" r="1.8"/><circle cx="19.2" cy="5.2" r="1.8"/></g>'; },
  cat: function (c) { return '<ellipse cx="14" cy="8" rx="6" ry="5" fill="' + c[0] + '"/><polygon points="8.5,5.5 8.5,0.8 12.6,3.4" fill="' + c[0] + '"/><polygon points="19.5,5.5 19.5,0.8 15.4,3.4" fill="' + c[0] + '"/><circle cx="11.8" cy="7.6" r=".9" fill="' + (c[1] || "#333") + '"/><circle cx="16.2" cy="7.6" r=".9" fill="' + (c[1] || "#333") + '"/><circle cx="14" cy="9.4" r=".7" fill="#ff8fb0"/>'; },
  leaf: function (c) { return '<path d="M4 12.5C4 5.5 11 1.5 22 2.2C22.5 9 17 13.5 4 12.5z" fill="' + c[0] + '"/><path d="M5.5 11.5L19.5 3.8" stroke="' + (c[1] || "#fff") + '" stroke-width=".9" fill="none"/>'; },
  vine: function (c) { return '<path d="M0 7C7 2 7 12 14 7S21 2 28 7" stroke="' + c[0] + '" fill="none" stroke-width="1.5"/><ellipse cx="7" cy="3.4" rx="3" ry="1.6" transform="rotate(-30 7 3.4)" fill="' + (c[1] || c[0]) + '"/><ellipse cx="21" cy="10.6" rx="3" ry="1.6" transform="rotate(-30 21 10.6)" fill="' + (c[1] || c[0]) + '"/>'; },
  bamboo: function (c) { return '<rect x="0" y="3" width="28" height="8" rx="1" fill="' + c[0] + '"/><rect x="8" y="2" width="2.2" height="10" rx="1" fill="' + c[1] + '"/><rect x="19" y="2" width="2.2" height="10" rx="1" fill="' + c[1] + '"/>'; },
  picket: function (c) { return '<g fill="' + c[0] + '" stroke="' + c[1] + '" stroke-width=".7"><polygon points="2,14 2,5 7,1 12,5 12,14"/><polygon points="16,14 16,5 21,1 26,5 26,14"/></g>'; },
  ironarch: function (c) { return '<path d="M3 14V8a5.5 5.5 0 0 1 11 0v6M14 14V8a5.5 5.5 0 0 1 11 0v6" fill="none" stroke="' + c[0] + '" stroke-width="1.6"/><circle cx="8.5" cy="1.6" r="1.2" fill="' + c[0] + '"/><circle cx="19.5" cy="1.6" r="1.2" fill="' + c[0] + '"/>'; },
  castle: function (c) { return '<path d="M0 14V3H6V7H10V3H18V7H22V3H28V14Z" fill="' + c[0] + '"/><path d="M0 10.5H28" stroke="' + c[1] + '" stroke-width=".7"/>'; },
  diamond: function (c) { return '<polygon points="14,1 19.5,7 14,13 8.5,7" fill="' + c[0] + '" stroke="' + c[1] + '" stroke-width=".8"/><circle cx="3" cy="7" r="1.4" fill="' + c[0] + '"/><circle cx="25" cy="7" r="1.4" fill="' + c[0] + '"/>'; },
  greek: function (c) { return '<path d="M2 12.5V2h10v8H5V5.5h4M16 12.5V2h10v8H19V5.5h4" fill="none" stroke="' + c[0] + '" stroke-width="1.5"/>'; },
  cloud: function (c) { return '<path d="M7 12.6a3.4 3.4 0 0 1 .4-6.7 4.4 4.4 0 0 1 8.4-.9 3.6 3.6 0 0 1 4.8 3.4 2.6 2.6 0 0 1-.4 4.2z" fill="' + c[0] + '" stroke="' + c[1] + '" stroke-width=".9"/>'; },
  scallop: function (c) { return '<path d="M0 14a7 7 0 0 1 14 0z" fill="' + c[0] + '"/><path d="M14 14a7 7 0 0 1 14 0z" fill="' + c[1] + '"/>'; },
  bunting: function (c) { return '<path d="M0 1H14L7 12z" fill="' + c[0] + '"/><path d="M14 1H28L21 12z" fill="' + c[1] + '"/><path d="M0 1H28" stroke="#888" stroke-width="1"/>'; },
  pencil: function (c) { return '<rect x=".5" y="4" width="19" height="6" fill="' + c[0] + '"/><rect x="4" y="4" width="2" height="6" fill="' + c[1] + '"/><polygon points="19.5,4 26,7 19.5,10" fill="' + c[2] + '"/><polygon points="24,6 26,7 24,8" fill="#333"/>'; },
  ruler: function (c) { return '<path d="M1 14V5M5 14V9M9 14V9M13 14V7M17 14V9M21 14V9M25 14V5" stroke="' + c[0] + '" stroke-width="1.3"/>'; },
  dots: function (c) { return '<circle cx="5" cy="7" r="2.5" fill="' + c[0] + '"/><circle cx="14" cy="5" r="1.8" fill="' + c[1] + '"/><circle cx="22" cy="8" r="2.4" fill="' + c[2] + '"/><circle cx="26" cy="3" r="1.2" fill="' + c[1] + '"/>'; }
};
var DECOR = {
  "k-hearts": { l: "Hearts", m: [["heart", ["#ff6fa5"]], ["heart", ["#ffc1d8"]]] },
  "k-mix": { l: "Kawaii mix", m: [["heart", ["#ff7fae"]], ["star", ["#ffd36b"]], ["flower", ["#8fd3ff", "#ffd36b"]], ["sparkle", ["#c4a2ff"]]] },
  "k-cats": { l: "Cat faces", m: [["cat", ["#f2a65a"]], ["cat", ["#9aa0a6"]], ["cat", ["#3d3d3d", "#fff"]]] },
  "k-paws": { l: "Paw prints", m: [["paw", ["#c98b6b"]], ["heart", ["#ff9bbd"]]] },
  "j-leaves": { l: "Jungle leaves", m: [["leaf", ["#2e9e4a", "#c8f0c0"]], ["leaf", ["#5bbf6b", "#e0f7da"]]] },
  "j-vine": { l: "Jungle vine", m: [["vine", ["#2c7a3f", "#5bbf6b"]]] },
  "j-bamboo": { l: "Bamboo", m: [["bamboo", ["#8bc34a", "#558b2f"]]] },
  "g-picket": { l: "Garden gate", m: [["picket", ["#f3e5d0", "#a07850"]]] },
  "g-iron": { l: "Iron gate", m: [["ironarch", ["#3a3f4b"]]] },
  "g-castle": { l: "Castle wall", m: [["castle", ["#9aa0a6", "#6b7077"]]] },
  "l-gold": { l: "Gold diamonds", m: [["diamond", ["#e6b422", "#8a6d00"]]] },
  "l-greek": { l: "Greek key", m: [["greek", ["#d4af37"]]] },
  "s-pencils": { l: "Pencils", m: [["pencil", ["#ff6b6b", "#fff", "#f1c27d"]], ["pencil", ["#4dabf7", "#fff", "#f1c27d"]], ["pencil", ["#51cf66", "#fff", "#f1c27d"]]] },
  "s-ruler": { l: "Ruler", m: [["ruler", ["#7a7f87"]]] },
  "c-bunting": { l: "Bunting", m: [["bunting", ["#ff7fae", "#7fc8ff"]], ["bunting", ["#ffd36b", "#a5e8a0"]]] },
  "c-scallop": { l: "Scallops", m: [["scallop", ["#ffb3cf", "#ffd9e8"]]] },
  "c-clouds": { l: "Clouds", m: [["cloud", ["#dff0ff", "#6fa8dc"]]] },
  "c-dots": { l: "Confetti", m: [["dots", ["#ff7fae", "#7fc8ff", "#ffd36b"]]] }
};
var DTC = {};
function decTile(id, edge) {   // one repeating strip for one edge, as a tiny picture
  var key = id + edge; if (DTC[key]) return DTC[key]; var D = DECOR[id]; if (!D) return "";
  var w = D.m.length * 28, h = 14, inner = D.m.map(function (x, i) { return '<g transform="translate(' + i * 28 + ',0)">' + MOTIF[x[0]](x[1]) + "</g>"; }).join(""), vert = edge === "l" || edge === "r";
  var tf = { t: "", b: "matrix(1 0 0 -1 0 14)", l: "matrix(0 1 1 0 0 0)", r: "matrix(0 1 -1 0 14 0)" }[edge];
  var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + (vert ? h : w) + '" height="' + (vert ? w : h) + '" viewBox="0 0 ' + (vert ? h : w) + " " + (vert ? w : h) + '"><g' + (tf ? ' transform="' + tf + '"' : "") + ">" + inner + "</g></svg>";
  return (DTC[key] = "data:image/svg+xml," + encodeURIComponent(svg));
}
function hbDecor(S, k, box, el) {   // marks the element; the little pictures are drawn by hbDecorDraw so they bend round the corners
  if (!k.dc || !DECOR[k.dc]) { if (el) { ["data-dc", "data-dt", "data-de", "data-dbox"].forEach(function (n) { el.removeAttribute(n); }); } return; }
  var T = ({ s: 8, m: 12, l: 16 }[k.dt || "m"]) * (box ? 1 : 0.8), e = k.de || "all", t = e === "all" || e === "tb" || e === "t", b = e === "all" || e === "tb" || e === "b", sd = e === "all" || e === "lr";
  if (el) { el.setAttribute("data-dc", k.dc); el.setAttribute("data-dt", k.dt || ""); el.setAttribute("data-de", k.de || ""); el.setAttribute("data-dbox", box ? "1" : "0"); }
  S("padding", (t ? T + 2 : 2) + "px " + (sd ? T + 4 : 4) + "px " + (b ? T + 2 : 2) + "px " + (sd ? T + 4 : 4) + "px");
}
var HDT = 0, HDRO = window.ResizeObserver ? new ResizeObserver(function (es) { es.forEach(function (x) { hbDecorDraw(x.target); }); }) : null;
function hbDecorDraw(el) {
  var id = el.getAttribute("data-dc"), D = DECOR[id], old = el.querySelector(":scope > svg.lbdc");
  if (!D) { if (old) old.remove(); el.__dcSig = ""; return; }
  var cs = getComputedStyle(el), W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
  var T = ({ s: 8, m: 12, l: 16 }[el.getAttribute("data-dt") || "m"]) * (el.getAttribute("data-dbox") === "1" ? 1 : 0.8), e = el.getAttribute("data-de") || "all", rr = cs.borderTopLeftRadius;
  var R = /%/.test(rr) ? parseFloat(rr) / 100 * Math.min(el.offsetWidth, el.offsetHeight) : parseFloat(rr) || 0, bw = parseFloat(cs.borderTopWidth) || 0, sig = [W, H, id, T, e, R, bw].join("|");
  if (old && el.__dcSig === sig) return; el.__dcSig = sig; if (cs.position === "static") el.style.position = "relative";
  var d0 = T / 2, X0 = d0, Y0 = d0, X1 = W - d0, Y1 = H - d0, r = Math.max(0, Math.min(R - bw - d0, (X1 - X0) / 2, (Y1 - Y0) / 2)), segs = {}, order = ["top", "arcTR", "right", "arcBR", "bottom", "arcBL", "left", "arcTL"];
  function line(n, x0, y0, x1, y1, rot) { var len = Math.hypot(x1 - x0, y1 - y0); if (len > 0.5) segs[n] = { len: len, at: function (t) { var u = t / len; return { x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u, a: rot }; } }; }
  function arc(n, cx, cy, p0, p1) { var len = r * Math.abs(p1 - p0) * Math.PI / 180; if (len > 0.5) segs[n] = { len: len, at: function (t) { var f = p0 + (p1 - p0) * t / len, rad = f * Math.PI / 180; return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad), a: f + 90 }; } }; }
  line("top", X0 + r, Y0, X1 - r, Y0, 0); arc("arcTR", X1 - r, Y0 + r, -90, 0); line("right", X1, Y0 + r, X1, Y1 - r, 90); arc("arcBR", X1 - r, Y1 - r, 0, 90);
  line("bottom", X1 - r, Y1, X0 + r, Y1, 180); arc("arcBL", X0 + r, Y1 - r, 90, 180); line("left", X0, Y1 - r, X0, Y0 + r, 270); arc("arcTL", X0 + r, Y0 + r, 180, 270);
  var use = e === "all" ? order : e === "tb" ? ["top", "bottom"] : e === "lr" ? ["left", "right"] : e === "t" ? ["top"] : ["bottom"], s = T / 14, cell = 28 * s, out = "", n = 0;
  function put(p) { var c = D.m[n++ % D.m.length]; out += '<g transform="translate(' + p.x.toFixed(1) + " " + p.y.toFixed(1) + ") rotate(" + p.a.toFixed(1) + ") scale(" + s.toFixed(3) + ') translate(-14 -7)">' + MOTIF[c[0]](c[1]) + "</g>"; }
  if (e === "all") {   // one unbroken loop: the pictures turn round the corners and meet up exactly
    var list = use.filter(function (x) { return segs[x]; }), total = list.reduce(function (m, x) { return m + segs[x].len; }, 0), N = Math.max(4, Math.round(total / cell)), step = total / N;
    for (var q = 0; q < N; q++) { var pos = (q + 0.5) * step, acc = 0; for (var z = 0; z < list.length; z++) { var sg = segs[list[z]]; if (pos <= acc + sg.len || z === list.length - 1) { put(sg.at(Math.min(sg.len, pos - acc))); break; } acc += sg.len; } }
  } else use.forEach(function (x) { var sg = segs[x]; if (!sg || sg.len < cell * 0.6) return; var N2 = Math.max(1, Math.round(sg.len / cell)), st = sg.len / N2; for (var q2 = 0; q2 < N2; q2++) put(sg.at((q2 + 0.5) * st)); });
  var tmp = d.createElement("div"); tmp.innerHTML = '<svg class="lbdc" contenteditable="false" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" style="position:absolute;left:0;top:0;pointer-events:none;overflow:visible;user-select:none;-webkit-user-select:none">' + out + "</svg>";
  var nn = tmp.firstChild; if (old) old.replaceWith(nn); else el.insertBefore(nn, el.firstChild);
}
function hbDecorScan(root) { [].forEach.call((root || d).querySelectorAll("[data-dc]"), function (el) { if (!el.__dcObs) { el.__dcObs = 1; if (HDRO) HDRO.observe(el); } hbDecorDraw(el); }); }
if (d.body && window.MutationObserver) new MutationObserver(function (ms) { var go = ms.some(function (m) { return m.type === "attributes" || [].some.call(m.addedNodes, function (n) { return n.nodeType === 1 && !(n.classList && n.classList.contains("lbdc")); }); }); if (go) { clearTimeout(HDT); HDT = setTimeout(function () { hbDecorScan(d.body); }, 30); } }).observe(d.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-dc", "data-dt", "data-de"] });
window.__boxAttrs = function (spec) { var o = lkParse(spec); return o.dc && DECOR[o.dc] ? ' data-dc="' + o.dc + '" data-dt="' + (o.dt || "") + '" data-de="' + (o.de || "") + '" data-dbox="1"' : ""; };
window.__boxApply = function (el, spec) { ["data-dc", "data-dt", "data-de", "data-dbox"].forEach(function (n) { el.removeAttribute(n); }); el.style.cssText = window.__boxCss(spec); var o = lkParse(spec); if (o.dc && DECOR[o.dc]) { el.setAttribute("data-dc", o.dc); el.setAttribute("data-dt", o.dt || ""); el.setAttribute("data-de", o.de || ""); el.setAttribute("data-dbox", "1"); } else { var sv = el.querySelector(":scope > svg.lbdc"); if (sv) sv.remove(); } hbDecorScan(el.parentNode || d); };
var SHP = {   // corners that bend: some big and round, some sharp
  l: { r: "22px 4px 22px 4px" }, m: { r: "4px 22px 4px 22px" }, t: { r: "18px 18px 0 0" }, b: { r: "30% 70% 70% 30% / 30% 30% 70% 70%" }, q: { r: "18px 18px 18px 2px" }
};
function hbShape(S, sh) { var d0 = SHP[sh]; if (!d0) return false; S("border-radius", d0.r); return true; }
function hbAutoFor(it, k) { var bg = k.bg ? hbCol(k.bg) : ((it.st === "solid" || it.st === "grad") && it.c ? hbCol(it.c) : ""); return bg ? hbAuto(bg) : ""; }
function lkParse(s) { var o = {}; String(s || "").split(";").forEach(function (p) { var k = p.split("="); if (k[0] && k[1] !== undefined && k[1] !== "") o[k[0]] = k[1]; }); return o; }
function hbBox(el, it) {   // the same look options, for a text / table block
  var k = lkParse(it.lk), S = function (p, v) { el.style.setProperty(p, v, "important"); }, hc = hbCol(it.c), any = it.c || it.lk || it.sh;
  if (el.classList && el.classList.contains("hmtx")) { var wv = k.wd || (window.innerWidth <= 640 ? "w" : ""), mg = { w: 10, e: 22 }[wv] || 0; if (mg) { S("margin-left", "-" + mg + "px"); S("margin-right", "-" + mg + "px"); S("width", "calc(100% + " + 2 * mg + "px)"); S("max-width", "none"); } }
  if (!any) return; if (it.c) el.style.setProperty("--hc", hc);
  if (k.bg) S("background-color", hbCol(k.bg)); else if (it.c) S("background-color", "color-mix(in srgb," + hc + " 16%,transparent)");
  if (k.bp === "dots") { S("background-image", "radial-gradient(rgba(0,0,0,.22) 1.6px,transparent 1.7px)"); S("background-size", "11px 11px"); }
  else if (k.bp === "stripes") S("background-image", "repeating-linear-gradient(45deg,rgba(255,255,255,.22) 0 8px,transparent 8px 16px)");
  else if (k.bp === "grid") { S("background-image", "linear-gradient(rgba(0,0,0,.14) 1px,transparent 1px),linear-gradient(90deg,rgba(0,0,0,.14) 1px,transparent 1px)"); S("background-size", "14px 14px"); }
  if (k.tc) { var tcv = k.tc === "auto" ? hbAutoFor(it, k) : hbCol(k.tc); if (tcv) S("color", tcv); } if (k.fs) S("font-size", { s: "13px", m: "15px", l: "18px", x: "23px", h: "30px" }[k.fs] || "15px");
  if (k.fw) S("font-weight", { n: "400", b: "700", h: "900" }[k.fw] || "700"); if (k.fi) S("font-style", "italic"); if (k.tt) S("text-transform", "uppercase");
  if (k.al) S("text-align", { l: "left", c: "center", r: "right" }[k.al] || "left");
  var bw = k.bw === undefined ? (k.bc || k.bs || it.c ? 2 : 0) : +k.bw; if (bw || k.bc || k.bs) S("border", ({ 0: 0, 1: 1, 2: 2, 3: 3.5, 4: 6 }[bw]) + "px " + (k.bs || "solid") + " " + (hbCol(k.bc) || (it.c ? hc : "var(--line,#999)")));
  if (k.shd) S("box-shadow", { n: "none", soft: "0 2px 8px rgba(0,0,0,.28)", strong: "0 8px 20px rgba(0,0,0,.5)", glow: "0 0 14px var(--hc,var(--accent,#c9a0ff))", d3: "0 4px 0 var(--hc,var(--accent,#c9a0ff))", inner: "inset 0 0 12px rgba(0,0,0,.35)" }[k.shd] || "none");
  if (!hbShape(S, it.sh)) S("border-radius", it.sh === "p" ? "28px" : it.sh === "s" ? "4px" : "14px"); S("padding", { n: "0", c: "2px 4px", r: "12px 16px", x: "20px 26px" }[k.pd] || "4px 6px"); hbDecor(S, k, 1, el);
}
function hbLook(b, it, ic) {   // every button look option, as plain CSS (no animation, so no lag)
  b.classList.add.apply(b.classList, ["hb"].concat(it.st || it.c ? ["hs-" + (it.st || "soft")] : [], it.sh ? ["hsh-" + it.sh] : []));
  if (it.c) b.style.setProperty("--hc", hbCol(it.c));
  var k = lkParse(it.lk), S = function (p, v) { b.style.setProperty(p, v, "important"); };
  if (k.bg) S("background-color", hbCol(k.bg));
  if (k.bp === "dots") { S("background-image", "radial-gradient(rgba(0,0,0,.22) 1.6px,transparent 1.7px)"); S("background-size", "11px 11px"); }
  else if (k.bp === "stripes") { S("background-image", "repeating-linear-gradient(45deg,rgba(255,255,255,.22) 0 8px,transparent 8px 16px)"); }
  else if (k.bp === "grid") { S("background-image", "linear-gradient(rgba(0,0,0,.14) 1px,transparent 1px),linear-gradient(90deg,rgba(0,0,0,.14) 1px,transparent 1px)"); S("background-size", "14px 14px"); }
  if (k.tc) { var tcv = k.tc === "auto" ? hbAutoFor(it, k) : hbCol(k.tc); if (tcv) S("color", tcv); }
  if (k.fs) S("font-size", { s: "13px", m: "15px", l: "18px", x: "23px", h: "30px" }[k.fs] || "15px");
  if (k.fw) S("font-weight", { n: "400", b: "700", h: "900" }[k.fw] || "700");
  if (k.fi) S("font-style", "italic");
  if (k.tt) S("text-transform", "uppercase"), S("letter-spacing", ".05em");
  if (k.al) { S("justify-content", { l: "flex-start", c: "center", r: "flex-end" }[k.al] || "flex-start"); S("text-align", { l: "left", c: "center", r: "right" }[k.al] || "left"); }
  if (k.bw !== undefined || k.bc || k.bs) S("border", ({ 0: 0, 1: 1, 2: 2, 3: 3.5, 4: 6 }[k.bw === undefined ? 2 : k.bw]) + "px " + (k.bs || "solid") + " " + (hbCol(k.bc) || "var(--hc,var(--accent,#c9a0ff))"));
  if (k.shd) S("box-shadow", { n: "none", soft: "0 2px 8px rgba(0,0,0,.28)", strong: "0 8px 20px rgba(0,0,0,.5)", glow: "0 0 14px var(--hc,var(--accent,#c9a0ff))", d3: "0 4px 0 var(--hc,var(--accent,#c9a0ff))", inner: "inset 0 0 12px rgba(0,0,0,.35)" }[k.shd] || "none");
  if (k.pd) S("padding", { n: "0", c: "3px 9px", r: "14px 20px", x: "24px 30px" }[k.pd] || "6px 12px");
  if (k.ip === "t") { S("flex-direction", "column"); S("text-align", "center"); S("justify-content", "center"); S("gap", "4px"); }
  if (k.hv) b.classList.add("hv-" + k.hv);
  hbDecor(S, k, 0, b); hbShape(S, it.sh);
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
        var ck = d.createElement("button"); ck.type = "button"; ck.className = "hbsel" + (HSEL[it.id] ? " on" : ""); ck.textContent = HSEL[it.id] ? "✔" : ""; ck.title = "Select (drag, ✏️ and the bar at the bottom then work on all selected)"; ck.setAttribute("aria-label", "Select");
        ck.onpointerdown = ck.onmousedown = function (e) { e.preventDefault(); e.stopPropagation(); };
        ck.onclick = function (e) { e.preventDefault(); e.stopPropagation(); var y = window.pageYOffset; if (HSEL[it.id]) delete HSEL[it.id]; else HSEL[it.id] = 1; ck.classList.toggle("on", !!HSEL[it.id]); ck.textContent = HSEL[it.id] ? "✔" : ""; hbMulti(); [0, 30, 120].forEach(function (t) { setTimeout(function () { window.scrollTo(0, y); }, t); }); };
        cell.appendChild(ck);
      }
      if (it.t === "text") {
        cell.className = "hmc z-f hmtx"; cell.style.cssText = "flex:1 0 100%;width:100%"; hbBox(cell, it); b = d.createElement("div"); b.className = "nsyl"; b.style.cssText = "width:100%;text-align:left;padding:0;margin:0"; if (window.__docs) b.innerHTML = window.__docs.html(it.v); else b.textContent = it.v;
        if (adm && !editing) { var te = d.createElement("button"); te.type = "button"; te.className = "nlkb"; te.textContent = "✏️ Edit"; te.onclick = function () { hbText(it, cell); };
          var bar = d.createElement("div"); bar.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"; bar.appendChild(te);
          [["↑ Up", function () { hbStep(it.id, -1); }], ["↓ Down", function () { hbStep(it.id, 1); }], ["🎨 Look", function () { hbEditor(hbList().map(function (x) { return x.id; }).indexOf(it.id), [it.id]); }], ["⠿ Drag", function () { HEDIT = true; hbRender(); }], ["🗑 Delete", function () { if (confirm("Delete this block?")) hbSave(hbList().filter(function (y) { return y.id !== it.id; })); }]].forEach(function (a) { var x = d.createElement("button"); x.type = "button"; x.className = "nlkb"; x.textContent = a[0]; x.onclick = a[1]; bar.appendChild(x); });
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
        mk("✏️", function () { var sel = Object.keys(HSEL); if (HSEL[it.id] && sel.length > 1) hbEditor(i, hbList().map(function (x) { return x.id; }).filter(function (x) { return HSEL[x]; })); else if (it.t === "text") hbText(it, cell); else hbEditor(i); });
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
    var tb = d.createElement("button"); tb.type = "button"; tb.textContent = "↩ Deleted buttons"; tb.onclick = hbTrashDlg;
    var pk = d.createElement("button"); pk.type = "button"; pk.textContent = "📂 Add from Notes"; pk.onclick = hbPick;
    bar2.appendChild(add); bar2.appendChild(tb); bar2.appendChild(pk); bar2.appendChild(tx); bar2.appendChild(ed); c.appendChild(bar2);
  }
  hbFit();
}
async function hbSave(list) {
  var p = adminPin(); if (!p) { alert("Open the admin page once in this tab (it asks the admin PIN), then try again."); return false; }
  var old = HB; HB = list; hbRender();
  try { var gone = old.filter(function (x) { return !list.some(function (y) { return y.id === x.id; }); }); if (gone.length) { var tr = JSON.parse(localStorage.getItem("hbTrash") || "[]"); gone.forEach(function (x) { tr = tr.filter(function (y) { return y.id !== x.id; }); tr.unshift(x); }); localStorage.setItem("hbTrash", JSON.stringify(tr.slice(0, 40))); } } catch (e) {}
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
function hbEditor(idx, bulk, ext) {
  var cur = ext ? Object.assign({ i: "", l: "Sample", t: "url", v: "x", nt: 0 }, ext.look) : idx >= 0 ? hbList()[idx] : { i: "", l: "", t: "item", v: "", nt: 0 };
  var m = d.createElement("div"); m.className = "modal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true");
  if (!d.getElementById("hbPcss")) { var st0 = d.createElement("style"); st0.id = "hbPcss"; st0.textContent = ".hbpw{display:grid;grid-template-columns:minmax(230px,290px) 1fr;gap:22px}@media(max-width:760px){.hbpw{grid-template-columns:1fr}}.hbpl{position:sticky;top:0;align-self:start;padding:14px;border-radius:14px;background:color-mix(in srgb,var(--text,#000) 6%,transparent);z-index:2}.hbtabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}.hbtabs button{margin:0;padding:8px 18px;border:1.5px solid var(--line,#ccc);border-radius:999px;background:var(--panel,#fff);color:inherit;font:700 14px system-ui,sans-serif;cursor:pointer}.hbtabs button.on{background:var(--accent,#c9a0ff);border-color:var(--accent,#c9a0ff);color:var(--onacc,#fff)}.hbpn[hidden]{display:none}.hbpn h4{margin:18px 0 8px;font-size:15px;padding-top:10px;border-top:1px solid var(--line,#ccc)}.hbpn h4 small{font-weight:400;opacity:.7;font-size:12px}.hbpn>label{font-size:12px;font-weight:700;opacity:.75;display:block;margin:0 0 3px}.hbf{margin:0 0 12px}.hbf>label{font-size:12px;font-weight:700;opacity:.75;display:block;margin:0 0 4px}.hbtls{display:flex;flex-wrap:wrap;gap:6px}.hbtl{display:flex;flex-direction:column;align-items:center;gap:4px;width:84px;padding:7px 4px;margin:0;border:2px solid var(--line,#ccc);border-radius:12px;background:var(--panel,#fff);color:inherit;font:600 11px system-ui,sans-serif;cursor:pointer}.hbtl.on{border-color:var(--accent,#c9a0ff);background:color-mix(in srgb,var(--accent,#c9a0ff) 22%,var(--panel,#fff))}.hbtl i{display:block;box-sizing:border-box;min-width:46px;min-height:26px;line-height:26px;text-align:center;font-style:normal;border-radius:6px;color:inherit;overflow:hidden}.hbpgi{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:4px 0 10px}.hbpgi .hmc{flex:none!important;margin:3px!important;width:auto!important}.hbpg>b{font-size:12px;opacity:.75;text-transform:uppercase;letter-spacing:.06em}.hbcfg{display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:14px}.hbcf>label{font-size:12px;font-weight:700;opacity:.75;display:block;margin:0 0 4px}.hbcfs{display:flex;flex-wrap:wrap;gap:6px}.hbsw{display:flex;flex-direction:column;align-items:center;gap:3px;width:56px;margin:0;padding:5px 2px;border:2px solid var(--line,#ccc);border-radius:12px;background:var(--panel,#fff);color:inherit;font:600 10px system-ui,sans-serif;cursor:pointer}.hbsw.on{border-color:var(--text,#000)}.hbsw i{display:block;width:30px;height:30px;border-radius:50%;border:1px solid var(--line,#999);box-sizing:border-box;font-style:normal;line-height:28px;text-align:center;font-size:13px}.hbsw input[type=color]{width:30px;height:30px;padding:0;border:0;background:none;cursor:pointer}.hbsl{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:12px}.hbsl input{flex:1}.hbsl[hidden]{display:none}"; d.head.appendChild(st0); }
  var BSS = "border-style:solid;border-color:var(--text,#555);", TILES = {
    hbSt: [["", "Normal", "border:1.5px solid var(--line,#999)"], ["soft", "Soft fill", "background:color-mix(in srgb,var(--accent) 30%,transparent);border:1.5px solid var(--accent)"], ["solid", "Solid", "background:var(--accent)"], ["grad", "Gradient", "background:linear-gradient(135deg,var(--accent),#fff)"], ["out", "Outline", "border:2.5px solid var(--accent)"], ["glow", "Glow", "border:2px solid var(--accent);box-shadow:0 0 8px var(--accent)"], ["text", "Just text", "border-bottom:3px solid var(--accent);border-radius:0"]],
    hbSh: [["", "Rounded", BSS + "border-width:2px;border-radius:8px"], ["p", "Pill", BSS + "border-width:2px;border-radius:99px"], ["s", "Square", BSS + "border-width:2px;border-radius:0"], ["l", "Leaf", BSS + "border-width:2px;border-radius:14px 2px 14px 2px"], ["m", "Leaf 2", BSS + "border-width:2px;border-radius:2px 14px 2px 14px"], ["t", "Tab", BSS + "border-width:2px;border-radius:12px 12px 0 0"], ["b", "Blob", BSS + "border-width:2px;border-radius:30% 70% 70% 30% / 30% 30% 70% 70%"], ["q", "Bubble", BSS + "border-width:2px;border-radius:12px 12px 12px 1px"]],
    hbBw: [["", "Automatic", "border:1.5px dotted var(--text)"], ["0", "None", "border:1px dashed transparent"], ["1", "Thin", BSS + "border-width:1px"], ["2", "Medium", BSS + "border-width:2px"], ["3", "Thick", BSS + "border-width:3.5px"], ["4", "Heavy", BSS + "border-width:6px"]],
    hbBs: [["", "Solid", BSS + "border-width:3px"], ["dashed", "Dashed", "border:3px dashed var(--text)"], ["dotted", "Dotted", "border:3px dotted var(--text)"], ["double", "Double", "border:6px double var(--text)"]],
    hbShd: [["", "Automatic", ""], ["n", "None", ""], ["soft", "Soft", "box-shadow:0 2px 6px rgba(0,0,0,.45)"], ["strong", "Strong", "box-shadow:0 6px 14px rgba(0,0,0,.65)"], ["glow", "Glow", "box-shadow:0 0 10px var(--accent)"], ["d3", "3D edge", "box-shadow:0 4px 0 var(--accent)"], ["inner", "Inside", "box-shadow:inset 0 0 8px rgba(0,0,0,.6)"]],
    hbBp: [["", "None", ""], ["dots", "Dots", "background-image:radial-gradient(rgba(0,0,0,.5) 1.6px,transparent 1.7px);background-size:8px 8px"], ["stripes", "Stripes", "background-image:repeating-linear-gradient(45deg,rgba(0,0,0,.35) 0 4px,transparent 4px 8px)"], ["grid", "Grid", "background-image:linear-gradient(rgba(0,0,0,.4) 1px,transparent 1px),linear-gradient(90deg,rgba(0,0,0,.4) 1px,transparent 1px);background-size:8px 8px"]],
    hbFs: [["", "Normal", "", "Aa"], ["s", "Small", "font-size:11px", "Aa"], ["m", "Medium", "font-size:14px", "Aa"], ["l", "Large", "font-size:18px", "Aa"], ["x", "Extra large", "font-size:22px", "Aa"], ["h", "Huge", "font-size:28px", "Aa"]],
    hbFw: [["", "Normal", "", "Aa"], ["n", "Light", "font-weight:300", "Aa"], ["b", "Bold", "font-weight:700", "Aa"], ["h", "Heavy", "font-weight:900", "Aa"]],
    hbAl: [["", "Default", "", "·"], ["l", "Left", "", "⇤"], ["c", "Centre", "", "↔"], ["r", "Right", "", "⇥"]],
    hbIs: [["", "Normal", "font-size:16px", "😀"], ["s", "Small", "font-size:12px", "😀"], ["m", "Medium", "font-size:16px", "😀"], ["l", "Large", "font-size:22px", "😀"], ["x", "Extra large", "font-size:28px", "😀"], ["h", "Huge", "font-size:36px", "😀"]],
    hbIp: [["", "Beside the name", "", "◧"], ["t", "Above the name", "", "⬒"]],
    hbPd: [["n", "None", "padding:0;border:1px solid var(--text)", ""], ["", "Normal", "padding:5px 9px;border:1px solid var(--text)", ""], ["c", "Compact", "padding:1px 3px;border:1px solid var(--text)", ""], ["r", "Roomy", "padding:9px 14px;border:1px solid var(--text)", ""], ["x", "Very roomy", "padding:14px 22px;border:1px solid var(--text)", ""]],
    hbDc: [["", "None", "", "—"]].concat(Object.keys(DECOR).map(function (id) { return [id, DECOR[id].l, "width:96px;height:20px;min-height:0;background:#fff url('" + decTile(id, "t") + "') repeat-x left center;background-size:auto 16px;border:1px solid var(--line,#999)", ""]; })),
    hbDe: [["", "All four sides", "", "▣"], ["tb", "Top and bottom", "", "☰"], ["lr", "Left and right", "", "▥"], ["t", "Top only", "", "▔"], ["b", "Bottom only", "", "▁"]],
    hbDt: [["s", "Thin", "", "▫"], ["", "Normal", "", "◽"], ["l", "Big", "", "⬜"]],
    hbWd: [["", "Normal (wider on phones)", "", "▭"], ["w", "Wider", "", "▬"], ["e", "Edge to edge", "", "█"]],
    hbHv: [["", "Nothing", "", "—"], ["lift", "Lift up", "", "⬆"], ["grow", "Grow", "", "⤢"], ["tilt", "Tilt", "", "↻"], ["glow", "Glow", "", "✨"]],
    hbZ: [["s", "Small", "width:20px;height:12px;min-width:0;min-height:0;background:var(--accent)", ""], ["m", "Medium", "width:32px;height:12px;min-width:0;min-height:0;background:var(--accent)", ""], ["w", "Wide", "width:46px;height:12px;min-width:0;min-height:0;background:var(--accent)", ""], ["f", "Full width", "width:64px;height:12px;min-width:0;min-height:0;background:var(--accent)", ""]]
  };
  function fld(id, label) { return '<div class="hbf"><label for="' + id + '">' + label + '</label><select id="' + id + '">' + TILES[id].map(function (t) { return '<option value="' + t[0] + '">' + t[1] + "</option>"; }).join("") + "</select></div>"; }
  function cfH(id, label, auto) {   // colour chooser: theme colours (with a darker / brighter slider), a custom colour, or none
    var sw = [["", "None"], ["@accent", "Accent"], ["@text", "Text"], ["@panel", "Page"], ["@ok", "Green"], ["@bad", "Red"], ["@muted", "Grey"]];
    return '<div class="hbcf" id="' + id + '" data-v=""><label>' + label + '</label><div class="hbcfs">' + sw.map(function (s) { return '<button type="button" class="hbsw" data-b="' + s[0] + '" title="' + s[1] + '"><i style="background:' + (s[0] ? hbCol(s[0]) : "transparent") + '">' + (s[0] ? "" : "∅") + "</i><span>" + s[1] + "</span></button>"; }).join("") + (auto ? '<button type="button" class="hbsw" data-b="auto" title="Black or white, whichever is readable"><i>A</i><span>Auto</span></button>' : "") + '<label class="hbsw hbcu"><input type="color" value="#1e88e5"><span>Custom</span></label></div><div class="hbsl" hidden><span>Darker</span><input type="range" min="-70" max="70" value="0" aria-label="Darker or brighter"><span>Brighter</span></div></div>';
  }
  m.innerHTML = '<div class="mbox" style="text-align:left;max-height:94vh;overflow:auto;width:min(1040px,97vw);max-width:none;padding:22px 28px;box-sizing:border-box"><h3 style="margin:0 0 12px">' + (ext ? "🖼 Frame for this text" : idx >= 0 ? "✏️ Button design" : "➕ New button") + '</h3><div class="hbpw"><div class="hbpl"><div class="tiny" style="margin:0 0 8px">Live preview</div><div class="hmG"><div class="hmc z-w" id="hbPvw" style="flex:1 0 100%"></div></div><div class="tiny" style="margin-top:10px">Everything you change shows here first.</div></div><div class="hbpr"><div class="hbtabs"><button type="button" data-tab="g" class="on">General</button><button type="button" data-tab="d">Design</button></div>' +
    '<div class="hbpn" data-pn="g"><label for="hbI">Icon (an emoji)</label><input id="hbI" maxlength="8" placeholder="e.g. 📄"><label for="hbL">Name on the button</label><input id="hbL" maxlength="40" placeholder="e.g. Math cover page"><label for="hbT">What does it open?</label><select id="hbT"><option value="item">A ready-made file / cover page (from Tools)</option><option value="file">Files / folders from Notes</option><option value="url">A page, HTML file or link</option><option value="go">A tab of this site</option><option value="tool">A tool</option><option value="ai">The AI chat</option></select><div id="hbV"></div><h4>Button size</h4>' + fld("hbZ", "Size") + '</div>' +
    '<div class="hbpn" data-pn="d" hidden><label for="hbCp">Copy the design of another button</label><select id="hbCp" style="width:100%"></select><h4>1 · Ready-made designs <small>tap one, then change anything you like below</small></h4><div id="hbPs"></div>' +
    '<h4>2 · Colours <small>theme colours follow your theme; the slider makes them darker or brighter</small></h4><div class="hbcfg">' + cfH("hbMc", "Main colour") + cfH("hbBg", "Background colour") + cfH("hbTc", "Text colour", 1) + cfH("hbBc", "Border colour") + '</div>' +
    '<h4>3 · Shape &amp; border</h4>' + fld("hbSt", "Style") + fld("hbSh", "Shape") + fld("hbBw", "Border thickness") + fld("hbBs", "Border line") +
    '<h4>4 · Decorated edge <small>little pictures along the border: they sit on the edge and add almost no space</small></h4>' + fld("hbDc", "Picture border") + fld("hbDe", "Which edges") + fld("hbDt", "How thick") + '<h4>5 · Shadow &amp; pattern</h4>' + fld("hbShd", "Shadow") + fld("hbBp", "Pattern (a texture behind the text)") +
    '<h4>6 · Text</h4>' + fld("hbFs", "Text size") + fld("hbFw", "Text weight") + fld("hbAl", "Text position") + '<div class="hbf"><label>Style</label><label style="display:flex;gap:6px;align-items:center;font-weight:400"><input type="checkbox" id="hbFi" style="width:auto;margin:0"> Italic</label><label style="display:flex;gap:6px;align-items:center;font-weight:400"><input type="checkbox" id="hbTt" style="width:auto;margin:0"> CAPITALS</label></div>' +
    '<h4>7 · Icon</h4>' + fld("hbIs", "Icon size") + fld("hbIp", "Icon position") + '<h4>8 · Spacing &amp; hover</h4>' + fld("hbPd", "Space inside the button or block") + fld("hbWd", "Width of a text block on Home (text blocks only)") + fld("hbHv", "When you hover or touch it") + '</div>' +
    (idx < 0 && !ext ? '<div class="tiny" style="margin-top:12px">The new button appears at the very top of Home. Then drag it (or press ↑ ↓) in ✏️ Edit buttons to put it where you want.</div>' : '') +
    '</div></div><div class="errmsg hidden" id="hbE"></div><div style="margin-top:14px"><button class="p" id="hbS" type="button" style="padding:12px 26px">Save</button> <button class="s" id="hbX" type="button" style="padding:12px 26px">Cancel</button> <button class="s" id="hbRm" type="button" style="padding:12px 26px" hidden>Remove the frame</button></div></div>';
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
  var LKC = [["bg", "hbBg", 1], ["bc", "hbBc", 1], ["tc", "hbTc", 1], ["bw", "hbBw"], ["bs", "hbBs"], ["shd", "hbShd"], ["bp", "hbBp"], ["fs", "hbFs"], ["fw", "hbFw"], ["al", "hbAl"], ["is", "hbIs"], ["ip", "hbIp"], ["pd", "hbPd"], ["hv", "hbHv"], ["dc", "hbDc"], ["de", "hbDe"], ["dt", "hbDt"], ["wd", "hbWd"]];
  function cfSet(id, v) {   // show a colour in its chooser (without rebuilding it, so the phone colour picker stays open)
    var el = q(id), mm = /^@([a-z]+)(?:-([dl])(\d{1,2}))?$/.exec(v), base = mm ? "@" + mm[1] : v, hex = /^#[0-9a-fA-F]{6}$/.test(v);
    el.setAttribute("data-v", v);
    [].forEach.call(el.querySelectorAll(".hbsw[data-b]"), function (b) { b.classList.toggle("on", b.getAttribute("data-b") === base); });
    el.querySelector(".hbcu").classList.toggle("on", hex); if (hex) el.querySelector("input[type=color]").value = v;
    var sl = el.querySelector(".hbsl"); sl.hidden = !mm; if (mm) sl.querySelector("input").value = mm[2] ? (mm[2] === "d" ? -mm[3] : +mm[3]) : 0;
    if (id === "hbMc") col = v;
  }
  function cfGet(id) { return q(id).getAttribute("data-v") || ""; }
  function sfx(s) { s = +s; return s < 0 ? "-d" + (-s) : s > 0 ? "-l" + s : ""; }
  function syncTiles() { [].forEach.call(m.querySelectorAll(".hbtls"), function (b) { var v = q(b.getAttribute("data-for")).value; [].forEach.call(b.children, function (x) { x.classList.toggle("on", x.getAttribute("data-v") === v); }); }); }
  Object.keys(TILES).forEach(function (sid) {
    var sel = q(sid), box = d.createElement("div"); box.className = "hbtls"; box.setAttribute("data-for", sid);
    box.innerHTML = TILES[sid].map(function (t) { return '<button type="button" class="hbtl" data-v="' + t[0] + '"><i style="' + t[2] + '">' + (t[3] || "") + "</i><span>" + t[1] + "</span></button>"; }).join("");
    sel.style.display = "none"; sel.parentNode.appendChild(box);
  });
  function setLook(k) {
    LKC.forEach(function (c) { var v = k[c[0]] || ""; if (c[2]) cfSet(c[1], v); else q(c[1]).value = v; });
    q("hbFi").checked = !!k.fi; q("hbTt").checked = !!k.tt; syncTiles();
  }
  function lkStr() {
    var o = []; LKC.forEach(function (c) { if (c[2]) { var v = cfGet(c[1]); if (v) o.push(c[0] + "=" + v); } else if (q(c[1]).value !== "") o.push(c[0] + "=" + q(c[1]).value); });
    if (q("hbFi").checked) o.push("fi=1"); if (q("hbTt").checked) o.push("tt=1"); return o.join(";");
  }
  function spec() { return { c: cfGet("hbMc"), st: q("hbSt").value, sh: q("hbSh").value, lk: lkStr() }; }
  function applySpec(p) { cfSet("hbMc", p.c || ""); q("hbSt").value = p.st || ""; q("hbSh").value = p.sh || ""; setLook(lkParse(p.lk)); }
  function pvUpdate() {
    var host = q("hbPvw"), sp = spec();
    if (ext) { host.className = ""; host.innerHTML = '<div class="nsyl">Your text sits inside this frame.<br><b>Bold</b>, lists and tables work as usual.</div>'; hbBox(host.firstChild, sp); return; }
    var z = q("hbZ").value, b = d.createElement("button"), ic = d.createElement("span");
    host.className = "hmc z-" + z; b.type = "button"; b.className = "z-" + z; ic.textContent = q("hbI").value.trim() || "🔗";
    hbLook(b, sp, ic); b.appendChild(ic); b.appendChild(d.createTextNode(q("hbL").value.trim() || "Your button")); host.innerHTML = ""; host.appendChild(b);
  }
  var PSG = [
    ["Simple", [["Plain link", { c: "@accent-d20", st: "text", lk: "fw=b;hv=lift" }], ["Soft card", { c: "@accent", st: "soft", lk: "bw=1;shd=soft;pd=r;hv=lift" }], ["Outline pill", { c: "@accent", st: "out", sh: "p", lk: "fw=b;hv=grow" }], ["Clean block", { c: "@accent", st: "solid", sh: "s", lk: "tc=auto;fw=b" }], ["Quiet chip", { sh: "p", lk: "bg=@muted-l60;tc=@text;bw=0" }], ["Underline", { c: "@accent", st: "text", lk: "fw=h;tt=1;hv=lift" }]]],
    ["Cool", [["Neon", { c: "@accent", st: "glow", lk: "bg=@panel;tc=@accent-l20;bw=2;shd=glow;fw=b;hv=glow" }], ["Glass", { c: "@accent", st: "soft", lk: "bw=1;bc=@accent-l40;shd=soft;fw=b" }], ["Midnight", { sh: "p", lk: "bg=@text;tc=@panel;fw=b;hv=grow" }], ["Terminal", { c: "@accent", st: "out", sh: "s", lk: "bg=@text;tc=@accent-l40;bc=@accent;bw=2;fw=b;tt=1;fs=m" }], ["Ice", { c: "@accent-l40", st: "soft", sh: "p", lk: "shd=glow;bw=1;fw=b;hv=glow" }], ["Cyber", { c: "@accent", st: "out", sh: "s", lk: "bs=dashed;bw=3;tt=1;fw=h;shd=glow;hv=tilt" }], ["Holo", { c: "@accent", st: "grad", sh: "p", lk: "tc=auto;shd=glow;bw=1;bc=@accent-l60;fw=b;hv=grow" }], ["Steel", { c: "@muted", st: "solid", sh: "s", lk: "tc=auto;shd=strong;bw=2;bc=@muted-d30;fw=b" }]]],
    ["Colourful", [["Candy", { c: "@accent", st: "grad", sh: "p", lk: "tc=auto;fw=b;shd=soft;hv=grow" }], ["Bubblegum", { c: "@accent-l45", st: "grad", sh: "p", lk: "tc=@text;fw=h;shd=d3;bc=@accent;hv=lift" }], ["Sunset", { c: "@accent-l20", st: "grad", lk: "tc=auto;fw=h;shd=strong;hv=grow" }], ["Confetti", { c: "@accent-l60", st: "soft", lk: "bp=dots;bw=2;bs=dashed;fw=b" }], ["Stripes", { c: "@accent", st: "solid", lk: "bp=stripes;tc=auto;fw=b" }], ["Pop art", { c: "@accent", st: "solid", sh: "s", lk: "tc=auto;bw=4;bc=@text;shd=d3;fw=h;tt=1;hv=lift" }], ["Grid paper", { c: "@accent-l50", st: "soft", lk: "bp=grid;bw=2;bs=dashed" }], ["Sticker", { c: "@accent", st: "solid", sh: "p", lk: "tc=auto;bw=3;bc=@text;shd=d3;fw=h;hv=lift" }]]],
    ["Kawaii", [["Cotton candy", { c: "@accent-l65", st: "soft", sh: "p", lk: "bw=2;bs=dashed;bc=@accent;fw=b;hv=grow" }], ["Marshmallow", { c: "@accent-l80", st: "soft", sh: "p", lk: "bw=1;bc=@accent-l40;shd=soft;pd=r;fw=b;hv=grow" }], ["Sparkle", { c: "@accent-l60", st: "soft", sh: "p", lk: "bp=dots;shd=glow;bw=2;bc=@accent-l30;fw=b;hv=tilt" }], ["Bubble tile", { c: "@accent-l60", st: "soft", sh: "p", lk: "ip=t;is=h;al=c;pd=x;fw=b;shd=soft;hv=grow" }], ["Cloud", { c: "@accent-l85", st: "soft", sh: "p", lk: "shd=strong;bw=0;pd=r;fs=l;fw=b;hv=lift" }], ["Sticker sheet", { c: "@accent-l70", st: "soft", lk: "bw=3;bs=dotted;bc=@accent;pd=r;fw=h;hv=tilt" }]]],
    ["Legendary", [["Gold", { c: "#d4af37", st: "grad", lk: "tc=#3b2a00;bw=2;bc=#8a6d00;shd=glow;fw=h;tt=1;hv=grow" }], ["Royal", { c: "@accent-d45", st: "grad", sh: "s", lk: "tc=#ffe9a8;bw=3;bc=#d4af37;shd=glow;fw=h;tt=1;pd=r;hv=grow" }], ["Epic", { c: "@accent", st: "grad", lk: "tc=auto;bs=double;bw=4;bc=@accent-l60;shd=glow;fw=h;hv=glow" }], ["Mythic", { st: "out", sh: "s", lk: "bg=@text;tc=#ffd76a;bs=double;bw=4;bc=#d4af37;shd=glow;fw=h;tt=1;pd=r" }], ["Dragon", { c: "@bad", st: "grad", sh: "s", lk: "tc=#ffe9a8;bw=3;bc=#d4af37;shd=strong;fw=h;tt=1;hv=tilt" }], ["Diamond", { c: "@accent-l50", st: "soft", sh: "p", lk: "bc=@panel;bw=3;shd=glow;fw=h;hv=glow;fs=l" }], ["Crown tile", { c: "@accent-d45", st: "grad", lk: "ip=t;is=h;al=c;pd=x;tc=#ffe9a8;bw=3;bc=#d4af37;shd=glow;fw=h;hv=grow" }]]],
    ["Cut-outs &amp; bent corners (follow the theme)", [["Leaf", { c: "@accent", st: "soft", sh: "l", lk: "bw=2;fw=b;hv=lift" }], ["Leaf solid", { c: "@accent-d10", st: "solid", sh: "m", lk: "tc=auto;fw=b;shd=soft;hv=grow" }], ["Blob", { c: "@accent-l50", st: "soft", sh: "b", lk: "bw=0;fw=b;pd=r;hv=grow" }], ["Tab", { c: "@accent", st: "soft", sh: "t", lk: "bw=2;fw=b" }], ["Speech bubble", { c: "@accent", st: "solid", sh: "q", lk: "tc=auto;fw=b;shd=soft" }], ["Theme wash", { c: "@accent-l70", st: "grad", sh: "p", lk: "tc=@text;fw=b" }], ["Theme duo", { c: "@accent", st: "out", sh: "l", lk: "bg=@accent-l85;bw=3;fw=b" }], ["Theme spotlight", { c: "@accent", st: "glow", sh: "p", lk: "bg=@accent-l80;tc=@text;shd=glow;fw=h" }], ["Theme ink", { st: "out", lk: "bc=@text;bw=2;shd=d3;tc=@text;fw=b" }], ["Theme dusk", { c: "@accent-d50", st: "grad", sh: "m", lk: "tc=@accent-l80;fw=h;tt=1;pd=r" }], ["Theme dawn", { c: "@accent-l40", st: "grad", sh: "b", lk: "tc=auto;fw=b;pd=r" }]]],
    ["Decorated (pictures on the edge)", [["Kawaii garden", { c: "@accent-l75", st: "soft", sh: "p", lk: "dc=k-mix;de=tb;dt=s;fw=b;bw=0" }], ["Cat café", { c: "@accent-l75", st: "soft", lk: "dc=k-cats;de=tb;dt=s;fw=b;bw=0" }], ["Paw trail", { c: "@accent-l80", st: "soft", lk: "dc=k-paws;de=tb;dt=s;bw=0" }], ["Heart lace", { c: "@accent-l80", st: "soft", sh: "p", lk: "dc=k-hearts;dt=s;bw=0;fw=b" }], ["Jungle", { c: "@ok-l75", st: "soft", lk: "dc=j-vine;de=tb;dt=s;bw=0;fw=b" }], ["Leafy", { c: "@ok-l80", st: "soft", lk: "dc=j-leaves;dt=s;bw=0" }], ["Bamboo", { c: "@ok-l80", st: "soft", lk: "dc=j-bamboo;de=tb;dt=s;bw=0" }], ["Garden gate", { c: "@accent-l85", st: "soft", lk: "dc=g-picket;de=t;dt=s;bw=0;fw=b" }], ["Iron gate", { c: "@accent-l85", st: "soft", lk: "dc=g-iron;de=tb;dt=s;bw=0" }], ["Castle", { c: "@muted-l70", st: "soft", lk: "dc=g-castle;de=t;dt=s;bw=0;fw=b" }], ["Legend gold", { st: "out", lk: "bg=@text;tc=#ffd76a;dc=l-gold;de=tb;dt=s;bw=0;fw=h;tt=1" }], ["Greek key", { st: "out", lk: "bg=@text;tc=#ffd76a;dc=l-greek;de=tb;dt=s;bw=0;fw=b" }], ["Study pencils", { c: "@accent-l80", st: "soft", lk: "dc=s-pencils;de=tb;dt=s;bw=0;fw=b" }], ["Ruler", { c: "@accent-l85", st: "soft", lk: "dc=s-ruler;de=b;dt=s;bw=0" }], ["Bunting", { c: "@accent-l85", st: "soft", lk: "dc=c-bunting;de=t;dt=s;bw=0;fw=b" }], ["Scallops", { c: "@accent-l80", st: "soft", lk: "dc=c-scallop;de=b;dt=s;bw=0;fw=b" }], ["Clouds", { c: "@accent-l85", st: "soft", lk: "dc=c-clouds;de=tb;dt=s;bw=0" }], ["Confetti edge", { c: "@accent-l85", st: "soft", lk: "dc=c-dots;de=tb;dt=s;bw=0;fw=b" }]]],
    ["Status &amp; others", [["Success", { c: "@ok", st: "solid", lk: "tc=auto;fw=b;shd=soft" }], ["Danger", { c: "@bad", st: "solid", lk: "tc=auto;fw=h;tt=1;shd=strong;hv=tilt" }], ["Warning", { c: "#fb8c00", st: "soft", lk: "bw=3;fw=b" }], ["Info", { c: "#1e88e5", st: "soft", lk: "bw=2;fw=b" }], ["Highlighter", { c: "#fdd835", st: "solid", lk: "tc=#222222;fw=b;hv=tilt" }], ["Stamp", { c: "@bad", st: "out", sh: "s", lk: "bs=double;bw=4;tt=1;fw=h;fs=m" }], ["Big tile", { c: "@accent", st: "grad", sh: "p", lk: "ip=t;is=h;al=c;pd=x;tc=auto;fw=h;shd=strong;hv=grow" }], ["Retro", { c: "@accent", st: "solid", sh: "s", lk: "tc=auto;bw=3;bc=@text;shd=d3;fw=h;tt=1;fs=m" }], ["Notebook", { c: "@accent", st: "out", lk: "bs=dashed;bw=2;bp=dots;fs=l" }], ["Tile", { c: "@accent", st: "soft", sh: "s", lk: "ip=t;is=h;al=c;pd=r;fw=b;hv=lift" }], ["↺ Reset", {}]]]
  ];
  q("hbPs").innerHTML = PSG.map(function (g, gi) { return '<div class="hbpg"><b>' + g[0] + '</b><div class="hmG hbpgi">' + g[1].map(function (p, pi) { return '<div class="hmc z-s"><button type="button" class="z-s" data-ps="' + gi + "," + pi + '">' + p[0] + "</button></div>"; }).join("") + "</div></div>"; }).join("");
  [].forEach.call(m.querySelectorAll("[data-ps]"), function (b) { var z = b.getAttribute("data-ps").split(","); hbLook(b, PSG[+z[0]][1][+z[1]][1]); });
  q("hbCp").innerHTML = '<option value="">Choose a button…</option>' + hbList().map(function (x, k) { return '<option value="' + k + '">' + E((x.t === "text" ? "📝 " : (x.i || "") + " ") + (x.t === "text" ? String(x.v).slice(0, 30) : x.l)) + "</option>"; }).join("");
  q("hbI").value = cur.i || ""; q("hbL").value = cur.l || ""; q("hbZ").value = hbZ(cur); q("hbT").value = cur.t; paintV();
  q("hbT").onchange = function () { if (q("hbT").value === "file") { m.remove(); hbPick(); } else paintV(); };
  q("hbSt").value = cur.st || ""; q("hbSh").value = cur.sh || ""; cfSet("hbMc", cur.c || ""); setLook(lkParse(cur.lk)); syncTiles();
  m.addEventListener("click", function (e) {
    var b = e.target.closest("button, label.hbcu"); if (!b) return;
    if (b.hasAttribute("data-tab")) { [].forEach.call(m.querySelectorAll("[data-tab]"), function (x) { x.classList.toggle("on", x === b); }); [].forEach.call(m.querySelectorAll("[data-pn]"), function (x) { x.hidden = x.getAttribute("data-pn") !== b.getAttribute("data-tab"); }); }
    else if (b.hasAttribute("data-ps")) { var z = b.getAttribute("data-ps").split(","); applySpec(PSG[+z[0]][1][+z[1]][1]); }
    else if (b.classList.contains("hbtl")) { q(b.parentNode.getAttribute("data-for")).value = b.getAttribute("data-v"); syncTiles(); }
    else if (b.hasAttribute("data-b")) {
      var cf = b.closest(".hbcf"), base = b.getAttribute("data-b"), sl = cf.querySelector(".hbsl input"); cfSet(cf.id, base && base.charAt(0) === "@" ? base + sfx(sl.value) : base);
      if (cf.id === "hbMc" && col && !q("hbSt").value) { q("hbSt").value = "soft"; syncTiles(); }
    }
    setTimeout(pvUpdate, 0);
  });
  m.addEventListener("input", function (e) {
    var t = e.target, cf = t.closest && t.closest(".hbcf");
    if (cf && t.type === "color") { cfSet(cf.id, t.value); if (cf.id === "hbMc" && !q("hbSt").value) { q("hbSt").value = "soft"; syncTiles(); } }
    else if (cf && t.type === "range") { var v = cfGet(cf.id), mm = /^(@[a-z]+)/.exec(v); if (mm) cfSet(cf.id, mm[1] + sfx(t.value)); }
    setTimeout(pvUpdate, 0);
  });
  m.addEventListener("change", function (e) { if (e.target.id === "hbCp" && e.target.value !== "") { applySpec(hbList()[+e.target.value]); } setTimeout(pvUpdate, 0); });
  if (bulk) { m.querySelector("h3").textContent = "🎨 Design of " + bulk.length + " buttons (changes only the look, not names or targets)"; m.querySelector("[data-tab=g]").hidden = true; m.querySelector("[data-pn=g]").hidden = true; m.querySelector("[data-tab=d]").click(); }
  if (ext) { m.querySelector("[data-tab=g]").hidden = true; m.querySelector("[data-pn=g]").hidden = true; m.querySelector("[data-tab=d]").click(); m.querySelector("#hbCp").parentNode.removeChild(m.querySelector("#hbCp")); var rm = q("hbRm"); rm.hidden = false; rm.onclick = function () { ext.onSave(null); m.remove(); }; }
  pvUpdate();
  function bad(t) { var e = q("hbE"); e.textContent = t; e.classList.remove("hidden"); }
  q("hbX").onclick = function () { m.remove(); };
  m.addEventListener("click", function (e) { if (e.target === m) m.remove(); });
  q("hbS").onclick = async function () {
    if (ext) { ext.onSave(spec()); m.remove(); return; }
    if (bulk) { var lookv = spec(), nb = hbList().map(function (x) { return bulk.indexOf(x.id) >= 0 ? Object.assign({}, x, lookv) : x; }); this.disabled = true; this.textContent = "Saving…"; if (await hbSave(nb)) m.remove(); else { this.disabled = false; this.textContent = "Save"; } return; }
    var t = q("hbT").value, l = q("hbL").value.trim(), v = q("hbVv") ? q("hbVv").value.trim() : ""; if (t === "url") v = hbUrl(v);
    if (!l) { bad("Please type the name of the button."); q("hbL").focus(); return; }
    if (t !== "ai" && !v) { bad(t === "url" ? "Please type the page address." : "Please choose something to open."); return; }
    if (t === "url" && /^\s*(javascript|data|vbscript):/i.test(v)) { bad("This kind of address is not allowed."); return; }
    var it = { id: idx >= 0 ? cur.id : "h" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), i: q("hbI").value.trim(), l: l, t: t, v: t === "ai" ? "" : v, pv: t === "item" && q("hbPvs") ? q("hbPvs").value : "", nt: t === "url" && q("hbNt").checked ? 1 : (t === "item" && q("hbPv") && !q("hbPv").checked ? 1 : 0), c: cfGet("hbMc"), st: q("hbSt").value, sh: q("hbSh").value, lk: lkStr(), p: idx >= 0 ? (cur.p || "a:nOpen") : "top", z: q("hbZ").value };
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
/* ----- a link opens the right tab / tool ----- */
setTimeout(function openFromLink() {
  var u = window.__url0 || "", p = /[?&]p=(home|notes|saved|print|tools)/.exec(u), t = /[?&]tool=([\w-]+)/.exec(u), tries = 0;
  if (!p && !t) return;
  if (p && !/[?&]nf=/.test(u) && !t) { if (p[1] === "saved") { var sb = bar.querySelector('button[data-g="saved"]'); if (sb) sb.click(); } else go(p[1]); window.__urlOn = true; return; }
  if (t) (function wait() {
    var b = d.querySelector('#opts [data-oid="' + t[1] + '"]');
    if (!b) { if (tries++ < 40) setTimeout(wait, 250); return; }
    go("tools"); var o = typeof OPTIONS !== "undefined" ? OPTIONS.filter(function (x) { return x.id === t[1]; })[0] : null;
    if (!o || o.kind !== "file") setTimeout(function () { b.click(); window.__urlOn = true; }, 200); else window.__urlOn = true;
  })();
}, 900);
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
function urlTab() {   // the address bar follows the tab
  var a = mineOpen() ? "saved" : inNotes() ? "notes" : d.body.getAttribute("data-v") || "home";
  if (a === "notes" && window.__lib && window.__lib.syncUrl) { window.__lib.syncUrl(); return; }
  if (window.__urlSet) window.__urlSet({ p: a === "home" ? "" : a, nf: "" });
}
window.__urlRefresh = function () { urlTab(); };
function mark() {
  setTimeout(urlTab, 0);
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