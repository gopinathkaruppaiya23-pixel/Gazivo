// Resumes must be true. After the AI writes one, a second look has to show which of the person's own words each line comes from.
// The server then checks that those words are really there. A line without them is taken out.
const plain=s=>String(s||'').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
export const linesOf=d=>{const L=[],add=(id,t)=>{if(typeof t==='string'&&t.trim())L.push({id,line:t.trim()})};add('summary',d.summary);(d.skills||[]).forEach((x,i)=>add('skills.'+i,x));for(const k of['experience','projects'])(d[k]||[]).forEach((e,i)=>(e?.points||[]).forEach((x,j)=>add(`${k}.${i}.${j}`,x)));(d.more||[]).forEach((x,i)=>add('more.'+i,x));return L};
export const TASK=(words,L)=>`A person described themselves. An assistant then wrote resume lines. Check every line against the person's own words.

<person>
${words}
</person>

<lines>
${JSON.stringify(L)}
</lines>

Reply with JSON only: {"lines":[{"id":"","from":[""],"text":""}]}, one entry for every id.
- from: the exact words of the person that support the line, copied letter by letter from <person>, without changing or translating them. Use several short pieces if needed. Use [] if nothing supports the line.
- text: the line again in good, plain, professional English, saying only what those words say. Take out every claim they do not support: results, improvements, accuracy, proficiency, seniority, software versions, tools, extra duties and praise such as "motivated" or "detail-oriented". Better English is fine; more meaning is not. A skill stays a short name, exactly as wide as what they said.
- For the summary use one or two short sentences with only supported facts. Write "text" in the language of the line.`;
// returns the resume with only supported lines, or null if the check itself did not work
export function keepTrue(d,reply,words){let r;try{r=JSON.parse(reply.slice(reply.indexOf('{'),reply.lastIndexOf('}')+1)).lines}catch{return null}if(!Array.isArray(r)||!r.length)return null;const W=' '+plain(words)+' ',ok=new Map;
 for(const x of r){const F=(Array.isArray(x?.from)?x.from:[x?.from]).map(plain).filter(f=>f.length>1);if(typeof x?.id==='string'&&typeof x.text==='string'&&x.text.trim()&&F.length&&F.every(f=>W.includes(' '+f+' ')))ok.set(x.id,x.text.trim())}
 const seen=new Set,list=(k,a)=>(a||[]).map((_,i)=>ok.get(k+'.'+i)).filter(t=>t&&!seen.has(k+plain(t))&&seen.add(k+plain(t))),o={...d};if(ok.has('summary'))o.summary=ok.get('summary');else delete o.summary;o.skills=list('skills',d.skills);o.more=list('more',d.more);for(const k of['experience','projects'])if(d[k])o[k]=d[k].map((e,i)=>({...e,points:list(`${k}.${i}`,e?.points)}));return o}
