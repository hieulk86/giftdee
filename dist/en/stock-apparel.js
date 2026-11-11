'use strict';
// Transcribed from the five HK stock boards supplied by the shop, 2026-10-11.
// Hex values are display approximations, never measured production colours.
(function(root){
 const colors=[['brown','Brown','#957044'],['white','White','#f3f2ee'],['burgundy','Burgundy','#790d25'],['purple','Purple','#b572da'],['charcoal','Charcoal','#434e56'],['dark-beige','Dark beige','#ead5a6'],['bottle-green','Ve chai','#064f46'],['sky','Xanh Sky','#94c4df'],['beige','Be','#e8e3cf'],['red','Red','#e62c30'],['pink','Pink','#f2a3b7'],['royal','Xanh Bích','#0767dc'],['black','Black','#202022'],['navy','Xanh Than','#0c304c'],['cream','Kem','#eee0bc'],['heather','Heather grey','#b6b8bb']].map(([key,name,hex])=>({id:'hk-'+key,name,hex}));
 const fields=[['length','Dài áo (cm)'],['width','Ngang áo (cm)'],['sleeve','Dài tay (cm)']];
 const profiles={
  'hk-oversize':{name:'Personalised T-shirt',description:'Oversize cut · 250 GSM · 14 stock-chart colours',defaultColor:'white',colors:['brown','white','burgundy','purple','charcoal','dark-beige','bottle-green','sky','beige','red','pink','royal','black','navy'],fields:[...fields,['weight','Weight (kg)'],['height','Height (cm)']],rows:[['S',66,49,22,'<55','<160'],['M',69,52,23,'60–75','<170'],['L',72,55,24,'70–80','<180'],['XL',75,58,25,'>80','<180'],['2XL',78,61,26,'>90','<180'],['3XL',81,64,29,'>95','<180']],warning:'The shop corrected size L to <180 cm; the source image incorrectly showed >180 cm. Height and weight are references; prioritise garment measurements.',asset:'hk-oversize'},
  hoodie:{name:'Personalised hoodie',description:'HK hoodie style · Cream, Black, Heather grey',defaultColor:'cream',colors:['cream','black','heather'],fields,rows:[['M',72,64,58],['L',74,66,59],['XL',76,70,60]],asset:'hk-hoodie'},
  'hk-baby-tee':{name:'Baby Tee',description:'Baby Tee cut · 250 GSM · 4 stock-chart colours',defaultColor:'white',colors:['burgundy','cream','black','white'],fields,rows:[['S',58,43,17],['M',60,45,17]],asset:'hk-baby-tee'},
  'hk-long-sleeve':{name:'Long-sleeve T-shirt',description:'Long-sleeve T-shirt · Black and White on the stock chart',defaultColor:'white',colors:['black','white'],fields:[['length','Dài áo (cm)'],['width','Ngang áo (cm)'],['shoulder','Shoulder width (cm)*'],['sleeve','Dài tay (cm)'],['weight','Weight (kg)'],['height','Height (cm)']],rows:[['M',62,57,17,52,'42–64','150–169'],['L',65,60,18,53,'65–75','170–179'],['XL',68,63,19,54,'75–87','175–185']],warning:'* The source lists shoulder widths of 17/18/19 cm, but the measurement method is unconfirmed. Do not infer size from this column. Reference tolerance: ±1–2 cm.',asset:'hk-long-sleeve'},
  'hk-sweater':{name:'Crew-neck sweater',description:'Crew-neck sweater · 4 stock-chart colours',defaultColor:'white',colors:['white','cream','black','heather'],fields:[...fields,['height','Height (cm)'],['weight','Weight (kg)']],rows:[['S',64,53,50,'<160','<55'],['M',68,56,54,'160–175','56–70'],['L',70,58,56,'175–185','70–80'],['XL',72,60,58,'>180','>80']],asset:'hk-sweater'}
 };
 for(const p of Object.values(profiles)){p.colors=p.colors.map(c=>'hk-'+c);p.defaultColor='hk-'+p.defaultColor;p.sizes=p.rows.map(r=>r[0]);p.source=`assets/stock/${p.asset}-board.jpg`;p.mockup=`assets/mockups/${p.asset}-v1.png`}
 const products=Object.entries(profiles).map(([id,p])=>({id,name:p.name,description:p.description,price:null,category:'clothing',position:'0% 0%',tag:'HK stock chart',concept:true,stockProfile:id}));
 const variants=Object.fromEntries(Object.entries(profiles).map(([id,p])=>[id,{label:'Clothing size',sizes:p.sizes}]));
 const value={colors,profiles,products,variants,version:1};
 if(typeof module==='object'&&module.exports)module.exports=value;else root.StockApparel=value;
})(typeof window==='undefined'?globalThis:window);

