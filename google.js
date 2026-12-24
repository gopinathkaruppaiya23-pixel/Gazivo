// Answers from Google's Gemini API, used when GEMINI_API_KEY is set and there is no Anthropic key.
// It has a free tier that needs no card. On the free tier Google may use what people send, and people may read it, so the app says so.
const BASE=process.env.GEMINI_BASE_URL||'https://generativelanguage.googleapis.com';
export class GoogleError extends Error{constructor(code,status,message){super(message);this.name='GoogleError';this.code=code;this.status=status}}
const parts=c=>typeof c==='string'?[{text:c}]:c.map(b=>b.type==='image'?{inlineData:{mimeType:b.source.media_type,data:b.source.data}}:{text:b.text});
const BLOCKED=new Set(['SAFETY','PROHIBITED_CONTENT','BLOCKLIST','SPII','RECITATION']);
const wait=(ms,signal)=>new Promise((ok,no)=>{const t=setTimeout(ok,ms);signal.addEventListener('abort',()=>{clearTimeout(t);no(new GoogleError('cancelled'))},{once:true})});
async function open(key,model,body,signal){for(let n=0;;n++){let r;try{r=await fetch(`${BASE}/v1beta/models/${model}:streamGenerateContent?alt=sse`,{method:'POST',signal,headers:{'content-type':'application/json','x-goog-api-key':key},body:JSON.stringify(body)})}catch(e){if(signal.aborted)throw new GoogleError('cancelled');if(n<1){await wait(800,signal);continue}throw new GoogleError('upstream_error',0,e.message)}
 if(r.ok)return r;const m=(await r.text().catch(()=>'')).slice(0,300);if(r.status>=500&&n<1){await wait(1200,signal);continue}throw new GoogleError(r.status===429?'full':r.status===503?'busy':r.status===400&&/token|too (long|large)/i.test(m)?'prompt_too_large':'upstream_error',r.status,m)}}
// tool: {name,description,input_schema} and run(input) -> {ok}|{bad}
export async function askGoogle({key,model,system,messages,deep,max,signal,onText,tool,run}){
 const contents=messages.map(m=>({role:m.role==='assistant'?'model':'user',parts:parts(m.content)}));let calls=0,shown=false;
 for(let i=0;i<6;i++){calls++;
  const {additionalProperties,...schema}=tool.input_schema,r=await open(key,model,{systemInstruction:{parts:[{text:system}]},contents,tools:[{functionDeclarations:[{name:tool.name,description:tool.description,parameters:schema}]}],generationConfig:{maxOutputTokens:max,thinkingConfig:{thinkingLevel:deep?'high':'low'}}},signal);
  const got=[];let end='',buf='';const eat=line=>{if(!line.startsWith('data:'))return;const d=JSON.parse(line.slice(5));if(d.promptFeedback?.blockReason)throw new GoogleError('refused');const c=d.candidates?.[0];if(!c)return;for(const p of c.content?.parts||[]){got.push(p);if(p.text&&!p.thought){shown=true;onText(p.text)}}if(c.finishReason)end=c.finishReason};
  try{for await(const chunk of r.body.pipeThrough(new TextDecoderStream())){buf+=chunk;const lines=buf.split(/\r?\n/);buf=lines.pop();lines.forEach(eat)}if(buf)eat(buf)}catch(e){if(signal.aborted)throw new GoogleError('cancelled');if(e instanceof GoogleError)throw e;throw new GoogleError('upstream_error',0,e.message)}
  const uses=got.filter(p=>p.functionCall);if(uses.length&&i<5){contents.push({role:'model',parts:got}); // sent back exactly as received: it carries signatures Google checks
   const out=await Promise.all(uses.map(async({functionCall:f})=>{const v=f.name===tool.name?await run(f.args||{}):{bad:'Unknown tool'};return{functionResponse:{name:f.name,...(f.id?{id:f.id}:{}),response:v.ok!==undefined?{result:v.ok}:{error:v.bad}}}}));contents.push({role:'user',parts:out});if(shown)onText('\n\n');continue}
  if(BLOCKED.has(end))throw new GoogleError('refused');return{truncated:end==='MAX_TOKENS',calls}}
 return{truncated:true,calls}}
