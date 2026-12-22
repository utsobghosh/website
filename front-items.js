/* front-items.js : the list on the front screen ("Which file do you want?") can be edited from the website, and cover pages can have text boxes.
   Loaded by index.html BEFORE app.js. Needs the Apps Script part Code-front.gs (shared list + student names).
   - Admin: on the front screen press "✏️ Edit list" (asks the admin PIN) > "➕ Add to list" > pick a file from your Drive folder.
       Cover page = a Word (.docx) file with fields written like {{Teacher}} {{Course}} {{Name}} {{ID}} {{Section}} {{Date}}.
       Every field becomes a text box. Name / ID / Section / Date fill themselves; the student can still change everything.
       Plain file = anything else (PDF, photo…), the student taps it and it downloads.
   - Name lookup: when a student types an ID that is not in STUDENTS, the name is looked up in the Google Sheet (tab "Names", filled
     by everyone who types their name once). */
(function(){
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function sleep(ms){return new Promise(function(r){setTimeout(r,ms)})}
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){}return null}

// ===== cover page fields: {{Field}} inside a Word file (works even when Word split the text into pieces) =====
var NAMEK={name:1,studentname:1,fullname:1,yourname:1,nameofstudent:1,nameofthestudent:1},
    IDK={id:1,reg:1,regno:1,registration:1,registrationno:1,registrationnumber:1,regnumber:1,studentid:1,roll:1,rollno:1,idno:1,idnumber:1},
    SECK={section:1,sec:1},DATEK={date:1,submissiondate:1,dateofsubmission:1,submitdate:1};
function nk(k){return String(k).toLowerCase().replace(/[^a-z0-9]/g,"")}
function role(k){k=nk(k);return NAMEK[k]?"name":IDK[k]?"id":SECK[k]?"sec":DATEK[k]?"date":""}
function label(k){k=String(k).replace(/[_-]+/g," ").replace(/([a-z])([A-Z])/g,"$1 $2").trim();return k.charAt(0).toUpperCase()+k.slice(1)}
var PRE="\\{\\{\\s*([^{}]+?)\\s*\\}\\}";
function paras(xml,fn){return xml.replace(/<w:p[ >][\s\S]*?<\/w:p>/g,fn)}
function texts(p){var ts=[],re=/(<w:t(?: [^>]*)?>)([^<]*)(<\/w:t>)/g,m,txt="";
 while((m=re.exec(p))){ts.push({s:m.index,e:re.lastIndex,o:m[1],t:m[2],c:m[3],st:txt.length});txt+=m[2]}return{ts:ts,txt:txt}}
function keyOf(m){return m.replace(/&amp;/g,"&").trim()}
function scan(xml){var keys=[],seen={};
 paras(xml,function(p){var r=texts(p);if(r.txt.indexOf("{{")<0)return p;var re=new RegExp(PRE,"g"),m;
  while((m=re.exec(r.txt))){var k=keyOf(m[1]),n=nk(k);if(n&&!seen[n]){seen[n]=1;keys.push(k)}}return p});
 return keys}
function fill(xml,get){   // get(key) -> text to put in
 return paras(xml,function(p){var r=texts(p);if(r.txt.indexOf("{{")<0)return p;
  var re=new RegExp(PRE,"g"),m,spans=[];
  while((m=re.exec(r.txt))){var v=get(keyOf(m[1]));if(v!=null)spans.push({a:m.index,b:m.index+m[0].length,v:esc(v)})}
  if(!spans.length||!r.ts.length)return p;
  var out=r.ts.map(function(){return""}),ti=0,i,j;
  for(i=0;i<r.txt.length;i++){
   while(ti<r.ts.length-1&&i>=r.ts[ti+1].st)ti++;
   var sp=null;for(j=0;j<spans.length;j++)if(i>=spans[j].a&&i<spans[j].b){sp=spans[j];break}
   if(sp){if(i===sp.a)out[ti]+=sp.v}else out[ti]+=r.txt.charAt(i)}
  var res="",pos=0;
  r.ts.forEach(function(t,k){res+=p.slice(pos,t.s)+t.o.replace(/^<w:t(?: [^>]*)?>/,'<w:t xml:space="preserve">')+out[k]+t.c;pos=t.e});
  return res+p.slice(pos)})}
window.CoverFields={nk:nk,role:role,label:label,scan:scan,fill:fill};

// ===== the shared front list =====
var KEY="frontCache",RAW=[],TPL={};
function items(){return RAW}
async function once(){var c=new AbortController(),t=setTimeout(function(){c.abort()},12000);
 try{var r=await fetch(SCRIPT_URL+"?front=1",{signal:c.signal}),d=await r.json();if(!d||!d.ok||!Array.isArray(d.items))throw new Error("no front part");return d.items}
 finally{clearTimeout(t)}}
var LAY={order:[],hide:[]},BASE=null;   // LAY = order of the ids + hidden ids, shared by everybody (Code-layout.gs)
try{var l0=JSON.parse(ls("frontLayout")||"null");if(l0&&Array.isArray(l0.order)&&Array.isArray(l0.hide))LAY=l0}catch(e){}
function apply(list){
 RAW=list;
 if(!BASE)BASE=OPTIONS.filter(function(o){return!o.dyn&&!o.upload});   // the lines written in index.html
 var ups=OPTIONS.filter(function(o){return o.upload}),
 dyn=list.map(function(x){return{id:"f-"+x.id,fid:x.id,dyn:1,kind:x.kind==="cover"?"cover":"file",title:x.title,desc:x.desc||"",pages:1,did:x.did,fname:x.fname||"",mime:x.mime||"",fields:x.fields||[],thumb:x.thumb||"",thumbId:x.thumbId||""}}),
 all=dyn.concat(BASE),pos={},hide={};
 LAY.order.forEach(function(id,i){pos[id]=i});LAY.hide.forEach(function(id){hide[id]=1});
 var has=function(o){return Object.prototype.hasOwnProperty.call(pos,o.id)};
 all=all.filter(function(o){return!has(o)}).concat(all.filter(has).sort(function(a,b){return pos[a.id]-pos[b.id]}));   // new files (not ordered yet) first
 all.forEach(function(o){if(hide[o.id])o.hid=1;else delete o.hid});   // hid = hidden from students (stays in OPTIONS so old orders still match)
 OPTIONS.length=0;Array.prototype.push.apply(OPTIONS,ups.concat(all.filter(function(o){return!o.hid}),all.filter(function(o){return o.hid})));
 if(window.__renderOpts)window.__renderOpts()}
async function onceLay(){var c=new AbortController(),t=setTimeout(function(){c.abort()},12000);
 try{var r=await fetch(SCRIPT_URL+"?layout=1",{signal:c.signal}),d=await r.json();
  return d&&d.ok&&Array.isArray(d.order)&&Array.isArray(d.hide)?{order:d.order,hide:d.hide}:null}
 catch(e){return null}finally{clearTimeout(t)}}
async function load(){var pause=[1500,4000,8000];
 for(var i=0;i<=pause.length;i++){try{var rs=await Promise.all([once(),onceLay()]),it=rs[0];if(rs[1]){LAY=rs[1];ls("frontLayout",JSON.stringify(LAY))}ls(KEY,JSON.stringify(it));apply(it);return it}catch(e){if(i<pause.length)await sleep(pause[i])}}
 return null}
if(typeof SCRIPT_URL!=="undefined"&&SCRIPT_URL){
 try{var c0=JSON.parse(ls(KEY)||"null");apply(Array.isArray(c0)?c0:[])}catch(e){}   // last list known: shows at once
 window.__frontReady=Promise.race([load(),sleep(3500)])}

// ===== Drive file -> base64 (through the Google script; "denied" when the file is not shared as anyone with the link) =====
async function b64(id){var r=await fetch(SCRIPT_URL+"?dfile="+encodeURIComponent(id)),t=(await r.text()).trim();
 if(!t||t==="denied"||t.length<50)throw new Error("Drive file not available (is it shared as anyone with the link?)");return t}
function bytes(t){var s=atob(t),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}
window.__frontTpl=async function(o){if(o.tpl)return o.tpl;if(!TPL[o.did])TPL[o.did]=b64(o.did).catch(function(e){delete TPL[o.did];throw e});o.tpl=await TPL[o.did];return o.tpl};
window.__frontDl=async function(o,b){var t=b&&b.innerHTML;
 try{if(b)b.disabled=true;var u=bytes(await b64(o.did));
  var ex=(/\.[A-Za-z0-9]{1,5}$/.exec(o.fname||"")||[""])[0]||({"application/pdf":".pdf","image/jpeg":".jpg","image/png":".png","image/webp":".webp","application/vnd.openxmlformats-officedocument.wordprocessingml.document":".docx","application/vnd.openxmlformats-officedocument.presentationml.presentation":".pptx"})[o.mime]||"";
  await save(new Blob([u],{type:o.mime||"application/octet-stream"}),(String(o.title).replace(/[\\\/:*?"<>|]+/g," ").trim()||"file")+ex);
  if(b)b.innerHTML='<span class="tx">✅ '+esc(o.title)+'<small>Downloaded. Look in your Downloads folder (or the Files app)</small></span>';
  setTimeout(function(){if(b){b.innerHTML=t;b.disabled=false}},2500)}
 catch(e){if(b){b.innerHTML=t;b.disabled=false}
  if(confirm("Could not download it here ("+(e.message||e)+"). Open it in Google Drive instead?"))window.open("https://drive.google.com/file/d/"+encodeURIComponent(o.did)+"/view","_blank")}};

// ===== text boxes of a cover page (on the "About you" card) =====
function today(){try{return new Date().toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"})}catch(e){return""}}
window.__frontFields=function(o){
 var c=document.getElementById("dynFields");
 if(!c){var ex=document.getElementById("extra");if(!ex)return;c=document.createElement("div");c.id="dynFields";ex.parentNode.insertBefore(c,ex.nextSibling)}
 c.innerHTML="";if(!o||o.kind!=="cover")return;
 var saved={},seen={};try{saved=JSON.parse(ls("dynv")||"{}")||{}}catch(e){}
 (o.fields||[]).forEach(function(k){var n=nk(k),r=role(k);if(!n||seen[n]||r==="name"||r==="id"||r==="sec")return;seen[n]=1;
  var v=r==="date"?today():(saved[o.id+":"+n]||"");
  c.insertAdjacentHTML("beforeend",'<label for="dv_'+n+'">'+esc(label(k))+'</label><input id="dv_'+n+'" data-k="'+n+'" value="'+esc(v)+'" autocomplete="off">')})};
window.__frontCollect=function(o){var v={},saved={};try{saved=JSON.parse(ls("dynv")||"{}")||{}}catch(e){}
 [].forEach.call(document.querySelectorAll("#dynFields input[data-k]"),function(i){var n=i.getAttribute("data-k");v[n]=i.value.trim();if(role(n)!=="date")saved[o.id+":"+n]=v[n]});
 ls("dynv",JSON.stringify(saved));return v};
// values go into the printing note ("Fields: Teacher=…; Course=…") so the admin sees them and can rebuild the file
window.__frontFv=function(o,vals){var out=[];(o.fields||[]).forEach(function(k){var n=nk(k);if(vals&&vals[n]&&role(k)!=="name"&&role(k)!=="id"&&role(k)!=="sec")out.push(label(k)+"="+vals[n])});return out.join("; ")};
window.__frontParse=function(o,note){var m=/^Fields: (.*?)(?: · |$)/.exec(String(note||"")),v={};if(!m)return v;
 m[1].split("; ").forEach(function(p){var i=p.indexOf("=");if(i>0)v[nk(p.slice(0,i))]=p.slice(i+1)});return v};

// ===== names of students who are not in the STUDENTS list =====
function nmCache(){try{return JSON.parse(ls("nmCache")||"{}")||{}}catch(e){return{}}}
async function lookup(id){var c=nmCache();if(c[id])return c[id];
 try{var r=await (await fetch(SCRIPT_URL+"?nm="+id)).json();if(r&&r.ok&&r.name){c[id]=r.name;ls("nmCache",JSON.stringify(c));return r.name}}catch(e){}return""}
window.__frontSaveName=function(id,name){
 if(typeof SCRIPT_URL==="undefined"||!SCRIPT_URL||!/^\d{8}$/.test(id)||!name||name==="-"||(typeof STUDENTS!=="undefined"&&STUDENTS[id]))return;
 var c=nmCache();if(c[id]===name)return;c[id]=name;ls("nmCache",JSON.stringify(c));
 try{fetch(SCRIPT_URL,{method:"POST",body:JSON.stringify({action:"name",id:id,name:name})}).catch(function(){})}catch(e){}};
(function(){var s=document.getElementById("sid"),n=document.getElementById("sname");if(!s||!n)return;
 s.addEventListener("input",function(){var id=s.value.trim();if(!/^\d{8}$/.test(id)||(typeof STUDENTS!=="undefined"&&STUDENTS[id]))return;
  lookup(id).then(function(nm){if(nm&&s.value.trim()===id&&!n.value.trim())n.value=nm})})})();

// ===== admin: edit the list =====
var adm=false;
function pin(){var p="";try{p=sessionStorage.getItem("pin")||""}catch(e){}
 if(!p){p=prompt("Admin PIN")||"";if(p){try{sessionStorage.setItem("pin",p)}catch(e){}}}return p}
async function send(op,extra){var p=pin();if(!p)return false;var body={action:"front",pin:p,op:op};for(var k in extra)body[k]=extra[k];
 try{var r=await (await fetch(SCRIPT_URL,{method:"POST",body:JSON.stringify(body)})).json();
  if(r&&r.error==="pin"){try{sessionStorage.removeItem("pin")}catch(e){}alert("Wrong PIN");return false}
  if(!r||!r.ok){alert("The Apps Script does not have the front-list part yet (Code-front.gs + New version).");return false}
  var it=await once();ls(KEY,JSON.stringify(it));apply(it);return true}
 catch(e){alert("Could not save: "+(e.message||e));return false}}
function btn(t,fn,cls){var b=document.createElement("button");b.type="button";b.className=cls||"s";b.textContent=t;b.style.cssText="padding:4px 10px;margin:0";b.onclick=fn;return b}
function modal(html){var m=document.createElement("div");m.className="modal";m.innerHTML='<div class="mbox" style="max-height:88vh;overflow:auto;width:100%;max-width:460px;text-align:left">'+html+"</div>";document.body.appendChild(m);return m}
function guessMime(n){n=String(n).toLowerCase();return /\.pdf$/.test(n)?"application/pdf":/\.jpe?g$/.test(n)?"image/jpeg":/\.png$/.test(n)?"image/png":/\.webp$/.test(n)?"image/webp":/\.docx$/.test(n)?"application/vnd.openxmlformats-officedocument.wordprocessingml.document":/\.pptx$/.test(n)?"application/vnd.openxmlformats-officedocument.presentationml.presentation":""}
// ===== cover-page dialog: bigger, lists the cover-page Drive folder, direct upload into that folder, live preview =====
var COVER_FOLDER="17UsztoO1QtThje7NK-OXXvJ0X206YEdx";
(function(){var st=document.createElement("style");st.id="faCss";
 st.textContent=[
 '.fam{width:100%;max-width:680px;max-height:92vh;display:flex;flex-direction:column;text-align:left;padding:0;overflow:hidden;border-color:var(--accentD,#f5a524);border-radius:22px}',
 '.fam.big{max-width:940px}',
 '.fam .fh{display:flex;align-items:center;gap:12px;padding:18px 20px 14px;border-bottom:1px solid var(--line)}',
 '.fam .fh .fi{font-size:30px;line-height:1;flex:0 0 auto}',
 '.fam .fh h3{margin:0;font-size:20px;line-height:1.25}',
 '.fam .fh p{margin:2px 0 0;font-size:13px;color:var(--muted)}',
 '.fam .fh .fx{margin:0 0 0 auto;border:0;background:transparent;color:var(--muted);font-size:20px;cursor:pointer;padding:6px 10px;border-radius:10px;box-shadow:none;min-height:0;align-self:flex-start}',
 '.fam .fb{padding:16px 20px;overflow:auto;flex:1;min-height:0}',
 '.fam .ff{display:flex;gap:10px;justify-content:flex-end;align-items:center;padding:12px 20px;border-top:1px solid var(--line);background:var(--panel)}',
 '.fam .ff button{margin:0}',
 '.fam .frow1{display:flex;gap:10px;flex-wrap:wrap;align-items:stretch}',
 '.fam .fsearch{flex:1 1 220px;position:relative}',
 '.fam .fsearch input{padding-left:38px;min-height:48px}',
 '.fam .fsearch::before{content:"🔍";position:absolute;left:12px;top:50%;transform:translateY(-50%);font-size:15px;opacity:.75;pointer-events:none}',
 '.fam .fup{flex:0 0 auto;margin:0;min-height:48px;white-space:nowrap}',
 '.fam .fstat{font-size:13px;color:var(--muted);margin-top:10px;min-height:18px}',
 '.fam .fstat.fok{color:var(--ok);font-weight:700}',
 '.fam .flist{margin:8px 0 0;max-height:42vh;overflow:auto;display:flex;flex-direction:column;gap:8px;padding-right:2px}',
 '.fam .fitem{display:flex;align-items:center;gap:12px;width:100%;padding:11px 14px;border:2px solid var(--line);border-radius:14px;background:var(--panel);color:inherit;font:inherit;cursor:pointer;text-align:left;margin:0;box-shadow:none}',
 '.fam .fitem:hover{border-color:var(--accent);transform:none;filter:none}',
 '.fam .fitem.on{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 12%,var(--panel))}',
 '.fam .fitem .ic{font-size:24px;flex:0 0 auto}',
 '.fam .fitem .nm{display:block;font-weight:700;font-size:15px;word-break:break-word;line-height:1.3}',
 '.fam .fitem .mt{display:block;font-size:12px;color:var(--muted);margin-top:2px}',
 '.fam .fitem .ck{margin-left:auto;font-size:18px;color:var(--accent);opacity:0;flex:0 0 auto}',
 '.fam .fitem.on .ck{opacity:1}',
 '.fam .fsep{display:flex;align-items:center;gap:10px;margin:16px 0 8px;color:var(--muted);font-size:12.5px;font-weight:700}',
 '.fam .fsep::before,.fam .fsep::after{content:"";flex:1;height:1px;background:var(--line)}',
 '.fam .fnote{font-size:12.5px;color:var(--muted);margin-top:8px;line-height:1.5}',
 '.fam .fnote a{color:var(--accent);font-weight:700}',
 '.fam .fempty{padding:24px 12px;text-align:center;border:2px dashed var(--line);border-radius:14px;color:var(--muted);font-size:14px}',
 '.fam .fspin{display:inline-block;width:16px;height:16px;border:2px solid var(--line);border-top-color:var(--accent);border-radius:50%;animation:faSp .7s linear infinite;vertical-align:-3px;margin-right:6px}',
 '@keyframes faSp{to{transform:rotate(360deg)}}',
 '.fam .ferr{margin-top:10px;font-size:13.5px;padding:10px 12px;border-radius:10px;background:rgba(214,69,69,.1);border:1.5px solid var(--bad,#d64545);color:var(--bad,#d64545);font-weight:600}',
 '.fam .cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:20px;align-items:start}',
 '.fam label{display:block;font-weight:700;font-size:13.5px;margin:14px 0 5px}',
 '.fam label:first-child{margin-top:0}',
 '.fam input,.fam select{font-size:16px;min-height:48px}',
 '.fam .chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}',
 '.fam .chipf{display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:999px;background:color-mix(in srgb,var(--accent) 14%,var(--panel));border:1.5px solid var(--accentD);font-size:12.5px;font-weight:700}',
 '.fam .chipf.auto{background:rgba(31,138,84,.12);border-color:var(--ok);color:var(--ok)}',
 '.fam .pv{border:2px solid var(--line);border-radius:14px;background:#e9ebef;overflow:auto;max-height:58vh;min-height:220px}',
 '.fam .pv .pvh{padding:8px 12px;font-size:12.5px;font-weight:700;color:var(--muted);background:var(--panel);border-bottom:1px solid var(--line);position:sticky;top:0;z-index:2}',
 '.fam .pv .docx-wrapper{background:transparent!important;padding:8px!important}',
 '@media(max-width:760px){.fam .cols{grid-template-columns:1fr}.fam .flist{max-height:36vh}.fam .fh{padding:14px 16px 12px}.fam .fb{padding:14px 16px}.fam .ff{padding:10px 16px}.fam .pv{max-height:44vh}}'
 ].join("");document.head.appendChild(st)})();
function sessPin(){try{return sessionStorage.getItem("pin")||""}catch(e){return""}}
function coverList(fresh){return fetch(SCRIPT_URL+"?folder="+COVER_FOLDER+(fresh?"&fresh=1&pin="+encodeURIComponent(sessPin()):"")).then(function(r){return r.json()}).then(function(d){
 if(d&&d.ok&&Array.isArray(d.files))return d.files.filter(function(f){return !/\/Previews\//i.test("/"+f.p)&&!/preview\.jpe?g$/i.test(String(f.p))});   // hide the preview pictures kept in the Previews sub-folder
 if(d&&d.error==="private")throw new Error("The cover-page folder is not shared as “Anyone with the link”.");
 throw new Error((d&&d.error)||"Could not read the cover-page folder.")})}
async function uploadCover(file){
 if(!/\.docx$/i.test(file.name))throw new Error("Please choose a Word .docx file — that is what a cover page must be.");
 if(file.size>15*1024*1024)throw new Error("The file is too big (max 15 MB).");
 var p=sessPin();if(!p)throw new Error("Admin PIN is missing. Close this and press ✏️ Edit list again.");
 var data=await new Promise(function(res,rej){var fr=new FileReader();fr.onload=function(){res(String(fr.result).split(",")[1]||"")};fr.onerror=function(){rej(new Error("Could not read the file."))};fr.readAsDataURL(file)});
 var r=await(await fetch(SCRIPT_URL,{method:"POST",body:JSON.stringify({action:"coverUpload",pin:p,name:file.name,data:data})})).json();
 if(r&&r.error==="pin"){try{sessionStorage.removeItem("pin")}catch(e){}throw new Error("Wrong admin PIN — reload the page and try again.")}
 if(!r||!r.ok)throw new Error((r&&r.error)||"The Google script does not have the cover-upload part yet. Paste the new code.gs in Apps Script and deploy a New version.");
 r.data=data;return r}
// uploads a small preview JPEG (data URL from docxThumb) to the Previews sub-folder of the cover folder -> returns its Drive id ("" on failure)
async function uploadThumb(dataUrl,name,oldId){
 try{
  if(!dataUrl||dataUrl.indexOf("base64,")<0)return "";
  var p=sessPin();if(!p)return "";
  var r=await(await fetch(SCRIPT_URL,{method:"POST",body:JSON.stringify({action:"coverThumb",pin:p,name:(String(name||"cover").replace(/\.docx$/i,"")||"cover")+"-preview.jpg",data:dataUrl.split(",")[1],old:oldId||""})})).json();
  if(r&&r.error==="pin"){try{sessionStorage.removeItem("pin")}catch(e){}return ""}
  return (r&&r.ok&&r.id)?r.id:"";
 }catch(e){return ""}}
function bigModal(){var m=document.createElement("div");m.className="modal";m.setAttribute("role","dialog");m.setAttribute("aria-modal","true");m.innerHTML='<div class="mbox fam"></div>';document.body.appendChild(m);
 m.addEventListener("click",function(e){if(e.target===m)m.remove()});
 m.addEventListener("keydown",function(e){if(e.key==="Escape")m.remove()});
 return m}
function fmtDate(t){if(!t)return"";try{return new Date(t).toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"})}catch(e){return""}}
// small preview picture (JPEG data URL) of page 1 of a Word cover page — saved with the item so its button shows the page
function docxThumb(raw){return new Promise(function(res){
 try{
  var host=document.createElement("div");host.style.cssText="position:fixed;left:-9999px;top:0;width:816px;background:#fff;pointer-events:none;z-index:-1";
  document.body.appendChild(host);
  var bin=atob(raw),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  var blob=new Blob([u],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
  if(!window.docx||!window.docx.renderAsync)throw 0;
  window.docx.renderAsync(blob,host,null,{className:"docx",inWrapper:true,ignoreLastRenderedPageBreak:true}).then(function(){
   var sec=host.querySelector("section.docx");if(!sec)throw 0;
   return (window.html2canvas?Promise.resolve():addScript(H2C)).then(function(){
    var w=Math.max(1,sec.offsetWidth||816);
    return window.html2canvas(sec,{scale:Math.min(1,180/w),backgroundColor:"#fff",logging:false,useCORS:true});
   });
  }).then(function(c){
   var d=c.toDataURL("image/jpeg",.62);
   if(d.length>38000){var c2=document.createElement("canvas");c2.width=120;c2.height=Math.max(1,Math.round(c.height*120/c.width));c2.getContext("2d").drawImage(c,0,0,c2.width,c2.height);d=c2.toDataURL("image/jpeg",.5)}
   try{host.remove()}catch(e){}
   res(d.length>40000?"":d);
  }).catch(function(){try{host.remove()}catch(e){}res("")});
 }catch(e){res("")}
})}
function fmtSize(b){b=+b||0;return b>=1048576?(b/1048576).toFixed(1)+" MB":Math.max(1,Math.round(b/1024))+" KB"}
function openAdd(){
 var files=[],loading=true,err="",ch=null,upBusy=false,msg="";
 var m=bigModal(),box=m.querySelector(".fam");
 box.innerHTML='<div class="fh"><span class="fi">📝</span><div><h3>Add a cover page</h3><p>Pick a Word file from your cover-page folder, or upload a new one.</p></div><button type="button" class="fx" data-a="x" aria-label="Close">✕</button></div>'+
  '<div class="fb">'+
   '<div class="frow1"><div class="fsearch"><input id="faQ" placeholder="Search cover pages…" autocomplete="off"></div><button type="button" class="p fup" id="faUp">📤 Upload cover page</button></div>'+
   '<input type="file" id="faFile" class="hid" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document">'+
   '<div class="fstat" id="faStat"></div><div class="flist" id="faL"></div>'+
   '<div class="fsep">or paste a Drive link / file ID</div>'+
   '<input id="faLink" placeholder="https://drive.google.com/file/d/…/view" autocomplete="off">'+
   '<div class="fnote">Uploads go straight into your cover-page folder in Google Drive (shared “anyone with the link” automatically). <a href="https://drive.google.com/drive/folders/'+COVER_FOLDER+'" target="_blank" rel="noopener">Open the folder ↗</a></div>'+
   '<div class="errmsg hidden ferr" id="faE"></div>'+
  '</div>'+
  '<div class="ff"><button type="button" class="s" data-a="x">Cancel</button><button type="button" class="p" id="faGo">Next →</button></div>';
 var $=function(i){return box.querySelector("#"+i)};
 function errTxt(t){var e=$("faE");e.textContent=t||"";e.classList.toggle("hidden",!t)}
 function renderList(){
  var q=($("faQ")?$("faQ").value:"").toLowerCase().trim(),L=$("faL"),st=$("faStat");if(!L)return;
  if(loading){st.innerHTML='<span class="fspin"></span>Loading files from Drive…';L.innerHTML="";st.classList.remove("fok");return}
  var list=files.filter(function(f){return!q||String(f.p).toLowerCase().indexOf(q)>=0});
  st.textContent=msg||(files.length?files.length+" Word file"+(files.length===1?"":"s")+" in the cover-page folder":"");
  st.classList.toggle("fok",!!msg);
  if(!list.length){L.innerHTML='<div class="fempty">'+(files.length?"No file matches “"+esc(q)+"”.":"This folder has no files yet. Press <b>📤 Upload cover page</b> to add your first .docx.")+"</div>";return}
  L.innerHTML=list.map(function(f){var nm=String(f.p).split("/").pop(),dir=String(f.p).split("/").slice(0,-1).join("/"),sel=ch&&ch.id===f.id;
   return '<button type="button" class="fitem'+(sel?" on":"")+'" data-id="'+esc(f.id)+'"><span class="ic">'+(/\.docx$/i.test(nm)?"📘":"📄")+'</span><span style="min-width:0"><span class="nm">'+esc(nm)+'</span><span class="mt">'+esc(fmtSize(f.s))+" · "+esc(fmtDate(f.t))+(dir?" · "+esc(dir):"")+'</span></span><span class="ck">✓</span></button>'}).join("");
 }
 function load(fresh){loading=true;err="";renderList();coverList(fresh).then(function(fs){files=fs.sort(function(a,b){var da=/\.docx$/i.test(a.p)?0:1,db=/\.docx$/i.test(b.p)?0:1;return da-db||String(a.p).localeCompare(String(b.p))})}).catch(function(e){files=[];err=e&&e.message||String(e)}).then(function(){loading=false;renderList();if(err)errTxt(err)})}
 $("faQ").addEventListener("input",renderList);
 $("faLink").addEventListener("input",function(){if(this.value.trim())errTxt("")});
 $("faUp").onclick=function(){if(upBusy)return;errTxt("");$("faFile").click()};
 $("faFile").onchange=async function(){var f=this.files&&this.files[0];this.value="";if(!f)return;upBusy=true;msg="";errTxt("");
  $("faStat").innerHTML='<span class="fspin"></span>Uploading '+esc(f.name)+" to Drive…";
  try{var r=await uploadCover(f);ch={id:r.id,name:r.name||f.name,thumbId:""};
   $("faStat").innerHTML='<span class="fspin"></span>Making the preview picture…';
   var th=await docxThumb(r.data).catch(function(){return""});if(th)ch.thumbId=await uploadThumb(th,ch.name,"");
   msg="✅ Uploaded “"+(r.name||f.name)+"”"+(ch.thumbId?" with its preview":"")+" to the folder and selected it. Press Next →";files=await coverList(true).catch(function(){return files.concat([{id:ch.id,p:ch.name,t:Date.now(),s:f.size}])})}
  catch(e){errTxt((e&&e.message)||String(e))}
  upBusy=false;loading=false;renderList()};
 box.addEventListener("click",function(e){
  var a=e.target.closest("[data-a]");if(a){if(a.getAttribute("data-a")==="x")m.remove();return}
  var it=e.target.closest(".fitem");if(it){var id=it.getAttribute("data-id");for(var i=0;i<files.length;i++)if(files[i].id===id)ch={id:id,name:String(files[i].p).split("/").pop()};$("faLink").value="";renderList()}});
 $("faGo").onclick=function(){var l=$("faLink").value.trim(),use=ch;
  if(l){var mm=/[-\w]{25,}/.exec(l);if(!mm){errTxt("That does not look like a Drive link or file ID.");return}use={id:mm[0],name:""}}
  if(!use){errTxt("Pick a file first, or upload one.");return}
  step2(m,use)};
 load(false);
}
var pvOnResize=null;
async function step2(m,ch){
 var box=m.querySelector(".fam");box.classList.add("big");
 box.innerHTML='<div class="fh"><span class="fi">📘</span><div><h3>'+esc(ch.name||"Cover page")+'</h3><p>Reading the Word file…</p></div><button type="button" class="fx" data-a="x" aria-label="Close">✕</button></div><div class="fb"><p class="note" style="margin:0">⏳ Reading the file…</p></div>';
 var raw="",isDocx=false,fields=[],err="";
 try{raw=await b64(ch.id);var z=await JSZip.loadAsync(raw,{base64:true}),f=z.file("word/document.xml");
  if(f){isDocx=true;fields=scan(await f.async("string"))}}
 catch(e){err=e&&e.message||""}
 var nm0=String(ch.name||"").replace(/\.[A-Za-z0-9]+$/,"")||"Cover page",ext=(/\.[A-Za-z0-9]+$/.exec(ch.name||"")||[isDocx?".docx":""])[0];
 box.innerHTML='<div class="fh"><span class="fi">'+(isDocx?"📘":"📎")+'</span><div><h3>'+esc(ch.name||"Drive file")+'</h3><p>'+(isDocx?"Word file · check the fields and details below":"File from your cover-page folder")+'</p></div><button type="button" class="fx" data-a="x" aria-label="Close">✕</button></div>'+
  '<div class="fb">'+
   '<div class="cols">'+
    '<div>'+
     '<label for="fkind">Type</label><select id="fkind" style="width:100%;padding:10px 12px"><option value="cover"'+(isDocx?" selected":"")+'>📝 Cover page (Word file with {{fields}})</option><option value="file"'+(isDocx?"":" selected")+'>📎 Plain file (student downloads it)</option></select>'+
     '<div id="finfo" class="fnote"></div>'+
     '<label for="ftitle">Title (shown on the button)</label><input id="ftitle" value="'+esc(nm0)+'" placeholder="e.g. CSE Cover Page">'+
     '<label for="fdesc">Small text under it</label><input id="fdesc" placeholder="e.g. CSE 201 · Teacher name">'+
     '<div class="errmsg hidden ferr" id="faE2"></div>'+
    '</div>'+
    '<div><div class="pv"><div class="pvh">👀 Live preview</div><div id="faPv" style="padding:8px"></div></div></div>'+
   '</div>'+
  '</div>'+
  '<div class="ff"><button type="button" class="s" data-a="x">Cancel</button><button type="button" class="p" id="fsave">✅ Save to the list</button></div>';
 var $=function(i){return box.querySelector("#"+i)};
 box.addEventListener("click",function(e){if(e.target.closest("[data-a='x']"))m.remove()});
 function info(){
  var k=$("fkind").value,I=$("finfo");
  if(k!=="cover"){I.innerHTML="";return}
  if(!isDocx){I.innerHTML='<span style="color:var(--bad,#d64545);font-weight:700">⚠️ This is not a Word (.docx) file, so it cannot be a cover page.</span>';return}
  if(!fields.length){I.innerHTML='<span style="color:var(--bad,#d64545);font-weight:700">⚠️ No {{fields}} found in this file — it will be used as it is.</span>';return}
  var typed=fields.filter(function(k2){return !(role(k2)==="name"||role(k2)==="id"||role(k2)==="sec"||role(k2)==="date")});
  I.innerHTML="<b style='color:var(--text)'>Text boxes found in the file:</b><div class='chips'>"+
   fields.map(function(k2){var a=role(k2);return '<span class="chipf'+(a?" auto":"")+'">'+esc(label(k2))+(a?" · auto":" · typed by student")+'</span>'}).join("")+"</div>"+
   (fields.some(function(k2){return role(k2)==="name"||role(k2)==="id"})?"":'<div style="color:var(--bad,#d64545);font-weight:700;margin-top:6px">⚠️ No {{Name}} / {{ID}} placeholder found — those will not fill.</div>')+
   (typed.length?'<div style="margin-top:6px">Students fill the “typed by student” boxes on the <b>About you</b> step (remembered for next time).</div>':"");
 }
 function fitPv(){var p=$("faPv");if(!p||!document.body.contains(p)||!p.getClientRects().length){if(pvOnResize){window.removeEventListener("resize",pvOnResize);pvOnResize=null}return}
  var box=p.parentElement,w=p.querySelector(".docx-wrapper");if(!box||!w)return;var sec=w.querySelector("section.docx");if(!sec)return;
  w.style.zoom=1;var hd=box.querySelector(".pvh"),availW=Math.max(120,p.clientWidth-16),availH=Math.max(120,box.clientHeight-(hd?hd.offsetHeight:0)-18);   // fit the WHOLE page in the live-preview box (width and height), like the main preview
  w.style.zoom=Math.max(.15,Math.min(1,availW/(sec.offsetWidth+4),availH/(sec.offsetHeight+6)))}
 function preview(){var p=$("faPv");if(!p)return;if(!isDocx){p.innerHTML='<p class="fnote" style="padding:10px;text-align:center">'+esc(err||"Only Word files can be previewed.")+"</p>";return}
  if(!window.docx||!window.docx.renderAsync){p.innerHTML='<p class="fnote" style="padding:10px;text-align:center">Preview is not available here.</p>';return}
  try{var bin=atob(raw),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
   window.docx.renderAsync(new Blob([u],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"}),p,null,{className:"docx",inWrapper:true,ignoreLastRenderedPageBreak:true}).then(fitPv).catch(function(){p.innerHTML='<p class="fnote" style="padding:10px;text-align:center">Preview could not be drawn.</p>'})}
  catch(e){p.innerHTML='<p class="fnote" style="padding:10px;text-align:center">Preview could not be drawn.</p>'}}
 info();preview();$("fkind").onchange=info;
 if(pvOnResize)window.removeEventListener("resize",pvOnResize);pvOnResize=fitPv;window.addEventListener("resize",pvOnResize);
 $("fsave").onclick=async function(){var k=$("fkind").value,t=$("ftitle").value.trim(),E=$("faE2");
  E.classList.add("hidden");if(!t){E.textContent="Please type a title.";E.classList.remove("hidden");$("ftitle").focus();return}
  if(k==="cover"&&!isDocx){E.textContent="This file is not a Word (.docx) file, so it cannot be a cover page.";E.classList.remove("hidden");return}
  this.disabled=true;this.textContent="Saving…";
  var thId=ch.thumbId||"";
  if(k==="cover"&&isDocx&&!thId){this.textContent="Making preview…";try{var th=await docxThumb(raw);if(th)thId=await uploadThumb(th,nm0,"")}catch(e){}this.textContent="Saving…"}
  var item={id:"n"+Date.now().toString(36),title:t.slice(0,80),desc:$("fdesc").value.trim().slice(0,120),kind:k,did:ch.id,fname:(nm0&&ext?nm0+ext:t+ext).slice(0,120),mime:guessMime(ext),fields:k==="cover"?fields:[],thumb:"",thumbId:thId};
  if(await send("set",{item:item}))m.remove();else{this.disabled=false;this.textContent="✅ Save to the list"}};
}
// ----- order / hide (shared layout) -----
function visIds(){return OPTIONS.filter(function(o){return!o.upload&&!o.hid}).map(function(o){return o.id})}
function hidIds(){return OPTIONS.filter(function(o){return o.hid}).map(function(o){return o.id})}
async function saveLay(order,hide){var p=pin();if(!p)return false;var old=LAY;LAY={order:order,hide:hide};ls("frontLayout",JSON.stringify(LAY));apply(RAW);   // shows at once, undone if saving fails
 try{var r=await (await fetch(SCRIPT_URL,{method:"POST",body:JSON.stringify({action:"layout",pin:p,order:order,hide:hide})})).json();
  if(r&&r.error==="pin"){try{sessionStorage.removeItem("pin")}catch(e){}throw new Error("Wrong PIN")}
  if(!r||!r.ok)throw new Error("The Apps Script does not have the layout part yet (Code-layout.gs + New version)");return true}
 catch(e){LAY=old;ls("frontLayout",JSON.stringify(LAY));apply(RAW);alert("Could not save: "+(e&&e.message||e));return false}}
function move(id,dir){var ids=visIds(),i=ids.indexOf(id),j=i+dir;if(i<0||j<0||j>=ids.length)return;var t=ids[i];ids[i]=ids[j];ids[j]=t;saveLay(ids.concat(hidIds()),hidIds())}
function hideOpt(id){var h=hidIds();if(h.indexOf(id)<0)h.push(id);saveLay(visIds().concat(h),h)}
function openHidden(){var hs=OPTIONS.filter(function(o){return o.hid}),m=modal('<h3 style="margin:0 0 8px">👁 Hidden from students</h3><div id="hL"></div><div style="margin-top:10px"><button class="s" id="hX" type="button">Close</button></div>'),L=m.querySelector("#hL");
 hs.forEach(function(o){var r=document.createElement("div");r.style.cssText="display:flex;gap:8px;align-items:center;justify-content:space-between;margin:6px 0";
  var t=document.createElement("span");t.textContent=o.title;r.appendChild(t);
  r.appendChild(btn("↩ Show again",async function(){var h=hidIds().filter(function(i){return i!==o.id});if(await saveLay(visIds().concat(h),h))m.remove()}));L.appendChild(r)});
 m.querySelector("#hX").onclick=function(){m.remove()}}
// permanently delete a custom cover page: list entry + Word file + preview picture (they go to the Drive trash)
async function delCover(x,title){
 if(!confirm("Permanently delete “"+title+"”?\n\n• It is removed from your website.\n• Its Word file is deleted from your cover-page Drive folder.\n• Its preview picture is deleted too.\n\n(They go to the Google Drive trash, so you can still restore them there for about 30 days.)"))return;
 var p=sessPin();if(!p){alert("Admin PIN is missing. Reload the page and press ✏️ Edit list again.");return}
 try{
  var r=await(await fetch(SCRIPT_URL,{method:"POST",body:JSON.stringify({action:"coverDelete",pin:p,id:x.id,did:x.did,thumbId:x.thumbId||""})})).json();
  if(r&&r.error==="pin"){try{sessionStorage.removeItem("pin")}catch(e){}alert("Wrong admin PIN — reload the page and try again.");return}
  if(!r||!r.ok){alert("Could not delete it: "+((r&&r.error)||"the Google script does not have the delete part yet — paste the new code.gs in Apps Script and deploy a New version."));return}
  var it=await once();ls(KEY,JSON.stringify(it));apply(it);
 }catch(e){alert("Could not delete it: "+(e&&e.message||e))}
}
// "Edit list" only appears after the admin page was opened in this tab (the PIN is then remembered); it re-checks when you come back
window.addEventListener("hashchange",function(){if(window.__renderOpts)window.__renderOpts()});
window.__frontAdmin=function(box){
 var hp="";try{hp=sessionStorage.getItem("role")==="viewer"?"":(sessionStorage.getItem("pin")||"")}catch(e){}
 if(!adm&&!hp)return;
 var bar=document.createElement("div");bar.className="tfe";bar.style.cssText="margin:8px 0 0;display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end";
 bar.appendChild(btn(adm?"✔ Done editing":"✏️ Edit list",function(){if(!adm&&!pin())return;adm=!adm;window.__renderOpts()}));
 var dl=document.createElement("a");dl.href="https://drive.google.com/drive/folders/"+COVER_FOLDER;dl.target="_blank";dl.rel="noopener";dl.textContent="📁 Open Drive folder";dl.title="Open the cover-page folder in Google Drive";
 dl.style.cssText="display:inline-flex;align-items:center;gap:4px;text-decoration:none;padding:4px 10px;margin:0;font:inherit;font-size:13px;font-weight:700;border:2px solid var(--accentD);border-radius:12px;background:var(--panel);color:var(--text)";
 bar.appendChild(dl);
 if(adm){bar.insertBefore(btn("➕ Add to list",openAdd,"p"),bar.firstChild);
  var hidden=OPTIONS.filter(function(o){return o.hid});
  if(hidden.length)bar.insertBefore(btn("👁 Hidden ("+hidden.length+")",openHidden),bar.children[1]);
  [].forEach.call(box.querySelectorAll("button.opt[data-oid]"),function(b){
   var id=b.getAttribute("data-oid"),o=OPTIONS.filter(function(r){return r.id===id})[0];if(!o)return;
   var x=o.dyn?RAW.filter(function(r){return"f-"+r.id===id})[0]:null,ids=visIds(),i=ids.indexOf(id);
   var d=document.createElement("div");d.className="tfe";d.style.cssText="display:flex;gap:4px;margin:2px 0 0;justify-content:flex-end;flex-wrap:wrap";
   var up=btn("↑",function(){move(id,-1)}),dn=btn("↓",function(){move(id,1)});up.disabled=i<=0;dn.disabled=i<0||i>=ids.length-1;
   d.appendChild(up);d.appendChild(dn);
   var szs=document.createElement("select");szs.setAttribute("aria-label","Size");szs.title="Size of this button for visitors who use the Default view. Auto = Big.";
   [["","Auto"],["big","Big"],["small","Small"]].forEach(function(o){var op=document.createElement("option");op.value=o[0];op.textContent=o[1];szs.appendChild(op)});
   szs.value=window.__tfGetSize?window.__tfGetSize(id):"";szs.onchange=function(){if(window.__tfSetSize)window.__tfSetSize(id,szs.value)};
   d.appendChild(szs);
   if(x)d.appendChild(btn((x.thumbId||x.thumb)?"🖼️ Redo preview":"🖼️ Make preview",async function(){var b0=this,old=b0.textContent;b0.disabled=true;b0.textContent="🖼️ Making…";
    try{var raw2=await b64(x.did);var th2=await docxThumb(raw2);if(!th2){alert("Could not make a preview picture from this file. Only Word .docx cover pages can have one.");b0.disabled=false;b0.textContent=old;return}
     var tid2=await uploadThumb(th2,x.fname||x.title||"cover",x.thumbId||"");
     if(!tid2){alert("The preview picture could not be saved to Drive. Paste the new code.gs in Apps Script and deploy a New version, then try again.");b0.disabled=false;b0.textContent=old;return}
     var n={};for(var k in x)n[k]=x[k];n.thumbId=tid2;n.thumb="";if(!await send("set",{item:n})){b0.disabled=false;b0.textContent=old}}
    catch(e){alert("Could not make a preview: "+(e&&e.message||e));b0.disabled=false;b0.textContent=old}}));
   if(x)d.appendChild(btn("✏️ Rename",function(){var t=prompt("Title",x.title);if(t===null)return;var s=prompt("Small text",x.desc||"");if(s===null)return;var n={};for(var k in x)n[k]=x[k];n.title=t.trim()||x.title;n.desc=s.trim();send("set",{item:n})}));
   d.appendChild(btn("✕ Remove",function(){
    if(x){if(confirm("Remove “"+o.title+"” from the front list? (The Drive file stays.)"))send("del",{id:x.id})}
    else if(confirm("Hide “"+o.title+"” from students? (You can bring it back with the 👁 Hidden button. Old orders are not touched.)"))hideOpt(id)}));
   if(x){var db=btn("🗑 Delete",function(){delCover(x,o.title)});db.style.color="#d64545";db.style.borderColor="#d64545";db.title="Delete it from the website AND delete its Word file + preview from the Drive folder";d.appendChild(db)}
   b.parentNode.insertBefore(d,b.nextSibling)})}
 box.appendChild(bar)};
})();