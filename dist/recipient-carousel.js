'use strict';
(()=>{
 const section=document.getElementById('recipients'),track=section?.querySelector('.recipient-cards');if(!track)return;
 track.id='recipientCards';track.setAttribute('aria-label','Chọn người nhận quà');
 const controls=document.createElement('div');controls.className='recipient-scroll-controls';controls.setAttribute('role','group');controls.setAttribute('aria-label','Cuộn danh sách người nhận');
 const buttons=[['left','←','Xem người nhận phía trước'],['right','→','Xem thêm người nhận']].map(([direction,text,label])=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.setAttribute('aria-label',label);b.setAttribute('aria-controls',track.id);b.onclick=()=>track.scrollBy({left:(direction==='left'?-1:1)*Math.max(140,track.clientWidth*.75),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});controls.append(b);return b});
 track.before(controls);
 const update=()=>{const max=track.scrollWidth-track.clientWidth;controls.hidden=max<=2;buttons[0].disabled=track.scrollLeft<=2;buttons[1].disabled=track.scrollLeft>=max-2};
 track.addEventListener('scroll',update,{passive:true});track.addEventListener('focusin',e=>{const card=e.target.closest('.recipient-card');if(card)card.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})});
 new ResizeObserver(update).observe(track);new MutationObserver(update).observe(track,{childList:true});update();
})();
