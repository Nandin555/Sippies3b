import {createProviders,NAMES} from "./providers.js";
const MIN=60_000,HOUR=60*MIN,DAY=24*HOUR;
const BASE={teams:DAY,fixtures:2*HOUR,standings:6*HOUR,scorers:12*HOUR};
export const resources=Object.keys(BASE);
const endScore=m=>m?.score?.fullTime;
const finished=m=>m?.status==="FINISHED"&&Number.isInteger(endScore(m)?.home)&&Number.isInteger(endScore(m)?.away);
const resultEqual=(a,b)=>endScore(a)?.home===endScore(b)?.home&&endScore(a)?.away===endScore(b)?.away;
const pairing=(a,b)=>a.homeTeam?.id===b.homeTeam?.id&&a.awayTeam?.id===b.awayTeam?.id;
const near=(a,b)=>pairing(a,b)&&Math.abs(Date.parse(a.utcDate)-Date.parse(b.utcDate))<=12*HOUR;
export function reconcileFixtures(primary,secondary=[],previous=[]){
  const rows=[], conflicts=[];
  for(const raw of primary){
    if(!raw.homeTeam?.id||!raw.awayTeam?.id||!raw.utcDate||!Number.isFinite(Date.parse(raw.utcDate)))continue;
    if(rows.some(x=>x.id===raw.id||near(x,raw)))continue;
    let match={...raw};
    const old=previous.find(p=>p.id===raw.id||near(p,raw));
    const check=secondary.find(p=>near(p,raw));
    if(check && (finished(check)&&finished(raw)&&!resultEqual(check,raw) || Math.abs(Date.parse(check.utcDate)-Date.parse(raw.utcDate))>MIN)){
      conflicts.push({id:raw.id,kind:finished(check)&&finished(raw)&&!resultEqual(check,raw)?"score":"kickoff"});
      match.conflict=true;
      if(finished(old)&&!resultEqual(old,raw)) match={...old,conflict:true};
    }
    // A confirmed result must not regress to unknown/scheduled or be changed
    // unless corroborated by a second provider.
    if(finished(old)&&(!finished(raw)||(!resultEqual(old,raw)&&!(finished(check)&&resultEqual(check,raw))))){
      if(!match.conflict)conflicts.push({id:raw.id,kind:"previous-final"});
      match={...old,conflict:true};
    }
    rows.push(match);
  }
  // Retain completed fixtures not present in a partial fallback feed.
  for(const old of previous) if(finished(old)&&!rows.some(x=>x.id===old.id||near(x,old))) rows.push(old);
  return {data:rows.sort((a,b)=>Date.parse(a.utcDate)-Date.parse(b.utcDate)),conflicts};
}
export function deriveStandings(fixtures,year){
  if(year<2024)return [];
  const list=fixtures.filter(m=>m.stage==="LEAGUE");
  const teams=new Map();
  if(list.length!==144)return [];
  for(const m of list) for(const t of [m.homeTeam,m.awayTeam]) {
    if(!teams.has(t.id))teams.set(t.id,{team:t,scheduled:0,playedGames:0,won:0,draw:0,lost:0,points:0,goalsFor:0,goalsAgainst:0,goalDifference:0,awayGoals:0,awayWins:0,opponents:[]});
    teams.get(t.id).scheduled++;
  }
  if(teams.size!==36||[...teams.values()].some(t=>t.scheduled!==8))return [];
  for(const m of list){
    if(!finished(m)||m.conflict)continue;
    const h=teams.get(m.homeTeam.id),a=teams.get(m.awayTeam.id),{home,away}=endScore(m);
    for(const [x,y,g,c] of [[h,a,home,away],[a,h,away,home]]){
      x.playedGames++;x.goalsFor+=g;x.goalsAgainst+=c;x.goalDifference=x.goalsFor-x.goalsAgainst;x.opponents.push(y.team.id);
      if(g>c){x.won++;x.points+=3;}else if(g===c){x.draw++;x.points++;}else{x.lost++;}
    }
    a.awayGoals+=away;if(away>home)a.awayWins++;
  }
  const metrics=t=>[t.points,t.goalDifference,t.goalsFor,t.awayGoals,t.won,t.awayWins,
    ...["points","goalDifference","goalsFor"].map(k=>t.opponents.reduce((sum,id)=>sum+teams.get(id)[k],0))];
  const cmp=(a,b)=>{const aa=metrics(a),bb=metrics(b);for(let i=0;i<aa.length;i++)if(aa[i]!==bb[i])return bb[i]-aa[i];return 0;};
  const sorted=[...teams.values()].sort((a,b)=>cmp(a,b)||a.team.name.localeCompare(b.team.name));
  return [{derived:true,table:sorted.map((t,i)=>({...t,position:i&&cmp(t,sorted[i-1])===0?null:i+1}))}];
}
export function createDataService({year,env=process.env,fetcher=fetch,storage,clock=Date.now,providerFactory=createProviders,budgetLimit=100}){
  const cache=new Map(), pending=new Map(), cooldown=new Map(), providerPending=new Map(), rawCache=new Map();
  const providerStatus=Object.fromEntries(NAMES.map(n=>[n,{configured:n==="OpenLigaDB"||Boolean(n==="API-Football"?env.API_FOOTBALL_KEY:env.FOOTBALL_DATA_TOKEN),lastSuccess:null,error:null,resources:{}}]));
  let budget={day:"",used:0},fdCalls=[],syncPending,conflicts=[],syncAt=null;
  const now=()=>new Date(clock()).toISOString();
  async function init(){
    const snap=await storage.read();if(!snap||snap.season!==year)return;
    for(const [k,v] of Object.entries(snap.resources||{}))if(resources.includes(k)&&Array.isArray(v?.data)&&Number.isFinite(v.time))cache.set(k,v);
    if(snap.budget?.day===now().slice(0,10))budget=snap.budget;
    if(Array.isArray(snap.conflicts))conflicts=snap.conflicts;
    for(const [k,v] of Object.entries(snap.cooldown||{})) if(Number.isFinite(v)&&v>clock())cooldown.set(k,v);
    syncAt=snap.syncAt||null;
  }
  const save=()=>storage.write({season:year,savedAt:now(),resources:Object.fromEntries(cache),budget,cooldown:Object.fromEntries(cooldown),conflicts,syncAt});
  const rateError=()=>Object.assign(new Error("Anfragelimit erreicht"),{code:"RATE_LIMIT"});
  async function request(name,url,headers={}){
    if(!providerStatus[name].configured)throw Object.assign(new Error("API-Schlüssel fehlt"),{code:"UNCONFIGURED"});
    const dedup=name+" "+url;
    if(providerPending.has(dedup))return providerPending.get(dedup);
    if((cooldown.get(name)||0)>clock())throw rateError();
    const p=(async()=>{
      if(name==="API-Football"){
        const day=now().slice(0,10);if(budget.day!==day)budget={day,used:0};
        if(budget.used>=budgetLimit){cooldown.set(name,Date.parse(day+"T00:00:00Z")+DAY);throw rateError();}
        budget.used++;await save();
      }
      if(name==="football-data.org"){
        fdCalls=fdCalls.filter(t=>clock()-t<MIN);if(fdCalls.length>=10)throw rateError();
        fdCalls.push(clock());
      }
      const r=await fetcher(url,{headers,signal:AbortSignal.timeout(12_000)});
      if(r.status===429){
        const wait=Number(r.headers?.get("retry-after"));
        cooldown.set(name,clock()+Math.max(5*MIN,Number.isFinite(wait)?wait*1000:0));await save();throw rateError();
      }
      if(r.status===401||r.status===403)throw Object.assign(new Error("Zugang oder Tarif nicht verfügbar"),{code:"UNSUPPORTED"});
      if(!r.ok)throw new Error("HTTP "+r.status);
      return r.json();
    })().finally(()=>providerPending.delete(dedup));
    providerPending.set(dedup,p);return p;
  }
  const providers=providerFactory({request,year,env,clock});
  function ttl(key){
    const fixtures=cache.get("fixtures")?.data||[];
    const active=fixtures.some(m=>m.status==="LIVE"||(Math.abs(Date.parse(m.utcDate)-clock())<3*HOUR&&["SCHEDULED","UNKNOWN"].includes(m.status)));
    return active&&key==="fixtures"?5*MIN:active&&key==="standings"?30*MIN:BASE[key];
  }
  function response(entry,cached,stale=false,msg=null){
    return entry?{available:true,data:entry.data,provider:entry.provider,updatedAt:entry.updatedAt,cached,stale,derived:entry.derived||false,conflicts:entry.conflicts||0,message:msg}
      :{available:false,data:null,provider:null,updatedAt:null,cached:false,stale:false,message:msg||"Daten nicht verfügbar"};
  }
  function usable(key,data){
    return Array.isArray(data)&&data.length>0&&(key!=="standings"||data.some(x=>x.table?.length));
  }
  async function getSource(name,key){
    const p=providerStatus[name],k=name+"/"+key,fn=providers[name]?.[key];
    if(!p.configured||!fn)return null;
    const blocked=cooldown.get(k)||0;if(blocked>clock()||((cooldown.get(name)||0)>clock()))return null;
    const remembered=rawCache.get(k);if(remembered&&clock()-remembered.time<Math.min(ttl(key),HOUR))return remembered.data;
    try{
      const data=await fn();
      if(!usable(key,data)){p.resources[key]="Nicht verfügbar";cooldown.set(k,clock()+HOUR);return null;}
      p.resources[key]="Verfügbar";p.lastSuccess=now();p.error=null;rawCache.set(k,{data,time:clock()});return data;
    }catch(error){
      p.resources[key]=error.code==="UNSUPPORTED"?"Saison/Tarif nicht verfügbar":error.code==="RATE_LIMIT"?"Limit erreicht":"Vorübergehend nicht verfügbar";
      if(error.code!=="UNSUPPORTED")p.error=p.resources[key];
      cooldown.set(k,clock()+(error.code==="UNSUPPORTED"?DAY:error.code==="RATE_LIMIT"?HOUR:15*MIN));
      if(name==="API-Football"&&error.code==="RATE_LIMIT")cooldown.set(name,Math.max(cooldown.get(name)||0,clock()+HOUR));
      return null;
    }
  }
  async function refresh(key){
    const previous=cache.get(key), candidates=[];
    for(const name of NAMES){
      const data=await getSource(name,key);
      if(data)candidates.push({provider:name,data});
      // Fixtures additionally verify against a second source; other categories use fallback.
      if(candidates.length && key!=="fixtures")break;
      if(candidates.length===2)break;
    }
    if(key==="standings"&&year>=2024&&candidates.length&&!candidates[0].data.some(g=>g.table?.length===36)){
      const fallback=deriveStandings(cache.get("fixtures")?.data||[],year);
      if(fallback.length)candidates.length=0;
    }
    if(!candidates.length&&key==="standings"){
      const fixtures=cache.get("fixtures");
      const data=deriveStandings(fixtures?.data||[],year);
      if(data.length)candidates.push({provider:fixtures.provider,data,derived:true,sourceTime:fixtures.time});
    }
    if(!candidates.length){await save();return response(previous,true,Boolean(previous),previous?"Letzter gespeicherter Stand":"Daten nicht verfügbar");}
    // Prefer a substantially more complete fixture list over a truncated feed.
    if(key==="fixtures"&&candidates.length>1&&candidates[1].data.length>candidates[0].data.length*1.33)candidates.reverse();
    let {provider,data,derived,sourceTime}=candidates[0];
    let count=0;
    if(key==="fixtures"){
      // Never replace a richer existing fixture list with a much smaller backup list.
      if(previous&&data.length<previous.data.length*.75&&previous.provider!==provider){
        await save();return response(previous,true,true,"Ersatzquelle enthält nur einen Teil des Spielplans");
      }
      const r=reconcileFixtures(data,candidates[1]?.data,previous?.data);
      data=r.data;conflicts=r.conflicts;count=conflicts.length;
    }
    if(key==="teams"&&previous&&data.length<previous.data.length*.75)return response(previous,true,true,"Ersatzquelle ist unvollständig");
    if(!usable(key,data))return response(previous,true,Boolean(previous));
    const time=sourceTime??clock();
    const entry={provider,data,time,updatedAt:new Date(time).toISOString(),derived:Boolean(derived),conflicts:count};
    cache.set(key,entry);await save();return response(entry,false,clock()-time>=ttl(key));
  }
  async function load(key){
    if(!resources.includes(key))throw Error("Unbekannte Ressource");
    const prior=cache.get(key);
    if(prior&&clock()-prior.time<ttl(key))return response(prior,true);
    if(pending.has(key))return pending.get(key);
    const p=refresh(key).finally(()=>pending.delete(key));pending.set(key,p);return p;
  }
  function sync(){
    if(syncPending)return syncPending;
    syncPending=(async()=>{
      const result={};
      for(const k of ["fixtures","teams","standings","scorers"])result[k]=await load(k);
      syncAt=now();await save();return {ok:Object.values(result).some(x=>x.available),fresh:Object.values(result).some(x=>x.available&&!x.stale),results:result};
    })().finally(()=>{syncPending=null;});
    return syncPending;
  }
  const info=()=>({season:year,providers:providerStatus,storage:storage.info,apiFootballBudget:{day:budget.day,used:budget.used,limit:budgetLimit},syncAt,conflicts:conflicts.length,resources:Object.fromEntries([...cache].map(([k,v])=>[k,{provider:v.provider,updatedAt:v.updatedAt,stale:clock()-v.time>=ttl(k),derived:v.derived||false}]))});
  return {init,load,sync,info,request};
}
