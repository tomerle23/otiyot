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
function dbDefaults(){return{settings:{nikud:NIKUD.map(()=>true),letters:LETTERS.map(()=>true),auto:true,voice:'',rate:0.7,pitch:1.2,mascot:true},stats:{},points:0,seen:[],write:{},history:[]};}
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
function say(text){
  if(!('speechSynthesis' in window))return;
  speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(text);
  u.lang='he-IL';u.rate=DB.settings.rate;u.pitch=DB.settings.pitch;
  const v=VOICES.find(v=>v.name===DB.settings.voice);if(v)u.voice=v;
  speechSynthesis.speak(u);
}

// ===== דמות מלווה (ינשוף) =====
const PRAISE=["כל הכבוד!","מעולה!","איזה אלוף!","וואו, מדהים!","יופי של עבודה!","אתם כוכבים! ⭐","בדיוק ככה!","נהדר!"];
const ENCOURAGE=["לא נורא, ננסה שוב!","כמעט! בפעם הבאה זה יצליח","טעויות עוזרות ללמוד 💪","אני בטוח שתצליחו!","קדימה, עוד ניסיון!"];
(function(){
  const st=document.createElement('style');
  st.textContent=`#mascot{position:fixed;right:14px;bottom:14px;z-index:40;display:flex;align-items:flex-end;gap:6px;pointer-events:none;flex-direction:row-reverse}
  #mascot .owl{font-size:4.2rem;filter:drop-shadow(0 4px 0 rgba(0,0,0,.2));transition:transform .3s}
  #mascot .owl.jump{animation:owlj .6s}
  #mascot .owl.sad{animation:owls .6s}
  @keyframes owlj{30%{transform:translateY(-30px) rotate(-10deg)}60%{transform:translateY(0) rotate(8deg)}}
  @keyframes owls{25%{transform:rotate(-12deg)}75%{transform:rotate(12deg)}}
  #mascot .bubble{background:#fff;border-radius:18px 18px 4px 18px;padding:10px 16px;font-size:1.3rem;color:#333;box-shadow:0 4px 0 rgba(0,0,0,.15);margin-bottom:46px;opacity:0;transform:scale(.6);transition:all .25s;max-width:220px}
  #mascot .bubble.show{opacity:1;transform:scale(1)}
  #fwCanvas{position:fixed;inset:0;pointer-events:none;z-index:50;display:none}
  #fwWin{position:fixed;inset:0;display:none;align-items:center;justify-content:center;text-align:center;font-size:clamp(2rem,7vw,4rem);color:#fff;text-shadow:4px 4px 0 #e76f51;z-index:51;pointer-events:none}`;
  document.head.appendChild(st);
})();
let mascotTimer=null;
function mascot(type,text){
  if(!DB.settings.mascot)return;
  let m=document.getElementById('mascot');
  if(!m){m=document.createElement('div');m.id='mascot';m.innerHTML='<div class="owl">🦉</div><div class="bubble"></div>';document.body.appendChild(m);}
  const owl=m.querySelector('.owl'),b=m.querySelector('.bubble');
  const list=type==='good'?PRAISE:type==='bad'?ENCOURAGE:null;
  b.textContent=text||(list?list[Math.floor(Math.random()*list.length)]:'');
  owl.className='owl';void owl.offsetWidth;owl.classList.add(type==='bad'?'sad':'jump');
  b.classList.add('show');clearTimeout(mascotTimer);mascotTimer=setTimeout(()=>b.classList.remove('show'),2600);
}
document.addEventListener('DOMContentLoaded',()=>{if(DB.settings.mascot)mascot('hi','שלום! בואו נלמד 😊');});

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
