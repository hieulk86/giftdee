'use strict';
(()=>{
 const previousRender=renderCart;renderCart=function(){previousRender();for(const [index,item] of cart.entries()){const article=document.getElementById('cartItems').children[index];if(item.giftCard){const note=document.createElement('p');note.className='cart-gift-card';note.textContent='Tặng kèm 1 thiệp'+(item.giftCard.message?' · Lời nhắn: '+item.giftCard.message:' · Chưa có lời nhắn');article.append(note)}if(!item.readyTemplate)continue;for(const p of document.getElementById('cartItems').children[index].querySelectorAll('p')){if(p.textContent.startsWith('Chữ in:'))p.textContent='Mẫu có sẵn: '+item.readyTemplate.title;else if(p.textContent.startsWith('Font:'))p.remove();else if(p.textContent.startsWith('Đã lưu thiết kế'))p.textContent='Họa tiết cố định theo mẫu đã chọn.'}}};
 const previous=openCustom;openCustom=async function(id,item){
  if(item?.readyTemplate){if(location.pathname==='/shop.html')return previous(id,item);await DraftManager.save();if(DraftManager.dirty)return toast('Bản nháp chưa lưu xong. Vui lòng thử lại.');location.href='/shop.html?item='+encodeURIComponent(item.id);return}
  if(item&&location.pathname==='/shop.html'){location.href='/?editItem='+encodeURIComponent(item.id)+'#shop';return}
  return previous(id,item);
 };
 if(location.pathname!=='/shop.html'){const editId=new URLSearchParams(location.search).get('editItem'),item=cart.find(i=>i.id===editId);if(item)setTimeout(()=>openCustom(item.productId,item),0)}
})();
