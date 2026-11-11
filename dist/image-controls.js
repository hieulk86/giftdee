'use strict';
window.ImageControls=(()=>{
 const $=id=>document.getElementById(id),box=document.createElement('div');box.className='image-rotation';
 box.innerHTML='<label for="imageAngle">Xoay ảnh <output id="imageAngleValue" for="imageAngle">0°</output></label><input id="imageAngle" aria-label="Góc xoay ảnh" type="range" min="-180" max="180" step="1" value="0" disabled><div class="image-rotation-actions"><button id="rotateImageLeft" type="button" disabled>↶ Xoay trái 90°</button><button id="rotateImageRight" type="button" disabled>↷ Xoay phải 90°</button><button id="resetImageAngle" type="button" disabled>Đặt lại góc ảnh</button></div><small>Xoay riêng ảnh của mặt đang chỉnh. Ảnh gốc được giữ; phần vượt vùng in bị cắt trên bản xem trước.</small>';
 $('imageScale').closest('label').after(box);
 const normalize=n=>((n+180)%360+360)%360-180;
 function refresh(){const f=GiftEditor.current,on=!!f?.photo,angle=f?.transform?.rotation||0;$('imageAngle').value=angle;$('imageAngleValue').textContent=angle+'°';for(const id of ['imageAngle','rotateImageLeft','rotateImageRight','resetImageAngle'])$(id).disabled=!on;}
 $('imageAngle').addEventListener('input',()=>GiftEditor.changeImageRotation(Number($('imageAngle').value)));
 $('rotateImageLeft').addEventListener('click',()=>GiftEditor.changeImageRotation(normalize((GiftEditor.transform.rotation||0)-90)));
 $('rotateImageRight').addEventListener('click',()=>GiftEditor.changeImageRotation(normalize((GiftEditor.transform.rotation||0)+90)));
 $('resetImageAngle').addEventListener('click',()=>GiftEditor.changeImageRotation(0));
 return {refresh};
})();
