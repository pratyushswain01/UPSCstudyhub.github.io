import { auth, authReady, onAuthStateChanged } from "/auth/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

const db = getFirestore(getApp());
const STORE_KEY = "upscgurukul:aspirant-roadmap:v1";
const tasks = [
 {group:"Getting started",key:"foundation",icon:"01",desc:"Know the examination before you collect books.",items:[
  ["Read the latest UPSC CSE notification","Understand eligibility, attempts, age limits and the rules for your target year.","https://upsc.gov.in/examinations/active-examinations"],
  ["Save the complete Prelims and Mains syllabus","Keep the official syllabus close and use it to filter every resource.","https://upsc.gov.in"],
  ["Explore recent previous-year papers","Read a few questions to understand the language and depth of the examination.","https://upsc.gov.in/examinations/previous-question-papers"],
  ["Understand the three stages","Know the role of Prelims, the written Mains examination and the Personality Test.","/beginners/"],
  ["Set a realistic weekly study routine","Protect regular study, practice, revision and rest time."]
 ]},
 {group:"NCERT foundation",key:"ncert",icon:"02",desc:"Build understanding before moving to dense reference books.",items:[
  ["Begin with NCERT Geography","Start with relevant physical and Indian geography chapters; use an atlas alongside.","https://ncert.nic.in/textbook.php"],
  ["Cover relevant History NCERT chapters","Build a broad timeline across ancient, medieval and modern history.","https://ncert.nic.in/textbook.php"],
  ["Read introductory Polity chapters","Understand the Constitution, institutions, rights and basic governance concepts.","https://ncert.nic.in/textbook.php"],
  ["Build basic Economy concepts","Understand growth, inflation, money, banking, budget and national income.","https://ncert.nic.in/textbook.php"],
  ["Revise NCERTs using active recall","Close the book, explain concepts in your own words and solve related questions."]
 ]},
 {group:"General Studies",key:"gs",icon:"03",desc:"Move from school-level concepts to a limited set of standard sources.",items:[
  ["Prepare Indian Polity from one standard source","Study constitutional provisions, Parliament, executive, judiciary and federalism."],
  ["Cover Modern Indian History","Use one concise reference alongside relevant NCERT chapters and PYQs."],
  ["Build physical and Indian Geography","Practise maps and understand processes instead of memorising isolated facts."],
  ["Study Economy systematically","Connect core concepts with the Budget, Economic Survey and current developments."],
  ["Cover Environment and Ecology","Understand ecosystems, biodiversity, climate change and environmental governance."],
  ["Prepare Science and Technology selectively","Focus on basic concepts and developments relevant to public policy and current affairs."],
  ["Start Ethics and Essay preparation","Read the syllabus, collect grounded examples and practise clear, balanced writing."]
 ]},
 {group:"Optional subject",key:"optional",icon:"04",desc:"Make an informed choice based on interest, syllabus and the work involved.",items:[
  ["Shortlist two or three optional subjects","Begin with subjects you can stay interested in over a long preparation cycle."],
  ["Read each complete optional syllabus","Compare scope, technical depth and the kind of answers expected.","https://upsc.gov.in"],
  ["Study recent optional previous-year papers","Look at question patterns and the depth of analysis required.","https://upsc.gov.in/examinations/previous-question-papers"],
  ["Try one sample topic from each shortlist","Use a standard book or lecture and attempt a short answer."],
  ["Choose your optional and plan its coverage","Check resource availability and revision time; your graduation subject is not compulsory."]
 ]},
 {group:"Current affairs",key:"current",icon:"05",desc:"Follow important issues and connect them to the syllabus.",items:[
  ["Choose one reliable newspaper","Read consistently rather than switching publications every few days."],
  ["Make issue-based current affairs notes","Capture context, causes, impact, challenges, government steps and a balanced way forward."],
  ["Connect news to static GS topics","Link developments to Polity, Economy, Environment, Society and International Relations."],
  ["Review current affairs once every week","Merge related notes and remove details that do not help answer syllabus questions."]
 ]},
 {group:"Prelims and CSAT",key:"prelims",icon:"06",desc:"Build objective-question skills steadily, not just near the examination.",items:[
  ["Solve topic-wise Prelims PYQs","Understand why each option is right or wrong; do not memorise answer keys alone."],
  ["Practise CSAT every week","Work on comprehension, reasoning and numeracy. CSAT is qualifying but needs preparation."],
  ["Start timed sectional tests","Review accuracy, elimination, time management and repeated mistakes."],
  ["Build a Prelims revision cycle","Revisit static subjects, current affairs, maps and your error notebook."]
 ]},
 {group:"Mains and answer writing",key:"mains",icon:"07",desc:"Learn to explain, analyse and write with structure.",items:[
  ["Understand the demand of Mains questions","Practise identifying directive words and the exact scope of a question."],
  ["Write short answers after topic completion","Focus on a clear introduction, organised body and relevant conclusion."],
  ["Build examples, case studies and data carefully","Use credible sources and avoid unsupported statistics."],
  ["Practise Essay and Ethics regularly","Develop balanced arguments, examples and practical solutions."]
 ]},
 {group:"Revision and exam readiness",key:"revision",icon:"08",desc:"Consolidate what you have studied and prepare for the next stage.",items:[
  ["Create a weekly revision slot","Revisit older topics before they fade from memory."],
  ["Maintain an error and doubt notebook","Record the reason for each mistake and the action needed to fix it."],
  ["Take full-length tests and analyse them","Use the analysis to change your study plan, not only to track a score."],
  ["Review your plan every month","Adjust targets to your actual progress, available time and official examination calendar."]
 ]}
];

const $ = id => document.getElementById(id);
const allTasks = tasks.flatMap(g=>g.items.map((item,i)=>({id:g.key+"-"+(i+1),group:g.key,title:item[0],detail:item[1],url:item[2]||""})));
let completed = new Set();
let profile = {};
let currentUser = null;
let cloudReady = false;
let saveTimer = null;
let expanded = new Set(["foundation","ncert"]);
let currentFilter = "all";

function readLocal(){try{return JSON.parse(localStorage.getItem(STORE_KEY)||"{}")}catch{return {}}}
function writeLocal(){localStorage.setItem(STORE_KEY,JSON.stringify({profile,completed:[...completed],updatedAt:new Date().toISOString()}))}
function toast(message,error=false){const el=$("toast");el.textContent=message;el.classList.toggle("error",error);el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2800)}
function setSync(message){$("syncStatus").textContent=message}
function readProfile(){return {targetYear:$("targetYear").value,dailyHours:$("dailyHours").value,prepStage:$("prepStage").value,studyLanguage:$("studyLanguage").value,optionalSubject:$("optionalSubject").value}}
function fillProfile(p={}){["targetYear","dailyHours","prepStage","studyLanguage","optionalSubject"].forEach(k=>{if(p[k]!=null && $(k)) $(k).value=p[k]})}
function updateStats(){
 const done=completed.size,total=allTasks.length,pct=Math.round(done/total*100);
 $("overallPercent").textContent=pct+"%";$("overallBar").style.width=pct+"%";
 $("completedCount").textContent=done+" of "+total+" steps";
 $("nextStepCount").textContent=String(total-done);
 $("targetLabel").textContent=profile.targetYear?"Target "+profile.targetYear:"Target not set";
 const now=new Date();const day=(now.getDay()+6)%7;const monday=new Date(now);monday.setDate(now.getDate()-day);monday.setHours(0,0,0,0);
 const recent=allTasks.filter(t=>completed.has(t.id)).length;
 $("doneThisWeek").textContent=recent;
 $("profileStatus").textContent=profile.targetYear?"Plan saved":"Not set up";
}
function renderGroups(){
 const root=$("taskGroups");root.innerHTML="";
 const visible=tasks.filter(g=>currentFilter==="all"||g.key===currentFilter);
 visible.forEach(g=>{
  const items=g.items.map((item,i)=>({id:g.key+"-"+(i+1),title:item[0],detail:item[1],url:item[2]||""}));
  const done=items.filter(x=>completed.has(x.id)).length;
  const article=document.createElement("article");article.className="task-group";
  const head=document.createElement("div");head.className="group-head";head.setAttribute("role","button");head.setAttribute("tabindex","0");head.setAttribute("aria-expanded",String(expanded.has(g.key)));
  const left=document.createElement("div");left.className="group-title";
  const icon=document.createElement("span");icon.className="group-icon";icon.textContent=g.icon;
  const textBox=document.createElement("div");const title=document.createElement("h3");title.textContent=g.group;const desc=document.createElement("p");desc.textContent=g.desc;textBox.append(title,desc);left.append(icon,textBox);
  const progress=document.createElement("div");progress.className="group-progress";const track=document.createElement("span");track.className="mini-track";const fill=document.createElement("span");fill.style.width=(done/items.length*100)+"%";track.append(fill);const count=document.createElement("span");count.textContent=done+"/"+items.length;const toggle=document.createElement("button");toggle.className="group-toggle";toggle.type="button";toggle.setAttribute("aria-label",expanded.has(g.key)?"Collapse "+g.group:"Expand "+g.group);toggle.textContent=expanded.has(g.key)?"−":"+";progress.append(track,count,toggle);head.append(left,progress);
  const list=document.createElement("div");list.className="task-list";list.hidden=!expanded.has(g.key);
  items.forEach(item=>{
   const row=document.createElement("div");row.className="task-row";
   const check=document.createElement("input");check.type="checkbox";check.className="task-check";check.checked=completed.has(item.id);check.setAttribute("aria-label","Mark "+item.title+" complete");
   check.addEventListener("change",()=>{if(check.checked)completed.add(item.id);else completed.delete(item.id);writeLocal();renderGroups();updateStats();scheduleSave()});
   const copy=document.createElement("div");copy.className="task-copy"+(check.checked?" done":"");const b=document.createElement("b");b.textContent=item.title;const p=document.createElement("p");p.textContent=item.detail;copy.append(b,p);row.append(check,copy);
   if(item.url){const a=document.createElement("a");a.className="task-resource";a.href=item.url;a.target=item.url.startsWith("http")?"_blank":"_self";if(a.target==="_blank")a.rel="noopener";a.textContent="Open resource ↗";row.append(a)}
   list.append(row);
  });
  const flip=()=>{if(expanded.has(g.key))expanded.delete(g.key);else expanded.add(g.key);renderGroups()};
  head.addEventListener("click",e=>{if(e.target.closest("button")||e.target===head||e.target.closest(".group-title")||e.target.closest(".group-progress"))flip()});
  head.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();flip()}});
  article.append(head,list);root.append(article);
 });
 if(!visible.length)root.innerHTML='<div class="empty-state">No stages match this filter.</div>';
}
function scheduleSave(){if(!currentUser||!cloudReady){setSync("Saved on this device. Sign in to sync across devices.");return}clearTimeout(saveTimer);setSync("Saving your progress…");saveTimer=setTimeout(saveCloud,650)}
async function saveCloud(){
 if(!currentUser||!cloudReady)return;
 try{
  const ref=doc(db,"users",currentUser.uid,"progress","main");
  await setDoc(ref,{roadmapProfile:profile,roadmapTaskIds:[...completed],roadmapUpdatedAt:serverTimestamp(),roadmapSchemaVersion:1},{merge:true});
  setSync("Synced to your UPSC Gurukul account");
 }catch(error){console.error("[Roadmap] Firestore save failed:",error);setSync("Saved on this device. Cloud sync needs a Firestore permission check.");}
}
async function loadCloud(user){
 currentUser=user;cloudReady=false;
 if(!user){const local=readLocal();profile=local.profile||{};completed=new Set(local.completed||[]);fillProfile(profile);setSync("Sign in to sync your roadmap across devices.");$("accountLabel").textContent="Guest view · Sign in";$("accountArea").classList.add("guest");renderGroups();updateStats();return}
 $("accountLabel").textContent=user.displayName||user.email||"Signed in";$("accountArea").classList.remove("guest");setSync("Loading your saved roadmap…");
 try{
  const ref=doc(db,"users",user.uid,"preparation","roadmap");const snap=await getDoc(ref);
  const local=readLocal();
  if(snap.exists()){
   const data=snap.data();profile=data.roadmapProfile||{};completed=new Set(data.roadmapTaskIds||[]);
  }else{profile=local.profile||{};completed=new Set(local.completed||[])}
  fillProfile(profile);writeLocal();cloudReady=true;setSync("Synced to your UPSC Gurukul account");
 }catch(error){
  console.error("[Roadmap] Firestore read failed:",error);const local=readLocal();profile=local.profile||{};completed=new Set(local.completed||[]);fillProfile(profile);setSync("Local progress loaded. Cloud sync needs a Firestore permission check.");
 }
 renderGroups();updateStats();
}
$("profileForm").addEventListener("submit",async e=>{
 e.preventDefault();profile=readProfile();writeLocal();updateStats();$("profileMessage").textContent="Your preparation details have been saved.";scheduleSave();toast("Your plan has been saved.");
});
$("stageFilter").addEventListener("change",e=>{currentFilter=e.target.value;renderGroups()});
$("accountArea").addEventListener("click",()=>{if(!currentUser)window.location.href="/login.html"});
window.addEventListener("online",()=>{if(currentUser&&cloudReady)scheduleSave()});
window.addEventListener("beforeunload",()=>{if(saveTimer&&currentUser&&cloudReady){clearTimeout(saveTimer)}});
const local=readLocal();profile=local.profile||{};completed=new Set(local.completed||[]);fillProfile(profile);renderGroups();updateStats();
authReady.then(()=>onAuthStateChanged(auth,user=>loadCloud(user))).catch(error=>{console.error("[Roadmap] Auth unavailable:",error);loadCloud(null)});
