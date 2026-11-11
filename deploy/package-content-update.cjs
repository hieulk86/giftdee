const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),m=require('../content/content-site-manifest.json');
const files=[...m.generated.map(p=>'dist'+p),...['content-pages.css','product-content.js','index.html','shop.html','multi-preview.html','app.js','ready-purchase.js','checkout.js','orders.html'].map(p=>'dist/'+p)];
const manifest=Object.fromEntries(files.map(p=>[p,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex')]));
fs.writeFileSync(path.join(__dirname,'content-update-manifest.json'),JSON.stringify(manifest,null,2));
console.log(JSON.stringify({files:files.length,frontendOnly:files.every(p=>p.startsWith('dist/'))}));
