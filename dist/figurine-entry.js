'use strict';
// New figurine requests use person reference photos, not a print on a toy's shirt.
(()=>{const previous=openCustom;openCustom=async function(id,item){if(id!=='figurine-3d'||item)return previous(id,item);await DraftManager.save();if(DraftManager.dirty){toast('Bản nháp chưa lưu xong. Giữ trang mở và thử lại.');return}location.href='figurine.html'};})();
