'use strict';
// Shared presentation only. Amounts always come from /api/config or the same server settings.
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.GiftPriceCore=factory()})(typeof globalThis==='object'?globalThis:this,()=>({
 money(n){return n==null?'Chờ báo giá':new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(n)},
 feeNote(config){return !config?'Đang tải phí cá nhân hóa…':config.fees.custom==null?'Phí cá nhân hóa: chờ xác nhận':'+ '+this.money(config.fees.custom)+' phí cá nhân hóa mẫu / sản phẩm'}
}));
