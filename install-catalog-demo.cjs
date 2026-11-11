'use strict';
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const base=__dirname,manifest=JSON.parse(fs.readFileSync(path.join(base,'catalog-demo-generation.json'),'utf8'));
const out=path.join(base,'dist/assets/giftdee/catalog-demo');
const originals=path.join(base,'output/catalog-demo');
(async()=>{
 fs.mkdirSync(out,{recursive:true});fs.mkdirSync(originals,{recursive:true});
 for(const {id,file} of manifest.images){
  const info=await sharp(file).metadata();if(!info.width||!info.height)throw Error('Invalid generated asset '+id);
  fs.copyFileSync(file,path.join(originals,id+'-v1'+path.extname(file)));
  for(const size of [320,640,960])await sharp(file).resize(size,size,{fit:'contain',background:'#fff8ee'}).webp({quality:87}).toFile(path.join(out,`${id}-${size}-v1.webp`));
 }
 const appFile=path.join(base,'dist/app.js');let app=fs.readFileSync(appFile,'utf8');
 const before='<div class="product-image ${p.concept?\'concept-product\':\'\'} ${p.id===\'tumbler\'?\'reference-tumbler\':p.id===\'shirt\'?\'reference-shirt\':\'\'}" style="--pos:${p.position}" role="img" aria-label="Ảnh minh họa ${p.name}">${p.concept?GiftNewProducts.svg(p.id):\'\'}</div>';
 const after='<div class="product-image catalog-demo" role="img" aria-label="Mockup minh họa ${p.name} có họa tiết demo"><img src="assets/giftdee/catalog-demo/${p.id}-640-v1.webp" srcset="assets/giftdee/catalog-demo/${p.id}-320-v1.webp 320w, assets/giftdee/catalog-demo/${p.id}-640-v1.webp 640w, assets/giftdee/catalog-demo/${p.id}-960-v1.webp 960w" sizes="(max-width:700px) calc((100vw - 42px)/2), (max-width:1280px) calc((100vw - 170px)/4), 278px" width="640" height="640" alt="" aria-hidden="true" loading="lazy" decoding="async"></div>';
 if(app.split(before).length!==2)throw Error('Product renderer changed; inspect before applying');
 app=app.replace(before,after).replace("${p.concept?'Mockup AI minh họa':'Giá mẫu'}",'Giá mẫu · Mockup demo');
 fs.writeFileSync(appFile,app);
 const cssFile=path.join(base,'dist/giftdee.css');let css=fs.readFileSync(cssFile,'utf8');
 css+='\n/* Homepage demo covers only. Editor and cart mockups remain unchanged. */\n.product-card .product-image.catalog-demo{position:absolute;inset:0;top:0;left:0;width:100%;height:100%;border-radius:0;background:none;mix-blend-mode:normal}.product-card .catalog-demo>img{display:block;width:100%;height:100%;object-fit:contain;object-position:center}.product-card .product-tag{backdrop-filter:blur(6px)}\n';
 fs.writeFileSync(cssFile,css);
 const indexFile=path.join(base,'dist/index.html');let html=fs.readFileSync(indexFile,'utf8');
 html=html.replace('Giá mẫu để trải nghiệm cấu hình và giỏ hàng. Giá bán, chất liệu và khả năng cá nhân hóa cần được cửa hàng xác nhận.','Ảnh sản phẩm có họa tiết là mockup demo AI, giúp bạn hình dung cách cá nhân hóa; không phải ảnh thành phẩm thực tế. Giá mẫu để trải nghiệm cấu hình và giỏ hàng. Giá bán, chất liệu và khả năng cá nhân hóa cần được cửa hàng xác nhận.');
 fs.writeFileSync(indexFile,html);
 console.log('Installed '+manifest.images.length+' demo covers; 320/640/960px WebP; homepage only.');
})().catch(e=>{console.error(e);process.exitCode=1});
