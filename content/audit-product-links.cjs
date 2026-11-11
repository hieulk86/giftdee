const fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'..');
const edit=(n,fn)=>{const p=path.join(root,n);fs.writeFileSync(p,fn(fs.readFileSync(p,'utf8')))};
edit('dist/product-content.js',s=>s.replace('window.GiftProductContent={render(',"window.GiftProductContent={href(id){return data[id]?.href||'/san-pham.html'},render("));
edit('dist/app.js',s=>s.replace('<a href="#" data-custom="${p.id}">${p.name}</a>','<a href="${GiftProductContent.href(p.id)}">${p.name}</a>'));
edit('dist/ready-purchase.js',s=>s.replace('<h2>${escapeHTML(t.title)}</h2>','<h2><a href="${GiftProductContent.href(t.id)}">${escapeHTML(t.title)}</a></h2>'));
const records=require('./product-copy-2026-10-15.json').records.filter(p=>p.kind==='custom');for(const p of records)edit('dist/'+p.proposedSlug+'.html',s=>s.replace('href="/#shop">Mở danh mục tự thiết kế','href="/?design='+p.id+'#shop">Cá nhân hóa '+p.name));
edit('content/build-content-site.cjs',s=>s.replace('href="/#shop">Mở danh mục tự thiết kế','href="/?design=${p.id}#shop">Cá nhân hóa ${esc(p.name)}').replace('window.GiftProductContent={render(',"window.GiftProductContent={href(id){return data[id]?.href||'/san-pham.html'},render("));
edit('dist/giftdee-ui.js',s=>s+"\nwindow.addEventListener('load',()=>{const id=new URLSearchParams(location.search).get('design');if(id&&PRODUCTS.some(p=>p.id===id&&!p.retired))openCustom(id).catch(e=>toast(e.message))},{once:true});\n");
console.log('Product cards linked to existing indexable content and direct editor URLs.');
