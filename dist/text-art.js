'use strict';
window.GiftText=(()=>{
 const defaults=()=>({scale:1,x:.5,y:.5,rotation:0});
 const normalize=t=>({scale:Math.max(.3,Math.min(2.5,Number(t?.scale)||1)),x:Math.max(0,Math.min(1,Number.isFinite(t?.x)?t.x:.5)),y:Math.max(0,Math.min(1,Number.isFinite(t?.y)?t.y:.5)),rotation:Math.max(-180,Math.min(180,Number(t?.rotation)||0))});
 function draw(ctx,c,w,h,wrap=false){
  const t=normalize(c.textTransform),name=(c.name||'').trim(),message=(c.message||'').trim();if(!name&&!message)return;
  const family=GiftFonts.family(c.font),base=wrap?180:Math.min(80,h*(w/h>6?.44:.14)),maxWidth=wrap?w*.34:w*.88;
  let size=base;ctx.font=`700 ${size}px "${family}"`;while(ctx.measureText(name).width>maxWidth&&size>12){size--;ctx.font=`700 ${size}px "${family}"`}
  const messageSize=base*.43,lines=[];ctx.font=`500 ${messageSize}px "${family}"`;let line='';for(const word of message.split(/\s+/)){const next=line?line+' '+word:word;if(ctx.measureText(next).width>maxWidth&&line){lines.push(line);line=word}else line=next}if(line)lines.push(line);
  const lineH=messageSize*1.4,nameH=name?size*1.5:0,blockH=nameH+lines.length*lineH;
  ctx.font=`700 ${size}px "${family}"`;let blockW=name?ctx.measureText(name).width:0;ctx.font=`500 ${messageSize}px "${family}"`;lines.forEach(l=>blockW=Math.max(blockW,Math.min(maxWidth,ctx.measureText(l).width)));blockW+=base*.25;
  const angle=t.rotation*Math.PI/180,cs=Math.abs(Math.cos(angle)),sn=Math.abs(Math.sin(angle));let scale=t.scale;
  const rw=blockW*cs+blockH*sn,rh=blockW*sn+blockH*cs;
  const halfW=rw*scale/2,halfH=rh*scale/2;
  ctx.save();ctx.translate(t.x*w,t.y*h);ctx.rotate(angle);ctx.scale(scale,scale);ctx.fillStyle=c.color;ctx.textAlign='center';ctx.textBaseline='middle';
  let y=-blockH/2;if(name){ctx.font=`700 ${size}px "${family}"`;ctx.fillText(name,0,y+nameH/2);y+=nameH}ctx.font=`500 ${messageSize}px "${family}"`;lines.forEach((l,i)=>ctx.fillText(l,0,y+(i+.5)*lineH,maxWidth));ctx.restore();return {x:t.x-halfW/w,y:t.y-halfH/h,w:halfW*2/w,h:halfH*2/h};
 }
 return {defaults,normalize,draw,bounds(c,w,h,wrap=false){return draw(document.createElement('canvas').getContext('2d'),c,w,h,wrap)}};
})();
