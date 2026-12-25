// Two guided screens on top of the chat: a mock interview with a score, and tools for small shops.
// They use the same answers, limits, voice and on-device storage as the chat (window.claude, from platform.js).
{
const $=i=>document.getElementById(i);
const el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
const btn=(x,f,c)=>{const b=el('button',x,c);b.type='button';b.onclick=()=>f(b);return b};
const row=(...k)=>{const d=el('div',null,'act');d.append(...k.filter(Boolean));return d};
const flash=(b,x)=>{const o=b.dataset.o??=b.textContent;b.textContent=x;setTimeout(()=>b.textContent=o,1600)};
const copy=async(b,s)=>{try{await navigator.clipboard.writeText(s);flash(b,'Copied')}catch{flash(b,'Copy failed')}};
const use=n=>window.claude?.use?window.claude.use(n).catch(()=>null):Promise.resolve(null);
const str=(v,n=2000)=>typeof v=='string'?v.trim().slice(0,n):'';
const SITE='https://gazivo.onrender.com';
const whatsapp=get=>{const a=el('a','Open in WhatsApp','wa');a.target='_blank';a.rel='noopener';a.href='https://wa.me/';a.onclick=()=>{a.href='https://wa.me/?text='+encodeURIComponent(get())};return a};

// ---------- fields ----------
let ids=0;
function field(label,{value='',ph='',max=200,area=false,note='',type='text',on}={}){const d=el('div',null,'fl'),l=el('label',label),i=el(area?'textarea':'input'),id='t'+ids++;l.htmlFor=i.id=id;if(!area)i.type=type;if(type=='number'){i.min=0;i.step='any';i.inputMode='decimal'}else i.maxLength=max;i.value=value;i.placeholder=ph;d.append(l,i);if(note){const n=el('p',note,'note');n.id=id+'n';i.setAttribute('aria-describedby',n.id);d.append(n)}if(on)i.addEventListener('input',()=>on(i.value));return{d,i}}
function chips(label,list,value,on){const d=el('div',null,'fl'),g=el('div',null,'chips'),l=el('span',label,'lbl');l.id='t'+ids++;g.setAttribute('role','group');g.setAttribute('aria-labelledby',l.id);const set=v=>{for(const b of g.children)b.setAttribute('aria-pressed',b.dataset.v==v)};
 g.append(...list.map(([v,t])=>{const b=btn(t,()=>{set(v);on(v)});b.dataset.v=v;return b}));set(value);d.append(l,g);return d}
const LANGS=[['en','English'],['ta','தமிழ்'],['tl','Tanglish']];

// ---------- one answer in a fixed shape ----------
const ERR={cancelled:'Stopped.',offline:'You seem to be offline. Check your connection and try again.',refused:"Gazivo can't help with that. Try different words.",shape:'The answer came back incomplete. Please try again.',...window.GAZIVO?.err};
const said=e=>ERR[e?.code]||'Something went wrong. Nothing you typed is lost: try again.';
async function work(kind,input,fit,signal){const sample=await use('sample');if(!sample)throw{code:'upstream_error'};
 for(let n=0;;n++){const r=await sample([{role:'user',content:JSON.stringify(input)}],{kind,signal,onText(){}});
  try{const t=r.text;return fit(JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1)))}catch{if(n)throw{code:'shape'}}}}
// Shows the thinking eye and a clock in `host` while `job` runs. Returns the result, or null after showing what went wrong.
async function wait(host,label,run,job){const c=run.ctl=new AbortController,w=el('div',null,'a think'),p=el('p','','note'),t0=Date.now();p.setAttribute('role','status');if(window.gazivoEye)w.innerHTML=window.gazivoEye();w.append(p,row(btn('Stop',()=>c.abort())));
 const tick=()=>{const s=Math.round((Date.now()-t0)/1000);p.textContent=`${label} ${s} s`+(s>9?'. If Gazivo was asleep, the first answer can take up to a minute.':'')};tick();const clock=setInterval(tick,1000);host.replaceChildren(w);w.scrollIntoView({block:'nearest'});
 try{const r=await job(c.signal);host.replaceChildren();return r}catch(e){const m=el('p',said(e),'bad');m.setAttribute('role','alert');host.replaceChildren(m);return null}finally{clearInterval(clock);run.ctl=null}}

// ---------- kept on this device ----------
const keep={async get(k){try{const d=await use('db'),u=await(await use('user')).id();return(await d.doc(`data/users/${u}/${k}`).get()).data()||null}catch{return null}},
 async set(k,v){try{const d=await use('db'),u=await(await use('user')).id();await d.doc(`data/users/${u}/${k}`).set(JSON.parse(JSON.stringify(v)))}catch{}}};

// ---------- speaking an answer ----------
let mic=null,tts=null;use('dictation').then(d=>mic=d);use('tts').then(t=>tts=t);
const VOICE={en:'en-IN',ta:'ta-IN',tl:'ta-IN'};
const ear={off:null,stop:async()=>{const h=window.gazivoHear;if(!h)return;mic.stop();await Promise.race([h.ended,new Promise(r=>setTimeout(r,1500))]);if(window.gazivoHear===h)h.close()}};
function speakInto(ta,lang,out){return btn('Speak',async b=>{if(window.gazivoHear){await ear.stop();return}
 tts?.stop();let end;const ended=new Promise(r=>end=r),h=window.gazivoHear={ended,text(t,final){if(final&&t.trim()){ta.value=(ta.value.trimEnd()+' '+t.trim()).trimStart();ta.dispatchEvent(new Event('input'))}out.textContent=final?'Listening…':'Listening… '+t},state(on){if(!on)h.close()},close(){if(window.gazivoHear===h)window.gazivoHear=null;b.textContent='Speak';b.setAttribute('aria-pressed',false);out.textContent='';end()}};
 b.textContent='Stop';b.setAttribute('aria-pressed',true);out.textContent='Listening…';
 try{await mic.start(VOICE[lang])}catch(e){h.close();out.textContent=e?.code=='not_granted'?'The microphone is not allowed for this page. You can type instead.':'The microphone did not start. You can type instead.'}})}

// ---------- mock interview ----------
const LEVELS=[['fresher','Fresher'],['1 to 3 years','1 to 3 years'],['more than 3 years','3+ years']];
const ROLES=['Accounts assistant','Sales executive','Customer support','Software developer','Bank clerk','HR executive','Teacher','Data entry'];
const tamil=/^ta/i.test(navigator.language);
const iv={run:{},set:{role:'',level:'fresher',ask:'en',help:tamil?'ta':'en',about:''},now:null,past:[]};
const saveIv=()=>keep.set('practice',{set:iv.set,now:iv.now,past:iv.past.slice(-20)});
const total=r=>Math.round(r.reduce((n,x)=>n+x.score,0)*10/r.length);
const page=(...k)=>{const p=$('ivp');p.replaceChildren(...k.filter(Boolean));$('iv').scrollTop=0;return p};
function setup(){const s=iv.set,out=el('div'),role=field('Which job?',{value:s.role,ph:'Such as: accounts assistant',max:80,on:v=>s.role=v}),pick=el('div',null,'chips');pick.append(...ROLES.map(r=>btn(r,()=>{role.i.value=s.role=r})));role.d.append(pick);
 const about=field('About you (optional)',{area:true,value:s.about,max:600,ph:'Such as: B.Com 2026, know Tally and Excel, did a 2 month internship',note:'Helps with the questions. Leave out your phone number, address and ID numbers.',on:v=>s.about=v});
 const go=btn('Start the interview',async()=>{if(!s.role.trim()){out.replaceChildren(el('p','Type the job first.','bad'));role.i.focus();return}saveIv();go.disabled=true;
  const q=await wait(out,'Writing your questions…',iv.run,sig=>work('iv_ask',{role:s.role.trim(),level:s.level,about:s.about.trim(),ask:s.ask,help:s.help,avoid:iv.past.filter(p=>p.role==s.role.trim()).slice(-3).flatMap(p=>p.qs||[])},o=>{const l=o.questions.map(x=>({q:str(x.q,600),tip:str(x.tip,400)})).filter(x=>x.q).slice(0,5);if(l.length<5)throw 0;return l},sig));
  go.disabled=false;if(!q)return;iv.now={role:s.role.trim(),level:s.level,ask:s.ask,help:s.help,qs:q,ans:q.map(()=>''),i:0};saveIv();question()},'main');
 const n=iv.now,last=iv.past.slice(-5);
 page(el('h2','Practise before the real interview'),el('p','You get 5 questions. Type or speak your answers, then see your score and a better version of each answer.'),
  n&&row(btn(`Continue: ${n.role}, question ${n.i+1} of ${n.qs.length}`,question,'main')),
  last.length>0&&el('p','Your last scores out of 100: '+last.map(p=>`${p.score} (${p.role})`).join(', '),'note'),
  role.d,chips('Your experience',LEVELS,s.level,v=>s.level=v),chips('Interview language',LANGS,s.ask,v=>s.ask=v),chips('Explain my mistakes in',LANGS,s.help,v=>s.help=v),about.d,row(go),out,el('p','A full interview uses 2 of today’s messages.','note'))}
function question(){const n=iv.now,q=n.qs[n.i],end=n.i==n.qs.length-1,out=el('p','','note'),host=el('div'),ta=field('Your answer',{area:true,value:n.ans[n.i],max:3000,ph:'Answer as you would in the room',on:v=>n.ans[n.i]=v});ta.i.classList.add('tall');ta.i.addEventListener('change',saveIv);out.setAttribute('role','status');
 const bar=el('progress');bar.max=n.qs.length;bar.value=n.i+1;bar.setAttribute('aria-label','Interview progress');
 const tip=el('details'),sum=el('summary','What do they want to hear?');tip.append(sum,el('p',q.tip));
 const move=async k=>{await ear.stop();tts?.stop();n.i+=k;saveIv();question()};
 const next=btn(end?'Finish and get my score':'Next question',async()=>{if(!end)return move(1);await ear.stop();tts?.stop();if(!n.ans.some(a=>a.trim())){host.replaceChildren(el('p','Answer at least one question to get a score.','bad'));return}
  next.disabled=true;await mark(host);next.disabled=false},'main');
 const h=el('h2',q.q);h.tabIndex=-1;page(el('p',`Question ${n.i+1} of ${n.qs.length}, ${n.role}`,'lbl'),bar,h,row(tts&&btn('Listen',b=>{if(b.textContent=='Stop'){tts.stop();return}b.textContent='Stop';tts.speak([{text:q.q}]).catch(()=>{}).finally(()=>b.textContent='Listen')})),q.tip&&tip,ta.d,row(mic&&speakInto(ta.i,n.ask,out)),out,row(n.i>0&&btn('Back',()=>move(-1)),next),host);h.focus({preventScroll:true})}
async function mark(host){const n=iv.now,r=await wait(host,'Marking your answers…',iv.run,sig=>work('iv_score',{role:n.role,level:n.level,ask:n.ask,help:n.help,answers:n.qs.map((x,i)=>({question:x.q,answer:n.ans[i].trim()}))},o=>{if(o.results.length!=n.qs.length)throw 0;
  return{results:o.results.map((x,i)=>{const v=Number(x.score);if(!Number.isFinite(v))throw 0;return{score:n.ans[i].trim()?Math.max(0,Math.min(10,Math.round(v))):0,good:n.ans[i].trim()?str(x.good):'',fix:str(x.fix),better:str(x.better)}}),focus:(Array.isArray(o.focus)?o.focus:[]).map(x=>str(x,300)).filter(Boolean).slice(0,3),summary:str(o.summary)}},sig));
 if(!r)return;const score=total(r.results),before=iv.past.findLast(p=>p.role==n.role&&p.level==n.level);iv.past.push({at:Date.now(),role:n.role,level:n.level,score,qs:n.qs.map(x=>x.q)});iv.now=null;saveIv();result(n,r,score,before)}
function result(n,r,score,before){const d=before&&score-before.score,big=el('p',null,'big');big.append(el('b',String(score)),' out of 100');
 const all=`Mock interview: ${n.role}\nScore: ${score} out of 100\n\n${r.summary}\n\n`+n.qs.map((q,i)=>{const x=r.results[i];return`${i+1}. ${q.q}\nMy answer: ${n.ans[i].trim()||'(skipped)'}\nScore: ${x.score}/10${x.good?`\nGood: ${x.good}`:''}\nFix: ${x.fix}\nBetter answer: ${x.better}`}).join('\n\n')+(r.focus.length?'\n\nPractise next:\n'+r.focus.map(f=>'- '+f).join('\n'):'');
 const cards=n.qs.map((q,i)=>{const x=r.results[i],c=el('div',null,'wg'),line=(t,v)=>{if(!v)return'';const p=el('p');p.append(el('b',t+' '),v);return p};c.append(el('b',`${i+1}. ${q.q}`),el('p',`${x.score} out of 10`,'sc'),line('You said:',n.ans[i].trim()||'You skipped this one.'),line('Good:',x.good),line('Fix:',x.fix),line('Better answer:',x.better));if(x.better)c.append(row(btn('Copy better answer',b=>copy(b,x.better))));return c});
 const focus=el('ul');focus.append(...r.focus.map(f=>el('li',f)));
 const share=whatsapp(()=>`I scored ${score} out of 100 in a mock interview for ${n.role} on Gazivo. Try yours, it's free: ${SITE}/interview`);share.textContent='Share my score on WhatsApp';
 page(el('h2',n.role),big,d!=null&&el('p',d>0?`Up ${d} from last time.`:d<0?`Down ${-d} from last time. Different questions can do that.`:'Same as last time.'),r.summary&&el('p',r.summary),row(btn('Answer these again',()=>{iv.now={...n,ans:n.qs.map(()=>''),i:0};saveIv();question()},'main'),btn('New interview',setup),btn('Copy everything',b=>copy(b,all))),r.focus.length>0&&el('h3','Practise next'),r.focus.length>0&&focus,el('h3','Your answers'),...cards,row(share),el('p','This score is practice guidance from an AI, not a prediction of a real interview. Fill in every ____ with your own true details.','note'))}

// ---------- shop tools ----------
const shop={run:{},me:{name:'',sells:'',area:'',phone:'',lang:tamil?'ta':'en',look:'sun',shape:'status',by:true},tab:'offer',text:{offer:'',until:'',ask:'',facts:'',review:'',done:''},cost:{item:'',other:'',margin:'',tax:'',sell:''}};
const saveShop=()=>keep.set('shop',shop.me);
const sign=()=>[shop.me.name,shop.me.area,shop.me.phone&&'Phone: '+shop.me.phone].map(x=>(x||'').trim()).filter(Boolean).join('\n');
const facts=()=>({name:shop.me.name.trim(),sells:shop.me.sells.trim(),area:shop.me.area.trim()}); // the phone number is never sent
function shopPage(){const m=shop.me,host=el('div'),box=el('details',null,'card'),mine=el('summary',m.name?'Your shop: '+m.name:'First, add your shop'),body=el('div');box.open=!m.name||!m.sells;
 for(const[k,l,ph,o]of[['name','Shop name','Such as: Sri Sai Tailoring',{max:60}],['sells','What you sell or do','Such as: blouse stitching, alterations',{max:200}],['area','Area','Such as: Velachery, Chennai',{max:80}],['phone','Phone for customers (optional)','',{max:20,type:'tel',note:'Stays on this device. It is added to your poster and messages here, and is never sent to the AI.'}]]){const f=field(l,{value:m[k],ph,...o,on:v=>{m[k]=v;if(k=='name')mine.textContent=v?'Your shop: '+v:'First, add your shop'}});f.i.addEventListener('change',saveShop);f.i.addEventListener('input',()=>{if(m.name.trim()&&m.sells.trim())host.querySelector('.bad')?.remove()});f.i.dataset.k=k;body.append(f.d)}
 box.append(mine,body);const TABS=[['offer','Offer and poster'],['reply','Customer reply'],['review','Review reply'],['price','Selling price']],tab=v=>{shop.run.ctl?.abort();shop.tab=v;host.replaceChildren(...MAKE[v]())};
 $('shp').replaceChildren(box,chips('What do you need?',TABS,shop.tab,tab),host);tab(shop.tab)}
const ready=out=>{if(shop.me.name.trim()&&shop.me.sells.trim())return true;out.replaceChildren(el('p','Add your shop name and what you sell at the top first.','bad'));const d=$('shp').querySelector('details');d.open=true;d.querySelector(`[data-k=${shop.me.name.trim()?'sells':'name'}]`).focus();return false};
const editable=(label,text,extra=[])=>{const f=field(label,{area:true,value:text,max:4000});f.i.classList.add('tall');f.d.append(row(btn('Copy',b=>copy(b,f.i.value)),...extra.map(x=>x(f.i))));return f.d};
const fillIn=l=>l.length?el('p','Fill in before you send: '+l.join(', '),'bad'):'';
const list=v=>(Array.isArray(v)?v:[]).map(x=>str(x,200)).filter(Boolean);
const MAKE={
offer(){const t=shop.text,m=shop.me,out=el('div'),a=field('Your offer',{area:true,value:t.offer,max:500,ph:'Such as: 10% off blouse stitching for Pongal, minimum 2 pieces',on:v=>t.offer=v}),u=field('Ends on (optional)',{value:t.until,ph:'Such as: 14 January',max:60,on:v=>t.until=v});
 const go=btn('Make poster and messages',async()=>{if(!ready(out))return;if(!t.offer.trim()){out.replaceChildren(el('p','Type your offer first.','bad'));a.i.focus();return}go.disabled=true;
  const o=await wait(out,'Writing your offer…',shop.run,sig=>work('shop_offer',{shop:facts(),offer:t.offer.trim(),until:t.until.trim(),lang:m.lang},x=>{const r={head:str(x.head,80),lines:list(x.lines).slice(0,3),until:t.until.trim()?str(x.until,80):'',message:str(x.message),caption:str(x.caption)};if(!r.head||!r.message)throw 0;return r},sig));
  go.disabled=false;if(!o)return;const add=x=>[x,sign()].filter(Boolean).join('\n\n');out.replaceChildren(poster(o),editable('WhatsApp message',add(o.message),[i=>whatsapp(()=>i.value)]),o.caption?editable('Instagram or Facebook caption',add(o.caption)):'',el('p','Check the offer and date before you post. Send offers only to customers who agreed to get them.','note'));out.scrollIntoView({block:'start'})},'main');
 return[a.d,u.d,chips('Language',LANGS,m.lang,v=>{m.lang=v;saveShop()}),row(go),out]},
reply(){const t=shop.text,out=el('div'),a=field('What the customer wrote',{area:true,value:t.ask,max:2000,ph:'Paste the message, without their name or number',on:v=>t.ask=v}),b=field('What is true (optional)',{area:true,value:t.facts,max:600,ph:'Such as: ₹500, ready in 4 days, closed on Sunday',on:v=>t.facts=v});return[a.d,b.d,...answerer('Write my reply','Writing your reply…','shop_reply',out,a.i,()=>({message:t.ask.trim(),facts:t.facts.trim()}),true)]},
review(){const t=shop.text,out=el('div'),a=field('The review',{area:true,value:t.review,max:2000,ph:'Paste the review here',on:v=>t.review=v}),b=field('What happened, or what you will do (optional)',{area:true,value:t.done,max:600,ph:'Such as: tailor was on leave, we will redo it free',on:v=>t.done=v});return[a.d,b.d,...answerer('Write my reply','Writing your reply…','shop_review',out,a.i,()=>({review:t.review.trim(),facts:t.done.trim()}),false)]},
price(){const c=shop.cost,out=el('div'),n=k=>{const v=parseFloat(c[k]);return Number.isFinite(v)&&v>=0?v:0},f=v=>'₹'+new Intl.NumberFormat('en-IN',{maximumFractionDigits:2}).format(v),line=(a,b)=>{const p=el('p',null,'ln2');p.append(el('span',a),el('b',b));return p};
 const show=()=>{const cost=n('item')+n('other'),g=n('margin'),x=n('tax'),s=n('sell'),k=[];if(!cost){out.replaceChildren(el('p','Enter what one item costs you to see the price.','note'));return}
  if(g>=100)k.push(el('p','Profit has to be below 100% of the selling price.','bad'));else if(g>0){const p=cost/(1-g/100);k.push(el('h3',`Sell at ${f(p)}`),line('Your cost',f(cost)),line('Your profit on each',f(p-cost)));if(x)k.push(line(`Customer pays with ${x}% GST`,f(p*(1+x/100))))}
  if(s){const p=s-cost;k.push(el('h3',p<0?`At ${f(s)} you lose ${f(-p)} on each`:`At ${f(s)} you earn ${f(p)} on each`),line('Margin, share of the selling price',(p/s*100).toFixed(1)+'%'),line('Markup, share of your cost',(p/cost*100).toFixed(1)+'%'));if(x)k.push(line(`Customer pays with ${x}% GST`,f(s*(1+x/100))))}
  if(!k.length)k.push(el('p','Now enter the profit you want, or a price to check.','note'));out.replaceChildren(...k)};
 const I=(k,l,note)=>field(l,{value:c[k],type:'number',note,on:v=>{c[k]=v;show()}}).d,w=el('div',null,'wg');w.append(out);show();out.setAttribute('role','status');
 return[I('item','Cost of one item (₹)'),I('other','Other cost for each, such as packing or delivery (₹)'),I('margin','Profit you want, as % of the selling price'),I('sell','Or check a price you have in mind, before GST (₹)'),I('tax','GST % (optional)','Ask your accountant which rate applies to you.'),w,el('p','Worked out on your device. It does not use any of today’s messages.','note')]}};
function answerer(label,doing,kind,out,first,input,wa){const go=btn(label,async()=>{if(!ready(out))return;if(!first.value.trim()){out.replaceChildren(el('p','Paste the message first.','bad'));first.focus();return}go.disabled=true;
 const o=await wait(out,doing,shop.run,sig=>work(kind,{shop:facts(),...input()},x=>{const r={reply:str(x.reply),fill:list(x.fill)};if(!r.reply)throw 0;return r},sig));go.disabled=false;if(!o)return;out.replaceChildren(fillIn(o.reply.includes('____')?o.fill.length?o.fill:['every ____']:[]),editable('Your reply',o.reply,wa?[i=>whatsapp(()=>i.value)]:[]),el('p','Read it once before you send it.','note'))},'main');return[row(go),out]}

// ---------- the poster: drawn here from plain text, so the words stay editable and the phone number stays on the device ----------
const LOOKS={sun:['Sun','#ffd21f','#ffc31a','#141414','#e5391b'],leaf:['Leaf','#0a6b4b','#0d7a56','#ffffff','#ffd21f'],night:['Night','#1b1464','#241b7a','#ffffff','#ffb000'],rose:['Rose','#ffd9e4','#ffcbda','#4a0d2b','#c2185b']};
const FONT='"Unbounded","Anek Tamil","Noto Sans Tamil",Arial,sans-serif',BODY='"Hanken Grotesk","Anek Tamil","Noto Sans Tamil",Arial,sans-serif';
const letters=s=>window.Intl?.Segmenter?[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(s)].map(x=>x.segment):[...s];
function wrap(x,text,w){const o=[];let l='';for(const word of text.split(/\s+/).filter(Boolean)){const t=l?l+' '+word:word;if(x.measureText(t).width<=w){l=t;continue}if(l)o.push(l);l='';if(x.measureText(word).width<=w){l=word;continue}for(const c of letters(word)){if(l&&x.measureText(l+c).width>w){o.push(l);l=''}l+=c}}if(l)o.push(l);return o}
// The largest size at which the text fits the box without cutting a word
function fit(x,text,font,w,h,max,min,gap){for(let s=max;;s-=2){x.font=font(s);const L=wrap(x,text,w),whole=text.split(/\s+/).every(t=>x.measureText(t).width<=w);if((whole&&L.length*s*gap<=h)||s<=min)return{s,L,h:L.length*s*gap}}}
function paint(cv,o){const m=shop.me,[,bg,ray,ink,hot]=LOOKS[m.look],W=1080,H=m.shape=='status'?1920:1080,x=cv.getContext('2d'),P=84;cv.width=W;cv.height=H;const tall=H>W;
 x.fillStyle=bg;x.fillRect(0,0,W,H);x.fillStyle=ray;const cy=H*.42;for(let i=0;i<24;i++){const a=i*Math.PI/12;x.beginPath();x.moveTo(W/2,cy);x.lineTo(W/2+Math.cos(a)*2400,cy+Math.sin(a)*2400);x.lineTo(W/2+Math.cos(a+Math.PI/24)*2400,cy+Math.sin(a+Math.PI/24)*2400);x.fill()}
 x.textAlign='center';x.textBaseline='middle';const put=(b,y,gap)=>{b.L.forEach((l,i)=>x.fillText(l,W/2,y+(i+.5)*b.s*gap));return y+b.h};
 const top=tall?150:64,foot=tall?300:190,name=m.name.trim();x.fillStyle=ink;let y=top;if(name){const b=fit(x,name,s=>`800 ${s}px ${FONT}`,W-2*P,tall?170:110,tall?64:50,28,1.25);y=put(b,y,1.25)}
 // the contact band at the bottom
 const by=H-foot-(tall?110:0);x.fillStyle=ink;x.fillRect(0,by,W,H-by);const line=[m.phone.trim(),m.area.trim()].filter(Boolean);x.fillStyle=bg;if(line.length){const each=(foot-(m.by?54:20))/line.length;line.forEach((t,i)=>{const b=fit(x,t,s=>`800 ${s}px ${BODY}`,W-2*P,each,i||!m.phone.trim()?tall?52:42:tall?84:62,24,1.2);put(b,by+14+i*each+(each-b.h)/2,1.2)})}
 if(m.by){x.font=`500 ${tall?28:24}px ${BODY}`;x.globalAlpha=.8;x.fillText('Made with Gazivo',W/2,tall?by+foot+10:H-26);x.globalAlpha=1}
 // the offer, centred in the space between
 const room=by-y-(tall?110:60),lines=o.lines.map(l=>l.trim()).filter(Boolean),A=fit(x,o.head.trim()||' ',s=>`800 ${s}px ${FONT}`,W-2*P,room*(lines.length||o.until?.52:.8),tall?170:132,40,1.18),B=lines.map(l=>fit(x,l,s=>`600 ${s}px ${BODY}`,W-2*P,room*.36/lines.length,tall?62:46,24,1.3)),C=o.until.trim()?fit(x,o.until.trim(),s=>`800 ${s}px ${BODY}`,W-2*P-80,tall?120:70,tall?50:38,24,1.2):null;
 const g=tall?46:22,sum=A.h+B.reduce((n,b)=>n+b.h,0)+(B.length?g:0)+(C?C.h+g+(tall?52:30):0);let q=y+(by-y-sum)/2;x.font=`800 ${A.s}px ${FONT}`;x.fillStyle=m.look=='sun'||m.look=='rose'?ink:hot;q=put(A,q,1.18)+(B.length?g:0);x.fillStyle=ink;B.forEach(b=>{x.font=`600 ${b.s}px ${BODY}`;q=put(b,q,1.3)});
 if(C){const ph=C.h+(tall?52:30);q+=g;x.font=`800 ${C.s}px ${BODY}`;const w=Math.min(W-2*P,Math.max(...C.L.map(l=>x.measureText(l).width))+90);x.fillStyle=hot;x.beginPath();x.roundRect(W/2-w/2,q,w,ph,[36,8,36,8]);x.fill();x.fillStyle=m.look=='leaf'||m.look=='night'?'#141414':'#fff';put(C,q+(ph-C.h)/2,1.2)}}
function poster(o){const d=el('div',null,'wg'),cv=el('canvas',null,'pst'),m=shop.me;cv.setAttribute('role','img');const again=()=>{paint(cv,o);cv.setAttribute('aria-label',['Offer poster:',m.name,o.head,...o.lines,o.until].filter(Boolean).join(', '))};
 const all=[m.name,m.area,o.head,...o.lines,o.until,'அ1₹'].join(' ');again();if(document.fonts)Promise.all(['800 60px "Unbounded"','800 60px "Anek Tamil"','600 60px "Anek Tamil"','800 60px "Hanken Grotesk"','600 60px "Hanken Grotesk"'].map(f=>document.fonts.load(f,all).catch(()=>{}))).then(again);
 const blob=()=>new Promise((ok,no)=>cv.toBlob(b=>b?ok(b):no(new Error('no picture')),'image/png')),name='offer-poster.png';
 const share=btn('Share poster',async b=>{try{const f=new File([await blob()],name,{type:'image/png'});await navigator.share({files:[f]})}catch(e){if(e?.name!='AbortError')flash(b,'Not available')}}),can=(()=>{try{return navigator.canShare?.({files:[new File([''],name,{type:'image/png'})]})}catch{return false}})();
 const by=el('label',null,'tick'),ck=el('input');ck.type='checkbox';ck.checked=m.by;ck.onchange=()=>{m.by=ck.checked;saveShop();again()};by.append(ck,'Show “Made with Gazivo” in small letters');
 const words=el('details'),w=el('div');words.append(el('summary','Change the words'),w);w.append(field('Headline',{value:o.head,max:80,on:v=>{o.head=v;again()}}).d,...[0,1,2].map(i=>field('Line '+(i+1),{value:o.lines[i]||'',max:120,on:v=>{o.lines[i]=v;for(let j=0;j<i;j++)o.lines[j]??='';again()}}).d),field('End date line',{value:o.until,max:80,on:v=>{o.until=v;again()}}).d);
 d.append(el('b','Your poster'),cv,row(btn('Save poster',async b=>{try{await(await use('downloads')).save({filename:name,data:await blob()});flash(b,'Saved')}catch{flash(b,'Not available')}},'main'),can&&share),chips('Shape',[['status','WhatsApp Status'],['square','Square post']],m.shape,v=>{m.shape=v;saveShop();again()}),chips('Colour',Object.entries(LOOKS).map(([k,v])=>[k,v[0]]),m.look,v=>{m.look=v;saveShop();again()}),words,by);return d}

// ---------- opening and closing ----------
let loaded;const load=()=>loaded??=Promise.all([keep.get('practice'),keep.get('shop')]).then(([p,s])=>{if(p){for(const k in iv.set)if(typeof p.set?.[k]=='string')iv.set[k]=p.set[k];iv.past=Array.isArray(p.past)?p.past:[];if(p.now?.qs?.length&&p.now.ans?.length==p.now.qs.length)iv.now=p.now}if(s){for(const k in shop.me)if(typeof s[k]==typeof shop.me[k])shop.me[k]=s[k];if(!LOOKS[shop.me.look])shop.me.look='sun'}});
const OPEN={interview:['iv',setup],shop:['sh',shopPage]};
async function show(k){await load();const[id,draw]=OPEN[k];if($(id).open)return;draw();$(id).showModal();$(id).scrollTop=0}
$('ivb').onclick=()=>show('interview');$('shb').onclick=()=>show('shop');$('ivx').onclick=()=>$('iv').close();$('shx').onclick=()=>$('sh').close();
$('iv').addEventListener('close',()=>{iv.run.ctl?.abort();tts?.stop();ear.stop();saveIv()});$('sh').addEventListener('close',()=>{shop.run.ctl?.abort();saveShop()});
// Links such as /interview and /shop open the screen, after the welcome step if this is a first visit
function link(){const k=location.hash.slice(1);if(!Object.hasOwn(OPEN,k))return;history.replaceState(null,'',location.pathname);const h=$('hello');if(h?.open)h.addEventListener('close',()=>show(k),{once:true});else show(k)}
addEventListener('hashchange',link);link();
}
