'use strict';
window.GiftWrap=(()=>{
  let lastKey='',lastPhoto=null,cached=null;
  let rotatedSource=null,rotatedAngle=null,rotatedImage=null;
  function rotated(photo,angle){
    if(!angle)return {image:photo,width:photo.naturalWidth,height:photo.naturalHeight};
    if(rotatedSource===photo&&rotatedAngle===angle)return rotatedImage;
    const a=angle*Math.PI/180,w=photo.naturalWidth,h=photo.naturalHeight,c=document.createElement('canvas');
    c.width=Math.round(Math.abs(w*Math.cos(a))+Math.abs(h*Math.sin(a)));c.height=Math.round(Math.abs(w*Math.sin(a))+Math.abs(h*Math.cos(a)));
    const ctx=c.getContext('2d');ctx.translate(c.width/2,c.height/2);ctx.rotate(a);ctx.drawImage(photo,-w/2,-h/2);
    rotatedSource=photo;rotatedAngle=angle;return rotatedImage={image:c,width:c.width,height:c.height};
  }
  function texture(config){
    const photo=config.photo,key=JSON.stringify([config.name,config.message,config.color,config.font,config.textTransform,GiftFonts.ready,config.wrap,config.transform]);
    if(cached&&lastPhoto===photo&&lastKey===key)return cached;
    const c=document.createElement('canvas');c.width=2112;c.height=1248;const ctx=c.getContext('2d');
    if(photo){
      const source=rotated(photo,config.transform?.rotation||0),scale=Math.max(c.width/source.width,c.height/source.height)*Math.max(1,config.transform?.scale||1),sw=c.width/scale,sh=c.height/scale;
      const x=(source.width-sw)*config.wrap.focusX,y=(source.height-sh)*config.wrap.focusY;
      ctx.drawImage(source.image,x,y,sw,sh,0,0,c.width,c.height);
    }
    if(config.wrap.offset){const shifted=document.createElement('canvas');shifted.width=c.width;shifted.height=c.height;const s=shifted.getContext('2d'),offset=config.wrap.offset/360*c.width;s.drawImage(c,offset,0);s.drawImage(c,offset-c.width,0);cached=shifted}else cached=c;
    GiftText.draw(cached.getContext("2d"),config,c.width,c.height,true);
    lastKey=JSON.stringify([config.name,config.message,config.color,config.font,config.textTransform,GiftFonts.ready,config.wrap,config.transform]);lastPhoto=photo;return cached;
  }
  function preview(config){const c=document.getElementById('wrapStrip'),ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(texture(config),0,0,c.width,c.height);document.getElementById('wrapImageInfo').textContent=config.photo?`${config.photo.naturalWidth} × ${config.photo.naturalHeight} px · Khổ 264 × 156 mm · Vùng in cách đáy 10 mm. Image giữ tỷ lệ, phần dư được cắt.`:'Khổ ngang 264 × cao 156 mm. Nên dùng ảnh 3118 × 1843 px (264 × 156 mm ở 300 ppi) or lớn hơn. Image khác tỷ lệ sẽ được cắt để phủ kín.'}
  return {texture,preview};
})();
