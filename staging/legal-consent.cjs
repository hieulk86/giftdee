'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
module.exports=({db,fail,profile,documents})=>{
 const root=path.resolve(__dirname,'..');profile=profile||JSON.parse(fs.readFileSync(path.join(root,'content/legal-profile.json'),'utf8'));
 const files=['terms.html','payment-policy.html','shipping-policy.html','returns-policy.html','privacy-policy.html','contact-policy.html'];
 documents=documents||Object.fromEntries(files.map(f=>[f,fs.readFileSync(path.join(root,'dist',f),'utf8')]));
 const serialized=JSON.stringify(documents),digest=crypto.createHash('sha256').update(serialized).digest('hex');
 db.exec(`CREATE TABLE IF NOT EXISTS legal_policy_versions(version TEXT PRIMARY KEY,policy_hash TEXT NOT NULL,documents TEXT NOT NULL,effective_date TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS legal_acceptances(user_id TEXT NOT NULL,purpose TEXT NOT NULL,reference TEXT NOT NULL,version TEXT NOT NULL,policy_hash TEXT NOT NULL,accepted_at TEXT NOT NULL,PRIMARY KEY(user_id,purpose,reference,version));`);
 if(profile.approvedForPublication){const old=db.prepare('SELECT policy_hash FROM legal_policy_versions WHERE version=?').get(profile.version);if(old&&old.policy_hash!==digest)throw Error('Policy content changed without a new version');db.prepare('INSERT OR IGNORE INTO legal_policy_versions VALUES(?,?,?,?)').run(profile.version,digest,serialized,profile.effectiveDate)}
 const publicInfo=()=>({version:profile.version,published:profile.approvedForPublication===true,effectiveDate:profile.effectiveDate,policyHash:digest,documents:files.map(f=>'/'+f)});
 const snapshot=value=>{if(!profile.approvedForPublication)return null;if(!value||value.accepted!==true)fail('Cần đọc và đồng ý điều khoản mua hàng, chính sách bảo vệ thông tin trước khi tiếp tục.',400);if(value.version!==profile.version)fail('Chính sách đã cập nhật. Tải lại trang, đọc và xác nhận phiên bản mới.',409);return {version:profile.version,policyHash:digest,acceptedAt:new Date().toISOString(),method:'checkbox'}};
 const record=(s,purpose,reference,acceptance)=>{if(!acceptance)return;if(!db.isTransaction)throw Error('Consent must be recorded in the account/order transaction');db.prepare('INSERT OR IGNORE INTO legal_acceptances VALUES(?,?,?,?,?,?)').run(s.user_id,purpose,reference,acceptance.version,acceptance.policyHash,acceptance.acceptedAt)};
 return {publicInfo,snapshot,record};
};
