const fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'../dist');
const edit=(name,fn)=>{const p=path.join(root,name);fs.writeFileSync(p,fn(fs.readFileSync(p,'utf8')))};
fs.writeFileSync(path.join(root,'pricing-ui.js'),`'use strict';
window.GiftPricing={config:null,feeNote(){const n=this.config?.fees.custom;return n==null?'Phí cá nhân hóa: chờ xác nhận':'+ '+money(n)+' phí cá nhân hóa mẫu / sản phẩm'},subtotal(p,size,q){const c=this.config,base=c?.variantPrices?.[p.id]?.[size]??p.price,custom=c?.fees.custom;if(custom==null||base==null)return null;const state=window.GiftEditor?.snapshot(),two=state?.printMode==='faces'&&Object.values(state.faces).every(f=>f.name.trim()||f.message.trim()||f.image),back=two?c.fees.twoSides:0;return back==null?null:(base+custom+back)*q}};
`);
for(const name of ['index.html','shop.html'])edit(name,s=>s.replace(/<script src="app\.js/,'<script src="pricing-ui.js" defer></script><script src="app.js'));
edit('app.js',s=>s.replace('<small>Giá mẫu · Mockup demo</small>','<small>Giá mẫu · Mockup demo</small><small>${GiftPricing.feeNote()}</small>')
 .replace("money(selected.price==null?null:selected.price*q)","money(GiftPricing.subtotal(selected,$('customSize').value,q))")
 .replace("$('unitPrice').textContent=money(selected.price);","$('unitPrice').textContent=money(selected.price);let fee=$('modalFeeNote');if(!fee){fee=document.createElement('small');fee.id='modalFeeNote';$('customPrice').after(fee)}fee.textContent=GiftPricing.feeNote()+'; gồm phí in hai mặt nếu áp dụng, chưa gồm vận chuyển.';"));
edit('checkout.js',s=>s.replace('const c=await r.json();for(const p','const c=await r.json();GiftPricing.config=c;for(const p')
 .replace("const renderPrevious=renderCart;renderCart=function(){renderPrevious();panel.hidden=!cart.length;$('requestForm').hidden=true};",`let quoteRevision=0;
 const renderPrevious=renderCart;renderCart=function(){renderPrevious();panel.hidden=!cart.length;$('requestForm').hidden=true;refreshCartQuote()};
 async function refreshCartQuote(){const revision=++quoteRevision,items=JSON.stringify(cart);$('reviewRequest').disabled=true;if(!cart.length)return;$('cartSummary').textContent='Đang tính giá sản phẩm, phí và ưu đãi…';try{const q=await api('/api/quote',{items:JSON.parse(items)});if(revision!==quoteRevision||items!==JSON.stringify(cart))return;showCartQuote(q);$('reviewRequest').disabled=false}catch(e){if(revision===quoteRevision)$('cartSummary').textContent='Chưa tính được tổng tiền: '+e.message}}
 function showCartQuote(q){const sum=key=>q.lines.some(l=>l[key]===null)?null:q.lines.reduce((n,l)=>n+l[key]*l.quantity,0);const rows=[['Giá sản phẩm (mẫu)',sum('base')],['Phí cá nhân hóa mẫu',sum('custom')],['Phí in hai mặt',sum('twoSides')],['Vận chuyển dự kiến',q.shipping],['Ưu đãi thành viên',-(q.credit?.amount||0)]];$('cartSummary').innerHTML='<div class="quote-lines">'+rows.map(([label,n])=>'<span>'+label+'</span><span>'+money(n)+'</span>').join('')+'<strong>Tổng tiền thử sau ưu đãi</strong><strong data-cart-total="'+q.total+'">'+money(q.total)+'</strong></div><small>Giá mẫu · Mẫu và thời gian giao cần shop xác nhận.</small>'}
 `)
 .replace("reviewed=JSON.stringify(cart);$('quoteSummary')","reviewed=JSON.stringify(cart);showCartQuote(quote);$('quoteSummary')")
 .replace(" $('reviewRequest').onclick=showReview;"," $('reviewRequest').onclick=showReview;if($('cartDialog').open)renderCart();"));
console.log('Pricing transparency updated without changing configured fees.');
