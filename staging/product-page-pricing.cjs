'use strict';
// Render current sample prices from the same settings used by /api/config and /api/quote.
const price=require('../dist/pricing-core.js');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
module.exports=(html,config)=>{
 const id=html.match(/data-product-price="([a-z0-9-]+)"/)?.[1];if(!id||!Object.hasOwn(config.prices,id))return html;
 const base=config.prices[id];
 html=html.replace(/(<strong data-price-base>)[\s\S]*?(<\/strong>)/,'$1'+esc(price.money(base))+'$2').replace(/(<p data-price-fee>)[\s\S]*?(<\/p>)/,'$1'+esc(price.feeNote(config))+'$2');
 return html.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,(tag,json)=>{let d;try{d=JSON.parse(json)}catch{return tag}if(d['@type']!=='Product')return tag;
  if(Number.isInteger(base)&&base>=0)d.offers={'@type':'Offer',price:base,priceCurrency:'VND',url:d.url,description:'Giá mẫu của sản phẩm; '+price.feeNote(config)+'. Phí in hai mặt và vận chuyển được tính riêng khi áp dụng.'};else delete d.offers;
  return '<script type="application/ld+json">'+JSON.stringify(d).replace(/</g,'\\u003c')+'</script>'});
};
