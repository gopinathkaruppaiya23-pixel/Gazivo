// Records one spoken turn from the microphone. Shared by the app and the business assistants; the sound stays here until it is sent to be written down.
{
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
window.VOICE={on:!!EAR,record,stop:()=>ear?.stop(),cancel:()=>ear?.cancel()};
}
