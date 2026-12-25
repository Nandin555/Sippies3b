import test from "node:test";
import assert from "node:assert/strict";
import {dayKey,clubForm,selectMatches,readFavourites,writeFavourites} from "../src/ui-data.js";
const team=id=>({id,name:id});
const match=(id,utcDate,status="FINISHED",home=2,away=1,conflict=false)=>({id,homeTeam:team("a"),awayTeam:team("b"),utcDate,status,conflict,stage:"LEAGUE",round:1,score:{fullTime:{home,away}}});
test("Swiss local calendar respects midnight and summer time",()=>{assert.equal(dayKey("2026-12-25T23:30:00Z"),"2026-12-26");assert.equal(dayKey("2026-07-01T22:30:00Z"),"2026-07-02");});
test("form is chronological and excludes disputed and unfinished matches",()=>{
 const rows=[match("3","2026-12-03T20:00:00Z","FINISHED",0,1),match("1","2026-12-01T20:00:00Z"),match("2","2026-12-02T20:00:00Z","FINISHED",1,1),match("4","2026-12-04T20:00:00Z","FINISHED",4,0,true),match("5","2026-12-05T20:00:00Z","SCHEDULED",null,null)];
 assert.deepEqual(clubForm(rows,"a").map(x=>x.result),["S","U","N"]);assert.deepEqual(clubForm(rows,"b").map(x=>x.result),["N","U","S"]);
});
test("filters and match ordering are consistent",()=>{
 const rows=[match("old","2026-12-01T20:00:00Z"),match("today","2026-12-25T21:00:00Z","SCHEDULED",null,null),match("tomorrow","2026-12-26T20:00:00Z","SCHEDULED",null,null)];
 const now=Date.parse("2026-12-25T19:00:00Z");
 assert.deepEqual(selectMatches(rows,"Alle","Alle","Alle",now).map(m=>m.id),["today","tomorrow","old"]);
 assert.deepEqual(selectMatches(rows,"Heute","LEAGUE","1",now).map(m=>m.id),["today"]);
 assert.deepEqual(selectMatches(rows,"Resultate","Alle","Alle",now).map(m=>m.id),["old"]);
});
test("favourites persist and corrupted storage is harmless",()=>{
 let value;const storage={getItem:()=>value,setItem:(_k,v)=>{value=v;}};
 assert.deepEqual([...readFavourites(storage)],[]);assert.equal(writeFavourites(storage,new Set(["a","b"])),true);
 assert.deepEqual([...readFavourites(storage)],["a","b"]);value="not json";assert.equal(readFavourites(storage).size,0);
});
