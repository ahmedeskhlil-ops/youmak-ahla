/* يومك أحلى — طبقة Firebase (المصادقة + Firestore + الإشعارات) */
import{initializeApp}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import{getAuth,onAuthStateChanged,GoogleAuthProvider,signInWithPopup,signInWithRedirect,getRedirectResult,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut as fbSignOut,updateProfile,deleteUser}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import{initializeFirestore,persistentLocalCache,persistentMultipleTabManager,getFirestore,doc,getDoc,setDoc,deleteDoc,collection,getDocs,addDoc,onSnapshot,query,where,orderBy,limit,arrayUnion,arrayRemove}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const C=window.YH_CONFIG||{};
export const ok=!!C.apiKey&&String(C.apiKey).indexOf("YOUR_")<0;
const ADMINS=(Array.isArray(C.adminEmails)&&C.adminEmails.length?C.adminEmails:[C.adminEmail||"ahmed.eskhlil@gmail.com"]).map(function(e){return String(e).toLowerCase()});
let app,auth,db;
if(ok){
  app=initializeApp(C.firebase||C);
  auth=getAuth(app);
  try{db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})})}catch(e){db=getFirestore(app)}
  getRedirectResult(auth).catch(()=>{});
}
const clean=o=>JSON.parse(JSON.stringify(o));
const nop=()=>{};

/* ---------- المصادقة ---------- */
export const isAdmin=u=>!!(u&&u.email&&u.emailVerified&&ADMINS.indexOf(u.email.toLowerCase())>=0);
export const onAuth=cb=>onAuthStateChanged(auth,async u=>{if(u&&!u.emailVerified){try{await u.reload()}catch(e){}}cb(auth.currentUser)});
export const signInEmail=(e,p)=>signInWithEmailAndPassword(auth,e,p);
export async function register(email,pw,name){
  const r=await createUserWithEmailAndPassword(auth,email,pw);
  try{await updateProfile(r.user,{displayName:name})}catch(e){}
  try{await sendEmailVerification(r.user)}catch(e){}
  return r.user;
}
export async function google(){
  const p=new GoogleAuthProvider();
  try{await signInWithPopup(auth,p)}
  catch(e){
    if(e.code==="auth/popup-blocked"||e.code==="auth/operation-not-supported-in-this-environment")await signInWithRedirect(auth,p);
    else throw e;
  }
}
export const resetPassword=e=>sendPasswordResetEmail(auth,e);
export const signOut=()=>fbSignOut(auth);

/* ---------- الملف الشخصي والأيام ---------- */
export function watchProfile(uid,cb){return onSnapshot(doc(db,"users",uid),s=>cb(s.exists()?s.data():null),e=>cb(null,e))}
export const createProfile=(uid,d)=>setDoc(doc(db,"users",uid),clean(d));
export const saveProfile=(uid,d)=>setDoc(doc(db,"users",uid),clean(d),{merge:true});
export async function loadDays(uid){const s=await getDocs(collection(db,"users",uid,"days"));return s.docs.map(d=>({id:d.id,...d.data()}))}
export const saveDay=(uid,id,d)=>setDoc(doc(db,"users",uid,"days",id),clean(d));
export const saveStats=(uid,d)=>setDoc(doc(db,"stats",uid),clean(d));

/* ---------- المجتمع والرسائل والترتيب ---------- */
export function watchStats(cb){return onSnapshot(collection(db,"stats"),s=>{const m={};s.forEach(d=>m[d.id]=d.data());cb(m)},nop)}
export function watchUsers(cb){return onSnapshot(collection(db,"users"),s=>{const m={};s.forEach(d=>m[d.id]=d.data());cb(m)},nop)}
export function watchPosts(cb){return onSnapshot(query(collection(db,"posts"),orderBy("createdAt","desc"),limit(60)),s=>cb(s.docs.map(d=>({id:d.id,...d.data()}))),nop)}
export const addPost=p=>addDoc(collection(db,"posts"),clean({...p,createdAt:Date.now()}));
export const toggleLike=(id,uid,has)=>setDoc(doc(db,"posts",id),{likes:has?arrayRemove(uid):arrayUnion(uid)},{merge:true});
export const delPost=id=>deleteDoc(doc(db,"posts",id));
export function watchNotifs(uid,cb){return onSnapshot(query(collection(db,"notifications"),where("to","in",["all",uid]),limit(60)),s=>cb(s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>b.createdAt-a.createdAt)),nop)}
export const sendNotif=n=>addDoc(collection(db,"notifications"),clean({...n,createdAt:Date.now()}));

/* ---------- المدير ---------- */
export const setStatus=(uid,status)=>setDoc(doc(db,"users",uid),{status},{merge:true});
export async function getUow(){try{const s=await getDoc(doc(db,"config","uow"));return s.exists()?s.data():null}catch(e){return null}}
export const setUow=o=>setDoc(doc(db,"config","uow"),clean(o));
export const saveReport=(date,d)=>setDoc(doc(db,"dailyReports",date),clean(d));

/* ---------- Push (Cloudflare Worker + Web Push) ---------- */
const b64ToBytes=s=>{s=String(s).replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
async function pushRequest(method,body){
  const u=auth.currentUser;if(!u||!C.pushWorkerUrl)throw new Error("push unavailable");
  const token=await u.getIdToken();
  const r=await fetch(C.pushWorkerUrl+"/v1/subscriptions",{method,headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(body)});
  if(!r.ok)throw new Error("push server "+r.status);
  return r.json().catch(()=>({ok:true}));
}
function sameKey(a,b){
  if(!a||!b||a.length!==b.length)return false;
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;
  return true;
}
async function ensurePushSubscription(){
  if(!C.pushVapidPublicKey)throw new Error("push key unavailable");
  const reg=await navigator.serviceWorker.ready;
  const desired=b64ToBytes(C.pushVapidPublicKey);
  let sub=await reg.pushManager.getSubscription();
  if(sub){
    const current=sub.options&&sub.options.applicationServerKey?new Uint8Array(sub.options.applicationServerKey):null;
    if(!sameKey(current,desired)){
      await pushRequest("DELETE",{endpoint:sub.endpoint}).catch(nop);
      await sub.unsubscribe().catch(nop);
      sub=null;
    }
  }
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:desired});
  return sub;
}
export async function enablePush(uid,payload){
  try{
    if(!("Notification" in window)||!("serviceWorker" in navigator)||!("PushManager" in window))return{ok:false,msg:"المتصفح ده مش بيدعم الإشعارات. على الآيفون لازم تثبّت التطبيق على الشاشة الرئيسية الأول (iOS 16.4+)."};
    const perm=await Notification.requestPermission();
    if(perm!=="granted")return{ok:false,msg:"الإذن اترفض. فعّله من إعدادات المتصفح."};
    const sub=await ensurePushSubscription();
    await pushRequest("POST",{subscription:sub.toJSON(),city:payload.city,prefs:payload.prefs,recorded:payload.recorded||{}});
    await setDoc(doc(db,"fcmTokens",uid),clean(payload),{merge:true}).catch(nop);
    return{ok:true,push:true,msg:"اتفعلت إشعارات الخادم على الجهاز ده ✅"};
  }catch(e){return{ok:false,msg:"تعذر تفعيل إشعارات الخادم: "+(e.code||e.message)}}
}
export async function savePush(uid,payload){
  setDoc(doc(db,"fcmTokens",uid),clean(payload),{merge:true}).catch(nop);
  try{
    if(!("Notification" in window)||!("serviceWorker" in navigator)||!("PushManager" in window)||Notification.permission!=="granted")return false;
    const sub=await ensurePushSubscription();
    await pushRequest("POST",{subscription:sub.toJSON(),city:payload.city,prefs:payload.prefs,recorded:payload.recorded||{}});
    return true;
  }catch(e){return false}
}
export async function removePush(){
  try{
    if(!("serviceWorker" in navigator))return;
    const reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();
    if(!sub)return;
    await pushRequest("DELETE",{endpoint:sub.endpoint}).catch(nop);
    await sub.unsubscribe().catch(nop);
  }catch(e){}
}
export function onPush(cb){}

/* ---------- إضافات: إبلاغ، مزامنة الأيام، حذف الحساب ---------- */
export const flagPost=(id,uid,has)=>setDoc(doc(db,"posts",id),{flags:has?arrayRemove(uid):arrayUnion(uid)},{merge:true});
export function watchDays(uid,cb){return onSnapshot(collection(db,"users",uid,"days"),s=>{s.docChanges().forEach(c=>{if(c.type!=="removed"&&!c.doc.metadata.hasPendingWrites)cb({id:c.doc.id,...c.doc.data()})})},nop)}
export async function deleteAccount(uid){
  await removePush();
  const u=auth.currentUser,t=await u.getIdTokenResult();
  if(Date.now()-Date.parse(t.authTime)>5*60*1000){const e=new Error("recent");e.code="auth/requires-recent-login";throw e}
  const d=await getDocs(collection(db,"users",uid,"days"));for(const x of d.docs)await deleteDoc(x.ref);
  const ps=await getDocs(query(collection(db,"posts"),where("uid","==",uid)));for(const x of ps.docs)await deleteDoc(x.ref);
  for(const p of [["stats",uid],["fcmTokens",uid],["users",uid]])await deleteDoc(doc(db,p[0],p[1]));
  await deleteUser(u);
}

/* المدير: حذف مستخدم وبياناته (حساب الدخول نفسه يفضل في Authentication ويتحذف من لوحة Firebase لو أردت) */
export async function adminDeleteUser(uid){
  const d=await getDocs(collection(db,"users",uid,"days"));for(const x of d.docs)await deleteDoc(x.ref);
  const ps=await getDocs(query(collection(db,"posts"),where("uid","==",uid)));for(const x of ps.docs)await deleteDoc(x.ref);
  for(const p of [["stats",uid],["fcmTokens",uid],["users",uid]])await deleteDoc(doc(db,p[0],p[1])).catch(nop);
}
