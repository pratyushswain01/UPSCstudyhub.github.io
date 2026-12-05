import { watchUser } from "/auth/firebase-auth.js";
import { getFirestore, collection, doc, getDoc, getDocs, setDoc, deleteDoc, serverTimestamp, query, orderBy } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

const db = getFirestore(getApp());
const $ = id => document.getElementById(id);
const MOODS = ["Happy","Focused","Motivated","Calm","Tired","Stressed"];
const MOOD_EMOJI = {Happy:"ðŸ˜Š",Focused:"ðŸŽ¯",Motivated:"ðŸ”¥",Calm:"ðŸŒ¿",Tired:"ðŸ›ï¸",Stressed:"â˜ï¸"};
const state = { user:null, entries:new Map(), selectedDate:localDateKey(new Date()), calendarDate:new Date(), mood:"", autosave:true, timer:null, activeTab:"today", loading:false };

function localDateKey(d){const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,"0"),day=String(d.getDate()).padStart(2,"0");return `${y}-${m}-${day}`;}
function dateFromKey(key){const [y,m,d]=key.split("-").map(Number);return new Date(y,m-1,d);}
function prettyDate(key){return dateFromKey(key).toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"});}
function monthKey(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;}
function showToast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2600);}
function setSaveMessage(msg){$("saveMessage").textContent=msg;}
function entryRef(date){return doc(db,"users",state.user.uid,"journalEntries",date);}
function cleanHtml(html){
  const parsed=new DOMParser().parseFromString(html,"text/html");
  const allowed=new Set(["P","BR","B","STRONG","I","EM","U","UL","OL","LI","H2","H3","BLOCKQUOTE","A"]);
  const walk=node=>{[...node.childNodes].forEach(child=>{if(child.nodeType===1){if(!allowed.has(child.tagName)){child.replaceWith(...child.childNodes);return;}[...child.attributes].forEach(a=>{if(child.tagName!=="A"||a.name!=="href")child.removeAttribute(a.name);});if(child.tagName==="A"){const href=child.getAttribute("href")||"";if(!/^https?:\/\//i.test(href))child.removeAttribute("href");else{child.setAttribute("target","_blank");child.setAttribute("rel","noopener noreferrer");}}walk(child);}else if(child.nodeType!==3){child.remove();}});};
  walk(parsed.body);return parsed.body.innerHTML;
}
function plainText(html){const el=document.createElement("div");el.innerHTML=cleanHtml(html||"");return (el.textContent||"").trim();}
function setMood(mood){state.mood=mood;$("moodOptions").querySelectorAll(".mood").forEach(b=>b.classList.toggle("selected",b.dataset.mood===mood));$("moodHint").textContent=mood?`Feeling ${mood.toLowerCase()}`:"Choose how you feel";}
function setEditor(entry){
  $("journalEditor").innerHTML=entry?.html?cleanHtml(entry.html):"";
  setMood(entry?.mood||"");
  $("entryStatus").innerHTML=entry?'<i></i> Saved Entry':'<i></i> New Entry';
  $("deleteToday").classList.toggle("hidden",!entry);
  $("todayDate").textContent=prettyDate(state.selectedDate);
  setSaveMessage(entry?"Saved to your private journal.":"Your journal is private to your account.");
}
async function loadEntry(date){
  state.selectedDate=date;$("todayDate").textContent=prettyDate(date);setSaveMessage("Loading entryâ€¦");
  try{const snap=await getDoc(entryRef(date));const entry=snap.exists()?{id:date,...snap.data()}:null;if(entry)state.entries.set(date,entry);else state.entries.delete(date);setEditor(entry);renderCalendar();renderStats();}
  catch(e){console.error(e);setSaveMessage("Could not load this entry. Check your connection.");showToast("Unable to load journal entry.");}
}
function currentPayload(){
  const html=cleanHtml($("journalEditor").innerHTML);
  return {date:state.selectedDate,html,text:plainText(html),mood:state.mood||"",updatedAt:serverTimestamp()};
}
async function saveEntry({quiet=false}={}){
  if(!state.user)return;
  const payload=currentPayload();
  if(!payload.text&&!payload.mood){if(!quiet)showToast("Write something or choose a mood before saving.");return;}
  try{
    if(!quiet)setSaveMessage("Saving securelyâ€¦");
    await setDoc(entryRef(state.selectedDate),{...payload,createdAt:state.entries.get(state.selectedDate)?.createdAt||serverTimestamp()},{merge:true});
    const local={...payload,updatedAt:new Date(),createdAt:state.entries.get(state.selectedDate)?.createdAt||new Date()};
    state.entries.set(state.selectedDate,local);
    $("entryStatus").innerHTML='<i></i> Saved Entry';$("deleteToday").classList.remove("hidden");
    setSaveMessage("All changes saved.");renderCalendar();renderStats();
    if(!quiet)showToast("Journal entry saved.");
  }catch(e){console.error("[Journal] save failed",e);setSaveMessage("Save failed. Your text is still on this page.");showToast("Could not save. Please retry.");}
}
function scheduleAutosave(){if(!state.autosave||!state.user)return;clearTimeout(state.timer);setSaveMessage("Unsaved changesâ€¦");state.timer=setTimeout(()=>saveEntry({quiet:true}),1100);}
async function refreshEntries(){
  try{
    const q=query(collection(db,"users",state.user.uid,"journalEntries"),orderBy("date","desc"));
    const snap=await getDocs(q);state.entries.clear();snap.forEach(d=>state.entries.set(d.id,{id:d.id,...d.data()}));
    renderEntries();renderCalendar();renderStats();
  }catch(e){console.error("[Journal] list failed",e);$("entriesList").innerHTML='<div class="empty-state">Your entries could not be loaded. Please refresh and try again.</div>';}
}
function renderEntries(filter=""){
  const list=$("entriesList");const items=[...state.entries.values()].sort((a,b)=>b.id.localeCompare(a.id)).filter(e=>!filter||`${e.text||plainText(e.html)} ${e.mood||""} ${e.id}`.toLowerCase().includes(filter.toLowerCase()));
  if(!items.length){list.innerHTML='<div class="empty-state">No matching entries yet. Start with todayâ€™s page.</div>';return;}
  list.innerHTML=items.map(e=>{const d=dateFromKey(e.id);const excerpt=(e.text||plainText(e.html)||"Mood recorded").slice(0,130);return `<article class="entry-item"><div class="entry-date"><strong>${d.getDate()}</strong><span>${d.toLocaleDateString("en",{month:"short"})}</span></div><div class="entry-preview"><strong>${prettyDate(e.id)}</strong><p>${escapeHtml(excerpt)}</p></div><span class="entry-mood">${e.mood?MOOD_EMOJI[e.mood]+" "+e.mood:""}</span><button class="entry-open" data-open-date="${e.id}">Open</button></article>`;}).join("");
  list.querySelectorAll("[data-open-date]").forEach(b=>b.addEventListener("click",()=>{switchTab("today");loadEntry(b.dataset.openDate);}));
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function renderCalendar(){
  const d=state.calendarDate;const y=d.getFullYear(),m=d.getMonth();$("calendarTitle").textContent=d.toLocaleDateString("en-IN",{month:"long",year:"numeric"});
  const first=new Date(y,m,1),start=first.getDay(),days=new Date(y,m+1,0).getDate(),prevDays=new Date(y,m,0).getDate();const cells=[];
  for(let i=0;i<42;i++){let day,dt,other=false;if(i<start){day=prevDays-start+i+1;dt=new Date(y,m-1,day);other=true;}else if(i>=start+days){day=i-start-days+1;dt=new Date(y,m+1,day);other=true;}else{day=i-start+1;dt=new Date(y,m,day);}
    const key=localDateKey(dt),has=state.entries.has(key),today=key===localDateKey(new Date()),selected=key===state.selectedDate;
    cells.push(`<button class="day${other?" other":""}${has?" has-entry":""}${today?" today":""}${selected?" selected":""}" data-date="${key}" aria-label="${prettyDate(key)}${has?", entry saved":""}">${day}</button>`);
  }
  $("calendarDays").innerHTML=cells.join("");$("calendarDays").querySelectorAll("[data-date]").forEach(b=>b.addEventListener("click",()=>{switchTab("today");loadEntry(b.dataset.date);}));
}
function currentStreak(){
  const set=new Set(state.entries.keys());let cursor=new Date();let key=localDateKey(cursor);
  if(!set.has(key)){cursor.setDate(cursor.getDate()-1);key=localDateKey(cursor);if(!set.has(key))return 0;}
  let n=0;while(set.has(localDateKey(cursor))){n++;cursor.setDate(cursor.getDate()-1);}return n;
}
function renderStats(){
  const now=new Date(),mk=monthKey(now),monthly=[...state.entries.values()].filter(e=>e.id.startsWith(mk)),moods=monthly.map(e=>e.mood).filter(Boolean),streak=currentStreak();
  $("streakNumber").innerHTML=`${streak} <small>Days</small>`;$("streakCaption").textContent=streak?"Keep your reflection habit alive!":"Start your journaling journey today.";
  $("statEntries").textContent=monthly.length;$("statStreak").textContent=`${streak} days`;$("statTotal").textContent=state.entries.size;
  $("monthEntries").textContent=monthly.length;$("monthStreak").textContent=`${streak} Days`;$("monthMoods").textContent=new Set(moods).size;
  const counts={};moods.forEach(m=>counts[m]=(counts[m]||0)+1);
  const sorted=Object.entries(counts).sort((a,b)=>b[1]-a[1]);
  $("moodBreakdown").innerHTML=sorted.length?sorted.map(([m,n])=>`<div class="mood-line"><span>${MOOD_EMOJI[m]} ${m}</span><div class="bar"><i style="width:${Math.round(n/monthly.length*100)}%"></i></div><b>${n}</b></div>`).join(""):"No mood data yet.";
  $("consistencyText").textContent=state.entries.size?`You have saved ${state.entries.size} ${state.entries.size===1?"entry":"entries"} so far. Your current streak is ${streak} ${streak===1?"day":"days"}. Keep showing up for yourself, one day at a time.`:"Save your first entry to begin your journal journey.";
}
function switchTab(tab){\n  if(tab==="articles")renderArticles();
  state.activeTab=tab;document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id===`view-${tab}`));
  if(tab==="entries")renderEntries($("searchInput").value);if(tab==="insights")renderStats();
}
function exportJournal(){
  const data=[...state.entries.values()].sort((a,b)=>a.id.localeCompare(b.id)).map(e=>({date:e.id,text:e.text||plainText(e.html),html:cleanHtml(e.html||""),mood:e.mood||""}));
  const blob=new Blob([JSON.stringify({product:"UPSC Gurukul Daily Journal",exportedAt:new Date().toISOString(),entries:data},null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`upsc-gurukul-journal-${localDateKey(new Date())}.json`;a.click();URL.revokeObjectURL(url);showToast("Journal backup downloaded.");
}
function insertPrompt(prompt){const editor=$("journalEditor");editor.focus();document.execCommand("insertText",false,`${prompt}\n`);scheduleAutosave();}
function setup(){
  document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.tab)));
  $("saveBtn").addEventListener("click",()=>saveEntry());
  $("journalEditor").addEventListener("input",scheduleAutosave);
  $("moodOptions").querySelectorAll(".mood").forEach(b=>b.addEventListener("click",()=>{setMood(b.dataset.mood);scheduleAutosave();}));
  document.querySelectorAll("[data-prompt]").forEach(b=>b.addEventListener("click",()=>insertPrompt(b.dataset.prompt)));
  document.querySelectorAll("[data-command]").forEach(b=>b.addEventListener("click",()=>{const cmd=b.dataset.command;if(cmd==="createLink"){const url=prompt("Enter a link (https://â€¦)");if(url&&/^https?:\/\//i.test(url))document.execCommand(cmd,false,url);}else document.execCommand(cmd,false,null);$("journalEditor").focus();scheduleAutosave();}));
  $("blockFormat").addEventListener("change",e=>{document.execCommand("formatBlock",false,e.target.value);$("journalEditor").focus();scheduleAutosave();});
  $("quoteBtn").addEventListener("click",()=>{document.execCommand("formatBlock",false,"blockquote");$("journalEditor").focus();scheduleAutosave();});
  $("expandEditor").addEventListener("click",()=>{$("journalEditor").classList.toggle("editor-fullscreen");document.body.classList.toggle("no-scroll");});
  $("prevMonth").addEventListener("click",()=>{state.calendarDate.setMonth(state.calendarDate.getMonth()-1);renderCalendar();});
  $("nextMonth").addEventListener("click",()=>{state.calendarDate.setMonth(state.calendarDate.getMonth()+1);renderCalendar();});
  $("deleteToday").addEventListener("click",async()=>{if(!state.entries.has(state.selectedDate)||!confirm(`Permanently delete your journal entry for ${prettyDate(state.selectedDate)}?`))return;try{await deleteDoc(entryRef(state.selectedDate));state.entries.delete(state.selectedDate);setEditor(null);$("journalEditor").innerHTML="";renderCalendar();renderStats();showToast("Entry deleted.");}catch(e){console.error(e);showToast("Could not delete entry.");}});
  $("newEntryBtn").addEventListener("click",()=>{switchTab("today");loadEntry(localDateKey(new Date()));});
  $("exportBtn").addEventListener("click",exportJournal);$("settingsExport").addEventListener("click",exportJournal);
  $("searchToggle").addEventListener("click",()=>{$("searchPanel").classList.toggle("hidden");$("searchInput").focus();});
  $("clearSearch").addEventListener("click",()=>{$("searchInput").value="";renderEntries();});
  $("searchInput").addEventListener("input",e=>{switchTab("entries");renderEntries(e.target.value);});
  $("autosaveToggle").addEventListener("change",e=>{state.autosave=e.target.checked;showToast(state.autosave?"Autosave enabled.":"Autosave disabled.");});
}
setup();
$("todayDate").textContent=prettyDate(state.selectedDate);
watchUser(async user=>{
  if(!user){$("authGate").classList.remove("hidden");return;}
  state.user=user;$("authGate").classList.add("hidden");loadArticleProgress();renderArticles();
  $("userChip").textContent=(user.displayName||user.email||"UG").trim().slice(0,2).toUpperCase();
  await refreshEntries();await loadEntry(state.selectedDate);
});


