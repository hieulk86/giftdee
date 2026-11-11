(function(root,factory){const rules=factory();if(typeof module==='object'&&module.exports)module.exports=rules;else root.GiftContact=rules})(typeof window==='object'?window:globalThis,()=>{
 'use strict';
 // 34 provinces/cities: Resolution 202/2025/QH15, official Government portal.
 const provinces=['Hà Nội','Hải Phòng','Huế','Đà Nẵng','Cần Thơ','Thành phố Hồ Chí Minh','Lai Châu','Điện Biên','Sơn La','Lạng Sơn','Cao Bằng','Tuyên Quang','Lào Cai','Thái Nguyên','Phú Thọ','Bắc Ninh','Hưng Yên','Ninh Bình','Quảng Ninh','Thanh Hóa','Nghệ An','Hà Tĩnh','Quảng Trị','Quảng Ngãi','Gia Lai','Khánh Hòa','Lâm Đồng','Đắk Lắk','Đồng Nai','Tây Ninh','Vĩnh Long','Đồng Tháp','Cà Mau','An Giang'];
 const normalize=value=>String(value||'').replace(/[ ()-]/g,'');
 return {provinces,normalize,phone:value=>/^(0|\+84)(3|5|7|8|9)\d{8}$/.test(normalize(value)),minimumDate(days,now=new Date()){const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(now),d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+(Number.isInteger(days)&&days>=0?days:3));return d.toISOString().slice(0,10)}};
});
