(function(){
var cfg={apiKey:"AIzaSyAsmi-9kJ9kBbL2y14J9PAqmp8oQs90PRk",authDomain:"five-thousand-project.firebaseapp.com",projectId:"five-thousand-project",storageBucket:"five-thousand-project.firebasestorage.app",messagingSenderId:"773753493556",appId:"1:773753493556:web:c9d2c20069b6f38b059261"};
var EMAIL_NAME={'raed@five.local':'رائد حبيب محمد','mohammed@five.local':'محمد كامل زغير','ali@five.local':'علي سلمان ابو الهيل'};
var NAME_EMAIL={};Object.keys(EMAIL_NAME).forEach(function(e){NAME_EMAIL[EMAIL_NAME[e]]=e});
var DEV_EMAIL='gfg237533@gmail.com';
window.MY_EMAIL='';window.MY_NAME='';window.IS_DEV=false;
window.TRANSFERS=[];window.NOTIFS=[];
var db,ready=false,timer=null,sessionPin='',devPin='';
var prev={participants:{},contributions:{},expenses:{},members:{}};

var ov=document.createElement('div');
ov.style.cssText='position:fixed;inset:0;background:#0b3d2e;z-index:99999;display:flex;align-items:center;justify-content:center;font-family:sans-serif;direction:rtl';
ov.innerHTML='<div style="background:#fff;padding:24px;border-radius:16px;width:85%;max-width:340px;text-align:center"><h3>🔐 دخول المزامنة</h3><input id="sy-e" type="email" placeholder="الإيميل" style="width:100%;padding:12px;margin:6px 0;box-sizing:border-box"><input id="sy-p" type="password" placeholder="كلمة السر" style="width:100%;padding:12px;margin:6px 0;box-sizing:border-box"><button id="sy-b" style="width:100%;padding:12px;background:#0b3d2e;color:#fff;border:0;border-radius:10px;font-size:16px">دخول</button><p id="sy-m" style="color:red"></p></div>';
document.body.appendChild(ov);

var bell=document.createElement('button');
bell.style.cssText='position:fixed;top:12px;left:12px;z-index:99998;background:#fff;border:0;border-radius:50%;width:48px;height:48px;font-size:22px;box-shadow:0 4px 14px rgba(0,0,0,.3);display:none';
bell.textContent='🔔';document.body.appendChild(bell);
var panel=document.createElement('div');
panel.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:99998;display:none;direction:rtl;font-family:sans-serif';
panel.innerHTML='<div style="background:#fff;margin:60px 14px;border-radius:16px;padding:16px;max-height:75vh;overflow:auto"><h3>🔔 الإشعارات</h3><div id="sy-notifs"></div><div id="sy-transfers"></div><button id="sy-close" style="width:100%;padding:12px;margin-top:12px;border:0;border-radius:10px;background:#0b3d2e;color:#fff">إغلاق</button></div>';
document.body.appendChild(panel);
bell.onclick=function(){panel.style.display='block';renderPanel();markNotifsRead()};
document.getElementById('sy-close').onclick=function(){panel.style.display='none'};

function renderPanel(){
  var unread=NOTIFS.filter(function(n){return !n.read}).length;
  var pending=TRANSFERS.filter(function(t){return t.status==='pending'});
  bell.textContent='🔔'+((unread+(window.IS_DEV?pending.length:0))?'•':'');
  document.getElementById('sy-notifs').innerHTML=NOTIFS.length?
    NOTIFS.map(function(n){return '<p style="border-bottom:1px solid #eee;padding:8px 0">'+n.text+'</p>'}).join(''):
    '<p>لا توجد إشعارات</p>';
  var box=document.getElementById('sy-transfers');
  if(window.IS_DEV&&pending.length){
    box.innerHTML='<h3>طلبات نقل بانتظار الموافقة</h3>'+pending.map(function(t){
      return '<div style="border:1px solid #ddd;border-radius:10px;padding:10px;margin:8px 0">'+
      t.fromMember+' يطلب نقل <b>'+t.participantName+'</b> إلى '+t.toMember+
      '<div style="display:flex;gap:8px;margin-top:8px">'+
      '<button data-ok="'+t._id+'" style="flex:1;padding:10px;background:#0b3d2e;color:#fff;border:0;border-radius:8px">موافقة</button>'+
      '<button data-no="'+t._id+'" style="flex:1;padding:10px;background:#b00020;color:#fff;border:0;border-radius:8px">رفض</button></div></div>';
    }).join('');
    box.querySelectorAll('[data-ok]').forEach(function(b){b.onclick=function(){
      decideTransfer(pending.filter(function(t){return t._id===b.dataset.ok})[0],true)}});
    box.querySelectorAll('[data-no]').forEach(function(b){b.onclick=function(){
      decideTransfer(pending.filter(function(t){return t._id===b.dataset.no})[0],false)}});
  }else box.innerHTML='';
}
window.renderNotifs=renderPanel;window.renderTransfers=renderPanel;

function load(src){return new Promise(function(r){var s=document.createElement('script');s.src=src;s.onload=r;document.head.appendChild(s)})}
function clone(o){return JSON.parse(JSON.stringify(o))}
function strip(o){var c=clone(o);delete c._id;return c}
function redraw(){
  try{fillMembers()}catch(e){}
  try{if(currentMember)renderSummary()}catch(e){}
  try{renderProcedures()}catch(e){}
  try{if(devMode)renderDev()}catch(e){}
  renderPanel();
}
var origSave=window.save;
window.save=function(){origSave();clearTimeout(timer);timer=setTimeout(push,800)};

window.sha256=function(text){
  return crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
  .then(function(b){return Array.from(new Uint8Array(b))
    .map(function(x){return x.toString(16).padStart(2,'0')}).join('')});
};
window.setPin=function(email,pin){
  return sha256(pin).then(function(h){
    return db.collection('pins').doc(email).set({email:email,hash:h})});
};
window.verifyPin=function(email,pin){
  return db.collection('pins').doc(email).get().then(function(d){
    if(!d.exists)return false;
    return sha256(pin).then(function(h){return h===d.data().hash});
  });
};

window.loginMember=function(){
  var name=document.getElementById('m-name').value,
      pass=document.getElementById('m-pass').value.trim();
  if(!name)return fail('m-card','m-err','اختر اسمك أولاً');
  var email=NAME_EMAIL[name];
  if(!email||email!==window.MY_EMAIL)
    return fail('m-card','m-err','هذا الاسم ما يطابق حساب المزامنة اللي داخل بيه');
  verifyPin(email,pass).then(function(ok){
    if(!ok)return fail('m-card','m-err','الرمز غير صحيح، حاول مرة ثانية');
    sessionPin=pass;MEMBERS[name]=pass;
    document.getElementById('m-err').style.display='none';
    document.getElementById('m-pass').value='';
    if(document.getElementById('m-remember').checked)
      localStorage.setItem('rememberedMember',name);
    else localStorage.removeItem('rememberedMember');
    devMode=false;enterMember(name);go('p-summary',true);
  }).catch(function(){fail('m-card','m-err','صار خطأ، حاول مرة ثانية')});
};
window.loginDev=function(){
  var email=document.getElementById('d-email').value.trim().toLowerCase(),
      pass=document.getElementById('d-pass').value.trim();
  if(!window.IS_DEV||email!==window.MY_EMAIL)
    return fail('d-card','d-err','هذا الحساب مو حساب المطوّر');
  verifyPin(email,pass).then(function(ok){
    if(!ok)return fail('d-card','d-err','الرمز غير صحيح');
    devPin=pass;DEV.pass=pass;
    document.getElementById('d-err').style.display='none';
    document.getElementById('d-pass').value='';
    if(document.getElementById('d-remember').checked)
      localStorage.setItem('rememberedDevEmail',email);
    else localStorage.removeItem('rememberedDevEmail');
    devMode=true;renderDev();go('p-dev-home',true);
  }).catch(function(){fail('d-card','d-err','صار خطأ، حاول مرة ثانية')});
};

window.requestTransfer=function(participant,toMember){
  return db.collection('transferRequests').add({
    participantId:participant._id,participantName:participant.name,
    fromMember:window.MY_NAME,toMember:toMember,
    status:'pending',createdAt:Date.now()
  }).then(function(){
    return db.collection('notifications').add({
      to:DEV_EMAIL,
      text:window.MY_NAME+' طلب نقل المشارك '+participant.name+' إلى '+toMember,
      read:false,createdAt:Date.now()});
  });
};
window.decideTransfer=function(req,approve){
  var batch=db.batch();
  batch.update(db.collection('transferRequests').doc(req._id),
    {status:approve?'approved':'rejected',decidedAt:Date.now()});
  if(approve){
    batch.update(db.collection('participants').doc(req.participantId),
      {member:req.toMember});
    CONTRIBUTIONS.forEach(function(c){
      if(c.name===req.participantName&&c.member===req.fromMember)
        batch.update(db.collection('contributions').doc(c._id),{member:req.toMember});
    });
  }
  var msg=(approve?'تمت الموافقة على نقل المشارك ':'تم رفض نقل المشارك ')+req.participantName;
  [req.fromMember,req.toMember].forEach(function(name){
    if(NAME_EMAIL[name])batch.set(db.collection('notifications').doc(),
      {to:NAME_EMAIL[name],text:msg,read:false,createdAt:Date.now()});
  });
  return batch.commit();
};
window.markNotifsRead=function(){
  var batch=db.batch(),any=false;
  NOTIFS.forEach(function(n){
    if(!n.read){batch.update(db.collection('notifications').doc(n._id),{read:true});any=true}
  });
  if(any)batch.commit();
};

function canWrite(coll,item){
  if(window.IS_DEV)return true;
  if(coll==='expenses')return item.by===window.MY_NAME;
  return item.member===window.MY_NAME;
}
function interceptMoves(){
  if(window.IS_DEV)return;
  MY_PARTICIPANTS.forEach(function(p){
    if(!p._id||!prev.participants[p._id])return;
    var old=JSON.parse(prev.participants[p._id]);
    if(old.member===window.MY_NAME&&p.member!==window.MY_NAME){
      var to=p.member;p.member=old.member;
      requestTransfer(p,to).then(function(){
        alert('انرسل طلب نقل '+p.name+' إلى '+to+'، بانتظار موافقة المطوّر ⏳');
      });
    }
  });
}
function checkPinChanges(){
  if(currentMember&&sessionPin&&MEMBERS[currentMember]&&
     MEMBERS[currentMember]!==sessionPin){
    sessionPin=MEMBERS[currentMember];
    setPin(NAME_EMAIL[currentMember],sessionPin);
  }
  if(window.IS_DEV&&devPin&&DEV.pass&&DEV.pass!==devPin){
    devPin=DEV.pass;setPin(DEV_EMAIL,devPin);
  }
}
function diffPush(coll,arr){
  var batch=db.batch(),seen={},changed=false;
  arr.forEach(function(item){
    if(!item._id)item._id=db.collection(coll).doc().id;
    seen[item._id]=1;
    var now=JSON.stringify(strip(item));
    if(prev[coll][item._id]!==now&&canWrite(coll,item)){
      batch.set(db.collection(coll).doc(item._id),strip(item));changed=true;
    }
  });
  Object.keys(prev[coll]).forEach(function(id){
    if(!seen[id]&&canWrite(coll,JSON.parse(prev[coll][id]))){
      batch.delete(db.collection(coll).doc(id));changed=true;
    }
  });
  if(changed)batch.commit().catch(function(e){console.log(coll,e)});
}
function pushMembers(){
  if(!window.IS_DEV)return;
  var batch=db.batch(),seen={},changed=false;
  function put(name,archived){
    var email=NAME_EMAIL[name]||'',id=email||('m-'+name);
    seen[id]=1;
    var data={name:name,email:email,archived:archived};
    if(prev.members[id]!==JSON.stringify(data)){
      batch.set(db.collection('members').doc(id),data);changed=true;
    }
  }
  Object.keys(MEMBERS).forEach(function(n){put(n,false)});
  Object.keys(ARCHIVED_MEMBERS).forEach(function(n){put(n,true)});
  Object.keys(prev.members).forEach(function(id){
    if(!seen[id]){batch.delete(db.collection('members').doc(id));changed=true}
  });
  if(changed)batch.commit().catch(function(e){console.log(e)});
}
function pushLog(){
  LOG.forEach(function(item){
    if(!item._id){
      item._id=db.collection('log').doc().id;
      var d=strip(item);d.createdAt=Date.now();d.by=window.MY_EMAIL;
      db.collection('log').doc(item._id).set(d).catch(function(e){console.log(e)});
    }
  });
}
function push(){
  if(!ready)return;
  interceptMoves();checkPinChanges();
  diffPush('participants',MY_PARTICIPANTS);
  diffPush('contributions',CONTRIBUTIONS);
  diffPush('expenses',EXPENSES);
  pushMembers();pushLog();
}
function listen(coll,apply){
  db.collection(coll).onSnapshot(function(snap){
    var arr=[],map={};
    snap.forEach(function(d){
      var o=d.data();o._id=d.id;arr.push(o);map[d.id]=JSON.stringify(strip(o));
    });
    if(prev[coll]!==undefined)prev[coll]=map;
    apply(arr);origSave();redraw();
  },function(e){console.log(coll,e)});
}
function startListeners(){
  listen('members',function(arr){
    MEMBERS={};ARCHIVED_MEMBERS={};
    arr.forEach(function(m){
      if(m.archived)ARCHIVED_MEMBERS[m.name]='';
      else MEMBERS[m.name]=(m.name===currentMember?sessionPin:'');
    });
  });
  listen('participants',function(arr){MY_PARTICIPANTS=arr});
  listen('contributions',function(arr){CONTRIBUTIONS=arr});
  listen('expenses',function(arr){EXPENSES=arr});
  listen('transferRequests',function(arr){
    TRANSFERS=arr.sort(function(a,b){return b.createdAt-a.createdAt})});
  db.collection('notifications').where('to','==',window.MY_EMAIL)
    .onSnapshot(function(snap){
      NOTIFS=[];
      snap.forEach(function(d){var o=d.data();o._id=d.id;NOTIFS.push(o)});
      NOTIFS.sort(function(a,b){return b.createdAt-a.createdAt});
      redraw();
    });
  db.collection('log').orderBy('createdAt','desc').limit(100)
    .onSnapshot(function(snap){
      LOG=[];
      snap.forEach(function(d){var o=d.data();o._id=d.id;LOG.push(o)});
      origSave();redraw();
    });
}
function commitChunks(writes){
  var chain=Promise.resolve();
  for(var i=0;i<writes.length;i+=400){
    (function(slice){
      chain=chain.then(function(){
        var batch=db.batch();
        slice.forEach(function(w){batch.set(w[0],w[1])});
        return batch.commit();
      });
    })(writes.slice(i,i+400));
  }
  return chain;
}
function migrate(){
  return db.collection('appState').get().then(function(snap){
    var st=null;
    snap.forEach(function(d){
      var data=d.data();
      if(data.MY_PARTICIPANTS)st=data;
      else['data','json','state','value'].forEach(function(k){
        if(typeof data[k]==='string'){
          try{var p=JSON.parse(data[k]);if(p.MY_PARTICIPANTS)st=p}catch(e){}
        }else if(data[k]&&data[k].MY_PARTICIPANTS)st=data[k];
      });
    });
    if(!st){
      try{st=JSON.parse(localStorage.getItem('appState1'))}catch(e){}
    }
    if(!st||!st.MY_PARTICIPANTS){alert('ما لقيت بيانات قديمة للنقل');return}
    var writes=[];
    Object.keys(st.MEMBERS||{}).forEach(function(name){
      var email=NAME_EMAIL[name]||'';
      writes.push([db.collection('members').doc(email||('m-'+name)),
        {name:name,email:email,archived:false}]);
    });
    Object.keys(st.ARCHIVED_MEMBERS||{}).forEach(function(name){
      var email=NAME_EMAIL[name]||'';
      writes.push([db.collection('members').doc(email||('m-'+name)),
        {name:name,email:email,archived:true}]);
    });
    (st.MY_PARTICIPANTS||[]).forEach(function(p){
      writes.push([db.collection('participants').doc(),strip(p)])});
    (st.CONTRIBUTIONS||[]).forEach(function(c){
      writes.push([db.collection('contributions').doc(),strip(c)])});
    (st.EXPENSES||[]).forEach(function(e){
      writes.push([db.collection('expenses').doc(),strip(e)])});
    (st.LOG||[]).forEach(function(l,i){
      var d=strip(l);d.createdAt=Date.now()-i*1000;d.by=DEV_EMAIL;
      writes.push([db.collection('log').doc(),d])});
    return commitChunks(writes).then(function(){
      var jobs=Object.keys(st.MEMBERS||{}).filter(function(n){
        return NAME_EMAIL[n]&&st.MEMBERS[n];
      }).map(function(n){return setPin(NAME_EMAIL[n],String(st.MEMBERS[n]))});
      return Promise.all(jobs);
    }).then(function(){alert('تم نقل البيانات للنظام الجديد ✅')});
  });
}
function ensureDevPin(){
  if(!window.IS_DEV)return Promise.resolve();
  return db.collection('pins').doc(DEV_EMAIL).get().then(function(d){
    if(d.exists)return;
    var pin=prompt('اختر رمز المطوّر الجديد (٤ أرقام على الأقل)');
    if(pin&&pin.trim().length>=4)
      return setPin(DEV_EMAIL,pin.trim()).then(function(){
        alert('تم حفظ رمز المطوّر ✅')});
    alert('ما انحفظ رمز، راح أطلب منك مرة ثانية من تفتح التطبيق');
  });
}

load('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js')
.then(function(){return load('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js')})
.then(function(){return load('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js')})
.then(function(){
  firebase.initializeApp(cfg);db=firebase.firestore();
  firebase.auth().onAuthStateChanged(function(u){
    if(!u){ov.style.display='flex';bell.style.display='none';ready=false;return}
    ov.style.display='none';bell.style.display='block';
    window.MY_EMAIL=u.email;
    window.IS_DEV=(u.email===DEV_EMAIL);
    window.MY_NAME=EMAIL_NAME[u.email]||'';
    db.collection('participants').limit(1).get().then(function(snap){
      if(snap.empty&&window.IS_DEV)return migrate();
      if(snap.empty)alert('النظام الجديد بعده ما تجهز، انتظر المطوّر يفتحه أول مرة');
    }).then(ensureDevPin)
    .then(function(){ready=true;startListeners()})
    .catch(function(e){alert('صار خطأ: '+e.message);ready=true;startListeners()});
  });
  document.getElementById('sy-b').onclick=function(){
    var e=document.getElementById('sy-e').value.trim(),
        p=document.getElementById('sy-p').value;
    firebase.auth().signInWithEmailAndPassword(e,p)
      .catch(function(){document.getElementById('sy-m').textContent='الإيميل أو كلمة السر غلط'});
  };
});
})();
