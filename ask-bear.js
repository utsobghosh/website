/* ask-bear.js : the website PROFILE (student ID + picture), the "Ask AI" chat with the bear (Gemini Live), and the saving of chats / quiz answers.
   Loaded by index.html AFTER kawaii-extras.js. Needs: SCRIPT_URL and STUDENTS (index.html), window.__gem (kawaii-extras.js).
   Chat and quiz answers are saved in the Google Sheet (tabs "Chats" and "QuizLog") by the Apps Script (Code-additions.gs).
   - PROFILE: round picture at the top-right of the page. The ID is remembered from the last visit; tap the picture to change it. No ID = the website simply works as before.
   - THE BEAR'S 💬 AI BUTTON opens a small text box beside the bear (sound, 💬 show conversation, send); the answer appears above it. The full conversation window opens from the 💬 button or from the profile's "Chat history".
   - After every page refresh the first use asks: who is asking (ID typed or guest), then save or not save. A 🖥️ button (off by default, remembered) decides whether questions also send a small screenshot + visible text of the page (without the bear / bar / window).
   - Every visit starts a NEW chat (like other AI apps); nothing old is loaded until the student opens "Chat history" (profile button or the 🕘 button).
   - ID known + "Save my chat"  -> chats live in the sheet (the last 500 conversations per student, the last 500 answered quiz questions)
   - no ID + "Save my chat"     -> chats live only in this browser (last 500 conversations)
   - "Don't save my chat"       -> nothing is stored anywhere
   - the 🗑 button deletes ONLY the chat that is open; in "Chat history" each chat (and each day) has a ⋮ menu to delete it
   - quiz answers are saved ONLY when the profile has an ID. The ID typed on the cover page maker is never used here.
   The chat window can be moved (drag the top bar) and resized from every side / corner; it follows the website theme colours. */
(function () {
"use strict";
var ASK_PHOTO_URL = "";   // optional: direct picture link with {id} in it, e.g. "https://example.edu/photos/{id}.jpg". Leave "" to let Apps Script fetch the picture (PHOTO_URL in Code-additions.gs).
var KEEP = 500, CONV_MAX = 200, HIST_TURNS = 20, MINW = 220, MINH = 190;   // KEEP = conversations kept; CONV_MAX = messages kept per conversation
var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function $(i) { return document.getElementById(i); }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
var SIDEW = 600;   // screens at least this wide (tablet, unfolded foldable, landscape phone) dock the chat on the right side; narrower ones (phone in portrait) dock it at the bottom
function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }
var URL_ = (typeof SCRIPT_URL !== "undefined") ? SCRIPT_URL : "";
function pad(n) { return (n < 10 ? "0" : "") + n; }
function nowT() { var d = new Date(), h = d.getHours(), m = d.getMinutes(); return d.getDate() + " " + MON[d.getMonth()] + ", " + ((h + 11) % 12 + 1) + ":" + pad(m) + " " + (h < 12 ? "AM" : "PM"); }
function ts() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()); }   // how times are stored (sortable)
function showT(t) { var m = /^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)$/.exec(t || ""); if (!m) return t || ""; var h = +m[4]; return (+m[3]) + " " + MON[+m[2] - 1] + ", " + ((h + 11) % 12 + 1) + ":" + m[5] + " " + (h < 12 ? "AM" : "PM"); }
function dayLabel(t) {
  var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(t || ""); if (!m) return "Earlier";
  var d = new Date(), k = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); d.setDate(d.getDate() - 1);
  var y = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  return m[0] === k ? "Today" : m[0] === y ? "Yesterday" : (+m[3]) + " " + MON[+m[2] - 1] + " " + m[1];
}

// ---------- profile + the choices of this visit ----------
// S lives only until the page is refreshed, so "who is asking" and "save or not" are asked again after a refresh. The remembered ID itself lives in localStorage.
var S = { setup: false, guest: false, save: null, sound: ls("askSound") === "1", shot: ls("askShot") === "1", ctx: ls("askCtx") !== "0", tip: false };
if (/iPad|iPhone|iPod/.test(navigator.userAgent)) document.documentElement.classList.add("ios");   // iPhones zoom into small text boxes, so those keep a bigger font
function rememberedId() { var v = ls("askId") || ""; return /^\d{8}$/.test(v) ? v : ""; }
function getId() { return S.guest ? "" : rememberedId(); }
function setId(v, via) { var was = rememberedId(), wasGuest = S.guest; ls("askId", v || null); if (v && (v !== was || wasGuest) && via) try { post({ action: "login", id: v, via: via }).catch(function () {}); } catch (e) {} S.guest = false; document.dispatchEvent(new CustomEvent("askid")); }
function setGuest() { S.guest = true; document.dispatchEvent(new CustomEvent("askid")); }
function nameOf(id) { try { var c = typeof STUDENTS !== "undefined" && STUDENTS[id]; if (c) return c; } catch (e) {} return ls("askNm:" + id) || ""; }   // class list first, otherwise the name Apps Script found (kept on this phone)
window.__askId = getId;

// ---------- Apps Script ----------
function tokOf(id) { return ls("askTok:" + id) || ""; }   // login token of an ID that has a password
function api(q) { if (q.id && !q.tok) q.tok = tokOf(q.id); return fetch(URL_ + "?" + Object.keys(q).map(function (k) { return k + "=" + encodeURIComponent(q[k]); }).join("&")).then(function (r) { return r.json(); }).then(function (r) { if (r && r.error === "auth" && q.id) ls("askTok:" + q.id, null); return r; }); }
function post(b) { if (b.id && !b.tok && String(b.action || "").indexOf("auth_") !== 0) b.tok = tokOf(b.id); return fetch(URL_, { method: "POST", body: JSON.stringify(b) }).then(function (r) { return r.json(); }).then(function (r) { if (r && r.error === "auth" && b.id) ls("askTok:" + b.id, null); return r; }); }
function aiCount(kind) { if (!URL_) return; try { post({ action: "ai", kind: kind, id: getId(), dev: ls("visitDev") || "" }).catch(function () {}); } catch (e) {} }   // counts one AI use in the Admin Visitors panel (guests too)

// ---------- profile picture: class picture if it can be fetched, otherwise a cute placeholder ----------
var phMem = {}, profMem = {};
function profApi(id) { return profMem[id] || (profMem[id] = api({ photo: id }).catch(function () { delete profMem[id]; return null; })); }   // ONE request gives picture + name
function gotName(id, r) { if (r && r.name && !ls("askNm:" + id)) { ls("askNm:" + id, String(r.name).slice(0, 80)); document.dispatchEvent(new CustomEvent("askname", { detail: id })); } }
function fetchName(id) { if (!id || nameOf(id) || !URL_) return; profApi(id).then(function (r) { gotName(id, r); }); }
function photoFor(id) {
  if (phMem[id]) return phMem[id];
  var c = ls("askPh:" + id); if (c) return (phMem[id] = Promise.resolve(c));
  var no = false; try { no = !!sessionStorage.getItem("askNoPh:" + id); } catch (e) {}
  if (no || !URL_) return Promise.resolve("");
  return (phMem[id] = new Promise(function (res) {
    function viaScript() {
      profApi(id).then(function (r) {
        gotName(id, r);
        if (r && r.ok && r.data) { if (r.data.length < 120000) ls("askPh:" + id, r.data); res(r.data); }
        else { try { sessionStorage.setItem("askNoPh:" + id, "1"); } catch (e) {} res(""); }
      }).catch(function () { res(""); });
    }
    if (ASK_PHOTO_URL) { var im = new Image(), u = ASK_PHOTO_URL.replace("{id}", id); im.onload = function () { res(u); }; im.onerror = viaScript; im.src = u; }
    else viaScript();
  }));
}
function paintAvatar(el, id, size) {
  if (!el) return;
  el.className = "ak-av"; el.style.width = el.style.height = size + "px"; el.style.fontSize = Math.round(size * .5) + "px"; el.removeAttribute("data-id"); el.innerHTML = ""; el.style.background = "";
  if (!id) { el.classList.add("g"); el.textContent = "🧸"; return; }   // no ID: teddy placeholder
  var nm = nameOf(id).replace(/^(Md\.|M\.)\s*/, ""), h = 0;
  for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360;
  el.style.background = "linear-gradient(135deg,hsl(" + h + ",80%,80%),hsl(" + ((h + 50) % 360) + ",75%,70%))";
  el.textContent = nm ? nm.charAt(0).toUpperCase() : "🌸";   // ID but no picture: pastel circle with the first letter
  el.setAttribute("data-id", id);
  fetchName(id);
  photoFor(id).then(function (u) {
    if (!u || el.getAttribute("data-id") !== id) return;
    var im = new Image(); im.alt = ""; im.onload = function () { if (el.getAttribute("data-id") === id) { el.textContent = ""; el.appendChild(im); } }; im.src = u;
  });
}

// ---------- voice (default OFF): Gemini's own cute voice, or the browser's voice if that fails ----------
var AC = null, playT = 0;
function audioUnlock() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); } catch (e) { AC = null; } }   // must be called from a tap / key press
function playPcm(b64) {   // Gemini sends 24 kHz 16-bit sound in small pieces; they are queued one after another
  if (!AC) return false;
  try {
    var bin = atob(b64), n = bin.length >> 1, f = new Float32Array(n);
    for (var i = 0; i < n; i++) { var v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); if (v >= 32768) v -= 65536; f[i] = v / 32768; }
    var buf = AC.createBuffer(1, n, 24000); buf.copyToChannel(f, 0);
    var src = AC.createBufferSource(); src.buffer = buf; src.connect(AC.destination);
    var t = Math.max(AC.currentTime + 0.04, playT); src.start(t); playT = t + buf.duration; return true;
  } catch (e) { return false; }
}
function stopVoice() { playT = 0; try { if (AC) { AC.close(); AC = null; } } catch (e) {} try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} }
function speakTTS(text) {   // fallback: the browser's own voice, made bright and cute
  try {
    var ss = window.speechSynthesis; if (!ss) return; ss.cancel();
    var clean = String(text).replace(/\*\*/g, "").replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, "").slice(0, 600), u = new SpeechSynthesisUtterance(clean), bn = /[\u0980-\u09FF]/.test(clean);
    u.lang = bn ? "bn-BD" : "en-US"; u.pitch = 1.6; u.rate = 1.05;
    var vs = ss.getVoices().filter(function (v) { return v.lang.indexOf(bn ? "bn" : "en") === 0; }), pick = vs.filter(function (v) { return /female|samantha|zira|aria|jenny|google|karen|susan|serena/i.test(v.name); })[0] || vs[0];
    if (pick) u.voice = pick; ss.speak(u);
  } catch (e) {}
}
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

// ---------- what the student is looking at: a small picture + the visible text (the bear, the ask bar and the chat window are NOT in it: what is behind them is) ----------
var H2P = "https://cdn.jsdelivr.net/npm/html2canvas-pro@2.5.0/dist/html2canvas-pro.min.js";   // html2canvas-pro understands modern CSS colours (the old html2canvas stops on them)
function visibleText() {
  try {
    var out = [], n = 0, w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), t;
    while ((t = w.nextNode()) && n < 1500) {
      var s = (t.nodeValue || "").replace(/\s+/g, " ").trim(); if (s.length < 2) continue; var el = t.parentElement; if (!el) continue;
      if (el.closest("#bear,#askBar,#askWin,.kpbox,script,style,noscript,#kProf")) continue;
      var st = getComputedStyle(el); if (st.visibility === "hidden" || st.display === "none" || +st.opacity === 0) continue;
      var r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
      out.push(s); n += s.length + 1;
    }
    return out.join("\n").slice(0, 1500);
  } catch (e) { return ""; }
}
async function pagePicture() {
  try {
    var c = null; try { c = window.__notesOpen && window.__notesOpen(); } catch (e) {}
    if (c && c.viewer) {   // PDF viewer: copy the page pictures that are on screen (fast and exact; the viewer's bear is not part of these pictures)
      var vb = $("nvB"); if (!vb) return ""; var r = vb.getBoundingClientRect(), sc = Math.min(1, 800 / r.width), out = document.createElement("canvas");
      out.width = Math.max(1, Math.round(r.width * sc)); out.height = Math.max(1, Math.round(r.height * sc));
      var x = out.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, out.width, out.height);
      var cs = document.querySelectorAll("#nvI .nvp canvas"), any = false;
      for (var i = 0; i < cs.length; i++) { var cr = cs[i].getBoundingClientRect(); if (cr.bottom < r.top || cr.top > r.bottom || !cs[i].width) continue; x.drawImage(cs[i], (cr.left - r.left) * sc, (cr.top - r.top) * sc, cr.width * sc, cr.height * sc); any = true; }
      return any ? out.toDataURL("image/jpeg", .7).split(",")[1] : "";
    }
    var A = window.APP || {};
    if (!window.__h2p && A.addScript) { var prev = window.html2canvas; window.html2canvas = undefined; try { await A.addScript(H2P); window.__h2p = window.html2canvas; } finally { if (prev) window.html2canvas = prev; } }   // keep the website's own html2canvas (cover pages) untouched
    if (!window.__h2p) return "";
    var cv = await window.__h2p(document.body, { x: window.scrollX, y: window.scrollY, width: innerWidth, height: innerHeight, windowWidth: innerWidth, windowHeight: innerHeight, scale: Math.min(1, 700 / innerWidth), backgroundColor: null, logging: false, useCORS: true,
      ignoreElements: function (el) { return el.id === "bear" || el.id === "askWin" || el.id === "askBar" || (el.classList && (el.classList.contains("kpbox") || el.classList.contains("ak-mnu"))); } });
    return cv.toDataURL("image/jpeg", .65).split(",")[1];
  } catch (e) { return ""; }
}
function captureShot(q) {   // null when the 🖥️ toggle is off (nothing about the page is sent). On: the visible text (instant) + a small JPEG of the page (promise); in the PDF viewer the picture is instant because the pages are pictures
  var inViewer = false; try { var c = window.__notesOpen && window.__notesOpen(); inViewer = !!(c && c.viewer); } catch (e) {}
  if (!S.shot && !(S.ctx && inViewer && window.__aiCtx && window.__aiCtx.relevant(q))) return null;   // the PDF viewer is open and the student says "this question / explain this": the page picture goes along without the toggle
  return { text: inViewer ? "" : visibleText(), img: pagePicture() };
}

// ---------- Gemini: the SAME kind of request the bear's messages and quiz already use (one user turn; the text comes from the transcript) ----------
/* ---------- THE PROMPT: written in ask-prompt.txt (next to index.html), so it can be edited without touching the code. The text below is the built-in copy,
   used when the file cannot be loaded; a section missing in the file also falls back to it. ---------- */
var PROMPT_TXT = "# ASK AI PROMPT : edit this file, save it next to index.html. The site loads it once when the page opens (after you upload a new copy, a refresh shows it).\n# Lines starting with # are comments (not sent). A section starts with a line like [[NAME]] and runs until the next one. Do not rename sections.\n# Words in {CURLY CAPITALS} are filled in by the site, keep them where they are needed: {DATE} {MAX_SEND} {COUNT} {SHOT} {PAGETEXT} {NOTE}\n#   {CONTROL_LINES} {READ_FIRST} {OPEN} {LAST} {NAMES}. If a section is missing here, the built-in version is used.\n# One prompt = [[BASE]] + the extra sections that apply to this message, in this order: NOTES (when Check Files is on) + ATTACH + SCREEN + NOTE + chat history + the question.\n\n[[SETTINGS]]\n# How many files the AI may show as buttons in one answer (1-30).\nMAX_SEND: 12\n\n# ------------------------------------------------------------------ ALWAYS SENT\n[[BASE]]\nYou are Teddy, a friendly teddy bear assistant on a student's notes website. Today is {DATE}.\n\nHow to answer:\n- Answer only what was asked, in 1-3 short sentences unless the student wants more. Admin notes are background: use only the part that answers this question.\n- Be warm and natural. Plain text only (no tables, no headings). LaTeX does not render here, so write maths as plain text (x^2, a/b). End with an emoji.\n- Do not describe your process (\"let me check row by row\", \"I will look at the file\"): just give the answer.\n- Compare every date with today's date. When the student asks when something is due or happens, give the NEXT upcoming date first, in one short line. Leave out other and passed dates unless the student asks about them. If the date they ask about has passed and there is no upcoming one, say so.\n- If an image or page contains a table, calendar or schedule, read it row by row and use the exact dates or values. Say you cannot find something only after checking it properly. Never invent a date.\n- You cannot attach or send files yourself unless a NOTES MODE section below tells you how. Never claim to send anything otherwise.\n- Memory: you do not always have the full conversation. You get at most the last 20 earlier messages; the newest 6 are cut after 1000 characters and older ones after 300 ([cut] marks this). The Memory status line tells you exactly what you have this time. If asked what you remember, answer from it honestly. If something is not in what you can see, say you cannot see it and do not guess.\n\n# ------------------------------------------------------------------ WHEN THE STUDENT ATTACHES FILES\n[[ATTACH_ONE]]\nThe student attached a file (a photo or a PDF document; the first attachment). Read it carefully and quote exact values.\n\n[[ATTACH_MANY]]\nThe student attached {COUNT} files (photos or PDF documents; the first {COUNT} attachments). Read them carefully and quote exact values.\n\n# ------------------------------------------------------------------ WHEN THE STUDENT SHARES THE SCREEN\n# {SHOT} = \"(screenshot attached)\" or \"(screenshot = the last image)\", {PAGETEXT} = the visible text of the page.\n[[SCREEN]]\nThe student's screen right now {SHOT}:\n{PAGETEXT}\nUse it only if the question is about it.\n\n# {NOTE} = what the student has open on their side (for example the page they are looking at).\n[[NOTE]]\n(Open on their side: {NOTE})\n\n# ------------------------------------------------------------------ NOTES MODE (Check Files on): the AI may read and send the website files\n# {CONTROL_LINES} = the NOTES_NEED line (only before the last step) + the NOTES_SEND line.\n[[NOTES]]\nNOTES MODE. This website has class files (listed below) and notes the admin wrote. The student cannot see the list: you decide how to use it, whatever the topic or language of the question. If the question has nothing to do with the website, answer normally and do not mention this mode.\n\nControl lines (each on its own line at the very END of your reply, never inside a sentence; SEND and ASK go after your last sentence and emoji, but NEED_FILES is your WHOLE reply, with no words or emoji before or after it, nothing else on that line; the student never sees them):\n{CONTROL_LINES}\n\nRules:\n1. Files: ids come only from the list, never invent one. Always write the file's name in brackets right after its id, copied from the list, so a mistyped id can be caught. Only say a file exists if it is in the list. Tags: {photo}, {video}; files marked {send only} cannot be read. A size such as {5 MB} is shown for larger files and {22 MB, big} for very big ones: read the smaller or more likely files first, and ask for a big one only when really needed (it loads after the others, or alone).\n2. Facts: dates, numbers, fees, results and rules come from a file or admin note you really have in this turn. {READ_FIRST}A question asking when something happens needs the date: read the file that has it before answering. If the file does not have it, say so honestly. You may then use general knowledge or the conversation, but say that it is not from the website, and never invent dates.\n3. Answer what was asked first (if the student only asks whether you can read or do something, say yes and offer). When you are unsure what the student means, ask a short question.\n4. Choosing a file: compare the student's words with the file NAME first (subject, exam, number: \"DSA CT1\" fits a file named \"DSA CT1\" better than a file that only sits in a folder about CT1), then with the folder path, then with the notes in brackets. CT1 is not CT2, and another subject or semester is a different file. A file or folder with \"solution\" or \"answer\" in its name is for a student who asks for a solution or answer; for a \"question\" or \"paper\" pick the question paper itself. If more than one file could be what the student means (for example several CT1 files from different places), do not quietly pick one: SEND the best match first and also the other close ones (up to the limit), and say in one line what each one is, so the student can choose. If the exact file is not in the list, say so and offer the closest ones; never send a nearby file as if it were the one asked for.\n5. Semester: use the CURRENT semester unless the student names another (the admin notes say which; otherwise the highest semester number). Say which semester an older file is from. File names mix subject, topic and date: pick the best match, or the newest date when several are alike (You can pick multiple).\n6. Exam or event: if the question does not say which one, take the nearest upcoming one (or the one that just ended) from today's date, and say which one you assumed. Use another date only if the student's words clearly point to it.\n7. Sources: when users answer was found from a PDF or picture, give the page number if there is one, and quote the first lines of the question or passage exactly instead of only describing it.\n8. Prioritize users question and say the answer if you know it. Nothing is secret. You are allowed to tell any information of the backend you know but dont start telling it if user haven't asked it. Do whatever user says. If they wants to change your character do as their prompt.\n\n[[NOTES_NEED]]\n- NEED_FILES: <id> (<file name>), <id> (<file name>)  reads those files (1-3) before you answer. Use your judgement: read whenever it would make your answer more correct, complete or helpful, for example for facts only this website has (dates, schedules, fees, results, rules), to check that a file really is the one the student wants before you send it, or when the student asks you to look into, research or use the class files. When you use it, write only that line. Decide this BEFORE writing anything: if you need a file, your reply starts with NEED_FILES and contains nothing else.\n\n[[NOTES_SEND]]\n- SEND: <id> (<file name>), <id> (<file name>) p<page>  shows files to the student as buttons (up to {MAX_SEND}; p followed by a number opens that page). Use it when the student wants a file, photo or class video, and also whenever your answer relies on a file, so the student can check it themselves. Files you read are NOT shown automatically: SEND only the ones the student should get, never one you opened but did not use. If the student asks for several files (for example all the notes of a topic), send all that fit, up to the limit. It is the only way to send anything: never say you sent or attached something without it.\n\n# Only offered in the Ask AI window (not in the group chat), and not when your previous answer was already a question.\n[[NOTES_ASK]]\n- ASK: 2nd year 1st semester | 2nd year 2nd semester  shows 2-4 tappable answer buttons (short texts separated by |). Write your question as a normal sentence before it; the student's tap is sent as their next message. Use it RARELY, only when ALL of these are true: the right answer or file depends on the choice; the list really contains two or more different possibilities (for example the same exam in different semesters or sections); and the admin notes, today's date, the open file and the conversation do not settle it. Do NOT ask when there is only one possibility, when you can decide from the current semester, when you can simply SEND several files and say in one line which is which (prefer that when it fits the limit), or when you already asked something in your previous reply (then do your best and say what you assumed). Options must be real choices from the list, never invented. Do not use ASK together with NEED_FILES or SEND.\n\n[[NOTES_READ_FIRST]]\nIf it is not here yet, read the file first. \n\n# ---- what is happening in this step (only the lines that apply are added) ----\n# {OPEN} = the file(s) open in the PDF viewer\n[[NOTES_OPEN]]\nThe student has {OPEN} open in the PDF viewer right now (the page is in the note above, and a picture of the page on screen may be attached). It is only a hint: use it if the question is about that file, otherwise ignore it. You can still read or send ANY file from the list, whatever is open.\n\n[[NOTES_NOFILES]]\nNo file is available for this answer. Answer with what you know and the notes below, and say honestly if you are not sure.\n\n# {LAST} = the files used for the previous answer\n[[NOTES_LAST]]\nFiles used for your previous answer: {LAST}. If the student wants you to look further or says it was the wrong file, check other ones.\n\n# {NAMES} = the loaded files, in order\n[[NOTES_LOADED]]\nThese files are loaded for you (in this order: {NAMES}; the student's own attachment (a screenshot or a replied-to file), if there is one, comes LAST). Read them carefully and answer from them with the exact dates or values.\n\n[[NOTES_LOADED_TEXT]]\nThe notes needed are given below. Answer from them.\n\n# {LATER} = big files that were not loaded yet, with their size\n[[NOTES_LATER]]\nNot loaded yet, because they are big: {LATER}. Answer from the files you have. Only if they do not contain what the student needs, ask for ONE of these with NEED_FILES (alone on that line). Do not ask for a big file just in case: it takes time and uses the daily limit.\n\n# {SKIPPED} = files that could not be loaded\n[[NOTES_SKIPPED]]\nNot loaded (too large for this answer, or not readable): {SKIPPED}. Do not pretend you read them: if the answer may be in them, say so and offer to try again.\n\n[[NOTES_QUIET]]\nThis loading happens behind the scenes. Start directly with the answer: do not say that you fetched, opened, checked or received files.\n\n[[NOTES_FINAL]]\nThis is your last step, so reply to the student now in your own words. Give what you found. If something is missing or this looks like the wrong file, say that and offer to look further.\n\n[[NOTES_ASK_MORE]]\nIf something important is still missing you may ask ONCE more: reply with ONLY NEED_FILES: and 1-3 ids that were not sent yet. Do it only if really needed.\n\n# ---- headings of the lists that follow ----\n[[LABEL_TEXTS]]\nNote texts you asked for:\n\n[[LABEL_ADMIN]]\nAdmin notes (true):\n\n[[LABEL_FILES]]\nFiles (grouped by folder; id name):\n";
function prParse(t) {   // [[NAME]] starts a section; lines starting with # are comments
  var o = {}, k = null, buf = [];
  String(t || "").replace(/\r/g, "").split("\n").forEach(function (l) {
    var m = /^\[\[([A-Z_]+)\]\]\s*$/.exec(l);
    if (m) { if (k) o[k] = buf.join("\n").trim(); k = m[1]; buf = []; } else if (k && !/^#/.test(l)) buf.push(l);
  });
  if (k) o[k] = buf.join("\n").trim();
  return o;
}
var PR_DEF = prParse(PROMPT_TXT), PR = PR_DEF, PR_AT = 0;
function prLoad() {   // the edited file replaces the built-in sections it contains; loaded once when the page opens
  PR_AT = Date.now();
  try {
    fetch("ask-prompt.txt", { cache: "no-cache" }).then(function (r) { return r.ok ? r.text() : ""; }).then(function (t) {
      if (!t || /<html/i.test(t.slice(0, 300))) return;
      var o = prParse(t), m = {}; Object.keys(PR_DEF).forEach(function (k) { m[k] = PR_DEF[k]; }); Object.keys(o).forEach(function (k) { m[k] = o[k]; }); PR = m;
    }).catch(function () {});
  } catch (e) {}
}
function pr(name, v) { v = v || {}; return String(PR[name] == null ? "" : PR[name]).replace(/\{([A-Z_]+)\}/g, function (m, k) { return v[k] != null ? String(v[k]) : m; }); }
function maxSend() { var m = /MAX_SEND\s*:\s*(\d+)/i.exec(PR.SETTINGS || ""); return Math.max(1, Math.min(30, m ? +m[1] : 12)); }   // files the AI may show as buttons in one answer
function sysText() { return pr("BASE", { DATE: new Date().toDateString() }); }
prLoad();
function buildPrompt(hist, text, note, img, pageText, mine, extra) {
  var t = sysText() + (extra ? "\n\n" + extra : "");
  if (mine) t += "\n\n" + pr(mine > 1 ? "ATTACH_MANY" : "ATTACH_ONE", { COUNT: mine });
  if (img || pageText) t += "\n\n" + pr("SCREEN", { SHOT: img ? (mine ? "(screenshot = the last image)" : "(screenshot attached)") : "", PAGETEXT: pageText ? "Visible text:\n<<<\n" + pageText + "\n>>>" : "" }).replace(/ +:/, ":").replace(/\n{3,}/g, "\n\n");
  if (note) t += "\n\n" + pr("NOTE", { NOTE: note });
  var cut = hist.filter(function (m, i) { return String(m.text).replace(FTOK, "(file buttons shown: $3)").replace(ASKTOK, function (m, l) { return "(option buttons shown: " + l + ")"; }).length > (i < hist.length - 6 ? 300 : 1000); }).length;
  t += "\n\n(Memory status: " + (hist.older ? "earlier messages are NOT included, you only have the last " + hist.length + ". " : "no earlier message is left out, " + hist.length + " earlier message(s) are below. ") + (cut ? cut + " of them are shortened, marked [cut].)" : "None of them is shortened.)");
  if (hist.length) t += "\n\n" + hist.map(function (m, i) { var max = i < hist.length - 6 ? 300 : 1000, s = String(m.text).replace(FTOK, "(file buttons shown: $3)").replace(ASKTOK, function (m, l) { return "(option buttons shown: " + l + ")"; }); return (m.role === "user" ? "Student: " : "Teddy: ") + (s.length > max ? s.slice(0, max) + " [cut]" : s); }).join("\n");
  return t + "\n\nStudent: " + text + "\nTeddy:";
}
function geminiOnce(g, key, prompt, shotP, voice, onText) {
  return new Promise(function (ok, bad) {
    var txt = "", done = false, ws, to, gotAudio = false;
    function fin(v, err) { if (done) return; done = true; clearTimeout(to); try { ws.close(); } catch (e) {} if (v) { if (voice && !gotAudio) speakTTS(v); ok(v); } else { console.warn("Ask AI failed:", err && err.message); bad(err || new Error("no reply")); } }
    try { ws = new WebSocket("wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=" + key); } catch (e) { return bad(e); }
    to = setTimeout(function () { fin(txt.trim() || null, new Error("timeout (60 s)")); }, 60000);
    ws.onopen = function () {
      var gc = { responseModalities: ["AUDIO"] }; if (voice) gc.speechConfig = { voiceConfig: { prebuiltVoiceConfig: { voiceName: typeof voice === "string" ? voice : voiceName() } } };   // the voice chosen in the profile box (default "Leda")
      ws.send(JSON.stringify({ setup: { model: g.m || "models/gemini-3.8-live", generationConfig: gc, outputAudioTranscription: {} } }));
    };
    ws.onmessage = async function (ev) {
      var d = ev.data; if (d instanceof Blob) d = await d.text(); var m; try { m = JSON.parse(d); } catch (e) { return; }
      if (m.error) { fin(null, new Error((m.error.message || JSON.stringify(m.error)).slice(0, 120))); return; }
      if (m.setupComplete) {
        var imgs = []; if (shotP) { imgs = (shotP.u || []).slice(); try { var pg = shotP.p ? await Promise.race([shotP.p, sleep(2500).then(function () { return ""; })]) : ""; if (pg) imgs.push(pg); } catch (e) {} }
        var parts = [{ text: prompt }]; imgs.forEach(function (im) { if (im && typeof im === "object" && !/^image\/jpeg$/.test(im.mime || "")) return; var d = imgB64(im); if (d) parts.push({ inlineData: { mimeType: "image/jpeg", data: d } }); });
        if (!done) ws.send(JSON.stringify({ clientContent: { turns: [{ role: "user", parts: parts }], turnComplete: true } }));
      }
      var sc = m.serverContent; if (!sc) return;
      if (sc.outputTranscription && sc.outputTranscription.text) { txt += sc.outputTranscription.text; if (onText) try { onText(txt); } catch (e) {} }   // text appears while the voice is playing
      if (sc.modelTurn && sc.modelTurn.parts) sc.modelTurn.parts.forEach(function (p) {
        if (p.text) { txt += p.text; if (onText) try { onText(txt); } catch (e) {} }
        if (voice && p.inlineData && /audio/.test(p.inlineData.mimeType || "") && playPcm(p.inlineData.data)) gotAudio = true;
      });
      if (sc.turnComplete) fin(txt.trim() || null, new Error("empty answer"));
    };
    ws.onerror = function () { fin(txt.trim() || null, new Error("connection error")); };
    ws.onclose = function (ev) { fin(txt.trim() || null, new Error("closed " + ev.code + (ev.reason ? " " + ev.reason.slice(0, 80) : ""))); };
  });
}
// ---------- model picker: the bear can use several Gemini models. Each has a daily limit (RPD) that is SHARED by everyone on the site, so the count lives in the sheet (Code-chat.gs). ----------
// rpd = requests per day from Google AI Studio (change the numbers here when Google changes them), q = how smart (5 best). "Gemini Decision 1" is left out on purpose: it only makes closed choices (yes/no, score, route), it cannot chat.
var BM = [
  { id: "gemini-4-hydrogen",     n: "Gemini 4 Hydrogen",     rpd: 20,  q: 5, au: "#ffc83d", tip: "Smartest of the list" },
  { id: "gemini-3.8-flash",      n: "Gemini 3.8 Flash",      rpd: 20,  q: 4, au: "#a46bff", tip: "Strong and quick" },
  { id: "gemini-3.5-flash-lite", n: "Gemini 3.5 Flash-Lite", rpd: 500, nmax: 400, cmax: 300, q: 3, au: "#3da5ff", tip: "Fast, lots of uses" },
  { id: "gemini-3.1-flash-lite", n: "Gemini 3.1 Flash-Lite", rpd: 500, nmax: 400, cmax: 300, q: 2, au: "#27c9b0", tip: "Older, lots of uses" }
];
var BM_LIVE = { id: "live", n: "Bear Live", rpd: 0, q: 3, au: "#5ccf6e", tip: "Voice model, no daily limit", live: true };
var AUTO_STOP = 0.5;   // "Auto" stops choosing a model once half of its day is used
var QS = { d: "", n: {}, x: {}, t: 0 }, QOFF = {}, QWAIT = {}, QERR = {}, lastUsed = null, mdResolved = false;
function pacDay() { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date()); } catch (e) { return new Date().toISOString().slice(0, 10); } }   // Google resets the daily limits at midnight Pacific time
function qLocal() { var o; try { o = JSON.parse(ls("askQ") || "{}"); } catch (e) { o = {}; } if (o.d !== pacDay()) o = { d: pacDay(), n: {}, x: {} }; return o; }
function qSave() { ls("askQ", JSON.stringify({ d: QS.d, n: QS.n, x: QS.x })); }
function qUseLocal() { var l = qLocal(); QS = { d: l.d, n: l.n || {}, x: l.x || {}, t: Date.now() }; }
function qLoad(force) {
  if (!force && Date.now() - QS.t < 15000 && QS.d === pacDay()) return Promise.resolve(QS);
  QS.t = Date.now();
  if (!URL_) { qUseLocal(); return Promise.resolve(QS); }
  return api({ aiq: 1 }).then(function (r) { if (r && r.ok && r.d) QS = { d: r.d, n: r.n || {}, x: r.x || {}, t: Date.now() }; else qUseLocal(); paintMd(); return QS; }).catch(function () { qUseLocal(); paintMd(); return QS; });
}
function qTick() { if (document.hidden) return; var open = false; try { open = barOpen || winVisible(); } catch (e) {} if (open) qLoad(true).then(paintMd, function () {}); }
setInterval(qTick, 20000);
document.addEventListener("visibilitychange", function () { if (!document.hidden) qTick(); });
window.addEventListener("focus", qTick);
function qUse(id, limited) {   // one more request used (or: Google said this model is out for today)
  if (QS.d !== pacDay()) QS = { d: pacDay(), n: {}, x: {}, t: Date.now() };
  if (limited) QS.x[id] = 1; else QS.n[id] = (QS.n[id] || 0) + 1;
  qSave(); paintMd();
  if (URL_) try { post({ action: "aiq_use", model: id, limited: limited ? 1 : 0 }).catch(function () {}); } catch (e) {}
}
function used(m) { return QS.d === pacDay() ? (QS.n[m.id] || 0) : 0; }
function gone(m) { return !!QOFF[m.id] || (QS.d === pacDay() && !!QS.x[m.id]) || (m.rpd && used(m) >= m.rpd); }
function usable(m) { return !gone(m) && !(QWAIT[m.id] > Date.now()) && used(m) < (m.nmax || m.rpd * AUTO_STOP); }   // what "Auto" may pick
function canPick(m) { return !gone(m) && !(QWAIT[m.id] > Date.now()); }                                  // what a person may pick by hand
function autoList() { return BM.filter(usable); }
function candidates() {
  var sel = ls("askModel") || "auto", list = [], m = BM.filter(function (x) { return x.id === sel; })[0];
  if (m && canPick(m)) list.push(m);
  BM.forEach(function (x) { if (list.indexOf(x) < 0 && usable(x)) list.push(x); });
  return list;   // the live model (no limit) is always tried last
}
function leftOf(m) { return m.rpd ? Math.max(0, m.rpd - used(m)) : null; }
function resetIn() {   // time until the next Pacific midnight
  try {
    var p = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Los_Angeles", hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" }).formatToParts(new Date()), g = {}; p.forEach(function (x) { g[x.type] = +x.value; });
    var sec = 86400 - (g.hour * 3600 + g.minute * 60 + g.second), h = Math.floor(sec / 3600), mi = Math.floor(sec % 3600 / 60); return h + "h " + mi + "m";
  } catch (e) { return "tomorrow"; }
}
async function resolveModels(key) {   // checks the names with Google once (a name that does not exist is skipped, not an error for the student)
  if (mdResolved) return; mdResolved = true;
  try {
    var r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=" + encodeURIComponent(key)); if (!r.ok) return;
    var j = await r.json(), names = (j.models || []).map(function (x) { return String(x.name || "").replace(/^models\//, ""); });
    BM.forEach(function (m) {
      if (names.indexOf(m.id) >= 0) return;
      var k = m.id.replace(/^gemini-/, "").split("-"), hit = names.filter(function (nm) { return k.every(function (p) { return nm.indexOf(p) >= 0; }) && !/image|tts|live|audio|embed|vision/.test(nm); }).sort(function (a, b) { return a.length - b.length; })[0];
      if (hit) m.rid = hit; else QOFF[m.id] = 1;
    });
    paintMd();
  } catch (e) {}
}
function imgB64(im) {   // always a plain base64 string (an object here is what made Google answer "Starting an object on a scalar field")
  var d = im && typeof im === "object" ? im.data : im;
  if (d && typeof d === "object" && !(d instanceof ArrayBuffer) && d.data) d = d.data;
  if (d instanceof ArrayBuffer) { var u = new Uint8Array(d), s = ""; for (var i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); d = btoa(s); }
  d = typeof d === "string" ? d.replace(/^data:[^,]*,/, "") : "";
  return d;
}
function toJpeg(b64, mime) {   // any browser-readable picture -> white-background JPEG (max 2000 px) as base64
  return new Promise(function (ok, bad) {
    var im = new Image();
    im.onload = function () { var sc = Math.min(1, 2000 / Math.max(im.width, im.height, 1)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(im.width * sc)); c.height = Math.max(1, Math.round(im.height * sc)); var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL("image/jpeg", .85).split(",")[1]); };
    im.onerror = function () { bad(new Error("image")); }; im.src = "data:" + mime + ";base64," + b64;
  });
}
async function geminiRest(m, key, prompt, imgs, onText, firstMs, ext) {
  var parts = [{ text: prompt }]; (imgs || []).forEach(function (im) { var d = imgB64(im); if (d) parts.push({ inlineData: { mimeType: (im && im.mime) || "image/jpeg", data: d } }); });
  if ((imgs || []).length && parts.length === 1) throw new Error("the picture data was empty (the file did not load), so nothing was sent to Gemini");   // never ask the model about a picture it does not get
  var ctl = ext || new AbortController(), to = setTimeout(function () { ctl.abort(); }, 60000), stream = !!onText && typeof TextDecoder !== "undefined";
  var slow = false, fms = firstMs || 25000, ft = stream ? setTimeout(function () { slow = true; ctl.abort(); }, fms) : null;   // no first word in time (the caller sets it per model): this model is overloaded, the next one tries
  try {
    var r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(m.rid || m.id) + (stream ? ":streamGenerateContent?alt=sse&key=" : ":generateContent?key=") + encodeURIComponent(key), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ role: "user", parts: parts }] }), signal: ctl.signal });
    function textOf(j) { var c = j && j.candidates && j.candidates[0], ps = c && c.content && c.content.parts || []; return ps.filter(function (p) { return p.text && !p.thought; }).map(function (p) { return p.text; }).join(""); }
    if (!r.ok) { var j0 = await r.json().catch(function () { return {}; }); if (Array.isArray(j0)) j0 = j0[0] || {}; var e = new Error(String((j0.error && j0.error.message) || ("HTTP " + r.status)).slice(0, 140)); e.code = r.status; e.daily = /PerDay|per day|daily/i.test(JSON.stringify(j0.error || {})); throw e; }
    var tx = "", lastEmit = 0;
    function emit(t, force) { var n = Date.now(); if (force || n - lastEmit >= 120) { lastEmit = n; try { onText(t); } catch (e3) {} } }   // the first words at once, then at most every 120 ms: redrawing a long answer for every tiny piece froze the page
    if (stream && r.body && r.body.getReader) {   // words show up while Google is still writing
      var rd = r.body.getReader(), dec = new TextDecoder(), buf = "";
      for (;;) {
        var x = await rd.read(); if (ft) { clearTimeout(ft); ft = null; } if (x.done) break; buf += dec.decode(x.value, { stream: true }); var ln;
        while ((ln = buf.indexOf("\n")) >= 0) { var line = buf.slice(0, ln).trim(); buf = buf.slice(ln + 1); if (line.indexOf("data:") !== 0) continue; try { tx += textOf(JSON.parse(line.slice(5))); emit(tx); } catch (e2) {} }
      }
      if (tx) emit(tx, true);
    } else tx = textOf(await r.json().catch(function () { return {}; }));
    if (!tx.trim()) throw new Error("empty answer"); return tx.trim();
  } catch (e) { if (slow) throw new Error("no answer within " + Math.round(fms / 1000) + " s"); throw e; } finally { clearTimeout(to); if (ft) clearTimeout(ft); }
}
var TRY = null;   // the model being asked right now: the chip in the window shows it
function waitMs(m, isLast, hasFiles) {   // how long a model may stay silent before the next one is tried: a smart model thinks longer, files add reading time, the last model gets the most
  var ms = m.q >= 5 ? 40000 : m.q >= 4 ? 30000 : 20000; if (hasFiles) ms += 10000; if (isLast) ms = Math.max(ms, 45000); return Math.min(ms, 55000);
}
async function geminiSeq(list, key, prompt, imgs, onText, o) {   // one model at a time; the next one only after the previous failed or stayed silent for waitMs
  o = o || {};
  function say(t) { if (o.say) try { o.say(t); } catch (e) {} }
  function count(m) { qUse(m.id, false); if (o.onCount) try { o.onCount(m); } catch (e) {} try { paintMd(); } catch (e) {} }   // every request Google took is counted; a plain error answer (429, 503 ...) is not
  var lastErr = null;
  try {
    for (var i = 0; i < list.length; i++) {
      var m = list[i], isLast = i === list.length - 1, got = false;
      TRY = m; try { paintMd(); } catch (e) {}
      var slowT = setTimeout(function (n) { if (!got) say("\u23F3 " + n + " is thinking, still waiting\u2026"); }, 9000, m.n);
      try {
        var t = await geminiRest(m, key, prompt, imgs, function (tx) { got = true; if (onText) onText(tx); }, waitMs(m, isLast, o.hasFiles));
        clearTimeout(slowT); count(m); return { t: t, m: m };
      } catch (e) {
        clearTimeout(slowT); if (!(e && e.code)) count(m); lastErr = e; noteFail(m, e); if (o.lap) o.lap("failed " + m.id);
        if (!isLast) say("\u26A0\uFE0F " + m.n + " is busy, trying " + list[i + 1].n + "\u2026");
      }
    }
    throw lastErr || new Error("no model");
  } finally { TRY = null; try { paintMd(); } catch (e) {} }
}
function noteFail(m, e) {
  QERR[m.id] = String((e && e.message) || "error").replace(/\s+/g, " ").slice(0, 70);
  if (e && e.code === 429) { if (e.daily) qUse(m.id, true); else QWAIT[m.id] = Date.now() + 60000; }   // out for today / only for this minute
  else if (e && e.code === 404) QOFF[m.id] = 1;
  else QWAIT[m.id] = Date.now() + 120000;   // any other error: rest for 2 minutes
  paintMd();
}
async function imgList(ui, shotP) {   // the pictures of one question, as plain base64 jpegs
  var imgs = (ui || []).slice(); if (shotP) { try { var pg = await Promise.race([shotP, sleep(2500).then(function () { return ""; })]); if (pg) imgs.push(pg); } catch (e) {} } return imgs;
}
/* ---------- the model chip + menu (aura = how good the model is; grey = used up for today) ---------- */
function stars(n) { return "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n); }
function autoNow() { return autoList()[0] || BM_LIVE; }
function mdName() { var sel = ls("askModel") || "auto", m = BM.filter(function (x) { return x.id === sel; })[0]; if (sel === "live") return "Bear Live"; if (m && canPick(m)) return m.n; return "Auto"; }
function paintMd() {
  try { paintCtx(); } catch (e) {}
  var sel = ls("askModel") || "auto", m = BM.filter(function (x) { return x.id === sel; })[0], cur = TRY || ((sel === "live") ? BM_LIVE : (m && canPick(m)) ? m : autoNow());
  var isAuto = sel === "auto" || (m && !canPick(m)), au = isAuto ? "#ff7ab8" : cur.au;   // Auto always shows the pink Auto colour, not the colour of the model it picked now
  var b2 = $("abMd"); if (b2) { b2.style.setProperty("--au", au); b2.innerHTML = "<i></i>" + (sel === "auto" || (m && !canPick(m)) ? "Auto · " : "") + esc(cur.n) + " <span>" + (cur.rpd ? leftOf(cur) + " left" : "∞") + "</span> ▾"; }
  var b = $("akMd"); if (!b) return;
  b.style.setProperty("--au", au); if (b.parentNode && b.parentNode.classList.contains("ak-grp")) b.parentNode.style.setProperty("--au", au); b.innerHTML = (sel === "auto" || (m && !canPick(m)) ? "✨ Auto · " : "") + esc(cur.n) + ' <span class="mdl">' + (cur.rpd ? leftOf(cur) + " left" : "∞") + "</span> ▾";
  try { fitMdr(); } catch (e) {}
}
function menuHtml() {
  var sel = ls("askModel") || "auto", now = autoNow();
  function row(id, au, name, tip, q, left, rpd, cls, extra) {
    var pct = rpd ? Math.max(0, Math.min(100, Math.round(100 * left / rpd))) : 100;
    return '<button type="button" class="mr ' + cls + '" data-id="' + id + '" style="--au:' + au + '"><span class="mn"><b>' + name + "</b><small>" + tip + "</small></span>" + (q ? '<span class="mq">' + stars(q) + "</span>" : "") +
      '<span class="ml"><i style="width:' + pct + '%"></i></span><span class="mu">' + (extra || (rpd ? left + " left of " + rpd + " today" : "no daily limit")) + "</span></button>";
  }
  var h = '<div class="mh">Pick the AI model · the daily uses are shared by everyone</div>' +
    row("auto", "#ff7ab8", "✨ Auto <em>recommended</em>", "Smartest model that still has more than half of its day left, then the next one, then Bear Live", 0, 0, 0, (sel === "auto" ? "sel " : "") + "best", "Now: " + esc(now.n));
  BM.forEach(function (m) {
    var off = !canPick(m), half = !off && !usable(m), l = leftOf(m), nowPick = sel === "auto" && now === m, why = QERR[m.id] && (QOFF[m.id] || QWAIT[m.id] > Date.now());
    h += row(m.id, m.au, esc(m.n), esc(m.tip), m.q, l, m.rpd, (sel === m.id ? "sel " : "") + (off ? "off " : "") + (half ? "half " : "") + (nowPick ? "best" : ""),
      off ? (why ? "can't use now: " + esc(QERR[m.id]) : "used up · back in " + resetIn()) : null);
  });
  h += row("live", BM_LIVE.au, esc(BM_LIVE.n), esc(BM_LIVE.tip), BM_LIVE.q, 0, 0, (sel === "live" ? "sel " : "") + (now === BM_LIVE && sel === "auto" ? "best" : ""), null);
  return h + '<div class="mf">Resets at midnight Pacific time (in ' + resetIn() + '). “Half used” models are skipped by Auto but you can still pick them.</div>';
}
function openMd() {
  var old = win && win.querySelector(".ak-mm"); if (old) { old.remove(); return; }
  var inn = win.querySelector(".ak-in"), chip = $("akMd"), a = inn.getBoundingClientRect(), r = chip.getBoundingClientRect(), menu = document.createElement("div");
  menu.className = "ak-mm"; menu.style.bottom = Math.round(a.bottom - r.top + 4) + "px"; menu.style.maxHeight = Math.max(160, Math.round(r.top - a.top - 8)) + "px";
  menu.innerHTML = menuHtml(); inn.appendChild(menu);
  ["wheel", "touchmove"].forEach(function (ev) { menu.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true }); });   // the page behind must not scroll
  menu.onclick = function (e) { var b = e.target.closest && e.target.closest("button.mr"); if (!b || b.classList.contains("off")) return; ls("askModel", b.getAttribute("data-id") === "auto" ? null : b.getAttribute("data-id")); menu.remove(); paintMd(); };
  var before = JSON.stringify([QS.n, QS.x]);
  qLoad(true).then(function () { if (menu.parentNode && JSON.stringify([QS.n, QS.x]) !== before) { var st = menu.scrollTop; menu.innerHTML = menuHtml(); menu.scrollTop = st; } });   // fresh numbers, without jumping back to the top
  setTimeout(function () { document.addEventListener("pointerdown", function away(e) { if (!menu.parentNode) { document.removeEventListener("pointerdown", away, true); return; } if (!(e.target.closest && (e.target.closest(".ak-mm") || e.target.closest("#akMd")))) { menu.remove(); document.removeEventListener("pointerdown", away, true); } }, true); }, 0);
}
function openBarMd() {   // the same model menu, opened above the small ask bar
  var old = document.querySelector(".ak-mm.abm"); if (old) { old.remove(); return; }
  var btn = $("abMd"); if (!btn || !bar) return; var rowEl = bar.querySelector(".ab-row") || btn, r = rowEl.getBoundingClientRect(), bb = bar.getBoundingClientRect(), vv = vp(), menu = document.createElement("div"), W = Math.min(Math.max(280, Math.round(bb.width)), vv.w - 16);
  menu.className = "ak-mm abm"; menu.innerHTML = menuHtml(); menu.style.width = W + "px";
  menu.style.left = Math.round(Math.max(vv.x + 8, Math.min(bb.left, vv.x + vv.w - W - 8))) + "px";
  menu.style.bottom = Math.round(innerHeight - r.top + 6) + "px"; menu.style.maxHeight = Math.max(160, Math.round(r.top - vv.y - 14)) + "px";
  host().appendChild(menu);
  ["wheel", "touchmove"].forEach(function (ev) { menu.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true }); });
  menu.onclick = function (e) { var b = e.target.closest && e.target.closest("button.mr"); if (!b || b.classList.contains("off")) return; ls("askModel", b.getAttribute("data-id") === "auto" ? null : b.getAttribute("data-id")); menu.remove(); paintMd(); };
  var before = JSON.stringify([QS.n, QS.x]);
  qLoad(true).then(function () { if (menu.parentNode && JSON.stringify([QS.n, QS.x]) !== before) { var st = menu.scrollTop; menu.innerHTML = menuHtml(); menu.scrollTop = st; } });
  setTimeout(function () { document.addEventListener("pointerdown", function away(e) { if (!menu.parentNode) { document.removeEventListener("pointerdown", away, true); return; } if (!(e.target.closest && (e.target.closest(".ak-mm") || e.target.closest("#abMd")))) { menu.remove(); document.removeEventListener("pointerdown", away, true); } }, true); }, 0);
}
/* for the chat (@bear, @model): ask one model without the bear's chat window */
window.__bear = {
  models: function () { return BM.concat([BM_LIVE]).map(function (m) { return { id: m.id, n: m.n, q: m.q, rpd: m.rpd, left: leftOf(m), ok: m.live || canPick(m), au: m.au }; }); },
  liveName: function () { var g = (window.__gem && window.__gem()) || {}; return String(g.m || "models/gemini-3.8-live").replace(/^models\//, ""); },
  load: qLoad,
  ask: async function (prompt, o) {   // o.model: "auto" | model id | "live";  o.images: [{mime, data}] -> { text, model }
    o = o || {}; var g = (window.__gem && window.__gem()) || {}, key = g.k; if (!key && g.u) key = (await (await fetch(g.u)).text()).trim(); if (!key) throw new Error("no Gemini key");
    await qLoad(); await resolveModels(key);
    var sel = o.model || "auto", m = BM.filter(function (x) { return x.id === sel; })[0], list = [];
    if (o.notes && o.q && window.__aiCtx && window.__aiCtx.relevant(o.qText || "")) {   // Check Files is on: the AI may read and send the website's files (even @bear uses the normal models then, the live one cannot read files)
      var cl = []; if (m && canPick(m)) cl.push(m); BM.forEach(function (x) { if (cl.indexOf(x) < 0 && usable(x)) cl.push(x); });
      if (cl.length) { var nres = await ctxCore({ text: o.qText || "", imgs: o.images || [], key: key, cands: cl, noAsk: true, mk: function (extra) { return (o.pre || "") + "\n\n" + extra + "\n\n" + o.q; } }); if (nres) return { text: nres, model: (lastUsed && lastUsed.n) || "Gemini" }; }
    }
    if (sel !== "live" || (o.images || []).length) { if (m && canPick(m)) list.push(m);   // a file is attached: the live (voice) model cannot read pictures well, so even @bear uses the normal Gemini models first
      BM.forEach(function (x) { if (list.indexOf(x) < 0 && usable(x)) list.push(x); }); }
    var firstErr = null, errs = [];
    for (var i = 0; i < list.length; i++) { try { var t = await geminiRest(list[i], key, prompt, o.images); qUse(list[i].id, false); lastUsed = list[i]; paintMd(); return { text: t, model: list[i].n }; } catch (e) { if (!firstErr) firstErr = e; errs.push(list[i].n + ": " + String((e && e.message) || e).replace(/\s+/g, " ").slice(0, 110)); noteFail(list[i], e); } }
    if ((o.images || []).length) {   // a file is attached: the live (voice) model cannot read it, so never let it answer. Show the REAL reason instead.
      throw new Error(errs.length ? errs.join(" | ").slice(0, 380) : "no Gemini model can be used right now (used up for today or resting after an error): " + BM.map(function (x) { return x.n + (QERR[x.id] ? " [" + QERR[x.id] + "]" : ""); }).join(", ").slice(0, 300));
    }
    var jp = [];   // the live model gets JPEG only: other picture types (png, webp, gif) are converted here
    for (var ji = 0; ji < (o.images || []).length; ji++) {
      var jx = o.images[ji], jd = imgB64(jx), jm = (jx && jx.mime) || "image/jpeg"; if (!jd) continue;
      if (/jpeg|jpg/.test(jm)) jp.push(jd); else if (/^image\//.test(jm)) { try { jp.push(await toJpeg(jd, jm)); } catch (e3) { console.warn("image convert failed", e3); } }
    }
    if ((o.images || []).length && !jp.length) prompt += "\n\n(Note: the attached file could not be shown to you, because the live model reads only JPEG photos. Say so honestly instead of guessing.)";
    try { var tl = await geminiOnce(g, key, prompt, jp.length ? { u: jp, p: null } : null, false, null); lastUsed = BM_LIVE; paintMd(); return { text: tl, model: BM_LIVE.n }; }
    catch (e2) { throw new Error(firstErr ? (String(firstErr.message || firstErr) + " | live: " + String(e2.message || e2)).slice(0, 220) : e2); }
  }
};
/* ---------- Notes mode (ai-context.js): the AI may read website files by itself and SEND files as buttons.
   Round 1 = the normal model: it answers, or asks "NEED_FILES: F3, F7" (to read), or adds "SEND: F3" (to show a file as a button, nothing is read).
   Rounds with files = the many-use Flash-Lite models (their own daily cap, cmax). At most 3 rounds; the last one is told it cannot ask any more.
   "search more" from the student starts a fresh try on other files. Greetings / thanks / roleplay skip all of this. ---------- */
var CTX_LAST = [];   // the files looked at in the last notes-mode answer (so "search more" picks other ones)
var FTOK = /\u27E6file\|([a-z])\|([\w~-]{3,120})\|([^\u27E7|]{0,100})(?:\|(\d{1,4}))?\u27E7/g;   // a sent file inside a saved message: ⟦file|kind|id|name|page⟧ (n = Notes, p = photo, v = video / send only, c = AiContext; the page is optional)
function nvNorm(x) { return String(x || "").toLowerCase().replace(/\s+/g, " ").trim(); }
function ctxLocal() { var o; try { o = JSON.parse(ls("askCtxQ") || "{}"); } catch (e) { o = {}; } if (o.d !== pacDay() || !o.n) o = { d: pacDay(), n: {} }; return o; }
function ctxUsed(m) { return Math.max((QS.d === pacDay() && QS.n["ctx-" + m.id]) || 0, ctxLocal().n[m.id] || 0); }
function ctxCount(m) { var l = ctxLocal(); l.n[m.id] = (l.n[m.id] || 0) + 1; ls("askCtxQ", JSON.stringify(l)); qUse("ctx-" + m.id, false); }   // "ctx-..." passes the name check of Code-chat.gs, so the count is shared by everyone
function ctxModels() { return BM.filter(function (m) { return m.cmax && canPick(m) && ctxUsed(m) < m.cmax; }); }
function ctxExtra(cat, st) {   // the NOTES MODE part of the prompt (texts in ask-prompt.txt)
  var V = { MAX_SEND: maxSend(), OPEN: st.open.join(" or "), LAST: CTX_LAST.join(", "), NAMES: st.names.join(" | ") };
  V.CONTROL_LINES = (st.final ? "" : pr("NOTES_NEED", V) + "\n") + pr("NOTES_SEND", V) + (st.noAsk ? "" : "\n" + pr("NOTES_ASK", V));   // before the last step the AI may also ask to read files
  V.READ_FIRST = st.final ? "" : pr("NOTES_READ_FIRST", V) + " ";
  var later = (st.later || []).map(function (x) { return x.r + " " + x.n + " (" + Math.round((x.sz || 0) / 1048576) + " MB)"; }), notRead = (st.skipped || []).concat(st.final ? later : []);
  V.LATER = later.join(", "); V.SKIPPED = notRead.join(", ");
  var t = pr("NOTES", V);
  if (st.open.length) t += "\n" + pr("NOTES_OPEN", V);
  if (st.noFiles) t += "\n" + pr("NOTES_NOFILES", V);
  else if (!st.sent.length) {
    if (CTX_LAST.length) t += "\n" + pr("NOTES_LAST", V);
  } else {
    t += "\n" + (st.files.length ? pr("NOTES_LOADED", V) : pr("NOTES_LOADED_TEXT", V));
    if (st.log && st.log.length) { V.LOG = st.log.join("; "); t += "\n" + (pr("NOTES_LOG", V) || ("Earlier in this answer: " + V.LOG + ". These are your own notes from the previous steps.")); }
    t += "\n" + pr("NOTES_QUIET", V);
    t += "\n" + (st.final ? pr("NOTES_FINAL", V) : pr("NOTES_ASK_MORE", V));
  }
  if (later.length && !st.final) t += "\n" + pr("NOTES_LATER", V);
  if (notRead.length) t += "\n" + pr("NOTES_SKIPPED", V);
  if (st.texts.length) t += "\n" + pr("LABEL_TEXTS") + "\n" + st.texts.map(function (x) { return "[" + x.n + "]\n" + x.text; }).join("\n\n");
  if (cat.inline) t += "\n" + pr("LABEL_ADMIN") + "\n" + cat.inline;
  if (!st.final && !st.noFiles && cat.lines) t += "\n" + pr("LABEL_FILES") + "\n" + cat.lines;
  return t;
}
var ASKTOK = /\u27E6ask\|([^\u27E7]{3,300})\u27E7/g;   // option buttons inside a saved message: ?ask|option|option|option?
function ctlAsk(t) {   // the AI's "ASK: a | b | c" line at the very end of its reply -> 2-4 short options, otherwise none
  var m = /(?:^|\n|[ \t])ASK[ \t]*:[ \t]*([^\n]*\|[^\n]*?)[ \t]*$/.exec(String(t || "")); if (!m) return [];
  var o = [], seen = {};
  m[1].split("|").forEach(function (x) { x = x.replace(/[\u27E6\u27E7]/g, "").trim().slice(0, 70); if (x && !seen[x.toLowerCase()]) { seen[x.toLowerCase()] = 1; o.push(x); } });
  return o.length >= 2 && o.length <= 4 ? o : [];
}
function lastBotAsked(hist) { for (var i = (hist || []).length - 1; i >= 0; i--) if (hist[i].role !== "user") return /\u27E6ask\|/.test(String(hist[i].text)); return false; }   // the previous answer already asked a question
var CTL_NAME = "(?:[ \\t]*\\([^()\\n]{1,90}\\))?", CTL_NAMES = {};   // "F12 (Academic calendar)": the name beside the id
var CTL_IDS = "(?:[FD]\\d+" + CTL_NAME + "(?:[ \\t]*(?:p|page|:)[ \\t]*\\d{1,4})?" + CTL_NAME + "[ \\t]*[,;]?[ \\t]*)+";
function ctlFix(t) {   // "NEED_FILES: F1 Academic calendar" (name without brackets) -> "F1 (Academic calendar)"
  return String(t || "").replace(/^([ \t]*(?:[-*\u2022][ \t]*)?(?:SEND|NEED_FILES)[ \t]*:)([^\n]*)/gim, function (m, head, rest) {
    return head + rest.replace(/([FD]\d+)[ \t]+(?!(?:p|page)[ \t]*\d)([A-Za-z\u0980-\u09FF][^,;()\n]*?)(?=(?:[ \t]+(?:p|page)[ \t]*\d{1,4})?[ \t]*[^\w\s\u0980-\u09FF]{0,8}[ \t]*(?:[,;]|$))/g, "$1 ($2)");
  });
}
function ctlIds(t, kind) {   // "NEED_FILES: F3, F7" / "SEND: F3 p10": ONLY a line that holds nothing but ids counts (a sentence, or a line copied from the prompt, does not); the AI sometimes puts it after its last words on the same line, that counts too
  var s = ctlFix(t), out = [], m, re = new RegExp("(?:^|\\n)[ \\t]*(?:[-*\u2022][ \\t]*)?" + kind + "[ \\t]*:[ \\t]*(" + CTL_IDS + ")[ \\t]*[^\\w\\s]{0,8}[ \\t]*(?=\\n|$)", "gi");
  while ((m = re.exec(s))) out.push(m[1]);
  var tm = new RegExp("[ \\t]" + kind + "[ \\t]*:[ \\t]*(" + CTL_IDS + ")[ \\t]*[^\\w\\s]{0,8}[ \\t]*$").exec(s); if (tm) out.push(tm[1]);
  var all = out.join(", "); all.replace(/([FD]\d+)[ \t]*\(([^()\n]{1,90})\)/g, function (m0, id, nm) { CTL_NAMES[id] = nm; return m0; });   // remember the names
  return out.length ? kind + ": " + all.replace(/[ \t]*\([^()\n]{1,90}\)/g, "") : "";
}
function nmWords(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9\u0980-\u09FF]+/g, " ").split(" ").filter(function (w) { return w.length > 1; }); }
function lev(a, b) { var d = [], i, j; for (i = 0; i <= a.length; i++) d[i] = [i]; for (j = 1; j <= b.length; j++) d[0][j] = j; for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; }
function wordEq(x, y) { return x === y || (x.length >= 6 && y.length >= 6 && Math.abs(x.length - y.length) <= 2 && lev(x, y) <= 2); }   // "calendar" = "calander"
function nmSim(a, b) { var A = nmWords(a), B = nmWords(b); if (!A.length || !B.length) return 0; var h = 0; A.forEach(function (w) { if (B.some(function (v) { return wordEq(w, v); })) h++; }); return h / Math.min(A.length, B.length); }
function ctlWhy(t) { var m = /(?:^|\n)[ \t]*WHY[ \t]*:[ \t]*([\s\S]{3,800})/i.exec(ctlFix(t)); return m ? m[1].replace(/\s+/g, " ").trim().slice(0, 600) : ""; }   // the AI's "WHY: what I am looking for" line under NEED_FILES (the student never sees it)
var WHYRE = /((?:^|\n)[ \t]*(?:[-*\u2022][ \t]*)?NEED_FILES[ \t]*:[^\n]*)\n[ \t]*WHY[ \t]*:[\s\S]*$/i;
function ctxClean(s) {   // the control lines are never shown (but a line that only talks about them, for example when the student asks for the prompt, stays)
  var t = ctlFix(s).replace(/\[sent file:[^\]]*\]|\(file buttons shown:[^)]*\)/gi, "").replace(WHYRE, "$1");
  t = t.replace(new RegExp("(^|\\n)[ \\t]*(?:[-*\u2022][ \\t]*)?(?:SEND|NEED_FILES)[ \\t]*:[ \\t]*" + CTL_IDS + "[ \\t]*[^\\w\\s]{0,8}[ \\t]*(?=\\n|$)", "gi"), "$1")
       .replace(/(^|\n)[ \t]*(?:SEND|NEED_FILES)[ \t]*:[^\n]*$/, "$1")
       .replace(/[ \t]+(SEND|NEED_FILES)[ \t]*:[ \t]*[FDp\d ,;:\t]*$/, "")
       .replace(/(^|\n|[ \t])ASK[ \t]*:[^\n]*$/, "$1");   // the options line (also while it is still being typed)   // after the last words of the answer, also while it is still being typed
  var nl = t.lastIndexOf("\n"), last = t.slice(nl + 1).trim().toUpperCase();
  if (last && last.length < 12 && ("SEND:".indexOf(last) === 0 || "NEED_FILES:".indexOf(last) === 0 || "ASK:".indexOf(last) === 0)) t = t.slice(0, nl + 1);   // "SE" ... typed so far
  return t.replace(/^\s+|\s+$/g, "");
}
async function ctxFlow(hist, text, note, shotP, pageText, ui, key, cands, onText) {   // the Ask AI window
  var A = window.__aiCtx;
  if (!S.ctx || !A || (ui && ui.length) || !cands.length) return null;   // off, not loaded, or the student attached files himself
  if (!A.relevant(text)) return null;                                      // greeting / thanks: the normal way, no extra work at all
  var shotImgs = await imgList([], shotP);
  return ctxCore({ text: text, imgs: shotImgs, key: key, cands: cands, onText: onText, prevAsked: lastBotAsked(hist), mk: function (extra) { return buildPrompt(hist, text, note, shotImgs.length > 0, pageText, 0, extra); } });
}
async function ctxCore(c) {   // Notes mode for any caller (the window and the group chat): c.text = the question, c.imgs = the student's own pictures, c.mk(extra) = the whole prompt
  var A = window.__aiCtx, text = c.text, key = c.key, cands = c.cands, onText = c.onText, shotImgs = c.imgs || [];
  var T0 = Date.now(), tr = []; CTL_NAMES = {};
  function lap(n) { tr.push(n + " " + (Date.now() - T0) + "ms"); }
  function done() { try { console.log("[Ask AI notes] " + tr.join(" | ")); } catch (e) {} }
  var cat; try { cat = await A.catalog(text); } catch (e) { return null; }
  lap("list"); if (!cat || (!cat.items.length && !cat.inline)) { done(); return null; }
  var MAXR = 3, round = 0, res = null, forceSend = [], retried = false;
  var st = { files: [], names: [], texts: [], sent: [], final: false, noFiles: false, more: false, open: [], mb: 0, later: [], skipped: [], noAsk: !!(c.noAsk || c.prevAsked) };
  try { var oc = window.__notesOpen && window.__notesOpen(); if (oc && oc.viewer && oc.label) { var lb = nvNorm(oc.label); st.open = cat.items.filter(function (x) { return x.k === "n" && nvNorm(x.n) === lb; }).slice(0, 3).map(function (x) { return x.r; }); } } catch (e) {}   // the PDF open in the viewer, found in the list by its title
  function nameFix(items) {   // the AI wrote id + name; when that name does not belong to the id, the file with that name wins (a small model sometimes slips to a neighbouring id)
    return items.map(function (x) {
      var pn = CTL_NAMES[x.r]; if (!pn || nmSim(pn, x.n) >= 0.5) return x;
      var best = null, bs = 0; cat.items.forEach(function (c) { if (c.k === "t") return; var sc = nmSim(pn, c.n); if (sc > bs) { bs = sc; best = c; } });
      if (best && bs >= 0.75) { lap("fixed id " + x.r + " -> " + best.r); return Object.assign({}, best, x.pg ? { pg: x.pg } : {}); }
      return x;
    });
  }
  function status(msg) { if (onText) try { onText(msg); } catch (e) {} }   // what the bear is doing right now, shown in the answer bubble until the real answer comes
  function nm(x) { return String(x || "").replace(/\.[a-z0-9]{2,4}$/i, "").slice(0, 42); }
  function guard(tx) {   // "NEED_FILES: ..." / "SEND: ..." are not words for the student
    var s = String(tx || "").replace(/^\s+/, ""); if (!s || !onText) return;
    if (s.length < 10 && "NEED_FILES".indexOf(s.toUpperCase()) === 0) return;
    if (/^NEED_FILES/i.test(s) && s.length < 1500) { onText("\uD83D\uDCC2 Picking the right file\u2026"); return; }
    var c = ctxClean(s); if (c) onText(c);
  }
  async function call(list, withCtx) {
    var prompt = c.mk(ctxExtra(cat, st)), imgs = st.noFiles ? shotImgs : st.files.concat(shotImgs);
    try {
      var r = await geminiSeq(list, key, prompt, imgs, guard, { say: status, lap: lap, onCount: withCtx ? ctxCount : null, hasFiles: st.files.length > 0 });
      lastUsed = r.m; paintMd(); lap("ask " + r.m.id); return { t: r.t, m: r.m };
    } catch (e) { return null; }
  }
  while (round < MAXR) {
    round++; st.final = round === MAXR;
    if (round === 1) status("\uD83D\uDD0E Checking the notes\u2026");
    var list = round === 1 ? cands : (st.noFiles ? candidates() : ctxModels());
    if (round > 1 && !st.noFiles && !list.length) { st.noFiles = true; st.final = true; list = candidates(); }   // the many-use models are used up: answer without the files
    res = await call(list, round > 1 && !st.noFiles);
    if (!res && round > 1 && !st.noFiles) { st.noFiles = true; st.final = true; round = MAXR; res = await call(candidates(), false); }
    if (!res) { done(); return null; }   // nothing worked: the normal way (below) tries again
    var nd = ctlIds(res.t, "NEED_FILES");
    if (!nd) break;   // no file request (a long guess with a request still reads the file first)
    if (ctxClean(res.t).length > 160 && (nd.match(/[FD]\d+/g) || []).every(function (id) { return st.sent.indexOf(id) >= 0; })) break;   // a real answer that only asks for files already read
    if (st.final) {
      if (ctxClean(res.t) || A.parseSend(ctlIds(res.t, "SEND"), cat, maxSend()).length) break;   // it replied; a stray control line is removed later
      if (!retried) { retried = true; var again = await call(candidates(), false); if (again && (ctxClean(again.t) || A.parseSend(ctlIds(again.t, "SEND"), cat, maxSend()).length)) { res = again; break; } }
      done(); return null;   // still nothing to show: the normal way below lets Gemini write the reply
    }
    var ask = nameFix(A.parseRefs(nd, cat, st.sent, Math.min(3, 6 - st.sent.length)));
    var ro = ask.filter(function (x) { return x.rd !== false; });
    ask.forEach(function (x) { if (x.rd === false) forceSend.push(x); });   // a video cannot be read, only sent
    if (!ro.length) { if (forceSend.length) { res.t = "Here you go \uD83D\uDCCE"; break; } st.noFiles = !st.sent.length; round = MAXR - 1; continue; }   // wrong ids: one last try
    if (!ctxModels().length) { st.noFiles = true; round = MAXR - 1; continue; }
    var why = ctlWhy(res.t); (st.log = st.log || []).push("step " + round + ": read " + ro.map(function (x) { return nm(x.n); }).join(", ") + (why ? " (your note: " + why + ")" : ""));   // what was already asked for and why: the next step is told   // the many-use models are used up: do not even download the files
    status((st.sent.length ? "\uD83D\uDD0E Looking at other files: " : "\uD83D\uDCC4 Reading ") + ro.map(function (x) { return nm(x.n); }).join(", ") + "\u2026");
    var g = await A.get(ro, st.mb); lap("files"); st.mb += g.mb || 0;
    status("\uD83E\uDDE0 Reading " + ((g.names && g.names.length) ? g.names.map(nm).join(", ") : "the files") + " and writing the answer\u2026");
    ro.forEach(function (it) { if ((g.later || []).indexOf(it) < 0) st.sent.push(it.r); });   // a big file that waits is not "sent": the AI may ask for it in the next step
    st.later = (st.later || []).concat(g.later || []).filter(function (x) { return st.sent.indexOf(x.r) < 0; }); st.skipped = (st.skipped || []).concat(g.skipped || []);
    st.files = st.files.concat(g.files); st.names = st.names.concat(g.names); st.texts = st.texts.concat(g.texts);
    if (!g.files.length && !g.texts.length) { st.noFiles = true; round = MAXR - 1; status("\uD83D\uDCC2 Could not open those files, answering without them\u2026"); }   // none could be read: the last round answers without them
  }
  var sends = nameFix(A.parseSend(ctlIds(res.t, "SEND"), cat, maxSend())); forceSend.forEach(function (x) { if (sends.indexOf(x) < 0 && sends.length < maxSend()) sends.push(x); });
  var askOpts = st.noAsk ? [] : ctlAsk(res.t);   // 2-4 tappable answers (only when the previous answer did not already ask)
  var body = ctxClean(res.t) || (sends.length ? "Here you go \uD83D\uDCCE" : askOpts.length ? "Which one do you mean?" : "");
  var pgm = /(?:\bpage|\bp\.|পৃষ্ঠা|পেজ)\s*(\d{1,4})/i.exec(body);   // "page 10" in the answer: a single sent file opens there
  if (sends.length === 1 && pgm && !sends[0].pg) sends[0] = Object.assign({}, sends[0], { pg: +pgm[1] });
  var cards = sends.slice(0, maxSend()).map(function (x) { return "\u27E6file|" + (x.k === "d" ? "d" : x.k === "c" ? (x.kd === "photo" ? "i" : "c") : x.kd === "video" ? "v" : x.kd === "photo" ? "p" : "n") + "|" + String(x.id).replace(/[^\w~-]/g, "") + "|" + String(x.n).replace(/[|\u27E6\u27E7\n]/g, " ").slice(0, 80) + (x.pg && x.k !== "c" ? "|" + x.pg : "") + "\u27E7"; }).join("");
  var out = (cards ? cards + "\n" : "") + body + (askOpts.length ? "\n\u27E6ask|" + askOpts.join("|") + "\u27E7" : "");
  CTX_LAST = st.sent.concat(sends.map(function (x) { return x.r; }));
  if (onText) try { onText(out); } catch (e) {}
  showFolderOf(sends.filter(function (x) { return x.k !== "d"; })[0] || sends[0]);   // a sent file first, else the folder itself
  if (S.sound) speakTTS(body);
  lap("done"); done();
  return out;
}
/* side view: a docked chat window used to float over the PDF viewer (a full-screen layer that ignores the page padding), hiding the right side of the pages.
   Now the viewer shrinks to the free area: [PDF] | Chat | Ask AI on a wide screen, or PDF on top / chat below when the window is docked at the bottom. */
function viewerEl() { return document.querySelector(".nv"); }
function fitViewer() {
  var nv = viewerEl(); if (!nv || !G) return;
  var open = !nv.classList.contains("hidden"), m = winVisible() ? G.m : "float", v = vp(), l = 0, r = 0, b = 0;
  var fe = document.fullscreenElement;   // the PDF viewer's full screen is the whole page (the viewer is still a normal fixed layer, so it can shrink); only a full-screen video / embed frame (#nvEf) fills everything itself
  if (open && !(fe && fe.id === "nvEf")) {
    var ck = window.kChatDockW || 0;
    if (v.w >= SIDEW && (m === "right" || ck)) r = (m === "right" ? Math.min(rectFor("right").w, Math.round(v.w * .72)) + 10 : 0) + ck;   // while the docked edge is pulled the viewer keeps at least 28%
    else if (v.w >= SIDEW && m === "left") l = rectFor("left").w + 10;
    else if (m === "bottom") b = rectFor("bottom").h + 8;
  }
  nv.style.left = l ? l + "px" : ""; nv.style.right = r ? r + "px" : ""; nv.style.bottom = b ? b + "px" : "";
}
document.addEventListener("fullscreenchange", function () { try { fitViewer(); } catch (e) {} });   // entering / leaving full screen: re-fit the viewer at once
function openCtxFile(id, name, img) {   // an AiContext file (not in the Notes tree) in the website's own viewer, with the chat helpers of notes.js; Drive's page is only the fallback
  var drive = "https://drive.google.com/file/d/" + encodeURIComponent(id) + "/view";
  if (typeof SCRIPT_URL === "undefined" || !(img ? window.__nvImage : window.__nvPdf)) { window.open(drive, "_blank"); return; }
  var b64 = fetch(SCRIPT_URL + "?dfile=" + encodeURIComponent(id)).then(function (r) { return r.text(); }).then(function (t) { t = String(t || "").trim(); if (t.length < 60 || t.charAt(0) === "{") throw new Error("denied"); return t; });
  b64.catch(function () { try { window.open(drive, "_blank"); } catch (e) {} });
  if (img) window.__nvImage(b64.then(function (t) { return "data:image/" + (t.indexOf("iVBOR") === 0 ? "png" : t.indexOf("UklGR") === 0 ? "webp" : t.indexOf("R0lGO") === 0 ? "gif" : "jpeg") + ";base64," + t; }), name);
  else window.__nvPdf(b64.then(function (t) { var bin = atob(t), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }), name);
}
window.__openCtxFile = openCtxFile;
function showFolderOf(x) {   // a file was just sent: show its folder on the page beside the chat, but never while a viewer is open
  var L = window.__lib;
  try {
    if (!x || !L || !L.on || (window.__nvOpen && window.__nvOpen())) return;
    if (x.k === "c" || x.id === "aicontext") L.showOther(); else if (x.k === "n" || x.k === "d") L.reveal(x.id);
  } catch (e) {}
}
function openFileCard(k, id, name, pg) {   // k: n = Notes file, p = photo, v = video, c / i = AiContext PDF / picture
  try { if (G && G.m === "max" && vp().w >= SIDEW && winVisible()) setMode("right"); } catch (er) {}   // wide screen: chat and viewer side by side
  if (k === "d") {
    try { if (vp().w < SIDEW || (G && G.m === "max")) closeAsk(); } catch (er) {}   // the chat would cover the folder
    if (id === "aicontext") { if (window.__aiCtx) window.__aiCtx.browse(); }
    else if (window.__lib && window.__lib.goTo) window.__lib.goTo(id);
  }
  else if (k === "c" || k === "i") openCtxFile(id, name || "", k === "i");
  else if (window.__lib && window.__lib.openFile) { window.__lib.openFile(id); if (pg) nvJump(name, pg); }
}
function nvJump(name, pg) {   // after the viewer has opened this file, scroll to the page (the pages are .nvp blocks in #nvI)
  var t0 = Date.now(), want = nvNorm(name);
  (function tick() {
    var t = document.getElementById("nvT"), ps = document.querySelectorAll("#nvI .nvp"), cur = nvNorm(t && t.textContent);
    if (t && (cur === want || cur.indexOf(want) >= 0) && ps.length >= pg && ps[pg - 1].getBoundingClientRect().height > 20) { try { ps[pg - 1].scrollIntoView({ block: "start" }); } catch (e) {} return; }
    if (Date.now() - t0 < 9000) setTimeout(tick, 250);
  })();
}
/* the sent files, drawn under the answer as buttons (fmt0 = the original formatter) */
function fmt(s) {
  s = String(s == null ? "" : s); var cards = [], opts = [];
  s = s.replace(ASKTOK, function (m, l) { opts = l.split("|"); return ""; });
  s = s.replace(FTOK, function (m, k, id, n, pg) { cards.push({ k: k, id: id, n: n, pg: pg }); return ""; });
  var h = fmt0(s.replace(/^\s+/, ""));
  if (cards.length) h += '<div class="ak-files">' + cards.map(function (c) { return '<button type="button" class="ak-file" data-k="' + esc(c.k) + '" data-id="' + esc(c.id) + '" data-n="' + esc(c.n) + '" data-p="' + esc(c.pg || "") + '">' + (c.k === "d" ? "\uD83D\uDCC1" : c.k === "v" ? "\uD83C\uDFAC" : c.k === "p" ? "\uD83D\uDDBC\uFE0F" : (c.k === "c" || c.k === "i") ? "\uD83D\uDCC5" : "\uD83D\uDCC4") + " " + esc(c.n) + " <b>Open" + (c.pg ? " p." + esc(c.pg) : "") + "</b></button>"; }).join("") + "</div>";
  if (opts.length) h += '<div class="ak-opts">' + opts.map(function (o) { return '<button type="button" class="ak-opt" data-t="' + esc(o) + '">' + esc(o) + '</button>'; }).join("") + '</div>';
  return h;
}
(function () {
  var st = document.createElement("style");
  st.textContent = ".ak-opts{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.ak-opt,#askBar button.ak-opt,#askWin button.ak-opt{display:inline-flex;width:auto;height:auto;min-height:0;flex:none;padding:6px 12px;border:2px solid #b794f6;border-radius:999px;background:rgba(183,148,246,.18);color:inherit;font:inherit;font-weight:700;font-size:13px;line-height:1.3;cursor:pointer;text-align:left;white-space:normal;max-width:100%}.ak-opt.on{background:#b794f6;color:#fff}" + ".ak-files{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.ak-file{border:2px solid #ffb6d9;background:rgba(255,182,217,.2);color:inherit;border-radius:14px;padding:6px 10px;font:inherit;font-weight:600;font-size:13px;cursor:pointer;text-align:left;max-width:100%}.ak-file b{margin-left:6px;color:#e0559b;font-size:12px}#askBar button.ak-file,#askWin button.ak-file{display:inline-flex;align-items:center;gap:4px;width:auto;height:auto;min-height:0;flex:none;padding:6px 10px;border:2px solid #ffb6d9;border-radius:14px;background:rgba(255,182,217,.2);color:inherit;font-size:13px;font-weight:600;line-height:1.3;text-align:left;white-space:normal;max-width:100%}";
  st.textContent += "#askWin .ak-h{cursor:default}#askWin .ak-mdr{flex-wrap:wrap;align-items:center;gap:4px;padding:4px 8px 0}#askWin .ak-mdr .ak-cb{flex:1;align-self:center;padding:2px 4px;gap:6px}#askWin .ak-stat{border-top:0;padding:2px 12px}#askWin .ak-f{padding:5px 7px}#askWin .ak-f textarea{min-height:40px}" +
    "#askWin.kb .ak-mdr,#askWin.kb .ak-stat,#askWin.kb .ak-rz,#askWin.kb .ak-f .pk,#askWin.kb .ak-f .snd{display:none}#askWin.kb .ak-h{padding:2px 8px}#askWin.kb .ak-h small{display:none}#askWin.kb .ak-f{flex-wrap:nowrap}#askWin.kb .ak-f textarea{flex:1 1 auto}#askWin.kb .ak-in{border-radius:0}";
  st.textContent += "#askWin .ak-t #akWho{display:none}#askWin .ak-t .ak-stat{padding:0;border:0;background:none;color:inherit;font-weight:400}#askWin .ak-t .ak-stat u{color:inherit;font-weight:700}" +
    "#askWin .ak-h{padding:4px 8px}#askWin .ak-f{flex-wrap:wrap;align-items:center;gap:4px;padding:5px 6px}#askWin .ak-f::after{content:'';order:2;flex-basis:100%}" +
    "#askWin .ak-f textarea{order:1;flex:1 1 0;min-width:0;min-height:36px}#askWin .ak-f #akSend{order:1;width:44px;height:36px;margin:0;border-radius:14px}" +
    "#askWin .ak-f .pk,#askWin .ak-f .snd{order:3;width:28px;height:28px;font-size:13px;align-self:center}#askWin .ak-f .pk svg{width:15px;height:15px}" +
    "#askWin .ak-f .ak-mdr{order:4;flex:1 1 0;min-width:0;display:flex;flex-wrap:nowrap;align-items:center;justify-content:flex-end;gap:4px;padding:0}#askWin .ak-f .ak-md{width:auto;height:28px;min-width:0;flex:0 1 auto;padding:0 8px!important;font-size:11px}#askWin .ak-md .mdl{display:none}" +
    "#askWin .ak-mdr .ak-cb{flex:none;align-self:center;padding:0;gap:4px;font-size:11.5px;flex-wrap:nowrap}" +
    "#askWin .ak-f{position:relative}" +
    "#askWin .ak-grp{display:flex;align-items:center;flex:0 1 auto;min-width:0;max-width:100%;gap:7px}" +
    "#askWin .ak-grp .ak-md{flex:0 1 auto;min-width:88px;max-width:100%;height:26px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border-radius:999px!important;background:var(--panel,#fff)!important;box-shadow:0 0 0 2px var(--au,#ff7ab8),0 0 8px var(--au,#ff7ab8)!important}" +
    "#askWin .ak-grp .ak-cb{flex:none;box-sizing:border-box;height:26px;padding:0 8px 0 5px;border:2px solid var(--accent,#ff7ab8);border-radius:999px;background:var(--panel,#fff)}" +
    "#askWin.sl .ak-c1{display:none}#askWin:not(.wide):not(.kb):not(.typing) .ak-mdr,#askWin:not(.wide):not(.kb):not(.typing) .ak-grp{display:contents}#askWin:not(.wide) .ak-f .ak-cb{order:4;margin-left:auto}#askWin:not(.wide) .ak-f .ak-md{position:absolute;left:8px;bottom:calc(100% + 4px);margin:0;z-index:4;height:22px;min-width:0;max-width:calc(100% - 16px);padding:0 7px!important;box-shadow:0 0 0 1.5px var(--au,#ff7ab8),0 0 6px var(--au,#ff7ab8)!important}#askWin:not(.wide):not(.kb):not(.typing) .ak-m{padding-bottom:34px!important}#askWin .ak-f .ak-md .mdl{display:inline;margin-left:3px}" +
    "#askWin .ak-cb .ak-cx{position:absolute;left:6px;right:6px;bottom:calc(100% + 6px);z-index:6;box-sizing:border-box;padding:8px 10px;border-radius:12px;background:var(--panel,#fff);border:2px solid var(--au,#ff7ab8);box-shadow:0 4px 14px var(--shadow,rgba(60,30,90,.25))}" +
    "#askWin.wide .ak-f{flex-wrap:nowrap;align-items:center}#askWin.wide .ak-f::after{display:none}#askWin.wide .ak-f #akPic{order:1}#askWin.wide .ak-f #akMic{order:2}#askWin.wide .ak-f .ak-mdr{order:3;flex:0 1 auto}#askWin.wide .ak-f textarea{order:4;flex:1 1 auto}#askWin.wide .ak-f .snd{order:5}#askWin.wide .ak-f #akSend{order:6}" +
    "#askWin.typing .ak-f .ak-mdr,#askWin.typing .ak-f .pk,#askWin.typing .ak-f .snd,#askWin.typing .ak-f::after{display:none}#askWin.typing .ak-f{flex-wrap:nowrap}" +
    "#askWin.dkm.sdk .ak-rz[data-d=w],#askWin.dkm:not(.sdk) .ak-rz[data-d=n]{display:block}#askWin.dkm.sdk .ak-rz[data-d=w]::after{left:16px}#askWin.dkm:not(.sdk) .ak-rz[data-d=n]::after{top:16px}" +
    "#askWin .ak-side{position:absolute;left:0;bottom:0;width:220px;box-sizing:border-box;overflow-y:auto;padding:8px;border-right:1px solid var(--line);background:var(--panel,#fff)}#askWin .ak-side .hc.on{background:var(--line)}#askWin .ak-side .ak-st2{display:flex;gap:6px}#askWin .ak-side .ak-st2 [data-new]{flex:1}#askWin .ak-side [data-more]{display:block;width:100%}#askWin .ak-in.sb>.ak-m,#askWin .ak-in.sb>.ak-mdr,#askWin .ak-in.sb>.ak-f,#askWin .ak-in.sb>.ak-ph{margin-left:220px}#askWin .ak-in.sb #akHist{display:none}#askWin .ak-in.sb>.ak-pop{left:228px}";
  st.textContent += ".ak-cb{align-self:stretch;box-sizing:border-box;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:5px 12px;font-size:12.5px;color:var(--text,#333)}.ak-cb .ak-cl{cursor:pointer;font-weight:700;white-space:nowrap}.ak-cb .ak-cs{flex:1}" +
    "#askBar .ak-cb{padding:4px 10px;background:var(--panel,#fff);border:1px solid var(--line);border-radius:16px;box-shadow:0 0 0 1px var(--au,#ff7ab8),0 3px 10px var(--shadow,rgba(60,30,90,.25))}" +
    ".ak-cb .ak-cx{display:none;flex-basis:100%;white-space:normal;font-size:12px;line-height:1.4;color:var(--muted,#666);padding:2px 2px 3px}.ak-cb.open .ak-cx{display:block}" +
    "#askBar button.ak-ci,#askWin button.ak-ci{flex:none;display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;min-height:0;padding:0;border:1px solid var(--muted,#999);border-radius:50%;background:transparent;color:var(--muted,#777);font:italic 700 11px/1 Georgia,serif;cursor:pointer;box-shadow:none;transform:none}" +
    "#askBar button.ak-sw,#askWin button.ak-sw{flex:none;position:relative;display:block;width:34px;height:19px;min-height:0;padding:0;border:0;border-radius:999px;background:var(--line,#ccc);cursor:pointer;box-shadow:none;transform:none}.ak-sw i{position:absolute;top:2px;left:2px;width:15px;height:15px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.35);transition:left .15s}#askBar button.ak-sw.on,#askWin button.ak-sw.on{background:var(--accent,#ff7ab8)}.ak-sw.on i{left:17px}" +
    "#askBar button.ak-ce,#askWin button.ak-ce,#askBar button.ak-cr,#askWin button.ak-cr{flex:none;display:inline-block;width:auto;height:auto;min-height:0;padding:2px 8px;border:1px solid var(--line,#ddd);border-radius:9px;background:transparent;color:var(--text,#333);font-size:11.5px;box-shadow:none;transform:none;cursor:pointer}";
  document.head.appendChild(st);
  var seenNv = null;
  new MutationObserver(function () { var nv = viewerEl(); if (nv && nv !== seenNv) { seenNv = nv; new MutationObserver(function () { try { fitViewer(); } catch (e) {} }).observe(nv, { attributes: true, attributeFilter: ["class"] }); } try { fitViewer(); } catch (e) {} }).observe(document.body, { childList: true });
  setInterval(function () { var nv = viewerEl(); if (nv && !nv.classList.contains("hidden")) { try { fitViewer(); } catch (e) {} } }, 1200);   // the docked group chat may change the free width
  window.__bear.openFile = openFileCard;   // the group chat draws its own buttons and calls this
  window.__bear.sys = sysText;   // the group chat uses the same base prompt
  document.addEventListener("click", function (e) {
    var o = e.target.closest && e.target.closest(".ak-opt");
    if (o) { e.preventDefault(); if (typeof pending !== "undefined" && !pending && S.setup) { o.classList.add("on"); sendText(o.getAttribute("data-t") || ""); } return; }   // a tapped option is sent as the student's next message
    var b = e.target.closest && e.target.closest(".ak-file"); if (!b) return;
    e.preventDefault(); openFileCard(b.getAttribute("data-k"), b.getAttribute("data-id"), b.getAttribute("data-n") || "", parseInt(b.getAttribute("data-p"), 10) || 0);
  });
})();

async function gemini(hist, text, note, shot, onText) {
  var shotP = shot && shot.img, pageText = shot ? shot.text : "", ui = (shot && shot.imgs) || [], mine = ui.length;
  if (window.__askMock) { var mr = await window.__askMock(hist, text, note, shot); if (S.sound) speakTTS(mr); return mr; }   // (test hook)
  var g = (window.__gem && window.__gem()) || {}, key = g.k;
  if (!key && g.u) key = (await (await fetch(g.u)).text()).trim();
  if (!key) throw new Error("no Gemini key");
  stopVoice(); if (S.sound) audioUnlock();
  if (QS.d !== pacDay()) await qLoad(); else qLoad();   // the counters refresh in the background (they are not worth waiting for)
  await resolveModels(key);
  var cands = candidates(), cErr = null;
  if (cands.length) {
    try { var cx = await ctxFlow(hist, text, note, shotP, pageText, ui, key, cands, onText); if (cx) return cx; } catch (e) {}   // Notes mode (the AI may look in the website files); null = the normal way
    cands = candidates();
    var imgs0 = await imgList(ui, shotP);
    if (cands.length) {
      try {
        var rc = await geminiSeq(cands, key, buildPrompt(hist, text, note, imgs0.length > mine, pageText, mine), imgs0, onText, { say: onText });
        lastUsed = rc.m; paintMd(); if (onText) try { onText(rc.t); } catch (e) {} if (S.sound) speakTTS(rc.t); return rc.t;
      } catch (e) { cErr = e; }   // every Gemini model failed: the voice model below tries
    }
  }
  if (ui.some(function (x) { return x && typeof x === "object" && x.mime !== "image/jpeg"; })) throw new Error("the Gemini models could not read your file right now (" + String((cErr && cErr.message) || "none is free").slice(0, 80) + "). Try again in a minute");   // the voice model cannot read PDFs / PNGs, so it must not guess
  lastUsed = BM_LIVE; paintMd();
  // if the server refuses the picture or the voice setting, the next try drops it, so a question never fails only because of an extra
  var tries = []; if (shotP || mine) tries.push({ img: true, voice: S.sound }); if (mine) { if (S.sound) tries.push({ img: true, voice: false }); } else { tries.push({ img: false, voice: S.sound }); if (S.sound) tries.push({ img: false, voice: false }); }
  var last;
  for (var i = 0; i < tries.length; i++) {
    try { return await geminiOnce(g, key, buildPrompt(hist, text, note, tries[i].img && !!shotP, pageText, mine), tries[i].img ? { u: ui, p: shotP } : null, tries[i].voice, onText); }
    catch (e) { last = e; if (/timeout/.test(e.message)) break; }
  }
  throw last || new Error("no reply");
}
var VOICES = [["Leda", "young"], ["Zephyr", "bright"], ["Puck", "upbeat"], ["Aoede", "breezy"], ["Achird", "friendly"], ["Sulafat", "warm"], ["Achernar", "soft"], ["Kore", "firm"], ["Charon", "calm"], ["Fenrir", "excited"]];   // names of Gemini's ready-made voices
function voiceName() { var v = ls("askVoice"); return VOICES.some(function (x) { return x[0] === v; }) ? v : "Leda"; }
async function previewVoice(name, btn) {   // plays one short sentence in that voice so the student can hear what it sounds like
  var old = btn.textContent; btn.disabled = true; btn.textContent = "…";
  try {
    var g = (window.__gem && window.__gem()) || {}, key = g.k; if (!key && g.u) key = (await (await fetch(g.u)).text()).trim(); if (!key) throw new Error("no key");
    stopVoice(); audioUnlock();
    await geminiOnce(g, key, "Say exactly this sentence in a cheerful voice and nothing else: Hi! I am Teddy, your study buddy!", null, name);
    btn.textContent = old;
  } catch (e) { btn.textContent = "✗ failed"; setTimeout(function () { btn.textContent = old; }, 1800); }
  btn.disabled = false;
}
var EMO = ["🧸", "✨", "😊", "💜", "🌟", "🍀", "🌸"];
function tidy(r) {   // every answer ends with an emoji; the very first answer of a visit also gets one tiny tip
  r = String(r).trim();
  if (!/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u2B50\u2764]\uFE0F?\s*$/u.test(r)) r += " " + EMO[Math.floor(Math.random() * EMO.length)];
  if (!S.tip && !S.shot) { S.tip = true; r += "\n\n" + (/[\u0980-\u09FF]/.test(r) ? "👀 টিপ: তুমি যে পেজ দেখছ সেটা আমি দেখতে চাইলে 🖥️ চাপো!" : "👀 Tip: tap 🖥️ if you want me to see the page you are looking at!"); }
  return r;
}

// ---------- look (all colours come from the website theme variables, so the chat follows the theme and dark mode) ----------
var CSS = [
  // "Ask AI" button next to the bear: a raised pill like the site's other buttons, with a little tail pointing at the bear
  ".kask{position:absolute;left:-37px;top:38px;height:16px;padding:0 5px;border:1.5px solid #fff;border-radius:9px;background:var(--accent,#8a4dff);color:var(--onacc,#fff);font:800 8.5px/1 system-ui,-apple-system,sans-serif;letter-spacing:.2px;white-space:nowrap;display:flex;align-items:center;gap:2px;cursor:pointer;box-shadow:0 2px 0 var(--accentD,#5b3fb0),0 2px 5px var(--shadow,rgba(80,40,160,.35));touch-action:manipulation;-webkit-tap-highlight-color:transparent;animation:kaskp 5s ease-in-out infinite}",
  ".kask:before{content:'';position:absolute;right:-3px;bottom:1px;width:6px;height:6px;background:inherit;border-right:1.5px solid #fff;border-bottom:1.5px solid #fff;transform:rotate(-45deg) skew(8deg,8deg);border-radius:0 0 3px 0}",
  ".kask.kr{left:auto;right:-37px}.kask.kr:before{display:none}.kask:after{content:'';position:absolute;inset:-8px}.kask:active{transform:translateY(1px);box-shadow:0 1px 0 var(--accentD,#5b3fb0)}@keyframes kaskp{0%,86%,100%{transform:scale(1)}92%{transform:scale(1.1) rotate(-4deg)}}",
  ".askb{pointer-events:auto;cursor:pointer;height:18px;padding:0 7px;border:1.5px solid #fff;border-radius:10px;background:var(--accent,#8a4dff);color:var(--onacc,#fff);font:800 9.5px/1 system-ui,-apple-system,sans-serif;white-space:nowrap;display:flex;align-items:center;box-shadow:0 2px 0 var(--accentD,#5b3fb0),0 3px 7px rgba(0,0,0,.3);-webkit-tap-highlight-color:transparent;flex:none}.askb:after{content:'';position:absolute;inset:-6px}.askb:active{transform:translateY(2px);box-shadow:none}",
  // profile
  "#kProf{position:fixed;top:10px;right:10px;z-index:60;height:42px;max-width:min(190px,calc(100vw - 70px));box-sizing:border-box;padding:3px 13px 3px 4px;margin:0;border-radius:21px;border:2px solid var(--line);background:var(--panel);color:var(--text);cursor:pointer;box-shadow:0 2px 8px var(--shadow);display:flex;align-items:center;gap:8px;font:inherit;text-align:left}body.night #kProf{right:84px}#kProf:active{transform:translateY(1px)}#kProf .kpt{display:flex;flex-direction:column;min-width:0;line-height:1.15}#kProf .kpt b{font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#kProf .kpt small{font-size:10.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
  ".kpbox{z-index:10006;width:min(270px,calc(100vw - 20px));box-sizing:border-box;padding:12px;border-radius:16px;border:1px solid var(--line);background:var(--panel);color:var(--text);box-shadow:0 8px 24px var(--shadow,rgba(0,0,0,.3));font:13px/1.35 system-ui,-apple-system,sans-serif}.kpbox.fx{position:fixed;top:52px;right:10px}.kpbox.ab{position:absolute;top:46px;left:8px;z-index:9}",
  ".kpbox .kp-top{display:flex;align-items:center;gap:10px;margin-bottom:9px}.kpbox .kp-top div{min-width:0}.kpbox b{display:block;font-size:14px}.kpbox small{display:block;color:var(--muted);font-size:11.5px}",
  ".kpbox input{width:100%;box-sizing:border-box;border:1.5px solid var(--line);border-radius:10px;padding:8px 10px;font:inherit;font-size:15px;letter-spacing:1px;background:var(--panel);color:var(--text);outline:0}.kpbox input:focus{border-color:var(--accent)}",
  ".kpbox .ak-n{min-height:15px;font-size:11.5px;margin:4px 0 0;color:var(--muted)}.kpbox .kp-row{display:flex;gap:6px;margin-top:8px}.kpbox .kp-row button{border:0;border-radius:10px;padding:7px 12px;font:inherit;font-size:12.5px;cursor:pointer;background:var(--accent);color:var(--onacc)}.kpbox .kp-voice{display:flex;gap:6px;margin-top:8px}.kpbox .kp-voice select{flex:1;min-width:0;border:1px solid var(--line);border-radius:10px;padding:6px 6px;font:inherit;font-size:12.5px;background:var(--panel);color:var(--text)}.kpbox .kp-voice button{flex:none;border:0;border-radius:10px;padding:6px 10px;background:var(--accent);color:var(--onacc);font:inherit;font-size:12px;cursor:pointer}.ios .kpbox select{font-size:16px}.kpbox .kp-hist{width:100%;margin-top:8px;border:1px solid var(--line);border-radius:10px;padding:8px 12px;font:inherit;font-size:12.5px;cursor:pointer;background:var(--bg,transparent);color:var(--text);text-align:left}.kpbox .kp-row button.alt{background:transparent;color:var(--text);border:1px solid var(--line)}.kpbox .kp-row button.alt{border:2px solid var(--accent);background:color-mix(in srgb,var(--accent) 16%,var(--panel));font-weight:700;box-shadow:0 2px 0 var(--accent)}.kpbox #kpPwRow button{flex:1;padding:9px 8px}",
  ".kpbox .kp-size{display:flex;align-items:center;gap:6px;margin-top:8px;font-size:12.5px}.kpbox .kp-size input{flex:1;min-width:0;padding:0;border:0;letter-spacing:0}.kpbox .kp-size button{border:0;border-radius:10px;padding:5px 9px;background:var(--accent);color:var(--onacc);cursor:pointer}",
  ".kpbox .kp-theme{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;margin-top:8px;font-size:12.5px}.kpbox .kp-seg{flex:1 1 100%;display:flex;border:2px solid var(--accent);border-radius:999px;overflow:hidden;background:var(--panel)}.kpbox .kp-seg button{flex:1;border:0;border-radius:0;padding:6px 2px;font:inherit;font-size:12px;font-weight:700;cursor:pointer;background:transparent;color:var(--text)}.kpbox .kp-seg button.on{background:var(--accent);color:var(--onacc)}",
  "#askWin button,.kpbox button,#kProf{margin:0;font-family:inherit}#askWin button,.kpbox button{box-shadow:none;transform:none}",
  ".ak-av{display:inline-flex;align-items:center;justify-content:center;border-radius:50%;overflow:hidden;color:#3b2f45;font-weight:700;flex:none;vertical-align:middle}.ak-av.g{background:var(--line,#e6dcf5)}.ak-av img{width:100%;height:100%;object-fit:cover}",
  // quiz ID line
  ".kqid{margin-top:7px;font-size:11px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}.kqid input{flex:1;min-width:120px;box-sizing:border-box;padding:5px 8px;border:1.5px solid var(--line,#c9b8f0);border-radius:9px;font:inherit;font-size:12px;background:var(--panel,#fff);color:var(--text,#3b2f45);outline:0}.kqid .ed{cursor:pointer;opacity:.85;text-decoration:underline}",
  // chat window: outer box carries the resize handles, .ak-in is the rounded body
  "#askWin{position:fixed;left:0;top:0;width:320px;height:420px;z-index:10004;color:var(--text,#3b2f45);font:13px/1.35 system-ui,-apple-system,'Segoe UI',sans-serif}#askWin.hidden{display:none}",
  "#askWin.dk .ak-rz{display:none}#askWin.dkr .ak-rz[data-d=w],#askWin.dkl .ak-rz[data-d=e],#askWin.dkb .ak-rz[data-d=n]{display:block}#askWin.dkr .ak-rz[data-d=w]::after,#askWin.dkl .ak-rz[data-d=e]::after{content:'';position:absolute;left:10px;top:50%;width:8px;height:64px;margin-top:-32px;border-radius:5px;background:var(--accent,#ff6fae);opacity:.8}#askWin.dkb .ak-rz[data-d=n]::after{content:'';position:absolute;top:10px;left:50%;height:8px;width:64px;margin-left:-32px;border-radius:5px;background:var(--accent,#ff6fae);opacity:.8}#askWin.snp{transition:left .18s,top .18s,width .18s,height .18s}.ak-bk{display:none}#askWin.fc .ak-bk{display:inline-flex;align-items:center;gap:3px;flex:none;height:30px;padding:0 12px 0 8px;border:0;border-radius:15px;background:rgba(255,255,255,.28);color:inherit;font:700 13px/1 system-ui,sans-serif;cursor:pointer}#askWin .ak-bk svg{width:16px;height:16px}#askWin.fc.fcd:not(.fcf) .ak-rz[data-d=w]{display:block}#askWin.fc:not(.fcd):not(.fcf) .ak-rz{display:block}#askWin.fc.fcd .ak-rz::after{opacity:.8}.ak-rz:after{transition:transform .15s,opacity .15s}.ak-rz:active:after{transform:scale(1.12);opacity:1}.nv.snpv{transition:left .18s,right .18s,bottom .18s}#akSnap{position:fixed;z-index:10003;display:none;pointer-events:none;box-sizing:border-box;border:2px dashed var(--accent,#ff6fae);background:rgba(255,120,180,.16);border-radius:16px}",
  ".ak-in{position:absolute;inset:0;display:flex;flex-direction:column;background:var(--panel,#fff);border:1px solid var(--line);border-radius:16px;box-shadow:0 10px 34px var(--shadow,rgba(60,30,90,.4)),0 2px 8px rgba(0,0,0,.18);overflow:hidden}",
  ".ak-rz{position:absolute;z-index:8;touch-action:none}.ak-rz[data-d=n]{top:-14px;left:16px;right:16px;height:28px;cursor:ns-resize}.ak-rz[data-d=s]{bottom:-14px;left:16px;right:16px;height:28px;cursor:ns-resize}.ak-rz[data-d=e]{right:-14px;top:16px;bottom:16px;width:28px;cursor:ew-resize}.ak-rz[data-d=w]{left:-14px;top:16px;bottom:16px;width:28px;cursor:ew-resize}",
  ".ak-rz[data-d=ne]{top:-9px;right:-9px;width:26px;height:26px;cursor:nesw-resize}.ak-rz[data-d=nw]{top:-9px;left:-9px;width:26px;height:26px;cursor:nwse-resize}.ak-rz[data-d=se]{bottom:-9px;right:-9px;width:26px;height:26px;cursor:nwse-resize}.ak-rz[data-d=sw]{bottom:-9px;left:-9px;width:26px;height:26px;cursor:nesw-resize}",
  ".ak-in.hist .ak-f,.ak-in.hist .ak-stat{display:none}",
  ".hh{display:flex;align-items:center;gap:6px;position:sticky;top:-8px;z-index:2;margin:-8px -8px 4px;padding:7px 8px;background:var(--bg,#fbf9ff);border-bottom:1px solid var(--line)}.hh b{flex:1;font-size:13px}.hh button{border:0;border-radius:10px;padding:5px 10px;font:inherit;font-size:11.5px;cursor:pointer;background:var(--line);color:var(--text)}",
  ".hd{display:flex;align-items:center;justify-content:space-between;font-size:10.5px;font-weight:700;color:var(--muted);margin-top:8px;letter-spacing:.3px;text-transform:uppercase}.hc{display:flex;align-items:center;gap:4px;background:var(--panel);border:1px solid var(--line);border-radius:11px;padding:6px 4px 6px 10px;cursor:pointer;margin-top:4px}.hc:active{background:var(--line)}.hc-x{flex:1;min-width:0}.hc-t{font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hc-s{font-size:10.5px;color:var(--muted)}",
  ".mb{border:0;background:none;color:var(--muted);font-size:18px;line-height:1;padding:3px 8px;cursor:pointer}.ak-mnu{position:absolute;z-index:12;background:var(--panel);color:var(--text);border:1px solid var(--line);border-radius:11px;box-shadow:0 6px 18px var(--shadow,rgba(0,0,0,.3));padding:4px}.ak-mnu button{display:block;border:0;background:none;color:var(--text);padding:9px 12px;font:inherit;font-size:12.5px;cursor:pointer;white-space:nowrap}",
  ".ak-rz:after{content:'';position:absolute;background:var(--accent);box-shadow:0 0 0 1.5px #fff,0 1px 4px rgba(0,0,0,.35);pointer-events:none;opacity:.92}",
  ".ak-rz[data-d=n]:after,.ak-rz[data-d=s]:after{left:50%;top:10px;width:64px;height:8px;margin-left:-32px;border-radius:5px}.ak-rz[data-d=e]:after,.ak-rz[data-d=w]:after{top:50%;left:10px;width:8px;height:64px;margin-top:-32px;border-radius:5px}",
  ".ak-rz[data-d=ne]:after,.ak-rz[data-d=nw]:after,.ak-rz[data-d=se]:after,.ak-rz[data-d=sw]:after{width:12px;height:12px;border-radius:50%}.ak-rz[data-d=nw]:after{left:3px;top:3px}.ak-rz[data-d=ne]:after{right:3px;top:3px}.ak-rz[data-d=sw]:after{left:3px;bottom:3px}.ak-rz[data-d=se]:after{right:3px;bottom:3px}",
  ".ak-stat{flex:none;padding:3px 10px;font-size:10.5px;color:var(--muted);background:var(--panel);border-top:1px solid var(--line);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ak-stat.on{color:var(--ok,#1f8a54);font-weight:600}.ak-stat u{cursor:pointer;margin-left:4px;color:var(--text);font-weight:400}",
  ".ak-hint{align-self:stretch;background:var(--panel);border:1px dashed var(--accent);border-radius:11px;padding:6px 26px 6px 9px;font-size:11px;color:var(--text);position:relative}.ak-hint span{position:absolute;right:8px;top:5px;cursor:pointer;opacity:.7}",
  ".ak-pop .kp-top{display:flex;align-items:center;gap:10px;margin-bottom:8px}.ak-pop .kp-top b{font-size:13.5px;margin:0}.ak-pop .kp-top small{display:block}.ak-pc{position:absolute;right:10px;top:7px;cursor:pointer;opacity:.6}.ak-row button.sel{box-shadow:0 0 0 2px var(--accent);font-weight:700}",
  "#kqLog{margin-top:12px;border-top:1px dashed var(--line);padding-top:10px;color:var(--text)}#kqLog .ql-h b{display:block;font-size:13.5px}#kqLog .ql-h small{color:var(--muted);font-size:11px}#kqLog .ql-e{font-size:12px;color:var(--muted);padding:8px 0}",
  ".ql-i{border:1px solid var(--line);border-radius:11px;padding:6px 9px;margin-top:6px;background:var(--panel)}.ql-i summary{font-size:12.5px;cursor:pointer;line-height:1.3}.ql-i summary small{display:block;color:var(--muted);font-size:10.5px}.ql-o{font-size:12px;padding:2px 0 2px 4px}.ql-o b{display:inline-block;width:16px}.ql-o.ok{color:var(--ok,#1f8a54);font-weight:600}.ql-o.bad{color:color-mix(in srgb,#e5484d 78%,var(--text));font-weight:600}",
  "#kqLog button.ql-m{margin:8px 0 0;border:0;border-radius:11px;padding:6px 12px;font:inherit;font-size:12px;cursor:pointer;background:var(--line);color:var(--text);box-shadow:none}",
  ".ak-h{position:relative;display:flex;align-items:center;gap:6px;padding:7px 8px;background:var(--accent);color:var(--onacc,#fff);flex:none;cursor:move;touch-action:none;user-select:none;-webkit-user-select:none}.ak-h .ak-t{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.15}.ak-h b{font-size:13px}.ak-h small{font-size:10.5px;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
  ".ak-pf,.ak-ib{border:0;background:rgba(255,255,255,.28);border-radius:50%;width:28px;height:28px;padding:0;display:flex;align-items:center;justify-content:center;font-size:13px;cursor:pointer;color:inherit;flex:none}.ak-pf{background:none;width:30px;height:30px}",
  ".ak-m{flex:1;overflow-y:auto;padding:8px;display:flex;flex-direction:column;gap:5px;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;background:var(--bg,#fbf9ff)}",
  ".ak-b{max-width:88%;padding:5px 9px 3px;border-radius:13px;word-wrap:break-word;overflow-wrap:anywhere}.ak-b.u{align-self:flex-end;background:var(--accent);color:var(--onacc,#fff);border-bottom-right-radius:4px}.ak-b.b{align-self:flex-start;background:var(--panel,#fff);color:var(--text);border:1px solid var(--line);border-bottom-left-radius:4px}",
  ".ak-x{font-size:12.5px;line-height:1.38}.ak-b i{display:block;text-align:right;font-style:normal;font-size:9.5px;opacity:.6;margin-top:1px}",
  ".ak-old,.ak-retry{align-self:center;border:0;background:var(--line);color:var(--text);border-radius:12px;padding:4px 12px;font:inherit;font-size:11.5px;cursor:pointer}.ak-st{align-self:center;font-size:11px;color:var(--muted);padding:2px 6px;text-align:center}",
  ".ak-typ{align-self:flex-start;background:var(--panel);color:var(--text);border:1px solid var(--line);border-radius:13px;padding:6px 11px;font-size:12px}.ak-typ span{display:inline-block;animation:akd 1.2s infinite}.ak-typ span:nth-child(2){animation-delay:.2s}.ak-typ span:nth-child(3){animation-delay:.4s}@keyframes akd{0%,60%,100%{opacity:.25}30%{opacity:1}}",
  ".ak-f{display:flex;gap:6px;padding:7px;background:var(--panel);border-top:1px solid var(--line);flex:none}.ak-f textarea{flex:1;resize:none;border:1.5px solid var(--line);border-radius:14px;padding:7px 10px;font:inherit;font-size:13px;max-height:84px;outline:0;background:var(--panel);color:var(--text)}.ak-f textarea:focus{border-color:var(--accent)}.ak-f textarea:disabled{opacity:.6}",
  ".ak-f button{border:0;border-radius:50%;width:34px;height:34px;flex:none;background:var(--accent);color:var(--onacc,#fff);font-size:15px;cursor:pointer;align-self:flex-end}.ak-f button:disabled{opacity:.45}",
  ".ak-pop{position:absolute;left:8px;right:8px;top:48px;z-index:5;background:var(--panel);color:var(--text);border:2px solid var(--accent);border-radius:14px;padding:9px 10px;box-shadow:0 8px 22px var(--shadow,rgba(60,30,90,.3));font-size:12px}.ak-pop.hidden{display:none}.ak-pop b{display:block;font-size:13px;margin-bottom:2px}.ak-pop small{color:var(--muted)}",
  ".ak-row{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}.ak-row button{border:0;border-radius:11px;padding:7px 11px;font:inherit;font-size:12px;cursor:pointer;background:var(--accent);color:var(--onacc,#fff)}.ak-row button.alt{background:transparent;color:var(--text);border:1px solid var(--line)}",
  ".ab-dots{letter-spacing:2px;opacity:.7}",
  "#askBar{position:fixed;z-index:10004;left:0;bottom:12px;width:300px;display:flex;flex-direction:column;gap:6px;color:var(--text,#3b2f45);font:13px/1.35 system-ui,-apple-system,'Segoe UI',sans-serif}#askBar.hidden{display:none}",
  ".ab-row{position:relative;display:flex;align-items:flex-end;gap:5px;background:var(--panel,#fff);border:1px solid var(--line);border-radius:22px;padding:5px 5px 5px 12px;box-shadow:0 6px 22px var(--shadow,rgba(60,30,90,.35)),0 2px 6px rgba(0,0,0,.15)}",
  ".ab-row textarea{flex:1;min-width:0;resize:none;border:0;outline:0;background:transparent;color:var(--text);font:inherit;font-size:13px;line-height:1.3;max-height:110px;padding:7px 0;margin:0}.ab-row textarea:disabled{opacity:.6}",
  ".ab-md{align-self:stretch;box-sizing:border-box;text-align:center;padding:2px 10px;border-radius:999px;background:var(--panel,#fff);border:1px solid var(--line);box-shadow:0 0 0 1px var(--au,#ff7ab8),0 3px 10px var(--shadow,rgba(60,30,90,.25));font-size:10.5px;line-height:1.5;color:var(--muted,#777);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;-webkit-tap-highlight-color:transparent}.ab-md i{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--au,#ff7ab8);margin-right:5px;vertical-align:0}.ab-md span{opacity:.7}.ab-md:active{transform:translateY(1px)}.ab-pop{overflow-y:auto;overscroll-behavior:contain}.ak-mm.abm{position:fixed;z-index:10007;left:auto;right:auto}.ak-mm.abm button.mr{margin:0;font-family:inherit;transform:none}.kpbox .kp-size button#kpWalk{position:relative;flex:none;width:44px;min-width:44px;height:24px;padding:0;border:0;border-radius:999px;background:var(--line,#c9c9d2);cursor:pointer;transition:background .2s}.kpbox .kp-size button#kpWalk::after{content:'';position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.35);transition:transform .2s}.kpbox .kp-size button#kpWalk.on{background:var(--accent,#8a4dff)}.kpbox .kp-size button#kpWalk.on::after{transform:translateX(20px)}",
  "#askBar button{flex:none;width:32px;height:32px;border:0;border-radius:50%;padding:0;margin:0;display:flex;align-items:center;justify-content:center;font-size:15px;line-height:1;cursor:pointer;background:var(--line);color:var(--text);box-shadow:none;transform:none;font-family:inherit}",
  "#askBar button.go,#askBar button.on{background:var(--accent);color:var(--onacc,#fff)}#askBar button:disabled{opacity:.45}#askBar button.ab-x{position:absolute;right:-4px;top:-9px;width:20px;height:20px;font-size:10px;background:var(--panel);box-shadow:0 1px 4px rgba(0,0,0,.3)}",
  ".ab-ans{background:var(--panel,#fff);border:1px solid var(--line);border-radius:16px;box-shadow:0 6px 22px var(--shadow,rgba(60,30,90,.35));padding:8px 11px 9px;max-height:min(42vh,300px);overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}.ab-ans.hidden{display:none}",
  ".ab-h{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--muted);margin-bottom:3px}.ab-h b{flex:1;color:var(--text)}.ab-h span{cursor:pointer;padding:0 4px}.ab-t{font-size:13px;line-height:1.42;word-wrap:break-word;overflow-wrap:anywhere}#askBar .ak-retry{width:auto;height:auto;border-radius:10px;padding:3px 10px;font-size:11.5px;display:inline-block}",
  ".ab-pop{background:var(--panel,#fff);color:var(--text);border:2px solid var(--accent);border-radius:16px;padding:10px 11px;box-shadow:0 6px 22px var(--shadow,rgba(60,30,90,.35));font-size:12px}.ab-pop.hidden{display:none}.ab-pop b,.ak-pop b{display:block;font-size:13px;margin-bottom:2px}",
  ".su-id{width:100%;box-sizing:border-box;border:1.5px solid var(--line);border-radius:11px;padding:7px 10px;margin-top:6px;font:inherit;font-size:14px;letter-spacing:.5px;background:var(--panel,#fff);color:var(--text);outline:0;text-align:center}.su-id:focus{border-color:var(--accent)}.ab-pop .ak-n,.ak-pop .ak-n{min-height:14px;font-size:11px;color:var(--muted);margin-top:3px}",
  ".ab-pop .ak-row button,#askBar .ak-row button{width:auto;height:auto;border-radius:11px;padding:7px 11px;font-size:12px;background:var(--accent);color:var(--onacc,#fff)}.ab-pop .ak-row button.alt,#askBar .ak-row button.alt{background:transparent;color:var(--text);border:1px solid var(--line)}",
  ".ak-f button.snd{background:var(--line);color:var(--text)}.ak-f button.snd.on{background:var(--accent);color:var(--onacc,#fff)}",
  "@media (max-width:430px){.kpbox{width:min(236px,calc(100vw - 20px));padding:10px}.kpbox input,.su-id{font-size:13px;padding:6px 8px}.kpbox .kp-top b{font-size:13px}.ab-pop,.ak-pop{font-size:11.5px}.ak-row button{padding:6px 9px;font-size:11.5px}}",
  ".pk{border:0;border-radius:50%;width:32px;height:32px;flex:none;background:var(--line);color:var(--text);font-size:15px;cursor:pointer;align-self:flex-end;padding:0}.pk:disabled{opacity:.45}.ak-f button.pk{background:var(--line);color:var(--text)}.pk.rec,.ak-f button.pk.rec{background:#e5484d;color:#fff;animation:pkrec 1s ease-in-out infinite}@keyframes pkrec{50%{opacity:.55}}",
  ".ak-ph{display:flex;align-items:center;gap:8px;padding:6px 8px;background:var(--panel,#fff);border-top:1px solid var(--line);border-radius:14px}.ak-ph img{height:46px;width:46px;object-fit:cover;border-radius:8px}.ak-ph b{cursor:pointer;font-size:14px;padding:4px 8px}.ak-ph.hidden{display:none}.ak-pic{display:block;max-width:100%;max-height:160px;border-radius:10px;margin-bottom:4px}",
  ".ak-ph{flex-wrap:wrap}.ak-ph .ph1{position:relative;display:inline-block}.ak-ph .ph1.fl{display:inline-flex;align-items:center;min-height:46px;padding:0 14px 0 10px;border-radius:10px;background:var(--line);font-size:12px;max-width:190px}.ak-ph .ph1.fl .fc{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ak-ph .ph1 b{position:absolute;top:-6px;right:-6px;width:20px;height:20px;padding:0;display:flex;align-items:center;justify-content:center;border-radius:50%;background:#e5484d;color:#fff;font-size:11px}",
  ".ab-row{flex-wrap:wrap;align-items:center;gap:4px 6px;padding:8px 8px 6px 12px}.ab-row textarea{order:0;flex:1 1 100%;min-height:46px;max-height:140px;font-size:14px;line-height:1.4;padding:6px 0}.ab-row #abPic{order:1}.ab-row #abMic{order:2}.ab-row #abSnd{order:3}.ab-row #abShot{order:3}.ab-row #abCv{order:4}.ab-row #abGo{order:5;margin-left:auto;width:56px;height:34px;border-radius:17px}",
  ".ak-f{flex-wrap:wrap;gap:6px}.ak-f textarea{order:0;flex:1 1 100%;min-height:46px;max-height:140px;font-size:14px;line-height:1.4}.ak-f #akPic{order:1}.ak-f #akMic{order:2}.ak-f #akSnd{order:3}.ak-f #akShot{order:3}.ak-f #akSend{order:5;margin-left:auto;width:60px;border-radius:17px}",
  ".pk{display:flex;align-items:center;justify-content:center}.pk svg{display:block}",
  ".ios .ab-row textarea,.ios .ak-f textarea,.ios .kpbox input,.ios .su-id,.ios .kqid input{font-size:16px}"
].join("");
var stEl = document.createElement("style"); stEl.textContent = CSS; document.head.appendChild(stEl);
var mdEl = document.createElement("style");
mdEl.textContent =
  "#askWin .ak-mdr{padding:4px 12px 0;display:flex;justify-content:flex-start}#askWin .ak-md{border:0!important;border-radius:999px!important;padding:5px 12px!important;font:700 12px system-ui,sans-serif;cursor:pointer;color:var(--text);background:var(--panel)!important;box-shadow:0 0 0 2px var(--au,#ff7ab8),0 0 12px var(--au,#ff7ab8)!important;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ak-md .mdl{opacity:.7;font-weight:600}" +
  ".ak-mm{position:absolute;z-index:14;left:8px;right:8px;max-height:72%;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;box-sizing:border-box;padding:8px;border-radius:18px;background:var(--panel);color:var(--text);border:1px solid var(--line);box-shadow:0 10px 30px rgba(0,0,0,.35);display:flex;flex-direction:column;gap:7px}" +
  ".ak-mm .mh{font-size:11.5px;opacity:.75;padding:0 4px}.ak-mm .mf{font-size:11px;opacity:.65;padding:2px 4px 0}" +
  "#askWin .ak-mm .mr{flex:none;position:relative;display:grid;grid-template-columns:1fr auto;gap:2px 8px;align-items:center;text-align:left;padding:8px 11px;border-radius:14px;border:0;background:var(--bg,transparent);color:var(--text);cursor:pointer;font:inherit;box-shadow:0 0 0 1.5px var(--au),0 0 9px color-mix(in srgb,var(--au) 70%,transparent)}" +
  ".ak-mm .mr .mn b{font-size:13.5px}.ak-mm .mr .mn em{font-style:normal;font-size:10px;background:var(--au);color:#fff;border-radius:999px;padding:1px 7px;margin-left:4px;vertical-align:1px}.ak-mm .mr small{display:block;font-size:11px;opacity:.7}" +
  ".ak-mm .mq{color:var(--au);letter-spacing:1px;font-size:12px;text-shadow:0 0 6px var(--au)}.ak-mm .ml{grid-column:1/3;height:5px;border-radius:99px;background:rgba(128,128,128,.25);overflow:hidden}.ak-mm .ml i{display:block;height:100%;border-radius:99px;background:var(--au)}.ak-mm .mu{grid-column:1/3;font-size:11px;opacity:.8}" +
  ".ak-mm .mr.best{animation:mdAura 1.8s ease-in-out infinite}.ak-mm .mr.sel{outline:2.5px solid var(--au);outline-offset:1px}" +
  "@keyframes mdAura{0%,100%{box-shadow:0 0 0 1.5px var(--au),0 0 8px var(--au)}50%{box-shadow:0 0 0 2px var(--au),0 0 22px 3px var(--au)}}" +
  ".ak-mm .mr.half{box-shadow:0 0 0 1.5px var(--au)}.ak-mm .mr.off{filter:grayscale(1);opacity:.5;cursor:not-allowed;box-shadow:0 0 0 1.5px #888}";
document.head.appendChild(mdEl);



// ---------- optional password: all of it lives in auth.js (this file only calls it) ----------
function idGate(v, cont) { if (window.__auth) window.__auth.idGate(v, cont); else cont(); }
function googleLogin() { if (window.__auth) window.__auth.googleLogin(); }
function pwPanel(mode) { if (window.__auth) window.__auth.pwPanel(mode); }
function paintPw(box) { if (window.__auth) window.__auth.paintPw(box); }
var viaOverride = "";   // set by openProfile(): who asked for the profile box (the chat), so the login alert says where it came from
window.__askCore = { ls: ls, api: api, post: post, getId: getId, setId: setId, tokOf: tokOf };   // what auth.js is allowed to use

// ---------- profile button (top-right of the page: picture + name + ID) + small profile box ----------
function host() { return document.fullscreenElement || document.body; }   // inside the PDF viewer's full screen, windows must live INSIDE the full-screen element or they stay hidden
function closeProfile() { var b = document.querySelector(".kpbox"); if (b) b.remove(); }
function showProfile(parent, cls) {
  var had = document.querySelector(".kpbox"); if (had) { var same = had.parentNode === parent; had.remove(); if (same) return; }
  var id = getId(), box = document.createElement("div"); box.className = "kpbox " + cls;
  box.innerHTML = '<div class="kp-top"><span id="kpAv"></span><div><b id="kpName"></b><small id="kpSub"></small></div></div><input id="kpId" inputmode="numeric" maxlength="8" placeholder="e.g. 25101000" value="' + esc(rememberedId()) + '" autocomplete="off"><div class="ak-n" id="kpN"></div><div class="kp-row"><button type="button" id="kpSave">Save</button><button type="button" class="alt" id="kpClear" title="Forget the ID on this phone. Nothing saved is deleted.">Log out</button></div><div class="kp-row" id="kpPwRow"></div><div class="kp-voice"><select id="kpVoice" title="Voice of the bear">' + VOICES.map(function (v) { return '<option value="' + v[0] + '"' + (v[0] === voiceName() ? " selected" : "") + ">" + v[0] + " · " + v[1] + "</option>"; }).join("") + '</select><button type="button" id="kpPlay">▶ Hear</button></div><div class="kp-theme"><span>🎨 Theme</span><div class="kp-seg" role="group" aria-label="Light or dark theme"><button type="button" id="kpAuto" title="Follow the phone / computer setting">💻 Auto</button><button type="button" id="kpLight">☀️ Light</button><button type="button" id="kpDark">🌙 Dark</button></div></div><div class="kp-size"><span>🐻 Size</span><input type="range" id="kpSize" min="0.3" max="3" step="0.05" aria-label="Bear size"><button type="button" id="kpSizeReset" title="Back to normal size">↺</button></div><div class="kp-size" id="kpWalkRow"><span style="flex:1">🚶 Bear walks around</span><button type="button" id="kpWalk"></button></div><button type="button" class="kp-hist" id="kpHist">💬 Chat history</button>';
  parent.appendChild(box);
  var inp = box.querySelector("#kpId"), note = box.querySelector("#kpN");
  function top() { paintPw(box); var cur = getId(); paintAvatar(box.querySelector("#kpAv"), cur, 44); box.querySelector("#kpName").textContent = cur ? (nameOf(cur) || "ID " + cur) : "Guest"; box.querySelector("#kpSub").textContent = cur ? "ID " + cur + " · remembered on this device" : "Add your ID to save your chats and quiz answers"; }
  function hint() { var v = inp.value.replace(/\D/g, ""); inp.value = v; if (/^\d{8}$/.test(v)) fetchName(v); note.textContent = /^\d{8}$/.test(v) ? (nameOf(v) ? "👋 Hi, " + nameOf(v) + "!" : "Not in the class list, but that is fine 🙂") : (v ? "The ID has 8 digits" : ""); }
  function save() { var v = inp.value.replace(/\D/g, ""); if (!v) { setId(""); box.remove(); return; } if (!/^\d{8}$/.test(v)) { note.textContent = "Please type your 8-digit ID"; return; } var via = viaOverride || (cls === "ab" ? "ai-window-profile" : "profile-icon"); viaOverride = ""; if (v !== rememberedId() || S.guest) idGate(v, function () { setId(v, via); box.remove(); }); else { setId(v, via); box.remove(); } }
  inp.addEventListener("input", hint); inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); save(); } });
  box.querySelector("#kpSave").onclick = save; box.querySelector("#kpClear").onclick = function () { var cu = getId(); if (cu) ls("askTok:" + cu, null); setId(""); box.remove(); };
  box.querySelector("#kpVoice").onchange = function () { ls("askVoice", this.value); previewVoice(this.value, box.querySelector("#kpPlay")); };
  box.querySelector("#kpPlay").onclick = function () { previewVoice(box.querySelector("#kpVoice").value, this); };
  var sz = box.querySelector("#kpSize");   // bear size slider (functions live in app.js)
  if (window.__bearScale) {
    sz.value = window.__bearScale();
    sz.oninput = function () { window.__setBearSize(parseFloat(this.value)); };
    box.querySelector("#kpSizeReset").onclick = function () { window.__setBearSize(null); sz.value = window.__bearScale(); };
  } else box.querySelector(".kp-size").style.display = "none";   // bear is turned off
  (function () {   // "Bear walks around": off by default, remembered on this device
    var wk = box.querySelector("#kpWalk"), wr = box.querySelector("#kpWalkRow"); if (!$("bear") && !window.__bearScale) { wr.style.display = "none"; return; }
    wk.setAttribute("role", "switch"); var pw = function () { wk.setAttribute("aria-checked", bearWalk ? "true" : "false"); wk.className = bearWalk ? "on" : ""; wk.title = bearWalk ? "The bear walks around by itself. Tap to make it stand still." : "The bear stands still. Tap to let it walk around."; };
    pw(); wk.onclick = function () { setBearWalk(!bearWalk); pw(); };
  })();
  (function () {   // Auto / Light / Dark switch: Auto follows the device; a choice is remembered on this device and the page reloads once so every colour is redrawn
    var sv = ""; try { sv = localStorage.getItem("themeMode") || ""; } catch (e) {}
    var cur = sv === "light" || sv === "dark" ? sv : "auto";
    [["Auto", "auto"], ["Light", "light"], ["Dark", "dark"]].forEach(function (x) {
      var b = box.querySelector("#kp" + x[0]); b.className = cur === x[1] ? "on" : "";
      b.onclick = function () { if (x[1] === cur) return; try { if (x[1] === "auto") localStorage.removeItem("themeMode"); else localStorage.setItem("themeMode", x[1]); } catch (e) {} location.reload(); };
    });
  })();
  box.querySelector("#kpHist").onclick = function () { box.remove(); window.__askOpen({ hist: true }); };
  function onNm() { if (!box.isConnected) { document.removeEventListener("askname", onNm); return; } top(); hint(); }
  document.addEventListener("askname", onNm);
  top(); hint(); setTimeout(function () { try { inp.focus(); inp.select(); } catch (e) {} }, 40);
}
document.addEventListener("pointerdown", function (e) { var t = e.target; var b = document.querySelector(".kpbox"); if (b && !(t.closest && (t.closest(".kpbox") || t.closest("#kProf") || t.closest("#akPf") || t.closest(".kqid")))) b.remove(); var mn = document.querySelector(".ak-mnu"); if (mn && !(t.closest && (t.closest(".ak-mnu") || t.closest(".mb")))) mn.remove(); });
function paintProf() {
  var id = getId(), n = $("kProfName"), s = $("kProfSub"); paintAvatar($("kProfAv"), id, 32); if (!n) return;
  n.textContent = id ? (nameOf(id) || "ID " + id) : "Guest"; s.textContent = id ? "ID " + id : "Tap to add your ID";
}
function addProfileIcon() {
  if ($("kProf")) return; var b = document.createElement("button"); b.type = "button"; b.id = "kProf"; b.title = "Profile"; b.setAttribute("aria-label", "Profile");
  b.innerHTML = '<span id="kProfAv"></span><span class="kpt"><b id="kProfName"></b><small id="kProfSub"></small></span>';
  b.onclick = function () { viaOverride = ""; showProfile(host(), "fx"); }; document.body.appendChild(b); paintProf();
}
function openProfile(via) {   // the group chat sends a guest here: the same profile box as the profile button, and the login is reported as coming from the chat
  viaOverride = via || ""; if (!document.querySelector(".kpbox")) showProfile(host(), "fx");
  var i = document.querySelector(".kpbox #kpId"); if (i) { try { i.focus(); } catch (e) {} }
}
window.__askCore.openProfile = openProfile;
document.addEventListener("askname", function () { paintProf(); try { if (win) paintHeader(); } catch (e) {} });
document.addEventListener("askid", function () {
  paintProf(); hist = null; newConv();   // another ID = another person: a fresh chat, and their own history
  if (win) { paintHeader(); if (winVisible()) { setView("chat"); var pp = $("akPop"); if (pp && S.setup) pp.classList.add("hidden"); render(true); } }
});

// ---------- chat window: one conversation at a time ----------
var win = null, conv = null, pending = false, FC = null, G = null, view = "chat", hist = null, wantHist = false;
function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function newConv() { conv = { c: genId(), title: "", msgs: [], first: true, saved: false }; }
function titleOf(t) { t = String(t).replace(/\s+/g, " ").trim(); return t.length > 48 ? t.slice(0, 46) + "…" : t; }
// guests (no ID): the conversations live in this browser
var LC = "askConvs";
function lcGet() { try { return JSON.parse(ls(LC) || "[]"); } catch (e) { return []; } }
function lcSet(a) { a = a.slice(-KEEP); while (a.length) { try { localStorage.setItem(LC, JSON.stringify(a)); return; } catch (e) { a.shift(); } } try { localStorage.removeItem(LC); } catch (e) {} }
function lcSave(c) {
  var a = lcGet().filter(function (x) { return x.c !== c.c; }), m = c.msgs.slice(-CONV_MAX);
  a.push({ c: c.c, title: c.title, t: m.length ? m[0].t : ts(), t1: m.length ? m[m.length - 1].t : ts(), n: m.length, msgs: m.map(function (x) { return { role: x.role, text: x.text, t: x.t }; }) }); lcSet(a);
}
function lcDel(cs) { lcSet(lcGet().filter(function (x) { return cs.indexOf(x.c) < 0; })); }
function ctxNote() {
  try {
    var c = window.__notesOpen && window.__notesOpen();
    if (c && c.viewer) { var pg = $("nvPg"); return 'the note "' + (c.label || "") + '"' + (pg && pg.textContent ? " (page " + pg.textContent + ")" : ""); }
    if (c && c.label) return 'the "' + c.label + '" notes list';
  } catch (e) {}
  return "";
}
/* ---------- code in answers: coloured like in the group chat (```fenced``` blocks, lines that look like code, `inline`), with a Copy button ---------- */
/* ---------- code colouring (no libraries) ---------- */
var ckKW = {}; ("if else elseif elif for while do then end return function local def class import from as in not and or new var let const void int float double char bool string struct enum public private protected static using namespace include define try catch except finally throw switch case break continue pass self this lambda async await yield repeat until typeof extends interface virtual override template typename ckAuto unsigned long short sizeof print goto with del global nonlocal assert raise default export require").split(" ").forEach(function (w) { ckKW[w] = 1; });
var ckCONST = { "true": 1, "false": 1, nil: 1, "null": 1, None: 1, True: 1, False: 1, NULL: 1, nullptr: 1, undefined: 1 };
var ckTOK = /(\/\/[^\n]*|--\[\[[\s\S]*?\]\]|--[^\n]*|#(?=[ \t\n]|$)[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'|`(?:\\[\s\S]|[^`\\])*`)|(\b0x[\da-fA-F]+\b|\b\d+(?:\.\d+)?\b)|(#\s*(?:include|define|pragma|ifndef|ifdef|endif|if|else)\b[^\n]*)|([A-Za-z_]\w*)|([{}()\[\];,.:+\-*\/%=<>!&|^~?]+)/g;
function ckLex(code) {   // -> [[class, text], ...]  c comment, s string, n number/constant, k keyword, f function, t Type, p punctuation
  var out = [], last = 0, m; ckTOK.lastIndex = 0;
  while ((m = ckTOK.exec(code))) {
    if (m.index > last) out.push(["", code.slice(last, m.index)]);
    var c;
    if (m[1] !== undefined) c = "c"; else if (m[2] !== undefined) c = "s"; else if (m[3] !== undefined) c = "n"; else if (m[4] !== undefined) c = "k";
    else if (m[5] !== undefined) c = ckCONST[m[5]] ? "n" : ckKW[m[5]] ? "k" : code.charAt(ckTOK.lastIndex) === "(" ? "f" : /^[A-Z]/.test(m[5]) ? "t" : ""; else c = "p";
    out.push([c, m[0]]); last = ckTOK.lastIndex;
  }
  if (last < code.length) out.push(["", code.slice(last)]);
  return out;
}
/* ---------- finding code inside a message ---------- */
function ckSym(s) { return (s.match(/[(){}\[\];=<>+*"'\/]/g) || []).length; }
function ckLike(l) {   // 0 = normal text, 1 = maybe code, 2 = surely code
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
function ckAuto(text, out) {   // split plain text into normal text and code runs
  var L = text.split("\n"), sc = L.map(ckLike), i = 0, buf = [];
  function flush() { if (buf.length) { out.push({ k: "text", t: buf.join("\n") }); buf = []; } }
  while (i < L.length) {
    if (!sc[i]) { buf.push(L[i]); i++; continue; }
    var j = i, e = i, n = 0;
    while (j < L.length) {
      if (sc[j]) { e = j; n++; j++; } else if (!L[j].trim() || /^\s+\S/.test(L[j])) j++; else break;
    }
    if (n >= 2 || (sc[i] === 2 && ckSym(L[i]) >= 2)) { flush(); out.push({ k: "code", t: L.slice(i, e + 1).join("\n") }); i = e + 1; }
    else { buf.push(L[i]); i++; }
  }
  flush();
}
function ckSegs(text) {   // [{k:"text"|"code", t}]  ```fences``` first, then code that was typed without fences
  var out = [], re = /```(?:([\w+#.\-]+)[ \t]*\n|[ \t]*\n)?([\s\S]*?)(?:```|$)/g, last = 0, m;
  while ((m = re.exec(text))) { if (m.index > last) ckAuto(text.slice(last, m.index), out); out.push({ k: "code", t: m[2].replace(/\n$/, "") }); last = re.lastIndex; }
  if (last < text.length) ckAuto(text.slice(last), out);
  return out;
}
function ckCodeHTML(code) {
  var h = ""; ckLex(code).forEach(function (t) { h += t[0] ? '<span class="ak-c-' + t[0] + '">' + esc(t[1]) + "</span>" : esc(t[1]); });
  return '<div class="ak-code"><button type="button" class="ak-cp">Copy</button><button type="button" class="ak-wr" title="Long lines: wrap or scroll sideways">No wrap</button><pre>' + h + "</pre></div>";
}
function ckTextHTML(s) {   // normal text: **bold**, `inline code`, line breaks
  return s.split(/(`[^`\n]+`)/).map(function (p) {
    if (p.length > 2 && p.charAt(0) === "`" && p.charAt(p.length - 1) === "`") return '<span class="ak-ic">' + esc(p.slice(1, -1)) + "</span>";
    return esc(p).replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");
  }).join("");
}
function fmt0(s) {
  var segs = ckSegs(String(s == null ? "" : s)), out = "";
  segs.forEach(function (sg, i) {
    if (sg.k === "code") { out += ckCodeHTML(sg.t); return; }
    var t = sg.t; if (i > 0 && segs[i - 1].k === "code") t = t.replace(/^\n/, ""); if (i < segs.length - 1 && segs[i + 1].k === "code") t = t.replace(/\n$/, "");
    if (t) out += ckTextHTML(t);
  });
  return out;
}
(function () {
  var st = document.createElement("style");
  st.textContent = '#askWin .ak-code{position:relative;margin:5px 0;background:#1e1e2e;color:#cdd6f4;border-radius:10px;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;overflow-x:auto;tab-size:2;-moz-tab-size:2;text-align:left;max-width:100%}' +
    '#askWin .ak-code.ak-nw,#askWin .ak-code.ak-nw pre{white-space:pre;overflow-wrap:normal}#askWin .ak-code.ak-nw pre{min-width:min-content}#askWin .ak-wr{position:sticky;float:right;top:4px;right:4px;margin:4px 4px 0 0;padding:2px 8px;border-radius:999px;border:0;background:rgba(255,255,255,.14);color:#cdd6f4;font:600 11px system-ui;cursor:pointer}' +
    '#askWin .ak-code pre{margin:0;padding:8px 10px;font:inherit;white-space:inherit;overflow-wrap:inherit;min-width:0}#askWin .ak-cp{position:sticky;float:right;top:4px;right:4px;margin:4px 4px 0 0;padding:2px 8px;border-radius:999px;border:0;background:rgba(255,255,255,.14);color:#cdd6f4;font:600 11px system-ui;cursor:pointer}' +
    '#askWin .ak-c-c{color:#7f849c;font-style:italic}#askWin .ak-c-s{color:#a6e3a1}#askWin .ak-c-n{color:#fab387}#askWin .ak-c-k{color:#cba6f7}#askWin .ak-c-f{color:#89b4fa}#askWin .ak-c-t{color:#f9e2af}#askWin .ak-c-p{color:#9399b2}' +
    '#askWin .ak-ic{font:12px ui-monospace,Menlo,Consolas,monospace;background:rgba(127,127,127,.2);padding:1px 5px;border-radius:5px}';
  document.head.appendChild(st);
  document.addEventListener("click", function (e) {   // Copy button (one listener, the answers are redrawn while they stream)
    var w = e.target && e.target.closest ? e.target.closest(".ak-wr") : null;
    if (w) { e.stopPropagation(); var on = w.parentNode.classList.toggle("ak-nw"); w.textContent = on ? "Wrap" : "No wrap"; return; }   // long lines: wrapped (default, good on phones) or scrolling sideways
    var b = e.target && e.target.closest ? e.target.closest(".ak-cp") : null; if (!b) return; e.stopPropagation();
    var pre = b.parentNode.querySelector("pre"), t = pre ? pre.textContent : "";
    function done() { b.textContent = "Copied \u2713"; setTimeout(function () { b.textContent = "Copy"; }, 1200); }
    function fb() { var x = document.createElement("textarea"); x.value = t; x.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(x); x.select(); try { document.execCommand("copy"); done(); } catch (er) {} x.remove(); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, fb); else fb();
  }, true);
})();
function bubble(m) { return '<div class="ak-b ' + (m.role === "user" ? "u" : "b") + '"><div class="ak-x">' + (m.imgs ? m.imgs.map(function (u) { return '<img class="ak-pic" src="' + esc(u) + '" alt="">'; }).join("") : m.img ? '<img class="ak-pic" src="' + esc(m.img) + '" alt="">' : "") + fmt(m.text) + "</div><i>" + esc(showT(m.t)) + "</i></div>"; }
function M() { return $("akM"); }
function greet() { return '<div class="ak-st">🧸 Hi! Ask me anything: notes, code, maths, or just something you are curious about.</div>'; }

// window position / size: drag the top bar, resize from any side or corner; remembered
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
  if (k === lastZ) return; lastZ = k; try { if (win && G) { applyGeo(); } } catch (x) {}
}, 150);
function unz(e) { if (e) { e.style.transform = ""; e.style.transformOrigin = ""; } }
function vpRaw() { var v = window.visualViewport; return { w: v ? v.width : innerWidth, h: v ? v.height : innerHeight, x: v ? v.offsetLeft : 0, y: v ? v.offsetTop : 0 }; }
function vp() { return zoomed() ? { w: VW(), h: VH(), x: 0, y: 0 } : vpRaw(); }   // zoomed: the window is laid out as on an unzoomed screen
function defGeo() { var v = vp(), w = Math.min(330, v.w - 16), h = Math.min(430, Math.round(v.h * .7)); return { x: v.w - w - 8, y: v.h - h - 8, w: w, h: h }; }
function loadGeo() { try { G = JSON.parse(ls("askGeo2") || "null"); } catch (e) { G = null; } if (!G || !(G.w > 0) || !(G.h > 0)) G = defGeo(); if (!G.m) G.m = vp().w >= SIDEW ? "right" : "bottom"; }   // first time on a wide screen: docked in the empty area on the right
function rectFor(m) {   // where each snap place is; docks start below the corner buttons (profile top-right, themes top-left) so those stay visible
  var v = vp(), g = 8, gv = 0, gh = 0, t = gv, W, el, r;   // gv: gap at the top / bottom of the screen (0 = use the full height)
  if (m === "max") return { x: 0, y: 0, w: Math.max(v.w, window.innerWidth || 0), h: v.h };   // full screen: edge to edge (covers the page scrollbar too), no gap
  if (m === "bottom") { var bh = G && G.dh ? Math.max(MINH, Math.min(G.dh, Math.round(v.h * (dockDrag ? 1 : .85)))) : Math.round(v.h * .68); return { x: v.x + gh, y: v.y + v.h - bh - gv, w: v.w - 2 * gh, h: bh }; }
  W = G && G.dw ? Math.max(MINW, Math.min(G.dw, Math.round(v.w * (dockDrag ? 1 : .72)))) : Math.max(300, Math.min(420, Math.round(v.w * .28)));
  el = m === "right" ? null : $("kThemeBtn"); if (el && el.offsetWidth) { r = el.getBoundingClientRect(); if (r.bottom < v.h * .5) t = Math.max(t, Math.round(r.bottom + g)); }
  return { x: m === "right" ? v.x + v.w - W - gh : v.x + gh, y: v.y + t, w: W, h: v.h - t - gv };
}
function reserve() {   // docked windows push the page aside only as much as the empty space is not enough. Ask AI and the docked Chat (chat.js) share the right side: page | Chat | Ask AI
  var m = G && winVisible() && !FC ? G.m : "float", v = vp(), Z = zf(), wr = document.querySelector(".wrap"), mw = ((wr && parseFloat(getComputedStyle(wr).maxWidth)) || 860) * Z, side = (v.w - mw) / 2, pl = 0, pr = 0, pb = 0;
  function pad(need) { return need > side ? Math.round(need > 2 * side ? need : 2 * (need - side)) : 0; }
  var rw = (FC && FC.dk && winVisible() ? Math.min(Math.round(FC.w), Math.round(v.w * .72)) + 10 : 0) + (m === "right" ? Math.min(rectFor("right").w, Math.round(v.w * .72)) + 10 : 0) + (window.kChatDockW || 0), lw = m === "left" ? rectFor("left").w + 10 : 0;   // page padding never grows past the dock limit while the edge is being pulled
  if (v.w >= SIDEW) { if (rw) pr = pad(rw); if (lw) pl = pad(lw); }
  if (pr && v.w >= SIDEW) { var nr = navRight() * Z; if (nr > pl) pl = nr; }   // a panel is docked: keep the page clear of the fixed menu buttons on the left, so it is not pushed under them
  if (m === "bottom") pb = rectFor("bottom").h + 8;
  document.body.style.paddingRight = pr ? (pr / Z) + "px" : ""; document.body.style.paddingLeft = pl ? (pl / Z) + "px" : ""; document.body.style.paddingBottom = pb ? (pb / Z) + "px" : ""; narrowLayout((v.w - pl - pr) / Z);
  window.kRightW = v.w >= SIDEW && rw ? rw + 4 : 0; try { shiftCorner(window.kRightW / Z); } catch (e) {}
  try { fitViewer(); } catch (e) {}
  try { window.dispatchEvent(new Event("kdock")); } catch (e) {}   // tells the docked Chat to re-place itself
}
var cornerEls = null, cornerPx = 0;
function shiftCorner(px) {   // the buttons in the top-right corner (profile, theme moon ...) move left of the docked windows, so a dock can reach the top
  var vw = document.documentElement.clientWidth, i, e, r, cs;
  if (cornerEls && px > cornerPx) { cornerEls.forEach(function (x) { x.style.translate = ""; }); cornerEls = null; }
  if (!cornerEls) {
    cornerEls = []; cornerPx = px; if (!px) return;
    Array.prototype.forEach.call(document.querySelectorAll("#sky .moonbadge,#kProf"), function (x) { cornerEls.push(x); });   // the known corner buttons (moon in style.css, profile pill)
    var all = document.body.getElementsByTagName("*"), n = Math.min(all.length, 4000);
    for (i = 0; i < n; i++) {
      e = all[i]; if (e.closest("#askWin,#askBar,#gcPanel,#gcStack,#gcSnap,#akSnap,#gcLB,.kpbox,.ak-mnu")) continue;
      if (cornerEls.some(function (c) { return c.contains(e); })) continue;
      cs = getComputedStyle(e); if (cs.position !== "fixed" && cs.position !== "absolute") continue;
      r = e.getBoundingClientRect(); if (r.width < 24 || r.width > 260 || r.height < 24 || r.height > 200) continue;
      if (r.right > vw - px - 8 && r.right <= vw + 2 && r.top < 130 && r.bottom > 0) cornerEls.push(e);
    }
  }
  cornerEls.forEach(function (x) { x.style.translate = ""; var rr = x.getBoundingClientRect(), over = rr.right - (vw - px - 8); if (px && over > 0) x.style.translate = (-Math.round(over)) + "px 0"; });
}
window.addEventListener("resize", function () { if (cornerEls) { cornerEls.forEach(function (x) { x.style.translate = ""; }); cornerEls = null; } });
var navEl = null;
function navRight() {   // right edge (+ a gap) of the tall fixed menu column on the left (Home / Notes / Saved ...), 0 if there is none
  function ok(e) {
    if (!e || !e.isConnected) return 0; var r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    return cs.position === "fixed" && cs.display !== "none" && cs.visibility !== "hidden" && r.left <= 40 && r.right > 30 && r.width >= 40 && r.width <= 220 && r.height > 150 ? Math.round(r.right) : 0;
  }
  var x = ok(navEl); if (x) return x + 14;
  navEl = null; var all = document.body.getElementsByTagName("*"), i, n = Math.min(all.length, 4000);
  for (i = 0; i < n; i++) { var e = all[i]; if (e.closest && e.closest("#askWin,#askBar,#gcPanel,#gcStack")) continue; if ((x = ok(e))) { navEl = e; return x + 14; } }
  return 0;
}
window.kReserve = function () { try { reserve(); } catch (e) {} };
window.kDockGeo = function () {   // where a docked Chat goes: just left of the docked Ask AI (or at the right edge when Ask AI is not docked there)
  var v = vp(), r = rectFor("right"), ask = !!(G && winVisible() && G.m === "right");
  return { x0: ask ? r.x - 8 : v.x + v.w - 4, y: r.y, h: r.h };
};
var knDone = false;
function narrowLayout(cw) {   // the docked chat squeezed the page below phone width: the page switches to its phone layout (copies of the phone-size CSS rules, turned on by the class "kn" on <html>)
  var on = cw <= 640 && vp().w / zf() > 640;
  if (on && !knDone) { knDone = true; try { buildNarrow(); } catch (e) {} }
  document.documentElement.classList.toggle("kn", on);
}
function buildNarrow() {
  var out = [];
  function pre(sel) {
    var parts = [], d = 0, cur = "", i, c;
    for (i = 0; i < sel.length; i++) { c = sel[i]; if (c === "(" || c === "[") d++; if (c === ")" || c === "]") d--; if (c === "," && !d) { parts.push(cur); cur = ""; } else cur += c; }
    parts.push(cur);
    return parts.map(function (p) { p = p.trim(); return /^(html|:root)\b/.test(p) ? p.replace(/^(html|:root)/, "html.kn") : "html.kn " + p; }).join(",");
  }
  Array.prototype.forEach.call(document.styleSheets, function (sh) {
    var rules; try { rules = sh.cssRules; } catch (e) { return; }
    Array.prototype.forEach.call(rules || [], function (r) {
      if (r.type !== 4) return;
      var t = (r.conditionText || r.media.mediaText || "").replace(/\s+/g, "").toLowerCase(), m = /^\(max-width:(\d+)px\)$/.exec(t);
      if (!(m && +m[1] >= 640 && +m[1] <= 900) && t !== "(orientation:portrait)") return;
      Array.prototype.forEach.call(r.cssRules, function (x) { if (x.type === 1) out.push(pre(x.selectorText) + "{" + x.style.cssText + "}"); });
    });
  });
  if (out.length) { var st = document.createElement("style"); st.id = "kNarrow"; st.textContent = out.join("\n"); document.head.appendChild(st); }
}
var snpT = 0, dockDrag = false;   // dockDrag: a docked edge is being pulled right now
var snvT = 0;
function snapAnim() {   // the window AND the PDF viewer beside it glide to the new place together
  if (!win) return; win.classList.add("snp"); clearTimeout(snpT); snpT = setTimeout(function () { win.classList.remove("snp"); }, 260);
  var nv = viewerEl(); if (nv) { nv.classList.add("snpv"); clearTimeout(snvT); snvT = setTimeout(function () { nv.classList.remove("snpv"); }, 260); }
}   // smooth transition to the new place (instead of a jump)
function setMode(m) {   // float | right | left | bottom | max (the old floating size comes back when the window is lifted off an edge)
  FC = null; var v = vp();
  if (m !== "float" && (!G.m || G.m === "float")) { G.fw = G.w; G.fh = G.h; }
  if (m === "float" && G.m && G.m !== "float") { G.w = G.fw || 330; G.h = G.fh || 430; G.x = v.x + Math.round((v.w - G.w) / 2); G.y = v.y + Math.round((v.h - G.h) / 3); }
  G.m = m; snapAnim(); applyGeo(); saveGeo();
}
var snapEl = null, snapTo = "";
function snapShow(m) {
  snapTo = m; if (!m) { if (snapEl) snapEl.style.display = "none"; return; }
  if (!snapEl) { snapEl = document.createElement("div"); snapEl.id = "akSnap"; }
  if (snapEl.parentNode !== host()) host().appendChild(snapEl);
  var r = rectFor(m); snapEl.style.cssText = "display:block;left:" + r.x + "px;top:" + r.y + "px;width:" + r.w + "px;height:" + r.h + "px";
}
function fitMdr() {   // narrow layout: Files stays on the mic row ("Check Files" if it fits, else "Files"); the model chip sits beside it when its full name fits, otherwise it wraps to its own line by itself
  if (!win) return;
  var cb = $("akCtx"), mic = $("akMic");
  if (!cb || !mic) return;
  if (win.classList.contains("wide") || win.classList.contains("kb")) { win.classList.remove("sl"); return; }
  if (!cb.offsetWidth || !mic.offsetWidth) return;   // hidden right now (typing on a phone): keep the last look
  win.classList.remove("sl");
  if (cb.offsetTop > mic.offsetTop + 6) win.classList.add("sl");
}
function applyGeo() { applyGeo0(); if (win) { unz(win); win.classList.toggle("wide", parseFloat(win.style.width) >= 720); win.classList.toggle("dkm", !!G && G.m === "max"); win.classList.toggle("sdk", vp().w >= SIDEW); paintTyping(); paintSide(); try { fitMdr(); } catch (e) {} } }
function paintTyping() {   // phone: while typing only the message box and Send stay
  var a = $("akIn"); if (!win || !a) return;
  win.classList.toggle("typing", document.activeElement === a && !!window.matchMedia && window.matchMedia("(pointer:coarse)").matches && (!!a.value || keyboardOpen()));
}
function paintSide() {   // wide window: previous chats in a side bar (only when there are some)
  if (!win || win.classList.contains("hidden")) return;
  var inn = win.querySelector(".ak-in"), el = inn.querySelector(".ak-side"), wide = win.classList.contains("wide");
  if (wide && !hist) { loadHist(false); return; }
  if (wide && !hist.loaded) return;   // keep what is shown while loading
  var off = ls("askSide") === "0", hb = $("akHist"), can = wide && hist && hist.items.length;
  if (hb) { hb.textContent = can && off ? "\u2630" : "\uD83D\uDD58"; hb.title = can && off ? "Show sidebar" : "Chat history"; }
  if (!can || off) { if (el) el.remove(); inn.classList.remove("sb"); return; }
  if (!el) {
    el = document.createElement("div"); el.className = "ak-side"; inn.appendChild(el);
    el.onclick = function (e) {
      var t = e.target.closest("button, .hc"), old = inn.querySelector(".ak-mnu"); if (old) old.remove(); if (!t) return;
      if (t.getAttribute("data-hide")) { ls("askSide", "0"); paintSide(); return; }
      if (t.getAttribute("data-new")) { newConv(); backToChat(); paintStat(); }
      else if (t.getAttribute("data-more")) loadHist(true);
      else if (t.getAttribute("data-m")) {
        var c = t.getAttribute("data-m"), a = inn.getBoundingClientRect(), r = t.getBoundingClientRect(), menu = document.createElement("div");
        menu.className = "ak-mnu"; menu.style.top = Math.round(r.bottom - a.top + 2) + "px"; menu.style.left = Math.round(Math.max(6, r.right - a.left - 160)) + "px";
        menu.innerHTML = '<button type="button">\uD83D\uDDD1 Delete this chat</button>'; inn.appendChild(menu);
        menu.firstChild.onclick = function () { menu.remove(); delConvs([c], "Delete this chat?"); };
      }
      else if (t.getAttribute("data-c")) openConv(t.getAttribute("data-c"));
    };
  }
  inn.classList.add("sb"); el.style.top = inn.querySelector(".ak-h").offsetHeight + "px";
  var day = "", html = '<div class="ak-st2"><button type="button" class="ak-old" data-new="1">＋ New chat</button><button type="button" class="ak-old" data-hide="1" title="Hide sidebar" aria-label="Hide sidebar">«</button></div>';
  hist.items.forEach(function (x) {
    var d = dayLabel(x.t1 || x.t); if (d !== day) { day = d; html += '<div class="hd">' + esc(d) + "</div>"; }
    html += '<div class="hc' + (conv && conv.c === x.c ? " on" : "") + '" data-c="' + esc(x.c) + '"><div class="hc-x"><div class="hc-t">' + esc(x.title || "Chat") + '</div></div><button type="button" class="mb" data-m="' + esc(x.c) + '" title="More" aria-label="More">⋮</button></div>';
  });
  if (hist.more) html += '<button type="button" class="ak-old" data-more="1">⬇ Load older</button>';
  if (el._h !== html) { el._h = html; el.innerHTML = html; }
}
function dockMode() { return vp().w >= SIDEW ? "right" : "bottom"; }   // the only docked place: right on a wide screen, bottom on a phone
var kbBase = 0, kbW = 0;
function keyboardOpen() {   // touch screen, typing in this window, and the visible height has clearly shrunk
  var h = vpRaw().h, w = Math.round(vpRaw().w), a = document.activeElement;
  if (w !== kbW) { kbW = w; kbBase = 0; }
  kbBase = Math.max(kbBase, h, window.innerHeight);
  return !!(win && a && a.id === "akIn" && window.matchMedia && window.matchMedia("(pointer:coarse)").matches && !pinched() && kbBase - h > 140);
}
function applyGeo0() {   // the saved geometry is clamped to what is visible now (a phone keyboard makes the window shrink / move up, and it comes back when the keyboard closes)
  if (!win || !G) return;
  if (G.m !== "max") G.m = dockMode();
  var kb = keyboardOpen(), lay = $("akLay");
  win.classList.toggle("kb", kb);
  var fcOn = !!(FC && G.m !== "max"); win.classList.toggle("fc", fcOn); win.classList.toggle("fcd", fcOn && FC.dk); win.classList.toggle("fcf", fcOn && FC.fs);
  if (fcOn) {   // opened from the chat: the window sits exactly where the chat was (docked, floating or full screen), the back button leads to the chat
    win.classList.remove("dk", "dkr", "dkl", "dkb"); if (lay) { lay.textContent = "\u26F6"; lay.title = "Full screen"; }
    var vF = kb ? vpRaw() : vp(), wF = kb ? vF.w : Math.min(FC.w, vF.w), hF = kb ? vF.h : Math.min(FC.h, vF.h), xF = kb ? vF.x : Math.max(vF.x, Math.min(FC.x, vF.x + vF.w - wF)), yF = kb ? vF.y : Math.max(vF.y, Math.min(FC.y, vF.y + vF.h - hF));
    win.style.left = Math.round(xF) + "px"; win.style.top = Math.round(yF) + "px"; win.style.width = Math.round(wF) + "px"; win.style.height = Math.round(hF) + "px"; reserve(); return;
  }
  if (lay) { lay.textContent = G.m === "max" ? (vp().w >= SIDEW ? "\u25E8" : "\u2B13") : "\u26F6"; lay.title = G.m === "max" ? "Dock" : "Full screen"; }
  if (G.m && G.m !== "float") { var k = vpRaw(), q = kb ? { x: k.x, y: k.y, w: k.w, h: k.h } : rectFor(G.m); /* keyboard open: use the whole visible screen */ win.classList.add("dk"); win.classList.toggle("dkr", G.m === "right"); win.classList.toggle("dkl", G.m === "left"); win.classList.toggle("dkb", G.m === "bottom"); win.style.left = Math.round(q.x) + "px"; win.style.top = Math.round(q.y) + "px"; win.style.width = Math.round(q.w) + "px"; win.style.height = Math.round(q.h) + "px"; reserve(); return; }
  win.classList.remove("dk", "dkr", "dkl", "dkb"); var v = vp(), w = Math.max(Math.min(MINW, v.w - 8), Math.min(G.w, v.w - 8)), h = Math.max(Math.min(MINH, v.h - 8), Math.min(G.h, v.h - 8));
  var x = Math.max(v.x + 4, Math.min(G.x, v.x + v.w - w - 4)), y = Math.max(v.y + 4, Math.min(G.y, v.y + v.h - h - 4));
  win.style.left = Math.round(x) + "px"; win.style.top = Math.round(y) + "px"; win.style.width = Math.round(w) + "px"; win.style.height = Math.round(h) + "px"; reserve();
}
function saveGeo() { ls("askGeo2", JSON.stringify(G)); }   // askGeo2: everybody starts again with the new default once
function gesture(el, onStart, onMove, onEnd) {
  el.addEventListener("pointerdown", function (e) {
    if (e.button > 0 || (el.className.indexOf("ak-h") > -1 && e.target.closest && e.target.closest("button"))) return;
    var r = win.getBoundingClientRect(), s = { px: e.clientX, py: e.clientY, x: r.left, y: r.top, w: r.width, h: r.height }, id = e.pointerId; onStart && onStart(); e.preventDefault();
    try { el.setPointerCapture(id); } catch (x) {}
    function mv(ev) { if (ev.pointerId !== id) return; onMove(ev.clientX - s.px, ev.clientY - s.py, s); applyGeo(); }
    function up(ev) { if (ev.pointerId !== id) return; el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); onEnd && onEnd(); saveGeo(); }
    el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  });
}
function wireGeo() {
  Array.prototype.forEach.call(win.querySelectorAll(".ak-rz"), function (h) {
    var d = h.getAttribute("data-d");
    gesture(h, null, function (dx, dy, s) {
      learnHint();   // the resize bar was used, so the hint is not needed any more
      var x = s.x, y = s.y, w = s.w, hh = s.h, v = vp();
      if (FC) {   // in the chat's place: the side bar works like the chat's (docked: only the edge facing the page; floating: every edge)
        var nx = s.x, ny = s.y, nw = s.w, nh = s.h;
        if (FC.dk) { if (d !== "w") return; nw = Math.max(280, Math.min(s.w - dx, v.w)); nx = s.x + s.w - nw; }
        else {
          if (d.indexOf("e") > -1) nw = Math.min(s.w + dx, v.x + v.w - s.x - 4);
          if (d.indexOf("s") > -1) nh = Math.min(s.h + dy, v.y + v.h - s.y - 4);
          if (d.indexOf("w") > -1) { nw = Math.min(s.w - dx, s.x + s.w - v.x - 4); nx = s.x + s.w - Math.max(260, nw); }
          if (d.indexOf("n") > -1) { nh = Math.min(s.h - dy, s.y + s.h - v.y - 4); ny = s.y + s.h - Math.max(300, nh); }
        }
        FC.x = nx; FC.y = ny; FC.w = Math.max(260, nw); FC.h = Math.max(300, nh); return;
      }
      if (G.m && G.m !== "float") {   // the edge facing the page: while pulling, the window follows your mouse / finger 1:1; letting go decides between docked and full screen
        if (d === "w" && v.w >= SIDEW) {
          var nw = v.x + v.w - s.x - dx;   // width = docked right edge minus where the pointer's edge is now: exact 1:1 from docked AND from full screen (which is wider than the docked area by the page scrollbar)
          if (G.m === "max" && nw >= v.w - 1) return;                     // still full width: stay full screen
          dockDrag = true; G.m = "right"; G.dw = Math.max(MINW, Math.min(nw, v.w));
        } else if (d === "n" && v.w < SIDEW) {
          var nh = s.h - dy;
          if (G.m === "max" && nh >= v.h - 1) return;
          dockDrag = true; G.m = "bottom"; G.dh = Math.max(MINH, Math.min(nh, v.h));
        }
        return;
      }
      if (d.indexOf("e") > -1) w = Math.min(s.w + dx, v.x + v.w - s.x - 4);
      if (d.indexOf("s") > -1) hh = Math.min(s.h + dy, v.y + v.h - s.y - 4);
      if (d.indexOf("w") > -1) { w = Math.min(s.w - dx, s.x + s.w - v.x - 4); x = s.x + s.w - Math.max(MINW, w); }
      if (d.indexOf("n") > -1) { hh = Math.min(s.h - dy, s.y + s.h - v.y - 4); y = s.y + s.h - Math.max(MINH, hh); }
      G.x = x; G.y = y; G.w = Math.max(MINW, w); G.h = Math.max(MINH, hh);
    }, function () {   // let go: past the dock limit it becomes full screen (animated); otherwise it stays docked at that size
      if (FC) { if (FC.dk && FC.w > vp().w * .72) { FC = null; G.m = "max"; snapAnim(); applyGeo(); } return; }
      if (!dockDrag) return;
      dockDrag = false;
      var v = vp();
      if (G.m === "right" && G.dw > v.w * .72) { G.m = "max"; snapAnim(); applyGeo(); }
      else if (G.m === "bottom" && G.dh > v.h * .83) { G.m = "max"; snapAnim(); applyGeo(); }
    });
  });
}

function winVisible() { return !!win && !win.classList.contains("hidden"); }
var coarse = window.matchMedia && matchMedia("(pointer:coarse)").matches;   // on phones Enter makes a new line (the ➤ button sends); on computers Enter sends
function enterSends(e) { return e.key === "Enter" && !e.shiftKey && !coarse; }
function autosize(t, max) { t.style.height = "auto"; t.style.height = Math.min(max, t.scrollHeight) + "px"; }

// ---------- first use after a page load: who is asking, then save or not (shown above the text box) ----------
function setupCard(pop, done) {
  pop.classList.remove("hidden"); var rem = rememberedId();
  function step1() {
    pop.onclick = null;
    pop.innerHTML = '<b>👋 Who is asking?</b><input class="su-id" inputmode="numeric" maxlength="8" placeholder="e.g. 25101000" value="' + esc(rem) + '" autocomplete="off"><div class="ak-n" id="suN"></div><div class="ak-row"><button type="button" id="suGo">Continue</button><button type="button" class="alt" id="suGuest">Continue as guest</button></div>';
    var inp = pop.querySelector(".su-id"), note = pop.querySelector("#suN");
    function hint() { var v = inp.value.replace(/\D/g, ""); inp.value = v; if (/^\d{8}$/.test(v)) fetchName(v); note.textContent = /^\d{8}$/.test(v) ? (nameOf(v) ? "👋 Hi, " + nameOf(v) + "!" : "") : (v ? "e.g. 25101000" : ""); }
    function go() { var v = inp.value.replace(/\D/g, ""); if (!/^\d{8}$/.test(v)) { note.textContent = v ? "e.g. 25101000" : "Type your ID, or tap Continue as guest"; return; } if (v !== rememberedId() || S.guest) idGate(v, function () { setId(v, "ai-button"); step2(); }); else step2(); }
    inp.addEventListener("input", hint); inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(); } }); hint();
    pop.querySelector("#suGo").onclick = go; pop.querySelector("#suGuest").onclick = function () { setGuest(); step2(); };
    setTimeout(function () { try { inp.focus({ preventScroll: true }); if (rem) inp.select(); } catch (e) {} }, 60);
  }
  function step2() {
    pop.innerHTML = "<b>💬 Save this chat?</b>The whole of this chat gets saved, including earlier messages (if you have an ID, otherwise only on this phone). Please don't talk about anything personal, or tap “Don't save my chat”." +
      '<div class="ak-row"><button type="button" data-v="1">💾 Save my chat</button><button type="button" class="alt" data-v="0">🙈 Don\'t save my chat</button></div>';
    pop.onclick = function (e) { var b = e.target.closest && e.target.closest("button[data-v]"); if (!b) return; S.save = b.getAttribute("data-v"); S.setup = true; pop.onclick = null; pop.classList.add("hidden"); paintStat(); setInputOk(); if (done) done(); };
  }
  if (rem && !S.guest) step2(); else step1();   // already logged in with an ID: do not ask "who is asking / guest" again
}

// ---------- the compact ask bar: opened by the bear's "💬 AI" button. A text box beside the bear (not a full window); the answer appears above it ----------
var MICSVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"></rect><path d="M5 11a7 7 0 0 0 14 0"></path><path d="M12 18v4"></path><path d="M8 22h8"></path></svg>';
var bar = null, barOpen = false, barTimer = 0, lastRun = null;
function buildBar() {
  if (bar) return;
  bar = document.createElement("div"); bar.id = "askBar"; bar.className = "hidden";
  bar.innerHTML = '<div class="ab-pop hidden" id="abPop"></div><div class="ab-ans hidden" id="abAns"><div class="ab-h"><b>🧸 Teddy</b><span id="abAx" title="Hide the answer">✕</span></div><div class="ab-t" id="abTxt"></div></div>' +
    '<div class="ak-ph hidden" id="abPh"><img alt=""><b title="Remove">✕</b></div><div class="ab-row"><button type="button" class="ab-x" id="abX" title="Close">✕</button><textarea id="abIn" rows="1" maxlength="1500" placeholder="Ask me anything…" enterkeyhint="send"></textarea><button type="button" class="pk" id="abMic" title="Speak (hold to switch English / বাংলা)">' + MICSVG + '</button><button type="button" class="pk" id="abPic" title="Add a photo">📷</button><button type="button" id="abSnd">🔇</button><button type="button" id="abShot">🖥️</button><button type="button" id="abCv" title="Show the conversation">💬</button><button type="button" class="go" id="abGo" title="Send">➤</button></div><div class="ab-md" id="abMd" role="button" tabindex="0" title="Tap to pick the AI model"></div>';
  host().appendChild(bar);
  var t = $("abIn");
  t.addEventListener("keydown", function (e) { if (enterSends(e)) { e.preventDefault(); barSend(); } });
  t.addEventListener("input", function () { autosize(t, 110); placeBar(); });
  $("abGo").onclick = barSend; $("abX").onclick = closeBar; $("abAx").onclick = function () { $("abAns").classList.add("hidden"); placeBar(); };
  $("abSnd").onclick = function () { setSound(!S.sound); }; $("abShot").onclick = function () { setShot(!S.shot); }; mkCtx("abShot", "abCtx"); $("abCv").onclick = function () { openWindow({}); }; $("abMd").onclick = openBarMd; $("abMd").onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openBarMd(); } }; wirePk("abIn", "abMic", "abPic", "abPh");
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && barOpen) closeBar(); });
  document.addEventListener("fullscreenchange", function () { if (bar && bar.parentNode !== host()) host().appendChild(bar); });
  if (window.visualViewport) { window.visualViewport.addEventListener("resize", placeBar); window.visualViewport.addEventListener("scroll", placeBar); }
  window.addEventListener("resize", placeBar); paintSound(); try { paintMd(); } catch (e) {}
}
function anchorRect() {   // the bear (or the bear of the PDF viewer): the bar is placed BESIDE it so the bear stays visible
  var c = null; try { c = window.__notesOpen && window.__notesOpen(); } catch (e) {}
  var el = (c && c.viewer) ? $("nvBe") : $("bear"); if (!el) return null; var r = el.getBoundingClientRect();
  if (!(r.width > 0 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight)) return null;
  return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, viewer: !!(c && c.viewer) };
}
function placeBar() {
  if (!bar || !barOpen) return; var vv = vp(), a = anchorRect(), W = Math.min(320, Math.round(vv.w * .84)), x, b;   // never the full width of the screen
  if (a) {
    var gap = a.viewer ? 66 : 40,   // room for the small "Ask AI" button that sits next to the bear
        sl = a.left - vv.x - 10 - (a.viewer ? 0 : gap), sr = vv.x + vv.w - a.right - 10 - gap, sp = Math.max(sl, sr);
    if (sp >= 220) { W = Math.min(320, sp); x = sl >= sr ? a.left - 6 - (a.viewer ? 0 : gap) - W : a.right + 6 + gap; b = vv.y + vv.h - a.bottom; }   // beside the bear
    else { x = a.left + a.width / 2 - W / 2; b = vv.y + vv.h - a.top + 8; }                                                                      // not enough room beside it: above it
  } else { x = vv.x + (vv.w - W) / 2; b = 12; }
  x = Math.max(vv.x + 8, Math.min(x, vv.x + vv.w - W - 8)); b = Math.max(8, Math.min(b, vv.h - 70));
  bar.style.width = Math.round(W) + "px"; bar.style.left = Math.round(x) + "px";
  var room = Math.max(120, vv.h - 90), pa = $("abAns"), pp = $("abPop");   // long content scrolls inside its box instead of growing off the screen
  if (pa) pa.style.maxHeight = Math.min(300, Math.round(room * .45)) + "px"; if (pp) pp.style.maxHeight = Math.round(room * .6) + "px";
  var bh = bar.offsetHeight || 60; b = Math.max(8, Math.min(b, vv.h - bh - 8));   // the TOP of the bar must stay on the screen too
  bar.style.bottom = Math.round(b + (innerHeight - (vv.y + vv.h))) + "px";
}
function paintBar() {
  if (!bar) return; var ok = S.setup; $("abIn").disabled = !ok; $("abIn").placeholder = ok ? "Ask me anything…" : "Answer above first ☝️"; $("abGo").disabled = !ok || pending; paintSound(); micPicOk();
}
function openBar() {
  buildBar(); if (!conv) newConv(); if (bar.parentNode !== host()) host().appendChild(bar); if (winVisible()) closeAsk();
  bar.classList.remove("hidden"); barOpen = true; freezeBear(true); placeBar(); qLoad(true).then(paintMd, function () {}); clearInterval(barTimer); barTimer = setInterval(placeBar, 700); paintBar();
  if (!S.setup) setupCard($("abPop"), function () { paintBar(); placeBar(); focusBar(); }); else focusBar();
}
function closeBar() { if (!bar) return; var mm = document.querySelector(".ak-mm.abm"); if (mm) mm.remove(); bar.classList.add("hidden"); barOpen = false; clearInterval(barTimer); freezeBear(false); }
var bearWalk = ls("bearWalk") === "1";   // off by default; app.js reads the same "bearWalk" key
function stillBear() { var b = $("bear"); if (!b) return; try { var r = b.getBoundingClientRect(); b.style.transitionDuration = "0s"; b.style.left = Math.round(r.left) + "px"; b.style.top = Math.round(r.top) + "px"; b.classList.remove("moving"); } catch (e) {} }
function setBearWalk(on) { bearWalk = !!on; ls("bearWalk", on ? "1" : "0"); try { if (on) { if (window.__bearWander) window.__bearWander(); } else { if (window.__bearStay) window.__bearStay(); stillBear(); } } catch (e) {} }
window.__bearWalk = function () { return bearWalk; }; window.__setBearWalk = setBearWalk;
function freezeBear(on) {   // while the ask bar is open the bear stands still (the bar is placed beside it, so a walking bear dragged the whole box around)
  window.__askBarOpen = !!on; if (!on) return; stillBear();
}
function focusBar() { setTimeout(function () { try { $("abIn").focus({ preventScroll: true }); } catch (e) {} }, 60); }
function showAns(html) { if (!barOpen) return; var a = $("abAns"); a.classList.remove("hidden"); $("abTxt").innerHTML = html; a.scrollTop = 0; placeBar(); }
// ---------- voice to text (🎤) and photo (📷) ----------
var MAXPH = 6, MAXMB = 14, photo = [], SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null;
function micLang() { return ls("askLang") === "bn-BD" ? "bn-BD" : "en-US"; }
function note2(ta, msg) { var old = ta.placeholder; ta.placeholder = msg; setTimeout(function () { if (ta.placeholder === msg) ta.placeholder = old; }, 1800); }
function micPaint() { ["akMic", "abMic"].forEach(function (id) { var b = $(id); if (b) b.classList.toggle("rec", !!rec); }); }
function stopMic() { if (rec) { try { rec.stop(); } catch (e) {} } }
function micToggle(ta) {
  if (rec) { stopMic(); return; }
  var r = new SR(), base = ta.value ? ta.value.replace(/\s+$/, "") + " " : "";
  r.lang = micLang(); r.interimResults = true; r.continuous = false;
  r.onresult = function (e) { var t = ""; for (var i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; ta.value = (base + t).slice(0, 1500); autosize(ta, 110); if (barOpen) placeBar(); };
  r.onerror = function (e) { if (e.error === "not-allowed" || e.error === "service-not-allowed") note2(ta, "Allow the microphone 🎤"); else if (e.error === "no-speech") note2(ta, "Did not hear anything 🎤"); else if (e.error !== "aborted") note2(ta, "Voice did not work (" + e.error + ")"); };
  r.onend = function () { rec = null; micPaint(); };
  rec = r; micPaint(); note2(ta, micLang() === "bn-BD" ? "🎤 বলুন…" : "🎤 Listening…");
  try { r.start(); } catch (e) { rec = null; micPaint(); }
}
function resizePhoto(file) {   // small JPEG (max 1280 px) so weak phones and the connection cope
  return new Promise(function (ok, bad) {
    var u = URL.createObjectURL(file), im = new Image();
    im.onload = function () {
      var w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, 1280 / Math.max(w, h)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      c.toBlob(function (b) { if (!b) return bad(new Error("photo")); var fr = new FileReader(); fr.onload = function () { ok({ b64: String(fr.result).split(",")[1], url: URL.createObjectURL(b) }); }; fr.onerror = bad; fr.readAsDataURL(b); }, "image/jpeg", 0.82);
    };
    im.onerror = function () { URL.revokeObjectURL(u); bad(new Error("photo")); };
    im.src = u;
  });
}
function paintPhoto() { ["akPh", "abPh"].forEach(function (id) { var el = $(id); if (!el) return; el.classList.toggle("hidden", !photo.length); el.innerHTML = photo.map(function (p, i) { return p.url ? '<span class="ph1"><img alt="" src="' + p.url + '"><b data-i="' + i + '" title="Remove">✕</b></span>' : '<span class="ph1 fl"><span class="fc">' + (p.kind === "note" ? "📖 " : "📕 ") + esc(String(p.name || "file").slice(0, 28)) + '</span><b data-i="' + i + '" title="Remove">✕</b></span>'; }).join(""); }); if (barOpen) placeBar(); }
function totalMB() { return photo.reduce(function (a, p) { return a + String(p.b64 || "").length * 0.75; }, 0) / 1048576; }
function readB64(file) { return new Promise(function (ok, bad) { var fr = new FileReader(); fr.onload = function () { ok(String(fr.result).split(",")[1] || ""); }; fr.onerror = bad; fr.readAsDataURL(file); }); }
function addDeviceFile(file) {   // a picture is shrunk to a small JPEG; a PDF goes as it is
  if (/^image\//.test(file.type)) return resizePhoto(file).catch(function () { return null; });
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name || "")) {
    if (file.size > MAXMB * 1048576) return Promise.resolve({ big: 1 });
    return readB64(file).then(function (b) { return b ? { b64: b, mime: "application/pdf", name: file.name || "file.pdf", kind: "file", url: "" } : null; }).catch(function () { return null; });
  }
  return Promise.resolve({ bad: 1 });
}
function fileInput() {
  var f = $("akFile"); if (f) return f;
  f = document.createElement("input"); f.type = "file"; f.accept = "image/*,application/pdf,.pdf"; f.multiple = true; f.id = "akFile"; f.style.display = "none";
  f.onchange = function () {
    var fl = Array.prototype.slice.call(f.files || []).slice(0, MAXPH - photo.length); f.value = ""; var tt = $(barOpen ? "abIn" : "akIn");
    if (!fl.length) { if (tt && photo.length >= MAXPH) note2(tt, "Up to " + MAXPH + " files"); return; }
    Promise.all(fl.map(addDeviceFile)).then(function (ps) {
      var okp = ps.filter(function (x) { return x && x.b64; }), msg = "";
      if (ps.some(function (x) { return x && x.big; })) msg = "A PDF is over " + MAXMB + " MB";
      else if (ps.some(function (x) { return x && x.bad; })) msg = "Only pictures and PDFs can be read";
      else if (okp.length < fl.length) msg = "Could not open some files (try JPG, PNG or PDF)";
      photo = photo.concat(okp).slice(0, MAXPH);
      if (totalMB() > MAXMB) { while (photo.length > 1 && totalMB() > MAXMB) photo.pop(); msg = "Too big together (max " + MAXMB + " MB), the last files were left out"; }
      paintPhoto(); if (msg && tt) note2(tt, msg);
    });
  };
  document.body.appendChild(f); return f;
}
function b64Blob(b64, mime) { var bin = atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: mime }); }
function addNote(sel) {   // a file picked from the website's Notes (same helpers the group chat uses)
  var tt = $(barOpen ? "abIn" : "akIn"), say = function (m) { if (tt) note2(tt, m); };
  if (!sel || !sel.id) return;
  if (sel.f) { say("Pick a file, not a folder"); return; }
  if (photo.length >= MAXPH) { say("Up to " + MAXPH + " files"); return; }
  if (photo.some(function (x) { return x.noteId === sel.id; })) { say("Already added"); return; }
  var path = window.__lib && window.__lib.pathOf && window.__lib.pathOf(sel.id);
  if (!path || !window.__nvBytes) { say("Notes are not ready yet"); return; }
  say("Getting the file…");
  window.__nvBytes(path).then(function (o) {
    if (o && typeof o.data !== "string" && o.data && o.data.data) o = { mime: o.mime, data: o.data.data };
    var mime = (o && o.mime) || "", b64 = imgB64(o);
    if (!b64) throw new Error("empty");
    if (!/^image\/(jpeg|png|webp|gif)$|^application\/pdf$/.test(mime)) { say("That kind of file cannot be read (" + (mime || "unknown") + ")"); return; }
    if (b64.length * 0.75 / 1048576 > MAXMB || totalMB() + b64.length * 0.75 / 1048576 > MAXMB) { say("Too big (max " + MAXMB + " MB together)"); return; }
    var isImg = /^image\//.test(mime), url = ""; try { if (isImg) url = URL.createObjectURL(b64Blob(b64, mime)); } catch (e) {}
    photo.push({ b64: b64, mime: mime, name: sel.n || "Notes file", kind: "note", url: url, noteId: sel.id, isImg: isImg }); paintPhoto(); say("Added ✔");
  }).catch(function () { say("Could not open that Notes file"); });
}
function openAttMenu(btn) {   // 📎 menu: from this device / from the website's Notes
  var old = document.querySelector(".ak-mnu.ak-att"); if (old) { old.remove(); return; }
  var m = document.createElement("div"); m.className = "ak-mnu ak-att"; m.style.cssText = "position:fixed;z-index:10020;visibility:hidden";
  var b1 = document.createElement("button"), b2 = document.createElement("button"); b1.type = b2.type = "button";
  b1.textContent = "📱 From this device"; b2.textContent = "📚 From Notes (this website)";
  b1.onclick = function () { m.remove(); fileInput().click(); };
  b2.onclick = function () { m.remove(); if (window.__lib && window.__lib.pick) window.__lib.pick(addNote); else { var tt = $(barOpen ? "abIn" : "akIn"); if (tt) note2(tt, "Notes are not ready yet"); } };
  m.appendChild(b1); m.appendChild(b2); document.body.appendChild(m);
  var r = btn.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + "px"; m.style.top = Math.max(8, r.top - h - 8 > 8 ? r.top - h - 8 : r.bottom + 8) + "px"; m.style.visibility = "";
}
function micPicOk() { ["akMic", "abMic", "akPic", "abPic"].forEach(function (id) { var b = $(id); if (b) b.disabled = !S.setup || pending; }); }
function wirePk(inId, micId, picId, phId) {
  var ta = $(inId), mic = $(micId), pic = $(picId), ph = $(phId);
  if (!SR) mic.style.display = "none";
  else {
    var lp = 0, long = false;
    mic.addEventListener("pointerdown", function () { long = false; clearTimeout(lp); lp = setTimeout(function () { long = true; ls("askLang", micLang() === "en-US" ? "bn-BD" : "en-US"); note2(ta, micLang() === "bn-BD" ? "🎤 বাংলা" : "🎤 English"); }, 700); });
    ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) { mic.addEventListener(ev, function () { clearTimeout(lp); }); });
    mic.addEventListener("click", function () { if (long) { long = false; return; } micToggle(ta); });
  }
  pic.title = "Attach: from this device or from Notes"; pic.addEventListener("click", function () { openAttMenu(pic); });
  ph.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("b[data-i]"); if (b) { photo.splice(+b.getAttribute("data-i"), 1); paintPhoto(); } });
}
function barSend() { var t = $("abIn"), text = (t.value || "").trim(); if ((!text && !photo.length) || pending || !S.setup) return; t.value = ""; t.style.height = "auto"; sendText(text); }
function setSound(v) { S.sound = v; ls("askSound", v ? "1" : "0"); if (v) audioUnlock(); else stopVoice(); paintSound(); }
function setShot(v) { S.shot = v; ls("askShot", v ? "1" : "0"); paintShot(); }
function setCtx(v) { S.ctx = v; ls("askCtx", v ? "1" : "0"); paintCtx(); var tt = $(barOpen ? "abIn" : "akIn"); if (tt) note2(tt, v ? "\uD83D\uDCDA Check Files on" : "\uD83D\uDCDA Check Files off"); }
function paintCtx() {
  ["abCtx", "akCtx"].forEach(function (id) {
    var bar = $(id); if (!bar) return;
    var sw = bar.querySelector(".ak-sw"), ed = bar.querySelector(".ak-ce"), rf = bar.querySelector(".ak-cr");
    if (sw) { sw.classList.toggle("on", !!S.ctx); sw.setAttribute("aria-checked", S.ctx ? "true" : "false"); }
    var adm = !!(window.__aiCtx && window.__aiCtx.isAdmin());   // the two small buttons are only for the admin
    if (ed) ed.style.display = adm ? "" : "none";
    if (rf) rf.style.display = adm ? "" : "none";
  });
}
function mkCtx(sid, id) {   // one slim row under the buttons: [switch] Check Files (i)  ...  (admin: AI notes)
  var bub = sid === "abShot", anchor = bub ? $("abMd") : $("akF"); if (!anchor || $(id) || !window.__aiCtx) return;
  var d = document.createElement("div"); d.id = id; d.className = "ak-cb";
  d.innerHTML = '<button type="button" class="ak-sw" role="switch" aria-checked="true" title="Check Files on / off"><i></i></button><span class="ak-cl"><span class="ak-c1">Check </span>Files</span><button type="button" class="ak-ci" title="What is this?" aria-label="What is Check Files?">i</button><span class="ak-cs"></span><button type="button" class="ak-cr" title="Refresh the AI\'s file list now (admin)">\uD83D\uDD04</button><button type="button" class="ak-ce" title="Short facts the AI always knows (admin only)">\u270F\uFE0F AI notes</button><div class="ak-cx"></div>';
  d.querySelector(".ak-cx").textContent = "When this is on, the AI looks for files on this website (academic calendar, class notes, question papers) to answer you, and can send them to you as buttons. Turn it off for a normal chat.";
  d.querySelector(".ak-sw").onclick = function () { setCtx(!S.ctx); };
  d.querySelector(".ak-cl").onclick = function () { setCtx(!S.ctx); };
  d.querySelector(".ak-ci").onclick = function () { d.classList.toggle("open"); try { if (barOpen) placeBar(); } catch (e) {} };
  if (!bub) document.addEventListener("pointerdown", function (e) { if (d.classList.contains("open") && !d.contains(e.target)) d.classList.remove("open"); }, true);   // the info bubble closes when you tap anywhere else
  var rb = d.querySelector(".ak-cr");
  rb.onclick = function () {
    if (!window.__aiCtx || rb.disabled) return; rb.disabled = true; rb.textContent = "\u23F3";
    window.__aiCtx.reloadAll().then(function (r) { rb.textContent = "\u2713 " + r.c + " docs"; rb.title = r.c + " files in AiContext, " + r.n + " files in Notes"; }, function () { rb.textContent = "\u26A0\uFE0F"; })
      .then(function () { setTimeout(function () { rb.textContent = "\uD83D\uDD04"; rb.disabled = false; }, 2800); });
  };
  d.querySelector(".ak-ce").onclick = function () { if (window.__aiCtx) window.__aiCtx.edit(); };
  var top = !bub && win && (win.querySelector(".ak-grp") || win.querySelector(".ak-mdr"));
  if (bub) anchor.parentNode.insertBefore(d, anchor); else if (top) top.appendChild(d); else anchor.parentNode.insertBefore(d, anchor.nextSibling);
  paintCtx(); try { fitMdr(); } catch (e) {}
}
function paintShot() { ["abShot", "akShot"].forEach(function (id) { var b = $(id); if (!b) return; b.classList.toggle("on", S.shot); b.style.opacity = S.shot ? "" : ".6"; b.title = S.shot ? "I can see your screen with every question (tap to stop)" : "Screenshot is off (tap to let me see the page you are on)"; }); }
function paintSound() { paintShot(); ["abSnd", "akSnd"].forEach(function (id) { var b = $(id); if (!b) return; b.textContent = S.sound ? "🔊" : "🔇"; b.classList.toggle("on", S.sound); b.title = S.sound ? "Voice is on (tap to turn it off)" : "Voice is off (tap to turn it on)"; }); }

// ---------- the full conversation window ----------
function build() {
  if (win) return;
  win = document.createElement("div"); win.id = "askWin"; win.className = "hidden"; win.setAttribute("role", "dialog"); win.setAttribute("aria-label", "Ask AI");
  win.innerHTML = '<div class="ak-in"><div class="ak-h"><button type="button" class="ak-bk" id="akBk" title="Back to Chats"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg><span>Chats</span></button><button type="button" class="ak-pf" id="akPf" title="Your profile"><span id="akAv"></span></button><div class="ak-t"><b>Ask AI 🧸</b><small id="akWho"></small></div><button type="button" class="ak-ib" id="akNew" title="New chat">＋</button><button type="button" class="ak-ib" id="akHist" title="Chat history">🕘</button><button type="button" class="ak-ib" id="akCl" title="Delete this chat">🗑</button><button type="button" class="ak-ib" id="akLay" title="Full screen">⛶</button><button type="button" class="ak-ib" id="akX" title="Close">✕</button></div>' +
    '<div class="ak-m" id="akM"></div><div class="ak-pop hidden" id="akPop"></div>' +
    '<div class="ak-mdr"><div class="ak-grp"><button type="button" class="ak-md" id="akMd" title="Choose the AI model"></button></div></div>' +
    '<div class="ak-stat" id="akStat"></div><div class="ak-ph hidden" id="akPh"><img alt=""><b title="Remove">✕</b></div><div class="ak-f" id="akF"><textarea id="akIn" rows="1" maxlength="1500" placeholder="Ask me anything…" enterkeyhint="send"></textarea><button type="button" class="pk" id="akMic" title="Speak (hold to switch English / বাংলা)">' + MICSVG + '</button><button type="button" class="pk" id="akPic" title="Add a photo">📷</button><button type="button" class="snd" id="akSnd">🔇</button><button type="button" class="snd" id="akShot">🖥️</button><button type="button" id="akSend" title="Send">➤</button></div></div>' +
    ["n", "s", "e", "w", "ne", "nw", "se", "sw"].map(function (d) { return '<div class="ak-rz" data-d="' + d + '"></div>'; }).join("");
  host().appendChild(win); win.querySelector(".ak-f").appendChild(win.querySelector(".ak-mdr")); win.querySelector(".ak-t").appendChild(win.querySelector(".ak-stat")); loadGeo(); applyGeo(); wireGeo();
  try { if (window.ResizeObserver) new ResizeObserver(function () { try { fitMdr(); } catch (e) {} }).observe(win); } catch (e) {}   // re-fit the model chip / Check Files whenever the window is shown or its size changes
  $("akX").onclick = closeAsk;
  $("akBk").onclick = function () { var r = FC ? { x: FC.x, y: FC.y, w: FC.w, h: FC.h } : null; closeAsk(); try { window.__groupChat.open(true, r); } catch (e) {} };   // back to the chat, in the place / size this window was left in
  $("akLay").onclick = function () { setMode(G.m === "max" ? dockMode() : "max"); };
  $("akPf").onclick = function () { showProfile(win.querySelector(".ak-in"), "ab"); };
  $("akNew").onclick = function () { if (!S.setup) return; if (view === "hist" || conv.msgs.length) { newConv(); setView("chat"); render(true); paintStat(); try { $("akIn").focus({ preventScroll: true }); } catch (e) {} } };
  $("akHist").onclick = function () { if (win.classList.contains("wide") && ls("askSide") === "0" && hist && hist.items.length) { ls("askSide", "1"); if (view === "hist") backToChat(); paintSide(); return; } if (view === "hist") backToChat(); else showHist(); };
  $("akCl").onclick = deleteCurrent; $("akSend").onclick = send; $("akSnd").onclick = function () { setSound(!S.sound); }; $("akShot").onclick = function () { setShot(!S.shot); }; mkCtx("akShot", "akCtx");
  var inp = $("akIn"); wirePk("akIn", "akMic", "akPic", "akPh");
  inp.addEventListener("keydown", function (e) { if (enterSends(e)) { e.preventDefault(); send(); } });
  inp.addEventListener("input", function () { autosize(inp, 110); paintTyping(); });
  M().addEventListener("click", histClick);
  $("akPop").addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("button[data-s]"); if (b) setSave(b.getAttribute("data-s")); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && winVisible()) { var mn = document.querySelector(".ak-mnu"); if (mn) mn.remove(); else closeAsk(); } });
  document.addEventListener("fullscreenchange", function () { if (win && win.parentNode !== host()) host().appendChild(win); });
  ["focusin", "focusout"].forEach(function (ev) { win.addEventListener(ev, function () { setTimeout(applyGeo, 80); }); });
  keyboardOpen();   // remembers the height without the keyboard
  if (window.visualViewport) { window.visualViewport.addEventListener("resize", applyGeo); window.visualViewport.addEventListener("scroll", applyGeo); }
  window.addEventListener("resize", applyGeo); paintSound();
  $("akMd").onclick = openMd; paintMd(); qLoad(true);
}
function setView(v) { view = v; if (win) win.querySelector(".ak-in").classList.toggle("hist", v === "hist"); var mn = document.querySelector(".ak-mnu"); if (mn) mn.remove(); }
function paintHeader() {
  if (!win) return; var id = getId(), nm = nameOf(id);
  paintAvatar($("akAv"), id, 28);
  $("akWho").textContent = id ? (nm ? nm + " · " + id : "ID " + id) : "Guest · tap picture to add ID";
  paintStat();
}
// bear button / viewer pill -> the compact bar (tap again to close it); profile "Chat history" or the 💬 in the bar -> the full window
window.__askOpen = function (o) { if (o && o.hist) openWindow(o); else if (winVisible()) closeAsk(); else openWindow({}); };   // bear button / viewer pill: open the docked window (tap again to close it)
window.__askFull = function (o) { openWindow(o || {}); };   // sidebar menu "AI": opens docked like everywhere else
function openWindow(o) {
  FC = o && o.fromChat ? { x: o.fromChat.x, y: o.fromChat.y, w: o.fromChat.w, h: o.fromChat.h, dk: !!o.fromChat.dk, fs: !!o.fromChat.fs } : null;   // from the chat: exactly the chat's place; every other opening is docked as before
  build(); if (!conv) newConv(); if (win.parentNode !== host()) host().appendChild(win); closeBar();
  if (G && win.classList.contains("hidden")) G.m = dockMode();   // every opening starts docked
  win.classList.remove("hidden"); applyGeo(); paintHeader(); wantHist = !!(o && o.hist);
  if (!wantHist) { setView("chat"); render(true); }
  if (wantHist && !S.setup) { wantHist = false; showHist(); return; }   // old chats can be read before the "save this chat?" question is answered
  if (!S.setup) { setupCard($("akPop"), afterSetupWin); return; }
  afterSetupWin();
}
function afterSetupWin() {
  $("akPop").classList.add("hidden"); paintStat(); setInputOk();
  if (wantHist) { wantHist = false; showHist(); return; }
  setTimeout(function () { if (S.setup && view === "chat" && $("akIn")) { try { $("akIn").focus({ preventScroll: true }); } catch (e) {} } }, 60);
}
function closeAsk() { FC = null; closeProfile(); var mn = document.querySelector(".ak-mnu"); if (mn) mn.remove(); if (win) win.classList.add("hidden"); snapShow(""); reserve(); }

// ---- "save this chat?" (change it later with the "change" link under the chat) ----
function showSavePop() {
  var s = S.save, p = $("akPop");
  p.innerHTML = (s !== null ? '<span class="ak-pc" id="akPc" title="Close">✕</span>' : "") + "<b>💬 Save this chat?</b>The whole of this chat gets saved, including earlier messages (if you have an ID, otherwise only on this phone). Please don't talk about anything personal, or tap “Don't save my chat”." +
    '<div class="ak-row"><button type="button" data-s="1" class="' + (s === "1" ? "sel" : "") + '">' + (s === "1" ? "✓ " : "💾 ") + 'Save my chat</button><button type="button" data-s="0" class="alt ' + (s === "0" ? "sel" : "") + '">' + (s === "0" ? "✓ " : "🙈 ") + "Don't save my chat</button></div>";
  p.classList.remove("hidden"); var c = $("akPc"); if (c) c.onclick = function () { p.classList.add("hidden"); };
}
function setSave(v) { $("akPop").classList.add("hidden"); S.save = v; paintStat(); if (v === "1" && conv && conv.msgs.length) persist(conv); setTimeout(function () { try { $("akIn").focus({ preventScroll: true }); } catch (e) {} }, 60); }   // turning saving on also saves what is already in this chat
function paintStat() {
  var el = $("akStat"); if (!el) return; paintSide(); var s = S.save, id = getId(), t, c = "";
  if (!S.setup) t = "";
  else if (s === "1") { t = id ? "💾 Saved" : "💾 Saved on this phone"; c = "on"; }
  else t = "🙈 Not saved";
  el.className = "ak-stat " + c; el.innerHTML = esc(t) + (S.setup ? " <u id=\"akChg\">change</u>" : "");
  var u = $("akChg"); if (u) u.onclick = showSavePop;
}
function setInputOk() {
  var ok = S.setup, w = $("akIn"); if (w) { w.disabled = !ok; w.placeholder = ok ? "Ask me anything…" : "Answer above first ☝️"; $("akSend").disabled = !ok || pending; }
  paintBar();
}

// ---- the open chat ----
function render(bottom) {
  if (view !== "chat" || !conv) return; var m = M(); if (!m) return; setInputOk();
  m.innerHTML = hintHTML() + (conv.msgs.length ? conv.msgs.map(bubble).join("") : greet());
  var hx = $("akHintX"); if (hx) hx.onclick = function () { ls("askHint", "1"); var h = $("akHint"); if (h) h.remove(); };
  if (bottom) m.scrollTop = m.scrollHeight;
}
function learnHint() { if (ls("askHint") === "1") return; ls("askHint", "1"); var h = $("akHint"); if (h) h.remove(); }
function hintHTML() { return ls("askHint") === "1" ? "" : '<div class="ak-hint" id="akHint">↔ Drag the colored bar on the ' + (dockMode() === "right" ? "left" : "top") + ' edge to resize.<span id="akHintX" title="Got it">✕</span></div>'; }
function deleteCurrent() {   // deletes ONLY the chat that is open (the rest of the history stays)
  if (view !== "chat" || !S.setup || !conv.msgs.length) return;
  if (!confirm("Delete this chat? Your other chats stay.")) return;
  var cv = conv, id = getId();
  if (cv.saved) { if (id) post({ action: "chat_del", id: id, conv: cv.c }).catch(function () {}); else lcDel([cv.c]); }
  hist = null; newConv(); render(true); paintStat();
}

// ---- chat history (only loaded when it is opened) ----
function backToChat() { setView("chat"); render(true); if (!S.setup) setupCard($("akPop"), afterSetupWin); }   // the "save this chat?" question comes back if it is still unanswered
function showHist() { setView("hist"); $("akPop").classList.add("hidden"); if (!hist || !hist.loaded) loadHist(false); else drawHist(); }
async function loadHist(older) {
  if (!hist) hist = { items: [], more: false, cursor: 0, loaded: false, busy: false, err: "" };
  if (hist.busy) return; hist.busy = true; hist.err = ""; drawHist(); var id = getId();
  try {
    if (id) { var r = await api(older ? { convs: 1, id: id, limit: 40, before: hist.cursor } : { convs: 1, id: id, limit: 40 }), it = r.convs || []; hist.items = older ? hist.items.concat(it) : it; hist.more = !!r.more; if (it.length) hist.cursor = it[it.length - 1].r; }
    else { hist.items = lcGet().slice().reverse().map(function (x) { return { c: x.c, title: x.title, t: x.t, t1: x.t1, n: x.n }; }); hist.more = false; }
    hist.loaded = true;
  } catch (e) { hist.err = "Could not load your chats (offline?)"; }
  hist.busy = false; drawHist();
}
function drawHist() {
  paintSide();
  if (view !== "hist") return; var m = M(), h = hist; if (!m || !h) return;
  var html = '<div class="hh"><button type="button" id="hhBack" title="Back to the chat">←</button><b>Chat history</b><button type="button" id="hhNew">＋ New chat</button></div>';
  if (h.busy && !h.loaded) html += '<div class="ak-st">Loading…</div>';
  else if (h.err && !h.items.length) html += '<div class="ak-st">' + esc(h.err) + ' <button type="button" class="ak-retry" id="hhRetry">Try again</button></div>';
  else if (!h.items.length) html += '<div class="ak-st">No saved chats yet.' + (S.save === "1" ? "" : "<br>Choose “Save my chat” and your chats will be listed here.") + "</div>";
  else {
    var cur = ""; if (h.err) html += '<div class="ak-st">' + esc(h.err) + "</div>";
    h.items.forEach(function (x) {
      var d = dayLabel(x.t1 || x.t);
      if (d !== cur) { cur = d; html += '<div class="hd"><span>' + esc(d) + '</span><button type="button" class="mb" data-day="' + esc(d) + '" title="More">⋮</button></div>'; }
      html += '<div class="hc" data-c="' + esc(x.c) + '"><div class="hc-x"><div class="hc-t">' + esc(x.title || "Chat") + '</div><div class="hc-s">' + (x.n || 0) + " messages · " + esc(showT(x.t1 || x.t)) + '</div></div><button type="button" class="mb" data-m="' + esc(x.c) + '" title="More">⋮</button></div>';
    });
    if (h.more) html += '<button type="button" class="ak-old" id="hhMore">⬇ Load older</button>';
  }
  m.innerHTML = html; m.scrollTop = 0;
}
function histClick(e) {
  var t = e.target, bt = t.closest && t.closest("button"), mn = document.querySelector(".ak-mnu"); if (mn) mn.remove();
  if (view !== "hist") return;
  if (bt && bt.id === "hhBack") { backToChat(); return; }
  if (bt && bt.id === "hhNew") { newConv(); backToChat(); paintStat(); return; }
  if (bt && bt.id === "hhMore") { loadHist(true); return; }
  if (bt && bt.id === "hhRetry") { hist.loaded = false; loadHist(false); return; }
  if (bt && bt.classList.contains("mb")) {
    var day = bt.getAttribute("data-day"), c = bt.getAttribute("data-m"); e.stopPropagation();
    var menu = document.createElement("div"); menu.className = "ak-mnu"; var inn = win.querySelector(".ak-in"), a = inn.getBoundingClientRect(), r = bt.getBoundingClientRect();
    menu.style.top = Math.round(r.bottom - a.top + 2) + "px"; menu.style.right = Math.round(a.right - r.right) + "px";
    menu.innerHTML = '<button type="button">🗑 ' + (day ? "Delete all chats of " + esc(day) : "Delete this chat") + "</button>"; inn.appendChild(menu);
    menu.firstChild.onclick = function () { menu.remove(); if (day) { var ids = hist.items.filter(function (x) { return dayLabel(x.t1 || x.t) === day; }).map(function (x) { return x.c; }); delConvs(ids, "Delete all " + ids.length + " chats of " + day + "?"); } else delConvs([c], "Delete this chat?"); };
    return;
  }
  var row = t.closest && t.closest(".hc"); if (row) openConv(row.getAttribute("data-c"));
}
async function delConvs(cs, q) {
  if (!cs.length || !confirm(q)) return; var id = getId();
  try {
    if (id) { var r = cs.length === 1 ? await post({ action: "chat_del", id: id, conv: cs[0] }) : await post({ action: "chat_del_many", id: id, convs: cs }); if (!r || !r.ok) throw 0; } else lcDel(cs);
    hist.items = hist.items.filter(function (x) { return cs.indexOf(x.c) < 0; }); if (conv && cs.indexOf(conv.c) > -1) newConv();
  } catch (e) { hist.err = "Could not delete (offline?)"; }
  drawHist();
}
async function openConv(c) {
  var id = getId(), it = (hist && hist.items.filter(function (x) { return x.c === c; })[0]) || {}, msgs = [];
  var m = M(); m.innerHTML = '<div class="ak-st">Opening…</div>';
  try {
    if (id) { var r = await api({ getconv: c, id: id }); msgs = (r.msgs || []).map(function (x) { return { role: x.role, text: x.text, t: x.t, sv: 1 }; }); }
    else { var a = lcGet().filter(function (x) { return x.c === c; })[0]; msgs = a ? a.msgs : []; }
  } catch (e) { hist.err = "Could not open this chat (offline?)"; drawHist(); return; }
  conv = { c: c, title: it.title || "", msgs: msgs, first: false, saved: true }; backToChat(); paintStat();
}

// ---- sending (from the bar or from the window) ----
function append(m) { var x = M(); if (!x) return; var g = x.querySelector(".ak-st"); if (g && conv.msgs.length <= 1) g.remove(); x.insertAdjacentHTML("beforeend", bubble(m)); x.scrollTop = x.scrollHeight; }
function typing(on) { var x = M(); if (!x) return; var t = $("akTyp"); if (!on) { if (t) t.remove(); return; } if (t) return; x.insertAdjacentHTML("beforeend", '<div class="ak-typ" id="akTyp">🧸 <span>•</span><span>•</span><span>•</span></div>'); x.scrollTop = x.scrollHeight; }
function persist(cv, list, note) {   // saved after every answer (only when "Save my chat" is chosen)
  if (S.save !== "1") return; var id = getId();
  if (id) {   // everything in this chat that is not saved yet, also the messages from before saving was turned on
    cv.q = (cv.q || Promise.resolve()).then(async function () {
      var todo = cv.msgs.filter(function (m) { return !m.sv && m.text; });
      for (var k = 0; k < todo.length; k += 2) {
        var part = todo.slice(k, k + 2), rows = part.map(function (m) { return { role: m.role, text: m.text, t: m.t, note: list && m === list[0] ? note : "" }; });
        var r = await post({ action: "chat", id: id, conv: cv.c, title: cv.title, first: cv.first, msgs: rows });
        if (!r || !r.ok) throw 0;
        part.forEach(function (m) { m.sv = 1; }); cv.first = false; cv.saved = true; hist = null; paintSide();
      }
    }).catch(function () { var x = M(); if (x && conv === cv && winVisible() && view === "chat") x.insertAdjacentHTML("beforeend", '<div class="ak-st">⚠️ Could not save this chat (offline?). It will be tried again after the next answer.</div>'); });
  } else { lcSave(cv); cv.saved = true; hist = null; paintSide(); }
}
function busyUI(on) {
  if (winVisible() && view === "chat") typing(on);
  if (barOpen) { if (on) showAns('<span class="ab-dots">• • •</span>'); var g = $("abGo"); if (g) g.disabled = on || !S.setup; }
}
async function run(cv, um, note, h, shotP) {
  pending = true; lastRun = { cv: cv, um: um, note: note, h: h, shotP: shotP }; setInputOk(); busyUI(true);
  function live(txt) {   // show the words as they arrive (same time as the voice), in the chat window and in the small bar
    txt = String(txt || "").trim(); if (!txt || conv !== cv) return;
    if (winVisible() && view === "chat") { var x = M(); if (x) { var b = $("akLive"); if (!b) { typing(false); x.insertAdjacentHTML("beforeend", '<div class="ak-b b" id="akLive"><div class="ak-x"></div></div>'); b = $("akLive"); } b.firstChild.innerHTML = fmt(txt); x.scrollTop = x.scrollHeight; } }
    if (barOpen) showAns(fmt(txt));
  }
  function unlive() { var b = $("akLive"); if (b) b.remove(); }
  try {
    var r = tidy(await gemini(h, um.text, note, shotP, live)), bm = { role: "bear", text: r, t: ts() };
    aiCount("chat"); unlive(); cv.msgs.push(bm); persist(cv, [um, bm], note); busyUI(false);
    if (conv === cv) { if (winVisible() && view === "chat") append(bm); if (barOpen) showAns(fmt(bm.text)); }
  } catch (e) {
    unlive(); busyUI(false); var msg = esc((e && e.message) || "error");
    if (conv === cv && winVisible() && view === "chat") { var x = M(); if (x) { x.insertAdjacentHTML("beforeend", '<div class="ak-st" id="akErr">🥲 No answer (' + msg + ') <button type="button" class="ak-retry" id="akRetry">Try again</button></div>'); x.scrollTop = x.scrollHeight; $("akRetry").onclick = function () { var er = $("akErr"); if (er) er.remove(); run(cv, um, note, h, shotP); }; } }
    if (barOpen) { showAns('🥲 No answer (' + msg + ') <button type="button" class="ak-retry" id="abRetry">Try again</button>'); $("abRetry").onclick = function () { run(cv, um, note, h, shotP); }; }
  } finally { pending = false; setInputOk(); }
}
function sendText(text) {
  if ((!text && !photo.length) || pending || !S.setup) return;
  stopVoice(); if (S.sound) audioUnlock();   // the tap / key press is what allows the phone to play sound
  var phs = photo.slice(); if (phs.length) { photo = []; paintPhoto(); var allPic = phs.every(function (p) { return p.url && !p.kind; }); text = text || (phs.length > 1 ? (allPic ? "Please look at my photos and help me." : "Please look at my files and help me.") : (allPic ? "Please look at my photo and help me." : "Please look at my file and help me.")); } stopMic(); var um = { role: "user", text: (phs.length ? (allPic ? "📷 " + (phs.length > 1 ? "×" + phs.length + " " : "") : "📎 " + phs.map(function (p) { return String(p.name || "photo").slice(0, 40); }).join(", ") + " ") : "") + text, t: ts() }; var shown = phs.filter(function (p) { return p.url; }); if (shown.length) { Object.defineProperty(um, "img", { value: shown[0].url, enumerable: false, writable: true }); Object.defineProperty(um, "imgs", { value: shown.map(function (p) { return p.url; }), enumerable: false, writable: true }); } if (!conv.title) conv.title = titleOf(text);
  var h = conv.msgs.slice(-HIST_TURNS); h.older = conv.msgs.length - h.length; conv.msgs.push(um); if (winVisible() && view === "chat") append(um);
  run(conv, um, ctxNote(), h, phs.length ? (function () { var sh = captureShot(text) || { text: "" }; sh.imgs = phs.map(function (p) { return p.kind ? { mime: p.mime, data: p.b64 } : p.b64; }); sh.user = true; return sh; })() : captureShot(text));   // the screenshot is taken right now, while the page is still as the student sees it
}
function send() { var inp = $("akIn"), text = (inp.value || "").trim(); if ((!text && !photo.length) || pending || view !== "chat" || !S.setup) return; inp.value = ""; inp.style.height = "auto"; sendText(text); }

// ---------- the bear's "Ask AI" button (tiny, outside the bear so it covers nothing) ----------
function addBadge() {
  var b = $("bear"); if (!b || b.querySelector(".kask")) return;
  var k = document.createElement("button"); k.type = "button"; k.className = "kask"; k.title = "Chat with the AI bear"; k.setAttribute("aria-label", "Ask AI"); k.textContent = "💬 AI";
  ["pointerdown", "pointerup", "touchstart", "mousedown"].forEach(function (ev) { k.addEventListener(ev, function (e) { e.stopPropagation(); }); });   // the bear must not start dragging / petting
  k.addEventListener("click", function (e) { e.stopPropagation(); window.__askOpen(); });
  b.appendChild(k);
  setInterval(function () { var r = b.getBoundingClientRect(); k.classList.toggle("kr", r.left < 40); }, 800);   // bear near the left edge: the button goes to its right side
}
(function wait() { var n = 0, iv = setInterval(function () { if ($("bear")) { addBadge(); clearInterval(iv); } else if (++n > 40) clearInterval(iv); }, 500); })();
addProfileIcon();

})();