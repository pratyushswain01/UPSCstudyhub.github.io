const PROJECT_ID="upscstudyhub-github";
const ISSUER="https://securetoken.google.com/"+PROJECT_ID;
const JWKS_URL="https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const ADMIN_UIDS=new Set(["W0IMog3J0wca3KOYjNqnOxCSxhJ3","t7ogzAcEJeO0UD8x3OkWzGiA3OF2"]);
const ORIGINS=new Set(["https://upscgurukul.online","https://www.upscgurukul.online","https://pratyushswain.in","https://www.pratyushswain.in","https://pratyushswain01.github.io"]);
let jwks=null,jwksUntil=0,googleToken=null,googleUntil=0;
const json=(data,status=200,origin="")=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","Vary":"Origin",...(ORIGINS.has(origin)?{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Authorization, Content-Type"}:{})}});
const b64=s=>{s=s.replace(/-/g,"+").replace(/_/g,"/");s+="=".repeat((4-s.length%4)%4);return Uint8Array.from(atob(s),c=>c.charCodeAt(0));};
const decode=s=>JSON.parse(new TextDecoder().decode(b64(s)));
const b64u=b=>{let s="";for(const x of new Uint8Array(b))s+=String.fromCharCode(x);return btoa(s).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");};
async function verify(request,admin=false){
 const a=request.headers.get("Authorization")||"";if(!a.startsWith("Bearer "))throw Object.assign(Error("Authentication required"),{status:401});
 const p=a.slice(7).split(".");if(p.length!==3)throw Object.assign(Error("Invalid token"),{status:401});
 const h=decode(p[0]),c=decode(p[1]),now=Math.floor(Date.now()/1000);
 if(h.alg!=="RS256"||!h.kid||c.aud!==PROJECT_ID||c.iss!==ISSUER||typeof c.sub!=="string"||!c.sub||!Number.isFinite(c.exp)||c.exp<=now||!Number.isFinite(c.iat)||c.iat>now+60||!Number.isFinite(c.auth_time)||c.auth_time>now+60)throw Object.assign(Error("Invalid or expired token"),{status:401});
 if(admin&&!ADMIN_UIDS.has(c.sub))throw Object.assign(Error("Admin access required"),{status:403});
 if(!jwks||Date.now()>jwksUntil){const r=await fetch(JWKS_URL);if(!r.ok)throw Error("Firebase signing keys unavailable");jwks=(await r.json()).keys||[];jwksUntil=Date.now()+3600000;}
 let k=jwks.find(x=>x.kid===h.kid);if(!k){jwks=null;throw Object.assign(Error("Unknown Firebase signing key"),{status:401});}
 const key=await crypto.subtle.importKey("jwk",k,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
 if(!await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,b64(p[2]),new TextEncoder().encode(p[0]+"."+p[1])))throw Object.assign(Error("Invalid token signature"),{status:401});
 if(admin&&(c.email_verified!==true||c.firebase?.sign_in_second_factor!=="totp"))throw Object.assign(Error("MFA_REQUIRED: Verify your email and sign in with your authenticator app before using admin tools."),{status:403});
 return c.sub;
}
function pem(p){return Uint8Array.from(atob(p.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,"")),c=>c.charCodeAt(0));}
async function firestoreToken(env){
 if(googleToken&&Date.now()<googleUntil-60000)return googleToken;
 if(!env.FIREBASE_SERVICE_ACCOUNT_JSON)throw Error("Missing FIREBASE_SERVICE_ACCOUNT_JSON Worker secret");
 const sa=JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON),now=Math.floor(Date.now()/1000);
 const h=b64u(new TextEncoder().encode(JSON.stringify({alg:"RS256",typ:"JWT"})));
 const c=b64u(new TextEncoder().encode(JSON.stringify({iss:sa.client_email,scope:"https://www.googleapis.com/auth/datastore",aud:"https://oauth2.googleapis.com/token",iat:now,exp:now+3600})));
 const unsigned=h+"."+c,key=await crypto.subtle.importKey("pkcs8",pem(sa.private_key),{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
 const sig=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,new TextEncoder().encode(unsigned));
 const form=new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:unsigned+"."+b64u(sig)});
 const r=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:form}),d=await r.json();
 if(!r.ok||!d.access_token)throw Error("Firebase service-account authentication failed");
 googleToken=d.access_token;googleUntil=Date.now()+Number(d.expires_in||3600)*1000;return googleToken;
}
async function readAccess(env,uid){
 const token=await firestoreToken(env),url="https://firestore.googleapis.com/v1/projects/"+PROJECT_ID+"/databases/(default)/documents/accessControl/"+encodeURIComponent(uid);
 const r=await fetch(url,{headers:{Authorization:"Bearer "+token}});
 if(r.status===404)return {status:"active"};
 if(!r.ok)throw Error("Could not verify account access status");
 const d=await r.json(),f=d.fields||{};
 return {status:f.status?.stringValue==="revoked"?"revoked":"active",reason:f.reason?.stringValue||"",revokedAt:f.revokedAt?.timestampValue||null};
}
async function writeAudit(env,entry){
 const token=await firestoreToken(env),url="https://firestore.googleapis.com/v1/projects/"+PROJECT_ID+"/databases/(default)/documents/adminAuditLogs";
 const fields={action:{stringValue:entry.action},targetUid:{stringValue:entry.targetUid},adminUid:{stringValue:entry.adminUid},reason:{stringValue:entry.reason.slice(0,300)},createdAt:{timestampValue:new Date().toISOString()},source:{stringValue:"access-control"}};
 const r=await fetch(url,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({fields})});
 if(!r.ok)throw Error("Access change was not recorded in the audit log; operation cancelled");
 const d=await r.json();return d.name?.split("/").pop()||"";
}
async function listAudit(env){
 const token=await firestoreToken(env),url="https://firestore.googleapis.com/v1/projects/"+PROJECT_ID+"/databases/(default)/documents/adminAuditLogs?pageSize=50&orderBy=createdAt%20desc";
 const r=await fetch(url,{headers:{Authorization:"Bearer "+token}});
 if(!r.ok)throw Error("Could not load security audit log");
 const d=await r.json();
 return (d.documents||[]).map(x=>{const f=x.fields||{};return {id:x.name?.split("/").pop(),action:f.action?.stringValue||"",targetUid:f.targetUid?.stringValue||"",adminUid:f.adminUid?.stringValue||"",reason:f.reason?.stringValue||"",createdAt:f.createdAt?.timestampValue||""};});
}
async function writeAccess(env,uid,status,adminUid,reason){
 const token=await firestoreToken(env),url="https://firestore.googleapis.com/v1/projects/"+PROJECT_ID+"/databases/(default)/documents/accessControl/"+encodeURIComponent(uid);
 const now=new Date().toISOString();
 const fields={status:{stringValue:status},updatedAt:{timestampValue:now},updatedBy:{stringValue:adminUid},reason:{stringValue:reason.slice(0,300)}};
 if(status==="revoked")fields.revokedAt={timestampValue:now};
 const mask=Object.keys(fields).map(k=>"updateMask.fieldPaths="+encodeURIComponent(k)).join("&");
 const r=await fetch(url+"?"+mask,{method:"PATCH",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({fields})});
 if(!r.ok){const msg=await r.text();throw Error("Could not update access record: "+msg.slice(0,250));}
 return {status,uid,updatedAt:now};
}
export default {async fetch(request,env){
 const origin=request.headers.get("Origin")||"",url=new URL(request.url);
 if(request.method==="OPTIONS")return ORIGINS.has(origin)?new Response(null,{status:204,headers:{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Authorization, Content-Type","Access-Control-Max-Age":"86400","Vary":"Origin"}}):new Response(null,{status:403});
 if(request.method==="GET"&&url.pathname==="/health")return json({ok:true,service:"gurukul-access-control"},200,origin);
 if(!ORIGINS.has(origin))return json({error:"Origin not allowed"},403,origin);
 try{
  if(request.method==="GET"&&url.pathname==="/api/access/check"){
   const uid=await verify(request),access=await readAccess(env,uid);
   return json({ok:true,uid,...access},200,origin);
  }
  if(request.method==="POST"&&url.pathname==="/api/admin/access"){
   const adminUid=await verify(request,true),body=await request.json();
   const uid=String(body.uid||"").trim(),action=String(body.action||"");
   if(!/^[A-Za-z0-9_-]{20,128}$/.test(uid))return json({error:"Enter a valid Firebase UID."},400,origin);
   if(ADMIN_UIDS.has(uid))return json({error:"Administrator accounts cannot be revoked through this panel."},400,origin);
   if(!["revoke","restore","status"].includes(action))return json({error:"Invalid action."},400,origin);
   if(action==="status")return json({ok:true,...await readAccess(env,uid)},200,origin);
   const nextStatus=action==="revoke"?"revoked":"active";
   const reason=String(body.reason||"");
   const auditId=await writeAudit(env,{action,targetUid:uid,adminUid,reason});
   const result=await writeAccess(env,uid,nextStatus,adminUid,reason);
   return json({ok:true,...result,auditId},200,origin);
  }
  if(request.method==="GET"&&url.pathname==="/api/admin/audit"){
   await verify(request,true);
   return json({ok:true,events:await listAudit(env)},200,origin);
  }
  return json({error:"Not found"},404,origin);
 }catch(e){return json({error:e.message||"Access-control service error"},e.status||500,origin);}
}};
