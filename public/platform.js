// Gives app.js what it needs when Gazivo runs on its own server: answers, storage on this device, voice and downloads.
{
// the look: midnight unless the person chose another one
const LOOKS=[['','Midnight','#141b3c','#ffd21f'],['yellow','Sunny yellow','#ffd21f','#141414'],['kolam','Kolam','#f5c400','#141414'],['sky','Sky','#a9dcff','#10203a'],['mint','Mint','#a8e8c8','#0e2a20']],root_=document.documentElement;let look='';try{look=localStorage.getItem('gz-look')||''}catch{}
const wear=v=>{look=LOOKS.some(x=>x[0]==v)?v:'';if(look)root_.dataset.look=look;else delete root_.dataset.look;document.querySelector('meta[name=theme-color]').content=LOOKS.find(x=>x[0]==look)[2];for(const b of document.querySelectorAll('#lk button'))b.setAttribute('aria-pressed',b.dataset.v==look)};
document.getElementById('lk').append(...LOOKS.map(([v,name,bg,on])=>{const b=document.createElement('button');b.type='button';b.dataset.v=v;b.style.background=bg;b.style.color=on;b.append(document.createElement('i'),name);b.onclick=()=>{wear(v);try{localStorage.setItem('gz-look',v)}catch{}};return b}));wear(look);
document.getElementById('lkb').onclick=()=>document.getElementById('ld').showModal();document.getElementById('ldx').onclick=()=>document.getElementById('ld').close();
window.GAZIVO={err:{rate_limited:"You've used today's free answers for this version. Choose another version at the top, or come back after midnight UTC.",busy:'Gazivo is very busy right now. Try again in a minute.',agree:'Please finish the welcome step first. Reload the page to see it.',region:'Gazivo is not available in your country yet.',budget:"Gazivo has used today's free answers for everyone. Please come back tomorrow."}};
const shrink=async f=>{const b=await createImageBitmap(f),k=Math.min(1,1568/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(b.width*k));c.height=Math.max(1,Math.round(b.height*k));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.86).split(',')[1]};
// a small copy (510 points at most) for the photo editor, with the shape of the original
const small=async src=>{const b=await createImageBitmap(src),k=Math.min(1,510/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(b.width*k));c.height=Math.max(1,Math.round(b.height*k));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);return{data:c.toDataURL('image/jpeg',.9).split(',')[1],size:[b.width,b.height]}};
const info=fetch('/api/me').then(r=>r.json()).catch(()=>({}));let agreed=false;try{agreed=localStorage.getItem('gz-ok')=='1'}catch{}
let list=[],tier='';const pick=document.getElementById('ver');
const show=()=>{pick.replaceChildren(...list.map(v=>new Option(v.left>10?v.name:`${v.name}, ${v.left} left`,v.key,false,v.key==tier)));pick.hidden=list.length<2};
async function versions(){try{const r=await fetch('/api/versions');if(!r.ok)return;list=await r.json();if(!tier)try{tier=localStorage.getItem('ver')||''}catch{}if(!list.some(v=>v.key==tier))tier=list[0].key;show()}catch{}}
pick.onchange=()=>{tier=pick.value;try{localStorage.setItem('ver',tier)}catch{}};versions();
async function sample(messages,{kind,about,deep,voice,webSearch,images=[],lastImage,signal,onText}){
 let text='',end=null,pic=null;const fail=code=>{throw{code,...(text&&code!='refused'?{text}:{})}};
 let pics;try{pics=await Promise.all(images.map(shrink))}catch{fail('image_rejected')}
 let refs=[],size;if((images.length||lastImage)&&(await info).draw)try{const L=images.length?images.slice(0,2):lastImage?[new Blob([Uint8Array.from(atob(lastImage),c=>c.charCodeAt(0))])]:[],R=await Promise.all(L.map(small));refs=R.map(x=>x.data);size=R[0]?.size}catch{}
 // the free server sleeps when nobody visits: say so instead of leaving people guessing
 const tip=document.getElementById('tip'),was=tip.textContent,waking=setTimeout(()=>tip.textContent='Gazivo is waking up. The first answer can take up to a minute.',6000),awake=()=>{clearTimeout(waking);if(tip.textContent.startsWith('Gazivo is waking'))tip.textContent=was};
 try{const go=()=>fetch('/api/chat',{method:'POST',headers:{'content-type':'application/json'},signal,body:JSON.stringify({agreed,tz:Intl.DateTimeFormat().resolvedOptions().timeZone,messages,tier,kind,about,deep:!!deep,voice:!!voice,web:!!webSearch,images:pics,...(refs.length?{refs,size}:{})})});let r=await go();for(let n=0;n<4&&!r.ok&&!/json/.test(r.headers.get('content-type')||'');n++){await new Promise(ok=>setTimeout(ok,5000));if(signal.aborted)break;r=await go()}awake();
  if(!r.ok){versions();const e=await r.json().catch(()=>({}));fail(e.code||'upstream_error')}
  const rd=r.body.pipeThrough(new TextDecoderStream()).getReader();let buf='';
  for(;;){const{done,value}=await rd.read();if(done)break;buf+=value;const parts=buf.split('\n\n');buf=parts.pop();for(const p of parts){if(!p.startsWith('data: '))continue;const m=JSON.parse(p.slice(6));if(m.reset!==undefined){text=m.reset;if(text)onText({text,delta:''})}else if(m.image){pic={data:m.image,caption:m.caption,prompt:m.prompt};onText({text:text||' ',delta:''})}else if(m.t){text+=m.t;onText({text,delta:m.t})}else if(m.code)fail(m.code);else if(m.done)end=m}}
 }catch(e){if(signal.aborted)fail('cancelled');if(e?.code&&typeof e.code=='string')throw e;fail(navigator.onLine===false?'offline':'upstream_error')}
 versions();if(!end)fail('upstream_error');if(!text.trim()&&!pic)fail('empty_completion');return{text:text.trim()||pic?.caption||'',image:pic,live:!!end.live,suggest:end.suggest,truncated:!!end.truncated,sources:end.sources,note:end.note}}
sample.limits=async()=>({draw:!!(await info).draw,webSearch:(await info).web!==false,images:{maxCount:4}});

const open=new Promise((ok,no)=>{const r=indexedDB.open('gazivo',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});open.catch(()=>{});
const tx=async(mode,f)=>{const d=await open;return new Promise((ok,no)=>{const t=d.transaction('kv',mode),q=f(t.objectStore('kv'));t.oncomplete=()=>ok(q?.result);t.onerror=t.onabort=()=>no(t.error)})};
const snap=(id,v)=>({id,exists:v!==undefined,data:()=>v,metadata:{}});
const db={doc:p=>({get:async()=>snap(p.split('/').pop(),await tx('readonly',s=>s.get(p))),delete:()=>tx('readwrite',s=>s.delete(p)),
  set:async v=>{if(p.startsWith('feedback/')){const r=await fetch('/api/feedback',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(v.items.at(-1))});if(!r.ok)throw 0}await tx('readwrite',s=>s.put(v,p))}}),
 collection:c=>({get:async()=>{const range=IDBKeyRange.bound(c+'/',c+'/\uffff'),[k,v]=await Promise.all([tx('readonly',s=>s.getAllKeys(range)),tx('readonly',s=>s.getAll(range))]);return{docs:k.map((x,i)=>snap(x.split('/').pop(),v[i]))}}})};
const user={id:async()=>'me'};
navigator.storage?.persist?.().catch(()=>{});
// the free server sleeps after 15 quiet minutes; while Gazivo is open on screen, keep it awake so the next answer starts at once
setInterval(()=>{if(!document.hidden)fetch('/healthz').catch(()=>{})},540000);

const lang=s=>/[\u0B80-\u0BFF]/.test(s)?'ta-IN':/[\u0900-\u097F]/.test(s)?'hi-IN':/[\u0C00-\u0C7F]/.test(s)?'te-IN':/[\u0D00-\u0D7F]/.test(s)?'ml-IN':/[\u0C80-\u0CFF]/.test(s)?'kn-IN':/[\u0600-\u06FF]/.test(s)?'ar':/[\u3040-\u30FF]/.test(s)?'ja-JP':/[\u4E00-\u9FFF]/.test(s)?'zh-CN':/[\uAC00-\uD7AF]/.test(s)?'ko-KR':/[\u0400-\u04FF]/.test(s)?'ru-RU':'';
// Reading aloud: the best voice on the device for the language, or a voice from the server when the device has none
let playing=null;const voices=()=>new Promise(ok=>{const v=window.speechSynthesis?.getVoices()||[];if(v.length||!window.speechSynthesis)return ok(v);const t=setTimeout(()=>ok(speechSynthesis.getVoices()),900);speechSynthesis.addEventListener('voiceschanged',()=>{clearTimeout(t);ok(speechSynthesis.getVoices())},{once:true})});
const bestVoice=(L,l)=>L.filter(v=>v.lang.replace('_','-').toLowerCase().startsWith(l.slice(0,2).toLowerCase())).sort((a,b)=>score(b,l)-score(a,l))[0],score=(v,l)=>(/natural|neural|enhanced|premium/i.test(v.name)?4:0)+(/google|online/i.test(v.name)?2:0)+(v.lang.replace('_','-')==l?1:0);
const tts={stop:()=>{window.speechSynthesis?.cancel();if(playing){playing.pause();playing.done?.();playing=null}},
 speak:async lines=>{tts.stop();const all=lines.map(x=>x.text).join('\n'),l=lang(all)||'en-IN',V=await voices(),v=bestVoice(V,l);
  if(!v){const r=await fetch('/api/say',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({agreed,text:all.slice(0,600)})});if(!r.ok)throw{code:'no_voice'};const u=URL.createObjectURL(await r.blob()),a=playing=new Audio(u);await new Promise((ok,no)=>{a.done=ok;a.onended=ok;a.onerror=()=>no({code:'stopped'});a.play().catch(no)}).finally(()=>URL.revokeObjectURL(u));if(playing===a)playing=null;return}
  for(const part of all.match(/[^.!?।\n]{1,200}[.!?।\n]*|.{1,200}/gs)||[]){if(!part.trim())continue;await new Promise((ok,no)=>{const u=new SpeechSynthesisUtterance(part.trim()),pv=bestVoice(V,lang(part)||l)||v;u.voice=pv;u.lang=pv.lang;u.rate=1.02;u.onend=ok;u.onerror=()=>no({code:'stopped'});speechSynthesis.speak(u)})}}};
const downloads={save:async({filename,data})=>{const a=document.createElement('a'),u=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:'text/markdown'}));a.href=u;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(u),5000);return{status:'saved'}}};
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let dictation=null;
if(SR){let final=()=>{},part=()=>{},state=()=>{};const r=new SR();r.continuous=true;r.interimResults=true;r.lang=navigator.language;r.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++)(e.results[i].isFinal?final:part)({text:e.results[i][0].transcript})};let ok,no;r.onstart=()=>{state({state:'listening'});ok?.()};r.onerror=e=>no?.({code:e.error=='not-allowed'?'not_granted':'failed'});r.onend=()=>state({state:'idle'});
 dictation={start:()=>new Promise((a,b)=>{ok=a;no=b;r.start()}),stop:async()=>r.stop(),onFinal:f=>final=f,onPartial:f=>part=f,onState:f=>state=f}}
// The ear: records only while listening, notices when the person starts and stops talking, and sends the sound to be written down
const EAR=navigator.mediaDevices?.getUserMedia&&window.AudioWorkletNode;let ear=null;
const wav=(pieces,rate)=>{let n=0;for(const p of pieces)n+=p.length;const x=new Float32Array(n);n=0;for(const p of pieces){x.set(p,n);n+=p.length}const k=rate/16000,m=Math.floor(n/k),b=new DataView(new ArrayBuffer(44+m*2)),w=(o,s)=>{for(let i=0;i<s.length;i++)b.setUint8(o+i,s.charCodeAt(i))};let top=0;for(const v of x)top=Math.max(top,Math.abs(v));const gain=Math.min(8,.85/Math.max(top,.02));
 w(0,'RIFF');b.setUint32(4,36+m*2,true);w(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);b.setUint32(24,16000,true);b.setUint32(28,32000,true);b.setUint16(32,2,true);b.setUint16(34,16,true);w(36,'data');b.setUint32(40,m*2,true);for(let i=0;i<m;i++){const s=Math.floor(i*k),e=Math.max(s+1,Math.floor((i+1)*k));let t=0;for(let j=s;j<e;j++)t+=x[j];b.setInt16(44+i*2,Math.max(-1,Math.min(1,t/(e-s)*gain))*32767,true)}
 const u=new Uint8Array(b.buffer);let o='';for(let i=0;i<u.length;i+=32768)o+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(o)};
// resolves with the sound of one turn, or null if nobody spoke. onLevel(0 to 1) moves the eye
async function record({onLevel=()=>{},onSpeech=()=>{},quiet=1100,wait=9000,most=28000}={}){let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}})}catch(e){throw{code:e.name=='NotAllowedError'?'not_granted':'failed'}}
 const c=new(window.AudioContext||window.webkitAudioContext)();try{await c.resume();await c.audioWorklet.addModule('/ear.js')}catch{stream.getTracks().forEach(t=>t.stop());c.close();throw{code:'failed'}}
 return new Promise(ok=>{const src=c.createMediaStreamSource(stream),node=new AudioWorkletNode(c,'ear'),all=[],pre=[];let floor=.006,loud=0,last=0,talk=false,end=false,t=0,sum=0,cnt=0;
  const finish=keep=>{if(end)return;end=true;ear=null;node.port.onmessage=null;src.disconnect();stream.getTracks().forEach(x=>x.stop());c.close();ok(keep&&talk?wav(all,c.sampleRate):null)};ear={stop:()=>finish(true),cancel:()=>finish(false)};
  node.port.onmessage=({data})=>{for(const v of data)sum+=v*v;cnt+=data.length;(talk?all:pre).push(data);if(!talk)while(pre.length*data.length>c.sampleRate*.5)pre.shift();if(cnt<c.sampleRate*.03)return;const ms=cnt/c.sampleRate*1000,r=Math.sqrt(sum/cnt);sum=cnt=0;t+=ms;onLevel(Math.min(1,r*9));const line=Math.max(.011,floor*2.6);
   if(r>line){loud+=ms;last=t;if(!talk&&loud>110){talk=true;all.push(...pre);onSpeech()}}else{loud=Math.max(0,loud-ms*.5);floor=floor*.95+r*.05;floor=Math.min(floor,.04)}
   if(talk&&t-last>quiet||t>most)finish(true);else if(!talk&&t>wait)finish(false)};src.connect(node);node.connect(c.destination)})}
async function heard(audio,hint=''){const r=await fetch('/api/hear',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({agreed,audio,hint})});if(!r.ok)throw{code:(await r.json().catch(()=>({}))).code||'failed'};return(await r.json()).text}
if(EAR){let final=()=>{},state=()=>{};const old=dictation;const mine={record,heard,cancel:()=>ear?.cancel(),onFinal:f=>{final=f;old?.onFinal(f)},onPartial:f=>old?.onPartial(f),onState:f=>{state=f;old?.onState(f)},stop:async()=>{ear?.stop()},
  start:async()=>{const go=record({quiet:1600,wait:12000});let bad;const watch=go.catch(e=>{bad=e;return null});await new Promise(r=>setTimeout(r,60));if(bad)throw bad;state({state:'listening'});watch.then(async a=>{if(bad){state({state:'idle'});return}state({state:'writing'});try{if(a){const text=await heard(a,document.getElementById('msg').value);if(text)final({text})}}catch{document.getElementById('tip').textContent='Your voice could not be written down just now. Try again, or type.'}state({state:'idle'})})}};
 dictation=info.then(m=>m.hear?mine:old)}
const all={sample,db,user,tts,downloads,dictation};window.claude={use:async n=>(await all[n])||null};

// Sign in with Google: Google's script loads only after someone asks to sign in.
{const $=i=>document.getElementById(i),J={method:'POST',headers:{'content-type':'application/json'}};let me={};
let first=true;const load=async()=>{try{me=first?await info:await(await fetch('/api/me')).json();first=false;if(me.research===false)document.querySelector('[data-w=res]').hidden=true;$('gin').hidden=!me.google||me.signedIn;$('gout').hidden=!me.signedIn}catch{}};load();
const script=()=>window.google?.accounts?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=ok;s.onerror=()=>{s.remove();no()};document.head.append(s)});
const google_=async(box,err,done)=>{err.textContent='';try{await script();google.accounts.id.initialize({client_id:me.google,nonce:me.nonce,callback:async({credential})=>{const r=await fetch('/api/signin',{...J,body:JSON.stringify({credential})}).catch(()=>null);if(!r?.ok){err.textContent='Sign-in did not work. Please try again.';return}done();load();versions()}});box.replaceChildren();google.accounts.id.renderButton(box,{theme:'outline',size:'large',text:'continue_with',width:280})}catch{err.textContent='Google sign-in could not be loaded. Check your connection or ad blocker.'}};
$('gin').onclick=()=>{$('gd').showModal();google_($('gbtn'),$('gerr'),()=>$('gd').close())};
// the welcome page: shown once, before the first question
const enter=()=>{agreed=true;try{localStorage.setItem('gz-ok','1')}catch{}$('hello').close();if(location.hash=='#get')window.gazivoGet()};
if(!agreed){$('hello').showModal();$('hello').addEventListener('cancel',e=>e.preventDefault());$('hg').classList.add('off');let asked=false;$('h18').onchange=()=>{const on=$('h18').checked;$('hs').disabled=!on;$('hg').classList.toggle('off',!on);if(on&&!asked){asked=true;info.then(m=>{if(m.google)google_($('hg'),$('herr'),enter)})}};$('hs').onclick=enter;addEventListener('load',()=>{if(window.gazivoEye)$('heye').innerHTML=window.gazivoEye()})}
$('gdx').onclick=()=>$('gd').close();$('gout').onclick=async()=>{await fetch('/api/signout',{...J,body:'{}'}).catch(()=>{});window.google?.accounts?.id.disableAutoSelect();load();versions()}}

if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
// Get the app: Chrome and Edge install it in one tap; other browsers get short steps for the device
const $=i=>document.getElementById(i),inApp=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;let ask=null;
const os=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform=='MacIntel'&&navigator.maxTouchPoints>1)?'ios':/Android/.test(navigator.userAgent)?'android':'pc';
const ready=()=>{$('inst').hidden=$('getb').hidden=inApp();$('gago').hidden=!ask;for(const d of $('ga').querySelectorAll('[data-os]'))d.hidden=!!ask||d.dataset.os!=os};
const install=async()=>{const a=ask;ask=null;ready();a.prompt();const c=await a.userChoice.catch(()=>null);if(c?.outcome=='accepted'){$('ga').close();$('inst').hidden=$('getb').hidden=true}};
window.gazivoGet=()=>{if(inApp())return;history.replaceState(null,'',location.pathname);ready();if(!$('ga').open)$('ga').showModal()};
$('inst').onclick=$('getb').onclick=()=>ask?install():window.gazivoGet();$('gago').onclick=()=>ask&&install();$('gax').onclick=()=>$('ga').close();
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;ready()});addEventListener('appinstalled',()=>{ask=null;$('inst').hidden=$('getb').hidden=true});ready();if(agreed&&location.hash=='#get')window.gazivoGet();
}
