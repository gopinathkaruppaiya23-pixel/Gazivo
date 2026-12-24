import {IN_CLAUDE} from './config.js';
const t=document.getElementById('t'),b=document.getElementById('b');
try{t.value=decodeURIComponent(location.hash.slice(1)).trim()}catch{}
history.replaceState(null,'',location.pathname); // keep the text out of the browser history
b.focus();
b.onclick=async()=>{try{await navigator.clipboard.writeText(t.value);location.href=IN_CLAUDE}catch{t.select();document.getElementById('m').textContent='The text could not be copied. Press Ctrl+C now, then open Sapiora from the toolbar button.'}};
