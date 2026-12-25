import express from "express";
import path from "node:path";
import { timingSafeEqual } from "node:crypto";
import {fileURLToPath} from "node:url";
import {createStorage} from "./storage.js";
import {createDataService,resources} from "./data-service.js";
const ROOT=path.dirname(fileURLToPath(import.meta.url));
const app=express();
app.disable("x-powered-by");
const now=new Date();
const season=Number(process.env.UCL_SEASON||(now.getUTCMonth()>=6?now.getUTCFullYear():now.getUTCFullYear()-1));
if(!Number.isInteger(season)||season<1955||season>2100)throw Error("UCL_SEASON ungültig");
const storage=createStorage({file:process.env.DATA_STORE_PATH||path.join(ROOT,"data","ucl-cache.json"),season});
const service=createDataService({year:season,storage});
await service.init();
app.use("/api",(req,res,next)=>{res.set("Cache-Control","no-store");next();});
app.get("/api/health",(_req,res)=>res.json({ok:true,...service.info()}));
app.get("/api/ucl/status",(_req,res)=>res.json(service.info()));
for(const resource of resources)app.get("/api/ucl/"+resource,async(_req,res,next)=>{
  try {res.json(await service.load(resource));}catch(e){next(e);}
});
function authorized(req){
  const secret=Buffer.from(process.env.SYNC_SECRET||""),given=Buffer.from(req.get("x-sync-secret")||"");
  return secret.length>0&&given.length===secret.length&&timingSafeEqual(secret,given);
}
app.post("/api/ucl/sync",async(req,res,next)=>{
  if(!authorized(req))return res.status(401).json({error:"Unauthorized"});
  try {const data=await service.sync();res.status(data.fresh?200:503).json(data);}catch(e){next(e);}
});
app.get("/api/ucl/sync",(_req,res)=>res.status(405).json({error:"POST required"}));
app.use("/api",(_req,res)=>res.status(404).json({error:"Not found"}));
app.use(express.static(path.join(ROOT,"dist")));
app.get("*",(_req,res)=>res.sendFile(path.join(ROOT,"dist","index.html")));
app.use((err,_req,res,_next)=>{console.error("Request failed",err.name);res.status(500).json({available:false,message:"Daten momentan nicht verfügbar"});});
app.listen(Number(process.env.PORT||3000),()=>console.log("Sippies3b bereit – Saison "+season));
if(process.env.DISABLE_BACKGROUND_SYNC!=="1"){
  service.sync().catch(()=>console.warn("Initialer Sync fehlgeschlagen"));
  setInterval(()=>service.sync().catch(()=>console.warn("Sync fehlgeschlagen")),5*60_000).unref();
}
