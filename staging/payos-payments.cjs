'use strict';
const crypto=require('node:crypto');
module.exports=({db,body,json,fail,getOrder,save,env=process.env,clientFactory})=>{
 db.exec(`CREATE TABLE IF NOT EXISTS payment_requests(order_code INTEGER PRIMARY KEY,order_id TEXT NOT NULL REFERENCES orders(id),amount INTEGER NOT NULL,total INTEGER NOT NULL,financial_hash TEXT NOT NULL,status TEXT NOT NULL,payload TEXT NOT NULL,checkout_url TEXT,link_id TEXT,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL);
 CREATE UNIQUE INDEX IF NOT EXISTS one_active_payment ON payment_requests(order_id) WHERE status IN ('creating','pending','review');
 CREATE INDEX IF NOT EXISTS payment_request_order ON payment_requests(order_id);
 CREATE TABLE IF NOT EXISTS payment_receipts(provider TEXT NOT NULL,reference TEXT NOT NULL,order_id TEXT NOT NULL REFERENCES orders(id),order_code INTEGER,amount INTEGER NOT NULL,status TEXT NOT NULL,created_at INTEGER NOT NULL,PRIMARY KEY(provider,reference));`);
 const configured=()=>['PAYOS_CLIENT_ID','PAYOS_API_KEY','PAYOS_CHECKSUM_KEY'].every(k=>typeof env[k]==='string'&&env[k].trim().length>0);
 const origin=()=>{try{const u=new URL(env.PAYOS_PUBLIC_ORIGIN||'https://giftdee.vn');return u.protocol==='https:'&&!u.username&&!u.password&&u.pathname==='/'&&!u.search&&!u.hash?u.origin:null}catch{return null}};
 let client;
 const sdk=()=>{if(!configured())fail('Chưa cấu hình kênh thanh toán payOS.',503);if(!client){const opts={clientId:env.PAYOS_CLIENT_ID,apiKey:env.PAYOS_API_KEY,checksumKey:env.PAYOS_CHECKSUM_KEY,baseURL:'https://api-merchant.payos.vn',timeout:12000,maxRetries:1,logLevel:'off'};client=clientFactory?clientFactory(opts):new (require('./payos-runtime/node_modules/@payos/node').PayOS)(opts)}return client};
 const enabled=()=>env.PAYOS_LIVE_ENABLED==='1'&&env.GIFTDEE_COMMERCE_READY==='1'&&configured()&&!!origin();
 const quote=o=>o.proof?.quote||o.estimate;
 const hashQuote=q=>crypto.createHash('sha256').update(JSON.stringify({total:q?.total,grossTotal:q?.grossTotal??q?.total,credit:q?.credit?.amount||0,shipping:q?.shipping,lines:q?.lines?.map(l=>({productId:l.productId,quantity:l.quantity,base:l.base,custom:l.custom,twoSides:l.twoSides}))})).digest('hex');
 const paid=id=>db.prepare("SELECT COALESCE(SUM(amount),0) AS n FROM payment_receipts WHERE order_id=? AND status='matched'").get(id).n;
 const reviewed=id=>db.prepare("SELECT COALESCE(SUM(amount),0) AS n FROM payment_receipts WHERE order_id=? AND status='review'").get(id).n;
 const request=id=>db.prepare('SELECT * FROM payment_requests WHERE order_id=? ORDER BY created_at DESC,order_code DESC LIMIT 1').get(id);
 const active=id=>db.prepare("SELECT * FROM payment_requests WHERE order_id=? AND status IN ('creating','pending','review')").get(id);
 const transaction=fn=>{db.exec('BEGIN IMMEDIATE');try{const value=fn();db.exec('COMMIT');return value}catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e}};
 const initial=o=>{const q=quote(o);return (q.grossTotal??q.total)>=1000000?Math.ceil(q.total/2):q.total};
 const payment=o=>{const total=quote(o)?.total;if(!Number.isSafeInteger(total)||total<0)return {...o.payment,status:'unavailable'};const actual=paid(o.id),review=reviewed(o.id),deposit=(quote(o).grossTotal??total)>=1000000,due=initial(o);return {...o.payment,provider:'payos',total,percent:deposit?50:100,dueNow:Math.max(0,due-actual),remaining:Math.max(0,total-actual),realPaidAmount:actual,codDue:deposit?Math.max(0,total-actual-Math.max(0,due-actual)):0,reviewAmount:review,status:review?'review':actual>=total?'paid':actual>=due?'deposit':'pending',realPaymentEnabled:enabled(),sample:false,remainingMethod:deposit?'cod':null}};
 const summary=o=>{const r=request(o.id),eligible=o.sample===false&&o.payment?.gatewayEligible===true;return {provider:'payos',configured:configured(),enabled:enabled(),eligible,remainingMethod:'cod',payment:eligible?payment(o):o.payment,request:r?{orderCode:r.order_code,amount:r.amount,status:r.status,checkoutUrl:r.checkout_url}:null}};
 const guardSave=o=>{if(o.sample!==false||!o.payment?.gatewayEligible)return;const r=request(o.id),stored=db.prepare('SELECT data FROM orders WHERE id=?').get(o.id);if(r&&r.financial_hash!==hashQuote(quote(o))&&(!stored||hashQuote(quote(JSON.parse(stored.data)))!==hashQuote(quote(o))))fail('Đơn đã có yêu cầu thanh toán. Không đổi giá hoặc ưu đãi; cần đối soát trước.',409);const previous=db.prepare('SELECT data FROM orders WHERE id=?').get(o.id);if(o.state==='cancelled'&&previous&&JSON.parse(previous.data).state!=='cancelled'&&(active(o.id)||paid(o.id)>0||reviewed(o.id)>0))fail('Đơn có thanh toán cần xử lý. Hủy link hoặc đối soát tiền trước khi hủy đơn.',409);o.payment={...payment(o),gatewayEligible:true};if(o.state==='production'&&(!previous||JSON.parse(previous.data).state!=='production')&&(o.payment.dueNow>0||o.payment.reviewAmount>0))fail('Chưa thu đủ khoản thanh toán ban đầu; chưa thể sản xuất.',409)};
 const updateRequest=(code,patch)=>{const r=db.prepare('SELECT * FROM payment_requests WHERE order_code=?').get(code);if(!r)return;db.prepare('UPDATE payment_requests SET status=?,checkout_url=?,link_id=?,updated_at=? WHERE order_code=?').run(patch.status||r.status,patch.url??r.checkout_url,patch.linkId??r.link_id,Date.now(),code)};
 const receive=(data,provider='payos')=>transaction(()=>{
  const r=db.prepare('SELECT * FROM payment_requests WHERE order_code=?').get(data.orderCode);if(!r)return {ignored:true};
  if(typeof data.reference!=='string'||!data.reference||data.reference.length>150||!Number.isSafeInteger(data.amount)||data.amount<=0||data.currency!=='VND')fail('Dữ liệu giao dịch không hợp lệ.',400);
  const prior=db.prepare('SELECT * FROM payment_receipts WHERE provider=? AND reference=?').get(provider,data.reference);
  if(prior){if(prior.order_id!==r.order_id||prior.amount!==data.amount)fail('Mã giao dịch bị trùng nội dung khác.',409);return {duplicate:true}}
  const row=db.prepare('SELECT data FROM orders WHERE id=?').get(r.order_id),o=JSON.parse(row.data);
  const valid=o.sample===false&&o.payment?.gatewayEligible===true&&!['cancelled','error'].includes(o.state)&&!['paid','cancelled','expired'].includes(r.status)&&data.amount===r.amount&&typeof data.paymentLinkId==='string'&&data.paymentLinkId.length>0&&(!r.link_id||r.link_id===data.paymentLinkId)&&r.financial_hash===hashQuote(quote(o))&&paid(o.id)+data.amount<=quote(o).total;
  db.prepare('INSERT INTO payment_receipts VALUES(?,?,?,?,?,?,?)').run(provider,data.reference,o.id,r.order_code,data.amount,valid?'matched':'review',Date.now());
  const currentActive=active(o.id),receiptStatus=valid?'paid':currentActive&&currentActive.order_code!==r.order_code?r.status:'review';
  updateRequest(r.order_code,{status:receiptStatus,linkId:valid?data.paymentLinkId:r.link_id});o.events.push({state:o.state,action:valid?'payment_received':'payment_review',at:new Date().toISOString(),provider,reference:data.reference,amount:data.amount});save(o);return {matched:valid,review:!valid};
 });
 async function refresh(r){let info;try{info=await sdk().paymentRequests.get(r.order_code)}catch{fail('Chưa xác minh được trạng thái từ payOS. Số tiền đã ghi nhận vẫn được giữ.',503)}
  if(info.orderCode!==r.order_code||info.amount!==r.amount||!info.id||(r.link_id&&info.id!==r.link_id))fail('Thông tin từ payOS không khớp yêu cầu.',409);
  // The SDK validates the signed API response. Only actual transactions are credited.
  if(['creating','pending'].includes(r.status)){let status=r.status==='creating'?'pending':r.status;if(['CANCELLED','EXPIRED'].includes(info.status)&&!(info.amountPaid>0))status=info.status.toLowerCase();updateRequest(r.order_code,{status,linkId:info.id})}
  for(const t of info.transactions||[]){if(t.amount>0&&t.reference)receive({orderCode:r.order_code,paymentLinkId:info.id,reference:t.reference,amount:t.amount,currency:'VND'})}
  return info;
 }
 async function handle(req,res,url,s){
  if(url.pathname==='/api/payments/payos/webhook'){
   if(req.method!=='POST')fail('Cần POST.',405);if(!/^application\/json/.test(req.headers['content-type']||''))fail('Cần JSON.',415);
   const b=await body(req,24000);let data;try{data=await sdk().webhooks.verify(b)}catch{fail('Chữ ký webhook không hợp lệ hoặc chưa cấu hình.',401)}
   if(data.code!=='00')return json(res,{ok:true,ignored:true}),true;
   return json(res,{ok:true,...receive(data)}),true;
  }
  if(url.pathname==='/api/admin/payments/payos'&&req.method==='GET'){if(s.role!=='admin')fail('Chỉ quản trị được xem cấu hình thanh toán.',403);return json(res,{provider:'payos',configured:configured(),enabled:enabled(),commerceReady:env.GIFTDEE_COMMERCE_READY==='1',origin:origin(),webhook:(origin()||'https://giftdee.vn')+'/api/payments/payos/webhook',remainingMethod:'cod',message:'Khóa lưu trong môi trường máy chủ; không trả về trình duyệt. payOS không có sandbox riêng.'}),true}
  const m=/^\/api\/orders\/([a-f0-9-]{36})\/payment\/(gateway(?:\/(?:create|refresh|cancel))?|cod)$/.exec(url.pathname);if(!m)return false;
  let o=getOrder(m[1],s).order;
  if(m[2]==='cod'&&req.method==='POST'){
   if(s.role!=='admin')fail('Chỉ quản trị được ghi nhận COD đã đối soát.',403);const b=await body(req,2000);
   if(b.confirmed!==true||typeof b.reference!=='string'||!b.reference.trim()||b.reference.length>150||typeof b.carrier!=='string'||!b.carrier.trim()||b.carrier.length>100)fail('Cần đơn vị vận chuyển, mã đối soát và xác nhận shop đã nhận tiền.');
   transaction(()=>{o=getOrder(m[1],s).order;if(o.sample!==false||!o.payment?.gatewayEligible||!['shipped','completed'].includes(o.state)||initial(o)>=quote(o).total)fail('Đơn chưa đủ điều kiện đối soát COD.',409);const amount=quote(o).total-paid(o.id);if(amount<=0||paid(o.id)<initial(o)||reviewed(o.id))fail('Khoản COD đã xử lý hoặc đơn cần đối soát thêm.',409);const reference=b.carrier.trim()+':'+b.reference.trim();if(db.prepare("SELECT reference FROM payment_receipts WHERE provider='cod' AND reference=?").get(reference))fail('Mã đối soát COD đã được dùng.',409);db.prepare("INSERT INTO payment_receipts VALUES('cod',?,?,NULL,?,'matched',?)").run(reference,o.id,amount,Date.now());o.events.push({state:o.state,action:'cod_settled',at:new Date().toISOString(),actor:{id:s.user_id,role:'admin'},reference,amount});save(o)});return json(res,{ok:true,...summary(getOrder(m[1],s).order)}),true;
  }
  if(m[2]==='gateway'&&req.method==='GET')return json(res,summary(o)),true;
  if(req.method!=='POST')fail('Phương thức không hỗ trợ.',405);await body(req,1000);
  if(o.sample!==false||!o.payment?.gatewayEligible)fail('Đơn thử không được thu tiền thật. Giữ nguyên dữ liệu kiểm thử.',409);
  if(!configured())fail('Chưa cấu hình kênh thanh toán payOS.',503);
  if(m[2]==='gateway/refresh'){const r=request(o.id);if(r)await refresh(r);return json(res,summary(getOrder(o.id,s).order)),true}
  if(m[2]==='gateway/cancel'){const r=active(o.id);if(!r)return json(res,summary(o)),true;let info;try{info=await sdk().paymentRequests.cancel(r.order_code,'Khach/shop huy link')}catch{fail('Chưa hủy được link. Hãy kiểm tra lại trên payOS.',503)}if(info.orderCode!==r.order_code||info.amount!==r.amount||!info.id||(r.link_id&&info.id!==r.link_id)||info.status!=='CANCELLED'||info.amountPaid>0)fail('Link có tiền hoặc chưa được xác nhận hủy; cần đối soát.',409);updateRequest(r.order_code,{status:'cancelled',linkId:info.id});return json(res,summary(getOrder(o.id,s).order)),true}
  if(m[2]!=='gateway/create')fail('Không có thao tác thanh toán.',404);
  if(s.role!=='customer')fail('Chỉ khách sở hữu đơn được mở yêu cầu thanh toán.',403);if(!enabled())fail('Chưa bật thu tiền thật.',503);
  let r=active(o.id);if(r&&r.status!=='creating')return json(res,summary(o)),true;
  if(!r){r=transaction(()=>{o=getOrder(o.id,s).order;const existing=active(o.id);if(existing)return existing;if(['cancelled','error','completed'].includes(o.state)||reviewed(o.id))fail('Đơn đang cần shop kiểm tra.',409);const amount=initial(o)-paid(o.id);if(!Number.isSafeInteger(amount)||amount<=0)fail('Đã đủ khoản thanh toán ban đầu. Phần còn lại thu COD khi nhận hàng.',409);const code=crypto.randomInt(1000000000000,9000000000000),link=origin()+'/payment?id='+o.id,payload={orderCode:code,amount,description:'GD'+String(code).slice(-7),returnUrl:link,cancelUrl:link,expiredAt:Math.floor(Date.now()/1000)+1800};db.prepare("INSERT INTO payment_requests VALUES(?,?,?,?,?,'creating',?,NULL,NULL,?,?)").run(code,o.id,amount,quote(o).total,hashQuote(quote(o)),JSON.stringify(payload),Date.now(),Date.now());return active(o.id)})}
  let created;try{created=await sdk().paymentRequests.create(JSON.parse(r.payload))}catch{try{const found=await refresh(r);if(found.status==='PENDING')return json(res,{...summary(getOrder(o.id,s).order),notice:'Yêu cầu đã tồn tại trên payOS. Tải lại hoặc mở link đã lưu.'}),true;return json(res,summary(getOrder(o.id,s).order)),true}catch{return json(res,{...summary(getOrder(o.id,s).order),notice:'Đang xác minh kết quả tạo link. Bấm cập nhật hoặc thử lại; không tạo mã đơn thanh toán khác.'},202),true}}
  const checkout=(()=>{try{return new URL(created.checkoutUrl)}catch{return null}})();if(created.orderCode!==r.order_code||created.amount!==r.amount||!created.paymentLinkId||!checkout||checkout.protocol!=='https:'||checkout.hostname!=='pay.payos.vn')fail('Thông tin link payOS không khớp. Chưa xác nhận thanh toán.',409);
  // Do not overwrite a payment webhook which arrived while create() was in flight.
  const current=db.prepare('SELECT * FROM payment_requests WHERE order_code=?').get(r.order_code);updateRequest(r.order_code,{status:current.status==='creating'?'pending':current.status,url:checkout.href,linkId:created.paymentLinkId});
  return json(res,summary(getOrder(o.id,s).order)),true;
 }
 return {handle,enabled,summary,guardSave,hashQuote,payment,receive};
};
