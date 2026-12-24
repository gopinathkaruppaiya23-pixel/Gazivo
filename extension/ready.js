import {SITE,IN_CLAUDE} from './config.js';import {ACTIONS} from './actions.js';
const $=i=>document.getElementById(i);let d={text:'',action:'ask',from:''};
try{d={...d,...JSON.parse(decodeURIComponent(location.hash.slice(1)))}}catch{}
history.replaceState(null,'',location.pathname); // keep the text out of the browser history
if(!ACTIONS[d.action])d.action='ask';
$('t').value=d.text;$('from').textContent=d.from=='page'?(d.cut?'(from the page, first part only)':'(from the page)'):d.cut?'(first part only)':'';
if(d.from=='blocked')$('m').textContent='Chrome does not let extensions read this page. You can paste the text here yourself.';
try{$('lang').value=localStorage.getItem('lang')||''}catch{}
$('lang').onchange=()=>{try{localStorage.setItem('lang',$('lang').value)}catch{}};
$('b').textContent=SITE?'Open in Sapiora':'Copy and open Sapiora';
const pick=a=>{d.action=a;for(const b of $('acts').children)b.setAttribute('aria-pressed',b.dataset.a==a);$('q').hidden=$('ql').hidden=a!='ask'};
$('acts').append(...Object.entries(ACTIONS).map(([a,[n]])=>{const b=document.createElement('button');b.type='button';b.dataset.a=a;b.textContent=n;b.onclick=()=>{pick(a);(a=='ask'?$('q'):$('b')).focus()};return b}));
pick(d.action);(d.action=='ask'?$('q'):$('b')).focus();
$('b').onclick=async()=>{const text=$('t').value.trim(),q=d.action=='ask'?$('q').value.trim():ACTIONS[d.action][1];if(!text&&!q){$('m').textContent='Type a question or add some text first.';return}
 const l=$('lang').value,full=[[q,l&&(d.action=='translate'?`Translate it into ${l}.`:`Answer in ${l}.`)].filter(Boolean).join(' '),text&&`"""\n${text}\n"""`].filter(Boolean).join('\n\n');
 if(SITE){location.href=SITE+'/app#ask='+encodeURIComponent(full);return}
 try{await navigator.clipboard.writeText(full);$('m').textContent='Copied. In Sapiora, paste with Ctrl+V (Mac: ⌘V) and press Send.';setTimeout(()=>location.href=IN_CLAUDE,900)}catch{$('t').select();$('m').textContent='The text could not be copied. Press Ctrl+C now, then open Sapiora yourself.'}};
$('q').onkeydown=e=>{if(e.key=='Enter')$('b').click()};
addEventListener('pointermove',e=>{const r=document.querySelector('svg').getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height*.6,n=Math.hypot(x,y)||1,k=Math.min(1,n/260);$('look').style.transform=`translate(${x/n*k*62}px,${y/n*k*26}px)`},{passive:true});
