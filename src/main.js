import "./style.css";

let clubs=[];
let matches=[];
let table=[];
const state={page:"home",club:"real",filter:"Alle",search:""};
const app=document.querySelector("#app");
const getClub=id=>clubs.find(c=>c.id===id)||null;
const initials=n=>n.split(/\s+/).map(x=>x[0]).slice(0,2).join("").toUpperCase();
const crest=c=>'<span class="crest" style="--club:'+(c.color||"#315bd6")+'" aria-label="Wappen '+c.name+'"><img src="'+(c.crest||("https://crests.football-data.org/"+c.logo+".png"))+'" alt="Wappen '+c.name+'" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentElement.classList.add(\'crest-fallback\');this.remove();this.parentElement.textContent=\''+initials(c.name)+'\'"></span>';
const nav=[["home","⌂","Übersicht"],["matches","▣","Spiele"],["table","▤","Tabelle"],["clubs","♧","Clubs"],["players","♙","Spieler"],["stats","◷","Statistiken"],["history","✦","Rekorde"]];
function heading(title,sub,kicker){return '<div class="page-heading"><div><small>'+kicker+'</small><h1>'+title+'</h1><p>'+sub+'</p></div><div class="season">✦ UEFA CHAMPIONS LEAGUE<br><span>SAISON 2026/27 · API-DATEN</span></div></div>';}
function matchCard(m){const h=getClub(m.home)||clubs.find(c=>c.name===m.homeName)||{name:m.homeName||"Heimteam",crest:m.homeCrest,color:"#315bd6"};const a=getClub(m.away)||clubs.find(c=>c.name===m.awayName)||{name:m.awayName||"Auswärtsteam",crest:m.awayCrest,color:"#315bd6"};return '<article class="match-card"><div class="match-top"><b class="demo-tag">CHAMPIONS LEAGUE</b><span>'+m.date+' · '+m.status+' · '+m.time+'</span></div><div class="match-line">'+crest(h)+'<b>'+h.name+'</b><strong>'+(m.hg??"–")+'</strong></div><div class="match-line">'+crest(a)+'<b>'+a.name+'</b><strong>'+(m.ag??"–")+'</strong></div><div class="match-foot">Champions League <span>'+(m.scorers||"Matchcenter")+'</span></div></article>';}
function tableHTML(rows){return '<div class="table-wrap"><table><thead><tr><th>#</th><th>Verein</th><th>Sp</th><th>S</th><th>U</th><th>N</th><th>Tore</th><th>TD</th><th>Pkt</th></tr></thead><tbody>'+rows.map((r,i)=>'<tr><td><i class="rank '+(i<8?"green":i<24?"blue":"")+'">'+(i+1)+'</i></td><td><span class="table-club">'+crest(clubs.find(c=>c.name===r[0])||{name:r[0],color:'#315bd6'})+r[0]+'</span></td><td>'+r[2]+'</td><td>'+r[3]+'</td><td>'+r[4]+'</td><td>'+r[5]+'</td><td>'+r[6]+'</td><td>'+r[7]+'</td><td><b>'+r[1]+'</b></td></tr>').join("")+'</tbody></table></div><p class="hint">Tabellenwerte werden angezeigt, sobald die offizielle Datenquelle verbunden ist.</p>';}
function scorers(){const rows=window.officialScorers||[];if(!rows.length)return '<p class="hint">Torschützendaten sind über die verbundene Datenquelle noch nicht verfügbar.</p>';return rows.slice(0,10).map((p,i)=>{const team=clubs.find(c=>c.id===String(p.team?.id))||clubs.find(c=>c.name===p.team?.name);return '<div class="scorer"><span>'+(i+1)+'</span><i>'+initials(p.player?.name||"Spieler")+'</i><b>'+(p.player?.name||"—")+'<small>'+(team?team.name:(p.team?.name||""))+'</small></b><strong>'+(p.goals??"—")+'</strong></div>';}).join("");}
function render(){
let content="";
if(state.page==="home")content=heading("Die Königsklasse.","Alles zur UEFA Champions League – an einem Ort.","DEIN MATCHCENTER")+'<section class="hero"><div><small>✦ THE HOME OF THE CHAMPIONS LEAGUE</small><h2>Eine Bühne.<br><em>Europas Beste.</em></h2><p>Verfolge Resultate, Tabellen, Clubs, Spieler und die grossen Geschichten der Königsklasse.</p><button class="primary" data-page="matches">Spiele entdecken →</button></div><div class="ball">✦</div></section><div class="section-head"><div><small>JETZT & DEMNÄCHST</small><h2>Spiele im Fokus</h2></div><button data-page="matches">Alle Spiele →</button></div><div class="match-grid">'+matches.slice(0,3).map(matchCard).join("")+'</div><div class="columns"><section><div class="section-head"><h2>Ligaphase</h2><button data-page="table">Tabelle →</button></div>'+tableHTML(table.slice(0,5))+'</section><section><div class="section-head"><h2>Top-Torschützen</h2><button data-page="stats">Alle Stats →</button></div>'+scorers()+'</section></div>';
if(state.page==="matches")content=heading("Alle Matches.","Resultate, Live-Spielstände und kommende Begegnungen.","SPIELPLAN")+'<div class="filters">'+["Alle","Live","Beendet","Geplant"].map(x=>'<button class="'+(state.filter===x?"chosen":"")+'" data-filter="'+x+'">'+x+'</button>').join("")+'</div><div class="match-grid">'+matches.filter(m=>state.filter==="Alle"||m.status===state.filter).map(matchCard).join("")+'</div>';
if(state.page==="table")content=heading("Die Ligaphase.","36 Teams. Eine Tabelle. Der Weg in die K.-o.-Phase.","RANGLISTE")+tableHTML(table);
if(state.page==="clubs"){const list=clubs.filter(c=>(c.name+" "+c.country).toLowerCase().includes(state.search.toLowerCase()));content=heading("Die Clubs.","Entdecke Teams, Kader und europäische Geschichte.","ALLE VEREINE")+'<input class="search" id="search" placeholder="Club oder Land suchen …" value="'+state.search+'"><div class="club-grid">'+list.map(c=>'<button class="club-card" data-club="'+c.id+'">'+crest(c)+'<span><b>'+c.name+'</b><small>'+c.country+' · '+c.founded+'</small></span><strong>'+(c.titles??'—')+'<small>CL-Titel</small></strong>↗</button>').join("")+'</div>';}
if(state.page==="players"){const list=clubs.flatMap(c=>c.players.map(p=>({name:p,club:c}))).filter(p=>(p.name+" "+p.club.name).toLowerCase().includes(state.search.toLowerCase()));content=heading("Die Stars.","Spieler der Champions-League-Clubs entdecken.","ALLE SPIELER")+'<input class="search" id="search" placeholder="Spieler oder Club suchen …" value="'+state.search+'"><div class="player-list">'+list.map(p=>'<div class="player"><i>'+initials(p.name)+'</i><b>'+p.name+'<small><span class="mini-club">'+crest(p.club)+' '+p.club.name+'</span></small></b></div>').join("")+'</div>';}
if(state.page==="stats")content=heading("Zahlen & Fakten.","Die wichtigsten Leistungsdaten aus der Königsklasse.","STATISTIKEN")+'<div class="stat-grid">'+[["TORE","—"],["ASSISTS","—"],["CLEAN SHEETS","—"],["SPIELE",matches.length||"—"]].map(x=>'<div class="stat"><small>'+x[0]+'</small><b>'+x[1]+'</b><span>Beispielwerte</span></div>').join("")+'</div><div class="columns"><section><h2>Top-Torschützen</h2>'+scorers()+'</section><section><h2>Meiste CL-Titel</h2>'+clubs.slice().sort((a,b)=>b.titles-a.titles).slice(0,7).map(c=>'<button class="record" data-club="'+c.id+'">'+crest(c)+' '+c.name+' <strong>'+c.titles+'</strong></button>').join("")+'</section></div>';
if(state.page==="history")content=heading("Die Rekordhalter.","Erfolgreichste Clubs im Europapokal und in der Champions League.","GESCHICHTE")+'<div class="notice">Historische Titelstatistiken sind über die derzeit verbundenen Datenquellen nicht verfügbar.</div>'+clubs.slice().sort((a,b)=>b.titles-a.titles).map((c,i)=>'<div class="history-row"><span>'+(i+1)+'</span><b class="history-club">'+crest(c)+c.name+'</b><i><em style="width:'+((c.titles||0)/15*100)+'%"></em></i><strong>'+c.titles+'</strong></div>').join("");
if(state.page==="club"){const c=getClub(state.club);content='<button class="back" data-page="clubs">← Alle Clubs</button>'+heading(c.name,c.country+" · Gegründet "+c.founded,"CLUBPROFIL")+'<div class="club-hero">'+crest(c)+'<div><h2>'+c.name+'</h2><p>'+c.stadium+'</p></div><aside><small>CHAMPIONS-LEAGUE-TITEL</small><b>✦ '+c.titles+'</b></aside></div><div class="columns"><section><h2>Kader</h2><div class="player-list">'+c.players.map(p=>'<div class="player"><i>'+initials(p)+'</i><b>'+p+'<small><span class="mini-club">'+crest(c)+c.name+'</span></small></b></div>').join("")+'</div></section><section><h2>Club-Fakten</h2><div class="stat"><small>GEGRÜNDET</small><b>'+c.founded+'</b></div><div class="stat"><small>STADION</small><b>'+c.stadium+'</b></div><div class="stat"><small>CL-TITEL</small><b>'+c.titles+'</b></div><p class="hint">Demo-Kader und Beispieldaten. Für Live-Statistiken wird eine Fussball-Daten-API benötigt.</p></section></div>';}
app.innerHTML='<div class="layout"><aside class="sidebar"><div class="brand">✦ SIPPIES<span>3B</span><small>CHAMPIONS LEAGUE</small></div><small class="nav-label">MENU</small><nav>'+nav.map(n=>'<button class="nav-item '+(state.page===n[0]||(state.page==="club"&&n[0]==="clubs")?"active":"")+'" data-page="'+n[0]+'"><i>'+n[1]+'</i>'+n[2]+'</button>').join("")+'</nav><div class="side-foot">● PROTOTYP-MODUS<small>Informatik · Sippies3b</small></div></aside><main class="main"><div class="content"><div class="data-status" id="data-status">Datenquellen werden geprüft …</div>'+content+'<footer>Sippies3b · Unabhängiges Schulprojekt <span>Keine offizielle UEFA-App</span></footer></div></main></div>';
updateDataStatus();
}
app.addEventListener("click",e=>{const p=e.target.closest("[data-page]");if(p){state.page=p.dataset.page;state.search="";render();return;}const f=e.target.closest("[data-filter]");if(f){state.filter=f.dataset.filter;render();return;}const c=e.target.closest("[data-club]");if(c){state.club=c.dataset.club;state.page="club";render();}});
app.addEventListener("input",e=>{if(e.target.id==="search"){state.search=e.target.value;const pos=e.target.selectionStart;render();const input=document.querySelector("#search");input?.focus();input?.setSelectionRange(pos,pos);}});
render();

function updateDataStatus(){
 const el=document.querySelector("#data-status");
 if(!el)return;
 const resources=window.uclResourceStatus||[];
 const sources=[...new Set(resources.filter(x=>x.available&&x.provider).map(x=>x.provider))];
 const latest=resources.filter(x=>x.updatedAt).map(x=>new Date(x.updatedAt)).sort((a,b)=>b-a)[0];
 const stale=resources.some(x=>x.stale);
 if(!sources.length){el.textContent="Datenquellen werden geprüft · Noch keine bestätigten Daten";return;}
 const time=latest&&!Number.isNaN(latest.getTime())?latest.toLocaleString("de-CH",{dateStyle:"short",timeStyle:"short",timeZone:"Europe/Zurich"}):"Zeitpunkt unbekannt";
 el.textContent="Daten: "+sources.join(" · ")+" | Stand: "+time+(stale?" | Gespeicherter Stand":"");
}
async function loadOfficialData(){
 const keys=["teams","fixtures","standings","scorers"];
 const responses=await Promise.all(keys.map(async key=>{
  try{const response=await fetch("/api/ucl/"+key,{cache:"no-store"});return await response.json();}
  catch(error){return {available:false,data:null,message:error.message};}
 }));
 window.uclResourceStatus=responses.map(x=>({available:Boolean(x.available),provider:x.provider,updatedAt:x.updatedAt,stale:Boolean(x.stale)}));
 const teamsPayload=responses[0],fixturesPayload=responses[1],standingsPayload=responses[2],scorersPayload=responses[3];
 if(teamsPayload.available&&Array.isArray(teamsPayload.data)){
  clubs=teamsPayload.data.map(t=>({id:String(t.id),logo:0,crest:t.crest,name:t.shortName||t.name,country:t.country||"",stadium:t.venue||"Nicht angegeben",founded:t.founded||"—",titles:null,color:"#315bd6",players:[]}));
 }
 if(fixturesPayload.available&&Array.isArray(fixturesPayload.data)){
  const raw=fixturesPayload.data;
  if(!clubs.length){
   const byId=new Map();
   raw.forEach(m=>[m.homeTeam,m.awayTeam].forEach(t=>{if(t&&t.id&&!byId.has(String(t.id)))byId.set(String(t.id),{id:String(t.id),name:t.name,crest:t.crest||null,country:"",stadium:"Nicht angegeben",founded:"—",titles:null,color:"#315bd6",players:[]} );}));
   clubs=[...byId.values()];
  }
  const statusOf=s=>{
   if(["FT","AET","PEN","FINISHED"].includes(s))return "Beendet";
   if(["1H","HT","2H","ET","BT","P","LIVE","IN_PLAY","PAUSED"].includes(s))return "Live";
   return "Geplant";
  };
  matches=raw.map(m=>({
   id:m.id,home:String(m.homeTeam?.id||""),away:String(m.awayTeam?.id||""),
   homeName:m.homeTeam?.name||"Heimteam",awayName:m.awayTeam?.name||"Auswärtsteam",
   homeCrest:m.homeTeam?.crest||null,awayCrest:m.awayTeam?.crest||null,
   hg:m.score?.fullTime?.home??null,ag:m.score?.fullTime?.away??null,
   status:statusOf(m.status),time:m.utcDate?new Date(m.utcDate).toLocaleTimeString("de-CH",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Zurich"}):"—",
   date:m.utcDate?new Date(m.utcDate).toLocaleDateString("de-CH",{timeZone:"Europe/Zurich"}):"—",scorers:""
  }));
 }
 if(standingsPayload.available&&Array.isArray(standingsPayload.data)){
  const group=standingsPayload.data.find(x=>x.table&&x.table.length);
  table=(group?.table||[]).map(r=>[r.team?.name||"—",r.points??"—",r.playedGames??"—",r.won??"—",r.draw??"—",r.lost??"—",(r.goalsFor??0)+":"+(r.goalsAgainst??0),r.goalDifference??"—"]);
 }
 if(scorersPayload.available&&Array.isArray(scorersPayload.data)){
  window.officialScorers=scorersPayload.data;
  clubs.forEach(c=>{c.players=scorersPayload.data.filter(p=>String(p.team?.id)===String(c.id)||String(p.team?.name||"").toLowerCase()===String(c.name||"").toLowerCase()).map(p=>p.player?.name).filter(Boolean);});
 }
 window.uclDataUpdatedAt=new Date().toISOString();
 render();
}
loadOfficialData();
setInterval(loadOfficialData,60000);
