import "./style.css";

let clubs=[
{id:"real",logo:86,name:"Real Madrid",country:"Spanien",stadium:"Santiago Bernabéu",founded:1902,titles:15,color:"#d6b75b",players:["Thibaut Courtois","Antonio Rüdiger","Jude Bellingham","Federico Valverde","Vinícius Júnior","Kylian Mbappé","Rodrygo"]},
{id:"milan",logo:98,name:"AC Milan",country:"Italien",stadium:"San Siro",founded:1899,titles:7,color:"#d92738",players:["Mike Maignan","Theo Hernández","Rafael Leão","Christian Pulisic"]},
{id:"bayern",logo:5,name:"Bayern München",country:"Deutschland",stadium:"Allianz Arena",founded:1900,titles:6,color:"#dc052d",players:["Manuel Neuer","Joshua Kimmich","Jamal Musiala","Harry Kane","Michael Olise"]},
{id:"liverpool",logo:64,name:"Liverpool",country:"England",stadium:"Anfield",founded:1892,titles:6,color:"#c8102e",players:["Alisson Becker","Virgil van Dijk","Alexis Mac Allister","Mohamed Salah"]},
{id:"barca",logo:81,name:"FC Barcelona",country:"Spanien",stadium:"Spotify Camp Nou",founded:1899,titles:5,color:"#a50044",players:["Marc-André ter Stegen","Pedri","Gavi","Lamine Yamal","Raphinha"]},
{id:"ajax",logo:678,name:"Ajax",country:"Niederlande",stadium:"Johan Cruyff Arena",founded:1900,titles:4,color:"#d2122e",players:["Remko Pasveer","Jordan Henderson","Brian Brobbey"]},
{id:"inter",logo:108,name:"Inter",country:"Italien",stadium:"San Siro",founded:1908,titles:3,color:"#0877bd",players:["Yann Sommer","Lautaro Martínez","Nicolò Barella","Marcus Thuram"]},
{id:"manutd",logo:66,name:"Manchester United",country:"England",stadium:"Old Trafford",founded:1878,titles:3,color:"#da291c",players:["André Onana","Bruno Fernandes","Kobbie Mainoo"]},
{id:"juve",logo:109,name:"Juventus",country:"Italien",stadium:"Allianz Stadium",founded:1897,titles:2,color:"#eeeeee",players:["Michele Di Gregorio","Dušan Vlahović","Kenan Yıldız"]},
{id:"psg",logo:524,name:"Paris Saint-Germain",country:"Frankreich",stadium:"Parc des Princes",founded:1970,titles:1,color:"#17609a",players:["Gianluigi Donnarumma","Marquinhos","Vitinha","Ousmane Dembélé"]}
];
let matches=[
{id:1,home:"real",away:"bayern",hg:2,ag:1,status:"Beendet",time:"FT",date:"09.12.2026",scorers:"Mbappé 24′ · Vinícius 68′ · Kane 77′"},
{id:2,home:"barca",away:"psg",hg:1,ag:1,status:"Beendet",time:"FT",date:"09.12.2026",scorers:"Yamal 31′ · Dembélé 62′"},
{id:3,home:"liverpool",away:"milan",hg:0,ag:0,status:"Beispiel",time:"–",date:"25.12.2026",scorers:""},
{id:4,home:"ajax",away:"inter",hg:null,ag:null,status:"Geplant",time:"20:00",date:"26.12.2026",scorers:""},
{id:5,home:"manutd",away:"juve",hg:null,ag:null,status:"Geplant",time:"21:00",date:"27.12.2026",scorers:""}
];
let table=[
["Real Madrid",16,6,5,1,0,"17:6",11],["Liverpool",15,6,5,0,1,"14:5",9],["Bayern München",13,6,4,1,1,"15:8",7],["FC Barcelona",12,6,4,0,2,"16:9",7],["Inter",11,6,3,2,1,"9:5",4],["AC Milan",10,6,3,1,2,"10:7",3],["Paris Saint-Germain",9,6,2,3,1,"11:8",3],["Ajax",8,6,2,2,2,"8:8",0],["Juventus",7,6,2,1,3,"7:9",-2],["Manchester United",6,6,2,0,4,"6:11",-5]
];
const state={page:"home",club:"real",filter:"Alle",search:""};
const app=document.querySelector("#app");
const getClub=id=>clubs.find(c=>c.id===id)||clubs[0];
const initials=n=>n.split(/\s+/).map(x=>x[0]).slice(0,2).join("").toUpperCase();
const crest=c=>'<span class="crest" style="--club:'+c.color+'" aria-label="Wappen '+c.name+'"><img src="https://crests.football-data.org/'+c.logo+'.png" alt="Wappen '+c.name+'" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentElement.classList.add(\'crest-fallback\');this.remove();this.parentElement.textContent=\''+initials(c.name)+'\'"></span>';
const nav=[["home","⌂","Übersicht"],["matches","▣","Spiele"],["table","▤","Tabelle"],["clubs","♧","Clubs"],["players","♙","Spieler"],["stats","◷","Statistiken"],["history","✦","Rekorde"]];
function heading(title,sub,kicker){return '<div class="page-heading"><div><small>'+kicker+'</small><h1>'+title+'</h1><p>'+sub+'</p></div><div class="season">✦ UEFA CHAMPIONS LEAGUE<br><span>SAISON 2026/27 · PROTOTYP</span></div></div>';}
function matchCard(m){const h=getClub(m.home),a=getClub(m.away);return '<article class="match-card"><div class="match-top"><b class="demo-tag">BEISPIEL</b><span>'+m.date+' · '+m.status+' · '+m.time+'</span></div><div class="match-line">'+crest(h)+'<b>'+h.name+'</b><strong>'+(m.hg??"–")+'</strong></div><div class="match-line">'+crest(a)+'<b>'+a.name+'</b><strong>'+(m.ag??"–")+'</strong></div><div class="match-foot">Champions League <span>'+(m.scorers||"Matchcenter")+'</span></div></article>';}
function tableHTML(rows){return '<div class="table-wrap"><table><thead><tr><th>#</th><th>Verein</th><th>Sp</th><th>S</th><th>U</th><th>N</th><th>Tore</th><th>TD</th><th>Pkt</th></tr></thead><tbody>'+rows.map((r,i)=>'<tr><td><i class="rank '+(i<8?"green":i<24?"blue":"")+'">'+(i+1)+'</i></td><td><span class="table-club">'+crest(clubs.find(c=>c.name===r[0])||clubs[0])+r[0]+'</span></td><td>'+r[2]+'</td><td>'+r[3]+'</td><td>'+r[4]+'</td><td>'+r[5]+'</td><td>'+r[6]+'</td><td>'+r[7]+'</td><td><b>'+r[1]+'</b></td></tr>').join("")+'</tbody></table></div><p class="hint">Beispielwerte zur Demonstration – keine offiziellen Live-Daten.</p>';}
function scorers(){return [["Kylian Mbappé","Real Madrid",8],["Harry Kane","Bayern München",7],["Vinícius Júnior","Real Madrid",6],["Mohamed Salah","Liverpool",5]].map((p,i)=>{const club=clubs.find(c=>c.name===p[1])||clubs[0];return '<div class="scorer"><span>'+(i+1)+'</span><i>'+initials(p[0])+'</i><b>'+p[0]+'<small><span class="mini-club">'+crest(club)+p[1]+'</span></small></b><strong>'+p[2]+'</strong></div>';}).join("");}
function render(){
let content="";
if(state.page==="home")content=heading("Die Königsklasse.","Alles zur UEFA Champions League – an einem Ort.","DEIN MATCHCENTER")+'<section class="hero"><div><small>✦ THE HOME OF THE CHAMPIONS LEAGUE</small><h2>Eine Bühne.<br><em>Europas Beste.</em></h2><p>Verfolge Resultate, Tabellen, Clubs, Spieler und die grossen Geschichten der Königsklasse.</p><button class="primary" data-page="matches">Spiele entdecken →</button></div><div class="ball">✦</div></section><div class="section-head"><div><small>JETZT & DEMNÄCHST</small><h2>Spiele im Fokus</h2></div><button data-page="matches">Alle Spiele →</button></div><div class="match-grid">'+matches.slice(0,3).map(matchCard).join("")+'</div><div class="columns"><section><div class="section-head"><h2>Ligaphase</h2><button data-page="table">Tabelle →</button></div>'+tableHTML(table.slice(0,5))+'</section><section><div class="section-head"><h2>Top-Torschützen</h2><button data-page="stats">Alle Stats →</button></div>'+scorers()+'</section></div>';
if(state.page==="matches")content=heading("Alle Matches.","Resultate, Live-Spielstände und kommende Begegnungen.","SPIELPLAN")+'<div class="filters">'+["Alle","Beispiel","Beendet","Geplant"].map(x=>'<button class="'+(state.filter===x?"chosen":"")+'" data-filter="'+x+'">'+x+'</button>').join("")+'</div><div class="match-grid">'+matches.filter(m=>state.filter==="Alle"||m.status===state.filter).map(matchCard).join("")+'</div>';
if(state.page==="table")content=heading("Die Ligaphase.","36 Teams. Eine Tabelle. Der Weg in die K.-o.-Phase.","RANGLISTE")+tableHTML(table);
if(state.page==="clubs"){const list=clubs.filter(c=>(c.name+" "+c.country).toLowerCase().includes(state.search.toLowerCase()));content=heading("Die Clubs.","Entdecke Teams, Kader und europäische Geschichte.","ALLE VEREINE")+'<input class="search" id="search" placeholder="Club oder Land suchen …" value="'+state.search+'"><div class="club-grid">'+list.map(c=>'<button class="club-card" data-club="'+c.id+'">'+crest(c)+'<span><b>'+c.name+'</b><small>'+c.country+' · '+c.founded+'</small></span><strong>'+c.titles+'<small>CL-Titel</small></strong>↗</button>').join("")+'</div>';}
if(state.page==="players"){const list=clubs.flatMap(c=>c.players.map(p=>({name:p,club:c}))).filter(p=>(p.name+" "+p.club.name).toLowerCase().includes(state.search.toLowerCase()));content=heading("Die Stars.","Spieler der Champions-League-Clubs entdecken.","ALLE SPIELER")+'<input class="search" id="search" placeholder="Spieler oder Club suchen …" value="'+state.search+'"><div class="player-list">'+list.map(p=>'<div class="player"><i>'+initials(p.name)+'</i><b>'+p.name+'<small><span class="mini-club">'+crest(p.club)+' '+p.club.name+'</span></small></b></div>').join("")+'</div>';}
if(state.page==="stats")content=heading("Zahlen & Fakten.","Die wichtigsten Leistungsdaten aus der Königsklasse.","STATISTIKEN")+'<div class="stat-grid">'+[["TORE","247"],["ASSISTS","183"],["CLEAN SHEETS","42"],["SPIELE","96"]].map(x=>'<div class="stat"><small>'+x[0]+'</small><b>'+x[1]+'</b><span>Beispielwerte</span></div>').join("")+'</div><div class="columns"><section><h2>Top-Torschützen</h2>'+scorers()+'</section><section><h2>Meiste CL-Titel</h2>'+clubs.slice().sort((a,b)=>b.titles-a.titles).slice(0,7).map(c=>'<button class="record" data-club="'+c.id+'">'+crest(c)+' '+c.name+' <strong>'+c.titles+'</strong></button>').join("")+'</section></div>';
if(state.page==="history")content=heading("Die Rekordhalter.","Erfolgreichste Clubs im Europapokal und in der Champions League.","GESCHICHTE")+'<div class="notice">Historische Titelzahlen sind Beispielinhalte und müssen vor Veröffentlichung anhand offizieller UEFA-Angaben geprüft werden.</div>'+clubs.slice().sort((a,b)=>b.titles-a.titles).map((c,i)=>'<div class="history-row"><span>'+(i+1)+'</span><b class="history-club">'+crest(c)+c.name+'</b><i><em style="width:'+(c.titles/15*100)+'%"></em></i><strong>'+c.titles+'</strong></div>').join("");
if(state.page==="club"){const c=getClub(state.club);content='<button class="back" data-page="clubs">← Alle Clubs</button>'+heading(c.name,c.country+" · Gegründet "+c.founded,"CLUBPROFIL")+'<div class="club-hero">'+crest(c)+'<div><h2>'+c.name+'</h2><p>'+c.stadium+'</p></div><aside><small>CHAMPIONS-LEAGUE-TITEL</small><b>✦ '+c.titles+'</b></aside></div><div class="columns"><section><h2>Kader</h2><div class="player-list">'+c.players.map(p=>'<div class="player"><i>'+initials(p)+'</i><b>'+p+'<small><span class="mini-club">'+crest(c)+c.name+'</span></small></b></div>').join("")+'</div></section><section><h2>Club-Fakten</h2><div class="stat"><small>GEGRÜNDET</small><b>'+c.founded+'</b></div><div class="stat"><small>STADION</small><b>'+c.stadium+'</b></div><div class="stat"><small>CL-TITEL</small><b>'+c.titles+'</b></div><p class="hint">Demo-Kader und Beispieldaten. Für Live-Statistiken wird eine Fussball-Daten-API benötigt.</p></section></div>';}
app.innerHTML='<div class="layout"><aside class="sidebar"><div class="brand">✦ SIPPIES<span>3B</span><small>CHAMPIONS LEAGUE</small></div><small class="nav-label">MENU</small><nav>'+nav.map(n=>'<button class="nav-item '+(state.page===n[0]||(state.page==="club"&&n[0]==="clubs")?"active":"")+'" data-page="'+n[0]+'"><i>'+n[1]+'</i>'+n[2]+'</button>').join("")+'</nav><div class="side-foot">● PROTOTYP-MODUS<small>Informatik · Sippies3b</small></div></aside><main class="main"><div class="content">'+content+'<footer>Sippies3b · Unabhängiges Schulprojekt <span>Keine offizielle UEFA-App</span></footer></div></main></div>';
}
app.addEventListener("click",e=>{const p=e.target.closest("[data-page]");if(p){state.page=p.dataset.page;state.search="";render();return;}const f=e.target.closest("[data-filter]");if(f){state.filter=f.dataset.filter;render();return;}const c=e.target.closest("[data-club]");if(c){state.club=c.dataset.club;state.page="club";render();}});
app.addEventListener("input",e=>{if(e.target.id==="search"){state.search=e.target.value;const pos=e.target.selectionStart;render();const input=document.querySelector("#search");input?.focus();input?.setSelectionRange(pos,pos);}});
render();

async function loadOfficialData(){
 try {
  const keys=["teams","fixtures","standings","scorers"];
  const responses=await Promise.all(keys.map(k=>fetch("/api/ucl/"+k)));
  const payloads=await Promise.all(responses.map(r=>r.json()));
  const failed=payloads.find(p=>!p.available);
  if(failed) throw new Error(failed.message||"Datenquelle nicht verfügbar");
  const teams=payloads[0].data.teams||[];
  clubs=teams.map(t=>({id:String(t.id),logo:0,crest:t.crest,name:t.shortName||t.name,country:t.area?.name||"",stadium:t.venue||"Nicht angegeben",founded:t.founded||"—",titles:null,color:"#315bd6",players:[]}));
  const hasTeam=id=>clubs.some(c=>c.id===String(id));
  matches=(payloads[1].data.matches||[]).filter(m=>hasTeam(m.homeTeam?.id)&&hasTeam(m.awayTeam?.id)).map(m=>({id:m.id,home:String(m.homeTeam.id),away:String(m.awayTeam.id),hg:m.score?.fullTime?.home,ag:m.score?.fullTime?.away,status:m.status==="FINISHED"?"Beendet":(["IN_PLAY","PAUSED","LIVE"].includes(m.status)?"Live":"Geplant"),time:m.utcDate?new Date(m.utcDate).toLocaleTimeString("de-CH",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Zurich"}):"—",date:m.utcDate?new Date(m.utcDate).toLocaleDateString("de-CH",{timeZone:"Europe/Zurich"}):"—",scorers:""}));
  table=(payloads[2].data.standings?.[0]?.table||[]).map(r=>[r.team.shortName||r.team.name,r.points,r.playedGames,r.won,r.draw,r.lost,r.goalsFor+":"+r.goalsAgainst,r.goalDifference]);
  window.officialScorers=payloads[3].data.scorers||[];
  window.uclDataUpdatedAt=new Date().toISOString();
  render();
 } catch(error) { console.warn("Champions-League-Daten nicht verfügbar:",error.message); }
}
loadOfficialData();
setInterval(loadOfficialData,60000);
