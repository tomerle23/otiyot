// ===== נתונים משותפים לכל הדפים =====
const LETTERS=["א","ב","ג","ד","ה","ו","ז","ח","ט","י","כ","ל","מ","נ","ס","ע","פ","צ","ק","ר","ש","ת","ן","ם","ף","ץ"];
const NIKUD=[["\u05B8","קָמָץ"],["\u05B7","פַּתָח"],["\u05B6","סֶגּוֹל"],["\u05B4","חִירִיק"],["\u05BB","קֻבּוּץ"],["\u05B0","שְׁוָא"],["\u05B5","צֵירֵי"],["\u05B9","חוֹלָם"],["","בלי ניקוד"]];
const NAMES=["אָלֶף","בֵּית","גִּימֶל","דָּלֶת","הֵא","וָו","זַיִן","חֵית","טֵית","יוֹד","כָּף","לָמֶד","מֵם","נוּן","סָמֶךְ","עַיִן","פֵּא","צָדִי","קוֹף","רֵישׁ","שִׁין","תָּו","נוּן סוֹפִית","מֵם סוֹפִית","פֵּא סוֹפִית","צָדִי סוֹפִית"];
const FINALS={"ן":"נ","ם":"מ","ף":"פ","ץ":"צ"};
const TAIL=["\u05B8ה","\u05B7ה","\u05B6ה","\u05B4י","וּ","\u05B6ה","\u05B5י","וֹ",null];
const COMBOS=[];
LETTERS.forEach((l,li)=>NIKUD.forEach((n,ni)=>COMBOS.push({i:COMBOS.length,li,ni,l,t:l+n[0],n:n[1]})));
function comboName(c){return c.ni===8?`האות ${c.l} בלי ניקוד`:`האות ${c.l} עם ${c.n}`;}

// ===== שמירת התקדמות (localStorage) =====
const DB_KEY='otiyotData';
function dbDefaults(){return{settings:{nikud:NIKUD.map(()=>true),letters:LETTERS.map(()=>true),auto:true,voice:'',rate:0.7,pitch:1.2,mascot:true,mascotVoice:true,useRec:true},stats:{},points:0,seen:[],write:{},history:[]};}
let DB=(()=>{try{const d=JSON.parse(localStorage.getItem(DB_KEY));if(d){const def=dbDefaults();return{...def,...d,settings:{...def.settings,...d.settings}};}}catch(e){}return dbDefaults();})();
function saveDB(){try{localStorage.setItem(DB_KEY,JSON.stringify(DB));}catch(e){}}
function activeCombos(){return COMBOS.filter(c=>DB.settings.nikud[c.ni]&&DB.settings.letters[c.li]);}
function record(i,ok,kind){
  const s=DB.stats[i]||(DB.stats[i]={ok:0,bad:0,last:null});
  ok?s.ok++:s.bad++;s.last=ok;
  DB.history.push({i,ok,k:kind||'read',d:Date.now()});
  if(DB.history.length>3000)DB.history.splice(0,DB.history.length-3000);
  saveDB();
}
function isWeak(i){const s=DB.stats[i];return !!s&&s.last===false;}

// ===== הקראה =====
function sayText(c){const base=FINALS[c.l]||c.l,t=TAIL[c.ni];return t===null?base+("בכפ".includes(base)?"\u05BC":"")+"\u05B0":base+t;}
let VOICES=[];
function loadVoices(){const all=speechSynthesis.getVoices();VOICES=all.filter(v=>v.lang&&v.lang.toLowerCase().startsWith('he'));if(!VOICES.length)VOICES=all;document.dispatchEvent(new Event('voicesready'));}
if('speechSynthesis' in window){loadVoices();speechSynthesis.onvoiceschanged=loadVoices;}
let curAudio=null;
function stopAll(){if('speechSynthesis' in window)speechSynthesis.cancel();if(curAudio){curAudio.onended=null;curAudio.pause();curAudio=null;}}
function once(f){let done=false;return()=>{if(!done){done=true;f&&f();}};}
function say(text,onend,opts){
  const end=once(onend);
  if(!('speechSynthesis' in window)){setTimeout(end,500);return;}
  stopAll();
  const u=new SpeechSynthesisUtterance(text);
  u.lang='he-IL';u.rate=(opts&&opts.rate)||DB.settings.rate;u.pitch=(opts&&opts.pitch)||DB.settings.pitch;
  const v=VOICES.find(v=>v.name===DB.settings.voice);if(v)u.voice=v;
  u.onend=end;u.onerror=end;
  setTimeout(end,Math.max(2500,text.length*250));   // גיבוי אם הדפדפן לא מדווח על סיום
  speechSynthesis.speak(u);
}

// ===== הקלטות של ההורה (IndexedDB) =====
const REC={urls:{}};
function idb(){return new Promise((res,rej)=>{const r=indexedDB.open('otiyotRec',1);r.onupgradeneeded=()=>r.result.createObjectStore('rec');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
async function recAll(){const db=await idb();return new Promise(res=>{const out={},q=db.transaction('rec').objectStore('rec').openCursor();
  q.onsuccess=()=>{const c=q.result;if(c){out[c.key]=c.value;c.continue();}else res(out);};q.onerror=()=>res(out);});}
async function recPut(k,blob){k=normKey(k);const db=await idb();return new Promise(res=>{const tx=db.transaction('rec','readwrite');tx.objectStore('rec').put(blob,k);tx.oncomplete=()=>{if(REC.urls[k])URL.revokeObjectURL(REC.urls[k]);REC.urls[k]=URL.createObjectURL(blob);res();};});}
async function recDel(k){k=normKey(k);const db=await idb();return new Promise(res=>{const tx=db.transaction('rec','readwrite');tx.objectStore('rec').delete(k);tx.oncomplete=()=>{delete REC.urls[k];res();};});}
function normKey(k){return (typeof k==='number'||/^\d+$/.test(k))?+k:k;}
// קבוצות צליל: קמץ=פתח, סגול=שוא=צירי → הקלטה אחת לכל קבוצה
const SOUND_CANON={1:0,5:2,6:2};
const SOUND_GROUPS=[[0,1],[2,5,6],[3],[4],[7],[8]];
const FINAL_LI={22:13,23:12,24:16,25:17};
function canonNi(ni){return ni in SOUND_CANON?SOUND_CANON[ni]:ni;}
function recKey(c){return c.li*NIKUD.length+canonNi(c.ni);}
function recUrlFor(c){
  let u=REC.urls[recKey(c)];
  if(!u&&c.li in FINAL_LI)u=REC.urls[FINAL_LI[c.li]*NIKUD.length+canonNi(c.ni)]; // סופית ← הקלטת האות הרגילה
  return u;
}
REC.ready=(async()=>{try{
  const all=await recAll();
  // העברה חד-פעמית: הקלטות ישנות של פתח/שוא/צירי עוברות להקלטה המשותפת
  for(const k of Object.keys(all)){
    if(!/^\d+$/.test(k))continue;
    const c=COMBOS[+k];if(!c||!(c.ni in SOUND_CANON))continue;
    const ck=recKey(c);
    if(!(ck in all)){all[ck]=all[k];await recPut(ck,all[k]);}
    delete all[k];await recDel(+k);
  }
  for(const k in all)REC.urls[k]=URL.createObjectURL(all[k]);
}catch(e){}})();
function playUrl(url,onend){
  const end=once(onend);stopAll();
  curAudio=new Audio(url);curAudio.onended=end;curAudio.onerror=end;
  curAudio.play().catch(end);
}
// השמעת צירוף: הקלטה של ההורה אם יש, אחרת קול ממוחשב
function speakCombo(c,onend){
  const url=DB.settings.useRec&&recUrlFor(c);
  if(url)playUrl(url,onend);else say(sayText(c),onend);
}
// הברה מתוך מילה → צירוף (אות+תנועה), אם היא הברה פתוחה. למשל "מָּא" → מָ, "פּוּ" → פֻ
const MARK2NI={"\u05B8":0,"\u05B7":1,"\u05B6":2,"\u05B4":3,"\u05BB":4,"\u05B0":5,"\u05B5":6,"\u05B9":7};
function sylToCombo(s){
  const li=LETTERS.indexOf(s[0]);if(li<0)return null;
  let rest=s.slice(1);
  const dagesh=rest.includes("\u05BC");
  if(dagesh&&"בכפ".includes(s[0]))return null;   // בּ/כּ/פּ נשמעות אחרת מההקלטה
  rest=rest.replace(/[\u05BC\u05C1\u05C2]/g,"");
  let ni=null;
  if(rest==="ו\u05BC"||rest==="ו")ni=4;            // שורוק (הדגש כבר הוסר)
  else if(rest==="ו\u05B9"||rest==="\u05B9ו")ni=7;  // חולם מלא
  else if(rest.length>=1&&rest[0] in MARK2NI){
    ni=MARK2NI[rest[0]];const tail=rest.slice(1);
    if(tail&&!((tail==="ה"||tail==="א")&&[0,1,2,6].includes(ni))&&!(tail==="י"&&[3,6].includes(ni)))return null;
  }
  if(ni===null)return null;
  return COMBOS[li*NIKUD.length+ni];
}
// הקראת הברה: הקלטה קיימת אם יש, אחרת קול ממוחשב
function sylSpeech(s){
  const last=s[s.length-1];
  const add={"\u05B8":"ה","\u05B7":"ה","\u05B6":"ה","\u05B4":"י","\u05B5":"י"}[last];
  if(last==="\u05BB")return s.slice(0,-1)+"וּ";
  if(last==="\u05B0")return s.slice(0,-1)+"\u05B6ה";
  return add?s+add:s;
}
function speakSyl(s,onend){
  const c=sylToCombo(s),url=c&&DB.settings.useRec&&recUrlFor(c);
  if(url)playUrl(url,onend);else say(sylSpeech(s),onend,{rate:Math.min(DB.settings.rate,0.7)});
}
// הקראת מילה/משפט: הקלטה של המילה אם יש, אחרת קול ממוחשב
function wordKey(w){return 'w:'+w.join('');}
function speakWord(w,onend){const u=DB.settings.useRec&&REC.urls[wordKey(w)];if(u)playUrl(u,onend);else say(w.join(''),onend);}
function speakSentence(words,onend){
  const key='p:'+words.map(w=>w.join('')).join(' ');
  if(DB.settings.useRec&&REC.urls[key]){playUrl(REC.urls[key],onend);return;}
  if(DB.settings.useRec&&words.every(w=>REC.urls[wordKey(w)])){let k=0;(function nx(){if(k>=words.length){onend&&onend();return;}speakWord(words[k++],()=>setTimeout(nx,150));})();return;}
  say(words.map(w=>w.join('')).join(' '),onend);
}

// ===== דמות מלווה (ינשוף) =====
const PRAISE=["כל הכבוד!","מעולה!","איזה אלוף!","וואו, מדהים!","יופי של עבודה!","אתם כוכבים! ⭐","בדיוק ככה!","נהדר!"];
const ENCOURAGE=["לא נורא, ננסה שוב!","כמעט! בפעם הבאה זה יצליח","טעויות עוזרות ללמוד 💪","אני בטוח שתצליחו!","קדימה, עוד ניסיון!"];
(function(){
  const st=document.createElement('style');
  st.textContent=`#mascot{position:fixed;right:14px;bottom:14px;z-index:40;display:flex;align-items:flex-end;gap:6px;pointer-events:none;flex-direction:row-reverse}
  #mascot .owl{font-size:5.5rem;filter:drop-shadow(0 4px 0 rgba(0,0,0,.2));transition:transform .35s;transform-origin:bottom right}
  #mascot .owl.talk{transform:scale(1.9)}
  #mascot .owl.talk span{display:inline-block}
  #mascot .owl span{display:inline-block}
  #mascot .owl span.jump{animation:owlj .6s}
  #mascot .owl span.sad{animation:owls .6s}
  /* jump/sad על ה-span, ההגדלה על owl */
  @keyframes owlj{30%{transform:translateY(-30px) rotate(-10deg)}60%{transform:translateY(0) rotate(8deg)}}
  @keyframes owls{25%{transform:rotate(-12deg)}75%{transform:rotate(12deg)}}
  #mascot .bubble{background:#fff;border-radius:18px 18px 4px 18px;padding:10px 16px;font-size:1.3rem;color:#333;box-shadow:0 4px 0 rgba(0,0,0,.15);margin-bottom:46px;opacity:0;transform:scale(.6);transition:all .25s;max-width:240px}
  #mascot.talking .bubble{font-size:1.8rem;margin-bottom:120px;margin-right:60px;max-width:320px}
  #mascot .bubble.show{opacity:1;transform:scale(1)}
  #fwCanvas{position:fixed;inset:0;pointer-events:none;z-index:50;display:none}
  #fwWin{position:fixed;inset:0;display:none;align-items:center;justify-content:center;text-align:center;font-size:clamp(2rem,7vw,4rem);color:#fff;text-shadow:4px 4px 0 #e76f51;z-index:51;pointer-events:none}`;
  document.head.appendChild(st);
})();
let mascotTimer=null;
// הינשוף מדבר: מציג בועה, גדל ומקריא בקול גבוה. onend נקרא כשסיים לדבר.
function mascot(type,text,onend){
  const end=once(onend);
  if(!DB.settings.mascot){setTimeout(end,600);return;}
  let m=document.getElementById('mascot');
  if(!m){m=document.createElement('div');m.id='mascot';m.innerHTML='<div class="owl"><span>🦉</span></div><div class="bubble"></div>';document.body.appendChild(m);}
  const owl=m.querySelector('.owl'),b=m.querySelector('.bubble');
  const list=type==='good'?PRAISE:type==='bad'?ENCOURAGE:null;
  const msg=text||(list?list[Math.floor(Math.random()*list.length)]:'');
  b.textContent=msg;
  const ic=owl.querySelector('span');ic.className='';void ic.offsetWidth;ic.classList.add(type==='bad'?'sad':'jump');
  b.classList.add('show');clearTimeout(mascotTimer);
  const tStart=Date.now();
  const finish=()=>setTimeout(()=>{owl.classList.remove('talk');m.classList.remove('talking');mascotTimer=setTimeout(()=>b.classList.remove('show'),1200);end();},Math.max(0,1400-(Date.now()-tStart)));
  if(DB.settings.mascotVoice){
    owl.classList.add('talk');m.classList.add('talking');
    const spoken=msg.replace(/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\uFE0F\u2B50]/gu,'').trim();
    say(spoken,finish,{pitch:1.8,rate:1});
  }else{mascotTimer=setTimeout(()=>b.classList.remove('show'),2600);setTimeout(end,700);}
}
document.addEventListener('DOMContentLoaded',()=>{if(DB.settings.mascot){const v=DB.settings.mascotVoice;DB.settings.mascotVoice=false;mascot('hi','שלום! בואו נלמד 😊');DB.settings.mascotVoice=v;}});

// ===== זיקוקים =====
function fireworks(msg,done){
  let cv=document.getElementById('fwCanvas'),win=document.getElementById('fwWin');
  if(!cv){cv=document.createElement('canvas');cv.id='fwCanvas';document.body.appendChild(cv);win=document.createElement('div');win.id='fwWin';document.body.appendChild(win);}
  const x=cv.getContext('2d');
  cv.width=innerWidth;cv.height=innerHeight;cv.style.display='block';win.style.display='flex';win.textContent=msg;
  let parts=[],t=0;
  function boom(){const cx=Math.random()*cv.width,cy=Math.random()*cv.height*.6+40,h=Math.random()*360;
    for(let i=0;i<80;i++){const a=Math.random()*Math.PI*2,s=Math.random()*6+2;parts.push({x:cx,y:cy,vx:Math.cos(a)*s,vy:Math.sin(a)*s,l:70,c:`hsl(${h+Math.random()*40},100%,60%)`});}}
  boom();
  (function loop(){
    t++;if(t%18===0&&t<220)boom();
    x.fillStyle='rgba(0,0,0,0.18)';x.fillRect(0,0,cv.width,cv.height);
    parts.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.07;p.vx*=.98;p.l--;x.fillStyle=p.c;x.globalAlpha=Math.max(p.l/70,0);x.beginPath();x.arc(p.x,p.y,3,0,7);x.fill();});
    x.globalAlpha=1;parts=parts.filter(p=>p.l>0);
    if(t<300)requestAnimationFrame(loop);
    else{cv.style.display='none';win.style.display='none';x.clearRect(0,0,cv.width,cv.height);if(done)done();}
  })();
}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
