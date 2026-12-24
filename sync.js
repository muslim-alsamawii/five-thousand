(function(){
var cfg={apiKey:"AIzaSyAsmi-9kJ9kBbL2y14J9PAqmp8oQs90PRk",authDomain:"five-thousand-project.firebaseapp.com",projectId:"five-thousand-project",storageBucket:"five-thousand-project.firebasestorage.app",messagingSenderId:"773753493556",appId:"1:773753493556:web:c9d2c20069b6f38b059261"};
var ov=document.createElement('div');
ov.style.cssText='position:fixed;inset:0;background:#0b3d2e;z-index:99999;display:flex;align-items:center;justify-content:center;font-family:sans-serif;direction:rtl';
ov.innerHTML='<div style="background:#fff;padding:24px;border-radius:16px;width:85%;max-width:340px;text-align:center"><h3>🔐 دخول المزامنة</h3><input id="sy-e" type="email" placeholder="الإيميل" style="width:100%;padding:12px;margin:6px 0;box-sizing:border-box"><input id="sy-p" type="password" placeholder="كلمة السر" style="width:100%;padding:12px;margin:6px 0;box-sizing:border-box"><button id="sy-b" style="width:100%;padding:12px;background:#0b3d2e;color:#fff;border:0;border-radius:10px;font-size:16px">دخول</button><p id="sy-m" style="color:red"></p></div>';
document.body.appendChild(ov);
function load(src){return new Promise(function(r){var s=document.createElement('script');s.src=src;s.onload=r;document.head.appendChild(s)})}
var db,ref,myStamp=0,timer=null,ready=false;
function state(){return{MEMBERS:MEMBERS,ARCHIVED_MEMBERS:ARCHIVED_MEMBERS,LOG:LOG,MY_PARTICIPANTS:MY_PARTICIPANTS,CONTRIBUTIONS:CONTRIBUTIONS,EXPENSES:EXPENSES}}
function push(){if(!ready)return;myStamp=Date.now();ref.set({json:JSON.stringify(state()),updatedAt:myStamp}).catch(function(e){console.log(e)})}
var origSave=window.save;
window.save=function(){origSave();clearTimeout(timer);timer=setTimeout(push,800)};
function apply(s){MEMBERS=s.MEMBERS;ARCHIVED_MEMBERS=s.ARCHIVED_MEMBERS||{};LOG=s.LOG||[];MY_PARTICIPANTS=s.MY_PARTICIPANTS;CONTRIBUTIONS=s.CONTRIBUTIONS;EXPENSES=s.EXPENSES;origSave();try{fillMembers()}catch(e){}try{if(currentMember)renderSummary()}catch(e){}try{renderProcedures()}catch(e){}try{if(devMode)renderDev()}catch(e){}}
load('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js')
.then(function(){return load('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js')})
.then(function(){return load('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js')})
.then(function(){
firebase.initializeApp(cfg);db=firebase.firestore();ref=db.collection('appState').doc('main');
firebase.auth().onAuthStateChanged(function(u){
if(!u){ov.style.display='flex';return}
ov.style.display='none';ready=true;
ref.onSnapshot(function(d){
if(!d.exists){push();return}
var data=d.data();
if(data.updatedAt&&data.updatedAt!==myStamp){try{apply(JSON.parse(data.json))}catch(e){}}
});
});
document.getElementById('sy-b').onclick=function(){
var e=document.getElementById('sy-e').value.trim(),p=document.getElementById('sy-p').value;
firebase.auth().signInWithEmailAndPassword(e,p).catch(function(){document.getElementById('sy-m').textContent='الإيميل أو كلمة السر غلط'});
};
});
})();
