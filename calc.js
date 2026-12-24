// The calculator. server.js runs this file as a separate process that can read only the app's own code:
// no file writes, no other programs, no secrets, and it is stopped after 3 seconds.
import {create,all} from 'mathjs';
const m=create(all),{evaluate}=m,no=()=>{throw new Error('That function is not available')};
m.import({import:no,createUnit:no,reviver:no,evaluate:no,parse:no,simplify:no,derivative:no,resolve:no},{override:true});
let s='';process.stdin.setEncoding('utf8').on('data',d=>s+=d).on('end',()=>{try{process.stdout.write(JSON.stringify({ok:m.format(evaluate(s),{precision:14}).slice(0,4000)}))}catch(e){process.stdout.write(JSON.stringify({bad:String(e.message||e).slice(0,300)}))}});
