'use strict';
const fs=require('fs'),path=require('path');
const isInternational=req=>req.headers['x-giftdee-market']==='international';
const usd=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/26000);
const route=(req,p)=>{if(p==='/en'||p==='/en/')return '/en/index.html';if(['/en/orders','/en/payment','/en/ai'].includes(p))return p+'.html';if(isInternational(req)&&!p.startsWith('/en/')&&(/\.html$/.test(p)||['/robots.txt','/sitemap.xml'].includes(p)))return '/en'+p;return p};
function html(req,content,config,file){
 const english=String(file).replaceAll('\\','/').includes('/dist/en/');
 if(!english)return content.replace('</head>','<script src="/language-switch.js" defer></script></head>');
 const id=content.match(/data-en-product="([a-z0-9-]+)"/)?.[1];
 if(id){const price=config.prices[id];content=content.replace(/(<strong data-en-price>)[\s\S]*?(<\/strong>)/,'$1'+(price==null?'Quote required':usd(price))+'$2').replace(/(<p data-en-fee>)[\s\S]*?(<\/p>)/,'$1'+(config.fees.custom==null?'Personalisation fee requires confirmation':'+ '+usd(config.fees.custom)+' personalisation / item; applicable two-sided printing is extra. Shipping quoted separately.')+'$2');content=content.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,(tag,text)=>{let d;try{d=JSON.parse(text)}catch{return tag}if(d['@type']!=='Product')return tag;if(Number.isInteger(price)&&price>=0)d.offers={'@type':'Offer',price:Number((price/26000).toFixed(2)),priceCurrency:'USD',url:d.url,description:'Sample product price at VND 26,000 per USD. Personalisation and shipping are separate; international delivery requires a quote.'};else delete d.offers;return '<script type="application/ld+json">'+JSON.stringify(d).replace(/</g,'\\u003c')+'</script>'})}
 return content;
}
let dictionary;const error=v=>{if(!/[ăâđêôơưĂÂĐÊÔƠƯ\u1ea0-\u1ef9]/.test(v))return v;dictionary??=JSON.parse(fs.readFileSync(path.join(__dirname,'../dist/en/dictionary.json'),'utf8'));return dictionary[v]||'Please check your details and try again. If the problem continues, contact Giftdee for assistance.'};
module.exports={route,html,error,isInternational};
