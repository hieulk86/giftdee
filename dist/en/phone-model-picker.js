'use strict';
(()=>{
 const size=document.getElementById('customSize'),label=size.closest('label');
 const controls=document.createElement('div');controls.id='phoneModelControls';controls.hidden=true;controls.style.gridColumn='1 / -1';
 controls.innerHTML='<div class="phone-model-filters"><label>Hãng điện thoại<select id="phoneBrand"><option value="all">All hãng</option><option value="Apple">Apple · iPhone</option><option value="Samsung">Samsung</option></select></label><label>Tìm dòng máy<input id="phoneModelSearch" type="search" placeholder="Ví dụ: 15 Pro Max, S24 Ultra, A55" autocomplete="off"></label></div><p id="phoneModelHint" role="status"></p><small>Kiểm tra tên máy trong Cài đặt → Giới thiệu điện thoại. 4G/5G, Plus, Ultra, FE and đời SE có thể dùng phôi khác nhau. Mockup là hình minh họa chung; shop xác nhận phôi and vùng in theo dòng máy đã chọn.</small>';
 label.before(controls);
 const brand=document.getElementById('phoneBrand'),search=document.getElementById('phoneModelSearch'),hint=document.getElementById('phoneModelHint');
 const value=m=>m.brand==='Samsung'?'Samsung '+m.name:m.name;
 const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase().replace(/[^a-z0-9]/g,'');
 function render(){if(selected?.id!=='phone-case')return;const picked=size.value||'Phone model requires shop confirmation',q=fold(search.value);
  const matches=GiftPhoneModels.models.filter(m=>(brand.value==='all'||m.brand===brand.value)&&fold(value(m)).includes(q));
  size.replaceChildren(new Option('Chọn dòng máy · Awaiting shop confirmation','Phone model requires shop confirmation'));
  const current=GiftPhoneModels.models.find(m=>value(m)===picked);
  if(current&&!matches.includes(current)){const group=document.createElement('optgroup');group.label='Phone model đang chọn';group.append(new Option(picked,picked));size.append(group)}
  const groups=new Map();for(const m of matches){const key=m.brand==='Apple'?'Apple · iPhone':'Samsung · '+(m.family==='Other'?'Dòng khác':'Galaxy '+m.family);if(!groups.has(key)){const g=document.createElement('optgroup');g.label=key;groups.set(key,g);size.append(g)}groups.get(key).append(new Option(value(m),value(m)))}
  size.value=picked;hint.textContent=matches.length?`${matches.length} dòng máy phù hợp · Danh mục tham khảo, chưa xác nhận có phôi.`:'Không tìm thấy. Remove từ khóa or chọn “Awaiting shop confirmation” để shop kiểm tra dòng máy.';
 }
 brand.addEventListener('change',render);search.addEventListener('input',render);
 window.addEventListener('draftopened',()=>{controls.hidden=selected?.id!=='phone-case';if(!controls.hidden){brand.value='all';search.value='';render()}});
})();
