'use strict';
const crypto=require('node:crypto');
// Order/asset records must come from the authenticated server, never client flags.
function releaseKey(order,model,{allowSimulation=false}={}){
 const fail=message=>{throw Error(message)};
 if(!order||!model||!order.id||!model.itemId||model.status!=='ready'||!/^[a-f0-9]{64}$/i.test(model.meshHash||''))fail('Chưa có mô hình 3D hợp lệ để chuẩn bị file in.');
 if(['cancelled','error'].includes(order.state))fail('Đơn đang hủy hoặc xử lý lỗi; chưa được tạo file sản xuất.');
 if(!order.proof?.hash||order.approval?.hash!==order.proof.hash||order.approval.revision!==order.proof.revision)fail('Khách chưa duyệt đúng phiên bản mẫu cuối.');
 const item=order.proof.items?.find(i=>i.id===model.itemId||i.itemId===model.itemId);
 if(item?.productId!=='figurine-3d'||item.figurine?.meshHash!==model.meshHash)fail('Mô hình không khớp tượng trong mẫu đã duyệt.');
 if(model.orderId!==order.id||model.ownerId!==order.ownerId)fail('Mô hình không thuộc đơn hoặc khách này.');
 const pay=order.payment,due=pay?.dueNow;
 if(!Number.isSafeInteger(due)||due<=0)fail('Chưa có số tiền cần thanh toán được xác nhận.');
 const paid=pay.status==='paid'&&Number.isSafeInteger(pay.realPaidAmount)&&pay.realPaidAmount>=due;
 const simulated=allowSimulation===true&&order.sample===true&&pay.status==='simulated'&&pay.simulatedAmount>=due;
 if(!paid&&!simulated)fail('Chưa xác nhận đủ tiền thanh toán/đặt cọc.');
 return crypto.createHash('sha256').update(JSON.stringify([order.id,model.itemId,order.proof.hash,model.meshHash])).digest('hex');
}
function createReleaseQueue(db){
 db.exec('CREATE TABLE IF NOT EXISTS figurine_stl_queue (key TEXT PRIMARY KEY, order_id TEXT NOT NULL, item_id TEXT NOT NULL, mesh_hash TEXT NOT NULL, proof_hash TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL)');
 return {enqueue(order,model,options){const key=releaseKey(order,model,options);db.prepare('INSERT OR IGNORE INTO figurine_stl_queue VALUES(?,?,?,?,?,?,?)').run(key,order.id,model.itemId,model.meshHash,order.proof.hash,'queued',new Date().toISOString());return db.prepare('SELECT * FROM figurine_stl_queue WHERE key=?').get(key)}};
}
module.exports={releaseKey,createReleaseQueue};
