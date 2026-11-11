'use strict';
const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
// Local pilot only. Provider endpoint/model/size/quality cannot be supplied by clients.
module.exports=({db,folder,body,json,fail,image,providerFetch=fetch,env=process.env})=>{
 const model='gpt-image-2.5-sunburst',budget=50000,reserve=5000,customerLimit=3;
 const keyFile=path.join(folder,'openai-api-key.txt');
 const key=()=>env.OPENAI_API_KEY|| (fs.existsSync(keyFile)?fs.readFileSync(keyFile,'utf8').trim():'');
 const pilotFile=path.join(folder,'ai-pilot.json');
 const paused=()=>fs.existsSync(path.join(folder,'ai-paused'));
 const optedIn=()=>{if(paused())return false;if(env.GIFTDEE_AI_ENABLED==='1')return true;try{const c=JSON.parse(fs.readFileSync(pilotFile,'utf8'));return c.enabled===true&&c.dailyBudgetVnd===budget&&c.customerLimit===customerLimit&&Date.now()<Date.parse(c.until)}catch{return false}};
 const enabled=()=>optedIn()&&!!key();
 const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 db.exec(`CREATE TABLE IF NOT EXISTS ai_jobs(id TEXT PRIMARY KEY,owner TEXT NOT NULL,idem TEXT NOT NULL,fingerprint TEXT NOT NULL,day TEXT NOT NULL,state TEXT NOT NULL,error TEXT,usage TEXT,bytes BLOB,UNIQUE(owner,idem));`);
 // Never repeat a potentially billed request after process interruption.
 db.prepare("UPDATE ai_jobs SET state='unknown',error=? WHERE state='running'").run('Máy chủ bị gián đoạn. Không tự gửi lại để tránh tính phí trùng.');
 const count=(owner)=>Number(db.prepare('SELECT COUNT(*) AS n FROM ai_jobs WHERE day=?'+(owner?' AND owner=?':'')).get(...(owner?[day(),owner]:[day()])).n);
 const publicJob=r=>{const usage=JSON.parse(r.usage||'null');return {id:r.id,state:r.state,error:r.error||null,providerError:usage?.providerError||null,imageUrl:r.state==='succeeded'?'/api/ai/images/'+r.id:null}};
 const owned=(id,s)=>{const r=db.prepare('SELECT * FROM ai_jobs WHERE id=? AND owner=?').get(id,s.user_id);if(!r)fail('Không tìm thấy hình được phép xem.',404);return r};
 let busy=false;
 async function generate(id,b){
  try{
   const prompt=`Create standalone printable artwork, not a product mockup. No lettering. Style: ${b.style}. Palette: ${b.palette}. Customer idea: ${b.prompt}`;
   const response=await providerFetch('https://api.openai.com/v1/images/generations',{method:'POST',headers:{Authorization:'Bearer '+key(),'Content-Type':'application/json'},body:JSON.stringify({model,prompt,n:1,size:'1024x1024',quality:'low',background:b.background,output_format:'png',moderation:'auto'}),signal:AbortSignal.timeout(180000)});
   if(!response.ok){
    const detail=await response.json().catch(()=>null);
    // Keep only known diagnostic codes. Never persist provider messages, prompts or headers.
    const known=['credit_balance_exhausted','insufficient_quota','organization_spend_limit_exceeded','project_spend_limit_exceeded','organization_usage_limit_exceeded','rate_limit_exceeded','slow_down','invalid_api_key','model_not_found'];
    const code=known.includes(detail?.error?.code)?detail.error.code:null;
    const type=['insufficient_quota','rate_limit_error','invalid_request_error','authentication_error'].includes(detail?.error?.type)?detail.error.type:null;
    const providerError={httpStatus:response.status,code,type};
    const messages={credit_balance_exhausted:'Tài khoản OpenAI đã hết số dư API. Shop cần kiểm tra Billing.',insufficient_quota:'Tài khoản OpenAI không đủ quota API. Shop cần kiểm tra số dư hoặc hạn mức Billing.',organization_spend_limit_exceeded:'Tài khoản OpenAI đã chạm giới hạn chi tiêu của tổ chức.',project_spend_limit_exceeded:'Project OpenAI đã chạm giới hạn chi tiêu.',organization_usage_limit_exceeded:'Tài khoản OpenAI đã chạm hạn mức sử dụng.',rate_limit_exceeded:'OpenAI đang giới hạn tốc độ gọi. Vui lòng chờ.',slow_down:'OpenAI yêu cầu giảm tốc độ gọi. Vui lòng chờ.'};
    const message=(messages[code]||(type==='insufficient_quota'?messages.insufficient_quota:response.status===429?'Dịch vụ AI hết hạn mức hoặc đang giới hạn tốc độ gọi.':response.status===401||response.status===403?'Shop cần kiểm tra khóa và quyền truy cập OpenAI.':'Không tạo được ảnh. Hãy sửa mô tả hoặc liên hệ shop.'))+' Hình trước đó được giữ nguyên.';
    db.prepare('UPDATE ai_jobs SET state=?,error=?,usage=? WHERE id=?').run('failed',message,JSON.stringify({providerError}),id);return;
   }
   const result=await response.json(),encoded=result.data?.[0]?.b64_json;
   const validated=await image('data:image/png;base64,'+encoded,10*1024*1024);
   db.prepare('UPDATE ai_jobs SET state=?,usage=?,bytes=? WHERE id=?').run('succeeded',JSON.stringify(result.usage||null),validated.bytes,id);
  }catch{
   db.prepare('UPDATE ai_jobs SET state=?,error=? WHERE id=?').run('unknown','Chưa xác định kết quả từ AI. Không tự gọi lại để tránh tính phí trùng; hình trước đó vẫn được giữ.',id);
  }finally{busy=false}
 }
 return async(req,res,url,s)=>{
  if(!url.pathname.startsWith('/api/ai/'))return false;
  if(url.pathname==='/api/ai/config'&&req.method==='GET'){
   json(res,{enabled:enabled(),reason:paused()?'Tạo ảnh AI đã tạm đóng theo yêu cầu chủ shop.':!key()?'Chưa cấu hình khóa OpenAI trên máy chủ.':!optedIn()?'Tạo ảnh AI đang tắt hoặc đợt thử đã kết thúc.':'Đã kết nối bộ gọi OpenAI; quyền model sẽ được kiểm tra khi tạo ảnh.',customerLimit,remaining:Math.max(0,customerLimit-count(s.user_id)),dailyBudgetVnd:budget,globalRemaining:Math.max(0,Math.floor(budget/reserve)-count()),reservationPerCallVnd:reserve,budgetNotice:'Dành trước 5.000đ/lượt để giới hạn thử nghiệm tối đa 10 lượt/ngày toàn shop. Đây là mức dự phòng, không phải giá OpenAI hoặc hóa đơn thực tế. Hạn mức khách theo phiên trình duyệt trên thiết bị này.'});return true;
  }
  if(url.pathname==='/api/ai/usage'&&req.method==='GET'){if(s.role!=='admin')fail('Chỉ chủ shop được xem sử dụng AI.',403);json(res,{day:day(),calls:count(),reservedVnd:count()*reserve,dailyBudgetVnd:budget,jobs:db.prepare('SELECT id,state,usage FROM ai_jobs WHERE day=?').all(day()).map(r=>({...r,usage:JSON.parse(r.usage||'null')}))});return true}
  if(url.pathname==='/api/ai/jobs'&&req.method==='POST'){
   const b=await body(req,8192);
   if(!b||Object.keys(b).some(k=>!['idempotencyKey','prompt','style','palette','background'].includes(k))||typeof b.idempotencyKey!=='string'||! /^[a-f0-9-]{36}$/.test(b.idempotencyKey))fail('Yêu cầu tạo ảnh không hợp lệ.');
   if(typeof b.prompt!=='string'||!b.prompt.trim()||b.prompt.length>1200||!['Minh họa dễ thương','Màu nước','Nét vẽ tối giản','Retro'].includes(b.style)||!['Xanh và kem','Hồng pastel','Đen trắng','Rực rỡ'].includes(b.palette)||!['transparent','opaque'].includes(b.background))fail('Kiểm tra ý tưởng, phong cách, màu và nền hình.');
   const fingerprint=crypto.createHash('sha256').update(JSON.stringify([b.prompt,b.style,b.palette,b.background])).digest('hex');
   const old=db.prepare('SELECT * FROM ai_jobs WHERE owner=? AND idem=?').get(s.user_id,b.idempotencyKey);
   if(old){if(old.fingerprint!==fingerprint)fail('Yêu cầu đã dùng cho ý tưởng khác.',409);json(res,publicJob(old));return true}
   if(!enabled())fail('Chưa bật AI: cần khóa OpenAI trên máy chủ và cấu hình kích hoạt.',503);
   if(count(s.user_id)>=customerLimit)fail('Bạn đã dùng 3 lượt tạo ảnh hôm nay. Có thể dùng lại hình trên nhiều sản phẩm.',429);
   if(count()*reserve>=budget)fail('Shop đã dùng hết hạn mức tạo ảnh hôm nay.',429);
   if(busy)fail('AI đang xử lý một hình. Vui lòng chờ rồi thử lại.',429);
   const id=crypto.randomUUID();db.prepare('INSERT INTO ai_jobs(id,owner,idem,fingerprint,day,state) VALUES(?,?,?,?,?,?)').run(id,s.user_id,b.idempotencyKey,fingerprint,day(),'running');busy=true;
   // Count/reserve before outbound request, including failures and ambiguous outcomes.
   void generate(id,b);json(res,{id,state:'running',imageUrl:null,error:null},202);return true;
  }
  const job=/^\/api\/ai\/jobs\/([a-f0-9-]{36})$/.exec(url.pathname);
  if(job&&req.method==='GET'){json(res,publicJob(owned(job[1],s)));return true}
  const file=/^\/api\/ai\/images\/([a-f0-9-]{36})$/.exec(url.pathname);
  if(file&&req.method==='GET'){const r=owned(file[1],s);if(r.state!=='succeeded'||!r.bytes)fail('Ảnh chưa sẵn sàng.',409);res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});res.end(r.bytes);return true}
  fail('Không có thao tác AI.',404);
 };
};
