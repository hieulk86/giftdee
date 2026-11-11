'use strict';
// Store credit for local tests. No cash withdrawal or provider payment.
module.exports=({db,fail})=>{
 db.exec(`CREATE TABLE IF NOT EXISTS member_reward_ledger(member_id TEXT NOT NULL,event_id TEXT NOT NULL,order_id TEXT,amount INTEGER NOT NULL,kind TEXT NOT NULL,created_at INTEGER NOT NULL,PRIMARY KEY(member_id,event_id));`);
 const policy={welcome:1000000,maxPerOrder:50000,percent:15,sample:true};
 const balance=id=>db.prepare('SELECT COALESCE(SUM(amount),0) AS n FROM member_reward_ledger WHERE member_id=?').get(id).n;
 const member=id=>!!db.prepare('SELECT id FROM members WHERE id=?').get(id);
 const record=(id,event,order,amount,kind)=>db.prepare('INSERT INTO member_reward_ledger VALUES(?,?,?,?,?,?)').run(id,event,order,amount,kind,Date.now());
 const grant=id=>{if(!db.isTransaction)throw Error('Reward grant requires registration transaction');db.prepare('INSERT OR IGNORE INTO member_reward_ledger VALUES(?,?,NULL,?,?,?)').run(id,'welcome',policy.welcome,'welcome',Date.now())};
 const used=(id,order)=>-db.prepare('SELECT COALESCE(SUM(amount),0) AS n FROM member_reward_ledger WHERE member_id=? AND order_id=?').get(id,order).n;
 const cap=total=>Math.min(policy.maxPerOrder,Math.floor(total*policy.percent/100));
 const quote=(q,id,fixed)=>{const available=member(id)?balance(id):0,total=q.total,eligible=Number.isSafeInteger(total)&&total>=0;const amount=eligible?Math.min(fixed===undefined?available:fixed,cap(total)):0;return {...q,grossTotal:total,credit:{amount,available,percent:policy.percent,maxPerOrder:policy.maxPerOrder,sample:true},total:total===null?null:total-amount}};
 const spend=(id,order,q)=>{if(!db.isTransaction)throw Error('Reward spend requires order transaction');const n=q.credit.amount;if(!n)return;if(!member(id)||balance(id)<n)fail('Số dư ưu đãi đã thay đổi. Kiểm tra lại đơn trước khi gửi.',409);if(n>cap(q.grossTotal))fail('Ưu đãi vượt giới hạn.',409);record(id,'spend:'+order,order,-n,'order_discount')};
 const reprice=(q,id,order,revision)=>{if(!db.isTransaction)throw Error('Reward adjustment requires transaction');const n=used(id,order);if(n<=0)return quote(q,id,0);const next=quote(q,id,n);if(next.credit.amount<n)record(id,'adjust:'+order+':'+revision,order,n-next.credit.amount,'price_adjustment');return next};
 const release=(id,order,key=order)=>{if(!db.isTransaction)throw Error('Reward return requires transaction');const n=Math.max(0,used(id,order));if(n>0)record(id,'cancel:'+key,order,n,'cancel_return');return n};
 const summary=id=>({balance:balance(id),policy,history:db.prepare('SELECT event_id,order_id,amount,kind,created_at FROM member_reward_ledger WHERE member_id=? ORDER BY created_at DESC,rowid DESC LIMIT 40').all(id)});
 const restore=(id,order,n,key)=>{if(!db.isTransaction)throw Error("Reward restore requires transaction");if(!n)return;if(!member(id)||balance(id)<n)fail("Số dư ưu đãi không đủ để khôi phục đơn. Sếp cần xử lý trước khi thử lại.",409);record(id,"restore:"+key,order,-n,"order_restored")};
 return {restore,grant,quote,spend,reprice,release,summary,balance};
};
