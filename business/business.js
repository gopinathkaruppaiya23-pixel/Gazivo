// WhatsApp buttons use the same number as the poster page. The first line wakes the free server, so a sample opens faster.
fetch('https://gazivo.onrender.com/healthz',{mode:'no-cors'}).catch(()=>{});
const n=String(window.SHOP?.whatsapp||'').replace(/\D/g,'');for(const a of document.querySelectorAll('.wa')){a.href='https://wa.me/'+n+'?text='+encodeURIComponent('Hi! I would like a free demo of the assistant for my business.');a.target='_blank';a.rel='noopener'}
