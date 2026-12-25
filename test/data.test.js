import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {createDataService,reconcileFixtures,deriveStandings} from "../data-service.js";
import {createProviders,teamKey,openLigaFixtures} from "../providers.js";
import {createStorage} from "../storage.js";
const team=id=>({id,name:id});
const match=(id="m",home=1,away=0,status="FINISHED")=>({id,homeTeam:team("a"),awayTeam:team("b"),utcDate:"2026-12-01T20:00:00Z",status,stage:"LEAGUE",score:{fullTime:{home,away}}});
const env={API_FOOTBALL_KEY:"test",FOOTBALL_DATA_TOKEN:"test"};
const fail=async()=>{throw Error("test failure");};
function fakeStorage(saved=null){return {read:async()=>saved,write:async s=>{saved=structuredClone(s);},info:{type:"test"},snapshot:()=>saved};}
function service(providers,opts={}){return createDataService({year:2026,env,storage:fakeStorage(),providerFactory:()=>providers,...opts});}
test("fallback independently for all three provider failures",async()=>{
 for(const order of [["API-Football","football-data.org"],["API-Football","OpenLigaDB"],["football-data.org","OpenLigaDB"]]){
  const providers={"API-Football":{fixtures:fail},"football-data.org":{fixtures:fail},OpenLigaDB:{fixtures:fail}};
  providers[order[1]].fixtures=async()=>[match()];
  const s=service(providers);await s.init();const r=await s.load("fixtures");assert.equal(r.provider,order[1]);
 }
});
test("missing keys and empty data fall back to public source",async()=>{
 const s=service({"API-Football":{fixtures:()=>assert.fail("key missing")},"football-data.org":{fixtures:()=>assert.fail("key missing")},OpenLigaDB:{fixtures:async()=>[match()]}},{env:{}});
 assert.equal((await s.load("fixtures")).provider,"OpenLigaDB");
 const empty=service({"API-Football":{fixtures:async()=>[]},"football-data.org":{fixtures:async()=>[match()]},OpenLigaDB:{}});
 assert.equal((await empty.load("fixtures")).provider,"football-data.org");
});
test("all sources down returns saved data after restart, no fabricated values",async()=>{
 let t=Date.parse("2026-12-25T00:00:00Z");const storage=fakeStorage();
 const s=service({"API-Football":{}, "football-data.org":{}, OpenLigaDB:{fixtures:async()=>[match()]}},{clock:()=>t,storage});
 await s.load("fixtures");t+=3*3600000;
 const next=service({"API-Football":{fixtures:fail},"football-data.org":{fixtures:fail},OpenLigaDB:{fixtures:fail}},{clock:()=>t,storage});
 await next.init();const out=await next.load("fixtures");assert.equal(out.stale,true);assert.deepEqual(out.data,[match()]);
 const absent=service({"API-Football":{}, "football-data.org":{}, OpenLigaDB:{}});assert.equal((await absent.load("fixtures")).data,null);
});
test("parallel requests deduplicate, retries back off",async()=>{
 let calls=0;const s=service({"API-Football":{teams:async()=>{calls++;return [team("a")];}},"football-data.org":{},OpenLigaDB:{}});
 await Promise.all(Array.from({length:10},()=>s.load("teams")));assert.equal(calls,1);
 let retries=0;const t=service({"API-Football":{teams:async()=>{retries++;throw Error("down")}},"football-data.org":{},OpenLigaDB:{}});
 await t.load("teams");await t.load("teams");assert.equal(retries,1);
});
test("daily API budget and 429 block excess calls",async()=>{
 let calls=0;const storage=fakeStorage();const s=service({}, {storage,budgetLimit:1,fetcher:async()=>{calls++;return new Response("{}");}});
 await s.request("API-Football","https://example.invalid/a");
 await assert.rejects(s.request("API-Football","https://example.invalid/b"),/limit/i);assert.equal(calls,1);
 const rate=service({}, {fetcher:async()=>new Response("",{status:429,headers:{"retry-after":"100"}})});
 await assert.rejects(rate.request("football-data.org","https://example.invalid/a"),/limit/i);
 await assert.rejects(rate.request("football-data.org","https://example.invalid/b"),/limit/i);
});
test("duplicate matches, disputed results and prior final regression",()=>{
 const old=match("old",2,1),change=match("new",3,1);
 const r=reconcileFixtures([change,{...change,id:"duplicate"}],[old],[old]);
 assert.equal(r.data.length,1);assert.equal(r.data[0].score.fullTime.home,2);assert.ok(r.conflicts.length);
 const changed=reconcileFixtures([change],[change],[old]);assert.equal(changed.data[0].score.fullTime.home,3);
 const stale=reconcileFixtures([match("new",null,null,"SCHEDULED")],[],[old]);assert.equal(stale.data[0].status,"FINISHED");
});
test("OpenLiga does not choose previous season or treat halftime as final",async()=>{
 const p=createProviders({year:2026,env:{},request:async()=>[{leagueName:"UEFA Champions League",leagueSeason:2025,leagueShortcut:"ucl"}]});
 await assert.rejects(p.OpenLigaDB.fixtures(),/passende/);
 const rows=openLigaFixtures([{leagueSeason:2026,leagueId:9,matchID:1,matchDateTimeUTC:"2026-12-01T20:00:00Z",team1:{teamId:1,teamName:"FC Bayern München"},team2:{teamId:2,teamName:"Club B"},matchIsFinished:true,matchResults:[{resultTypeID:1,pointsTeam1:2,pointsTeam2:0}]}],{leagueId:9},2026);
 assert.equal(rows[0].status,"UNKNOWN");assert.equal(rows[0].score.fullTime.home,null);assert.equal(teamKey("FC Bayern München"),teamKey("Bayern Munich"));
});
test("standings only derived from complete 36-team 144-match phase",()=>{
 const rows=[];
 for(let i=0;i<36;i++)for(let j=1;j<=4;j++)rows.push({...match(i+"-"+j),homeTeam:team("club"+i),awayTeam:team("club"+((i+j)%36))});
 const result=deriveStandings(rows,2026);assert.equal(result[0].table.length,36);
 assert.equal(result[0].table[0].playedGames,8);assert.equal(result[0].table[0].points,12);
 assert.deepEqual(deriveStandings(rows.slice(1),2026),[]);
});
test("local persistent snapshot restores only matching year; external fallback",async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"sippies-test-"));try{
  const file=path.join(dir,"cache.json"),snap={season:2026,savedAt:new Date().toISOString(),resources:{fixtures:{data:[match()]}}};
  const a=createStorage({file,season:2026,env:{}});await a.write(snap);
  const b=createStorage({file,season:2026,env:{SUPABASE_URL:"https://example.invalid",SUPABASE_SERVICE_ROLE_KEY:"test"},fetcher:fail});
  assert.deepEqual(await b.read(),snap);assert.equal(b.info.persistent,false);
  const c=createStorage({file,season:2025,env:{}});assert.equal(await c.read(),null);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test("external storage writes and reloads via mocked private REST endpoint",async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"sippies-remote-"));try{
  let remote;const fetcher=async(_url,opts)=>{assert.equal(opts.headers.Authorization,"Bearer fake");if(opts.method==="POST"){remote=JSON.parse(opts.body).snapshot;return new Response(null,{status:201});}return Response.json(remote?[{snapshot:remote}]:[]);};
  const cfg={season:2026,env:{SUPABASE_URL:"https://example.invalid",SUPABASE_SERVICE_ROLE_KEY:"fake"},fetcher};
  const s=createStorage({file:path.join(dir,"one.json"),...cfg});const snap={season:2026,savedAt:new Date().toISOString()};await s.write(snap);assert.equal(s.info.persistent,true);
  const t=createStorage({file:path.join(dir,"two.json"),...cfg});assert.deepEqual(await t.read(),snap);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
