'use strict';
// Keep cancellation, credit return and restoration atomic with the order snapshot.
module.exports=({db,body,json,fail,getOrder,save,rewards,transitions})=>{
 const reasons={customer:'Khách yêu cầu',unreachable:'Không liên hệ được khách',unavailable:'Hết hàng/không sản xuất được',other:'Khác'};
 return async(req,res,url,s)=>{
  const match=/^\/api\/orders\/([a-f0-9-]+)\/(state|restore)$/.exec(url.pathname);if(!match||req.method!=='POST')return false;
  if(s.role!=='admin')fail('Chỉ Chủ shop được xử lý trạng thái đơn.',403);
  const b=await body(req,8000);if(b.confirmed!==true)fail('Sếp cần kiểm tra và xác nhận thao tác.');
  db.exec('BEGIN IMMEDIATE');try{
   const {order:o,row}=getOrder(match[1],s),previous=o.state,at=new Date().toISOString(),actor={id:s.user_id,role:'admin',name:'Chủ shop'};
   if(b.expectedState&&b.expectedState!==previous)fail('Đơn đã thay đổi. Sếp tải lại trước khi xử lý.',409);
   let reason='',note=typeof b.note==='string'?b.note.trim():'';if(note.length>500)fail('Ghi chú tối đa 500 ký tự.');
   if(match[2]==='restore'){
    let c=o.cancellation;if(!c&&previous==='cancelled'){const index=o.events.findLastIndex(e=>e.state==='cancelled'),event=o.events[index],prior=event?.previous||o.events.slice(0,index).findLast(e=>!['cancelled'].includes(e.state))?.state;if(event&&['received','awaiting_approval','error'].includes(prior)&&!o.events.some(e=>['production','shipped','completed'].includes(e.state))){const credit=db.prepare('SELECT amount FROM member_reward_ledger WHERE member_id=? AND event_id=?').get(row.owner,'cancel:'+o.id)?.amount||0;c=o.cancellation={id:'legacy-'+o.id,previous:prior,at:event.at,reason:event.reason||'Bản cũ chưa ghi lý do',note:event.note||'',creditAmount:credit}}}if(previous!=='cancelled'||!c||c.restoredAt||!Number.isFinite(Date.parse(c.at))||Date.now()-Date.parse(c.at)>7*86400000)fail('Chỉ khôi phục được trong 7 ngày sau khi hủy.',409);
    if(!['received','awaiting_approval','error'].includes(c.previous))fail('Không thể khôi phục trạng thái này.',409);
    rewards.restore(row.owner,o.id,c.creditAmount,c.id);o.state=c.previous;c.restoredAt=at;reason='Khôi phục đơn về trạng thái trước khi hủy';
   }else{
    if(!transitions[previous]?.includes(b.state))fail('Chuyển trạng thái không hợp lệ',409);
    if(b.state==='cancelled'){
     if(o.events.some(e=>['production','shipped','completed'].includes(e.state)))fail('Quy định hủy sau sản xuất chưa được chốt; chuyển xử lý lỗi để shop xem xét.',409);
     if(!reasons[b.reason]||(b.reason==='other'&&!note))fail('Sếp chọn lý do hủy; lý do Khác cần ghi chú.');
     reason=reasons[b.reason];o.cancellation={id:require('node:crypto').randomUUID(),previous,at,reason,note,creditAmount:(o.proof?.quote||o.estimate)?.credit?.amount||0};
     o.cancellation.creditAmount=rewards.release(row.owner,o.id,o.cancellation.id);
    }
    if(b.state==='error'){if(!note)fail('Sếp ghi rõ lý do chuyển xử lý lỗi.');reason='Chuyển xử lý lỗi';o.errorPrevious=previous;}
    if(previous==='error'&&b.state!=='cancelled'&&b.state!==(o.errorPrevious||[...o.events].reverse().find(e=>!['error','cancelled'].includes(e.state))?.state))fail('Chỉ khôi phục về trạng thái trước lỗi',409);
    if(b.state==='production'&&(!o.approval||o.approval.hash!==o.proof?.hash||o.requests.some(r=>!r.resolved)))fail('Chưa có mẫu được khách duyệt hoặc còn yêu cầu sửa/hủy',409);
    o.state=b.state;
   }
   o.events.push({state:o.state,previous,action:match[2],at,actor,reason,note});save(o);db.exec('COMMIT');json(res,o);return true;
  }catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e}
 };
};
