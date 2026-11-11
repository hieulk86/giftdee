'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),sharp=require('sharp');
const root=__dirname;
function replace(file,before,after){const p=path.join(root,file),s=fs.readFileSync(p,'utf8');if(s.includes(after))return;assert.equal(s.split(before).length,2,'Inspect changed source: '+file);fs.writeFileSync(p,s.replace(before,after))}
(async()=>{
 const input='C:/Users/Admin/.codex/generated_images/01a120b7-0325-70c3-aeb9-b1fefa9a1033/exec-9596fb4e-44d5-49a8-8286-1e2d7b431962.png';
 const meta=await sharp(input).metadata(),half=Math.floor(meta.width/2);
 fs.mkdirSync(path.join(root,'output/phone-case'),{recursive:true});
 fs.copyFileSync(input,path.join(root,'output/phone-case/phone-case-pair-v1.png'));
 await sharp(input).resize(1440,720,{fit:'fill'}).png().toFile(path.join(root,'dist/assets/mockups/phone-case-v1.png'));
 for(const size of [320,640,960])await sharp(input).extract({left:0,top:0,width:half,height:meta.height}).resize(size,size,{fit:'contain',background:'#fff8ee'}).webp({quality:87}).toFile(path.join(root,`dist/assets/giftdee/catalog-demo/phone-case-${size}-v1.webp`));
 const p=path.join(root,'staging/catalog.json'),c=JSON.parse(fs.readFileSync(p,'utf8'));
 if(!c.products.some(x=>x.id==='phone-case')){
  c.products.push({id:'phone-case',name:'Ốp điện thoại',description:'Thêm ảnh, tên và họa tiết lên mặt ngoài ốp · Dòng máy chờ shop xác nhận',category:'accessories',tag:'Dấu ấn mỗi ngày',price:350000,position:'0% 0%',concept:true});
  c.variants['phone-case']={label:'Dòng máy',sizes:['Chờ shop xác nhận dòng máy']};
  c.prices['phone-case']=350000;c.variantPrices['phone-case']={'Chờ shop xác nhận dòng máy':null};c.productColors['phone-case']=['original'];
  fs.writeFileSync(p,JSON.stringify(c,null,2)+'\n');
 }
 replace('dist/ai.html','<option value="baseball-cap">','<option value="phone-case">Ốp điện thoại</option><option value="baseball-cap">');
 replace('dist/ai.js','function values(){',"hints['phone-case']='Bố cục in trên mặt ngoài ốp, tránh cụm camera. Dòng máy và vùng in thực tế chờ shop xác nhận.';\nfunction values(){");
 replace('dist/editor.js',"face=state.face==='back'?'back':'front';","face=id!=='phone-case'&&state.face==='back'?'back':'front';");
 replace('staging/server.cjs',"if(!Object.values(sides).some(f=>f.name.trim()||f.message.trim()||f.image))", "if(p.id==='phone-case'&&(sides.back.name.trim()||sides.back.message.trim()||sides.back.image))fail('Ốp điện thoại chỉ thiết kế trên mặt ngoài.');if(!Object.values(sides).some(f=>f.name.trim()||f.message.trim()||f.image))");
 replace('dist/drafts.js',"edit.textContent='Xem hai mặt / Sửa món quà';","edit.textContent=item.productId==='phone-case'?'Xem / Sửa ốp điện thoại':'Xem hai mặt / Sửa món quà';");
 replace('dist/drafts.js',"for(const side of ['front','back']){const figure", "for(const side of (item.productId==='phone-case'?['front']:['front','back'])){const figure");
 replace('dist/drafts.js',"caption.textContent=side==='front'?'Mặt trước':'Mặt sau';", "caption.textContent=item.productId==='phone-case'?'Mặt ngoài ốp':side==='front'?'Mặt trước':'Mặt sau';");
 replace('dist/drafts.js',"img.alt=side==='front'?'Bản xem trước mặt trước':'Bản xem trước mặt sau';", "img.alt=item.productId==='phone-case'?'Bản xem trước mặt ngoài ốp':side==='front'?'Bản xem trước mặt trước':'Bản xem trước mặt sau';");
 replace('dist/app.js',"'<p>Đã lưu thiết kế và vị trí in của mặt trước / mặt sau</p>'", "(i.productId==='phone-case'?'<p>Đã lưu thiết kế mặt ngoài ốp</p>':'<p>Đã lưu thiết kế và vị trí in của mặt trước / mặt sau</p>')");
 replace('dist/app.js','Size: ${escapeHTML(i.size)}',"${i.productId==='phone-case'?'Dòng máy':'Size'}: ${escapeHTML(i.size)}");
 const manifestFile=path.join(root,'catalog-demo-generation.json'),manifest=JSON.parse(fs.readFileSync(manifestFile,'utf8'));
 if(!manifest.images.some(x=>x.id==='phone-case')){manifest.images.push({id:'phone-case',file:path.join(root,'output/phone-case/phone-case-pair-v1.png'),subject:'Cream phone case with orange/teal floral printed demo; left half used for catalog, blank right half for editor'});fs.writeFileSync(manifestFile,JSON.stringify(manifest,null,2)+'\n')}
 console.log('Added phone-case sample product, 3 covers, blank editor mockup, AI selector and server validation. Existing prices preserved.');
})().catch(e=>{console.error(e);process.exitCode=1});
