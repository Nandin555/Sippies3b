const KEY="sippies3b:table-simulation:v1";
const validScore=n=>Number.isInteger(n)&&n>=0&&n<=20;
export function readSimulation(storage){
  try{
    const value=JSON.parse(storage.getItem(KEY)||"{}");
    if(!value||typeof value!=="object"||Array.isArray(value))return {};
    return Object.fromEntries(Object.entries(value).filter(([,v])=>v&&validScore(v.home)&&validScore(v.away)));
  }catch{return {};}
}
export function writeSimulation(storage,overrides){
  try{storage.setItem(KEY,JSON.stringify(overrides));return true;}catch{return false;}
}
const full=m=>m?.status==="FINISHED"&&!m.conflict&&Number.isInteger(m.score?.fullTime?.home)&&Number.isInteger(m.score?.fullTime?.away);
const points=(gf,ga)=>gf>ga?3:gf===ga?1:0;
const id=v=>String(v?.id??"");
export function simulateStandings(baseTable,fixtures,overrides={}){
  if(!Array.isArray(baseTable)||!Array.isArray(fixtures))return [];
  const rows=baseTable.map(r=>({...r,team:{...r.team}}));
  const byId=new Map(rows.map(r=>[id(r.team),r]));
  const away=new Map(rows.map(r=>[id(r.team),{goals:0,wins:0,opponents:[]}]));
  const results=[];
  for(const m of fixtures){
    if(m.stage!=="LEAGUE"||!byId.has(id(m.homeTeam))||!byId.has(id(m.awayTeam)))continue;
    const edit=overrides[String(m.id)];
    const editable=m.status==="SCHEDULED"&&!m.conflict&&edit&&validScore(edit.home)&&validScore(edit.away);
    const score=editable?edit:full(m)?m.score.fullTime:null;
    if(!score)continue;
    results.push({m,home:score.home,away:score.away,simulated:Boolean(editable)});
    if(!editable)continue;
    const h=byId.get(id(m.homeTeam)),a=byId.get(id(m.awayTeam));
    for(const [r,gf,ga] of [[h,score.home,score.away],[a,score.away,score.home]]){
      r.playedGames=(r.playedGames||0)+1;r.goalsFor=(r.goalsFor||0)+gf;r.goalsAgainst=(r.goalsAgainst||0)+ga;
      r.goalDifference=r.goalsFor-r.goalsAgainst;
      if(gf>ga){r.won=(r.won||0)+1;r.points=(r.points||0)+3;}
      else if(gf===ga){r.draw=(r.draw||0)+1;r.points=(r.points||0)+1;}
      else r.lost=(r.lost||0)+1;
    }
  }
  const opponentIds=new Map(rows.map(r=>[id(r.team),[]]));
  for(const m of fixtures){
    if(m.stage!=="LEAGUE"||!byId.has(id(m.homeTeam))||!byId.has(id(m.awayTeam)))continue;
    opponentIds.get(id(m.homeTeam)).push(id(m.awayTeam));
    opponentIds.get(id(m.awayTeam)).push(id(m.homeTeam));
  }
  for(const {m,home,away:awayGoals} of results){
    const a=away.get(id(m.awayTeam)),h=away.get(id(m.homeTeam));
    a.goals+=awayGoals;if(awayGoals>home)a.wins++;
    h.opponents.push(id(m.awayTeam));a.opponents.push(id(m.homeTeam));
  }
  // Away-goal and away-win criteria are derived only from confirmed or simulated scores.
  const awayMetrics=new Map(rows.map(r=>[id(r.team),{goals:0,wins:0}]));
  for(const {m,home,away:ag} of results){const v=awayMetrics.get(id(m.awayTeam));v.goals+=ag;if(ag>home)v.wins++;}
  const opponentMetrics=r=>{
    const ids=opponentIds.get(id(r.team))||[];
    return ids.reduce((sum,oid)=>{const o=byId.get(oid);if(o){sum.points+=o.points||0;sum.gd+=o.goalDifference||0;sum.gf+=o.goalsFor||0;}return sum;},{points:0,gd:0,gf:0});
  };
  const metric=r=>{const a=awayMetrics.get(id(r.team))||{goals:0,wins:0},o=opponentMetrics(r);return [r.points||0,r.goalDifference||0,r.goalsFor||0,a.goals,r.won||0,a.wins,o.points,o.gd,o.gf];};
  const compare=(a,b)=>{const x=metric(a),y=metric(b);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return y[i]-x[i];return 0;};
  rows.sort((a,b)=>compare(a,b)||String(a.team.name).localeCompare(String(b.team.name),"de"));
  return rows.map((r,i)=>({...r,position:i&&compare(r,rows[i-1])===0?null:i+1,simulated:results.some(x=>x.simulated&&(id(x.m.homeTeam)===id(r.team)||id(x.m.awayTeam)===id(r.team))),tiebreakerIncomplete:true}));
}
