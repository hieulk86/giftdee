'use strict';
module.exports=({db,body,json,fail})=>{
 db.exec(`CREATE TABLE IF NOT EXISTS member_roles(member_id TEXT NOT NULL REFERENCES members(id),role TEXT NOT NULL CHECK(role IN ('customer','designer','business')),created_at INTEGER NOT NULL,PRIMARY KEY(member_id,role));
 CREATE TABLE IF NOT EXISTS member_business_profiles(member_id TEXT PRIMARY KEY REFERENCES members(id),company_name TEXT NOT NULL,tax_code TEXT NOT NULL,contact_name TEXT NOT NULL,updated_at INTEGER NOT NULL);`);
 const list=(id,legacy)=>[...new Set(['customer',...(['designer','business'].includes(legacy)?[legacy]:[]),...db.prepare('SELECT role FROM member_roles WHERE member_id=? ORDER BY role').all(id).map(v=>v.role)])];
 const add=(id,role)=>{if(!['customer','designer','business'].includes(role))fail('Vai trò không hợp lệ.');db.prepare('INSERT OR IGNORE INTO member_roles VALUES(?,?,?)').run(id,role,Date.now())};
 const validate=v=>{if(!v||typeof v!=='object'||Array.isArray(v))fail('Vui lòng điền hồ sơ doanh nghiệp.');const field=(key,max,label)=>{if(typeof v[key]!=='string'||!v[key].trim()||v[key].trim().length>max)fail(label+' không hợp lệ.');return v[key].trim()};const companyName=field('companyName',160,'Tên doanh nghiệp'),taxCode=field('taxCode',14,'Mã số thuế'),contactName=field('contactName',80,'Người liên hệ');if(!/^\d{10}(?:-?\d{3})?$/.test(taxCode))fail('Mã số thuế cần 10 hoặc 13 chữ số.');return {companyName,taxCode,contactName}};
 const profile=id=>{const v=db.prepare('SELECT * FROM member_business_profiles WHERE member_id=?').get(id);return v?{companyName:v.company_name,taxCode:v.tax_code,contactName:v.contact_name,updatedAt:v.updated_at,verified:false}:null};
 const save=(id,v)=>db.prepare('INSERT INTO member_business_profiles VALUES(?,?,?,?,?) ON CONFLICT(member_id) DO UPDATE SET company_name=excluded.company_name,tax_code=excluded.tax_code,contact_name=excluded.contact_name,updated_at=excluded.updated_at').run(id,v.companyName,v.taxCode,v.contactName,Date.now());
 const handle=async(req,res,url,s,publicMember)=>{
  if(url.pathname!=='/api/member/roles')return false;
  const m=publicMember(s);if(!m)fail('Vui lòng đăng nhập tài khoản thành viên.',401);
  if(req.method==='GET'){json(res,{member:m,businessProfile:profile(m.id)});return true}
  if(req.method!=='POST')fail('Phương thức không hỗ trợ.',405);
  const b=await body(req,4096);if(b.role!=='business')fail('Để tham gia Designer/Seller, hãy đọc và đồng ý điều khoản tại Xưởng thiết kế.');
  const v=validate(b.businessProfile);db.exec('BEGIN IMMEDIATE');try{add(m.id,'business');save(m.id,v);db.exec('COMMIT')}catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e}
  json(res,{member:publicMember(s),businessProfile:profile(m.id)});return true;
 };
 return {list,add,validate,save,handle};
};
