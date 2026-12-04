import { auth, authReady, onAuthStateChanged } from "/auth/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

const db = getFirestore(getApp());
const LOCAL_KEY = "ug-beginners-syllabus-v1";
const papers = [
 {id:"prelims-gs",title:"Prelims · General Studies Paper I",kind:"Merit for screening",topics:[
  "Current events of national and international importance",
  "History of India and Indian National Movement",
  "Indian and World Geography — physical, social and economic geography of India and the world",
  "Indian Polity and Governance — Constitution, political system, Panchayati Raj, public policy, rights issues",
  "Economic and Social Development — sustainable development, poverty, inclusion, demographics, social sector initiatives",
  "General issues on Environmental Ecology, Biodiversity and Climate Change",
  "General Science"
 ]},
 {id:"prelims-csat",title:"Prelims · General Studies Paper II (CSAT)",kind:"Qualifying · minimum 33%",topics:[
  "Comprehension",
  "Interpersonal skills including communication skills",
  "Logical reasoning and analytical ability",
  "Decision-making and problem-solving",
  "General mental ability",
  "Basic numeracy — numbers and their relations, orders of magnitude (Class X level)",
  "Data interpretation — charts, graphs, tables, data sufficiency (Class X level)"
 ]},
 {id:"mains-essay",title:"Mains · Essay",kind:"Merit paper",topics:[
  "Understand the essay topic and define its central idea",
  "Develop a logical structure and coherent progression",
  "Build balanced arguments with relevant examples",
  "Practise introductions, transitions and conclusions",
  "Write essays on a range of social, political, economic, ethical and philosophical themes"
 ]},
 {id:"mains-gs1",title:"Mains · General Studies I",kind:"Indian Heritage and Culture · History · Geography · Society",topics:[
  "Indian culture — salient aspects of Art Forms, Literature and Architecture from ancient to modern times",
  "Modern Indian history — significant events, personalities and issues from the middle of the eighteenth century to the present",
  "The Freedom Struggle — various stages and important contributors/contributions from different parts of the country",
  "Post-independence consolidation and reorganisation within the country",
  "History of the world — events, forms and effects on society since the eighteenth century",
  "Salient features of Indian Society and diversity of India",
  "Role of women and women’s organisations; population and associated issues; poverty and developmental issues; urbanisation, problems and remedies",
  "Effects of globalisation on Indian society",
  "Social empowerment, communalism, regionalism and secularism",
  "Salient features of the world’s physical geography",
  "Distribution of key natural resources across the world, including South Asia and the Indian subcontinent",
  "Factors responsible for the location of primary, secondary and tertiary sector industries",
  "Important geophysical phenomena — earthquakes, tsunami, volcanic activity, cyclones; geographical features and changes in critical geographical features"
 ]},
 {id:"mains-gs2",title:"Mains · General Studies II",kind:"Governance · Constitution · Polity · Social Justice · International Relations",topics:[
  "Indian Constitution — historical underpinnings, evolution, features, amendments, significant provisions and basic structure",
  "Functions and responsibilities of the Union and the States; federal structure; devolution of powers and finances",
  "Separation of powers; dispute redressal mechanisms and institutions",
  "Comparison of the Indian constitutional scheme with that of other countries",
  "Parliament and State Legislatures — structure, functioning, conduct of business, powers and privileges",
  "Structure, organisation and functioning of the Executive and the Judiciary; Ministries and Departments",
  "Representation of the People’s Act; appointment to constitutional posts and powers, functions and responsibilities",
  "Statutory, regulatory and various quasi-judicial bodies",
  "Government policies and interventions for development; issues arising out of their design and implementation",
  "Development processes and the role of NGOs, SHGs, groups, associations, donors, charities and institutional stakeholders",
  "Welfare schemes for vulnerable sections; mechanisms, laws, institutions and bodies constituted for their protection and betterment",
  "Issues relating to development and management of social sector/services — health, education and human resources",
  "Issues relating to poverty and hunger",
  "Important aspects of governance, transparency and accountability; e-governance applications, models, successes, limitations and potential",
  "Citizens charters, transparency and accountability; institutional and other measures",
  "Role of civil services in a democracy",
  "India and its neighbourhood — relations",
  "Bilateral, regional and global groupings and agreements involving India and/or affecting India’s interests",
  "Effect of policies and politics of developed and developing countries on India’s interests; Indian diaspora",
  "Important international institutions, agencies and fora — structure and mandate"
 ]},
 {id:"mains-gs3",title:"Mains · General Studies III",kind:"Technology · Economy · Biodiversity · Environment · Security · Disaster Management",topics:[
  "Indian Economy and issues relating to planning, mobilisation of resources, growth, development and employment",
  "Inclusive growth and issues arising from it",
  "Government budgeting",
  "Major crops and cropping patterns; irrigation systems; storage, transport and marketing of agricultural produce",
  "E-technology in the aid of farmers; issues related to direct and indirect farm subsidies and minimum support prices",
  "Public Distribution System — objectives, functioning, limitations, revamping; buffer stocks and food security",
  "Technology missions; economics of animal-rearing; food processing and related industries",
  "Land reforms in India",
  "Effects of liberalisation on the economy; changes in industrial policy and their effects on industrial growth",
  "Infrastructure — energy, ports, roads, airports, railways and more",
  "Investment models",
  "Science and Technology — developments and applications in everyday life",
  "Achievements of Indians in science and technology; indigenisation of technology and developing new technology",
  "Awareness in the fields of IT, Space, Computers, robotics, nanotechnology, biotechnology and issues relating to intellectual property rights",
  "Conservation, environmental pollution and degradation, environmental impact assessment",
  "Disaster and disaster management",
  "Linkages between development and spread of extremism",
  "Role of external state and non-state actors in creating challenges to internal security",
  "Communication networks, media and social networking sites; cyber security; money-laundering and its prevention",
  "Security challenges and their management in border areas; linkages of organised crime with terrorism",
  "Various security forces and agencies and their mandate"
 ]},
 {id:"mains-gs4",title:"Mains · General Studies IV",kind:"Ethics · Integrity · Aptitude",topics:[
  "Ethics and Human Interface — essence, determinants and consequences of ethics in human actions",
  "Dimensions of ethics; ethics in private and public relationships",
  "Human Values — lessons from the lives and teachings of great leaders, reformers and administrators",
  "Role of family, society and educational institutions in inculcating values",
  "Attitude — content, structure, function; influence and relation with thought and behaviour",
  "Moral and political attitudes; social influence and persuasion",
  "Aptitude and foundational values for Civil Service — integrity, impartiality, non-partisanship, objectivity, dedication to public service, empathy, tolerance and compassion",
  "Emotional intelligence — concepts and their utilities in administration and governance",
  "Contributions of moral thinkers and philosophers from India and the world",
  "Public/Civil Service Values and Ethics in Public Administration — status and problems",
  "Ethical concerns and dilemmas in government and private institutions",
  "Laws, rules, regulations and conscience as sources of ethical guidance",
  "Accountability and ethical governance; strengthening of ethical and moral values in governance",
  "Ethical issues in international relations and funding; corporate governance",
  "Probity in Governance — concept of public service; philosophical basis of governance and probity",
  "Information sharing and transparency in government; Right to Information; codes of ethics and conduct",
  "Citizen charters, work culture, quality of service delivery, utilisation of public funds and challenges of corruption",
  "Case studies on the above issues"
 ]},
 {id:"mains-language",title:"Mains · Indian Language Paper (Paper A)",kind:"Qualifying · language selected from the Eighth Schedule (exemptions as per notice)",topics:[
  "Comprehension of given passages",
  "Precis writing",
  "Usage and vocabulary",
  "Short essays",
  "Translation from English to the Indian language and vice versa"
 ]},
 {id:"mains-english",title:"Mains · English Paper (Paper B)",kind:"Qualifying",topics:[
  "Comprehension of given passages",
  "Precis writing",
  "Usage and vocabulary",
  "Short essays"
 ]},
 {id:"personality",title:"Personality Test / Interview",kind:"Final stage · not a written syllabus checklist",topics:[
  "Know your Detailed Application Form (DAF) and background honestly",
  "Understand your home state, district, education and interests",
  "Follow important national and international developments",
  "Practise clear, balanced and evidence-based expression",
  "Develop the habit of listening carefully and answering the question asked",
  "Reflect on public service values, judgement and ethical dilemmas"
 ]}
];

const $ = id => document.getElementById(id);
const root = $("syllabusPapers");
if (!root) throw new Error("Syllabus tracker container not found.");
let completed = new Set();
let optional = {subject:"",paperOne:[],paperTwo:[]};
let user = null;
let cloudReady = false;
let saveTimer = null;
let expanded = new Set(["prelims-gs","prelims-csat"]);
let filter = "all";
let query = "";

function localRead(){try{return JSON.parse(localStorage.getItem(LOCAL_KEY)||"{}")}catch{return {}}}
function localWrite(){
 try{localStorage.setItem(LOCAL_KEY,JSON.stringify({completed:[...completed],optional,updatedAt:new Date().toISOString()}))}
 catch(e){console.warn("[Syllabus] Local save unavailable",e)}
}
function setStatus(message){const el=$("syllabusSync");if(el)el.textContent=message}
function optionalPapers(){
 const make=(paper,idx)=>({id:"optional-"+idx,title:"Optional · "+optional.subject+" · Paper "+(idx===1?"I":"II"),kind:"Custom topic headings · verify against the official subject syllabus",topics:paper.map((t,i)=>({id:"optional-"+idx+"-"+i,title:t}))});
 return optional.subject?[make(optional.paperOne,1),make(optional.paperTwo,2)]:[];
}
function normalisePaper(p){
 return p.topics.map((t,i)=>typeof t==="string"?{id:p.id+"-"+i,title:t}:t);
}
function allRows(){return [...papers,...optionalPapers()].flatMap(p=>normalisePaper(p).map(t=>({...t,paperId:p.id,paperTitle:p.title,kind:p.kind})))}
function updateStats(){
 const rows=allRows(),done=rows.filter(t=>completed.has(t.id)).length,total=rows.length,pct=total?Math.round(done/total*100):0;
 $("syllabusDone").textContent=done;
 $("syllabusTotal").textContent=total;
 $("syllabusPercent").textContent=pct+"%";
 $("syllabusProgressBar").style.width=pct+"%";
}
function render(){
 const all=[...papers,...optionalPapers()];
 const terms=query.trim().toLowerCase();
 const visible=all.map(p=>{
  const topics=normalisePaper(p).filter(t=>{
   const isDone=completed.has(t.id);
   return (filter==="all"||(filter==="done"&&isDone)||(filter==="pending"&&!isDone))&&(!terms||(t.title+" "+p.title+" "+p.kind).toLowerCase().includes(terms));
  });
  return {...p,topics};
 }).filter(p=>p.topics.length);
 root.innerHTML="";
 if(!visible.length){root.innerHTML='<div class="syllabus-empty">No topics match this search or filter. Try another keyword or switch to “All topics”.</div>';updateStats();return}
 visible.forEach(p=>{
  const allTopics=normalisePaper(p),done=allTopics.filter(t=>completed.has(t.id)).length,pct=allTopics.length?Math.round(done/allTopics.length*100):0;
  const details=document.createElement("details");details.className="syllabus-paper";details.open=expanded.has(p.id);
  details.addEventListener("toggle",()=>{if(details.open)expanded.add(p.id);else expanded.delete(p.id)});
  const summary=document.createElement("summary");
  const copy=document.createElement("div");copy.style.minWidth="0";
  const title=document.createElement("div");title.className="syllabus-paper-title";title.textContent=p.title;
  const meta=document.createElement("div");meta.className="syllabus-paper-meta";meta.textContent=p.kind;
  copy.append(title,meta);
  const count=document.createElement("span");count.className="syllabus-paper-count";count.textContent=done+"/"+allTopics.length+" · "+pct+"%";
  summary.append(copy,count);
  const bar=document.createElement("div");bar.className="syllabus-paper-progress";const fill=document.createElement("span");fill.style.width=pct+"%";bar.append(fill);
  const list=document.createElement("div");list.className="syllabus-topic-list";
  p.topics.forEach(t=>{
   const row=document.createElement("label");row.className="syllabus-topic"+(completed.has(t.id)?" is-done":"");
   const check=document.createElement("input");check.type="checkbox";check.checked=completed.has(t.id);check.setAttribute("aria-label","Mark complete: "+t.title);
   const text=document.createElement("span");text.textContent=t.title;
   check.addEventListener("change",()=>{if(check.checked)completed.add(t.id);else completed.delete(t.id);localWrite();render();scheduleSave()});
   row.append(check,text);list.append(row);
  });
  details.append(summary,bar,list);root.append(details);
 });
 updateStats();
}
function scheduleSave(){
 localWrite();
 if(!user||!cloudReady){setStatus("Saved on this device · Sign in to sync across devices");return}
 clearTimeout(saveTimer);setStatus("Saving to your account…");saveTimer=setTimeout(saveCloud,550);
}
async function saveCloud(){
 if(!user||!cloudReady)return;
 try{
  const ref=doc(db,"users",user.uid,"progress","main");
  await setDoc(ref,{beginnerSyllabusV1:{completedIds:[...completed],optional,updatedAt:serverTimestamp()}},{merge:true});
  setStatus("Synced to your UPSC Gurukul account");
 }catch(error){console.error("[Syllabus] Cloud save failed",error);setStatus("Saved on this device · Cloud permission check needed")}
}
function applyState(data){
 if(!data)return;
 if(Array.isArray(data.completedIds))completed=new Set(data.completedIds);
 if(data.optional&&typeof data.optional==="object")optional={subject:String(data.optional.subject||""),paperOne:Array.isArray(data.optional.paperOne)?data.optional.paperOne:[],paperTwo:Array.isArray(data.optional.paperTwo)?data.optional.paperTwo:[]};
}
async function syncUser(nextUser){
 user=nextUser;cloudReady=false;
 if(!user){setStatus("Saved on this device · Sign in to sync across devices");return}
 setStatus("Loading account progress…");
 try{
  const ref=doc(db,"users",user.uid,"progress","main"),snap=await getDoc(ref);
  if(snap.exists()&&snap.data().beginnerSyllabusV1)applyState(snap.data().beginnerSyllabusV1);
  cloudReady=true;localWrite();setStatus("Synced to your UPSC Gurukul account");
 }catch(error){console.warn("[Syllabus] Cloud read unavailable",error);setStatus("Local progress loaded · Cloud permission check needed")}
 if(optional.subject)$("optionalSubject").value=optional.subject;
 $("optionalPaperOne").value=optional.paperOne.join("\n");
 $("optionalPaperTwo").value=optional.paperTwo.join("\n");
 render();
}
$("syllabusSearch").addEventListener("input",e=>{query=e.target.value;render()});
$("syllabusFilter").addEventListener("change",e=>{filter=e.target.value;render()});
$("syllabusExpand").addEventListener("click",()=>{
 const all=[...papers,...optionalPapers()];
 const allOpen=all.every(p=>expanded.has(p.id));
 expanded=allOpen?new Set():new Set(all.map(p=>p.id));
 render();$("syllabusExpand").textContent=allOpen?"Expand all":"Collapse all";
});
$("syllabusClear").addEventListener("click",()=>{
 if(!window.confirm("Clear all completed syllabus topics on this tracker? This does not change your beginner checklist or study roadmap."))return;
 completed.clear();scheduleSave();render();setStatus("Tracker cleared");
});
$("saveOptionalTopics").addEventListener("click",()=>{
 const subject=$("optionalSubject").value;
 if(!subject){$("optionalSubject").focus();toast("Choose your optional subject first.");return}
 const parse=id=>$(id).value.split("\n").map(x=>x.trim()).filter(Boolean);
 const previousIds=new Set([...optionalPapers()].flatMap(p=>normalisePaper(p).map(t=>t.id)));
 const next={subject,paperOne:parse("optionalPaperOne"),paperTwo:parse("optionalPaperTwo")};
 const nextIds=new Set([1,2].flatMap((n)=> (n===1?next.paperOne:next.paperTwo).map((_,i)=>"optional-"+n+"-"+i)));
 previousIds.forEach(id=>{if(!nextIds.has(id))completed.delete(id)});
 optional=next;localWrite();render();scheduleSave();toast("Your optional syllabus has been saved.");
});
const local=localRead();applyState(local);if(optional.subject)$("optionalSubject").value=optional.subject;
$("optionalPaperOne").value=optional.paperOne.join("\n");$("optionalPaperTwo").value=optional.paperTwo.join("\n");
render();
authReady.then(()=>onAuthStateChanged(auth,syncUser)).catch(error=>{console.warn("[Syllabus] Auth unavailable",error);setStatus("Saved on this device · Account sync unavailable")});
window.addEventListener("online",()=>{if(user&&cloudReady)scheduleSave()});
window.addEventListener("pagehide",()=>{if(saveTimer){clearTimeout(saveTimer);saveCloud()}});
function toast(message){
 let el=document.getElementById("syllabusToast");
 if(!el){el=document.createElement("div");el.id="syllabusToast";el.setAttribute("role","status");Object.assign(el.style,{position:"fixed",bottom:"22px",left:"50%",transform:"translateX(-50%)",zIndex:"99",background:"#203b2d",color:"#fff",padding:"11px 17px",borderRadius:"999px",font:"12px DM Sans, sans-serif",boxShadow:"0 8px 28px #0002"});document.body.append(el)}
 el.textContent=message;el.hidden=false;clearTimeout(el._hide);el._hide=setTimeout(()=>el.hidden=true,2300);
}
