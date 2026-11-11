const fs=require('node:fs');
const p=require('./product-copy-2026-10-15.json').records,a=require('./articles-2026-10-15.cjs');
const docs=[...p.map(r=>({id:r.id,type:r.kind==='custom'?'product':'ready',title:r.h1,seoTitle:r.seoTitle,metaDescription:r.metaDescription,shortDescription:r.shortDescription,body:r.paragraphs.join('\n\n'),url:r.kind==='custom'?'/'+r.proposedSlug+'.html':'/'+p.find(x=>x.kind==='custom'&&x.id===r.productId).proposedSlug+'.html#'+r.id})),...a.map(r=>({id:'article-'+r.slug,type:'article',title:r.title,seoTitle:r.title+' | Giftdee',metaDescription:r.description,shortDescription:r.intro,body:r.intro+'\n\n'+r.sections.map(([h,b])=>h+'\n'+b).join('\n\n'),url:'/cam-nang/'+r.slug+'.html'}))];
fs.writeFileSync('staging/admin-content-seed.json',JSON.stringify(docs,null,2));
console.log('Admin content seed:',docs.length);
