'use strict';
window.ImageControls=(()=>{
 const $=id=>document.getElementById(id),box=document.createElement('div');box.className='image-rotation';
 box.innerHTML='<label for="imageAngle">Rotate image <output id="imageAngleValue" for="imageAngle">0°</output></label><input id="imageAngle" aria-label="Image rotation angle" type="range" min="-180" max="180" step="1" value="0" disabled><div class="image-rotation-actions"><button id="rotateImageLeft" type="button" disabled>↶ Rotate left 90°</button><button id="rotateImageRight" type="button" disabled>↷ Rotate right 90°</button><button id="resetImageAngle" type="button" disabled>Reset image rotation</button></div><small>Rotate only the active side’s image. The original is preserved; the preview clips artwork outside the print area.</small>';
 $('imageScale').closest('label').after(box);
 const normalize=n=>((n+180)%360+360)%360-180;
 function refresh(){const f=GiftEditor.current,on=!!f?.photo,angle=f?.transform?.rotation||0;$('imageAngle').value=angle;$('imageAngleValue').textContent=angle+'°';for(const id of ['imageAngle','rotateImageLeft','rotateImageRight','resetImageAngle'])$(id).disabled=!on;}
 $('imageAngle').addEventListener('input',()=>GiftEditor.changeImageRotation(Number($('imageAngle').value)));
 $('rotateImageLeft').addEventListener('click',()=>GiftEditor.changeImageRotation(normalize((GiftEditor.transform.rotation||0)-90)));
 $('rotateImageRight').addEventListener('click',()=>GiftEditor.changeImageRotation(normalize((GiftEditor.transform.rotation||0)+90)));
 $('resetImageAngle').addEventListener('click',()=>GiftEditor.changeImageRotation(0));
 return {refresh};
})();
