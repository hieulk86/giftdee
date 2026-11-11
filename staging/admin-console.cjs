'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const productPrices=require('./admin-product-prices.cjs');
module.exports=({db,folder,body,json,fail,config})=>{
 productPrices.init(db);
 const seedFile=path.join(__dirname,'admin-content-seed.json'),draftFile=path.join(folder,'admin-content-drafts.json');
 const seeds=()=>JSON.parse(fs.readFileSync(seedFile,'utf8'));
 const drafts=()=>{if(!fs.existsSync(draftFile))return {};try{const d=JSON.parse(fs.readFileSync(draftFile,'utf8'));if(!d||typeof d!=='object'||Array.isArray(d))throw Error();return d}catch{fail('Không đọc được bản nháp nội dung. Dữ liệu cũ được giữ nguyên; cần kiểm tra tệp lưu.',503)}};
 const safe=(v,max,label,required=true)=>{if(typeof v!=='string'||v.length>max||(required&&!v.trim()))fail(label+' không hợp lệ');return v.trim()};
 const seedFor=id=>{const r=seeds().find(r=>r.id===id);if(!r)fail('Không tìm thấy mục nội dung.',404);return r};
 return async function(req,res,url,s){
  if(!url.pathname.startsWith('/api/admin/console'))return false;
  if(s.role!=='admin')fail('Đăng nhập quản trị để xem mục này.',403);
  if(url.pathname==='/api/admin/console/overview'&&req.method==='GET'){
   const orders=db.prepare('SELECT data FROM orders').all().map(r=>JSON.parse(r.data));
   const states=Object.fromEntries(['received','awaiting_approval','production','shipped','completed','cancelled','error'].map(k=>[k,orders.filter(o=>o.state===k).length]));
   const c=config(),content=seeds(),saved=drafts();
   return json(res,{sample:true,businessNew:db.prepare("SELECT COUNT(*) AS n FROM business_requests WHERE json_extract(data,'$.state')='new'").get().n,orders:orders.length,states,members:db.prepare('SELECT COUNT(*) AS n FROM members').get().n,products:c.products.filter(p=>p.id!=='shirt').length,articles:content.filter(r=>r.type==='article').length,readyTemplates:content.filter(r=>r.type==='ready').length,drafts:Object.keys(saved).length,recent:orders.slice().sort((a,b)=>String(b.createdAt||b.events?.[0]?.at||'').localeCompare(String(a.createdAt||a.events?.[0]?.at||''))).slice(0,6).map(o=>({id:o.id,code:o.code,state:o.state,customer:o.customer?.name||'Chưa có tên',total:o.proof?.quote?.total??o.estimate?.total??null,at:o.events?.[0]?.at||null})),generatedAt:new Date().toISOString()}),true;
  }
  if(url.pathname==='/api/admin/console/catalog'&&req.method==='GET'){
   const c=config();return json(res,c.products.filter(p=>p.id!=='shirt').map(p=>({id:p.id,name:p.name,category:p.category,temporaryPrice:productPrices.temporary(db,c,p.id),price:c.prices[p.id]??null,variants:c.variants[p.id]?.sizes||[],variantPrices:c.variantPrices?.[p.id]||{}}))),true;
  }
  if(url.pathname==='/api/admin/console/members'&&req.method==='GET'){
   const query=(url.searchParams.get('q')||'').trim().toLowerCase().slice(0,100),page=Math.max(1,Math.min(100000,Number(url.searchParams.get('page'))||1)),limit=20;
   const all=db.prepare('SELECT id,email,phone,name,created_at FROM members ORDER BY created_at DESC,id').all().filter(m=>!query||[m.name,m.email,m.phone].some(v=>String(v||'').toLowerCase().includes(query)));
   const rows=all.slice((page-1)*limit,page*limit).map(m=>({...m,rewardBalance:db.prepare('SELECT COALESCE(SUM(amount),0) AS n FROM member_reward_ledger WHERE member_id=?').get(m.id).n,orders:db.prepare('SELECT COUNT(*) AS n FROM orders WHERE owner=?').get(m.id).n}));
   return json(res,{rows,total:all.length,page,pages:Math.max(1,Math.ceil(all.length/limit)),verificationConfigured:false}),true;
  }
  if(url.pathname==='/api/admin/console/content'&&req.method==='GET'){
   const saved=drafts();return json(res,seeds().map(r=>({id:r.id,type:r.type,title:saved[r.id]?.title||r.title,url:r.url,revision:saved[r.id]?.revision||0,updatedAt:saved[r.id]?.updatedAt||null}))),true;
  }
  const match=/^\/api\/admin\/console\/content\/([a-z0-9-]+)$/.exec(url.pathname);
  if(match){const id=match[1],seed=seedFor(id),saved=drafts(),current=saved[id]||{...seed,revision:0,updatedAt:null};
   if(req.method==='GET')return json(res,{...current,publishedTitle:seed.title,status:current.revision?'draft':'source'}),true;
   if(req.method==='POST'){
    const b=await body(req,100000),fresh=drafts(),latest=fresh[id]||{...seed,revision:0};if(!Number.isInteger(b.revision)||b.revision!==latest.revision)fail('Bản nháp đã được sửa ở phiên khác. Tải lại bản mới trước khi lưu; nội dung đang nhập vẫn được giữ.',409);
    const next={...seed,title:safe(b.title,180,'Tên hiển thị'),seoTitle:safe(b.seoTitle,180,'Tiêu đề SEO'),metaDescription:safe(b.metaDescription,400,'Mô tả tìm kiếm'),shortDescription:safe(b.shortDescription,500,'Mô tả ngắn',false),body:safe(b.body,24000,'Nội dung'),revision:latest.revision+1,updatedAt:new Date().toISOString()};
    const history=path.join(folder,'admin-content-history');fs.mkdirSync(history,{recursive:true,mode:0o700});if(fresh[id])fs.writeFileSync(path.join(history,id+'-v'+latest.revision+'-'+crypto.randomUUID()+'.json'),JSON.stringify(latest),{mode:0o600});
    fresh[id]=next;const tmp=draftFile+'.'+crypto.randomUUID()+'.tmp';try{fs.writeFileSync(tmp,JSON.stringify(fresh,null,2),{mode:0o600});fs.renameSync(tmp,draftFile)}catch{try{fs.unlinkSync(tmp)}catch{}fail('Chưa lưu được bản nháp. Nội dung đang nhập được giữ; hãy thử lại.',503)}
    return json(res,{...next,status:'draft',published:false}),true;
   }
  }
  fail('Không có chức năng quản trị này.',404);
 };
};
