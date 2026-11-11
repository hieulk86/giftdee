const fs=require('node:fs');
const file='dist/orders.js';let s=fs.readFileSync(file,'utf8');
if(!s.includes('giftdee:admin-session')){
 const a="async function load(){session=await api('/api/session');";
 if(!s.includes(a))throw Error('Orders session anchor missing');
 s=s.replace(a,a+"if(admin)document.dispatchEvent(new CustomEvent('giftdee:admin-session',{detail:session}));");
 const b="if(!$('orderList').children.length)";
 s=s.replace(b,"if(admin)document.dispatchEvent(new CustomEvent('giftdee:admin-orders',{detail:rows}));"+b);
 const c="card.className='order-card';";
 s=s.replace(c,c+"card.dataset.orderId=o.id;card.dataset.state=o.state;card.dataset.search=[o.code,o.customer.name,o.customer.phone].join(' ');");
 fs.writeFileSync(file,s);
}
s=fs.readFileSync(file,'utf8');
if(!s.includes('giftdee:admin-refresh-orders')){
 const before=" try{session=await api('/api/session');config=await api('/api/config');";
 if(!s.includes(before))throw Error('Orders init anchor missing');
 s=s.replace(before," if(admin)document.addEventListener('giftdee:admin-refresh-orders',()=>load().catch(e=>{$('orderPageError').textContent=e.message}));\n"+before);
 s=s.replace("await api('/api/config',v);","await api('/api/config',v);if(admin)document.dispatchEvent(new CustomEvent('giftdee:admin-config-saved'));");
 fs.writeFileSync(file,s);
}
console.log('Admin hooks installed; order operations unchanged.');
