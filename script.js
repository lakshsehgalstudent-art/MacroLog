"use strict";
const $=id=>document.getElementById(id);
const N=window.MacroNutrition,S=window.MacroStorage;
const config=S.configStatus(window.MACROLOG_CONFIG);
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const icon=(name)=>`<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const fmt=n=>Math.round(Number(n)||0).toLocaleString("en-IN");
const fmtPro=n=>N.round(Number(n)||0,1).toLocaleString("en-IN",{maximumFractionDigits:1});
function dateKey(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}
function today(){return dateKey(new Date())}
function fromDate(s){const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)}
function shiftDate(s,n){const d=fromDate(s);d.setDate(d.getDate()+n);return dateKey(d)}
function prettyDate(s){
  if(s===today())return "Today";
  if(s===shiftDate(today(),-1))return "Yesterday";
  return fromDate(s).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
}
function shortDate(s){return fromDate(s).toLocaleDateString("en-IN",{day:"numeric",month:"short",...(fromDate(s).getFullYear()!==new Date().getFullYear()?{year:"2-digit"}:{})})}
function defaultCategory(){const h=new Date().getHours();return h<11?"Breakfast":h<15?"Lunch":h<18?"Snack":"Dinner"}
const photo=r=>{const p=S.PHOTO_KEYS.includes(r.photo)?r.photo:N.mealPhoto(r.name);return `<div class="food-photo ${p}" aria-hidden="true">${p==="generic"?icon("bowl"):""}</div>`};
let data={entries:[],meals:[]},store=null,client=null,user=null,epoch=0;
let activeDate=today(),route="today",chartMode="cal",ready=false,busy=false,refreshing=false;
let context=null,authMode="signin",recovering=false,toastTimer=null,authBusy=false;
let speechSession=null;
const routes=["today","meals","history","settings"];
const starters=N.STARTERS;
function totals(entries){return entries.reduce((sum,e)=>({cal:sum.cal+Number(e.cal),pro:sum.pro+Number(e.pro)}),{cal:0,pro:0})}
function entriesFor(date){return data.entries.filter(e=>e.date===date).sort((a,b)=>String(a.created).localeCompare(String(b.created)))}
function clearData(){data={entries:[],meals:[]};ready=false}
function setSync(text,dot=""){
  document.querySelectorAll(".sync-text").forEach(el=>el.textContent=text);
  document.querySelectorAll(".sync-pill").forEach(el=>{el.classList.remove("synced","warning","error");if(dot)el.classList.add(dot)});
}
function notice(message=""){
  $("notice").classList.toggle("hidden",!message);$("notice").textContent=message;
}
function toast(message,error=false){
  const el=$("toast");el.textContent=message;el.classList.toggle("error",error);el.classList.remove("hidden");
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.add("hidden"),4200);
}
function message(el,text="",error=false){
  el.textContent=text;el.classList.toggle("hidden",!text);el.classList.toggle("error",error);
}
function navigate(next,scroll=true){
  if(!routes.includes(next))return;
  route=next;
  routes.forEach(r=>$(r+"View").classList.toggle("hidden",r!==route));
  document.querySelectorAll("[data-route]").forEach(el=>{
    el.classList.toggle("active",el.dataset.route===route);
    if(el.tagName==="BUTTON"&&!el.classList.contains("icon-button")){
      if(el.dataset.route===route)el.setAttribute("aria-current","page");else el.removeAttribute("aria-current");
    }
  });
  render();
  if(scroll)window.scrollTo({top:0,behavior:"auto"});
}
function goDate(date,nav=false){
  if(!S.validDate(date)||date>today())return;
  activeDate=date;if(nav)navigate("today");else render();
}
function photoClass(r){return S.PHOTO_KEYS.includes(r.photo)?r.photo:N.mealPhoto(r.name)}
function empty(title,desc,ico="bowl"){
  return `<div class="empty-state">${icon(ico)}<strong>${esc(title)}</strong><p>${esc(desc)}</p></div>`;
}
function mealTile(r,builtIn=false){
  return `<article class="saved-tile"><div class="meal-photo-title">${photo(r)}<div><h3>${esc(r.name)}</h3><p class="muted">${esc(r.category)}</p></div></div>
  <div class="saved-macros"><div><strong>${fmt(r.cal)}</strong><small>kcal</small></div><div><strong>${fmtPro(r.pro)} g</strong><small>protein</small></div></div>
  <p class="saved-note">${esc(r.notes||"No notes")}</p><div class="saved-buttons">
  <button type="button" class="button primary" data-quick-meal="${esc(r.id)}">${icon("plus")}Log meal</button>
  <button type="button" class="button secondary" ${builtIn?"data-customize":"data-edit-meal"}="${esc(r.id)}">${builtIn?"Customize":"Edit"}</button></div></article>`;
}
function render(){
  const dayEntries=entriesFor(activeDate),t=totals(dayEntries);
  $("caloriesTotal").textContent=fmt(t.cal);$("proteinTotal").textContent=fmtPro(t.pro);
  $("dayHeading").textContent=activeDate===today()?"Today":activeDate===shiftDate(today(),-1)?"Yesterday":"Food log";
  $("dateDisplay").textContent=shortDate(activeDate);$("dateInput").value=activeDate;$("dateInput").max=today();
  $("nextDay").disabled=activeDate>=today();$("todayButton").classList.toggle("hidden",activeDate===today());
  $("entryCount").textContent=dayEntries.length+" "+(dayEntries.length===1?"entry":"entries");
  const quick=[...data.meals.slice().sort((a,b)=>String(b.created).localeCompare(String(a.created))),...starters].slice(0,3);
  $("quickMeals").innerHTML=quick.map(r=>`<article class="quick-card">${photo(r)}<div class="meal-info"><strong>${esc(r.name)}</strong><span class="meal-meta">${fmt(r.cal)} kcal · ${fmtPro(r.pro)} g protein</span></div><button type="button" class="add-small" data-quick-meal="${esc(r.id)}" aria-label="Log ${esc(r.name)}">${icon("plus")}</button></article>`).join("");
  $("foodLog").innerHTML=dayEntries.length?dayEntries.map(r=>`<article class="food-row">${photo(r)}
    <div class="entry-info"><strong>${esc(r.name)}</strong><small>${esc(r.category)}${r.notes?" · "+esc(r.notes):""}</small></div>
    <div class="logged-cal">${fmt(r.cal)} kcal</div><div class="logged-pro">${fmtPro(r.pro)} g protein</div>
    <div class="row-actions"><button type="button" class="icon-button" data-edit-entry="${esc(r.id)}" aria-label="Edit ${esc(r.name)}">${icon("edit")}</button><button type="button" class="icon-button delete-button" data-delete-entry="${esc(r.id)}" aria-label="Delete ${esc(r.name)}">${icon("trash")}</button></div></article>`).join(""):empty(ready?"No food logged yet":"Loading journal",ready?"Describe a meal or tap a saved meal to get started.":"Refresh if the connection has failed.");
  $("customMeals").innerHTML=data.meals.length?data.meals.slice().sort((a,b)=>String(b.created).localeCompare(String(a.created))).map(r=>mealTile(r)).join(""):`<div class="panel">${empty("No saved meals","Create your own or customize a starter template.")}</div>`;
  $("starterMeals").innerHTML=starters.map(r=>mealTile(r,true)).join("");
  const dates=[...new Set(data.entries.map(x=>x.date))].sort().reverse();
  $("dayCount").textContent=dates.length+" "+(dates.length===1?"day":"days");
  $("historyList").innerHTML=dates.length?dates.map(d=>{
    let entries=entriesFor(d),sum=totals(entries);
    return `<button type="button" class="history-row" data-open-day="${esc(d)}">
      <span class="date-cell">${icon("calendar")}</span><span class="entry-info"><strong>${esc(prettyDate(d))}</strong><small>${entries.length} ${entries.length===1?"entry":"entries"}</small></span>
      <span class="row-total"><strong>${fmt(sum.cal)} kcal</strong><small>${fmtPro(sum.pro)} g protein</small></span>${icon("next")}</button>`;
  }).join(""):empty("No history yet","Your recorded days will appear here.","chart");
  renderChart();
  $("accountStatus").textContent=config.mode==="cloud"?(user?.email||"Signed in"):"Device-local preview";
  $("accountNote").textContent=config.mode==="cloud"?"Your entries and saved meals are connected to your authenticated Supabase account.":"Set the public Supabase project URL and key in config.js to enable cloud sync. Preview data stays in this browser.";
  $("signOut").classList.toggle("hidden",config.mode!=="cloud");
  $("demoReset").classList.toggle("hidden",config.mode!=="demo");
  $("demoDivider").classList.toggle("hidden",config.mode!=="demo");
  applyLocks();
}
function renderChart(){
  const days=Array.from({length:7},(_,i)=>shiftDate(today(),i-6));
  const stats=days.map(date=>{const entries=entriesFor(date);return {date,count:entries.length,...totals(entries)}});
  const max=Math.max(1,...stats.map(r=>r[chartMode]));
  $("historyChart").classList.toggle("pro-mode",chartMode==="pro");
  $("historyChart").innerHTML=stats.map(r=>{
    const value=chartMode==="cal"?r.cal:r.pro;
    const label=r.count?(chartMode==="cal"?fmt(value):fmtPro(value)):"·";
    return `<button class="chart-day" type="button" data-open-day="${r.date}" title="${esc(prettyDate(r.date))}: ${r.count?esc(label)+" "+(chartMode==="cal"?"kcal":"g protein"):"No entries"}">
    <span class="chart-value">${label}</span><span class="chart-track"><span class="chart-fill" style="height:${value>0?Math.max(2,value/max*100):0}%"></span></span><span>${fromDate(r.date).toLocaleDateString("en-IN",{weekday:"short"})}</span></button>`;
  }).join("");
  $("chartHelp").textContent=(chartMode==="cal"?"Logged calories (kcal).":"Logged protein (g).")+" Blank days have no recorded entries.";
  document.querySelectorAll("[data-chart]").forEach(el=>el.classList.toggle("active",el.dataset.chart===chartMode));
}
function applyLocks(){
  const disabled=!ready||busy||refreshing;
  document.querySelectorAll("[data-quick-meal],[data-edit-entry],[data-edit-meal],[data-customize],[data-delete-entry]").forEach(el=>el.disabled=disabled);
  ["estimateButton","manualButton","newMeal","addButton","bottomAdd","importFile","exportJSON","exportCSV","exportHistory"].forEach(id=>$(id).disabled=disabled);
  ["sidebarRefresh","topRefresh"].forEach(id=>$(id).disabled=busy||refreshing);
  $("resetDemo").disabled=busy||refreshing;
  $("signOut").disabled=busy;
  $("editorSubmit").disabled=busy||!ready;
  $("editorDelete").disabled=busy||!ready;
  $("editorClose").disabled=busy;
}
function showApp(){
  $("authView").classList.add("hidden");$("app").classList.remove("hidden");
  navigate("today",false);
}
function showAuthLoader(title,description,retry=false){
  $("app").classList.add("hidden");$("authView").classList.remove("hidden");
  $("authForm").classList.add("hidden");$("recoveryForm").classList.add("hidden");
  $("authLoader").classList.remove("hidden");
  $("authLoaderTitle").textContent=title;$("authLoaderText").textContent=description;$("retryInit").classList.toggle("hidden",!retry);
}
function setAuthMode(mode){
  authMode=mode;const isReset=mode==="reset",signUp=mode==="signup";
  $("app").classList.add("hidden");$("authView").classList.remove("hidden");
  $("authLoader").classList.add("hidden");$("recoveryForm").classList.add("hidden");$("authForm").classList.remove("hidden");
  $("authTitle").textContent=isReset?"Reset password":signUp?"Create account":"Welcome back";
  $("authDescription").textContent=isReset?"Enter your email to request a password reset link.":signUp?"Create a private food journal that syncs across devices.":"Sign in to your personal food journal.";
  $("passwordField").classList.toggle("hidden",isReset);$("password").required=!isReset;
  $("password").autocomplete=signUp?"new-password":"current-password";$("password").value="";
  $("authSubmit").textContent=isReset?"Send reset link":signUp?"Create account":"Sign in";
  $("authTabs").classList.toggle("hidden",isReset);
  $("forgotPassword").classList.toggle("hidden",mode!=="signin");$("backSignin").classList.toggle("hidden",!isReset);
  document.querySelectorAll("[data-auth-mode]").forEach(el=>el.classList.toggle("active",el.dataset.authMode===mode));
  message($("authMessage"));
}
function showRecovery(){
  $("app").classList.add("hidden");$("authView").classList.remove("hidden");$("authLoader").classList.add("hidden");
  $("authForm").classList.add("hidden");$("recoveryForm").classList.remove("hidden");message($("recoveryMessage"));
}
function redirectURL(){return window.location.origin+window.location.pathname}
async function refreshData(showToast=false){
  if(!store||refreshing||busy)return;
  const adapter=store,token=epoch;
  refreshing=true;applyLocks();setSync("Refreshing…","warning");
  try{
    const result=await adapter.load();
    if(epoch!==token||store!==adapter)return;
    data=result;ready=true;
    notice(config.mode==="demo"?"Preview mode: data is stored only in this browser until you configure Supabase.":"");
    setSync(config.mode==="cloud"?"Cloud synced":"Device preview",config.mode==="cloud"?"synced":"warning");
    if(showToast)toast("Journal refreshed");
  }catch(e){
    if(epoch!==token||store!==adapter)return;
    notice("Unable to load journal: "+e.message+" Use Refresh to try again.");
    setSync("Connection issue","error");
    if(showToast)toast("Could not refresh: "+e.message,true);
  }finally{
    if(epoch===token&&store===adapter){refreshing=false;render();}
  }
}
async function handleSession(event,session){
  if(event==="PASSWORD_RECOVERY"){recovering=true;user=session?.user||null;showRecovery();return;}
  if(recovering&&session){return;}
  if(!session?.user){
    epoch++;user=null;store=null;recovering=false;clearData();busy=false;refreshing=false;
    if($("editorDialog").open)$("editorDialog").close();
    if($("helpDialog").open)$("helpDialog").close();
    setAuthMode("signin");return;
  }
  if(user?.id===session.user.id&&store&&!recovering){user=session.user;return;}
  // Never expose previous-account state during account changes.
  epoch++;busy=false;refreshing=false;recovering=false;
  clearData();if($("editorDialog").open)$("editorDialog").close();
  user=session.user;store=new S.SupabaseStore(client,user.id);activeDate=today();notice("");
  setSync("Connecting…","warning");showApp();await refreshData();
}
async function boot(){
  if(config.mode==="demo"){
    try{store=new S.LocalStore(window.localStorage)}catch(e){showAuthLoader("Storage unavailable","Allow browser storage to use preview mode.",true);return}
    showApp();await refreshData();return;
  }
  if(config.mode==="invalid"){showAuthLoader("Configuration needed",config.error);return;}
  showAuthLoader("Connecting…","Preparing your private journal.");
  try{
    client=await S.loadClient(config);
    // Run DB queries outside the auth callback to avoid auth-lock deadlocks.
    client.auth.onAuthStateChange((event,session)=>{
      if(event==="PASSWORD_RECOVERY")recovering=true;
      setTimeout(()=>handleSession(event,session).catch(e=>toast(e.message,true)),0);
    });
    const {data:sessionData,error}=await client.auth.getSession();
    if(error)throw error;
    if(!recovering)await handleSession("INITIAL_SESSION",sessionData.session);
  }catch(e){showAuthLoader("Connection failed",e.message||"Check the Supabase configuration and your internet connection.",true);}
}
$("retryInit").onclick=()=>location.reload();
$("authForm").addEventListener("submit",async e=>{
  e.preventDefault();if(authBusy||!client)return;
  const email=$("email").value.trim(),password=$("password").value;
  if(!email||!$("email").checkValidity()){message($("authMessage"),"Enter a valid email address.",true);return;}
  if(authMode!=="reset"&&!password){message($("authMessage"),"Enter your password.",true);return;}
  if(authMode==="signup"&&password.length<8){message($("authMessage"),"Choose a password of at least 8 characters.",true);return;}
  const mode=authMode;authBusy=true;$("authSubmit").disabled=true;message($("authMessage"),"Please wait…");
  try{
    if(mode==="signin"){
      const {error}=await client.auth.signInWithPassword({email,password});if(error)throw error;
      if(user&&store)message($("authMessage"));
    }else if(mode==="signup"){
      const {data:result,error}=await client.auth.signUp({email,password,options:{emailRedirectTo:redirectURL()}});
      if(error)throw error;
      if(!result.session)message($("authMessage"),"Check your email to confirm your account, then return and sign in.");
    }else{
      const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:redirectURL()});if(error)throw error;
      message($("authMessage"),"If an account exists, a password reset link has been sent.");
    }
  }catch(e){message($("authMessage"),e.message||"Authentication failed.",true);}
  finally{authBusy=false;$("authSubmit").disabled=false;}
});
document.querySelectorAll("[data-auth-mode]").forEach(el=>el.onclick=()=>{if(!authBusy)setAuthMode(el.dataset.authMode)});
$("forgotPassword").onclick=()=>{if(!authBusy)setAuthMode("reset")};
$("backSignin").onclick=()=>{if(!authBusy)setAuthMode("signin")};
$("recoveryForm").addEventListener("submit",async e=>{
  e.preventDefault();if(authBusy||!client)return;
  const password=$("newPassword").value;
  if(password.length<8){message($("recoveryMessage"),"Use at least 8 characters.",true);return;}
  authBusy=true;const btn=$("recoveryForm").querySelector("button");btn.disabled=true;
  try{
    const {error}=await client.auth.updateUser({password});if(error)throw error;
    recovering=false;$("newPassword").value="";
    const {data:result,error:sessionError}=await client.auth.getSession();if(sessionError)throw sessionError;
    // The recovery session should load the same account, not stale cached data.
    store=null;await handleSession("SIGNED_IN",result.session);
    toast("Password updated");
  }catch(e){message($("recoveryMessage"),e.message,true);}
  finally{authBusy=false;btn.disabled=false;}
});
$("signOut").onclick=async()=>{
  if(!client||busy)return;
  $("signOut").disabled=true;
  try{const {error}=await client.auth.signOut({scope:"local"});if(error)throw error;await handleSession("SIGNED_OUT",null)}
  catch(e){toast(e.message,true);$("signOut").disabled=false;}
};

function findMeal(id){return data.meals.find(r=>r.id===id)||starters.find(r=>r.id===id)}
function requireReady(){
  if(!ready||!store||busy||refreshing){toast("Wait for the journal to finish loading.",true);return false}
  return true;
}
async function mutate(task){
  if(!requireReady())return false;
  const adapter=store,token=epoch;
  busy=true;applyLocks();setSync(config.mode==="cloud"?"Saving…":"Saving…","warning");
  try{
    await task(adapter,()=>epoch===token&&adapter===store);
    if(epoch===token&&adapter===store){
      setSync(config.mode==="cloud"?"Cloud synced":"Device preview",config.mode==="cloud"?"synced":"warning");
      return true;
    }
  }catch(e){
    if(epoch===token&&adapter===store){
      setSync("Save failed","error");toast(e.message||"Could not save.",true);
      if($("editorDialog").open)message($("editorStatus"),e.message||"Could not save.",true);
    }
  }finally{
    if(epoch===token&&adapter===store){busy=false;render();}
  }
  return false;
}
function focusQuick(){
  navigate("today");$("mealText").focus({preventScroll:true});$("quickSection").scrollIntoView({behavior:"smooth",block:"center"});
}
async function quickAdd(id){
  const r=findMeal(id),date=activeDate;if(!r)return;
  const ok=await mutate(async(adapter,current)=>{
    const created=await adapter.add("entries",{...r,date});
    if(current())data.entries.push(created);
  });
  if(ok)toast(r.name+" logged for "+prettyDate(date).toLowerCase()+".");
}
function estimateHTML(result){
  if(!result)return "";
  const breakdown=result.items.length?`<div class="estimate-breakdown"><h3>Estimated ingredients</h3>${result.items.map(r=>`<div class="breakdown-row"><span>${esc(r.name)} · ${esc(r.label)}</span><strong>${fmt(r.cal)} kcal · ${fmtPro(r.pro)} g</strong></div>`).join("")}<p class="helper">Oil, sauces and other preparation may change these values.</p></div>`:"";
  const warnings=result.notes.length?`<div class="estimate-warning">${result.notes.map(esc).join("<br>")}</div>`:"";
  const unknown=result.unknown.length?`<div class="estimate-warning"><strong>Not included:</strong> ${esc(result.unknown.join("; "))}. ${result.items.length?"Correct the totals to include the missing foods before saving.":"Enter nutrition manually."}</div>`:"";
  const confirmUnknown=result.items.length&&result.unknown.length?`<label class="checkbox-row"><input id="ackUnknown" type="checkbox" required>I've reviewed the missing ingredients and corrected the totals.</label>`:"";
  return breakdown+warnings+unknown+confirmUnknown;
}
function openEditor(mode,row={},result=null){
  if(!requireReady())return;
  const isMeal=mode==="newMeal"||mode==="editMeal"||mode==="customize",isEdit=mode==="editEntry"||mode==="editMeal";
  context={mode,id:isEdit?row.id:null,date:row.date||activeDate,original:row,result};
  $("editorTitle").textContent=isMeal?(isEdit?"Edit saved meal":"Save a meal"):(isEdit?"Edit food entry":result?"Review estimate":"Log food");
  $("editorDescription").textContent=isMeal?"Enter nutrition for one portion of your usual meal.":`Log for ${prettyDate(context.date).toLowerCase()}. Adjust estimated values as needed.`;
  $("entryName").value=String(row.name||"").slice(0,160);$("entryCal").value=row.cal??"";$("entryPro").value=row.pro??"";
  $("entryCategory").value=row.category||defaultCategory();$("entryNotes").value=String(row.notes||"").slice(0,2000);
  $("saveMealCheck").checked=false;$("saveMealWrap").classList.toggle("hidden",isMeal);
  $("editorDelete").classList.toggle("hidden",!isEdit);$("editorSubmit").textContent=isMeal?"Save meal":isEdit?"Save changes":"Add to log";
  $("estimateDetails").innerHTML=estimateHTML(result);
  message($("editorStatus"));$("editorDialog").showModal();applyLocks();
}
function estimateMeal(){
  if(!requireReady())return;
  const raw=$("mealText").value.trim();
  if(!raw){toast("Describe a meal first.",true);$("mealText").focus();return;}
  const result=N.estimateText(raw);
  const name=result.items.length?result.items.map(x=>x.name.replace(/^(Raw boneless |Cooked |Dry )/,"")).join(" + "):raw;
  openEditor("newEntry",{name:name.slice(0,160),cal:result.items.length?result.cal:undefined,pro:result.items.length?result.pro:undefined,notes:raw,photo:N.mealPhoto(name)},result);
}
$("editorForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!context||busy)return;
  const c=context,mode=c.mode,isMeal=["newMeal","editMeal","customize"].includes(mode),isEdit=mode==="editEntry"||mode==="editMeal";
  const name=$("entryName").value.trim();
  let row;
  try{
    row=S.cleanRow({name,cal:$("entryCal").value,pro:$("entryPro").value,category:$("entryCategory").value,notes:$("entryNotes").value,photo:N.mealPhoto(name),date:c.date},isMeal?"meals":"entries");
  }catch(e){message($("editorStatus"),e.message,true);return;}
  const saveAsMeal=!isMeal&&$("saveMealCheck").checked;
  const table=isMeal?"meals":"entries";
  let extraError="";
  const ok=await mutate(async(adapter,current)=>{
    const saved=isEdit?await adapter.update(table,c.id,row):await adapter.add(table,row);
    if(!current())return;
    if(isEdit)data[table]=data[table].map(x=>x.id===c.id?saved:x);
    else data[table].push(saved);
    // If a secondary template write fails, do not retry/re-add the already saved food.
    if(saveAsMeal){
      try{const m=await adapter.add("meals",row);if(current())data.meals.push(m)}
      catch(e){extraError=" Food entry saved, but the reusable meal could not be created: "+e.message;}
    }
  });
  if(ok){
    $("editorDialog").close();
    if(mode==="newEntry")$("mealText").value="";
    if(extraError)toast(extraError,true);else toast(isMeal?"Saved meal updated":isEdit?"Entry updated":"Meal logged");
  }
});
async function deleteItem(type,id){
  if(!requireReady())return;
  const row=data[type].find(x=>x.id===id);if(!row)return;
  if(!confirm("Delete "+row.name+"? This cannot be undone."))return;
  const ok=await mutate(async(adapter,current)=>{await adapter.remove(type,id);if(current())data[type]=data[type].filter(x=>x.id!==id)});
  if(ok){if($("editorDialog").open)$("editorDialog").close();toast("Deleted");}
}
$("editorDelete").onclick=()=>{if(context?.id)deleteItem(context.mode==="editMeal"?"meals":"entries",context.id)};
$("editorClose").onclick=()=>{if(!busy)$("editorDialog").close()};
$("editorDialog").addEventListener("cancel",e=>{if(busy)e.preventDefault()});
$("editorDialog").addEventListener("close",()=>{context=null});
$("newMeal").onclick=()=>openEditor("newMeal",{});
$("manualButton").onclick=()=>openEditor("newEntry",{name:$("mealText").value.trim().slice(0,160),notes:$("mealText").value.trim().slice(0,2000)});
$("estimateButton").onclick=estimateMeal;
$("addButton").onclick=focusQuick;$("bottomAdd").onclick=focusQuick;
$("prevDay").onclick=()=>goDate(shiftDate(activeDate,-1));
$("nextDay").onclick=()=>goDate(shiftDate(activeDate,1));
$("todayButton").onclick=()=>goDate(today());
$("dateInput").onchange=e=>goDate(e.target.value);
$("sidebarRefresh").onclick=()=>refreshData(true);$("topRefresh").onclick=()=>refreshData(true);
$("helpButton").onclick=()=>$("helpDialog").showModal();
$("helpClose").onclick=$("helpDone").onclick=()=>$("helpDialog").close();
document.querySelectorAll("[data-chart]").forEach(el=>el.onclick=()=>{chartMode=el.dataset.chart;renderChart()});
document.addEventListener("click",e=>{
  const nav=e.target.closest("[data-route]"),quick=e.target.closest("[data-quick-meal]"),entry=e.target.closest("[data-edit-entry]"),meal=e.target.closest("[data-edit-meal]"),custom=e.target.closest("[data-customize]"),del=e.target.closest("[data-delete-entry]"),day=e.target.closest("[data-open-day]");
  if(nav){e.preventDefault();navigate(nav.dataset.route);return;}
  if(quick){quickAdd(quick.dataset.quickMeal);return;}
  if(entry){const r=data.entries.find(x=>x.id===entry.dataset.editEntry);if(r)openEditor("editEntry",r);return;}
  if(meal){const r=data.meals.find(x=>x.id===meal.dataset.editMeal);if(r)openEditor("editMeal",r);return;}
  if(custom){const r=starters.find(x=>x.id===custom.dataset.customize);if(r)openEditor("customize",r);return;}
  if(del){deleteItem("entries",del.dataset.deleteEntry);return;}
  if(day){goDate(day.dataset.openDay,true);}
});

$("voiceButton").onclick=()=>{
  if(speechSession){speechSession.stop();return;}
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Speech){$("mealText").focus();toast("Use the microphone on your phone keyboard to dictate.");return;}
  try{
    const recognition=new Speech();recognition.lang="en-IN";recognition.interimResults=false;recognition.continuous=false;
    speechSession=recognition;const btn=$("voiceButton");btn.classList.add("listening");btn.setAttribute("aria-label","Stop dictation");
    const cleanup=()=>{speechSession=null;btn.classList.remove("listening");btn.setAttribute("aria-label","Dictate a meal")};
    recognition.onresult=e=>{$("mealText").value=[$("mealText").value.trim(),e.results[0][0].transcript].filter(Boolean).join(" ").slice(0,1000)};
    recognition.onerror=()=>{cleanup();$("mealText").focus();toast("Dictation unavailable. Use your keyboard microphone.",true)};
    recognition.onend=cleanup;recognition.start();
  }catch{
    speechSession=null;$("voiceButton").classList.remove("listening");$("voiceButton").setAttribute("aria-label","Dictate a meal");$("mealText").focus();toast("Use your keyboard microphone to dictate.");
  }
};
function download(content,type,name){
  const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement("a");
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function exportJSON(){if(!ready)return;download(JSON.stringify({version:2,entries:data.entries,meals:data.meals},null,2),"application/json","macrolog-backup-"+today()+".json")}
function csvCell(x){let value=String(x??"");if(/^[\s]*[=+@-]/.test(value))value="'"+value;return '"'+value.replace(/"/g,'""')+'"'}
function exportCSV(){
  if(!ready)return;
  const rows=[["Date","Meal","Category","Calories (kcal)","Protein (g)","Notes"]];
  data.entries.slice().sort((a,b)=>a.date.localeCompare(b.date)||String(a.created).localeCompare(String(b.created))).forEach(r=>rows.push([r.date,r.name,r.category,r.cal,r.pro,r.notes]));
  download("\ufeff"+rows.map(r=>r.map(csvCell).join(",")).join("\r\n"),"text/csv;charset=utf-8","macrolog-"+today()+".csv");
}
$("exportJSON").onclick=exportJSON;$("exportCSV").onclick=$("exportHistory").onclick=exportCSV;
$("importFile").onchange=async e=>{
  const f=e.target.files[0];e.target.value="";
  if(!f||!requireReady())return;
  if(f.size>20*1024*1024){toast("Backup file is too large.",true);return;}
  let incoming;
  try{incoming=S.decodeBackup(await f.text());}catch(e){toast(e.message,true);return;}
  if(!confirm(`Add ${incoming.entries.length} food entries and ${incoming.meals.length} saved meals? Import is additive; importing the same backup twice creates duplicates.`))return;
  let imported=0;
  const ok=await mutate(async(adapter,current)=>{
    for(const type of ["entries","meals"]){
      const items=incoming[type].map(r=>({...r,photo:r.photo==="generic"?N.mealPhoto(r.name):r.photo}));
      for(let i=0;i<items.length;i+=200){
        const batch=await adapter.addBatch(type,items.slice(i,i+200));
        if(!current())return;
        data[type].push(...batch);imported+=batch.length;
      }
    }
  });
  if(ok)toast(imported+" items imported.");
  else if(imported)toast(imported+" items were imported before the error. Review them before retrying to avoid duplicate entries.",true);
};
$("resetDemo").onclick=async()=>{
  if(config.mode!=="demo"||busy||refreshing||!store)return;
  if(!confirm("Delete all locally stored preview entries and custom saved meals?"))return;
  try{await store.reset();await refreshData();toast("Preview data cleared");}catch(e){toast(e.message,true);}
};
// Refresh cross-device reads when returning to the tab, but never overwrite an open editor.
let lastFocus=0;
document.addEventListener("visibilitychange",()=>{
  if(config.mode==="cloud"&&document.visibilityState==="visible"&&user&&store&&!busy&&!refreshing&&!$("editorDialog").open&&Date.now()-lastFocus>10000){
    lastFocus=Date.now();refreshData();
  }
});
boot().catch(e=>showAuthLoader("Could not start",e.message,true));
