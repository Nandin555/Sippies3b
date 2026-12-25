export const NAMES = ["API-Football", "football-data.org", "OpenLigaDB"];
export const status = s => {
  if (["FT","AET","PEN","FINISHED","AWD","WO"].includes(s)) return "FINISHED";
  if (["1H","HT","2H","ET","BT","P","LIVE","IN_PLAY","PAUSED"].includes(s)) return "LIVE";
  if (["NS","TBD","SCHEDULED","TIMED"].includes(s)) return "SCHEDULED";
  if (["PST","POSTPONED"].includes(s)) return "POSTPONED";
  if (["CANC","CANCELLED"].includes(s)) return "CANCELLED";
  if (["SUSP","INT","SUSPENDED"].includes(s)) return "SUSPENDED";
  return "UNKNOWN";
};
const aliases = new Map(Object.entries({
  "paris saint germain":"paris sg","paris saint germain fc":"paris sg","psg":"paris sg",
  "bayern munchen":"bayern munich","bayern munchen fc":"bayern munich","bayern":"bayern munich",
  "inter milano":"inter","internazionale":"inter","inter milan":"inter","fc internazionale milano":"inter",
  "atletico de madrid":"atletico madrid","club atletico de madrid":"atletico madrid",
  "borussia dortmund":"dortmund","bvb":"dortmund","sporting clube de portugal":"sporting cp","sporting lisbon":"sporting cp",
  "sl benfica":"benfica","sport lisboa e benfica":"benfica","bayer 04 leverkusen":"bayer leverkusen",
  "psv eindhoven":"psv","manchester utd":"manchester united","man city":"manchester city",
  "real madrid cf":"real madrid","fc barcelona":"barcelona","barcelona fc":"barcelona"
}));
export function teamKey(name) {
  const base = String(name || "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
    .replace(/ß/g,"ss").replace(/[^a-z0-9]+/g," ").trim();
  const short = base.replace(/^(fc|cf|ac|afc|sc|fk|sk) /,"").replace(/ (fc|cf|afc|football club)$/,"");
  return aliases.get(base) || aliases.get(short) || short;
}
function safeCrest(url) {
  if (typeof url!=="string") return null;
  if (/^http:\/\//i.test(url)) url=url.replace(/^http:/i,"https:");
  return /^https:\/\//i.test(url)||/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(url)?url:null;
}
const team = (t = {}, extras = {}) => t?.name && t.id != null ? ({
  id: teamKey(t.name), externalId:t.id, name:t.name, crest:safeCrest(t.crest || t.logo), ...extras
}) : null;
const score = (home,away) => ({fullTime:{home:Number.isInteger(home)&&home>=0?home:null,away:Number.isInteger(away)&&away>=0?away:null}});
const date = value => value && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;
const phase = value => {
  const s=String(value||"").toUpperCase().replace(/[_-]/g," ");
  if (/LEAGUE (PHASE|STAGE)|REGULAR SEASON|LIGAPHASE|^LEAGUE$/.test(s)) return "LEAGUE";
  if (/GROUP STAGE|GRUPPENPHASE/.test(s)) return "GROUP";
  if (/ROUND OF 16|LAST 16|ACHTELFINALE/.test(s)) return "ROUND_OF_16";
  if (/QUARTER|VIERTELFINALE/.test(s)) return "QUARTER_FINAL";
  if (/SEMI|HALBFINALE/.test(s)) return "SEMI_FINAL";
  if (/^FINAL$|^FINALE$/.test(s)) return "FINAL";
  if (/KNOCKOUT.*PLAY|KNOCK OUT.*PLAY|KNOCKOUT ROUND|LAST 32/.test(s)) return "PLAYOFF";
  if (/QUALIF|PRELIM|PLAY OFF|PLAYOFF/.test(s)) return "QUALIFYING";
  return null;
};
const af = j => {
  const errors=Object.values(j?.errors||{}).join(" ");
  if(errors) {
    const error=new Error(/limit|quota|request.*day|rate/i.test(errors)?"API-Limit erreicht":/season|plan|subscription|coverage/i.test(errors)?"Saison oder Tarif nicht verfügbar":"Anbieter lehnt Anfrage ab");
    error.code=/limit|quota|request.*day|rate/i.test(errors)?"RATE_LIMIT":/season|plan|subscription|coverage/i.test(errors)?"UNSUPPORTED":"PROVIDER";
    throw error;
  }
  if(!Array.isArray(j?.response)) throw new Error("Ungültige Anbieterantwort");
  return j.response;
};
const fdSeason = (j,year) => {
  const actual = j?.season?.startDate || j?.filters?.season;
  if (actual && Number(String(actual).slice(0,4)) !== year) throw new Error("Falsche Saison");
  if(j?.competition?.code && j.competition.code!=="CL") throw new Error("Falscher Wettbewerb");
  return j;
};
const valid = t => t && t.id;
function afFixture(x,year) {
  if (x?.league?.id !== 2 || Number(x.league.season)!==year) return null;
  const homeTeam=team(x.teams?.home),awayTeam=team(x.teams?.away),utcDate=date(x.fixture?.date);
  if (!valid(homeTeam)||!valid(awayTeam)||!utcDate||x.fixture?.id==null) return null;
  return {id:"af-"+x.fixture.id,homeTeam,awayTeam,utcDate,status:status(x.fixture.status?.short),elapsed:x.fixture.status?.elapsed??null,stage:phase(x.league.round),round:x.league.round||null,venue:x.fixture.venue?.name||null,score:score(x.goals?.home,x.goals?.away)};
}
function fdFixture(x) {
  const homeTeam=team(x.homeTeam),awayTeam=team(x.awayTeam),utcDate=date(x.utcDate);
  if (!valid(homeTeam)||!valid(awayTeam)||!utcDate||x.id==null) return null;
  return {id:"fd-"+x.id,homeTeam,awayTeam,utcDate,status:status(x.status),stage:phase(x.stage),round:x.matchday??x.stage??null,venue:x.venue||null,score:score(x.score?.fullTime?.home,x.score?.fullTime?.away)};
}
export function openLigaFixtures(rows,league,year) {
  if(!Array.isArray(rows)) throw new Error("Ungültige OpenLigaDB-Antwort");
  return rows.filter(x=>Number(x.leagueSeason)===year && (league.leagueId==null||x.leagueId===league.leagueId)).map(x=>{
    const convert=t=>team({id:t?.teamId,name:t?.teamName,crest:t?.teamIconUrl});
    const homeTeam=convert(x.team1),awayTeam=convert(x.team2);
    const time=x.matchDateTimeUTC,utcDate=date(time && !/(Z|[+-]\d\d:\d\d)$/i.test(time)?time+"Z":time);
    if(!valid(homeTeam)||!valid(awayTeam)||!utcDate||x.matchID==null) return null;
    // Only an explicitly designated final score is a verified final result.
    const end=x.matchIsFinished && (x.matchResults||[]).filter(r=>["After90Minutes","AfterExtraTime","AfterPenalties"].includes(r.resultTypeKind)||(!r.resultTypeKind&&(Number(r.resultTypeID)===2||/endergebnis|final result/i.test(r.resultName||"")))).sort((a,b)=>["After90Minutes","AfterExtraTime","AfterPenalties"].indexOf(b.resultTypeKind)-["After90Minutes","AfterExtraTime","AfterPenalties"].indexOf(a.resultTypeKind))[0];
    const full=score(end?.pointsTeam1,end?.pointsTeam2);
    const finished=x.matchIsFinished && full.fullTime.home!==null && full.fullTime.away!==null;
    return {id:"ol-"+x.matchID,homeTeam,awayTeam,utcDate,status:finished?"FINISHED":x.matchIsFinished?"UNKNOWN":Date.parse(utcDate)>Date.now()?"SCHEDULED":"UNKNOWN",stage:phase(x.group?.groupName)||(year>=2024&&/^\s*[1-8]\.\s*Spieltag$/i.test(x.group?.groupName||"")?"LEAGUE":null),round:x.group?.groupName||null,venue:x.location?.locationStadium||null,score:full,sourceUpdatedAt:date(x.lastUpdateDateTime)};
  }).filter(Boolean);
}
export function createProviders({request,year,env,clock=Date.now}) {
  const a=(p)=>request("API-Football","https://v3.football.api-sports.io"+p,{ "x-apisports-key":env.API_FOOTBALL_KEY});
  const f=(p)=>request("football-data.org","https://api.football-data.org/v4/competitions/CL/"+p+"?season="+year,{"X-Auth-Token":env.FOOTBALL_DATA_TOKEN}).then(j=>fdSeason(j,year));
  const o=(p)=>request("OpenLigaDB","https://api.openligadb.de/"+p);
  const query="league=2&season="+year;
  let ol, olFetched=0, olPending;
  async function olFixtures(){
    if(ol && clock()-olFetched<15*60_000) return ol;
    if(olPending) return olPending;
    olPending=(async()=>{
      const leagues=await o("getavailableleagues/"+year);
      const candidates=(Array.isArray(leagues)?leagues:[]).filter(x=>Number(x.leagueSeason)===year && (!x.sport||x.sport.sportId===1) &&
        /^(uefa\s+)?champions[- ]league(?:\s+\d{4}(?:\/\d{2,4})?)?$/i.test(String(x.leagueName||"").trim()));
      const league=candidates.find(x=>/^uefa/i.test(x.leagueName))||candidates.find(x=>x.leagueShortcut==="ucl")||candidates[0];
      if(!league){const e=new Error("Keine passende Champions-League-Saison");e.code="UNSUPPORTED";throw e;}
      const rows=await o("getmatchdata/"+encodeURIComponent(league.leagueShortcut)+"/"+year);
      ol=openLigaFixtures(rows,league,year);olFetched=clock();return ol;
    })().finally(()=>{olPending=null;});
    return olPending;
  }
  return {
    "API-Football":{
      teams:async()=>af(await a("/teams?"+query)).map(x=>team(x.team,{shortName:x.team?.name,country:x.team?.country||null,venue:x.venue?.name||null,founded:x.team?.founded??null})).filter(valid),
      fixtures:async()=>af(await a("/fixtures?"+query)).map(x=>afFixture(x,year)).filter(Boolean),
      standings:async()=>{const l=af(await a("/standings?"+query))[0]?.league;if(l?.id!==2||Number(l.season)!==year)return [];return (l.standings||[]).map(group=>({table:group.map(x=>({position:x.rank,team:team(x.team),points:x.points,playedGames:x.all?.played,won:x.all?.win,draw:x.all?.draw,lost:x.all?.lose,goalsFor:x.all?.goals?.for,goalsAgainst:x.all?.goals?.against,goalDifference:x.goalsDiff})).filter(x=>valid(x.team))}));},
      scorers:async()=>af(await a("/players/topscorers?"+query)).map(x=>{const s=x.statistics?.find(s=>s.league?.id===2&&Number(s.league?.season)===year);return s&&x.player?.name?{player:{id:x.player.id,name:x.player.name},team:team(s.team),goals:s.goals?.total??null,assists:s.goals?.assists??null,appearances:s.games?.appearences??null}:null;}).filter(x=>x&&valid(x.team))
    },
    "football-data.org":{
      teams:async()=>(await f("teams")).teams?.map(x=>team(x,{shortName:x.shortName||x.name,country:x.area?.name||null,venue:x.venue||null,founded:x.founded??null,squad:Array.isArray(x.squad)?x.squad.filter(p=>p.name).map(p=>({id:p.id,name:p.name,position:p.position||null})):null})).filter(valid)||[],
      fixtures:async()=>(await f("matches")).matches?.map(fdFixture).filter(Boolean)||[],
      standings:async()=>(await f("standings")).standings?.filter(g=>!g.type||g.type==="TOTAL").map(g=>({type:g.type,stage:g.stage,table:(g.table||[]).map(x=>({...x,team:team(x.team)})).filter(x=>valid(x.team))}))||[],
      scorers:async()=>(await f("scorers")).scorers?.map(x=>({player:{id:x.player?.id,name:x.player?.name},team:team(x.team),goals:x.goals??null,assists:x.assists??null,appearances:x.playedMatches??null})).filter(x=>x.player.name&&valid(x.team))||[]
    },
    "OpenLigaDB":{
      fixtures:olFixtures,
      teams:async()=>[...new Map((await olFixtures()).flatMap(m=>[m.homeTeam,m.awayTeam]).map(t=>[t.id,t])).values()].map(t=>({...t,shortName:t.name}))
    }
  };
}
