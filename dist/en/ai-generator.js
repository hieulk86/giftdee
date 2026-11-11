'use strict';
(()=>{
 const $=id=>document.getElementById(id),button=$('generateAi'),status=$('generationStatus');
 let csrf='',active=false,available=false,pending=null,sampleProvider=false;
 const request=async(url,options={})=>{const r=await fetch(url,{credentials:'same-origin',...options});let b;try{b=await r.json()}catch{throw Error('Không đọc được phản hồi máy chủ.')}if(!r.ok)throw Object.assign(Error(b.error||'Không kết nối được AI.'),{status:r.status});return b};
 async function config(){try{const c=await request('/api/ai/config');available=c.enabled;sampleProvider=c.sampleProvider===true;$('aiConnectionTitle').textContent=sampleProvider?'KIỂM THỬ API GIẢ · Không phải ảnh AI':c.enabled?'Tạo ảnh OpenAI · Bản thử có giới hạn':'Tạo ảnh OpenAI · Chưa kích hoạt';$('aiConnectionDetail').textContent=c.reason+' '+(c.budgetNotice||'');$('aiAllowance').textContent='3 lượt/khách/ngày · '+c.remaining+' lượt còn lại · Ngân sách dự phòng $1.92/ngày toàn shop.';button.disabled=active||!available;button.textContent=pending?'Kiểm tra yêu cầu trước':'✦ Tạo ảnh với AI';}catch{available=false;button.disabled=true;$('aiConnectionTitle').textContent='Tạo ảnh OpenAI · Chưa kết nối máy chủ';$('aiConnectionDetail').textContent='Bạn vẫn có thể dùng ảnh from mình. Hình đang có được giữ nguyên.'}}
 async function savePending(v){await DeviceStore.put('studio','ai-pending',v);pending=v}
 async function follow(job,version){
  while(job.state==='running'){
   status.textContent='AI đang tạo hình. Bạn có thể chờ ở đây or quay lại trang để kiểm tra kết quả.';
   await new Promise(resolve=>setTimeout(resolve,1500));job=await request('/api/ai/jobs/'+job.id);
  }
  if(job.state!=='succeeded'){
   if(job.state==='failed')await savePending(null);
   throw Error(job.error||'Chưa xác định kết quả. Không tự gọi AI lại.');
  }
  const response=await fetch(job.imageUrl,{credentials:'same-origin'});if(!response.ok)throw Error('Image đã tạo nhưng chưa tải được. Bấm kiểm tra yêu cầu để lấy lại, không tạo lượt mới.');
  const blob=await response.blob();if(blob.type!=='image/png')throw Error('Định dạng ảnh không hợp lệ. Hình trước đó được giữ.');
  const applied=await GiftdeeAiStudio.apply(blob,version,sampleProvider?'Image kiểm thử API giả · Không phải kết quả AI':'Image tạo bằng OpenAI');await savePending(null);
  status.textContent=applied?'Đã tạo and lưu hình trên thiết bị. Dùng cùng hình trên nhiều mockup không tốn thêm lượt.':'Image đã tạo nhưng chưa thay vào bản nháp. Hình bạn chọn sau đó được giữ nguyên.';
 }
 button.onclick=async()=>{
  if(active||!available)return;
  const v=GiftdeeAiStudio.values();if(!pending&&(!v.prompt.trim()||!v.products.length)){$('aiError').textContent='Điền ý tưởng and chọn ít nhất một items.';return}
  active=true;button.disabled=true;$('aiError').textContent='';status.textContent='Đang kết nối AI…';
  const version=GiftdeeAiStudio.begin();
  try{
   if(!csrf)csrf=(await request('/api/session')).csrf;
   if(!pending)await savePending({body:{idempotencyKey:crypto.randomUUID(),prompt:v.prompt,style:v.style,palette:v.palette,background:v.background},id:null});
   let job=pending.id?await request('/api/ai/jobs/'+pending.id):await request('/api/ai/jobs',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(pending.body),signal:AbortSignal.timeout(15000)});
   await savePending({...pending,id:job.id});await follow(job,version);
  }catch(e){if(e.status&&!pending?.id)await savePending(null);$('aiError').textContent=e.name==='TimeoutError'?'Kết nối gián đoạn. Bấm kiểm tra yêu cầu trước; hệ thống dùng lại mã yêu cầu để tránh tính phí trùng.':e.message||'Không tạo được ảnh. Hình trước đó được giữ nguyên.';status.textContent='Chưa thay đổi hình thiết kế đang có.';}
  finally{active=false;await config()}
 };
 // Reload never sends a paid POST; explicit customer action checks the stored request.
 DeviceStore.get('studio','ai-pending').then(v=>{pending=v;if(v)status.textContent='Có yêu cầu tạo ảnh trước đó. Bấm kiểm tra để tiếp tục, không tự tạo lượt mới.';return config()}).catch(()=>{button.disabled=true;status.textContent='Không đọc được bộ nhớ thiết bị. Chưa gọi AI.'});
})();
