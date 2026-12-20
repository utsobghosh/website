/* chat.js : GROUP CHAT with a floating chat ball (like Messenger chat heads). Loaded AFTER ask-bear.js and auth.js (index.html).
   - Tap the ball = open / close the chat. Drag it anywhere, it snaps to the left or right edge. Drop it on the ✕ that appears at the bottom = hide it
     (it comes back by itself when somebody writes, or call window.__groupChat.show() / .open() from a menu button).
   - Everybody can write. A student ID is optional: with an ID the real name shows, without it "Guest ABCD". Sending FILES needs an ID.
   - Code in a message is coloured automatically (like the AI answers): ```fenced``` blocks, and lines that look like code. `inline` too.
   - 🖼 Media tab: every file ever sent, with who sent it.
   - Hold a message = reactions + Reply / Forward / Copy / Save / Delete. Double tap (double click) = ❤️. The round buttons under each message show on touch screens too; in a narrow chat window Copy, Forward and Reply fold into a ⋯ button. On touch screens, swipe a message sideways = Reply.
   - Server half: Code-chat.gs. New messages are checked every 4 s while the chat is open, every 45 s while it is closed, never while the tab is hidden. */
(function () {
var CHAT_SRC = (document.currentScript && document.currentScript.src) || "";   // the emoji list file is fetched from the same folder, only when "More" is tapped
var K = window.__askCore; if (!K) return;
var api = K.api, post = K.post, getId = K.getId, tokOf = K.tokOf;
function LS(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }
var FTOKC = /\u27E6file\|([a-z])\|([\w~-]{3,120})\|([^\u27E7|]{0,100})(?:\|(\d{1,4}))?\u27E7/g;   // a file sent by the AI inside its answer: ⟦file|kind|id|name|page⟧ (the same token ask-bear.js writes)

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
function ownK() { var id = myId(); return id ? (LS("gcK:" + id) || "") : "g" + dev.slice(0, 8); }   // the server's short code for this person: the same on every device that uses the same ID
function isMine(m) { return !!m && (curMine().indexOf(m.mid) >= 0 || (!!m.k && m.k === ownK())); }
var mine = [], mineK = "";   // the messages written by THIS person: one list per ID (guest has its own), so another ID on the same device does not inherit them
function curMine() { var k = "gcMine:" + (myId() || "guest"); if (k !== mineK) { mineK = k; mine = []; try { mine = JSON.parse(LS(k) || "[]") || []; } catch (e) {} if (!Array.isArray(mine)) mine = []; } return mine; }
var isOpen = false, hidden = LS("gcOn") !== "1", unread = 0, tm = 0, idle = 0, busy = false;
var cur = "g", heads = [], dmc = {}, dmLast = 0, dmOwner = "", dmSeen = {}, lastFresh = null, T0 = document.title;
var peerSeen = {}, dmSv = "";   // peerSeen[friend] = how far THAT friend has read our chat (from the server): drives "Sent" / "Seen"
try { heads = (JSON.parse(LS("gcHeads") || "[]") || []).filter(function (h) { return /^\d{8}$/.test(h); }); } catch (e) {}   // dmSeen (what you have already read) is loaded per ID, see loadSeen()
var GC_ICON = "";   // optional: link to a picture for the group chat bubble. "" = the built-in picture
var GROUP_SVG = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb3d1"/><stop offset="1" stop-color="#b78cff"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/><circle cx="21" cy="27" r="7" fill="#fff"/><circle cx="43" cy="27" r="7" fill="#fff"/><circle cx="32" cy="21" r="8.5" fill="#ffe9f2"/><path d="M8 55c0-10 8-15 13-15s7 2 11 2 6-2 11-2 13 5 13 15z" fill="#fff"/></svg>');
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
  '#gcPanel .gcR{display:flex;gap:7px;margin:7px 0;align-items:flex-end}#gcPanel .gcR.me{flex-direction:row-reverse}#gcPanel .gcA{flex:none;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:17px system-ui,sans-serif;overflow:hidden}#gcPanel .gcA img{width:100%;height:100%;object-fit:cover;display:block}' +
  '#gcPanel .gcN{font-size:11.5px;color:var(--muted,#777);margin:0 4px 2px}#gcPanel .gcR.me .gcN{text-align:right}#gcPanel .gcBox{max-width:80%;min-width:0}#gcPanel .gcBox.wide{max-width:94%;flex:1}' +
  '#gcPanel .gcT{display:inline-block;max-width:100%;padding:7px 11px;border-radius:16px;background:color-mix(in srgb,var(--accent,#c9307f) 13%,var(--panel,#fff));white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;text-align:left;cursor:pointer}#gcPanel .gcT.blk{display:block}' +
  '#gcPanel .gcR.me .gcT{background:color-mix(in srgb,var(--accent,#c9307f) 32%,var(--panel,#fff))}#gcPanel .gcR.pend .gcT{opacity:.55}#gcPanel .gcT.mdia{padding:4px}' +
  '#gcPanel .gcS{font-size:10.5px;color:var(--muted,#888);margin:2px 6px 0}#gcPanel .gcS a{color:#d32f2f;font-weight:600;cursor:pointer;margin-left:8px}#gcPanel .gcR.me .gcS{text-align:right}' +
  '#gcPanel .gcAct{display:inline-flex;gap:6px;margin-left:8px;vertical-align:middle}#gcPanel .gcAct button{width:30px;height:30px;border-radius:50%;border:0;background:#1f1f1f;color:#fff;display:inline-flex;align-items:center;justify-content:center;padding:0;margin:0;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.25)}#gcPanel .gcAct button:active{transform:scale(.92)}#gcPanel .gcAct button.x{color:#ff8a8a}#gcPanel .gcAct svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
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
  '#gcPanel .gcPw{margin:6px 8px 0;padding:8px 10px;border-radius:12px;border:1px solid var(--line,#ddd);background:color-mix(in srgb,var(--accent,#c9307f) 10%,var(--panel,#fff));color:var(--text,#333);font-size:12.5px;line-height:1.35}#gcPanel .gcPwR{display:flex;gap:6px;margin-top:7px;justify-content:flex-end}#gcPanel .gcPwR button{border:0;border-radius:999px;padding:5px 12px;font:600 12px system-ui;cursor:pointer;background:transparent;color:var(--muted,#777)}#gcPanel .gcPwR button.y{background:var(--accent,#c9307f);color:#fff}' +
  '#gcLB{position:fixed;inset:0;z-index:10005;background:rgba(0,0,0,.82);display:flex;align-items:center;justify-content:center;padding:12px;font:14px system-ui,sans-serif}#gcLB .gcLC{background:var(--panel,#fff);color:var(--text,#333);border-radius:16px;padding:12px;max-width:min(96vw,720px);max-height:92vh;overflow:auto;display:flex;flex-direction:column;gap:8px;align-items:center;text-align:center}' +
  '#gcLB img{max-width:100%;max-height:66vh;border-radius:10px;display:block}#gcLB .gcZW{overflow:hidden;border-radius:10px;touch-action:none;max-width:100%;line-height:0;cursor:zoom-in}#gcLB .gcZB{display:flex;gap:6px;align-items:center;justify-content:center}#gcLB .gcZB span{min-width:48px;font-size:12px;color:var(--muted,#777)}#gcLB .gcZB button{padding:4px 12px}#gcLB .big{font-size:56px}#gcLB .row{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}#gcLB button{padding:8px 14px;border-radius:999px;border:2px solid var(--accent,#c98aa5);background:color-mix(in srgb,var(--accent,#c9307f) 16%,var(--panel,#fff));color:var(--text,#333);font:600 13px system-ui;cursor:pointer}#gcLB button.del{border-color:#d32f2f;color:#d32f2f}#gcLB small{color:var(--muted,#777)}' +
  '#gcPanel .gcH{cursor:move;touch-action:none;user-select:none;-webkit-user-select:none}#gcPanel .gcRz{position:absolute;z-index:5;touch-action:none}#gcPanel .gcRz.n{top:0;left:16px;right:48px;height:8px;cursor:ns-resize}#gcPanel .gcRz.s{bottom:0;left:16px;right:16px;height:8px;cursor:ns-resize}#gcPanel .gcRz.e{right:0;top:48px;bottom:16px;width:8px;cursor:ew-resize}#gcPanel .gcRz.w{left:0;top:16px;bottom:16px;width:8px;cursor:ew-resize}' +
  '#gcPanel .gcRz.ne{top:0;right:0;width:14px;height:14px;cursor:nesw-resize}#gcPanel .gcRz.nw{top:0;left:0;width:16px;height:16px;cursor:nwse-resize}#gcPanel .gcRz.se{bottom:0;right:0;width:18px;height:18px;cursor:nwse-resize}#gcPanel .gcRz.sw{bottom:0;left:0;width:16px;height:16px;cursor:nesw-resize}' +
  '#gcStack{position:fixed;z-index:9990;width:54px;display:flex;flex-direction:column;align-items:center;gap:7px;touch-action:none;user-select:none;-webkit-user-select:none}#gcStack.snap{transition:left .2s ease,top .2s ease}' +
  '#gcStack .gcHd{position:relative;width:54px;height:54px;border-radius:50%;border:2px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,.28);cursor:pointer;background:#fff;transition:transform .15s}#gcStack .gcHd.dm{width:46px;height:46px}#gcStack .gcHd.drag{transform:scale(1.1);z-index:2}#gcStack.dragging .gcHd:not(.drag){opacity:.3}#gcStack .gcHd.near{transform:scale(.7);opacity:.8}#gcStack .gcHd.pulse{animation:gcPulse 1.4s ease-in-out infinite}' +
  '@keyframes gcPulse{0%,100%{box-shadow:0 4px 14px rgba(0,0,0,.28),0 0 0 0 rgba(229,57,53,.55)}50%{box-shadow:0 4px 14px rgba(0,0,0,.28),0 0 0 9px rgba(229,57,53,0)}}' +
  '#gcStack .gcA{width:100%;height:100%;border-radius:50%;display:flex;align-items:center;justify-content:center;overflow:hidden;font-size:24px;background:#fff}#gcStack .gcHd.dm .gcA{font-size:21px}#gcStack .gcA img{width:100%;height:100%;object-fit:cover;display:block;-webkit-user-drag:none}' +
  '#gcStack .gcB{position:absolute;top:-5px;right:-5px;min-width:20px;height:20px;padding:0 5px;box-sizing:border-box;border-radius:10px;background:#e53935;color:#fff;font:700 12px/20px system-ui,sans-serif;text-align:center;border:2px solid #fff;display:none}' +
  '#gcStack .gcPv{position:absolute;top:50%;transform:translateY(-50%);right:calc(100% + 8px);width:max-content;max-width:min(230px,62vw);padding:7px 11px;border-radius:14px;background:#fff;color:#333;font:13px system-ui,sans-serif;box-shadow:0 3px 12px rgba(0,0,0,.25);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}#gcStack .gcPv.l{right:auto;left:calc(100% + 8px)}' +
  '#gcPanel .gcFr{display:flex;gap:10px;align-items:center;padding:8px 2px;cursor:pointer;border-bottom:1px solid var(--line,#eee)}#gcPanel .gcFr .tx{flex:1;min-width:0}#gcPanel .gcFr b,#gcPanel .gcFr small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#gcPanel .gcFr small{color:var(--muted,#777);font-size:12px}#gcPanel .gcFr .u{background:#e53935;color:#fff;border-radius:10px;min-width:20px;height:20px;font:700 12px/20px system-ui;text-align:center;padding:0 5px}#gcPanel .gcNote{padding:8px 2px;font-size:13px;color:var(--muted,#666)}' +
  '#gcPanel{overflow:visible;background:transparent;border:0;box-shadow:none;border-radius:0;display:none;flex-direction:column}#gcPanel .gcIn{flex:1;min-height:0;display:flex;flex-direction:column;background:var(--panel,#fff);color:var(--text,#333);border-radius:18px;border:1px solid var(--line,transparent);box-shadow:0 8px 30px rgba(0,0,0,.3);overflow:hidden}' +
  '#gcPanel .gcH{background:var(--accent,#ff8fb8);color:var(--onacc,#fff);padding:6px 8px;gap:6px;border:0;flex:none;cursor:move}#gcPanel .gcH .tt{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.15}#gcPanel .gcH b{flex:none;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#gcPanel .gcH small{font-size:11px;opacity:.9;color:inherit;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#gcPanel .gcH .gcA{width:28px;height:28px;border:2px solid #fff}' +
  '#gcPanel .gcHb{flex:none;width:28px;height:28px;border-radius:50%;border:0;background:rgba(255,255,255,.3);color:inherit;font-size:14px;padding:0;line-height:28px;text-align:center}' +
  '#gcPanel .gcInb{flex:1;overflow-y:auto;padding:4px 10px;display:none}#gcPanel .gcThr{flex:1;min-height:0;display:none;flex-direction:column}' +
  '#gcPanel .gcFr{padding:9px 2px}#gcPanel .gcFr.un b,#gcPanel .gcFr.un small{font-weight:700;color:var(--text,#333)}#gcPanel .gcFr .rt{display:flex;flex-direction:column;align-items:flex-end;gap:5px;font-size:11px;color:var(--muted,#777)}#gcPanel .gcFr .dot{width:10px;height:10px;border-radius:50%;background:#1877f2}' +
  '#gcPanel .gcRz{z-index:8}#gcPanel .gcRz.n{top:-9px;left:16px;right:16px;height:18px;bottom:auto;width:auto}#gcPanel .gcRz.s{bottom:-9px;left:16px;right:16px;height:18px;top:auto;width:auto}#gcPanel .gcRz.e{right:-9px;top:16px;bottom:16px;width:18px;left:auto;height:auto}#gcPanel .gcRz.w{left:-9px;top:16px;bottom:16px;width:18px;right:auto;height:auto}' +
  '#gcPanel .gcRz.ne{top:-9px;right:-9px;width:26px;height:26px}#gcPanel .gcRz.nw{top:-9px;left:-9px;width:26px;height:26px}#gcPanel .gcRz.se{bottom:-9px;right:-9px;width:26px;height:26px}#gcPanel .gcRz.sw{bottom:-9px;left:-9px;width:26px;height:26px}' +
  '#gcPanel .gcRz.n{top:-14px;left:16px;right:48px;height:28px}#gcPanel .gcRz.s{bottom:-14px;left:16px;right:16px;height:28px}#gcPanel .gcRz.e{right:-14px;top:48px;bottom:16px;width:28px}#gcPanel .gcRz.w{left:-14px;top:16px;bottom:16px;width:28px}#gcPanel .gcRz.ne{top:-9px;right:-9px;width:26px;height:26px}#gcPanel .gcRz.nw{top:-9px;left:-9px;width:26px;height:26px}#gcPanel .gcRz.se{bottom:-9px;right:-9px;width:26px;height:26px}#gcPanel .gcRz.sw{bottom:-9px;left:-9px;width:26px;height:26px}#gcPanel .gcRz::after{content:"";position:absolute;background:var(--accent,#ff6fae);box-shadow:0 0 0 1.5px #fff,0 1px 4px rgba(0,0,0,.35);pointer-events:none;opacity:.92;transition:transform .15s,opacity .15s}#gcPanel .gcRz:active::after{transform:scale(1.12);opacity:1}#gcPanel .gcRz.n::after,#gcPanel .gcRz.s::after{left:50%;top:10px;width:64px;height:8px;margin-left:-32px;border-radius:5px}#gcPanel .gcRz.e::after,#gcPanel .gcRz.w::after{top:50%;left:10px;width:8px;height:64px;margin-top:-32px;border-radius:5px}#gcPanel .gcRz.ne::after,#gcPanel .gcRz.nw::after,#gcPanel .gcRz.se::after,#gcPanel .gcRz.sw::after{width:12px;height:12px;border-radius:50%}#gcPanel .gcRz.nw::after{left:3px;top:3px}#gcPanel .gcRz.ne::after{right:3px;top:3px}#gcPanel .gcRz.sw::after{left:3px;bottom:3px}#gcPanel .gcRz.se::after{right:3px;bottom:3px}#gcPanel.gcDk .gcRz::after{opacity:.8}#gcPanel.gcFs .gcIn{border-radius:0}#gcPanel.gcFs .gcRz{display:none}#gcPanel.gcSnp{transition:left .18s,top .18s,width .18s,height .18s}#gcPanel .gcBk{width:auto;height:30px;padding:0 12px 0 8px;border-radius:15px;display:inline-flex;align-items:center;gap:3px;font:700 13px/1 system-ui,sans-serif;cursor:pointer}#gcPanel .gcBk svg{width:16px;height:16px}';
css.textContent += '#gcPanel .gcHb.gcTx{width:auto;padding:0 11px;border-radius:14px;font-size:12px;font-weight:700;white-space:nowrap}#gcPanel.gcDk{border-radius:18px}#gcPanel.gcDk .gcRz{display:none}#gcPanel.gcDk .gcRz.w{display:block}#gcSnap{position:fixed;z-index:9990;display:none;box-sizing:border-box;border:3px dashed var(--accent,#e0679a);background:rgba(255,105,180,.12);border-radius:18px;pointer-events:none}';
css.textContent += '@media (max-width:760px),(pointer:coarse){#gcStack{width:40px;gap:6px}#gcStack .gcHd{width:40px;height:40px}#gcStack .gcHd.dm{width:34px;height:34px}#gcStack .gcA{font-size:19px}#gcStack .gcB{top:-4px;right:-4px;min-width:16px;height:16px;padding:0 4px;font:700 10px/16px system-ui,sans-serif;border-width:1.5px}#gcStack .gcPv{font-size:12px;padding:5px 9px}}';
document.head.appendChild(css);

var css2 = document.createElement("style");
css2.textContent =
  ".kwOv{position:fixed;inset:0;z-index:10050;background:rgba(70,20,45,.45);display:flex;align-items:center;justify-content:center;padding:18px;font-family:system-ui,sans-serif}" +
  ".kwBox{width:100%;max-width:310px;box-sizing:border-box;text-align:center;padding:18px 18px 16px;border-radius:28px;border:3px solid #ffb3d1;background:linear-gradient(180deg,#fff,#fff0f6);color:#5a2a40;box-shadow:0 12px 34px rgba(200,60,120,.38);animation:kwPop .18s ease-out}" +
  "@keyframes kwPop{from{transform:scale(.8);opacity:0}to{transform:scale(1);opacity:1}}" +
  ".kwFace{font-size:50px;line-height:1.1}.kwT{font-size:19px;font-weight:800;margin:6px 0 4px}.kwM{font-size:14px;opacity:.8;margin:0 0 14px}" +
  ".kwRow{display:flex;gap:10px;justify-content:center}.kwRow button{flex:1;padding:10px 8px;border-radius:999px;font:700 15px system-ui,sans-serif;cursor:pointer;border:2px solid #ff8fbd}" +
  ".kwNo{background:#fff;color:#c2336f}.kwYes{background:#ff6fa8;color:#fff}.kwRow button:active{transform:scale(.96)}" +
  "#gcPanel .gcSd{flex:none;align-self:center;display:flex;flex-direction:row;gap:4px}#gcPanel .gcR:not(.me) .gcSd{order:5;margin-left:2px}#gcPanel .gcR.me .gcSd{margin-right:2px}#gcPanel .gcS,#gcPanel .gcT{-webkit-tap-highlight-color:transparent}#gcPanel .gcSb{flex:none;width:26px;height:26px;padding:0;margin:0;border-radius:50%;border:0;background:#1f1f1f;color:#fff;opacity:.6;display:flex;align-items:center;justify-content:center;cursor:pointer}#gcPanel .gcSb.x{color:#ff8a8a}#gcPanel .gcSb:hover,#gcPanel .gcSb:active{opacity:1}" +
  "#gcPanel .gcSb svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round}" +
  "#gcPanel .gcT{position:relative}#gcPanel .gcT.hasrx{margin-bottom:17px}#gcPanel .gcRx{position:absolute;right:10px;bottom:-16px;z-index:1}#gcPanel .gcR.me .gcRx{right:8px}#gcPanel .gcRx:empty{display:none}" +
  "#gcPanel .gcRc{display:inline-flex;align-items:center;gap:2px;padding:0 5px;height:20px;border-radius:999px;border:1.5px solid #fff;background:#fff;color:#5a2a40;font-size:14px;line-height:1;cursor:pointer;margin:0;box-shadow:0 1px 5px rgba(0,0,0,.3)}#gcPanel .gcRc.on{background:#ffe0ee;box-shadow:0 0 0 1px #ff6fa8,0 1px 4px rgba(0,0,0,.25)}" +
  "#gcPanel .gcNote{display:flex;gap:10px;align-items:center;cursor:pointer;padding:4px 6px;min-width:180px}#gcPanel .gcNote .ic{font-size:30px}#gcPanel .gcNote .fn{display:block;font-weight:700;word-break:break-word}#gcPanel .gcNote .sz{display:block;font-size:12px;opacity:.65}" +
  ".gcPm{display:flex;flex-direction:column;gap:6px}.gcPm button{padding:9px 14px;border-radius:999px;border:2px solid #ffb3d1;background:#fff;color:#5a2a40;font:700 14px system-ui,sans-serif;cursor:pointer;text-align:left;white-space:nowrap}.gcPm button:active{background:#ffe3ef}" +
  ".gcPop{position:fixed;z-index:10040;max-width:calc(100vw - 16px);box-sizing:border-box;padding:8px;border-radius:22px;border:2.5px solid #ffb3d1;background:#fff;box-shadow:0 8px 24px rgba(200,60,120,.3);font-family:system-ui,sans-serif;animation:kwPop .14s ease-out}" +
  ".gcPe{display:flex;gap:2px;flex-wrap:wrap;justify-content:center}.gcPe button{width:38px;height:38px;border:0;border-radius:50%;background:transparent;font-size:22px;padding:0;cursor:pointer}.gcPe button:hover,.gcPe button:active{background:#ffe3ef}.gcPe button.on{background:#ffd3e6}" +
  ".gcPa{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:6px;padding-top:6px;border-top:1.5px dashed #ffd0e2}.gcPa:empty{display:none}" +
  ".gcPa button{padding:6px 12px;border-radius:999px;border:2px solid #ffb3d1;background:#fff;color:#5a2a40;font:700 13px system-ui,sans-serif;cursor:pointer}.gcPa button.x{color:#d32f2f;border-color:#ff9aa8}";
document.head.appendChild(css2);
// message action buttons: part of the message (inside its group, right under the bubble), always visible, black like before; React is accent coloured so it stands out
var css2b = document.createElement("style");
css2b.textContent =
  "#gcPanel .gcR{margin:11px 0}" +
  "#gcPanel .gcR .gcBox{text-align:left}#gcPanel .gcR.me .gcBox{text-align:right}" +
  "#gcPanel .gcR .gcBox .gcSd{order:0;align-self:auto;margin:4px 3px 0;gap:5px;justify-content:flex-start}" +
  "#gcPanel .gcR.me .gcBox .gcSd{justify-content:flex-end}" +
  "#gcPanel .gcR .gcSb{position:relative;width:25px;height:25px;opacity:1;background:color-mix(in srgb,var(--accent,#c9307f) 62%,#3a3340);color:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25)}" +
  "#gcPanel .gcR .gcSb svg{width:14px;height:14px}" +
  "#gcPanel .gcR .gcSb:hover,#gcPanel .gcR .gcSb:active{background:color-mix(in srgb,var(--accent,#c9307f) 82%,#3a3340);transform:scale(1.08)}" +
  "#gcPanel .gcR .gcSb.x{background:color-mix(in srgb,#e0475b 70%,#3a3340);color:#fff}" +
  "#gcPanel .gcR .gcSb.rx{width:29px;height:29px;background:var(--accent,#c9307f);color:#fff;box-shadow:0 0 0 2px #fff,0 2px 6px rgba(0,0,0,.35)}" +
  "#gcPanel .gcR .gcSb.rx svg{width:17px;height:17px}" +
  "#gcPanel .gcR .gcSb.rx:hover,#gcPanel .gcR .gcSb.rx:active{background:var(--accent,#c9307f);filter:brightness(1.12)}" +
  "#gcPanel .gcSb.cp.ok{background:var(--accent,#c9307f)!important;color:#fff!important;transform:scale(1.12)}" +
  "#gcPanel .gcTip{position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%);white-space:nowrap;padding:4px 10px;border-radius:999px;background:var(--accent,#c9307f);color:#fff;font:700 12px system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.3);pointer-events:none;z-index:20;animation:gcTipIn .15s ease-out}" +
  "@keyframes gcTipIn{from{opacity:0;transform:translate(-50%,4px)}to{opacity:1;transform:translate(-50%,0)}}";
document.head.appendChild(css2b);

var css3 = document.createElement("style");
css3.textContent =
  "#gcPanel .gcRp{display:flex;align-items:center;gap:4px;padding:5px 10px;font-size:12.5px;background:#ffe6f1;border-top:1.5px solid #ffc2dc;color:#5a2a40}#gcPanel .gcRp.hidden{display:none}#gcPanel .gcRp .sn{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.8}#gcPanel .gcRp button{border:0;background:#fff;border-radius:50%;width:22px;height:22px;cursor:pointer;padding:0;color:#c2336f}" +
  "#gcPanel .gcQ{cursor:pointer;margin:0 0 5px;padding:4px 8px;border-left:3px solid #ff6fa8;border-radius:8px;background:rgba(255,111,168,.14);font-size:12.5px;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#gcPanel .gcQ b{margin-right:2px}" +
  "#gcPanel .gcAi{font-size:11.5px;font-weight:800;margin:0 0 4px;color:#b25e00}#gcPanel .gcR.ai .gcT{background:linear-gradient(135deg,#fff3c4,#ffe3f1)!important;color:#3a2230!important;box-shadow:0 0 0 1.5px #ffd27a}#gcPanel .gcR.ai .gcT *{color:inherit}#gcPanel .gcR.ai .gcT a{color:#b0246a!important}#gcPanel .gcR.ai .gcT code,#gcPanel .gcR.ai .gcT pre{color:#3a2230!important;background:rgba(0,0,0,.07)!important}" +
  "#gcPanel .gcR.flash .gcT{animation:gcFl 1.4s ease-out}@keyframes gcFl{0%,60%{box-shadow:0 0 0 3px #ff6fa8,0 0 18px #ff6fa8}100%{box-shadow:none}}" +
  "#gcPanel .gcMn{position:absolute;left:8px;right:8px;bottom:64px;z-index:6;max-height:46%;overflow-y:auto;overscroll-behavior:contain;padding:6px;border-radius:16px;background:#fff;border:2px solid #ffb3d1;box-shadow:0 8px 24px rgba(200,60,120,.3);display:flex;flex-direction:column;gap:3px}" +
  "#gcPanel .gcMn .mi{flex:none;display:flex;justify-content:space-between;align-items:center;gap:8px;text-align:left;border:0;background:transparent;padding:7px 10px;border-radius:12px;cursor:pointer;color:#5a2a40;font:inherit}#gcPanel .gcMn .mi b{font-size:13.5px}#gcPanel .gcMn .mi small{font-size:11px;opacity:.7;text-align:right}#gcPanel .gcMn .mi.on,#gcPanel .gcMn .mi:active{background:#ffe3ef;box-shadow:0 0 0 1.5px var(--au,#ffb3d1)}#gcPanel .gcMn .mi.off{opacity:.45}";
document.head.appendChild(css3);
var css5 = document.createElement("style");
css5.textContent = ".gcPop{border-color:var(--accent,#ff6fa8);background:var(--panel,#fff);color:var(--text,#333);box-shadow:0 8px 24px color-mix(in srgb,var(--accent,#ff6fa8) 35%,transparent)}" +
  ".gcPk input{border-color:color-mix(in srgb,var(--accent,#ff6fa8) 55%,var(--panel,#fff));background:var(--bg,#fff);color:var(--text,#333)}.gcPk input:focus{outline:none;border-color:var(--accent,#ff6fa8);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent,#ff6fa8) 25%,transparent)}" +
  ".gcPk .gcEg button:hover,.gcPk .gcEg button:active,.gcEg button:hover{background:color-mix(in srgb,var(--accent,#ff6fa8) 22%,var(--panel,#fff))}" +
  ".gcPe button:hover,.gcPe button:active{background:color-mix(in srgb,var(--accent,#ff6fa8) 20%,var(--panel,#fff))}.gcPe button.on{background:color-mix(in srgb,var(--accent,#ff6fa8) 35%,var(--panel,#fff))}" +
  ".gcPa{border-top-color:color-mix(in srgb,var(--accent,#ff6fa8) 40%,var(--panel,#fff))}.gcPa button,.gcPm button{border-color:color-mix(in srgb,var(--accent,#ff6fa8) 55%,var(--panel,#fff));background:var(--panel,#fff);color:var(--text,#333)}.gcPm button:active{background:color-mix(in srgb,var(--accent,#ff6fa8) 20%,var(--panel,#fff))}" +
  "#gcPanel .gcRc{background:var(--panel,#fff);color:var(--text,#333)}#gcPanel .gcRc.on{background:color-mix(in srgb,var(--accent,#ff6fa8) 25%,var(--panel,#fff));box-shadow:0 0 0 1px var(--accent,#ff6fa8),0 1px 4px rgba(0,0,0,.25)}" +
  "#gcPanel .gcRp{background:color-mix(in srgb,var(--accent,#ff6fa8) 14%,var(--panel,#fff));border-top-color:color-mix(in srgb,var(--accent,#ff6fa8) 40%,var(--panel,#fff));color:var(--text,#333)}#gcPanel .gcRp button{color:var(--accent,#ff6fa8);background:var(--panel,#fff)}" +
  "#gcPanel .gcQ{border-left-color:var(--accent,#ff6fa8);background:color-mix(in srgb,var(--accent,#ff6fa8) 16%,transparent)}" +
  "#gcPanel .gcMn{background:var(--panel,#fff);border-color:color-mix(in srgb,var(--accent,#ff6fa8) 55%,var(--panel,#fff));color:var(--text,#333)}#gcPanel .gcMn .mi{color:var(--text,#333)}#gcPanel .gcMn .mi.on,#gcPanel .gcMn .mi:active{background:color-mix(in srgb,var(--accent,#ff6fa8) 20%,var(--panel,#fff))}" +
  ".kwBox{border-color:color-mix(in srgb,var(--accent,#ff6fa8) 55%,var(--panel,#fff));background:var(--panel,#fff);color:var(--text,#333)}.kwRow button{border-color:var(--accent,#ff6fa8)}.kwNo{background:var(--panel,#fff);color:var(--text,#333)}.kwYes{background:var(--accent,#ff6fa8);color:#fff}";
document.head.appendChild(css5);
var css6 = document.createElement("style");
css6.textContent = "#gcPanel .gcFw{font-size:11.5px;color:var(--muted,#888);margin:0 6px 2px;font-style:italic}#gcPanel .gcR.me .gcFw{text-align:right}#gcPanel .gcSec{padding:8px 6px 3px;font-size:12px;font-weight:700;color:var(--muted,#888)}#gcPanel .gcIbS{position:sticky;top:0;z-index:3;display:flex;align-items:center;position:sticky;margin:0 0 6px;padding:2px 0 6px;background:var(--panel,#fff)}#gcPanel .gcIbS .gcIbI{position:absolute;left:12px;font-size:13px;pointer-events:none}#gcPanel .gcIbS input{width:100%;box-sizing:border-box;padding:9px 12px 9px 34px;border-radius:999px;border:2px solid color-mix(in srgb,var(--accent,#c9307f) 40%,var(--panel,#fff));background:var(--bg,#fff);color:var(--text,#333);font-size:14.5px}#gcPanel .gcIbS input:focus,#gcPanel .gcFwd .fs:focus{outline:none;border-color:var(--accent,#c9307f)}#gcPanel .gcSg{display:flex;align-items:center;gap:8px;padding:5px 6px;border-radius:10px;cursor:pointer}#gcPanel .gcSg:hover,#gcPanel .gcSg:active{background:color-mix(in srgb,var(--accent,#c9307f) 14%,var(--panel,#fff))}#gcPanel .gcSg small{color:var(--muted,#888)}#gcPanel .gcFwd{position:absolute;inset:0;z-index:40;display:flex;flex-direction:column;background:var(--panel,#fff);color:var(--text,#333)}#gcPanel .gcFwd .fh{position:relative;padding:13px 48px;text-align:center;font-weight:800;font-size:16px;border-bottom:1.5px solid var(--line,#ddd)}#gcPanel .gcFwd .fx{position:absolute;right:10px;top:8px;width:32px;height:32px;padding:0;border:0;border-radius:50%;background:color-mix(in srgb,var(--accent,#c9307f) 16%,var(--panel,#fff));color:inherit;font-size:15px;cursor:pointer}#gcPanel .gcFwd .fp{padding:7px 14px 0;font-size:12px;color:var(--muted,#888);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#gcPanel .gcFwd .fsw{position:relative;margin:8px 12px 6px}#gcPanel .gcFwd .fi{position:absolute;left:12px;top:50%;transform:translateY(-50%);font-size:13px;pointer-events:none}#gcPanel .gcFwd .fs{width:100%;box-sizing:border-box;padding:10px 12px 10px 34px;border-radius:999px;border:2px solid color-mix(in srgb,var(--accent,#c9307f) 40%,var(--panel,#fff));background:var(--bg,#fff);color:var(--text,#333);font-size:15px}#gcPanel .gcFwd .fl{flex:1;overflow-y:auto;padding:0 8px 12px;-webkit-overflow-scrolling:touch}#gcPanel .gcFwd .fr{display:flex;align-items:center;gap:10px;padding:7px 6px;border-radius:12px}#gcPanel .gcFwd .fr .tx{flex:1;min-width:0}#gcPanel .gcFwd .fr b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#gcPanel .gcFwd .fr small{display:block;color:var(--muted,#888);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#gcPanel .gcFwd .fb{flex:none;min-width:68px;padding:7px 14px;border:0;border-radius:10px;font-weight:700;font-size:13.5px;cursor:pointer;background:color-mix(in srgb,var(--accent,#c9307f) 20%,var(--panel,#fff));color:var(--accent,#c9307f)}#gcPanel .gcFwd .fb:disabled{opacity:.75;cursor:default}#gcPanel .gcFwd .fb.ok{background:transparent;color:var(--muted,#888)}";
document.head.appendChild(css6);

function el(tag, cls, parent, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }
var stack = el("div", "", document.body); stack.id = "gcStack";
var cross = el("div", "", document.body, "✕"); cross.id = "gcX";
var toast = el("div", "", document.body); toast.id = "gcToast";
var panel = el("div", "", document.body); panel.id = "gcPanel";
var inn = el("div", "gcIn", panel);
var head = el("div", "gcH", inn), backB = el("button", "gcHb gcBk", head), hdAv = el("span", "", head), ht = el("div", "tt", head), htT = el("b", "", ht), htS = el("small", "", ht);
var newB = el("button", "gcHb", head, "✎"), mediaB = el("button", "gcHb gcTx", head, "Files"), closeB = el("button", "gcHb", head, "✕");
var dockB = el("button", "gcHb", head, "\u29c9"); head.insertBefore(dockB, closeB); dockB.type = "button"; dockB.title = "Dock beside the page";
var fullB = el("button", "gcHb", head); fullB.type = "button"; fullB.setAttribute("aria-label", "Full screen"); head.insertBefore(fullB, closeB);
backB.type = newB.type = mediaB.type = closeB.type = "button"; backB.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg><span>Chats</span>'; backB.setAttribute("aria-label", "Back to chats"); closeB.setAttribute("aria-label", "Close"); newB.title = "New private chat";
["n", "s", "e", "w", "ne", "nw", "se", "sw"].forEach(function (d) { var h = el("div", "gcRz " + d, panel); h.dataset.d = d; });   // drag the top bar to move, the dots to resize, double-tap the top bar to reset
var pwBox = el("div", "gcPw", inn); pwBox.style.display = "none";   // the optional "add a password" note
var inbox = el("div", "gcInb", inn), thr = el("div", "gcThr", inn);
var who = el("div", "gcW", thr); who.style.display = "none";
var list = el("div", "gcL", thr);
var media = el("div", "gcM", thr);
var errBox = el("div", "gcE", thr);
var foot = el("div", "gcF", thr);
var attB = el("button", "gcAtt", foot, "📎"); attB.type = "button"; attB.setAttribute("aria-label", "Send a file");
var fileIn = el("input", "", foot); fileIn.type = "file"; fileIn.multiple = true; fileIn.style.display = "none";
var ta = el("textarea", "", foot); ta.rows = 1; ta.maxLength = 4000; ta.placeholder = "Message…";
var sendB = el("button", "gcSend", foot, "➤"); sendB.type = "button"; sendB.setAttribute("aria-label", "Send");
var view = "list", showMedia = false, newOpen = false, dmErr = "";
function aiAv(parent, size) { var a = el("div", "gcA", parent); if (size) { a.style.width = a.style.height = size + "px"; a.style.fontSize = Math.round(size * .56) + "px"; } a.style.background = "linear-gradient(135deg,#ffd6e8,#f9a8d4)"; a.textContent = "\uD83E\uDDF8"; return a; }
var snapT = 0, aiHead = LS("gcAiHead") === "1";   // aiHead: the Ask AI bubble in the chat bubble stack (shown once Ask AI was opened from Chats; drag it onto the x to hide)
function snapGlide() { panel.classList.add("gcSnp"); clearTimeout(snapT); snapT = setTimeout(function () { panel.classList.remove("gcSnp"); }, 260); }   // the window glides to its new place (same as the Ask AI window)
function adoptRect(r) {   // coming back from the AI window: the chat takes the size / place the AI window was left in
  try { if (full) return; if (dockOn()) { dockW = Math.max(280, Math.min(Math.round(r.w), Math.round(window.innerWidth * .5))); LS("gcDw", String(dockW)); } else if (!dock) { box = { x: r.x, y: r.y, w: r.w, h: r.h }; LS("gcBox", JSON.stringify(box)); } } catch (e) {}
}
function chatRect() {   // where the chat panel would open (measured without showing it)
  var was = isOpen, dsp = panel.style.display, vis = panel.style.visibility; isOpen = true; panel.style.visibility = "hidden"; panel.style.display = "flex"; placePanel();
  var r = panel.getBoundingClientRect(); panel.style.display = dsp; panel.style.visibility = vis; isOpen = was;
  return { x: r.left, y: r.top, w: r.width, h: r.height, dk: dockOn(), fs: full };
}
function openAskWindow() {   // the real Ask AI window (all its buttons: history, voice, camera, models ...) opens exactly where the chat is (or would be), with a back button to the chat
  if (!window.__askFull) { toastMsg("The AI is not ready yet."); return; }
  var rect;
  if (isOpen) { var r = panel.getBoundingClientRect(); rect = { x: r.left, y: r.top, w: r.width, h: r.height, dk: dockOn(), fs: full }; close(true); } else rect = chatRect();
  if (!aiHead) { aiHead = true; LS("gcAiHead", "1"); }
  paintHeads();
  window.__askFull({ fromChat: rect });
}

/* ---------- Check Files: a switch under the message box while an AI is being asked (@gemini, @bear ...): the AI may read and send the website's files. On by default. ---------- */
var ckRow = el("div", "gcCk hidden", thr), ckSw = el("button", "gcSw", ckRow); ckSw.type = "button"; ckSw.setAttribute("role", "switch"); ckSw.title = "Check Files on / off"; el("i", "", ckSw);
var ckLb = el("span", "gcCl", ckRow, "Check Files"), ckI = el("button", "gcCi", ckRow, "i"); ckI.type = "button"; ckI.title = "What is this?"; ckI.setAttribute("aria-label", "What is Check Files?");
el("div", "gcCx", ckRow, "When this is on, the AI looks for files on this website (academic calendar, class notes, question papers) to answer, and can send them in the chat as buttons that everyone can open. Turn it off for a normal AI answer.");
function ckOn() { return LS("gcCk") !== "0"; }
function ckPaint() { ckSw.classList.toggle("on", ckOn()); ckSw.setAttribute("aria-checked", ckOn() ? "true" : "false"); }
function ckToggle() { LS("gcCk", ckOn() ? "0" : "1"); ckPaint(); }
function ckShow() {   // only while the message is for an AI: an @tag in the text, or a reply to an AI answer that you asked for
  var yes = !!detectAi(ta.value.replace(/^\s+/, ""));
  if (!yes && replyTo && replyTo.cur === cur) { var rh = parseHdr(replyTo.m.text).ai; yes = !!(rh && rh.asker === myAsker()); }
  ckRow.classList.toggle("hidden", !yes); if (yes) ckPaint();
}
ckSw.onclick = ckToggle; ckLb.onclick = ckToggle; ckI.onclick = function () { ckRow.classList.toggle("open"); };
(function () { var st = document.createElement("style"); st.textContent =
  "#gcPanel .gcCk{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:2px 12px 8px;font-size:12.5px;color:var(--text,#333)}#gcPanel .gcCk.hidden{display:none}#gcPanel .gcCl{font-weight:700;cursor:pointer}" +
  "#gcPanel button.gcSw{flex:none;position:relative;width:34px;height:19px;padding:0;border:0;border-radius:999px;background:var(--line,#ccc)}#gcPanel .gcSw i{position:absolute;top:2px;left:2px;width:15px;height:15px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.35);transition:left .15s}#gcPanel button.gcSw.on{background:var(--accent,#ff7ab8)}#gcPanel .gcSw.on i{left:17px}" +
  "#gcPanel button.gcCi{flex:none;width:18px;height:18px;padding:0;border:1px solid var(--muted,#999);border-radius:50%;background:transparent;color:var(--muted,#777);font:italic 700 11px/1 Georgia,serif}" +
  "#gcPanel .gcCx{display:none;flex-basis:100%;font-size:12px;line-height:1.4;color:var(--muted,#666)}#gcPanel .gcCk.open .gcCx{display:block}";
  document.head.appendChild(st); })();
/* ---------- composer buttons like Messenger: file, microphone, photo ---------- */
var IC = {
  clip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.5 6v11.5a4 4 0 0 1-8 0V5a2.5 2.5 0 0 1 5 0v10.5a1 1 0 0 1-2 0V6H10v9.5a2.5 2.5 0 0 0 5 0V5a4 4 0 0 0-8 0v12.5a5.5 5.5 0 0 0 11 0V6h-1.5z"/></svg>',
  mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z"/></svg>',
  img: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zM8.5 7.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM5 18l4.5-6 3 4 2.5-3.2L19 18H5z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>',
  stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
  send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg>'
};
css.textContent += '#gcPanel .gcF .gcIc{flex:none;width:36px;height:42px;border:0!important;background:none!important;border-radius:10px;padding:0;color:var(--accent,#c9307f);display:flex;align-items:center;justify-content:center;cursor:pointer}#gcPanel .gcF .gcIc svg{width:26px;height:26px;fill:currentColor}#gcPanel .gcF .gcIc:active{background:color-mix(in srgb,var(--accent,#c9307f) 18%,transparent)!important}' +
  '#gcPanel .gcF.rec>*:not(.gcRec){display:none!important}#gcPanel .gcRec{display:none;flex:1;min-width:0;align-items:center;gap:8px}#gcPanel .gcF.rec .gcRec{display:flex}' +
  '#gcPanel .gcRb{flex:none;width:42px;height:42px;border-radius:50%;border:0;padding:0;margin:0;display:flex;align-items:center;justify-content:center;cursor:pointer}#gcPanel .gcRb svg{width:22px;height:22px;fill:currentColor}#gcPanel .gcRb.del{background:color-mix(in srgb,#e53935 14%,var(--panel,#fff));color:#e53935}#gcPanel .gcRb.ok{background:var(--accent,#c9307f);color:#fff}' +
  '#gcPanel .gcRm{flex:1;min-width:0;display:flex;align-items:center;gap:8px;height:42px;padding:0 12px 0 8px;border-radius:999px;background:color-mix(in srgb,var(--accent,#c9307f) 16%,var(--panel,#fff));color:var(--text,#333)}#gcPanel .gcRd{flex:none;width:10px;height:10px;margin-left:4px;border-radius:50%;background:#e53935;animation:gcBlink 1s infinite}@keyframes gcBlink{50%{opacity:.25}}#gcPanel .gcRt{flex:none;font:600 14px system-ui,sans-serif;font-variant-numeric:tabular-nums}' +
  '#gcPanel .gcRl,#gcPanel .gcVw{flex:1;min-width:0;display:flex;align-items:center;gap:2px;height:30px;overflow:hidden}#gcPanel .gcVw{cursor:pointer}#gcPanel .gcRl i,#gcPanel .gcVw i{flex:1;min-width:2px;max-width:4px;border-radius:2px;background:currentColor;opacity:.4;height:20%}#gcPanel .gcRl i{opacity:.8;transition:height .08s}#gcPanel .gcVw i.on{opacity:1}' +
  '#gcPanel .gcVp{flex:none;width:34px;height:34px;margin:0;border:0;border-radius:50%;padding:0;background:var(--accent,#c9307f);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer}#gcPanel .gcVp svg{width:18px;height:18px;fill:currentColor}#gcPanel .gcVp.ld{opacity:.55}' +
  '#gcPanel .gcVo{display:flex;align-items:center;gap:10px;min-width:210px;max-width:100%;padding:5px 10px 5px 5px}#gcPanel .gcVt{flex:none;font:600 12px system-ui,sans-serif;font-variant-numeric:tabular-nums;min-width:32px;text-align:right}';
css.textContent += '#gcPanel .gcGt{display:inline-flex;background:currentColor;border-radius:7px;padding:4px 5px;line-height:1}#gcPanel .gcGt b{color:var(--panel,#fff);font:800 11px system-ui,sans-serif;letter-spacing:.3px}#gcPanel .gcF{flex-wrap:wrap;row-gap:5px}#gcPanel .gcF textarea{order:1;flex:1 1 calc(100% - 54px)}#gcPanel .gcF .gcSend{order:2}#gcPanel .gcF .gcIc{order:3}#gcPanel .gcT.gcGifT{padding:3px;line-height:0}#gcPanel .gcGi{display:block;width:230px;max-width:100%;max-height:260px;min-height:90px;object-fit:contain;border-radius:13px}#gcPanel .gcR .gcT.stk,#gcPanel .gcR.me .gcT.stk{background:none}#gcPanel .stk .gcGi{width:150px;max-height:150px}#gcPanel .gcGp{display:flex;flex-direction:column;max-height:min(46vh,330px);margin:6px 8px 0;border:2px solid var(--accent,#c9307f);border-radius:16px;box-shadow:0 -3px 12px rgba(0,0,0,.14);overflow:hidden;background:color-mix(in srgb,var(--accent,#c9307f) 7%,var(--panel,#fff))}#gcPanel .gcGp.hidden{display:none}#gcPanel .gcGpT{display:flex;gap:6px;align-items:center;padding:7px 8px 4px}#gcPanel .gcGpQ{flex:1;min-width:0;padding:7px 10px;border:2px solid color-mix(in srgb,var(--accent,#c9307f) 45%,var(--panel,#fff));border-radius:999px;font-size:14px;background:var(--bg,#fff);color:var(--text,#333)}#gcPanel .gcGpX{flex:none;width:30px;height:30px;border:0;border-radius:50%;padding:0;background:color-mix(in srgb,var(--accent,#c9307f) 14%,var(--panel,#fff));color:inherit;cursor:pointer}#gcPanel .gcGpTabs{display:flex;gap:6px;padding:0 8px 5px}#gcPanel .gcGpTabs button{padding:3px 12px;border-radius:999px;border:2px solid var(--accent,#c9307f);background:transparent;color:inherit;font-weight:700;cursor:pointer}#gcPanel .gcGpTabs button.on{background:var(--accent,#c9307f);color:#fff}#gcPanel .gcGpG{flex:1;min-height:110px;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:5px;padding:0 8px 6px;align-content:start;-webkit-overflow-scrolling:touch}#gcPanel .gcGpI{display:block;height:96px;padding:0;margin:0;border:2px solid color-mix(in srgb,var(--accent,#c9307f) 30%,var(--panel,#fff));border-radius:11px;overflow:hidden;background:color-mix(in srgb,var(--accent,#c9307f) 10%,var(--panel,#fff));cursor:pointer}#gcPanel .gcGpI:hover,#gcPanel .gcGpI:focus-visible{border-color:var(--accent,#c9307f)}#gcPanel .gcGpI img{width:100%;height:100%;object-fit:cover;display:block}#gcPanel .gcGpG.s .gcGpI img{object-fit:contain}#gcPanel .gcGpM{grid-column:1/-1;text-align:center;font-size:13px;color:var(--muted,#777);padding:8px 4px}#gcPanel .gcGpM button{padding:4px 14px;border-radius:999px;border:1.5px solid var(--accent,#c98aa5);background:transparent;color:inherit;cursor:pointer}#gcPanel .gcGpF{font-size:10.5px;text-align:center;color:var(--muted,#888);padding:0 0 4px}';
attB.className = "gcAtt gcIc"; attB.innerHTML = IC.clip; attB.title = "Send a file";
var micB = el("button", "gcIc", foot); micB.type = "button"; micB.innerHTML = IC.mic; micB.title = "Voice message"; micB.setAttribute("aria-label", "Record a voice message");
var imgB = el("button", "gcIc", foot); imgB.type = "button"; imgB.innerHTML = IC.img; imgB.title = "Send a photo"; imgB.setAttribute("aria-label", "Send a photo");
var imgIn = el("input", "", foot); imgIn.type = "file"; imgIn.accept = "image/*"; imgIn.multiple = true; imgIn.style.display = "none";
foot.insertBefore(imgB, ta); foot.insertBefore(micB, ta);
IC.stk = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M6 3h12a3 3 0 0 1 3 3v6.6c0 .5-.2 1-.6 1.4l-6.4 6.4c-.4.4-.9.6-1.4.6H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zm2.6 5.2a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zm6.8 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zM7.7 13.2a4.5 4.5 0 0 0 8.6 0z"/></svg>';
IC.gif = '<span class="gcGt"><b>GIF</b></span>';
var stkB = el("button", "gcIc", foot); stkB.type = "button"; stkB.innerHTML = IC.stk; stkB.title = "Stickers"; stkB.setAttribute("aria-label", "Send a sticker");
var gifB = el("button", "gcIc", foot); gifB.type = "button"; gifB.innerHTML = IC.gif; gifB.title = "GIFs"; gifB.setAttribute("aria-label", "Send a GIF");
foot.insertBefore(stkB, ta); foot.insertBefore(gifB, ta);
var recBar = el("div", "gcRec", foot), rcDel = el("button", "gcRb del", recBar), rcMid = el("div", "gcRm", recBar), rcOk = el("button", "gcRb ok", recBar);
rcDel.type = rcOk.type = "button"; rcDel.innerHTML = IC.trash; rcDel.title = "Delete the recording"; rcDel.setAttribute("aria-label", "Delete the recording");

function toastMsg(t) { toast.textContent = t; toast.style.display = "block"; clearTimeout(toast._t); toast._t = setTimeout(function () { toast.style.display = "none"; }, 3200); }
function err(t) { errBox.textContent = t || ""; }

/* ---------- who is writing ---------- */
function profId() {   // the ID of the profile (top right); if the site does not hand it over, read it from the profile pill on the page
  var i = ""; try { i = getId() || ""; } catch (e) {} if (i) return String(i);
  var n = document.querySelectorAll("small,span,div,b");
  for (var k = 0; k < n.length; k++) { var e = n[k]; if (e.children.length) continue; var m = /^ID\s*(\d{8})\b/.exec(e.textContent.trim()); if (m) return m[1]; }
  return "";
}
LS("gcAs", null); LS("gcId", null);   // old versions kept a separate ID inside the chat: that is what made the chat and the profile disagree
function myId() { return profId(); }   // who you are = the profile (top right). Nothing else.
function guestName() { return "Guest " + dev.slice(0, 4).toUpperCase(); }
function paintWho() { who.style.display = "none"; who.innerHTML = ""; }   // (the small ID box inside the chat is gone: the profile is the one place)
function askProfile() { try { if (K.openProfile) { K.openProfile("group-chat"); return true; } } catch (e) {} return false; }   // opens the profile box (top right); the login is reported as coming from the chat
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
/* ---------- clickable links: tap = kawaii confirm popup (site icon + name, theme choice, live preview inside the popup) ---------- */
var URLRE = /((?:https?:\/\/|www\.)[^\s<>"'`]+)/gi;
function cleanUrl(raw) {   // -> {u: url, tail: trailing punctuation that is not part of the link}
  var u = raw, tail = "", m;
  while ((m = /[.,!?;:'"\u2019\u201D\u3002\uFF0C]$/.exec(u))) { tail = m[0] + tail; u = u.slice(0, -1); }
  while (/\)$/.test(u) && (u.match(/\)/g) || []).length > (u.match(/\(/g) || []).length) { tail = ")" + tail; u = u.slice(0, -1); }
  return { u: u, tail: tail };
}
function linkify(s, parent) {
  var last = 0, m; URLRE.lastIndex = 0;
  while ((m = URLRE.exec(s))) {
    var c = cleanUrl(m[0]), full = /^www\./i.test(c.u) ? "https://" + c.u : c.u, ok = false;
    try { var pu = new URL(full); ok = (pu.protocol === "http:" || pu.protocol === "https:") && pu.hostname.indexOf(".") > 0; } catch (e) {}
    if (!ok) continue;
    if (m.index > last) parent.appendChild(document.createTextNode(s.slice(last, m.index)));
    var a = el("a", "gcLk", parent, c.u); a.href = full; a.setAttribute("data-u", full); a.rel = "noopener noreferrer"; a.target = "_blank";
    if (c.tail) parent.appendChild(document.createTextNode(c.tail));
    last = m.index + m[0].length;
  }
  if (last < s.length) parent.appendChild(document.createTextNode(s.slice(last)));
}
function inline(s, parent) {
  s.split(/(`[^`\n]+`)/).forEach(function (p) { if (!p) return; if (p.length > 2 && p.charAt(0) === "`" && p.charAt(p.length - 1) === "`") el("span", "gcIc", parent, p.slice(1, -1)); else linkify(p, parent); });
}
function lkEmbed(u) {   // pages that refuse to sit in a frame often have a special "embed" address
  try {
    var x = new URL(u), h = x.hostname.replace(/^www\./, ""), p = x.pathname, m;
    if (h === "docs.google.com" && (m = /^\/(document|spreadsheets|forms)\/d\/([\w-]+)/.exec(p))) return "https://docs.google.com/" + m[1] + "/d/" + m[2] + (m[1] === "forms" ? "/viewform?embedded=true" : "/preview");
    if (h === "docs.google.com" && (m = /^\/presentation\/d\/([\w-]+)/.exec(p))) return "https://docs.google.com/presentation/d/" + m[1] + "/embed";
    if (h === "drive.google.com" && (m = /^\/file\/d\/([\w-]+)/.exec(p))) return "https://drive.google.com/file/d/" + m[1] + "/preview";
    if (h === "youtube.com" || h === "m.youtube.com") { if ((m = x.searchParams.get("v"))) return "https://www.youtube.com/embed/" + m; if ((m = /^\/shorts\/([\w-]+)/.exec(p))) return "https://www.youtube.com/embed/" + m[1]; }
    if (h === "youtu.be" && (m = /^\/([\w-]+)/.exec(p))) return "https://www.youtube.com/embed/" + m[1];
  } catch (e) {}
  return u;
}
function lkSvg(c1, c2, kind) {   // small drawn Google Workspace style icons (the favicon service only returns the plain Google "G" for docs.google.com)
  var body = kind === "sheet" ? '<path d="M8 13h16M8 18h16M8 23h16M15 13v14" stroke="#fff" stroke-width="1.6" fill="none"/>' : kind === "slide" ? '<rect x="8" y="14" width="16" height="11" rx="1.5" fill="none" stroke="#fff" stroke-width="1.8"/>' : kind === "form" ? '<circle cx="10" cy="14" r="1.4" fill="#fff"/><circle cx="10" cy="19" r="1.4" fill="#fff"/><circle cx="10" cy="24" r="1.4" fill="#fff"/><path d="M14 14h10M14 19h10M14 24h10" stroke="#fff" stroke-width="1.8"/>' : '<path d="M9 14h14M9 18.5h14M9 23h9" stroke="#fff" stroke-width="1.8"/>';
  return "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M6 3a2 2 0 0 1 2-2h12l8 8v20a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" fill="' + c1 + '"/><path d="M20 1l8 8h-6a2 2 0 0 1-2-2z" fill="' + c2 + '"/>' + body + '</svg>');
}
function lkBrand(u) {   // -> {name, icon (or "" = use the site's favicon)}
  try {
    var x = new URL(u), h = x.hostname.replace(/^www\./, ""), p = x.pathname;
    if (h === "docs.google.com") {
      if (/^\/spreadsheets\//.test(p)) return { name: "Google Sheets", icon: lkSvg("#1e9e5a", "#0b6b3a", "sheet") };
      if (/^\/presentation\//.test(p)) return { name: "Google Slides", icon: lkSvg("#f4b400", "#b88300", "slide") };
      if (/^\/forms\//.test(p)) return { name: "Google Forms", icon: lkSvg("#7a54c9", "#523592", "form") };
      return { name: "Google Docs", icon: lkSvg("#4285f4", "#2a5fb8", "doc") };
    }
    if (h === "forms.gle") return { name: "Google Forms", icon: lkSvg("#7a54c9", "#523592", "form") };
    if (h === "drive.google.com") return { name: "Google Drive", icon: "" };
  } catch (e) {}
  return null;
}
function lkName(host) {
  var h = host.replace(/^www\./, ""), parts = h.split("."), n = parts.length > 2 && /^(co|com|org|net|ac|gov|edu)$/.test(parts[parts.length - 2]) ? parts[parts.length - 3] : parts[Math.max(0, parts.length - 2)] || h;
  if (/\.github\.io$/.test(h)) n = parts[0];
  var nice = { youtube: "YouTube", youtu: "YouTube", github: "GitHub", facebook: "Facebook", wikipedia: "Wikipedia" };
  return nice[n] || (n.charAt(0).toUpperCase() + n.slice(1));
}
var lkCss = document.createElement("style");
lkCss.textContent = '.gcLk{color:var(--accent,#c9307f);font-weight:600;text-decoration:underline;text-decoration-style:dotted;text-underline-offset:3px;cursor:pointer;word-break:break-all}.gcLk:hover{text-decoration-style:solid}' +
  '#gcLP{position:fixed;inset:0;z-index:9996;display:flex;align-items:center;justify-content:center;padding:8px;background:rgba(30,15,35,.5);animation:gcLpF .15s ease}' +
  '#gcLP *{box-sizing:border-box}#gcLP .lkC{width:min(900px,100%);height:min(86vh,100%);display:flex;flex-direction:column;overflow:hidden;background:var(--panel,#fff);color:var(--text,#333);border:2px solid var(--accent,#c9307f);border-radius:20px;box-shadow:0 12px 40px rgba(0,0,0,.35);font:14px system-ui,sans-serif;animation:gcLpP .22s cubic-bezier(.3,1.4,.5,1)}' +
  '#gcLP .lkTop{display:flex;align-items:center;gap:8px;padding:7px 10px;border-bottom:1px solid var(--line,#eee)}#gcLP .lkIc{flex:none;width:36px;height:36px;border-radius:12px;background:#fff;border:2px solid var(--accent,#c9307f);display:flex;align-items:center;justify-content:center;overflow:hidden;font-size:18px}#gcLP .lkIc img{width:22px;height:22px;object-fit:contain}' +
  '#gcLP .lkNm{flex:1;min-width:0}#gcLP .lkNm b{display:block;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#gcLP .lkNm small{display:block;font-size:11.5px;color:var(--muted,#777);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '#gcLP .lkZ{display:flex;align-items:center;gap:2px;flex:none}#gcLP .lkZ span{min-width:44px;text-align:center;font-size:12px;color:var(--muted,#777);cursor:pointer}' +
  '#gcLP button,#gcLP .lkOp{flex:none;min-width:32px;height:32px;padding:0 12px;border-radius:999px;border:2px solid var(--accent,#c9307f);background:color-mix(in srgb,var(--accent,#c9307f) 16%,var(--panel,#fff));color:var(--text,#333);font:700 13px system-ui,sans-serif;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:0;text-decoration:none;white-space:nowrap}' +
  '#gcLP .lkZ button{padding:0;width:32px}#gcLP .lkX{border-color:transparent;background:transparent;font-size:16px;padding:0;width:32px}' +
  '#gcLP .lkPv{flex:1;min-height:0;position:relative;overflow:hidden;background:#fff}#gcLP .lkPv iframe{position:absolute;left:0;top:0;width:100%;height:100%;border:0;background:#fff}' +
  '#gcLP .lkLd{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:var(--panel,#fff);font-weight:600;pointer-events:none;transition:opacity .3s}' +
  '#gcLP .lkBar{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 12px 8px;border-top:1px solid var(--line,#eee)}#gcLP .lkBtns{display:flex;justify-content:center;align-items:center;gap:10px;flex-wrap:wrap;width:100%}' +
  '#gcLP .lkOp.lkPri{height:34px;padding:0 14px;font-size:13px;background:var(--accent,#c9307f);color:var(--lkon,#2b1620);box-shadow:0 4px 14px color-mix(in srgb,var(--accent,#c9307f) 45%,transparent)}#gcLP .lkOp.lkPri:active{transform:scale(.97)}' +
  '#gcLP .lkCp{padding:0 12px}#gcLP.full{padding:0}#gcLP.full .lkC{width:100%;height:100%;border-radius:0;border-width:0}#gcLP .lkHint{font-size:11.5px;color:var(--muted,#777);text-align:center}' +
  '#gcLP .lkC.mini{width:min(380px,100%);height:auto;max-height:100%;overflow:auto;padding:18px 16px 14px;align-items:center;text-align:center;gap:10px}#gcLP .lkIc.lg{width:58px;height:58px;border-radius:20px}#gcLP .lkIc.lg img{width:36px;height:36px}#gcLP .lkC.mini b{font-size:18px}#gcLP .lkC.mini small{font-size:12px;color:var(--muted,#777)}#gcLP .lkAsk{font-weight:600;font-size:15px}#gcLP .lkUrl{width:100%;padding:7px 10px;border-radius:14px;background:color-mix(in srgb,var(--accent,#c9307f) 12%,var(--panel,#fff));font:12px ui-monospace,Menlo,Consolas,monospace;word-break:break-all;max-height:64px;overflow:auto;text-align:left}#gcLP .lkOp.lkWide{width:100%;height:46px;font-size:16px}#gcLP .lkRow{display:flex;gap:8px;width:100%}#gcLP .lkRow>button{flex:1;height:38px}#gcLP .lkTry{font-size:12px;color:var(--muted,#777);text-decoration:underline;cursor:pointer;padding:2px}@media(max-width:620px){#gcLP.pv{padding:0}#gcLP.pv .lkC{width:100%;height:100%;border-radius:0}#gcLP.pv .lkNm small,#gcLP.pv .lkLb{display:none}#gcLP.pv .lkOp.lkPri{padding:0 12px}}' +
  '@keyframes gcLpF{from{opacity:0}to{opacity:1}}@keyframes gcLpP{from{transform:scale(.94);opacity:0}to{transform:none;opacity:1}}';
document.head.appendChild(lkCss);
function closeLink() { var p = document.getElementById("gcLP"); if (p) p.remove(); document.removeEventListener("keydown", lkKey, true); }
function lkKey(e) { if (e.key === "Escape") { e.stopPropagation(); closeLink(); } }
function lkCopy(t, done) {
  function fb() { var a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(a); a.select(); try { document.execCommand("copy"); } catch (e) {} a.remove(); done(); }
  try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, fb); else fb(); } catch (e) { fb(); }
}
function lkFrameOk(u) {   // sites known to allow being shown inside another page; for all others we cannot know, so they get the simple Open card
  try { var h = new URL(u).hostname.replace(/^www\./, ""); return /^(docs|drive)\.google\.com$/.test(h) || /^(m\.)?youtube\.com$|^youtu\.be$/.test(h) || /\.github\.io$/.test(h) || /(^|\.)wikipedia\.org$/.test(h); } catch (e) { return false; }
}
function lkOn() {   // readable text colour on the accent colour
  try { var c = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim(), m = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(c); if (m) { var h = m[1].length === 3 ? m[1].replace(/./g, "$&$&") : m[1], r = parseInt(h.substr(0, 2), 16), g = parseInt(h.substr(2, 2), 16), b = parseInt(h.substr(4, 2), 16); return (r * .299 + g * .587 + b * .114) > 150 ? "#2b1620" : "#fff"; } } catch (e) {}
  return "#2b1620";
}
function openLink(url) {
  closeLink();
  var x; try { x = new URL(url); } catch (e) { return; }
  if (x.protocol !== "http:" && x.protocol !== "https:") return;
  var br = lkBrand(url), nameTxt = br ? br.name : lkName(x.hostname), host = x.hostname.replace(/^www\./, "");
  var ov = el("div", "", document.body); ov.id = "gcLP"; var card = el("div", "lkC", ov); card.style.setProperty("--lkon", lkOn());
  function icon(parent, cls) {
    var ic = el("div", "lkIc" + (cls ? " " + cls : ""), parent, "\uD83C\uDF10"), fav = el("img"); fav.alt = ""; fav.referrerPolicy = "no-referrer"; fav.onload = function () { ic.textContent = ""; ic.appendChild(fav); };
    fav.src = br && br.icon ? br.icon : "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(x.hostname) + "&sz=64"; return ic;
  }
  function openA(parent, cls, txt) { var o = el("a", "lkOp " + cls, parent, txt); o.href = url; o.target = "_blank"; o.rel = "noopener noreferrer"; o.onclick = function () { setTimeout(closeLink, 50); }; return o; }
  function copyBtn(parent, label, short) {
    var cp = el("button", "lkCp", parent, label); cp.type = "button"; cp.title = "Copy link";
    cp.onclick = function () { lkCopy(url, function () { cp.textContent = "\u2713 Copied!"; clearTimeout(cp._t); cp._t = setTimeout(function () { cp.textContent = label; }, 1600); }); }; return cp;
  }
  function showCard() {   // simple "open this link?" card
    ov.className = ""; card.className = "lkC mini"; card.textContent = "";
    icon(card, "lg"); el("b", "", card, nameTxt); el("small", "", card, host);
    el("div", "lkAsk", card, "Open this link? \uD83D\uDC30"); el("div", "lkUrl", card, url);
    openA(card, "lkPri lkWide", "Open in new tab \u2197");
    var row = el("div", "lkRow", card); copyBtn(row, "\uD83D\uDD17 Copy link"); var no = el("button", "", row, "Close"); no.type = "button"; no.onclick = closeLink;
  }
  function showPreview() {   // the site inside the popup
    ov.className = "pv"; card.className = "lkC"; card.textContent = "";
    var top = el("div", "lkTop", card), nm; icon(top); nm = el("div", "lkNm", top); el("b", "", nm, nameTxt); el("small", "", nm, host);
    var op = openA(top, "lkPri", "Open"); el("span", "lkLb", op, "\u00A0in new tab"); op.appendChild(document.createTextNode("\u00A0\u2197"));
    var cp = copyBtn(top, "\uD83D\uDD17"); cp.textContent = ""; cp.appendChild(document.createTextNode("\uD83D\uDD17")); el("span", "lkLb", cp, "\u00A0Copy link"); cp.onclick = function () { lkCopy(url, function () { cp.textContent = "\u2713"; el("span", "lkLb", cp, "\u00A0Copied!"); clearTimeout(cp._t); cp._t = setTimeout(function () { cp.textContent = "\uD83D\uDD17"; el("span", "lkLb", cp, "\u00A0Copy link"); }, 1600); }); };
    var fs = el("button", "", top, "\u2922"); fs.type = "button"; fs.title = "Full screen"; fs.style.padding = "0"; fs.style.width = "32px";
    fs.onclick = function () { var f = ov.classList.toggle("full"); fs.textContent = f ? "\u2921" : "\u2922"; fs.title = f ? "Exit full screen" : "Full screen"; };
    var xb = el("button", "lkX", top, "\u2715"); xb.type = "button"; xb.title = "Close"; xb.onclick = closeLink;
    var pane = el("div", "lkPv", card), ld = el("div", "lkLd", pane, "Loading\u2026");
    var fr = el("iframe", "", pane); fr.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"); fr.referrerPolicy = "no-referrer"; fr.title = nameTxt;
    fr.onload = function () { ld.style.opacity = "0"; setTimeout(function () { ld.remove(); }, 320); };
    fr.src = lkEmbed(url);
  }
  ov.addEventListener("pointerdown", function (e) { if (e.target === ov) closeLink(); });
  document.addEventListener("keydown", lkKey, true);
  if (lkFrameOk(url)) showPreview(); else showCard();
}
document.addEventListener("click", function (e) {
  var a = e.target && e.target.closest && e.target.closest("a.gcLk"); if (!a || e.button) return;
  e.preventDefault(); e.stopPropagation(); openLink(a.getAttribute("data-u") || a.href);
}, true);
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
function zoomable(parent, im) {   // wheel = zoom at the pointer, drag = move, double-click = 2.5x / back, two fingers = pinch, + - 0 keys, buttons
  var zw = el("div", "gcZW", parent); zw.appendChild(im); im.draggable = false;
  var s = 1, x = 0, y = 0, MAX = 8, pts = {}, pd = 0, drag = null;
  var bar = el("div", "gcZB", parent), bm = el("button", "", bar, "−"), lab = el("span", "", bar, "100%"), bp = el("button", "", bar, "+"), br = el("button", "", bar, "Reset");
  bm.type = bp.type = br.type = "button";
  function clamp() {
    var W = zw.clientWidth, H = zw.clientHeight, w = im.offsetWidth * s, h = im.offsetHeight * s;
    x = w <= W ? (W - w) / 2 : Math.min(0, Math.max(W - w, x)); y = h <= H ? (H - h) / 2 : Math.min(0, Math.max(H - h, y));
  }
  function paint() { clamp(); im.style.transform = "translate(" + x + "px," + y + "px) scale(" + s + ")"; lab.textContent = Math.round(s * 100) + "%"; zw.style.cursor = s > 1 ? (drag ? "grabbing" : "grab") : "zoom-in"; }
  function zoomAt(ns, px, py) { ns = Math.max(1, Math.min(MAX, ns)); var k = ns / s; x = px - (px - x) * k; y = py - (py - y) * k; s = ns; if (s === 1) { x = 0; y = 0; } paint(); }
  function mid() { var r = zw.getBoundingClientRect(); return [r.width / 2, r.height / 2]; }
  im.style.transformOrigin = "0 0"; im.style.maxWidth = "100%"; im.style.maxHeight = "70vh"; im.style.touchAction = "none"; im.style.userSelect = "none";
  var start = function () { clamp(); paint(); }; if (im.complete) setTimeout(start, 0); im.addEventListener("load", start);
  zw.addEventListener("wheel", function (e) { e.preventDefault(); var r = zw.getBoundingClientRect(); zoomAt(s * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0018)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  zw.addEventListener("dblclick", function (e) { var r = zw.getBoundingClientRect(); zoomAt(s > 1.05 ? 1 : 2.5, e.clientX - r.left, e.clientY - r.top); });
  zw.addEventListener("pointerdown", function (e) { pts[e.pointerId] = [e.clientX, e.clientY]; try { zw.setPointerCapture(e.pointerId); } catch (z) {} var k = Object.keys(pts); if (k.length === 2) { pd = Math.hypot(pts[k[0]][0] - pts[k[1]][0], pts[k[0]][1] - pts[k[1]][1]); drag = null; } else drag = { px: e.clientX, py: e.clientY, x: x, y: y }; paint(); });
  zw.addEventListener("pointermove", function (e) {
    if (!pts[e.pointerId]) return; pts[e.pointerId] = [e.clientX, e.clientY]; var k = Object.keys(pts);
    if (k.length === 2) { var d = Math.hypot(pts[k[0]][0] - pts[k[1]][0], pts[k[0]][1] - pts[k[1]][1]), r = zw.getBoundingClientRect(); if (pd) zoomAt(s * d / pd, (pts[k[0]][0] + pts[k[1]][0]) / 2 - r.left, (pts[k[0]][1] + pts[k[1]][1]) / 2 - r.top); pd = d; }
    else if (drag && s > 1) { x = drag.x + e.clientX - drag.px; y = drag.y + e.clientY - drag.py; paint(); }
  });
  function up(e) { delete pts[e.pointerId]; pd = 0; drag = null; var k = Object.keys(pts); if (k.length === 1) drag = { px: pts[k[0]][0], py: pts[k[0]][1], x: x, y: y }; paint(); }
  zw.addEventListener("pointerup", up); zw.addEventListener("pointercancel", up);
  bp.onclick = function () { var m = mid(); zoomAt(s * 1.5, m[0], m[1]); }; bm.onclick = function () { var m = mid(); zoomAt(s / 1.5, m[0], m[1]); }; br.onclick = function () { zoomAt(1, 0, 0); };
  var kd = function (e) { if (!document.getElementById("gcLB")) { document.removeEventListener("keydown", kd); return; } if (e.key === "+" || e.key === "=") bp.onclick(); else if (e.key === "-") bm.onclick(); else if (e.key === "0") br.onclick(); };
  document.addEventListener("keydown", kd);
}
function lightbox(it) {
  var del0 = canDel(it) ? function (done, fail) { askDelete(it, done, fail); } : null;   // the viewer shows a Delete button only for messages you may delete
  if (it.f.pub && /\.(docx?|pptx?|xlsx?)$/i.test(it.f.fn || "") && window.__nvEmb && window.__nvEmb(it.f.fid, it.f.fn, del0)) return;   // Word / PowerPoint / Excel: Drive preview inside the viewer
  if (/pdf$/.test(it.f.mime || "") && window.__nvPdf) {   // PDFs open in the site's PDF viewer too
    window.__nvPdf(viaScript(it.f).then(function (u) { return fetch(u).then(function (r) { return r.arrayBuffer(); }); }), it.f.fn, del0); return;
  }
  if (isImage(it.f) && window.__nvImage) {   // pictures open in the site's own full-screen viewer (zoom, full screen, close)
    var f0 = it.f, dl0 = f0.pub ? "https://drive.google.com/uc?export=download&id=" + f0.fid : "";
    var src0 = f0.pub ? new Promise(function (ok, no) { var t = new Image(); t.onload = function () { ok(thumbUrl(f0, 1600)); }; t.onerror = function () { viaScript(f0).then(ok, no); }; t.src = thumbUrl(f0, 1600); }) : viaScript(f0);
    window.__nvImage(src0, f0.fn, dl0, del0); return;
  }
  var old = document.getElementById("gcLB"); if (old) old.remove();
  var f = it.f, o = el("div", "", document.body); o.id = "gcLB"; var c = el("div", "gcLC", o);
  if (isImage(f)) zoomable(c, imgEl(f, 1600)); else el("div", "big", c, fIcon(f));
  el("b", "", c, f.fn); el("small", "", c, (it.name || "") + " · " + when(it.t) + " · " + sizeTxt(f.size));
  var row = el("div", "row", c), d = el("button", "", row, "⬇ Download"); d.onclick = function () { saveFile(f); };
  if (f.pub && !isImage(f)) { var op = el("button", "", row, "Open"); op.onclick = function () { window.open("https://drive.google.com/file/d/" + f.fid + "/view", "_blank", "noopener"); }; }
  if (canDel(it)) { var x = el("button", "del", row, "🗑 Delete"); x.onclick = function () { x.disabled = true; askDelete(it, function () { o.remove(); }, function () { x.disabled = false; }); }; }
  var cl = el("button", "", row, "Close"); cl.onclick = function () { o.remove(); };
  o.onclick = function (e) { if (e.target === o) o.remove(); };
}
function fileEl(m) {
  var f = m.f;
  if (f.pending) { var p = el("div", "gcFile"); el("span", "ic", p, fIcon(f)); var q = el("span", "", p); el("span", "fn", q, f.fn); el("span", "sz", q, "Uploading…"); return p; }
  if (isVoice(f)) return voiceEl(m);
  if (isImage(f)) { var im = imgEl(f, 480, "gcImg"); im.style.cursor = "pointer"; im.onclick = function (e) { e.stopPropagation(); lightbox(m); }; return im; }
  var c = el("div", "gcFile"); c.style.cursor = "pointer"; el("span", "ic", c, fIcon(f)); var w = el("span", "", c); el("span", "fn", w, f.fn); el("span", "sz", w, sizeTxt(f.size) + " · tap to open");
  c.onclick = function (e) { e.stopPropagation(); lightbox(m); }; return c;
}
var ANI = Array.from("🐱🐶🐻🐼🦊🐰🐨🐯🐸🐵🦁🐷🐮🐹🦄🐙🐧🦉🐢🐳🦋🐞🐥🐺");
function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
var avQ = Promise.resolve(), avWait = {};
function avPhoto(key, mid, cb) {   // the real profile picture of registered senders (one request per person, then remembered on this device)
  var c = LS("gcAv:" + key); if (c) { cb(c); return; }
  try { if (sessionStorage.getItem("gcAvNo:" + key)) return; } catch (e) {}
  if (avWait[key]) { avWait[key].push(cb); return; } avWait[key] = [cb];
  avQ = avQ.then(function () { return api({ gcav: mid }).then(function (r) {
    var u = r && r.ok && r.data, w = avWait[key] || []; delete avWait[key];
    if (u) { if (u.length < 120000) LS("gcAv:" + key, u); w.forEach(function (f) { f(u); }); } else { try { sessionStorage.setItem("gcAvNo:" + key, "1"); } catch (e) {} }
  }).catch(function () { delete avWait[key]; }); });
}
function idPhoto(pid, cb) {   // a friend's picture by ID (same remembered pictures as the profile and the AI chat)
  var k = "p" + pid; try { if (sessionStorage.getItem("gcNoPh:" + pid)) return; } catch (e) {}
  if (avWait[k]) { avWait[k].push(cb); return; } avWait[k] = [cb];
  avQ = avQ.then(function () { return api({ photo: pid }).then(function (r) {
    var w = avWait[k] || []; delete avWait[k];
    if (r && r.name && dmc[pid] && dmc[pid].name === pid) dmc[pid].name = String(r.name).slice(0, 80);
    if (r && r.ok && r.data) { if (r.data.length < 120000) LS("askPh:" + pid, r.data); w.forEach(function (f) { f(r.data); }); } else { try { sessionStorage.setItem("gcNoPh:" + pid, "1"); } catch (e) {} }
  }).catch(function () { delete avWait[k]; }); });
}
function avEl(parent, name, k, mid, reg, size, pid) {   // a pre-made cute animal (different for every person), replaced by the profile picture when there is one
  var a = el("div", "gcA", parent), key = k || name || "?", h = hash(key);
  if (size) { a.style.width = a.style.height = size + "px"; a.style.fontSize = Math.round(size * .56) + "px"; }
  a.style.background = "linear-gradient(135deg,hsl(" + (h % 360) + ",75%,80%),hsl(" + ((h + 50) % 360) + ",70%,68%))"; a.textContent = ANI[h % ANI.length];
  function put(u) { var im = new Image(); im.alt = ""; im.onload = function () { a.textContent = ""; a.appendChild(im); }; im.src = u; }
  var own = pid && LS("askPh:" + pid); if (own) put(own); else if (pid) idPhoto(pid, put); else if (reg && mid) avPhoto(key, mid, put);
  return a;
}
function hue(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }
function when(t) { var d = new Date(t), n = new Date(), tt = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); return d.toDateString() === n.toDateString() ? tt : d.toLocaleDateString([], { day: "numeric", month: "short" }) + " " + tt; }
function adminPin() { try { return sessionStorage.getItem("pin") || ""; } catch (e) { return ""; } }
function canDel(m) { return cur === "g" ? (isMine(m) || !!adminPin()) : (!!m.out || !!adminPin()); }
function delMsg(mid, okFn, badFn) {
  var id = myId(), dm = cur !== "g", peer = cur;
  var body = dm ? { action: "dm_del", id: id, tok: id ? (tokOf(id) || "") : "", mid: mid, pin: adminPin() } : { action: "gchat_del", mid: mid, dev: dev, id: id, tok: id ? (tokOf(id) || "") : "", pin: adminPin() };
  post(body).then(function (x) {
    if (x && x.ok) {
      if (dm) { var c = dmc[peer]; if (c) { c.msgs = c.msgs.filter(function (m) { return m.mid !== mid; }); delete c.have[mid]; } var e = list.querySelector('[data-mid="' + mid + '"]'); if (e) e.remove(); if (view === "list") renderInbox(); }
      else remove(mid);
      mediaItems = mediaItems.filter(function (i) { return i.mid !== mid; }); if (showMedia) renderMedia(); if (okFn) okFn();
    } else { err(x && x.error === "auth" ? "You can only delete your own messages." : "Could not delete it."); if (badFn) badFn(); }
  }).catch(function () { err("No internet?"); if (badFn) badFn(); });
}
/* ---------- kawaii confirm popup (instead of the browser's own box) ---------- */
function kawaiiConfirm(title, msg, yes, cb, face) {
  var old = document.getElementById("kwOv"); if (old) old.remove();
  var o = document.createElement("div"); o.id = "kwOv"; o.className = "kwOv";
  var b = el("div", "kwBox", o); el("div", "kwFace", b, face || "\uD83E\uDDF8"); el("div", "kwT", b, title); el("div", "kwM", b, msg);
  var row = el("div", "kwRow", b), no = el("button", "kwNo", row, "Keep it \uD83D\uDC96"), ok = el("button", "kwYes", row, yes || "Delete");
  no.type = ok.type = "button";
  function close() { o.remove(); document.removeEventListener("keydown", kd, true); }
  function kd(e) { if (e.key === "Escape") { e.stopPropagation(); close(); } }
  no.onclick = close; ok.onclick = function () { close(); cb(); }; o.onclick = function (e) { if (e.target === o) close(); };
  document.addEventListener("keydown", kd, true); document.body.appendChild(o); no.focus();
}
window.kawaiiConfirm = kawaiiConfirm;
function askDelete(m, done, fail) {
  kawaiiConfirm(m.f ? "Delete this file?" : "Delete this message?", "It will disappear for everyone in the chat.", "Delete \uD83D\uDDD1", function () { delMsg(m.mid, done, fail); }, "\uD83E\uDD7A");
  return true;
}
/* ---------- gestures: HOLD a message = reactions + Reply / Forward / Copy / Download / Delete. DOUBLE TAP (double click on a computer) = ❤️ ---------- */
var ICO = {
  reply: '<path d="M9 8 4 12l5 4M4 12h11a5 5 0 0 1 5 5v1"/>',                 // curved arrow going back
  fwd: '<path d="M22 2 11 13"/><path d="M22 2l-7 20-4-9-9-4z"/>',               // paper plane: clearly not the same as Reply
  dl: '<path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14"/>',
  cp: '<rect x="9" y="9" width="11" height="11" rx="3"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
  del: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'
};
var cssG = document.createElement("style");
cssG.textContent = '#gcPanel .gcT{touch-action:pan-y pinch-zoom}' +
  '#gcPanel .gcT.lp{animation:gcLp .22s ease-out}@keyframes gcLp{50%{transform:scale(.94)}}' +
  '.gcHeart{position:fixed;z-index:10050;pointer-events:none;font-size:48px;line-height:1;transform:translate(-50%,-50%);animation:gcHeart .8s ease-out forwards}' +
  '@keyframes gcHeart{0%{transform:translate(-50%,-50%) scale(.2);opacity:0}25%{transform:translate(-50%,-60%) scale(1.25);opacity:1}60%{transform:translate(-50%,-80%) scale(1);opacity:1}100%{transform:translate(-50%,-140%) scale(1);opacity:0}}' +
  '#gcPanel .gcSb.cp.ok{background:var(--accent,#ff5c9d)!important;color:#fff!important;transform:scale(1.12)}' +
  '.gcPa button{display:inline-flex;align-items:center;gap:6px}.gcPa svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
  /* phones and tablets: the 4 round buttons beside every message are gone (they ate a third of the width), a hold opens them instead */
  '@media (pointer:coarse){#gcPanel .gcBox{max-width:88%}#gcPanel .gcBox.wide{max-width:96%}' +
  '#gcPanel .gcT{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}#gcPanel .gcCode,#gcPanel .gcCode *{-webkit-user-select:text;user-select:text;-webkit-touch-callout:default}' +
  '.gcPe button{width:42px;height:42px;font-size:24px}.gcPa button{padding:10px 15px;font-size:14px}#gcPanel .gcRc{min-height:26px}}';
document.head.appendChild(cssG);
var cssS = document.createElement("style");
cssS.textContent =
  /* message buttons: also on phones. In a narrow chat window Copy + Forward fold into the ⋯ button, in a very narrow one Reply too (the popup of ⋯ lists what was folded) */
  "#gcPanel .gcL{container-type:inline-size;container-name:gcl}#gcPanel .gcR{position:relative}#gcPanel .gcSd .gcSb.mo{display:none}" +
  /* only a real emergency: the numbers are the widths where the full row of buttons would no longer fit (mouse: 205 / 165, touch: 232 / 195) */
  "@media not (pointer:coarse){@container gcl (max-width:205px){#gcPanel .gcSd .gcSb.cp,#gcPanel .gcSd .gcSb.fw{display:none}#gcPanel .gcSd .gcSb.mo{display:flex}}@container gcl (max-width:165px){#gcPanel .gcSd .gcSb.rp{display:none}}}" +
  "@media (pointer:coarse){@container gcl (max-width:232px){#gcPanel .gcSd .gcSb.cp,#gcPanel .gcSd .gcSb.fw{display:none}#gcPanel .gcSd .gcSb.mo{display:flex}}@container gcl (max-width:195px){#gcPanel .gcSd .gcSb.rp{display:none}}}" +
  "@media (pointer:coarse){#gcPanel .gcR .gcBox .gcSd{gap:7px}#gcPanel .gcR .gcSb{width:30px;height:30px}#gcPanel .gcR .gcSb svg{width:16px;height:16px}#gcPanel .gcR .gcSb.rx{width:34px;height:34px}#gcPanel .gcR .gcSb.rx svg{width:19px;height:19px}}" +
  ".gcPop.gcMo{padding:6px}.gcMo .gcPa{flex-direction:column;align-items:stretch;gap:3px;margin:0;padding:0;border:0}.gcMo .gcPa button{justify-content:flex-start;border:0;background:transparent;padding:11px 14px}.gcMo .gcPa button:active{background:color-mix(in srgb,var(--accent,#ff6fa8) 20%,var(--panel,#fff))}" +
  /* the "More" button of the reaction popup: theme colours (it had a fixed light pink background, so light text on it looked blank in a dark theme) + an icon that always draws */
  ".gcPe button.gcMore{display:inline-flex;align-items:center;gap:4px;background:color-mix(in srgb,var(--accent,#ff6fa8) 24%,var(--panel,#fff));color:var(--text,#333)}.gcPe button.gcMore:hover,.gcPe button.gcMore:active{background:color-mix(in srgb,var(--accent,#ff6fa8) 38%,var(--panel,#fff))}.gcPe button.gcMore svg{width:15px;height:15px;flex:none;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round}" +
  ".gcWho .gwt button{background:var(--panel,#fff);color:var(--text,#333);border-color:color-mix(in srgb,var(--accent,#ff6fa8) 40%,var(--panel,#fff))}.gcWho .gwt button.on{background:color-mix(in srgb,var(--accent,#ff6fa8) 28%,var(--panel,#fff));border-color:var(--accent,#ff6fa8)}.gcWho .gwr.me:active{background:color-mix(in srgb,var(--accent,#ff6fa8) 20%,var(--panel,#fff))}" +
  /* the reply bar slides up when a reply starts */
  "@keyframes gcRpIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}#gcPanel .gcRp:not(.hidden){animation:gcRpIn .22s cubic-bezier(.2,.9,.3,1)}" +
  /* swipe to reply: the reply icon sits behind the bubble and is revealed as the bubble slides away */
  "#gcPanel .gcR.sw .gcBox{position:relative;z-index:1}#gcPanel .gcSwI{position:absolute;top:0;left:53px;width:30px;height:30px;margin:-15px 0 0;border-radius:50%;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--accent,#c9307f) 22%,var(--panel,#fff));color:var(--accent,#c9307f);opacity:0;transform:scale(.45);pointer-events:none;z-index:0}#gcPanel .gcR.me .gcSwI{left:auto;right:53px}" +
  "#gcPanel .gcSwI svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}#gcPanel .gcSwI.on{background:var(--accent,#c9307f);color:#fff;animation:gcSwPop .3s ease-out}" +
  "@keyframes gcSwPop{0%{transform:scale(.8)}55%{transform:scale(1.3)}100%{transform:scale(1)}}";
document.head.appendChild(cssS);
function copyMsg(text, b, after) {   // kawaii copy: the button turns into a little ♡ for a moment, plus a happy toast
  copyText(text, { textContent: "" });
  var keep = b.innerHTML, side = b.classList.contains("gcSb");
  if (side) { b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'; var tip = document.createElement("span"); tip.className = "gcTip"; tip.textContent = "Copied \u2713"; b.appendChild(tip); }   // the confirmation pops up right at the button, where you are looking
  else { b.innerHTML = "\u2661"; toastMsg("Copied \u2661 (\u02F6\u1D54 \u1D55 \u1D54\u02F6)"); }
  b.classList.add("ok");
  setTimeout(function () { b.innerHTML = keep; b.classList.remove("ok"); if (after) after(); }, 900);
}
function popActions(m, p, btn, only) {   // the row under the emojis (only when the popup was opened by holding a message)
  var pa = el("div", "gcPa", p), bd = m.text ? parseHdr(m.text).body : "", ok = function (k) { return !only || !!only[k]; };
  function act(cls, svg, label, fn) { var b = el("button", cls, pa); b.type = "button"; b.innerHTML = (svg ? '<svg viewBox="0 0 24 24">' + svg + '</svg>' : "") + label; b.onclick = function (ev) { ev.stopPropagation(); fn(b); }; return b; }
  if (ok("rp")) act("", ICO.reply, "Reply", function () { closePop(); setReply(m); });
  if (ok("fw")) act("", ICO.fwd, "Forward", function () { closePop(); openFwd(m); });
  if (ok("cp") && bd && !m.f && !noteRef(bd) && !gifRef(bd)) act("cp", ICO.cp, "Copy text", function (b) { copyMsg(bd, b, closePop); });
  if (ok("dl") && m.f) act("", ICO.dl, "Save", function () { closePop(); saveFile(m.f); });
  if (ok("del") && canDel(m)) act("x", ICO.del, "Delete", function () { closePop(); askDelete(m); });
}
function openMore(m, btn, sd) {   // the ⋯ button: lists the actions that were folded away because the chat window is narrow
  var old = document.getElementById("gcPop"); if (old) { var same = old.__b === btn; closePop(); if (same) return; }
  var only = {}, n = 0;
  ["rp", "fw", "cp"].forEach(function (k) { var b = sd.querySelector(".gcSb." + k); if (b && getComputedStyle(b).display === "none") { only[k] = 1; n++; } });
  if (!n) only = { rp: 1, fw: 1, cp: 1 };   // the window grew meanwhile: just list the three
  var p = document.createElement("div"); p.id = "gcPop"; p.className = "gcPop gcMo"; p.__b = btn;
  popActions(m, p, btn, only);
  document.body.appendChild(p); placePop(p, btn);
  document.addEventListener("pointerdown", popAway, true);
}
function msgOfRow(row) { var mid = row && row.dataset && row.dataset.mid; if (!mid) return null; var a = curMsgs(); for (var i = a.length - 1; i >= 0; i--) if (a[i].mid === mid) return a[i]; return null; }
function heartPop(x, y) { var h = document.createElement("div"); h.className = "gcHeart"; h.textContent = "\u2764\uFE0F"; h.style.left = x + "px"; h.style.top = y + "px"; document.body.appendChild(h); setTimeout(function () { h.remove(); }, 850); }
var loveT = 0, loveMid = "";
function love(mid, x, y) {   // double tap: add a ❤️ (it never takes one away, a second double tap just shows the heart again)
  var now = Date.now(); if (loveMid === mid && now - loveT < 600) return; loveMid = mid; loveT = now;
  heartPop(x, y);
  var o = rx[mid] || {}; if ((o["\u2764\uFE0F"] || []).indexOf(ownK()) < 0) react(mid, "\u2764\uFE0F");
}
(function () {
  var NOGO = "a,button,input,textarea,audio,video,.gcCode,.gcQ,.gcRc,.gcSd,.gcVw,.gcRl";   // things with their own tap action
  var lpT = 0, sx = 0, sy = 0, fired = false, eat = false, lastTap = { mid: "", t: 0, x: 0, y: 0 };
  function bubbleOf(e) { var t = e.target; if (!t || !t.closest || t.closest(NOGO)) return null; var b = t.closest(".gcT"); return b && b.querySelector(".gcRx") && b.closest(".gcR[data-mid]") ? b : null; }   // .gcRx is only there when the message is really sent
  function stop() { clearTimeout(lpT); lpT = 0; }
  list.addEventListener("pointerdown", function (e) {
    stop(); fired = false; if (e.pointerType === "mouse" && e.button !== 0) return;
    var b = bubbleOf(e); if (!b) return; sx = e.clientX; sy = e.clientY;
    lpT = setTimeout(function () {
      lpT = 0; var m = msgOfRow(b.closest(".gcR")); if (!m) return;
      fired = true; eat = true; setTimeout(function () { eat = false; }, 600);
      try { if (navigator.vibrate) navigator.vibrate(12); } catch (x) {}
      b.classList.add("lp"); setTimeout(function () { b.classList.remove("lp"); }, 240);
      openPop(m, b, true);
    }, e.pointerType === "mouse" ? 500 : 400);
  });
  list.addEventListener("pointermove", function (e) { if (lpT && Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 10) stop(); });
  list.addEventListener("scroll", stop, { passive: true });
  list.addEventListener("pointercancel", stop);
  list.addEventListener("pointerup", function (e) {
    stop(); if (fired || e.pointerType === "mouse") return;   // a mouse uses the real double click below
    var b = bubbleOf(e); if (!b) return; var mid = b.closest(".gcR").dataset.mid, now = Date.now();
    if (lastTap.mid === mid && now - lastTap.t < 320 && Math.abs(e.clientX - lastTap.x) + Math.abs(e.clientY - lastTap.y) < 40) { lastTap.t = 0; love(mid, e.clientX, e.clientY); }
    else lastTap = { mid: mid, t: now, x: e.clientX, y: e.clientY };
  });
  list.addEventListener("mousedown", function (e) { if (e.detail === 2 && bubbleOf(e)) e.preventDefault(); });   // a double click should not also select a word
  list.addEventListener("dblclick", function (e) { var b = bubbleOf(e); if (b) love(b.closest(".gcR").dataset.mid, e.clientX, e.clientY); });
  list.addEventListener("click", function (e) { if (eat) { e.stopPropagation(); e.preventDefault(); eat = false; } }, true);   // the finger that held must not also open the picture
  list.addEventListener("contextmenu", function (e) { if ((e.pointerType && e.pointerType !== "mouse" || fired) && bubbleOf(e)) e.preventDefault(); });   // no browser menu on a long press
})();
/* ---------- swipe a message sideways = Reply (touch only). Messages of others: drag right, your own: drag left. The bubble follows the finger, the reply icon grows out from behind it,
   a tiny vibration tells you the trigger point was reached (let go there = reply), and the bubble springs back. Vertical scrolling, code blocks and the round buttons are not touched. ---------- */
(function () {
  var NOGO = "a,button,input,textarea,audio,video,.gcCode,.gcQ,.gcRc,.gcSd,.gcVw,.gcRl";
  var SLOP = 10, TRIG = 62, MAXD = 96, s = null, eat = false;
  function bubbleOf(e) { var t = e.target; if (!t || !t.closest || t.closest(NOGO)) return null; var b = t.closest(".gcT"); return b && b.querySelector(".gcRx") && b.closest(".gcR[data-mid]") ? b : null; }
  function rub(d) { return d <= TRIG ? d : Math.min(MAXD, TRIG + (d - TRIG) * .35); }   // past the trigger point the bubble gets heavier
  function buzz(n) { try { if (navigator.vibrate) navigator.vibrate(n); } catch (x) {} }
  function begin() {
    s.on = true; var row = s.row, rr = row.getBoundingClientRect(), tt = s.t.getBoundingClientRect();
    var ic = row.querySelector(".gcSwI") || el("div", "gcSwI", row); ic.innerHTML = '<svg viewBox="0 0 24 24">' + ICO.reply + '</svg>';
    ic.style.top = Math.round(tt.top - rr.top + tt.height / 2) + "px"; ic.style.opacity = "0"; ic.style.transform = "scale(.45)"; ic.classList.remove("on");
    try { ic.getAnimations().forEach(function (a) { a.cancel(); }); s.box.getAnimations().forEach(function (a) { a.cancel(); }); } catch (x) {}
    s.ic = ic; row.classList.add("sw"); s.box.style.willChange = "transform";
    try { list.setPointerCapture(s.id); } catch (x) {}
  }
  function finish(cancel) {
    var o = s; s = null; if (!o || !o.on) return;
    var go = o.hit && !cancel, box = o.box, ic = o.ic, from = box.style.transform || "translate3d(0,0,0)", still = ic.style.opacity, scl = ic.style.transform;
    eat = true; setTimeout(function () { eat = false; }, 350);   // the finger that swiped must not also open a picture
    box.style.transform = ""; box.style.willChange = "";
    function done() { if (s && s.row === o.row) return; o.row.classList.remove("sw"); if (ic.parentNode) ic.remove(); }
    if (go) { setReply(o.m); o.row.classList.add("flash"); setTimeout(function () { o.row.classList.remove("flash"); }, 1500); }
    if (!box.animate || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) { done(); return; }
    var back = box.animate(go
      ? [{ transform: from }, { transform: "translate3d(" + (-o.dir * 5) + "px,0,0)", offset: .55 }, { transform: "translate3d(0,0,0)" }]
      : [{ transform: from }, { transform: "translate3d(0,0,0)" }], { duration: go ? 360 : 280, easing: "cubic-bezier(.2,.85,.3,1)" });
    ic.animate(go ? [{ opacity: 1, transform: "scale(1.15)" }, { opacity: 0, transform: "scale(.5)" }] : [{ opacity: still, transform: scl }, { opacity: 0, transform: "scale(.4)" }], { duration: 260, easing: "ease-in", fill: "forwards" });
    back.onfinish = done; back.oncancel = done;
  }
  list.addEventListener("pointerdown", function (e) {
    if (s) { finish(true); if (!e.isPrimary) return; }   // a second finger (pinch): drop the swipe
    if (e.pointerType !== "touch" || e.isPrimary === false) return;
    var b = bubbleOf(e); if (!b) return; var row = b.closest(".gcR"), m = msgOfRow(row), box = row.querySelector(".gcBox"); if (!m || !box) return;
    s = { id: e.pointerId, row: row, box: box, t: b, m: m, x: e.clientX, y: e.clientY, dir: row.classList.contains("me") ? -1 : 1, on: false, dead: false, hit: false, ic: null };
  });
  list.addEventListener("pointermove", function (e) {
    if (!s || s.dead || e.pointerId !== s.id) return;
    var dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.on) {
      if (document.getElementById("gcPop") || (Math.abs(dy) > SLOP && Math.abs(dy) > Math.abs(dx))) { s.dead = true; return; }   // a hold popup is open, or the finger scrolls
      if (Math.abs(dx) < SLOP || Math.abs(dx) < Math.abs(dy) * 1.2) return;   // not clear yet
      if (dx * s.dir < 0) { s.dead = true; return; }   // the other direction is not a reply
      begin();
    }
    var d = Math.max(0, dx * s.dir - SLOP), p = Math.min(1, d / TRIG), hit = d >= TRIG;
    s.box.style.transform = "translate3d(" + (rub(d) * s.dir) + "px,0,0)";
    s.ic.style.opacity = String(Math.min(1, p * 1.6)); s.ic.style.transform = "scale(" + (.45 + .55 * p) + ")";
    if (hit !== s.hit) { s.hit = hit; s.ic.classList.toggle("on", hit); if (hit) buzz(12); }
  });
  list.addEventListener("pointerup", function (e) { if (s && e.pointerId === s.id) finish(false); });
  list.addEventListener("pointercancel", function (e) { if (s && e.pointerId === s.id) finish(true); });
  list.addEventListener("scroll", function () { if (s && !s.on) s.dead = true; }, { passive: true });
  list.addEventListener("click", function (e) { if (eat) { e.stopPropagation(); e.preventDefault(); eat = false; } }, true);
})();
/* ---------- reactions ---------- */
var RX_EMOJI = ["\u2764\uFE0F", "\uD83D\uDE02", "\uD83D\uDE2E", "\uD83D\uDE22", "\uD83D\uDC4D", "\uD83D\uDD25", "\uD83E\uDD70", "\uD83C\uDF89"];   // the same list is in Code-chat.gs
var rx = {}, rvSeen = -1, rxT = 0;
var rxNm = {};   // short code -> name of the person who reacted (sent by the server with the reactions)
function fillRx(c, mid) {   // one small badge on the bottom edge of the bubble (emojis + how many)
  c.innerHTML = ""; var o = rx[mid] || {}, me = ownK(), es = Object.keys(o).filter(function (e) { return o[e] && o[e].length; }).sort(function (a, b) { return o[b].length - o[a].length; });
  if (c.parentNode) c.parentNode.classList.toggle("hasrx", es.length > 0);
  if (!es.length) return;
  var total = es.reduce(function (n, e) { return n + o[e].length; }, 0), mineOn = es.some(function (e) { return o[e].indexOf(me) >= 0; });
  var k = el("button", "gcRc" + (mineOn ? " on" : ""), c, es.slice(0, 3).join("") + (total > 1 ? " " + total : "")); k.type = "button";
  k.title = es.map(function (e) { return e + " " + o[e].length; }).join("  ");
  k.onclick = function (ev) { ev.stopPropagation(); openWho(mid, k); };   // tap the badge: who reacted (like Messenger)
}
function paintRx(mid) { var c = list.querySelector('.gcR[data-mid="' + mid + '"] .gcRx'); if (c) fillRx(c, mid); }
function refreshRx() {   // read the reactions of the messages on screen (a moment later, so many calls become one)
  clearTimeout(rxT); rxT = setTimeout(function () {
    var mids = [].map.call(list.querySelectorAll(".gcR[data-mid]"), function (x) { return x.dataset.mid; }).slice(-150); if (!mids.length) return;
    api({ gcreact: mids.join(",") }).then(function (r) {
      if (!r || !r.ok) return; if (r.rv !== undefined) rvSeen = r.rv; if (r.nm) Object.keys(r.nm).forEach(function (k) { rxNm[k] = r.nm[k]; });
      mids.forEach(function (mid) { if (r.r && r.r[mid]) rx[mid] = r.r[mid]; else delete rx[mid]; paintRx(mid); });
    }).catch(function () {});
  }, 250);
}
function react(mid, e) {
  var o = rx[mid] || (rx[mid] = {}), me = ownK(), had = (o[e] || []).indexOf(me) >= 0;
  Object.keys(o).forEach(function (k) { o[k] = (o[k] || []).filter(function (x) { return x !== me; }); if (!o[k].length) delete o[k]; });   // one reaction per person
  if (!had) (o[e] || (o[e] = [])).push(me);
  paintRx(mid);
  var id = myId();
  post({ action: "gchat_react", mid: mid, emoji: e, dev: dev, id: id, tok: id ? (tokOf(id) || "") : "" }).then(function (x) {
    if (x && x.ok) { rx[mid] = x.r || {}; if (x.rv !== undefined) rvSeen = x.rv; if (x.nm) Object.keys(x.nm).forEach(function (k) { rxNm[k] = x.nm[k]; }); paintRx(mid); }
    else { err(x && x.error === "auth" ? ERR.auth : "Could not react."); refreshRx(); }
  }).catch(function () { err("No internet?"); refreshRx(); });
}
/* ---------- the little popup of the round button: reactions + download / copy / delete ---------- */
function closePop() { var p = document.getElementById("gcPop"); if (p) p.remove(); document.removeEventListener("pointerdown", popAway, true); }
function popAway(e) { if (!(e.target.closest && (e.target.closest("#gcPop") || e.target.closest(".gcSb") || e.target.closest(".gcAtt")))) closePop(); }
function openPop(m, btn, hold) {
  var old = document.getElementById("gcPop"); if (old) { var same = old.__b === btn; closePop(); if (same) return; }
  var p = document.createElement("div"); p.id = "gcPop"; p.className = "gcPop"; p.__b = btn;
  var er = el("div", "gcPe", p), me = ownK(), cur0 = Object.keys(rx[m.mid] || {}).filter(function (e) { return (rx[m.mid][e] || []).indexOf(me) >= 0; })[0];
  RX_EMOJI.forEach(function (e) { var b = el("button", e === cur0 ? "on" : "", er, e); b.type = "button"; b.onclick = function () { closePop(); react(m.mid, e); }; });
  var mr = el("button", "gcMore", er); mr.type = "button"; mr.title = "All emoji"; mr.setAttribute("aria-label", "More emoji"); mr.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>More</span>'; mr.onclick = function (ev) { ev.stopPropagation(); openPicker(m, p, btn); };
  if (hold) popActions(m, p, btn);
  document.body.appendChild(p);
  var r = btn.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight, L = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)), T = r.bottom + 6;
  if (T + h > innerHeight - 8) T = Math.max(8, r.top - h - 6);
  if (hold) { T = r.top - h - 6; if (T < 8) T = Math.max(8, Math.min(innerHeight - h - 8, r.bottom + 6)); }   // held bubble: the popup floats above it (like Messenger)
  p.style.left = L + "px"; p.style.top = T + "px";
  document.addEventListener("pointerdown", popAway, true);
}
/* ---------- every emoji: the "More" button of the reaction popup. Type to search (English or Bangla); a typed or pasted emoji works too ---------- */
css.textContent += '.gcPop.gcBig{width:min(330px,calc(100vw - 16px));padding:8px!important}.gcPe button.gcMore{width:auto;padding:0 12px;border-radius:999px;background:#ffe3ef;font:700 13px system-ui,sans-serif;color:inherit}.gcPk input{width:100%;box-sizing:border-box;margin:0 0 6px;padding:8px 10px;border:2px solid #ffb3d1;border-radius:12px;font:16px system-ui,sans-serif;background:var(--bg,#fff);color:var(--text,#333)}.gcPk .gct{display:flex;gap:4px;margin:0 0 6px;padding:0 0 7px;border-bottom:2px solid color-mix(in srgb,var(--accent,#ff9fc4) 35%,transparent)}.gcPk .gct button{flex:1;min-width:0;height:34px;border:2px solid color-mix(in srgb,var(--accent,#ff9fc4) 40%,var(--panel,#fff));border-radius:10px;background:var(--panel,#fff);font-size:17px;padding:0;cursor:pointer}.gcPk .gct button.on{background:color-mix(in srgb,var(--accent,#ff9fc4) 38%,var(--panel,#fff));border-color:var(--accent,#ff9fc4);box-shadow:0 2px 0 var(--accent,#ff9fc4)}.gcPk .gct button:not(.on):hover{background:color-mix(in srgb,var(--accent,#ff9fc4) 14%,var(--panel,#fff))}.gcPk .gcEg{display:grid;grid-template-columns:repeat(8,1fr);gap:1px;padding:4px;box-sizing:border-box;border:2px solid color-mix(in srgb,var(--accent,#ff9fc4) 30%,var(--panel,#fff));border-radius:12px;background:color-mix(in srgb,var(--accent,#ff9fc4) 7%,var(--panel,#fff));height:min(32vh,216px);overflow-y:auto;overscroll-behavior:contain;align-content:start}.gcPk .gcEg button{height:34px;border:0;border-radius:8px;background:transparent;font-size:22px;padding:0;cursor:pointer}.gcPk .gcEg button:hover,.gcPk .gcEg button:active{background:#ffe3ef}.gcPk .gcEn{grid-column:1/-1;padding:14px 6px;text-align:center;font-size:13px;opacity:.7}';
var emoP = null;
function loadEmo() {
  if (window.__EMO) return Promise.resolve(window.__EMO);
  if (emoP) return emoP;
  emoP = new Promise(function (res, rej) {
    var sc = document.createElement("script"); sc.src = (CHAT_SRC || "chat.js").replace(/[^\/?#]*\.js/, "emoji-data.js");
    sc.onload = function () { if (window.__EMO) res(window.__EMO); else { emoP = null; rej(); } }; sc.onerror = function () { emoP = null; rej(); }; document.head.appendChild(sc);
  });
  return emoP;
}
function recentEmo() { try { var a = JSON.parse(LS("gcEmoRecent") || "[]"); return Array.isArray(a) ? a.slice(0, 24) : []; } catch (e) { return []; } }
function pushEmo(e) { try { var a = recentEmo().filter(function (x) { return x !== e; }); a.unshift(e); LS("gcEmoRecent", JSON.stringify(a.slice(0, 24))); } catch (x) {} }
function placePop(p, btn) {
  var r = btn.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight, L = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)), T = r.bottom + 6;
  if (T + h > innerHeight - 8) T = Math.max(8, r.top - h - 6);
  p.style.left = L + "px"; p.style.top = T + "px";
}
function openPicker(m, p, btn) {
  p.innerHTML = ""; p.classList.add("gcBig");
  var box = el("div", "gcPk", p), si = el("input", "", box), tabs = el("div", "gct", box), grid = el("div", "gcEg", box), data = null, tab = recentEmo().length ? 0 : 1, tb = [];
  si.type = "text"; si.placeholder = "Search emoji (heart, laugh, \u09B9\u09BE\u09B8\u09BF)"; si.autocomplete = "off"; si.setAttribute("aria-label", "Search emoji");
  var icons = ["\uD83D\uDD58", "\uD83D\uDE00", "\uD83D\uDC4B", "\uD83D\uDC3B", "\uD83C\uDF54", "\u2708\uFE0F", "\u26BD", "\uD83D\uDCA1", "\u2764\uFE0F", "\uD83C\uDFF3\uFE0F"], names = ["Recent", "Smileys", "People", "Animals", "Food", "Travel", "Activities", "Objects", "Symbols", "Flags"];
  function pick(e) { closePop(); pushEmo(e); react(m.mid, e); }
  function add(fr, e, t) { var b = el("button", "", fr, e); b.type = "button"; if (t) b.title = t; b.onclick = function () { pick(e); }; }
  function draw() {
    var raw = si.value.trim(), q = raw.toLowerCase(), fr = document.createDocumentFragment(), n = 0;
    tb.forEach(function (t, i) { t.classList.toggle("on", !q && i === tab); });
    grid.innerHTML = ""; grid.scrollTop = 0;
    var typed = false; try { typed = raw.length > 0 && raw.length <= 24 && /[\p{Extended_Pictographic}\p{Regional_Indicator}]/u.test(raw) && !/[A-Za-z0-9\s]/.test(raw); } catch (x) {}
    if (typed) { add(fr, raw, "Use this emoji"); n++; }
    if (!data) { if (!n) el("div", "gcEn", fr, "Loading emoji\u2026"); grid.appendChild(fr); return; }
    if (q) {
      var tk = q.split(/\s+/);
      var best = [], rest = [];   // the ones whose NAME has the word first, then the ones that only have it as a tag
      for (var i = 0; i < data.e.length; i++) { var w = data.e[i][2], ok = true; for (var j = 0; j < tk.length; j++) if (w.indexOf(tk[j]) < 0) { ok = false; break; } if (!ok) continue; var nm0 = w.split("|")[0], inName = true; for (var j2 = 0; j2 < tk.length; j2++) if (nm0.indexOf(tk[j2]) < 0) { inName = false; break; } (inName ? best : rest).push(data.e[i]); }
      best.concat(rest).slice(0, 160).forEach(function (en) { add(fr, en[1], en[2].split("|")[0]); n++; });
      if (!n) el("div", "gcEn", fr, "No emoji found. Try another word.");
    } else if (tab === 0) {
      var rc = recentEmo(); rc.forEach(function (e) { add(fr, e, ""); n++; }); if (!n) el("div", "gcEn", fr, "Nothing here yet: the emoji you use will appear here.");
    } else {
      for (var k = 0; k < data.e.length; k++) if (data.e[k][0] === tab - 1) add(fr, data.e[k][1], data.e[k][2].split("|")[0]);
    }
    grid.appendChild(fr);
  }
  icons.forEach(function (ic, i) { var b = el("button", "", tabs, ic); b.type = "button"; b.title = names[i]; b.setAttribute("aria-label", names[i]); b.onclick = function () { tab = i; si.value = ""; draw(); }; tb.push(b); });
  si.oninput = draw;
  si.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); var f = grid.querySelector("button"); if (f) f.click(); } else if (e.key === "Escape") closePop(); };
  draw(); placePop(p, btn); if (!(window.matchMedia && matchMedia("(pointer:coarse)").matches)) si.focus();
  loadEmo().then(function (d) { data = d; if (document.getElementById("gcPop") === p) draw(); }).catch(function () { grid.innerHTML = ""; el("div", "gcEn", grid, "Could not load the emoji list (is emoji-data.js uploaded next to chat.js?)."); });
}
/* ---------- who reacted: tap the little badge under a message ---------- */
css.textContent += '.gcWho{width:min(290px,calc(100vw - 16px));padding:8px 6px!important;border-radius:18px!important}.gcWho .gwt{display:flex;gap:6px;padding:0 4px 6px;overflow-x:auto}.gcWho .gwt button{flex:0 0 auto;margin:0;padding:4px 10px;border:2px solid #ffd1e3;border-radius:999px;background:#fff;color:inherit;font:700 13px system-ui,sans-serif;cursor:pointer}.gcWho .gwt button.on{background:#ffe3ef;border-color:#ff9fc4}.gcWho .gwb{max-height:min(46vh,300px);overflow-y:auto}.gcWho .gwr{display:flex;align-items:center;gap:9px;padding:6px 6px;border-radius:12px}.gcWho .gwr.me{cursor:pointer}.gcWho .gwr.me:active{background:#ffe3ef}.gcWho .gwn{flex:1;min-width:0;font:600 14px system-ui,sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gcWho .gwn small{display:block;font-weight:400;font-size:11px;opacity:.65}.gcWho .gwe{font-size:20px;line-height:1}';
function openWho(mid, btn) {
  var old = document.getElementById("gcPop"); if (old) { var same = old.__b === btn; closePop(); if (same) return; }
  var o = rx[mid] || {}, me = ownK(), dm = cur !== "g", names = {}, rows = [];
  curMsgs().forEach(function (m) { if (m.k && !names[m.k]) names[m.k] = m; });   // the names of people who wrote in this chat
  var emo = Object.keys(o).filter(function (e) { return o[e] && o[e].length; }).sort(function (a, b) { return o[b].length - o[a].length; });
  emo.forEach(function (e) { o[e].forEach(function (k) { rows.push({ e: e, k: k }); }); });
  if (!rows.length) return;
  rows.sort(function (a, b) { return (b.k === me) - (a.k === me); });
  var p = document.createElement("div"); p.id = "gcPop"; p.className = "gcPop gcWho"; p.__b = btn;
  var tabs = el("div", "gwt", p), body = el("div", "gwb", p), sel = "", tb = [];
  function draw() {
    tb.forEach(function (t) { t.classList.toggle("on", t.__e === sel); });
    body.innerHTML = "";
    rows.filter(function (r) { return !sel || r.e === sel; }).forEach(function (r) {
      var mineR = r.k === me, mm = names[r.k], nm, rw = el("div", "gwr" + (mineR ? " me" : ""), body);
      if (mineR) { nm = "You"; avEl(rw, "You", me, null, 0, 34, myId() || ""); }
      else if (dm) { nm = (conv(cur) && conv(cur).name) || "Friend"; avEl(rw, nm, "p" + cur, null, 0, 34, cur); }
      else if (mm) { nm = rxNm[r.k] || mm.name || "Guest"; avEl(rw, nm, mm.k, mm.mid, mm.reg, 34, ""); }
      else { nm = rxNm[r.k] || "Someone"; avEl(rw, nm === "Someone" ? "?" : nm, r.k, null, 0, 34, ""); }
      var w = el("span", "gwn", rw, nm); if (mineR) el("small", "", w, "Tap to remove");
      el("span", "gwe", rw, r.e);
      if (mineR) rw.onclick = function () { closePop(); react(mid, r.e); };
    });
  }
  function tab(label, e) { var b = el("button", "", tabs, label); b.type = "button"; b.__e = e; b.onclick = function () { sel = e; draw(); }; tb.push(b); }
  tab("All " + rows.length, ""); if (emo.length > 1) emo.forEach(function (e) { tab(e + " " + o[e].length, e); });
  draw(); document.body.appendChild(p);
  var r = btn.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight, L = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)), T = r.bottom + 6;
  if (T + h > innerHeight - 8) T = Math.max(8, r.top - h - 6);
  p.style.left = L + "px"; p.style.top = T + "px";
  document.addEventListener("pointerdown", popAway, true);
}
/* ---------- files from the website's Notes, sent as a small card (nothing is uploaded) ---------- */
function gifRef(t) {   // a GIF / sticker message is "[[gif:https://static.klipy.com/...|g]]" (g = GIF, s = sticker); only KLIPY addresses are shown, so nobody can plant other pictures in the chat
  var x = /^\[\[gif:(https:\/\/[^|\]\s]{8,600})\|([gs])\]\]$/.exec(String(t || "").trim()); if (!x) return null;
  var h = (/^https:\/\/([^\/?#:@]+)/.exec(x[1]) || [])[1] || ""; if (!/(^|\.)klipy\.com$/i.test(h)) return null;
  return { url: x[1], st: x[2] === "s" };
}
function noteRef(t) { var x = /^\[\[note:([^|\]]+)\|([^\]]*)\|([df])\]\]$/.exec(String(t || "").trim()); return x ? { id: x[1], name: x[2], folder: x[3] === "d" } : null; }
function noteCard(ref, parent) {
  var c = el("div", "gcNote", parent); el("span", "ic", c, ref.folder ? "\uD83D\uDCC1" : "\uD83D\uDCD6"); var w = el("span", "", c); el("span", "fn", w, ref.name || "Notes"); el("span", "sz", w, "from Notes \u00B7 tap to open");
  c.onclick = function (e) { e.stopPropagation(); if (window.__lib && window.__lib.goTo) window.__lib.goTo(ref.id); else toastMsg("Notes are not ready yet."); };
}
var AI_MAX_FILES = 20, AI_MAX_MB = 14, AI_RECENT = 20;   // most files per AI question, their total size (MB; Google allows about 20 MB per request), recent chat messages the AI reads
function noteTxt(s) { var nm = String(s.n || "Notes").replace(/[|\]\[\n]/g, " ").slice(0, 120); return "[[note:" + s.id + "|" + nm + "|" + (s.f ? "d" : "f") + "]]"; }
var staged = [], flushing = false, stBar = document.createElement("div"); stBar.className = "gcRp hidden"; thr.insertBefore(stBar, foot);
function paintStaged() {   // Notes files picked but NOT sent yet: write your question, then press send
  stBar.classList.toggle("hidden", !staged.length); stBar.innerHTML = ""; if (!staged.length) return;
  el("span", "", stBar, "\uD83D\uDCCE Ready to send: ");
  staged.forEach(function (s, i) {
    var w = el("span", "", stBar); w.style.cssText = "display:inline-flex;align-items:center;gap:3px;margin-right:8px;max-width:150px";
    var t = el("span", "", w, "\uD83D\uDCD6 " + String(s.n || "Notes")); t.style.cssText = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
    var x = el("button", "", w, "\u2715"); x.type = "button"; x.onclick = function () { staged.splice(i, 1); paintStaged(); };
  });
}
function sendNote(sel) {
  if (!sel || !sel.id) return;
  if (staged.some(function (s) { return s.id === sel.id; })) { toastMsg("Already added."); return; }
  if (staged.length >= AI_MAX_FILES) { toastMsg("Up to " + AI_MAX_FILES + " Notes files at once."); return; }
  staged.push({ id: sel.id, n: sel.n, f: sel.f }); paintStaged(); toastMsg("Added. Write your question (for example @gemini ...), then press send."); try { ta.focus(); } catch (e) {}
}
function openAtt() {
  var old = document.getElementById("gcPop"); if (old) { var same = old.__b === attB; closePop(); if (same) return; }
  var p = document.createElement("div"); p.id = "gcPop"; p.className = "gcPop"; p.__b = attB; var col = el("div", "gcPm", p);
  var b1 = el("button", "", col, "\uD83D\uDCF1 From this device"), b2 = el("button", "", col, "\uD83D\uDCDA From Notes (this website)"), b3 = el("button", "", col, "\uD83D\uDDC2 From this chat's files"); b1.type = b2.type = b3.type = "button";
  b3.onclick = function () { closePop(); openFilePick(); };
  b1.onclick = function () { closePop(); if (!myId()) { err(ERR.needid); askProfile(); return; } fileIn.click(); };
  b2.onclick = function () { closePop(); if (window.__lib && window.__lib.pick) window.__lib.pick(sendNote); else toastMsg("Notes are not ready yet."); };
  document.body.appendChild(p);
  var r = attB.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight; p.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + "px"; p.style.top = Math.max(8, r.top - h - 8) + "px";
  document.addEventListener("pointerdown", popAway, true);
}
/* ---------- 🗂 pick files that are ALREADY in this conversation: they become the context of your next message (e.g. "@gemini explain these") ---------- */
var css4 = document.createElement("style");
css4.textContent =
  "#gcPanel .gcFp{position:absolute;left:0;right:0;top:0;bottom:0;z-index:30;display:flex;flex-direction:column;background:var(--panel,#fff);color:var(--text,#333)}" +
  "#gcPanel .gcFp .fph{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--line,#eee)}#gcPanel .gcFp .fph b{flex:1}" +
  "#gcPanel .gcFp .fph button{border:0;background:transparent;font-size:18px;cursor:pointer;color:inherit;padding:2px 8px}" +
  "#gcPanel .gcFp .fpb{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:8px 10px}" +
  "#gcPanel .gcFp .fpf{padding:8px 10px;border-top:1px solid var(--line,#eee)}" +
  "#gcPanel .gcFp .fpf button{width:100%;padding:10px;border-radius:999px;border:0;font:700 14px system-ui,sans-serif;cursor:pointer;background:var(--accent,#e0679a);color:#fff}#gcPanel .gcFp .fpf button:disabled{opacity:.45;cursor:default}" +
  "#gcPanel .gcFp .gcTile{position:relative}#gcPanel .gcFp .gcTile.fpon .gcTh{outline:3px solid var(--accent,#e0679a)}" +
  "#gcPanel .gcFp .gcTile .ck{position:absolute;top:5px;right:5px;width:22px;height:22px;border-radius:50%;background:var(--accent,#e0679a);color:#fff;font-size:13px;display:none;align-items:center;justify-content:center;font-weight:800}#gcPanel .gcFp .gcTile.fpon .ck{display:flex}";
document.head.appendChild(css4);
var fpBox = null, fpSel = {}, fpItems = [], fpMore = false, fpBusy = false;
function fpKey(it) { return String(it.mid || (it.f && it.f.fid) || ""); }
function fpClose() { if (fpBox) { fpBox.remove(); fpBox = null; } fpSel = {}; fpItems = []; fpMore = false; fpBusy = false; }
function fpCount() { return Object.keys(fpSel).length; }
function fpPaint() {
  if (!fpBox) return; var body = fpBox.querySelector(".fpb"), btn = fpBox.querySelector(".fpf button"); body.innerHTML = "";
  if (!fpItems.length) el("div", "gcEmpty", body, fpBusy ? "Loading\u2026" : "No files in this chat yet.");
  else {
    var g = el("div", "gcG", body);
    fpItems.forEach(function (it) {
      var k = fpKey(it), tl = el("div", "gcTile" + (fpSel[k] ? " fpon" : ""), g), th = el("div", "gcTh", tl);
      if (isImage(it.f)) th.appendChild(imgEl(it.f, 300)); else th.textContent = fIcon(it.f);
      el("span", "ck", tl, "\u2713"); el("div", "gcTn", tl, it.name || "Guest"); el("div", "gcTs", tl, when(it.t)); el("div", "gcTf", tl, it.f.fn);
      tl.onclick = function () {
        if (fpSel[k]) delete fpSel[k]; else if (fpCount() >= AI_MAX_FILES) { toastMsg("Up to " + AI_MAX_FILES + " files at once."); return; } else fpSel[k] = it;
        tl.classList.toggle("fpon", !!fpSel[k]); fpPaint2();
      };
    });
    if (fpMore) { var b = el("button", "gcMore", body, "Older files"); b.type = "button"; b.style.marginTop = "10px"; b.onclick = function () { fpLoad(false); }; }
  }
  fpPaint2();
}
function fpPaint2() { if (!fpBox) return; var btn = fpBox.querySelector(".fpf button"), n = fpCount(); btn.disabled = !n; btn.textContent = n ? "Use " + n + " file" + (n > 1 ? "s" : "") + " in my message" : "Tap the files you want"; }
function fpLoad(reset) {
  if (cur !== "g") {   // a private chat: its files are the messages that have one
    var c = dmc[cur]; fpItems = (c ? c.msgs : []).filter(function (m) { return m.f; }).reverse().map(function (m) { return { t: m.t, name: m.out ? "You" : c.name, mid: m.mid, f: m.f, out: m.out }; }); fpMore = false; fpPaint(); return;
  }
  if (fpBusy) return; fpBusy = true; if (reset) { fpItems = []; fpMore = false; fpPaint(); }
  api({ gcmedia: 1, before: reset || !fpItems.length ? 0 : fpItems[fpItems.length - 1].t, limit: 60 }).then(function (r) { fpBusy = false; if (r && r.ok) { fpItems = fpItems.concat(r.items || []); fpMore = !!r.more; } fpPaint(); }).catch(function () { fpBusy = false; err("No internet?"); fpPaint(); });
}
function fpDone() {
  var picked = fpItems.filter(function (it) { return fpSel[fpKey(it)]; }).slice(0, AI_MAX_FILES);
  if (!picked.length) { fpClose(); return; }
  var its = picked.map(function (x) {
    var m = { mid: x.mid, f: x.f, t: x.t, name: x.name, out: x.out, text: "" };
    return { mid: x.mid || x.f.fid, name: (isMine(m) || x.out) ? "yourself" : (x.name || "Guest"), snip: clean1("\uD83D\uDCCE " + fLbl(x.f), 60), m: m, cur: cur };
  });
  var base = (replyTo && replyTo.cur === cur && isFileMsg(replyTo.m)) ? replyTo : null;
  if (base) {   // files already chosen stay; the new ones are added
    var have = {}; [base].concat(base.more || []).forEach(function (x) { have[x.mid] = 1; });
    its.forEach(function (x) { if (!have[x.mid] && 1 + (base.more || []).length < AI_MAX_FILES) base.more = (base.more || []).concat(x); });
  } else { replyTo = its[0]; replyTo.more = its.slice(1); }
  paintReply(); fpClose(); toastMsg("Added. Write your question (for example @gemini explain these), then press send."); try { ta.focus(); } catch (e) {}
}
function openFilePick() {
  fpClose(); fpBox = el("div", "gcFp", panel);
  var h = el("div", "fph", fpBox); el("b", "", h, "\uD83D\uDDC2 Files in this chat"); var x = el("button", "", h, "\u2715"); x.type = "button"; x.setAttribute("aria-label", "Close"); x.onclick = fpClose;
  el("div", "fpb", fpBox); var f = el("div", "fpf", fpBox), go = el("button", "", f, ""); go.type = "button"; go.onclick = fpDone;
  fpLoad(true);
}
/* ---------- replies + the AI in the chat (everything is plain text, no new columns): [[re:MID|name|snippet]] = a reply, [[ai:model|asker]] = an AI answer ---------- */
function clean1(s, n) { return String(s || "").replace(/[\[\]|\n\r]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n); }
function parseHdr(text) {
  var re = null, ai = null, fw = false, b = String(text || ""), x;
  while ((x = /^\[\[(re|ai|fw):([^\]]*)\]\]\n?/.exec(b))) { var p = x[2].split("|"); if (x[1] === "re") re = { mid: p[0], name: p[1] || "", snip: p.slice(2).join("|") }; else if (x[1] === "ai") ai = { model: p[0], asker: p[1] || "" }; else fw = true; b = b.slice(x[0].length); }
  var cards = []; if (ai) b = b.replace(FTOKC, function (m0, k, id, n, pg) { cards.push({ k: k, id: id, n: n, pg: pg }); return ""; }).replace(/^\s+/, "");   // only AI answers can carry file buttons
  return { re: re, ai: ai, fw: fw, body: b, cards: cards };
}
function snipOf(m) { if (m.f) return "\uD83D\uDCCE " + fLbl(m.f); var b = parseHdr(m.text).body, nr = noteRef(b); var gr = gifRef(b); return nr ? "\uD83D\uDCDA " + nr.name : gr ? (gr.st ? "Sticker" : "GIF") : b; }
var replyTo = null, replyBar = document.createElement("div"); replyBar.className = "gcRp hidden"; thr.insertBefore(replyBar, foot);
function paintReply() {
  try { ckShow(); } catch (e) {}
  replyBar.classList.toggle("hidden", !replyTo); replyBar.innerHTML = ""; if (!replyTo) return;
  el("span", "", replyBar, "\u21A9 Replying to "); el("b", "", replyBar, replyTo.name); el("span", "sn", replyBar, " \u00B7 " + replyTo.snip + ((replyTo.more || []).length ? "  (+" + replyTo.more.length + " more)" : ""));
  var x = el("button", "", replyBar, "\u2715"); x.type = "button"; x.onclick = function () { replyTo = null; paintReply(); };
}
function isFileMsg(m) { return !!(m && (m.f || noteRef(parseHdr(m.text).body))); }
function setReply(m) {
  var it = { mid: m.mid, name: (isMine(m) || m.out) ? "yourself" : (m.name || "Guest"), snip: clean1(snipOf(m), 60), m: m, cur: cur };
  if (replyTo && replyTo.cur === cur && replyTo.mid !== m.mid && isFileMsg(m) && isFileMsg(replyTo.m)) {   // reply to several files: each extra file is added (up to 4)
    var all = [replyTo].concat(replyTo.more || []);
    if (all.some(function (x) { return x.mid === m.mid; })) toastMsg("Already added.");
    else if (all.length >= AI_MAX_FILES) toastMsg("Up to " + AI_MAX_FILES + " files at once.");
    else { replyTo.more = (replyTo.more || []).concat(it); toastMsg("Added. " + (all.length + 1) + " files selected."); }
  } else replyTo = it;
  var nb0 = nearBottom(); paintReply(); if (nb0) { list.scrollTop = list.scrollHeight; setTimeout(function () { list.scrollTop = list.scrollHeight; }, 260); }
  try { ta.focus(); } catch (e) {}
}
function aiMentions() {
  var ms = window.__bear ? window.__bear.models() : [], out = [{ t: "@bear", model: "live", label: "Bear" }];
  ms.filter(function (x) { return x.id !== "live"; }).forEach(function (x) { out.push({ t: "@" + x.n.toLowerCase(), model: x.id, label: x.n }); }); out.push({ t: "@gemini", model: "auto", label: "Gemini" });
  return out.sort(function (a, b) { return b.t.length - a.t.length; });
}
function detectAi(text) {
  var low = text.toLowerCase(), list = aiMentions();
  for (var k = 0; k < list.length; k++) {
    var i = low.indexOf(list[k].t); if (i < 0) continue; var end = i + list[k].t.length, nx = low.charAt(end), pv = i ? low.charAt(i - 1) : " ";
    if (/\s/.test(pv) && (!nx || /[\s.,!?:;)]/.test(nx))) return { model: list[k].model, label: list[k].label, q: (text.slice(0, i) + " " + text.slice(end)).replace(/\s+/g, " ").trim() };
  }
  return null;
}
function abToB64(buf) { var u = new Uint8Array(buf), s = "", i; for (i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }
async function ctxFile(m) {   // what the replied-to message is: text, a chat file, or a file from Notes
  var body = parseHdr(m.text).body;
  if (m.f) {
    var mime = m.f.mime || "", sz = m.f.size || 0;
    if (sz > 14e6) return { note: "(the file \"" + m.f.fn + "\" is over 14 MB, too big for me)" };
    if (!/^image\/(jpeg|png|webp|gif)$|^application\/pdf$/.test(mime)) return { note: "(the file \"" + m.f.fn + "\" is a type I cannot read: " + (mime || "unknown") + ")" };
    var u = await viaScript(m.f), buf = await (await fetch(u)).arrayBuffer(); if (!buf || !buf.byteLength) throw new Error("the file downloaded as 0 bytes"); return { img: { mime: mime, data: abToB64(buf) }, note: "The attached file: \"" + m.f.fn + "\"." };
  }
  if (gifRef(body)) return { note: "(a GIF or sticker picture)" };
  var nr = noteRef(body);
  if (nr) {
    if (!nr.folder && window.__lib && window.__lib.pathOf && window.__nvBytes) { var p = window.__lib.pathOf(nr.id); if (p) { try { var o = await window.__nvBytes(p); if (o && typeof o.data !== "string" && o.data && o.data.data) o = { mime: o.mime, data: o.data.data }; return { img: o, note: "The Notes file \"" + nr.name + "\"." }; } catch (e) {} } }
    return { note: "A Notes " + (nr.folder ? "folder" : "file") + " called \"" + nr.name + "\" (I cannot open it)." };
  }
  return { text: body };
}
function ctxItems(ctx) {   // the replied-to message(s) + the messages THEY replied to (2 levels), so a reply to a reply keeps its context
  var out = [], seen = {};
  function add(m, name, depth) {
    if (!m || out.length >= AI_MAX_FILES) return; var k = m.mid || m.text; if (seen[k]) return; seen[k] = 1; out.push({ m: m, name: name });
    var hd0 = parseHdr(m.text); if (hd0.ai && depth < 2) { var ms = curMsgs(), ix = -1; for (var q = 0; q < ms.length; q++) if (ms[q].mid === m.mid) { ix = q; break; } if (ix > 0) add(ms[ix - 1], (isMine(ms[ix - 1]) || ms[ix - 1].out) ? "yourself" : (ms[ix - 1].name || "Guest"), depth + 1); }
    var h = hd0.re; if (h && depth < 2) { var o = curMsgs().filter(function (x) { return x.mid === h.mid; })[0]; if (o) add(o, (isMine(o) || o.out) ? "yourself" : (o.name || "Guest"), depth + 1); }
  }
  if (ctx) { add(ctx.m, ctx.name, 0); (ctx.more || []).forEach(function (x) { add(x.m, x.name, 0); }); }
  return out;
}
function myAsker() { var id = myId(); return clean1((typeof STUDENTS !== "undefined" && STUDENTS[id]) || (id ? "ID " + id : guestName()), 30); }
var aiBusy = 0, aiLastQ = "";
async function askAi(ai, ctx) {
  if (!window.__bear) { err("The AI is not ready yet."); return; }
  var qKey = String(ai.label) + "|" + String(ai.q || "").replace(/\s+/g, " ").trim().toLowerCase(); if (qKey === aiLastQ && Date.now() - aiBusy < 15000) { err("That question was just sent \uD83E\uDDF8"); return; } aiLastQ = qKey; aiBusy = Date.now();
  var id = myId(), asker = clean1((typeof STUDENTS !== "undefined" && STUDENTS[id]) || (id ? "ID " + id : guestName()), 30), ph = rowFor({ name: "", text: "[[ai:" + clean1(ai.label, 40) + "|" + asker + "]]\n\uD83E\uDDF8 thinking\u2026" }, true); list.appendChild(ph); list.scrollTop = list.scrollHeight;
  try {
    var parts = [window.__bear && window.__bear.sys ? window.__bear.sys() + " You are answering inside a class group chat, so everybody can read your answer: write it for everyone (code in ``` blocks is fine)." : "You are Teddy, a friendly teddy bear study buddy answering inside a class group chat (2nd-year CSE). Answer clearly and not too long, as plain text (code in ``` blocks is fine, no headings or tables). LANGUAGE RULE: reply in the language of the student's LAST message; English message = English reply; use Bangla or Banglish only when the last message is Bangla or Banglish. Never switch language on your own. If an attached image or file contains a table, calendar or schedule, read it carefully row by row and quote the exact dates or values you find; only say you cannot find something after checking properly, and never invent a date. Today is " + new Date().toDateString() + "."];
    var recent = curMsgs().slice(-AI_RECENT).map(function (m) { var b = parseHdr(m.text).body; return (m.out || isMine(m) ? "Student" : (m.name || "Guest")) + ": " + (m.f ? "[file " + m.f.fn + "] " : "") + (noteRef(b) ? "[Notes file]" : gifRef(b) ? "[GIF]" : b.slice(0, 300)); }).join("\n");
    if (recent) parts.push("Recent chat:\n" + recent);
    var images = [];
    var items = ctxItems(ctx), imgBytes = 0;
    for (var ci = 0; ci < items.length; ci++) {
      var it = items[ci], cf = await ctxFile(it.m), who = items.length > 1 ? "Message " + (ci + 1) + " (from " + it.name + ")" : "this message from " + it.name;
      if (cf.text) parts.push("The student is replying to " + who + ":\n<<<\n" + cf.text.slice(0, 3000) + "\n>>>");
      if (cf.note) parts.push((items.length > 1 ? "Message " + (ci + 1) + ": " : "") + cf.note);
      if (cf.img) {
        var sz = String((cf.img && cf.img.data) || "").length * 0.75;
        if (images.length >= AI_MAX_FILES || (imgBytes + sz) / 1048576 > AI_MAX_MB) parts.push("(a file of this message was too big to send together with the others, so it is missing: say so if it matters)");
        else { imgBytes += sz; images.push(cf.img); parts.push("(that file is attached as image/document number " + images.length + ")"); }
      }
    }
    parts.push("Student: " + ai.q + "\nAnswer:");
    try { console.info("Ask AI files:", images.map(function (i) { return (i.mime || "?") + " " + Math.round(String(i.data || "").length * 0.75 / 1024) + " KB"; })); } catch (e0) {}
    var res = await window.__bear.ask(parts.join("\n\n"), { model: ai.model, images: images, notes: !!ai.notes, pre: parts.slice(0, -1).join("\n\n"), q: parts[parts.length - 1], qText: ai.q });
    ph.remove(); aiPost = true; var keep = ta.value; ta.value = "[[ai:" + clean1(res.model, 40) + "|" + asker + "]]\n" + String(res.text).slice(0, 3500); send(); ta.value = keep; grow(); aiPost = false;
  } catch (e) { ph.remove(); aiPost = false; err("The AI could not answer: " + String((e && e.message) || "error").slice(0, 420)); }
}
var aiPost = false;
/* ---------- @ suggestions: the bear, the Gemini models and the class names ---------- */
var sg = null, sgIdx = 0, sgItems = [];
function tokenAt() { var v = ta.value, c = ta.selectionStart == null ? v.length : ta.selectionStart, x = /(^|\s)@([^\s@]*)$/.exec(v.slice(0, c)); return x ? { q: x[2], start: c - x[2].length - 1, end: c } : null; }
function sgCands(q) {
  q = q.toLowerCase(); var out = [], ms = window.__bear ? window.__bear.models() : [];
  function score(s) { s = s.toLowerCase(); if (!q) return 1; if (s.indexOf(q) === 0) return 0; return s.split(/[\s\-.]+/).some(function (w) { return w && w.indexOf(q) === 0; }) ? 1 : -1; }
  if (score("bear") >= 0) out.push({ ins: "@bear ", label: "\uD83E\uDDF8 Bear", sub: "uses the live model: " + (window.__bear ? window.__bear.liveName() : ""), au: "#ffb703" });
  if (score("gemini") >= 0) out.push({ ins: "@Gemini ", label: "\u2728 Gemini (auto)", sub: "best model that still has uses left", au: "#ff7ab8" });
  ms.filter(function (m) { return m.id !== "live" && score(m.n) >= 0; }).sort(function (a, b) { return score(a.n) - score(b.n); }).slice(0, 5).forEach(function (m) { out.push({ ins: "@" + m.n + " ", label: m.n, sub: m.ok ? (m.rpd ? m.left + " left today" : "no limit") : "used up for today", au: m.au, dis: !m.ok }); });
  var st = []; try { st = typeof STUDENTS !== "undefined" ? Object.keys(STUDENTS).map(function (k) { return STUDENTS[k]; }) : []; } catch (e) {}
  st.filter(function (n) { return score(n) >= 0; }).sort(function (a, b) { return score(a) - score(b) || a.localeCompare(b); }).slice(0, Math.max(2, 8 - out.length)).forEach(function (n) { out.push({ ins: "@" + n + " ", label: n, sub: "" }); });
  return out;
}
function hideSg() { if (sg) { sg.remove(); sg = null; } sgItems = []; }
function pickSg(it) { var tk = tokenAt(); if (!tk || !it || it.dis) return; var v = ta.value; ta.value = v.slice(0, tk.start) + it.ins + v.slice(tk.end); var p = tk.start + it.ins.length; try { ta.setSelectionRange(p, p); } catch (e) {} grow(); hideSg(); try { ta.focus(); } catch (e) {} }
function refreshSg() {
  var tk = tokenAt(); if (!tk) { hideSg(); return; } sgItems = sgCands(tk.q); if (!sgItems.length) { hideSg(); return; } if (sgIdx >= sgItems.length) sgIdx = 0;
  if (!sg) { sg = document.createElement("div"); sg.className = "gcMn"; thr.appendChild(sg); }
  sg.innerHTML = ""; sgItems.forEach(function (it, i) {
    var b = el("button", "mi" + (i === sgIdx ? " on" : "") + (it.dis ? " off" : ""), sg); b.type = "button"; if (it.au) b.style.setProperty("--au", it.au);
    el("b", "", b, it.label); if (it.sub) el("small", "", b, it.sub);
    b.addEventListener("mousedown", function (e) { e.preventDefault(); }); b.onclick = function () { pickSg(it); };
  });
}
ta.addEventListener("input", function () { sgIdx = 0; refreshSg(); });
ta.addEventListener("click", refreshSg); ta.addEventListener("blur", function () { setTimeout(hideSg, 150); });
ta.addEventListener("keydown", function (e) {
  if (!sg || !sgItems.length) return;
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); e.stopImmediatePropagation(); sgIdx = (sgIdx + (e.key === "ArrowDown" ? 1 : sgItems.length - 1)) % sgItems.length; refreshSg(); }
  else if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); e.stopImmediatePropagation(); pickSg(sgItems[sgIdx]); }
  else if (e.key === "Escape") { e.stopImmediatePropagation(); hideSg(); }
}, true);
function gifImg(g, t) {
  t.classList.remove("mdia"); t.classList.add("gcGifT"); if (g.st) t.classList.add("stk");
  var nb = nearBottom(), im = el("img", "gcGi", t); im.alt = g.st ? "Sticker" : "GIF"; im.loading = "lazy"; im.referrerPolicy = "no-referrer"; im.src = g.url;
  im.onload = function () { if (nb) list.scrollTop = list.scrollHeight; };
  im.onerror = function () { t.classList.remove("gcGifT", "stk"); im.remove(); t.textContent = g.st ? "(sticker not available)" : "(GIF not available)"; };
}
/* ---------- finding people by NAME or ID (class list), and forwarding ---------- */
function peopleFind(q, limit) {   // students whose name or ID matches what was typed (best matches first); you are never in the list
  q = String(q || "").trim().toLowerCase(); if (!q) return [];
  var me = myId(), st = {}; try { st = typeof STUDENTS !== "undefined" ? STUDENTS : {}; } catch (e) {}
  var num = /^\d+$/.test(q), out = [];
  Object.keys(st).forEach(function (k) {
    if (k === me) return; var nm = String(st[k] || ""), l = nm.toLowerCase(), sc = -1;
    if (num) { if (k.indexOf(q) === 0) sc = 0; else if (k.indexOf(q) > 0) sc = 1; }
    else if (l.indexOf(q) === 0) sc = 0; else if (l.split(/\s+/).some(function (w) { return w.indexOf(q) === 0; })) sc = 1; else if (l.indexOf(q) > 0) sc = 2;
    if (sc >= 0) out.push({ id: k, name: nm, sc: sc });
  });
  out.sort(function (a, b) { return a.sc - b.sc || a.name.localeCompare(b.name); });
  return out.slice(0, limit || 20);
}
function fwWhat(m, body) {   // "You forwarded ..." an image / a file / a message
  if (m.f) { var n = m.f.fn || ""; return /^voice_/i.test(n) ? "a voice message" : isImage(m.f) ? "an image" : /^video\//.test(m.f.mime || "") ? "a video" : "a file"; }
  var g = gifRef(body); if (g) return g.st ? "a sticker" : "a GIF"; if (noteRef(body)) return "a note"; return "a message";
}
var FWERR = { notfound: "That message is not there any more.", needid: "To forward files, add your ID first (tap \u201Cas \u2026 \u270E\u201D at the top).", to: "That ID does not look right.", id: "Your ID does not look right.", dev: "Please refresh the page.", empty: "There is nothing to forward.", auth: "You cannot forward from that chat." };
var fwdEl = null;
function fwdClose() { if (fwdEl) { fwdEl.remove(); fwdEl = null; } }
function openFwd(m) {   // like Messenger: a search box, a list of chats and people, a Send button beside each. Nothing is copied: the new message points at the same file.
  fwdClose(); var id = myId(), src = cur, ov = fwdEl = el("div", "gcFwd", panel), sentTo = {};
  var hd = el("div", "fh", ov, "Forward"), x = el("button", "fx", hd, "\u2715"); x.type = "button"; x.setAttribute("aria-label", "Close"); x.onclick = fwdClose;
  el("div", "fp", ov, "Forwarding: " + clean1(snipOf(m), 60));
  var sw = el("div", "fsw", ov); el("span", "fi", sw, "\uD83D\uDD0D"); var si = el("input", "fs", sw); si.type = "search"; si.placeholder = "Search for people and groups"; si.autocomplete = "off"; si.setAttribute("aria-label", "Search for people and groups");
  var ls = el("div", "fl", ov);
  function go(dest, b) {
    b.disabled = true; b.textContent = "Sending\u2026";
    function back(t) { b.disabled = false; b.textContent = "Send"; if (t) toastMsg(t); }
    post({ action: "gchat_fwd", id: id, tok: id ? (tokOf(id) || "") : "", dev: dev, from: src, mid: m.mid, to: dest.h }).then(function (r) {
      if (r && r.ok && r.m) {
        sentTo[dest.h] = 1; b.textContent = "Sent \u2713"; b.classList.add("ok");
        if (dest.h === "g") sent(r, id); else { conv(dest.h, dest.name); dmApply({ m: [r.m], t: r.m.t }, false); }
        if (view === "list") renderInbox();
      } else if (r && r.error === "auth" && id && window.__auth && __auth.idGate) { back(DMERR.auth); fwdClose(); __auth.idGate(id, function () {}); }
      else back(FWERR[r && r.error] || "Could not forward. Try again.");
    }).catch(function () { back("No internet?"); });
  }
  function row(dest, sub) {
    var r = el("div", "fr", ls); if (dest.h === "g") grpAv(r, 42); else avEl(r, dest.name, "p" + dest.h, "", 0, 42, dest.h);
    var tx = el("div", "tx", r); el("b", "", tx, dest.name); if (sub) el("small", "", tx, sub);
    var b = el("button", "fb" + (sentTo[dest.h] ? " ok" : ""), r, sentTo[dest.h] ? "Sent \u2713" : "Send"); b.type = "button"; b.disabled = !!sentTo[dest.h];
    b.onclick = function () { go(dest, b); };
  }
  function paint() {
    ls.innerHTML = ""; var q = si.value.trim().toLowerCase(), shown = { g: 1 };
    if (!q || "group chat".indexOf(q) >= 0) row({ h: "g", name: "Group chat" }, "Everyone on the site can read this");
    if (!id) { el("div", "gcNote", ls, "To forward to a friend, add your ID first (open the Group chat and tap \u201Cas \u2026 \u270E\u201D)."); return; }
    Object.keys(dmc).map(function (p) { var c = dmc[p]; return { h: p, name: c.name, t: c.msgs.length ? c.msgs[c.msgs.length - 1].t : 0 }; }).sort(function (a, b) { return b.t - a.t; }).forEach(function (c) {
      if (q && c.name.toLowerCase().indexOf(q) < 0 && c.h.indexOf(q) < 0) return; shown[c.h] = 1; row(c, "ID " + c.h);
    });
    if (q) { var pp = peopleFind(q, 25).filter(function (p) { return !shown[p.id]; }); if (pp.length) { el("div", "gcSec", ls, "More people"); pp.forEach(function (p) { row({ h: p.id, name: p.name }, "ID " + p.id); }); } }
    if (!ls.children.length) el("div", "gcNote", ls, "No one matches \u201C" + si.value.trim() + "\u201D.");
  }
  si.oninput = paint; ov.onclick = function (e) { e.stopPropagation(); };
  si.onkeydown = function (e) { e.stopPropagation(); if (e.key === "Escape") fwdClose(); else if (e.key === "Enter") { var f1 = ls.querySelector(".fb:not([disabled])"); if (f1) f1.click(); } };
  paint(); setTimeout(function () { try { si.focus(); } catch (e) {} }, 30);
}
function rowFor(m, pending) {
  var me = isMine(m) || pending || !!m.out, r = el("div", "gcR" + (me ? " me" : "") + (pending ? " pend" : ""));
  if (m.mid) r.dataset.mid = m.mid;
  avEl(r, m.name, cur !== "g" ? "p" + (me ? myId() : cur) : m.k, m.mid, m.reg, 0, cur !== "g" ? (me ? myId() : cur) : (me && !pending ? myId() : ""));
  var box = el("div", "gcBox", r);
  if (!me && cur === "g") el("div", "gcN", box, m.name || "Guest");
  var t = el("div", "gcT", box), hd = m.text ? parseHdr(m.text) : { re: null, ai: null, body: "" }, body = hd.body;
  if (hd.fw) { var fwl = el("div", "gcFw"); box.insertBefore(fwl, t); fwl.textContent = "\u21AA " + (me ? "You" : (m.name || "Someone")) + " forwarded " + fwWhat(m, body); }
  if (hd.ai) { r.classList.add("ai"); el("div", "gcAi", t, "\uD83E\uDD16 " + hd.ai.model + (hd.ai.asker ? " \u00B7 for " + hd.ai.asker : "")); }
  if (hd.re) {
    var qb = el("div", "gcQ", t); el("b", "", qb, "\u21A9 " + (hd.re.name || "")); el("span", "", qb, " " + hd.re.snip);
    qb.onclick = function (e) { e.stopPropagation(); var tg = list.querySelector('.gcR[data-mid="' + hd.re.mid + '"]'); if (tg) { tg.scrollIntoView({ block: "center", behavior: "smooth" }); tg.classList.add("flash"); setTimeout(function () { tg.classList.remove("flash"); }, 1500); } else toastMsg("That message is not here any more."); };
  }
  if (m.f) { t.classList.add("mdia"); t.appendChild(fileEl(m)); }
  var nref = body && noteRef(body), gref = !nref && body && gifRef(body); if (nref) { noteCard(nref, t); t.classList.remove("mdia"); } else if (gref) { gifImg(gref, t); } else if (body) { if (m.f) t.classList.remove("mdia"); if (renderText(body, t)) { t.classList.add("blk"); box.classList.add("wide"); } }
  if (hd.cards && hd.cards.length) {   // the files the AI sent or read: buttons under its answer (they open in the website's own viewer)
    var cf = el("div", "ak-files", t);
    hd.cards.forEach(function (c) {
      var cb = el("button", "ak-file", cf); cb.type = "button";
      cb.textContent = (c.k === "v" ? "\uD83C\uDFAC" : c.k === "p" ? "\uD83D\uDDBC\uFE0F" : (c.k === "c" || c.k === "i") ? "\uD83D\uDCC5" : "\uD83D\uDCC4") + " " + c.n + " "; el("b", "", cb, "Open" + (c.pg ? " p." + c.pg : ""));
      cb.onclick = function (e) { e.stopPropagation(); if (window.__bear && window.__bear.openFile) window.__bear.openFile(c.k, c.id, c.n, parseInt(c.pg, 10) || 0); else toastMsg("The AI is not ready yet."); };
    });
  }
  var s = el("div", "gcS", box, pending ? "Sending…" : when(m.t));
  if (!pending && m.mid) {
    fillRx(el("div", "gcRx", t), m.mid);   // the reactions under the message
    var sd = el("div", "gcSd"); box.insertBefore(sd, s);   // round buttons beside the message: download (files), react, delete (only where you may)
    function rb(cls, title, svg, fn) { var b = el("button", "gcSb" + (cls ? " " + cls : ""), sd); b.type = "button"; b.title = title; b.setAttribute("aria-label", title); b.innerHTML = '<svg viewBox="0 0 24 24">' + svg + '</svg>'; b.onclick = function (e) { e.stopPropagation(); if (!/\b(rx|mo)\b/.test(cls)) closePop(); fn(b); }; return b; }
    rb("rp", "Reply", ICO.reply, function () { setReply(m); });
    if (body && !m.f && !nref && !gref) rb("cp", "Copy text", ICO.cp, function (b) { copyMsg(body, b); });
    if (m.f) rb("", "Download", '<path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14"/>', function () { saveFile(m.f); });
    rb("rx", "React", '<circle cx="12" cy="12" r="9"/><path d="M8.5 14c1 1.4 2.2 2 3.5 2s2.5-.6 3.5-2"/><circle cx="9" cy="10" r=".6"/><circle cx="15" cy="10" r=".6"/>', function (b) { openPop(m, b); });
    rb("fw", "Forward", ICO.fwd, function () { openFwd(m); });
    rb("mo", "More actions", '<circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none"/>', function (b) { openMore(m, b, sd); });
    if (canDel(m)) rb("x", "Delete", '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', function () { askDelete(m); });
  }
  return r;
}
function remove(mid) { msgs = msgs.filter(function (m) { return m.mid !== mid; }); delete have[mid]; var e = list.querySelector('[data-mid="' + mid + '"]'); if (e) e.remove(); }
function nearBottom() { return list.scrollHeight - list.scrollTop - list.clientHeight < 90; }
function moreBtn() {
  var b = list.querySelector(".gcMore"); if (b) b.remove(); var dc = cur !== "g" ? dmc[cur] : null; if (cur === "g" ? !more : !(dc && dc.more)) return;
  b = el("button", "gcMore", null, "Earlier messages"); b.type = "button"; list.insertBefore(b, list.firstChild);
  b.onclick = function () { b.disabled = true; if (dc) { dmLoad(dc, true, function (ok) { if (ok) { var h0 = list.scrollHeight; renderAll(); list.scrollTop = list.scrollHeight - h0; } else b.disabled = false; }); return; } api({ gchat: 1, before: msgs.length ? msgs[0].t : 0, limit: 40 }).then(function (r) { if (r && r.ok) { more = !!r.more; var h = list.scrollHeight; add(r.m, true); renderAll(); list.scrollTop = list.scrollHeight - h; } else b.disabled = false; }).catch(function () { b.disabled = false; }); };
}
function curMsgs() { return cur === "g" ? msgs : (dmc[cur] ? dmc[cur].msgs : []); }
function renderAll() { list.innerHTML = ""; curMsgs().forEach(function (m) { list.appendChild(rowFor(m)); }); moreBtn(); refreshRx(); paintReceipt(); }
function add(arr, older) {   // returns how many are really new (from other people)
  var n = 0;
  (arr || []).forEach(function (m) {
    if (!m || have[m.mid]) return; have[m.mid] = 1; msgs.push(m);
    if (!older && !isMine(m)) { n++; lastFresh = m; }
    if (!older && m.t > last) last = m.t;
  });
  msgs.sort(function (a, b) { return a.t - b.t; });
  if (msgs.length > 400) { msgs = msgs.slice(-400); }
  return n;
}
function oneLine(m) { var bd = parseHdr(m.text).body, nr = !m.f && noteRef(bd), gr = !m.f && gifRef(bd); if (gr) return gr.st ? "Sticker" : "GIF"; return nr ? "\uD83D\uDCDA " + nr.name : m.f ? "📎 " + fLbl(m.f) : String(bd || "").replace(/\s+/g, " ").slice(0, 70); }
function gUnread() { return msgs.filter(function (m) { return m.t > seen && !isMine(m); }).length; }
function viewing(h) { return isOpen && view === "thread" && cur === h && !showMedia; }
function dmUnread(id) { var c = dmc[id]; if (!c || viewing(id)) return 0; var s0 = dmSeen[id] || 0; return c.msgs.filter(function (m) { return !m.out && m.t > s0; }).length; }
function seenKey(id) { return "gcDmSeen:" + id; }
function loadSeen(id) {   // what this ID has already read in each private chat. Kept in the browser per ID, so logging out and in again does not bring the old messages back as "new"
  var m = null; try { m = JSON.parse(LS(seenKey(id)) || "null"); } catch (e) {}
  if (!m) { try { m = JSON.parse(LS("gcDmSeen") || "{}") || {}; } catch (e) { m = {}; } }   // older versions kept one list for everybody: used once to start from
  return m;
}
function saveSeen() { var id = myId(); if (id) LS(seenKey(id), JSON.stringify(dmSeen)); }
var seenQ = {}, seenT = 0;
function pushSeen(key, val) {   // tell the server how far this ID has read, so every device of this person knows (a moment later, many taps = one request)
  var id = myId(); if (!id || !val) return; seenQ[key] = val; clearTimeout(seenT);
  seenT = setTimeout(function () { var q = seenQ; seenQ = {}; try { post({ action: "dm_seen", id: id, tok: tokOf(id) || "", seen: JSON.stringify(q) }).catch(function () {}); } catch (e) {} }, 1500);
}
function markSeen() {
  if (cur === "g") { seen = last; LS("gcSeen", String(seen)); pushSeen("g", seen); } else if (dmc[cur]) { dmSeen[cur] = dmc[cur].last; saveSeen(); pushSeen(cur, dmSeen[cur]); }
  paintBadges();
}
function paintBadges() {   // red numbers on every bubble, on the sidebar button, and in the tab title
  var gu = viewing("g") ? 0 : gUnread(), total = gu;
  Object.keys(dmc).forEach(function (id) { total += dmUnread(id); });
  Array.prototype.forEach.call(stack.querySelectorAll(".gcHd"), function (h) {
    var n = h.dataset.h === "g" ? gu : h.dataset.h === "ai" ? 0 : dmUnread(h.dataset.h), b = h.querySelector(".gcB");
    b.textContent = n > 99 ? "99+" : String(n); b.style.display = n ? "block" : "none"; h.classList.toggle("pulse", n > 0);
  });
  unread = total; document.title = total ? "(" + total + ") " + T0 : T0;
  try { window.dispatchEvent(new CustomEvent("gc-unread", { detail: { n: total } })); } catch (e) {}
  if (gu && hidden) show();   // somebody wrote in the group: its hidden bubble comes back
}
function preview(h, txt) {   // a small text bubble next to the chat bubble for a few seconds, like Messenger
  var hd = stack.querySelector('.gcHd[data-h="' + h + '"]'); if (!hd) return;
  var old = hd.querySelector(".gcPv"); if (old) old.remove();
  var p = el("span", "gcPv" + (pos.s === "l" ? " l" : ""), hd, txt); setTimeout(function () { p.remove(); }, 5000);
}
function apply(r, initial) {
  if (r.rv !== undefined && r.rv !== rvSeen) { rvSeen = r.rv; refreshRx(); }   // somebody reacted (or first load)
  var id0 = myId(), newK = false; if (id0 && r.me && LS("gcK:" + id0) !== r.me) { LS("gcK:" + id0, r.me); newK = true; }
  var stick = nearBottom(), before = msgs.length; lastFresh = null; var fresh = add(r.m);
  if (r.more !== undefined && initial) more = !!r.more;
  if (r.t && r.t > last) last = r.t;
  idle = fresh ? 0 : idle + 1;
  var vw = viewing("g");
  if (vw && msgs.length !== before) { if (initial) { renderAll(); list.scrollTop = list.scrollHeight; } else { r.m.forEach(function (m) { if (!list.querySelector('[data-mid="' + m.mid + '"]') && have[m.mid]) list.appendChild(rowFor(m)); }); if (stick) list.scrollTop = list.scrollHeight; } }
  if (firstRun) { seen = last; LS("gcSeen", String(seen)); firstRun = false; }
  if (newK && vw) { renderAll(); list.scrollTop = list.scrollHeight; }
  if (vw) markSeen();
  if (isOpen && view === "list") renderInbox();
  if (fresh && lastFresh && !vw) preview("g", lastFresh.name + ": " + oneLine(lastFresh));
  paintBadges();
}
/* ---------- private chats (friend to friend) ---------- */
function conv(id, name) { var c = dmc[id] || (dmc[id] = { id: id, name: name || id, msgs: [], have: {}, last: 0, more: false, loaded: false, busy: false }); if (name && name !== id) c.name = name; return c; }
function saveHeads() { LS("gcHeads", JSON.stringify(heads)); }
function dmReady() { return !!myId(); }
function dmLoad(c, older, done) {   // a private chat is read from the sheet only when it is opened (newest first), older ones on "Earlier messages"
  var id = myId(); if (!id || c.busy) { if (done) done(false); return; } c.busy = true;
  api({ dthread: c.id, id: id, tok: tokOf(id) || "", before: older && c.msgs.length ? c.msgs[0].t : 0, limit: older ? 40 : Math.min(100, 40 + c.msgs.length) }).then(function (r) {
    c.busy = false;
    if (r && r.ok) {
      (r.m || []).forEach(function (m) { if (c.have[m.mid]) return; c.have[m.mid] = 1; c.msgs.push(m); if (m.name && m.name !== c.id) c.name = m.name; });
      c.msgs.sort(function (a, b) { return a.t - b.t; }); c.more = !!r.more; c.loaded = true;
    }
    else if (c.msgs.length && !older) c.loaded = true;   // the server could not answer (for example the Apps Script is not updated yet): what is already loaded is shown, no retry loop
    if (done) done(!!(r && r.ok));
  }).catch(function () { c.busy = false; if (c.msgs.length && !older) c.loaded = true; if (done) done(false); });
}
var cssR = document.createElement("style");
cssR.textContent = "#gcPanel .gcRct{font-size:10.5px;color:var(--muted,#888);margin:1px 6px 0;text-align:right}#gcPanel .gcRct.seen{color:var(--accent,#c9307f);font-weight:600}";
document.head.appendChild(cssR);
function paintReceipt() {   // under YOUR newest message in a private chat: "Sending..." (shown on the message itself) -> "Sent" -> "Seen" (the friend opened the chat after it)
  Array.prototype.forEach.call(list.querySelectorAll(".gcRct"), function (e) { e.remove(); });
  if (cur === "g" || view !== "thread" || showMedia || list.querySelector(".gcR.pend")) return;
  var c = dmc[cur]; if (!c || !c.msgs.length) return;
  var lm = c.msgs[c.msgs.length - 1]; if (!lm.out) return;
  var row = list.querySelector('.gcR[data-mid="' + lm.mid + '"]'), box = row && row.querySelector(".gcBox"); if (!box) return;
  var seenIt = (peerSeen[cur] || 0) >= lm.t; el("div", "gcRct" + (seenIt ? " seen" : ""), box, seenIt ? "Seen" : "Sent");
}
function dmApply(d, initial) {
  var id = myId(), fresh = null, newMine = [];
  if (d.sv !== undefined) dmSv = String(d.sv);
  if (d.pss) { var pc = false; Object.keys(d.pss).forEach(function (k) { var v = Number(d.pss[k]) || 0; if (v > (peerSeen[k] || 0)) { peerSeen[k] = v; pc = true; } }); if (pc) paintReceipt(); }
  if (d.ds) {   // what this ID has read on its other devices
    var chg = false; Object.keys(d.ds).forEach(function (k) { var v = Number(d.ds[k]) || 0; if (k === "g") { if (v > seen) { seen = v; LS("gcSeen", String(seen)); chg = true; } } else if (v > (dmSeen[k] || 0)) { dmSeen[k] = v; chg = true; } });
    if (chg) saveSeen();
  }
  (d.m || []).forEach(function (m) {
    var c = conv(m.peer, m.name); if (c.have[m.mid]) return; c.have[m.mid] = 1; c.msgs.push(m); c.msgs.sort(function (a, b) { return a.t - b.t; });
    if (m.t > c.last) c.last = m.t; if (m.t > dmLast) dmLast = m.t; if (!m.out && !initial) fresh = m; newMine.push(m);
  });
  if (d.t > dmLast) dmLast = d.t;
  var changed = false;
  Object.keys(dmc).forEach(function (p) { if (dmSeen[p] === undefined && dmc[p].msgs.some(function (m) { return m.out; }) && !dmc[p].msgs.some(function (m) { return !m.out; })) dmSeen[p] = dmc[p].last; });
  Object.keys(dmc).forEach(function (p) { if ((dmUnread(p) || viewing(p)) && heads.indexOf(p) < 0) { heads.push(p); changed = true; } });
  if (heads.length > 6) { heads = heads.slice(-6); changed = true; }
  if (changed) { saveHeads(); paintHeads(); }
  var vw = cur !== "g" && viewing(cur) && dmc[cur];
  if (vw && newMine.length) { var stick = nearBottom(); newMine.forEach(function (m) { if (m.peer === cur && !list.querySelector('[data-mid="' + m.mid + '"]')) list.appendChild(rowFor(m)); }); if (stick || newMine.some(function (m) { return m.out; })) list.scrollTop = list.scrollHeight; markSeen(); }
  if (fresh && !viewing(fresh.peer)) preview(fresh.peer, (fresh.name || "") + ": " + oneLine(fresh));
  if (fresh) idle = 0;
  if (isOpen && view === "list") renderInbox();
  paintBadges();
  paintReceipt();
}
function shortWhen(t) {
  if (!t) return ""; var d = new Date(t), n = new Date();
  if (d.toDateString() === n.toDateString()) return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return n - d < 6 * 864e5 ? d.toLocaleDateString([], { weekday: "short" }) : d.toLocaleDateString([], { day: "numeric", month: "short" });
}
function grpAv(parent, size) { var a = el("div", "gcA", parent); a.style.width = a.style.height = size + "px"; var im = el("img", "", a); im.draggable = false; im.alt = ""; im.src = GC_ICON || GROUP_SVG; return a; }
/* ---------- new private chat: "+ Add chat" at the bottom right of the list; the ID box shows the name it belongs to ---------- */
css.textContent += '.gcNB{position:sticky;bottom:0;display:flex;flex-direction:column;align-items:flex-end;gap:6px;padding:10px 0 4px;margin-top:6px}.gcNB .gcNP{display:none;width:100%;box-sizing:border-box;flex-direction:column;gap:6px;padding:10px;border:2px solid color-mix(in srgb,var(--accent,#c9307f) 45%,var(--panel,#fff));border-radius:16px;background:var(--panel,#fff);box-shadow:0 6px 22px rgba(0,0,0,.28)}.gcNB .gcNP .gcW{border:0;padding:0}.gcNB .gcNt{font:700 13px system-ui,sans-serif}.gcNB .gcNi{display:flex;align-items:center;gap:8px;min-height:30px;font-size:13px;color:var(--muted,#666)}.gcNB .gcNi b{color:var(--text,#333);font-size:14px}.gcNB .gcNc{align-self:flex-end;background:none;border:0;padding:2px 4px;color:var(--muted,#666);font:600 13px system-ui,sans-serif;text-decoration:underline;cursor:pointer}.gcNB .gcAddB{margin:0;padding:9px 16px;border:0;border-radius:999px;background:var(--accent,#c9307f);color:#fff;font:700 14px system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.3)}';
var nbBar = null, nbIn = null, nbBtn = null, nbPan = null, nbInfo = null, nbGo = null, nbWas = false;
function needId() {   // a guest who taps "+ Add chat": the profile box (top right) opens, so the ID is typed in ONE place, and the login alert says it came from the chat
  newOpen = false;
  try { if (K.openProfile) { K.openProfile("group-chat"); toastMsg("Add your ID to chat privately"); return; } } catch (e) {}
  toastMsg("Tap your profile (top right) to add your ID");
}
var nbSug = [];
function nbCheck() {
  var id = myId(), raw = nbIn.value.replace(/\s+/g, " ").slice(0, 40); if (nbIn.value !== raw) nbIn.value = raw;
  var t = raw.trim(), num = /^\d+$/.test(t);
  nbInfo.innerHTML = ""; nbGo.disabled = false; nbSug = []; nbInfo.style.flexDirection = ""; nbInfo.style.alignItems = "";
  if (!t) { el("span", "", nbInfo, "Type a classmate\u2019s name or ID."); return; }
  if (num && t.length === 8) {   // a whole ID
    if (t === id) { el("span", "", nbInfo, "That is your own ID."); nbGo.disabled = true; return; }
    var nm = ""; try { nm = (typeof STUDENTS !== "undefined" && STUDENTS[t]) || ""; } catch (e) {}
    if (nm) { avEl(nbInfo, nm, "p" + t, "", 0, 30, t); el("b", "", nbInfo, nm); nbSug = [{ id: t, name: nm }]; }
    else el("span", "", nbInfo, "No student with ID " + t + " in the class list. Check the number.");
    return;
  }
  nbSug = peopleFind(t, 6);   // part of a name or the first digits of an ID
  if (!nbSug.length) { el("span", "", nbInfo, num ? t.length + " of 8 digits (no ID starts like that)" : "No student found. Try another spelling, or the ID."); nbGo.disabled = true; return; }
  nbInfo.style.flexDirection = "column"; nbInfo.style.alignItems = "stretch";
  nbSug.forEach(function (p) { var r = el("div", "gcSg", nbInfo); avEl(r, p.name, "p" + p.id, "", 0, 28, p.id); var tx = el("span", "tx", r); el("b", "", tx, p.name); el("small", "", tx, " ID " + p.id); r.onclick = function () { newOpen = false; nbIn.value = ""; nbCheck(); openChat(p.id); }; });
}
function nbBuild() {
  if (nbBar) return;
  nbBar = el("div", "gcNB"); nbPan = el("div", "gcNP", nbBar);
  el("div", "gcNt", nbPan, "Start a private chat");
  var row = el("div", "gcW", nbPan); nbIn = el("input", "", row); nbIn.type = "text"; nbIn.inputMode = "text"; nbIn.placeholder = "Name or 8-digit ID"; nbIn.autocomplete = "off";
  nbGo = el("button", "", row, "Chat"); nbGo.type = "button";
  nbInfo = el("div", "gcNi", nbPan);
  var cn = el("button", "gcNc", nbPan, "Cancel"); cn.type = "button";
  nbBtn = el("button", "gcAddB", nbBar, "+ Add chat"); nbBtn.type = "button";
  nbIn.oninput = nbCheck;
  nbIn.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); nbGo.click(); } };
  nbGo.onclick = function () { var t = nbIn.value.trim(), pick = /^\d{8}$/.test(t) ? t : (nbSug[0] ? nbSug[0].id : ""); if (!pick) { nbInfo.innerHTML = ""; el("span", "", nbInfo, "Type a name or an 8-digit ID."); return; } if (pick === myId()) return; newOpen = false; nbIn.value = ""; nbCheck(); openChat(pick); };
  cn.onclick = function () { newOpen = false; nbIn.value = ""; nbCheck(); renderInbox(); };
  nbBtn.onclick = function () { if (!myId()) { needId(); return; } newOpen = true; renderInbox(); nbIn.focus(); };
}
function nbSync() {
  var open = newOpen && !!myId(); nbPan.style.display = open ? "flex" : "none"; nbBtn.style.display = open ? "none" : "";
  if (open && !nbWas) setTimeout(function () { nbIn.focus(); }, 30); nbWas = open; nbCheck();
}
var ibBar = null, ibIn = null;
function ibBuild() {   // the search box at the top of the Chats list: finds your chats AND any classmate by name or ID
  if (ibBar) return; ibBar = el("div", "gcIbS"); el("span", "gcIbI", ibBar, "\uD83D\uDD0D");
  ibIn = el("input", "", ibBar); ibIn.type = "search"; ibIn.placeholder = "Search chats or students (name or ID)"; ibIn.autocomplete = "off"; ibIn.setAttribute("aria-label", "Search chats and students");
  ibIn.oninput = function () { renderInbox(); };
  ibIn.onkeydown = function (e) { e.stopPropagation(); if (e.key === "Enter") { var f1 = inbox.querySelector(".gcFr:not(.gcAiRow)") || inbox.querySelector(".gcFr"); if (f1) f1.click(); } else if (e.key === "Escape") { ibIn.value = ""; renderInbox(); } };
}
function openFromSearch(pid) { if (ibIn) ibIn.value = ""; if (!myId()) { needId(); return; } openChat(pid); }
function renderInbox() {   // like Messenger: every chat (the group too) is one row
  var keepF = nbIn && document.activeElement === nbIn, sA = keepF ? nbIn.selectionStart : 0, sB = keepF ? nbIn.selectionEnd : 0;   // the list is redrawn when messages arrive: what you are typing in the ID box must survive that
  var keepI = ibIn && document.activeElement === ibIn, iA = keepI ? ibIn.selectionStart : 0, iB = keepI ? ibIn.selectionEnd : 0;
  inbox.innerHTML = ""; var id = myId(); ibBuild(); inbox.appendChild(ibBar); var q = ibIn.value.trim().toLowerCase();
  if (dmErr === "auth" && id) { el("div", "gcNote", inbox, "This ID has a password. Log in to see your private chats."); if (window.__auth && __auth.idGate) { var lb = el("button", "gcSend", inbox, "Log in"); lb.style.cssText = "width:auto;border-radius:999px;padding:6px 12px;height:auto"; lb.type = "button"; lb.onclick = function () { __auth.idGate(id, function () { poll(); }); }; } }
  var items = [{ h: "g", name: "Group chat", m: msgs.length ? msgs[msgs.length - 1] : null, u: gUnread() }];
  Object.keys(dmc).forEach(function (p) { var c = dmc[p]; items.push({ h: p, name: c.name, m: c.msgs.length ? c.msgs[c.msgs.length - 1] : null, u: dmUnread(p) }); });
  items.sort(function (a, b) { return (b.m ? b.m.t : b.h === "g" ? 1 : 0) - (a.m ? a.m.t : a.h === "g" ? 1 : 0); });
  if (q) items = items.filter(function (it) { return it.name.toLowerCase().indexOf(q) >= 0 || (it.h !== "g" && it.h.indexOf(q) >= 0); });
  if (!q || (q.length > 1 && ["ask ai", "teddy", "bear", "gemini"].some(function (w) { return w.indexOf(q) === 0; }))) {   // Ask AI: always the first row, opens the AI window
    var ar = el("div", "gcFr gcAiRow", inbox); aiAv(ar, 46);
    var atx = el("div", "tx", ar); el("b", "", atx, "Ask AI \uD83E\uDDF8"); el("small", "", atx, "Notes, code, maths, or anything you are curious about");
    ar.onclick = function () { openAskWindow(); };
  }
  items.forEach(function (it) {
    var r = el("div", "gcFr" + (it.u ? " un" : ""), inbox);
    if (it.h === "g") grpAv(r, 46); else avEl(r, it.name, "p" + it.h, "", 0, 46, it.h);
    var tx = el("div", "tx", r); el("b", "", tx, it.name);
    var mine1 = it.m && (it.m.out || isMine(it.m)), who1 = it.m && it.h === "g" && !mine1 ? (it.m.name || "") + ": " : mine1 ? "You: " : "";
    el("small", "", tx, it.u > 1 ? it.u + " new messages" : it.m ? who1 + oneLine(it.m) : it.h === "g" ? "Everyone on the site can read this" : "Say hi");
    var rt = el("div", "rt", r); el("span", "", rt, it.m ? shortWhen(it.m.t) : ""); if (it.u) el("span", "dot", rt);
    r.onclick = function () { openChat(it.h); };
  });
  if (q) {   // classmates you have not chatted with yet
    var have2 = {}; Object.keys(dmc).forEach(function (k) { have2[k] = 1; });
    var pp = peopleFind(q, 20).filter(function (p) { return !have2[p.id]; });
    if (pp.length) { el("div", "gcSec", inbox, "Start a new chat"); pp.forEach(function (p) { var r2 = el("div", "gcFr", inbox); avEl(r2, p.name, "p" + p.id, "", 0, 46, p.id); var tx2 = el("div", "tx", r2); el("b", "", tx2, p.name); el("small", "", tx2, "ID " + p.id + " \u00B7 tap to message"); r2.onclick = function () { openFromSearch(p.id); }; }); }
    if (!items.length && !pp.length) el("div", "gcNote", inbox, "No chats or students match \u201C" + ibIn.value.trim() + "\u201D.");
  }
  nbBuild(); nbSync(); inbox.appendChild(nbBar);
  if (keepI) { ibIn.focus(); try { ibIn.setSelectionRange(iA, iB); } catch (e) {} }
  if (keepF) { nbIn.focus(); try { nbIn.setSelectionRange(sA, sB); } catch (e) {} }
}
/* ---------- the Media tab: every file, with who sent it ---------- */
var mediaItems = [], mediaMore = false, mediaBusy = false;
function renderMedia() {
  media.innerHTML = "";
  if (!mediaItems.length) { el("div", "gcEmpty", media, mediaBusy ? "Loading…" : "No files in this chat yet. Send one with 📎."); return; }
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
  if (cur !== "g") {   // a private chat: its files are simply the messages that have one
    var c = dmc[cur]; mediaItems = (c ? c.msgs : []).filter(function (m) { return m.f; }).reverse().map(function (m) { return { t: m.t, name: m.out ? "You" : c.name, mid: m.mid, f: m.f, out: m.out }; }); mediaMore = false; renderMedia(); return;
  }
  if (mediaBusy) return; mediaBusy = true; if (reset) { mediaItems = []; mediaMore = false; renderMedia(); }
  api({ gcmedia: 1, before: reset || !mediaItems.length ? 0 : mediaItems[mediaItems.length - 1].t, limit: 60 }).then(function (r) { mediaBusy = false; if (r && r.ok) { mediaItems = mediaItems.concat(r.items || []); mediaMore = !!r.more; } renderMedia(); }).catch(function () { mediaBusy = false; err("No internet?"); renderMedia(); });
}
function updateHead() {
  var th = view === "thread", g = cur === "g";
  backB.style.display = th ? "" : "none"; newB.style.display = th ? "none" : ""; mediaB.style.display = th ? "" : "none";
  mediaB.textContent = showMedia ? "Messages" : "Files"; mediaB.title = showMedia ? "Back to the messages" : "Files and photos of this chat";
  hdAv.innerHTML = ""; if (th) { if (g) grpAv(hdAv, 28); else avEl(hdAv, conv(cur).name, "p" + cur, "", 0, 28, cur); }
  htT.textContent = !th ? "Chats" : g ? "Group chat" : conv(cur).name; htS.innerHTML = "";
  if (th && g) { var id = myId(), a = el("span", "", htS, "as " + (id ? (LS("gcName:" + id) || (typeof STUDENTS !== "undefined" && STUDENTS[id]) || "ID " + id) : guestName() + " \u00B7 tap to add your ID")); a.style.cssText = "cursor:pointer;text-decoration:underline"; a.onclick = function (e) { e.stopPropagation(); if (!askProfile()) toastMsg("Tap your profile (top right)"); }; }
  else if (th) htS.textContent = "Private chat";
  else htS.textContent = "Group and private chats";
}
function showList() { recCancel(); if (ibIn) ibIn.value = ""; view = "list"; showMedia = false; thr.style.display = "none"; inbox.style.display = "block"; err(""); updateHead(); renderInbox(); paintBadges(); }
function showThread(h) {
  if (vrec && vrec.chat !== h) recCancel();
  if (h === "g") pinGroup();
  cur = h; view = "thread"; showMedia = false; inbox.style.display = "none"; thr.style.display = "flex"; media.style.display = "none"; list.style.display = foot.style.display = ""; who.style.display = "none"; err("");
  updateHead(); renderAll(); list.scrollTop = list.scrollHeight; markSeen();
  var dc = h !== "g" ? dmc[h] : null;
  if (dc && !dc.loaded && !dc.busy) dmLoad(dc, false, function (ok) { if (ok && cur === h && view === "thread" && !showMedia) { renderAll(); list.scrollTop = list.scrollHeight; markSeen(); } else if (!ok && !dc.msgs.length) err("Could not load this chat."); });
}
function toggleMedia() {
  showMedia = !showMedia; media.style.display = showMedia ? "block" : "none"; list.style.display = foot.style.display = showMedia ? "none" : ""; who.style.display = "none"; err(""); updateHead();
  if (showMedia) loadMedia(true); else { renderAll(); list.scrollTop = list.scrollHeight; markSeen(); }
}
backB.onclick = function () { showList(); }; newB.onclick = function () { if (!myId()) { needId(); return; } newOpen = !newOpen; renderInbox(); }; mediaB.onclick = toggleMedia;
function openChat(h) {
  if (h !== "g" && !myId()) { newOpen = false; if (!askProfile()) toastMsg("Tap your profile (top right) to add your ID"); else toastMsg("Add your ID to chat privately"); return; }
  if (h !== "g") { conv(h, (typeof STUDENTS !== "undefined" && STUDENTS[h]) || ""); if (heads.indexOf(h) < 0) { heads.push(h); saveHeads(); paintHeads(); } }
  cur = h; if (isOpen) showThread(h); else { view = "thread"; open(); }   // a bubble opens ITS chat, not the inbox
}
/* ---------- checking for new messages ---------- */
function delay() { if (isOpen) return idle < 6 ? 4000 : idle < 15 ? 8000 : 15000; return 45000; }
function schedule() { clearTimeout(tm); if (document.hidden) return; tm = setTimeout(poll, delay()); }
var pwBusy = false, pwDone = {};   // pwDone: each ID is checked only once per page load (no extra requests)
function pwAsk() {   // once per visit, the first time the chat is open and the server says this ID has NO password: a polite offer, nothing is forced
  var id = myId(); if (!id || !isOpen || tokOf(id) || pwBusy || pwDone[id]) return;
  try { if (sessionStorage.getItem("gcPwAsk")) return; } catch (e) {}
  pwBusy = true;
  api({ auth: 1, id: id }).then(function (st) {
    pwBusy = false; if (st) pwDone[id] = 1;
    if (!st || st.protected || myId() !== id || !isOpen) return;   // has a password already (or the chat/ID changed meanwhile): say nothing
    try { if (sessionStorage.getItem("gcPwAsk")) return; sessionStorage.setItem("gcPwAsk", "1"); } catch (e) {}
    pwBox.innerHTML = "";
    el("div", "", pwBox, "🔒 To prevent someone else logging in as you, you should add a password.");
    var row = el("div", "gcPwR", pwBox), yes = el("button", "y", row, "Add password"), no = el("button", "", row, "No thanks"); yes.type = no.type = "button";
    no.onclick = function () { pwBox.style.display = "none"; };
    yes.onclick = function () { pwBox.style.display = "none"; if (window.__auth && __auth.pwPanel) __auth.pwPanel("add"); else toastMsg("Open your profile (top right) and add a password there."); };
    pwBox.style.display = "block";
  }).catch(function () { pwBusy = false; });
}
function poll() {
  if (busy) return; busy = true; var first = !last && !msgs.length, q = { gchat: 1, since: last }, id = myId(), dmOn = dmReady();
  if (dmOn) { if (dmOwner !== id) { dmOwner = id; dmc = {}; dmLast = 0; peerSeen = {}; dmSv = ""; dmSeen = loadSeen(id); heads.forEach(function (h) { conv(h); }); } q.id = id; q.tok = tokOf(id) || ""; q.dsince = dmLast; q.dsv = dmSv; if (!dmLast) q.dseen = JSON.stringify(dmSeen); }
  api(q).then(function (r) { busy = false; if (r && r.ok) { apply(r, first); pwAsk(); if (dmOn && r.d) { if (r.d.ok) { dmErr = ""; dmApply(r.d, !q.dsince); } else if (dmErr !== r.d.error) { dmErr = r.d.error; if (isOpen && view === "list") renderInbox(); } } } else idle++; schedule(); }).catch(function () { busy = false; idle++; schedule(); });
}
document.addEventListener("visibilitychange", function () { if (document.hidden) clearTimeout(tm); else poll(); });

/* ---------- sending text and files ---------- */
var ERR = { empty: "Type something first.", id: "That ID does not look right (8 digits).", dev: "Please refresh the page.", auth: "This ID has a password.", needid: "To send files, add your ID in your profile (top right).", type: "That kind of file is not allowed.", big: "Files can be up to 10 MB.", bad: "The file could not be read." };
var chain = Promise.resolve();   // text goes out one after another, in the order typed, and you can keep typing meanwhile
function sent(r, id) {
  if (id && r.m.k) LS("gcK:" + id, r.m.k);
  curMine(); mine.push(r.m.mid); if (mine.length > 200) mine = mine.slice(-200); LS(mineK, JSON.stringify(mine));
  if (id && r.m.name) { LS("gcName:" + id, r.m.name); paintWho(); }
  apply({ m: [r.m], t: r.m.t }, false); idle = 0; if (view === "thread" && cur === "g" && !showMedia) list.scrollTop = list.scrollHeight;
}
var DMERR = { auth: "This ID has a password: log in first.", to: "That ID does not look right.", id: "Your ID does not look right.", empty: "Type something first." };
function sendDm(text) {
  var id = myId(), tok = id ? (tokOf(id) || "") : "", peer = cur;
  if (!id) { err("Add your ID in your profile (top right) first."); askProfile(); return; }
  err(""); ta.value = ""; grow();
  var tmp = rowFor({ text: text, out: 1, name: "", t: 0 }, true); list.appendChild(tmp); list.scrollTop = list.scrollHeight;
  function fail(t) { tmp.remove(); ta.value = text + (ta.value ? "\n" + ta.value : ""); grow(); err(t); }
  chain = chain.then(function () {
    return post({ action: "dm_send", id: id, tok: tok, to: peer, text: text }).then(function (r) {
      if (r && r.ok && r.m) { tmp.remove(); dmApply({ m: [r.m], t: r.m.t }, false); }
      else if (r && r.error === "auth" && window.__auth && __auth.idGate) { fail(DMERR.auth); __auth.idGate(id, function () { ta.value = text; sendDm(text); }); }
      else fail(DMERR[r && r.error] || "Could not send. Try again.");
    }).catch(function () { fail("No internet?"); });
  });
}
function send() {
  var text = ta.value.replace(/^\s+|\s+$/g, ""), st = null;
  if (staged.length && !aiPost && !flushing) {   // the picked Notes files go first as cards, then your message
    st = staged; staged = []; paintStaged();
    var keepT = ta.value, rpKeep = replyTo; replyTo = null; flushing = true;
    st.forEach(function (s) { ta.value = noteTxt(s); send(); });
    flushing = false; replyTo = rpKeep; ta.value = keepT; grow();
    text = ta.value.replace(/^\s+|\s+$/g, "");
  }
  if (!text) return;
  hideSg();
  if (!aiPost && text.indexOf("[[ai:") !== 0) {
    var rp = (replyTo && replyTo.cur === cur) ? replyTo : null, ai = detectAi(text);
    if (!ai && rp && !st) {   // replying to an AI answer that YOU asked for = ask the same AI again (no @tag needed)
      var rh = parseHdr(rp.m.text).ai;
      if (rh && rh.asker === myAsker()) { var mm = aiMentions().filter(function (x) { return String(x.label).toLowerCase() === String(rh.model).toLowerCase() || (/bear/i.test(rh.model) && x.model === "live"); })[0]; ai = { model: mm ? mm.model : "auto", label: mm ? mm.label : rh.model, q: text }; }
    }
    if (ai && cur !== "g" && !myId()) ai = null;
    if (rp) text = ta.value = "[[re:" + clean1(rp.mid, 20) + "|" + clean1(rp.name, 30) + "|" + clean1(rp.snip, 44) + ((rp.more || []).length ? " +" + rp.more.length + " more" : "") + "]]\n" + text;
    replyTo = null; paintReply();
    if (ai) {
      var ctx2 = rp;
      if (st && st.length) { var ex = st.map(function (s) { return { m: { text: noteTxt(s) }, name: "yourself" }; }); ctx2 = rp ? { m: rp.m, name: rp.name, more: (rp.more || []).concat(ex) } : { m: ex[0].m, name: ex[0].name, more: ex.slice(1) }; }
      if (!ai.q && ctx2) ai.q = "Explain this."; if (!ai.q) ai.q = "Hi!"; ai.notes = ckOn(); setTimeout(function () { askAi(ai, ctx2); }, 0);
    }
  }
  if (cur !== "g") { sendDm(text); return; }
  var id = myId(); err(""); ta.value = ""; grow();
  var tmp = rowFor({ name: id ? "" : guestName(), text: text }, true); list.appendChild(tmp); list.scrollTop = list.scrollHeight;
  function fail(t) { tmp.remove(); ta.value = text + (ta.value ? "\n" + ta.value : ""); grow(); err(t); }
  chain = chain.then(function () {
    return post({ action: "gchat_send", id: id, tok: id ? (tokOf(id) || "") : "", dev: dev, text: text }).then(function (r) {
      if (r && r.ok && r.m) { tmp.remove(); sent(r, id); }
      else if (r && r.error === "auth" && id && window.__auth && __auth.idGate) { fail("This ID has a password: log in from your profile (top right)."); __auth.idGate(id, function () { ta.value = text; send(); }); }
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
  if (showMedia) toggleMedia();
  var peer = cur, tmp = rowFor({ name: "", text: "", f: { fn: file.name || "file", mime: file.type, size: file.size, pending: 1 } }, true); list.appendChild(tmp); list.scrollTop = list.scrollHeight;
  function fail(t) { tmp.remove(); err(t); }
  prep(file).then(function (p) {
    if (p.blob.size > MAXF) throw { code: "big" };
    return b64(p.blob).then(function (data) { return post({ action: "gchat_file", id: id, tok: tokOf(id) || "", dev: dev, name: p.name, mime: p.blob.type || "application/octet-stream", data: data, to: peer === "g" ? "" : peer }); });
  }).then(function (r) {
    if (r && r.ok && r.m) { tmp.remove(); if (peer === "g") sent(r, id); else dmApply({ m: [r.m], t: r.m.t }, false); }
    else if (r && r.error === "auth" && window.__auth && __auth.idGate) { fail("This ID has a password: log in first, then send the file again."); __auth.idGate(id, function () { sendFile(file); }); }
    else fail(ERR[r && r.error] || "Could not send the file. Try again.");
  }).catch(function (e) { fail(e && e.code === "big" ? ERR.big : "Could not send the file (no internet?)."); });
}
function sendFiles(fl) { Array.prototype.forEach.call(fl || [], sendFile); }
attB.onclick = function (e) { e.stopPropagation(); openAtt(); };
fileIn.onchange = function () { sendFiles(fileIn.files); fileIn.value = ""; };

/* ---------- voice messages: record on the phone, listen, send as a small audio file (about 3 KB per second) ---------- */
var VMAX = 120, vrec = null, vNow = null, vUrl = {}, vPk = {};
function fmtT(n) { n = Math.max(0, Math.round(n)); return Math.floor(n / 60) + ":" + ("0" + (n % 60)).slice(-2); }
function isVoice(f) { return !!f && /^voice_\d+s_[\w-]+\.(webm|m4a|ogg)$/.test(f.fn || ""); }   // recognised by the file name, so it still plays if the server saved it as a generic file
function vMime(f) { var n = f.fn || ""; return /\.m4a$/.test(n) ? "audio/mp4" : /\.ogg$/.test(n) ? "audio/ogg" : "audio/webm"; }
function fLbl(f) { return isVoice(f) ? "Voice message" : f.fn; }
function pickMime() { var c = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg;codecs=opus"]; if (window.MediaRecorder && MediaRecorder.isTypeSupported) for (var i = 0; i < c.length; i++) if (MediaRecorder.isTypeSupported(c[i])) return c[i]; return ""; }
function seekable(a) {   // Chrome writes recordings without their length: ask for the far end once so it measures the file, then go back. a.__ready resolves when that is finished, and playback must wait for it (otherwise the jump to the end kills the playback)
  a.__ready = new Promise(function (res) {
    function fix() {
      if (a.duration === Infinity || isNaN(a.duration)) {
        a.__fix = 1; var done = function () { a.removeEventListener("timeupdate", done); a.__fix = 0; var t = a.__seek; a.__seek = null; try { a.currentTime = t != null ? t : 0; } catch (e) {} res(); };
        a.addEventListener("timeupdate", done); try { a.currentTime = 1e101; } catch (e) { a.__fix = 0; res(); }
      } else res();
    }
    if (a.readyState >= 1) fix(); else a.addEventListener("loadedmetadata", fix, { once: true });
    setTimeout(res, 3000);   // never block playback for long
  });
}
function playWhenReady(a) { return (a.__ready || Promise.resolve()).then(function () { return a.play(); }).catch(function () {}); }
function binPeaks(arr, n) {   // squeeze the levels measured while recording into n bars (0..1)
  if (!arr || arr.length < 2) return null;
  var out = [], mx = 0, per = arr.length / n;
  for (var i = 0; i < n; i++) { var a = Math.floor(i * per), b = Math.max(a + 1, Math.floor((i + 1) * per)), m = 0; for (var j = a; j < b && j < arr.length; j++) if (arr[j] > m) m = arr[j]; out.push(m); if (m > mx) mx = m; }
  mx = Math.max(mx, 0.15);   // a silent recording stays flat instead of being blown up
  return out.map(function (x) { return Math.min(1, x / mx); });
}
function peaksOf(blob, n) {   // real waveform of a received voice message: decode it and measure the loudness of each slice
  var AC = window.AudioContext || window.webkitAudioContext; if (!AC || !blob.arrayBuffer) return Promise.resolve(null);
  var c; try { c = new AC(); } catch (e) { return Promise.resolve(null); }
  return blob.arrayBuffer().then(function (buf) {
    return new Promise(function (ok, no) { var r = c.decodeAudioData(buf, ok, no); if (r && r.then) r.then(ok, no); });
  }).then(function (ab) {
    var d = ab.getChannelData(0), per = Math.max(1, Math.floor(d.length / n)), out = [], mx = 1e-6;
    for (var i = 0; i < n; i++) { var sum = 0, cnt = 0; for (var j = i * per; j < (i + 1) * per && j < d.length; j += 4) { sum += d[j] * d[j]; cnt++; } var r = Math.sqrt(sum / Math.max(1, cnt)); out.push(r); if (r > mx) mx = r; }
    return out.map(function (x) { return Math.sqrt(x / mx); });
  }).catch(function () { return null; }).then(function (r) { try { var p = c.close(); if (p && p.catch) p.catch(function () {}); } catch (e) {} return r; });
}
function closeCtx(v) { var c = v && v.ctx; if (!c) return; v.ctx = null; try { if (c.state !== "closed") { var p = c.close(); if (p && p.catch) p.catch(function () {}); } } catch (e) {} }
function recFree(v) {
  clearInterval(v.tick); clearTimeout(v.mt2);
  try { if (v.mr && v.mr.state !== "inactive") { v.mr.onstop = null; v.mr.stop(); } } catch (e) {}
  try { v.stream && v.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
  closeCtx(v);
  try { v.aud && v.aud.pause(); } catch (e) {}
}
function recCancel() { var v = vrec; if (!v) return; vrec = null; recFree(v); if (v.url) URL.revokeObjectURL(v.url); foot.classList.remove("rec"); }
function recUi(state) {
  var v = vrec; if (!v) return; v.state = state; rcMid.innerHTML = "";
  if (state === "rec") {
    el("span", "gcRd", rcMid); v.tEl = el("span", "gcRt", rcMid, "0:00"); var l = el("div", "gcRl", rcMid); v.lv = []; v.hist = [];
    for (var i = 0; i < 26; i++) { v.lv.push(el("i", "", l)); v.hist.push(0); }
    rcOk.innerHTML = IC.stop; rcOk.title = "Stop recording"; rcOk.setAttribute("aria-label", "Stop recording");
  } else {
    var pb = el("button", "gcVp", rcMid); pb.type = "button"; pb.innerHTML = IC.play; pb.setAttribute("aria-label", "Listen before sending");
    var wv = el("div", "gcVw", rcMid), bars = [], h = hash(String(v.t0));
    var rp = binPeaks(v.pk, 28); for (var k = 0; k < 28; k++) { var b = el("i", "", wv); b.style.height = rp ? (12 + rp[k] * 88) + "%" : (22 + Math.abs((h >>> (k % 24)) ^ (k * 37)) % 70) + "%"; bars.push(b); }
    v.tEl = el("span", "gcRt", rcMid, fmtT(v.dur));
    function ens() {
      if (!v.aud) {
        var a = v.aud = new Audio(v.url);
        a.ontimeupdate = function () { if (a.__fix) return; var p = Math.min(1, a.currentTime / (v.dur || 1)), n = Math.round(p * bars.length); bars.forEach(function (x, j) { x.classList.toggle("on", j < n); }); v.tEl.textContent = fmtT(a.currentTime); };
        a.onended = function () { pb.innerHTML = IC.play; bars.forEach(function (x) { x.classList.remove("on"); }); v.tEl.textContent = fmtT(v.dur); };
        a.onpause = function () { pb.innerHTML = IC.play; }; a.onplay = function () { pb.innerHTML = IC.pause; };
        seekable(a);
      }
      return v.aud;
    }
    function play(a) { if (vNow && vNow !== a) vNow.pause(); vNow = a; playWhenReady(a); }
    pb.onclick = function (e) { e.stopPropagation(); var a = ens(); if (a.paused) play(a); else a.pause(); };
    wv.onclick = function (e) { e.stopPropagation(); var a = ens(), r = wv.getBoundingClientRect(), t = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (v.dur || 1); if (a.__fix) a.__seek = t; else { try { a.currentTime = t; } catch (x) {} } if (a.paused) play(a); };
    rcOk.innerHTML = IC.send; rcOk.title = "Send the voice message"; rcOk.setAttribute("aria-label", "Send the voice message");
  }
}
function recMeter(v) {
  try {
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    v.pk = []; v.ctx = new AC(); var an = v.ctx.createAnalyser(); an.fftSize = 256; v.ctx.createMediaStreamSource(v.stream).connect(an); var d = new Uint8Array(an.fftSize);
    (function loop() {
      if (vrec !== v || v.state !== "rec") return;
      an.getByteTimeDomainData(d); var sum = 0; for (var i = 0; i < d.length; i++) { var x = (d[i] - 128) / 128; sum += x * x; }
      var lvl = Math.min(1, Math.sqrt(sum / d.length) * 5); v.pk.push(lvl); v.hist.push(lvl); v.hist.shift();
      v.lv.forEach(function (b, j) { b.style.height = (12 + v.hist[j] * 88) + "%"; });
      v.mt2 = setTimeout(loop, 90);
    })();
  } catch (e) {}
}
function recStart() {
  if (vrec) return; err("");
  if (!myId()) { err(ERR.needid); askProfile(); return; }
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)) { err("This browser cannot record voice messages."); return; }
  navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (stream) {
    var mt = pickMime(), mr;
    try { mr = new MediaRecorder(stream, mt ? { mimeType: mt, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 }); }
    catch (e) { try { mr = new MediaRecorder(stream); } catch (e2) { stream.getTracks().forEach(function (t) { t.stop(); }); err("This browser cannot record voice messages."); return; } }
    var v = vrec = { stream: stream, mr: mr, chunks: [], t0: Date.now(), dur: 0, state: "rec", mt: mr.mimeType || mt || "audio/webm", chat: cur };
    mr.ondataavailable = function (e) { if (e.data && e.data.size) v.chunks.push(e.data); };
    mr.onstop = function () {
      if (vrec !== v) return;
      if (!v.chunks.length) { recCancel(); err("Nothing was recorded. Check the microphone."); return; }
      v.blob = new Blob(v.chunks, { type: v.mt }); v.url = URL.createObjectURL(v.blob); recUi("rev");
    };
    foot.classList.add("rec"); recUi("rec"); mr.start(250); recMeter(v);
    v.tick = setInterval(function () { var t = (Date.now() - v.t0) / 1000; if (v.tEl && v.state === "rec") v.tEl.textContent = fmtT(t); if (t >= VMAX) recStop(); }, 200);
  }).catch(function () { err("Allow the microphone for this site to send voice messages."); });
}
function recStop() {
  var v = vrec; if (!v || v.state !== "rec") return;
  v.dur = (Date.now() - v.t0) / 1000;
  if (v.dur < 1) { recCancel(); toastMsg("Too short: hold on a little longer."); return; }
  v.state = "stopping"; clearInterval(v.tick); clearTimeout(v.mt2);
  try { v.mr.stop(); } catch (e) {}
  try { v.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
  closeCtx(v);
}
function recSend() {
  var v = vrec; if (!v || v.state !== "rev" || !v.blob) return;
  var base = (v.blob.type || v.mt || "audio/webm").split(";")[0], ext = /mp4|aac/.test(base) ? ".m4a" : /ogg/.test(base) ? ".ogg" : ".webm", d = new Date(), z = function (n) { return ("0" + n).slice(-2); };
  var name = "voice_" + Math.max(1, Math.round(v.dur)) + "s_" + d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + "-" + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds()) + ext, file;
  try { file = new File([v.blob], name, { type: base }); } catch (e) { file = v.blob; file.name = name; }
  recCancel(); sendFile(file);
}
micB.onclick = function (e) { e.stopPropagation(); recStart(); };
rcDel.onclick = function (e) { e.stopPropagation(); recCancel(); };
rcOk.onclick = function (e) { e.stopPropagation(); if (!vrec) return; if (vrec.state === "rec") recStop(); else recSend(); };
imgB.onclick = function (e) { e.stopPropagation(); if (!myId()) { err(ERR.needid); askProfile(); return; } imgIn.click(); };
imgIn.onchange = function () { sendFiles(imgIn.files); imgIn.value = ""; };
/* ---------- GIFs and stickers: KLIPY, searched through the Apps Script (the key stays there, answers are cached for everybody) ---------- */
var gp = el("div", "gcGp hidden"); thr.insertBefore(gp, foot);
var gpTop = el("div", "gcGpT", gp), gpIn = el("input", "gcGpQ", gpTop), gpX = el("button", "gcGpX", gpTop, "\u2715"), gpTb = el("div", "gcGpTabs", gp);
var gpGrid = el("div", "gcGpG", gp); el("div", "gcGpF", gp, "Powered by KLIPY");
var gpKind = "g", gpPage = 1, gpTok = 0, gpTimer = 0, gpMem = {}, gpTabB = {};
gpIn.type = "search"; gpIn.autocomplete = "off"; gpIn.setAttribute("aria-label", "Search"); gpX.type = "button"; gpX.setAttribute("aria-label", "Close");
[["s", "Stickers"], ["g", "GIFs"]].forEach(function (k) { var b = gpTabB[k[0]] = el("button", "", gpTb, k[1]); b.type = "button"; b.onclick = function (e) { e.stopPropagation(); gpKind = k[0]; gpPaint(); gpLoad(true); }; });
function gpPaint() { gpTabB.g.classList.toggle("on", gpKind === "g"); gpTabB.s.classList.toggle("on", gpKind === "s"); gpGrid.classList.toggle("s", gpKind === "s"); gpIn.placeholder = gpKind === "s" ? "Search stickers\u2026" : "Search GIFs\u2026"; }
function gpClose() { gp.classList.add("hidden"); clearTimeout(gpTimer); gpTok++; }
function gpOpen(k) {
  if (!gp.classList.contains("hidden") && gpKind === k) { gpClose(); return; }
  gpKind = k; gp.classList.remove("hidden"); gpIn.value = ""; gpPaint(); gpLoad(true); try { gpIn.focus(); } catch (e) {}
}
function gpMsg(txt, retry) {
  var d = el("div", "gcGpM", gpGrid, txt);
  if (retry) { d.appendChild(document.createElement("br")); var b = el("button", "", d, "Try again"); b.type = "button"; b.onclick = function () { d.remove(); gpLoad(false); }; }
  return d;
}
function gpLoad(fresh) {
  clearTimeout(gpTimer);
  if (fresh) { gpPage = 1; gpGrid.innerHTML = ""; }
  var q = gpIn.value.replace(/\s+/g, " ").replace(/^ | $/g, "").toLowerCase().slice(0, 50), kind = gpKind, page = gpPage, key = kind + "|" + q + "|" + page, tok = ++gpTok, wait = null;
  function show(r) {
    if (tok !== gpTok) return; if (wait) wait.remove();
    (r.m || []).forEach(function (it) {
      var b = el("button", "gcGpI", gpGrid); b.type = "button"; b.title = it.t || ""; var im = el("img", "", b); im.loading = "lazy"; im.alt = it.t || ""; im.referrerPolicy = "no-referrer"; im.src = it.p || it.u;
      b.onclick = function (e) { e.stopPropagation(); gpSend(it, kind); };
    });
    if (!gpGrid.children.length) gpMsg("Nothing found. Try another word.");
    else if (r.more) { var d = el("div", "gcGpM", gpGrid), mb = el("button", "", d, "More"); mb.type = "button"; mb.onclick = function () { d.remove(); gpPage = page + 1; gpLoad(false); }; }
  }
  if (gpMem[key]) { show(gpMem[key]); return; }
  wait = gpMsg("Loading\u2026");
  api({ gcgif: kind, q: q, page: page }).then(function (r) {
    if (tok !== gpTok) return;
    if (r && r.ok) { if (Object.keys(gpMem).length > 80) gpMem = {}; gpMem[key] = r; show(r); return; }
    wait.remove(); gpMsg(r && r.error === "nokey" ? "GIFs are not set up yet." : r && r.error === "busy" ? "Too many searches right now. Try again in a few minutes." : "Could not load. Try again.", !(r && r.error === "nokey"));
  }).catch(function () { if (tok !== gpTok) return; wait.remove(); gpMsg("No internet?", true); });
}
function gpSend(it, kind) {
  if (!it || !/^https:\/\/[^|\]\s]{8,600}$/.test(it.u || "")) return;
  var keep = ta.value; ta.value = "[[gif:" + it.u + "|" + kind + "]]"; gpClose();
  if (!gifRef(ta.value)) { ta.value = keep; toastMsg("That picture cannot be sent."); return; }
  send(); ta.value = keep; grow();   // like the AI answers: the message goes, what you were typing stays
}
gpIn.oninput = function () { clearTimeout(gpTimer); gpTimer = setTimeout(function () { gpLoad(true); }, 500); };   // wait until you stop typing: fewer KLIPY calls
gpIn.onkeydown = function (e) { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); gpLoad(true); } else if (e.key === "Escape") gpClose(); };
gpX.onclick = function (e) { e.stopPropagation(); gpClose(); };
stkB.onclick = function (e) { e.stopPropagation(); gpOpen("s"); };
gifB.onclick = function (e) { e.stopPropagation(); gpOpen("g"); };
function voiceEl(m) {
  var f = m.f, dur = +((/^voice_(\d+)s_/.exec(f.fn) || [])[1]) || 0, box = el("div", "gcVo");
  var pb = el("button", "gcVp", box); pb.type = "button"; pb.innerHTML = IC.play; pb.setAttribute("aria-label", "Play the voice message");
  var wv = el("div", "gcVw", box), bars = [], h = hash(f.fid || f.fn || "v");
  for (var i = 0; i < 30; i++) { var b = el("i", "", wv); b.style.height = (22 + Math.abs((h >>> (i % 24)) ^ (i * 37)) % 70) + "%"; bars.push(b); }
  var tm = el("span", "gcVt", box, fmtT(dur)), au = null, busy = false, ctl = { pause: function () { if (au) au.pause(); } };
  function applyBars(p) { bars.forEach(function (x, k) { if (p[k] != null) x.style.height = (12 + p[k] * 88) + "%"; }); }
  function paint(p) { var n = Math.round(p * bars.length); bars.forEach(function (x, k) { x.classList.toggle("on", k < n); }); }
  function mk(u) {
    au = new Audio(u);
    au.ontimeupdate = function () { if (au.__fix) return; var d = dur || au.duration || 1; paint(Math.min(1, au.currentTime / d)); tm.textContent = fmtT(au.currentTime); };
    au.onended = function () { paint(0); tm.textContent = fmtT(dur); if (vNow === ctl) vNow = null; };
    au.onpause = function () { pb.innerHTML = IC.play; }; au.onplay = function () { pb.innerHTML = IC.pause; };
    seekable(au); if (vPk[f.fid]) applyBars(vPk[f.fid]); return au;
  }
  function get() {
    if (au) return Promise.resolve(au); if (vUrl[f.fid]) return Promise.resolve(mk(vUrl[f.fid]));
    pb.classList.add("ld");
    return viaScript(f).then(function (u) { return fetch(u); }).then(function (r) { return r.blob(); }).then(function (bl) {
      var u2 = URL.createObjectURL(new Blob([bl], { type: vMime(f) })); vUrl[f.fid] = u2; pb.classList.remove("ld"); peaksOf(bl, bars.length).then(function (p) { if (p) { vPk[f.fid] = p; applyBars(p); } }); return mk(u2);
    }, function (e) { pb.classList.remove("ld"); throw e; });
  }
  function go(a) { if (vNow && vNow !== ctl) vNow.pause(); vNow = ctl; playWhenReady(a); }
  pb.onclick = function (e) { e.stopPropagation(); if (busy) return; busy = true; get().then(function (a) { busy = false; if (a.paused) go(a); else a.pause(); }).catch(function () { busy = false; pb.classList.remove("ld"); toastMsg("Could not load the voice message."); }); };
  wv.onclick = function (e) { e.stopPropagation(); var r = wv.getBoundingClientRect(), p = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); get().then(function (a) { var d = dur || a.duration; if (d && isFinite(d)) { if (a.__fix) a.__seek = p * d; else { try { a.currentTime = p * d; } catch (x) {} } } if (a.paused) go(a); }).catch(function () {}); };
  return box;
}
ta.addEventListener("paste", function (e) { var fl = e.clipboardData && e.clipboardData.files; if (fl && fl.length) { e.preventDefault(); sendFiles(fl); } });
panel.addEventListener("dragover", function (e) { if (e.dataTransfer && e.dataTransfer.types && Array.prototype.indexOf.call(e.dataTransfer.types, "Files") >= 0) e.preventDefault(); });
panel.addEventListener("drop", function (e) { if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) { e.preventDefault(); sendFiles(e.dataTransfer.files); } });
function grow() { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 120) + "px"; try { ckShow(); } catch (e) {} }
ta.addEventListener("input", grow);
ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } });
sendB.onclick = send;

/* ---------- open / close ---------- */
var ZSTEPS = [.25, .33, .5, .67, .75, .8, .9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5], DSYS = [1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 3, 3.5];
function zf() { return 1; }   // (no counter-zoom: the windows zoom together with the page, like normal page content)
function pinched() { var v = window.visualViewport; return !!(v && v.scale > 1.02); }   // pinch-zoom of the visible part (fingers)
function zoomed() { return pinched(); }
function VW() { return window.innerWidth * zf(); }   // the screen size as it would be at 100 % zoom
function VH() { return window.innerHeight * zf(); }
var lastZ = "";
setInterval(function () {   // zoom in/out does not always send an event, so the zoom state is checked a few times a second
  var v = window.visualViewport; if (!v) return;
  var k = v.scale.toFixed(3) + "|" + zf() + "|" + (v.scale > 1.02 ? Math.round(v.offsetLeft) + "," + Math.round(v.offsetTop) : "");
  if (k === lastZ) return; lastZ = k; try { if (isOpen) placePanel(); placeStack(); } catch (x) {}
}, 150);
function unz(e) { if (e) { e.style.transform = ""; e.style.transformOrigin = ""; } }
var box = null; try { box = JSON.parse(LS("gcBox") || "null"); } catch (e) {}
/* ---- dock: Chat sits as its own column beside Ask AI (page | Chat | Ask AI). Drag the top bar to the right edge, or tap the ⧉ button. ---- */
var full = LS("gcFull") === "1", FS_IN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>', FS_OUT = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
var dock = LS("gcDock") === "1", dockW = parseInt(LS("gcDw"), 10) || 360, snapOn = false, snapEl = null;
function dockOn() { return dock && !full && VW() >= 900; }
var pulling = false;
function dockWidth() { return Math.max(280, Math.min(dockW, Math.round(VW() * (pulling ? 1 : .5)))); }
function dockGeo() { var vw = VW(), vh = window.visualViewport && !zoomed() ? window.visualViewport.height : VH(); return window.kDockGeo ? window.kDockGeo() : { x0: vw - 4, y: 8, h: vh - 16 }; }
function tell() { window.kChatDockW = (isOpen && dockOn()) ? Math.min(dockWidth(), Math.round(VW() * .72)) + 8 : 0; if (window.kReserve) window.kReserve(); }   // the page makes room (and switches to its phone layout when it gets narrow)
function showSnap(on) {
  if (!snapEl) { snapEl = el("div", "", document.body); snapEl.id = "gcSnap"; }
  if (!on) { snapEl.style.display = "none"; return; }
  var g = dockGeo(), w = dockWidth(); snapEl.style.cssText = "display:block;left:" + Math.round(g.x0 - w) + "px;top:" + Math.round(g.y) + "px;width:" + w + "px;height:" + Math.round(g.h) + "px";
}
dockB.onclick = function () { snapGlide(); dock = !dock; LS("gcDock", dock ? "1" : null); placePanel(); tell(); };
fullB.onclick = function () { snapGlide(); full = !full; LS("gcFull", full ? "1" : null); placePanel(); tell(); };
window.addEventListener("kdock", function () { if (isOpen) placePanel(); });
function placePanel() { placePanel0(); unz(panel); }
function placePanel0() {   // docked: a full-height column left of Ask AI. Otherwise: default bottom right; once you move or resize it, your own box is kept (and always kept inside the screen, also when you zoom)
  var Z = zf(), vv = zoomed() ? null : window.visualViewport, vw = VW(), vh = vv ? vv.height : VH(), st = panel.style, dk = dockOn();
  panel.classList.toggle("gcDk", dk); dockB.style.display = vw >= 900 && !full ? "" : "none"; panel.classList.toggle("gcFs", full); fullB.innerHTML = full ? FS_OUT : FS_IN; fullB.title = full ? "Exit full screen" : "Full screen"; dockB.title = dk ? "Float this window" : "Dock beside the page";
  if (full) { st.left = "0px"; st.top = "0px"; st.width = vw + "px"; st.height = vh + "px"; st.right = "auto"; st.bottom = "auto"; st.maxHeight = "none"; return; }
  if (dk) {
    var g = dockGeo(), dw = dockWidth();
    st.left = Math.round(g.x0 - dw) + "px"; st.top = Math.round(g.y) + "px"; st.width = dw + "px"; st.height = Math.round(g.h) + "px"; st.right = "auto"; st.bottom = "auto"; st.maxHeight = "none"; return;
  }
  if (box) {
    var w = Math.max(260, Math.min(box.w, vw - 8)), h = Math.max(300, Math.min(box.h, vh - 8));
    st.left = Math.max(0, Math.min(box.x, vw - w)) + "px"; st.top = Math.max(0, Math.min(box.y, vh - h)) + "px"; st.width = w + "px"; st.height = h + "px"; st.right = "auto"; st.bottom = "auto"; st.maxHeight = "none";
  } else if (Z !== 1) {   // browser zoom: an explicit place in screen pixels
    var w2 = Math.min(380, vw - 16), h2 = Math.min(540, Math.round(vh * .74));
    st.left = (vw - w2 - 8) + "px"; st.top = (vh - h2 - 12) + "px"; st.width = w2 + "px"; st.height = h2 + "px"; st.right = "auto"; st.bottom = "auto"; st.maxHeight = "none";
  } else {
    st.left = "auto"; st.right = "8px"; st.top = "auto"; st.width = ""; st.height = ""; st.bottom = vv ? Math.max(12, window.innerHeight - vv.height - vv.offsetTop + 12) + "px" : "12px"; st.maxHeight = vv ? (vv.height - 24) + "px" : "";
  }
}
(function () {
  var drag = null;
  panel.addEventListener("pointerdown", function (e) {
    if (full) return;
    var t = e.target, d = t.classList && t.classList.contains("gcRz") ? t.dataset.d : (head.contains(t) && !(t.closest && t.closest("button")) ? "m" : null); if (!d) return;
    var r = panel.getBoundingClientRect(), b0 = { x: r.left, y: r.top, w: r.width, h: r.height }, dk = dockOn();
    drag = { d: d, sx: e.clientX, sy: e.clientY, r: b0, dk: dk, pre: box }; if (!dk) box = b0;
    try { panel.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault();
  });
  panel.addEventListener("pointermove", function (e) {
    if (!drag) return; var d = drag.d, dx = e.clientX - drag.sx, dy = e.clientY - drag.sy, r = drag.r, n = { x: r.x, y: r.y, w: r.w, h: r.h };
    if (drag.dk) {
      if (d === "w") { pulling = true; dockW = Math.max(280, Math.min(window.innerWidth, Math.round(r.w - dx))); placePanel(); tell(); }   // docked: only the edge facing the page stretches, and the page moves with it
      else if (d === "m" && Math.abs(dx) + Math.abs(dy) > 6) {   // pulled off the dock: floats again
        var vh0 = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        dock = false; LS("gcDock", null); drag.dk = false; drag.pre = box;
        box = { x: Math.max(0, e.clientX - 190), y: Math.max(0, e.clientY - 16), w: 380, h: Math.min(540, Math.round(vh0 * .74)) };
        drag.r = box; drag.sx = e.clientX; drag.sy = e.clientY; placePanel(); tell();
      }
      return;
    }
    if (d === "m") { n.x = r.x + dx; n.y = r.y + dy; snapOn = window.innerWidth >= 900 && e.clientX >= window.innerWidth - 22; showSnap(snapOn); }
    else { if (/e/.test(d)) n.w = r.w + dx; if (/s/.test(d)) n.h = r.h + dy; if (/w/.test(d)) { n.w = r.w - dx; n.x = r.x + dx; } if (/n/.test(d)) { n.h = r.h - dy; n.y = r.y + dy; }
      if (n.w < 260) { if (/w/.test(d)) n.x -= 260 - n.w; n.w = 260; } if (n.h < 300) { if (/n/.test(d)) n.y -= 300 - n.h; n.h = 300; } }
    box = n; placePanel();
  });
  function end() {
    if (!drag) return; var was = drag;
    drag = null;
    if (snapOn) { snapOn = false; showSnap(false); box = was.pre; LS("gcBox", box ? JSON.stringify(box) : null); dock = true; LS("gcDock", "1"); snapGlide(); placePanel(); tell(); return; }   // dropped on the right edge: docks, the old floating box is kept for later
    if (was.dk) { var toFull = pulling && dockW > window.innerWidth * .72; pulling = false; if (toFull) { dockW = Math.max(280, Math.round(was.r.w)); full = true; LS("gcFull", "1"); } snapGlide(); LS("gcDw", String(dockW)); placePanel(); tell(); return; }
    LS("gcBox", JSON.stringify(box));
  }
  panel.addEventListener("pointerup", end); panel.addEventListener("pointercancel", end);
  head.addEventListener("dblclick", function (e) { if (e.target.closest && e.target.closest("button")) return; box = null; LS("gcBox", null); snapGlide(); dock = false; LS("gcDock", null); full = false; LS("gcFull", null); placePanel(); tell(); });
})();
window.addEventListener("resize", function () { if (isOpen) { placePanel(); tell(); } });
function pinGroup() { LS("gcOn", "1"); if (hidden) { hidden = false; LS("gcHide", null); paintHeads(); } }   // the GROUP bubble stays (also in later sessions) once the group chat was opened, until it is removed with the ✕
/* ---------- iPhone-style open / close: the window grows out of the icon you tapped and shrinks back into it ---------- */
var lastTap = { el: null, x: 0, y: 0, t: 0 }, openFrom = null, panelAnim = null;
function noteTap(e) {
  var t = e.target; if (!t || !t.closest || panel.contains(t) || t.closest(".gcPop,#gcLB,.kwBox")) return;
  var b = t.closest("button,a,[role=button],[onclick],li,.gcHd,#gcStack") || t, r = b.getBoundingClientRect();
  if (!r.width || !r.height || r.width > 260 || r.height > 260) { lastTap = { el: null, x: e.clientX, y: e.clientY, t: Date.now() }; return; }   // a big area: just use the finger / mouse position
  lastTap = { el: b, x: r.left + r.width / 2, y: r.top + r.height / 2, t: Date.now() };
}
document.addEventListener("pointerdown", noteTap, true); document.addEventListener("click", noteTap, true);
function iconPoint(from) {   // where the icon is right now (viewport px); falls back to where it was, then to the bottom right corner
  try {
    if (from && from.el && from.el.isConnected) { var r = from.el.getBoundingClientRect(); if (r.width && r.height && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight) return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    if (from && from.x != null && from.y != null && (from.x || from.y)) return { x: from.x, y: from.y };
    var h = stack && stack.firstElementChild; if (h && stack.style.display !== "none") { var q = h.getBoundingClientRect(); if (q.width) return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }
  } catch (e) {}
  return { x: innerWidth - 36, y: innerHeight - 36 };
}
function animPanel(opening, pt, done) {
  if (panelAnim) { try { panelAnim.cancel(); } catch (e) {} panelAnim = null; }
  try { panel.getAnimations().forEach(function (x) { x.cancel(); }); } catch (e) {}   // never leave an old finished animation holding the window invisible
  if (!panel.animate || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) { if (done) done(); return; }
  var r = panel.getBoundingClientRect(); if (!r.width || !r.height) { if (done) done(); return; }
  var dx = pt.x - (r.left + r.width / 2), dy = pt.y - (r.top + r.height / 2), sc = Math.max(.05, Math.min(.2, 52 / Math.max(r.width, r.height)));
  var T0 = "translate(" + dx + "px," + dy + "px) scale(" + sc + ")", fr;
  fr = opening ? [{ transform: T0, opacity: 0 }, { opacity: 1, offset: .3 }, { transform: "none", opacity: 1 }]
               : [{ transform: "none", opacity: 1 }, { opacity: 1, offset: .6 }, { transform: T0, opacity: 0 }];
  panel.style.willChange = "transform,opacity"; if (!opening) panel.style.pointerEvents = "none";
  var a = panel.animate(fr, { duration: opening ? 380 : 280, easing: opening ? "cubic-bezier(.2,.85,.25,1)" : "cubic-bezier(.5,0,.75,.2)", fill: opening ? "none" : "forwards" });
  panelAnim = a;
  a.onfinish = function () { if (panelAnim === a) panelAnim = null; panel.style.willChange = ""; panel.style.pointerEvents = ""; if (done) done(); try { a.cancel(); } catch (e) {} };   // hide first, THEN drop the animation, so the held end state can never come back
}
function open(quick) {
  var wasOpen = isOpen;
  if (!wasOpen) openFrom = (Date.now() - lastTap.t < 1500) ? { el: lastTap.el, x: lastTap.x, y: lastTap.y } : null;
  isOpen = true; placePanel(); tell(); panel.style.display = "flex"; placePanel(); refreshStack(); err(""); if (view === "thread") showThread(cur); else showList();
  if (!wasOpen && quick !== true) animPanel(true, iconPoint(openFrom));
  idle = 0; poll();
  if (!(window.matchMedia && matchMedia("(pointer:coarse)").matches)) setTimeout(function () { ta.focus(); }, 40);
}
function close(quick) {
  if (!isOpen) return;
  recCancel(); isOpen = false; tell(); refreshStack(); placeStack(); paintBadges(); schedule();
  if (quick === true) { try { panel.getAnimations().forEach(function (x) { x.cancel(); }); } catch (e) {} panel.style.display = "none"; return; }
  animPanel(false, iconPoint(openFrom), function () { if (!isOpen) panel.style.display = "none"; });
}
closeB.onclick = close;
document.addEventListener("keydown", function (e) { if (e.key === "Escape") { var lb = document.getElementById("gcLB"); if (lb) lb.remove(); else if (isOpen) close(); } });
if (window.visualViewport) { visualViewport.addEventListener("resize", function () { if (isOpen) placePanel(); placeStack(); }); visualViewport.addEventListener("scroll", function () { if (zoomed()) { if (isOpen) placePanel(); placeStack(); } }); }
function show() { hidden = false; if (!isOpen) paintHeads(); }   // only for this page view: a new message shows the bubble, it is not remembered until the chat is opened

/* ---------- the chat bubbles: group + friends, stacked. Drag the stack anywhere (snaps to an edge); drop a bubble on the ✕ to remove it ---------- */
function refreshStack() { stack.style.display = isOpen || !stack.children.length ? "none" : "flex"; }
function paintHeads() {
  stack.innerHTML = "";
  (hidden ? [] : ["g"]).concat(aiHead ? ["ai"] : []).concat(myId() ? heads : []).forEach(function (h) {
    var d = el("div", "gcHd" + (h === "g" ? "" : " dm"), stack); d.dataset.h = h;
    if (h === "g") { var a = el("div", "gcA", d), im = el("img", "", a); im.draggable = false; im.alt = ""; im.src = GC_ICON || GROUP_SVG; } else if (h === "ai") { aiAv(d, 0); d.title = "Ask AI"; } else avEl(d, conv(h).name, "p" + h, "", 0, 0, h);
    el("span", "gcB", d);
  });
  refreshStack(); paintBadges(); placeStack();
}
function clampY(y) { return Math.max(70, Math.min(VH() - stack.offsetHeight - 100, y)); }
function placeStack(animate) {
  if (animate) stack.classList.add("snap");
  stack.style.left = (pos.s === "l" ? 8 : VW() - (window.kRightW || 0) - (stack.offsetWidth || BALL) - 8) + "px";   // right side: stays left of the docked windows
  stack.style.top = clampY(pos.y * VH()) + "px";
  if (animate) setTimeout(function () { stack.classList.remove("snap"); }, 260);
  unz(stack);
}
window.addEventListener("resize", function () { placeStack(); });
window.addEventListener("kdock", function () { placeStack(); });
function dismiss(h) {
  if (h === "ai") { aiHead = false; LS("gcAiHead", null); paintHeads(); toastMsg("Ask AI bubble hidden. It comes back when you open Ask AI from Chats."); return; }
  if (h === "g") { hidden = true; LS("gcHide", "1"); LS("gcOn", null); seen = last; LS("gcSeen", String(seen)); }
  else { heads = heads.filter(function (x) { return x !== h; }); saveHeads(); if (dmc[h]) { dmSeen[h] = dmc[h].last; saveSeen(); pushSeen(h, dmSeen[h]); } }
  paintHeads(); toastMsg((h === "g" ? "Group chat" : (conv(h).name || "This chat")) + " bubble hidden. It comes back when someone writes.");
}
(function () {
  var sx = 0, sy = 0, ox = 0, oy = 0, moved = false, down = false, dh = null;
  function overCross(h) { var a = h.getBoundingClientRect(), b = cross.getBoundingClientRect(), dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2); return Math.sqrt(dx * dx + dy * dy) < 75; }
  stack.addEventListener("pointerdown", function (e) { var h = e.target.closest && e.target.closest(".gcHd"); if (!h) return; down = true; moved = false; dh = h; sx = e.clientX; sy = e.clientY; var r = stack.getBoundingClientRect(); ox = e.clientX - r.left; oy = e.clientY - r.top; try { stack.setPointerCapture(e.pointerId); } catch (x) {} });
  stack.addEventListener("pointermove", function (e) {
    if (!down) return;
    if (!moved && Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 8) { moved = true; stack.style.transform = ""; stack.classList.remove("snap"); dh.classList.add("drag"); stack.classList.add("dragging"); cross.style.display = "block"; }
    if (!moved) return;
    stack.style.left = Math.max(0, Math.min(window.innerWidth - (stack.offsetWidth || BALL), e.clientX - ox)) + "px"; stack.style.top = Math.max(0, Math.min(window.innerHeight - stack.offsetHeight, e.clientY - oy)) + "px";
    var n = overCross(dh); cross.classList.toggle("near", n); dh.classList.toggle("near", n);
  });
  function end() {
    if (!down) return; down = false; var h = dh; dh = null;
    if (!moved) { if (h.dataset.h === "ai") openAskWindow(); else openChat(h.dataset.h); return; }
    stack.classList.remove("dragging"); var n = overCross(h); h.classList.remove("drag", "near"); cross.classList.remove("near"); cross.style.display = "none";
    if (n) { dismiss(h.dataset.h); placeStack(); return; }
    var r = stack.getBoundingClientRect(); pos = { s: r.left + r.width / 2 < window.innerWidth / 2 ? "l" : "r", y: r.top / window.innerHeight }; LS("gcPos", JSON.stringify(pos)); placeStack(true);
  }
  stack.addEventListener("pointerup", end); stack.addEventListener("pointercancel", end);
})();

heads.forEach(function (h) { conv(h); }); paintHeads();
window.__groupChat = { open: function (q, r) { if (r) adoptRect(r); view = "list"; if (isOpen) showList(); else open(q === true); }, close: close, show: show, toggle: function () { if (isOpen) close(); else { view = "list"; open(); } }, unread: function () { return unread; }, isOpen: function () { return isOpen; } };
setTimeout(poll, 2500);

/* ---------- the chat follows the profile (top right): logging out, or switching to another ID, clears everything of the old person ---------- */
window.__gcWhere = function () { return isOpen ? "Chat" : ""; };   // for the visitor tracker (the "Where" list in Admin): "Chat" while the chat panel is open
function chatReset() {
  LS("gcAs", null); LS("gcId", null); LS("gcHeads", null);
  heads = []; dmc = {}; dmSeen = {}; peerSeen = {}; dmSv = ""; dmLast = 0; dmOwner = ""; dmErr = ""; newOpen = false; mine = []; mineK = "";
  cur = "g"; showMedia = false; thr.style.display = "none";
  try { paintHeads(); } catch (e) {}
  if (isOpen) showList(); else { view = "list"; }
  paintWho(); updateHead(); paintBadges(); if (isOpen) renderInbox();
  idle = 0; clearTimeout(tm); poll();
}
var profLast = LS("gcProf") || profId(), profNext = "", profN = 0;
function chatRefresh() { newOpen = false; paintWho(); try { paintHeads(); } catch (e) {} updateHead(); paintBadges(); if (isOpen && view === "list") renderInbox(); idle = 0; clearTimeout(tm); poll(); }
function profApply(p) {
  var was = profLast; profLast = p; profNext = ""; profN = 0; LS("gcProf", p || null);
  if (was) chatReset();   // an ID went away or became another ID
  else if (p) chatRefresh();   // guest -> logged in (profile box, chat button, anywhere): the chat just follows it
}
document.addEventListener("askid", function () { var p = profId(); if (p !== profLast) profApply(p); });   // the profile announces every change itself
setInterval(function () {   // safety net if no event arrives
  var p = profId();
  if (p === profLast) { profNext = ""; profN = 0; return; }
  if (p !== profNext) { profNext = p; profN = 1; return; }
  if (++profN < (p ? 2 : 3)) return;
  profApply(p);
}, 1500);
if (profLast) LS("gcProf", profLast);
})();