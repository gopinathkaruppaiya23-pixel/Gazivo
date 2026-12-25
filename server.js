// Gazivo server: serves the app, keeps the API key secret, streams answers and enforces spending limits.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {execFile} from 'node:child_process';import {fileURLToPath} from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import {createRemoteJWKSet,jwtVerify} from 'jose';
import {rules} from './prompts.js';import {askGoogle,GoogleError} from './google.js';import {LOOKUP,lookUp,checkedFacts,styleFor,isTanglish} from './lookup.js';import {SEARCH as WEB,liveAnswer,isLive} from './live.js';import {CAN_SEARCH,webSearch} from './search.js';import {hear,speak} from './hear.js';import {CAN_DRAW,DRAW,PLAN,PLAN_EDIT,draw,change,wantsPicture,wantsEdit,forbidden} from './image.js';
const here=path.dirname(fileURLToPath(import.meta.url)),env=process.env,num=(k,d)=>{const v=env[k]===undefined||env[k]===''?d:Number(env[k]);if(!Number.isFinite(v)||v<0)throw new Error(`${k} must be a number`);return v};
const BUDGET=num('DAILY_BUDGET_USD',1),MAX_OUT=num('MAX_TOKENS',12000),HOPS=num('PROXY_HOPS',0),DATA=env.DATA_DIR||path.join(here,'data');
// The versions people can choose. limit = answers per person per day (0 hides it).
// price = US dollars per million tokens: input, output, cache read. Check https://claude.com/pricing if you change a model.
// Which AI answers: Claude if there is an Anthropic key, otherwise Google's free Gemini.
const KEY=(env.ANTHROPIC_API_KEY||'').trim(),GKEY=(env.GEMINI_API_KEY||'').trim(),FREE=!KEY&&!!GKEY;delete env.ANTHROPIC_API_KEY;delete env.GEMINI_API_KEY;
const AI=FREE?{name:'Gemini or Gemma',maker:'Google'}:{name:'Claude',maker:'Anthropic'},FREE_DAY=num('FREE_DAILY_STOP',5000) /* a safety stop: Google's own free limits come first */;
const TIERS=FREE?{
fast:{name:'Fast',model:env.GEMINI_FAST||'gemini-3.5-flash-lite',limit:num('FREE_FAST_LIMIT',100),price:[0,0,0]},
best:{name:'Best',model:env.GEMINI_BEST||'gemini-helium',limit:num('FREE_BEST_LIMIT',3),price:[0,0,0]}}:{
fast:{name:'Fast',model:'claude-haiku-5-5',limit:num('FAST_LIMIT',20),price:[.1,.5,.1],long:[.5,2.5,.5]}, // long = prompts over 100,000 tokens
balanced:{name:'Balanced',model:'claude-sonnet-5-6',limit:num('BALANCED_LIMIT',5),price:[2,10,.1]},
best:{name:'Best',model:'claude-opus-5-6',limit:num('BEST_LIMIT',3),price:[4,20,.2]}};
const OPEN=Object.entries(TIERS).filter(([,t])=>t.limit>0);if(!OPEN.length)throw new Error('Every version is turned off. Set FAST_LIMIT, BALANCED_LIMIT or BEST_LIMIT above 0.');
const rate=(T,n)=>T.long&&n>1e5?T.long:T.price;
const SEARCH=.01; // each web search
// A key pasted with a stray space or line break still works; a missing one is reported at once instead of on the first question.
if(!KEY&&!GKEY&&env.NODE_ENV==='production')throw new Error('No AI key found. Add GEMINI_API_KEY (free) or ANTHROPIC_API_KEY in your host settings.');
const client=FREE?null:new Anthropic({...(KEY?{apiKey:KEY}:{}),timeout:240000,maxRetries:1});
fs.mkdirSync(DATA,{recursive:true});const SECRET=(()=>{if(env.COOKIE_SECRET)return env.COOKIE_SECRET;const f=path.join(DATA,'secret');try{return fs.readFileSync(f,'utf8')}catch{const s=crypto.randomBytes(32).toString('hex');fs.writeFileSync(f,s,{mode:0o600});return s}})();

// ---------- limits, reset at midnight UTC ----------
const day=()=>new Date().toISOString().slice(0,10),UF=path.join(DATA,'usage.json');
let use={day:day(),spent:0,count:{}};try{const u=JSON.parse(fs.readFileSync(UF,'utf8'));if(u.day===day())use=u}catch{}
let held=0,active=0;const roll=()=>{if(use.day!==day())use={day:day(),spent:0,count:{}}};
const saveUse=()=>fs.writeFileSync(UF,JSON.stringify(use));
const cost=(T,u,model)=>{const[i,o,r]=model&&!model.startsWith(T.model)?[5,25,.5]:rate(T,(u.input_tokens||0)+(u.cache_creation_input_tokens||0)+(u.cache_read_input_tokens||0));return((u.input_tokens||0)*i+(u.cache_creation_input_tokens||0)*i*1.25+(u.cache_read_input_tokens||0)*r+(u.output_tokens||0)*o)/1e6+(u.server_tool_use?.web_search_requests||0)*SEARCH};
const mac=s=>crypto.createHmac('sha256',SECRET).update(s).digest('base64url').slice(0,32);
function device(req,res){const m=/(?:^|; )sid=([\w-]{16,40})\.([\w-]{32})/.exec(req.headers.cookie||'');if(m&&crypto.timingSafeEqual(Buffer.from(mac(m[1])),Buffer.from(m[2])))return m[1];const id=crypto.randomBytes(15).toString('base64url');res.setHeader('set-cookie',`sid=${id}.${mac(id)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${https(req)?'; Secure':''}`);return id}
const https=req=>req.headers['x-forwarded-proto']==='https'||!!req.socket.encrypted;
// Addresses are only ever kept as a keyed hash that changes daily.
function network(req){if(env.IP_HEADER){const v=String(req.headers[env.IP_HEADER.toLowerCase()]||'').trim();return v?'n'+mac(day()+v):null}const x=String(req.headers['x-forwarded-for']||'').split(',').map(s=>s.trim()).filter(Boolean);if(x.length&&!HOPS)return null;return'n'+mac(day()+(HOPS?x.at(-HOPS)||'':req.socket.remoteAddress))}

// ---------- Sign in with Google (optional) ----------
// Only a keyed hash of the Google account number is kept, in the visitor's own cookie. No name, email or password is stored.
// Google sign-in for the main site. A client ID is public, and Google only accepts it from that address. Copies of this app set GOOGLE_CLIENT_ID.
const OURS={'https://gazivo.onrender.com':'536819570248-b24ghvj19vbnjj6j1pqpul07gus52p1b.apps.googleusercontent.com'};
const GID=(env.GOOGLE_CLIENT_ID??OURS[(env.RENDER_EXTERNAL_URL||'').replace(/\/+$/,'')]??'').trim(),MORE=num('SIGNED_IN_MULTIPLIER',2),GOOGLE=GID&&createRemoteJWKSet(new URL(env.GOOGLE_KEYS_URL||'https://www.googleapis.com/oauth2/v3/certs'));
function account(req){const m=GID&&/(?:^|; )acc=(G[\w-]{19})\.([\w-]{32})/.exec(req.headers.cookie||'');return m&&crypto.timingSafeEqual(Buffer.from(mac('acc'+m[1])),Buffer.from(m[2]))?m[1]:null}
const person=(req,res)=>account(req)||device(req,res),allowed=(req,t)=>Math.floor(t.limit*(account(req)?MORE:1));
const setAcc=(req,res,v,age)=>res.appendHeader('set-cookie',`acc=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${https(req)?'; Secure':''}`);
async function signin(req,res){const b=await body(req,8000);if(!GID)throw fail(404,'not_found');const id=device(req,res);let sub;try{const{payload:p}=await jwtVerify(String(b.credential||''),GOOGLE,{issuer:['https://accounts.google.com','accounts.google.com'],audience:GID,algorithms:['RS256'],requiredClaims:['exp','sub','nonce'],maxTokenAge:'10m'});if(p.nonce!==mac('nonce'+id))throw 0;sub=p.sub}catch{throw fail(401,'signin_failed')}
 const a='G'+mac('google'+sub).slice(0,19);setAcc(req,res,`${a}.${mac('acc'+a)}`,2592000);json(res,200,{ok:true})}

// ---------- calculator ----------
const CALC={name:'calculate',description:'Works out a mathjs expression exactly and returns the result. Handles arithmetic, percentages, fractions, powers, roots, logarithms, trigonometry in radians (or like sin(30 deg)), statistics (mean, std, median), matrices (det, inv, [[1,2],[3,4]]), complex numbers and units (5 km/h to m/s). Separate several steps with semicolons or new lines.',input_schema:{type:'object',properties:{expression:{type:'string',description:'For example: 1500*0.9*3 or std([4,8,15,16]) or inv([[2,1],[1,3]])'}},required:['expression'],additionalProperties:false}};
let calcs=0;const calculate=x=>new Promise(ok=>{if(typeof x!=='string'||!x.trim()||x.length>2000)return ok({bad:'Send one expression of up to 2,000 characters.'});if(calcs>=8)return ok({bad:'The calculator is busy. Work it out step by step and check it.'});calcs++;
 const c=execFile(process.execPath,['--permission',`--allow-fs-read=${path.join(here,'calc.js')}`,`--allow-fs-read=${path.join(here,'package.json')}`,`--allow-fs-read=${path.join(here,'node_modules')}`,'--max-old-space-size=128',path.join(here,'calc.js')],{timeout:3000,killSignal:'SIGKILL',maxBuffer:20000,env:{},cwd:here},(e,out)=>{calcs--;try{ok(JSON.parse(out))}catch{ok({bad:'That took too long or could not be worked out. Try a simpler calculation.'})}});c.stdin.on('error',()=>{});c.stdin.end(x)});

// Where people can reach the owner when no email is set. Only https links are used.
const CONTACT_URL=/^https:\/\/\S+$/.test(env.CONTACT_URL||'')?env.CONTACT_URL:'';
// ---------- answering ----------
// Google's free tier may not be offered to people in the EEA, Switzerland or the UK. The host's network tells us the country.
const CLOSED=new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO CH GB'.split(' '));
const fail=(status,code)=>Object.assign(new Error(code),{status,code});
let reading=0; // large uploads are read a few at a time, so they can't use up the memory
async function body(req,max){if(Number(req.headers['content-length']||0)>max)throw fail(413,'prompt_too_large');if(reading>=12)throw fail(503,'busy');reading++;try{return await parse(req,max)}finally{reading--}}
async function parse(req,max){if(!/^application\/json/.test(req.headers['content-type']||''))throw fail(415,'invalid_request');const o=req.headers.origin;if(o){let h='';try{h=new URL(o).host}catch{}if(h!==req.headers.host)throw fail(403,'invalid_request')}let n=0;const c=[];for await(const b of req){n+=b.length;if(n>max)throw fail(413,'prompt_too_large');c.push(b)}try{return JSON.parse(Buffer.concat(c).toString('utf8'))}catch{throw fail(400,'invalid_request')}}
function clean(b){const m=b?.messages;if(!Array.isArray(m)||!m.length||m.length>60||m.some(x=>!['user','assistant'].includes(x?.role)||typeof x.content!=='string'||!x.content.trim())||m.at(-1).role!=='user')throw fail(400,'invalid_request');
 const out=m.map(({role,content})=>({role,content}));while(out[0].role!=='user')out.shift();if(Buffer.byteLength(JSON.stringify(out))>300000)throw fail(413,'prompt_too_large');
 const im=Array.isArray(b.images)?b.images:[];if(im.length>4||im.some(x=>typeof x!=='string'||x.length>3e6||!/^[A-Za-z0-9+/]+=*$/.test(x)))throw fail(400,'image_rejected');
 if(im.length)out.at(-1).content=[...im.map(data=>({type:'image',source:{type:'base64',media_type:'image/jpeg',data}})),{type:'text',text:out.at(-1).content}];return out}
const upstream=e=>e instanceof Anthropic.APIUserAbortError?'cancelled':e instanceof Anthropic.RateLimitError?'busy':e instanceof Anthropic.AuthenticationError||e instanceof Anthropic.PermissionDeniedError?'upstream_error':e instanceof Anthropic.BadRequestError?'invalid_request':e instanceof Anthropic.APIError&&e.status===529?'busy':'upstream_error';
const usedUp=new Map,pacific=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Los_Angeles'}); // Google's daily limits start again at midnight Pacific time
// Gemma reads only about 16,000 tokens a minute, so it gets the newest part of a long chat
function recent(m){let n=0,i=m.length;while(i>0&&(i===m.length||n<20000)){i--;const c=m[i].content;n+=typeof c==='string'?c.length:2000+(c.at(-1).text||'').length}while(m[i].role!=='user')i++;return m.slice(i)}
const PIC_LIMIT=num('PICTURES_PER_DAY',10);
// a second pair of eyes on every made picture, before anyone sees it
async function look(image,bad){try{let t='';await askGoogle({key:GKEY,model:TIERS.fast.model,system:'You check pictures for a general app. Reply with one word only: OK, or NO if the picture shows '+bad,messages:[{role:'user',content:[{type:'image',source:{media_type:'image/jpeg',data:image}},{type:'text',text:'Check this picture.'}]}],level:'low',max:2000,signal:AbortSignal.timeout(20000),onText:x=>t+=x,onReset:x=>t=x,tools:[CALC],run:async()=>({bad:'no'}),backup:true});return/^\W*ok\b/i.test(t)}catch{return false}}
const UNSAFE='nudity, sexual, suggestive or revealing content, a minor in any unsafe or suggestive way, gore, injury, or hate symbols',looksSafe=x=>look(x,UNSAFE+', or a recognisable famous person.'),looksDecent=x=>look(x,UNSAFE+'.');
async function chat(req,res){if(active>=30)throw fail(503,'busy');const b=await body(req,13e6),messages=clean(b),acc=account(req),id=person(req,res),net=acc?null:network(req),deep=b.deep===true,web=b.web===true&&!FREE,live=b.web===true&&FREE,tier=Object.hasOwn(TIERS,b.tier)&&TIERS[b.tier].limit?b.tier:OPEN[0][0],T=TIERS[tier],limit=allowed(req,T),mine=id+':'+tier,ours=net&&net+':'+tier;roll();
 if(FREE){if(b.agreed!==true)throw fail(403,'agree');if(CLOSED.has(String(req.headers['cf-ipcountry']||'').toUpperCase()))throw fail(451,'region');if((use.free||0)>=FREE_DAY)throw fail(503,'budget')}
 if((use.count[mine]||0)>=limit||(ours&&(use.count[ours]||0)>=T.limit*5))throw fail(429,'rate_limited');if(active>=30)throw fail(503,'busy');
 // hold the most this answer could cost, so many answers at once can't pass the budget
 const max=deep?MAX_OUT*2:MAX_OUT,size=JSON.stringify(b.messages).length/2,hold=(size*rate(T,size)[0]*1.25+max*rate(T,size)[1])/1e6+(web?.15:0);if(use.spent+held+hold>BUDGET)throw fail(503,'budget');
 held+=hold;active++;use.count[mine]=(use.count[mine]||0)+1;if(ours)use.count[ours]=(use.count[ours]||0)+1;let spent=0,shown=false;
 const ctl=new AbortController;res.on('close',()=>ctl.abort());const send=o=>{if(!res.destroyed)res.write(`data: ${JSON.stringify(o)}\n\n`)};
 res.writeHead(200,{'content-type':'text/event-stream; charset=utf-8','cache-control':'no-store','x-accel-buffering':'no'});const beat=setInterval(()=>res.write(': wait\n\n'),15000);
 if(FREE){try{const say=t=>{shown=true;send({t})},gemma=m=>m.startsWith('gemma');
  // Each free model has its own daily and minute limits, so when one is used up or overloaded the next one answers.
  // Gemma has far more free answers but is often busy, so it comes last. If all were busy, wait for the first one.
  const today=pacific(),open=[...(tier==='best'?[T.model]:[]),TIERS.fast.model,env.GEMINI_BACKUP||'gemini-3.1-flash-lite',env.GEMINI_LAST||'gemma-4-26b-a4b-it'].filter(m=>usedUp.get(m)!==today),line=open.length?[...open,open.find(m=>m!==T.model||tier!=='best')||open[0]]:[TIERS.fast.model],seen=new Map;let r,used;use.free=(use.free||0)+1;
  const last=String(b.messages.at(-1).content).slice(0,2000),reset=text=>{shown=!!text;send({reset:text})};let noSearch=false;
  // live search: Google's own answer goes to the screen as it is, with its links and suggestions
  let zone='Asia/Kolkata';try{if(typeof b.tz==='string'&&b.tz.length<50){new Intl.DateTimeFormat('en',{timeZone:b.tz});zone=b.tz}}catch{}const day=new Date().toLocaleDateString('en-GB',{timeZone:zone,weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const search=async q=>{if(shown)reset('');use.live=(use.live||0)+1;const v=await liveAnswer({key:GKEY,question:q,tanglish:isTanglish(last),today:day,signal:ctl.signal,onText:say});send({done:1,left:Math.max(0,limit-use.count[mine]),live:true,truncated:v.truncated,sources:v.sources.slice(0,8),suggest:v.html});return true};
  const earlier=b.messages.slice(-5,-1).filter(m=>m.role==='user').map(m=>String(m.content).slice(0,300)).join(' / ');
  let web_='';const ask_=(earlier?earlier.slice(-200)+' / ':'')+last;
  if((live||isLive(last))&&!b.images?.length&&CAN_SEARCH){const v=await webSearch(isLive(last)?last:ask_,ctl.signal);if(v){web_=v.text;noSearch=true;for(const x of v.sources)seen.set(x.url,x)}}
  if(!web_&&(live||isLive(last))&&!b.images?.length&&b.voice!==true)try{if(await search((earlier?'Earlier questions, for context only: '+earlier+'\nQuestion now: ':'')+last))return}catch(e){if(e.code==='cancelled')throw e;console.error(new Date().toISOString(),'live search:',e.code,e.message);noSearch=true;reset('')}
  const pics=CAN_DRAW&&(use.count[id+':pic']||0)<PIC_LIMIT,before=String(b.messages.at(-2)?.content||'');
  // a small copy of the photo to change, or of the last made picture when they ask to change that one
  const made=before.startsWith('(You made this picture and showed it'),refs=(Array.isArray(b.refs)?b.refs:[]).slice(0,2).filter(x=>typeof x==='string'&&x.length<700000&&/^[A-Za-z0-9+/]+=*$/.test(x)),size=Array.isArray(b.size)&&b.size.length===2&&b.size.every(x=>Number.isFinite(x)&&x>0)?b.size:[1,1],photo=refs.length>0&&(b.images?.length?wantsEdit(last):made&&(wantsEdit(last)||wantsPicture(last,before)));
  // someone asked for a picture: plan it, make it, show it. No other answer is written
  if(pics&&b.voice!==true&&(photo||!b.images?.length&&wantsPicture(last,before))){const tool=photo?PLAN_EDIT:PLAN;let plan=forbidden(last)?{allowed:false,caption:isTanglish(last)?'Indha maari picture panna mudiyaadhu. Oru festival, nature illa kadai scene try pannalaama?':/[\u0B80-\u0BFF]/.test(last)?'இந்த மாதிரி படம் செய்ய முடியாது. ஒரு திருவிழா அல்லது இயற்கைக் காட்சியை முயற்சிக்கலாமா?':'I can’t make that kind of picture. How about a festival, a landscape or an animal?'}:null;const think=async model=>{try{await askGoogle({key:GKEY,model,system:'You plan pictures for Gazivo, a general app used in India and elsewhere. Places, food, clothes and festivals should look true to life.'+(isTanglish(last)?' The person writes Tanglish: write the caption in spoken Tanglish with English letters only, such as "Idho unga cartoon picture!"':''),messages:photo?[{role:'user',content:[...refs.map(data=>({type:'image',source:{type:'base64',media_type:'image/jpeg',data}})),{type:'text',text:last}]}]:[...(made?[{role:'user',content:'Earlier picture.'},{role:'assistant',content:before}]:[]),{role:'user',content:last}],level:'low',max:3000,signal:ctl.signal,onText:()=>{},onReset:()=>{},tools:[tool],force:tool.name,backup:true,run:async(n,i)=>{plan=i;throw new GoogleError('planned')}})}catch(e){if(e.code==='cancelled')throw e}};
   for(const m of [TIERS.fast.model,env.GEMINI_BACKUP||'gemini-3.1-flash-lite'])if(!plan&&usedUp.get(m)!==today)await think(m);
   if(plan){const caption=String(plan.caption||'').slice(0,300),v=plan.allowed!==true?{bad:''}:photo?await change(plan.prompt,refs,size,ctl.signal,looksDecent):await draw(plan.prompt,ctl.signal,looksSafe);
    if(v.image){use.count[id+':pic']=(use.count[id+':pic']||0)+1;send({image:v.image,caption,prompt:String(plan.prompt).slice(0,600)});say(caption||'Here is your picture.')}
    else say(plan.allowed===true?(v.say||'The picture could not be made just now. Please try again in a minute.'):caption||'I can’t make that picture. Try another idea.');
    send({done:1,left:Math.max(0,limit-use.count[mine]),truncated:false,...(v.why?{why:v.why}:{})});return}}
  const run=async(name,i)=>{if(name==='calculate')return calculate(i.expression);if(name==='search_web'){const v=await webSearch(String(i.question||last),ctl.signal);if(v){for(const x of v.sources)seen.set(x.url,x);return{ok:'Results from the web just now. Answer from these, give the date of a number, and say so if they disagree:\n'+v.text}}}if(name==='search_web')throw Object.assign(new GoogleError('go_live'),{q:String(i.question||last).slice(0,1000)});
   if(name==='make_image'){if(forbidden(last))return{bad:'This picture is not allowed. Say so kindly and offer another idea.'};const v=await draw(i.prompt,ctl.signal,looksSafe);if(v.image){use.count[id+':pic']=(use.count[id+':pic']||0)+1;send({image:v.image,caption:String(i.caption||'').slice(0,200),prompt:String(i.prompt).slice(0,600)})}return v}
   const v=await lookUp(i.query,ctl.signal);for(const x of v.sources||[])seen.set(x.url,x);return v};
  for(let i=0;;i++){used=line[i];try{const st=styleFor(last);r=await askGoogle({key:GKEY,model:used,system:rules(b.kind,b.about,FOUNDER,day,b.voice===true,{name:gemma(used)?'Gemma':'Gemini',maker:'Google',facts:gemma(used)?'':checkedFacts(),search:!noSearch,web:web_,draw:pics,app:true,style:st}),messages:gemma(used)?recent(messages):messages.slice(),level:deep?'high':b.kind==='sci'?'medium':gemma(used)?'minimal':'low',max,signal:ctl.signal,onText:say,onReset:reset,tools:[CALC,LOOKUP,...(noSearch?[]:[WEB]),...(pics?[DRAW]:[])],run,backup:i<line.length-1});break}catch(e){
   if(e.code==='go_live'){try{if(await search(e.q))return}catch(x){if(x.code==='cancelled')throw x;console.error(new Date().toISOString(),'live search:',x.code,x.message);noSearch=true;if(shown)reset('');i--;continue}}
   if(e.day)usedUp.set(used,today);if(shown||i>=line.length-1||!['full','busy','upstream_error'].includes(e.code)||e.status===400&&i>0)throw e}}
  const note=tier==='best'&&used!==T.model?'Best is busy or full for now, so Fast answered this one.':'';use.free+=r.calls-1;send({done:1,left:Math.max(0,limit-use.count[mine]),truncated:r.truncated,...(seen.size?{sources:[...seen.values()].slice(0,web_?6:4)}:{}),...(note?{note}:{})})}
  catch(e){const code=e instanceof GoogleError?(e.code==='full'?'budget':e.code):'upstream_error';if(code!=='cancelled')console.error(new Date().toISOString(),'answer failed:',e?.status||'',code,String(e?.message||'').replaceAll(GKEY,'[key]').slice(0,200));if(!shown&&code!=='cancelled'){use.count[mine]--;if(ours)use.count[ours]--}send({code})}
  finally{clearInterval(beat);held-=hold;active--;saveUse();res.end()}return}
 try{const cites=new Map,found=new Map;let container,msg;
  for(let i=0;i<8;i++){const haiku=T.model.includes('haiku'); // Haiku has no automatic stand-in when it declines
   const stream=client.beta.messages.stream({model:T.model,max_tokens:max,system:rules(b.kind,b.about,FOUNDER,undefined,b.voice===true,AI),messages,cache_control:{type:'ephemeral'},output_config:{effort:deep?'high':'low'},
    tools:[CALC,...(web?[{type:'web_search_20260318',name:'web_search',max_uses:b.kind==='res'?8:5}]:[])],...(container?{container}:{}),...(haiku?{}:{betas:['server-side-fallback-2026-07-01'],fallbacks:'default'})},{signal:ctl.signal});
   let live=null;stream.on('streamEvent',(e,s)=>{live=s});stream.on('text',t=>{shown=true;send({t})});
   try{msg=await stream.finalMessage()}catch(e){if(live){const guess=live.usage?.output_tokens||Math.ceil(JSON.stringify(live.content||'').length/3);spent+=cost(T,{...live.usage,output_tokens:guess},live.model)}throw e}
   spent+=cost(T,msg.usage,msg.model);
   for(const k of msg.content){if(k.type==='text')for(const c of k.citations||[])if(c.url)cites.set(c.url,c.title||c.url);if(k.type==='web_search_tool_result'&&Array.isArray(k.content))for(const r of k.content)if(r.url)found.set(r.url,r.title||r.url)}
   container=msg.container?.id||container;if(msg.stop_reason==='pause_turn'){messages.push({role:'assistant',content:msg.content});continue}
   const uses=msg.content.filter(k=>k.type==='tool_use');if(msg.stop_reason!=='tool_use'||!uses.length||use.spent+spent>BUDGET)break;
   const done=await Promise.all(uses.map(async k=>{const r=k.name==='calculate'?await calculate(k.input?.expression):{bad:'Unknown tool'};return{type:'tool_result',tool_use_id:k.id,content:r.ok??r.bad,...(r.ok===undefined?{is_error:true}:{})}}));
   messages.push({role:'assistant',content:msg.content},{role:'user',content:done});if(shown)send({t:'\n\n'})}
  if(msg.stop_reason==='refusal')send({code:'refused'});else send({done:1,left:Math.max(0,limit-use.count[mine]),truncated:['max_tokens','pause_turn','tool_use'].includes(msg.stop_reason),sources:[...(cites.size?cites:found)].slice(0,8).map(([url,title])=>({url,title}))})}
 catch(e){const code=upstream(e);if(code!=='cancelled')console.error(new Date().toISOString(),'answer failed:',e?.status||'',e?.name,code==='upstream_error'||code==='invalid_request'?e?.message:'');if(!shown&&code!=='cancelled'&&!spent){use.count[mine]--;if(ours)use.count[ours]--}send({code})}
 finally{clearInterval(beat);held-=hold;active--;roll();use.spent+=spent;saveUse();res.end()}}

// ---------- feedback ----------
// ---------- voice ----------
function voicePass(req,res,kind,most){if(!FREE)throw fail(404,'not_found');if(CLOSED.has(String(req.headers['cf-ipcountry']||'').toUpperCase()))throw fail(451,'region');roll();const id=person(req,res),net=account(req)?null:network(req),k=id+':'+kind;if((use.count[k]||0)>=most||net&&(use.count[net+':'+kind]||0)>=most*5)throw fail(429,'rate_limited');if(active>=30)throw fail(503,'busy');use.count[k]=(use.count[k]||0)+1;if(net)use.count[net+':'+kind]=(use.count[net+':'+kind]||0)+1}
async function listen(req,res){const b=await body(req,1.6e6);if(b.agreed!==true)throw fail(403,'agree');if(typeof b.audio!=='string'||b.audio.length<4000||!/^UklGR[A-Za-z0-9+/]+=*$/.test(b.audio))throw fail(400,'invalid_request');voicePass(req,res,'hear',num('VOICE_PER_DAY',150));const c=new AbortController;res.on('close',()=>c.abort());active++;try{const day=pacific(),models=[TIERS.fast.model,env.GEMINI_BACKUP||'gemini-3.1-flash-lite'].filter(m=>usedUp.get(m)!==day);json(res,200,{text:await hear({key:GKEY,models:models.length?models:[TIERS.fast.model],audio:b.audio,hint:String(b.hint||'').replace(/\s+/g,' ').slice(-300),signal:c.signal})})}catch(e){if(!c.signal.aborted)console.error(new Date().toISOString(),'listening failed:',e.message);throw fail(503,'busy')}finally{active--}}
async function aloud(req,res){const b=await body(req,8000),text=String(b.text||'').trim().slice(0,600);if(b.agreed!==true)throw fail(403,'agree');if(!text)throw fail(400,'invalid_request');voicePass(req,res,'say',num('READ_ALOUD_PER_DAY',20));const c=new AbortController;res.on('close',()=>c.abort());try{const a=Buffer.from(await speak({key:GKEY,text,signal:c.signal}),'base64');res.writeHead(200,{'content-type':'audio/wav','cache-control':'no-store'});res.end(a)}catch(e){if(!c.signal.aborted)console.error(new Date().toISOString(),'reading aloud failed:',e.message);throw fail(503,'busy')}}
async function feedback(req,res){const b=await body(req,20000),id=device(req,res);roll();const k='f'+id;if((use.count[k]||0)>=20||(use.notes||0)>=1000)throw fail(429,'rate_limited');use.count[k]=(use.count[k]||0)+1;use.notes=(use.notes||0)+1;const t=(v,n)=>typeof v==='string'?v.slice(0,n):'';
 const note={at:new Date().toISOString(),good:b.good===true,why:t(b.why,60),text:t(b.text,800),answer:t(b.answer,4000)};
 // also in the host's log, because free hosts lose files when they sleep. In Render: Logs, then search for FEEDBACK
 if(note.text||note.why)console.log('FEEDBACK',JSON.stringify({...note,answer:note.answer.slice(0,600)}));await fs.promises.appendFile(path.join(DATA,'feedback.jsonl'),JSON.stringify(note)+'\n');json(res,200,{ok:true})}
const FOUNDER=(env.OWNER_NAME||'').replace(/[\r\n`<>]/g,' ').trim().slice(0,80);
const same=(a,b)=>crypto.timingSafeEqual(crypto.createHash('sha256').update(a).digest(),crypto.createHash('sha256').update(b).digest());
async function admin(req,res){if(!env.ADMIN_TOKEN||env.ADMIN_TOKEN.length<16||!same(String(req.headers.authorization||''),'Bearer '+env.ADMIN_TOKEN))throw fail(404,'not_found');roll();let f='';try{f=await fs.promises.readFile(path.join(DATA,'feedback.jsonl'),'utf8')}catch{}
 json(res,200,{today:{spent_usd:+use.spent.toFixed(4),budget_usd:BUDGET,people:new Set(Object.keys(use.count).filter(k=>k[20]===':').map(k=>k.slice(0,20))).size,answers:Object.fromEntries(OPEN.map(([k])=>[k,Object.entries(use.count).reduce((n,[c,v])=>c[20]===':'&&c.endsWith(':'+k)?n+v:n,0)]))},feedback:f.trim().split('\n').filter(Boolean).slice(-500).map(x=>JSON.parse(x))})}

// ---------- pages ----------
const json=(res,s,o)=>{res.writeHead(s,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(o))};
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt()};`);
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.webmanifest':'application/manifest+json'};
const FILES=new Map(fs.readdirSync(path.join(here,'public')).map(f=>['/'+f,path.join(here,'public',f)]));FILES.set('/app',FILES.get('/index.html'));
// {{AI}} and {{MAKER}} name whoever answers; {{#web}} and {{#free}} parts show only when they are true
const fill=(s,v={})=>s.replace(/\{\{#(web|free)\}\}([\s\S]*?)\{\{\/\1\}\}/g,(_,k,x)=>(k==='free'?FREE:!FREE)?x:'').replace(/\{\{(\w+)\}\}/g,(_,k)=>v[k]??({AI:AI.name,MAKER:AI.maker})[k]??'');
const APP=fs.readFileSync(path.join(here,'public/index.html'),'utf8');FILES.delete('/index.html');FILES.delete('/home.html');
const HOME=fs.readFileSync(path.join(here,'public/home.html'),'utf8');
const ld=u=>JSON.stringify({'@context':'https://schema.org','@graph':[{'@type':'Organization','@id':u+'/#org',name:'Gazivo',url:u+'/',logo:u+'/icon-512.png'},{'@type':'WebSite',name:'Gazivo',url:u+'/',publisher:{'@id':u+'/#org'}},{'@type':'WebApplication',name:'Gazivo',url:u+'/app',applicationCategory:'ProductivityApplication',operatingSystem:'Any',description:'An AI assistant that answers in any language, including Tamil and Tanglish.',publisher:{'@id':u+'/#org'},offers:{'@type':'Offer',price:'0',priceCurrency:'USD'}}]}).replace(/</g,'\\u003c');
const site=req=>(env.SITE_URL||env.RENDER_EXTERNAL_URL||'').replace(/\/+$/,'')||(/^[\w.:-]+$/.test(req.headers.host||'')?`${https(req)?'https':'http'}://${req.headers.host}`:'');
const g=x=>GID?' https://accounts.google.com/gsi/'+x:'';
const CSP=`default-src 'self'; script-src 'self' https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/ https://cdn.jsdelivr.net/npm/katex@0.19.1/ https://cdn.jsdelivr.net/npm/mathjs@15.3.0/${g('client')}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net/npm/katex@0.19.1/${g('style')}; font-src https://fonts.gstatic.com https://cdn.jsdelivr.net/npm/katex@0.19.1/; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'${g('')}; worker-src 'self' blob:; frame-src 'self'${g('')}; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`;
const PREVIEW="sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; frame-ancestors 'self'";
const privacy=()=>`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Gazivo privacy policy</title><style>body{font:17px/1.6 Arial,sans-serif;max-width:680px;margin:auto;padding:24px 18px;color:#141414;background:#fff}h1{line-height:1.1}</style><h1>Gazivo privacy policy</h1>
<p>${FOUNDER?`Gazivo is run by ${esc(FOUNDER)}. `:''}${env.CONTACT_EMAIL?`Contact: ${esc(env.CONTACT_EMAIL)}.`:CONTACT_URL?`Contact: <a href="${esc(CONTACT_URL)}">send a message on our contact page</a>. Messages there are public, so leave out private details.`:'<b>The owner has not added contact details yet.</b>'}</p>
<h2>What we handle</h2><p><b>Messages, files and photos.</b> When you ask something, the chat, any text from files and any photos go through our server to ${AI.maker}, whose AI, ${AI.name}, writes the answer. Our server doesn't store them. ${FREE?'We use the free version of this service. <b>Google may use what you send, and the answers, to improve its products, and trained people may read them</b> after they are separated from any account. So please do not send private, secret or sensitive information. When a question needs an up-to-date fact, our server sends a few search words to Wikipedia, without anything about you. If you use Search, or ask for something live such as news or prices, Google searches the web for your question and keeps it for 30 days. If you ask for a picture, the description goes to Cloudflare, which makes it. If you ask to change a photo, the photo goes to Google, which checks the request, and to Cloudflare, which makes the new picture. When you talk to the app, the sound of your voice goes through our server to Google to be written down; we do not keep it. When a live question needs the web, the question may go to a search company, Tavily. Please use only your own photos, or photos of people who agreed.':'Anthropic keeps API data for a limited time under its own terms. If you use Search, search words are sent to a search provider.'}</p>
<p><b>Saved chats.</b> They stay on your device. Delete a chat in the app, or clear the app's data to remove everything.</p>
<p><b>Limits.</b> We use one necessary cookie with a random ID, and a coded form of your network address that can't be read back as the address, to count messages each day. These counts reset daily.</p>
${GID?'<p><b>Sign in with Google.</b> This is optional. Google confirms your account to us, and we keep only a coded ID in a cookie on your device to count your daily answers. We do not store your name, email or photo. Sign out in the app to remove it.</p>':''}
<p><b>Feedback.</b> If you send feedback, we store what you wrote, and the answer if you ticked the box, to improve Gazivo. Write to us to have it removed.</p>
<p><b>Voice.</b> Voice typing and reading aloud use your browser's or phone's own service. We never receive the audio.</p>
<p><b>Chrome extension.</b> It handles only the text you select, and only when you choose a Gazivo menu item. It puts that text in the message box; nothing is sent until you press Send.</p>
<h2>What we don't do</h2><p>We don't show ads, sell data or track you across other sites.</p><h2>Age</h2><p>Gazivo is for people aged 18 and over.</p></html>`;
const server=http.createServer(async(req,res)=>{res.setHeader('x-content-type-options','nosniff');res.setHeader('referrer-policy',GID?'strict-origin':'no-referrer');/* Google's sign-in needs to see the site's domain, never the page */res.setHeader('permissions-policy','camera=(), geolocation=(), payment=(), usb=(), microphone=(self)');res.setHeader('cross-origin-opener-policy',GID?'same-origin-allow-popups':'same-origin');if(https(req))res.setHeader('strict-transport-security','max-age=31536000');
 try{let p;try{p=new URL('http://x'+req.url).pathname}catch{throw fail(400,'invalid_request')}
  if(req.method==='POST'&&p==='/api/chat')return await chat(req,res);if(req.method==='POST'&&p==='/api/hear')return await listen(req,res);if(req.method==='POST'&&p==='/api/say')return await aloud(req,res);if(req.method==='POST'&&p==='/api/signin')return await signin(req,res);if(req.method==='POST'&&p==='/api/signout'){await body(req,1000);setAcc(req,res,'',0);return json(res,200,{ok:true})}if(req.method==='POST'&&p==='/api/feedback')return await feedback(req,res);
  if(req.method!=='GET'&&req.method!=='HEAD')throw fail(405,'not_found');
  if(p==='/api/versions'){const id=person(req,res);roll();return json(res,200,OPEN.map(([key,t])=>({key,name:t.name,limit:allowed(req,t),left:Math.max(0,allowed(req,t)-(use.count[id+':'+key]||0))})))}
  if(p==='/api/me'){const id=device(req,res);return json(res,200,{google:GID||null,nonce:GID?mac('nonce'+id):null,signedIn:!!account(req),more:MORE,web:true,research:!FREE,hear:FREE,draw:FREE&&CAN_DRAW,ask:FREE})}
  if(p==='/api/admin')return await admin(req,res);if(p==='/healthz')return json(res,200,{ok:true});
  if(p==='/'){const v={SITE:esc(site(req)),LD:ld(site(req)),VERIFY:env.GOOGLE_SITE_VERIFICATION?`<meta name="google-site-verification" content="${esc(env.GOOGLE_SITE_VERIFICATION)}">`:'',LIMIT:String(OPEN.reduce((n,[,t])=>n+t.limit,0)),VERSIONS:OPEN.map(([,t])=>`${t.name} (${t.limit} a day)`).join(', '),CONTACT:env.CONTACT_EMAIL?`<a href="mailto:${esc(env.CONTACT_EMAIL)}">${esc(env.CONTACT_EMAIL)}</a>`:CONTACT_URL?`<a href="${esc(CONTACT_URL)}">Contact</a>`:''};res.writeHead(200,{'content-type':TYPES['.html'],'cache-control':'no-cache','content-security-policy':CSP});return res.end(fill(HOME,v))}
  if(p==='/app'){res.writeHead(200,{'content-type':TYPES['.html'],'cache-control':'no-cache','content-security-policy':CSP});return res.end(fill(APP))}
  if(p==='/robots.txt'){res.writeHead(200,{'content-type':'text/plain'});return res.end(`User-agent: *\nDisallow: /api/\nSitemap: ${site(req)}/sitemap.xml\n`)}
  if(p==='/sitemap.xml'){res.writeHead(200,{'content-type':'application/xml'});return res.end(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/','/app','/privacy'].map(x=>`<url><loc>${esc(site(req)+x)}</loc></url>`).join('')}</urlset>`)}
  if(p==='/index.html'){res.writeHead(301,{location:'/app'});return res.end()}
  if(p==='/privacy'){res.writeHead(200,{'content-type':TYPES['.html'],'content-security-policy':"default-src 'none'; style-src 'unsafe-inline'"});return res.end(privacy())}
  if(p==='/.well-known/assetlinks.json'&&env.ANDROID_SHA256)return json(res,200,[{relation:['delegate_permission/common.handle_all_urls'],target:{namespace:'android_app',package_name:env.ANDROID_PACKAGE||'app.gazivo.twa',sha256_cert_fingerprints:env.ANDROID_SHA256.split(',').map(s=>s.trim())}}]);
  const f=FILES.get(p);if(!f)throw fail(404,'not_found');const data=await fs.promises.readFile(f);res.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream','cache-control':p.endsWith('.png')?'public, max-age=86400':'no-cache','content-security-policy':p==='/preview.html'?PREVIEW:CSP});res.end(req.method==='HEAD'?undefined:data)}
 catch(e){if(!e.status)console.error(e);if(res.headersSent)return res.end();json(res,e.status||500,{code:e.code&&e.status?e.code:'upstream_error'})}});
server.requestTimeout=60000;server.headersTimeout=15000;server.maxRequestsPerSocket=200;
server.listen(num('PORT',3000),()=>{if(FREE)checkedFacts(); // read today's fact sheet before the first question
 console.log(`Gazivo is running on port ${server.address().port} with ${OPEN.map(([,t])=>t.name).join(', ')}. Daily budget: $${BUDGET}.`);if(!env.CONTACT_EMAIL&&!CONTACT_URL)console.warn('Set CONTACT_EMAIL (or CONTACT_URL) and OWNER_NAME before you launch: the privacy page needs them.')});
process.on('SIGTERM',()=>{saveUse();server.close(()=>process.exit(0));setTimeout(()=>process.exit(0),8000).unref()});
