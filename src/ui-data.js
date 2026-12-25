export const TZ="Europe/Zurich";
export const stageNames={LEAGUE:"Ligaphase",GROUP:"Gruppenphase",PLAYOFF:"K.-o.-Play-offs",ROUND_OF_16:"Achtelfinale",QUARTER_FINAL:"Viertelfinale",SEMI_FINAL:"Halbfinale",FINAL:"Finale",QUALIFYING:"Qualifikation"};
export const statusName={FINISHED:"Beendet",LIVE:"Live",SCHEDULED:"Geplant",POSTPONED:"Verschoben",CANCELLED:"Abgesagt",SUSPENDED:"Unterbrochen",UNKNOWN:"Status unbekannt"};
export const esc=value=>String(value??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const dayKey=value=>{
 const date=new Date(value); if(!Number.isFinite(date.getTime()))return "";
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:TZ,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
 return ["year","month","day"].map(k=>parts.find(p=>p.type===k)?.value).join("-");
};
export const dateTime=(value,opts)=>value!=null&&Number.isFinite(new Date(value).getTime())?new Date(value).toLocaleString("de-CH",{timeZone:TZ,...opts}):"—";
export const byDate=(a,b)=>new Date(a.utcDate)-new Date(b.utcDate);
export const validResult=m=>m.status==="FINISHED"&&!m.conflict&&Number.isInteger(m.score?.fullTime?.home)&&Number.isInteger(m.score?.fullTime?.away);
export const clubMatches=(matches,id)=>matches.filter(m=>m.homeTeam?.id===id||m.awayTeam?.id===id);
export function clubForm(matches,id,limit=5){
 return clubMatches(matches,id).filter(m=>validResult(m)&&["LEAGUE","GROUP","PLAYOFF","ROUND_OF_16","QUARTER_FINAL","SEMI_FINAL","FINAL"].includes(m.stage)).sort(byDate).slice(-limit).map(m=>{
  const {home,away}=m.score.fullTime;
  const diff=m.homeTeam.id===id?home-away:away-home;
  return {result:diff>0?"S":diff===0?"U":"N",match:m};
 });
}
export function selectMatches(matches,mode,phase,round,now=Date.now()){
 let rows=matches.filter(m=>(phase==="Alle"||m.stage===phase)&&(round==="Alle"||String(m.round)===round));
 if(mode==="Heute")rows=rows.filter(m=>dayKey(m.utcDate)===dayKey(now));
 else if(mode==="Nächste")rows=rows.filter(m=>m.status==="SCHEDULED"&&byDate(m,{utcDate:now})>=0);
 else if(mode==="Resultate")rows=rows.filter(m=>m.status==="FINISHED");
 else if(mode!=="Alle")rows=rows.filter(m=>statusName[m.status]===mode);
 return rows.sort((a,b)=>mode==="Resultate"?byDate(b,a):mode==="Alle"?((Date.parse(a.utcDate)>=now?0:1)-(Date.parse(b.utcDate)>=now?0:1))||((Date.parse(a.utcDate)>=now)?byDate(a,b):byDate(b,a)):byDate(a,b));
}
export function readFavourites(storage){
 try{const data=JSON.parse(storage.getItem("sippies3b:favourites:v1")||"[]");return new Set(Array.isArray(data)?data.filter(x=>typeof x==="string"):[]);}catch{return new Set();}
}
export function writeFavourites(storage,set){try{storage.setItem("sippies3b:favourites:v1",JSON.stringify([...set]));return true;}catch{return false;}}
