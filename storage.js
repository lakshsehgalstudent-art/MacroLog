/* MacroLog storage adapters: local preview or authenticated Supabase.
   A configured deployment never falls back to local data if cloud access fails. */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.MacroStorage=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const TYPES={entries:"macrolog_entries",meals:"macrolog_saved_meals"};
  const CATEGORIES=["Breakfast","Lunch","Dinner","Snack","Other"];
  const PHOTO_KEYS=["oats","eggs","chicken","generic"];
  const clone=x=>JSON.parse(JSON.stringify(x));
  const uid=()=>typeof crypto!=="undefined"&&crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
  function validDate(s){
    if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
    const d=new Date(s+"T00:00:00Z");
    return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;
  }
  function cleanRow(row,type){
    if(!row||typeof row!=="object")throw Error("Invalid meal.");
    if(row.cal===""||row.cal===null||row.cal===undefined||row.pro===""||row.pro===null||row.pro===undefined)throw Error("Enter both nutrition values.");
    const name=String(row.name??"").trim(),cal=Number(row.cal),pro=Number(row.pro),notes=String(row.notes??"").trim();
    if(!name||name.length>160||!Number.isFinite(cal)||cal<0||cal>100000||!Number.isFinite(pro)||pro<0||pro>10000||notes.length>2000)throw Error("Check the name, calories, protein and notes.");
    const category=CATEGORIES.includes(row.category)?row.category:"Other";
    const photo=PHOTO_KEYS.includes(row.photo)?row.photo:"generic";
    const r={name,cal:Math.round(cal),pro:Math.round(pro*10)/10,category,notes,photo};
    if(type==="entries"){
      if(!validDate(row.date))throw Error("Invalid entry date.");
      r.date=row.date;
    }
    return r;
  }
  function decodeBackup(text){
    let file;
    try{file=JSON.parse(text)}catch{throw Error("This file is not valid JSON.")}
    if(!file||![1,2].includes(file.version)||!Array.isArray(file.entries)||!Array.isArray(file.meals))throw Error("This is not a MacroLog backup.");
    if(file.entries.length>50000||file.meals.length>5000)throw Error("Backup is too large.");
    return {entries:file.entries.map(r=>cleanRow(r,"entries")),meals:file.meals.map(r=>cleanRow(r,"meals"))};
  }
  class LocalStore{
    constructor(storage){this.storage=storage;this.key="macrolog.preview.v2";}
    async load(){
      try{
        const raw=this.storage.getItem(this.key);
        if(!raw)return {entries:[],meals:[]};
        const data=JSON.parse(raw);
        if(!Array.isArray(data.entries)||!Array.isArray(data.meals))throw Error("Invalid preview data.");
        for(const type of ["entries","meals"]){
          data[type]=data[type].map(row=>{
            if(!row.id||typeof row.id!=="string")throw Error("Invalid preview data.");
            return {...cleanRow(row,type),id:row.id,created:row.created||new Date().toISOString()};
          });
        }
        return clone(data);
      }catch(e){throw Error("Preview storage could not be read. Your existing data has not been overwritten.");}
    }
    write(data){
      try{this.storage.setItem(this.key,JSON.stringify(data))}catch{throw Error("Could not save on this device. Browser storage may be full or disabled.")}
    }
    async add(type,row){
      const data=await this.load(),newRow={...cleanRow(row,type),id:uid(),created:new Date().toISOString()};
      data[type].push(newRow);this.write(data);return clone(newRow);
    }
    async update(type,id,row){
      const data=await this.load(),i=data[type].findIndex(x=>x.id===id);
      if(i<0)throw Error("That item no longer exists.");
      const newRow={...data[type][i],...cleanRow(row,type)};
      data[type][i]=newRow;this.write(data);return clone(newRow);
    }
    async remove(type,id){
      const data=await this.load(),next=data[type].filter(x=>x.id!==id);
      if(next.length===data[type].length)throw Error("That item no longer exists.");
      data[type]=next;this.write(data);
    }
    async addBatch(type,rows){
      const data=await this.load(),stamp=new Date().toISOString();
      const created=rows.map(r=>({...cleanRow(r,type),id:uid(),created:stamp}));
      data[type].push(...created);this.write(data);return clone(created);
    }
    async reset(){this.write({entries:[],meals:[]})}
  }

  const fromDB=r=>({
    id:r.id,name:r.name,cal:Number(r.calories),pro:Number(r.protein_g),
    category:r.category,notes:r.notes||"",photo:r.photo||"generic",
    created:r.created_at,...(r.entry_date?{date:r.entry_date}:{})
  });
  function toDB(row,type,userId){
    const r=cleanRow(row,type);
    return {user_id:userId,name:r.name,calories:r.cal,protein_g:r.pro,category:r.category,notes:r.notes,photo:r.photo,...(type==="entries"?{entry_date:r.date}:{})};
  }
  function check(result){
    if(result.error)throw Error(result.error.message||"Database request failed.");
    return result.data;
  }
  class SupabaseStore{
    constructor(client,userId){this.client=client;this.userId=userId;}
    async readAll(type){
      const rows=[],size=500;
      for(let i=0;;i+=size){
        let query=this.client.from(TYPES[type]).select("*").eq("user_id",this.userId);
        if(type==="entries")query=query.order("entry_date",{ascending:false});
        query=query.order("created_at",{ascending:false}).order("id",{ascending:true}).range(i,i+size-1);
        const data=check(await query);
        rows.push(...data.map(fromDB));
        if(data.length<size)break;
      }
      return rows;
    }
    async load(){
      const [entries,meals]=await Promise.all([this.readAll("entries"),this.readAll("meals")]);
      return {entries,meals};
    }
    async add(type,row){
      return fromDB(check(await this.client.from(TYPES[type]).insert(toDB(row,type,this.userId)).select("*").single()));
    }
    async update(type,id,row){
      const data=toDB(row,type,this.userId);
      // user_id never needs to change during an update.
      delete data.user_id;
      return fromDB(check(await this.client.from(TYPES[type]).update(data).eq("user_id",this.userId).eq("id",id).select("*").single()));
    }
    async remove(type,id){
      check(await this.client.from(TYPES[type]).delete().eq("user_id",this.userId).eq("id",id).select("id").single());
    }
    async addBatch(type,rows){
      if(!rows.length)return [];
      // Keep imports small and individually verifiable.
      const data=check(await this.client.from(TYPES[type]).insert(rows.map(r=>toDB(r,type,this.userId))).select("*"));
      return data.map(fromDB);
    }
  }

  function configStatus(config){
    let url=String(config?.SUPABASE_URL||"").trim(),key=String(config?.SUPABASE_PUBLISHABLE_KEY||"").trim();
    const urlMissing=!url||url.includes("YOUR_PROJECT_REF"),keyMissing=!key||key.includes("YOUR_SUPABASE_PUBLISHABLE_KEY");
    if(urlMissing&&keyMissing)return {mode:"demo"};
    if(urlMissing||keyMissing)return {mode:"invalid",error:"Fill in both Supabase settings in config.js."};
    try{
      const parsed=new URL(url);
      if(parsed.protocol!=="https:"||parsed.username||parsed.password||parsed.search||parsed.hash||!["","/"].includes(parsed.pathname))throw Error();
      url=parsed.origin;
    }catch{return {mode:"invalid",error:"Use the HTTPS Supabase project URL, without a path."}}
    if(key.startsWith("sb_secret_"))return {mode:"invalid",error:"Secret keys must never be used in the browser. Use the public publishable key."};
    if(!key.startsWith("sb_publishable_")){
      try{
        let payload=key.split(".")[1];if(!payload)throw Error();
        payload=payload.replace(/-/g,"+").replace(/_/g,"/");
        const role=JSON.parse(atob(payload)).role;
        if(role!=="anon")throw Error();
      }catch{return {mode:"invalid",error:"Use a public publishable key or legacy anon key, never a service_role or secret key."};}
    }
    return {mode:"cloud",url,key};
  }
  async function loadClient(config){
    if(!window.supabase?.createClient){
      await new Promise((resolve,reject)=>{
        const script=document.createElement("script");script.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
        script.async=true;script.crossOrigin="anonymous";
        const timer=setTimeout(()=>{script.remove();reject(Error("Supabase library could not load. Check your connection."))},15000);
        script.onload=()=>{clearTimeout(timer);resolve();};
        script.onerror=()=>{clearTimeout(timer);script.remove();reject(Error("Supabase library could not load."));};
        document.head.append(script);
      });
    }
    if(!window.supabase?.createClient)throw Error("Supabase client is unavailable.");
    return window.supabase.createClient(config.url,config.key,{
      auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"implicit"}
    });
  }
  return {LocalStore,SupabaseStore,cleanRow,decodeBackup,configStatus,loadClient,validDate,CATEGORIES,PHOTO_KEYS};
});
