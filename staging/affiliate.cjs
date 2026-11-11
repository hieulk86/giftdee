'use strict';
const crypto=require('node:crypto');
module.exports=({db,body,json,fail,memberAuth,sellerMath})=>{
 db.exec(`CREATE TABLE IF NOT EXISTS affiliate_members(member_id TEXT PRIMARY KEY REFERENCES members(id),code TEXT UNIQUE NOT NULL,tiers TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 1);
 CREATE TABLE IF NOT EXISTS affiliate_visits(id TEXT PRIMARY KEY,member_id TEXT NOT NULL REFERENCES members(id),created_at INTEGER NOT NULL,expires INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS affiliate_visit_member ON affiliate_visits(member_id);
 CREATE TABLE IF NOT EXISTS affiliate_orders(order_id TEXT PRIMARY KEY REFERENCES orders(id),member_id TEXT NOT NULL REFERENCES members(id),rate INTEGER NOT NULL,base INTEGER NOT NULL,amount INTEGER NOT NULL,status TEXT NOT NULL,payout_id TEXT,created_at INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS affiliate_order_member ON affiliate_orders(member_id);
 CREATE TABLE IF NOT EXISTS affiliate_payouts(id TEXT PRIMARY KEY,member_id TEXT NOT NULL REFERENCES members(id),amount INTEGER NOT NULL,status TEXT NOT NULL,reference TEXT NOT NULL DEFAULT '',created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL);
 CREATE UNIQUE INDEX IF NOT EXISTS affiliate_one_request ON affiliate_payouts(member_id) WHERE status='requested';
 CREATE TABLE IF NOT EXISTS affiliate_audit(id INTEGER PRIMARY KEY,actor TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,data TEXT NOT NULL,created_at INTEGER NOT NULL);`);
 const audit=(s,action,target,data)=>db.prepare('INSERT INTO affiliate_audit(actor,action,target,data,created_at) VALUES(?,?,?,?,?)').run(s.user_id,action,target,JSON.stringify(data),Date.now());
 const ensure=id=>{if(!db.prepare('SELECT id FROM members WHERE id=?').get(id))fail('Không tìm thấy thành viên.',404);db.prepare('INSERT OR IGNORE INTO affiliate_members VALUES(?,?,?,1)').run(id,crypto.randomBytes(9).toString('hex'),JSON.stringify([{minOrders:0,percent:0}]));return db.prepare('SELECT * FROM affiliate_members WHERE member_id=?').get(id)};
 const quote=o=>o.proof?.quote||o.estimate;
 const base=q=>{if(!q||!Array.isArray(q.lines)||q.lines.some(l=>!Number.isSafeInteger(l.base)||!Number.isSafeInteger(l.quantity)))return 0;const n=q.lines.reduce((sum,l)=>sum+l.base*l.quantity,0)-Math.max(0,q.credit?.amount||0);return Number.isSafeInteger(n)?Math.max(0,n):0};
 const calculation=(o,rate)=>sellerMath&&o.items.some(i=>i.readyTemplate?.seller)?sellerMath.affiliate(o,rate):{base:base(quote(o)),amount:Math.floor(base(quote(o))*rate/10000)};
 const settled=o=>{const q=quote(o);return o.state==='completed'&&o.sample===false&&o.payment?.status!=='simulated'&&Number.isSafeInteger(q?.total)&&q.total>0&&Number.isSafeInteger(o.payment?.realPaidAmount)&&o.payment.realPaidAmount>=q.total};
 const rows=id=>db.prepare('SELECT a.*,o.data FROM affiliate_orders a JOIN orders o ON o.id=a.order_id WHERE a.member_id=? ORDER BY a.created_at DESC').all(id);
 const reconcile=id=>{for(const r of rows(id)){if(['reserved','paid'].includes(r.status))continue;const o=JSON.parse(r.data),b=calculation(o,r.rate).base,amount=calculation(o,r.rate).amount,status=o.state==='cancelled'?'void':settled(o)?'available':'pending';db.prepare('UPDATE affiliate_orders SET base=?,amount=?,status=? WHERE order_id=?').run(b,amount,status,r.order_id)}};
 const completed=id=>rows(id).filter(r=>settled(JSON.parse(r.data))).length;
 const rateFor=(a,count)=>a.enabled?JSON.parse(a.tiers).filter(t=>count>=t.minOrders).at(-1)?.percent||0:0;
 const phone=s=>String(s||'').replace(/[^+\d]/g,'').replace(/^0(?=\d{9}$)/,'+84');
 const capture=(req,s,o)=>{
  if(!db.isTransaction)throw Error('Affiliate attribution requires order transaction');
  const token=(req.headers.cookie||'').match(/(?:^|; )gd_aff=([a-f0-9]{48})/)?.[1];if(!token)return;
  const v=db.prepare('SELECT * FROM affiliate_visits WHERE id=? AND expires>?').get(token,Date.now());if(!v||v.member_id===s.user_id)return;
  const a=ensure(v.member_id),seller=db.prepare('SELECT email,phone FROM members WHERE id=?').get(v.member_id),buyer=memberAuth.publicMember(s);
  if((seller.phone&&(phone(seller.phone)===phone(o.customer.phone)||phone(seller.phone)===phone(buyer?.phone)))||(seller.email&&buyer?.email===seller.email))return;
  const rate=Math.round(rateFor(a,completed(v.member_id))*100);if(!rate)return;
  const calc=calculation(o,rate),b=calc.base;db.prepare('INSERT OR IGNORE INTO affiliate_orders VALUES(?,?,?,?,?,?,NULL,?)').run(o.id,v.member_id,rate,b,calc.amount,'pending',Date.now());
 };
 const summary=id=>{const a=ensure(id);reconcile(id);const list=rows(id),count=completed(id),tiers=JSON.parse(a.tiers),rate=rateFor(a,count),totals={pending:0,available:0,reserved:0,paid:0};for(const r of list)if(Object.hasOwn(totals,r.status))totals[r.status]+=r.amount;
  return {code:a.code,enabled:!!a.enabled,tiers,rate,completedOrders:count,nextTier:tiers.find(t=>t.minOrders>count)||null,clicks:db.prepare('SELECT COUNT(*) AS n FROM affiliate_visits WHERE member_id=?').get(id).n,totals,orders:list.slice(0,100).map(r=>{const o=JSON.parse(r.data);return {code:o.code,at:r.created_at,rate:r.rate/100,base:r.base,amount:r.amount,status:r.status,sample:o.sample!==false}}),payouts:db.prepare('SELECT id,amount,status,reference,created_at FROM affiliate_payouts WHERE member_id=? ORDER BY created_at DESC LIMIT 50').all(id)};
 };
 const transaction=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r}catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e}};
 const handle=async(req,res,url,s)=>{
  const ref=/^\/r\/([a-f0-9]{18})$/.exec(url.pathname);
  if(ref&&req.method==='GET'){const a=db.prepare('SELECT * FROM affiliate_members WHERE code=? AND enabled=1').get(ref[1]);if(!a)fail('Link giới thiệu không còn hoạt động.',404);const token=crypto.randomBytes(24).toString('hex');db.prepare('INSERT INTO affiliate_visits VALUES(?,?,?,?)').run(token,a.member_id,Date.now(),Date.now()+30*86400000);res.setHeader('Set-Cookie',`gd_aff=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${process.env.AFFILIATE_SECURE_COOKIE==='1'?'; Secure':''}`);res.writeHead(302,{Location:'/', 'Cache-Control':'no-store','Referrer-Policy':'same-origin'});res.end();return true}
  if(!url.pathname.startsWith('/api/affiliate')&&!url.pathname.startsWith('/api/admin/affiliate'))return false;
  if(url.pathname.startsWith('/api/admin/affiliate')){
   if(s.role!=='admin')fail('Chỉ quản trị được xem và cấu hình affiliate.',403);
   if(url.pathname==='/api/admin/affiliate'&&req.method==='GET'){const search=(url.searchParams.get('q')||'').trim().slice(0,100),page=Math.max(1,Math.min(100000,parseInt(url.searchParams.get('page'))||1)),where="(?='' OR instr(lower(name||' '||coalesce(email,'')||' '||coalesce(phone,'')),lower(?))>0)",total=db.prepare('SELECT COUNT(*) AS n FROM members WHERE '+where).get(search,search).n;
    const members=db.prepare('SELECT id,name,email,phone FROM members WHERE '+where+' ORDER BY created_at DESC LIMIT 20 OFFSET ?').all(search,search,(page-1)*20).map(m=>({...m,...summary(m.id)}));const payouts=db.prepare("SELECT p.*,m.name FROM affiliate_payouts p JOIN members m ON m.id=p.member_id WHERE status='requested' ORDER BY created_at LIMIT 100").all();return json(res,{members,total,page,payouts}),true}
   const setting=/^\/api\/admin\/affiliate\/members\/([a-f0-9-]+)$/.exec(url.pathname);
   if(setting&&req.method==='POST'){const b=await body(req,10000);if(!Array.isArray(b.tiers)||b.tiers.length<1||b.tiers.length>12||typeof b.enabled!=='boolean')fail('Cần từ 1 đến 12 bậc hoa hồng.');const tiers=b.tiers;for(let i=0;i<tiers.length;i++){const t=tiers[i];if(!Number.isInteger(t.minOrders)||t.minOrders<0||t.minOrders>1000000||!Number.isFinite(t.percent)||t.percent<0||t.percent>15||Math.abs(t.percent*100-Math.round(t.percent*100))>0.000001||(i===0&&t.minOrders!==0)||(i>0&&(t.minOrders<=tiers[i-1].minOrders||t.percent<tiers[i-1].percent)))fail('Bậc đầu từ 0 đơn; mốc đơn tăng dần, tỷ lệ không giảm và tối đa 15%.');}ensure(setting[1]);transaction(()=>{db.prepare('UPDATE affiliate_members SET tiers=?,enabled=? WHERE member_id=?').run(JSON.stringify(tiers),b.enabled?1:0,setting[1]);audit(s,'tiers',setting[1],b)});return json(res,{ok:true}),true}
   const payout=/^\/api\/admin\/affiliate\/payouts\/([a-f0-9-]+)$/.exec(url.pathname);
   if(payout&&req.method==='POST'){const b=await body(req,2000);if(!['paid','rejected'].includes(b.status)||typeof b.reference!=='string'||!b.reference.trim()||b.reference.length>150||b.confirmed!==true)fail('Xác nhận trạng thái và ghi mã giao dịch hoặc lý do từ chối.');transaction(()=>{const p=db.prepare("SELECT * FROM affiliate_payouts WHERE id=? AND status='requested'").get(payout[1]);if(!p)fail('Yêu cầu đã được xử lý.',409);const attached=db.prepare("SELECT * FROM affiliate_orders WHERE payout_id=? AND status='reserved'").all(p.id);if(b.status==='paid'&&attached.some(r=>!settled(JSON.parse(db.prepare('SELECT data FROM orders WHERE id=?').get(r.order_id).data))))fail('Có đơn không còn đủ điều kiện. Hãy từ chối yêu cầu để đối soát lại.',409);db.prepare('UPDATE affiliate_payouts SET status=?,reference=?,updated_at=? WHERE id=?').run(b.status,b.reference.trim(),Date.now(),p.id);db.prepare('UPDATE affiliate_orders SET status=?,payout_id=? WHERE payout_id=?').run(b.status==='paid'?'paid':'pending',b.status==='paid'?p.id:null,p.id);reconcile(p.member_id);audit(s,'payout',p.id,b)});return json(res,{ok:true}),true}
  }else{
   const member=memberAuth.publicMember(s);if(!member)fail('Đăng nhập tài khoản thành viên để dùng affiliate.',401);
   if(url.pathname==='/api/affiliate'&&req.method==='GET')return json(res,summary(member.id)),true;
   if(url.pathname==='/api/affiliate/payouts'&&req.method==='POST'){await body(req,1000);transaction(()=>{reconcile(member.id);if(db.prepare("SELECT id FROM affiliate_payouts WHERE member_id=? AND status='requested'").get(member.id))fail('Bạn đang có yêu cầu chờ đối soát.',409);const amount=summary(member.id).totals.available;if(amount<=0)fail('Chưa có hoa hồng đủ điều kiện thanh toán.',409);const id=crypto.randomUUID();db.prepare("INSERT INTO affiliate_payouts VALUES(?,?,?,'requested','',?,?)").run(id,member.id,amount,Date.now(),Date.now());db.prepare("UPDATE affiliate_orders SET status='reserved',payout_id=? WHERE member_id=? AND status='available'").run(id,member.id);audit(s,'request_payout',id,{amount})});return json(res,{ok:true}),true}
  }
  fail('Không có thao tác affiliate này.',404);
 };
 return {handle,capture,summary,settled,base};
};
