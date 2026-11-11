'use strict';
const crypto=require('node:crypto'),{promisify}=require('node:util'),clientIp=require('./client-ip.cjs');
const scrypt=promisify(crypto.scrypt);
module.exports=({db,body,json,fail,legalConsent})=>{
 db.exec(`CREATE TABLE IF NOT EXISTS members(id TEXT PRIMARY KEY,email TEXT UNIQUE,phone TEXT UNIQUE,name TEXT NOT NULL,salt TEXT NOT NULL,password_hash TEXT NOT NULL,created_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS member_auth_limits(key TEXT PRIMARY KEY,count INTEGER NOT NULL,expires INTEGER NOT NULL);`);
 if(!db.prepare('PRAGMA table_info(members)').all().some(c=>c.name==='phone')){db.exec(`BEGIN IMMEDIATE; CREATE TABLE members_v2(id TEXT PRIMARY KEY,email TEXT UNIQUE,phone TEXT UNIQUE,name TEXT NOT NULL,salt TEXT NOT NULL,password_hash TEXT NOT NULL,created_at INTEGER NOT NULL);INSERT INTO members_v2(id,email,name,salt,password_hash,created_at) SELECT id,email,name,salt,password_hash,created_at FROM members;DROP TABLE members;ALTER TABLE members_v2 RENAME TO members;COMMIT;`)}
 if(!db.prepare('PRAGMA table_info(members)').all().some(c=>c.name==='account_type'))db.exec("ALTER TABLE members ADD COLUMN account_type TEXT NOT NULL DEFAULT 'customer'");
 db.exec('CREATE TABLE IF NOT EXISTS designer_consents(member_id TEXT NOT NULL REFERENCES members(id),version TEXT NOT NULL,accepted_at INTEGER NOT NULL,PRIMARY KEY(member_id,version))');
 const designerRules=()=>JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname,'../content/designer-rules.json'),'utf8'));
 const rewards=require('./member-rewards.cjs')({db,fail});
 const accountRoles=require('./member-roles.cjs')({db,body,json,fail});
 const publicMember=s=>{const m=db.prepare('SELECT id,email,phone,name,account_type AS accountType FROM members WHERE id=?').get(s.user_id);return s.role==='customer'&&m?{id:m.id,email:m.email,phone:m.phone,name:m.name,accountType:m.accountType,roles:accountRoles.list(m.id,m.accountType)}:null};
 const digest=v=>crypto.createHash('sha256').update(v).digest('hex');
 const rotate=(req,res,s,id)=>{const token=crypto.randomBytes(32).toString('base64url'),csrf=crypto.randomBytes(24).toString('base64url'),cookies=[`gg_test=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800`];
  if(!publicMember(s)&&s.user_id!==id){const guest=(req.headers.cookie||'').match(/(?:^|; )gg_test=([A-Za-z0-9_-]+)/)?.[1];if(guest)cookies.push(`gg_guest=${guest}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000`)}else db.prepare('DELETE FROM sessions WHERE hash=?').run(s.hash);
  db.prepare('INSERT INTO sessions VALUES(?,?,?,?,?)').run(digest(token),id,'customer',csrf,Date.now()+7*86400000);res.setHeader('Set-Cookie',cookies);return csrf};
 const handle=async(req,res,url,s)=>{
  if(await accountRoles.handle(req,res,url,s,publicMember))return true;
  if(!['/api/auth/register','/api/auth/login'].includes(url.pathname))return false;
  if(req.method!=='POST')fail('Phương thức không hỗ trợ.',405);
  if(s.role!=='customer'||(url.pathname.endsWith('register')&&publicMember(s)))fail('Hãy đăng xuất trước khi dùng tài khoản khác.',409);
  const b=await body(req,4096),email=typeof b.email==='string'?b.email.trim().toLowerCase():'',rawPhone=typeof b.phone==='string'?b.phone.replace(/[ ()-]/g,''):'',phone=rawPhone.replace(/^0(?=\d{9}$)/,'+84');
  if(!email&&!phone)fail('Vui lòng nhập email hoặc số điện thoại.');
  if(email&&(email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))fail('Email chưa đúng định dạng.');
  if(phone&&!require('../dist/contact-rules.js').phone(phone))fail('Số di động Việt Nam không hợp lệ. Ví dụ: 0901234567.');
  if(typeof b.password!=='string'||b.password.length<10||b.password.length>128)fail('Mật khẩu cần từ 10 đến 128 ký tự.');
  const now=Date.now();db.prepare('DELETE FROM member_auth_limits WHERE expires<?').run(now);
  const keys=['ip:'+digest(clientIp(req)),'identity:'+digest(email||phone)];
  for(const key of keys){const n=db.prepare('SELECT count FROM member_auth_limits WHERE key=?').get(key)?.count||0;if(n>=20)fail('Đã thử quá nhiều lần. Vui lòng chờ 15 phút.',429)}
  for(const key of keys)db.prepare('INSERT INTO member_auth_limits VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1').run(key,now+15*60000);
  if(url.pathname.endsWith('register')){
   const acceptance=legalConsent.snapshot(b.legalConsent),accountType=b.accountType||'customer';if(!['customer','designer','business'].includes(accountType))fail('Loại tài khoản không hợp lệ.');const dr=accountType==='designer'?designerRules():null;if(dr&&(!dr.basisApproved||!dr.moderationApproved))fail('Shop đang hoàn thiện điều kiện tham gia Designer. Vui lòng quay lại sau.',409);if(dr&&(b.designerAccepted!==true||b.designerTermsVersion!==dr.version))fail('Cần đọc và đồng ý điều khoản Designer hiện hành.',409);
   const businessProfile=accountType==='business'?accountRoles.validate(b.businessProfile):null;
   if(typeof b.name!=='string'||!b.name.trim()||b.name.trim().length>80)fail('Tên hiển thị cần từ 1 đến 80 ký tự.');
   if(b.password!==b.confirmPassword)fail('Mật khẩu nhập lại chưa khớp.');
   
   if(db.prepare('SELECT id FROM members WHERE email=? OR phone=?').get(email||null,phone||null))fail('Email hoặc số điện thoại đã được đăng ký. Hãy đăng nhập hoặc dùng thông tin thử khác.',409);
   const salt=crypto.randomBytes(16).toString('hex'),encoded=Buffer.from(await scrypt(b.password,salt,64)).toString('hex'),id=s.user_id;
   db.exec('BEGIN IMMEDIATE');try{db.prepare('INSERT INTO members(id,email,phone,name,salt,password_hash,created_at,account_type) VALUES(?,?,?,?,?,?,?,?)').run(id,email||null,phone||null,b.name.trim(),salt,encoded,now,accountType);accountRoles.add(id,accountType);if(businessProfile)accountRoles.save(id,businessProfile);if(dr)db.prepare('INSERT INTO designer_consents VALUES(?,?,?)').run(id,dr.version,now);legalConsent.record({user_id:id},'account',id,acceptance);rewards.grant(id);const csrf=rotate(req,res,s,id);db.exec('COMMIT');return json(res,{member:publicMember({role:'customer',user_id:id}),csrf,sample:true},201),true}catch(e){if(db.isTransaction)db.exec('ROLLBACK');if(e.code?.includes('CONSTRAINT'))fail('Email hoặc số điện thoại đã được đăng ký. Hãy đăng nhập.',409);throw e}
  }
  if(email&&phone)fail('Chọn email hoặc số điện thoại để đăng nhập.');
  const m=db.prepare('SELECT * FROM members WHERE email=? OR phone=?').get(email||null,phone||null);
  const candidate=Buffer.from(await scrypt(b.password,m?.salt||'giftdee-dummy-salt',64));
  if(!m||!crypto.timingSafeEqual(candidate,Buffer.from(m.password_hash,'hex')))fail('Email hoặc mật khẩu chưa đúng.',401);
  const csrf=rotate(req,res,s,m.id);db.prepare('DELETE FROM member_auth_limits WHERE key=?').run(keys[1]);
  json(res,{member:publicMember({role:'customer',user_id:m.id}),csrf,sample:true});return true;
 };
 return {handle,publicMember,rewards,accountRoles};
};
