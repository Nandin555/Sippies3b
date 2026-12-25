import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "@fontsource/barlow-semi-condensed/latin-600.css";
import "@fontsource/barlow-semi-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "./style.css";
import {esc,dayKey,dateTime,byDate,validResult,clubMatches,clubForm,selectMatches,readFavourites,writeFavourites,stageNames,statusName} from "./ui-data.js";
import {readSimulation,writeSimulation,simulateStandings} from "./standings-simulator.js";

const app=document.querySelector("#app");
let clubs=[],matches=[],table=[],scorerRows=[],meta={},resourceStatus={},ready=false,refreshing=false,networkError=false;
let favourites;try{favourites=readFavourites(localStorage);}catch{favourites=new Set();}
let simOverrides;try{simOverrides=readSimulation(localStorage);}catch{simOverrides={};}
let simDrafts={};
const state={page:"home",club:null,match:null,filter:"Alle",search:"",phase:"Alle",round:"Alle",limit:36,simLimit:24,more:false,source:false,notice:""};
const iconPaths={
 home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h2M14 14h2M8 18h2"/>',
 table:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M8 4v16M16 4v16"/>',
 teams:'<path d="M12 22s8-3.5 8-11V5l-8-3-8 3v6c0 7.5 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
 star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z"/>',
 users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.9"/><circle cx="9" cy="7" r="4"/><path d="M17 3.2a4 4 0 0 1 0 7.6"/>',
 chart:'<path d="M4 3v17h17M8 16v-5M13 16V6M18 16v-8"/>',
 trophy:'<path d="M8 21h8M12 17v4M7 3h10v9a5 5 0 0 1-10 0zM7 5H3v2a5 5 0 0 0 4 5m10-7h4v2a5 5 0 0 1-4 5"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
 refresh:'<path d="M20 7v5h-5M4 17v-5h5M20 12A8 8 0 0 0 6 6M4 12a8 8 0 0 0 14 6"/>',
 arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
 back:'<path d="M19 12H5m6-6-6 6 6 6"/>',
 chevron:'<path d="m9 18 6-6-6-6"/>',
 more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7h.01"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>'
};
function icon(name,cls=""){return '<svg class="icon '+cls+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(iconPaths[name]||"")+'</svg>';}
const nav=[["home","home","Home"],["matches","calendar","Spiele"],["table","table","Tabelle"],["clubs","teams","Teams"],["favorites","star","Favoriten"],["players","users","Spieler"],["stats","chart","Statistiken"],["history","trophy","Rekorde"],["simulator","chart","Simulator"]];
const clubById=id=>clubs.find(c=>String(c.id)===String(id));
const clubFor=t=>clubById(t?.id)||t||{name:"Unbekannt"};
const seasonLabel=()=>meta.season?meta.season+"/"+String(meta.season+1).slice(-2):"—";
const initials=n=>String(n||"?").split(/\s+/).filter(Boolean).map(x=>x[0]).slice(0,2).join("").toUpperCase();
function crest(c,cls=""){
 const name=c?.name||"Unbekannt",url=c?.crest;
 const safe=typeof url==="string"&&(/^https:\/\//i.test(url)||/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(url));
 return '<span class="crest '+cls+' crest-fallback" aria-label="Wappen '+esc(name)+'"><b class="crest-letter">'+esc(initials(name))+'</b>'+(safe?'<img src="'+esc(url)+'" alt="" data-fallback="'+esc(initials(name))+'" loading="lazy" decoding="async" referrerpolicy="no-referrer">':'')+'</span>';
}
app.addEventListener("load",e=>{const img=e.target;if(img instanceof HTMLImageElement&&img.dataset.fallback&&img.naturalWidth){const p=img.parentElement;p.classList.remove("crest-fallback");p.classList.add("crest-ready");}},true);
app.addEventListener("error",e=>{const img=e.target;if(img instanceof HTMLImageElement&&img.dataset.fallback){const p=img.parentElement;p.classList.remove("crest-ready");p.classList.add("crest-fallback");img.remove();}},true);
const favHas=id=>favourites.has(String(id));
function favButton(c){const on=favHas(c.id);return '<button class="star-button '+(on?"selected":"")+'" data-fav="'+esc(c.id)+'" aria-label="'+esc(on?c.name+" aus Favoriten entfernen":c.name+" als Favorit speichern")+'" aria-pressed="'+on+'">'+icon("star")+'</button>';}
const activePage=()=>state.page==="club"?"clubs":state.page==="match"?"matches":state.page;
const navButton=([id,symbol,name])=>'<button data-page="'+id+'" class="nav-item '+(activePage()===id?"active":"")+'" '+(activePage()===id?'aria-current="page"':'')+'>'+icon(symbol)+'<span>'+name+'</span></button>';
const heading=(title,sub="")=>'<header class="page-heading"><h1>'+esc(title)+'</h1>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</header>';
const linkButton=(page,label)=>'<button class="text-link" data-page="'+page+'">'+esc(label)+icon("arrow")+'</button>';
function section(title,subtitle="",action=""){return '<div class="section-head"><div><h2>'+esc(title)+'</h2>'+(subtitle?'<p>'+esc(subtitle)+'</p>':'')+'</div>'+action+'</div>';}
const empty=(title,msg="",action="")=>'<div class="empty-state">'+icon("info")+'<div><strong>'+esc(title)+'</strong>'+(msg?'<p>'+esc(msg)+'</p>':'')+'</div>'+action+'</div>';
const skeleton=(n=3)=>'<div class="skeleton-grid" aria-label="Daten werden geladen" role="status">'+Array.from({length:n},()=>'<div class="skeleton"><i></i><i></i><i></i></div>').join("")+'</div>';
const unavailable=(message)=>!ready?skeleton(2):empty(message,networkError?"Verbindung überprüfen und erneut versuchen.":"Die verbundenen Datenquellen liefern diese Information derzeit nicht.",networkError?'<button class="secondary" data-refresh>Erneut versuchen</button>':"");
const stageLabel=m=>stageNames[m.stage]||"Champions League";
const resultScore=m=>[m.score?.fullTime?.home,m.score?.fullTime?.away];
function matchBadge(m){
 const stale=resourceStatus.fixtures?.stale;
 const isLive=m.status==="LIVE"&&!stale;
 const text=isLive?"LIVE":m.status==="LIVE"?"Zuletzt live":statusName[m.status]||"Status unbekannt";
 return '<span class="match-status '+(isLive?"is-live":m.status==="FINISHED"?"is-finished":"")+'">'+(isLive?'<i></i>':'')+esc(text)+(isLive&&m.elapsed!=null?" "+esc(m.elapsed)+"′":"")+'</span>';
}
function matchCard(m){
 const home=clubFor(m.homeTeam),away=clubFor(m.awayTeam),[h,a]=resultScore(m);
 return '<article class="match-card" data-match="'+esc(m.id)+'"><div class="match-meta"><span>'+esc(stageLabel(m))+(m.round!=null?" · "+esc(m.round):"")+'</span>'+matchBadge(m)+'</div><div class="match-teams"><button class="match-team" data-club="'+esc(home.id)+'">'+crest(home)+'<span>'+esc(home.name)+'</span></button><div class="scorebox">'+(h!=null&&a!=null?'<strong>'+esc(h)+'<span>:</span>'+esc(a)+'</strong>':'<strong class="time">'+esc(dateTime(m.utcDate,{hour:"2-digit",minute:"2-digit"}))+'</strong>')+'<small>'+esc(dateTime(m.utcDate,{day:"2-digit",month:"short"}))+'</small></div><button class="match-team" data-club="'+esc(away.id)+'">'+crest(away)+'<span>'+esc(away.name)+'</span></button></div><div class="match-bottom"><span>'+ (m.conflict?"Quellenabweichung – Ergebnis wird geprüft":esc(dateTime(m.utcDate,{weekday:"short",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}))+" Uhr")+'</span><button data-match="'+esc(m.id)+'" class="match-detail">Details '+icon("chevron")+'</button></div></article>';
}
const matchGrid=rows=>rows.length?'<div class="match-grid">'+rows.map(matchCard).join("")+'</div>':unavailable("Keine Partien verfügbar");
function formHTML(id){
 const list=clubForm(matches,id);
 return list.length?'<div class="form-dots" aria-label="Form, älteste bis neueste: '+esc(list.map(x=>x.result).join(", "))+'">'+list.map(x=>'<span class="form-'+x.result.toLowerCase()+'" title="'+esc(x.result==="S"?"Sieg":x.result==="U"?"Unentschieden":"Niederlage")+'">'+x.result+'</span>').join("")+'</div>':'<span class="muted">—</span>';
}
const derivedTable=()=>resourceStatus.standings?.derived||resourceStatus.standings?.data?.some(g=>g.derived);
function tableHTML(rows,compact=false,simulation=false){
 if(!rows.length)return unavailable("Ligatabelle nicht verfügbar");
 const modern=meta.season>=2024;
 return '<div class="table-scroll" tabindex="0" role="region" aria-label="Ligatabelle horizontal scrollbar"><table class="'+(compact?"compact":"full-table")+'"><thead><tr><th>Rang</th><th>Verein</th><th>Sp</th>'+(!compact?'<th>S</th><th>U</th><th>N</th><th>Tore</th>':'')+'<th>TD</th><th>Pkt</th>'+(!compact?'<th>Form</th>':'')+'</tr></thead><tbody>'+rows.map(r=>{
  const zone=modern&&r.position!=null?(r.position<=8?"direct":r.position<=24?"playoff":""):"";
  const c=clubFor(r.team),original=simulation?table.find(x=>String(x.team?.id)===String(c.id)):null,delta=original?.position!=null&&r.position!=null?original.position-r.position:null;
  return '<tr class="'+zone+(r.simulated?" simulated-row":"")+'"><td><span class="rank">'+esc(r.position??"=")+'</span>'+(simulation?'<small class="rank-change">'+esc(delta===null?"–":delta>0?"↑ "+delta:delta<0?"↓ "+Math.abs(delta):"–")+'</small>':"")+'</td><td><button class="table-club" data-club="'+esc(c.id)+'">'+crest(c)+'<span>'+esc(c.name)+'</span></button></td><td>'+esc(r.playedGames)+'</td>'+(!compact?'<td>'+esc(r.won)+'</td><td>'+esc(r.draw)+'</td><td>'+esc(r.lost)+'</td><td>'+esc(r.goalsFor)+':'+esc(r.goalsAgainst)+'</td>':'')+'<td>'+esc(r.goalDifference>0?"+"+r.goalDifference:r.goalDifference)+'</td><td class="points">'+esc(r.points)+'</td>'+(!compact?'<td>'+formHTML(c.id)+'</td>':'')+'</tr>';
 }).join("")+'</tbody></table></div>'+(!compact&&modern?'<div class="legend"><span><i class="direct"></i> 1–8 · Achtelfinale</span><span><i class="playoff"></i> 9–24 · Play-offs</span><span>25–36 · Ausgeschieden</span></div>':'')+(derivedTable()?'<p class="disclaimer">'+icon("info")+' Vorläufige Tabelle aus Community-Resultaten, nicht offiziell. '+(!compact?"Gleichstände: =; Disziplinar- und Koeffizientenkriterien fehlen.":"")+'</p>':'');
}
function scorerList(limit=10){return scorerRows.length?'<div class="scorer-list">'+scorerRows.slice(0,limit).map((p,i)=>'<div class="scorer"><span class="muted">'+(i+1)+'</span>'+crest(clubFor(p.team))+'<div><strong>'+esc(p.player?.name)+'</strong><small>'+esc(clubFor(p.team).name)+(p.assists!=null?" · "+esc(p.assists)+" Assists":"")+'</small></div><strong class="scorer-number">'+esc(p.goals)+'</strong></div>').join("")+'</div>':unavailable("Torschützen nicht verfügbar");}
function allPlayers(){return clubs.flatMap(c=>{const squad=(c.squad||[]).map(p=>({...p,club:c}));const top=scorerRows.filter(p=>p.team?.id===c.id).map(p=>({...p.player,club:c,goals:p.goals,assists:p.assists}));return [...squad,...top.filter(p=>!squad.some(s=>s.name===p.name))];});}
function playerList(rows){return rows.length?'<div class="player-list">'+rows.map(p=>'<div class="player"><span class="avatar">'+esc(initials(p.name))+'</span><div><strong>'+esc(p.name)+'</strong><small>'+esc(p.club.name)+(p.position?' · '+esc(p.position):'')+(p.goals!=null?' · '+esc(p.goals)+' Tore':'')+'</small></div>'+crest(p.club)+'</div>').join("")+'</div>':unavailable("Spielerinformationen nicht verfügbar");}
const searchMatches=text=>String(text).toLowerCase().includes(state.search.toLowerCase());
const searchField=(placeholder)=>'<label class="search-field">'+icon("search")+'<input id="search" type="text" inputmode="search" autocomplete="off" placeholder="'+esc(placeholder)+'" aria-label="'+esc(placeholder)+'" value="'+esc(state.search)+'"></label>';
function statusSummary(){
 const entries=Object.values(resourceStatus),used=[...new Set(entries.filter(v=>v.available&&v.provider).map(v=>v.provider))];
 const times=entries.map(v=>v.updatedAt).filter(Boolean).sort();
 const newest=times.at(-1);
 const stale=entries.some(v=>v.stale);
 return {used,stale,newest,limited:entries.some(v=>!v.available),providers:meta.providers||{}};
}
function dataStatus(){
 const p=statusSummary();
 const text=!ready?"Daten werden geladen":networkError&&!p.used.length?"Verbindung fehlgeschlagen":p.stale?"Gespeicherter Stand":p.used.length?"Datenstand "+dateTime(p.newest,{hour:"2-digit",minute:"2-digit"}):"Daten nicht verfügbar";
 return '<div class="header-actions"><button class="data-trigger" data-source aria-expanded="'+state.source+'"><i class="status-dot '+(!ready?"loading":networkError||p.stale||!p.used.length?"warning":"")+'"></i><span>'+esc(text)+'</span>'+icon("info")+'</button><button class="icon-button refresh '+(refreshing?"spinning":"")+'" data-refresh aria-label="Daten aktualisieren" '+(refreshing?'disabled aria-busy="true"':'')+'>'+icon("refresh")+'</button><button class="icon-button global-search" data-search aria-label="Teams suchen">'+icon("search")+'</button><button class="icon-button more-toggle" data-more aria-label="Weitere Bereiche" aria-expanded="'+state.more+'">'+icon("more")+'</button></div>';
}
function sourceDetails(){
 if(!state.source)return "";
 const p=statusSummary();
 return '<div class="source-panel panel" role="region" aria-label="Datenquellen"><div class="section-head"><h2>Datenstand</h2><button class="icon-button" data-source aria-label="Datenstatus schliessen">'+icon("close")+'</button></div><p class="muted">'+(p.newest?"Letzte erfolgreiche Aktualisierung: "+esc(dateTime(p.newest,{dateStyle:"medium",timeStyle:"short"})):"Noch keine bestätigten Daten")+'</p>'+Object.entries(p.providers).map(([n,v])=>'<div class="source-row"><span>'+esc(n)+'</span><small>'+esc(!v.configured?"Schlüssel fehlt":v.error|| (v.lastSuccess?"Verfügbar":"Noch nicht geprüft"))+'</small></div>').join("")+(p.limited?'<p class="disclaimer">Einzelne Statistiken sind nicht verfügbar.</p>':'')+(p.stale?'<p class="disclaimer">Zwischengespeicherte Daten.</p>':'')+(meta.conflicts?'<p class="disclaimer">'+esc(meta.conflicts)+' Quellenabweichung(en).</p>':'')+(p.used.includes("OpenLigaDB")?'<a href="https://www.openligadb.de/" target="_blank" rel="noopener noreferrer">OpenLigaDB (ODbL)</a>':'')+'</div>';
}
function clubCard(c){const row=table.find(r=>r.team?.id===c.id);return '<article class="club-card">'+favButton(c)+'<button class="club-card-link" data-club="'+esc(c.id)+'">'+crest(c,'large')+'<strong>'+esc(c.name)+'</strong><small>'+esc(c.country||"")+'</small><span class="club-card-rank">'+(row?'Rang '+esc(row.position??"=")+' · '+esc(row.points)+' Pkt':"Profil öffnen")+' '+icon("chevron")+'</span></button></article>';}
function favouritesStrip(){const rows=clubs.filter(c=>favHas(c.id));return rows.length?'<div class="favorite-strip">'+rows.map(c=>'<button data-club="'+esc(c.id)+'">'+crest(c)+'<span>'+esc(c.name)+'</span></button>').join("")+'</div>':empty("Deine Lieblingsclubs","Speichere Teams mit dem Stern für schnelleren Zugriff.",'<button class="secondary" data-page="clubs">Teams entdecken '+icon("arrow")+'</button>');}
function home(){
 const now=Date.now(),today=matches.filter(m=>dayKey(m.utcDate)===dayKey(now)).sort(byDate),live=matches.filter(m=>m.status==="LIVE"),next=matches.filter(m=>m.status==="SCHEDULED"&&Date.parse(m.utcDate)>=now).sort(byDate),recent=matches.filter(m=>m.status==="FINISHED").sort((a,b)=>byDate(b,a));
 const focus=[...new Map([...live,...today,...next].map(m=>[m.id,m])).values()].slice(0,3);
 const fav=clubs.filter(c=>favHas(c.id)),league=matches.filter(m=>m.stage==="LEAGUE"),done=league.filter(validResult);
 return heading("Champions League",seasonLabel()!=="—"?"Saison "+seasonLabel()+" · Schweizer Lokalzeit":"Schweizer Lokalzeit")+
 '<section class="hero"><div class="hero-copy"><span class="competition-pill"><img src="/assets/competition-mark.svg" alt=""> UEFA Champions League</span><h2>Europas Königsklasse.</h2><p>'+esc(next[0]?"Nächster Spieltag · "+dateTime(next[0].utcDate,{weekday:"long",day:"numeric",month:"long"}):ready?"Spielplan, Resultate und Tabelle":"Spielplan und Tabelle werden geladen")+'</p><button class="primary" data-page="matches">Zum Spielplan '+icon("arrow")+'</button></div></section>'+
 '<div class="competition-overview"><div><span>Teams</span><strong>'+esc(ready?clubs.length||"—":"—")+'</strong></div><div><span>Ligaphase</span><strong>'+esc(league.length?done.length+" / "+league.length:"—")+'</strong></div><div><span>Nächstes Spiel</span><strong class="date-number">'+esc(next[0]?dateTime(next[0].utcDate,{day:"numeric",month:"short"}):"—")+'</strong></div></div>'+
 '<section class="section-block">'+section(today.length?"Heute & demnächst":"Nächste Spiele",ready&&!today.length&&!live.length?"Heute keine Begegnungen":today.length?today.length+" Begegnung"+(today.length!==1?"en":"")+" heute":"",linkButton("matches","Alle Spiele"))+(focus.length?matchGrid(focus):ready?empty("Keine anstehenden Spiele","Sobald Termine verfügbar sind, erscheinen sie hier."):skeleton())+'</section>'+
 '<div class="dashboard-grid"><section class="panel standings-panel">'+section("Ligatabelle","Top 8",linkButton("table","Alle Teams"))+tableHTML(table.slice(0,8),true)+'</section><section class="panel results-panel">'+section("Letzte Resultate","",linkButton("matches","Spielplan"))+(recent.length?'<div class="recent-list">'+recent.slice(0,4).map(m=>{const [h,a]=resultScore(m);return '<button class="recent-match" data-match="'+esc(m.id)+'"><small>'+esc(dateTime(m.utcDate,{day:"2-digit",month:"2-digit"}))+'</small><div><span>'+crest(clubFor(m.homeTeam))+esc(clubFor(m.homeTeam).name)+'</span><span>'+crest(clubFor(m.awayTeam))+esc(clubFor(m.awayTeam).name)+'</span></div><strong>'+esc(h??"–")+'<br>'+esc(a??"–")+'</strong>'+icon("chevron")+'</button>';}).join("")+'</div>':unavailable("Keine Resultate"))+'</section></div>'+
 '<section class="section-block">'+section("Favoriten",fav.length?fav.length+" gespeicherte Teams":"",linkButton("favorites","Verwalten"))+favouritesStrip()+'</section>'+
 '<section class="panel">'+section("Top-Torschützen","",linkButton("stats","Statistiken"))+scorerList(5)+'</section>';
}
function matchesPage(){
 const filters=["Alle","Heute","Nächste","Resultate","Live","Geplant","Verschoben","Abgesagt","Unterbrochen","Status unbekannt"];
 const phases=[...new Set(matches.map(m=>m.stage).filter(Boolean))];
 const rounds=[...new Set(matches.filter(m=>state.phase==="Alle"||m.stage===state.phase).map(m=>m.round!=null?String(m.round):null).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"de",{numeric:true}));
 const filtered=selectMatches(matches,state.filter,state.phase,state.round);
 const rows=filtered.slice(0,state.limit);
 const groups=new Map();
 for(const m of rows){const key=dayKey(m.utcDate);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(m);}
 return heading("Spiele","Alle Begegnungen der Saison · Ortszeit Schweiz")+
 '<div class="filter-panel panel"><div class="tabs" aria-label="Spielstatus">'+filters.map(f=>'<button class="'+(state.filter===f?"selected":"")+'" data-filter="'+esc(f)+'" aria-pressed="'+(state.filter===f)+'">'+esc(f)+'</button>').join("")+'</div><div class="filter-row"><label>Phase<select id="phase"><option value="Alle">Alle Phasen</option>'+phases.map(x=>'<option value="'+esc(x)+'" '+(x===state.phase?"selected":"")+'>'+esc(stageNames[x]||x)+'</option>').join("")+'</select></label><label>Spieltag<select id="round"><option value="Alle">Alle Spieltage</option>'+rounds.map(x=>'<option value="'+esc(x)+'" '+(x===state.round?"selected":"")+'>'+esc(x)+'</option>').join("")+'</select></label><span class="muted">'+(ready?filtered.length+" Spiele":"")+'</span></div></div>'+
 (rows.length?[...groups.values()].map(g=>'<section class="section-block date-group"><h2>'+esc(dateTime(g[0].utcDate,{weekday:"long",day:"numeric",month:"long",year:"numeric"}))+'</h2>'+matchGrid(g)+'</section>').join(""):ready?empty("Keine passenden Begegnungen","Wähle einen anderen Filter."):skeleton())+
 (filtered.length>rows.length?'<div class="load-more"><button class="secondary" data-more-matches>Weitere Spiele anzeigen ('+esc(filtered.length-rows.length)+') '+icon("chevron")+'</button></div>':"");
}
function clubsPage(){const rows=clubs.filter(c=>searchMatches(c.name+" "+(c.country||"")));return heading("Mannschaften",ready?clubs.length+" Teams in der Saison "+seasonLabel():"Teams werden geladen")+searchField("Verein oder Land suchen")+(rows.length?'<div class="club-grid">'+rows.map(clubCard).join("")+'</div>':ready?empty("Keine Teams gefunden","Ändere den Suchbegriff oder prüfe den Datenstand."):skeleton());}
function favoritesPage(){const rows=clubs.filter(c=>favHas(c.id)),favMatches=matches.filter(m=>favHas(m.homeTeam?.id)||favHas(m.awayTeam?.id)).filter(m=>m.status==="SCHEDULED"&&Date.parse(m.utcDate)>=Date.now()).sort(byDate);
 return heading("Favoriten","Deine Auswahl bleibt auf diesem Gerät gespeichert.")+(rows.length?'<div class="club-grid">'+rows.map(clubCard).join("")+'</div><section class="section-block">'+section("Kommende Spiele deiner Teams")+matchGrid(favMatches.slice(0,12))+'</section>':favouritesStrip());}
function clubPage(){const c=clubById(state.club);if(!c)return heading("Mannschaft")+unavailable("Verein nicht mehr verfügbar");
 const row=table.find(r=>r.team?.id===c.id),all=clubMatches(matches,c.id),future=all.filter(m=>m.status==="SCHEDULED"&&Date.parse(m.utcDate)>=Date.now()).sort(byDate),past=all.filter(m=>m.status==="FINISHED").sort((a,b)=>byDate(b,a));
 const stats=[["Tabellenrang",row?.position??"—"],["Punkte",row?.points??"—"],["Spiele",row?.playedGames??"—"],["Tordifferenz",row?.goalDifference??"—"]];
 return '<button class="back-button" data-page="clubs">'+icon("back")+' Mannschaften</button><section class="club-hero">'+crest(c,"profile")+'<div><h1>'+esc(c.name)+'</h1><p>'+esc([c.country,c.venue,c.founded&&"Gegründet "+c.founded].filter(Boolean).join(" · ")||"Champions League")+'</p></div>'+favButton(c)+'</section><div class="stat-grid">'+stats.map(([k,v])=>'<div class="stat"><span>'+esc(k)+'</span><strong>'+esc(v)+'</strong></div>').join("")+'</div><section class="panel club-summary">'+section("Saisonstatistik")+'<div class="stats-inline"><span>Siege <b>'+esc(row?.won)+'</b></span><span>Unentschieden <b>'+esc(row?.draw)+'</b></span><span>Niederlagen <b>'+esc(row?.lost)+'</b></span><span>Tore <b>'+esc(row?.goalsFor)+':'+esc(row?.goalsAgainst)+'</b></span><span>Form '+formHTML(c.id)+'</span></div><p class="disclaimer">Champions-League-Titel: nicht verfügbar.</p></section><section class="section-block">'+section("Nächste Partien")+matchGrid(future)+'</section><section class="section-block">'+section("Letzte Ergebnisse")+matchGrid(past)+'</section><section class="panel">'+section(c.squad?.length?"Kader":"Verfügbare Spielerinformationen")+playerList(allPlayers().filter(p=>p.club.id===c.id))+'</section>';
}
function matchPage(){
 const m=matches.find(x=>String(x.id)===String(state.match));if(!m)return heading("Matchcenter")+unavailable("Spiel nicht verfügbar");
 const h=clubFor(m.homeTeam),a=clubFor(m.awayTeam),[hg,ag]=resultScore(m);
 const meetings=matches.filter(x=>validResult(x)&&((String(x.homeTeam?.id)===String(h.id)&&String(x.awayTeam?.id)===String(a.id))||(String(x.homeTeam?.id)===String(a.id)&&String(x.awayTeam?.id)===String(h.id)))).sort((x,y)=>byDate(y,x)).slice(0,5);
 const form=(club)=>{const rows=clubForm(matches,club.id);return rows.length?'<div class="form-dots">'+rows.map(x=>'<span class="form-'+x.result.toLowerCase()+'">'+x.result+'</span>').join("")+'</div>': '<span class="muted">Keine Formdaten</span>';};
 const hWins=meetings.filter(x=>{const [x1,x2]=resultScore(x);return (String(x.homeTeam.id)===String(h.id)?x1>x2:x2>x1);}).length;
 const draws=meetings.filter(x=>{const [x1,x2]=resultScore(x);return x1===x2;}).length;
 const aWins=meetings.length-hWins-draws;
 const meetingList=meetings.length?'<div class="recent-list">'+meetings.map(x=>{const [x1,x2]=resultScore(x);return '<div class="recent-match"><small>'+esc(dateTime(x.utcDate,{day:"2-digit",month:"short",year:"numeric"}))+'</small><div><span>'+crest(clubFor(x.homeTeam))+esc(clubFor(x.homeTeam).name)+'</span><span>'+crest(clubFor(x.awayTeam))+esc(clubFor(x.awayTeam).name)+'</span></div><strong>'+esc(x1)+'<br>'+esc(x2)+'</strong></div>';}).join("")+'</div>':empty("Keine direkten Duelle","In den verfügbaren Saisondaten wurden keine früheren Begegnungen gefunden.");
 return '<button class="back-button" data-page="matches">'+icon("back")+' Alle Spiele</button>'+heading("Matchcenter",dateTime(m.utcDate,{weekday:"long",day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"}))+
 '<section class="match-hero panel"><div class="match-meta"><span>'+esc(stageLabel(m))+(m.round?" · "+esc(m.round):"")+'</span>'+matchBadge(m)+'</div><div class="match-teams"><button class="match-team" data-club="'+esc(h.id)+'">'+crest(h,"profile")+'<strong>'+esc(h.name)+'</strong></button><div class="scorebox"><strong>'+esc(hg??"–")+'<span>:</span>'+esc(ag??"–")+'</strong><small>'+esc(dateTime(m.utcDate,{hour:"2-digit",minute:"2-digit"}))+' Uhr</small></div><button class="match-team" data-club="'+esc(a.id)+'">'+crest(a,"profile")+'<strong>'+esc(a.name)+'</strong></button></div><div class="match-meta"><span>'+esc(m.venue||"Spielort nicht verfügbar")+'</span><span>'+esc(m.conflict?"Ergebnis wird geprüft":statusName[m.status]||"Status unbekannt")+'</span></div></section>'+
 '<div class="dashboard-grid"><section class="panel">'+section("Teamform",h.name+" · letzte verfügbare Spiele")+ '<div class="form-comparison"><div><strong>'+esc(h.name)+'</strong>'+form(h)+'</div><div><strong>'+esc(a.name)+'</strong>'+form(a)+'</div></div></section><section class="panel">'+section("Direkter Vergleich","Letzte verfügbare Begegnungen")+ (meetings.length?'<div class="h2h-score"><div><strong>'+hWins+'</strong><small>'+esc(h.name)+'</small></div><div><strong>'+draws+'</strong><small>Remis</small></div><div><strong>'+aWins+'</strong><small>'+esc(a.name)+'</small></div></div>':empty("Keine Vergleichsdaten"))+'</section></div>'+
 '<section class="panel">'+section("Bisherige direkte Duelle")+meetingList+'</section>'+
 '<section class="panel">'+section("Spielereignisse, Aufstellungen & Detailstatistiken")+empty("Nicht in den verbundenen Daten enthalten","Die aktuell integrierten Datenanbieter liefern für dieses Spiel keine verifizierten Ereignisse, Aufstellungen oder erweiterten Matchstatistiken. Deshalb werden hier keine Torschützen, Karten oder Ballbesitzwerte erfunden.")+'</section>'+
 (m.conflict?'<p class="disclaimer">Quellenabweichung – dieses Resultat wird bis zur Klärung nicht für Form oder Simulation gewertet.</p>':"");
}
function simulatorPage(){
 const upcoming=matches.filter(m=>m.stage==="LEAGUE"&&m.status==="SCHEDULED"&&!m.conflict&&Date.parse(m.utcDate)>=Date.now()).sort(byDate);
 const rows=simulateStandings(table,matches,simOverrides);
 const shown=upcoming.slice(0,state.simLimit);
 const edits=Object.keys(simOverrides).filter(id=>upcoming.some(m=>String(m.id)===id)).length,drafts=Object.keys(simDrafts).length;
 const controls=shown.length?'<div class="sim-fixtures">'+shown.map(m=>{
  const h=clubFor(m.homeTeam),a=clubFor(m.awayTeam),v=simOverrides[String(m.id)]||simDrafts[String(m.id)]||{};
  return '<div class="sim-fixture" data-sim-row="'+esc(m.id)+'"><div class="sim-date">'+esc(dateTime(m.utcDate,{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"}))+'</div><div class="sim-side">'+crest(h)+'<span>'+esc(h.name)+'</span></div><label class="sim-input"><span class="sr-only">Tore '+esc(h.name)+'</span><input type="number" min="0" max="20" step="1" inputmode="numeric" placeholder="–" value="'+(v.home!==undefined&&v.home!==""&&Number.isInteger(Number(v.home))?v.home:"")+'" data-sim-score="home" aria-label="Tore '+esc(h.name)+'"></label><span class="sim-separator">:</span><label class="sim-input"><span class="sr-only">Tore '+esc(a.name)+'</span><input type="number" min="0" max="20" step="1" inputmode="numeric" placeholder="–" value="'+(v.away!==undefined&&v.away!==""&&Number.isInteger(Number(v.away))?v.away:"")+'" data-sim-score="away" aria-label="Tore '+esc(a.name)+'"></label><div class="sim-side away">'+crest(a)+'<span>'+esc(a.name)+'</span></div></div>';
 }).join("")+'</div>':empty("Keine zukünftigen Ligaphasen-Spiele","Der Datenanbieter liefert derzeit keine noch offenen Ligaphasen-Partien.");
 return heading("Tabellen-Simulator","Spiele selbst durchspielen – die echte Tabelle bleibt unverändert.")+
 '<div class="sim-intro panel"><div><strong>'+edits+' simulierte '+(edits===1?"Begegnung":"Begegnungen")+'</strong><p>Trage Resultate für kommende Ligaphasen-Spiele ein. Die Rangliste wird lokal neu berechnet.</p></div><button class="secondary" data-sim-reset '+(!edits&&!drafts?"disabled":"")+'>'+icon("refresh")+' Zurücksetzen</button></div>'+
 '<div class="dashboard-grid sim-layout"><section class="panel">'+section("Ergebnisse simulieren","Nur geplante Spiele der Ligaphase") +controls+(upcoming.length>shown.length?'<button class="secondary sim-more" data-sim-more>Weitere Spiele anzeigen ('+esc(upcoming.length-shown.length)+')</button>':"")+'</section><section class="panel">'+section("Simulierte Tabelle","Vergleich mit der aktuellen Rangliste")+ (rows.length?tableHTML(rows,true,true):unavailable("Keine Tabelle zum Simulieren verfügbar"))+'<p class="disclaimer">'+icon("info")+' Die Reihenfolge berücksichtigt Punkte, Tordifferenz, erzielte Tore, Auswärtstore, Siege, Auswärtssiege und die verfügbaren Gegnerwerte. Disziplinarpunkte und UEFA-Klubkoeffizienten sind nicht verfügbar; Gleichstände können deshalb offenbleiben.</p></section></div>'+
 '<p class="sim-storage">'+icon("info")+' Deine Eingaben werden nur in diesem Browser gespeichert. Sie verändern keine echten Resultate.</p>';
}
function statsPage(){const finished=matches.filter(validResult);const stats=[["Erfasste Tore",finished.length?finished.reduce((n,m)=>n+m.score.fullTime.home+m.score.fullTime.away,0):"—"],["Erfasste Clean Sheets",finished.length?finished.reduce((n,m)=>n+Number(m.score.fullTime.home===0)+Number(m.score.fullTime.away===0),0):"—"],["Erfasste Spiele",finished.length||"—"],["Tore pro Spiel",finished.length?(finished.reduce((n,m)=>n+m.score.fullTime.home+m.score.fullTime.away,0)/finished.length).toFixed(2):"—"]];
 const bestAttack=[...table].sort((a,b)=>(b.goalsFor||0)-(a.goalsFor||0))[0],bestDefence=[...table].filter(r=>Number.isFinite(r.goalsAgainst)).sort((a,b)=>a.goalsAgainst-b.goalsAgainst)[0];return heading("Statistiken","Berechnet ausschliesslich aus verfügbaren Wettbewerbsdaten.")+'<div class="stat-grid">'+stats.map(([k,v])=>'<div class="stat"><span>'+esc(k)+'</span><strong>'+esc(v)+'</strong></div>').join("")+'</div><div class="dashboard-grid"><section class="panel">'+section("Top-Torschützen")+scorerList(20)+'</section><section class="panel">'+section("Vereinswerte")+ (bestAttack?'<div class="source-row"><span>Meiste Tore</span><strong>'+esc(clubFor(bestAttack.team).name)+' · '+esc(bestAttack.goalsFor)+'</strong></div>':unavailable("Offensivwerte nicht verfügbar"))+(bestDefence?'<div class="source-row"><span>Wenigste Gegentore</span><strong>'+esc(clubFor(bestDefence.team).name)+' · '+esc(bestDefence.goalsAgainst)+'</strong></div>':"") + '<p class="disclaimer">Historische Titel, vollständige Spieler-Assists und detaillierte Spielstatistiken sind in den aktuellen Quellen nicht enthalten.</p></section></div>';}
function content(){switch(state.page){case "matches":return matchesPage();case "table":return heading("Ligatabelle",seasonLabel()!=="—"?"Saison "+seasonLabel()+" · "+table.length+" Mannschaften":"")+ '<section class="panel">'+tableHTML(table)+'</section>';case "clubs":return clubsPage();case "favorites":return favoritesPage();case "club":return clubPage();case "match":return matchPage();case "players":return heading("Spieler","Verfügbare Spielerinformationen der Champions League")+searchField("Spieler oder Club suchen")+playerList(allPlayers().filter(p=>searchMatches(p.name+" "+p.club.name)));case "stats":return statsPage();case "simulator":return simulatorPage();case "history":return heading("Rekorde","Champions-League-Geschichte")+'<section class="panel">'+unavailable("Historische Titelstatistiken nicht verfügbar")+'</section>';default:return home();}}
function readFocus(){const e=document.activeElement;if(!e||!app.contains(e))return null;const selector=e.id?"#"+CSS.escape(e.id):["page","fav","filter","club","match","refresh","source","more","search"].map(k=>e.hasAttribute("data-"+k)?'[data-'+k+'="'+CSS.escape(e.getAttribute("data-"+k))+'"]':"").find(Boolean);return selector?{selector,selection:e.id==="search"?[e.selectionStart,e.selectionEnd]:null,nav:e.closest(".bottom-nav")?".bottom-nav ":e.closest(".sidebar")?".sidebar ":""}:null;}
let revealObserver;
function observeRevealItems(){
 if(revealObserver)revealObserver.disconnect();
 const nodes=app.querySelectorAll(".match-card,.club-card,.stat,.recent-match,.table-scroll tbody tr");
 if(!("IntersectionObserver" in window)||window.matchMedia("(prefers-reduced-motion: reduce)").matches){nodes.forEach(n=>n.classList.add("is-visible"));return;}
 revealObserver=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting){entry.target.classList.add("is-visible");revealObserver.unobserve(entry.target);}}},{threshold:.08,rootMargin:"0px 0px -24px 0px"});
 nodes.forEach((node,index)=>{node.classList.add("reveal-item");node.style.setProperty("--reveal-delay",(index%6)*42+"ms");revealObserver.observe(node);});
}
function render({restore=true}={}){
 const focused=restore?readFocus():null,tableScroll=document.querySelector(".table-scroll")?.scrollLeft||0;
 app.innerHTML='<div class="layout"><aside class="sidebar"><button class="brand" data-page="home"><span class="brand-mark">S<span>3</span></span><span><b>Sippies3b</b><small>Champions League</small></span></button><nav aria-label="Hauptnavigation"><div class="nav-group">'+nav.slice(0,5).map(navButton).join("")+'</div><div class="nav-label">Weitere Bereiche</div><div class="nav-group">'+nav.slice(5).map(navButton).join("")+'</div></nav><div class="sidebar-foot"><img src="/assets/competition-mark.svg" alt=""><div>UEFA Champions League<small>Unabhängiges Schulprojekt</small></div></div></aside><main class="main"><header class="topbar"><div class="competition-header"><span class="competition-icon"><img src="/assets/competition-mark.svg" alt="Champions-League-Sternball"></span><div><strong>Champions League</strong><small>Sippies3b · Saison '+esc(seasonLabel())+'</small></div></div>'+dataStatus()+'</header><div class="content">'+sourceDetails()+(state.more?'<div class="mobile-more panel" aria-label="Weitere Bereiche">'+nav.slice(5).map(navButton).join("")+'</div>':'')+(state.notice?'<div class="toast" role="status">'+esc(state.notice)+' <button data-dismiss aria-label="Meldung schliessen">'+icon("close")+'</button></div>':'')+'<div class="page" data-current-page="'+state.page+'">'+content()+'</div><footer><span>Sippies3b · Unabhängiges Schulprojekt, keine offizielle UEFA-App.</span><span><a href="https://commons.wikimedia.org/wiki/File:UEFA_Champions_League_logo_no_text.svg" target="_blank" rel="noopener noreferrer">Wettbewerbslogo</a> · Unabhängiges Projekt, keine offizielle UEFA-App</span></footer></div></main><nav class="bottom-nav" aria-label="Mobile Hauptnavigation">'+nav.slice(0,5).map(navButton).join("")+'</nav></div>';
 if(!app.dataset.hasEntered){app.dataset.hasEntered="true";app.classList.add("app-entering");window.setTimeout(()=>app.classList.remove("app-entering"),1500);}
 observeRevealItems();
 const sc=document.querySelector(".table-scroll");if(sc&&tableScroll)sc.scrollLeft=tableScroll;
 if(focused){const el=app.querySelector(focused.nav+focused.selector)||app.querySelector(focused.selector);if(el){el.focus({preventScroll:true});if(focused.selection)try{el.setSelectionRange(...focused.selection);}catch{}}}
}
function go(page,params={}){state.page=page;Object.assign(state,params);state.search="";state.more=false;state.source=false;state.limit=36;render({restore:false});window.scrollTo({top:0,behavior:"instant"});document.querySelector(".page h1")?.setAttribute("tabindex","-1");document.querySelector(".page h1")?.focus({preventScroll:true});}
app.addEventListener("click",e=>{
 const action=e.target.closest("button,article[data-match]");if(!action)return;
 if(action.hasAttribute("data-fav")){const id=action.dataset.fav;if(favourites.has(id))favourites.delete(id);else favourites.add(id);let saved=false;try{saved=writeFavourites(localStorage,favourites);}catch{}if(!saved)state.notice="Favoriten können nur für diese Sitzung gespeichert werden.";render();return;}
 if(action.hasAttribute("data-page")){go(action.dataset.page);return;}
 if(action.hasAttribute("data-club")){if(clubById(action.dataset.club))go("club",{club:action.dataset.club});return;}
 if(action.hasAttribute("data-match")){go("match",{match:action.dataset.match});return;}
 if(action.hasAttribute("data-filter")){state.filter=action.dataset.filter;state.limit=36;render();return;}
 if(action.hasAttribute("data-more-matches")){state.limit+=36;render();return;}
 if(action.hasAttribute("data-sim-more")){state.simLimit+=24;render();return;}
 if(action.hasAttribute("data-sim-reset")){simOverrides={};simDrafts={};try{writeSimulation(localStorage,simOverrides);}catch{}state.notice="Simulation zurückgesetzt.";render();return;}
 if(action.hasAttribute("data-refresh")){loadOfficialData(true);return;}
 if(action.hasAttribute("data-source")){state.source=!state.source;state.more=false;render();return;}
 if(action.hasAttribute("data-more")){state.more=!state.more;state.source=false;render();return;}
 if(action.hasAttribute("data-search")){go("clubs");document.getElementById("search")?.focus();return;}
 if(action.hasAttribute("data-dismiss")){state.notice="";render();}
});
app.addEventListener("input",e=>{if(e.target.id==="search"){state.search=e.target.value;const pos=e.target.selectionStart;render();const input=document.querySelector("#search");input?.focus();try{input?.setSelectionRange(pos,pos);}catch{}}});
app.addEventListener("change",e=>{if(e.target.id==="phase"){state.phase=e.target.value;state.round="Alle";state.limit=36;render();}if(e.target.id==="round"){state.round=e.target.value;state.limit=36;render();}if(e.target.matches("[data-sim-score]")){const row=e.target.closest("[data-sim-row]"),id=row?.dataset.simRow,home=row?.querySelector('[data-sim-score="home"]'),away=row?.querySelector('[data-sim-score="away"]');if(!id||!home||!away)return;const h=home.value===""?null:Number(home.value),a=away.value===""?null:Number(away.value);simDrafts[id]={home:home.value,away:away.value};if(Number.isInteger(h)&&h>=0&&h<=20&&Number.isInteger(a)&&a>=0&&a<=20){simOverrides[id]={home:h,away:a};delete simDrafts[id];}else delete simOverrides[id];try{writeSimulation(localStorage,simOverrides);}catch{}render();}});
let lastSignature="";
async function getJson(url){const r=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(90_000)});if(!r.ok)throw Error("HTTP "+r.status);return r.json();}
async function loadOfficialData(manual=false){
 if(refreshing)return;refreshing=true;if(manual){state.notice="";render();}
 let failed=0;const keys=["fixtures","teams","standings","scorers"];
 const get=async k=>{try{resourceStatus[k]=await getJson("/api/ucl/"+k);}catch{failed++;resourceStatus[k]=resourceStatus[k]?.available?{...resourceStatus[k],stale:true}:{available:false};}};
 try{
  await get("fixtures");await Promise.all(keys.slice(1).map(get));try{meta=await getJson("/api/ucl/status");}catch{}
  matches=resourceStatus.fixtures?.data||[];table=(resourceStatus.standings?.data||[]).find(g=>g.table?.length)?.table||[];scorerRows=resourceStatus.scorers?.data||[];
  const byId=new Map();
  for(const t of [...matches.flatMap(m=>[m.homeTeam,m.awayTeam]),...table.map(r=>r.team),...scorerRows.map(r=>r.team),...(resourceStatus.teams?.data||[])]){
   if(!t?.id||!t.name)continue;const existing=byId.get(t.id)||{};byId.set(t.id,{...existing,...Object.fromEntries(Object.entries(t).filter(([,v])=>v!=null&&v!==""))});
  }
  clubs=[...byId.values()].sort((a,b)=>a.name.localeCompare(b.name,"de"));networkError=failed===keys.length;
 }finally{
  const signature=JSON.stringify([keys.map(k=>[resourceStatus[k]?.updatedAt,resourceStatus[k]?.stale,resourceStatus[k]?.available]),meta.season,meta.conflicts,networkError]);
  const needsRender=!ready||manual||signature!==lastSignature;ready=true;refreshing=false;lastSignature=signature;
  if(manual)state.notice=networkError?"Abruf fehlgeschlagen. Gespeicherte Daten bleiben sichtbar.":"Datenstand geprüft. Die Datenquelle aktualisiert nach ihren Intervallen.";
  if(needsRender)render();
 }
}
render();loadOfficialData();setInterval(()=>loadOfficialData(),60_000);
