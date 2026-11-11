'use strict';
// Concept illustrations only; specifications and production artwork await shop approval.
window.GiftNewProducts=(()=>{
 const products=[
  {id:'engraved-pen',name:'Bút khắc tên',description:'Tên hoặc lời nhắn ngắn dành riêng cho người nhận',category:'daily',tag:'Nét riêng'},
  {id:'figurine-3d',name:'Tượng cá nhân in 3D',description:'Gửi ảnh tham khảo, cùng shop duyệt mẫu tượng riêng',category:'memory',tag:'Dấu ấn cá nhân'},
  {id:'hoodie',name:'Áo hoodie',description:'Gửi gắm hình ảnh và thông điệp trên chiếc áo của bạn',category:'wear',tag:'Ấm áp riêng'},
  {id:'hawaiian-shirt',name:'Áo Hawai',description:'Ý tưởng họa tiết cho chuyến đi và những ngày vui',category:'wear',tag:'Sắc màu kỳ nghỉ'},
  {id:'bandana',name:'Khăn Bandana',description:'Một điểm nhấn nhỏ cho phong cách của bạn',category:'wear',tag:'Biến tấu mỗi ngày'},
  {id:'baseball-cap',name:'Mũ lưỡi chai',description:'Thêm tên, biểu tượng hoặc dấu ấn của nhóm',category:'wear',tag:'Cùng một đội'},
  {id:'lighter-3d',name:'Bật lửa khắc 3D',description:'Gửi ý tưởng và cùng shop duyệt mẫu khắc riêng',category:'daily',tag:'Dấu khắc riêng'},
  {id:'leather-wallet',name:'Ví da',description:'Tên hoặc lời nhắn nhỏ trên món quà mang theo mỗi ngày',category:'daily',tag:'Mang theo dấu ấn'},
  {id:'phone-case',name:'Ốp điện thoại',description:'Thêm ảnh, tên và họa tiết lên mặt ngoài ốp · Dòng máy chờ shop xác nhận',category:'accessories',tag:'Dấu ấn mỗi ngày'}
 ].map(p=>({...p,price:null,position:'0% 0%',concept:true}));
 const categoryMap={'engraved-pen':'engraved','lighter-3d':'engraved','figurine-3d':'keepsake',hoodie:'clothing','hawaiian-shirt':'clothing',bandana:'accessories','baseball-cap':'accessories','leather-wallet':'accessories','phone-case':'accessories'};
 for(const p of products)p.category=categoryMap[p.id];
 for(const p of StockApparel.products){const old=products.find(x=>x.id===p.id);if(old)Object.assign(old,p);else products.push({...p})}
 const samplePrices=Object.fromEntries(products.map(p=>[p.id,350000]));for(const p of products)p.price=samplePrices[p.id];
 const variants=Object.fromEntries(products.map(p=>[p.id,{label:'Quy cách',sizes:['Chờ shop xác nhận']}]));
 Object.assign(variants,StockApparel.variants);
 variants['phone-case']={label:'Dòng máy',sizes:['Chờ shop xác nhận dòng máy',...GiftPhoneModels.models.map(m=>m.brand==='Samsung'?'Samsung '+m.name:m.name)]};
 const shapes={
  'phone-case':{quad:[[.281,.058],[.721,.058],[.721,.936],[.281,.936]],fill:'#fff8ee',printable:(x,y)=>roundedContains(x,y,.281,.058,.440,.878,.080)&&!roundedContains(x,y,.306,.080,.202,.222,.047)},
  'lighter-3d':{path:'M250 130 H470 Q500 130 500 160 V565 Q500 595 470 595 H250 Q220 595 220 565 V160 Q220 130 250 130 Z',detail:'M220 265 H500 M242 158 V565 M478 158 V565',quad:[[.37,.42],[.63,.42],[.63,.77],[.37,.77]],fill:'#d7dbe4'},
  'leather-wallet':{path:'M160 200 H540 Q575 200 575 235 V515 Q575 550 540 550 H160 Q125 550 125 515 V235 Q125 200 160 200 Z',detail:'M158 225 H537 Q550 225 550 240 V510 Q550 525 537 525 H158 Q150 525 150 510 V240 Q150 225 158 225 M575 320 H495 Q470 320 470 345 V405 Q470 430 495 430 H575',quad:[[.25,.35],[.61,.35],[.61,.7],[.25,.7]],fill:'#c9a381'},
  'engraved-pen':{path:'M130 300 L570 300 Q590 300 590 330 L590 365 Q590 390 570 390 L130 390 L65 345 Z',detail:'M130 300 V390 M490 300 V390 M505 285 H585 V345',quad:[[.23,.44],[.67,.44],[.67,.51],[.23,.51]],fill:'#e0c89b'},
  'figurine-3d':{path:'M295 280 C260 290 240 330 235 385 L265 415 L275 510 L445 510 L455 415 L485 385 C480 330 460 290 425 280 Z M270 510 H450 L485 560 H235 Z',detail:'M325 285 L360 320 L395 285 M295 405 V480 M425 405 V480',quad:[[.42,.48],[.58,.48],[.58,.66],[.42,.66]],fill:'#d6c8e5'},
  hoodie:{path:'M275 175 Q265 70 360 70 Q455 70 445 175 L535 220 L635 490 L540 525 L480 385 L480 630 H240 V385 L180 525 L85 490 L185 220 Z',detail:'M275 175 Q360 245 445 175 M330 205 V310 M390 205 V310 M285 495 H435 L450 575 H270 Z M240 605 H480',quad:[[.39,.36],[.61,.36],[.61,.66],[.39,.66]],fill:'#d8ddec'},
  'hawaiian-shirt':{path:'M280 130 L195 180 L80 340 L180 410 L245 325 L235 615 H485 L475 325 L540 410 L640 340 L525 180 L440 130 Z',detail:'M280 130 L360 200 L315 270 L275 205 Z M440 130 L360 200 L405 270 L445 205 Z M360 205 V615',quad:[[.35,.4],[.65,.4],[.65,.79],[.35,.79]],fill:'#cce4df'},
  bandana:{path:'M72 72 H648 V648 H72 Z',detail:'M78 78 H642 V642 H78 Z',quad:[[.1,.1],[.9,.1],[.9,.9],[.1,.9]],fill:'#f7f4ef'},
  'baseball-cap':{path:'M170 395 Q155 170 365 160 Q565 165 570 390 L575 435 Q620 455 660 490 Q450 590 210 450 Z',detail:'M170 395 Q365 450 570 390 M365 160 Q430 265 425 415 M210 450 Q440 525 615 485',quad:[[.31,.34],[.55,.34],[.55,.52],[.31,.52]],fill:'#d0d9eb'}
 };
 function roundedContains(x,y,left,top,width,height,radius){
  if(x<left||x>left+width||y<top||y>top+height)return false;
  const cx=Math.max(left+radius,Math.min(left+width-radius,x)),cy=Math.max(top+radius,Math.min(top+height-radius,y));
  return (x-cx)**2+(y-cy)**2<=radius**2;
 }
 function body(id,back){const s=shapes[id];return `<path d="${s.path}" fill="${s.fill}" stroke="#7d8498" stroke-width="5" stroke-linejoin="round"/>${id==='figurine-3d'?'<circle cx="360" cy="215" r="72" fill="#d6c8e5" stroke="#7d8498" stroke-width="5"/>':''}${!back?`<path d="${s.detail}" fill="none" stroke="#8d94a5" stroke-width="4" stroke-linejoin="round"/>`:''}`}
 const rectangle=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
 for(const id of Object.keys(StockApparel.profiles))if(!shapes[id])shapes[id]={quad:rectangle(.34,.28,.32,.46)};
 // Visual calibration only, not a supplier's print dimensions.
 shapes['hk-oversize'].quad=rectangle(.265,.225,.47,.68);shapes['hk-oversize'].backQuad=rectangle(.235,.17,.535,.755);
 shapes['engraved-pen'].quad=rectangle(.27,.453,.42,.047);
 shapes.hoodie.quad=rectangle(.325,.32,.365,.315);shapes.hoodie.backQuad=rectangle(.34,.34,.32,.42);
 shapes['hawaiian-shirt'].quad=rectangle(.54,.34,.17,.28);shapes['hawaiian-shirt'].backQuad=rectangle(.34,.28,.32,.48);
 shapes['baseball-cap'].quad=rectangle(.32,.32,.36,.22);shapes['baseball-cap'].backQuad=rectangle(.38,.38,.24,.09);
 shapes['lighter-3d'].quad=rectangle(.32,.43,.36,.4);
 shapes['leather-wallet'].quad=rectangle(.26,.37,.48,.29);
 shapes['figurine-3d'].quad=rectangle(.43,.26,.14,.17);
 const mockup=id=>id==='bandana'?'assets/mockups/bandana-square-v2.webp':StockApparel.profiles[id]?.mockup||`assets/mockups/${id}-v1.png`;
 const photos={};
 function photo(id){if(!photos[id]){const im=new Image();photos[id]=im;im.onload=()=>{if(typeof selected!=='undefined'&&selected?.id===id)updatePreview()};im.onerror=()=>{im.failed=true;if(typeof selected!=='undefined'&&selected?.id===id)updatePreview()};im.src=mockup(id)}return photos[id]}
 function svg(id){return `<img class="mockup-pair" src="${mockup(id)}" alt="" loading="lazy">`}
 function ready(id){const im=photo(id);return im.complete&&im.naturalWidth>0}
 const tinted=new Map();
 function draw(ctx,id,back,chosenColor){const im=photo(id);if(!ready(id))return false;const half=im.naturalWidth/2,stock=StockApparel.profiles[id];
  if(!stock){ctx.drawImage(im,id==='phone-case'?half:back?half:0,0,half,im.naturalHeight,0,0,id==='bandana'?ctx.canvas.width:720,id==='bandana'?ctx.canvas.height:720);return true}
  const colorId=chosenColor||document.querySelector('[name=productColor]:checked')?.value||stock.defaultColor;
  const color=StockApparel.colors.find(c=>c.id===colorId),key=id+':'+back+':'+colorId;
  let layer=tinted.get(key);if(!layer){layer=document.createElement('canvas');layer.width=layer.height=720;const lc=layer.getContext('2d',{willReadFrequently:true});lc.drawImage(im,back?half:0,0,half,im.naturalHeight,0,0,720,720);if(color){const pixels=lc.getImageData(0,0,720,720),d=pixels.data,target=[1,3,5].map(n=>parseInt(color.hex.slice(n,n+2),16));for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const shade=(d[i]+d[i+1]+d[i+2])/3/215;for(let k=0;k<3;k++)d[i+k]=Math.min(255,target[k]*shade)}lc.putImageData(pixels,0,0)}tinted.set(key,layer);if(tinted.size>8)tinted.delete(tinted.keys().next().value)}
  ctx.fillStyle='#f4f3fa';ctx.fillRect(0,0,720,720);ctx.drawImage(layer,0,0);return true;
 }
 function failed(id){return !!photos[id]?.failed}
 window.addEventListener('draftopened',()=>{
  let note=document.getElementById('conceptNotice');
  if(!note){note=document.createElement('p');note.id='conceptNotice';document.querySelector('.studio-header').append(note)}
  const product=products.find(p=>p.id===selected.id);note.hidden=!product;
  document.querySelector('.variant-note').textContent=StockApparel.profiles[selected.id]?'Size và màu theo bảng kho. Chưa có số lượng tồn từng biến thể; shop xác nhận khi nhận yêu cầu.':'Size và màu là tùy chọn mẫu. Giá theo size sẽ được cửa hàng xác nhận.';
  note.textContent='';
  note.hidden=true;
 });
 return {products,variants,shapes,svg,draw,ready,failed};
})();

