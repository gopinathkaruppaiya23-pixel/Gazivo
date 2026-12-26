// Wakes the free server while people read, and turns the button on when it answers.
const go=document.getElementById('go');let n=0;const ready=()=>{go.removeAttribute('aria-disabled');go.textContent='Ask your own question'};
(function look(){const i=new Image;i.onload=ready;i.onerror=()=>++n<25?setTimeout(look,4000):ready();i.src='https://gazivo.onrender.com/icon-192.png?'+Date.now()})();
go.onclick=e=>{if(go.getAttribute('aria-disabled'))e.preventDefault()};
