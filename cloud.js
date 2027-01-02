/* Google sign-in and private storage, in the shape the page expects */
import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {getAuth,onAuthStateChanged,signInWithPopup,signOut,GoogleAuthProvider,connectAuthEmulator,signInWithCredential} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {initializeFirestore,connectFirestoreEmulator,doc,collection,getDoc,getDocs,getDocFromServer,getDocsFromServer,setDoc,deleteDoc,onSnapshot,writeBatch} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
import {config} from './config.js?v=2';

const gate=document.createElement('div');gate.id='gate';
gate.style.cssText='position:fixed;inset:0;z-index:50;display:grid;place-items:center;padding:24px;background:var(--bg,#1f252d);text-align:center';
const say=(text,...buttons)=>{gate.innerHTML='<div style="max-width:380px;display:grid;gap:18px;justify-items:center"><h1 style="margin:0"></h1><p style="margin:0"></p><div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"></div></div>';
  gate.querySelector('h1').textContent=document.title;gate.querySelector('p').textContent=text;
  for(const [label,run,main] of buttons){const b=document.createElement('button');b.type='button';b.textContent=label;if(main)b.className='go';b.onclick=run;gate.querySelector('div div').append(b)}
  if(!gate.isConnected)document.body.append(gate)};

if(!config.projectId)say('This site is not connected to its database yet.');
else{
  const app=initializeApp(config),auth=getAuth(app),fs=initializeFirestore(app,{ignoreUndefinedProperties:true});
  if(config.emulator){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(fs,'127.0.0.1',8080);window.testSignIn=e=>signInWithCredential(auth,GoogleAuthProvider.credential(JSON.stringify({sub:e,email:e,email_verified:true,name:e.split('@')[0]})))}
  /* saving only part of a record: an empty part means "nothing to change", never "clear it" */
  const plain=v=>v&&typeof v==='object'&&!Array.isArray(v),trim=o=>{const r={};for(const k in o){if(plain(o[k])){const t=trim(o[k]);if(Object.keys(t).length)r[k]=t}else if(o[k]!==undefined)r[k]=o[k]}return r};
  const snap=s=>({id:s.id,exists:s.exists(),data:()=>s.data(),metadata:{fromCache:s.metadata.fromCache}});
  const db={doc:p=>{const d=doc(fs,p);return {get:async()=>snap(await getDoc(d)),set:x=>setDoc(d,x),update:x=>setDoc(d,trim(x),{merge:true}),delete:()=>deleteDoc(d)}},
    collection:c=>({onSnapshot:(ok,bad)=>onSnapshot(collection(fs,c),{includeMetadataChanges:true},s=>ok({docs:s.docs.map(snap),metadata:{fromCache:s.metadata.fromCache}}),bad)})};
  const downloads={save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}};
  const canRead=p=>getDocFromServer(doc(fs,p)).then(()=>true,e=>{if(e.code==='permission-denied')return false;throw e});
  const signIn=()=>{const g=new GoogleAuthProvider();g.setCustomParameters({prompt:'select_account'});signInWithPopup(auth,g).catch(e=>{if(!/popup-closed|cancelled-popup/.test(e.code))say(e.code==='auth/popup-blocked'?'Your browser blocked the Google window. Allow pop-ups for this site, then try again.':`Google sign-in did not work. Please try again. (${e.code||e.message})`,['Sign in with Google',signIn,1])})};
  const open=async u=>{const owner=await canRead('access/owner-check');if(!owner&&!await canRead('settings/group'))return say(`${u.email} has not been allowed in. Ask the person who runs this to add that email in Settings.`,['Use another account',()=>signOut(auth).then(signIn),1]);
    const access=owner?(await getDocs(collection(fs,'access'))).docs.map(d=>d.id):[];await setDoc(doc(fs,'profiles',u.uid),{name:u.displayName||u.email});
    window.cloud={email:u.email,access,signOut:()=>signOut(auth),
      allow:async m=>{await setDoc(doc(fs,'access',m),{ok:true});if(!access.includes(m))access.push(m);access.sort()},disallow:async m=>{await deleteDoc(doc(fs,'access',m));access.splice(access.indexOf(m),1)},
      restore:async(file,cols,tell)=>{if(file?.kind!=='growth-group-backup'||!plain(file.data))throw {userMessage:'That is not a full backup from this page.'};
        const all=[];for(const c of cols)for(const [id,x] of Object.entries(file.data[c]||{}))if(plain(x))all.push([c,id,c==='updates'||c==='reflections'?{...x,...(x.by?{by:u.uid}:{})}:x]);
        for(let i=0;i<all.length;i+=200){tell(`Saving ${Math.min(i+200,all.length)} of ${all.length}…`);const b=writeBatch(fs);all.slice(i,i+200).forEach(([c,id,x])=>b.set(doc(fs,c,id),x));await b.commit()}
        tell('Checking…');const have=new Set();for(const c of cols)(await getDocsFromServer(collection(fs,c))).docs.forEach(d=>have.add(c+'/'+d.id));const lost=all.filter(([c,id])=>!have.has(c+'/'+id));if(lost.length)throw {userMessage:`${lost.length} of ${all.length} records did not arrive. Please try again.`};return all.length}};
    const user={id:async()=>u.uid,canEdit:async()=>true,isOwner:async()=>owner,profiles:async ids=>Object.fromEntries(await Promise.all(ids.map(async i=>[i,(await getDoc(doc(fs,'profiles',i)).catch(()=>null))?.data()||{}])))};
    const caps={db,user,downloads,assets:null};gate.remove();for(const [n,r] of window.cloudQ||[])r(caps[n]??null);window.claude={use:async n=>caps[n]??null}};
  let was=null;onAuthStateChanged(auth,u=>{if(was&&(!u||u.uid!==was))return location.reload();if(!u)return say('These records are private. Sign in with the Google account that was given access.',['Sign in with Google',signIn,1]);was=u.uid;say('Opening your records…');open(u).catch(e=>say(`Could not reach your records. Check your connection. (${e.code||e.message})`,['Try again',()=>location.reload(),1]))})}
