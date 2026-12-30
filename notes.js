/* notes.js : the "Notes" section. Loaded AFTER app.js (see the loader list at the bottom of index.html).
   It adds its own button (top of the first card), its own card (#sn) and its own CSS. app.js / style.css are NOT touched.
   The file list comes from notes-list.js, which update-notes.bat creates by scanning the Notes folder.

   ===== HOW TO CHANGE THINGS (instructions for Claude / future me) =====
   ADD / REMOVE FILES : put them in the Notes folder (sub-folders are fine), double-click update-notes.bat, upload Notes + notes-list.js.
   ADD A NEW SECTION (e.g. "Question"): add ONE line to CATS below: {id:"q",label:"Question",icon:"❓",keys:["question","qb"]}
        keys = words looked for in the file path (case-insensitive, whole words; "_", "-", digits, spaces count as separators).
        A file goes to the FIRST category that matches, so put more specific ones higher. No match -> "Others".
   ADD A SUB-SECTION (filter chips inside every section): add a line to SUBS: {label:"Before mid",keys:["before mid"]}
   TEXT AT THE TOP OF THE VIEWER (syllabus topics etc.): edit notes-info.js only, nothing here.
   Files are only opened/downloaded here: there is NO print option for Notes on purpose. */
(function(){
var CATS=[
 {id:"dsa",label:"DSA",icon:"🧮",keys:["dsa","data structure","algorithm"]},
 {id:"oop",label:"OOP",icon:"☕",keys:["oop","java"]},
 {id:"eee",label:"EEE",icon:"⚡",keys:["eee","circuit"]},
 {id:"law",label:"LAW",icon:"⚖️",keys:["law"]},
 {id:"math",label:"MATH",icon:"➗",keys:["math"]}
];
var OTHERS={id:"oth",label:"Others",icon:"📁"};
var STRIP="row";      // top-page strip of newest files: "row" = one line, scroll sideways | "grid" = wrapped chips, scroll down
var STRIP_MAX=20;     // how many newest files the strip shows
var AUTO_SPEED=0.7;       // top strip auto-scroll speed (px per frame, ~0.7 = gentle). 0 = no auto-scroll
var AUTO_RESUME_MS=6000;  // restarts this long after you stop touching it. 0 = once stopped, stays stopped
var AUTO_IGNORE_REDUCED_MOTION=true;   // true = strip scrolls even if Windows/phone has "reduce animations" on. false = respect that setting (strip stays still)
var HIGHLIGHT=["(full)"];   // notes whose path contains one of these words are shown coloured (top strip + lists). Add more words to colour more notes
var SUBS=[];   // e.g. [{label:"Khata",keys:["khata"]},{label:"Question",keys:["question"]}]

function rx(keys){return new RegExp("(^|[^a-z])("+keys.map(function(k){return k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}).join("|")+")([^a-z]|$)","i")}
CATS.forEach(function(c){c.re=rx(c.keys)});SUBS.forEach(function(s){s.re=rx(s.keys)});
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function hl(p){p=p.toLowerCase();return HIGHLIGHT.some(function(k){return p.indexOf(k.toLowerCase())>=0})}
function catOf(p){var L=(ALL&&ALL.length)?ALL:CATS;for(var i=0;i<L.length;i++)if(L[i].re&&L[i].re.test(p))return L[i].id;return OTHERS.id}

/* PRIORITY FILE NAMES (Drive or Notes folder):  priority_subject_name.pdf   e.g.  2_dsa_prev que.pdf
   - the number = priority (1 = most important, shown first). The subject word (dsa, oop, eee, law, math) puts it in that subject. Priority and subject are NOT part of the shown name.
   - "2_prev que.pdf" (no subject) also works: shown as "prev que", subject found from the folder/name as before. No leading number = old behaviour (nothing changes). */
var PRIORITY_COLORS={"-2":"#111827","-1":"#7f0000","0":"#d81b60","1":"#e53935","2":"#fb8c00","3":"#43a047","4":"#1e88e5","5":"#8e24aa","6":"#00897b","7":"#6d4c41","8":"#546e7a"};   // lower number = more important (-2, -1, 0, 1, 2 …). Numbers below -2 / above 5 use the nearest colour
function parseName(p){var b0=p.split("/").pop(),pn0=/^pin_/i.test(b0);if(pn0)p=p.slice(0,p.length-b0.length)+b0.replace(/^pin_/i,"");var r=parseName0(p);r.pn=pn0;return r}
function parseName0(p){var b=p.split("/").pop().replace(/\.[^.]+$/,""),m=/^(-?\d+)_(.+)$/.exec(b);if(!m)return{nm:b,pr:null,sj:""};
 var rest=m[2],k=rest.indexOf("_"),sj="",nm=rest;if(k>0&&k<rest.length-1){sj=rest.slice(0,k).trim().toLowerCase();nm=rest.slice(k+1)}
 return{nm:nm.trim()||b,pr:+m[1],sj:sj}}
function catFor(f){if(f.sj)for(var i=0;i<CATS.length;i++){var c=CATS[i];if(c.id===f.sj||c.keys.some(function(k){return k.toLowerCase()===f.sj}))return c.id}return catOf(f.p)}
function hp(f){return f.pr!=null}
function pcol(n){var k=Object.keys(PRIORITY_COLORS).map(Number).sort(function(a,b){return a-b});return PRIORITY_COLORS[Math.max(k[0],Math.min(k[k.length-1],n))]}
function prc(f){return(hp(f)?" pr":(hl(f.p)?" hl":""))+(f.gl&&f.pinned?" gl":"")}
/* PRIORITY GROUPS (set in 🛠 Organize → ⭐ Priority order): the groups are kept IN ORDER (saved as __prio = id|id|…, max 8); a file's group is __pg:<path> = id ("-" = no priority).
   Group 1 = most important (same as priority number 1), group 2 = number 2 … Beats a number from the file name or the ⋮ menu. ✨ glow of a pinned file = __gl:<path>. */
function glApply(){var h=document.documentElement;h.classList.toggle("glrun",!(CFG&&CFG.gs==="s"));h.style.setProperty("--gbw",((CFG&&+CFG.gb)||4)+"px")}   // ✨ glow style (running light / still) and border size
/* the running light is only animated for glowing pins that are on screen, at most 4 at a time (others keep the still ring), so many glowing pins never pile up and slow the page */
var GL_IO=null,GL_T=0;
function glSoon(){clearTimeout(GL_T);GL_T=setTimeout(glWatch,60)}
function glWatch(){var els=[].slice.call(document.querySelectorAll(".gl"));if(GL_IO){GL_IO.disconnect();GL_IO=null}if(!els.length)return;
 if(!("IntersectionObserver" in window)){els.forEach(function(e,i){e.classList.toggle("gl-on",i<4)});return}
 var vis=[];GL_IO=new IntersectionObserver(function(es){es.forEach(function(en){var k=vis.indexOf(en.target);if(en.isIntersecting&&k<0)vis.push(en.target);if(!en.isIntersecting&&k>=0)vis.splice(k,1)});
  var n=0;els.forEach(function(e){var on=vis.indexOf(e)>=0&&n<4;if(on)n++;e.classList.toggle("gl-on",on)})});
 els.forEach(function(e){GL_IO.observe(e)})}
function prioOrder(){var m=META["__prio"];return m&&m.tg?String(m.tg).split("|").filter(Boolean):[]}
function prEff(f){var m=META["__pg:"+f.p],g=m&&m.tg?String(m.tg):"",i=(g&&g!=="-")?prioOrder().indexOf(g):-1;f.pr=i>=0?i+1:null;var gl=META["__gl:"+f.p];f.gl=!!(gl&&gl.tg)}   // priority = only the groups of ⭐ Priority order (old numbers no longer count)

/* ⭐ MY SHORTCUTS: notes a student starred (☆ on a note, or in the reader). Saved in the Google Sheet ("Stars" tab) under the student's ID (and cached on the phone). Not logged in → a pop-up asks for the ID first.  📂 FOLDABLE PIN GROUPS: pins that share the same header text sit in one group; tap the header to fold it (kept per phone in "pinFold"). */
function starHas(p){return!!(window.__mine&&window.__mine.has(p))}   // ⭐ the data and the Mine screen live in mine.js
function starToggle(p){if(window.__mine)window.__mine.toggle(p)}
document.addEventListener("minechange",function(){syncStars()});
function starBtn(p){var on=starHas(p);return'<button type="button" class="nfs'+(on?" on":"")+'" data-star="'+esc(p)+'" aria-label="'+(on?"Remove from":"Save to")+' My shortcuts" title="'+(on?"Saved in My shortcuts (tap to remove)":"Save to ⭐ My shortcuts")+'">'+(on?"★":"☆")+"</button>"}
function syncStars(){[].forEach.call(document.querySelectorAll("[data-star]"),function(b){var p=b.getAttribute("data-star"),on=!!p&&starHas(p);b.classList.toggle("on",on);if(b.id==="nvS")b.innerHTML=(on?"★":"☆")+'<span class="nl">'+(on?" Saved":" Save")+"</span>";else b.textContent=on?"★":"☆"})}
function myRow(){return""}
function pinFoldMap(){try{return JSON.parse(localStorage.getItem("pinFold")||"{}")||{}}catch(e){return{}}}
function pinFoldToggle(hd){var m=pinFoldMap();if(m[hd])delete m[hd];else m[hd]=1;try{localStorage.setItem("pinFold",JSON.stringify(m))}catch(e){}}
function pinGroups(items){var h="",seen=0,i=0,fm=pinFoldMap();
 while(i<items.length){var it=items[i];
  if(it.hd){var j=i,g=[];while(j<items.length&&items[j].hd===it.hd){g.push(items[j].html);j++}var fold=!!fm[it.hd];
   h+='<div class="npg'+(fold?" fold":"")+'"><div class="npgh" role="button" tabindex="0" data-fold="'+esc(it.hd)+'">'+(fold?"▸ ":"▾ ")+esc(it.hd)+(fold?" ("+g.length+")":"")+'</div><div class="npgi">'+g.join("")+"</div></div>";i=j}
  else{if(!seen){seen=1;h+='<div class="nlab">📌 Pinned</div>'}h+=it.html;i++}}
 return h}
document.addEventListener("click",function(ev){var b=ev.target.closest&&ev.target.closest("[data-star]");if(!b)return;var p=b.getAttribute("data-star");if(!p)return;ev.preventDefault();ev.stopPropagation();starToggle(p)},true);
window.__myGo=function(){var m=document.getElementById("nMy");if(m){m.scrollIntoView({behavior:"smooth",block:"center"});return true}return false};
var RS_SIG="";
function resortFiles(){FILES.sort(function(a,b){function k(f){return hp(f)?f.pr:1e9}return(k(a)-k(b))||(b.t-a.t)});
 var sg=FILES.slice(0,STRIP_MAX).map(function(f){return f.p+"|"+(f.pr==null?"":f.pr)}).join(",");   // the "Latest notes" strip follows the priority order: rebuild it when that order or a colour changed
 if(sg!==RS_SIG){RS_SIG=sg;try{if($("nStripBox"))rebuildStrip()}catch(e){}}}
function prs(f,fs){var st=(hp(f)?"--pc:"+pcol(f.pr)+";":"")+(fs?"font-size:"+fs+"px;":"");return(st?' style="'+st+'"':"")+(hp(f)?' data-pr="'+f.pr+'"':"")}
function cfs(n){return Math.max(9,Math.min(13,Math.round(345/Math.max(1,n.length)*2)/2))}   // long name -> smaller text (13px down to 9px) so it fits the button
var META={};try{META=JSON.parse(localStorage.getItem("notesMeta")||"{}")||{}}catch(e){}   // pin / subject / archive choices made on the website (saved in the Google Sheet tab FileMeta)
var VIEW="cmp";try{if(localStorage.getItem("notesView")==="det")VIEW="det"}catch(e){}   // file list: compact (many names at once) or detailed
var ARCHIVE={icon:"🗄️",label:"Archive"};   // name of the archive button / tab
var FILES=(window.NOTES_FILES||[]).map(function(f){var pn=parseName(f.p);f.nm=pn.nm;f.pr=pn.pr;f.sj=pn.sj;f.pn=pn.pn;f.c=catFor(f);return f}).sort(function(a,b){function k(f){return hp(f)?f.pr:hl(f.p)?1:1e9}return (k(a)-k(b))||(hp(b)-hp(a))||(b.t-a.t)});   // (full) notes count as priority 1: -2, -1, 0 come before them, 2, 3… after; the rest newest first   // coloured (purple) notes first, then newest first
var TOPICS={},INFO0=null,CFG={};try{TOPICS=JSON.parse(localStorage.getItem("notesTopics")||"{}")||{}}catch(e){}CFG=parseCfg(cfgJoin(TOPICS));   // topics typed on the website (saved in the Google Sheet tab Topics)
var LASTCAT="",ALL=[],curCat="",curSub=-1,curTab="files",curExtra=null,q="";
function eff(f){var m=META[f.p]||{},sj=m.sj&&ALL.some(function(c){return c.id===m.sj})?m.sj:"";f.c=sj||(f.fc&&ALL.some(function(c){return c.id===f.fc})?(f.an===1&&catFor(f)!==OTHERS.id?catFor(f):f.fc):catFor(f));if(!ALL.some(function(c){return c.id===f.c}))f.c=OTHERS.id;f.pinned=(m.pin===1||m.pin==="1")?true:(m.pin===0||m.pin==="0")?false:!!f.pn;f.ar=m.ar===1||m.ar==="1";f.tg=m.tg?String(m.tg).split("|").filter(Boolean):[];if(f.x&&f.at){var pp=f.p.split("/");if(pp.length>=4){var at=cleanTag(pp[2]);if(at&&f.tg.indexOf(at)<0)f.tg.push(at)}}if(f.x&&f.an===2&&f.fc){var m2=catFor(f);if(m2!==OTHERS.id&&m2!==f.fc){var l2=ALL.filter(function(c){return c.id===m2})[0],tn=cleanTag(l2?l2.label:m2);if(tn&&f.tg.indexOf(tn)<0)f.tg.push(tn)}}}   // imported Drive folder: each first-level sub-folder becomes a tab automatically
function buildAll(){   // subjects = built-in ones (except removed) + ones added on the website (saved as __subj:<id> = icon|name|word|word…) + Others
 var base=CATS.filter(function(c){var m=META["__hide:"+c.id];return!(m&&m.tg)}),extra=[];
 Object.keys(META).forEach(function(k){if(k.indexOf("__subj:")!==0||!META[k]||!META[k].tg)return;var hm=META["__hide:"+k.slice(7)];if(hm&&hm.tg)return;var a=String(META[k].tg).split("|"),id=k.slice(7),o={id:id,icon:a[0]||"📘",label:a[1]||id,keys:a.slice(2).filter(Boolean),custom:1};o.re=o.keys.length?rx(o.keys):null;extra.push(o)});
 ALL=base.concat(extra,[OTHERS]);applyOrder();applyLabels()}
buildAll();FILES.forEach(eff);
function org(){try{return!!sessionStorage.getItem("pin")&&sessionStorage.getItem("role")!=="viewer"&&sessionStorage.getItem("orgHide")!=="1"}catch(e){return false}}
function viewable(p){return /\.(pdf|jpe?g|png|webp|gif)$/i.test(p)}
function extOf(p){var m=/\.([A-Za-z0-9]{1,5})$/.exec(String(p||""));return m?m[1].toUpperCase():""}   // file type shown on the buttons: PDF, MP4, DOCX ...
function isVid(p){return /\.(mp4|m4v|mov|webm|mkv|avi|3gp)$/i.test(p)}
function isAud(p){return /\.(mp3|wav|m4a|ogg|aac|flac)$/i.test(p)}
function typeIcon(p){var e=extOf(p).toLowerCase();return e==="pdf"?'<span class="npdf">PDF</span>':isVid(p)?"🎬":isAud(p)?"🎧":/^(jpe?g|png|webp|gif|bmp|heic)$/.test(e)?"🖼️":/^(docx?|rtf|odt)$/.test(e)?"📝":/^(pptx?|odp)$/.test(e)?"📊":/^(xlsx?|csv|ods)$/.test(e)?"📈":/^(zip|rar|7z)$/.test(e)?"🗜️":/^(txt|md)$/.test(e)?"📃":/^(java|py|c|cpp|js|html|css|ipynb)$/.test(e)?"💻":"📄"}
function typeTag(p){var e=extOf(p);return e?' <small class="nty">'+e+"</small>":""}
function openLbl(p){return isVid(p)?"▶ Play video":isAud(p)?"🎧 Play audio":viewable(p)?"↗ New tab":"↗ Open"}
function fileHref(f){return f.id?(viewable(f.p)?"#":"https://drive.google.com/file/d/"+encodeURIComponent(f.id)+"/view"):encodeURI(f.p)}   // "#" only for files the in-app viewer opens; Drive videos / Word / etc. open their Drive page (before: "#" opened this website again)
function arCount(id){return FILES.filter(function(f){return f.ar&&(!id||f.c===id)}).length}

var st=document.createElement("style");
st.textContent=".nbtn{display:flex;align-items:center;gap:14px;width:100%;padding:26px 18px;margin:6px 0 18px;border:0;border-radius:20px;background:linear-gradient(135deg,var(--accent),var(--accent2,#8a4dff));color:#fff;font:inherit;font-size:28px;font-weight:800;animation:nglow 2.4s ease-in-out infinite;text-align:left;cursor:pointer;box-shadow:0 5px 0 rgba(0,0,0,.22),0 10px 20px var(--shadow);transition:transform .08s,box-shadow .08s}.nbtn:active{transform:translateY(4px);box-shadow:0 1px 0 rgba(0,0,0,.22)}.nbtn .ni{font-size:40px;background:rgba(255,255,255,.25);border-radius:16px;padding:6px 12px}.nbtn .nt2{flex:1}.nbtn small{display:block;font-size:15px;font-weight:400;opacity:.9}.nbtn .na{font-size:42px;opacity:.95}.nbtn.sm{padding:14px;font-size:20px;margin:14px 0 4px;animation:none}.nbtn.sm .ni{font-size:28px;padding:4px 9px}.nbtn.sm .na{font-size:30px}.nbtn.sm small{font-size:13px}@keyframes nglow{0%,100%{box-shadow:0 6px 0 rgba(0,0,0,.25),0 10px 22px var(--shadow)}50%{box-shadow:0 6px 0 rgba(0,0,0,.25),0 0 0 6px var(--shadow),0 10px 28px var(--shadow)}}"+
".nlab{font-size:12px;font-weight:600;color:var(--muted);margin:0 0 4px}.nstrip{scroll-behavior:auto!important;display:flex;gap:8px;overflow-x:auto;padding:2px 2px 8px;margin:0 0 8px;scrollbar-width:thin}.nstrip.grid{flex-wrap:wrap;max-height:110px;overflow-x:hidden;overflow-y:auto}.nchip{flex:none;max-width:230px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:7px 11px;border:1px solid var(--line);border-radius:99px;background:var(--panel);color:inherit;text-decoration:none;font-size:12px}.nchip:hover{border-color:var(--accent)}.nchip.hl{background:linear-gradient(135deg,var(--accent),var(--accent2,#8a4dff));border-color:transparent;color:#fff;font-weight:700}.nf.hl{background:linear-gradient(135deg,color-mix(in srgb,var(--accent3,#ff69b4) 16%,transparent),color-mix(in srgb,var(--accent2,#8a4dff) 20%,transparent));border-left:4px solid var(--accent2,#8a4dff)}.nf.hl b::after{content:'★';margin-left:6px;color:var(--accent2,#8a4dff)}"+
".nwrap{display:flex;gap:10px;margin-top:10px;align-items:flex-start}.ncats{flex:0 0 34%;display:flex;flex-direction:column;gap:8px}"+
".ncat{padding:12px 8px;border:1px solid var(--line);border-radius:12px;background:var(--panel);color:inherit;font:inherit;font-weight:600;cursor:pointer;text-align:left}.ncat small{opacity:.7;font-weight:400}.nci{font-style:normal}.ncat.on{background:var(--accent);border-color:var(--accent);color:var(--onacc)}.ncat.zero{opacity:.45}"+
".nlist{flex:1;min-width:0;max-height:none;overflow:visible;border:1px solid var(--line);border-radius:12px;padding:6px;background:var(--panel)}"+
".nsylrow{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 8px}.nsylb{padding:12px 16px;border:2px solid var(--accent2,#8a4dff);border-radius:14px;background:var(--panel);color:inherit;font:inherit;font-weight:700;font-size:16px;cursor:pointer}.nsylb span{display:inline-block;transition:transform .2s}.nsylb.on{background:var(--accent2,#8a4dff);color:#fff}.nsylb.on span{transform:rotate(180deg)}.nsylbox{background:var(--panel);border:1px solid var(--line);border-left:4px solid var(--accent2,#8a4dff);border-radius:12px;padding:10px 14px;margin:0 0 14px;line-height:1.6}.nsylbox.hidden{display:none}.nsylbox ul{margin:6px 0 0;padding-left:20px}#nSyl{margin-bottom:6px}.ntabs{display:flex;gap:6px;margin:0 0 8px}.ntabs button{flex:1;padding:9px 6px;border:1px solid var(--line);border-radius:10px;background:none;color:inherit;font:inherit;font-weight:600;cursor:pointer}.ntabs button.on{background:var(--accent);color:var(--onacc);border-color:var(--accent)}.nsyl{padding:6px 10px;line-height:1.6}.nsyl ul{margin:6px 0 0;padding-left:20px}.nsylbx{background:linear-gradient(135deg,color-mix(in srgb,var(--accent3,#ff69b4) 10%,transparent),color-mix(in srgb,var(--accent2,#8a4dff) 14%,transparent));border-left:4px solid var(--accent2,#8a4dff);border-radius:10px;margin:8px 0}.nchips{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 6px}.nchips button{padding:4px 10px;border:1px solid var(--line);border-radius:99px;background:none;color:inherit;font:inherit;font-size:13px;cursor:pointer}.nchips button.on{background:var(--accent);color:var(--onacc);border-color:var(--accent)}"+
".nf{display:block;padding:10px;border-bottom:1px solid var(--line);color:inherit;text-decoration:none;border-radius:8px}.nf:last-child{border-bottom:0}.nf:hover{background:var(--line)}.nf b{display:block;word-break:break-word;font-size:14px}.nf small{color:var(--muted);font-size:12px}"+ ".nf{border-bottom:0}.nfw{border-bottom:1px solid var(--line);padding-bottom:8px}.nfw:last-child{border-bottom:0}.nfb{display:flex;gap:6px;padding:0 6px}.nfa{flex:1 1 0;min-width:0;box-sizing:border-box;text-align:center;padding:8px 4px;border:1px solid var(--line);border-radius:10px;background:var(--panel);color:var(--text);font:inherit;font-size:12.5px;font-weight:600;text-decoration:none;cursor:pointer;white-space:nowrap;margin:0;box-shadow:none}.nfa:active{background:var(--line)}";
document.head.appendChild(st);var stPr=document.createElement("style");stPr.textContent=".nchip.pr{background:var(--pc);border-color:transparent;color:#fff;font-weight:700}.nf.pr{background:color-mix(in srgb,var(--pc) 14%,transparent);border-left:4px solid var(--pc)}.nf.pr b::after{content:'#'attr(data-pr);margin-left:8px;padding:1px 7px;border-radius:99px;background:var(--pc);color:#fff;font-size:11px;font-weight:700;vertical-align:middle}";document.head.appendChild(stPr);

var stT=document.createElement("style");stT.textContent=".ntabs{flex-wrap:wrap}.ntabs button{min-width:30%}";document.head.appendChild(stT);var stO=document.createElement("style");stO.textContent=".nf{border-bottom:0;position:relative;padding-right:32px;background:color-mix(in srgb,var(--accent) 8%,transparent);border-radius:10px}.nf:after{content:'›';position:absolute;right:11px;top:50%;transform:translateY(-52%);font-size:26px;line-height:1;color:var(--accent2,#8a4dff);opacity:.85}.nfw{position:relative;border:2px solid color-mix(in srgb,var(--accent) 42%,var(--line));border-radius:16px;margin:0 0 10px;padding:6px;background:var(--panel)}.nfw:last-child{margin-bottom:2px}.nfw.org .nf{padding-right:46px}.nfw.org .nf:after{right:46px}.nfb{display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:6px;padding:6px 0 0}.nfa.nfv{background:var(--accent);border-color:var(--accent);color:var(--onacc,#fff)}.nfm{position:absolute;right:8px;top:8px;z-index:2;width:30px;height:30px;padding:0;margin:0;border:0;border-radius:50%;background:var(--panel);color:var(--text);font-size:20px;line-height:1;cursor:pointer;box-shadow:0 1px 5px rgba(0,0,0,.25)}.ncat{border:2px solid color-mix(in srgb,var(--accent) 38%,var(--line))!important}.ncat.on{border-color:var(--accent)!important}.npw{position:relative;margin:0 0 6px}.npin{display:flex;align-items:center;gap:10px;box-sizing:border-box;width:100%;padding:6px 10px;border:2px solid var(--accent2,#8a4dff);border-radius:14px;background:var(--panel);color:var(--text);text-decoration:none;box-shadow:0 3px 0 color-mix(in srgb,var(--accent2,#8a4dff) 45%,transparent);cursor:pointer}.npin:active{transform:translateY(2px);box-shadow:none}.npin .ni{font-size:17px}.npin .nt2{flex:1;min-width:0;display:block}.npin .nt2 b{display:block;white-space:normal;overflow-wrap:anywhere;line-height:1.25;font-size:14.5px}.npin .nt2 small{display:block;font-size:11px;font-weight:400;color:var(--muted)}.npin .na{font-size:20px;opacity:.7}.npw{flex:0 1 auto;max-width:100%}.npw .npin{width:auto}.npc .npin .nt2 small{display:none}.npc .npin{padding:3px 8px}.npc .npin .ni{font-size:15px}.npc .npin .na{font-size:16px}.npc .npg{border-width:1px;padding:3px 5px;margin:4px 0}.npt{margin-left:6px;opacity:.75;font-size:.9em}.npw.org .npin{padding-right:46px}.nmore{position:absolute;right:6px;top:50%;transform:translateY(-50%);width:34px;height:34px;padding:0;margin:0;border:0;background:none;color:var(--muted);font-size:22px;line-height:1;cursor:pointer;box-shadow:none}.norg{display:flex;gap:8px;align-items:center;justify-content:space-between;margin:8px 0;padding:7px 10px;border:1px dashed var(--accent2,#8a4dff);border-radius:12px;background:color-mix(in srgb,var(--accent2,#8a4dff) 12%,var(--panel));font-size:12.5px}.norg button{flex:none;padding:5px 11px;border:1px solid var(--line);border-radius:9px;background:var(--panel);color:var(--text);font:inherit;font-size:12px;cursor:pointer;margin:0;box-shadow:none}.nmenu{position:fixed;z-index:10010;width:min(290px,calc(100vw - 16px));box-sizing:border-box;background:var(--panel);color:var(--text);border:1px solid var(--line);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.3);padding:6px;font-size:14px}.nmenu .mh{display:block;padding:6px 10px;font-size:12px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.nmenu button{display:flex;align-items:center;gap:8px;width:100%;text-align:left;border:0;background:none;color:inherit;font:inherit;padding:10px 12px;border-radius:9px;cursor:pointer;margin:0;box-shadow:none;transform:none}.nmenu button:hover,.nmenu button:active{background:var(--line)}.nmenu button.cur{font-weight:700}.nmenu button small{margin-left:auto;color:var(--muted);font-weight:400}";document.head.appendChild(stO);
function stripHtml(){return FILES.filter(function(f){return!f.ar&&!f.cl}).slice(0,STRIP_MAX).map(function(f){var n=f.nm;return'<a class="nchip'+prc(f)+'"'+prs(f,cfs(n))+' target="_blank" rel="noopener" data-p="'+esc(f.p)+'" data-n="'+esc(n)+'" title="'+esc(n)+'" href="'+esc(fileHref(f))+'">'+typeIcon(f.p)+' '+esc(n)+(/\.pdf$/i.test(f.p)?"":typeTag(f.p))+"</a>"}).join("")}
function stripBox(){var r=stripHtml();return r?'<div class="nlab">🕘 Latest notes (tap to open)</div><div class="nstrip'+(STRIP==="grid"?" grid":"")+'">'+r+"</div>":""}
$("s1").insertAdjacentHTML("afterbegin",'<div id="nStripBox">'+stripBox()+'</div><div id="nPins"></div>'+'<button type="button" class="nbtn" id="nOpen"><span class="ni">📚</span><span class="nt2">Notes by utsob 🐱<small>Browse all notes and syllebus by subject</small></span><span class="na">›</span></button><div id="nSyl"></div><div id="nOrg"></div>');
// inside Messenger etc. (Android): reading notes works, downloading may not -> warning + browser buttons inside the Notes card
var A=window.APP||{},warn="";
if(A.IAB&&!A.IOS&&A.chromeUrl)warn='<div class="handnote" style="margin-top:8px"><b>📱 Opened inside another app</b><div class="tiny" style="margin:2px 0 6px">You can read your notes here, but <b>downloading</b> can be blocked. To download, open this page in your real browser:</div><div class="frow"><button type="button" class="p" id="nwC">🌐 Open in Chrome</button><button type="button" class="s" id="nwO">🌍 Other browser</button><button type="button" class="s" id="nwL">📋 Copy link</button></div></div>';
$("sp").insertAdjacentHTML("beforebegin",'<div class="card hidden" id="sn"><div class="nhead"><button class="s" id="nBack">← Back</button><b>📚 Notes</b></div>'+warn+'<input type="search" id="nSearch" class="nsrch" placeholder="🔍 Search all notes…" autocomplete="off"><div class="nwrap"><div class="ncats" id="nCats"></div><div class="nlist" id="nList"></div></div></div>');

function fmtSize(b){return b>=1048576?(b/1048576).toFixed(1)+" MB":Math.max(1,Math.round(b/1024))+" KB"}
function fmtDate(t){var d=new Date(t);return d.toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"})+", "+d.toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"})}
function infoForCat(id){var c=ALL.filter(function(x){return x.id===id})[0];   // syllabus blocks that belong to a subject button (their key equals one of the subject's words, or cat:"law")
 return(window.NOTES_INFO||[]).filter(function(e){return e.cat===id||(c&&c.keys&&e.keys&&e.keys.some(function(k){return c.keys.some(function(ck){return ck.toLowerCase()===k.toLowerCase()})}))})}
function cleanTag(s){return String(s||"").replace(/[|\r\n]/g," ").replace(/\s+/g," ").trim().slice(0,24)}
function tagsOf(id){var o=[];FILES.forEach(function(f){if(f.c===id&&!f.ar)f.tg.forEach(function(t){if(o.indexOf(t)<0)o.push(t)})});return o.sort()}   // custom tabs of one subject (made from the tabs given to its files)
function allTags(){var o=[];FILES.forEach(function(f){f.tg.forEach(function(t){if(o.indexOf(t)<0)o.push(t)})});return o.sort()}
function tgCount(id,t){return FILES.filter(function(f){return f.c===id&&!f.ar&&f.tg.indexOf(t)>=0}).length}
function applyLabels(){ALL.forEach(function(c){if(c.l0==null){c.l0=c.label;c.i0=c.icon}var m=META["__label:"+c.id],s=(CFG.st||{})[c.id]||{};c.label=s.n||((m&&m.tg)?m.tg:c.l0);c.icon=s.i||c.i0;c.co=s.c||"";c.fs=+s.fs||0;if(c.re0===undefined)c.re0=c.re||null;var ex=(s.k||[]).filter(Boolean);c.re=ex.length?rx((c.keys||[]).concat(ex)):c.re0})}   // name / icon / colour set on the website
function renameTab(from,to){var p=Promise.resolve();FILES.filter(function(f){return f.tg.indexOf(from)>=0}).forEach(function(f){p=p.then(function(){var nt=f.tg.map(function(t){return t===from?to:t}).filter(function(t,i,a){return a.indexOf(t)===i});return metaSet(f.p,{tg:nt.join("|")})})});return p}
function orgBar(){if(!org())return"";var c=ALL.filter(function(x){return x.id===curCat})[0],h=[];
 if(c&&curCat!=="__ar"){h.push('<button type="button" class="s" data-ren="sj">✏️ Edit subject</button>');
  h.push('<button type="button" class="s" data-ren="topics">📝 Edit topics &amp; table</button>');
  h.push('<button type="button" class="s" data-ren="lnk">🔗 Add link / Drive folder</button>');
  if(curTab.indexOf("tg:")===0)h.push('<button type="button" class="s" data-ren="tab">✏️ Rename tab “'+esc(curTab.slice(3))+'”</button>');
  if(c.id!==OTHERS.id)h.push('<button type="button" class="s" data-ren="del">'+(c.custom?"🗑 Remove “":"🙈 Hide “")+esc(c.label)+(c.custom?"”":"” from visitors")+'</button>')}
 h.push('<button type="button" class="s" data-ren="add">➕ Add subject</button>');var nsrc=0;Object.keys(CFG.src||{}).forEach(function(k){nsrc+=((CFG.src[k]||[]).length)});h.push('<button type="button" class="s" data-ren="drv">🔗 All Drive links ('+nsrc+')</button>');h.push('<button type="button" class="s" data-ren="vis">👁 Show / hide subjects</button>');h.push('<button type="button" class="s" data-ren="ord">↕ Reorder subjects</button>');h.push('<button type="button" class="s" data-ren="prio">⭐ Priority order</button>');h.push('<button type="button" class="s" data-ren="sel">'+(SELMODE?"✖ Done selecting":"☑️ Select multiple files")+"</button>");h.push('<button type="button" class="s" data-ren="onew">'+(ONLYNEW?"👁 Show organized files too":"🙈 Hide files already in a tab")+"</button>");
 var orph=curCat===OTHERS.id?orphans():[];if(orph.length)h.push('<button type="button" class="s" data-ren="orph">🧹 Remove leftover Drive imports of deleted subjects ('+orph.length+')</button>');
 var hid=CATS.filter(function(x){var m=META["__hide:"+x.id];return m&&m.tg});
 if(hid.length)h.push('<button type="button" class="s" data-ren="res">↩ Restore removed ('+hid.length+')</button>');
 return'<div class="norgbar">'+h.join("")+"</div>"+(SELMODE?bulkBar():"")}
function orphans(){return Object.keys((CFG&&CFG.src)||{}).filter(function(s){return!ALL.some(function(x){return x.id===s})&&!CATS.some(function(x){return x.id===s})&&((CFG.src[s]||[]).length)})}   // imports whose subject was removed
function orgAct(a){var c=ALL.filter(function(x){return x.id===curCat})[0];
 if(a==="orph"){var o=orphans();if(!o.length)return;if(!confirm("These Drive folders belong to subjects that were removed, so their files only show up in Others.\nStop importing them? (Nothing is deleted from Drive.)"))return;cfgSave(function(n){o.forEach(function(s){delete n.src[s];delete n.lk[s];delete n.st[s]})});return}
 if(a==="sj"&&c){subjDlg(c);return}if(a==="add"){subjDlg(null);return}if(a==="vis"){visDlg();return}if(a==="prio"){prioDlg();return}if(a==="drv"){drvDlg();return}if(a==="lnk"){linkDlg();return}if(a==="ord"){ordDlg();return}if(/^(lk|src)[EDRTN]:/.test(a)){lkAct(a);return}if(a==="sel"){SELMODE=!SELMODE;SEL={};render();return}if(a==="onew"){ONLYNEW=!ONLYNEW;render();return}if(/^bk:/.test(a)){bulkAct(a);return}
 if(a==="topics"){topicEditor();return}
 if(a==="sj"&&c){var n1=prompt("New name for this subject (leave empty = original name)",c.label);if(n1===null)return;n1=cleanTag(n1);metaSet("__label:"+curCat,{tg:n1===c.l0?"":n1})}
 else if(a==="tab"){var from=curTab.slice(3),n2=cleanTag(prompt("New name for this tab",from)||"");if(!n2||n2===from)return;curTab="tg:"+n2;renameTab(from,n2)}
 else if(a==="add"){var nm=cleanTag(prompt("Name of the new subject (example: Physics)")||"");if(!nm)return;
  var ic=(prompt("An emoji for it (optional)","📘")||"📘").replace(/\|/g,"").trim().slice(0,6)||"📘";
  var ks=(prompt("Words in the file names that belong to it, separated by commas (optional, example: phy, physics).\nYou can also move files here by hand with ⋮.","")||"").split(",").map(function(k){return cleanTag(k).toLowerCase()}).filter(Boolean).slice(0,6),id="c"+Math.random().toString(36).slice(2,8);
  metaSet("__subj:"+id,{tg:[ic,nm].concat(ks).join("|")}).then(function(){if(ALL.some(function(x){return x.id===id})){curCat=id;curTab="files";curSub=-1;render()}})}
 else if(a==="del"&&c){var imp=c.custom&&hasLk(c.id),cid=c.id;if(!confirm("Remove the subject “"+c.label+"”?\n"+(imp?"Its links and imported Drive folders are removed too (nothing is deleted from Drive).\n":"")+"Other files move to Others (or to a matching subject)."))return;
  metaSet(c.custom?"__subj:"+c.id:"__hide:"+c.id,{tg:c.custom?"":"1"}).then(function(){curTab="files";if(imp)cfgSave(function(n){delete n.src[cid];delete n.lk[cid];delete n.st[cid]});render()})}
 else if(a==="res"){var p=Promise.resolve();CATS.forEach(function(x){var m=META["__hide:"+x.id];if(m&&m.tg)p=p.then(function(){return metaSet("__hide:"+x.id,{tg:""})})});p.then(render)}}
function count(id){return FILES.filter(function(f){return f.c===id&&!f.ar}).length}

function render(){
 if(DG){DG.again=1;return}
 buildAll();applyLabels();if(curCat&&curCat!=="__ar")LASTCAT=curCat;
 if(curCat&&curCat!=="__ar"&&(!ALL.some(function(c){return c.id===curCat})||(curCat===OTHERS.id&&!count(OTHERS.id)&&!(org()&&(hasLk(OTHERS.id)||orphans().length))))){var fc0=ALL.filter(function(c){return count(c.id)})[0];curCat=fc0?fc0.id:""}
 if(curTab.indexOf("tg:")===0&&tagsOf(curCat).indexOf(curTab.slice(3))<0)curTab="files";
 if(!arCount()){if(curCat==="__ar"){var fc=ALL.filter(function(c){return count(c.id)})[0];if(fc)curCat=fc.id}if(curTab==="arch")curTab="files"}
 $("nCats").innerHTML=ALL.filter(function(c){return c.id===OTHERS.id?(count(c.id)||(org()&&(hasLk(c.id)||orphans().length))):(count(c.id)||arCount(c.id)||(org()&&c.custom)||hasLk(c.id))}).map(function(c){var n=count(c.id);
  return'<button type="button" class="ncat'+(c.id===curCat&&!q?" on":"")+'"'+((c.co||c.fs)?' style="'+(c.co?"--sc:"+esc(c.co)+";":"")+(c.fs?"font-size:"+c.fs+"px;":"")+'"':"")+' data-c="'+c.id+'">'+'<i class=\"nci\">'+c.icon+"</i> "+esc(c.label)+" <small>("+n+")</small></button>"}).join("")+(arCount()?'<button type="button" class="ncat ncmore'+("__ar"===curCat&&!q?" on":"")+'" data-c="__more" title="More (archive)" aria-label="More: archive">⋮</button>':"");
 var qw=q.split(/\s+/).filter(Boolean),list=q?FILES.filter(function(f){var p=f.p.toLowerCase();return qw.every(function(w){return p.indexOf(w)>=0})}).sort(function(a,b){return (a.ar?1:0)-(b.ar?1:0)}):(curCat==="__ar"?FILES.filter(function(f){return f.ar}):FILES.filter(function(f){return f.c===curCat&&(curTab==="arch"?f.ar:!f.ar)&&(curTab.indexOf("tg:")!==0||f.tg.indexOf(curTab.slice(3))>=0)&&(curSub<0||SUBS[curSub].re.test(f.p))&&!(ONLYNEW&&curTab==="files"&&org()&&f.tg.length)}));
 var chips=SUBS.length?'<div class="nchips"><button type="button" data-s="-1" class="'+(curSub<0?"on":"")+'">All</button>'+SUBS.map(function(s,i){return'<button type="button" data-s="'+i+'" class="'+(i===curSub?"on":"")+'">'+esc(s.label)+"</button>"}).join("")+"</div>":"";
 var ci=infoForCat(curCat);if(curExtra&&ci.indexOf(curExtra)<0)ci=[curExtra].concat(ci);var arN=curCat==="__ar"?0:arCount(curCat),tgs=curCat==="__ar"?[]:tagsOf(curCat),tabs=(curCat!=="__ar"&&(ci.length||tgs.length||curTab==="arch"))?'<div class="ntabs"><button type="button" data-t="files" class="'+(curTab==="files"?"on":"")+'">📄 Notes ('+count(curCat)+')</button>'+(ci.length?'<button type="button" data-t="syl" class="'+(curTab==="syl"?"on":"")+'">📋 Topics</button>':"")+(ci.some(function(e){return e.tab})?'<button type="button" data-t="cx" class="'+(curTab==="cx"?"on":"")+'">⏱️ '+cxLabel(ci)+'</button>':"")+(curTab==="arch"?'<button type="button" data-t="arch" class="'+(curTab==="arch"?"on":"")+'">'+ARCHIVE.icon+" "+ARCHIVE.label+" ("+arN+")</button>":"")+tgs.map(function(t){return'<button type="button" data-t="tg:'+esc(t)+'" class="'+(curTab==="tg:"+t?"on":"")+'">🏷️ '+esc(t)+" ("+tgCount(curCat,t)+")</button>"}).join("")+"</div>":"";
  var box=function(e){return'<div class="nsyl nsylbx">'+(e.title?"<b>"+(e.tab?"⏱️ ":"📋 ")+esc(e.title)+"</b>":"")+cpBtn('data-cpi="'+(window.NOTES_INFO||[]).indexOf(e)+'"')+bodyHtml(e)+"</div>"},topics=ci.filter(function(e){return!e.tab}).map(box).join(""),cxb=ci.filter(function(e){return e.tab}).map(box).join("");   // topics are always visible under/over the files; the tab only decides which comes first
 LISTP=list.map(function(f){return f.p});var fh=chips+(list.length?viewBar(list.length)+'<div class="nflist'+(VIEW==="cmp"?" cmp":"")+(q?" qs":"")+'">'+list.map(rowHtml).join("")+"</div>"
  :'<p class="note" style="margin:8px">'+(q?"No notes match your search 🔍":(curTab==="arch"||curCat==="__ar")?"Nothing in the "+ARCHIVE.label+" yet.":FILES.length?"No files here yet.":"No notes found. Run update-notes.bat, then reload.")+"</p>");
 if(ED&&!q&&ED.id===curCat){$("nList").innerHTML=edHtml();return}
 $("nList").innerHTML=q?fh:orgBar()+((curCat==="__ar"||curTab==="arch")?'<div class="note" style="margin:0 0 8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>'+ARCHIVE.icon+" "+ARCHIVE.label+'</b><button type="button" class="s" data-ar="back">← Back to notes</button></div>':"")+tabs+((curCat==="__ar"||curTab==="cx")?"":linksHtml(curCat))+(curTab==="cx"?cxb:curTab==="syl"?topics+fh:(curTab==="arch"||curCat==="__ar"||curTab.indexOf("tg:")===0)?fh:fh+topics)}

function rowHtml(f){
 var parts=f.p.split("/"),name=(parts.pop(),f.nm),sub=parts.slice(1).join(" / "),o=org();
 var ex=extOf(f.p),tl=ex?" ("+ex+")":"",dUrl=f.id?"https://drive.google.com/file/d/"+encodeURIComponent(f.id)+"/view":encodeURI(f.p),dlUrl=f.id?"https://drive.google.com/uc?export=download&id="+encodeURIComponent(f.id):encodeURI(f.p),absUrl=f.id?dUrl:new URL(encodeURI(f.p),document.baseURI).href;
 return'<div class="nfw'+(o?" org":"")+(o&&f.tg.length&&curTab.indexOf("tg:")!==0&&curCat!=="__ar"?" ndone":"")+'">'+(o?'<button type="button" class="nfd" data-dg="'+esc(f.p)+'" title="Drag me onto a subject or tab" aria-label="Drag this file">⠿</button>':"")+'<button type="button" class="nft" data-more="1" title="Open / download…" aria-label="Show open and download buttons">⋯</button>'+starBtn(f.p)+(o?(SELMODE?'<button type="button" class="nfm nsel" data-sel="'+esc(f.p)+'">'+(SEL[f.p]?"✅":"☐")+"</button>":'<button type="button" class="nfm" data-mp="'+esc(f.p)+'" title="Organize this file">⋮</button>'):"")+
  '<a class="nf'+prc(f)+'"'+prs(f)+' target="_blank" rel="noopener" data-p="'+esc(f.p)+'" data-n="'+esc(name)+'" href="'+esc(fileHref(f))+'"><b>'+typeIcon(f.p)+" "+esc(name)+(f.pinned?" 📌":"")+"</b><small>"+(ex?ex+" · ":"")+fmtDate(f.t)+" · "+fmtSize(f.s)+(sub?" · "+esc(sub):"")+(q?" · "+esc(ALL.filter(function(x){return x.id===f.c})[0].label):"")+(f.ar?" · "+ARCHIVE.icon+" "+ARCHIVE.label:"")+(curTab.indexOf("tg:")!==0?(f.tg.length?" · "+(o?"✅ in tab: ":"🏷️ ")+esc(f.tg.join(", ")):(o&&!q&&curCat!=="__ar"?" · ⬜ no tab yet":"")):"")+"</small></a>"+
  '<div class="nfb">'+(viewable(f.p)?'<a class="nfa nfv" target="_blank" rel="noopener" data-p="'+esc(f.p)+'" data-n="'+esc(name)+'" href="'+esc(fileHref(f))+'">📖 View here'+tl+'</a>':"")+'<a class="nfa" target="_blank" rel="noopener" href="'+esc(dUrl)+'">'+openLbl(f.p)+tl+'</a><a class="nfa" href="'+esc(dlUrl)+'" download="'+esc(name)+'"'+(f.id?' target="_blank" rel="noopener"':"")+'>⬇ Download'+tl+'</a><button type="button" class="nfa" data-cp="'+esc(absUrl)+'">🔗 Copy link</button></div></div>'}
/* ----- UPDATES: free text cards on the front page (no subject, no file). Admin: ➕ Add note, then ✏️ / 👁 / 🗑 on each card ----- */
function ntList(){return((CFG&&CFG.nt)||[]).filter(function(x){return x&&(x.t||x.b)})}
function ntHtml(t){return esc(t).replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1" target="_blank" rel="noopener">$1</a>')}
function notesHtml(){var o=org(),L=ntList(),h=L.map(function(x,i){if(x.h&&!o)return"";
  return'<div class="nnote'+(x.h?" nhid":"")+'">'+(x.t?"<b>"+esc(x.t)+"</b>":"")+(x.b?'<div class="nnb">'+ntHtml(x.b)+"</div>":"")+(o?'<div class="nnc"><button type="button" class="nlkb" data-nt="e:'+i+'">✏️ Edit</button><button type="button" class="nlkb" data-nt="v:'+i+'">'+(x.h?"🙈 Show":"👁 Hide")+'</button><button type="button" class="nlkb" data-nt="u:'+i+'">⬆</button><button type="button" class="nlkb" data-nt="d:'+i+'">🗑</button></div>':"")+"</div>"}).join("");
 if(!h&&!o)return"";return'<div class="nlab">📝 Updates'+(o?' <button type="button" class="nlkb" data-nt="add">➕ Add note</button>':"")+"</div>"+h}
function ntEdit(x,done){modal('<b>'+(x?"✏️ Edit note":"➕ New note")+'</b><label>Title (optional)<input id="ntT" class="edin" maxlength="60" value="'+esc(x?x.t||"":"")+'"></label><label>Text (links become clickable)<textarea id="ntB" class="edin" rows="6" maxlength="1500" style="width:100%;box-sizing:border-box">'+esc(x?x.b||"":"")+'</textarea></label><div class="edfoot"><button type="button" class="p" data-m="ok">💾 Save</button><button type="button" class="s" data-m="x">Cancel</button></div>',
  function(a,ov){if(a!=="ok")return;var t=ov.querySelector("#ntT").value.replace(/[\r\n]/g," ").trim(),b=ov.querySelector("#ntB").value.trim();if(!t&&!b){alert("Please write something.");return}ov.remove();done({t:t,b:b,h:x&&x.h?1:0})})}
document.addEventListener("click",function(e){var bt=e.target.closest&&e.target.closest("[data-nt]");if(!bt)return;e.preventDefault();
 var a=bt.getAttribute("data-nt"),p=a.split(":"),i=+p[1],A=jcopy(ntList());
 if(a==="add"){ntEdit(null,function(o){cfgSave(function(n){n.nt=[o].concat(A)})});return}
 var x=A[i];if(!x)return;
 if(p[0]==="e")ntEdit(x,function(o){A[i]=o;cfgSave(function(n){n.nt=A})});
 else if(p[0]==="v"){x.h=x.h?0:1;cfgSave(function(n){n.nt=A})}
 else if(p[0]==="u"&&i>0){A.splice(i-1,0,A.splice(i,1)[0]);cfgSave(function(n){n.nt=A})}
 else if(p[0]==="d"){if(confirm("Delete this note?")){A.splice(i,1);cfgSave(function(n){n.nt=A})}}});
function pinLbl(f){return((CFG&&CFG.pn)||{})[f.p]||f.nm}   // text of a pinned button (set with ⋮ > Name on the front page)
function fbOpen(x){if(x.kind==="s"){openShortcut(x.b);return}
 var I=window.NOTES_INFO||[],e=I[x.ix];if(!e)return;var c=ALL.filter(function(z){return infoForCat(z.id).indexOf(e)>=0})[0];
 curCat=c?c.id:(curCat||CATS[0].id);curExtra=c?null:e;curTab=e.tab||"syl";curSub=-1;render();show(["sn"])}
function pinItems(){var po=(CFG&&CFG.po)||[],o=org(),out=[];   // pinned files + pinned subject/topic buttons, in your order
 FILES.forEach(function(f){if(f.pinned&&!f.ar&&!f.cl)out.push({k:f.p,f:f})});   // a file copied into other subjects (📑 Copy mode) is pinned ONCE, not once per copy
 fbAll().forEach(function(x){if(x.pn&&(o||!x.h))out.push({k:x.k,x:x})});
 out.forEach(function(e,i){var p=po.indexOf(e.k);e.o=p<0?1000+i:p});out.sort(function(a,b){return a.o-b.o});return out}
function renderPins(){glApply();glSoon();   // pinned files / subjects / topics: smaller buttons above the big "Notes by utsob" button
 var box=$("nPins");if(!box)return;var o=org(),PZ=(CFG&&CFG.pz)||{},PH=(CFG&&CFG.ph)||{},PV=(CFG&&CFG.pv)||{};box.classList.toggle("npc",!!(CFG&&CFG.pc));
 var h=pinGroups(pinItems().map(function(e){var hd=PH[e.k],fs=PZ[e.k]||(CFG&&CFG.pg)||0,bs=fs?' style="font-size:'+fs+'px"':"";
  
  if(e.x)return{hd:hd||"",html:'<div class="npw"'+(PV[e.k]?' style="--pv:'+PV[e.k]+'px"':"")+'><div class="npin'+(e.x.h?" nhid":"")+((CFG&&CFG.pgl&&CFG.pgl[e.k])?" gl":"")+'" role="button" tabindex="0" data-fk="'+esc(e.k)+'"><span class="ni">'+esc(e.x.i||"📌")+'</span><span class="nt2"><b'+bs+'>'+esc(e.x.n)+'</b></span><span class="na">›</span></div></div>'};
  var f=e.f,nm=f.nm;
  return{hd:hd||"",html:'<div class="npw'+(o?" org":"")+'"'+(PV[e.k]?' style="--pv:'+PV[e.k]+'px"':"")+'><a class="npin'+prc(f)+'"'+prs(f)+' target="_blank" rel="noopener" data-p="'+esc(f.p)+'" data-n="'+esc(nm)+'" title="'+esc(pinLbl(f))+'" href="'+esc(fileHref(f))+'"><span class="ni">📌</span><span class="nt2"><b'+bs+'>'+esc(pinLbl(f))+"</b><small>"+(extOf(f.p)?extOf(f.p)+" · ":"")+(viewable(f.p)?"tap to read here":isVid(f.p)?"tap to play":"tap to open")+'</small></span><span class="na">›</span></a>'+(o?'<button type="button" class="nmore" data-mp="'+esc(f.p)+'" title="Organize this file">⋮</button>':"")+"</div>"}}));
 box.innerHTML=notesHtml()+h+myRow()+(o?'<button type="button" data-pe="1" style="flex:0 0 auto;padding:6px 12px;border:2px solid var(--accent2,#8a4dff);border-radius:999px;background:var(--panel);color:inherit;font:600 13px system-ui;cursor:pointer">⚙️ Pins: size, order, headers…</button>':"");
 box.onclick=function(ev){if(ev.target.closest("[data-pe]")){pinDlg();return}var un=ev.target.closest("[data-unstar]");if(un){starToggle(un.getAttribute("data-unstar"));return}var fd=ev.target.closest("[data-fold]");if(fd){pinFoldToggle(fd.getAttribute("data-fold"));renderPins();return}var d=ev.target.closest("[data-fk]");if(!d)return;var k=d.getAttribute("data-fk"),x=fbAll().filter(function(z){return z.k===k})[0];if(x)fbOpen(x)}}
function pinDlg(){var PZ=(CFG&&CFG.pz)||{},PH=(CFG&&CFG.ph)||{},PV=(CFG&&CFG.pv)||{},U=[],N=[];
 var E=pinItems().map(function(e){var o={k:e.k,f:e.f?1:0,n:e.f?pinLbl(e.f):e.x.n,fs:PZ[e.k]||0,hz:PV[e.k]||0,hd:PH[e.k]||"",gl:(CFG&&CFG.pgl&&CFG.pgl[e.k])?1:0};if(e.x){o.x=jcopy(e.x);o.h=e.x.h?1:0}return o});
 var ov=modal('<b>📌 Pinned buttons</b><div class="tiny">⠿ drag to reorder · ✏️ rename / change what it opens · 👁 hide from students · 🏷️ header above it · 📍 unpin · slider = text size (far left = normal)</div><label style="display:block;margin:6px 0"><input type="checkbox" id="pdC"'+(CFG&&CFG.pc?" checked":"")+'> Compact: hide the small second line, thinner buttons</label><label style="display:block;margin:6px 0">All pins text size <input type="range" id="pdG" min="0" max="22" value="'+((CFG&&CFG.pg)||0)+'" style="width:100%"></label><label style="display:block;margin:6px 0">✨ Glow style <select id="pdS"><option value=""'+((CFG&&CFG.gs)==="s"?"":" selected")+'>Running light around the border</option><option value="s"'+((CFG&&CFG.gs)==="s"?" selected":"")+'>Still glow (lightest)</option></select></label><label style="display:block;margin:6px 0">✨ Glow border size <input type="range" id="pdB" min="2" max="8" value="'+((CFG&&+CFG.gb)||4)+'" style="width:100%"></label><div id="pdL"></div><div class="edfoot"><button type="button" class="s" data-m="add">➕ Pin subject / topic</button><button type="button" class="p" data-m="ok">💾 Save</button><button type="button" class="s" data-m="x">Cancel</button></div>',function(a,ov){
  var p=a.split(":"),i=+p[1],e=E[i];
  if(a==="add"){var C=fbAll().filter(function(x){return !E.some(function(z){return z.k===x.k})});
   modal('<b>➕ Pin which one?</b><div id="pcL"></div><div class="edfoot"><button type="button" class="s" data-m="x">Cancel</button></div>',function(a2,o2){
    if(a2==="new"){o2.remove();scEdit(null,function(o){var c=ALL.filter(function(z){return z.id===o.c})[0];N.push(o);E.push({k:"s:"+o.id,f:0,n:o.n||(c?c.label:""),fs:0,hd:"",x:{kind:"s",b:o},h:0,isNew:1});draw()});return}
    if(a2.indexOf("c:")!==0)return;var x=C[+a2.slice(2)];if(!x)return;E.push({k:x.k,f:0,n:x.n,fs:0,hd:"",x:jcopy(x),h:x.h?1:0});o2.remove();draw()}).querySelector("#pcL").innerHTML='<button type="button" class="edb" style="display:block;width:100%;text-align:left;margin:3px 0" data-m="new">✨ New button: choose a subject and tab…</button>'+C.map(function(x,j){return'<button type="button" class="edb" style="display:block;width:100%;text-align:left;margin:3px 0" data-m="c:'+j+'">'+esc((x.i?x.i+" ":"")+x.n)+(x.kind==="s"?" (shortcut)":"")+"</button>"}).join("");return}
  if(!e&&a!=="ok")return;
  if(p[0]==="gl"){if(e.f){var gf=fileOf(e.k);metaSet("__gl:"+e.k,{tg:gf&&gf.gl?"":"1"})}else e.gl=e.gl?0:1;draw();return}   if(p[0]==="sz"){e.open=e.open?0:1;draw();return}   if(p[0]==="u"){if(e.f)metaSet(e.k,{pin:(fileOf(e.k)&&fileOf(e.k).pn)?0:""});else if(e.isNew)N=N.filter(function(o){return"s:"+o.id!==e.k});else U.push(e.k);E.splice(i,1);draw();return}
  if(p[0]==="v"){e.h=e.h?0:1;draw();return}
  if(p[0]==="hd"){var hv=prompt("Header shown above this pin (empty = none)",e.hd||"");if(hv===null)return;e.hd=hv.replace(/[|\r\n]/g," ").trim().slice(0,60);draw();return}
  if(p[0]==="e"){if(e.x.kind==="s")scEdit(e.x.b,function(o){var c=ALL.filter(function(z){return z.id===o.c})[0];e.x.b=o;e.n=o.n||(c?c.label:"");draw()});
   else{var v=prompt("Button text",e.n);if(v===null)return;v=cleanTag(v)||e.x.n0;e.nn=v;e.n=v;draw()}return}
  if(a==="ok"){ov.remove();cfgSave(function(n){var po=[],pz={},pv={},ph=n.ph=n.ph||{},keep={},fbs=n.fbs=n.fbs||{},fb=n.fb=n.fb||[],j=0;
    E.forEach(function(e){po.push(e.k);keep[e.k]=e;if(e.fs)pz[e.k]=e.fs;if(e.hz)pv[e.k]=e.hz;if(e.hd)ph[e.k]=e.hd;else delete ph[e.k]});
    n.po=po;n.pz=pz;n.pv=pv;n.pc=ov.querySelector("#pdC").checked?1:0;var gz=+ov.querySelector("#pdG").value;n.pg=gz<9?0:gz;n.gs=ov.querySelector("#pdS").value;n.gb=+ov.querySelector("#pdB").value||4;var gm=n.pgl={};E.forEach(function(e){if(!e.f&&e.gl)gm[e.k]=1});
    N.forEach(function(o){fb.push(o)});
    fb.forEach(function(x){if(!x||!x.c)return;var k="s:"+(x.id||j);j++;var e=keep[k];
     if(e){x.pn=1;x.h=e.h?1:0;var s=e.x&&e.x.b;if(s){x.n=s.n;x.i=s.i;x.t=s.t;x.c=s.c;x.fs=s.fs}}else if(U.indexOf(k)>=0)delete x.pn});
    E.forEach(function(e){if(e.k.indexOf("t:")!==0)return;var s=fbs[e.k]=fbs[e.k]||{};s.pn=1;if(e.nn!==undefined){if(e.nn&&e.x&&e.nn!==e.x.n0)s.n=e.nn;else delete s.n}if(e.h)s.h=1;else delete s.h});
    U.forEach(function(k){if(k.indexOf("t:")===0&&fbs[k]){delete fbs[k].pn;if(!Object.keys(fbs[k]).length)delete fbs[k]}})})}});
 function draw(){ov.querySelector("#pdL").innerHTML=E.map(function(e,i){return'<div class="edor" data-k="'+i+'" style="flex-wrap:wrap"><b class="edh" title="Drag">⠿</b><span style="flex:1;min-width:120px;'+(e.h?"opacity:.5":"")+'">'+esc(e.n)+(e.hd?' <small>🏷️ '+esc(e.hd)+"</small>":"")+"</span>"+(e.x?'<button type="button" class="edb" data-m="e:'+i+'" title="Rename / change">✏️</button><button type="button" class="edb" data-m="v:'+i+'" title="Hide from students">'+(e.h?"🙈":"👁")+"</button>":"")+'<button type="button" class="edb" data-m="hd:'+i+'" title="Header above it">🏷️</button><button type="button" class="edb" data-m="u:'+i+'" title="Unpin">📍</button>'+'<button type="button" class="edb" data-m="gl:'+i+'" title="Glow effect on this pin">'+((e.f?(fileOf(e.k)||{}).gl:e.gl)?"✨ Glow on":"✨ Glow off")+'</button><button type="button" class="edb" data-m="sz:'+i+'" title="Text size and height">'+(e.open?"⚙ ▴":"⚙ ▾")+'</button>'+(e.open?'<div style="flex:1 0 100%;display:flex;gap:12px;font-size:12px"><label style="flex:1">Text size <input type="range" min="0" max="22" value="'+e.fs+'" data-sz="'+i+'" style="width:100%"></label><label style="flex:1">Height <input type="range" min="0" max="30" value="'+e.hz+'" data-hz="'+i+'" style="width:100%"></label></div>':"")+'</div>\''}).join("")}
 ov.addEventListener("input",function(ev){var hh=ev.target.getAttribute&&ev.target.getAttribute("data-hz");if(hh!==null&&hh!==undefined){E[+hh].hz=+ev.target.value;return}var s=ev.target.getAttribute&&ev.target.getAttribute("data-sz");if(s===null||s===undefined)return;var v=+ev.target.value;E[+s].fs=v<9?0:v});
 draw();dragList(ov.querySelector("#pdL"),function(k){E=k.map(function(z){return E[+z]});draw()})}
function togglePt(k){cfgSave(function(n){var fbs=n.fbs=n.fbs||{},fb=n.fb=n.fb||[],j=0;   // 📌 on a Topics-row button: pin / unpin it
 if(k.indexOf("t:")===0){var s=fbs[k]=fbs[k]||{};if(s.pn)delete s.pn;else s.pn=1;if(!Object.keys(s).length)delete fbs[k]}
 else fb.forEach(function(x){if(!x||!x.c)return;if("s:"+(x.id||j)===k){if(x.pn)delete x.pn;else x.pn=1}j++})})}
function renderOrg(){var b=$("nOrg");if(!b)return;var has=false;try{has=!!sessionStorage.getItem("pin")&&sessionStorage.getItem("role")!=="viewer"}catch(e){}
 if(!has){b.innerHTML="";return}var on=org();
 b.innerHTML='<div class="norg"><span>🛠 <b>Organize</b> '+(on?"is on: drag ⠿ a file onto a subject or a tab (or tap ⋮ for more)":"is hidden")+'</span><button type="button" id="nOrgT">'+(on?"Hide":"Show")+"</button></div>"}
function refreshAll(){resortFiles();renderPins();renderOrg();buildSyl();var sn=$("sn");if(sn&&!sn.classList.contains("hidden"))render()}
function rebuildStrip(){var b=$("nStripBox");if(!b)return;b.innerHTML=stripBox();autoScroll(document.querySelector(".nstrip"))}
// ----- ORGANIZE MENU (only after the admin PIN was typed in this browser tab) -----
var menuEl=null;
function closeMenu(){if(menuEl){menuEl.remove();menuEl=null}}
function fileOf(p){return FILES.filter(function(f){return f.p===p})[0]}
function labelOf(id){var c=ALL.filter(function(x){return x.id===id})[0];return c?c.label:""}
function metaSet(p,patch){   // shows the change at once, then saves it in the sheet; if saving fails the change is undone
 var old=META[p]?JSON.parse(JSON.stringify(META[p])):null,cur=META[p]||(META[p]={});
 Object.keys(patch).forEach(function(k){cur[k]=patch[k]});
 if(Object.keys(cur).every(function(k){return cur[k]===""||cur[k]==null}))delete META[p];
 if(p.indexOf("__")===0){buildAll();FILES.forEach(eff)}else{var f=fileOf(p);if(f)eff(f)}rebuildStrip();refreshAll();
 var pin="";try{pin=sessionStorage.getItem("pin")||""}catch(e){}
 return fetch(SCRIPT_URL,{method:"POST",body:JSON.stringify({action:"meta",pin:pin,path:p,set:patch})}).then(function(r){return r.json()}).then(function(r){
  if(r&&r.ok){try{localStorage.setItem("notesMeta",JSON.stringify(META))}catch(e){}return}
  throw new Error(r&&r.error==="pin"?"the admin PIN is wrong":r&&r.error==="action"?"the Apps Script does not have the organize part yet (Code-meta.gs)":(r&&r.error)||"no answer")
 }).catch(function(e){
  if(old)META[p]=old;else delete META[p];if(p.indexOf("__")===0){buildAll();FILES.forEach(eff)}else{var ff=fileOf(p);if(ff)eff(ff)}
  if(/PIN/.test(e.message)){try{sessionStorage.removeItem("pin")}catch(x){}}
  rebuildStrip();refreshAll();alert("Could not save: "+(e&&e.message||e))})}
function moreMenu(btn){closeMenu();var m=document.createElement("div");m.className="nmenu";menuEl=m;
 var n=arCount(),cs=(curCat&&curCat!=="__ar")?ALL.filter(function(x){return x.id===curCat})[0]:null,nc=cs?arCount(cs.id):0;
 m.innerHTML='<span class="mh">More</span>'+(nc?'<button type="button" data-a="arcS">'+ARCHIVE.icon+" Archived in “"+esc(cs.label)+"”<small>"+nc+"</small></button>":"")+'<button type="button" data-a="arcA">'+ARCHIVE.icon+" All archived files<small>"+n+"</small></button>";
 m.onclick=function(e){var b=e.target.closest("button");if(!b)return;var a=b.getAttribute("data-a");closeMenu();
  if(a==="arcA"){curCat="__ar";curTab="files"}else if(a==="arcS"){curTab="arch"}else return;
  curSub=-1;q="";var si=$("nSearch");if(si)si.value="";render()};
 document.body.appendChild(m);var r=btn.getBoundingClientRect(),w=m.offsetWidth,h=m.offsetHeight,x=Math.max(8,Math.min(innerWidth-w-8,r.right-w)),y=r.bottom+4;if(y+h>innerHeight-8)y=Math.max(8,r.top-h-4);m.style.left=x+"px";m.style.top=y+"px"}
function openMenu(btn){
 var p=btn.getAttribute("data-mp"),f=fileOf(p);if(!f)return;closeMenu();
 var m=document.createElement("div");m.className="nmenu";menuEl=m;
 function main(){m.innerHTML='<span class="mh">'+esc(f.nm)+'</span><span class="mh" style="font-weight:400;text-transform:none">'+((META[f.p]&&META[f.p].sj)?"Placed here by you":"Placed here automatically (from its file name)")+'</span>'+
  '<button type="button" data-a="pin">📌 '+(f.pinned?"Unpin from the front page":"Pin on the front page")+'</button>'+
  (f.pinned?'<button type="button" data-a="pgl">✨ Glow effect<small>'+(f.gl?"on · tap to turn off":"off · tap to turn on")+'</small></button><button type="button" data-a="plbl">✏️ Name on the front page…<small>'+esc(pinLbl(f)===f.nm?"file name":pinLbl(f))+'</small></button><button type="button" data-a="phdr">🏷️ Header above it…<small>'+esc(((CFG&&CFG.ph)||{})[f.p]||"📌 Pinned")+'</small></button><button type="button" data-a="psz">🔠 Text size…<small>'+(((CFG&&CFG.pz)||{})[f.p]||(CFG&&CFG.pg)||"normal")+'</small></button><button type="button" data-a="phz">↕️ Height…<small>'+(((CFG&&CFG.pv)||{})[f.p]?((CFG.pv)[f.p]+"px"):"normal")+'</small></button><button type="button" data-a="pcmp">📏 Compact pins: '+(CFG&&CFG.pc?"ON → turn off":"off → turn on")+"</button>":"")+(f.c!==OTHERS.id?'<button type="button" data-a="pri">⭐ Set priority…<small>opens the priority groups</small></button><button type="button" data-a="rmsj">🚫 Remove from “'+esc(labelOf(f.c))+'”<small>goes to Others</small></button>':'')+'<button type="button" data-a="move">📂 Move to a subject…<small>'+esc(labelOf(f.c))+'</small></button>'+
  '<button type="button" data-a="tabs">🏷️ Tabs…<small>'+esc(f.tg.join(", "))+'</small></button>'+
  '<button type="button" data-a="arc">'+ARCHIVE.icon+" "+(f.ar?"Take out of the "+ARCHIVE.label:"Move to the "+ARCHIVE.label)+"</button>"}
 var tl=[];function tabsMenu(){tl=allTags();m.innerHTML='<span class="mh">Show “'+esc(f.nm)+'” in tab…</span>'+tl.map(function(t,i){var on=f.tg.indexOf(t)>=0;return'<button type="button" data-tg="'+i+'" class="'+(on?"cur":"")+'">🏷️ '+esc(t)+(on?"<small>✓ on</small>":"")+"</button>"}).join("")+'<button type="button" data-a="newtab">➕ New tab…<small>your own name</small></button><button type="button" data-a="back">← Back</button>'}
 function subjects(){m.innerHTML='<span class="mh">Move “'+esc(f.nm)+'” to…</span>'+ALL.map(function(c){return'<button type="button" data-sj="'+c.id+'" class="'+(c.id===f.c?"cur":"")+'">'+c.icon+" "+esc(c.label)+(c.id===f.c?"<small>✓ now</small>":"")+"</button>"}).join("")+'<button type="button" data-sj="">✨ Automatic<small>from the file name</small></button><button type="button" data-a="back">← Back</button>'}
 m.onclick=function(e){var b=e.target.closest("button");if(!b)return;var a=b.getAttribute("data-a"),sj=b.getAttribute("data-sj"),tgi=b.getAttribute("data-tg");
  if(a==="pin"){closeMenu();metaSet(p,{pin:f.pinned?(f.pn?0:""):1})}   else if(a==="pgl"){closeMenu();metaSet("__gl:"+p,{tg:f.gl?"":"1"})}
  else if(a==="pri"){closeMenu();prioDlg()}
  else if(a==="rmsj"){closeMenu();metaSet(p,{sj:OTHERS.id})}
  else if(a==="move"){subjects();place()}
  else if(a==="tabs"){tabsMenu();place()}
  else if(a==="newtab"){var nn=cleanTag(prompt("Name of the new tab (for example: Question)")||"");closeMenu();if(nn&&f.tg.indexOf(nn)<0)metaSet(p,{tg:f.tg.concat(nn).join("|")})}
  else if(tgi!==null){closeMenu();var t=tl[+tgi],has=f.tg.indexOf(t)>=0;if(t)metaSet(p,{tg:(has?f.tg.filter(function(x){return x!==t}):f.tg.concat(t)).join("|")})}
  else if(a==="plbl"){closeMenu();var v=prompt("Text shown on the pinned button (empty = the file name)",pinLbl(f));if(v===null)return;v=v.replace(/[|\r\n]/g," ").trim().slice(0,60);cfgSave(function(n){n.pn=n.pn||{};if(v&&v!==f.nm)n.pn[p]=v;else delete n.pn[p]})}
  else if(a==="psz"){closeMenu();var zv=prompt("Text size for this pin in px (9 to 22). Empty = normal.",((CFG&&CFG.pz)||{})[p]||"");if(zv===null)return;zv=Math.round(+zv);cfgSave(function(n){n.pz=n.pz||{};if(zv>=9&&zv<=22)n.pz[p]=zv;else delete n.pz[p]})}
  else if(a==="phz"){closeMenu();var hz=prompt("Button height: space above and below the text in px (1 to 30; small = thin). Empty = normal.",((CFG&&CFG.pv)||{})[p]||"");if(hz===null)return;hz=Math.round(+hz);cfgSave(function(n){n.pv=n.pv||{};if(hz>=1&&hz<=30)n.pv[p]=hz;else delete n.pv[p]})}
  else if(a==="pcmp"){closeMenu();cfgSave(function(n){n.pc=n.pc?0:1})}
  else if(a==="phdr"){closeMenu();var hv=prompt("Header shown above this pinned button (empty = “📌 Pinned”)",((CFG&&CFG.ph)||{})[p]||"");if(hv===null)return;hv=hv.replace(/[|\r\n]/g," ").trim().slice(0,60);cfgSave(function(n){n.ph=n.ph||{};if(hv)n.ph[p]=hv;else delete n.ph[p]})}
  else if(a==="back"){main();place()}
  else if(a==="arc"){closeMenu();metaSet(p,{ar:f.ar?"":1})}
  else if(sj!==null){closeMenu();metaSet(p,{sj:sj})}};
 function place(){var r=btn.getBoundingClientRect(),w=m.offsetWidth,h=m.offsetHeight,x=Math.max(8,Math.min(innerWidth-w-8,r.right-w)),y=r.bottom+4;if(y+h>innerHeight-8)y=Math.max(8,r.top-h-4);m.style.left=x+"px";m.style.top=y+"px"}
 main();document.body.appendChild(m);place()}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-mp]");if(b){e.preventDefault();e.stopPropagation();openMenu(b);return}
 if(e.target.id==="nOrgT"){try{sessionStorage.setItem("orgHide",org()?"1":"0")}catch(x){}refreshAll()}},true);
document.addEventListener("pointerdown",function(e){if(menuEl&&!(e.target.closest&&(e.target.closest(".nmenu")||e.target.closest("[data-mp]"))))closeMenu()});
document.addEventListener("keydown",function(e){if(e.key==="Escape")closeMenu()});
window.addEventListener("hashchange",function(){setTimeout(refreshAll,0)});window.addEventListener("pageshow",function(){refreshAll()});
// ----- the pin / subject / archive choices of everybody, from the Google Sheet (the saved copy is used first) -----
function fetchMeta(){
 if(typeof SCRIPT_URL==="undefined"||!SCRIPT_URL)return;var c=window.AbortController?new AbortController():null,t=setTimeout(function(){if(c)c.abort()},9000);
 fetch(SCRIPT_URL+"?meta=1",c?{signal:c.signal}:{}).then(function(r){return r.json()}).then(function(d){
  clearTimeout(t);if(!d||!d.ok||!d.items)return;var same=JSON.stringify(d.items)===JSON.stringify(META);META=d.items;
  try{localStorage.setItem("notesMeta",JSON.stringify(META))}catch(e){}
  if(same)return;buildAll();FILES.forEach(eff);rebuildStrip();refreshAll()}).catch(function(){})}
renderPins();renderOrg();fetchMeta();fetchTopics();
/* Drive list arriving AFTER the page was built (slow phone / retry): add the files live, no refresh needed. drive-notes.js calls this. */
window.__driveLate=function(d){if(window.__lib&&window.__lib.on)return;if(!Array.isArray(d))return;var have={};d.forEach(function(f){have[f.p]=1});
 var keep=FILES.filter(function(f){return!f.dv&&!have[f.p]});
 d.forEach(function(f){var pn=parseName(f.p);f.nm=pn.nm;f.pr=pn.pr;f.sj=pn.sj;f.pn=pn.pn;f.c=catFor(f);f.dv=1;keep.push(f)});
 Array.prototype.splice.apply(FILES,[0,FILES.length].concat(keep));sortFiles();FILES.forEach(eff);rebuildStrip();refreshAll()};
if(window.__driveCheck)window.__driveCheck();
$("nSearch").oninput=function(){q=this.value.trim().toLowerCase();render()};
$("nOpen").onclick=function(){if(!curCat){var c=ALL.filter(function(c){return count(c.id)})[0];curCat=c?c.id:CATS[0].id}render();show(["sn"])};
$("nBack").onclick=function(){show(["s1"])};
if(warn){$("nwC").onclick=function(){location.href=A.chromeUrl()};$("nwO").onclick=function(){location.href=A.browserUrl()};$("nwL").onclick=function(){A.copyLink(this)}}
// the full-screen "Open this page in your browser" page also gets the Notes button, so notes can be read without leaving
var gate=document.getElementById("iabGate"),gs=gate&&gate.querySelector("#gateSkip");
if(gs&&gs.parentNode.parentNode){var gb=document.createElement("button");gb.type="button";gb.className="nbtn sm";
 gb.innerHTML='<span class="ni">📚</span><span class="nt2">Notes by utsob 🐱<small>Read your notes here, no browser needed</small></span><span class="na">›</span>';
 gs.parentNode.parentNode.insertBefore(gb,gs.parentNode);
 gb.onclick=function(){try{sessionStorage.setItem("iabSkip","1")}catch(x){}gate.remove();$("nOpen").click()}}
$("nCats").onclick=function(e){var b=e.target.closest("button");if(!b)return;var nc=b.getAttribute("data-c");if(nc==="__more"){moreMenu(b);return}if(nc!==curCat){curExtra=null;if(!infoForCat(nc).length)curTab="files";if(nc==="__ar"||curTab==="arch")curTab="files"}curCat=nc;curSub=-1;q="";var si=$("nSearch");if(si)si.value="";render()};   // the tab stays (Topics stays Topics) when the subject you open has topics too; a subject without topics opens on Notes
$("nList").onclick=function(e){var b=e.target.closest("button");if(!b)return;if(b.getAttribute("data-ar")==="back"){if(curCat==="__ar"){var fb=ALL.filter(function(x){return x.id===LASTCAT})[0]||ALL.filter(function(x){return count(x.id)})[0];curCat=fb?fb.id:""}curTab="files";render();return}var rn=b.getAttribute("data-ren");if(rn){orgAct(rn);return}var t=b.getAttribute("data-t");if(t){curTab=t;render();return}var sv=b.getAttribute("data-s");if(sv===null)return;curSub=+sv;render()};
// ----- auto-scrolling "Latest notes" strip: loops, stops when touched, restarts after AUTO_RESUME_MS -----
function autoScroll(el){
 if(!el||STRIP==="grid"||!AUTO_SPEED||(!AUTO_IGNORE_REDUCED_MOTION&&window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches))return;
 new IntersectionObserver(function(es,io){if(!es[0].isIntersecting)return;io.disconnect();go()}).observe(el);
 function go(){
  if(el.scrollWidth<=el.clientWidth+4)return;
  var n=el.children.length;Array.prototype.slice.call(el.children).forEach(function(k){var c=k.cloneNode(true);c.setAttribute("aria-hidden","true");c.tabIndex=-1;el.appendChild(c)});
  var period=el.children[n].offsetLeft-el.children[0].offsetLeft,pos=0,paused=false,t=0,last=0;
  function pause(){paused=true;clearTimeout(t)}
  function later(){clearTimeout(t);if(AUTO_RESUME_MS>0)t=setTimeout(function(){pos=el.scrollLeft;paused=false},AUTO_RESUME_MS)}
  ["pointerdown","touchstart","wheel","mouseenter"].forEach(function(ev){el.addEventListener(ev,pause,{passive:true})});
  ["pointerup","pointercancel","touchend","mouseleave"].forEach(function(ev){el.addEventListener(ev,later,{passive:true})});
  el.addEventListener("scroll",function(){if(paused)later()},{passive:true});
  (function tick(ts){if(!el.isConnected)return;if(!paused){pos+=AUTO_SPEED*(last?Math.min(ts-last,50):16)/16;if(pos>=period)pos-=period;el.scrollLeft=pos}last=ts;requestAnimationFrame(tick)})(0)}}
autoScroll(document.querySelector(".nstrip"));

// ----- PDFs open inside the app (phones/GitHub download PDFs instead of showing them). Other file types open normally. -----
var st2=document.createElement("style");
st2.textContent=".nv{position:fixed;inset:0;z-index:9999;background:#1b1b1b;display:flex;flex-direction:column}.nv.hidden{display:none}.nvh{display:flex;gap:6px;align-items:center;padding:8px;background:#000;color:#fff}.nvh span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:14px}.nvh button,.nvh a{padding:8px 12px;border:1px solid #666;border-radius:10px;background:#222;color:#fff;text-decoration:none;font:inherit;font-size:15px;cursor:pointer}.nvb{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;touch-action:pan-x pan-y;overscroll-behavior:contain}@media (pointer:coarse){#nvM,#nvP{display:none}}.nvi{width:calc(100% * var(--z,1));margin:0 auto}.nvp{position:relative;background:#fff;margin:0 0 6px;width:100%;contain:layout paint}.nvp canvas{display:block;width:100%;height:auto}#nvD{background:var(--accent2,#8a4dff)!important;border-color:var(--accent2,#8a4dff)!important;font-weight:700}.nvh span{margin-right:2px}.nvopen{cursor:pointer}.nvp:not(.rdy){background:#ececf1}.nvp:not(.rdy)::before{content:'🧸 Page ' attr(data-n) ' · loading…';position:absolute;left:0;right:0;top:30%;text-align:center;color:#7a7a8c;font:600 15px/1.3 system-ui,sans-serif}.nvh button .nl,.nvh a .nl{font-size:15px}.nvmenu{position:fixed;z-index:10002;min-width:210px;background:#2b2540;border:1px solid #666;border-radius:12px;padding:6px;box-shadow:0 8px 24px rgba(0,0,0,.5)}.nvmenu a{display:block;padding:12px;border-radius:8px;color:#fff;text-decoration:none;font-size:15px}.nvmenu a:active{background:#443a66}.nvmenu a.dis{opacity:.55}@media (max-width:300px){.nvgo .nl{display:none}}.ldsc{position:relative;width:280px;height:92px;margin:0 auto 6px}.ldsc:after{content:'';position:absolute;left:0;right:0;bottom:2px;height:3px;border-radius:2px;background:rgba(255,255,255,.22)}.ldwk{position:absolute;left:0;bottom:5px;animation:ldwk 4s ease-in-out infinite}.ldbb{position:relative;font-size:42px;line-height:1;animation:ldbob .42s ease-in-out infinite alternate}.ldbr{display:inline-block;animation:ldfl 4s steps(1,end) infinite}.ldnt{position:absolute;left:26px;top:-6px;font-size:22px;animation:ldnt 4s ease-in-out infinite}.ldpile{position:absolute;right:6px;bottom:5px;width:44px;height:30px}.ldpile i{position:absolute;left:0;width:44px;height:7px;border-radius:2px;background:#fff;box-shadow:inset 0 -2px 0 rgba(0,0,0,.18);opacity:0}.ldpile i:nth-child(1){bottom:0;animation:ldp1 12s linear infinite}.ldpile i:nth-child(2){bottom:8px;animation:ldp2 12s linear infinite}.ldpile i:nth-child(3){bottom:16px;animation:ldp3 12s linear infinite}@keyframes ldwk{0%{transform:translateX(0)}55%,64%{transform:translateX(170px)}100%{transform:translateX(0)}}@keyframes ldbob{from{transform:translateY(0) rotate(-4deg)}to{transform:translateY(-5px) rotate(4deg)}}@keyframes ldfl{0%,64.9%{transform:scaleX(1)}65%,100%{transform:scaleX(-1)}}@keyframes ldnt{0%{opacity:0;transform:translate(0,0) rotate(0) scale(.3)}6%,55%{opacity:1;transform:translate(0,0) rotate(0) scale(1)}62%{opacity:1;transform:translate(44px,30px) rotate(14deg) scale(.6)}64%,100%{opacity:0;transform:translate(44px,30px) rotate(14deg) scale(.6)}}@keyframes ldp1{0%,20.8%{opacity:0;transform:translateY(-8px)}22%,96%{opacity:1;transform:translateY(0)}99%,100%{opacity:0;transform:translateY(0)}}@keyframes ldp2{0%,54%{opacity:0;transform:translateY(-8px) rotate(-2deg)}55.5%,96%{opacity:1;transform:translateY(0) rotate(-2deg)}99%,100%{opacity:0;transform:translateY(0) rotate(-2deg)}}@keyframes ldp3{0%,87.5%{opacity:0;transform:translateY(-8px) rotate(2deg)}89%,96%{opacity:1;transform:translateY(0) rotate(2deg)}99%,100%{opacity:0;transform:translateY(0) rotate(2deg)}}@media (prefers-reduced-motion:reduce){.ldsc *{animation:none!important}.ldpile i{opacity:1!important}.ldnt{opacity:0}}.nvgo{display:inline-block;margin-top:16px;padding:12px 18px;border-radius:14px;background:var(--accent2,#8a4dff);color:#fff;text-decoration:none;font-size:16px;font-weight:600}.nvl{position:absolute;display:block;cursor:pointer;border-radius:3px}.nvl:hover{background:color-mix(in srgb,var(--accent2,#8a4dff) 18%,transparent)}.nvinfo{background:#2b2540;color:#fff;padding:8px 12px;border-bottom:1px solid #444;font-size:14px;line-height:1.45;cursor:pointer}.nvinfo.hidden{display:none}.nvit{display:flex;align-items:center;gap:8px}.nvit b{flex:1}.nva{font-size:18px;transition:transform .2s}.nvinfo.open .nva{transform:rotate(180deg)}.nvib{max-height:3em;overflow:hidden;-webkit-mask-image:linear-gradient(#000 45%,transparent);mask-image:linear-gradient(#000 45%,transparent)}.nvinfo.open .nvib{max-height:42vh;overflow:auto;-webkit-mask-image:none;mask-image:none}.nvib ul{margin:4px 0 0;padding-left:18px}.nvst{font-weight:700;margin-top:6px}.nvm{color:#fff;padding:20px}.nvm a{color:#9cf}";
document.head.appendChild(st2);
var vOv,vTok=0,vZ=1,vRO;
function loadInfo(n){var s=document.createElement("script");s.src="notes-info.js?v="+(window.__V||Date.now())+(n?"&r="+n:"");s.onload=function(){if(!INFO0&&window.NOTES_INFO&&window.NOTES_INFO.length)INFO0=JSON.parse(JSON.stringify(window.NOTES_INFO));applyTopics();buildSyl();if(!(window.NOTES_INFO||[]).length&&n<3)setTimeout(function(){loadInfo(n+1)},1500)};s.onerror=function(){if(n<3)setTimeout(function(){loadInfo(n+1)},1500)};document.head.appendChild(s)}loadInfo(0);   // text blocks for the viewer (optional file)
/* ===== TOPICS TYPED ON THE WEBSITE =====
   Plain text, one topic per line, 2 spaces = one level deeper ("- " at the start of a line is allowed and ignored). A line that has lines under it becomes a heading.
   A subject that has typed topics shows them INSTEAD of the topics from notes-info.js (its quiz questions and the Complexity tab stay). "Back to original" removes the typed topics. */
function parseTopics(txt){var root={c:[]},st=[{d:-1,n:root}];
 String(txt||"").split(/\r?\n/).forEach(function(line){if(!line.trim())return;var m=/^[ \t]*/.exec(line)[0].replace(/\t/g,"  ").length,t=line.trim().replace(/^[-\u2022*]\s+/,"").trim();if(!t)return;
  var d=Math.floor(m/2);while(st.length>1&&st[st.length-1].d>=d)st.pop();var n={t:t,c:[]};st[st.length-1].n.c.push(n);st.push({d:d,n:n})});
 function conv(l){return l.map(function(n){return n.c.length?{t:n.t,sub:conv(n.c)}:n.t})}return conv(root.c)}
function applyTopics(){if(!INFO0)return;var I=JSON.parse(JSON.stringify(INFO0));
 Object.keys(TOPICS).forEach(function(id){var txt=TOPICS[id],c=ALL.filter(function(x){return x.id===id})[0];if(!txt||!String(txt).trim()||!c)return;
  var ob=I.filter(function(e){return!e.tab&&(e.cat===id||(c.keys&&e.keys&&e.keys.some(function(k){return c.keys.some(function(ck){return ck.toLowerCase()===k.toLowerCase()})})))}),first=ob[0],quiz=[];
  ob.forEach(function(e){if(e.quiz)quiz=quiz.concat(e.quiz)});
  var at=first?I.slice(0,I.indexOf(first)).filter(function(e){return ob.indexOf(e)<0}).length:I.length;
  I=I.filter(function(e){return ob.indexOf(e)<0});
  I.splice(at,0,{cat:id,keys:(first&&first.keys)||(c.keys&&c.keys.length?c.keys:undefined),title:((CFG&&CFG.tt)||{})[id]||"",items:parseTopics(txt),quiz:quiz.length?quiz:undefined})});
 applyTables(I);window.NOTES_INFO=I}
function fetchTopics(){if(typeof SCRIPT_URL==="undefined"||!SCRIPT_URL)return;
 fetch(SCRIPT_URL+"?topics=1").then(function(r){return r.json()}).then(function(d){if(!d||!d.ok||!d.items)return;var same=JSON.stringify(d.items)===JSON.stringify(TOPICS);TOPICS=d.items;CFG=parseCfg(cfgJoin(TOPICS));
  try{localStorage.setItem("notesTopics",JSON.stringify(TOPICS))}catch(e){}if(same)return;applyTopics();buildSyl();buildAll();FILES.forEach(eff);syncSources();refreshAll()}).catch(function(){})}
function topicsText(id){if(TOPICS[id])return TOPICS[id];var bl=infoForCat(id).filter(function(e){return!e.tab&&e.items});
 if(!bl.length)return"";if(bl.length===1)return itemsTxt(bl[0].items,0);return bl.map(function(e){return e.title+"\n"+itemsTxt(e.items,1)}).join("\n")}
function topicsSave(id,txt){var pin="";try{pin=sessionStorage.getItem("pin")||""}catch(e){}
 var old=TOPICS[id];if(txt)TOPICS[id]=txt;else delete TOPICS[id];CFG=parseCfg(cfgJoin(TOPICS));applyTopics();buildSyl();render();
 return fetch(SCRIPT_URL,{method:"POST",body:JSON.stringify({action:"topics",pin:pin,subject:id,text:txt})}).then(function(r){return r.json()}).then(function(r){
  if(r&&r.ok){try{localStorage.setItem("notesTopics",JSON.stringify(TOPICS))}catch(e){}return}
  throw new Error(r&&r.error==="pin"?"the admin PIN is wrong":r&&r.error==="action"?"the Apps Script does not have the topics part yet (update Code.gs)":(r&&r.error)||"no answer")
 }).catch(function(e){if(old!==undefined)TOPICS[id]=old;else delete TOPICS[id];CFG=parseCfg(cfgJoin(TOPICS));applyTopics();buildSyl();render();alert("Could not save: "+(e&&e.message||e))})}
function topicEditorText(){var id=curCat,c=ALL.filter(function(x){return x.id===id})[0];if(!c||id==="__ar")return;
 var ov=document.createElement("div");ov.style.cssText="position:fixed;inset:0;z-index:10005;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:10px";
 ov.innerHTML='<div style="background:var(--panel,#fff);color:inherit;border-radius:16px;padding:14px;width:min(640px,100%);max-height:100%;display:flex;flex-direction:column;gap:8px;box-shadow:0 10px 30px rgba(0,0,0,.4)"><b>📝 Topics of “'+esc(c.label)+'”</b><div class="tiny" style="margin:0">One topic per line. Select some lines and press <b>⇥ Indent</b> to put them under the line above. A line with lines under it becomes a heading.</div><textarea id="teTx" spellcheck="false" style="width:100%;flex:1;min-height:45vh;font:inherit;font-size:15px;line-height:1.5;padding:8px;border-radius:10px;border:1px solid var(--line);background:transparent;color:inherit;box-sizing:border-box"></textarea><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="s" data-te="sec">➕ Section</button><button type="button" class="s" data-te="sub">➕ Under this line</button><button type="button" class="s" data-te="in">⇥ Indent</button><button type="button" class="s" data-te="out">⇤ Outdent</button><button type="button" class="p" data-te="save">💾 Save</button><button type="button" class="s" data-te="cancel">Cancel</button><button type="button" class="s" data-te="reset">↺ Back to original</button></div></div>';
 var ta=ov.querySelector("#teTx");ta.value=topicsText(id);document.body.appendChild(ov);
 function lines(f){var v=ta.value,s0=ta.selectionStart,e0=ta.selectionEnd;if(e0>s0&&v.charAt(e0-1)==="\n")e0--;var a=v.lastIndexOf("\n",s0-1)+1,b=v.indexOf("\n",e0);if(b<0)b=v.length;
  var blk=v.slice(a,b).split("\n").map(f).join("\n");ta.value=v.slice(0,a)+blk+v.slice(b);ta.selectionStart=a;ta.selectionEnd=a+blk.length;ta.focus()}
 function addLine(child){   // new line after the section the cursor is in (child=false) or as the last item under the cursor line (child=true); the new text is selected, just type
  var v=ta.value,L=v.split("\n"),idx=v.slice(0,ta.selectionStart).split("\n").length-1;function ind(l){return/^ */.exec(l)[0].length}
  if(!v.trim()){ta.value="New section";ta.setSelectionRange(0,11);ta.focus();return}
  var base=child?ind(L[idx]):0,j=idx+1;while(j<L.length&&(!L[j].trim()||ind(L[j])>base))j++;while(j>idx+1&&!L[j-1].trim())j--;
  var sp=child?ind(L[idx])+2:0,txt=child?"New item":"New section",pad=new Array(sp+1).join(" ");L.splice(j,0,pad+txt);
  var off=0;for(var i=0;i<j;i++)off+=L[i].length+1;ta.value=L.join("\n");ta.setSelectionRange(off+sp,off+sp+txt.length);ta.focus()}
 ov.onclick=function(e){var b=e.target.closest("button"),a=b&&b.getAttribute("data-te");if(!a)return;
  if(a==="sec"||a==="sub")addLine(a==="sub");
  else if(a==="in")lines(function(l){return l.trim()?"  "+l:l});
  else if(a==="out")lines(function(l){return l.replace(/^( {1,2}|\t)/,"")});
  else if(a==="cancel")ov.remove();
  else if(a==="save"){var t=ta.value.trim();if(!t&&!confirm("The box is empty: go back to the original topics?"))return;ov.remove();topicsSave(id,t)}
  else if(a==="reset"){if(!confirm("Go back to the original topics of this subject?"))return;ov.remove();topicsSave(id,"")}}}
/* ===== VISUAL EDITOR (only after the admin PIN was typed): topics tree, table, subject name/icon/colour/order, links, Drive folder import =====
   Saved in the Google Sheet tab "Topics" (no new Apps Script part needed for this):
     <subject>        topics text (as before)        <subject>_tbl  the table (JSON)        cfg  names/icons/colours/order/links/folders (JSON)
   Drive folder import needs Code-folders.gs (see README-folders.txt). */
function parseCfg(s){try{var o=JSON.parse(s||"{}");return o&&typeof o==="object"?o:{}}catch(e){return{}}}
function jcopy(o){return JSON.parse(JSON.stringify(o))}
function hostOf(u){try{return new URL(u).hostname.replace(/^www\./,"")}catch(e){return u}}
function driveId(u){var m=/^https?:\/\/(?:drive|docs)\.google\.com\/.*?(?:\/folders\/|\/file\/d\/|\/d\/|[?&]id=)([\w-]{15,})/i.exec(String(u||""));return m?m[1]:""}
function hasLk(id){return((CFG.lk||{})[id]||[]).length||((CFG.src||{})[id]||[]).length}
function applyOrder(){var o=(CFG&&CFG.ord)||[];if(!o.length)return;
 var oth=ALL.filter(function(c){return c.id===OTHERS.id}),rest=ALL.filter(function(c){return c.id!==OTHERS.id}).map(function(c,i){var k=o.indexOf(c.id);return{c:c,k:k<0?1000+i:k}}).sort(function(a,b){return a.k-b.k}).map(function(x){return x.c});
 ALL=rest.concat(oth)}
function cxLabel(ci){var t=ci.filter(function(e){return e.tab})[0];return String(t&&t.lbl?t.lbl:"Complexity").slice(0,18)}
function sortFiles(){resortFiles()}
function cfgJoin(T){var s=T.cfg||"",i=1;while(T["cfg"+i]){s+=T["cfg"+i];i++}return s}   // the settings are stored in pieces (cfg, cfg1, cfg2 ...) so there is no size limit
function cfgPut(j){var CH=18000,parts=[],i=0,x;
 while(i<j.length){var e=Math.min(j.length,i+CH);if(e<j.length){var c=j.charCodeAt(e-1);if(c>=0xD800&&c<=0xDBFF)e--}parts.push(j.slice(i,e));i=e}
 var old=1;while(TOPICS["cfg"+old])old++;
 var pairs=parts.map(function(t,n){return[n?"cfg"+n:"cfg",t]});for(x=parts.length;x<old;x++)pairs.push(["cfg"+x,""]);
 var pin="";try{pin=sessionStorage.getItem("pin")||""}catch(e){}
 var was={};pairs.forEach(function(kv){was[kv[0]]=TOPICS[kv[0]];if(kv[1])TOPICS[kv[0]]=kv[1];else delete TOPICS[kv[0]]});
 CFG=parseCfg(cfgJoin(TOPICS));applyTopics();buildSyl();render();
 var p=Promise.resolve();
 pairs.forEach(function(kv){p=p.then(function(){return fetch(SCRIPT_URL,{method:"POST",body:JSON.stringify({action:"topics",pin:pin,subject:kv[0],text:kv[1]})}).then(function(r){return r.json()}).then(function(r){if(!(r&&r.ok))throw new Error(r&&r.error==="pin"?"the admin PIN is wrong":r&&r.error==="action"?"the Apps Script does not have the topics part yet (update Code.gs)":(r&&r.error)||"no answer")})})});
 return p.then(function(){try{localStorage.setItem("notesTopics",JSON.stringify(TOPICS))}catch(e){}}).catch(function(e){Object.keys(was).forEach(function(k){if(was[k]!==undefined)TOPICS[k]=was[k];else delete TOPICS[k]});CFG=parseCfg(cfgJoin(TOPICS));applyTopics();buildSyl();render();alert("Could not save: "+(e&&e.message||e))})}
function cfgSave(mut){var n=jcopy(CFG||{});n.st=n.st||{};n.lk=n.lk||{};n.src=n.src||{};mut(n);var j=JSON.stringify(n);
 var p=cfgPut(j);buildAll();FILES.forEach(eff);syncSources();refreshAll();return p}

/* ----- small pop-up helper ----- */
function modal(h,on){var ov=document.createElement("div");ov.className="edmo";ov.innerHTML='<div class="edbx">'+h+"</div>";document.body.appendChild(ov);
 ov.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-m]");if(!b)return;var a=b.getAttribute("data-m");if(a==="x"){ov.remove();return}on(a,ov,b)});return ov}

/* ----- subject: name, icon, colour (and a link when creating) ----- */
var EMO=["📘","📕","📗","🧮","☕","⚡","⚖️","➗","🧪","🧬","🌍","💻","📐","🎨","📜","🧠","🗂️","⭐"];
function addLinkTo(n,sid,u){var d=driveId(u);if(d){var L=n.src[sid]=n.src[sid]||[];if(!L.some(function(x){return x.id===d}))L.push({id:d,u:u,t:"Drive folder",at:1})}
 else{(n.lk[sid]=n.lk[sid]||[]).push({u:u,t:hostOf(u),i:"🔗"})}}
function subjDlg(c){var isNew=!c,ic=isNew?"📘":c.icon,nm=isNew?"":c.label,co=isNew?"":(c.co||""),fs0=isNew?0:(c.fs||0),ks=(c&&c.custom)?(c.keys||[]).join(", "):"",hasSt=!isNew&&(CFG.st||{})[c.id];
 var ov=modal('<b>'+(isNew?"➕ New subject":"✏️ Edit “"+esc(c.label)+"”")+'</b>'+
  '<label>Name<input id="edN" class="edin" maxlength="24" value="'+esc(nm)+'" placeholder="Example: Physics"></label>'+
  '<label>Icon<input id="edI" class="edin" maxlength="6" value="'+esc(ic)+'"></label><div class="edemo">'+EMO.map(function(e){return'<button type="button" data-m="emo" data-e="'+e+'">'+e+"</button>"}).join("")+"</div>"+
  '<label>Colour <input id="edC" type="color" value="'+(co||"#8a4dff")+'"><span style="font-weight:400"><input type="checkbox" id="edC0"'+(co?"":" checked")+'> default colour</span></label>'+'<label>Text size of the button <input id="edF" type="range" min="8" max="18" value="'+(fs0||14)+'"><span style="font-weight:400"><input type="checkbox" id="edF0"'+(fs0?"":" checked")+'> default size</span></label>'+
  ((isNew||c.custom)?'<label>Words in file names that belong here (optional, comma separated)<input id="edK" class="edin" value="'+esc(ks)+'" placeholder="phy, physics"></label>':"")+(!isNew&&!c.custom&&c.id!==OTHERS.id?'<label>Extra words to find in file names (optional, comma separated)<input id="edX" class="edin" value="'+esc((((CFG.st||{})[c.id]||{}).k||[]).join(", "))+'" placeholder="'+esc((c.keys||[]).join(", "))+'"></label><div class="tiny">Already found: '+esc((c.keys||[]).join(", "))+"</div>":"")+
  (isNew?'<label>Link (optional): a Drive folder imports its files, any other link becomes a button<input id="edU" class="edin" inputmode="url" placeholder="https://drive.google.com/drive/folders/…"></label>':"")+
  '<div class="edfoot"><button type="button" class="p" data-m="ok">💾 Save</button><button type="button" class="s" data-m="x">Cancel</button>'+(hasSt?'<button type="button" class="s" data-m="rs">↺ Default look</button>':"")+"</div>",
 function(a,ov,b){var g=function(i){return ov.querySelector("#"+i)};
  if(a==="emo"){g("edI").value=b.getAttribute("data-e");return}
  if(a==="rs"){ov.remove();cfgSave(function(n){delete n.st[c.id]});return}
  if(a!=="ok")return;
  var nm2=cleanTag(g("edN").value);if(!nm2){alert("Please type a name.");return}
  var ic2=(g("edI").value||"").replace(/\|/g,"").trim().slice(0,6)||"📘",co2=g("edC0").checked?"":g("edC").value,fs2=g("edF0").checked?0:+g("edF").value,
   ks2=g("edK")?g("edK").value.split(",").map(function(k){return cleanTag(k).toLowerCase()}).filter(Boolean).slice(0,6):[],u=g("edU")?g("edU").value.trim():"";
  if(u&&!/^https?:\/\//i.test(u)){alert("The link must start with https://");return}
  ov.remove();
  if(isNew){var id="c"+Math.random().toString(36).slice(2,8);
   metaSet("__subj:"+id,{tg:[ic2,nm2].concat(ks2).join("|")}).then(function(){if(!ALL.some(function(x){return x.id===id}))return;
    if(co2||fs2||u)cfgSave(function(n){if(co2||fs2){n.st[id]={c:co2};if(fs2)n.st[id].fs=fs2}if(u)addLinkTo(n,id,u)});
    curCat=id;curTab="files";curSub=-1;render()})}
  else{if(c.custom)metaSet("__subj:"+c.id,{tg:[ic2,nm2].concat(ks2).join("|")});
   var kx=g("edX")?g("edX").value.split(",").map(function(k){return cleanTag(k).toLowerCase()}).filter(Boolean).slice(0,12):[];cfgSave(function(n){n.st[c.id]={i:ic2,n:nm2,c:co2};if(fs2)n.st[c.id].fs=fs2;if(kx.length)n.st[c.id].k=kx})}});
 ov.querySelector("#edC").oninput=function(){ov.querySelector("#edC0").checked=false};ov.querySelector("#edF").oninput=function(){ov.querySelector("#edF0").checked=false}}

/* ----- reorder subjects ----- */
/* drag a row by its ⠿ handle (works with finger and mouse); done(list of data-k in the new order) */
function dragList(box,done){var cur=null;
 box.addEventListener("pointerdown",function(e){var h=e.target.closest(".edh");if(!h)return;cur=h.closest(".edor");cur.classList.add("edrag");try{h.setPointerCapture(e.pointerId)}catch(x){}e.preventDefault()});
 box.addEventListener("pointermove",function(e){if(!cur)return;var rows=Array.prototype.slice.call(box.querySelectorAll(".edor"));
  for(var i=0;i<rows.length;i++){var r=rows[i];if(r===cur)continue;var bb=r.getBoundingClientRect();if(e.clientY>bb.top&&e.clientY<bb.bottom){if(e.clientY<bb.top+bb.height/2)box.insertBefore(cur,r);else box.insertBefore(cur,r.nextSibling);break}}});
 function end(){if(!cur)return;cur.classList.remove("edrag");cur=null;done(Array.prototype.map.call(box.querySelectorAll(".edor"),function(r){return r.getAttribute("data-k")}))}
 box.addEventListener("pointerup",end);box.addEventListener("pointercancel",end)}
function syncClones(){FILES=FILES.filter(function(f){return!f.cl});var cp=(CFG&&CFG.cp)||{},add=[];Object.keys(cp).forEach(function(p){var o=FILES.filter(function(f){return f.p===p})[0];if(!o)return;(cp[p]||[]).forEach(function(t){var c={};for(var k in o)c[k]=o[k];c.cl=1;c.cpTo=t;add.push(c)})});FILES=FILES.concat(add);FILES.forEach(eff);FILES.sort(function(a,b){function k(f){return hp(f)?f.pr:hl(f.p)?1:1e9}return(k(a)-k(b))||(hp(b)-hp(a))||(b.t-a.t)})}
var _ra0=refreshAll;refreshAll=function(){syncClones();return _ra0.apply(this,arguments)};
var _eff0=eff;eff=function(f){_eff0(f);if(f.cl)f.c=ALL.some(function(c){return c.id===f.cpTo})?f.cpTo:"__gone";var h=META["__fhide:"+f.p];f.hd=!!(h&&h.tg);if(f.hd){f.c="__gone";f.pinned=false}if(f.pr0===undefined)f.pr0=f.pr;var pv=META["__pri:"+f.p];f.pr=(pv&&pv.tg!==undefined&&pv.tg!==""&&!isNaN(+pv.tg))?+pv.tg:f.pr0;prEff(f)};syncClones();FILES.forEach(eff);resortFiles();
function ordDlg(){var ids=ALL.filter(function(c){return c.id!==OTHERS.id}).map(function(c){return c.id});
 var ov=modal('<b>↕ Reorder subjects</b><div class="tiny">Hold ⠿ and drag a subject up or down. “Others” always stays at the end.</div><div id="edOl"></div><div class="edfoot"><button type="button" class="p" data-m="ok">💾 Save</button><button type="button" class="s" data-m="x">Cancel</button><button type="button" class="s" data-m="rs">↺ Original order</button></div>',function(a,ov){
  if(a==="ok"){ov.remove();cfgSave(function(n){n.ord=ids})}
  else if(a==="rs"){ov.remove();cfgSave(function(n){delete n.ord})}});
 var box=ov.querySelector("#edOl");box.innerHTML=ids.map(function(id){var c=ALL.filter(function(x){return x.id===id})[0];return'<div class="edor" data-k="'+id+'"><b class="edh" title="Drag">⠿</b><span>'+c.icon+" "+esc(c.label)+"</span></div>"}).join("");
 dragList(box,function(k){ids=k})}

/* ----- FRONT-PAGE BUTTONS: a button that opens a subject (and a tab of it); own text, icon, text size; can be hidden; drag to reorder ----- */
function fbList(){return((CFG&&CFG.fb)||[]).filter(function(x){return x&&(x.c||x.lb)})}
function lbInfo(id){var Lb=window.__lib;return Lb&&Lb.info?Lb.info(id):null}   // name + folder/file of a Notes (Drive) item, from library.js
function scLbl(o){var c=ALL.filter(function(z){return z.id===o.c})[0];if(c)return c.label;var li=o.lb&&lbInfo(o.lb);return li?li.n:""}
function openShortcut(b){if(b.lb){var Lb=window.__lib;if(Lb&&Lb.on&&Lb.goTo)Lb.goTo(b.lb);else alert("The Notes library is not ready yet. Try again in a moment.");return}
 if(!ALL.some(function(x){return x.id===b.c})){alert("This subject was removed.");return}
 curCat=b.c;curSub=-1;q="";curExtra=null;var si=$("nSearch");if(si)si.value="";
 curTab=(b.t==="syl"&&infoForCat(b.c).length)?"syl":(b.t&&b.t.indexOf("tg:")===0&&tagsOf(b.c).indexOf(b.t.slice(3))>=0)?b.t:"files";render();show(["sn"])}
function scEdit(b0,done){var b=b0||{i:"",n:"",c:(ALL[0]||{}).id,t:"",fs:0},Lb0=window.__lib,pk=null;
 var mode=b.lb?"lb":(b0?"sub":(Lb0&&Lb0.on?"lb":"sub"));if(b.lb){var li0=lbInfo(b.lb);pk=li0?{id:b.lb,n:li0.n,f:li0.f}:{id:b.lb,n:"(not found)",f:1}}
 var ov=modal('<b>'+(b0?"✏️ Edit button":"➕ New front-page button")+'</b>'+
  '<label>Opens<select id="sbK" class="edin"><option value="lb"'+(mode==="lb"?" selected":"")+'>📂 A folder or file from Notes</option><option value="sub"'+(mode==="sub"?" selected":"")+'>📚 A subject (old way)</option></select></label>'+
  '<div id="sbLbW"><button type="button" class="s" data-m="pick">📂 Choose folder or file…</button> <span id="sbLbN" class="tiny"></span></div>'+
  '<div id="sbSubW"><label>Opens subject<select id="sbC" class="edin">'+ALL.filter(function(x){return x.id!==OTHERS.id||count(x.id)}).map(function(x){return'<option value="'+x.id+'"'+(x.id===b.c?" selected":"")+">"+esc(x.icon+" "+x.label)+"</option>"}).join("")+'</select></label>'+
  '<label>…and this tab<select id="sbT" class="edin"></select></label></div>'+
  '<label>Button text (empty = the folder / file / subject name)<input id="sbN" class="edin" maxlength="30" value="'+esc(b.n||"")+'"></label>'+
  '<label>Icon (empty = the normal one)<input id="sbI" class="edin" maxlength="6" value="'+esc(b.i||"")+'"></label>'+
  '<label>Text size <input id="sbF" type="range" min="8" max="20" value="'+(b.fs||15)+'"><span style="font-weight:400"><input type="checkbox" id="sbF0"'+(b.fs?"":" checked")+'> default size</span></label>'+
  '<div class="edfoot"><button type="button" class="p" data-m="ok">💾 Save</button><button type="button" class="s" data-m="x">Cancel</button></div>',
  function(a,ov){var g=function(i){return ov.querySelector("#"+i)};
   if(a==="pick"){var Lb=window.__lib;if(!(Lb&&Lb.on&&Lb.pick)){alert("The Notes library is not ready yet. Try again in a moment.");return}
    Lb.pick(function(r){pk=r;show1()});return}
   if(a!=="ok")return;
   var common={n:cleanTag(g("sbN").value),i:(g("sbI").value||"").replace(/\|/g,"").trim().slice(0,6),fs:g("sbF0").checked?0:+g("sbF").value,h:b.h?1:0,id:b.id||"n"+Math.random().toString(36).slice(2,7)};
   if(g("sbK").value==="lb"){if(!pk){alert("Choose a folder or file first.");return}ov.remove();common.lb=pk.id;done(common);return}
   var c=g("sbC").value;if(!c)return;
   ov.remove();common.c=c;common.t=g("sbT").value;done(common)});
 var g=function(i){return ov.querySelector("#"+i)};
 function show1(){var lb=g("sbK").value==="lb";g("sbLbW").style.display=lb?"":"none";g("sbSubW").style.display=lb?"none":"";g("sbLbN").textContent=pk?((pk.f?"📁 ":"📄 ")+pk.n):"nothing chosen yet";g("sbN").placeholder=pk&&lb?pk.n:""}
 function tabs(sel){var c=g("sbC").value,o='<option value="">📄 All notes</option>';if(infoForCat(c).length)o+='<option value="syl">📋 Topics</option>';
  tagsOf(c).forEach(function(t){o+='<option value="tg:'+esc(t)+'">🏷️ '+esc(t)+"</option>"});g("sbT").innerHTML=o;g("sbT").value=sel||""}
 g("sbK").onchange=show1;g("sbC").onchange=function(){tabs("")};tabs(b.t);g("sbF").oninput=function(){g("sbF0").checked=false};show1()}
function fbKey(e){return String((e.keys&&e.keys[0])||e.cat||e.title||"").toLowerCase()}
function fbSet(k){return((CFG&&CFG.fbs)||{})[k]||{}}
var PREMADE_TOPICS=false;   // false = the front row "Topics" shows ONLY the buttons you made (each opens a Notes folder / file / subject)
function fbAll(){   // every button of the front row "Topics": the topic buttons (one per subject) + your own shortcuts, in your order
 var I=window.NOTES_INFO||[],seen={},L=[],out=[];
 I.forEach(function(e,i){var k=fbKey(e),j=seen[k];if(j===undefined){seen[k]=L.length;L.push(i)}else if(/topics/i.test(e.title)&&!/topics/i.test(I[L[j]].title))L[j]=i});
 if(PREMADE_TOPICS)L.forEach(function(i){var e=I[i];if(!((e.items&&e.items.length)||e.table))return;var k="t:"+fbKey(e),st=fbSet(k),n0=String(e.title||"").replace(/\s*topics?\s*$/i,"")||(e.cat?labelOf(e.cat):"")||e.title||"Topics";out.push({k:k,kind:"t",ix:i,n0:n0,n:st.n||n0,fs:st.fs||0,h:st.h?1:0,pn:st.pn?1:0})});
 fbList().forEach(function(b,j){if(b.lb){var li=lbInfo(b.lb);out.push({k:"s:"+(b.id||j),kind:"s",j:j,b:b,n:b.n||(li?li.n:"Notes"),i:b.i||(li&&!li.f?"📄":"📁"),fs:b.fs||0,h:b.h?1:0,pn:b.pn?1:0});return}var c=ALL.filter(function(x){return x.id===b.c})[0];if(!c)return;out.push({k:"s:"+(b.id||j),kind:"s",j:j,b:b,n:b.n||c.label,i:b.i||"",fs:b.fs||0,h:b.h?1:0,pn:b.pn?1:0})});
 var o=(CFG&&CFG.fbo)||[];if(o.length){out.forEach(function(x,p){x.p=o.indexOf(x.k)<0?1000+p:o.indexOf(x.k)});out.sort(function(a,b){return a.p-b.p})}
 return out}
function scDlg(){var E=fbAll().map(function(x){return jcopy(x)});
 var ov=modal('<b>📋 Edit the front-page buttons</b><div class="tiny">Hold ⠿ and drag to reorder · ✏️ change the text / size · 👁 hide from students · ➕ add a button that opens a folder or file from Notes (or a subject).</div><div id="scL"></div><div class="edfoot"><button type="button" class="s" data-m="add">➕ Add button</button><button type="button" class="p" data-m="ok">💾 Save</button><button type="button" class="s" data-m="x">Cancel</button><button type="button" class="s" data-m="rs">↺ Reset</button></div>',function(a,ov){
  var p=a.split(":"),i=+p[1],x=E[i];
  if(a==="add")scEdit(null,function(o){var c=ALL.filter(function(z){return z.id===o.c})[0];E.push({k:"s:"+o.id,kind:"s",b:o,n:o.n||scLbl(o),i:o.i,fs:o.fs,h:0});draw()});
  else if(p[0]==="e"&&x){if(x.kind==="s")scEdit(x.b,function(o){x.b=o;var c=ALL.filter(function(z){return z.id===o.c})[0];x.n=o.n||scLbl(o);x.i=o.i;x.fs=o.fs;draw()});
   else modal('<b>✏️ '+esc(x.n0)+'</b><label>Button text<input id="tbN" class="edin" maxlength="30" value="'+esc(x.n)+'"></label><label>Text size <input id="tbF" type="range" min="8" max="20" value="'+(x.fs||15)+'"><span style="font-weight:400"><input type="checkbox" id="tbF0"'+(x.fs?"":" checked")+'> default size</span></label><div class="edfoot"><button type="button" class="p" data-m="ok">OK</button><button type="button" class="s" data-m="x">Cancel</button></div>',function(a2,o2){if(a2!=="ok")return;x.n=cleanTag(o2.querySelector("#tbN").value)||x.n0;x.fs=o2.querySelector("#tbF0").checked?0:+o2.querySelector("#tbF").value;o2.remove();draw()}).querySelector("#tbF").oninput=function(){this.closest(".edbx").querySelector("#tbF0").checked=false}}
  else if(p[0]==="v"&&x){x.h=x.h?0:1;draw()}
  else if(p[0]==="d"&&x&&x.kind==="s"){E.splice(i,1);draw()}
  else if(a==="rs"){if(!confirm("Back to the original buttons (your own buttons are removed too)?"))return;ov.remove();cfgSave(function(n){delete n.fb;delete n.fbs;delete n.fbo})}
  else if(a==="ok"){ov.remove();cfgSave(function(n){var fbs={},fb=[],fbo=[];E.forEach(function(x){fbo.push(x.k);if(x.kind==="t"){var st={};if(x.n!==x.n0)st.n=x.n;if(x.fs)st.fs=x.fs;if(x.h)st.h=1;if(x.pn)st.pn=1;if(Object.keys(st).length)fbs[x.k]=st}else{x.b.h=x.h?1:0;fb.push(x.b)}});n.fbs=fbs;n.fb=fb;n.fbo=fbo})}});
 function draw(){ov.querySelector("#scL").innerHTML=E.map(function(x,i){return'<div class="edor" data-k="'+i+'"><b class="edh" title="Drag">⠿</b><span style="'+(x.h?"opacity:.5":"")+(x.fs?";font-size:"+x.fs+"px":"")+'">'+esc((x.i?x.i+" ":"")+x.n)+(x.kind==="s"?" <small>(shortcut)</small>":"")+'</span><button type="button" class="edb" data-m="e:'+i+'">✏️</button><button type="button" class="edb" data-m="v:'+i+'">'+(x.h?"🙈":"👁")+"</button>"+(x.kind==="s"?'<button type="button" class="edb" data-m="d:'+i+'">🗑</button>':"")+"</div>"}).join("")}
 draw();dragList(ov.querySelector("#scL"),function(k){E=k.map(function(z){return E[+z]});draw()})}

/* ----- links (buttons) and Drive folders of a subject ----- */
function linksHtml(id){var L=((CFG.lk||{})[id]||[]).filter(function(l){return/^https?:\/\//i.test(l.u)}),S=(CFG.src||{})[id]||[],o=org();if(!L.length&&!(o&&S.length))return"";
 var h=L.map(function(l,i){return'<span class="nlkw"><a class="nlk" target="_blank" rel="noopener" href="'+esc(l.u)+'">'+esc(l.i||"🔗")+" "+esc(l.t)+"</a>"+(o?'<button type="button" class="nlkb" data-ren="lkE:'+i+'" title="Edit">✏️</button><button type="button" class="nlkb" data-ren="lkD:'+i+'" title="Remove">🗑</button>':"")+"</span>"}).join("");
 var s=o?S.map(function(x,i){return'<div class="tiny nsrc">📥 <a href="'+esc(x.u||"#")+'" target="_blank" rel="noopener">'+esc(x.t||"Drive folder")+"</a> · "+esc(IMP_ST[x.id]||"loading…")+' <button type="button" class="nlkb" data-ren="srcE:'+i+'" title="Change the link / name">✏️ Edit link</button><button type="button" class="nlkb" data-ren="srcT:'+i+'" title="Make a tab for each sub-folder of the Drive folder">📂 Folders as tabs: '+(x.at?"ON":"off")+'</button><button type="button" class="nlkb" data-ren="srcN:'+i+'" title="Put files in subjects or tabs by their file name">🔤 Sort by name: '+["off","into subjects","into tabs"][x.an||0]+'</button><button type="button" class="nlkb" data-ren="srcR:'+i+'" title="Reload">🔄</button><button type="button" class="nlkb" data-ren="srcD:'+i+'" title="Stop importing">🗑</button></div>'}).join(""):"";
 return(h?'<div class="nlks">'+h+"</div>":"")+s}
function linkDlg(ei){var id=curCat,c=ALL.filter(function(x){return x.id===id})[0];if(!c||id==="__ar")return;var cur=ei!=null?((CFG.lk||{})[id]||[])[ei]:null;
 var ov=modal('<b>🔗 '+(cur?"Edit link":"Add a link to “"+esc(c.label)+"”")+'</b>'+
  '<label>Link (https://…)<input id="lkU" class="edin" inputmode="url" value="'+esc(cur?cur.u:"")+'" placeholder="https://drive.google.com/drive/folders/…"></label>'+
  '<label>Button name (optional)<input id="lkT" class="edin" maxlength="40" value="'+esc(cur?cur.t:"")+'"></label>'+
  '<label>Icon<input id="lkI" class="edin" maxlength="6" value="'+esc(cur?cur.i||"🔗":"🔗")+'"></label>'+
  '<div class="tiny"><b>Save as button</b> = a button that opens the link (works for any link).<br><b>Import</b> = a public Google Drive folder/file: its PDFs appear as normal notes in this subject (needs Code-folders.gs in your Apps Script).</div>'+
  '<div class="edfoot"><button type="button" class="p" data-m="btn">🔗 Save as button</button>'+(cur?"":'<button type="button" class="s" data-m="imp">📥 Import Drive folder / file</button>')+'<button type="button" class="s" data-m="x">Cancel</button></div>',
 function(a,ov){var u=ov.querySelector("#lkU").value.trim(),t=ov.querySelector("#lkT").value.trim().slice(0,40),i=ov.querySelector("#lkI").value.trim().slice(0,6)||"🔗";
  if(!/^https?:\/\//i.test(u)){alert("Please paste a full link starting with https://");return}
  if(a==="imp"){var d=driveId(u);if(!d){alert("That is not a Google Drive folder/file link. Use “Save as button” instead.");return}
   ov.remove();cfgSave(function(n){var L=n.src[id]=n.src[id]||[];if(!L.some(function(x){return x.id===d}))L.push({id:d,u:u,t:t||"Drive folder",at:1})});return}
  ov.remove();cfgSave(function(n){var L=n.lk[id]=n.lk[id]||[],o={u:u,t:t||hostOf(u),i:i};if(cur)L[ei]=o;else L.push(o)})})}
function lkAct(a){var p=a.split(":"),op=p[0],i=+p[1],id=curCat;
 if(op==="lkE")linkDlg(i);
 else if(op==="lkD"){if(confirm("Remove this link?"))cfgSave(function(n){(n.lk[id]||[]).splice(i,1)})}
 else if(op==="srcE")srcDlg(i);
 else if(op==="srcD"){if(confirm("Stop importing this folder? (Nothing is deleted from Drive.)"))cfgSave(function(n){(n.src[id]||[]).splice(i,1)})}
 else if(op==="srcT"){var s0=((CFG.src||{})[id]||[])[i];if(!s0)return;var on=s0.at?0:1,k0=id+"|"+s0.id;cfgSave(function(n){var z=(n.src[id]||[])[i];if(z){if(on)z.at=1;else delete z.at}});FILES.forEach(function(f){if(f.fk===k0)f.at=on});FILES.forEach(eff);refreshAll()}
 else if(op==="srcN"){var s1=((CFG.src||{})[id]||[])[i];if(!s1)return;var nv=((+s1.an||0)+1)%3,k1=id+"|"+s1.id;cfgSave(function(n){var z=(n.src[id]||[])[i];if(z){if(nv)z.an=nv;else delete z.an}});FILES.forEach(function(f){if(f.fk===k1)f.an=nv});FILES.forEach(eff);refreshAll()}
 else if(op==="srcR"){var s=((CFG.src||{})[id]||[])[i];if(!s)return;var k=id+"|"+s.id;try{localStorage.removeItem("notesImp:"+s.id)}catch(e){}
  FILES=FILES.filter(function(f){return f.fk!==k});IMP_ST[s.id]="loading…";impLoad({sid:id,id:s.id,t:s.t,at:s.at,an:s.an},k);refreshAll()}}

/* ----- edit the link of an imported Drive folder ----- */
function srcDlg(i){var id=curCat,cur=((CFG.src||{})[id]||[])[i];if(!cur)return;
 modal('<b>✏️ Edit Drive folder</b><label>Link (https://…)<input id="srU" class="edin" inputmode="url" value="'+esc(cur.u||"")+'"></label><label>Name<input id="srT" class="edin" maxlength="40" value="'+esc(cur.t||"Drive folder")+'"></label>'+
  '<label><input type="checkbox" id="srA"'+(cur.at?" checked":"")+'> Make a tab for each sub-folder (sorts the files by their folder)</label>'+
  '<div class="tiny">Nothing is deleted from Drive. If you change the link, the files of the old folder are replaced by the files of the new one.</div>'+
  '<div class="edfoot"><button type="button" class="p" data-m="ok">💾 Save</button><button type="button" class="s" data-m="x">Cancel</button></div>',
 function(a,ov){if(a!=="ok")return;var u=ov.querySelector("#srU").value.trim(),t=ov.querySelector("#srT").value.trim().slice(0,40)||"Drive folder",at=ov.querySelector("#srA").checked?1:0,d=driveId(u);
  if(!d){alert("That is not a Google Drive folder/file link.");return}
  if(d!==cur.id&&((CFG.src||{})[id]||[]).some(function(x){return x.id===d})){alert("This folder is already added here.");return}
  var oldK=id+"|"+cur.id;ov.remove();
  if(d!==cur.id){try{localStorage.removeItem("notesImp:"+cur.id)}catch(e){}delete IMP_ST[cur.id];IMPQ[oldK]=0}
  cfgSave(function(n){var z=(n.src[id]||[])[i];if(!z)return;z.id=d;z.u=u;z.t=t;if(at)z.at=1;else delete z.at});
  if(d===cur.id){FILES.forEach(function(f){if(f.fk===oldK)f.at=at});FILES.forEach(eff);refreshAll()}})}

/* ----- Drive folders imported as notes (Apps Script: ?folder=ID lists the files, ?dfile=ID sends one file) ----- */
var IMP_ST={},IMPQ={};
function syncSources(){if(window.__lib&&window.__lib.on)return;var want={};Object.keys((CFG&&CFG.src)||{}).forEach(function(sid){(CFG.src[sid]||[]).forEach(function(s){if(s&&s.id)want[sid+"|"+s.id]={sid:sid,id:s.id,t:s.t,at:s.at,an:s.an}})});
 var n0=FILES.length;FILES=FILES.filter(function(f){return!f.fk||want[f.fk]});
 Object.keys(want).forEach(function(k){if(!FILES.some(function(f){return f.fk===k})&&!IMPQ[k]&&!IMP_ST[want[k].id])impLoad(want[k],k)});
 if(FILES.length!==n0){FILES.forEach(eff);rebuildStrip();renderPins();refreshAll()}}
function impAdd(w,k,list){FILES=FILES.filter(function(f){return f.fk!==k});
 (list||[]).forEach(function(x){var f={p:"Drive/"+x.p,id:x.id,t:x.t||0,s:x.s||0,m:x.m,x:1,fk:k,fc:w.sid,at:w.at?1:0,an:+w.an||0},pn=parseName(f.p);f.nm=pn.nm;f.pr=pn.pr;f.sj=pn.sj;f.pn=pn.pn;f.c=catFor(f);FILES.push(f)});
 sortFiles();FILES.forEach(eff);rebuildStrip();renderPins();refreshAll()}
var IMPNAME={};
function impLoad(w,k){IMPQ[k]=1;
 try{var ca=JSON.parse(localStorage.getItem("notesImp:"+w.id)||"null");if(ca&&ca.files){if(ca.name)IMPNAME[w.id]=ca.name;impAdd(w,k,ca.files);IMP_ST[w.id]=ca.files.length+" files (saved copy)"}}catch(e){}
 if(typeof SCRIPT_URL==="undefined"||!SCRIPT_URL){IMPQ[k]=0;return}
 var ct=window.AbortController?new AbortController():null,tm=setTimeout(function(){if(ct)ct.abort()},30000);
 fetch(SCRIPT_URL+"?folder="+encodeURIComponent(w.id),ct?{signal:ct.signal}:{}).then(function(r){return r.json()}).then(function(r){clearTimeout(tm);IMPQ[k]=0;
  if(!r||!r.ok){IMP_ST[w.id]=r&&r.error==="private"?"⚠️ not shared as “anyone with the link”":(r&&r.error)?"⚠️ "+r.error:"⚠️ Apps Script has no folder part yet (Code-folders.gs)";refreshAll();return}
  try{if(r.name)IMPNAME[w.id]=String(r.name);localStorage.setItem("notesImp:"+w.id,JSON.stringify({files:r.files,name:IMPNAME[w.id]||""}))}catch(e){}
  impAdd(w,k,r.files);IMP_ST[w.id]=r.files.length+" files";refreshAll()}).catch(function(){clearTimeout(tm);IMPQ[k]=0;if(!IMP_ST[w.id])IMP_ST[w.id]="⚠️ could not load (offline or Apps Script not updated)";refreshAll()})}

/* ----- the visual topics editor: edit inside the real topics look ----- */
var ED=null;
function parseTree(txt){var root={c:[]},st=[{d:-1,n:root}];
 String(txt||"").split(/\r?\n/).forEach(function(line){if(!line.trim())return;var m=/^[ \t]*/.exec(line)[0].replace(/\t/g,"  ").length,t=line.trim().replace(/^[-\u2022*]\s+/,"").trim();if(!t)return;
  var d=Math.floor(m/2);while(st.length>1&&st[st.length-1].d>=d)st.pop();var n={t:t,c:[]};st[st.length-1].n.c.push(n);st.push({d:d,n:n})});return root.c}
function trTxt(a,d){var out=[],pad=new Array(d*2+1).join(" ");
 a.forEach(function(n){var t=String(n.t||"").replace(/\s+/g," ").trim();if(!t){if(n.c.length){var s0=trTxt(n.c,d);if(s0)out.push(s0)}return}out.push(pad+t);if(n.c.length){var s=trTxt(n.c,d+1);if(s)out.push(s)}});return out.join("\n")}
function edTable(id){var b=infoForCat(id).filter(function(e){return e.tab&&e.table})[0];
 if(b)return{title:b.title||"Table",note:b.note||"",head:(b.head||["Name","Time complexity"]).slice(),rows:jcopy(b.table)};
 return{title:"Table",note:"",head:["Name","Value"],rows:[]}}
function edStart(){var id=curCat,c=ALL.filter(function(x){return x.id===id})[0];if(!c||id==="__ar")return;
 var t=parseTree(topicsText(id));ED={id:id,title:((CFG&&CFG.tt)||{})[id]||"",ttld:false,ttlOn:false,tab:"t",W:t,t0:trTxt(parseTree(topicsText(id)),0),T:edTable(id),tdirty:false,sel:null,U:[],R:[],tk:null,tt:0};curTab="syl";curSub=-1;q="";var si=$("nSearch");if(si)si.value="";render()}
// ----- UNDO / REDO (Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z, and the ↶ ↷ buttons): the editor keeps its own history, because the page redraws the lines after every change -----
function edStr(){return JSON.stringify({W:ED.W,T:ED.T,d:ED.tdirty})}
function edPush(b){if(!ED)return;if(ED.U.length&&ED.U[ED.U.length-1]===b)return;ED.U.push(b);if(ED.U.length>150)ED.U.shift();ED.R=[];ED.tk=null}
function edTyping(key){if(!ED)return;var now=Date.now();if(ED.tk!==key||now-ED.tt>900){edPush(edStr())}ED.tk=key;ED.tt=now}   // typing in one box = one undo step (a pause starts a new one)
function edLoad(str){var o=JSON.parse(str);ED.W=o.W;ED.T=o.T;ED.tdirty=o.d;ED.tk=null;edRender(ED.sel)}
function edUndo(){if(!ED)return;var cur=edStr(),s;while(ED.U.length&&(s=ED.U.pop())===cur);if(s==null||s===cur){dgToast("Nothing to undo");return}ED.R.push(cur);edLoad(s)}
function edRedo(){if(!ED)return;var cur=edStr(),s;while(ED.R.length&&(s=ED.R.pop())===cur);if(s==null||s===cur){dgToast("Nothing to redo");return}ED.U.push(cur);edLoad(s)}
function edDirty(){return ED&&(trTxt(ED.W,0)!==ED.t0||ED.tdirty||ED.ttld)}
function edList(p){var l=ED.W;p.forEach(function(j){l=l[j].c});return l}
function edAt(k){var p=String(k).split(".").map(Number),i=p.pop(),l=edList(p);return{list:l,i:i,node:l[i],par:p}}
function trHtml(a,path,d){return a.map(function(n,i){var p=path.concat(i),k=p.join("."),sel=ED.sel===k,hd=n.c.length>0;
 return'<li class="'+(hd?"ntp ntd"+Math.min(d,2):"")+(sel?" sel":"")+'"><span class="'+(hd?"ntt ":"")+'edt" contenteditable="plaintext-only" spellcheck="false" data-k="'+k+'">'+esc(n.t)+"</span>"+
  '<div class="edc"><button type="button" class="edb" data-ed="up:'+k+'">↑ Up</button><button type="button" class="edb" data-ed="dn:'+k+'">↓ Down</button><button type="button" class="edb" data-ed="out:'+k+'">← Out</button><button type="button" class="edb" data-ed="in:'+k+'">→ In</button><button type="button" class="edb" data-ed="add:'+k+'">＋ Below</button><button type="button" class="edb" data-ed="sub:'+k+'">＋ Inside</button>'+(hd?'<button type="button" class="edb" data-ed="delk:'+k+'" title="Delete only this line; the lines inside stay">🗑 This line only</button><button type="button" class="edb" data-ed="del:'+k+'" title="Delete this line and everything inside it">🗑 + inside</button>':'<button type="button" class="edb" data-ed="del:'+k+'">🗑</button>')+'</div>'+
  (hd?'<ul class="nsb">'+trHtml(n.c,p,d+1)+"</ul>":"")+"</li>"}).join("")}
function tblHtml(){var T=ED.T,h='<div class="edtb"><label>Table title<input class="edin" data-tf="title" value="'+esc(T.title)+'"></label><label>Note under the title (optional)<input class="edin" data-tf="note" value="'+esc(T.note)+'"></label>';
 h+='<div class="ntwrap"><table class="ntbl"><tr>'+T.head.map(function(x,j){return'<th><input class="edin edth" data-th="'+j+'" value="'+esc(x)+'"></th>'}).join("")+"<th></th></tr>";
 T.rows.forEach(function(r,i){var ctl='<td class="edrc"><button type="button" class="edb" data-ed="ru:'+i+'">↑</button><button type="button" class="edb" data-ed="rd:'+i+'">↓</button><button type="button" class="edb" data-ed="rx:'+i+'">🗑</button></td>';
  if(Array.isArray(r))h+="<tr>"+T.head.map(function(_,j){return'<td><input class="edin" data-tc="'+i+"."+j+'" value="'+esc(r[j]==null?"":r[j])+'"></td>'}).join("")+ctl+"</tr>";
  else h+='<tr class="nth"><td colspan="'+T.head.length+'"><input class="edin" data-tc="'+i+'.0" value="'+esc(r.h||"")+'" placeholder="Heading row"></td>'+ctl+"</tr>"});
 return h+'</table></div><div class="edfoot"><button type="button" class="edb" data-ed="tadd">＋ Row</button><button type="button" class="edb" data-ed="thd">＋ Heading row</button><button type="button" class="edb" data-ed="tcol">＋ Column</button><button type="button" class="edb" data-ed="tdc">− Last column</button></div></div>'}
function edHtml(){var c=ALL.filter(function(x){return x.id===ED.id})[0]||{label:""};
 var body=ED.tab==="t"?'<div class="tiny edhelp">Tap any line to type in it. Buttons appear under the line you tapped. <b>Enter</b> = new line below · <b>Tab</b> / <b>Shift+Tab</b> = move in / out · a line with lines inside it becomes a heading · <b>Ctrl+Z</b> = undo, <b>Ctrl+Y</b> = redo (or the ↶ ↷ buttons).</div><div class="nsyl nsylbx">'+((ED.title||ED.ttlOn)?'<input class="edin" data-ttl maxlength="60" placeholder="Title (optional)" value="'+esc(ED.title||"")+'">':'<button type="button" class="edb" data-ed="addttl">＋ Add title</button>')+(ED.W.length?"<ul>"+trHtml(ED.W,[],0)+"</ul>":'<p class="note">Press “Add section” and write what you want.</p>')+'</div><div class="edfoot"><button type="button" class="edb" data-ed="addsec">＋ Add section</button></div>':tblHtml();
 return'<div class="edbar"><b>✏️ Editing '+esc(c.label)+'</b><button type="button" class="s" data-ed="undo" title="Undo (Ctrl+Z)">↶ Undo</button><button type="button" class="s" data-ed="redo" title="Redo (Ctrl+Y)">↷ Redo</button><button type="button" class="p" data-ed="save">💾 Save</button><button type="button" class="s" data-ed="cancel">✖ Cancel</button></div>'+
  '<div class="ntabs"><button type="button" data-ed="tab:t" class="'+(ED.tab==="t"?"on":"")+'">📋 Topics</button><button type="button" data-ed="tab:x" class="'+(ED.tab==="x"?"on":"")+'">⏱️ Table</button></div>'+body+
  '<div class="edfoot"><button type="button" class="s" data-ed="text">📄 Text mode</button><button type="button" class="s" data-ed="reset">↺ Back to original</button></div>'}
function edRender(fk){var y=window.pageYOffset;$("nList").innerHTML=edHtml();window.scrollTo(0,y);
 if(fk){var el=$("nList").querySelector('[data-k="'+fk+'"]');if(el){el.focus();try{var s=window.getSelection(),r=document.createRange();r.selectNodeContents(el);r.collapse(false);s.removeAllRanges();s.addRange(r)}catch(e){}}}}
function edOp(op,k){var b=edStr();edOp0(op,k);if(ED&&edStr()!==b)edPush(b)}
function edOp0(op,k){var r=edAt(k),L=r.list,i=r.i,n=r.node,nk=k;if(!n)return;
 if(op==="up"&&i>0){L.splice(i-1,0,L.splice(i,1)[0]);nk=r.par.concat(i-1).join(".")}
 else if(op==="dn"&&i<L.length-1){L.splice(i+1,0,L.splice(i,1)[0]);nk=r.par.concat(i+1).join(".")}
 else if(op==="in"&&i>0){L.splice(i,1);var pv=L[i-1];pv.c.push(n);nk=r.par.concat(i-1,pv.c.length-1).join(".")}
 else if(op==="out"&&r.par.length){var pk=r.par.slice(),pi=pk.pop(),gl=edList(pk);L.splice(i,1);gl.splice(pi+1,0,n);nk=pk.concat(pi+1).join(".")}
 else if(op==="add"){L.splice(i+1,0,{t:"",c:[]});nk=r.par.concat(i+1).join(".")}
 else if(op==="sub"){n.c.push({t:"",c:[]});nk=k+"."+(n.c.length-1)}
 else if(op==="del"){L.splice(i,1);nk=null;if(n.c.length)dgToast("🗑 Deleted with "+n.c.length+" line(s) inside (↶ Undo brings it back)")}
 else if(op==="delk"){L.splice.apply(L,[i,1].concat(n.c));nk=n.c.length?r.par.concat(i).join("."):null}   // only this line: the lines inside move up into its place
 else return;
 ED.sel=nk;edRender(nk)}
function edSave(){var id=ED.id,ttl=String(ED.title||"").trim(),tt=ED.ttld,txt=trTxt(ED.W,0),chg=txt!==ED.t0||(!txt&&TOPICS[id]!==undefined),td=ED.tdirty,T=ED.T;
 if(!txt&&ED.t0&&!confirm("All topics are empty: go back to the original topics?"))return;
 var tj=td?((T.rows.length||T.note.trim())?JSON.stringify({title:T.title.trim()||"Table",note:T.note.trim(),head:T.head,rows:T.rows}):""):"";
 ED=null;var p=Promise.resolve();
 if(tt)cfgSave(function(n){n.tt=n.tt||{};if(ttl)n.tt[id]=ttl;else delete n.tt[id]});
 if(chg)p=topicsSave(id,txt);
 if(td)p=p.then(function(){return topicsSave(id+"_tbl",tj)});
 if(!chg&&!td&&!tt)render()}
function edCancel(){if(edDirty()&&!confirm("Throw away your changes?"))return;ED=null;render()}
$("nList").addEventListener("focusin",function(e){var t=e.target;if(!ED||!t.classList||!t.classList.contains("edt"))return;ED.sel=t.getAttribute("data-k");
 $("nList").querySelectorAll("li.sel").forEach(function(x){x.classList.remove("sel")});var li=t.closest("li");if(li)li.classList.add("sel")});
$("nList").addEventListener("input",function(e){if(!ED)return;var t=e.target;
 if(t.classList.contains("edt")){if(!/^history/.test(e.inputType||""))edTyping("t:"+t.getAttribute("data-k"));var r=edAt(t.getAttribute("data-k"));if(r.node)r.node.t=t.textContent.replace(/\s+/g," ")}
 else if(t.hasAttribute("data-ttl")){ED.title=t.value;ED.ttld=true}
 else if(t.hasAttribute("data-tf")){if(!/^history/.test(e.inputType||""))edTyping("tf:"+t.getAttribute("data-tf"));ED.T[t.getAttribute("data-tf")]=t.value;ED.tdirty=true}
 else if(t.hasAttribute("data-th")){if(!/^history/.test(e.inputType||""))edTyping("th:"+t.getAttribute("data-th"));ED.T.head[+t.getAttribute("data-th")]=t.value;ED.tdirty=true}
 else if(t.hasAttribute("data-tc")){if(!/^history/.test(e.inputType||""))edTyping("tc:"+t.getAttribute("data-tc"));var a=t.getAttribute("data-tc").split("."),row=ED.T.rows[+a[0]];if(row&&!Array.isArray(row))row.h=t.value;else if(row)row[+a[1]]=t.value;ED.tdirty=true}});
$("nList").addEventListener("keydown",function(e){if(!ED||e.isComposing||!e.target.classList||!e.target.classList.contains("edt"))return;var k=e.target.getAttribute("data-k");
 if(e.key==="Enter"){e.preventDefault();edOp("add",k)}
 else if(e.key==="Tab"){e.preventDefault();edOp(e.shiftKey?"out":"in",k)}
 else if(e.key==="Backspace"&&!e.target.textContent){var r=edAt(k);if(r.node){e.preventDefault();edOp(r.node.c.length?"delk":"del",k)}}});
document.addEventListener("keydown",function(e){if(!ED||e.isComposing||!(e.ctrlKey||e.metaKey)||e.altKey)return;var t=e.target;if(t&&t!==document.body&&!$("nList").contains(t))return;
 var k=String(e.key).toLowerCase(),un=k==="z"&&!e.shiftKey,re=(k==="z"&&e.shiftKey)||k==="y";if(!un&&!re)return;
 if(t&&t.closest&&t.closest(".edt,.edin")){   // typing in a line / table box: Ctrl+Z works like in any text box (word by word); if it has nothing left to undo, the editor undoes the last change instead
  var fired=false,h=function(ev){if(/^history/.test(ev.inputType||""))fired=true};document.addEventListener("input",h,true);
  setTimeout(function(){document.removeEventListener("input",h,true);if(!fired&&ED){if(un)edUndo();else edRedo()}},0);return}
 e.preventDefault();if(un)edUndo();else edRedo()},true);
$("nList").addEventListener("paste",function(e){if(!ED||!e.target.classList||!e.target.classList.contains("edt"))return;e.preventDefault();
 var tx=(e.clipboardData||window.clipboardData).getData("text")||"",ls=tx.split(/\r?\n/).map(function(s){return s.replace(/^\s*[-\u2022*]\s+/,"").trim()}).filter(Boolean);if(!ls.length)return;
 var k=e.target.getAttribute("data-k"),b0=edStr();document.execCommand("insertText",false,ls[0]);
 if(ls.length>1){var r=edAt(k);r.node.t=e.target.textContent.replace(/\s+/g," ");ls.slice(1).forEach(function(s,j){r.list.splice(r.i+1+j,0,{t:s,c:[]})});ED.sel=r.par.concat(r.i+ls.length-1).join(".");edPush(b0);edRender(ED.sel)}});
$("nList").addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-ed]");if(!b||!ED)return;var p=b.getAttribute("data-ed").split(":"),op=p[0],k=p[1],T=ED.T,i=+k;
 if(op==="save"){edSave();return}if(op==="cancel"){edCancel();return}
 if(op==="addttl"){ED.ttlOn=true;edRender();var ti=$("nList").querySelector("[data-ttl]");if(ti)ti.focus();return}if(op==="undo"){edUndo();return}if(op==="redo"){edRedo();return}
 if(op==="tab"){ED.tab=k;edRender();return}
 if(op==="addsec"){var ba=edStr();ED.W.push({t:"",c:[]});edPush(ba);ED.sel=String(ED.W.length-1);edRender(ED.sel);return}
 if(op==="text"){if(edDirty()&&!confirm("Leave this editor? Unsaved changes are lost."))return;ED=null;render();topicEditorText();return}
 if(op==="reset"){if(!confirm("Go back to the ORIGINAL topics and table of this subject?"))return;var id=ED.id,hasT=!!TOPICS[id+"_tbl"];ED=null;topicsSave(id,"");if(hasT)topicsSave(id+"_tbl","");return}
 if(/^(up|dn|out|in|add|sub|del|delk)$/.test(op)){edOp(op,k);return}
 var b0=edStr();
 if(op==="ru"&&i>0)T.rows.splice(i-1,0,T.rows.splice(i,1)[0]);
 else if(op==="rd"&&i<T.rows.length-1)T.rows.splice(i+1,0,T.rows.splice(i,1)[0]);
 else if(op==="rx"){T.rows.splice(i,1)}
 else if(op==="tadd"){T.rows.push(T.head.map(function(){return""}))}
 else if(op==="thd"){T.rows.push({h:""})}
 else if(op==="tcol"){T.head.push("Column");T.rows.forEach(function(r){if(Array.isArray(r))r.push("")})}
 else if(op==="tdc"){if(T.head.length<2)return;T.head.pop();T.rows.forEach(function(r){if(Array.isArray(r))r.pop()})}
 else return;
 edPush(b0);ED.tdirty=true;edRender()});
function applyTables(I){Object.keys(TOPICS).forEach(function(k){if(!/_tbl$/.test(k))return;var id=k.slice(0,-4),c=ALL.filter(function(x){return x.id===id})[0],j;if(!c)return;
 try{j=JSON.parse(TOPICS[k])}catch(e){return}if(!j||!j.rows)return;
 var tb=I.filter(function(e){return e.tab&&(e.cat===id||(c.keys&&e.keys&&e.keys.some(function(kk){return c.keys.some(function(ck){return ck.toLowerCase()===kk.toLowerCase()})})))})[0];
 if(tb){tb.title=j.title||tb.title;tb.note=j.note;tb.head=j.head;tb.table=j.rows;tb.lbl=j.title}
 else I.push({cat:id,keys:(c.keys&&c.keys.length)?c.keys:undefined,tab:"cx",title:j.title||"Table",lbl:j.title||"Table",note:j.note,head:j.head,table:j.rows})})}
var stE=document.createElement("style");stE.textContent=`
.edmo{position:fixed;inset:0;z-index:10010;background:rgba(20,16,30,.5);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:18px}
.edbx{background:var(--panel,#fff);color:inherit;border:3px solid var(--accentD,#f5a524);border-radius:20px;padding:20px 18px 16px;width:min(520px,100%);max-height:100%;overflow:auto;display:flex;flex-direction:column;gap:8px;box-shadow:0 8px 0 rgba(0,0,0,.14),0 16px 40px rgba(0,0,0,.35);animation:pop .3s ease both}
.edbx label{display:flex;flex-direction:column;gap:3px;font-size:13px;font-weight:600}
.edin{font:inherit;font-size:15px;padding:8px;border-radius:10px;border:1px solid var(--line);background:transparent;color:inherit;box-sizing:border-box;width:100%}
.edfoot{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}
.edemo{display:flex;flex-wrap:wrap;gap:4px}.edemo button{font-size:20px;padding:2px 6px;border:1px solid var(--line);border-radius:8px;background:none;cursor:pointer}
.edbar{position:sticky;top:0;z-index:30;display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:8px;margin:0 0 8px;border-radius:12px;background:var(--panel);border:2px solid var(--accent2,#8a4dff)}.edbar b{flex:1;min-width:120px}
.edt{display:inline-block;min-width:60px;max-width:100%;padding:2px 6px;border-radius:6px;outline:1px dashed color-mix(in srgb,var(--accent2,#8a4dff) 55%,transparent);word-break:break-word}
.edt:focus{outline:2px solid var(--accent2,#8a4dff);background:color-mix(in srgb,var(--accent2,#8a4dff) 10%,transparent)}.edt:empty:before{content:"Type here…";opacity:.45}
.edc{display:none;flex-wrap:wrap;gap:4px;margin:4px 0 6px}li.sel>.edc{display:flex}
.edb{padding:5px 9px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:inherit;font:inherit;font-size:13px;cursor:pointer}
.edor{display:flex;gap:6px;align-items:center;padding:4px 0}.edor span{flex:1}.edrc{white-space:nowrap}.edth{font-weight:700}.edhelp{margin:0 0 8px}.edtb label{display:flex;flex-direction:column;gap:3px;font-size:13px;font-weight:600;margin:0 0 8px}
.ncat[style*="--sc"]{border-color:var(--sc)!important}.ncat.on[style*="--sc"]{background:var(--sc)!important;color:#fff!important}
.nlks{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}.nlkw{display:inline-flex;align-items:center;gap:2px}
.nlk{display:inline-block;padding:8px 12px;border:2px solid var(--accent2,#8a4dff);border-radius:12px;background:var(--panel);color:inherit;text-decoration:none;font-weight:600;font-size:14px}
.nlkb{border:0;background:transparent;font-size:15px;padding:4px;cursor:pointer}.nsrc{margin:0 0 6px}`;
document.head.appendChild(stE);
/* ===== SELECT MANY FILES (admin PIN): tick files, then move / tab / pin / archive them all at once ===== */
var SELMODE=false,SEL={},LISTP=[],ONLYNEW=false;
function selPaths(){return Object.keys(SEL).filter(function(p){return fileOf(p)})}
function bulkBar(){var n=selPaths().length,ar=curCat==="__ar"||curTab==="arch";
 return'<div class="nbulk"><b>☑️ '+n+' selected</b><button type="button" class="edb" data-ren="bk:all">Select all here</button><button type="button" class="edb" data-ren="bk:none">Clear</button>'+
  (n?'<button type="button" class="edb" data-ren="bk:move">📂 Move to subject…</button><button type="button" class="edb" data-ren="bk:tab">🏷️ Add to tab…</button><button type="button" class="edb" data-ren="bk:pin">📌 Pin</button><button type="button" class="edb" data-ren="bk:arc">'+(ar?"↩ Take out of the Archive":"🗄️ Archive")+"</button>":"")+"</div>"}
function bulkRun(fn){var ps=selPaths(),pr=Promise.resolve(),t=document.createElement("div");t.className="nbtoast";document.body.appendChild(t);
 ps.forEach(function(p,i){pr=pr.then(function(){t.textContent="⏳ Saving "+(i+1)+" / "+ps.length+"…";var f=fileOf(p);if(!f)return;var pt=fn(f);return Object.keys(pt).length?metaSet(p,pt):0})});
 return pr.then(function(){t.remove();SEL={};render()},function(){t.remove();render()})}
function bulkAct(a){var op=a.slice(3),y=window.pageYOffset,n=selPaths().length;
 if(op==="all"){LISTP.forEach(function(p){SEL[p]=1});render();window.scrollTo(0,y);return}
 if(op==="none"){SEL={};render();window.scrollTo(0,y);return}
 if(!n)return;
 if(op==="pin"){bulkRun(function(){return{pin:1}});return}
 if(op==="arc"){var un=curCat==="__ar"||curTab==="arch";bulkRun(function(){return{ar:un?"":1}});return}
 if(op==="move"){modal('<b>📂 Move '+n+' file(s) to…</b>'+ALL.map(function(c){return'<button type="button" class="edb edwide" data-m="sj:'+c.id+'">'+c.icon+" "+esc(c.label)+"</button>"}).join("")+'<button type="button" class="edb edwide" data-m="sj:">✨ Automatic (from the file name)</button><div class="edfoot"><button type="button" class="s" data-m="x">Cancel</button></div>',function(a2,ov){ov.remove();var sj=a2.slice(3);bulkRun(function(){return{sj:sj}})});return}
 if(op==="tab"){var tl=allTags();modal('<b>🏷️ Add '+n+' file(s) to tab…</b>'+tl.map(function(t,i){return'<button type="button" class="edb edwide" data-m="tg:'+i+'">🏷️ '+esc(t)+"</button>"}).join("")+'<button type="button" class="edb edwide" data-m="new">➕ New tab…</button><div class="edfoot"><button type="button" class="s" data-m="x">Cancel</button></div>',function(a2,ov){var t=a2==="new"?cleanTag(prompt("Name of the new tab (for example: Question)")||""):tl[+a2.slice(3)];ov.remove();if(!t)return;bulkRun(function(f){return f.tg.indexOf(t)>=0?{}:{tg:f.tg.concat(t).join("|")}})});return}}
$("nList").addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-sel]");if(!b)return;e.preventDefault();var p=b.getAttribute("data-sel"),y=window.pageYOffset;if(SEL[p])delete SEL[p];else SEL[p]=1;render();window.scrollTo(0,y)});
var stB=document.createElement("style");stB.textContent=".nbulk{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 8px;padding:8px;border:2px solid var(--accent2,#8a4dff);border-radius:12px;position:sticky;top:0;z-index:25;background:var(--panel)}.nbulk b{flex:1 0 100%}.edwide{width:100%;text-align:left;padding:10px}.nfw.ndone{opacity:.55}.nsel{font-size:22px!important;width:36px!important;height:36px!important}.nbtoast{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:10010;background:#2b2540;color:#fff;padding:10px 16px;border-radius:99px;font-weight:700}";document.head.appendChild(stB);

// ----- VIEW: compact list (many file names at once) / detailed list. Everybody can switch; the choice is remembered on this phone -----
function viewBar(n){return'<div class="nview"><b>'+n+' file'+(n===1?"":"s")+'</b><span><button type="button" data-view="cmp" class="'+(VIEW==="cmp"?"on":"")+'">▦ Compact</button><button type="button" data-view="det" class="'+(VIEW==="det"?"on":"")+'">☰ Detailed</button></span></div>'}
$("nList").addEventListener("click",function(e){var t=e.target.closest&&e.target.closest("[data-view],[data-more]");if(!t)return;e.preventDefault();
 if(t.hasAttribute("data-more")){var w=t.closest(".nfw");if(w){var on=w.classList.toggle("open");t.textContent=on?"▴":"⋯"}return}
 var v=t.getAttribute("data-view");if(v===VIEW)return;VIEW=v;try{localStorage.setItem("notesView",v)}catch(x){}var y=window.pageYOffset;render();window.scrollTo(0,y)});

// ----- DRAG AND DROP (organize mode): drag a file by its ⠿ handle (or, with a mouse, by the row) -> subjects pop up on the LEFT, tabs + pin/archive on the RIGHT -> drop it -----
var DGP=null,DG=null,dgNoClick=0;
function dgToast(m){var t=document.createElement("div");t.className="nbtoast";t.textContent=m;document.body.appendChild(t);setTimeout(function(){t.remove()},1800)}
function dgBegin(e){
 var f=fileOf(DGP.p);if(!f){DGP=null;return}closeMenu();
 var paths=(SELMODE&&SEL[DGP.p])?selPaths():[DGP.p],tg=[];
 tagsOf(curCat).concat(allTags()).forEach(function(t){if(tg.indexOf(t)<0)tg.push(t)});   // tabs of this subject first
 var L='<div class="ndh">📂 Subject</div>'+ALL.map(function(c){return'<button type="button" class="ndt'+(c.id===f.c?" cur":"")+'" data-dz="sj:'+esc(c.id)+'"><i>'+c.icon+"</i> "+esc(c.label)+"</button>"}).join("")+'<button type="button" class="ndt" data-dz="sj:">✨ Automatic</button>',
 R='<div class="ndh">🏷️ Tab</div>'+tg.map(function(t,i){return'<button type="button" class="ndt'+(f.tg.indexOf(t)>=0?" cur":"")+'" data-dz="tg:'+i+'">🏷️ '+esc(t)+"</button>"}).join("")+'<button type="button" class="ndt" data-dz="newtab">➕ New tab…</button>'+(f.tg.length||paths.length>1?'<button type="button" class="ndt" data-dz="tgclear">✖ Clear tabs</button>':"")+
  '<div class="ndh">More</div><button type="button" class="ndt" data-dz="pin">📌 Pin</button><button type="button" class="ndt" data-dz="arc">'+(f.ar?"↩ Take out of the "+ARCHIVE.label:ARCHIVE.icon+" "+ARCHIVE.label)+"</button>";
 var l=document.createElement("div"),r=document.createElement("div"),g=document.createElement("div");
 l.className="ndz L";l.innerHTML=L;r.className="ndz R";r.innerHTML=R;g.className="ndghost";g.textContent=paths.length>1?"📄 "+paths.length+" files":"📄 "+f.nm;
 document.body.appendChild(l);document.body.appendChild(r);document.body.appendChild(g);document.body.classList.add("ndrag");
 DG={p:DGP.p,f:f,paths:paths,tg:tg,l:l,r:r,g:g,hot:null,again:0};dgMove(e)}
function dgMove(e){var g=DG.g;g.style.left=Math.min(innerWidth-120,e.clientX+14)+"px";g.style.top=(e.clientY+14)+"px";
 var el=document.elementFromPoint(e.clientX,e.clientY),t=(el&&el.closest)?el.closest(".ndt"):null;
 if(t!==DG.hot){if(DG.hot)DG.hot.classList.remove("hot");if(t){t.classList.add("hot");if(navigator.vibrate){try{navigator.vibrate(8)}catch(x){}}}DG.hot=t}}
function dgEnd(drop){var d=DG,a=(drop&&d.hot)?d.hot.getAttribute("data-dz"):null;
 d.l.remove();d.r.remove();d.g.remove();document.body.classList.remove("ndrag");DG=null;DGP=null;
 if(a!==null)dgDrop(d,a);else if(d.again)render()}
function dgDrop(d,a){var fn,msg,many=d.paths.length>1;
 if(a.indexOf("sj:")===0){var sj=a.slice(3);fn=function(){return{sj:sj}};msg=sj?"📂 Moved to "+labelOf(sj):"✨ Subject is automatic now"}
 else if(a.indexOf("tg:")===0||a==="newtab"){var t=a==="newtab"?cleanTag(prompt("Name of the new tab (for example: Question)")||""):d.tg[+a.slice(3)];if(!t){if(d.again)render();return}
  fn=function(f){return f.tg.indexOf(t)>=0?{}:{tg:f.tg.concat(t).join("|")}};msg="🏷️ Added to tab “"+t+"”"}
 else if(a==="tgclear"){fn=function(){return{tg:""}};msg="✖ Tabs cleared"}
 else if(a==="pin"){fn=function(){return{pin:1}};msg="📌 Pinned"}
 else if(a==="arc"){var un=!!d.f.ar;fn=function(){return{ar:un?"":1}};msg=un?"↩ Taken out of the "+ARCHIVE.label:ARCHIVE.icon+" Moved to the "+ARCHIVE.label}
 else{if(d.again)render();return}
 if(many){bulkRun(fn);return}
 var pt=fn(d.f);if(!Object.keys(pt).length){dgToast("Already there ✓");if(d.again)render();return}
 dgToast(msg);metaSet(d.p,pt)}
document.addEventListener("pointerdown",function(e){if(DG||!org()||(e.button!=null&&e.button>0))return;
 var h=e.target.closest&&e.target.closest("[data-dg]"),a=(!h&&e.pointerType==="mouse"&&e.target.closest)?e.target.closest(".nfw.org .nf[data-p]"):null,el=h||a;if(!el)return;
 var p=el.getAttribute(h?"data-dg":"data-p");if(!fileOf(p))return;DGP={p:p,x:e.clientX,y:e.clientY}},true);
document.addEventListener("pointermove",function(e){if(DG){e.preventDefault();dgMove(e);return}
 if(DGP&&Math.abs(e.clientX-DGP.x)+Math.abs(e.clientY-DGP.y)>6)dgBegin(e)},true);
document.addEventListener("pointerup",function(e){if(DG){dgNoClick=Date.now();dgEnd(true);return}DGP=null},true);
document.addEventListener("pointercancel",function(){if(DG)dgEnd(false);DGP=null},true);
window.addEventListener("click",function(e){if(Date.now()-dgNoClick<400){e.preventDefault();e.stopPropagation()}},true);   // letting go of a dragged row must not also open the file
document.addEventListener("dragstart",function(e){if(DGP||DG)e.preventDefault()},true);   // the browser's own link-dragging must not take over
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&DG)dgEnd(false)});
var stD=document.createElement("style");stD.textContent=
".nfd{position:absolute;left:8px;top:8px;z-index:2;width:30px;height:30px;padding:0;margin:0;border:0;border-radius:8px;background:var(--panel);color:var(--muted);font-size:18px;line-height:1;cursor:grab;box-shadow:0 1px 5px rgba(0,0,0,.25);touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}"+
".nfw.org .nf{padding-left:46px}.nft{display:none}"+
".nview{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 6px;font-size:12px;color:var(--muted)}.nview span{display:flex;gap:4px}.nview button{padding:5px 9px;border:1px solid var(--line);border-radius:99px;background:var(--panel);color:inherit;font:inherit;font-size:12px;font-weight:600;cursor:pointer;margin:0;box-shadow:none}.nview button.on{background:var(--accent);border-color:var(--accent);color:var(--onacc,#fff)}"+
".nflist.cmp{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:4px 6px;align-items:start}"+
".nflist.cmp .nfw{margin:0;padding:3px;border-width:1px;border-radius:10px}.nflist.cmp .nfw:last-child{margin:0}"+
".nflist.cmp .nf{padding:5px 36px 5px 8px;border-radius:7px}.nflist.cmp .nf:after{display:none}.nflist.cmp .nf b{font-size:13px;line-height:1.25}.nflist.cmp .nf small{display:none}.nflist.cmp.qs .nf small{display:block;font-size:10.5px}"+
".nflist.cmp .nft{display:flex;align-items:center;justify-content:center;position:absolute;right:5px;top:5px;z-index:2;width:28px;height:28px;padding:0;margin:0;border:1px solid var(--line);border-radius:50%;background:var(--panel);color:var(--text);font-size:16px;line-height:1;cursor:pointer;box-shadow:none}"+
".nflist.cmp .nfb{display:none}.nflist.cmp .nfw.open{grid-column:1/-1}.nflist.cmp .nfw.open .nfb{display:grid}.nflist.cmp .nfw.open .nf small{display:block}"+
".nflist.cmp .nfw.org .nf{padding-left:38px;padding-right:68px}.nflist.cmp .nfd{left:5px;top:5px;width:26px;height:26px;font-size:16px}.nflist.cmp .nfm{right:5px;top:5px;width:28px;height:28px;font-size:17px}.nflist.cmp .nfw.org .nft{right:38px}"+
".ndz{position:fixed;top:8px;bottom:8px;z-index:10005;width:min(36vw,160px);box-sizing:border-box;overflow-y:auto;padding:8px;border-radius:14px;background:color-mix(in srgb,var(--panel) 94%,transparent);border:2px dashed var(--accent2,#8a4dff);box-shadow:0 8px 28px rgba(0,0,0,.3);display:flex;flex-direction:column;gap:6px;touch-action:none;animation:ndin .15s ease-out}.ndz.L{left:6px}.ndz.R{right:6px}@keyframes ndin{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:none}}"+
".ndh{font-size:11px;font-weight:800;color:var(--muted);text-transform:uppercase;margin:2px 0 0}.ndt{padding:10px 8px;margin:0;border:2px solid var(--line);border-radius:12px;background:var(--panel);color:inherit;font:inherit;font-size:13px;font-weight:700;text-align:left;word-break:break-word;box-shadow:none;transition:transform .08s}.ndt i{font-style:normal}.ndt.cur{border-color:var(--accent)}.ndt.hot{background:var(--accent);border-color:var(--accent);color:var(--onacc,#fff);transform:scale(1.05)}"+
".ndghost{position:fixed;z-index:10010;pointer-events:none;max-width:230px;padding:8px 12px;border-radius:12px;background:var(--accent2,#8a4dff);color:#fff;font-weight:700;font-size:13px;box-shadow:0 6px 18px rgba(0,0,0,.35);transform:rotate(-2deg);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}body.ndrag{user-select:none;-webkit-user-select:none;cursor:grabbing}";
document.head.appendChild(stD);
function topicEditor(){edStart()}
syncSources();

function buildSyl(){   // front screen, under the Notes button: one button per topics block + your own shortcut buttons (edit: ⚙️ Edit buttons, admin only)
 var d=$("nSyl");if(!d){setTimeout(buildSyl,500);return}
 var o=org(),B=fbAll().filter(function(x){return !x.pn&&(o||!x.h)});
 if(!B.length&&!o){d.innerHTML="";return}
 d.innerHTML='<div class="nlab">📋 Topics (tap to open)'+(o?' <button type="button" class="nlkb" data-sc="edit">⚙️ Edit buttons</button>':"")+'</div><div class="nsylrow">'+B.map(function(x){return'<button type="button" class="nsylb'+(x.h?" nhid":"")+'"'+(x.fs?' style="font-size:'+x.fs+'px"':"")+(x.kind==="t"?' data-i="'+x.ix+'"':' data-sb="'+x.j+'"')+">"+esc((x.i?x.i+" ":"")+x.n)+(o?' <span class="npt" data-pt="'+esc(x.k)+'" title="Pin on the front page">📌</span>':"")+" <span>›</span></button>"}).join("")+"</div>";
 d.onclick=function(ev){var pt=ev.target.closest("[data-pt]");if(pt){ev.stopPropagation();togglePt(pt.getAttribute("data-pt"));return}if(ev.target.closest("[data-sc]")){scDlg();return}var b=ev.target.closest(".nsylb");if(!b)return;var sb=b.getAttribute("data-sb");if(sb!==null){var s0=fbList()[+sb];if(s0)openShortcut(s0);return}
  var I=window.NOTES_INFO||[],e=I[+b.getAttribute("data-i")];if(!e)return;var c=ALL.filter(function(x){return infoForCat(x.id).indexOf(e)>=0})[0];
  curCat=c?c.id:(curCat||CATS[0].id);curExtra=c?null:e;curTab=e.tab||"syl";curSub=-1;render();show(["sn"])}}
/* topics: an item is plain text, or {t:"Heading",sub:[items...]} - sub can hold more headings (any depth). Each depth has its own colour */
function tableHtml(e){var h=e.head||["Name","Time complexity"];
 return(e.note?'<div class="ntnote">'+esc(e.note)+"</div>":"")+'<div class="ntwrap"><table class="ntbl"><tr>'+h.map(function(x){return"<th>"+esc(x)+"</th>"}).join("")+"</tr>"+e.table.map(function(r){
  if(r&&!Array.isArray(r))return'<tr class="nth"><td colspan="'+h.length+'">'+esc(r.h)+"</td></tr>";
  return"<tr>"+r.map(function(c){return"<td>"+esc(c)+"</td>"}).join("")+"</tr>"}).join("")+"</table></div>"}
function bodyHtml(e){return e.table?tableHtml(e):"<ul>"+itemsHtml(e.items)+"</ul>"}
function itemsHtml(a,d){d=d||0;return(a||[]).map(function(t){if(t&&typeof t==="object")return'<li class="ntp ntd'+Math.min(d,2)+'"><span class="ntt">'+esc(t.t||"")+"</span>"+((t.sub&&t.sub.length)?'<ul class="nsb">'+itemsHtml(t.sub,d+1)+"</ul>":"")+"</li>";return"<li>"+esc(t)+"</li>"}).join("")}
/* small copy button for topics: copies the topics as plain text (title, headings, indented items). */
function itemsTxt(a,d){d=d||0;var p=new Array(d+1).join("  ");return(a||[]).map(function(t){if(t&&typeof t==="object")return p+(t.t||"")+((t.sub&&t.sub.length)?"\n"+itemsTxt(t.sub,d+1):"");return p+"- "+t}).join("\n")}
function infoTxt(e){var b=e.table?e.table.map(function(r){return Array.isArray(r)?r.join(": "):(r&&r.h)||""}).join("\n"):itemsTxt(e.items);return(e.title||"")+"\n"+(e.note?e.note+"\n":"")+b}
function cpBtn(attr){return'<button type="button" class="ncp" '+attr+' title="Copy" aria-label="Copy topics">📋 Copy</button>'}
function cpText(txt){if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(txt);return new Promise(function(ok,no){var ta=document.createElement("textarea");ta.value=txt;ta.style.cssText="position:fixed;left:-999px;top:0;opacity:0";document.body.appendChild(ta);ta.focus();ta.select();try{document.execCommand("copy")?ok():no()}catch(x){no(x)}ta.remove()})}
document.addEventListener("click",function(ev){var b=ev.target.closest&&ev.target.closest(".ncp");if(!b)return;ev.stopPropagation();ev.preventDefault();   // capture phase: the tap must not also open/close the panel or change the list
 var I=window.NOTES_INFO||[],list=b.hasAttribute("data-cpv")?(window.__nvInf||[]):[I[+b.getAttribute("data-cpi")]].filter(Boolean);
 cpText(list.map(infoTxt).join("\n\n")).then(function(){b.textContent="✅ Copied"},function(){b.textContent="⚠️ Failed"}).then(function(){setTimeout(function(){b.textContent="📋 Copy"},1300)})},true);
var stC=document.createElement("style");stC.textContent=".ncp{float:right;margin:0 0 0 8px;padding:1px 8px;font-size:12px;white-space:nowrap;line-height:1.4;border:1px solid var(--accent2,#8a4dff);border-radius:8px;background:transparent;color:inherit;cursor:pointer;opacity:.75}.ncp:hover,.ncp:active{opacity:1}.nvit .ncp{float:none;margin:0;border-color:rgba(255,255,255,.5);color:#fff}";document.head.appendChild(stC);
var stI=document.createElement("style");stI.textContent=".ntp{list-style:none;margin:0}.ntd0{margin:14px 0 4px -18px;padding-top:10px;border-top:1px solid color-mix(in srgb,var(--accent2,#8a4dff) 30%,transparent)}ul>.ntd0:first-child{margin-top:2px;padding-top:0;border-top:0}.ntt{font-weight:700}.ntd0>.ntt{color:var(--accent2,#8a4dff);font-size:1.04em}.ntd1>.ntt{color:#d6339a}.ntd2>.ntt{color:#0a8f7a}.ntd1,.ntd2{margin-top:6px}.nsb{list-style:none;margin:3px 0 2px 3px!important;padding-left:14px!important;border-left:2px solid color-mix(in srgb,var(--accent2,#8a4dff) 35%,transparent)}.nsb .nsb{border-left-color:rgba(214,51,154,.45)}.nsb li{font-size:.95em;padding:1px 0}.nsb li:before{content:'\\203A';color:#ff69b4;font-weight:700;margin-right:7px}.nsb .ntp:before{content:none}.nvib .ntd0{border-top-color:rgba(255,255,255,.25)}.nvib .ntd0>.ntt{color:#c9b3ff}.nvib .ntd1>.ntt{color:#ffb3e1}.nvib .ntd2>.ntt{color:#8fe8d4}.nvib .nsb{border-left-color:rgba(201,179,255,.45)}.nvib .nsb .nsb{border-left-color:rgba(255,179,225,.5)}.nvnav{position:absolute;inset:0;pointer-events:none;z-index:5}.nvpg{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);background:rgba(43,37,64,.92);border:2px solid var(--accent3,#ff9acb);color:#fff;padding:4px 14px;border-radius:99px;font-size:15px;font-weight:700;pointer-events:auto;cursor:pointer;transition:transform .15s,background .15s}.nvpg.nvbig{transform:translateX(-50%) scale(1.25);background:linear-gradient(135deg,#ff86bd,var(--accent2,#8a4dff))}.nvtr{position:absolute;right:0;width:30px;pointer-events:none}.nvth{position:absolute;right:0;width:30px;height:60px;pointer-events:auto;touch-action:none;opacity:.4;transition:opacity .25s}.nvth.on{opacity:1}.nvth{background:url('data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20viewBox%3D%270%200%2030%2060%27%3E%3Cdefs%3E%3ClinearGradient%20id%3D%27g%27%20x1%3D%270%27%20y1%3D%270%27%20x2%3D%270%27%20y2%3D%271%27%3E%3Cstop%20offset%3D%270%27%20stop-color%3D%27%23ff9acb%27%2F%3E%3Cstop%20offset%3D%271%27%20stop-color%3D%27%23b58cff%27%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Cpath%20d%3D%27M4%2012%20L5%201%20L14%208%20Z%27%20fill%3D%27url%28%23g%29%27%20stroke%3D%27%23fff%27%20stroke-width%3D%271.5%27%20stroke-linejoin%3D%27round%27%2F%3E%3Cpath%20d%3D%27M26%2012%20L25%201%20L16%208%20Z%27%20fill%3D%27url%28%23g%29%27%20stroke%3D%27%23fff%27%20stroke-width%3D%271.5%27%20stroke-linejoin%3D%27round%27%2F%3E%3Crect%20x%3D%272%27%20y%3D%276%27%20width%3D%2726%27%20height%3D%2752%27%20rx%3D%2713%27%20fill%3D%27url%28%23g%29%27%20stroke%3D%27%23fff%27%20stroke-width%3D%272%27%2F%3E%3Cpath%20d%3D%27M7%2010.5%20L7.6%205%20L12%208.4%20Z%27%20fill%3D%27%23ffd1e6%27%2F%3E%3Cpath%20d%3D%27M23%2010.5%20L22.4%205%20L18%208.4%20Z%27%20fill%3D%27%23ffd1e6%27%2F%3E%3Cellipse%20cx%3D%2710%27%20cy%3D%2725%27%20rx%3D%272.2%27%20ry%3D%273%27%20fill%3D%27%234a2c5a%27%2F%3E%3Cellipse%20cx%3D%2720%27%20cy%3D%2725%27%20rx%3D%272.2%27%20ry%3D%273%27%20fill%3D%27%234a2c5a%27%2F%3E%3Ccircle%20cx%3D%279.3%27%20cy%3D%2723.8%27%20r%3D%27.9%27%20fill%3D%27%23fff%27%2F%3E%3Ccircle%20cx%3D%2719.3%27%20cy%3D%2723.8%27%20r%3D%27.9%27%20fill%3D%27%23fff%27%2F%3E%3Cellipse%20cx%3D%276.3%27%20cy%3D%2731.5%27%20rx%3D%273%27%20ry%3D%272%27%20fill%3D%27%23ff5fa8%27%20opacity%3D%27.6%27%2F%3E%3Cellipse%20cx%3D%2723.7%27%20cy%3D%2731.5%27%20rx%3D%273%27%20ry%3D%272%27%20fill%3D%27%23ff5fa8%27%20opacity%3D%27.6%27%2F%3E%3Cpath%20d%3D%27M12%2031%20Q13.5%2034%2015%2031%20Q16.5%2034%2018%2031%27%20fill%3D%27none%27%20stroke%3D%27%234a2c5a%27%20stroke-width%3D%271.3%27%20stroke-linecap%3D%27round%27%2F%3E%3Cpath%20d%3D%27M15%2051%20C9%2047.5%209%2042%2012%2041.5%20C13.5%2041.3%2014.6%2042.2%2015%2043.2%20C15.4%2042.2%2016.5%2041.3%2018%2041.5%20C21%2042%2021%2047.5%2015%2051%20Z%27%20fill%3D%27%23fff%27%20opacity%3D%27.92%27%2F%3E%3C%2Fsvg%3E') no-repeat center/contain;filter:drop-shadow(0 2px 6px color-mix(in srgb,var(--accent3,#ff69b4) 60%,transparent));transition:opacity .25s,transform .2s}.nvth:hover{opacity:1;transform:scale(1.08)}.nvth.on{animation:nvwig .5s ease-in-out infinite alternate}@keyframes nvwig{from{transform:rotate(-7deg)}to{transform:rotate(7deg)}}.nvth:after,.nvth:before{content:none!important}.nvtr:before{content:'';position:absolute;right:10px;top:0;bottom:0;width:10px;border-radius:99px;background:color-mix(in srgb,var(--accent3,#ff9acb) 16%,transparent)}.nvb::-webkit-scrollbar:vertical{width:0}.nvb::-webkit-scrollbar:horizontal{height:12px}.nvb::-webkit-scrollbar-track{background:color-mix(in srgb,var(--accent3,#ff9acb) 10%,transparent)}.nvb::-webkit-scrollbar-thumb{background:linear-gradient(90deg,var(--accent3,#ff9acb),#b58cff);border-radius:99px;border:2px solid #1b1b1b}.nvb::-webkit-scrollbar-corner{background:transparent}";document.head.appendChild(stI);
/* mobile fix: bigger Topics panel in the viewer. Portrait: opens tall. Landscape: opens as a left column using the full height. */
var stM=document.createElement("style");stM.textContent=".nvinfo{font-size:16px;line-height:1.5}@media (orientation:portrait){.nv:has(.nvinfo.open) .nvinfo{flex:1;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;border-bottom:0}.nv:has(.nvinfo.open) .nvb,.nv:has(.nvinfo.open) .nvnav{display:none!important}.nvinfo.open .nvib{max-height:none;overflow:visible}.nvinfo.open .nvit{position:sticky;top:-8px;background:#2b2540;padding:6px 0;margin-top:-8px}}@media (orientation:landscape) and (max-height:600px){.nv{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto minmax(0,1fr)}.nvh{grid-column:1/-1;grid-row:1}.nvinfo{grid-column:1/-1;grid-row:2}.nvb{grid-column:1/-1;grid-row:3;min-height:0}.nv:has(.nvinfo.open){grid-template-columns:42% minmax(0,1fr)}.nv:has(.nvinfo.open) .nvinfo{grid-column:1;grid-row:2/4;overflow:auto;-webkit-overflow-scrolling:touch;border-bottom:0;border-right:1px solid #444}.nv:has(.nvinfo.open) .nvb{grid-column:2;grid-row:2/4}.nvinfo.open .nvib{max-height:none;overflow:visible}}";document.head.appendChild(stM);
var stN=document.createElement("style");stN.textContent="@media (orientation:portrait){.nwrap{flex-direction:column;gap:8px}.ncats{flex:none;width:100%;flex-direction:row;gap:5px;overflow-x:auto;-webkit-overflow-scrolling:touch;padding-bottom:4px}.ncat{flex:1 1 0;min-width:0;white-space:nowrap;padding:7px 2px;display:flex;flex-direction:column;align-items:center;gap:1px;text-align:center;font-size:12px;line-height:1.25}.ncat .nci{font-size:17px;line-height:1.2}.ncat small{font-size:10px}.nlist{width:100%;max-height:none;overflow:visible}}";document.head.appendChild(stN);var stM=document.createElement("style");stM.textContent=".ncats .ncat.ncmore{flex:0 0 auto;min-width:0;padding:7px 14px;font-size:20px;line-height:1;text-align:center;align-self:flex-start}.nty{display:inline-block;margin-left:4px;padding:0 5px;border-radius:6px;background:rgba(128,128,128,.22);font-size:.72em;font-weight:700;opacity:1;vertical-align:middle}.edh{cursor:grab;touch-action:none;padding:4px 8px;font-size:18px;user-select:none}.edor span{flex:1}.edor.edrag{opacity:.6;outline:2px dashed var(--accent);border-radius:8px}.nhid{opacity:.5}.npg{position:relative;margin:10px 0 8px;padding:6px 8px 6px;border:2px solid var(--accent,#d8a0c8);border-radius:16px;background:rgba(255,255,255,.35)}.npg .npw{margin:0}.npgh{position:static;display:block;max-width:100%;margin:0 0 4px;padding:1px 9px;border-radius:10px;background:var(--accent,#d8a0c8);color:var(--onacc,#fff);font-size:11.5px;font-weight:700;line-height:1.3;white-space:normal;overflow-wrap:anywhere;text-align:left;box-shadow:0 2px 6px rgba(0,0,0,.12)}.nnote{margin:0 0 8px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--panel)}.nnote b{display:block;margin-bottom:3px}.nnb{white-space:pre-wrap;word-break:break-word;font-size:14px}.nnb a{color:var(--accent2,#8a4dff);text-decoration:underline}.nnc{display:flex;gap:6px;margin-top:6px;flex-wrap:wrap}";stM.textContent+="\n@media (orientation:portrait){\n .ncats{flex-wrap:wrap;overflow:visible;gap:6px;padding-bottom:0}\n .ncats .ncat{flex:0 0 auto;flex-direction:row;align-items:center;gap:5px;padding:6px 11px;font-size:13px;line-height:1.2;border-radius:999px;text-align:left}\n .ncats .ncat .nci{font-size:15px;line-height:1}.ncats .ncat small{font-size:11px}\n .ncats .ncat.ncmore{padding:4px 13px}\n}\n/* tabs inside a subject: plain underlined tabs (not boxes) so they do not look like the subject buttons */\n.ntabs{gap:2px;border-bottom:1px solid var(--line);margin:0 0 10px}\n.ntabs button{flex:0 1 auto;min-width:0;padding:7px 10px;font-size:13px;border:0;border-bottom:3px solid transparent;border-radius:8px 8px 0 0;background:none}\n.ntabs button.on{background:none;color:inherit;border-bottom-color:var(--accent)}\n/* organize toolbar: small dashed pills */\n.norgbar{display:flex;gap:5px;flex-wrap:wrap;margin:0 0 10px;padding:6px;border:1px dashed var(--line);border-radius:12px}\n.norgbar .s,.norgbar .edb{width:auto;margin:0;padding:4px 10px;font-size:12px;font-weight:600;border-radius:999px;box-shadow:none;background:transparent;border:1px solid var(--line);color:inherit}\n";document.head.appendChild(stM);
var stS=document.createElement("style");stS.textContent="@media (orientation:landscape){.nwrap{align-items:stretch}.nlist{max-height:none;overflow:visible}}@media (orientation:landscape){#sn:not(.hidden){display:grid;grid-template-columns:30% minmax(0,1fr);column-gap:10px;align-items:stretch}#sn>*{grid-column:1/-1}#sn .nwrap{display:contents}#sn .ncats{grid-column:1;width:auto;flex:none;margin-top:10px}#sn .nlist{grid-column:2;margin-top:10px}}.nhead{display:contents}.nhead button{position:sticky;top:8px;z-index:20;justify-self:start;width:auto;margin:0 10px 6px 0;box-shadow:0 2px 8px rgba(0,0,0,.2)}@media (max-width:900px){.nsb{padding-left:8px!important;margin-left:0!important}.nsb li:before{margin-right:4px}.ntd1,.ntd2{margin-top:4px}}";document.head.appendChild(stS);   // phones: tall topics list + less nesting indent

function infoFor(p){return(window.NOTES_INFO||[]).filter(function(e){return e.keys&&e.keys.length&&rx(e.keys).test(p)})}
/* used by the bear quiz (kawaii-extras.js): which topics are open right now? viewer open = that note's topics; Notes screen open = the chosen subject's topics; else null */
window.__notesOpen=function(){if(vOv&&!vOv.classList.contains("hidden"))return{viewer:true,blocks:window.__nvInf||[],label:($("nvT")||{}).textContent||""};
 var sn=$("sn");if(sn&&!sn.classList.contains("hidden")&&curCat){var ci=infoForCat(curCat);if(curExtra&&ci.indexOf(curExtra)<0)ci=[curExtra].concat(ci);var c=ALL.filter(function(x){return x.id===curCat})[0];return{blocks:ci,label:c?c.label:""}}return null};
var stL=document.createElement("style");stL.textContent=".nsrch{width:100%;box-sizing:border-box;margin:10px 0 0;padding:11px 14px;border:2px solid var(--line);border-radius:14px;background:var(--panel);color:inherit;font:inherit;font-size:15px;outline:0}.nsrch:focus{border-color:var(--accent2,#8a4dff)}.nvld .nvgo{display:none!important}.ldsc2{width:100%;max-width:1300px;margin:0 auto;flex:none}.ldsc2 svg{display:block}.nv .nvld{justify-content:center;box-sizing:border-box;min-height:calc(100vh - 120px);min-height:calc(100dvh - 120px);padding:0 0 13vh}.nv .nvld .tx{font-size:clamp(19px,3.6vmin,36px);margin-top:14px}.nvld{display:flex;flex-direction:column;align-items:center;gap:6px;padding:48px 16px;color:#fff;text-align:center}.nvld .bb{font-size:56px;line-height:1;animation:nvhp .7s ease-in-out infinite}.nvld .sh{width:36px;height:7px;border-radius:50%;background:rgba(255,255,255,.28);animation:nvsh .7s ease-in-out infinite}.nvld .tx{font-weight:700;font-size:18px;margin-top:10px}.nvld .d{animation:nvdt 1.2s infinite}.nvld .d:nth-child(2){animation-delay:.2s}.nvld .d:nth-child(3){animation-delay:.4s}.nvld .sp{letter-spacing:6px;animation:nvsp 1.6s ease-in-out infinite}.nvld small{opacity:.6;font-size:12px}@keyframes nvhp{0%,100%{transform:translateY(0) rotate(-6deg)}50%{transform:translateY(-22px) rotate(6deg)}}@keyframes nvsh{0%,100%{transform:scale(1)}50%{transform:scale(.55);opacity:.5}}@keyframes nvdt{0%,60%,100%{opacity:.2}30%{opacity:1}}@keyframes nvsp{0%,100%{opacity:.35}50%{opacity:1}}";document.head.appendChild(stL);
var stO=document.createElement("style");stO.textContent=".nv .nvinfo.open{position:absolute!important;left:0;right:0;z-index:5;max-height:60vh!important;overflow:auto!important;flex:none!important;border:0!important;border-bottom:3px solid var(--accent2,#8a4dff)!important;box-shadow:0 14px 28px rgba(0,0,0,.55)}.nv:has(.nvinfo.open){grid-template-columns:minmax(0,1fr)!important}.nv:has(.nvinfo.open) .nvb{display:block!important;grid-column:1/-1!important;grid-row:3!important}.nvinfo.open .nvib{max-height:none!important}";document.head.appendChild(stO);   // Topics: opens as a drop-down OVER the file (never squeezes it into a left column)
/* ===== study buddy: tiny bear at the bottom-left edge of the viewer. No timer. Cheers at 25% / 60% / the end, tap it for a cute message. ===== */
var budSeen={},budT=0,BUD_MSG=["Study time! 📖","Drink some water 💧","You're doing great 🌸","One page at a time 🌷","Stretch a little 🧘","I'm proud of you 🧸"];
var stB=document.createElement("style");stB.textContent=".nvbud{position:absolute;left:4px;bottom:4px;z-index:6;display:flex;align-items:center;gap:4px;pointer-events:none}.nvbe{position:relative;pointer-events:auto;cursor:pointer;font-size:20px;line-height:1;width:30px;height:30px;display:flex;align-items:center;justify-content:center;border-radius:50%;background:rgba(43,37,64,.75);animation:nvbr 3.2s ease-in-out infinite;-webkit-tap-highlight-color:transparent}.nvbe.hop{animation:nvbh .6s ease}.nvbm{font-size:12px;line-height:1.3;max-width:58vw;padding:4px 9px;border-radius:12px;background:#fff;color:#3a2b5c;opacity:0;transform:translateX(-6px);transition:opacity .25s,transform .25s}.nvbm.on{opacity:1;transform:none}@keyframes nvbr{0%,100%{transform:scale(1)}50%{transform:scale(1.07)}}@keyframes nvbh{0%,100%{transform:translateY(0)}30%{transform:translateY(-9px)}60%{transform:translateY(0)}80%{transform:translateY(-3px)}}@media (min-width:700px){.nvbe{font-size:26px;width:38px;height:38px}.nvbm{font-size:14px}}";document.head.appendChild(stB);
function budSay(t,hop){var m=$("nvBm"),e=$("nvBe");if(!m)return;m.textContent=t;m.classList.add("on");clearTimeout(budT);budT=setTimeout(function(){m.classList.remove("on")},3200);
 if(hop){e.classList.remove("hop");void e.offsetWidth;e.classList.add("hop")}}
function budWatch(vb){var bq=0;vb.addEventListener("scroll",function(){if(bq)return;bq=setTimeout(function(){bq=0;bw()},300)},{passive:true});function bw(){var max=vb.scrollHeight-vb.clientHeight;if(max<300)return;var p=vb.scrollTop/max;
 if(p>=.98&&!budSeen.e){budSeen.e=1;budSay("You finished it! 🎉",1)}else if(p>=.6&&!budSeen.m){budSeen.m=1;budSay("Over halfway! 🌷",1)}else if(p>=.25&&!budSeen.q){budSeen.q=1;budSay("Nice start 🍀",1)}}}
function viewer(){if(vOv)return vOv;vOv=document.createElement("div");vOv.className="nv hidden";
 vOv.innerHTML='<div class="nvh"><button type="button" id="nvX">✕<span class="nl"> Close</span></button><span id="nvT"></span><button type="button" id="nvS" data-star="">☆<span class="nl"> Save</span></button><button type="button" id="nvMore" aria-label="More" title="More">⋮</button><button type="button" id="nvF">⛶<span class="nl"> Full screen</span></button><button type="button" id="nvM">➖</button><button type="button" id="nvP">➕</button><a id="nvOp" class="nvopen" role="button" style="display:none"></a><span style="display:none"><a id="nvO" target="_blank" rel="noopener"></a></span><a id="nvD" download><svg class="nvic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v10m0 0-4-4m4 4 4-4M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="nl">Download</span></a></div><div class="nvinfo hidden" id="nvInfo"></div><div class="nvb" id="nvB"></div><div class="nvnav" id="nvNav" style="display:none"><div class="nvtr" id="nvTr"><div class="nvth" id="nvTh"></div></div><div class="nvpg" id="nvPg"></div></div>';
 vOv.querySelector("#nvInfo").onclick=function(){this.classList.toggle("open")};
(function(){var h=vOv.querySelector(".nvh"),m=vOv.querySelector("#nvMore"),t=vOv.querySelector("#nvT"),sh=document.createElement("button");
sh.type="button";sh.id="nvSh";sh.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" style="vertical-align:-4px"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4.2M8.6 13.4l6.8 4.2"/></svg><span class="nl"> Share</span>';
sh.onclick=function(){var id=(/^D\/([\w-]+)/.exec(window.__nvCur||"")||[])[1];window.__shareLink(id?window.__fileLink(id):location.href,t.textContent)};
h.insertBefore(sh,m);
var c=document.createElement("style");c.textContent=".nv .nvh #nvSh{display:none}.nv .nvh.roomy #nvSh{display:inline-block}.nv .nvh.roomy #nvS{display:inline-block!important}.nv .nvh.roomy #nvMore{display:none!important}";document.head.appendChild(c);

var busy=0;function fit(){if(busy||!h.clientWidth)return;busy=1;h.classList.add("roomy");if(h.scrollWidth>h.clientWidth+1||t.clientWidth<70)h.classList.remove("roomy");requestAnimationFrame(function(){busy=0})}
if(window.ResizeObserver)new ResizeObserver(fit).observe(h);if(window.MutationObserver)new MutationObserver(function(){setTimeout(fit,50)}).observe(t,{childList:true,characterData:true,subtree:true});window.addEventListener("resize",fit)})();
 (function(){var mb=vOv.querySelector("#nvMore");
  function toast(m){var t=document.createElement("div");t.textContent=m;t.style.cssText="position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:100000;background:#222;color:#fff;padding:9px 16px;border-radius:12px;font:600 14px system-ui,sans-serif;max-width:90vw;text-align:center";document.body.appendChild(t);setTimeout(function(){t.remove()},2600)}
  window.__toast=toast;
  window.__shareLink=async function(url,title){if(navigator.share){try{await navigator.share({title:title||"Notes",url:url});return}catch(e){if(e&&e.name==="AbortError")return}}
   try{await navigator.clipboard.writeText(url);toast("Link copied ✓")}catch(e){prompt("Copy this link",url)}};
  window.__fileLink=function(id){return location.origin+location.pathname+"?nf="+encodeURIComponent(id)};
  mb.onclick=function(e){e.stopPropagation();var old=document.getElementById("nvMenu2");if(old){old.remove();return}
   var m=document.createElement("div");m.id="nvMenu2";var r=mb.getBoundingClientRect(),st=vOv.querySelector("#nvS");
   m.style.cssText="position:fixed;z-index:100001;top:"+(r.bottom+4)+"px;right:8px;background:var(--panel,#fff);color:var(--text,#000);border:1.5px solid var(--line,#999);border-radius:12px;box-shadow:0 6px 20px rgba(0,0,0,.35);padding:4px;min-width:170px";
   m.innerHTML='<button type="button" data-k="s">'+(st&&/★/.test(st.textContent)?"★ Saved (tap to remove)":"☆ Save")+'</button><button type="button" data-k="sh"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" style="vertical-align:-4px;flex:none"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4.2M8.6 13.4l6.8 4.2"/></svg> Share link</button>';
   [].forEach.call(m.querySelectorAll("button"),function(b){b.style.cssText="display:block;width:100%;text-align:left;margin:0;padding:10px 12px;border:0;background:none;color:inherit;font:600 15px system-ui,sans-serif;cursor:pointer;border-radius:8px;box-shadow:none"});
   m.onclick=function(ev){var b=ev.target.closest("button");if(!b)return;m.remove();if(b.getAttribute("data-k")==="s"){if(st)st.click()}else{var id=(/^D\/([\w-]+)/.exec(window.__nvCur||"")||[])[1];window.__shareLink(id?window.__fileLink(id):location.origin+location.pathname,vOv.querySelector("#nvT").textContent)}};
   document.body.appendChild(m);setTimeout(function(){document.addEventListener("click",function(){m.remove()},{once:true})},0)};
  var dl=vOv.querySelector("#nvD");if(dl)dl.addEventListener("click",function(e){
  // Android inside Messenger: give the download to Chrome (Messenger asks "leave app?"), because downloading in here often does nothing
  if(window.IAB&&!(window.APP&&window.APP.IOS)&&/Android/i.test(navigator.userAgent)){var m=/[?&]id=([\w-]+)/.exec(dl.href)||/^D\/([\w-]+)/.exec(window.__nvCur||"");
    if(m){e.preventDefault();var u="drive.google.com/uc?export=download&id="+m[1];location.href="intent://"+u+"#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url="+encodeURIComponent("https://"+u)+";end";return}}
  if(window.IAB&&window.iabSheet)setTimeout(window.iabSheet,1500);else if(window.IAB)toast("Downloads can fail inside Messenger. Tap ⋮ and open in your browser, then try again.")});
 })();
 vOv.insertAdjacentHTML("beforeend",'<div class="nvbud"><span class="nvbe" id="nvBe">🧸</span><span class="nvbm" id="nvBm"></span></div>');
 vOv.querySelector("#nvBe").onclick=function(){budSay((window.bearPick&&window.bearPick("study"))||BUD_MSG[Math.floor(Math.random()*BUD_MSG.length)],1)};
 vOv.insertAdjacentHTML("beforeend",'<button type="button" id="nvTab" aria-label="Show the top bar">\u25BE</button>');vOv.querySelector("#nvTab").onclick=function(){if(hdrShow)hdrShow()};
 vOv.querySelector("#nvBe").insertAdjacentHTML("afterend",'<span class="askb" id="nvAsk" role="button" title="Chat with the AI bear">💬 Ask AI</span>');vOv.querySelector("#nvAsk").onclick=function(e){e.stopPropagation();if(window.__askOpen)window.__askOpen()};   /* tiny ask badge on the viewer bear */
 document.body.appendChild(vOv);
 $("nvX").onclick=function(){if(rsFlush){rsFlush();rsFlush=null}embOff();try{if(document.fullscreenElement)document.exitFullscreen().catch(function(){})}catch(x){}$("nvNav").style.display="none";$("nvInfo").className="nvinfo hidden";vTok++;if(vIO)vIO.disconnect();document.documentElement.style.overflow="";vOv.classList.add("hidden");$("nvB").innerHTML="";if(window.__urlRefresh)setTimeout(window.__urlRefresh,0)};
 var vb=$("nvB"),pz=null;budWatch(vb);
 function zoomTo(z,mx,my){var i=$("nvI");if(!i)return;var br=vb.getBoundingClientRect(),cx=br.left+mx,cy=br.top+my,h=i.getBoundingClientRect(),fx=(cx-h.left)/h.width,fy=(cy-h.top)/h.height;   // the point under your fingers stays under your fingers
  vZ=Math.max(.3,Math.min(3,z));i.style.setProperty("--z",vZ);var n=i.getBoundingClientRect();vb.scrollLeft+=n.left+fx*n.width-cx;vb.scrollTop+=n.top+fy*n.height-cy}
 function zoom(f){if($("nvE")){embZoom(f);return}zoomTo(vZ*f,vb.clientWidth/2,vb.clientHeight/2)}   // keeps the middle of the screen in place
 function dist(t){return Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)}
 /* pinch: while two fingers are down the page is moved/scaled with a GPU transform (smooth, follows your fingers: zoom + two-finger drag); real size is applied once when you lift */
 function pzDraw(){var p=pz;if(!p)return;p.raf=0;p.i.style.transform="translate("+(p.cx-p.h.left-p.s*(p.mx-p.h.left))+"px,"+(p.cy-p.h.top-p.s*(p.my-p.h.top))+"px) scale("+p.s+")"}
 function pzEnd(e){var p=pz;if(!p||(e.touches&&e.touches.length>=2))return;pz=null;if(p.raf)cancelAnimationFrame(p.raf);var i=p.i,fx=(p.mx-p.h.left)/p.h.width,fy=(p.my-p.h.top)/p.h.height;
  i.style.transform="";i.style.willChange="";vb.style.overflow="";vb.__pin=0;if(vb.__sc)vb.__sc();
  vZ=Math.max(.3,Math.min(3,p.z*p.s));i.style.setProperty("--z",vZ);var n=i.getBoundingClientRect();
  vb.scrollLeft+=n.left+fx*n.width-p.cx;vb.scrollTop+=n.top+fy*n.height-p.cy}
 vb.addEventListener("touchstart",function(e){if(e.touches.length!==2||pz)return;var i=$("nvI");if(!i)return;var t=e.touches,mx=(t[0].clientX+t[1].clientX)/2,my=(t[0].clientY+t[1].clientY)/2;
  pz={i:i,d:dist(t),z:vZ,s:1,mx:mx,my:my,cx:mx,cy:my,h:i.getBoundingClientRect(),raf:0};vb.__pin=1;document.querySelectorAll("#nvI .nvp").forEach(function(d){if(d.__task){try{d.__task.cancel()}catch(x){}}});vb.style.overflow="hidden";i.style.transformOrigin="0 0";i.style.willChange="transform"},{passive:true});   // overflow hidden = the browser can't scroll by itself while you pinch
 vb.addEventListener("touchmove",function(e){if(!pz||e.touches.length!==2)return;e.preventDefault();var t=e.touches;
  pz.s=Math.max(.3/pz.z,Math.min(3/pz.z,dist(t)/pz.d));pz.cx=(t[0].clientX+t[1].clientX)/2;pz.cy=(t[0].clientY+t[1].clientY)/2;if(!pz.raf)pz.raf=requestAnimationFrame(pzDraw)},{passive:false});
 vb.addEventListener("touchend",pzEnd);vb.addEventListener("touchcancel",pzEnd);
 vb.addEventListener("wheel",function(e){if(!e.ctrlKey)return;e.preventDefault();var r=vb.getBoundingClientRect();zoomTo(vZ*Math.exp(-e.deltaY/300),e.clientX-r.left,e.clientY-r.top)},{passive:false});
 function fsLab(){var x=!!document.fullscreenElement,f=$("nvF");if(x)f.setAttribute("data-fs","1");else f.removeAttribute("data-fs");f.innerHTML="⛶"+'<span class="nl">'+(x?" Exit full screen":" Full screen")+"</span>"}
 $("nvF").onclick=function(){try{if(document.fullscreenElement)document.exitFullscreen();else if($("nvEf")){var fr=$("nvEf"),rq=fr.requestFullscreen||fr.webkitRequestFullscreen;if(rq)rq.call(fr);else goFS()}else goFS()}catch(x){}};
 document.addEventListener("fullscreenchange",fsLab);if(!document.fullscreenEnabled)$("nvF").style.display="none";fsLab();
 $("nvM").onclick=function(){zoom(1/1.25)};$("nvP").onclick=function(){zoom(1.25)};
 document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!vOv.classList.contains("hidden"))$("nvX").click()});
 return vOv}
var vIO=null,vDoc=null,hdrShow=null;
var stP=document.createElement("style");stP.textContent=".nvth{filter:none}.nvth.on{animation:none}.nvbe{animation:none}.nvbe.hop{animation:nvbh .6s ease}.nvb{overflow-anchor:none}@media (max-width:560px){.nvh{flex-wrap:wrap;gap:4px;padding:6px}.nvh button,.nvh a{padding:6px 8px;font-size:12px;white-space:nowrap;border-radius:8px}.nvh span{order:9;flex:1 1 100%;font-size:11px;opacity:.85;text-align:center}}@media (max-width:350px){.nvh button,.nvh a{padding:5px 6px;font-size:11px}}.nvp{margin:0 0 .5%}";document.head.appendChild(stP);
var stH=document.createElement("style");stH.textContent="@media (max-width:560px){.nv .nvh{flex-wrap:nowrap!important;gap:2px!important;padding:3px 4px!important}.nv .nvh button,.nv .nvh a{padding:3px 6px!important;font-size:17px!important;line-height:1.1!important;min-width:0;text-align:center;white-space:nowrap}.nv .nvh .nl{display:block!important;font-size:9.5px!important;font-weight:600;line-height:1.1;margin-top:1px}.nv .nvh #nvT{order:0!important;flex:1 1 auto!important;min-width:0;font-size:11px!important;text-align:left!important;opacity:.85;padding:0 3px}.nv .nvh #nvOp[title=\"Open in Drive\"] .nl{font-size:0!important}.nv .nvh #nvOp[title=\"Open in Drive\"] .nl::after{content:\"Drive\";font-size:9.5px}.nv .nvh #nvF[data-fs] .nl{font-size:0!important}.nv .nvh #nvF[data-fs] .nl::after{content:\"Exit full\";font-size:9.5px}}@media (max-width:329px){.nv .nvh .nl,.nv .nvh #nvOp[title=\"Open in Drive\"] .nl::after{display:none!important}.nv .nvh button,.nv .nvh a{padding:6px 7px!important;font-size:18px!important}}";   /* very narrow phones: icons only, so the buttons always fit */document.head.appendChild(stH);
var stH2=document.createElement("style");stH2.textContent=".nv .nvh #nvS{display:none!important}.nv .nvh #nvX{flex:0 0 auto!important;min-width:auto!important;max-width:none!important;width:auto!important;overflow:visible!important;text-overflow:clip!important;background:#d32f2f!important;color:#fff!important;border-radius:10px!important}.nv .nvh #nvX .nl{display:block!important;font-size:11px!important;font-weight:700}.nv .nvh #nvMore{font-size:20px!important;font-weight:700;padding:3px 9px!important}";document.head.appendChild(stH2);
var stPg=document.createElement("style");stPg.textContent=".nvpg{bottom:12px!important;padding:2px 14px!important;font-size:15px!important;font-weight:700!important;line-height:1.3!important;color:var(--onacc,#fff)!important;background:var(--accent,#ff9acb)!important;border:2px solid rgba(255,255,255,.55)!important;box-shadow:0 2px 8px rgba(0,0,0,.3);opacity:0;transition:opacity .35s,transform .15s}.nvpg.on,.nvpg.nvbig{opacity:.95}.nvpg:not(.on):not(.nvbig){pointer-events:none}.nvpg.nvbig{transform:translateX(-50%) scale(1.12)!important;background:var(--accent,#ff9acb)!important}#nvTab{display:none;position:absolute;top:0;left:50%;transform:translateX(-50%);z-index:7;height:18px;padding:0 18px;border:0;border-radius:0 0 12px 12px;background:var(--accent,#ff9acb);color:var(--onacc,#fff);font-size:12px;line-height:16px;opacity:.85;cursor:pointer}.nv.hdrhide #nvTab{display:block}.nv.hdrfly .nvh{position:absolute;top:0;left:0;right:0;z-index:8;box-sizing:border-box;transition:transform .22s ease}.nv.hdrgo .nvh{transform:translateY(-100%)}.nv.hdrfly.hdrhide .nvh{display:flex}.nv.hdrfly .nvinfo:not(.open),.nv.hdrhide .nvinfo:not(.open){display:none}.nv.hdrhide .nvh{display:none}.nvic{width:1.2em;height:1.2em;display:inline-block;vertical-align:-.25em}";document.head.appendChild(stPg);   /* page counter: theme-coloured pill, only visible while you scroll or touch the page. Top bar: hides while scrolling down */   /* phones: the top bar of the viewer is ONE slim row (icons only, title in the middle) instead of 3 rows */   /* lighter: no always-running animations / shadows */
var KEPT=[],KEEP_MAX=80;   /* seen pages stay as compressed pictures (about 100-300 KB each instead of 10 MB) so scrolling back is instant */
function dropKept(d){var im=d.querySelector("img.nvkeep");if(im){URL.revokeObjectURL(im.src);im.remove()}if(d.querySelector("canvas"))return;d.textContent="";d.classList.remove("rdy");d.__done=0;d.__lo=0;d.__links=0}
function undraw(d){d.__want=0;if(d.__task){try{d.__task.cancel()}catch(e){}d.__task=null}var c=d.querySelector("canvas");if(!c)return;
 if(!d.__done||!c.width||!c.toBlob){c.width=c.height=0;c.remove();if(!d.querySelector("img.nvkeep")){d.__done=1;dropKept(d)}return}
 c.toBlob(function(bl){if(d.__want||!bl||!c.parentNode)return;var old=d.querySelector("img.nvkeep");if(old){URL.revokeObjectURL(old.src);old.remove()}
  var im=new Image();im.className="nvkeep";im.alt="";im.style.cssText="position:absolute;left:0;top:0;width:100%;height:100%";im.src=URL.createObjectURL(bl);d.insertBefore(im,c);c.width=c.height=0;c.remove();
  var k=KEPT.indexOf(d);if(k>=0)KEPT.splice(k,1);KEPT.push(d);if(KEPT.length>KEEP_MAX){var x=KEPT.shift();if(!x.__want)dropKept(x)}},"image/jpeg",.85)}
async function drawPg(doc,d,cw,my,hi,tiny){var pg=await doc.getPage(+d.getAttribute("data-n"));if(my!==vTok||!d.__want)return;
 var v0=pg.getViewport({scale:1}),v=pg.getViewport({scale:Math.min(cw*Math.min(window.devicePixelRatio||1,2)*(hi?1.4:(tiny?.4:.6)),1500)/v0.width}),c=document.createElement("canvas");   // hi=false: quick small picture while scrolling; hi=true: sharp picture once scrolling stops
 c.width=Math.round(v.width);c.height=Math.round(v.height);var x=c.getContext("2d",{alpha:false});x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);
 var t=pg.render({canvasContext:x,viewport:v});d.__task=t;d.__hiR=hi;
 try{await t.promise}catch(er){c.width=c.height=0;return}
 d.__task=null;if(my!==vTok||!d.__want){c.width=c.height=0;return}
 var old=d.querySelector("canvas");d.appendChild(c);if(old){old.width=old.height=0;old.remove()}d.classList.add("rdy");d.__done=1;d.__lo=hi?0:1;var ki=d.querySelector("img.nvkeep");if(ki){URL.revokeObjectURL(ki.src);ki.remove()}
 if(!d.__links){d.__links=1;try{var an=await pg.getAnnotations();if(my!==vTok||!d.__want)return;   // clickable links of the PDF: laid over the picture
  an.forEach(function(a){if(a.subtype!=="Link"||!a.rect)return;
   var r=v0.convertToViewportRectangle(a.rect),l=document.createElement("a");l.className="nvl";
   l.style.cssText="left:"+Math.min(r[0],r[2])/v0.width*100+"%;top:"+Math.min(r[1],r[3])/v0.height*100+"%;width:"+Math.abs(r[2]-r[0])/v0.width*100+"%;height:"+Math.abs(r[3]-r[1])/v0.height*100+"%";
   if(a.url&&/^(https?:|mailto:)/i.test(a.url)){l.href=a.url;l.target="_blank";l.rel="noopener noreferrer"}
   else if(a.dest){l.href="#";l.onclick=function(e){e.preventDefault();goDest(doc,a.dest,d.parentNode)}}
   else return;
   d.appendChild(l)})}catch(er){}}
 try{pg.cleanup()}catch(er){}}
async function goDest(doc,dest,host){try{if(typeof dest==="string")dest=await doc.getDestination(dest);if(!dest)return;
 var i=(dest[0]&&typeof dest[0]==="object")?await doc.getPageIndex(dest[0]):dest[0],t=host.children[i];if(t)t.scrollIntoView({block:"start"})}catch(e){}}
/* page counter + draggable scroll bar (like a phone PDF viewer): "3 / 120" badge at the bottom (tap it to jump to a page) and a purple handle on the right edge (drag it to scroll fast) */
function setupNav(b,host,N){var nav=$("nvNav"),pg=$("nvPg"),tr=$("nvTr"),th=$("nvTh"),drag=false,raf=0,hideT=0,TH=60;
 nav.style.display="";
 function pageNow(){var h=host.children,lim=b.getBoundingClientRect().top+b.clientHeight*.35,lo=0,hi=h.length-1;while(lo<hi){var m=(lo+hi+1)>>1;if(h[m].getBoundingClientRect().top<=lim)lo=m;else hi=m-1}return lo+1}
 function upd(){raf=0;var max=b.scrollHeight-b.clientHeight;tr.style.top=b.offsetTop+"px";tr.style.height=b.clientHeight+"px";
  th.style.display=max>0?"":"none";th.style.top=Math.round((max>0?b.scrollTop/max:0)*Math.max(0,b.clientHeight-TH))+"px";pg.textContent=pageNow()+" / "+N}
 function poke(){th.classList.add("on");pg.classList.add("on");clearTimeout(hideT);hideT=setTimeout(function(){if(!drag){th.classList.remove("on");pg.classList.remove("on")}},1700)}
 var lastY=b.scrollTop,acc=0,ign=0,busy=0,TT=240,myTok=vTok;
 function jump(fn){var t0=b.getBoundingClientRect().top;fn();var t1=b.getBoundingClientRect().top;b.scrollTop+=t1-t0;lastY=b.scrollTop;acc=0}   /* the page stays exactly where it is on screen when the bar leaves / joins the layout */
 function hdr(hide){var c=vOv.classList;if(c.contains("hdrhide")===hide)return;var h=vOv.querySelector(".nvh");
    if(!c.contains("hdrfly")){b.style.paddingTop=h.offsetHeight+"px";c.add("hdrfly");void h.offsetHeight}c.toggle("hdrgo",hide);c.toggle("hdrhide",hide);ign=Date.now()+TT}
  hdrShow=function(){hdr(false)};vOv.classList.remove("hdrhide","hdrfly","hdrgo");
 function hdrLogic(){if(Date.now()<ign){lastY=b.scrollTop;return}var y=b.scrollTop,dy=y-lastY;lastY=y;if(!dy)return;if(dy*acc<0)acc=0;acc+=dy;if(acc>70&&y>100)hdr(true);else if(acc<-18||y<40)hdr(false)}
 var rsT=0;function rsSave(){clearTimeout(rsT);rsT=0;if(rsPath&&myTok===vTok)rsSet(rsPath,pageNow())}rsFlush=rsSave;
 b.onscroll=function(){hdrLogic();if(!raf)raf=requestAnimationFrame(upd);poke();if(b.__sc)b.__sc();clearTimeout(rsT);rsT=setTimeout(rsSave,300)};b.onpointerdown=function(){poke()};
 if(vRO)vRO.disconnect();vRO=new ResizeObserver(function(){if(!raf)raf=requestAnimationFrame(upd)});vRO.observe(host);vRO.observe(b);
 th.onpointerdown=function(e){drag=true;th.setPointerCapture(e.pointerId);th.classList.add("on");pg.classList.add("nvbig");e.preventDefault()};
 th.onpointermove=function(e){if(!drag)return;var r=tr.getBoundingClientRect(),f=(e.clientY-r.top-TH/2)/Math.max(1,r.height-TH);f=Math.max(0,Math.min(1,f));b.scrollTop=f*(b.scrollHeight-b.clientHeight)};
 th.onpointerup=th.onpointercancel=function(){drag=false;pg.classList.remove("nvbig");poke()};
 pg.onclick=function(){var v=prompt("Go to page (1 - "+N+")",String(pageNow()));if(v===null)return;var n=parseInt(v,10);if(n>=1&&n<=N)host.children[n-1].scrollIntoView({block:"start"})};
 upd();poke()}
function isImg(p){return /\.(jpe?g|png|webp|gif)$/i.test(p)}
async function getBuf(path,url){   // Drive files come through the Apps Script (base64); GitHub files by normal fetch
 var f=FILES.filter(function(x){return x.p===path})[0];
 if(!f||!f.id){var r0=await fetch(url);if(!r0.ok)throw new Error("x");return await r0.arrayBuffer()}
 var r=await fetch((f.x?SCRIPT_URL+"?dfile=":window.DRIVE_URL+"?id=")+encodeURIComponent(f.id)),t=(await r.text()).trim();
 if(!t||t==="denied"||t.length<50)throw new Error("Drive file not available");
 var s=atob(t),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);
 var bu=URL.createObjectURL(new Blob([u],{type:f.m||"application/pdf"}));$("nvD").href=bu;$("nvO").href=bu;$("nvD").style.visibility=$("nvO").style.visibility="";return u.buffer}
/* loading animation: your bear picks 3 files up off the ground, a helper bear hops up and adds more, he strains, then drops the lot and sits under the scattered pages. No restart: the helper keeps bringing pages, which pile up on his head until he loses balance and it topples; stops by itself when the file appears. */
function ldBear(box){
  box.style.paddingTop="";if(vOv)vOv.classList.remove("hdrhide","hdrfly","hdrgo");
  var tx=box.querySelector(".tx"),nm=($("nvT")||{}).textContent;if(tx&&nm){tx.textContent="Bear is fetching "+nm+"…";tx.style.overflowWrap="anywhere";tx.style.padding="0 16px"}
  var host=box.querySelector(".ldsc2");if(!host)return;
  var home=document.getElementById("bear"),cs=getComputedStyle(home||document.documentElement);
  function col(n,d){return(cs.getPropertyValue(n)||"").trim()||d}
  var FUR=col("--fur","#c98d5f"),FUR2=col("--fur2","#b27a50"),EAR=col("--ear","#f6a9bd"),MUZ=col("--muz","#fbe6cf"),INK="#3a2420";
  function E(cx,cy,rx,ry,f,x){return'<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'" fill="'+f+'"'+(x||"")+'/>'}
  function P(d,w){return'<path d="'+d+'" fill="none" stroke="'+INK+'" stroke-width="'+(w||2.4)+'" stroke-linecap="round" stroke-linejoin="round"/>'}
  var EYES=E(37,40,4,5,INK)+E(63,40,4,5,INK)+E(38.5,38,1.4,1.4,"#fff")+E(64.5,38,1.4,1.4,"#fff");
  var FACE=[EYES+P("M43 57q7 7 14 0"),                                                  /* calm */
    EYES+P("M31 31l11 2M69 31l-11 2")+P("M45 59q5 2 10 0"),                             /* concentrating */
    P("M32 41q5-4 11 0M57 41q6-4 11 0",3)+'<rect x="42" y="56" width="16" height="7" rx="3.5" fill="#fff" stroke="'+INK+'" stroke-width="1.8"/>'+P("M50 56v7",1.2),   /* heaving */
    E(37,39,5,6.5,INK)+E(63,39,5,6.5,INK)+E(38.5,36.5,1.8,1.8,"#fff")+E(64.5,36.5,1.8,1.8,"#fff")+E(50,61,6,7,INK),   /* oh no */
    P("M32 40q5 5 11 0M57 40q6 5 11 0",3)+P("M43 58q7 5 14 0")+'<path d="M49 61q1 8 6 6t1-7z" fill="#ff7d9c"/>'];   /* buried, sheepish */
  var mini=E(36,101,11,8,FUR2)+E(64,101,11,8,FUR2)+E(50,80,24,23,FUR)+E(50,84,13,13,MUZ)+
    E(26,22,11,11,FUR2)+E(26,22,6,6,EAR)+E(74,22,11,11,FUR2)+E(74,22,6,6,EAR)+E(50,44,32,29,FUR)+E(50,53,15,11,MUZ)+E(50,49,5,3.4,INK)+
    P("M33 42q5-7 10 0M57 42q5-7 10 0")+P("M44 56q6 7 12 0")+E(29,52,5,3,EAR)+E(71,52,5,3,EAR)+
    '<rect x="17" y="18" width="12" height="52" rx="6" fill="'+FUR2+'" transform="rotate(-14 26 68)"/><rect x="71" y="18" width="12" height="52" rx="6" fill="'+FUR2+'" transform="rotate(14 74 68)"/>';
  var ARM='fill="none" stroke="'+FUR2+'" stroke-width="14" stroke-linecap="round"';
  host.innerHTML='<svg viewBox="0 0 250 290" width="100%" height="100%" aria-hidden="true"><g class="world"><rect class="gnd" x="0" y="272" height="7" rx="3.5" fill="rgba(255,255,255,.2)"/><g class="src"></g>'+
    E(105,272,64,7,"rgba(0,0,0,.35)")+
    '<g class="bear"><g transform="translate(40,142) scale(1.2)">'+
      '<g class="ftL">'+E(33,98,12,9,FUR2)+E(33,100,6.5,4.5,EAR)+'</g><g class="ftR">'+E(67,98,12,9,FUR2)+E(67,100,6.5,4.5,EAR)+'</g>'+
      E(50,80,28,25,FUR)+E(50,84,16,16,MUZ)+
      E(24,20,11,11,FUR2)+E(24,20,6,6,EAR)+E(76,20,11,11,FUR2)+E(76,20,6,6,EAR)+E(50,44,35,32,FUR)+E(50,54,17,13,MUZ)+E(50,49,6,4,INK)+E(25,53,6,3.6,EAR,' class="bl"')+E(75,53,6,3.6,EAR,' class="bl"')+
      FACE.map(function(f,i){return'<g class="f f'+i+'">'+f+'</g>'}).join("")+
      '<path class="aL" '+ARM+'/><path class="aR" '+ARM+'/></g></g>'+
    '<g class="pile"></g><g class="hands">'+E(0,0,8,7,EAR,' class="h1"')+E(0,0,8,7,EAR,' class="h2"')+'</g><g class="mini">'+mini+'</g><g class="fly"></g></g></svg>';
  var q=function(c){return host.querySelector("."+c)},bear=q("bear"),pile=q("pile"),fly=q("fly"),helper=q("mini"),aL=q("aL"),aR=q("aR");
  var PAGE='<rect x="-27" y="-10" width="54" height="10" rx="2" fill="#fff" stroke="#b9b3c9" stroke-width="1"/><path d="M-20-6.5h26M-20-3.5h35" stroke="#c9c3da" stroke-width="1.3"/>';
  var START=3,MAX=8,PICK=650,floor=[],drops=[],stack=[],TALL=9,topples=0,tipAt=0,i0=null,bonk=0,SRC=200,lastW=0,lastH=0,n=0,sag=0,t0=null,held=null,placed=false,fall=0,loose=[],calm=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  function add(parent,html){var g=document.createElementNS("http://www.w3.org/2000/svg","g");g.innerHTML=html;parent.appendChild(g);return g}
  function at(el,x,y,r){el.setAttribute("transform","translate("+x+" "+y+") rotate("+(r||0)+")")}
  var FLOOR=[[170,272,-8],[212,272,12],[190,263,6]];       /* where the first 3 files lie */
  function reset(){pile.innerHTML="";fly.innerHTML="";loose=[];drops=[];stack=[];topples=0;tipAt=0;held=null;placed=false;fall=0;t0=null;i0=null;bonk=0;sag=0;n=0;
    floor=FLOOR.map(function(p){var g=add(fly,PAGE);at(g,p[0],p[1],p[2]);return g})}
  function layout(){
    var w=host.clientWidth||250,H=Math.max(230,Math.min(500,window.innerHeight*.52));
    if(w===lastW&&H===lastH)return;lastW=w;lastH=H;if(w/(H/290)<400)H=w/400*290;
    var W=w/(H/290),far=Math.min(W,470)-125;SRC=far>260?far:215;
    var right=SRC>250?SRC+62:250,dx=W/2-(10+right)/2;
    var gn=q("gnd");gn.setAttribute("x",SRC>250?15:-dx);gn.setAttribute("width",SRC>250?right+20:W);
    host.style.height=H+"px";host.firstChild.setAttribute("viewBox","0 0 "+W+" 290");q("world").setAttribute("transform","translate("+dx+" 0)");
    var src=q("src");src.innerHTML="";src.style.display=SRC>250?"":"none";
    for(var i=0;i<9;i++)at(add(src,PAGE),SRC+30+((i*7)%9-4),272-i*9,(i*5)%7-3)}
  /* a point in the bear's own drawing -> the screen drawing */
  function world(x,y){return[40+x*1.2,142+y*1.2]}
  function collapse(now){
    fall=now;var kids=[].slice.call(pile.childNodes);if(held){kids.push(held);placed=true}held=null;
    /* where each page ends up: on his head, on his tummy, and strewn around */
    var END=[[88,276,-8],[140,275,12],[46,274,17],[178,276,-20],[72,246,24],[126,252,-28],[98,171,9],[104,262,-6],[160,262,31],[58,265,-30],[118,166,-16]];
    kids.forEach(function(g,i){var m=/translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(g.getAttribute("transform")||"")||[0,150,150],e=END[i%END.length];fly.appendChild(g);
      loose.push({g:g,x:+m[1],y:+m[2],ex:e[0],ey:e[1],er:e[2],d:i*35,spin:(i%2?1:-1)*(120+i*25)})})}
  function frame(now){
    if(!host.isConnected)return;layout();
    var bend=0,pu=0,picking=false;                           /* first: bend down and pick up the files, one by one */
    if(!fall&&n<START){if(i0===null)i0=now;var s=(now-i0)/PICK;
      while(n<Math.min(Math.floor(s),START)){fly.removeChild(floor[n]);add(pile,PAGE);n++}
      if(n<START){picking=true;pu=s-Math.floor(s);bend=pu<.4?pu/.4:1-(pu-.4)/.6}}
    var go=Math.max(220,Math.min(340,(SRC-198)*1.2+180)),HOP=260;if(t0===null||picking)t0=now;
    var k=Math.max(0,n-START)/(MAX-START);                       /* 0 = easy, 1 = too much */
    var level=fall?(now-fall<500||now-bonk<220?3:stack.length>=6?2:stack.length>=3?1:4):k<.25?0:k<.6?1:2;
    for(var i=0;i<5;i++)q("f"+i).style.display=i===level?"":"none";
    if(level===0&&now%2400<120)q("f0").setAttribute("transform","translate(0 36) scale(1 .12)");else q("f0").removeAttribute("transform");
    [].forEach.call(host.querySelectorAll(".bl"),function(b){b.setAttribute("opacity",.45+k*.5);b.setAttribute("rx",6+k*3)});
    sag+=((fall?1:k)-sag)*.1;
    var shake=calm||fall?0:Math.sin(now/45)*Math.max(0,k-.35)*3.2;          /* arms and legs tremble */
    var f=fall?Math.min(1,(now-fall)/320):0,fe=f*f;
    var sq=1-.09*sag-.13*fe-.06*bend-(now-bonk<220?.05:0), lean=(fall?-4-9*fe:-sag*5+(calm?0:Math.sin(now/260)*sag*1.6))+16*bend;
    bear.setAttribute("transform","rotate("+lean+" 100 272) translate("+(100+shake*.6)+" 272) scale("+(1+(1-sq)*.7)+" "+sq+") translate(-100 -272)");
    q("ftL").setAttribute("transform","translate("+(-6*sag-13*fe)+" "+(-9*fe)+") rotate("+(35*fe)+" 33 98)");q("ftR").setAttribute("transform","translate("+(6*sag+13*fe)+" "+(-9*fe)+") rotate("+(-35*fe)+" 67 98)");
    /* hands hold the pile out in front of him; they sink as it gets heavy, and fly up when he lets go */
    var hy=80+17*sag+shake*.5+22*bend, hx1=fall?-2+2*(1-fe):68, hx2=fall?104:106, hyy=fall?hy+(90-hy)*fe-34*Math.sin(f*Math.PI):hy;
    aL.setAttribute("d","M27 68Q"+(fall?12:34)+" "+(fall?hy+(76-hy)*fe:hy+14)+" "+hx1+" "+hyy);aR.setAttribute("d","M73 68Q"+(fall?92:82)+" "+(fall?hy+(76-hy)*fe:hy+12)+" "+hx2+" "+hyy);
    var h1=world(hx1,hyy),h2=world(hx2,hyy);
    q("h1").setAttribute("cx",h1[0]);q("h1").setAttribute("cy",h1[1]);q("h2").setAttribute("cx",h2[0]);q("h2").setAttribute("cy",h2[1]);
    var baseX=world(87,0)[0]+shake+18*bend, baseY=272-(272-world(0,hy)[1])*sq-4;
    var tip=calm?0:Math.sin(now/230)*sag*.55;                    /* the tower leans further the taller it gets */
    var count=pile.childNodes.length, topX=baseX+tip*Math.pow(count,1.6)*.5, topY=baseY-count*9;
    if(!fall)[].forEach.call(pile.childNodes,function(g,i){at(g,baseX+tip*Math.pow(i,1.6)*.5+((i*7)%9-4)*.6,baseY-i*9,tip*i*.8+((i*5)%7-3)*.6)});
    loose.forEach(function(p){var u=Math.max(0,Math.min(1,(now-fall-p.d)/650));at(p.g,p.x+(p.ex-p.x)*u,p.y+(p.ey-p.y)*u*u-Math.sin(u*Math.PI)*46,p.er+p.spin*(1-u)*(u>0?1:0))});
    /* the helper: run over with a page, hop, put it on top, run back */
    var el=now-t0,dur=go*2+HOP,HOME=206,OUT=Math.max(SRC+20,262),x=OUT,y=0,walk=!picking,face=-1,hop=-1;
    if(picking){var g=floor[n],p=FLOOR[n],m=Math.max(0,(pu-.4)/.6);   /* the file travels from the ground into his hands */
      at(g,p[0]+(baseX-p[0])*m,p[1]+(baseY-n*9-p[1])*m,p[2]*(1-m))}
    var sway=0;
    if(fall){var h=stack.length/TALL;sway=(calm?.15:Math.sin(now/240))*h*h*.9;   /* the taller the pile, the harder it sways */
      stack.forEach(function(g,i){at(g,98+sway*Math.pow(i,1.6)+((i*7)%9-4)*.6,171-i*9,sway*i*2+((i*5)%7-3))});
      topX=98+sway*Math.pow(stack.length,1.6);topY=171-stack.length*9}
    if(el<go)x=OUT+(HOME-OUT)*(el/go);
    else if(el<go+HOP){hop=(el-go)/HOP;walk=false;x=HOME-Math.sin(hop*Math.PI)*30;y=Math.sin(hop*Math.PI)*Math.max(16,186-topY)}
    else{x=HOME+(OUT-HOME)*Math.min(1,(el-go-HOP)/go);face=1}
    var bob=walk?Math.abs(Math.sin(now/70))*5:0,my=272-y-bob;
    helper.setAttribute("transform","translate("+x+" "+my+") scale("+(face*.72)+" .72) translate(-50 -109) rotate("+(walk?Math.sin(now/70)*4:0)+" 50 100)");
    if(!picking&&!placed&&!held&&el<go+HOP)held=add(fly,PAGE);
    if(held){var u2=hop<0?(el>=go+HOP?1:0):Math.max(0,Math.min(1,(hop-.15)/.35)),e=u2*u2*(3-2*u2),sx=x,sy=my-66;
      at(held,sx+(topX-sx)*e,sy+(topY-sy)*e-Math.sin(e*Math.PI)*14,Math.sin(now/110)*5*(1-e));
      if(u2>=1){placed=true;
        if(fall){bonk=now;stack.push(held);held=null;at(stack[stack.length-1],topX,topY);
          if(stack.length>=TALL&&!tipAt)tipAt=now+450}
        else{fly.removeChild(held);held=null;n++;add(pile,PAGE);at(pile.lastChild,topX,topY);sag+=.08;if(n>=MAX)collapse(now)}}}
    if(tipAt&&now>=tipAt){var side=topples++%2?1:-1;tipAt=0;bonk=now+250;          /* balance lost: the whole pile goes over to one side */
      stack.forEach(function(g,i){drops.push({g:g,t:now+i*30,side:side,x:98+sway*Math.pow(i,1.6),y:171-i*9,
        ex:100+side*(50+i*9),ey:276-(i*5)%9,er:(i*37)%50-25})});stack=[];
      while(drops.length>14)fly.removeChild(drops.shift().g)}
    drops.forEach(function(p){var u=Math.max(0,Math.min(1,(now-p.t)/750));
      at(p.g,p.x+(p.ex-p.x)*u,p.y+(p.ey-p.y)*u*u-Math.sin(u*Math.PI)*22,(p.er+p.side*360)*u)});
    if(el>=dur){t0=now;placed=false}
    requestAnimationFrame(frame)}
  reset();requestAnimationFrame(frame);
}
var LD_SCENE='<div class="ldsc2"></div>';
/* Open button: Drive link and/or the browser's own viewer. 2 choices = small menu, 1 choice = direct link, none = hidden (e.g. Android + GitHub file) */
function openOpts(path){var f=FILES.filter(function(x){return x.p===path})[0],d=f&&f.id?"https://drive.google.com/file/d/"+encodeURIComponent(f.id)+"/view":"";return{drive:d,br:isImg(path)||navigator.pdfViewerEnabled===true}}
function brHref(o){var a=$("nvO");return(o.drive&&a.style.visibility==="hidden")?"":a.href}   /* Drive file: the browser copy exists only after the download finished */
function setOpen(a,path){if(!a)return;var o=openOpts(path),n=(o.drive?1:0)+(o.br?1:0),om=$("nvMenu");if(om)om.remove();
 a.removeAttribute("href");a.removeAttribute("target");a.onclick=null;a.style.display=n?"":"none";if(!n)return;
 if(n===2){a.innerHTML='↗<span class="nl"> Open</span> ▾';a.title="Open";a.onclick=function(e){e.preventDefault();toggleMenu(a,path)};return}
 a.target="_blank";a.rel="noopener";
 if(o.drive){a.innerHTML='↗<span class="nl"> Open</span>';a.title="Open";a.href=o.drive}
 else{a.innerHTML='↗<span class="nl"> Open</span>';a.title="Open";a.href=$("nvO").href}}
function toggleMenu(a,path){var m=$("nvMenu");if(m){var same=m.__a===a;m.remove();if(same)return}
 var o=openOpts(path),h=brHref(o),r=a.getBoundingClientRect();
 m=document.createElement("div");m.id="nvMenu";m.className="nvmenu";m.__a=a;m.style.left=Math.max(8,Math.min(r.left,innerWidth-230))+"px";m.style.top=Math.round(r.bottom+6)+"px";
 m.innerHTML='<a href="'+esc(o.drive)+'" target="_blank" rel="noopener">☁️ Open via Drive link</a>'+(h?'<a href="'+esc(h)+'" target="_blank" rel="noopener">🌐 Open in browser</a>':'<a class="dis">⏳ Open in browser (still loading…)</a>');
 m.onclick=function(e){var t=e.target.closest("a");if(!t)return;if(t.classList.contains("dis")){e.preventDefault();return}setTimeout(function(){m.remove()},50)};
 vOv.appendChild(m)}
document.addEventListener("click",function(e){var m=$("nvMenu");if(m&&!(e.target.closest&&e.target.closest(".nvopen,#nvMenu")))m.remove()});
function goFS(){var d=document.documentElement;try{if(!document.fullscreenElement&&d.requestFullscreen)d.requestFullscreen().catch(function(){})}catch(x){}}   /* from a link the browser refuses; the Full screen button stays */
/* resume reading: the last page of each PDF is kept on this phone (page numbers only, the 30 newest PDFs, about 2 KB; page 1 is not kept) */
var RS_KEY="nvResume",RS_MAX=30,rsPath="",rsFlush=null;
function rsLoad(){try{var a=JSON.parse(localStorage.getItem(RS_KEY)||"[]");return Array.isArray(a)?a:[]}catch(e){return[]}}
function rsGet(p){var a=rsLoad();for(var i=0;i<a.length;i++)if(a[i][0]===p)return a[i][1]|0;return 0}
function rsSet(p,n){try{var a=rsLoad().filter(function(x){return x[0]!==p});if(n>1)a.unshift([p,n]);localStorage.setItem(RS_KEY,JSON.stringify(a.slice(0,RS_MAX)))}catch(e){}}
document.addEventListener("visibilitychange",function(){if(document.hidden&&rsFlush)rsFlush()});window.addEventListener("pagehide",function(){if(rsFlush)rsFlush()});document.addEventListener("click",function(e){if(rsFlush&&e.target.closest&&e.target.closest("#nvX"))rsFlush()},true);   // saved when the viewer is closed, whatever else is attached to the Close button
var ownReader=0;
async function openV(path,name,pre){
  // Drive PDFs open in Drive's own viewer page, in this same tab (no new tab; the phone's Back button returns here)
  if(!pre&&/\.pdf$/i.test(path)){var fe=FILES.filter(function(x){return x.p===path})[0],um0=/^D\/([\w-]+)/.exec(path),did=(fe&&fe.id)||(um0&&um0[1]);
    if(did){var url0="https://drive.google.com/file/d/"+encodeURIComponent(did)+"/view",u0=String(window.__url0||"");if(window.__splashOff)window.__splashOff();
      if(!window.__linkDone&&u0.indexOf("nf="+did)>=0){window.__linkDone=1;location.replace(url0)}else location.href=url0;return}}window.__nvCur=path;if(window.__urlSet){var um=/^D\/([\w-]+)/.exec(path);if(um)window.__urlSet({nf:um[1]})}if(rsFlush){rsFlush();rsFlush=null}rsPath="";if($("nvDel"))nvDel(null);var _sb=$("nvS");if(_sb)_sb.style.display="";embOff();$("nvB")&&($("nvB").style.touchAction="");budSeen={};clearTimeout(budT);
 var o=viewer(),my=++vTok,b=$("nvB"),url=encodeURI(path);vZ=1;o.classList.remove("hidden");document.documentElement.style.overflow="hidden";
 goFS();   // full screen: hides the browser tabs/address bar (not on iPhone Safari)
 $("nvT").textContent=name;var sb=$("nvS");if(sb){sb.setAttribute("data-star",path);syncStars()}$("nvD").href=url;$("nvD").setAttribute("download",name+(isImg(path)?path.slice(path.lastIndexOf(".")):".pdf"));$("nvO").href=url;$("nvO").style.display=(isImg(path)||navigator.pdfViewerEnabled===true)?"":"none";$("nvD").style.visibility=$("nvO").style.visibility=FILES.some(function(x){return x.p===path&&x.id})?"hidden":"";   // Drive files have no real link until they are downloaded: buttons appear when ready   // "Open" only where the browser can really show PDFs (not phones)
 var inf=infoFor(path),pn=$("nvInfo");
 window.__nvInf=inf;if(inf.length){pn.className="nvinfo";pn.innerHTML='<div class="nvit"><b>📋 '+esc((inf.length===1&&inf[0].title)||"Topics")+'</b>'+cpBtn('data-cpv="1"')+'<span class="nva">▾</span></div><div class="nvib">'+inf.map(function(e){return(inf.length>1&&e.title?'<div class="nvst">'+esc(e.title)+"</div>":"")+bodyHtml(e)}).join("")+"</div>"}
 else{pn.className="nvinfo hidden";pn.innerHTML=""}
 b.innerHTML='<div class="nvld">'+LD_SCENE+'<div class="tx">Bear is fetching your notes<span class="d">.</span><span class="d">.</span><span class="d">.</span></div><a class="nvgo nvopen" role="button" style="display:none"></a></div>';setOpen(b.querySelector(".nvopen"),path);ldBear(b);setOpen($("nvOp"),path);$("nvNav").style.display="none";
 try{var buf=pre?await pre:await getBuf(path,url);if(pre){var bu0=URL.createObjectURL(new Blob([buf],{type:"application/pdf"}));$("nvD").href=bu0;$("nvO").href=bu0;var oa0=$("nvOp");if(oa0&&oa0.getAttribute("href"))oa0.href=bu0;$("nvD").style.visibility=$("nvO").style.visibility="";if(my!==vTok)return}
  if(isImg(path)){if(my!==vTok)return;b.innerHTML='<div class="nvi" id="nvI"><div class="nvp rdy"><img alt="" style="display:block;width:100%;height:auto" src="'+esc($("nvD").href)+'"></div></div>';return}
  var doc=await openPdf(buf);if(my!==vTok)return;rsPath=path;
  var p1=await doc.getPage(1),v1=p1.getViewport({scale:1}),cw=b.clientWidth||360;
  b.innerHTML='<div class="nvi" id="nvI"></div>';var host=$("nvI");vZ=Math.min(1,900/cw);host.style.setProperty("--z",vZ);
  KEPT.forEach(function(d){var i=d.querySelector("img.nvkeep");if(i)URL.revokeObjectURL(i.src)});KEPT=[];
  if(vIO)vIO.disconnect();if(vDoc&&vDoc!==doc){try{vDoc.destroy()}catch(er){}}vDoc=doc;
  var want=[],busy=false,tm=0,pl=0,vq=0,lastTop=b.scrollTop,dir=1,lastSc=0,vel=0,sT=b.scrollTop,sTm=Date.now();
  function pump(){clearTimeout(tm);tm=0;if(busy||my!==vTok||b.__pin)return;var br=b.getBoundingClientRect(),cy=br.top+br.height/2,idle=Date.now()-lastSc>=130,best=null,bd=1e9,miss=false;var fast=!idle&&vel>1.8;   /* flinging fast: nothing is drawn, so the scroll stays smooth; pages show "loading" text and are drawn when it slows down */
   if(b.scrollTop!==lastTop){dir=b.scrollTop>lastTop?1:-1;lastTop=b.scrollTop}
   want.forEach(function(e){if(e.__rend)return;var m=!e.__done;if(!m&&!(idle&&e.__lo))return;if(miss&&!m)return;   // 1) pages with no picture yet, 2) when scrolling has stopped: make quick pictures sharp
    var r=e.getBoundingClientRect();if(!idle){var ah=fast?0:br.height*1.2;if(dir>0?(r.bottom<br.top||r.top>br.bottom+ah):(r.top>br.bottom||r.bottom<br.top-ah))return}var dd=r.top+r.height/2-cy;   /* while moving: only pages that are on screen */dd=(dd*dir>=0?dd*dir:-dd*dir*1.8);   // on screen first, then ahead in scroll direction, then behind
    if(m&&!miss){miss=true;bd=1e9}if(dd<bd){bd=dd;best=e}});
   if(!best)return;busy=true;best.__rend=1;
   drawPg(doc,best,cw,my,idle,fast).catch(function(){}).then(function(){best.__rend=0;busy=false;if(my===vTok)pump()})}
  b.__sc=function(){lastSc=Date.now();if(!vq)vq=requestAnimationFrame(function(){vq=0;var n=Date.now(),dt=n-sTm,y=b.scrollTop;if(dt>0)vel=vel*.6+Math.abs(y-sT)/dt*.4;sT=y;sTm=n});clearTimeout(tm);tm=setTimeout(pump,150);if(!pl)pl=setTimeout(function(){pl=0;pump()},220);want.forEach(function(e){if(e.__rend&&e.__hiR&&e.__task){try{e.__task.cancel()}catch(x){}}})};   // scrolling stopped -> sharpen
  var io=vIO=new IntersectionObserver(function(es){es.forEach(function(e){var d=e.target;
   if(e.isIntersecting){if(!d.__want||d.__bg){d.__bg=0;d.__want=1;want.push(d)}}
   else if(d.__want){want=want.filter(function(x){return x!==d});undraw(d)}});pump()},{root:b,rootMargin:"170% 0px"});
  for(var i=1;i<=doc.numPages;i++){var d=document.createElement("div");d.className="nvp";d.setAttribute("data-n",i);d.style.aspectRatio=v1.width+" / "+v1.height;host.appendChild(d);io.observe(d)}
  (async function(){var ch=host.children;function nap(ms){return new Promise(function(r){setTimeout(r,ms)})}
   while(my===vTok&&KEPT.length<KEEP_MAX){await nap(350);if(Date.now()-lastSc<900||[].some.call(ch,function(d){return d.__want&&(!d.__done||d.__lo)}))continue;
    var top=b.scrollTop,best=null,bd=1e12;[].forEach.call(ch,function(d){if(!d.__done&&!d.__want){var x=Math.abs(d.offsetTop-top);if(x<bd){bd=x;best=d}}});
    if(!best){if([].every.call(ch,function(d){return d.__done}))return;continue}
    best.__want=1;best.__bg=1;try{await drawPg(doc,best,host.clientWidth||b.clientWidth,my,true)}catch(er){}   /* sharp: it is never redrawn */
    if(best.__bg){best.__bg=0;undraw(best)}}})();
  (async function(){var ch=host.children;   // every page gets its REAL size (page 1 may differ); pages above the screen keep your place
   for(var i=2;i<=doc.numPages;i++){if(my!==vTok)return;while(Date.now()-lastSc<250&&my===vTok)await new Promise(function(r){setTimeout(r,150)});
    try{var pg=await doc.getPage(i),vp=pg.getViewport({scale:1}),el=ch[i-1];if(!el)continue;var ar=vp.width+" / "+vp.height;
     if(el.style.aspectRatio!==ar){var r0=el.getBoundingClientRect(),up=r0.bottom<=b.getBoundingClientRect().top;el.style.aspectRatio=ar;if(up)b.scrollTop+=el.getBoundingClientRect().height-r0.height}
     pg.cleanup()}catch(er){}
    if(i%4===0)await new Promise(function(r){setTimeout(r,25)})}})();
  var rp=rsGet(path),usr=0;if(rp>1&&rp<=doc.numPages){   // back to the page you were reading (repeated for a moment, because full screen and page sizes still change the layout; stops at your first touch)
   var goRp=function(){if(usr||my!==vTok)return;var tg=host.children[rp-1];if(tg)b.scrollTop+=tg.getBoundingClientRect().top-b.getBoundingClientRect().top};goRp();[150,500,1200].forEach(function(ms){setTimeout(goRp,ms)});
   ["wheel","touchstart","pointerdown","keydown"].forEach(function(ev){document.addEventListener(ev,function(){usr=1},{passive:true,once:true,capture:true})})}
  setupNav(b,host,doc.numPages)}
 catch(e){console.error("notes viewer:",e);if(my===vTok)b.innerHTML='<p class="nvm">Could not show this file here ('+esc((e&&e.message)||e)+'). <a href="'+esc(url)+'" target="_blank" rel="noopener">Open it directly</a></p>'}}
/* ----- videos and Word / PowerPoint / Excel from Drive: shown inside the site with Drive's own player (no download, nothing is drawn by us) ----- */
var EMB_VID=false;   /* true = videos play inside the site, false = videos open on the Drive page (now OFF) */
var EMB_DOC=true;   /* true = Word / PowerPoint / Excel open inside the site, false = they open on the Drive page */
function embOff(){if(vOv)vOv.classList.remove("emb","embv","hdrhide","hdrfly","hdrgo");document.documentElement.classList.remove("nvEmb")}
function embFile(p){var f=FILES.filter(function(x){return x.p===p})[0];return f&&f.id&&((EMB_VID&&isVid(p))||(EMB_DOC&&/\.(docx?|pptx?|xlsx?)$/i.test(p)))?f:null}
var eZ=1;
function embZoom(f){var fr=$("nvEf");if(!fr)return;eZ=Math.max(.6,Math.min(3,eZ*f));fr.style.width=100/eZ+"%";fr.style.height=100/eZ+"%";fr.style.transform="scale("+eZ+")"}   /* ➖ ➕ for videos / Word files: the frame is laid out smaller and scaled up, so text gets bigger and still scrolls normally */
var eVid=0,eLis=0;
function embCss(){if($("nvEcss"))return;var st=document.createElement("style");st.id="nvEcss";
 st.textContent=".nv.emb .nvh{flex-wrap:nowrap!important;gap:3px!important;padding:3px 6px!important}.nv.emb .nvh button,.nv.emb .nvh a{padding:4px 9px!important;font-size:15px!important;min-width:0;white-space:nowrap}.nv.emb #nvT{font-size:13px!important;min-width:0;overflow:hidden;text-overflow:ellipsis}.nv.embv #nvM,.nv.embv #nvP,.nv.embv #nvS{display:none!important}.nv #nvHide{display:none}.nv.embp #nvHide{display:inline-block}.nv.embp #nvM,.nv.embp #nvP,.nv.embp .nodl{display:none!important}.nv.embp #nvTab{position:absolute;top:0;left:50%;transform:translateX(-50%);z-index:9;min-height:0;height:24px;padding:0 26px;border:0;border-radius:0 0 14px 14px;background:rgba(0,0,0,.65);color:#fff;font-size:16px}.nv.embp:not(.hdrhide) #nvTab{display:none}.nv.embp.hdrhide #nvTab{display:block}.nv.emb #nvBe,.nv.emb #nvAsk{display:none!important}html.nvEmb body>*:not(.nv){visibility:hidden!important}#nvEx{display:none}@media (orientation:landscape) and (max-height:600px){.nv.emb .nvh{display:none!important}.nv.emb #nvEb{display:none!important}#nvEx{display:block;position:absolute;left:6px;top:6px;z-index:3;padding:3px 9px;border:0;border-radius:14px;background:rgba(0,0,0,.45);color:#fff;font:600 15px system-ui,sans-serif;opacity:.75}}";   /* phone turned sideways = the video takes the whole screen; paused page behind it so the phone has less to draw */
 document.head.appendChild(st);
 document.addEventListener("fullscreenchange",function(){var fe=document.fullscreenElement,so=screen.orientation;try{if(fe&&fe.id==="nvEf"&&eVid){if(so&&so.lock)so.lock("landscape").catch(function(){})}else if(!fe&&so&&so.unlock)so.unlock()}catch(x){}})}   /* full screen of the video = turns the phone view sideways by itself */
function openEmb(path,name,ff){if($("nvDel"))nvDel(null);var _sb=$("nvS");if(_sb)_sb.style.display="";eZ=1;var f=ff||embFile(path);if(!f)return false;embCss();eVid=isVid(path)?1:0;
 var o=viewer(),b=$("nvB"),id=encodeURIComponent(f.id),op=$("nvOp");vTok++;vZ=1;if(vIO)vIO.disconnect();
 o.classList.remove("hidden");o.classList.add("emb");o.classList.toggle("embv",!!eVid);document.documentElement.classList.add("nvEmb");document.documentElement.style.overflow="hidden";$("nvT").textContent=name;
 var sb=$("nvS");if(sb){sb.setAttribute("data-star",path);syncStars()}
 $("nvNav").style.display="none";$("nvInfo").className="nvinfo hidden";$("nvInfo").innerHTML="";
 $("nvD").href="https://drive.google.com/uc?export=download&id="+id;$("nvD").setAttribute("download",name);$("nvD").style.visibility="";
 var nm=$("nvMenu");if(nm)nm.remove();
 if(op){op.onclick=null;op.style.display="";op.title="Open";op.href="https://drive.google.com/file/d/"+id+"/view";op.target="_blank";op.rel="noopener";op.innerHTML='\u2197<span class="nl"> Open</span>'}
 b.style.touchAction="pan-x pan-y pinch-zoom";   /* the viewer normally blocks the browser's own pinch (it has its own for PDFs); for Drive files the browser / Drive pinch must be allowed */
 b.innerHTML='<div id="nvE" style="display:flex;flex-direction:column;height:100%;min-height:60vh"><div style="flex:1;min-height:0;position:relative;overflow:hidden;background:#000"><button type="button" id="nvEx" onclick="document.getElementById(\'nvX\').click()">\u2715</button><iframe id="nvEf" src="https://drive.google.com/file/d/'+id+'/preview" allow="autoplay; fullscreen" allowfullscreen style="position:absolute;left:0;top:0;width:100%;height:100%;border:0;transform-origin:0 0"></iframe></div><a id="nvEb" href="https://drive.google.com/file/d/'+id+'/view" target="_blank" rel="noopener" style="display:block;padding:4px 8px;background:#000;color:#aaa;text-align:center;font:500 12px system-ui,sans-serif;text-decoration:none">\u2601\ufe0f Not '+(eVid?'playing':'showing')+'? Open in Drive</a></div>';
 o.classList.remove("hdrhide","hdrfly","hdrgo");o.classList.toggle("embp",!!ff);b.style.paddingTop="";
 if(ff){$("nvEb").remove();   // PDF: Drive's viewer zooms with two fingers by itself, so no ➖➕ and no extra line underneath
  var hb=$("nvHide"),tab=$("nvTab");
  if(!hb){hb=document.createElement("button");hb.type="button";hb.id="nvHide";hb.innerHTML='\u25B2<span class="nl"> Hide</span>';hb.onclick=function(){vOv.classList.add("hdrhide")};o.querySelector(".nvh").insertBefore(hb,$("nvT"))}
  if(!tab){tab=document.createElement("button");tab.type="button";tab.id="nvTab";tab.textContent="\u25BE";tab.setAttribute("aria-label","Show the top bar");o.appendChild(tab)}
  tab.addEventListener("click",function(){vOv.classList.remove("hdrhide")})}
 return true}
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a.nchip,a.nf,a.nfv,a.npin");if(!a||e.ctrlKey||e.metaKey||e.shiftKey)return;
 var p=a.getAttribute("data-p");if(p&&embFile(p)){e.preventDefault();openEmb(p,a.getAttribute("data-n")||"")}});
window.__nvOpen=function(){return!!vOv&&!vOv.classList.contains("hidden")};
function nvDel(cb){   /* chat files: a red Delete button in the viewer's top bar (cb = what to do; the viewer closes when it says it worked) */
 var b=$("nvDel");if(!b){b=document.createElement("button");b.type="button";b.id="nvDel";b.innerHTML='\uD83D\uDDD1<span class="nl"> Delete</span>';b.style.cssText="color:#ff8a8a;border-color:#a44";$("nvD").parentNode.insertBefore(b,$("nvD"))}
 b.style.display=cb?"":"none";b.disabled=false;b.onclick=cb?function(){b.disabled=true;cb(function(){$("nvX").click()},function(){b.disabled=false});b.disabled=false}:null}   /* cb asks with the kawaii popup itself */
window.__nvBytes=async function(path){   /* a Notes file as base64 for the chat AI: {mime, data} (images and PDFs, up to ~14 MB) */
 var f=FILES.filter(function(x){return x.p===path})[0],ext=(path.split(".").pop()||"").toLowerCase(),mime=(f&&f.m)||({pdf:"application/pdf",jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",gif:"image/gif"}[ext]||"");
 if(!/^image\/(jpeg|png|webp|gif)$|^application\/pdf$/.test(mime))throw new Error("type");
 if(f&&f.id){var r=await fetch((f.x?SCRIPT_URL+"?dfile=":window.DRIVE_URL+"?id=")+encodeURIComponent(f.id)),t=(await r.text()).trim();if(!t||t==="denied"||t.length<50)throw new Error("Drive file not available");if(t.length>19e6)throw new Error("big");return{mime:mime,data:t}}
 var r0=await fetch(encodeURI(path));if(!r0.ok)throw new Error("x");var u=new Uint8Array(await r0.arrayBuffer());if(u.length>14e6)throw new Error("big");var sb="";for(var i=0;i<u.length;i+=8192)sb+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return{mime:mime,data:btoa(sb)}};
window.__nvEmb=function(fid,name,del){   /* Word / PowerPoint / Excel that were sent in the chat: shown with Drive's own preview inside this viewer (needs the file to be link-shared) */
 var p="Chat/"+(name||"file.docx"),e={p:p,id:fid,m:"",chat:1};FILES.push(e);var ok=false;try{ok=openEmb(p,name)}finally{FILES=FILES.filter(function(x){return x!==e})}
 var sb=$("nvS");if(sb)sb.style.display="none";if(ok)nvDel(del);return ok};
window.__nvPdf=function(bufPromise,name,del){   /* shows a PDF that is not in Notes (the chat) in this same viewer: bufPromise gives its ArrayBuffer */
 var n=name||"file.pdf",p=openV("Chat/"+n,n.replace(/\.pdf$/i,""),bufPromise),sb=$("nvS");if(sb)sb.style.display="none";nvDel(del);return p};
window.__nvImage=function(src,name,dlHref,del){   /* shows any picture (a url, or a Promise of one) in this same full-screen viewer; used by the chat. dlHref = optional link for the Download button */
 var o=viewer(),my=++vTok,b=$("nvB");embOff();b.style.touchAction="";budSeen={};clearTimeout(budT);vZ=1;o.classList.remove("hidden");document.documentElement.style.overflow="hidden";goFS();
 $("nvT").textContent=name||"";nvDel(del);var sb=$("nvS");if(sb)sb.style.display="none";$("nvO").href="#";$("nvOp").style.display="none";$("nvNav").style.display="none";$("nvInfo").className="nvinfo hidden";$("nvInfo").innerHTML="";window.__nvInf=[];
 $("nvD").removeAttribute("href");$("nvD").setAttribute("download",name||"image");$("nvD").style.visibility=dlHref?"":"hidden";if(dlHref)$("nvD").href=dlHref;
 b.innerHTML='<div class="nvld">'+LD_SCENE+'<div class="tx">Bear is fetching your picture<span class="d">.</span><span class="d">.</span><span class="d">.</span></div></div>';ldBear(b);
 Promise.resolve(src).then(function(u){if(my!==vTok)return;b.innerHTML='<div class="nvi" id="nvI"><div class="nvp rdy"><img alt="" style="display:block;width:100%;height:auto"></div></div>';b.querySelector("img").src=u;if(!dlHref){$("nvD").href=u;$("nvD").style.visibility=""}})
 .catch(function(){if(my===vTok)b.innerHTML='<p class="nvm">Could not show this picture here.</p>'})};
window.__testLoading=function(){var o=viewer(),b=$("nvB"),f=FILES.filter(function(x){return x.id})[0]||FILES[0],path=f?f.p:"";   /* admin test button: shows the loading screen only, it never finishes (press Close) */
 vTok++;o.classList.remove("hidden");document.documentElement.style.overflow="hidden";
 $("nvT").textContent="🧪 Loading screen test";$("nvD").style.visibility="hidden";$("nvO").href=path?encodeURI(path):"#";$("nvO").style.visibility=(f&&f.id)?"hidden":"";
 $("nvInfo").className="nvinfo hidden";$("nvInfo").innerHTML="";$("nvNav").style.display="none";
 b.innerHTML='<div class="nvld">'+LD_SCENE+'<div class="tx">Bear is fetching your notes<span class="d">.</span><span class="d">.</span><span class="d">.</span></div><a class="nvgo nvopen" role="button" style="display:none"></a></div>';
 setOpen(b.querySelector(".nvopen"),path);ldBear(b);setOpen($("nvOp"),path)};
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("button[data-cp]");if(!b)return;var u=b.getAttribute("data-cp"),t=b.textContent;   /* copy the file link */
  function ok(){b.textContent="✓ Copied";setTimeout(function(){b.textContent=t},1600)}
  function fb(){var x=document.createElement("textarea");x.value=u;x.style.cssText="position:fixed;opacity:0";document.body.appendChild(x);x.select();try{document.execCommand("copy");ok()}catch(er){b.textContent="Copy failed"}x.remove()}
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(u).then(ok,fb);else fb()});
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a.nchip,a.nf,a.nfv,a.npin");if(!a||e.ctrlKey||e.metaKey||e.shiftKey)return;
 var p=a.getAttribute("data-p");if(p&&/\.(pdf|jpe?g|png|webp|gif)$/i.test(p)){e.preventDefault();openV(p,a.getAttribute("data-n")||"")}});

var _s=show;show=function(ids){_s(ids);if(ids.indexOf("s1")>=0){renderPins();renderOrg()}$("sn").classList.toggle("hidden",ids.indexOf("sn")<0)};
/* ----- admin tools moved to notes-admin.js (sort board, Drive links, show/hide subjects) ----- */
var stG=document.createElement("style");stG.textContent="@property --pgA{syntax:'<angle>';inherits:false;initial-value:0deg}.gl{--g1:var(--pc,var(--accent,#ff4fa3));--g2:#7c5cff;--g3:#25b6ff;position:relative;box-shadow:0 0 0 1px color-mix(in srgb,var(--g1) 80%,transparent),0 4px 14px 1px color-mix(in srgb,var(--g1) 55%,transparent),0 8px 30px 4px color-mix(in srgb,var(--g2) 45%,transparent),0 0 44px 10px color-mix(in srgb,var(--g3) 28%,transparent)}.gl::before{content:'';position:absolute;inset:-2px;border-radius:inherit;padding:var(--gbw,4px);background:linear-gradient(120deg,var(--g1),var(--g2) 45%,var(--g3));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none}html.glrun .gl.gl-on::before{background:conic-gradient(from var(--pgA),transparent 0deg,var(--g1) 50deg,var(--g2) 110deg,var(--g3) 170deg,transparent 230deg),linear-gradient(120deg,color-mix(in srgb,var(--g1) 45%,var(--panel,#fff)),color-mix(in srgb,var(--g2) 45%,var(--panel,#fff)) 45%,color-mix(in srgb,var(--g3) 45%,var(--panel,#fff)));animation:pgRun 3s linear infinite}@keyframes pgRun{to{--pgA:360deg}}@media (prefers-reduced-motion:reduce){html.glrun .gl.gl-on::before{animation:none}}.nfw{position:relative}.nfs{position:absolute;right:8px;top:9px;width:36px;height:36px;padding:0;margin:0;border:0;border-radius:50%;background:none;color:var(--muted);font-size:21px;line-height:1;cursor:pointer;box-shadow:none;transform:none;z-index:1}.nfs.on{color:#f5b301}.nfw .nf{padding-right:46px}.nfw.org .nfs{right:46px}#nvS.on{color:#ffd54a}.nflist.cmp .nfs{right:36px;top:5px;width:28px;height:28px;font-size:18px}.nflist.cmp .nf{padding-right:68px}.nflist.cmp .nfw.org .nfs{right:68px}.npdf{display:inline-block;min-width:26px;padding:1px 4px;margin-right:3px;border-radius:5px;background:#e53935;color:#fff;font:800 9px/1.35 system-ui,sans-serif;letter-spacing:.4px;text-align:center;vertical-align:1px;box-shadow:0 0 0 1px rgba(255,255,255,.55)}.npgh[data-fold]{cursor:pointer;user-select:none}.npgi{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start}.npg.fold .npgi{display:none}";document.head.appendChild(stG);   // ✨ glow of a pinned file (pulsing light + a shine sweeping across)
function boardDlg(){var A=window.__notesAdmin;if(A&&A.boardDlg)return A.boardDlg.apply(null,arguments);alert("notes-admin.js is not loaded.")}
function drvDlg(){var A=window.__notesAdmin;if(A&&A.drvDlg)return A.drvDlg.apply(null,arguments);alert("notes-admin.js is not loaded.")}
function prioDlg(){var A=window.__notesAdmin;if(A&&A.prioDlg)return A.prioDlg.apply(null,arguments);alert("notes-admin.js is not loaded.")} function visDlg(){var A=window.__notesAdmin;if(A&&A.visDlg)return A.visDlg.apply(null,arguments);alert("notes-admin.js is not loaded.")}
var __c=window.__notesCtx=Object.create(null);function __d(n,g,s){Object.defineProperty(__c,n,{get:g,set:s,configurable:true})}
__d("pcol",function(){return pcol},function(v){pcol=v});__d("prioOrder",function(){return prioOrder},function(v){prioOrder=v});__d("rowHtml",function(){return rowHtml},function(v){rowHtml=v});
__d("ALL",function(){return ALL},function(v){ALL=v});
__d("CATS",function(){return CATS},function(v){CATS=v});
__d("CFG",function(){return CFG},function(v){CFG=v});
__d("FILES",function(){return FILES},function(v){FILES=v});
__d("IMPNAME",function(){return IMPNAME},function(v){IMPNAME=v});
__d("IMP_ST",function(){return IMP_ST},function(v){IMP_ST=v});
__d("META",function(){return META},function(v){META=v});
__d("OTHERS",function(){return OTHERS},function(v){OTHERS=v});
__d("buildAll",function(){return buildAll},function(v){buildAll=v});
__d("cfgSave",function(){return cfgSave},function(v){cfgSave=v});
__d("curCat",function(){return curCat},function(v){curCat=v});
__d("curTab",function(){return curTab},function(v){curTab=v});
__d("eff",function(){return eff},function(v){eff=v});
__d("esc",function(){return esc},function(v){esc=v});
__d("fileOf",function(){return fileOf},function(v){fileOf=v});
__d("labelOf",function(){return labelOf},function(v){labelOf=v});
__d("linkDlg",function(){return linkDlg},function(v){linkDlg=v});
__d("lkAct",function(){return lkAct},function(v){lkAct=v});
__d("metaSet",function(){return metaSet},function(v){metaSet=v});
__d("modal",function(){return modal},function(v){modal=v});
__d("q",function(){return q},function(v){q=v});
__d("refreshAll",function(){return refreshAll},function(v){refreshAll=v});
__d("render",function(){return render},function(v){render=v});
__d("bodyHtml",function(){return bodyHtml},function(v){bodyHtml=v});
__d("cpBtn",function(){return cpBtn},function(v){cpBtn=v});
})();
/* keeps the second gradient colour (--accent2) and the pink accent (--accent3) in step with the chosen theme, even if another file forgets to set them.
   Lavender keeps its own violet/pink pair (the look it always had); every other theme (Starry night too) takes both from --accent. */
(function(){var s=document.documentElement.style,busy=false;
 function put(n,v){if(s.getPropertyValue(n)!==v)s.setProperty(n,v)}
 function sync(){if(busy)return;busy=true;
  try{var a=(s.getPropertyValue("--accent")||"").trim(),m=/^#([0-9a-f]{6})$/i.exec(a);
   if(m){if(a.toLowerCase()==="#d8bbff"){put("--accent2","#8a4dff");put("--accent3","#ff69b4")}
    else{var c=[1,3,5].map(function(i){return parseInt(a.slice(i,i+2),16)}),dark=matchMedia("(prefers-color-scheme: dark)").matches;
     put("--accent2",dark?a:"rgb("+c.map(function(v){return Math.round(v*.72)}).join(",")+")");put("--accent3",a)}}}catch(e){}
  busy=false}
 sync();new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:["style"]})})();

var stT=document.createElement("style");stT.textContent=".ntwrap{overflow-x:auto}.ntbl{width:100%;border-collapse:collapse;font-size:.95em}.ntbl th,.ntbl td{padding:6px 8px;border-bottom:1px solid rgba(128,128,128,.3);text-align:left;vertical-align:top}.ntbl th{color:var(--accent2,#8a4dff)}.ntbl td:last-child{font-weight:700;white-space:nowrap}.ntbl .nth td{font-weight:700;color:#d6339a;padding-top:12px;white-space:normal}.ntnote{font-size:.9em;opacity:.8;margin:2px 0 6px}";document.head.appendChild(stT);
window.addEventListener("rolechange",function(){try{refreshAll()}catch(e){}});
(function(){var s=document.createElement("style");s.textContent=".nf{border:2px solid color-mix(in srgb,var(--accent) 55%,#fff)!important}.nf.pr{border-left-color:var(--pc,var(--accent))!important;border-left-width:5px!important}.nchip{border:2px solid color-mix(in srgb,var(--accent) 45%,#fff)!important}";document.head.appendChild(s)})();
/* the new Notes view (Drive folders). It stays asleep until the Script property FM_ON = 1 */
(function(){try{var j=document.createElement("script");j.src="library.js?v="+(window.__V||Date.now());j.async=true;document.head.appendChild(j)}catch(e){}})();
/* narrow screens: buttons on one row WITH their words, the file name in small letters on its own line underneath */
(function(){var c=document.createElement("style");c.textContent="@media (max-width:560px){"+
"html body .nv.nv .nvh.nvh{flex-wrap:wrap!important;row-gap:1px!important;column-gap:3px!important;padding:3px 4px 2px!important}"+
"html body .nv.nv .nvh.nvh #nvT{order:99!important;flex:1 0 100%!important;text-align:center!important;font-size:10.5px!important;line-height:13px!important;padding:0 4px!important;margin:0!important}"+
"html body .nv.nv .nvh.nvh>button,html body .nv.nv .nvh.nvh>a{flex:1 1 0!important;min-width:0!important;max-width:none!important;padding:2px 1px!important;font-size:14px!important;line-height:1!important;text-align:center;overflow:hidden}"+
"html body .nv.nv .nvh.nvh>button .nl,html body .nv.nv .nvh.nvh>a .nl{display:block!important;white-space:nowrap}"+
"html body .nv.nv .nvh.nvh>#nvM,html body .nv.nv .nvh.nvh>#nvP{flex:0 0 28px!important}}";
document.head.appendChild(c)})();

/* "Last opened" button at the top of the home screen */
(function(){var KEY="lastFile";
function draw(){var home=document.getElementById("s1");if(!home)return;var v=null;try{v=JSON.parse(localStorage.getItem(KEY)||"null")}catch(e){}if(!v||!v.p||!v.n)return;
 var a=document.getElementById("lastOpen");
 if(!a){a=document.createElement("a");a.id="lastOpen";a.className="nfv";a.href="#";a.style.cssText="display:flex;align-items:center;gap:8px;margin:0 0 10px;padding:10px 14px;border:2px solid var(--accent,#ff9acb);border-radius:14px;text-decoration:none;color:inherit;font-weight:700;font-size:14px;min-width:0";
  a.innerHTML='<span>\uD83D\uDD52</span><span style="opacity:.7;font-weight:600;white-space:nowrap">Last opened</span><span class="t" style="flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis"></span><span>\u203A</span>';home.insertBefore(a,home.firstChild)}
 else if(home.firstChild!==a)home.insertBefore(a,home.firstChild);
 a.setAttribute("data-p",v.p);a.setAttribute("data-n",v.n);a.querySelector(".t").textContent=v.n}
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a.nchip,a.nf,a.nfv,a.npin");if(!a)return;var p=a.getAttribute("data-p"),n=a.getAttribute("data-n")||(a.textContent||"").trim();
 if(p&&n){try{localStorage.setItem(KEY,JSON.stringify({p:p,n:n.slice(0,100)}))}catch(x){}setTimeout(draw,0)}},true);
window.addEventListener("pageshow",draw);draw();setTimeout(draw,1500);setTimeout(draw,4000)})();