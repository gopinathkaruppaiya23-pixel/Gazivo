// the eye follows the pointer
{const e=document.getElementById('eye'),g=e.querySelector('.look');let t=0;addEventListener('pointermove',m=>{if(t)return;t=requestAnimationFrame(()=>{t=0;const r=e.getBoundingClientRect(),x=m.clientX-r.left-r.width/2,y=m.clientY-r.top-r.height*.6,n=Math.hypot(x,y)||1,k=Math.min(1,n/260);g.style.transform=`translate(${x/n*k*62}px,${y/n*k*26}px)`})},{passive:true})}
