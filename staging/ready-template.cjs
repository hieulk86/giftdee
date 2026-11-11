'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
module.exports=function(item){
 if(!item.readyTemplate)return null;
 const fail=()=>{throw Object.assign(Error('Mẫu Shop hoặc phiên bản thiết kế không khớp. Mở lại sản phẩm để kiểm tra; thiết kế cũ được giữ.'),{status:400})};
 const list=JSON.parse(fs.readFileSync(path.join(__dirname,'../dist/ready-catalog.json'),'utf8')),t=list.find(t=>t.id===item.readyTemplate.id&&t.version===item.readyTemplate.version&&t.productId===item.productId);if(!t)fail();
 const front=item.faces?.front,back=item.faces?.back;if(!front||!back||front.name||front.message||back.name||back.message||back.image)fail();
 for(const key of ['scale','x','y','rotation'])if(front.transform?.[key]!==t.transform[key])fail();
 const match=/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(front.image||'');if(!match)fail();
 const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');if(digest(Buffer.from(match[1],'base64'))!==digest(fs.readFileSync(path.join(__dirname,'../dist',t.art))))fail();
 return {id:t.id,version:t.version,title:t.title};
};
