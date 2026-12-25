import fs from "node:fs/promises";
import path from "node:path";

export function createStorage({file,season,env=process.env,fetcher=fetch}) {
  const url=env.SUPABASE_URL?.replace(/\/$/,""), key=env.SUPABASE_SERVICE_ROLE_KEY;
  const configured=Boolean(url && key && /^https:\/\//.test(url));
  const info={type:configured?"supabase+local":"local",persistent:false,lastSavedAt:null,error:null};
  const headers={apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"};
  const endpoint=configured?url+"/rest/v1/sippies3b_cache":null;
  let queued=Promise.resolve();
  async function localRead(){
    try {const value=JSON.parse(await fs.readFile(file,"utf8")); return value.season===season?value:null;}catch{return null;}
  }
  async function read(){
    const local=await localRead();
    if(!configured) return local;
    try {
      const r=await fetcher(endpoint+"?season=eq."+season+"&select=snapshot",{headers,signal:AbortSignal.timeout(8000)});
      if(!r.ok) throw Error("HTTP "+r.status);
      const remote=(await r.json())[0]?.snapshot;
      info.persistent=true;info.error=null;
      if(remote?.season===season && (!local||Date.parse(remote.savedAt)>=Date.parse(local.savedAt))) return remote;
    }catch(e){info.error="Externer Speicher derzeit nicht erreichbar";info.persistent=false;}
    return local;
  }
  function write(snapshot) {
    // Serialize snapshots, taking a deep copy at the time of submission.
    const value=structuredClone(snapshot);
    queued=queued.catch(()=>{}).then(async()=>{
      try {
        await fs.mkdir(path.dirname(file),{recursive:true});
        await fs.writeFile(file+".tmp",JSON.stringify(value),"utf8");
        await fs.rename(file+".tmp",file);
        info.lastSavedAt=value.savedAt;
      }catch{info.error="Lokaler Cache nicht beschreibbar";}
      if(!configured)return;
      try {
        const r=await fetcher(endpoint+"?on_conflict=season",{method:"POST",headers:{...headers,Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({season,snapshot:value,updated_at:value.savedAt}),signal:AbortSignal.timeout(8000)});
        if(!r.ok)throw Error("HTTP "+r.status);
        info.persistent=true;info.lastSavedAt=value.savedAt;info.error=null;
      }catch{info.persistent=false;info.error="Externer Speicher derzeit nicht erreichbar";}
    });
    return queued;
  }
  return {read,write,info};
}
