import "./style.css";
let clubs=[],matches=[],table=[],scorerRows=[],meta={},resourceStatus={};
const state={page:"home",club:null,match:null,filter:"Alle",search:"",round:"Alle"};
const app=document.querySelector("#app");
const esc=value=>String(value??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const initials=n=>String(n||"?").split(/\s+/).filter(Boolean).map(x=>x[0]).slice(0,2).join("").toUpperCase();
const crest=c=>{
 const name=c?.name||"Unbekannt",url=c?.crest;
 const safe=typeof url==="string"&&(/^https:\/\//i.test(url)||/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(url));
 return '<span class="crest'+(safe?'':' crest-fallback')+'" aria-label="Wappen '+esc(name)+'">'+(safe?'<img src="'+esc(url)+'" alt="Wappen '+esc(name)+'" data-fallback="'+esc(initials(name))+'" loading="lazy" referrerpolicy="no-referrer">':esc(initials(name)))+'</span>';
};
app.addEventListener("error",e=>{const img=e.target;if(img instanceof HTMLImageElement&&img.dataset.fallback){const p=img.parentElement;p.classList.add("crest-fallback");p.textContent=img.dataset.fallback;}},true);
const clubById=id=>clubs.find(c=>c.id===id);
const clubFor=t=>clubById(t?.id)||t||{name:"Unbekannt"};
const nav=[["home","⌂","Übersicht"],["matches","▣","Spiele"],["table","▤","Tabelle"],["clubs","♧","Clubs"],["players","♙","Spieler"],["stats","◷","Statistiken"],["history","✦","Rekorde"]];
const seasonLabel=()=>meta.season?meta.season+"/"+String(meta.season+1).slice(-2):"—";
const dateTime=(value,opts)=>value&&Number.isFinite(Date.parse(value))?new Date(value).toLocaleString("de-CH",{timeZone:"Europe/Zurich",...opts}):"—";
const empty=msg=>'<p class="notice">'+esc(msg||"Daten nicht verfügbar")+'</p>';
const stageNames={LEAGUE:"Ligaphase",GROUP:"Gruppenphase",PLAYOFF:"K.-o.-Play-offs",ROUND_OF_16:"Achtelfinale",QUARTER_FINAL:"Viertelfinale",SEMI_FINAL:"Halbfinale",FINAL:"Finale",QUALIFYING:"Qualifikation"};
const statusName={FINISHED:"Beendet",LIVE:"Live",SCHEDULED:"Geplant",POSTPONED:"Verschoben",CANCELLED:"Abgesagt",SUSPENDED:"Unterbrochen",UNKNOWN:"Status unbekannt"};
function heading(title,sub,kicker){return '<div class="page-heading"><div><small>'+esc(kicker)+'</small><h1>'+esc(title)+'</h1><p>'+esc(sub)+'</p></div><div class="season">✦ UEFA CHAMPIONS LEAGUE<br><span>SAISON '+esc(seasonLabel())+'</span></div></div>';}
function matchCard(m){
 const h=clubFor(m.homeTeam),a=clubFor(m.awayTeam);
 const badge=m.status==="LIVE"&&!resourceStatus.fixtures?.stale?"LIVE":m.status==="LIVE"?"Zuletzt live":(statusName[m.status]||"Status unbekannt");
 return '<article class="match-card"><div class="match-top"><b class="'+(badge==="LIVE"?"live":"")+'">'+esc(stageNames[m.stage]||"Champions League")+'</b><span>'+esc(dateTime(m.utcDate,{dateStyle:"short",timeStyle:"short"}))+' · '+esc(badge)+(m.status==="LIVE"&&m.elapsed!=null?" · "+esc(m.elapsed)+"′":"")+'</span></div>'+
 [[h,m.score?.fullTime?.home],[a,m.score?.fullTime?.away]].map(([t,g])=>'<div class="match-line">'+crest(t)+'<button class="team-link" data-club="'+esc(t.id)+'">'+esc(t.name)+'</button><strong>'+esc(g??"–")+'</strong></div>').join("")+
 '<div class="match-foot">'+esc(m.round||stageNames[m.stage]||"Hauptrunde")+' <button data-match="'+esc(m.id)+'">Details →</button></div>'+(m.conflict?'<p class="hint">Quellenabweichung – Ergebnis wird geprüft.</p>':'')+'</article>';
}
function matchGrid(rows){return rows.length?'<div class="match-grid">'+rows.map(matchCard).join("")+'</div>':empty();}
function tableHTML(rows){
 if(!rows.length)return empty("Ligatabelle nicht verfügbar.");
 const groups=resourceStatus.standings?.data||[];
 const derived=resourceStatus.standings?.derived||groups.some(g=>g.derived);
 return '<div class="table-wrap"><table><thead><tr><th>#</th><th>Verein</th><th>Sp</th><th>S</th><th>U</th><th>N</th><th>Tore</th><th>TD</th><th>Pkt</th></tr></thead><tbody>'+
 rows.map(r=>'<tr><td><i class="rank '+(!derived&&r.position<=8?"green":!derived&&r.position<=24?"blue":"")+'">'+esc(r.position??"=")+'</i></td><td><button class="table-club team-link" data-club="'+esc(r.team.id)+'">'+crest(clubFor(r.team))+esc(clubFor(r.team).name)+'</button></td><td>'+esc(r.playedGames)+'</td><td>'+esc(r.won)+'</td><td>'+esc(r.draw)+'</td><td>'+esc(r.lost)+'</td><td>'+esc(r.goalsFor)+':'+esc(r.goalsAgainst)+'</td><td>'+esc(r.goalDifference)+'</td><td><b>'+esc(r.points)+'</b></td></tr>').join("")+'</tbody></table></div>'+
 (derived?'<p class="hint">Vorläufig aus den verfügbaren Ligaphasenresultaten berechnet; nicht die offizielle UEFA-Tabelle. Bei nicht auflösbaren Gleichständen erscheint =. Disziplinar- und Koeffizientenkriterien fehlen.</p>':'');
}
function scorers(){return scorerRows.length?scorerRows.slice(0,20).map((p,i)=>'<div class="scorer"><span>'+esc(i+1)+'</span>'+crest(clubFor(p.team))+'<b>'+esc(p.player?.name)+'<small>'+esc(clubFor(p.team).name)+(p.assists!=null?' · '+esc(p.assists)+' Assists':'')+'</small></b><strong>'+esc(p.goals)+'</strong></div>').join(""):empty("Torschützen nicht verfügbar.");}
function playerList(rows){return rows.length?'<div class="player-list">'+rows.map(p=>'<div class="player"><i>'+esc(initials(p.name))+'</i><b>'+esc(p.name)+'<small><span class="mini-club">'+crest(p.club)+' '+esc(p.club.name)+'</span>'+ (p.position?' · '+esc(p.position):'')+(p.goals!=null?' · '+esc(p.goals)+' Tore':'')+'</small></b></div>').join("")+'</div>':empty("Spielerinformationen nicht verfügbar.");}
const allPlayers=()=>clubs.flatMap(c=>{const squad=(c.squad||[]).map(p=>({...p,club:c}));const scorers=scorerRows.filter(p=>p.team.id===c.id).map(p=>({...p.player,club:c,goals:p.goals,assists:p.assists}));return [...squad,...scorers.filter(p=>!squad.some(s=>s.name===p.name))];});
const searchMatches=text=>String(text).toLowerCase().includes(state.search.toLowerCase());
function statusHTML(){
 const entries=Object.entries(resourceStatus),used=[...new Set(entries.filter(([,v])=>v.available&&v.provider).map(([,v])=>v.provider))];
 if(!entries.length)return "Datenquellen werden geprüft …";
 const times=entries.map(([,v])=>v.updatedAt).filter(Boolean).sort();
 const providers=meta.providers||{};
 const unavailable=Object.entries(providers).filter(([,v])=>!v.configured||v.error).map(([n])=>n);
 const oldest=times[0],newest=times.at(-1);
 return esc(used.length?"Daten: "+used.join(" · ")+(newest?" | Aktualisiert: "+dateTime(newest,{dateStyle:"short",timeStyle:"short"}):"")+(oldest!==newest?" | Unterschiedlicher Datenstand":""):"Keine bestätigten Daten")+
 (entries.some(([,v])=>v.stale)?" | Gespeicherter Stand":"")+
 (entries.some(([,v])=>!v.available)?" | Daten teilweise nicht verfügbar":"")+
 (meta.conflicts?" | "+esc(meta.conflicts)+" Quellenabweichung(en)":"")+
 (unavailable.length?" | Eingeschränkt: "+esc(unavailable.join(", ")):"")+
 (used.includes("OpenLigaDB")?' | <a href="https://www.openligadb.de/" target="_blank" rel="noopener noreferrer">OpenLigaDB (ODbL)</a>':"");
}
function render(){
 let content="";
 if(state.page==="home"){
  const now=Date.now(),active=matches.filter(m=>m.status==="LIVE"),upcoming=matches.filter(m=>m.status==="SCHEDULED"&&Date.parse(m.utcDate)>=now),recent=matches.filter(m=>m.status==="FINISHED").reverse();
  content=heading("Die Königsklasse.","Alles zur UEFA Champions League – an einem Ort.","DEIN MATCHCENTER")+'<section class="hero"><div><small>✦ THE HOME OF THE CHAMPIONS LEAGUE</small><h2>Eine Bühne.<br><em>Europas Beste.</em></h2><p>Verfolge Resultate, Tabellen, Clubs und Spieler der Königsklasse.</p><button class="primary" data-page="matches">Spiele entdecken →</button></div><div class="ball">✦</div></section><div class="section-head"><div><small>JETZT & DEMNÄCHST</small><h2>Spiele im Fokus</h2></div><button data-page="matches">Alle Spiele →</button></div>'+matchGrid([...active,...upcoming,...recent].slice(0,3))+'<div class="columns"><section><div class="section-head"><h2>Ligaphase</h2><button data-page="table">Tabelle →</button></div>'+tableHTML(table.slice(0,5))+'</section><section><div class="section-head"><h2>Top-Torschützen</h2><button data-page="stats">Alle Stats →</button></div>'+scorers()+'</section></div>';
 }
 if(state.page==="matches"){
  const rounds=[...new Set(matches.map(m=>m.stage).filter(Boolean))];
  content=heading("Alle Matches.","Resultate und kommende Begegnungen in Schweizer Lokalzeit.","SPIELPLAN")+'<div class="filters">'+["Alle","Live","Beendet","Geplant","Verschoben","Abgesagt","Unterbrochen","Status unbekannt"].map(x=>'<button class="'+(state.filter===x?"chosen":"")+'" data-filter="'+esc(x)+'">'+esc(x)+'</button>').join("")+'</div><label class="phase-filter">Phase <select id="round"><option value="Alle">Alle Phasen</option>'+rounds.map(x=>'<option value="'+esc(x)+'" '+(x===state.round?"selected":"")+'>'+esc(stageNames[x]||x)+'</option>').join("")+'</select></label>'+matchGrid(matches.filter(m=>(state.filter==="Alle"||statusName[m.status]===state.filter)&&(state.round==="Alle"||m.stage===state.round)));
 }
 if(state.page==="table")content=heading("Die Ligaphase.","Der Weg in die K.-o.-Phase.","RANGLISTE")+tableHTML(table);
 if(state.page==="clubs"){const rows=clubs.filter(c=>searchMatches(c.name+" "+(c.country||"")));content=heading("Die Clubs.","Entdecke die teilnehmenden Teams und verfügbare Kader.","ALLE VEREINE")+'<input class="search" id="search" placeholder="Club oder Land suchen …" value="'+esc(state.search)+'">'+(rows.length?'<div class="club-grid">'+rows.map(c=>'<button class="club-card" data-club="'+esc(c.id)+'">'+crest(c)+'<span><b>'+esc(c.name)+'</b><small>'+esc([c.country,c.founded].filter(Boolean).join(" · ")||"")+'</small></span><strong>—<small>CL-Titel</small></strong>↗</button>').join("")+'</div>':empty("Keine Clubs gefunden."));}
 if(state.page==="players")content=heading("Die Stars.","Verfügbare Spieler der Champions League.","ALLE SPIELER")+'<input class="search" id="search" placeholder="Spieler oder Club suchen …" value="'+esc(state.search)+'">'+playerList(allPlayers().filter(p=>searchMatches(p.name+" "+p.club.name)));
 if(state.page==="stats"){
  const finished=matches.filter(m=>m.status==="FINISHED"&&!m.conflict&&m.score?.fullTime?.home!=null&&m.score?.fullTime?.away!=null);
  const stat=[["TORE",finished.length?finished.reduce((n,m)=>n+m.score.fullTime.home+m.score.fullTime.away,0):"—","In erfassten beendeten Spielen"],["ASSISTS","—","Gesamtwert nicht verfügbar"],["CLEAN SHEETS",finished.length?finished.reduce((n,m)=>n+Number(m.score.fullTime.home===0)+Number(m.score.fullTime.away===0),0):"—","In erfassten beendeten Spielen"],["SPIELE",matches.length||"—","Erfasste Begegnungen"]];
  content=heading("Zahlen & Fakten.","Aus den verfügbaren Wettbewerbsdaten.","STATISTIKEN")+'<div class="stat-grid">'+stat.map(x=>'<div class="stat"><small>'+esc(x[0])+'</small><b>'+esc(x[1])+'</b><span>'+esc(x[2])+'</span></div>').join("")+'</div><div class="columns"><section><h2>Top-Torschützen</h2>'+scorers()+'</section><section><h2>Meiste CL-Titel</h2>'+empty("Historische Titeldaten nicht verfügbar.")+'</section></div>';
 }
 if(state.page==="history")content=heading("Die Rekordhalter.","Champions-League-Geschichte.","GESCHICHTE")+empty("Historische Titelstatistiken stehen über die verbundenen Datenquellen derzeit nicht zur Verfügung.");
 if(state.page==="club"){const c=clubById(state.club);content=c?'<button class="back" data-page="clubs">← Alle Clubs</button>'+heading(c.name,[c.country,c.founded&&"Gegründet "+c.founded].filter(Boolean).join(" · "),"CLUBPROFIL")+'<div class="club-hero">'+crest(c)+'<div><h2>'+esc(c.name)+'</h2><p>'+esc(c.venue||"Stadion nicht verfügbar")+'</p></div><aside><small>CHAMPIONS-LEAGUE-TITEL</small><b>—</b></aside></div><div class="columns"><section><h2>'+(c.squad?.length?"Kader":"Verfügbare Spielerinformationen")+'</h2>'+playerList(allPlayers().filter(p=>p.club.id===c.id))+'</section><section><h2>Club-Fakten</h2><div class="stat"><small>GEGRÜNDET</small><b>'+esc(c.founded)+'</b></div><div class="stat"><small>STADION</small><b>'+esc(c.venue)+'</b></div></section></div><h2>Begegnungen</h2>'+matchGrid(matches.filter(m=>m.homeTeam.id===c.id||m.awayTeam.id===c.id)):empty("Club nicht mehr verfügbar.");
 }
 if(state.page==="match"){const m=matches.find(x=>x.id===state.match);content='<button class="back" data-page="matches">← Alle Spiele</button>'+(m?heading(m.homeTeam.name+" – "+m.awayTeam.name,dateTime(m.utcDate,{dateStyle:"full",timeStyle:"short"}),"MATCHCENTER")+matchGrid([m])+'<div class="stat"><small>STADION</small><b>'+esc(m.venue)+'</b></div>'+empty("Aufstellungen, Spielereignisse und detaillierte Matchstatistiken sind für dieses Spiel nicht verfügbar."):empty());}
 app.innerHTML='<div class="layout"><aside class="sidebar"><div class="brand">✦ SIPPIES<span>3B</span><small>CHAMPIONS LEAGUE</small></div><small class="nav-label">MENU</small><nav>'+nav.map(n=>'<button class="nav-item '+(state.page===n[0]||(state.page==="club"&&n[0]==="clubs")||(state.page==="match"&&n[0]==="matches")?"active":"")+'" data-page="'+n[0]+'"><i>'+n[1]+'</i>'+n[2]+'</button>').join("")+'</nav><div class="side-foot">SIPPIES3B<small>Informatik · Schulprojekt</small></div></aside><main class="main"><div class="content"><div class="data-status" id="data-status">'+statusHTML()+'</div>'+content+'<footer>Sippies3b · Unabhängiges Schulprojekt <span>Keine offizielle UEFA-App</span></footer></div></main></div>';
}
app.addEventListener("click",e=>{const p=e.target.closest("[data-page]");if(p){state.page=p.dataset.page;state.search="";render();return;}const f=e.target.closest("[data-filter]");if(f){state.filter=f.dataset.filter;render();return;}const c=e.target.closest("[data-club]");if(c&&clubById(c.dataset.club)){state.club=c.dataset.club;state.page="club";render();return;}const m=e.target.closest("[data-match]");if(m){state.match=m.dataset.match;state.page="match";render();}});
app.addEventListener("input",e=>{if(e.target.id==="search"){state.search=e.target.value;const pos=e.target.selectionStart;render();const input=document.querySelector("#search");input?.focus();input?.setSelectionRange(pos,pos);}});
app.addEventListener("change",e=>{if(e.target.id==="round"){state.round=e.target.value;render();}});
let refreshing=false;
async function fetchJson(url){const r=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(90_000)});if(!r.ok)throw Error("HTTP "+r.status);return r.json();}
async function loadOfficialData(){
 if(refreshing)return;refreshing=true;
 try{
  // Wait for fixtures first so derived standings can reuse them.
  const keys=["fixtures","teams","standings","scorers"];
  const get=async k=>{try{const result=await fetchJson("/api/ucl/"+k);resourceStatus[k]=result;}catch{resourceStatus[k]=resourceStatus[k]?.available?{...resourceStatus[k],stale:true}:{available:false};}};
  await get("fixtures");
  await Promise.all(keys.slice(1).map(get));
  try{meta=await fetchJson("/api/ucl/status");}catch{}
  matches=resourceStatus.fixtures?.data||[];
  table=(resourceStatus.standings?.data||[]).find(g=>g.table?.length)?.table||[];
  scorerRows=resourceStatus.scorers?.data||[];
  const byId=new Map();
  for(const t of [...matches.flatMap(m=>[m.homeTeam,m.awayTeam]),...table.map(r=>r.team),...scorerRows.map(r=>r.team),...(resourceStatus.teams?.data||[])]){
   if(!t?.id||!t.name)continue;
   const existing=byId.get(t.id)||{};
   byId.set(t.id,{...existing,...Object.fromEntries(Object.entries(t).filter(([,v])=>v!=null&&v!==""))});
  }
  clubs=[...byId.values()].sort((a,b)=>a.name.localeCompare(b.name));
  // Preserve input focus during polling.
  const focused=document.activeElement?.id==="search",pos=focused?document.activeElement.selectionStart:null;
  render();if(focused){const input=document.querySelector("#search");input?.focus();input?.setSelectionRange(pos,pos);}
 }finally{refreshing=false;}
}
render();loadOfficialData();
setInterval(loadOfficialData,60_000);
