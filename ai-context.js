/* ai-context.js : the file list + admin notes for the Ask AI "Notes mode".
   Loaded by index.html BEFORE ask-bear.js. Needs: SCRIPT_URL (index.html), window.__lib.files (library.js), window.__nvBytes (notes.js).
   - Class files  = the Notes tree (library.js)  +  the public Drive folder "AiContext" (academic calendar, routine ... just upload there: no deploy).
   - Admin notes  = short texts typed on the website (📎 menu > "AI notes", admin only). They use the existing "libtext" action of code.gs
                    under the key "aicontext", so code.gs needs NO change.
   ask-bear.js uses window.__aiCtx = { relevant, catalog, get, parseRefs, parseSend, wantsMore, isAdmin, edit, refresh }.
   Files inside any folder named "bin" (Notes or AiContext) are ignored: move an old exam routine there and the AI forgets it. */
(function () {
"use strict";
var URL_ = (typeof SCRIPT_URL !== "undefined") ? SCRIPT_URL : "";
var FOLDER = "11iXRbaeG_RKEXaotHpA6_6zPFToPo7gu";   // the public Drive folder "AiContext"
var KEY = "aicontext";                              // where the admin notes live (libtext key)
var INLINE_MAX = 2500;                              // admin notes up to this many characters are always sent; longer ones are fetched on request
var CAT_MAX = 450;                                  // at most this many files in the list the AI sees (the list is grouped by folder, about 8 tokens a file)
var BIG_MB = 15;                                    // a file this big is loaded AFTER the others (the AI is told, and may still ask for it alone)
var FILE_MB = 40;                                   // all files of one answer together
var BIN = /(^|\/)bin\//i;                              // anything inside a folder named "bin" is ignored
var OKMIME = /^image\/(jpeg|png|webp|gif)$|^application\/pdf$/;
var CAT = { t: 0, ctx: [], tx: {}, busy: null };

function pin() { try { return sessionStorage.getItem("pin") || ""; } catch (e) { return ""; } }
function isAdmin() { try { return !!pin() && sessionStorage.getItem("role") !== "viewer"; } catch (e) { return false; } }
function getJ(q) { return fetch(URL_ + "?" + q).then(function (r) { return r.json(); }); }
function real(i) { return String(i).split("~")[0]; }
function leaf(p) { var a = String(p || "").split("/"); return a[a.length - 1].replace(/\.[^.]+$/, ""); }
function words(s) { return String(s || "").toLowerCase().split(/[\s,.;:!?()\[\]"'\/\\_-]+/).filter(function (w) { return w.length > 1; }); }
var EXP = /^\u2039(\d{4}-\d{2}-\d{2})\u203A\s*/;   // "‹2026-12-22› title": the note is hidden after that day (the server keeps only id / title / text, so the date lives in the title)
function todayStr() { var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); }
function noteTitle(t) { return String(t || "").replace(EXP, ""); }
function noteUntil(t) { var m = EXP.exec(String(t || "")); return m ? m[1] : ""; }
function kindOf(p, m) {
  var e = (/\.([a-z0-9]+)$/i.exec(String(p || "")) || [])[1] || ""; e = e.toLowerCase(); m = String(m || "");
  if (/^image\//.test(m) || /^(jpe?g|png|webp|gif|bmp|heic)$/.test(e)) return "photo";
  if (/^video\//.test(m) || /^(mp4|mkv|webm|mov|avi|m4v|3gp)$/.test(e)) return "video";
  if (e === "pdf" || m === "application/pdf") return "pdf";
  return "file";
}
function tabs() { var t = CAT.tx[KEY]; return Array.isArray(t) ? t : []; }

// the AiContext folder + all admin texts: refreshed at most every 4 minutes (the server caches them as well)
function refresh(force) {
  if (!URL_) return Promise.resolve(CAT);
  if (!force && Date.now() - CAT.t < 240000) return Promise.resolve(CAT);
  var fresh = force === "fresh" && isAdmin();   // admin only: also skips the server's 10-minute cache (needs the small code.gs update)
  if (CAT.busy) return fresh ? CAT.busy.then(function () { return refresh("fresh"); }) : CAT.busy;
  CAT.busy = Promise.all([
    getJ("folder=" + FOLDER + (fresh ? "&fresh=1&pin=" + encodeURIComponent(pin()) : "")).catch(function () { return null; }),
    getJ("libtext=1").catch(function () { return null; })
  ]).then(function (r) {
    var f = r[0], tx = r[1];
    if (f && f.ok) CAT.ctx = (f.files || f.items || f.rows || []).filter(function (x) { return OKMIME.test(x.m || "") && !BIN.test(String(x.p || "")); });
    if (tx && tx.ok) CAT.tx = tx.items || {};
    CAT.t = (f && f.ok) || (tx && tx.ok) ? Date.now() : Date.now() - 180000;   // both failed: try again in a minute
    CAT.busy = null; return CAT;
  });
  return CAT.busy;
}
function hint(id, n) { var tb = CAT.tx[real(id)]; return tb && tb[0] ? ((tb[0].t ? tb[0].t + ": " : "") + String(tb[0].b || "").replace(/\s+/g, " ")).slice(0, n) : ""; }

// the admin's refresh button: the AiContext folder (no waiting for the cache), the admin notes and the Notes tree -> { c: files in AiContext, n: Notes files }
function reloadAll() {
  var L = window.__lib, jobs = [refresh("fresh")];
  if (L && L.reload) jobs.push(Promise.resolve().then(function () { return L.reload(); }).catch(function () {}));
  return Promise.all(jobs).then(function () { return { c: CAT.ctx.length, n: (L && L.on && L.files) ? L.files().length : 0 }; });
}

// what the AI is told: { items:[{r,k,id,n,d,rd,...}], lines:"[folder] — about\nF1 name ; F2 name ...", inline:"- admin note\n..." }
// NEVER makes the student wait for Drive / Apps Script: an old copy is fine, the new one loads in the background (only the very first time it waits, at most 2.5 s)
function catalog(q) {
  var first = !CAT.t, p = refresh();
  var wait = first ? Promise.race([p, new Promise(function (ok) { setTimeout(ok, 2500); })]) : Promise.resolve();
  return wait.then(function () { return build(q); });
}
function build(q) {
  var items = [], L = window.__lib, fl = (L && L.on && L.files) ? L.files() : [], fo = (L && L.on && L.folders) ? L.folders() : {}, rest = [], fh = {};
  CAT.ctx.forEach(function (f) { items.push({ k: "c", id: f.id, n: leaf(f.p || f.t), d: "AiContext (calendar, routine and other files)", m: f.m, rd: true, kd: kindOf(f.p, f.m), h: "" }); });
  fl.forEach(function (f) { rest.push({ k: "n", id: f.id, n: f.n, d: f.d, p: f.p, rd: !!f.v, kd: kindOf(f.p), h: hint(f.id, 100), sz: f.sz || 0 }); });
  Object.keys(fo).forEach(function (path) { var h = hint(fo[path], 160); if (h) fh[path] = h; });
  var qw = words(q);
  if (items.length + rest.length > CAT_MAX) {   // a very big library: keep the files that share words with the question
    rest.forEach(function (x) { var hay = words(x.n + " " + x.d + " " + x.h), s = 0; qw.forEach(function (w) { if (hay.indexOf(w) >= 0) s++; }); x.s = s; });
    rest.sort(function (a, b) { return b.s - a.s; });
    rest = rest.slice(0, Math.max(60, CAT_MAX - items.length));
  }
  var order = [], seen = {};   // grouped by folder, in the order of the Notes tree
  rest.forEach(function (x) { if (!(x.d in seen)) { seen[x.d] = order.length; order.push(x.d); } });
  rest.sort(function (a, b) { return seen[a.d] - seen[b.d]; });
  items = items.concat(rest);
  var inline = "", used = 0;
  tabs().forEach(function (x) {
    var until = noteUntil(x.t); if (until && until < todayStr()) return;   // an old temporary note (a CT that is over ...)
    var title = noteTitle(x.t), body = String(x.b || "").trim(), s = (title ? title + ": " : "") + body; if (!body && !title) return;
    if (used + s.length <= INLINE_MAX) { inline += "- " + s.replace(/\n{2,}/g, "\n") + "\n"; used += s.length; }
    else items.push({ k: "t", id: x.id, n: title || body.slice(0, 30) || "Note", d: "admin note", text: body });
  });
  items.forEach(function (x, i) { x.r = "F" + (i + 1); });
  var groups = {}, gl = [];
  items.forEach(function (x) { if (x.k === "t") return; var g = x.d || "Notes"; if (!groups[g]) { groups[g] = []; gl.push(g); } groups[g].push(x); });
  var lines = gl.map(function (g) {
    return "[" + g + "]" + (fh[g] ? " \u2014 " + fh[g] : "") + "\n" + groups[g].map(function (x) { return x.r + " " + x.n + (x.kd === "photo" ? " {photo}" : x.kd === "video" ? " {video, send only}" : x.rd ? "" : " {send only}") + (x.sz >= 3145728 ? " {" + Math.round(x.sz / 1048576) + " MB" + (x.sz >= BIG_MB * 1048576 ? ", big" : "") + "}" : "") + (x.h ? " (" + x.h + ")" : ""); }).join(" ; ");
  });
  var tl = items.filter(function (x) { return x.k === "t"; });
  if (tl.length) lines.push("[long admin notes]\n" + tl.map(function (x) { return x.r + " " + x.n; }).join(" ; "));
  var dirs = [{ k: "d", id: "aicontext", n: "Other files" }].concat(Object.keys(fo).slice(0, 150).map(function (p) { return { k: "d", id: fo[p], n: p }; }));
  dirs.forEach(function (x, i) { x.r = "D" + (i + 1); });
  lines.push("[folders: a D id on the SEND line gives the student a button that opens that folder. Add one only when the student asks for a folder. A file you send already shows its folder by itself]\n" + dirs.map(function (x) { return x.r + " " + x.n; }).join(" ; "));
  return { items: items, dirs: dirs, lines: lines.join("\n"), inline: inline };
}

// the ids the AI asked for ("NEED_FILES: F3, F7") -> the matching items (valid, not sent yet, at most max)
function parseRefs(s, cat, sent, max) {
  var m = /NEED_FILES\s*:?\s*([^\n]*)/i.exec(String(s || "")); if (!m) return [];
  var out = [];
  (m[1].match(/F\d+/gi) || []).forEach(function (r) {
    r = r.toUpperCase();
    var it = cat.items.filter(function (x) { return x.r === r; })[0];
    if (it && sent.indexOf(r) < 0 && out.indexOf(it) < 0 && out.length < max) out.push(it);
  });
  return out;
}
// "search more", "look again", "check other files" ... (also a few Bangla words)
function wantsMore(t) { return /\b(search|look|check|find|dekh|khoj)\w*\b.{0,24}\b(more|again|deeper|other|another|further)\b|\b(more|other|another) (files?|notes?)\b|আরও খুঁজ|আরো খুঁজ|আবার খুঁজ|আরো দেখ|আরও দেখ/i.test(String(t || "")); }

// Notes mode runs for every message and the AI decides, in any language and on any topic. Only greetings, thanks, a bare emoji or a couple of letters skip it (nothing to decide there).
var SMALL = /^(hi+|hello+|hey+|yo|sup|thanks?|thank you|thx|ok(ay)?|okk+|cool|nice|great|bye|lol|haha+|hmm+|good (morning|night|evening|afternoon)|how are you|how r u|who are you|what'?s up|হাই|হ্যালো|ধন্যবাদ|ঠিক আছে|আচ্ছা|ওকে|কেমন আছ[োি]?স?|ki khobor|kemon acho|kemon achis|dhonnobad|thik ache|acha)[\s!?.,।]*$/i;
var HASLETTER; try { HASLETTER = new RegExp("[\\p{L}\\p{N}]", "u"); } catch (e) { HASLETTER = /[A-Za-z0-9\u0980-\u09FF]/; }
var NOISE = /\b(a lot|so much|very much|teddy|bear|bro|sir|man|there|everyone|guys|buddy|friend|bhai|vai|apu|boss)\b/gi;   // "hi teddy", "thanks a lot", "good morning everyone" are still only a greeting
function relevant(q) { var t = String(q || "").trim(); if (t.length < 3 || !HASLETTER.test(t) || SMALL.test(t)) return false; var c = t.replace(NOISE, " ").replace(/\s+/g, " ").trim(); return !!c && HASLETTER.test(c) && !SMALL.test(c); }

// "SEND: F3, F7 p10" -> the items to show as buttons (any file, also videos; at most max). An optional "p10" after an id = open the viewer at that page
function parseSend(s, cat, max) {
  var m = /(?:^|\n)\s*SEND\s*:?\s*([^\n]*)/i.exec(String(s || "")); if (!m) return [];
  var out = [], re = /([FD])(\d+)(?:\s*(?:p|page|:)\s*(\d{1,4}))?/gi, g;
  while ((g = re.exec(m[1]))) {
    var r = g[1].toUpperCase() + g[2], it = cat.items.concat(cat.dirs || []).filter(function (x) { return x.r === r; })[0];
    if (it && it.k !== "t" && !out.some(function (o) { return o.r === r; }) && out.length < max) out.push(g[3] ? Object.assign({}, it, { pg: +g[3] }) : it);
  }
  return out;
}

// fetch what the AI asked for -> { files:[{mime,data}], texts:[{n,text}], names:[...], skipped:[...] }
async function get(items, have) {   // have = MB already loaded for this answer in earlier steps
  var out = { files: [], texts: [], names: [], skipped: [], later: [], mb: 0 }, total = have || 0;
  function big(x) { return x.k !== "t" && (x.sz || 0) >= BIG_MB * 1048576; }
  var order = items.filter(function (x) { return !big(x); }).concat(items.filter(big));   // big files last
  for (var i = 0; i < order.length; i++) {
    var x = order[i];
    try {
      if (x.k === "t") { out.texts.push({ n: x.n, text: x.text }); out.names.push(x.n); continue; }
      if (x.rd === false) { out.skipped.push(x.n); continue; }   // videos etc. can only be sent
      if (big(x) && (out.files.length || out.texts.length)) { out.later.push(x); continue; }   // others were loaded in this step: the big one waits, the AI may ask for it alone
      var o;
      if (x.k === "c") {
        var t = (await (await fetch(URL_ + "?dfile=" + encodeURIComponent(x.id))).text()).trim();
        if (!t || t.length < 60 || t.charAt(0) === "{") throw new Error("denied");
        o = { mime: x.m, data: t };
      } else {
        if (!window.__nvBytes) throw new Error("notes not ready");
        o = await window.__nvBytes(x.p);
        if (o && o.data && typeof o.data !== "string" && o.data.data) o = { mime: o.mime, data: o.data.data };
      }
      var d = o && typeof o.data === "string" ? o.data.replace(/^data:[^,]*,/, "") : "";
      if (!d) throw new Error("empty");
      var mb = d.length * 0.75 / 1048576;
      if (!x.sz && mb >= BIG_MB && (out.files.length || out.texts.length)) { out.later.push(x); continue; }   // its size was not known before the download
      if (total + mb > FILE_MB) { out.skipped.push(x.n); continue; }
      total += mb; out.mb += mb; out.files.push({ mime: o.mime || "application/pdf", data: d }); out.names.push(x.n);
    } catch (e) { out.skipped.push(x.n); }
  }
  return out;
}

// ---------- admin: write the notes the AI always knows ----------
function css() {
  if (document.getElementById("aicCss")) return;
  var s = document.createElement("style"); s.id = "aicCss";
  s.textContent = ".aic-ov{position:fixed;inset:0;z-index:100050;background:rgba(10,5,20,.62);display:flex;align-items:center;justify-content:center;padding:10px}" +
    ".aic-bx{background:#2b1e38;color:#fff;border:2px solid #ffb6d9;border-radius:18px;width:min(980px,100%);height:min(900px,94vh);display:flex;flex-direction:column;font:14px/1.4 system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.5)}" +
    ".aic-h{padding:14px 16px 4px;font-weight:700;font-size:16px}.aic-s{padding:0 16px 8px;opacity:.75;font-size:12.5px}" +
    ".aic-l{padding:4px 12px;overflow:auto;flex:1}.aic-r{background:rgba(255,255,255,.06);border-radius:12px;padding:8px;margin:6px 0;display:flex;flex-direction:column;gap:6px;position:relative}" +
    ".aic-r input,.aic-r textarea{background:#1d1328;color:#fff;border:1px solid #6b4d82;border-radius:8px;padding:7px 9px;font:inherit;width:100%;box-sizing:border-box}.aic-r textarea{min-height:170px;resize:vertical;line-height:1.45}" +
    ".aic-d{font-size:12.5px;opacity:.9;display:flex;gap:8px;align-items:center;flex-wrap:wrap}.aic-d small{opacity:.7}.aic-d input{width:auto;padding:3px 6px}.aic-x{position:absolute;top:6px;right:6px;background:none;border:0;color:#ffb6d9;font-size:16px;cursor:pointer}.aic-r input{padding-right:30px}" +
    ".aic-f{display:flex;gap:8px;padding:10px 12px 12px;align-items:center;flex-wrap:wrap}.aic-f button{border:0;border-radius:12px;padding:8px 14px;font:inherit;font-weight:600;cursor:pointer;background:#4a3560;color:#fff}" +
    ".aic-f .ok{background:#ffb6d9;color:#2b1e38}.aic-f span{flex:1;font-size:12.5px;opacity:.85;min-width:120px}";
  document.head.appendChild(s);
}
function edit() {
  if (!isAdmin() || document.getElementById("aicOv")) return;
  css();
  var o = document.createElement("div"); o.id = "aicOv"; o.className = "aic-ov";
  o.innerHTML = '<div class="aic-bx"><div class="aic-h">📝 AI notes</div><div class="aic-s">Short facts the AI always knows (dates, rules, what a file contains). The title is optional. For a temporary one, like a CT next week, set \u201CForget this note after\u201D to the day it is over, and write real dates in the text. Every visitor can read these notes and they are sent to Gemini: nothing private here.</div><div class="aic-l"></div><div class="aic-f"><button type="button" data-k="add">+ Add note</button><span></span><button type="button" data-k="x">Cancel</button><button type="button" class="ok" data-k="ok">Save</button></div></div>';
  document.body.appendChild(o);
  var list = o.querySelector(".aic-l"), msg = o.querySelector(".aic-f span");
  function row(t, b, id, until) {
    var d = document.createElement("div"); d.className = "aic-r"; d.setAttribute("data-id", id || "");
    var i = document.createElement("input"); i.maxLength = 46; i.placeholder = "Title (optional, e.g. Result date)"; i.value = t || "";
    var a = document.createElement("textarea"); a.maxLength = 4000; a.rows = 8; a.placeholder = "Write the fact here. Example: EEE CT is on 22 Dec, syllabus chapters 3-5. (Set the date above to 22 Dec and the AI forgets it after that day.)"; a.value = b || "";
    var x = document.createElement("button"); x.type = "button"; x.className = "aic-x"; x.textContent = "✕"; x.title = "Delete this note";
    x.onclick = function () { d.remove(); };
    var dl = document.createElement("label"); dl.className = "aic-d"; dl.appendChild(document.createTextNode("Forget this note after: "));
    var du = document.createElement("input"); du.type = "date"; du.value = until || ""; dl.appendChild(du); var dh = document.createElement("small"); dh.textContent = "(leave empty to keep it forever)"; dl.appendChild(dh);
    d.appendChild(i); d.appendChild(dl); d.appendChild(a); d.appendChild(x); list.appendChild(d); return d;
  }
  function say(t) { msg.textContent = t; }
  say("Loading…");
  refresh(true).then(function () { tabs().forEach(function (x) { row(noteTitle(x.t), x.b, x.id, noteUntil(x.t)); }); if (!tabs().length) row("", "", ""); say(""); });
  o.addEventListener("click", function (e) {
    var k = e.target.getAttribute && e.target.getAttribute("data-k");
    if (e.target === o || k === "x") { o.remove(); return; }
    if (k === "add") { row("", "", "").querySelector("input").focus(); return; }
    if (k !== "ok") return;
    var out = [], n = 0, len = 0;
    [].forEach.call(list.querySelectorAll(".aic-r"), function (d) {
      var t = d.querySelector("input").value.trim(), b = d.querySelector("textarea").value.trim(), du = d.querySelector("input[type=date]").value; if (!t && !b) return;
      if (du) t = "\u2039" + du + "\u203A" + (t ? " " + t : "");
      if (out.length >= 12) { n++; return; }
      len += t.length + b.length; out.push({ id: d.getAttribute("data-id") || ("n" + Date.now().toString(36) + out.length), t: t, b: b });
    });
    if (n) { say("At most 12 notes (the rest was not saved)."); return; }
    if (len > 40000) { say("Too much text (limit about 40,000 characters)."); return; }
    say("Saving…");
    fetch(URL_, { method: "POST", body: JSON.stringify({ action: "libtext", pin: pin(), id: KEY, tabs: out }) }).then(function (r) { return r.json(); }).then(function (r) {
      if (!r || !r.ok) throw new Error(r && r.error === "pin" ? "The admin PIN was not accepted." : r && r.error === "action" ? "code.gs is not updated yet." : r && r.error === "off" ? "The file manager is off in code.gs." : (r && r.error) || "Could not save.");
      CAT.tx[KEY] = out; CAT.t = Date.now(); say("Saved ✓"); setTimeout(function () { o.remove(); }, 700);
    }).catch(function (er) { say("⚠️ " + (er && er.message || "error")); });
  });
}

// ---------- the backend files (AiContext) as a folder anyone can open ----------
function browse() {
  if (window.__lib && window.__lib.on && window.__lib.showOther) { window.__lib.showOther(); return; }   // a normal page, like Notes
  if (document.getElementById("aicDir")) return;
  css();
  var o = document.createElement("div"); o.id = "aicDir"; o.className = "aic-ov";
  o.innerHTML = '<div class="aic-bx"><div class="aic-h">📁 Other files</div><div class="aic-l">Loading…</div><div class="aic-f"><span></span><button type="button" data-k="x">Close</button></div></div>';
  document.body.appendChild(o);
  o.addEventListener("click", function (e) { if (e.target === o || e.target.getAttribute("data-k") === "x") o.remove(); });
  refresh().then(function () {
    var list = o.querySelector(".aic-l"), last = "";
    list.textContent = CAT.ctx.length ? "" : "No files to show right now.";
    CAT.ctx.slice().sort(function (a, b) { return String(a.p || a.t).localeCompare(String(b.p || b.t)); }).forEach(function (f) {
      var path = String(f.p || f.t || ""), dir = path.split("/").slice(0, -1).join(" / ");
      if (dir !== last) { last = dir; var h = document.createElement("div"); h.className = "aic-s"; h.textContent = "📁 " + dir; list.appendChild(h); }
      var b = document.createElement("button"); b.type = "button"; b.className = "aic-r"; b.style.cssText = "width:100%;border:0;color:inherit;font:inherit;text-align:left;cursor:pointer;display:block";
      var img = kindOf(path, f.m) === "photo"; b.textContent = (img ? "🖼️ " : "📄 ") + leaf(path);
      b.onclick = function () { o.remove(); if (window.__openCtxFile) window.__openCtxFile(f.id, leaf(path), img); else window.open("https://drive.google.com/file/d/" + encodeURIComponent(f.id) + "/view", "_blank"); };
      list.appendChild(b);
    });
  });
}
function list() {
  return refresh().then(function () {
    return CAT.ctx.map(function (f) { var p = String(f.p || f.t || ""); return { id: f.id, n: leaf(p), dir: p.split("/").slice(0, -1).join(" / "), img: kindOf(p, f.m) === "photo" }; })
      .sort(function (a, b) { return (a.dir + "/" + a.n).localeCompare(b.dir + "/" + b.n); });
  });
}

window.__aiCtx = { list: list, browse: browse, relevant: relevant, catalog: catalog, get: get, parseRefs: parseRefs, parseSend: parseSend, wantsMore: wantsMore, reloadAll: reloadAll, isAdmin: isAdmin, edit: edit, refresh: refresh };
setTimeout(function () { refresh(); }, 2500);   // warm up, so the first question does not wait
})();