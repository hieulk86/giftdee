'use strict';
window.GiftPrintExport=(()=>{
  async function image(url){const im=new Image();im.src=url;await im.decode();return im}
  function save(canvas,name){return new Promise((resolve,reject)=>canvas.toBlob(blob=>{if(!blob)return reject(Error('Không tạo được file PNG.'));const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);resolve()},'image/png'))}
  async function download(order,item,side,face){
    const code=String(order.code||'don-hang').replace(/[^a-z0-9_-]/gi,'-'),name=code+'-'+item.productId+'-'+side+'.png';
    if(face.finalArtwork){const im=await image(face.finalArtwork),c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d').drawImage(im,0,0);await save(c,name);return}
    if(!face.image&&!face.name?.trim()&&!face.message?.trim())throw Error('Mặt này chưa có thiết kế để tải.');
    const family=GiftFonts.family(face.font);await Promise.all([document.fonts.load(`700 80px "${family}"`),document.fonts.load(`500 35px "${family}"`)]);
    const photo=face.image?await image(face.image):null,config={...face,name:face.name||'',message:face.message||'',photo};
    let c;
    if(side==='wrap'){
      if(!face.wrap)throw Error('Thiếu thông số dải in 360°.');
      c=GiftWrap.texture(config);
    }else{
      if(!GiftMockup.regions[item.productId])throw Error('Chưa hỗ trợ xuất thiết kế cho sản phẩm này.');
      const ratio=GiftMockup.ratio(item.productId,side),baseW=600,baseH=Math.round(baseW/ratio),scale=Math.min(4,4000/baseH);
      c=document.createElement('canvas');c.width=Math.round(baseW*scale);c.height=Math.round(baseH*scale);const ctx=c.getContext('2d');ctx.scale(c.width/baseW,c.height/baseH);
      if(photo){const t=face.transform,box=GiftMockup.imageBox(photo,ratio,t,true);ctx.save();ctx.translate((box.x+box.w/2)*baseW,(box.y+box.h/2)*baseH);ctx.rotate((t.rotation||0)*Math.PI/180);ctx.drawImage(photo,-box.w*baseW/2,-box.h*baseH/2,box.w*baseW,box.h*baseH);ctx.restore()}
      GiftText.draw(ctx,config,baseW,baseH);
    }
    await save(c,name);
  }
  return {download};
})();
