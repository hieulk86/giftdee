'use strict';
// Transcribed from the five HK stock boards supplied by the shop, 2026-10-11.
// Hex values are display approximations, never measured production colours.
(function(root){
 const colors=[['brown','Nâu','#957044'],['white','Trắng','#f3f2ee'],['burgundy','Đỏ đô','#790d25'],['purple','Tím','#b572da'],['charcoal','Xám đậm','#434e56'],['dark-beige','Be đậm','#ead5a6'],['bottle-green','Ve chai','#064f46'],['sky','Xanh Sky','#94c4df'],['beige','Be','#e8e3cf'],['red','Đỏ','#e62c30'],['pink','Hồng','#f2a3b7'],['royal','Xanh Bích','#0767dc'],['black','Đen','#202022'],['navy','Xanh Than','#0c304c'],['cream','Kem','#eee0bc'],['heather','Xám tiêu','#b6b8bb']].map(([key,name,hex])=>({id:'hk-'+key,name,hex}));
 const fields=[['length','Dài áo (cm)'],['width','Ngang áo (cm)'],['sleeve','Dài tay (cm)']];
 const profiles={
  'hk-oversize':{name:'Áo thun dấu ấn',description:'Form Oversize · 250 GSM · 14 màu theo bảng kho',defaultColor:'white',colors:['brown','white','burgundy','purple','charcoal','dark-beige','bottle-green','sky','beige','red','pink','royal','black','navy'],fields:[...fields,['weight','Cân nặng (kg)'],['height','Chiều cao (cm)']],rows:[['S',66,49,22,'<55','<160'],['M',69,52,23,'60–75','<170'],['L',72,55,24,'70–80','<180'],['XL',75,58,25,'>80','<180'],['2XL',78,61,26,'>90','<180'],['3XL',81,64,29,'>95','<180']],warning:'Size L đã được shop sửa thành <180 cm; ảnh nguồn ghi nhầm >180 cm. Chiều cao/cân nặng chỉ tham khảo, ưu tiên số đo áo.',asset:'hk-oversize'},
  hoodie:{name:'Áo hoodie',description:'Form hoodie theo bảng kho HK · Kem, Đen, Xám tiêu',defaultColor:'cream',colors:['cream','black','heather'],fields,rows:[['M',72,64,58],['L',74,66,59],['XL',76,70,60]],asset:'hk-hoodie'},
  'hk-baby-tee':{name:'Áo Baby Tee',description:'Form Baby Tee · 250 GSM · 4 màu theo bảng kho',defaultColor:'white',colors:['burgundy','cream','black','white'],fields,rows:[['S',58,43,17],['M',60,45,17]],asset:'hk-baby-tee'},
  'hk-long-sleeve':{name:'Áo Long Sleeve',description:'Áo thun dài tay · Đen và Trắng theo bảng kho',defaultColor:'white',colors:['black','white'],fields:[['length','Dài áo (cm)'],['width','Ngang áo (cm)'],['shoulder','Rộng vai (cm)*'],['sleeve','Dài tay (cm)'],['weight','Cân nặng (kg)'],['height','Chiều cao (cm)']],rows:[['M',62,57,17,52,'42–64','150–169'],['L',65,60,18,53,'65–75','170–179'],['XL',68,63,19,54,'75–87','175–185']],warning:'* Bảng nguồn ghi rộng vai 17/18/19 cm. Chưa xác nhận cách đo, không dùng cột này để tự suy ra size. Sai số tham khảo ±1–2 cm theo bảng nguồn.',asset:'hk-long-sleeve'},
  'hk-sweater':{name:'Áo Sweater',description:'Form sweater cổ tròn · 4 màu theo bảng kho',defaultColor:'white',colors:['white','cream','black','heather'],fields:[...fields,['height','Chiều cao (cm)'],['weight','Cân nặng (kg)']],rows:[['S',64,53,50,'<160','<55'],['M',68,56,54,'160–175','56–70'],['L',70,58,56,'175–185','70–80'],['XL',72,60,58,'>180','>80']],asset:'hk-sweater'}
 };
 for(const p of Object.values(profiles)){p.colors=p.colors.map(c=>'hk-'+c);p.defaultColor='hk-'+p.defaultColor;p.sizes=p.rows.map(r=>r[0]);p.source=`assets/stock/${p.asset}-board.jpg`;p.mockup=`assets/mockups/${p.asset}-v1.png`}
 const products=Object.entries(profiles).map(([id,p])=>({id,name:p.name,description:p.description,price:null,category:'clothing',position:'0% 0%',tag:'Bảng kho HK',concept:true,stockProfile:id}));
 const variants=Object.fromEntries(Object.entries(profiles).map(([id,p])=>[id,{label:'Size áo',sizes:p.sizes}]));
 const value={colors,profiles,products,variants,version:1};
 if(typeof module==='object'&&module.exports)module.exports=value;else root.StockApparel=value;
})(typeof window==='undefined'?globalThis:window);

