const fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'../dist'),records=require('./product-copy-2026-10-15.json').records.filter(p=>p.kind==='custom');
const tags=Object.fromEntries(records.map(p=>[p.id,p.suitableFor+' '+p.shortDescription+' sinh nhật kỷ niệm bạn bè người thương gia đình đồng nghiệp']));
fs.writeFileSync(path.join(root,'search-tags.js'),`'use strict';
window.GiftSearch={tags:${JSON.stringify(tags)},fold(value){return String(value).normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase()},matches(product,query,extra=''){const words=this.fold(query).split(/\\s+/).filter(w=>w&&!['qua','tang','mon','cho'].includes(w)),text=this.fold([product.name,product.description,this.tags[product.id]||'',extra].join(' '));return words.every(w=>text.includes(w))}};
`);
for(const n of ['index.html','shop.html']){const p=path.join(root,n);fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace('<script src="pricing-ui.js"','<script src="search-tags.js" defer></script><script src="pricing-ui.js"'))}
let p=path.join(root,'app.js');fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace('foldVietnamese(`${p.name} ${p.description}`).includes(query)','GiftSearch.matches(p,query)'));
p=path.join(root,'ready-purchase.js');fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace("fold(t.title+' '+p.name+' '+categories[p.category]).includes(fold($('readySearch').value))","GiftSearch.matches(p,$('readySearch').value,t.title+' '+categories[p.category])"));
console.log('Unaccented search matches recipient/occasion tags and ignores generic words.');
