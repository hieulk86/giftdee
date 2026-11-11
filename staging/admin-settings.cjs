'use strict';
const crypto=require('node:crypto');
const productPrices=require('./admin-product-prices.cjs');
module.exports=({db,body,json,fail,config})=>{
 productPrices.init(db);
 db.exec('CREATE TABLE IF NOT EXISTS config_history(id TEXT PRIMARY KEY,at TEXT NOT NULL,actor TEXT NOT NULL,before_json TEXT NOT NULL,after_json TEXT NOT NULL,changes_json TEXT NOT NULL,reverted_at TEXT)');
 const flat=c=>({...Object.fromEntries(Object.entries(c.prices).map(([k,v])=>['prices.'+k,v])),...Object.fromEntries(Object.entries(c.variantPrices||{}).flatMap(([id,v])=>Object.entries(v).map(([k,n])=>['variantPrices.'+id+'.'+k,n]))),...Object.fromEntries(Object.entries(c.fees).map(([k,v])=>['fees.'+k,v])),...Object.fromEntries(['productionDays','shippingDays','support','policy'].map(k=>[k,c[k]]))});
 const changes=(a,b)=>Object.entries(flat(b)).filter(([k,v])=>v!==flat(a)[k]).map(([key,value])=>({key,before:flat(a)[key]??null,after:value,percent:Number.isFinite(value)&&Number.isFinite(flat(a)[key])&&flat(a)[key]!==0?(value-flat(a)[key])/Math.abs(flat(a)[key])*100:null}));
 const risky=d=>!['support','policy','productionDays','shippingDays'].includes(d.key)&&d.after!==null&&(d.after<10000||(d.percent!==null&&Math.abs(d.percent)>50)||(d.before===0&&d.after>0));
 return async(req,res,url,s)=>{
  const route=url.pathname;if(!['/api/config','/api/admin/settings/history','/api/admin/settings/undo','/api/admin/settings/confirm-price'].includes(route)||route==='/api/config'&&req.method!=='POST')return false;
  if(s.role!=='admin')fail('Chỉ Chủ shop được sửa cấu hình.',403);
  if(route==='/api/admin/settings/history'&&req.method==='GET'){json(res,db.prepare('SELECT id,at,actor,changes_json,reverted_at FROM config_history ORDER BY rowid DESC LIMIT 30').all().map(r=>({...r,changes:JSON.parse(r.changes_json),changes_json:undefined})));return true}
  if(req.method!=='POST')fail('Không có thao tác này.',404);const b=await body(req,200000);db.exec('BEGIN IMMEDIATE');try{
   const before=config();if(b.expectedVersion!==undefined&&b.expectedVersion!==before.version)fail('Cấu hình đã đổi ở phiên khác. Sếp tải lại để kiểm tra.',409);
   if(route==='/api/admin/settings/confirm-price'){if(b.confirmed!==true||!before.products.some(p=>p.id===b.id&&p.id!=='shirt')||!Number.isSafeInteger(b.price)||b.price!==before.prices[b.id])fail('Giá hiện tại đã đổi hoặc chưa được xác nhận.',409);db.prepare('INSERT INTO product_price_confirmations VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET price=excluded.price,at=excluded.at,actor=excluded.actor').run(b.id,b.price,new Date().toISOString(),JSON.stringify({id:s.user_id,name:'Chủ shop'}));db.exec('COMMIT');json(res,{confirmed:true,id:b.id,price:b.price});return true}
   if(route==='/api/admin/settings/undo'){
    if(b.confirmed!==true)fail('Sếp xác nhận hoàn tác trước khi tiếp tục.');const h=db.prepare('SELECT * FROM config_history ORDER BY rowid DESC LIMIT 1').get();if(!h||h.reverted_at)fail('Không có lần lưu gần nhất để hoàn tác.',409);
    const after=JSON.parse(h.after_json);if(after.version!==before.version)fail('Cấu hình hiện tại khác bản đã lưu; không thể hoàn tác tự động.',409);const previous=JSON.parse(h.before_json);for(const id of Object.keys(previous.prices))if(previous.prices[id]!==before.prices[id])db.prepare('DELETE FROM product_price_confirmations WHERE id=?').run(id);previous.version=before.version+1;db.prepare('UPDATE settings SET data=? WHERE id=1').run(JSON.stringify(previous));db.prepare('UPDATE config_history SET reverted_at=? WHERE id=?').run(new Date().toISOString(),h.id);db.exec('COMMIT');json(res,previous);return true;
   }
   const exact=(o,keys)=>{if(!o||Array.isArray(o)||Object.keys(o).length!==keys.length||keys.some(k=>!Object.hasOwn(o,k)))fail('Danh sách mục cấu hình không khớp. Chưa lưu thay đổi.')};
   exact(b.prices,Object.keys(before.prices));exact(b.fees,Object.keys(before.fees));exact(b.variantPrices,Object.keys(before.variants));
   const amount=v=>{if(v!==null&&(!Number.isSafeInteger(v)||v<0||v>50000000))fail('Giá/phí phải là số nguyên từ 0 đến 50.000.000₫ hoặc để trống.');return v};
   const after=structuredClone(before);for(const k of Object.keys(before.prices))after.prices[k]=amount(b.prices[k]);for(const [id,v] of Object.entries(before.variants)){exact(b.variantPrices[id],v.sizes);after.variantPrices[id]=Object.fromEntries(v.sizes.map(k=>[k,amount(b.variantPrices[id][k])]))}for(const k of Object.keys(before.fees))after.fees[k]=amount(b.fees[k]);
   for(const k of ['productionDays','shippingDays']){if(b[k]!==null&&(!Number.isInteger(b[k])||b[k]<0||b[k]>365))fail('Số ngày phải từ 0 đến 365 hoặc để trống.');after[k]=b[k]}
   for(const [k,max] of [['support',300],['policy',3000]]){if(typeof b[k]!=='string'||b[k].length>max)fail('Thông tin '+k+' không hợp lệ.');after[k]=b[k].trim()}
   const diff=changes(before,after);for(const d of diff)if(d.key.startsWith('prices.'))db.prepare('DELETE FROM product_price_confirmations WHERE id=?').run(d.key.slice(7));for(const d of diff.filter(risky))if(!Array.isArray(b.reviewedRisk)||!b.reviewedRisk.includes(d.key))fail('Giá thay đổi lớn hoặc dưới 10.000₫: Sếp phải kiểm tra và xác nhận từng mục.');
   if(!diff.length){db.exec('COMMIT');json(res,before);return true}after.version=before.version+1;
   db.prepare('INSERT INTO config_history VALUES(?,?,?,?,?,?,NULL)').run(crypto.randomUUID(),new Date().toISOString(),JSON.stringify({id:s.user_id,name:'Chủ shop'}),JSON.stringify(before),JSON.stringify(after),JSON.stringify(diff));db.prepare('UPDATE settings SET data=? WHERE id=1').run(JSON.stringify(after));db.exec('COMMIT');json(res,after);return true;
  }catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e}
 };
};
