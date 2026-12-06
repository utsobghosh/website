/* chat.js : GROUP CHAT with a floating chat ball (like Messenger chat heads). Loaded AFTER ask-bear.js and auth.js (index.html).
   - Tap the ball = open / close the chat. Drag it anywhere, it snaps to the left or right edge. Drop it on the ✕ that appears at the bottom = hide it
     (it comes back by itself when somebody writes, or call window.__groupChat.show() / .open() from a menu button).
   - Everybody can write. A student ID is optional: with an ID the real name shows, without it "Guest ABCD". Sending FILES needs an ID.
   - Code in a message is coloured automatically (like the AI answers): ```fenced``` blocks, and lines that look like code. `inline` too.
   - 🖼 Media tab: every file ever sent, with who sent it.
   - Server half: Code-chat.gs. New messages are checked every 4 s while the chat is open, every 45 s while it is closed, never while the tab is hidden. */
(function () {
var K = window.__askCore; if (!K) return;
var api = K.api, post = K.post, getId = K.getId, tokOf = K.tokOf;
function LS(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }

/*PURE-START*/
/* ---------- code colouring (no libraries) ---------- */
var KW = {}; ("if else elseif elif for while do then end return function local def class import from as in not and or new var let const void int float double char bool string struct enum public private protected static using namespace include define try catch except finally throw switch case break continue pass self this lambda async await yield repeat until typeof extends interface virtual override template typename auto unsigned long short sizeof print goto with del global nonlocal assert raise default export require").split(" ").forEach(function (w) { KW[w] = 1; });
var CONSTS = { "true": 1, "false": 1, nil: 1, "null": 1, None: 1, True: 1, False: 1, NULL: 1, nullptr: 1, undefined: 1 };
var TOK = /(\/\/[^\n]*|--\[\[[\s\S]*?\]\]|--[^\n]*|#(?=[ \t\n]|$)[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'|`(?:\\[\s\S]|[^`\\])*`)|(\b0x[\da-fA-F]+\b|\b\d+(?:\.\d+)?\b)|(#\s*(?:include|define|pragma|ifndef|ifdef|endif|if|else)\b[^\n]*)|([A-Za-z_]\w*)|([{}()\[\];,.:+\-*\/%=<>!&|^~?]+)/g;
function lex(code) {   // -> [[class, text], ...]  c comment, s string, n number/constant, k keyword, f function, t Type, p punctuation
  var out = [], last = 0, m; TOK.lastIndex = 0;
  while ((m = TOK.exec(code))) {
    if (m.index > last) out.push(["", code.slice(last, m.index)]);
    var c;
    if (m[1] !== undefined) c = "c"; else if (m[2] !== undefined) c = "s"; else if (m[3] !== undefined) c = "n"; else if (m[4] !== undefined) c = "k";
    else if (m[5] !== undefined) c = CONSTS[m[5]] ? "n" : KW[m[5]] ? "k" : code.charAt(TOK.lastIndex) === "(" ? "f" : /^[A-Z]/.test(m[5]) ? "t" : ""; else c = "p";
    out.push([c, m[0]]); last = TOK.lastIndex;
  }
  if (last < code.length) out.push(["", code.slice(last)]);
  return out;
}
/* ---------- finding code inside a message ---------- */
function symbols(s) { return (s.match(/[(){}\[\];=<>+*"'\/]/g) || []).length; }
function codeLike(l) {   // 0 = normal text, 1 = maybe code, 2 = surely code
  var s = l.replace(/\s+$/, ""), tr = s.trim(); if (!tr) return 0;
  if (/^[A-Za-z' ,.!?;:()\-]+$/.test(tr) && tr.split(/\s+/).length >= 6) return 0;   // a plain sentence
  if (/[{};]$/.test(s)) return 2;
  if (/^\s*(for|while|if|elseif|elif)\b[^\n]*[=()<>\[\]][^\n]*(\bdo|\bthen|:)\s*$/.test(s)) return 2;
  if (/^\s*(#include|#define|#pragma|import\s|from\s+\S+\s+import\s|def\s+\w+|class\s+\w+|function[\s(]|local\s+\w+|const\s+\w+|let\s+\w+|var\s+\w+|elif\s|else:|else\s*$|end\)*;?$|until\s|repeat\s*$|return(\s|;|$)|print\s*\(|console\.|std::|public\s|private\s|void\s|int\s+\w|float\s+\w|double\s+\w|bool\s+\w|string\s+\w|--|\/\/|\/\*|\*\/|@\w+|<\/?[A-Za-z][^>]*>)/.test(s)) return 2;
  if (/\w\s*(==|!=|<=|>=|\+=|-=|\*=|\/=|=>|->|::|&&|\|\|)\s*\S/.test(s)) return 1;
  if (/^\s*[A-Za-z_][\w.\[\]"']*\s*=\s*\S/.test(s) && /[(\[{"'\d]/.test(s)) return 1;
  if (/^\s*[\w.:]+\([^)]*\)\s*$/.test(s)) return 1;
  if (/^(\s{2,}|\t)\S/.test(l) && /[()\[\]{}=<>+*"']/.test(s)) return 1;
  return 0;
}
function auto(text, out) {   // split plain text into normal text and code runs
  var L = text.split("\n"), sc = L.map(codeLike), i = 0, buf = [];
  function flush() { if (buf.length) { out.push({ k: "text", t: buf.join("\n") }); buf = []; } }
  while (i < L.length) {
    if (!sc[i]) { buf.push(L[i]); i++; continue; }
    var j = i, e = i, n = 0;
    while (j < L.length) {
      if (sc[j]) { e = j; n++; j++; } else if (!L[j].trim() || /^\s+\S/.test(L[j])) j++; else break;
    }
    if (n >= 2 || (sc[i] === 2 && symbols(L[i]) >= 2)) { flush(); out.push({ k: "code", t: L.slice(i, e + 1).join("\n") }); i = e + 1; }
    else { buf.push(L[i]); i++; }
  }
  flush();
}
function segments(text) {   // [{k:"text"|"code", t}]  ```fences``` first, then code that was typed without fences
  var out = [], re = /```(?:([\w+#.\-]+)[ \t]*\n|[ \t]*\n)?([\s\S]*?)(?:```|$)/g, last = 0, m;
  while ((m = re.exec(text))) { if (m.index > last) auto(text.slice(last, m.index), out); out.push({ k: "code", t: m[2].replace(/\n$/, "") }); last = re.lastIndex; }
  if (last < text.length) auto(text.slice(last), out);
  return out;
}
/*PURE-END*/

var BALL = 54, MAXF = 10 * 1024 * 1024, dev = LS("gcDev");
if (!dev || dev.length < 8) { dev = (Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) + "0000000000").slice(0, 16); LS("gcDev", dev); }
var msgs = [], have = {}, last = 0, more = false, seen = Number(LS("gcSeen")) || 0, firstRun = LS("gcSeen") === null;
var mine = []; try { mine = JSON.parse(LS("gcMine") || "[]") || []; } catch (e) {}
var isOpen = false, hidden = LS("gcHide") === "1", unread = 0, tm = 0, idle = 0, busy = false, tab = "chat";
var pos = null; try { pos = JSON.parse(LS("gcPos") || "null"); } catch (e) {} if (!pos || !pos.s) pos = { s: "r", y: 0.6 };

var css = document.createElement("style");
css.textContent = '#gcBall{position:fixed;z-index:9990;width:' + BALL + 'px;height:' + BALL + 'px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:26px;cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:none;background:linear-gradient(145deg,color-mix(in srgb,var(--accent,#e0679a) 70%,#fff),var(--accent,#e0679a));box-shadow:0 4px 14px rgba(0,0,0,.28);border:2px solid #fff;transition:transform .15s}' +
  '#gcBall.snap{transition:left .2s ease,top .2s ease,transform .15s}#gcBall.drag{transform:scale(1.1);transition:none}#gcBall.near{transform:scale(.7);opacity:.8}' +
  '#gcBall .gcB{position:absolute;top:-5px;right:-5px;min-width:20px;height:20px;padding:0 5px;box-sizing:border-box;border-radius:10px;background:#e53935;color:#fff;font:700 12px/20px system-ui,sans-serif;text-align:center;border:2px solid #fff;display:none}' +
  '#gcX{position:fixed;z-index:9989;left:50%;bottom:28px;width:64px;height:64px;margin-left:-32px;border-radius:50%;background:rgba(0,0,0,.62);color:#fff;font:700 28px/64px system-ui,sans-serif;text-align:center;display:none;transition:transform .15s,background .15s;pointer-events:none}#gcX.near{transform:scale(1.35);background:rgba(229,57,53,.9)}' +
  '#gcToast{position:fixed;z-index:9992;left:50%;bottom:110px;transform:translateX(-50%);background:rgba(0,0,0,.78);color:#fff;padding:8px 14px;border-radius:999px;font:13px system-ui,sans-serif;display:none;max-width:90vw;text-align:center}' +
  '#gcPanel{position:fixed;z-index:9991;bottom:12px;width:min(380px,calc(100vw - 16px));height:min(540px,74vh);display:none;flex-direction:column;background:var(--panel,#fff);color:var(--text,#333);border-radius:18px;border:1px solid var(--line,transparent);box-shadow:0 8px 30px rgba(0,0,0,.3);overflow:hidden;font:14px system-ui,sans-serif;box-sizing:border-box}' +
  '#gcPanel *{box-sizing:border-box}#gcPanel .gcH{display:flex;align-items:center;gap:8px;padding:10px 12px 6px}#gcPanel .gcH b{flex:1;font-size:15px}#gcPanel .gcH small{display:block;font-weight:400;font-size:11.5px;color:var(--muted,#777)}' +
  '#gcPanel button{font:600 13px system-ui,sans-serif;cursor:pointer;color:var(--text,#333)}#gcPanel .gcC{width:32px;height:32px;border-radius:50%;border:0;background:transparent;font-size:18px}' +
  '#gcPanel .gcTabs{display:flex;gap:6px;padding:0 12px 8px;border-bottom:1px solid var(--line,#eee)}#gcPanel .gcTab{flex:1;padding:6px 8px;border-radius:999px;border:2px solid var(--line,#ddd);background:transparent}#gcPanel .gcTab.on{border-color:var(--accent,#c98aa5);background:color-mix(in srgb,var(--accent,#c9307f) 18%,var(--panel,#fff))}' +
  '#gcPanel .gcW{padding:6px 12px;font-size:12.5px;color:var(--muted,#666);border-bottom:1px solid var(--line,#eee);display:flex;gap:6px;align-items:center;flex-wrap:wrap}#gcPanel .gcW a{color:var(--accent,#c9307f);font-weight:600;cursor:pointer;text-decoration:underline}' +
  '#gcPanel .gcW input{flex:1;min-width:120px;padding:6px 8px;border:2px solid color-mix(in srgb,var(--accent,#c9307f) 45%,var(--panel,#fff));border-radius:10px;font-size:14px;background:var(--bg,#fff);color:var(--text,#333)}' +
  '#gcPanel .gcW button{padding:5px 10px;border-radius:999px;border:2px solid var(--accent,#c98aa5);background:color-mix(in srgb,var(--accent,#c9307f) 16%,var(--panel,#fff))}' +
  '#gcPanel .gcL{flex:1;overflow-y:auto;padding:8px 10px;-webkit-overflow-scrolling:touch}#gcPanel .gcMore{display:block;margin:0 auto 8px;padding:4px 12px;border-radius:999px;border:1px solid var(--line,#ccc);background:transparent}' +
  '#gcPanel .gcR{display:flex;gap:7px;margin:7px 0;align-items:flex-end}#gcPanel .gcR.me{flex-direction:row-reverse}#gcPanel .gcA{flex:none;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:700 13px system-ui;color:#fff}' +
  '#gcPanel .gcN{font-size:11.5px;color:var(--muted,#777);margin:0 4px 2px}#gcPanel .gcR.me .gcN{text-align:right}#gcPanel .gcBox{max-width:80%;min-width:0}#gcPanel .gcBox.wide{max-width:94%;flex:1}' +
  '#gcPanel .gcT{display:inline-block;max-width:100%;padding:7px 11px;border-radius:16px;background:color-mix(in srgb,var(--accent,#c9307f) 13%,var(--panel,#fff));white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;text-align:left;cursor:pointer}#gcPanel .gcT.blk{display:block}' +
  '#gcPanel .gcR.me .gcT{background:color-mix(in srgb,var(--accent,#c9307f) 32%,var(--panel,#fff))}#gcPanel .gcR.pend .gcT{opacity:.55}#gcPanel .gcT.mdia{padding:4px}' +
  '#gcPanel .gcS{font-size:10.5px;color:var(--muted,#888);margin:2px 6px 0}#gcPanel .gcS a{color:#d32f2f;font-weight:600;cursor:pointer;margin-left:8px}#gcPanel .gcR.me .gcS{text-align:right}' +
  '#gcPanel .gcE{min-height:0;padding:0 12px;font-size:12.5px;font-weight:600;color:var(--accent,#b4235a)}#gcPanel .gcE:not(:empty){padding:4px 12px}' +
  '#gcPanel .gcF{display:flex;gap:6px;padding:8px;border-top:1px solid var(--line,#eee);align-items:flex-end}#gcPanel textarea{flex:1;min-width:0;resize:none;max-height:120px;padding:8px 10px;border:2px solid color-mix(in srgb,var(--accent,#c9307f) 45%,var(--panel,#fff));border-radius:14px;font:16px system-ui,sans-serif;background:var(--bg,#fff);color:var(--text,#333);margin:0}' +
  '#gcPanel .gcSend,#gcPanel .gcAtt{flex:none;width:42px;height:42px;border-radius:50%;border:2px solid var(--accent,#c98aa5);background:color-mix(in srgb,var(--accent,#c9307f) 22%,var(--panel,#fff));font-size:18px;padding:0}#gcPanel .gcAtt{background:transparent}' +
  '#gcPanel .gcCode{position:relative;margin:4px 0;background:#1e1e2e;color:#cdd6f4;border-radius:10px;font:12.5px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre;overflow-x:auto;tab-size:2;-moz-tab-size:2;text-align:left;cursor:text;max-width:100%}' +
  '#gcPanel .gcCode pre{margin:0;padding:8px 10px;font:inherit;white-space:pre;min-width:min-content}#gcPanel .gcCode .gcCp{position:sticky;float:right;top:4px;right:4px;margin:4px 4px 0 0;padding:2px 8px;border-radius:999px;border:0;background:rgba(255,255,255,.14);color:#cdd6f4;font:600 11px system-ui}' +
  '#gcPanel .gcCode .gc-c{color:#7f849c;font-style:italic}#gcPanel .gcCode .gc-s{color:#a6e3a1}#gcPanel .gcCode .gc-n{color:#fab387}#gcPanel .gcCode .gc-k{color:#cba6f7}#gcPanel .gcCode .gc-f{color:#89b4fa}#gcPanel .gcCode .gc-t{color:#f9e2af}#gcPanel .gcCode .gc-p{color:#9399b2}' +
  '#gcPanel .gcIc{font:12.5px ui-monospace,Menlo,Consolas,monospace;background:rgba(127,127,127,.2);padding:1px 5px;border-radius:5px}' +
  '#gcPanel .gcImg{display:block;max-width:100%;max-height:230px;border-radius:12px;background:rgba(127,127,127,.15);min-height:60px;min-width:90px;object-fit:cover}' +
  '#gcPanel .gcFile{display:flex;gap:8px;align-items:center;padding:4px 6px;min-width:150px;max-width:100%}#gcPanel .gcFile .ic{font-size:26px}#gcPanel .gcFile .fn{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block;max-width:190px}#gcPanel .gcFile .sz{font-size:11.5px;color:var(--muted,#777)}' +
  '#gcPanel .gcM{flex:1;overflow-y:auto;padding:8px 10px;display:none}#gcPanel .gcG{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}#gcPanel .gcTile{cursor:pointer;min-width:0}' +
  '#gcPanel .gcTh{aspect-ratio:1/1;width:100%;border-radius:12px;background:color-mix(in srgb,var(--accent,#c9307f) 12%,var(--panel,#fff));display:flex;align-items:center;justify-content:center;font-size:34px;overflow:hidden}#gcPanel .gcTh img{width:100%;height:100%;object-fit:cover;display:block}' +
  '#gcPanel .gcTn{font-size:11.5px;font-weight:700;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#gcPanel .gcTs,#gcPanel .gcTf{font-size:10.5px;color:var(--muted,#777);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#gcPanel .gcEmpty{padding:30px 10px;text-align:center;color:var(--muted,#777)}' +
  '#gcLB{position:fixed;inset:0;z-index:10005;background:rgba(0,0,0,.82);display:flex;align-items:center;justify-content:center;padding:12px;font:14px system-ui,sans-serif}#gcLB .gcLC{background:var(--panel,#fff);color:var(--text,#333);border-radius:16px;padding:12px;max-width:min(96vw,720px);max-height:92vh;overflow:auto;display:flex;flex-direction:column;gap:8px;align-items:center;text-align:center}' +
  '#gcLB img{max-width:100%;max-height:66vh;border-radius:10px;display:block}#gcLB .big{font-size:56px}#gcLB .row{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}#gcLB button{padding:8px 14px;border-radius:999px;border:2px solid var(--accent,#c98aa5);background:color-mix(in srgb,var(--accent,#c9307f) 16%,var(--panel,#fff));color:var(--text,#333);font:600 13px system-ui;cursor:pointer}#gcLB button.del{border-color:#d32f2f;color:#d32f2f}#gcLB small{color:var(--muted,#777)}';
document.head.appendChild(css);

function el(tag, cls, parent, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }
var ball = el("div", "", document.body, "💬"); ball.id = "gcBall"; ball.setAttribute("role", "button"); ball.setAttribute("aria-label", "Group chat");
var badge = el("span", "gcB", ball);
var cross = el("div", "", document.body, "✕"); cross.id = "gcX";
var toast = el("div", "", document.body); toast.id = "gcToast";
var panel = el("div", "", document.body); panel.id = "gcPanel";
var head = el("div", "gcH", panel), ht = el("b", "", head, "💬 Group chat"); el("small", "", ht, "Everyone on the site can read this");
var closeB = el("button", "gcC", head, "✕"); closeB.type = "button"; closeB.setAttribute("aria-label", "Close");
var tabs = el("div", "gcTabs", panel), tabChat = el("button", "gcTab on", tabs, "💬 Chat"), tabMedia = el("button", "gcTab", tabs, "🖼 Media"); tabChat.type = tabMedia.type = "button";
var who = el("div", "gcW", panel);
var list = el("div", "gcL", panel);
var media = el("div", "gcM", panel);
var errBox = el("div", "gcE", panel);
var foot = el("div", "gcF", panel);
var attB = el("button", "gcAtt", foot, "📎"); attB.type = "button"; attB.setAttribute("aria-label", "Send a file");
var fileIn = el("input", "", foot); fileIn.type = "file"; fileIn.multiple = true; fileIn.style.display = "none";
var ta = el("textarea", "", foot); ta.rows = 1; ta.maxLength = 4000; ta.placeholder = "Message everyone…";
var sendB = el("button", "gcSend", foot, "➤"); sendB.type = "button"; sendB.setAttribute("aria-label", "Send");

function toastMsg(t) { toast.textContent = t; toast.style.display = "block"; clearTimeout(toast._t); toast._t = setTimeout(function () { toast.style.display = "none"; }, 3200); }
function err(t) { errBox.textContent = t || ""; }

/* ---------- who is writing ---------- */
function profId() {   // the ID of the profile (top right); if the site does not hand it over, read it from the profile pill on the page
  var i = ""; try { i = getId() || ""; } catch (e) {} if (i) return String(i);
  var n = document.querySelectorAll("small,span,div,b");
  for (var k = 0; k < n.length; k++) { var e = n[k]; if (e.children.length) continue; var m = /^ID\s*(\d{8})\b/.exec(e.textContent.trim()); if (m) return m[1]; }
  return "";
}
function myId() { var a = LS("gcAs"); if (a === "guest") return ""; if (a === "id" && LS("gcId")) return LS("gcId"); return profId() || LS("gcId") || ""; }
function guestName() { return "Guest " + dev.slice(0, 4).toUpperCase(); }
function paintWho(editing) {
  who.innerHTML = ""; var id = myId();
  if (editing) {
    var inp = el("input", "", who); inp.type = "text"; inp.inputMode = "numeric"; inp.maxLength = 8; inp.placeholder = "Your 8-digit ID (optional)"; inp.value = id;
    var ok = el("button", "", who, "Use ID"), g = el("button", "", who, "Guest"); ok.type = g.type = "button";
    ok.onclick = function () { var v = inp.value.replace(/\D/g, ""); if (v.length !== 8) { err("An ID has 8 digits."); return; } err(""); LS("gcId", v); LS("gcAs", "id"); paintWho(); };
    g.onclick = function () { err(""); LS("gcAs", "guest"); paintWho(); };
    return;
  }
  el("span", "", who, "Writing as ");
  el("b", "", who, id ? (LS("gcName:" + id) || "ID " + id) : guestName());
  var pid = profId(), a = el("a", "", who, id ? "change" : pid ? "use my ID " + pid : "add my ID (needed for files)"); a.onclick = function () { if (!id && pid) { LS("gcAs", null); paintWho(); } else paintWho(true); };
}

/* ---------- showing text, code and files ---------- */
function copyText(t, btn) {
  function done() { var o = btn.textContent; btn.textContent = "Copied ✓"; setTimeout(function () { btn.textContent = o; }, 1200); }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () { fallback(); }); else fallback();
  function fallback() { var x = document.createElement("textarea"); x.value = t; x.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(x); x.select(); try { document.execCommand("copy"); done(); } catch (e) {} x.remove(); }
}
function codeEl(code) {
  var box = el("div", "gcCode"), cp = el("button", "gcCp", box, "Copy"); cp.type = "button";
  cp.onclick = function (e) { e.stopPropagation(); copyText(code, cp); };
  var pre = el("pre", "", box);
  lex(code).forEach(function (t) { if (t[0]) el("span", "gc-" + t[0], pre, t[1]); else pre.appendChild(document.createTextNode(t[1])); });
  box.onclick = function (e) { e.stopPropagation(); };
  return box;
}
function inline(s, parent) {
  s.split(/(`[^`\n]+`)/).forEach(function (p) { if (!p) return; if (p.length > 2 && p.charAt(0) === "`" && p.charAt(p.length - 1) === "`") el("span", "gcIc", parent, p.slice(1, -1)); else parent.appendChild(document.createTextNode(p)); });
}
function renderText(t, parent) {   // returns true when the message holds code
  var segs = segments(t), has = false;
  segs.forEach(function (sg, i) {
    if (sg.k === "code") { has = true; parent.appendChild(codeEl(sg.t)); return; }
    var s = sg.t; if (i > 0 && segs[i - 1].k === "code") s = s.replace(/^\n/, ""); if (i < segs.length - 1 && segs[i + 1].k === "code") s = s.replace(/\n$/, "");
    if (s) inline(s, parent);
  });
  return has;
}
function isImage(f) { return /^image\/(jpeg|png|gif|webp|bmp)$/.test(f.mime || ""); }
function fIcon(f) { var m = f.mime || "", n = (f.fn || "").toLowerCase(); return /^image\//.test(m) ? "🖼" : /^video\//.test(m) ? "🎬" : /^audio\//.test(m) ? "🎵" : /pdf$/.test(m) ? "📕" : /\.(zip|rar|7z|tar|gz)$/.test(n) ? "🗜" : /\.(docx?|odt|rtf)$/.test(n) ? "📝" : /\.(xlsx?|csv|ods)$/.test(n) ? "📊" : /\.(pptx?|odp)$/.test(n) ? "📽" : /\.(lua|py|cpp|c|h|js|ts|java|cs|html|css|json|rbxl|rbxm|ino|v|sv)$/.test(n) ? "💻" : "📄"; }
function sizeTxt(b) { return b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : b >= 1024 ? Math.round(b / 1024) + " KB" : (b || 0) + " B"; }
function thumbUrl(f, w) { return "https://drive.google.com/thumbnail?id=" + f.fid + "&sz=w" + w; }
function viaScript(f) {   // the file through Apps Script (used when Drive link sharing is blocked)
  return api({ gcfile: f.fid }).then(function (r) { if (!r || !r.ok) throw new Error("x"); var bin = atob(r.data), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return URL.createObjectURL(new Blob([u], { type: r.mime })); });
}
function saveFile(f) {
  function go(u) { var a = document.createElement("a"); a.href = u; a.download = f.fn; a.target = "_blank"; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove(); }
  if (f.pub) go("https://drive.google.com/uc?export=download&id=" + f.fid); else { toastMsg("Getting the file…"); viaScript(f).then(go).catch(function () { err("Could not download the file."); }); }
}
function imgEl(f, w, cls) {
  var im = el("img", cls); im.alt = f.fn || ""; im.loading = "lazy"; var tried = false;
  function fb() { if (tried) return; tried = true; viaScript(f).then(function (u) { im.src = u; }).catch(function () {}); }
  im.onerror = fb; if (f.pub) im.src = thumbUrl(f, w); else fb();
  return im;
}
function lightbox(it) {
  var old = document.getElementById("gcLB"); if (old) old.remove();
  var f = it.f, o = el("div", "", document.body); o.id = "gcLB"; var c = el("div", "gcLC", o);
  if (isImage(f)) c.appendChild(imgEl(f, 1600)); else el("div", "big", c, fIcon(f));
  el("b", "", c, f.fn); el("small", "", c, (it.name || "") + " · " + when(it.t) + " · " + sizeTxt(f.size));
  var row = el("div", "row", c), d = el("button", "", row, "⬇ Download"); d.onclick = function () { saveFile(f); };
  if (f.pub && !isImage(f)) { var op = el("button", "", row, "Open"); op.onclick = function () { window.open("https://drive.google.com/file/d/" + f.fid + "/view", "_blank", "noopener"); }; }
  if (canDel(it)) { var x = el("button", "del", row, "🗑 Delete"); x.onclick = function () { x.disabled = true; delMsg(it.mid, function () { o.remove(); }, function () { x.disabled = false; }); }; }
  var cl = el("button", "", row, "Close"); cl.onclick = function () { o.remove(); };
  o.onclick = function (e) { if (e.target === o) o.remove(); };
}
function fileEl(m) {
  var f = m.f;
  if (f.pending) { var p = el("div", "gcFile"); el("span", "ic", p, fIcon(f)); var q = el("span", "", p); el("span", "fn", q, f.fn); el("span", "sz", q, "Uploading…"); return p; }
  if (isImage(f)) { var im = imgEl(f, 480, "gcImg"); im.style.cursor = "pointer"; im.onclick = function (e) { e.stopPropagation(); lightbox(m); }; return im; }
  var c = el("div", "gcFile"); c.style.cursor = "pointer"; el("span", "ic", c, fIcon(f)); var w = el("span", "", c); el("span", "fn", w, f.fn); el("span", "sz", w, sizeTxt(f.size) + " · tap to open");
  c.onclick = function (e) { e.stopPropagation(); lightbox(m); }; return c;
}
function hue(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }
function when(t) { var d = new Date(t), n = new Date(), tt = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); return d.toDateString() === n.toDateString() ? tt : d.toLocaleDateString([], { day: "numeric", month: "short" }) + " " + tt; }
function adminPin() { try { return sessionStorage.getItem("pin") || ""; } catch (e) { return ""; } }
function canDel(m) { return mine.indexOf(m.mid) >= 0 || !!adminPin(); }
function delMsg(mid, okFn, badFn) { post({ action: "gchat_del", mid: mid, dev: dev, pin: adminPin() }).then(function (x) { if (x && x.ok) { remove(mid); mediaItems = mediaItems.filter(function (i) { return i.mid !== mid; }); if (tab === "media") renderMedia(); if (okFn) okFn(); } else { err("Could not delete it."); if (badFn) badFn(); } }).catch(function () { err("No internet?"); if (badFn) badFn(); }); }
function rowFor(m, pending) {
  var me = mine.indexOf(m.mid) >= 0 || pending, r = el("div", "gcR" + (me ? " me" : "") + (pending ? " pend" : ""));
  if (m.mid) r.dataset.mid = m.mid;
  var av = el("div", "gcA", r, (m.name || "?").replace(/^Guest /, "").charAt(0).toUpperCase() || "?"); av.style.background = "hsl(" + hue(m.name || "?") + ",55%,58%)";
  var box = el("div", "gcBox", r);
  if (!me) el("div", "gcN", box, m.name || "Guest");
  var t = el("div", "gcT", box);
  if (m.f) { t.classList.add("mdia"); t.appendChild(fileEl(m)); }
  if (m.text) { if (m.f) t.classList.remove("mdia"); if (renderText(m.text, t)) { t.classList.add("blk"); box.classList.add("wide"); } }
  var s = el("div", "gcS", box, pending ? (m.f ? "Sending…" : "Sending…") : when(m.t));
  if (!pending) t.onclick = function () {
    var x = s.querySelector("a"); if (x) { x.remove(); return; }
    if (!canDel(m)) return;
    var d = el("a", "", s, "🗑 Delete"); d.onclick = function (e) { e.stopPropagation(); delMsg(m.mid); };
  };
  return r;
}
function remove(mid) { msgs = msgs.filter(function (m) { return m.mid !== mid; }); delete have[mid]; var e = list.querySelector('[data-mid="' + mid + '"]'); if (e) e.remove(); }
function nearBottom() { return list.scrollHeight - list.scrollTop - list.clientHeight < 90; }
function moreBtn() {
  var b = list.querySelector(".gcMore"); if (b) b.remove(); if (!more) return;
  b = el("button", "gcMore", null, "Earlier messages"); b.type = "button"; list.insertBefore(b, list.firstChild);
  b.onclick = function () { b.disabled = true; api({ gchat: 1, before: msgs.length ? msgs[0].t : 0, limit: 40 }).then(function (r) { if (r && r.ok) { more = !!r.more; var h = list.scrollHeight; add(r.m, true); renderAll(); list.scrollTop = list.scrollHeight - h; } else b.disabled = false; }).catch(function () { b.disabled = false; }); };
}
function renderAll() { list.innerHTML = ""; msgs.forEach(function (m) { list.appendChild(rowFor(m)); }); moreBtn(); }
function add(arr, older) {   // returns how many are really new (from other people)
  var n = 0;
  (arr || []).forEach(function (m) {
    if (!m || have[m.mid]) return; have[m.mid] = 1; msgs.push(m);
    if (!older && mine.indexOf(m.mid) < 0) n++;
    if (!older && m.t > last) last = m.t;
  });
  msgs.sort(function (a, b) { return a.t - b.t; });
  if (msgs.length > 400) { msgs = msgs.slice(-400); }
  return n;
}
function syncUnread() {
  if (isOpen && tab === "chat") { seen = last; LS("gcSeen", String(seen)); unread = 0; }
  else if (firstRun) { seen = last; LS("gcSeen", String(seen)); firstRun = false; unread = 0; }
  else { unread = msgs.filter(function (m) { return m.t > seen && mine.indexOf(m.mid) < 0; }).length; }
  badge.textContent = unread > 99 ? "99+" : String(unread); badge.style.display = unread ? "block" : "none";
  try { window.dispatchEvent(new CustomEvent("gc-unread", { detail: { n: unread } })); } catch (e) {}   // a sidebar / menu button can listen to this to show its own badge
  if (unread && hidden) show();   // somebody wrote: the hidden ball comes back
}
function apply(r, initial) {
  var stick = nearBottom(), before = msgs.length, fresh = add(r.m);
  if (r.more !== undefined && initial) more = !!r.more;
  if (r.t && r.t > last) last = r.t;
  idle = fresh ? 0 : idle + 1;
  if (isOpen && tab === "chat" && msgs.length !== before) { if (initial) { renderAll(); list.scrollTop = list.scrollHeight; } else { r.m.forEach(function (m) { if (!list.querySelector('[data-mid="' + m.mid + '"]') && have[m.mid]) list.appendChild(rowFor(m)); }); if (stick) list.scrollTop = list.scrollHeight; } }
  syncUnread();
}

/* ---------- the Media tab: every file, with who sent it ---------- */
var mediaItems = [], mediaMore = false, mediaBusy = false;
function renderMedia() {
  media.innerHTML = "";
  if (!mediaItems.length) { el("div", "gcEmpty", media, mediaBusy ? "Loading…" : "No files yet. Send one with 📎."); return; }
  var g = el("div", "gcG", media);
  mediaItems.forEach(function (it) {
    var tl = el("div", "gcTile", g), th = el("div", "gcTh", tl);
    if (isImage(it.f)) th.appendChild(imgEl(it.f, 300)); else th.textContent = fIcon(it.f);
    el("div", "gcTn", tl, it.name || "Guest"); el("div", "gcTs", tl, when(it.t)); el("div", "gcTf", tl, it.f.fn);
    tl.onclick = function () { lightbox(it); };
  });
  if (mediaMore) { var b = el("button", "gcMore", media, "Older files"); b.type = "button"; b.style.marginTop = "10px"; b.onclick = function () { loadMedia(false); }; }
}
function loadMedia(reset) {
  if (mediaBusy) return; mediaBusy = true; if (reset) { mediaItems = []; mediaMore = false; renderMedia(); }
  api({ gcmedia: 1, before: reset || !mediaItems.length ? 0 : mediaItems[mediaItems.length - 1].t, limit: 60 }).then(function (r) { mediaBusy = false; if (r && r.ok) { mediaItems = mediaItems.concat(r.items || []); mediaMore = !!r.more; } renderMedia(); }).catch(function () { mediaBusy = false; err("No internet?"); renderMedia(); });
}
function setTab(t) {
  tab = t; var c = t === "chat";
  tabChat.classList.toggle("on", c); tabMedia.classList.toggle("on", !c);
  who.style.display = list.style.display = foot.style.display = c ? "" : "none"; media.style.display = c ? "none" : "block"; err("");
  if (c) { renderAll(); list.scrollTop = list.scrollHeight; syncUnread(); } else loadMedia(true);
}
tabChat.onclick = function () { setTab("chat"); }; tabMedia.onclick = function () { setTab("media"); };

/* ---------- checking for new messages ---------- */
function delay() { if (isOpen) return idle < 6 ? 4000 : idle < 15 ? 8000 : 15000; return 45000; }
function schedule() { clearTimeout(tm); if (document.hidden) return; tm = setTimeout(poll, delay()); }
function poll() {
  if (busy) return; busy = true; var first = !last && !msgs.length;
  api({ gchat: 1, since: last }).then(function (r) { busy = false; if (r && r.ok) apply(r, first); else idle++; schedule(); }).catch(function () { busy = false; idle++; schedule(); });
}
document.addEventListener("visibilitychange", function () { if (document.hidden) clearTimeout(tm); else poll(); });

/* ---------- sending text and files ---------- */
var ERR = { empty: "Type something first.", id: "That ID does not look right (8 digits).", dev: "Please refresh the page.", auth: "This ID has a password.", needid: "To send files, add your ID first (tap “add my ID”).", type: "That kind of file is not allowed.", big: "Files can be up to 10 MB.", bad: "The file could not be read." };
var chain = Promise.resolve();   // text goes out one after another, in the order typed, and you can keep typing meanwhile
function sent(r, id) {
  mine.push(r.m.mid); if (mine.length > 200) mine = mine.slice(-200); LS("gcMine", JSON.stringify(mine));
  if (id && r.m.name) { LS("gcName:" + id, r.m.name); paintWho(); }
  apply({ m: [r.m], t: r.m.t }, false); idle = 0; if (tab === "chat") list.scrollTop = list.scrollHeight;
}
function send() {
  var text = ta.value.replace(/^\s+|\s+$/g, ""); if (!text) return;
  var id = myId(); err(""); ta.value = ""; grow();
  var tmp = rowFor({ name: id ? "" : guestName(), text: text }, true); list.appendChild(tmp); list.scrollTop = list.scrollHeight;
  function fail(t) { tmp.remove(); ta.value = text + (ta.value ? "\n" + ta.value : ""); grow(); err(t); }
  chain = chain.then(function () {
    return post({ action: "gchat_send", id: id, tok: id ? (tokOf(id) || "") : "", dev: dev, text: text }).then(function (r) {
      if (r && r.ok && r.m) { tmp.remove(); sent(r, id); }
      else if (r && r.error === "auth" && id && window.__auth && __auth.idGate) { fail("This ID has a password: log in to write with it, or choose Guest."); __auth.idGate(id, function () { ta.value = text; send(); }); }
      else fail(ERR[r && r.error] || "Could not send. Try again.");
    }).catch(function () { fail("No internet?"); });
  });
}
function prep(file) {   // big photos are shrunk on the phone first (faster, smaller)
  return new Promise(function (res) {
    var keep = { blob: file, name: file.name || "file" };
    if (!/^image\/(jpeg|png|webp|bmp)$/.test(file.type) || file.size < 400000) { res(keep); return; }
    var im = new Image(), u = URL.createObjectURL(file);
    im.onload = function () {
      var s = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      c.toBlob(function (b) { URL.revokeObjectURL(u); res(b && b.size < file.size ? { blob: b, name: (file.name || "photo").replace(/\.\w+$/, "") + ".jpg" } : keep); }, "image/jpeg", 0.82);
    };
    im.onerror = function () { URL.revokeObjectURL(u); res(keep); }; im.src = u;
  });
}
function b64(blob) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(",")[1] || ""); }; r.onerror = function () { rej(new Error("read")); }; r.readAsDataURL(blob); }); }
function sendFile(file) {
  var id = myId(); err("");
  if (!id) { err(ERR.needid); return; }
  if (file.size > MAXF && !/^image\//.test(file.type)) { err(ERR.big); return; }
  if (tab !== "chat") setTab("chat");
  var tmp = rowFor({ name: "", text: "", f: { fn: file.name || "file", mime: file.type, size: file.size, pending: 1 } }, true); list.appendChild(tmp); list.scrollTop = list.scrollHeight;
  function fail(t) { tmp.remove(); err(t); }
  prep(file).then(function (p) {
    if (p.blob.size > MAXF) throw { code: "big" };
    return b64(p.blob).then(function (data) { return post({ action: "gchat_file", id: id, tok: tokOf(id) || "", dev: dev, name: p.name, mime: p.blob.type || "application/octet-stream", data: data }); });
  }).then(function (r) {
    if (r && r.ok && r.m) { tmp.remove(); sent(r, id); }
    else if (r && r.error === "auth" && window.__auth && __auth.idGate) { fail("This ID has a password: log in first, then send the file again."); __auth.idGate(id, function () { sendFile(file); }); }
    else fail(ERR[r && r.error] || "Could not send the file. Try again.");
  }).catch(function (e) { fail(e && e.code === "big" ? ERR.big : "Could not send the file (no internet?)."); });
}
function sendFiles(fl) { Array.prototype.forEach.call(fl || [], sendFile); }
attB.onclick = function () { if (!myId()) { err(ERR.needid); paintWho(true); return; } fileIn.click(); };
fileIn.onchange = function () { sendFiles(fileIn.files); fileIn.value = ""; };
ta.addEventListener("paste", function (e) { var fl = e.clipboardData && e.clipboardData.files; if (fl && fl.length) { e.preventDefault(); sendFiles(fl); } });
panel.addEventListener("dragover", function (e) { if (e.dataTransfer && e.dataTransfer.types && Array.prototype.indexOf.call(e.dataTransfer.types, "Files") >= 0) e.preventDefault(); });
panel.addEventListener("drop", function (e) { if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) { e.preventDefault(); sendFiles(e.dataTransfer.files); } });
function grow() { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 120) + "px"; }
ta.addEventListener("input", grow);
ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } });
sendB.onclick = send;

/* ---------- open / close ---------- */
function placePanel() {
  var left = pos.s === "l"; panel.style.left = left ? "8px" : "auto"; panel.style.right = left ? "auto" : "8px";
  var vv = window.visualViewport; panel.style.bottom = vv ? Math.max(12, window.innerHeight - vv.height - vv.offsetTop + 12) + "px" : "12px"; if (vv) panel.style.maxHeight = (vv.height - 24) + "px";
}
function open() {
  show(); isOpen = true; placePanel(); panel.style.display = "flex"; ball.style.display = "none"; paintWho(); err(""); setTab("chat");
  idle = 0; poll();
  if (!(window.matchMedia && matchMedia("(pointer:coarse)").matches)) setTimeout(function () { ta.focus(); }, 40);
}
function close() { isOpen = false; panel.style.display = "none"; if (!hidden) ball.style.display = "flex"; placeBall(); schedule(); }
closeB.onclick = close;
document.addEventListener("keydown", function (e) { if (e.key === "Escape") { var lb = document.getElementById("gcLB"); if (lb) lb.remove(); else if (isOpen) close(); } });
if (window.visualViewport) visualViewport.addEventListener("resize", function () { if (isOpen) placePanel(); });
function show() { hidden = false; LS("gcHide", null); if (!isOpen) { ball.style.display = "flex"; placeBall(); } }

/* ---------- the ball: drag, snap to the edge, drop on ✕ to hide ---------- */
function clampY(y) { return Math.max(70, Math.min(window.innerHeight - BALL - 110, y)); }
function placeBall(animate) {
  if (animate) ball.classList.add("snap");
  ball.style.left = (pos.s === "l" ? 8 : window.innerWidth - BALL - 8) + "px"; ball.style.top = clampY(pos.y * window.innerHeight) + "px";
  if (animate) setTimeout(function () { ball.classList.remove("snap"); }, 260);
}
window.addEventListener("resize", function () { placeBall(); });
(function () {
  var sx = 0, sy = 0, ox = 0, oy = 0, moved = false, down = false;
  function overCross() { var a = ball.getBoundingClientRect(), b = cross.getBoundingClientRect(), dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2); return Math.sqrt(dx * dx + dy * dy) < 75; }
  ball.addEventListener("pointerdown", function (e) { down = true; moved = false; sx = e.clientX; sy = e.clientY; var r = ball.getBoundingClientRect(); ox = e.clientX - r.left; oy = e.clientY - r.top; try { ball.setPointerCapture(e.pointerId); } catch (x) {} });
  ball.addEventListener("pointermove", function (e) {
    if (!down) return;
    if (!moved && Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 8) { moved = true; ball.classList.remove("snap"); ball.classList.add("drag"); cross.style.display = "block"; }
    if (!moved) return;
    ball.style.left = Math.max(0, Math.min(window.innerWidth - BALL, e.clientX - ox)) + "px"; ball.style.top = Math.max(0, Math.min(window.innerHeight - BALL, e.clientY - oy)) + "px";
    var n = overCross(); cross.classList.toggle("near", n); ball.classList.toggle("near", n);
  });
  function end() {
    if (!down) return; down = false;
    if (!moved) { if (isOpen) close(); else open(); return; }
    var n = overCross(); ball.classList.remove("drag", "near"); cross.classList.remove("near"); cross.style.display = "none";
    if (n) { hidden = true; LS("gcHide", "1"); ball.style.display = "none"; toastMsg("Chat hidden. It comes back when someone writes."); placeBall(); return; }
    var r = ball.getBoundingClientRect(); pos = { s: r.left + r.width / 2 < window.innerWidth / 2 ? "l" : "r", y: r.top / window.innerHeight }; LS("gcPos", JSON.stringify(pos)); placeBall(true);
  }
  ball.addEventListener("pointerup", end); ball.addEventListener("pointercancel", end);
})();

ball.style.display = hidden ? "none" : "flex"; placeBall();
window.__groupChat = { open: open, close: close, show: show, toggle: function () { isOpen ? close() : open(); }, unread: function () { return unread; }, isOpen: function () { return isOpen; } };
setTimeout(poll, 2500);
})();