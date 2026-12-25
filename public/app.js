{
const $=i=>document.getElementById(i),main=document.querySelector('main');
const el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
const btn=(x,f,label)=>{const b=el('button',x);b.type='button';b.onclick=()=>f(b);if(label)b.setAttribute('aria-label',label);return b};
const flash=(b,x)=>{const o=b.dataset.o??=b.textContent;b.textContent=x;setTimeout(()=>b.textContent=o,1600)};
const S=window.GAZIVO||{};
const TIP='Gazivo can make mistakes. Check important answers.';

// the eye: lens, iris that can move inside it, and lashes for the big one
let eyes=0;const eye=lash=>{const id='lens'+eyes++;let l='';if(lash)for(let i=0;i<11;i++){const a=Math.PI*(1.1+i*.08),o=i%2?1.34:1.56;l+=`<path d="M${200+Math.cos(a)*196} ${142+Math.sin(a)*112}L${200+Math.cos(a)*196*o} ${142+Math.sin(a)*108*o}"/>`}
 return `<svg class="eye" viewBox="${lash?'-60 -30 520 280':'-6 32 412 220'}" width="100%" height="100%" aria-hidden="true"><g stroke="${lash?'var(--on)':'none'}" stroke-width="13" stroke-linecap="round">${l}</g><g class="lid"><clipPath id="${id}"><path d="M8 142Q200 -46 392 142Q200 330 8 142Z"/></clipPath><path d="M8 142Q200 -46 392 142Q200 330 8 142Z" fill="#fff"/><g clip-path="url(#${id})"><g class="look"><circle class="ir" cx="200" cy="142" r="76"/><circle cx="200" cy="142" r="50" fill="var(--k)"/><circle cx="200" cy="142" r="29" fill="#141414"/><circle cx="219" cy="123" r="11" fill="#fff"/></g></g><path d="M8 142Q200 -46 392 142Q200 330 8 142Z" fill="none" stroke="#141414" stroke-width="15" stroke-linejoin="round"/></g></svg>`};

// ---------- the four kinds of chat ----------
const MODE={
any:{h:'What do you want to know?',al:'About you',ph:'Such as: I live in Chennai, I run 400 m, I like short answers',
 eg:['Explain something in simple words','Help me write a message','Plan my week','Make a picture of a beach at sunset','Make a birthday poster','Quiz me on world facts']},
job:{h:'What are you preparing for?',al:'About you',ph:'Such as: final year B.Com, want an accounts job, weak in spoken English',
 eg:['Practise a job interview with me','Improve my resume','Help me practise spoken English','Quiz me on a topic','Write a job application email']},
work:{h:'What’s on your desk today?',al:'About your work',ph:'Such as: HR executive in an IT company, I use Excel, I write to managers often',
 eg:['Write a work email','Turn my notes into meeting minutes','Give me an Excel formula','Summarise a report or PDF','Prepare my presentation']},
biz:{h:'What does your business need today?',al:'About your business',ph:'Such as: Sri Sai Tailoring, Velachery, blouse stitching from ₹500, ready in 4 days, closed on Sunday',
 eg:['Reply to a customer message','Write an offer for my customers','Reply to a bad review','Work out my selling price and profit','Make an offer poster for my shop','Show my sales as a chart']},
sci:{h:'What shall we solve?',al:'About your studies',ph:'Such as: first-year engineering, I find physics and calculus hard',
 eg:['Solve a maths problem step by step','Explain a physics idea','Balance a chemical equation','Draw the graph of a function','Quiz me on science']},
res:{h:'What shall we look into?',al:'About your research',ph:'Such as: PhD student in public health, I need recent papers',
 eg:['Research a topic and cite sources','Compare what experts say','Find recent papers on a topic','Check whether a claim is true']},
code:{h:'What shall we build?',al:'About your project',ph:'Such as: beginner in Python, building a site for my cousin’s shop',
 eg:['Make a simple web page I can run here','Find the bug in my code','Explain this code to me','Teach me Python from zero']}};
const about={any:'',job:'',work:'',biz:'',sci:'',res:'',code:''};
let who='any',chats=[],cur=null,web=false,deep=false,busy=null,files=[],hear=false,touched=false;
const edited=new Set; // About boxes changed since opening: saved text must not replace these, nor be wiped by the others
let canWeb=false,canDraw=false,sample,db,root,uid,mic,tts,dl,canPics=0,saving=Promise.resolve();

// ---------- formulas, exact calculation and graphs ----------
const NPM='https://cdn.jsdelivr.net/npm/';let texLib;const waiting=new Set;
const drawTex=e=>{try{katex.render(e.dataset.tex,e,{displayMode:e.dataset.big=='1',throwOnError:true,trust:false,strict:'ignore',maxExpand:300,maxSize:20})}catch{e.textContent=e.dataset.tex}};
function tex(src,big){const e=el(big?'div':'span',src,big?'tx big':'tx');e.dataset.tex=src;e.dataset.big=big?1:0;if(window.katex)drawTex(e);else{waiting.add(e);texLib??=new Promise((ok,no)=>{const l=el('link');Object.assign(l,{rel:'stylesheet',href:NPM+'katex@0.19.1/dist/katex.min.css',integrity:'sha384-WwGtaC6ywCHxA5cstpj/3+xIZvTez8dq2IcBQaXRkenHZ7FVVq1ZROtURwfbtTlG',crossOrigin:'anonymous'});document.head.append(l);script(NPM+'katex@0.19.1/dist/katex.min.js','sha384-a1WQdjRj162i159OYq041X6I4K8NenkrI09LlPmiHg0YOb7CR+wJOraXwK9abpnE').then(ok,no)}).then(()=>{waiting.forEach(drawTex);waiting.clear()},()=>{texLib=null})}return e}
// Calculations run in a worker, away from the page, and are stopped after 5 seconds.
const WORK=`importScripts('${NPM}mathjs@15.3.0/lib/browser/math.js');const M=self.math,ev=M.evaluate,cp=M.compile,no=()=>{throw new Error('That function is not available')};M.import({import:no,createUnit:no,reviver:no,evaluate:no,parse:no,simplify:no,derivative:no,resolve:no},{override:true});
onmessage=({data:d})=>{try{if(d.expr!==undefined)postMessage({ok:M.format(ev(d.expr),{precision:14}).slice(0,4000)});else postMessage({ok:d.functions.map(f=>{const c=cp(f),o=[];for(let i=0;i<=400;i++){const x=d.from+(d.to-d.from)*i/400;let y=null;try{y=Number(c.evaluate({x}));if(!Number.isFinite(y))y=null}catch(e){if(i==400&&o.every(v=>v===null))throw e}o.push(y)}return o})})}catch(e){postMessage({bad:String(e.message||e).slice(0,300)})}}`;
let workURL;const compute=job=>new Promise((ok,no)=>{let w;try{w=new Worker(workURL??=URL.createObjectURL(new Blob([WORK],{type:'text/javascript'})))}catch{return no(new Error('The calculator is not available here. Work it out step by step and check it.'))}const end=f=>{clearTimeout(t);w.terminate();f()},t=setTimeout(()=>end(()=>no(new Error('That took too long. Try a simpler calculation.'))),15000);w.onmessage=({data:d})=>end(()=>d.ok!==undefined?ok(d.ok):no(new Error(d.bad)));w.onerror=()=>end(()=>no(new Error('The calculator is not available here. Work it out step by step and check it.')));w.postMessage(job)});
const CALC={name:'calculate',description:'Works out a mathjs expression exactly and returns the result. Handles arithmetic, percentages, fractions, powers, roots, logarithms, trigonometry in radians (or like sin(30 deg)), statistics (mean, std, median), matrices (det, inv, [[1,2],[3,4]]), complex numbers and units (5 km/h to m/s). Separate several steps with semicolons or new lines.',inputSchema:{type:'object',properties:{expression:{type:'string',description:'For example: 1500*0.9*3 or std([4,8,15,16]) or inv([[2,1],[1,3]])'}},required:['expression']},execute:async i=>compute({expr:String(i.expression||'').slice(0,2000)})};
function plot(raw){const q=JSON.parse(raw),F=q.functions?.map(String),a=Number(q.from??-10),b=Number(q.to??10);if(!F?.length||F.length>4||F.some(f=>!f||f.length>200)||!(b>a)||b-a>1e6)throw 0;const w=el('div',null,'wg'),d=el('div','Drawing the graph…','note');w.append(el('b',q.title||'Graph'),d);
 compute({functions:F,from:a,to:b}).then(Y=>{const all=Y.flat().filter(v=>v!==null).sort((x,y)=>x-y);if(!all.length)throw 0;let lo=all[Math.floor(all.length*.02)],hi=all[Math.ceil(all.length*.98)-1];if(hi-lo<1e-9){lo-=1;hi+=1}const pad=(hi-lo)*.08;lo-=pad;hi+=pad;const X=i=>50+i*530/400,Q=v=>12+(hi-v)/(hi-lo)*266,C=['var(--iris)','currentColor','#0a84d0','#c2570c'];
  const step=s=>{const p=10**Math.floor(Math.log10(s/5)),r=s/5/p;return p*(r>5?10:r>2?5:r>1?2:1)},ticks=(s,e)=>{const k=step(e-s),o=[];for(let t=Math.ceil(s/k)*k;t<=e+k*1e-6;t+=k)o.push(Math.abs(t)<k*1e-6?0:+t.toPrecision(10));return o},px=v=>50+(v-a)/(b-a)*530,line=(x1,y1,x2,y2,o)=>`<path d="M${x1} ${y1}L${x2} ${y2}" stroke="currentColor" stroke-opacity="${o}"/>`,tx=ticks(a,b),ty=ticks(lo,hi);
  let s=tx.map(v=>line(px(v),12,px(v),278,v?.13:.7)).join('')+ty.map(v=>line(50,Q(v),580,Q(v),v?.13:.7)).join('');s+=tx.map(v=>`<text x="${px(v)}" y="296" text-anchor="middle">${num(v)}</text>`).join('')+ty.map(v=>`<text x="44" y="${Q(v)+4}" text-anchor="end">${num(v)}</text>`).join('');
  s+=`<clipPath id="gp${++eyes}"><path d="M50 12H580V278H50Z"/></clipPath><g clip-path="url(#gp${eyes})">`+Y.map((L,k)=>{let p='',up=true;L.forEach((v,i)=>{if(v===null||(i&&L[i-1]!==null&&Math.abs(v-L[i-1])>(hi-lo)*3)){up=true;if(v===null)return}p+=(up?'M':'L')+X(i).toFixed(1)+' '+Math.max(-2e3,Math.min(2e3,Q(v))).toFixed(1);up=false});return`<path d="${p}" fill="none" stroke="${C[k]}" stroke-width="3.5" stroke-linejoin="round"/>`}).join('')+'</g>';
  d.className='';d.innerHTML=`<svg class="ln gr" viewBox="0 0 600 304" role="img" fill="currentColor" font-size="13">${s}</svg>`;d.firstChild.setAttribute('aria-label','Graph of '+F.join(' and '));const l=el('div',null,'lb2');F.forEach((f,i)=>{const z=el('span','y = '+f);z.style.setProperty('--c',C[i]);l.append(z)});d.append(l)}).catch(()=>{d.textContent='The graph could not be drawn: '+F.join(', ')});return w}

// ---------- playable quizzes, charts and pictures ----------
const played=new Map,num=v=>new Intl.NumberFormat(undefined,{maximumFractionDigits:2}).format(v);
function quiz(raw){const q=JSON.parse(raw),L=q.questions;if(!Array.isArray(L)||!L.length||L.length>20||L.some(x=>typeof x.q!='string'||!Array.isArray(x.options)||x.options.length<2||x.options.length>6||!Number.isInteger(x.answer)||!(x.answer in x.options)))throw 0;
 const got=played.get(raw)||[];played.set(raw,got);const w=el('div',null,'wg'),end=el('div');w.append(el('b',q.title||'Quiz'));
 const total=()=>{if(L.some((_,i)=>got[i]===undefined))return;const miss=L.filter((x,i)=>got[i]!==x.answer),a=el('div',null,'act');a.append(btn('Play again',()=>{played.delete(raw);w.replaceWith(quiz(raw))}));if(miss.length)a.append(btn('Practise what I missed',()=>push('Teach me the ones I got wrong, then quiz me on them again:\n'+miss.map(x=>'- '+x.q).join('\n'))));end.replaceChildren(el('p',`You got ${L.length-miss.length} of ${L.length}`,'sc'),a)};
 L.forEach((x,i)=>{const d=el('div',null,'qz'),o=el('div',null,'op'),y=el('p',null,'why');const show=()=>{[...o.children].forEach((b,j)=>{b.disabled=true;if(j===x.answer){b.className='yes';b.textContent='✓ '+x.options[j]}else if(j===got[i]){b.className='no';b.textContent='✗ '+x.options[j]}});y.textContent=(got[i]===x.answer?'Right. ':'Not quite. ')+(x.why||'')};
  o.append(...x.options.map((t,j)=>btn(String(t),()=>{if(got[i]!==undefined)return;got[i]=j;show();total()})));d.append(el('p',`${i+1}. ${x.q}`),o,y);if(got[i]!==undefined)show();w.append(d)});w.append(end);total();return w}
function chart(raw){const c=JSON.parse(raw),V=c.values?.map(Number),N=c.labels?.map(String);if(!V?.length||V.length!==N?.length||V.length>40||!V.every(Number.isFinite))throw 0;const w=el('div',null,'wg'),u=String(c.unit||''),f=v=>/^[₹$€£¥]$/.test(u)?u+num(v):num(v)+(u?' '+u:'');w.append(el('b',c.title||'Chart'));
 if(c.type=='line'||V.some(v=>v<0)){const hi=Math.max(...V,0),lo=Math.min(...V,0),X=i=>20+i*560/Math.max(1,V.length-1),Y=v=>30+(hi-v)/(hi-lo||1)*170,m=V.indexOf(Math.max(...V)),last=V.length-1,t=i=>`<text x="${Math.min(540,Math.max(50,X(i)))}" y="${Y(V[i])-12}" text-anchor="middle" font-size="17" font-weight="700" fill="currentColor"></text>`,d=el('div'),S=[...new Set([m,last])];d.innerHTML=`<svg class="ln" viewBox="0 0 600 215" role="img"><path d="M20 ${Y(0)}H580" stroke="currentColor" stroke-opacity=".3"/><polyline fill="none" stroke="var(--iris)" stroke-width="5" stroke-linejoin="round" points="${V.map((v,i)=>X(i)+','+Y(v)).join(' ')}"/>${V.map((v,i)=>`<circle cx="${X(i)}" cy="${Y(v)}" r="6" fill="var(--k)" stroke="var(--iris)" stroke-width="3"/>`).join('')}${S.map(t).join('')}</svg>`;[...d.querySelectorAll('text')].forEach((e,i)=>e.textContent=f(V[S[i]]));d.firstChild.setAttribute('aria-label',N.map((n,i)=>n+' '+f(V[i])).join(', '));const l=el('div',null,'lb');l.append(el('span',N[0]),el('span',N.at(-1)));w.append(d,l)}
 else{const hi=Math.max(...V)||1;V.forEach((v,i)=>{const r=el('div',null,'br'),b=el('i',f(v));b.style.setProperty('--v',v/hi);r.append(el('span',N[i]),b);w.append(r)})}return w}
// shown as an image, so nothing inside it can run or load anything
function picture(raw){const x=new DOMParser().parseFromString(raw.includes('xmlns=')?raw:raw.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"'),'image/svg+xml'),s=x.documentElement;if(s.localName!='svg'||x.querySelector('parsererror,script,foreignObject'))throw 0;const vb=(s.getAttribute('viewBox')||'').split(/[\s,]+/).map(Number),W=vb[2]||1080,H=vb[3]||1080,k=1400/Math.max(W,H);s.setAttribute('width',Math.round(W*k));s.setAttribute('height',Math.round(H*k));
 const g=el('img',null,'pic'),w=el('div'),a=el('div',null,'act');g.alt=x.querySelector('title')?.textContent||'Picture made by Gazivo';g.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(s));w.append(g);
 if(dl)a.append(btn('Save picture',async b=>{try{const c=el('canvas');c.width=Math.round(W*k);c.height=Math.round(H*k);c.getContext('2d').drawImage(g,0,0,c.width,c.height);const data=await new Promise((ok,no)=>c.toBlob(z=>z?ok(z):no(),'image/png'));await dl.save({filename:'gazivo-picture.png',data});flash(b,'Saved')}catch(e){if(e?.code!='declined')flash(b,'Not available')}}));else a.append(el('span','To save it, right-click the picture, or press and hold it on a phone.','note'));w.append(a);return w}
const MAKE={quiz,chart,plot,svg:picture},DOING={plot:'Drawing the graph…',quiz:'Making your quiz…',chart:'Drawing the chart…',svg:'Drawing your picture…'};
function widget(lang,text,done){const k=lang.toLowerCase();if(!Object.hasOwn(MAKE,k))return codeBox(lang,text,done);if(!done)return el('p',DOING[k],'note');try{return MAKE[k](text.trim())}catch{return codeBox(lang,text,done)}}

// ---------- drawing answers safely: text nodes only, never HTML ----------
function inline(p,s){for(const x of s.split(/(\\\(.+?\\\)|\*\*[^*]+\*\*|(?:^|[\s(])\*[^*\s][^*\n]*[^*\s]\*(?=[\s).,:;!?]|$)|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/)){const l=x.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);if(/^\\\(.+\\\)$/.test(x))p.append(tex(x.slice(2,-2).trim(),false));else if(l)p.append(link(l[2],l[1]));else if(/^\*\*[^*]+\*\*$/.test(x))p.append(inline(el('b'),x.slice(2,-2)));else if(/^[\s(]?\*[^*\s][^*\n]*[^*\s]\*$/.test(x)){const k=x.indexOf('*');p.append(x.slice(0,k),el('em',x.slice(k+1,-1)))}else if(/^`[^`]+`$/.test(x))p.append(el('code',x.slice(1,-1)));else p.append(x)}return p}
const link=(u,t)=>{const a=el('a',t);a.href=u;a.target='_blank';a.rel='noopener noreferrer';return a};
async function clip(b,s){try{await navigator.clipboard.writeText(s);flash(b,'Copied')}catch{flash(b,'Copy failed')}}
function codeBox(lang,text,done){const d=el('div',null,'code'),h=el('div');h.append(el('span',lang||'text'));if(done){h.append(btn('Copy',b=>clip(b,text)));if(/^html?$/i.test(lang))h.append(btn('Run',()=>play(text)))}d.append(h,el('pre',text));return d}
function play(html){const f=el('iframe');f.setAttribute('sandbox','allow-scripts');f.title='Preview of the page';f.src='/preview.html';f.onload=()=>{f.onload=null;f.contentWindow.postMessage(html,'*')};$('stage').replaceChildren(f);$('run').showModal()}
const cells=l=>l.trim().replace(/^\||\|$/g,'').split('|').map(x=>x.trim());
function md(box,t,done=true){const o=[],L=t.split('\n');let list=null;for(let i=0;i<L.length;i++){const l=L[i],f=l.match(/^\s*```\s*([\w+#.-]*)/);
 if(f){const c=[];while(++i<L.length&&!/^\s*```\s*$/.test(L[i]))c.push(L[i]);o.push(widget(f[1],c.join('\n'),done||i<L.length));list=null;continue}
 if(l.includes('|')&&/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(L[i+1]||'')&&L[i+1].includes('|')){const T=el('table'),H=el('thead'),B=el('tbody'),r=el('tr');cells(l).forEach(x=>r.append(inline(el('th'),x)));H.append(r);i+=2;for(;i<L.length&&L[i].includes('|');i++){const q=el('tr');cells(L[i]).forEach(x=>q.append(inline(el('td'),x)));B.append(q)}i--;T.append(H,B);const w=el('div',null,'tb');w.append(T);o.push(w);list=null;continue}
 const D=l.match(/^\s*(\\\[|\$\$)(.*)$/);if(D){const z=D[1]=='$$'?'$$':'\\]';let t=D[2],j=i;while(!t.includes(z)&&++j<L.length)t+='\n'+L[j];if(t.includes(z)){const k=t.indexOf(z);o.push(tex(t.slice(0,k).trim(),true));const rest=t.slice(k+2).trim();if(rest)o.push(inline(el('p'),rest));i=j;list=null;continue}if(!done){o.push(el('p','…','note'));break}}
 const h=l.match(/^#{1,6}\s+(.*)/),b=l.match(/^\s*[-*•]\s+(.*)/),n=l.match(/^\s*(\d+)[.)]\s+(.*)/),q=l.match(/^>\s?(.*)/);
 if(h){o.push(inline(el('h3'),h[1]));list=null}
 else if(b||n){const k=b?'UL':'OL';if(list?.tagName!=k){list=el(k);if(n)list.start=+n[1];o.push(list)}list.append(inline(el('li'),b?b[1]:n[2]))}
 else if(q){o.push(inline(el('blockquote'),q[1]));list=null}
 else if(/^\s*(-{3,}|\*{3,})\s*$/.test(l))list=null;
 else if(l.trim()){o.push(inline(el('p'),l));list=null}}box.replaceChildren(...o)}
// the last ">>> a | b" line holds suggested next questions
const cutNext=(t,live)=>{const m=t.match(/(?:^|\n)>>>[ \t]*([^\n]*)\s*$/);if(m)return{text:t.slice(0,m.index).trimEnd(),next:live?[]:m[1].split('|').map(x=>x.trim()).filter(x=>x&&x.length<140).slice(0,3)};return{text:live?t.replace(/\n>{1,2}$/,''):t,next:[]}};
const plain=t=>t.replace(/\\\[[\s\S]*?\\\]/g,'\n(The formula is on screen.)\n').replace(/\\[()]/g,' ').replace(/```[\s\S]*?(```|$)/g,'\n(The rest is on screen.)\n').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/[*`#>|]/g,' ').replace(/^\s*-+\s*/gm,'');

const aloud=t=>plain(t).split(/\n+/).map(x=>x.trim()).filter(Boolean).flatMap(x=>x.match(/[\s\S]{1,1800}(?=\s|$)|[\s\S]{1,1800}/g)).map(text=>({text:text.trim()}));

// ---------- feedback ----------
const mine={items:null};
async function sendNote(n){if(!db||!uid)throw 0;const d=db.doc('feedback/'+uid);if(!mine.items){const s=await d.get();if(s.metadata?.fromCache&&!s.exists)throw 0;mine.items=s.exists?[...(s.data().items||[])]:[]}const items=[...mine.items,n].slice(-40);await d.set({items});mine.items=items}
function feedback(t,host){if(host.querySelector('.fb'))return;const d=el('div',null,'fb'),r=el('div',null,'act'),tx=el('textarea'),lb=el('label'),ck=el('input'),out=el('p',null,'note');let why='';out.style.margin=0;tx.setAttribute('aria-label','What went wrong');tx.placeholder='What went wrong? (optional)';tx.maxLength=800;ck.type='checkbox';lb.append(ck,'Include this answer');
 for(const x of['Wrong','Too long','Not what I asked','Wrong language','Unkind or unsafe'])r.append(btn(x,b=>{why=x;for(const y of r.children)y.setAttribute('aria-pressed',y===b)}));
 const s=btn('Send report',async b=>{b.disabled=true;const n={at:Date.now(),good:false,why,text:tx.value.trim(),answer:ck.checked?t.content.slice(0,4000):''};try{await sendNote(n);t.fb='bad';store(cur);d.replaceChildren(el('p','Thank you. This was sent to the Gazivo team.','note'))}catch{b.disabled=false;out.textContent='Feedback could not be sent. Check your connection and try again, or copy it.';if(!d.querySelector('[data-copy]')){const c=btn('Copy feedback',k=>clip(k,`Gazivo feedback: ${why||'Problem'}. ${tx.value.trim()}${ck.checked?'\n\nAnswer:\n'+t.content:''}`));c.dataset.copy=1;const w=el('div',null,'act');w.append(c);d.append(w)}}});
 const w=el('div',null,'act');w.append(s,btn('Cancel',()=>d.remove()));d.append(el('b','Report this answer'),r,tx,lb,w,out);host.append(d);d.scrollIntoView({block:'nearest'})}

// ---------- chat view ----------
const ERR={rate_limited:'Messages were sent too quickly. Try again in a little while.',refused:"Gazivo can't help with that request. Try asking in a different way.",not_granted:'To chat, allow this page to use Claude, then reload.',sampling_disabled:"Claude isn't available for this account.",prompt_too_large:'That is too much text at once. Send a shorter part or a smaller file.',image_rejected:'That photo could not be used. Try a JPEG or PNG under 20 MB.',images_unavailable:'Photos are not available here. Send your question as text.',empty_completion:'No answer came back. Try asking in a different way.',cancelled:'Stopped.',...S.err,none:'Gazivo works when this page is open in Claude and you are signed in.'};
function mine_(t,edit){const d=el('div'),u=el('div',t.content,'u'),x=[];if(t.photos)x.push(t.photos>1?t.photos+' photos':'1 photo');(t.docs||[]).forEach(f=>x.push(f.name));if(x.length)u.append(el('div','Added: '+x.join(', '),'note'));d.append(u);
 if(edit){const r=el('div',null,'act r');r.append(btn('Edit',()=>{if(busy)return;const i=cur.turns.indexOf(t);cur.turns.length=i;$('msg').value=t.content;files=[...(t.files||[]).map(f=>({pic:f,name:f.name})),...(t.docs||[]).map(f=>({...f}))];if(!i){const c=cur;drop(c);who=c.mode;cur=null;face()}else store(cur);thumbs();draw();grow();$('msg').focus()}));d.append(r)}return d}
let speaking=null;
function answer(t,last){const d=el('div',null,'a'),b=el('div');d.innerHTML=eye();md(b,t.content);d.append(b);
 const s=(t.sources||[]).filter(x=>/^https?:\/\//.test(x.url));if(s.length){const q=el('div',null,'src');q.append(el('b','Sources'),...s.map(x=>link(x.url,x.title||x.url)));d.append(q)}
 if(t.image){const f=el('figure',null,'made'),i=el('img');i.src='data:image/jpeg;base64,'+t.image.data;i.alt=t.image.caption||'Made picture';f.append(i,el('figcaption','Made with AI'));b.before(f);const k=el('div',null,'act');k.append(btn('Save picture',async x=>{const u=Uint8Array.from(atob(t.image.data),c=>c.charCodeAt(0));try{await dl.save({filename:'gazivo-picture.jpg',data:new Blob([u],{type:'image/jpeg'})});flash(x,'Saved')}catch{flash(x,'Not available')}}));f.append(k)}
 if(t.suggest){const f=el('iframe',null,'sug');f.setAttribute('sandbox','allow-popups allow-popups-to-escape-sandbox');f.title='Google Search suggestions';f.srcdoc=t.suggest;d.append(f)}
 if(t.note)d.append(el('p',t.note,'note'));
 const r=el('div',null,'act');r.append(btn('Copy',k=>clip(k,t.content)));if(shareText(t.content))r.append(btn('Share',k=>{const text=shareText(t.content);if(navigator.share)navigator.share({text}).catch(()=>{});else clip(k,text)}));
 if(tts)r.append(btn('Listen',k=>{if(speaking===k){tts.stop();return}speaking=k;k.textContent='Stop';tts.speak(aloud(t.content)).catch(e=>{if(e?.code=='not_granted')$('tip').textContent='Reading aloud is turned off for this page.';else if(e?.code=='busy')$('tip').textContent='Stop the microphone first, then press Listen.'}).finally(()=>{k.textContent='Listen';if(speaking===k)speaking=null})}));
 if(last&&!busy)r.append(btn('Try again',()=>{if(busy)return;cur.turns.pop();ask()}));
 r.append(btn(t.fb=='good'?'Marked good':'Good',async k=>{t.fb='good';k.textContent='Marked good';store(cur);sendNote({at:Date.now(),good:true}).catch(()=>{})}),btn('Report',()=>feedback(t,d)));d.append(r);
 if(last&&!busy&&t.next?.length){const n=el('div',null,'nx');n.append(...t.next.map(x=>btn(x,()=>push(x))));d.append(n)}return d}
function draw(){const home=!cur;document.documentElement.dataset.kind=cur?.mode in MODE?cur.mode:who;$('hi').hidden=$('below').hidden=!home;main.classList.toggle('home',home);$('ttl').textContent=cur?.title||'New chat';$('exp').hidden=!dl||!cur;
 const T=cur?.turns||[],lu=T.findLastIndex(x=>x.role=='user');$('talk').replaceChildren(...T.map((t,i)=>t.role=='user'?mine_(t,!busy&&i==lu):answer(t,i==T.length-1)));$('log').scrollTop=cur?$('log').scrollHeight:0;side()}
function side(){const q=$('find').value.trim().toLowerCase(),L=chats.filter(c=>!q||(c.title+' '+c.turns.map(t=>t.content).join(' ')).toLowerCase().includes(q)).sort((a,b)=>(b.pin?1:0)-(a.pin?1:0)||b.at-a.at);
 $('chats').replaceChildren(...L.map(c=>{const d=el('div',null,'c'),h=el('div'),t=btn((c.pin?'Pinned: ':'')+c.title,()=>{if(busy)busy.abort();cur=c;menu(false);draw()});t.className='t';d.dataset.on=c===cur;d.dataset.id=c.id;
  const m=btn('More',()=>{const o=d.querySelector('.o');if(o){o.remove();return}const w=el('div',null,'o');w.append(btn(c.pin?'Unpin':'Pin',()=>{c.pin=!c.pin;store(c);side()}),btn('Rename',()=>{const i=el('input');i.value=c.title;i.maxLength=60;i.setAttribute('aria-label','New name');let end=false;const ok=()=>{if(end)return;end=true;const v=i.value.trim();if(v){c.title=v;store(c)}draw()};i.onkeydown=e=>{if(e.key=='Enter')ok();if(e.key=='Escape'){end=true;side()}};i.onblur=ok;w.replaceChildren(i);i.focus();i.select()}),btn('Delete',b=>{if(b.textContent=='Delete'){b.textContent='Sure?';return}if(busy&&c===cur)busy.abort();drop(c);if(cur===c)cur=null;draw()}));d.append(w)},'Options for '+c.title);m.className='m';h.append(t,m);d.append(h);return d}));
 if(!L.length)$('chats').append(el('p',q?'No chats match.':'Your chats will appear here.','m'))}
function drop(c){c.gone=true;chats=chats.filter(x=>x!==c);if(root)saving=saving.then(()=>db.doc(root+'/'+c.id).delete()).catch(()=>$('save').textContent='That chat could not be deleted. Reload and try again.')}
const slim=c=>{let room=200000;const turns=c.turns.slice(-80).map(({files,suggest,...t})=>{if(t.live)delete t.sources;return{...t}}); /* live answers keep only their text, as Google asks */for(const t of [...turns].reverse())if(t.docs)t.docs=t.docs.map(f=>{const text=f.text.slice(0,Math.max(0,room));room-=text.length;return{name:f.name,text}});return JSON.parse(JSON.stringify({title:c.title,at:c.at,mode:c.mode||'any',pin:!!c.pin,turns}))};
function store(c){if(!root||!c)return;saving=saving.then(()=>c.gone?0:db.doc(root+'/'+c.id).set(slim(c))).then(()=>$('save').textContent='Chats are saved on this device.',()=>$('save').textContent='Chats cannot be saved in this browser. Use Copy to keep an answer.')}
function profile(){if(!root||!touched)return;touched=false;const v={...about,who};saving=saving.then(()=>db.doc(root+'/profile').set(v)).then(()=>$('as').textContent='Saved on this device. Leave out ID, bank and phone numbers.',()=>{touched=true;$('as').textContent='This was not saved, but it works until you close the page.'})}
const menu=o=>{$('side').classList.toggle('open',o);$('shut').hidden=!o};

// ---------- asking ----------
const bytes=s=>new TextEncoder().encode(s).length;
const full=t=>t.content+(t.photos?`\n[${t.photos} photo(s) were attached to this message.]`:'')+(t.docs||[]).map(f=>`\n\n<file name="${f.name.replace(/[<>"\n]/g,' ')}">\n${f.text}\n</file>`).join('');
let after=null; // called once with the finished answer
async function ask(spoken=false){const c=cur,R=c.mode=='res',W=web||(R&&canWeb),Z=deep||R,ctl=busy=new AbortController,q=c.turns.at(-1),im=q.files||[];$('go').textContent='Stop';draw();
 const box=el('div',null,'a think'),st=el('p','','note'),b=el('div'),t0=Date.now(),label=W&&!im.length?(R?'Researching':'Searching and thinking'):Z?'Thinking deeply':'Thinking',tick=()=>st.textContent=`${label}… ${Math.round((Date.now()-t0)/1000)} s`;tick();const clock=setInterval(tick,1000);box.innerHTML=eye();box.append(b,st);$('talk').append(box);$('log').scrollTop=1e9;
 let h=c.turns.map(t=>({role:t.role,content:t.live?'(A live Google Search answer was shown here.)':t.image?.prompt?`(You made this picture and showed it: ${t.image.prompt})`:full(t)})).slice(-40),size=h.reduce((n,t)=>n+bytes(t.content),0);while(h.length>1&&size>200000)size-=bytes(h.shift().content);
 const t={role:'assistant',content:''};
 try{if(!sample)throw{code:'none'};if(navigator.onLine===false)throw{code:'offline'};
  const r=await sample(h,{kind:c.mode,about:about[c.mode]||'',deep:Z,voice:spoken,signal:ctl.signal,...(im.length?{images:im}:W?{webSearch:true}:{}),...(!im.length&&c.turns.at(-2)?.image?{lastImage:c.turns.at(-2).image.data}:{}),onText:({text})=>{clearInterval(clock);st.textContent='';box.classList.remove('think');const s=$('log'),end=s.scrollHeight-s.scrollTop-s.clientHeight<90;md(b,cutNext(text,true).text,false);if(end)s.scrollTop=1e9}});
  const p=r.live?{text:r.text,next:[]}:cutNext(r.text);t.content=p.text||r.text;if(r.image)t.image=r.image;if(r.live){t.live=true;t.suggest=r.suggest}if(p.next.length&&!r.truncated)t.next=p.next;if(r.note)t.note=r.note;if(r.truncated)t.note='This answer was cut short. Ask Gazivo to continue.';if(r.sources?.length)t.sources=r.sources.slice(0,10).map(x=>({url:String(x.url),title:String(x.title||x.url)}))}
 catch(e){t.content=cutNext(e.text||'').text;t.note=e.code=='offline'?'You seem to be offline. Check your connection and try again.':ERR[e.code]||'Something went wrong. Nothing is lost: press Try again.'}
 clearInterval(clock);if(t.content){c.turns.push(t);c.at=Date.now();store(c)}if(busy===ctl){busy=null;$('go').textContent='Send'}
 if(cur===c){draw();if(!t.content){const d=el('div',null,'act');d.append(btn('Try again',()=>{if(!busy)ask()}));$('talk').append(el('p',t.note,'note'),d);$('log').scrollTop=1e9}}else side();after?.(t)}
function push(m,add={},spoken=false){if(busy)return;if(!cur){cur={id:'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),title:m.slice(0,60),at:0,mode:who,turns:[]};chats.push(cur)}cur.turns.push({role:'user',content:m,...add});cur.at=Date.now();store(cur);ask(spoken)}
function send(){if(busy){busy.abort();return}if(reading){$('tip').textContent='Still reading your file. One moment.';return}
 const pics=files.filter(f=>f.pic).map(f=>f.pic),docs=files.filter(f=>!f.pic).map(({name,text})=>({name,text})),m=$('msg').value.trim()||(docs.length?'Summarise this file':pics.length?'Explain this photo':'');if(!m)return;if(hear)mic.stop();
 $('msg').value='';files=[];thumbs();grow();$('tip').textContent=TIP;push(m,{...(pics.length?{photos:pics.length,files:pics}:{}),...(docs.length?{docs}:{})})}

// ---------- files, photos, voice ----------
function grow(){const m=$('msg');m.style.height='52px';m.style.height=Math.min(m.scrollHeight,200)+'px'}
function thumbs(){$('pics').replaceChildren(...files.map((f,i)=>{const b=btn(null,()=>{files.splice(i,1);thumbs()},'Remove '+f.name);if(f.pic){const g=el('img'),u=URL.createObjectURL(f.pic);g.alt='';g.onload=()=>URL.revokeObjectURL(u);g.src=u;b.append(g)}else b.append(el('span',f.name));b.append('Remove');return b}));
 // ideas for a photo: one tap changes it
 const row=$('ideas');row.replaceChildren();if(canDraw&&files.some(f=>f.pic))for(const [name,ask] of [['Cartoon','Turn this photo into a colourful cartoon'],['Painting','Turn this photo into a watercolour painting'],['3D character','Turn this photo into a cute 3D animated character'],['New background','Change the background to a green garden with soft light'],['Better light','Improve the light and colours of this photo'],['What is this?','What is in this photo?']])row.append(btn(name,()=>{if(busy)return;$('msg').value=ask;send()}))}
let reading=0,pdfLib;
const script=(src,integrity)=>new Promise((ok,no)=>{const s=el('script');Object.assign(s,{src,integrity,crossOrigin:'anonymous',onload:ok,onerror:no});document.head.append(s)});
const PDF='https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/';
async function pdfText(f){pdfLib??=script(PDF+'pdf.min.js','sha512-q+4liFwdPC/bNdhUpZx6aXDx/h77yEQtn4I1slHydcbZK34nLaR3cAeYSJshoxIOq3mjEf7xJE8YWIUHMn+oCQ==').then(()=>script(PDF+'pdf.worker.min.js','sha512-BbrZ76UNZq5BhH7LL7pn9A4TKQpQeNCHOo65/akfelcIBbcVvYWOFQKPXIrykE3qZxYjmDX573oa4Ywsc7rpTw=='));try{await pdfLib}catch(e){pdfLib=null;throw e}
 const d=await pdfjsLib.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise;let o='';for(let i=1;i<=d.numPages&&o.length<MAXT;i++){const c=await(await d.getPage(i)).getTextContent();o+=`[Page ${i}]\n`+c.items.map(x=>x.str+(x.hasEOL?'\n':' ')).join('')+'\n'}return o.replace(/\[Page \d+\]\s*/g,'').trim()?o:''}
// Word, Excel and PowerPoint files are zip files with XML inside, so they are read here on the device
async function unzip(f,want){const u=new Uint8Array(await f.arrayBuffer()),v=new DataView(u.buffer),D=new TextDecoder;let e=u.length-22;while(e>=0&&v.getUint32(e,true)!=0x06054b50)e--;if(e<0)throw 0;let p=v.getUint32(e+16,true);const out={};for(let n=v.getUint16(e+10,true);n--;){const m=v.getUint16(p+10,true),z=v.getUint32(p+20,true),big=v.getUint32(p+24,true),a=v.getUint16(p+28,true),x=v.getUint16(p+30,true),c=v.getUint16(p+32,true),at=v.getUint32(p+42,true),name=D.decode(u.subarray(p+46,p+46+a));p+=46+a+x+c;if(!want.test(name)||big>4e7)continue;const s=at+30+v.getUint16(at+26,true)+v.getUint16(at+28,true),b=u.subarray(s,s+z);out[name]=m?await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text():D.decode(b)}return out}
const xml=s=>new DOMParser().parseFromString(s,'application/xml'),kids=(n,t)=>[...n.getElementsByTagNameNS('*',t)],num_=s=>Number(s.match(/(\d+)\.xml$/)?.[1]||0);
async function officeText(f){const k=f.name.split('.').pop().toLowerCase();if(k=='docx'){const d=xml((await unzip(f,/^word\/document\.xml$/))['word/document.xml']);return kids(d,'p').map(p=>kids(p,'t').map(t=>t.textContent).join('')).join('\n')}
 if(k=='pptx'){const z=await unzip(f,/^ppt\/slides\/slide\d+\.xml$/);return Object.keys(z).sort((a,b)=>num_(a)-num_(b)).map((n,i)=>`[Slide ${i+1}]\n`+kids(xml(z[n]),'p').map(p=>kids(p,'t').map(t=>t.textContent).join('')).filter(Boolean).join('\n')).join('\n\n')}
 const z=await unzip(f,/^xl\/(sharedStrings|workbook|worksheets\/sheet\d+)\.xml$/),S=z['xl/sharedStrings.xml']?kids(xml(z['xl/sharedStrings.xml']),'si').map(x=>kids(x,'t').map(t=>t.textContent).join('')):[],N=kids(xml(z['xl/workbook.xml']),'sheet').map(x=>x.getAttribute('name'));let o='';
 for(const [i,n] of Object.keys(z).filter(x=>x.includes('sheet')&&!x.includes('shared')).sort((a,b)=>num_(a)-num_(b)).entries()){o+=`[Sheet ${N[i]||i+1}]\n`;for(const r of kids(xml(z[n]),'row')){const L=[];for(const c of kids(r,'c')){const ref=(c.getAttribute('r')||'').replace(/\d/g,'');let q=0;for(const h of ref)q=q*26+h.charCodeAt(0)-64;const v=kids(c,'v')[0]?.textContent??kids(c,'t').map(t=>t.textContent).join(''),w=c.getAttribute('t')=='s'?S[v]??'':v;L[Math.max(0,q-1)]=/[",\n]/.test(w)?`"${w.replace(/"/g,'""')}"`:w}o+=Array.from(L,x=>x??'').join(',')+'\n';if(o.length>MAXT)return o}o+='\n'}return o}
const MAXT=60000,TEXT=/\.(txt|md|csv|tsv|json|html?|css|jsx?|tsx?|py|java|c|cpp|h|cs|go|rs|rb|php|sql|sh|ya?ml|xml|log|ini|srt)$/i;
async function take(l){let msg='';for(const f of [...l]){const pic=/^image\/(jpeg|png|webp|gif)$/.test(f.type),pdf=/\.pdf$/i.test(f.name)||f.type=='application/pdf',office=/\.(docx|xlsx|pptx)$/i.test(f.name);
  if(files.length>=4){msg='You can add up to 4 files at a time.';break}
  if(pic){if(!canPics)msg='Photos are not available here.';else if(files.filter(x=>x.pic).length>=canPics)msg=`You can add up to ${canPics} photos.`;else files.push({pic:f,name:f.name||'photo'});continue}
  if(!pdf&&!office&&!TEXT.test(f.name)){msg=`${f.name} can't be read. Use a photo, PDF, Word, Excel, PowerPoint, text, CSV or code file.`;continue}
  if(f.size>25e6){msg=`${f.name} is too big. The limit is 25 MB.`;continue}
  reading++;$('tip').textContent=`Reading ${f.name}…`;try{const s=pdf?await pdfText(f):office?await officeText(f):await f.text();if(!s.trim())msg=pdf?`${f.name} has no readable text. It may be a scan, so add photos of the pages.`:`${f.name} is empty.`;else{files.push({name:f.name,text:s.slice(0,MAXT)});if(s.length>MAXT)msg=`${f.name} is long, so only the first part will be used.`}}catch{msg=`${f.name} could not be read. It may be locked or damaged.`}reading--}
 $('tip').textContent=msg||TIP;thumbs()}
$('pic').onclick=()=>$('file').click();$('file').onchange=()=>{const l=[...$('file').files];$('file').value='';take(l)};
$('msg').addEventListener('input',grow);$('msg').addEventListener('paste',e=>{const f=[...e.clipboardData.files];if(f.length){e.preventDefault();take(f)}});
for(const k of['dragover','dragleave','drop'])main.addEventListener(k,e=>{if(![...e.dataTransfer.types].includes('Files'))return;e.preventDefault();$('box').classList.toggle('drop',k=='dragover');if(k=='drop')take(e.dataTransfer.files)});
$('mic').onclick=()=>{if(hear){mic.stop();return}mic.start().catch(e=>{if(e?.code=='not_granted')$('mic').hidden=true;$('tip').textContent='Voice typing did not start. You can keep typing.'})};

// ---------- controls ----------
function hint(){$('tip').textContent=(cur?.mode||who)=='res'?(canWeb?'Research searches several sources, so it takes longer.':'Web search is not available here, so research uses what Gazivo already knows.'):TIP}
function face(){const m=MODE[who];if(!cur)document.documentElement.dataset.kind=who;for(const b of $('who').children)b.setAttribute('aria-pressed',b.dataset.w==who);$('h').textContent=m.h;$('al').textContent=m.al;$('about').placeholder=m.ph;if($('about').value!==about[who])$('about').value=about[who];$('eg').replaceChildren(...m.eg.map(x=>btn(x,()=>push(x))))}
const flag=(id,on)=>$(id).setAttribute('aria-pressed',on),keep=()=>{try{localStorage.setItem('sg',JSON.stringify({web,deep}))}catch{}};
try{const p=JSON.parse(localStorage.getItem('sg'));web=!!p?.web;deep=!!p?.deep}catch{}flag('web',web);flag('deep',deep);
$('web').onclick=()=>{web=!web;flag('web',web);keep();$('tip').textContent=web?'Search is on: answers use the web and show sources. It takes longer.':TIP};
$('deep').onclick=()=>{deep=!deep;flag('deep',deep);keep();$('tip').textContent=deep?'Think is on: better for hard questions. It takes longer.':TIP};
$('who').onclick=e=>{const b=e.target.closest('button');if(b){who=b.dataset.w;touched=true;face();profile();hint()}};
$('about').addEventListener('input',()=>{about[who]=$('about').value;edited.add(who);touched=true});$('about').addEventListener('change',profile);
$('f').addEventListener('submit',e=>{e.preventDefault();send()});$('msg').addEventListener('keydown',e=>{if(e.key=='Enter'&&!e.shiftKey&&!e.isComposing&&matchMedia('(hover:hover)').matches){e.preventDefault();if(!busy)send()}});
$('add').onclick=()=>{if(busy)busy.abort();cur=null;menu(false);face();draw();$('msg').focus()};$('menu').onclick=()=>menu(true);$('shut').onclick=()=>menu(false);$('find').addEventListener('input',side);
$('say').onclick=()=>{$('fout').textContent='';$('fd').showModal()};$('fdx').onclick=()=>$('fd').close();$('fgo').onclick=async()=>{const text=$('ft').value.trim();if(!text)return;try{await sendNote({at:Date.now(),good:false,why:'General',text});$('ft').value='';$('fout').textContent='Thank you. Your feedback was sent.'}catch{$('fout').textContent='It could not be sent. Check your connection and try again.'}};
$('info').onclick=()=>$('pl').showModal();$('plx').onclick=()=>$('pl').close();$('runx').onclick=()=>$('run').close();$('run').addEventListener('close',()=>$('stage').replaceChildren());
const fileName=()=>cur.title.replace(/[^\p{L}\p{M}\p{N} -]/gu,'').trim().slice(0,50)||'chat';
$('exp').onclick=()=>$('sv').showModal();$('svx').onclick=()=>$('sv').close();
$('svt').onclick=async()=>{const b=$('svt'),c=cur;try{await dl.save({filename:(c.title.replace(/[^\p{L}\p{M}\p{N} -]/gu,'').trim().slice(0,50)||'chat')+'.md',data:`# ${c.title}\n\n`+c.turns.map(t=>`**${t.role=='user'?'You':'Gazivo'}:**\n\n${t.content}${t.sources?.length?'\n\nSources:\n'+t.sources.map(s=>'- '+s.url).join('\n'):''}`).join('\n\n---\n\n')});flash(b,'Saved');setTimeout(()=>$('sv').close(),700)}catch(e){if(e?.code!='declined')flash(b,'Not available')}};
$('svw').onclick=async()=>{const b=$('svw'),n=$('talk').cloneNode(true);n.querySelectorAll('.act,.nx,svg.eye,.a>svg,button,iframe').forEach(x=>x.remove());n.querySelectorAll('.katex').forEach(k=>k.replaceWith(k.querySelector('annotation')?.textContent||k.textContent));n.querySelectorAll('.u').forEach(u=>{const p=document.createElement('p'),q=document.createElement('b');q.textContent='You: '+u.textContent;p.append(q);u.replaceWith(p)});const t=el('h1',cur.title);try{await dl.save({filename:fileName()+'.doc',data:new Blob(['\ufeff<html><head><meta charset="utf-8"><style>body{font:12pt Calibri,"Nirmala UI",Arial}table{border-collapse:collapse}td,th{border:1px solid #999;padding:4px 8px}</style></head><body>',t.outerHTML,n.innerHTML,'</body></html>'],{type:'application/msword'})});flash(b,'Saved');setTimeout(()=>$('sv').close(),700)}catch(e){flash(b,'Not available')}};
$('svp').onclick=()=>{$('sv').close();setTimeout(()=>print(),150)};

// ---------- talking by voice ----------
let voice=null; // {heard} while the talk screen is open
const T=$('tk'),say=(s,h)=>{$('tks').textContent=s;if(h!==undefined)$('tkh').textContent=h};
const mood=c=>{T.classList.toggle('hear',c=='hear');$('tkeye').classList.toggle('think',c=='think')};
function talkReady(){$('talkb').hidden=!(mic&&tts)}
$('tkeye').innerHTML=eye(true);
$('talkb').onclick=()=>{if(busy)return;if(hear)mic.stop();voice={heard:'',on:false};mood();say('Tap the eye and talk','');T.showModal()};
$('tkeye').onclick=async()=>{if(!voice||busy)return;const v=voice;
 if(!v.on){tts.stop();v.heard='';v.on=true;mood('hear');say('Listening. Tap the eye when you finish.','');try{await mic.start()}catch(e){v.on=false;mood();say(e?.code=='not_granted'?'The microphone is not allowed for this page.':'The microphone did not start. Tap to try again.')}return}
 v.on=false;mood('think');say('Thinking…');try{await mic.stop()}catch{}if(voice!==v)return;const m=v.heard.trim();if(!m){mood();say('I did not hear anything. Tap the eye to try again.');return}
 after=async t=>{after=null;if(voice!==v)return;mood();if(!t.content){say(t.note||'Something went wrong. Tap to try again.');return}say('Tap the eye to talk',plain(t.content));try{await tts.speak(aloud(t.content))}catch{}};push(m,{},true)};
const hush=()=>{voice=null;after=null;try{if(hear)mic.stop();tts?.stop()}catch{}};$('tkx').onclick=()=>T.close();T.addEventListener('close',hush);

// ---------- what's new ----------
// Shared links open the website: it loads at once and wakes the app while people read
const HOME='https://gopinathkaruppaiya23-pixel.github.io/Gazivo/';
function shareText(c){const t=c.replace(/```[\s\S]*?(```|$)/g,'').replace(/\*\*|^#+ /gm,'').replace(/\n{3,}/g,'\n\n').trim();return t&&(t.length>700?t.slice(0,700).replace(/\s+\S*$/,'')+'…':t)+`\n\nI asked Gazivo, a free AI for any language: ${HOME}`}
const NEWS={id:'2026-12-25-photos',list:[['Change your photo','Add a photo, then tap Cartoon, Painting or New background, or type what you want.'],['Real pictures','Ask for any picture, such as a kolam or a beach at sunset. Then say what to change.'],['Live search','Ask about today: news, gold price, weather or scores. Gazivo searches Google and shows the links. Or press Search yourself.'],['Word, Excel and PowerPoint','Add them like a photo or PDF, then ask about them.'],['Save your way','Keep a chat as Word, PDF or text.'],['Checked facts','Leaders, winners and ministers are checked every day.'],['Better Tanglish','More like how we really talk.']]};
const mark=()=>{$('news').hidden=true;$('dot').hidden=true;try{localStorage.setItem('sg-news',NEWS.id)}catch{}};
function news(){let seen=null,old=false;try{seen=localStorage.getItem('sg-news');old=!!localStorage.getItem('sg')}catch{return}if(seen===NEWS.id)return;if(!seen&&!old&&!chats.length){mark();return}$('news').hidden=$('dot').hidden=false}
$('nl').replaceChildren(...NEWS.list.flatMap(([a,b])=>[el('h3',a),el('p',b)]));
const openNews=()=>{menu(false);$('nw').showModal();mark()};$('newsb').onclick=$('see').onclick=openNews;$('newsx').onclick=mark;$('nwx').onclick=()=>$('nw').close();

// ---------- telling friends ----------
{const L=HOME,T=`Try Gazivo, an AI assistant that works in any language, including Tamil and Tanglish. Ask it one real question and tell me what you think:\n${L}`;$('wa').href='https://wa.me/?text='+encodeURIComponent(T);$('cl').onclick=e=>clip(e.currentTarget,L)}

// ---------- the eye watches the pointer, or the text being typed ----------
$('eye').innerHTML=eye(true);window.gazivoEye=()=>eye(true);for(const e of document.querySelectorAll('[data-eye]'))e.innerHTML=eye();
const gaze=(x,y)=>{for(const g of document.querySelectorAll('#eye .look,#brand .look')){const r=g.closest('svg').getBoundingClientRect(),dx=x-r.left-r.width/2,dy=y-r.top-r.height/2,n=Math.hypot(dx,dy)||1,k=Math.min(1,n/260);g.style.transform=`translate(${dx/n*k*62}px,${dy/n*k*26}px)`}};
let tick=0;addEventListener('pointermove',e=>{if(tick)return;tick=requestAnimationFrame(()=>{tick=0;gaze(e.clientX,e.clientY)})},{passive:true});
const read=()=>{const r=$('msg').getBoundingClientRect();gaze(r.left+Math.min(r.width-20,20+$('msg').value.length*9%(r.width-40)),r.top+20)};$('msg').addEventListener('input',read);$('msg').addEventListener('focus',read);
// the rays start from the middle of the eye
function rays(){if(cur)return;const e=$('eye').getBoundingClientRect(),m=main.getBoundingClientRect();if(!e.width)return;const R=document.documentElement.style;R.setProperty('--ex',e.left-m.left+e.width/2+'px');R.setProperty('--ey',e.top-m.top+main.scrollTop+e.height*.6+'px')}
const seen=new ResizeObserver(rays);seen.observe($('eye'));seen.observe($('below'));seen.observe($('box'));addEventListener('resize',rays);
addEventListener('keydown',e=>{if(e.key=='Escape')menu(false)});document.getElementById('app').addEventListener('click',e=>{if($('side').classList.contains('open')&&!e.target.closest('aside,#menu')&&e.target.isConnected)menu(false)});

// ---------- start ----------
// The Chrome extension opens /app#ask=text. The text is only put in the box: the person still presses Send.
function fromLink(){const m=location.hash.match(/^#ask=(.+)/s);if(!m)return;history.replaceState(null,'',location.pathname);try{const t=decodeURIComponent(m[1]).slice(0,20000);if(cur&&!busy){cur=null;face();draw()}$('msg').value=t;grow();$('msg').focus()}catch{}}
addEventListener('hashchange',fromLink);
$('tip').textContent=TIP;
const hot=window.claude?.hot;hot?.snapshot?.(()=>({msg:$('msg').value,cur:cur&&{id:cur.id,...slim(cur)},who,about:{...about},edited:[...edited],touched}));
function start(d){d=d||{};if(d.msg&&!$('msg').value)$('msg').value=d.msg;if(d.cur&&!cur){cur=d.cur;chats.push(cur)}if(d.who in MODE)who=d.who;if(d.about&&d.touched){for(const k of d.edited||[])if(k in about){about[k]=String(d.about[k]||'');edited.add(k)}touched=true}face();draw();grow()}
if(hot?.ready)hot.ready(start);else start(hot?.data);
fromLink();
const use=n=>window.claude?.use?window.claude.use(n).catch(()=>null):Promise.resolve(null);
use('sample').then(async s=>{sample=s;const l=await s?.limits?.().catch(()=>null);canWeb=!!l?.webSearch;canDraw=!!l?.draw;$('web').hidden=!canWeb;if(!l?.webSearch)web=false;canPics=Math.min(4,l?.images?.maxCount||0);$('file').accept=(canPics?'image/jpeg,image/png,image/webp,image/gif,':'')+'.pdf,.docx,.xlsx,.pptx,.txt,.md,.csv,.json,.html,.css,.js,.ts,.py,.java,.c,.cpp,.sql,.xml,.yml,.log'});
use('tts').then(t=>{tts=t;talkReady();if(t&&cur&&!busy)draw()});use('downloads').then(d=>{dl=d;$('exp').hidden=!d||!cur});
use('dictation').then(d=>{mic=d;talkReady();if(!d)return;$('mic').hidden=false;d.onFinal(({text})=>{if(voice){voice.heard+=' '+text;$('tkh').textContent=voice.heard;return}const m=$('msg');m.value=(m.value.trimEnd()+' '+text.trim()).trimStart();$('tip').textContent='Listening…';grow()});d.onPartial(({text})=>{if(voice)$('tkh').textContent=voice.heard+' '+(text||'');else $('tip').textContent=text||'Listening…'});d.onState(({state})=>{hear=state=='listening';$('mic').textContent=hear?'Stop mic':'Speak';flag('mic',hear);$('tip').textContent=hear?'Listening…':TIP})});
(async()=>{$('save').textContent='Loading saved chats…';const T=setTimeout(()=>$('save').textContent='Saved chats are taking a while. You can start a new one.',10000);
 try{const[d,u]=await Promise.all([use('db'),use('user')]);uid=d&&u&&await u.id();if(!uid)throw 0;const r='data/users/'+uid,s=await d.collection(r).get();db=d;root=r;
  const pf=s.docs.find(x=>x.id=='profile')?.data();if(pf){for(const k in about)if(!edited.has(k))about[k]=String(pf[k]||'');if(!cur&&!touched&&pf.who in MODE)who=pf.who;face()}profile();
  const early=chats.slice();for(const x of s.docs){const v=x.data();if(v&&Array.isArray(v.turns)&&!chats.some(c=>c.id==x.id))chats.push({id:x.id,title:String(v.title||'Chat'),at:+v.at||0,pin:!!v.pin,mode:v.mode in MODE?v.mode:'any',turns:v.turns.map(t=>({...t}))})}early.forEach(store);news();$('save').textContent='Chats are saved on this device.';side()}
 catch{$('save').textContent='Chats cannot be saved in this browser. Use Copy to keep an answer.'}clearTimeout(T)})()
}
