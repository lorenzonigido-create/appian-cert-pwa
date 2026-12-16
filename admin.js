/* KP Academy — area Admin, dentro l'app (sezione "Admin" del menu).
   Questo file viene scaricato SOLO quando un amministratore apre la sezione: gli altri utenti non lo scaricano mai.
   Chi è amministratore: ruolo "Admin" dell'app in Entra ID (arriva nel token di accesso) oppure, in prova o finché
   Entra ID non è pronto, un indirizzo nella voce admins di config.js (vedi Cloud.isAdmin in cloud.js).
   Nascondere la sezione non basta a proteggere i dati: i progressi di tutti sono leggibili solo dagli
   amministratori grazie ai permessi dell'elenco SharePoint (ogni utente legge e scrive solo i propri elementi).
   Il codice è racchiuso in una funzione: non usa nomi globali dell'app. Le azioni dei bottoni passano da window.ADM. */
(function(){
'use strict';
const APP_NAME=(window.APPIANPATH_CONFIG||{}).appName||'KP Academy';
function isAdmin(){return !!(window.Cloud&&Cloud.signedIn()&&Cloud.isAdmin());}
(function(){const s=document.createElement('style');s.id='adm-css';s.textContent="#s-admin .btn{background:var(--bg2);border:1px solid var(--border2);color:var(--text);padding:8px 16px;min-height:40px;border-radius:10px;cursor:pointer;font:inherit;font-size:14px;font-weight:600;transition:background-color .15s,border-color .15s,transform .12s var(--ease)}\n#s-admin .btn:hover{border-color:var(--accent);background:var(--accent-soft)}\n#s-admin .btn:active{transform:scale(.98)}\n#s-admin .btn.bp{background:var(--accent);border-color:var(--accent);color:var(--on-accent);font-weight:700}\n#s-admin .btn.bp:hover{filter:brightness(1.1)}\n#s-admin .btn.sm{padding:5px 12px;min-height:34px;font-size:13px}\n@media (pointer:coarse){#s-admin .btn.sm{min-height:44px}}\n#s-admin .card{background:var(--bg2);border:1px solid var(--border);border-radius:16px;padding:20px;margin-bottom:16px;box-shadow:var(--shadow)}\n#s-admin h1{font-size:24px;font-weight:800;letter-spacing:-.02em;margin:0 0 4px}#s-admin h2{font-size:17px;font-weight:800;margin:0 0 4px}#s-admin h3{font-size:15px;margin:0 0 8px}\n#s-admin .sub{color:var(--text2);font-size:13px;margin:0 0 14px}\n#s-admin .muted{color:var(--muted)}#s-admin .f12{font-size:13px}\n#s-admin .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:16px}\n#s-admin .tile{background:var(--bg2);border:1px solid var(--border);border-radius:16px;padding:16px;box-shadow:var(--shadow);border-top:3px solid var(--kp-mint)}\n#s-admin .tile .v{font-size:28px;font-weight:800;letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:var(--text)}\n#s-admin .tile .l{color:var(--text2);font-size:13px;margin-top:2px}\n#s-admin .grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:16px}\n#s-admin table{width:100%;border-collapse:collapse;font-size:14px}\n#s-admin th,#s-admin td{padding:10px 12px;border-bottom:1px solid var(--border);text-align:left;vertical-align:top}\n#s-admin th{color:var(--text2);font-weight:700;font-size:12px;letter-spacing:.4px;text-transform:uppercase;white-space:nowrap;cursor:pointer;user-select:none;background:var(--bg3)}\n#s-admin th:first-child{border-top-left-radius:10px}#s-admin th:last-child{border-top-right-radius:10px}\n#s-admin th.nosort{cursor:default}\n#s-admin td.n,#s-admin th.n{text-align:right;font-variant-numeric:tabular-nums}\n#s-admin tbody tr.click{cursor:pointer}#s-admin tbody tr.click:hover{background:var(--accent-soft)}\n#s-admin .tag{display:inline-block;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:600;background:var(--bg3);border:1px solid var(--border);color:var(--text2);white-space:nowrap}\n#s-admin .ok{color:var(--green)}#s-admin .ko{color:var(--red)}\n#s-admin .st-ok::before{content:\"✓ \";}#s-admin .st-ko::before{content:\"✗ \";}\n#s-admin input[type=search],#s-admin input[type=date],#s-admin input[type=text],#s-admin select,#s-admin textarea{background:var(--bg2);border:1.5px solid var(--border2);color:var(--text);border-radius:10px;padding:8px 12px;min-height:40px;font:inherit;font-size:14px}\n#s-admin input:focus,#s-admin select:focus,#s-admin textarea:focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}\n#s-admin ::placeholder{color:var(--muted)}\n#s-admin .alert{border-radius:12px;padding:12px 16px;margin-bottom:16px;border:1px solid var(--border);border-left:4px solid var(--blue);background:color-mix(in srgb,var(--blue) 7%,var(--bg2))}\n#s-admin .alert.err{border-left-color:var(--red);background:color-mix(in srgb,var(--red) 7%,var(--bg2))}\n/* grafici: una sola serie per grafico, niente legenda (il titolo dice cosa è rappresentato) */\n#s-admin .cols{display:flex;align-items:flex-end;gap:2px;height:160px;border-bottom:1px solid var(--border2);position:relative}\n#s-admin .cols .slot{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;cursor:default}\n#s-admin .cols .bar{width:100%;max-width:24px;background:var(--accent);border-radius:4px 4px 0 0;min-height:0}\n#s-admin .cols .slot:hover .bar{filter:brightness(1.2)}\n#s-admin .cols .lab{position:absolute;font-size:12px;color:var(--text2);transform:translate(-50%,-18px);white-space:nowrap}\n#s-admin .xax{display:flex;gap:2px;font-size:11px;color:var(--muted);margin-top:4px}\n#s-admin .xax span{flex:1;text-align:center;overflow:hidden;white-space:nowrap}\n#s-admin .ahb{display:grid;grid-template-columns:minmax(140px,220px) 1fr 70px;gap:8px;align-items:center;margin-bottom:8px;font-size:13px}\n#s-admin .ahb .track{position:relative;height:14px;border-left:1px solid var(--border2)}\n#s-admin .ahb .fill{height:100%;max-height:14px;background:var(--accent);border-radius:0 4px 4px 0}\n#s-admin .ahb .ref{position:absolute;top:-4px;bottom:-4px;width:2px;background:var(--text2)}\n#s-admin .ahb .val{text-align:right;font-variant-numeric:tabular-nums;color:var(--text)}\n#s-admin .reflab{font-size:12px;color:var(--text2);margin:-2px 0 8px}\n#adm-tip{position:fixed;pointer-events:none;background:var(--bg2);color:var(--text);border:1px solid var(--border);box-shadow:var(--shadow-lg);border-radius:10px;padding:8px 10px;font-size:13px;display:none;z-index:20;max-width:320px}\n#s-admin .q{font-weight:700;margin-bottom:4px}\n#s-admin .opt{font-size:13px;color:var(--text2);padding:2px 0}#s-admin .opt.c{color:var(--green);font-weight:600}\n#s-admin .hidden-q{opacity:.55}\n#s-admin .back{margin-bottom:12px}\n/* tabelle: non escono mai dal riquadro (scorrono al suo interno se servono) */\n#s-admin .wide{overflow-x:auto;max-width:100%}\n#s-admin #users th{white-space:normal;vertical-align:bottom;min-width:64px}\n#s-admin #users th,#s-admin #users td{padding:9px 7px}\n#s-admin #users td:first-child{min-width:150px;max-width:210px;overflow-wrap:anywhere}\n/* Utenti in uno spazio stretto (larghezza dell'area Admin, non della finestra: c'è il menu laterale): una scheda per persona */\n@container adm (max-width:1099px){\n#s-admin #users thead{display:none}\n#s-admin #users,#s-admin #users tbody{display:block}\n#s-admin #users tr{display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;padding:12px 0;border-bottom:1px solid var(--border)}\n#s-admin #users td{display:flex;justify-content:space-between;gap:8px;padding:2px 0;border:0;text-align:right;min-width:0}\n#s-admin #users td::before{content:attr(data-l);color:var(--text2);font-size:12px;text-align:left}\n#s-admin #users td:first-child{grid-column:1/-1;display:block;text-align:left;min-width:0}\n#s-admin #users td:first-child::before{content:none}\n}\n@container adm (min-width:600px) and (max-width:1099px){#s-admin #users tr{grid-template-columns:repeat(3,1fr)}}\n@media (max-width:700px){#s-admin .grform{grid-template-columns:1fr!important}#s-admin .grid2{grid-template-columns:1fr}#s-admin .ahb{grid-template-columns:110px 1fr 56px}\n}\n/* dentro l'app: annulla gli stili dei bottoni, etichette e \"ok\" dell'app di studio */\n#s-admin .btn{width:auto;display:inline-flex;align-items:center;justify-content:center;gap:6px;letter-spacing:0;line-height:1.3;text-decoration:none}\n#s-admin .btn:hover{filter:none}\n#s-admin .tag{text-transform:none;letter-spacing:0;line-height:1.4}\n#s-admin .ok{background:none;border:0}\n#s-admin .adm{width:100%;max-width:1200px;margin:0 auto;container:adm/inline-size}\n#s-admin .adm-bar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:16px}\n#s-admin .adm-tabs{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;max-width:100%}\n#s-admin .adm-tabs::-webkit-scrollbar{display:none}\n#s-admin .adm-tabs button{background:var(--bg2);border:1px solid var(--border);color:var(--text2);padding:7px 12px;min-height:38px;border-radius:99px;cursor:pointer;font:inherit;font-size:13px;font-weight:700;white-space:nowrap}\n#s-admin .adm-tabs button.on{background:var(--kp-navy,#2A327C);border-color:var(--kp-navy,#2A327C);color:#fff}\nhtml[data-theme=dark] #s-admin .adm-tabs button.on{background:var(--kp-mint,#35F1CF);border-color:var(--kp-mint,#35F1CF);color:#2A327C}\n@media (pointer:coarse){#s-admin .adm-tabs button{min-height:44px}}";document.head.appendChild(s);})();
function tipEl(){let t=document.getElementById('adm-tip');if(!t){t=document.createElement('div');t.id='adm-tip';document.body.appendChild(t);}return t;}
const CAT=window._CATALOG;
const CIDS=Object.keys(CAT).sort(function(a,b){return (CAT[a].order||99)-(CAT[b].order||99)||a.localeCompare(b);});
let D,PASS,EXCH,DOM,ALL_LESSONS,QMAP;
// Statistiche per capitolo: dominio d'esame se il percorso ha l'esame, altrimenti numero del capitolo (come nell'app)
function sKey(c){return D.exam?c.dom:c.id;}
function useCourse(id){
  D=CAT[id];PASS=D.exam?D.exam.pass:null;
  EXCH=D.CHAPTERS.filter(function(c){return !c.extra;});
  DOM={};EXCH.forEach(function(c){DOM[sKey(c)]=c;});
  ALL_LESSONS=[];EXCH.forEach(function(c){c.lessons.forEach(function(l){ALL_LESSONS.push({id:l.id,title:l.title,ch:c});});});
  // Mappa impronta → domanda (le statistiche di errore contengono solo l'impronta del testo)
  QMAP={};
  const addQ=function(kind,q,where,d){QMAP[kind+Cloud.hash(q.q)]={q:q.q,right:q.opts[q.ans],where:where,d:d};};
  D.CHAPTERS.forEach(function(c){
    c.lessons.forEach(function(l){l.quiz.forEach(function(q){addQ('L',q,'Quiz lezione '+l.id,sKey(c));});});
    c.cQuiz.forEach(function(q){addQ('C',q,'Test capitolo '+c.id,sKey(c));});
  });
  D.EXAM.forEach(function(q){addQ('E',q,'Simulazione',q.d);});
}

const A={view:'overview',course:CAT[localStorage.getItem('apc_admin_course')]?localStorage.getItem('apc_admin_course'):CIDS[0],
  all:[],rows:[],community:[],mod:{hidden:[]},asg:{groups:[],assignments:[]},loaded:false,loading:false,err:'',sort:{k:'last',dir:-1},filter:'',errDom:0,sel:null,at:0};
useCourse(A.course);
// Righe del percorso scelto + chi lo ha assegnato ma non ha ancora iniziato
function knownUsers(){const m={};A.all.forEach(function(r){if(!m[r.upn])m[r.upn]=r.name||r.upn;});return m;}
function assignees(course){
  // indirizzo → scadenza per chi ha il percorso assegnato
  const out={},known=knownUsers();
  const cand=new Set(Object.keys(known));
  A.asg.groups.forEach(function(g){(g.members||[]).forEach(function(u){cand.add(String(u).toLowerCase());});});
  A.asg.assignments.forEach(function(a){if(a.to&&a.to.type==='user')cand.add(String(a.to.id||'').toLowerCase());});
  cand.forEach(function(u){const f=Cloud.assignmentsFor(A.asg,u).find(function(x){return x.course===course;});if(f)out[u]=f.due||'';});
  return out;
}
function selectRows(){
  const own=A.all.filter(function(r){return r.course===A.course;});
  const have=new Set(own.map(function(r){return r.upn;})),known=knownUsers(),asg=assignees(A.course);
  Object.keys(asg).forEach(function(u){if(!have.has(u))own.push({upn:u,name:known[u]||u,course:A.course,data:null,pending:true});});
  own.forEach(function(r){r.due=asg[r.upn]!==undefined?(asg[r.upn]||'—'):null;});
  A.rows=own;
}
function setCourseA(id){
  A.course=id;try{localStorage.setItem('apc_admin_course',id);}catch(e){}
  useCourse(id);A.sel=null;A.errDom=0;selectRows();render();loadCourseFiles();
}

function escH(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function num(x){x=Number(x);return isFinite(x)?x:0;}
// Chiavi degli errori: tipo (L lezione, C capitolo, E esame, X community) + impronta. Altre chiavi scritte apposta
// nei riepiloghi (es. constructor, __proto__) si ignorano, così non falsano i conteggi.
const SAFEKEY=/^[LCEX][0-9a-z]{1,13}$/;
function fmtDur(sec){const m=Math.round(num(sec)/60);if(m<60)return m+' min';return Math.floor(m/60)+' h '+String(m%60).padStart(2,'0');}
function dayKey(t){const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function lastDays(n){const out=[];for(let i=n-1;i>=0;i--)out.push(dayKey(Date.now()-i*86400000));return out;}
// Date scritte dagli utenti (es. ultima attività): solo AAAA-MM-GG, tutto il resto viene neutralizzato
function fmtDay(k){if(!k)return '—';k=String(k);return /^\d{4}-\d{2}-\d{2}$/.test(k)?k.slice(8)+'/'+k.slice(5,7)+'/'+k.slice(0,4):escH(k);}
function fmtTs(t){return t?new Date(num(t)).toLocaleDateString('it-IT'):'—';}
function daysSince(k){if(!k)return Infinity;return Math.floor((Date.now()-Date.parse(k+'T00:00:00'))/86400000);}

// Lezioni completate e percentuale di un riepilogo, contando solo le lezioni presenti oggi nel percorso c
function progressOf(c,d){
  const ids=new Set();c.CHAPTERS.forEach(function(x){if(!x.extra)x.lessons.forEach(function(l){ids.add(l.id);});});
  const ls=(Array.isArray(d&&d.ls)?d.ls:[]).filter(function(id){return ids.has(id);}).length;
  return {ls:ls,tot:ids.size,prg:ids.size?Math.round(ls/ids.size*100):0};
}
// Indicatori di un utente calcolati dal suo riepilogo
function metrics(r){
  const d=r.data||{};const tm=d.tm||{};
  const d7=lastDays(7).reduce(function(a,k){return a+num(tm[k]);},0);
  const ex=Array.isArray(d.ex)?d.ex:[];
  const best=ex.reduce(function(a,e){return Math.max(a,num(e.p));},-1);
  const lastEx=ex.length?ex[ex.length-1]:null;
  const da=d.da||{};let ok=0,tot=0;Object.keys(da).forEach(function(k){if(Array.isArray(da[k])){ok+=num(da[k][0]);tot+=num(da[k][1]);}});
  // Avanzamento ricalcolato sul percorso di oggi: se il percorso è stato aggiornato (lezioni aggiunte o tolte)
  // conta solo le lezioni che esistono ancora, anche per chi non ha ancora aperto la nuova versione dell'app.
  const pc=progressOf(D,d);
  const late=!!(r.due&&r.due!=='—'&&r.due<dayKey(Date.now())&&pc.prg<100);
  return {pending:!!r.pending,suspect:!!r.suspect,dup:!!r.dup,due:r.due||null,late:late,name:r.name||d.name||r.upn,upn:r.upn,last:d.last||null,prg:pc.prg,ls:pc.ls,tot:pc.tot,
    xp:num(d.xp),streak:num(d.streak),s7:d7,stot:num(d.tmTot),ea:Math.max(num(d.ea),ex.length),best:best,lastEx:lastEx,ep:!!d.ep,
    acc:tot?Math.round(ok/tot*100):null,answers:tot,app:d.app||'',upd:d.upd||r.modified};
}

// ── grafici (HTML, una serie) ──
function colChart(items,fmtV,unit){
  const max=Math.max.apply(null,items.map(function(i){return i.v;}).concat([1]));
  const iMax=items.reduce(function(b,x,i){return x.v>items[b].v?i:b;},0);
  let h='<div class="cols">';
  items.forEach(function(it,i){
    const pct=it.v/max*100;
    h+='<div class="slot" data-tip="'+escH(it.tip)+'"><div class="bar" style="height:'+pct+'%"></div></div>';
  });
  if(items.length&&items[iMax].v>0){
    const x=(iMax+.5)/items.length*100,y=100-items[iMax].v/max*100;
    h+='<span class="lab" style="left:'+x+'%;top:'+y+'%">'+escH(fmtV(items[iMax].v))+'</span>';
  }
  h+='</div><div class="xax">'+items.map(function(it,i){return '<span>'+(i%2===items.length%2?'':escH(it.label))+'</span>';}).join('')+'</div>';
  return h;
}
function hbarChart(rows){
  let h=PASS?'<div class="reflab">Linea verticale = soglia d\'esame '+PASS+'%</div>':'';
  rows.forEach(function(r){
    h+='<div class="ahb" data-tip="'+escH(r.tip)+'"><span>'+escH(r.label)+'</span>'
      +'<div class="track"><div class="fill" style="width:'+(r.p==null?0:r.p)+'%"></div>'+(PASS?'<div class="ref" style="left:'+PASS+'%"></div>':'')+'</div>'
      +'<span class="val">'+(r.p==null?'—':r.p+'%')+'</span></div>';
  });
  return h;
}
function domRows(da){
  return EXCH.map(function(c){
    const v=da[sKey(c)]||[0,0];const p=v[1]?Math.round(v[0]/v[1]*100):null;
    return {label:c.emoji+' '+c.title,p:p,tip:c.title+': '+v[0]+' corrette su '+v[1]+(p==null?'':' ('+p+'%)')};
  });
}
// tooltip condiviso
document.addEventListener('mousemove',function(e){
  const t=e.target.closest&&e.target.closest('[data-tip]'),tip=tipEl();
  if(!t){if(tip.style.display!=='none')tip.style.display='none';return;}
  tip.textContent=t.getAttribute('data-tip');tip.style.display='block';
  const x=Math.min(e.clientX+14,window.innerWidth-tip.offsetWidth-8);
  tip.style.left=x+'px';tip.style.top=(e.clientY+14)+'px';
});

// ── viste ──
const VIEWS=[['overview','Panoramica'],['users','Utenti'],['errors','Errori frequenti'],['community','Domande community'],['courses','Percorsi e assegnazioni']];
function rNav(){
  const el=document.getElementById('adm-nav');if(!el)return;
  el.innerHTML=isAdmin()?'<select id="course-sel" title="Percorso" aria-label="Percorso" '+actCh('admCourse')+'>'
    +CIDS.map(function(id){return '<option value="'+id+'"'+(id===A.course?' selected':'')+'>'+escH((CAT[id].icon||'')+' '+(CAT[id].short||CAT[id].title))+'</option>';}).join('')+'</select>'
    +'<div class="adm-tabs" role="tablist">'+VIEWS.filter(function(v){return v[0]!=='community'||D.exam;}).map(function(v){
    return '<button role="tab" aria-selected="'+(A.view===v[0]&&!A.sel)+'" class="'+(A.view===v[0]&&!A.sel?'on':'')+'" '+act('admGoV',v[0])+'>'+v[1]+'</button>';}).join('')+'</div>':'';
}
function goV(v){A.view=v;A.sel=null;render();}
function render(){
  rNav();
  const m=document.getElementById('adm-main');if(!m)return;
  if(!Cloud.configured()){m.innerHTML='<div class="card"><h1>Configurazione mancante</h1><p class="sub">Compila clientId, tenantId, spHost e spSitePath in <code>config.js</code> (vedi le istruzioni di installazione).</p></div>';return;}
  if(!Cloud.signedIn()||Cloud.expired()){
    m.innerHTML='<div class="card" style="max-width:520px;margin:24px auto;text-align:center"><h1>Area amministratore</h1>'
      +'<p class="sub">Accedi con l\'account Microsoft 365 di amministratore per vedere progressi, tempo di studio ed errori di tutti.</p>'
      +'<button class="btn bp" id="adm-login" '+act('cloudLogin')+'>'+(Cloud.expired()?'RICONNETTI':'ACCEDI CON MICROSOFT')+'</button></div>';
    return;
  }
  if(!isAdmin()){
    m.innerHTML='<div class="alert err">L\'account <strong>'+escH(Cloud.account().upn)+'</strong> non è amministratore: serve il ruolo <strong>Admin</strong> dell\'app in Entra ID (o, in prova, la voce <code>admins</code> di <code>config.js</code>).</div>';
    return;
  }
  let h='';
  if(A.err)h+='<div class="alert err">⚠️ '+escH(A.err)+'</div>';
  h+='<div style="display:flex;gap:8px;align-items:center;margin-bottom:16px;flex-wrap:wrap">'
    +'<button class="btn" id="refresh" '+act('admLoad')+'>'+(A.loading?'Aggiornamento…':'↻ Aggiorna')+'</button>'
    +'<span class="f12 muted">'+(A.at?'Dati aggiornati alle '+new Date(A.at).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'}):'')+'</span></div>';
  if(!A.loaded){m.innerHTML=h+'<p class="muted">'+(A.loading?'Caricamento dei dati da SharePoint…':'')+'</p>';return;}
  if(A.sel)h+=vUser(A.sel);
  else h+=({overview:vOverview,users:vUsers,errors:vErrors,community:vCommunity,courses:vCourses}[A.view]||vOverview)();
  m.innerHTML=h;
}

function vOverview(){
  const ms=A.rows.map(metrics);
  const head='<h1>'+escH((D.icon||'')+' '+D.title)+'</h1><p class="sub">'+escH(D.kind==='cert'?'Certificazione':'Onboarding')+' · '+ALL_LESSONS.length+' lezioni'+(D.exam?' · esame '+D.exam.n+' domande, soglia '+D.exam.pass+'%':'')+'</p>';
  if(!ms.length)return head+'<div class="card"><h2>Nessuno su questo percorso</h2><p class="sub">Le persone compaiono qui dopo il primo accesso con Microsoft dall\'app, oppure quando assegni loro il percorso.</p></div>';
  const active=ms.filter(function(x){return daysSince(x.last)<7;}).length;
  const asgN=ms.filter(function(x){return x.due;}).length,lateN=ms.filter(function(x){return x.late;}).length;
  const s7=ms.reduce(function(a,x){return a+x.s7;},0);
  const avg=Math.round(ms.reduce(function(a,x){return a+x.prg;},0)/ms.length);
  const passed=ms.filter(function(x){return x.ep;}).length;
  let h=head+'<div class="tiles">'
    +tile(ms.length,'Persone')+tile(active,'Attive negli ultimi 7 giorni')+tile(fmtDur(s7),'Studio negli ultimi 7 giorni (totale)')
    +tile(avg+'%','Percorso completato in media')
    +(D.exam?tile(passed+' / '+ms.length,'Hanno superato una simulazione'):'')
    +(asgN?tile(lateN+' / '+asgN,'In ritardo sulla scadenza'):'')+'</div>';
  // studio al giorno (somma di tutti)
  const days=lastDays(14);
  const items=days.map(function(k){
    const sec=A.rows.reduce(function(a,r){return a+num(((r.data||{}).tm||{})[k]);},0);
    const users=A.rows.filter(function(r){return num(((r.data||{}).tm||{})[k])>0;}).length;
    return {label:k.slice(8)+'/'+k.slice(5,7),v:Math.round(sec/60),tip:fmtDay(k)+': '+fmtDur(sec)+' · '+users+' utent'+(users===1?'e':'i')};
  });
  const da={};A.rows.forEach(function(r){const x=(r.data||{}).da||{};Object.keys(x).forEach(function(k){if(Array.isArray(x[k])){const v=da[k]||[0,0];v[0]+=num(x[k][0]);v[1]+=num(x[k][1]);da[k]=v;}});});
  h+='<div class="grid2"><div class="card"><h2>Minuti di studio al giorno</h2><p class="sub">Tutti gli sviluppatori, ultimi 14 giorni</p>'
    +colChart(items,function(v){return v+' min';})+'</div>'
    +'<div class="card"><h2>Risposte corrette per '+(D.exam?'dominio':'capitolo')+'</h2><p class="sub">'+(D.exam?'Quiz e simulazioni':'Quiz e test di capitolo')+' di tutte le persone</p>'+hbarChart(domRows(da))+'</div></div>';
  // chi è fermo
  const idle=ms.filter(function(x){return !x.pending&&daysSince(x.last)>=7;}).sort(function(a,b){return daysSince(b.last)-daysSince(a.last);});
  if(idle.length)h+='<div class="card"><h2>Fermi da almeno 7 giorni</h2><p class="sub">'+idle.length+' sviluppator'+(idle.length===1?'e':'i')+'</p>'
    +'<table><tbody>'+idle.map(function(x){return '<tr class="click" data-upn="'+escH(x.upn)+'" '+act('admOpenUser')+'><td>'+escH(x.name)+'</td><td class="n">ultima attività '+fmtDay(x.last)+'</td><td class="n">'+x.prg+'% del percorso</td></tr>';}).join('')+'</tbody></table></div>';
  return h;
}
function tile(v,l){return '<div class="tile"><div class="v">'+escH(v)+'</div><div class="l">'+escH(l)+'</div></div>';}

const UCOLS_ALL=[['name','Persona'],['last','Ultima attività'],['due','Scadenza'],['prg','Percorso','n'],['ls','Lezioni','n'],['acc','Risposte corrette','n'],['s7','Studio 7 gg','n'],['stot','Studio totale','n'],['ea','Simulazioni','n','x'],['best','Migliore','n','x'],['ep','Superata','','x'],['xp','XP','n']];
function ucols(){return UCOLS_ALL.filter(function(c){return !c[3]||D.exam;});}
function vUsers(){
  let ms=A.rows.map(metrics);
  const f=A.filter.toLowerCase();
  if(f)ms=ms.filter(function(x){return (x.name+' '+x.upn).toLowerCase().indexOf(f)>=0;});
  const k=A.sort.k,dir=A.sort.dir;
  ms.sort(function(a,b){const x=a[k],y=b[k];if(x===y)return 0;if(x==null)return 1;if(y==null)return -1;return (x>y?1:-1)*dir;});
  let h='<div class="card"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px"><h2 style="margin:0">'+escH(D.short||D.title)+': persone ('+ms.length+')</h2><span class="sp" style="flex:1"></span>'
    +'<input type="search" placeholder="Cerca per nome o indirizzo" value="'+escH(A.filter)+'" '+actIn('admFilter')+'>'
    +'<button class="btn" '+act('admCsv')+'>⬇ Esporta CSV</button></div><div class="wide"><table id="users"><thead><tr>'
    +ucols().map(function(c){return '<th class="'+(c[2]||'')+'" '+act('admSort',c[0])+'>'+c[1]+(A.sort.k===c[0]?(A.sort.dir>0?' ▲':' ▼'):'')+'</th>';}).join('')+'</tr></thead><tbody>';
  ms.forEach(function(x){
    h+='<tr class="'+(x.pending?'':'click')+'"'+(x.pending?'':' data-upn="'+escH(x.upn)+'" '+act('admOpenUser')+'')+'><td><div>'+escH(x.name)+(x.suspect?' <span class="tag ko" title="'+(x.dup?'Più elementi dell\'elenco per questa persona: controllali in SharePoint (uno potrebbe essere scritto da un altro)':'Elemento dell\'elenco scritto con l\'indirizzo di un\'altra persona')+'">⚠️ dati sospetti</span>':'')+'</div><div class="f12 muted">'+escH(x.upn)+'</div></td>'
      +'<td data-l="Ultima attività">'+(x.pending?'<span class="tag">non iniziato</span>':fmtDay(x.last))+'</td>'
      +'<td data-l="Scadenza">'+(x.due&&x.due!=='—'?'<span class="'+(x.late?'ko':'')+'">'+fmtDay(x.due)+(x.late?' · in ritardo':'')+'</span>':(x.due?'assegnato':'<span class="muted">—</span>'))+'</td>'
      +'<td class="n" data-l="Percorso">'+x.prg+'%</td><td class="n" data-l="Lezioni">'+x.ls+'/'+x.tot+'</td>'
      +'<td class="n" data-l="Risposte corrette">'+(x.acc==null?'—':x.acc+'%')+'</td><td class="n" data-l="Studio 7 gg">'+fmtDur(x.s7)+'</td><td class="n" data-l="Studio totale">'+fmtDur(x.stot)+'</td>'
      +(D.exam?'<td class="n" data-l="Simulazioni">'+x.ea+'</td><td class="n" data-l="Migliore">'+(x.best<0?'—':x.best+'%')+'</td>'
      +'<td data-l="Superata">'+(x.ep?'<span class="ok st-ok">sì</span>':'<span class="muted">no</span>')+'</td>':'')+'<td class="n" data-l="XP">'+x.xp+'</td></tr>';
  });
  return h+'</tbody></table></div></div>';
}
function sortBy(k){if(A.sort.k===k)A.sort.dir*=-1;else A.sort={k:k,dir:k==='name'?1:-1};render();}
function openUser(upn){A.sel=upn;render();const s=document.getElementById('s-admin');if(s)s.scrollTop=0;}

function errList(er,limit){
  const keys=Object.keys(er||{}).filter(function(k){return SAFEKEY.test(k);}).sort(function(a,b){return num(er[b])-num(er[a]);}).slice(0,limit);
  if(!keys.length)return '<p class="muted f12">Nessun errore registrato.</p>';
  return '<div class="wide"><table><thead><tr><th class="nosort">Domanda</th><th class="nosort">Dove</th><th class="nosort n">Errori</th></tr></thead><tbody>'
    +keys.map(function(k){const q=QMAP[k]||CQMAP[k];
      return '<tr><td>'+(q?'<div class="q">'+escH(q.q)+'</div><div class="opt c">✓ '+escH(q.right)+'</div>':'<span class="muted">Domanda non più presente ('+escH(k)+')</span>')+'</td>'
        +'<td class="f12">'+(q?escH(q.where)+(DOM[q.d]?'<br><span class="muted">'+escH(DOM[q.d].title)+'</span>':''):'')+'</td><td class="n">'+num(er[k])+'</td></tr>';}).join('')+'</tbody></table></div>';
}
function vUser(upn){
  const r=A.rows.filter(function(x){return x.upn===upn;})[0];
  if(!r)return '<p>Utente non trovato.</p>';
  const x=metrics(r),d=r.data||{};
  let h='<button class="btn back" '+act('admBack')+'>← Torna all\'elenco</button>'
    +'<h1>'+escH(x.name)+'</h1><p class="sub">'+escH(x.upn)+' · ultima attività '+fmtDay(x.last)+' · app '+escH(x.app||'—')+'</p>'
    +'<div class="tiles">'+tile(x.prg+'%','Percorso ('+x.ls+'/'+x.tot+' lezioni)')+tile(fmtDur(x.s7),'Studio ultimi 7 giorni')+tile(fmtDur(x.stot),'Studio totale')
    +tile(x.acc==null?'—':x.acc+'%','Risposte corrette ('+x.answers+')')+tile(x.ea,'Simulazioni')+tile(x.best<0?'—':x.best+'%','Simulazione migliore')+tile(x.streak,'Giorni di fila')+'</div>';
  const days=lastDays(14),tm=d.tm||{};
  h+='<div class="grid2"><div class="card"><h2>Minuti di studio al giorno</h2><p class="sub">Ultimi 14 giorni</p>'
    +colChart(days.map(function(k){return {label:k.slice(8)+'/'+k.slice(5,7),v:Math.round(num(tm[k])/60),tip:fmtDay(k)+': '+fmtDur(tm[k])};}),function(v){return v+' min';})+'</div>'
    +'<div class="card"><h2>Risposte corrette per '+(D.exam?'dominio':'capitolo')+'</h2><p class="sub">'+(D.exam?'Quiz e simulazioni':'Quiz e test di capitolo')+'</p>'+hbarChart(domRows(d.da||{}))+'</div></div>';
  // lezioni
  const lt=d.lt||{},done=new Set(Array.isArray(d.ls)?d.ls:[]),ct=d.ct||{},chDone=new Set(Array.isArray(d.ch)?d.ch:[]);
  h+='<div class="card"><h2>Lezioni e capitoli</h2><p class="sub">Con la data di completamento</p><div class="wide"><table><tbody>';
  EXCH.forEach(function(c){
    h+='<tr><td colspan="2"><strong>'+escH(c.emoji+' '+c.title)+'</strong></td><td class="f12">'+(chDone.has(c.id)?'<span class="ok st-ok">test superato '+fmtTs(ct[c.id])+'</span>':'<span class="muted">test non superato</span>')+'</td></tr>';
    c.lessons.forEach(function(l){h+='<tr><td class="f12 muted">'+escH(l.id)+'</td><td class="f12">'+escH(l.title)+'</td><td class="f12">'+(done.has(l.id)?'<span class="ok st-ok">'+fmtTs(lt[l.id])+'</span>':'<span class="muted">—</span>')+'</td></tr>';});
  });
  h+='</tbody></table></div></div>';
  // simulazioni
  const ex=(Array.isArray(d.ex)?d.ex:[]).slice().reverse();
  if(D.exam){h+='<div class="card"><h2>Simulazioni d\'esame</h2><p class="sub">Soglia '+PASS+'% · ultime '+ex.length+'</p>';
  h+=ex.length?'<div class="wide"><table><thead><tr><th class="nosort">Data</th><th class="nosort n">Punteggio</th><th class="nosort n">Corrette</th><th class="nosort n">Durata</th><th class="nosort">Dominio più debole</th></tr></thead><tbody>'
    +ex.map(function(e){
      const dm=e.dm||{};let weak=null;Object.keys(dm).forEach(function(k){const v=dm[k];if(v&&v[1]){const p=v[0]/v[1];if(!weak||p<weak.p)weak={d:k,p:p};}});
      return '<tr><td>'+fmtTs(e.t)+'</td><td class="n '+(num(e.p)>=PASS?'ok':'ko')+'">'+num(e.p)+'%</td><td class="n">'+num(e.ok)+'/'+num(e.n)+'</td><td class="n">'+fmtDur(e.dur)+'</td>'
        +'<td class="f12">'+(weak&&DOM[weak.d]?escH(DOM[weak.d].title)+' ('+Math.round(weak.p*100)+'%)':'—')+'</td></tr>';}).join('')+'</tbody></table></div>'
    :'<p class="muted f12">Nessuna simulazione.</p>';
  h+='</div>';}
  h+='<div class="card"><h2>Domande sbagliate più spesso</h2>'+errList(d.er,25)+'</div>';
  return h;
}

function vErrors(){
  const tot=Object.create(null),users=Object.create(null);
  A.rows.forEach(function(r){const er=(r.data||{}).er||{};Object.keys(er).forEach(function(k){if(!SAFEKEY.test(k))return;tot[k]=(tot[k]||0)+num(er[k]);users[k]=(users[k]||0)+1;});});
  let keys=Object.keys(tot);
  if(A.errDom)keys=keys.filter(function(k){const q=QMAP[k]||CQMAP[k];return q&&q.d===A.errDom;});
  keys.sort(function(a,b){return users[b]-users[a]||tot[b]-tot[a];});
  let h='<div class="card"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px"><h2 style="margin:0">Domande sbagliate da più persone</h2><span style="flex:1"></span>'
    +'<select '+actCh('admErrDom')+'><option value="0">'+(D.exam?'Tutti i domini':'Tutti i capitoli')+'</option>'+EXCH.map(function(c){return '<option value="'+sKey(c)+'"'+(A.errDom===sKey(c)?' selected':'')+'>'+escH(c.title)+'</option>';}).join('')+'</select></div>'
    +'<p class="sub">Utile per capire quali argomenti rivedere con il gruppo. Prime 50.</p>';
  if(!keys.length)return h+'<p class="muted">Nessun errore registrato.</p></div>';
  h+='<div class="wide"><table><thead><tr><th class="nosort">Domanda</th><th class="nosort">Dove</th><th class="nosort n">Persone</th><th class="nosort n">Errori</th></tr></thead><tbody>';
  keys.slice(0,50).forEach(function(k){const q=QMAP[k]||CQMAP[k];
    h+='<tr><td>'+(q?'<div class="q">'+escH(q.q)+'</div><div class="opt c">✓ '+escH(q.right)+'</div>':'<span class="muted">Domanda non più presente</span>')+'</td>'
      +'<td class="f12">'+(q?escH(q.where)+(DOM[q.d]?'<br><span class="muted">'+escH(DOM[q.d].title)+'</span>':''):'')+'</td><td class="n">'+users[k]+'</td><td class="n">'+tot[k]+'</td></tr>';});
  return h+'</tbody></table></div></div>';
}

let CQMAP={};
function vCommunity(){
  const hidden=new Set(A.mod.hidden||[]),blocked=new Set(A.mod.blocked||[]),approved=new Set(A.mod.approved||[]),needOk=!!Cloud.cfg.communityApproval;
  const all=[],bad=A.community.filter(function(f){return f.bad;});A.community.filter(function(f){return !f.bad;}).forEach(function(f){(f.qs||[]).forEach(function(q){if(q&&typeof q.q==='string'&&Array.isArray(q.opts))all.push({f:f,q:q,id:f.owner+':'+q.id,ak:Cloud.approvalKey(f.owner,q)});});});
  let h='<div class="card"><h2>Domande condivise dagli sviluppatori ('+all.length+')</h2><p class="sub">'+(needOk?'Approvazione preventiva attiva: una domanda arriva agli altri solo dopo "Approva". ':'')+'Le domande nascoste non compaiono più nelle simulazioni degli altri (dalla prossima sincronizzazione).</p>';
  if(needOk){const n=all.filter(function(x){return !approved.has(x.ak)&&!hidden.has(x.id)&&!blocked.has(x.f.owner);}).length;if(n)h+='<div class="alert">'+n+(n===1?' domanda in attesa':' domande in attesa')+' di approvazione.</div>';}
  // File riscritti da una persona diversa dal loro autore: l'app li ignora; qui si segnalano all'amministratore
  if(bad.length)h+='<div class="alert err">⚠️ '+bad.length+(bad.length===1?' file della community è stato modificato':' file della community sono stati modificati')+' da una persona diversa dall\'autore e vengono ignorati dall\'app: '
    +bad.map(function(f){return escH(f.owner)+'.json'+(f.big?' (troppo grande)':f.by?' (modificato da '+escH(f.by)+')':'');}).join(', ')+'. Controlla la cronologia delle versioni del file in SharePoint.</div>';
  // Autori bloccati: nessuna delle loro domande arriva agli altri, anche se cambiano testo o id
  if(blocked.size)h+='<div class="alert">Autori bloccati: '+Array.from(blocked).map(function(o){const f=A.community.find(function(x){return x.owner===o;});
    return '<span class="tag">'+escH(f&&f.author||o)+'</span> <button class="btn sm" data-oid="'+escH(o)+'" '+act('admBlock')+'>Sblocca</button>';}).join(' ')+'</div>';
  if(!all.length)return h+'<p class="muted">Nessuna domanda condivisa.</p></div>';
  all.forEach(function(x){
    const isH=hidden.has(x.id)||blocked.has(x.f.owner),K=['A','B','C','D'];
    h+='<div class="card'+(isH?' hidden-q':'')+'" style="background:var(--bg3)"><div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;flex-wrap:wrap">'
      +'<span class="tag">'+escH(x.f.author||'—')+'</span>'+(DOM[x.q.d]?'<span class="tag">'+escH(DOM[x.q.d].title)+'</span>':'<span class="tag">dominio mancante</span>')
      +(x.q.date?'<span class="f12 muted">'+escH(x.q.date)+'</span>':'')+'<span style="flex:1"></span>'
      +(needOk?'<span class="tag'+(approved.has(x.ak)?' ok':'')+'">'+(approved.has(x.ak)?'approvata':'in attesa')+'</span><button class="btn sm" data-qid="'+escH(x.ak)+'" '+act('admApprove')+'>'+(approved.has(x.ak)?'Revoca approvazione':'Approva')+'</button>':'')
      +'<button class="btn sm" data-qid="'+escH(x.id)+'" '+act('admHide')+'>'+(isH?'Mostra di nuovo':'Nascondi')+'</button>'
      +'<button class="btn sm" data-oid="'+escH(x.f.owner)+'" '+act('admBlock')+' title="Nasconde tutte le domande di questo autore, anche quelle future">'+(blocked.has(x.f.owner)?'Sblocca autore':'Blocca autore')+'</button></div>'
      +'<div class="q">'+escH(x.q.q)+'</div>'
      +x.q.opts.map(function(o,j){return '<div class="opt'+(j===x.q.ans?' c':'')+'">'+K[j]+'. '+escH(o)+(j===x.q.ans?' ✓':'')+'</div>';}).join('')+'</div>';
  });
  return h+'</div>';
}
// Moderazione: hidden (domande nascoste), blocked (autori bloccati), approved (domande approvate, con communityApproval)
async function toggleMod(list,id){
  const c=A.course;
  try{
    A.mod=await withRetry(function(){return Cloud.readModeration(c);},function(d){return Cloud.writeModeration(c,d);},function(mod){
      const s=new Set(mod[list]||[]);if(s.has(id))s.delete(id);else s.add(id);
      // Approvazioni: si tiene solo l'impronta attuale di ogni domanda (quelle di versioni precedenti non servono più)
      if(list==='approved'&&id.indexOf('#')>0){const pre=id.slice(0,id.lastIndexOf('#')+1);Array.from(s).forEach(function(k){if(k!==id&&k.indexOf(pre)===0)s.delete(k);});}
      mod[list]=Array.from(s);mod.updated=new Date().toISOString();mod.by=(Cloud.account()||{}).upn;});
    A.err='';
  }catch(e){A.err='Moderazione non salvata: '+(e.message||e);}
  render();
}
function toggleHide(id){return toggleMod('hidden',id);}
function toggleBlock(oid){return toggleMod('blocked',oid);}
function toggleApprove(id){return toggleMod('approved',id);}

function exportCsv(){
  const head=['Percorso','Nome','Indirizzo','Stato','Ultima attività','Scadenza','Percorso %','Lezioni','Risposte corrette %','Studio 7 giorni (min)','Studio totale (min)','Simulazioni','Migliore %','Superata','XP'];
  const lines=[head].concat(A.rows.map(metrics).map(function(x){return [D.title,x.name,x.upn,x.pending?'non iniziato':(x.late?'in ritardo':'attivo'),x.last||'',x.due&&x.due!=='—'?x.due:'',x.prg,x.ls+'/'+x.tot,x.acc==null?'':x.acc,Math.round(x.s7/60),Math.round(x.stot/60),D.exam?x.ea:'',D.exam&&x.best>=0?x.best:'',D.exam?(x.ep?'sì':'no'):'',x.xp];}));
  const csv='﻿'+lines.map(function(r){return r.map(function(v){v=String(v);if(/^[=+\-@\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"';}).join(';');}).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  a.download='appianpath-'+A.course+'-'+dayKey(Date.now())+'.csv';document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},1000);
}

async function load(){
  if(A.loading)return;
  A.loading=true;render();
  try{
    const res=await Promise.all([Cloud.listSummaries(),Cloud.readAssignments().catch(function(){return {groups:[],assignments:[]};})]);
    A.all=res[0].filter(function(r){return r.upn&&CAT[r.course];});A.asg=res[1];
    selectRows();
    await loadCourseFiles(true);
    A.loaded=true;A.err='';A.at=Date.now();
  }catch(e){
    A.err=e.code==='expired'?'Sessione scaduta: riconnettiti.':(e.status===404?'Sito o elenco SharePoint non trovato: controlla spHost, spSitePath e usersList in config.js. ':'')+(e.message||String(e));
    if(e.code==='expired')Cloud.trySilentLogin();
  }
  A.loading=false;render();
}
// Domande community e moderazione del percorso scelto
async function loadCourseFiles(inLoad){
  A.community=[];A.mod={hidden:[]};CQMAP={};
  if(D.exam){
    const r=await Promise.all([Cloud.readCommunity(A.course).catch(function(){return [];}),Cloud.readModeration(A.course).catch(function(){return {hidden:[]};})]);
    A.community=r[0];A.mod=r[1];
    A.community.filter(function(f){return !f.bad;}).forEach(function(f){(f.qs||[]).forEach(function(q){if(q&&typeof q.q==='string'&&Array.isArray(q.opts))CQMAP['X'+Cloud.hash(q.q)]={q:q.q,right:q.opts[q.ans],where:'Community · '+(f.author||''),d:q.d};});});
  }
  if(!inLoad)render();
}

// ── Percorsi e assegnazioni ──
function vCourses(){
  const G=A.asg.groups,AS=A.asg.assignments,known=knownUsers();
  let h='<div class="card"><h2>Percorsi</h2><p class="sub">Per aggiungere un percorso: una cartella in content-src/courses/ (vedi il modello), poi build e pubblicazione.</p><div class="wide"><table><thead><tr>'
    +'<th class="nosort">Percorso</th><th class="nosort">Tipo</th><th class="nosort n">Lezioni</th><th class="nosort">Esame</th><th class="nosort n">Assegnati</th><th class="nosort n">Iniziati</th><th class="nosort n">Completati</th></tr></thead><tbody>';
  CIDS.forEach(function(id){
    const c=CAT[id],rows=A.all.filter(function(r){return r.course===id;}),asg=Object.keys(assignees(id)).length;
    const nl=c.CHAPTERS.filter(function(x){return !x.extra;}).reduce(function(a,x){return a+x.lessons.length;},0);
    h+='<tr class="click" '+act('admCourseUsers',id)+'><td>'+escH((c.icon||'')+' '+c.title)+'</td><td>'+(c.kind==='cert'?'Certificazione':'Onboarding')+'</td><td class="n">'+nl+'</td>'
      +'<td>'+(c.exam?c.exam.n+' dom. · '+c.exam.pass+'%':'—')+'</td><td class="n">'+asg+'</td><td class="n">'+rows.length+'</td><td class="n">'+rows.filter(function(r){return progressOf(c,r.data).prg>=100;}).length+'</td></tr>';
  });
  h+='</tbody></table></div></div>';
  // assegnazioni
  const target=function(t){if(!t)return '—';if(t.type==='all')return 'Tutti';if(t.type==='group'){const g=G.find(function(x){return x.id===t.id;});return 'Gruppo: '+(g?escH(g.name):'(eliminato)');}return escH(known[t.id]||t.id);};
  h+='<div class="card"><h2>Assegnazioni</h2><p class="sub">Chi deve seguire quale percorso, con scadenza facoltativa. Le persone lo vedono in Home alla prossima sincronizzazione.</p>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px">'
    +'<select id="as-course">'+CIDS.map(function(id){return '<option value="'+id+'"'+(id===A.course?' selected':'')+'>'+escH(CAT[id].title)+'</option>';}).join('')+'</select>'
    +'<select id="as-to"><option value="all">Tutti</option>'+G.map(function(g){return '<option value="group:'+escH(g.id)+'">Gruppo: '+escH(g.name)+'</option>';}).join('')+'<option value="user">Una persona…</option></select>'
    +'<input type="search" id="as-user" placeholder="indirizzo@azienda.it" style="min-width:220px">'
    +'<label class="f12 muted">Scadenza <input type="date" id="as-due"></label>'
    +'<button class="btn bp" id="as-add" '+act('admAddAssign')+'>Assegna</button></div>';
  h+=AS.length?'<div class="wide"><table><thead><tr><th class="nosort">Percorso</th><th class="nosort">A chi</th><th class="nosort">Scadenza</th><th class="nosort">Da</th><th class="nosort"></th></tr></thead><tbody>'
    +AS.map(function(a){return '<tr><td>'+escH(CAT[a.course]?CAT[a.course].title:a.course+' (non più nel catalogo)')+'</td><td>'+target(a.to)+'</td><td>'+(a.due?fmtDay(a.due):'—')+'</td><td class="f12 muted">'+escH(a.by||'')+'</td>'
      +'<td><button class="btn sm" data-id="'+escH(a.id)+'" '+act('admDelAssign')+'>Rimuovi</button></td></tr>';}).join('')+'</tbody></table></div>'
    :'<p class="muted f12">Nessuna assegnazione.</p>';
  h+='</div>';
  // gruppi
  const EG=A.editG?G.find(function(g){return g.id===A.editG;}):null;
  // testo del modulo: quello appena scritto (se il salvataggio non è riuscito), altrimenti il gruppo in modifica
  const GD=A.gDraft||(EG?{n:EG.name,m:(EG.members||[]).join('\n')}:{n:'',m:''});A.gDraft=null;
  h+='<div class="card"><h2>Gruppi</h2><p class="sub">Per assegnare un percorso a più persone insieme (es. il team di un progetto).</p>'
    +'<div class="grform" style="display:grid;grid-template-columns:200px 1fr auto;gap:8px;align-items:start;margin-bottom:12px">'
    +'<input type="search" id="gr-name" placeholder="Nome del gruppo" value="'+escH(GD.n)+'">'
    +'<textarea id="gr-members" rows="2" placeholder="Indirizzi, separati da virgola o a capo">'+escH(GD.m)+'</textarea>'
    +'<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn bp" id="gr-add" '+act('admSaveGroup')+'>'+(EG?'Salva modifiche':'Salva gruppo')+'</button>'
    +(EG?'<button class="btn" id="gr-cancel" '+act('admNewGroup')+'>Annulla</button>':'')+'</div></div>';
  h+=G.length?'<div class="wide"><table><tbody>'+G.map(function(g){return '<tr><td><strong>'+escH(g.name)+'</strong></td><td class="f12">'+(g.members||[]).map(function(m){return escH(known[m]||m);}).join(', ')+'</td>'
      +'<td><button class="btn sm" data-id="'+escH(g.id)+'" '+act('admEditGroup')+'>Modifica</button> <button class="btn sm" data-id="'+escH(g.id)+'" '+act('admDelGroup')+'>Elimina</button></td></tr>';}).join('')+'</tbody></table></div>'
    :'<p class="muted f12">Nessun gruppo.</p>';
  return h+'</div>';
}
// Ogni modifica rilegge il file, applica il cambiamento e lo riscrive (due admin non si cancellano a vicenda le modifiche)
// Legge, modifica e scrive con controllo di versione: se un altro amministratore ha salvato nel frattempo,
// si rilegge il file e si riapplica la modifica (fino a 3 volte), così nessuna modifica va persa.
async function withRetry(read,write,fn){
  for(let i=0;;i++){
    const doc=await read();fn(doc);
    try{await write(doc);return doc;}
    catch(e){if(e.code!=='conflict'||i>=2)throw e;}
  }
}
async function mutateAsg(fn,onOk){
  try{
    const doc=await withRetry(Cloud.readAssignments,Cloud.writeAssignments,function(doc){
      fn(doc);doc.v=1;doc.updated=new Date().toISOString();doc.by=(Cloud.account()||{}).upn;});
    A.asg=doc;A.err='';selectRows();if(onOk)onOk();
  }catch(e){A.err='Modifica non salvata: '+(e.message||e);}
  render();
}
function newId(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6);}
const EMAIL=/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
function addAssign(){
  const course=document.getElementById('as-course').value,to=document.getElementById('as-to').value,due=document.getElementById('as-due').value||null;
  let t;
  if(to==='all')t={type:'all'};
  else if(to==='user'){const u=document.getElementById('as-user').value.trim().toLowerCase();if(!EMAIL.test(u)){A.err='Indirizzo non valido';render();return;}t={type:'user',id:u};}
  else t={type:'group',id:to.slice(6)};
  mutateAsg(function(doc){doc.assignments.push({id:newId(),course:course,to:t,due:due,at:new Date().toISOString(),by:(Cloud.account()||{}).upn});});
}
function delAssign(id){
  const a=A.asg.assignments.find(function(x){return x.id===id;});if(!a)return;
  const who=a.to&&a.to.type==='all'?'tutti':a.to&&a.to.type==='group'?'il gruppo "'+((A.asg.groups.find(function(g){return g.id===a.to.id;})||{}).name||'?')+'"':(a.to||{}).id;
  if(!confirm('Togliere "'+(CAT[a.course]?CAT[a.course].title:a.course)+'" a '+who+'?\n\nI progressi già fatti restano salvati e il percorso resta disponibile nell\'app; sparisce solo l\'assegnazione (con la scadenza).'))return;
  mutateAsg(function(doc){doc.assignments=doc.assignments.filter(function(a){return a.id!==id;});});}
function saveGroup(){
  const name=document.getElementById('gr-name').value.trim(),mText=document.getElementById('gr-members').value;
  A.gDraft={n:name,m:mText};
  const members=mText.split(/[\s,;]+/).map(function(x){return x.trim().toLowerCase();}).filter(Boolean);
  const bad=members.filter(function(m){return !EMAIL.test(m);});
  if(!name||!members.length||bad.length){A.err=!name?'Manca il nome del gruppo':bad.length?'Indirizzi non validi: '+bad.join(', '):'Aggiungi almeno un indirizzo';render();return;}
  const editId=A.editG;
  const clash=A.asg.groups.find(function(x){return x.name.toLowerCase()===name.toLowerCase()&&x.id!==editId;});
  if(clash&&editId){A.err='Esiste già un gruppo "'+clash.name+'"';render();return;}
  mutateAsg(function(doc){
    // In modifica si aggiorna lo stesso gruppo (anche se cambia nome: le sue assegnazioni restano);
    // da nuovo, un nome già usato aggiorna quel gruppo invece di crearne un doppione.
    const g=editId?doc.groups.find(function(x){return x.id===editId;}):doc.groups.find(function(x){return x.name.toLowerCase()===name.toLowerCase();});
    if(g){g.name=name;g.members=Array.from(new Set(members));}else doc.groups.push({id:newId(),name:name,members:Array.from(new Set(members))});
  },function(){A.editG=null;A.gDraft=null;});
}
function editGroup(id){A.editG=id&&A.asg.groups.some(function(x){return x.id===id;})?id:null;render();const el=document.getElementById('gr-name');if(el&&A.editG)el.focus();}
function delGroup(id){
  const g=A.asg.groups.find(function(x){return x.id===id;});if(!g)return;
  const n=A.asg.assignments.filter(function(a){return a.to&&a.to.type==='group'&&a.to.id===id;}).length;
  if(!confirm('Eliminare il gruppo "'+g.name+'"?'+(n?'\n\nSi tolgono anche le sue '+(n===1?'assegnazione':n+' assegnazioni')+' (i membri tengono i progressi; chi ha il percorso assegnato anche in altro modo lo conserva).':'')))return;
  if(A.editG===id)A.editG=null;
  mutateAsg(function(doc){doc.groups=doc.groups.filter(function(g){return g.id!==id;});doc.assignments=doc.assignments.filter(function(a){return !(a.to&&a.to.type==='group'&&a.to.id===id);});});}
// Mostra l'area Admin nella schermata #s-admin dell'app (la prima volta carica i dati da SharePoint)
function show(sc){
  if(!document.getElementById('adm-main'))sc.innerHTML='<div class="adm fade"><div class="adm-bar" id="adm-nav"></div><div id="adm-main"></div></div>';
  render();
  if(isAdmin()&&!Cloud.expired()&&!A.loaded&&!A.loading)load();
}
// Azioni dei pulsanti dell'area Admin (vedi ACT in index.html: niente onclick nell'HTML)
Object.assign(ACT,{
  admErrDom:function(el){A.errDom=+el.value;render();}, admCourse:function(el){setCourseA(el.value);},
  admBack:function(){A.sel=null;render();}, admGoV:function(v){goV(v);}, admLoad:function(){load();}, admCsv:function(){exportCsv();},
  admOpenUser:function(el){openUser(el.getAttribute('data-upn'));}, admSort:function(k){sortBy(k);},
  admCourseUsers:function(id){setCourseA(id);goV('users');}, admHide:function(el){toggleHide(el.getAttribute('data-qid'));},
  admAddAssign:function(){addAssign();}, admDelAssign:function(el){delAssign(el.getAttribute('data-id'));},
  admSaveGroup:function(){saveGroup();}, admNewGroup:function(){editGroup(null);}, admEditGroup:function(el){editGroup(el.getAttribute('data-id'));},
  admDelGroup:function(el){delGroup(el.getAttribute('data-id'));},
  admBlock:function(el){toggleBlock(el.getAttribute('data-oid'));},
  admApprove:function(el){toggleApprove(el.getAttribute('data-qid'));},
  admFilter:function(el){A.filter=el.value;render();const f=document.querySelector('#adm-main input[type=search]');if(f){f.focus();f.setSelectionRange(f.value.length,f.value.length);}}
});
window.ADM={show:show,render:render,load:load,goV:goV,setCourseA:setCourseA,openUser:openUser,sortBy:sortBy,exportCsv:exportCsv,toggleHide:toggleHide,
  addAssign:addAssign,delAssign:delAssign,saveGroup:saveGroup,editGroup:editGroup,delGroup:delGroup,metrics:metrics,
  get A(){return A;},get QMAP(){return QMAP;},get CQMAP(){return CQMAP;}};
})();
