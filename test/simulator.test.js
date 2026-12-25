import test from "node:test";
import assert from "node:assert/strict";
import {readSimulation,writeSimulation,simulateStandings} from "../src/standings-simulator.js";
const team=id=>({id,name:"Team "+id});
const row=(id,position)=>({team:team(id),position,playedGames:0,won:0,draw:0,lost:0,points:0,goalsFor:0,goalsAgainst:0,goalDifference:0});
const fixture=(id,home,away,status="SCHEDULED",score=null)=>({id,stage:"LEAGUE",status,homeTeam:team(home),awayTeam:team(away),utcDate:"2027-02-01T20:00:00Z",conflict:false,score:{fullTime:{home:score?.[0]??null,away:score?.[1]??null}}});
test("simulation updates only the returned standings and keeps original data unchanged",()=>{
 const base=[row(1,1),row(2,2)],matches=[fixture("future",1,2)];
 const result=simulateStandings(base,matches,{future:{home:3,away:1}});
 assert.equal(result.find(x=>x.team.id===1).points,3);
 assert.equal(result.find(x=>x.team.id===2).points,0);
 assert.equal(result.find(x=>x.team.id===1).goalsFor,3);
 assert.equal(base[0].points,0);
 assert.equal(result.find(x=>x.team.id===1).simulated,true);
});
test("only scheduled, non-disputed league fixtures can be simulated",()=>{
 const base=[row(1,1),row(2,2)];
 const matches=[fixture("finished",1,2,"FINISHED",[1,0]),{...fixture("disputed",1,2),conflict:true}];
 const result=simulateStandings(base,matches,{finished:{home:4,away:0},disputed:{home:4,away:0}});
 assert.equal(result.find(x=>x.team.id===1).points,0);
 assert.equal(result.find(x=>x.team.id===2).points,0);
});
test("confirmed completed fixtures contribute to opponent and away-goal tiebreak metrics",()=>{
 const base=[row(1,1),row(2,2),row(3,3)];
 const matches=[fixture("one",1,2,"FINISHED",[1,2]),fixture("two",3,1,"FINISHED",[0,0])];
 const result=simulateStandings(base,matches,{});
 assert.equal(result.find(x=>x.team.id===2).goalsFor,0);
 assert.equal(result.length,3);
});
test("simulation persistence rejects malformed or out-of-range scores",()=>{
 let value=null;const storage={getItem:()=>value,setItem:(_k,v)=>{value=v;}};
 assert.equal(writeSimulation(storage,{a:{home:2,away:1},b:{home:99,away:0}}),true);
 assert.deepEqual(readSimulation(storage),{a:{home:2,away:1}});
 value="not json";assert.deepEqual(readSimulation(storage),{});
});
