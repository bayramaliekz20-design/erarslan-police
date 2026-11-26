/* Firebase (Auth + Firestore) arka ucu – shim.js tarafından yüklenir */
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut,sendPasswordResetEmail,createUserWithEmailAndPassword} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {initializeFirestore,collection,doc,setDoc,getDoc,deleteDoc,onSnapshot,query,where,orderBy,limit,getDocs} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

export default async function init(cfg){
  const app=initializeApp(cfg),auth=getAuth(app),fs=initializeFirestore(app,{ignoreUndefinedProperties:true});
  auth.languageCode="tr";
  const OWN=(window.OWNER_EMAILS||[]).map(x=>String(x).toLowerCase());
  const wrap=s=>({docs:s.docs.map(d=>({id:d.id,data:()=>d.data()}))});
  const mk=(path,cons=[])=>({
    where:(k,op,v)=>mk(path,[...cons,where(k,op,v)]),
    orderBy:(k,d)=>mk(path,[...cons,orderBy(k,d)]),
    limit:n=>mk(path,[...cons,limit(n)]),
    get:async()=>wrap(await getDocs(query(collection(fs,path),...cons))),
    onSnapshot:(cb,err)=>onSnapshot(query(collection(fs,path),...cons),s=>cb(wrap(s)),err),
    doc:id=>({
      set:v=>setDoc(doc(fs,path,id),JSON.parse(JSON.stringify(v))),
      get:async()=>{const s=await getDoc(doc(fs,path,id));return{exists:s.exists(),data:()=>s.data()}},
      delete:()=>deleteDoc(doc(fs,path,id))})});
  const lc=e=>String(e||"").toLowerCase();
  const BK={
    user:null,
    onAuth:cb=>onAuthStateChanged(auth,cb),
    signIn:(e,p)=>signInWithEmailAndPassword(auth,e,p),
    signOut:()=>signOut(auth),
    reset:e=>sendPasswordResetEmail(auth,e),
    col:p=>mk(p),
    token:()=>auth.currentUser.getIdToken(),
    async checkMember(u){
      const ref=doc(fs,"members",lc(u.email));let s;
      try{s=await getDoc(ref)}catch(e){throw{message:"not-member"}}
      if(!s.exists()){
        if(OWN.includes(lc(u.email))){await setDoc(ref,{name:"Yönetici",t:Date.now()});return}
        throw{message:"not-member"}}},
    async myName(u){
      try{const p=await getDoc(doc(fs,"profiles",u.uid));if(p.exists()&&p.data().name)return p.data().name}catch{}
      try{const m=await getDoc(doc(fs,"members",lc(u.email)));if(m.exists()&&m.data().name&&m.data().name!=="Yönetici")return m.data().name}catch{}
      return""},
    async setName(u,n){await setDoc(doc(fs,"profiles",u.uid),{name:n,email:lc(u.email)})},
    async profiles(ids){const o={};await Promise.all(ids.map(async id=>{try{const s=await getDoc(doc(fs,"profiles",id));o[id]={id,name:s.exists()?s.data().name:""}}catch{o[id]={id,name:""}}}));return o},
    async members(){const s=await getDocs(collection(fs,"members"));return s.docs.map(d=>({id:d.id,name:d.data().name}))},
    async removeMember(email){await deleteDoc(doc(fs,"members",lc(email)))},
    async addMember(email,name,pass){
      email=lc(email);
      await setDoc(doc(fs,"members",email),{name,t:Date.now(),by:BK.user?BK.user.email:""});
      const sec=initializeApp(cfg,"sec"+Date.now()),sa=getAuth(sec);
      try{await createUserWithEmailAndPassword(sa,email,pass)}
      catch(e){if(e.code!=="auth/email-already-in-use"){await deleteDoc(doc(fs,"members",email));throw e}}
      finally{try{await signOut(sa)}catch{}}}
  };
  return BK;
}
