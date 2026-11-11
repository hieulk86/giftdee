'use strict';
// Clockwise print corners calibrated against the blank six-product atlas.
window.GiftMockup=(()=>{
  const regions={
    mug:{quad:[[.23,.40],[.62,.40],[.62,.72],[.23,.71]],curve:.9},
    tote:{quad:[[.23,.47],[.77,.47],[.78,.83],[.22,.83]]},
    keychain:{quad:[[.365,.45],[.665,.45],[.665,.785],[.365,.785]]},
    shirt:{quad:[[.305,.215],[.695,.215],[.695,.858],[.305,.858]]},
    tumbler:{quad:[[.31,.29],[.70,.29],[.65,.75],[.36,.75]],curve:.8},
    frame:{quad:[[.135,.304],[.554,.324],[.52,.715],[.102,.682]]}
  };
  for(const [id,shape] of Object.entries(GiftNewProducts.shapes))regions[id]={quad:shape.quad};
  function sourceRegion(id,side=window.GiftEditor?.face){const extra=GiftNewProducts.shapes[id];if(extra)return {quad:side==='back'&&extra.backQuad?extra.backQuad:extra.quad};if(id==='tumbler'){const S=TumblerSpec,top=S.printTopMm,bottom=S.printBottomMm,xt=S.radiusAt(top)*.02*Math.sin(.84)/5.3,xb=S.radiusAt(bottom)*.02*Math.sin(.84)/5.3,yt=.5-(top-100)*.02/5.3,yb=.5-(bottom-100)*.02/5.3;return {quad:[[.5-xt,yt],[.5+xt,yt],[.5+xb,yb],[.5-xb,yb]],curve:.84}}if(id==='shirt'&&side==='back')return {quad:[[.305,.178],[.695,.178],[.695,.858],[.305,.858]]};if(side==='back'){if(id==='mug')return {quad:[[.39,.40],[.78,.40],[.78,.71],[.39,.72]],curve:.9};if(id==='frame')return {quad:[[.16,.33],[.53,.345],[.52,.48],[.155,.47]]}}return regions[id]}
  function region(id,side=window.GiftEditor?.face){const r=sourceRegion(id,side);return ['mug','tote','keychain','frame'].includes(id)?{...r,quad:r.quad.map(([x,y])=>[1/6+x*2/3,y])}:r}
  function textLines(ctx,text,width){
    const lines=[];let line='';
    for(const word of text.split(/\s+/)){const next=line?line+' '+word:word;if(ctx.measureText(next).width>width&&line){lines.push(line);line=word}else line=next}
    if(line)lines.push(line);return lines;
  }
  function design(config,photo,ratio,overflow=true){
    const c=document.createElement('canvas');c.width=600;c.height=Math.round(600/ratio);
    const ctx=c.getContext('2d',{willReadFrequently:true}),w=c.width,h=c.height;
    const name=config.name.trim(),message=config.message.trim(),hasText=name||message;
    const imageBottom=hasText?h*.70:h;
    if(photo){const box=imageBox(photo,ratio,config.transform,overflow);ctx.save();ctx.translate((box.x+box.w/2)*w,(box.y+box.h/2)*h);ctx.rotate((config.transform.rotation||0)*Math.PI/180);ctx.drawImage(photo,-box.w*w/2,-box.h*h/2,box.w*w,box.h*h);ctx.restore()}
    GiftText.draw(ctx,config,w,h);
    return ctx.getImageData(0,0,w,h);
  }
  function composite(ctx,id,config,photo,surface,side=window.GiftEditor?.face){
    const {quad:q,curve=0}=region(id,side),n=ctx.canvas.width;
    const width=(Math.hypot(q[1][0]-q[0][0],q[1][1]-q[0][1])+Math.hypot(q[2][0]-q[3][0],q[2][1]-q[3][1]))/2;
    const height=(Math.hypot(q[3][0]-q[0][0],q[3][1]-q[0][1])+Math.hypot(q[2][0]-q[1][0],q[2][1]-q[1][1]))/2;
    const art=design(config,photo,width/height,true),out=ctx.getImageData(0,0,n,n),d=out.data;
    const ax=q[1][0]-q[0][0],ay=q[1][1]-q[0][1],bx=q[3][0]-q[0][0],by=q[3][1]-q[0][1],cx=q[0][0]-q[1][0]+q[2][0]-q[3][0],cy=q[0][1]-q[1][1]+q[2][1]-q[3][1];
    const minX=Math.floor(Math.min(...q.map(p=>p[0]))*n),maxX=Math.ceil(Math.max(...q.map(p=>p[0]))*n),minY=Math.floor(Math.min(...q.map(p=>p[1]))*n),maxY=Math.ceil(Math.max(...q.map(p=>p[1]))*n);
    for(let y=minY;y<maxY;y++)for(let x=minX;x<maxX;x++){
      // Full-face case artwork follows the rounded shell and avoids the camera opening.
      if(GiftNewProducts.shapes[id]?.printable&&!GiftNewProducts.shapes[id].printable((x+.5)/n,(y+.5)/n))continue;
      const px=(x+.5)/n-q[0][0],py=(y+.5)/n-q[0][1];let u=.5,v=.5;
      // Invert the bilinear surface to keep artwork inside the product corners.
      for(let k=0;k<5;k++){const fx=ax*u+bx*v+cx*u*v-px,fy=ay*u+by*v+cy*u*v-py,ux=ax+cx*v,uy=ay+cy*v,vx=bx+cx*u,vy=by+cy*u,det=ux*vy-uy*vx;u-=(fx*vy-fy*vx)/det;v-=(fy*ux-fx*uy)/det}
      if(u<0||u>=1||v<0||v>=1)continue;
      if(curve)u=.5+Math.asin((u*2-1)*Math.sin(curve))/(2*curve);
      const si=(Math.min(art.height-1,Math.floor(v*art.height))*art.width+Math.min(art.width-1,Math.floor(u*art.width)))*4,alpha=art.data[si+3]/255;
      if(!alpha)continue;
      const di=(y*n+x)*4,luminance=(surface.data[di]+surface.data[di+1]+surface.data[di+2])/3;
      const shade=Math.max(id==='shirt'?.85:.55,Math.min(1.06,luminance/(id==='keychain'?215:242)));
      for(let channel=0;channel<3;channel++){const silk=id==='bandana',gloss=silk?Math.max(0,(luminance-235)/20)*.18:0,base=art.data[si+channel]*(silk?Math.max(.55,Math.min(1.08,luminance/235)):shade),ink=base+(255-base)*gloss;d[di+channel]=d[di+channel]*(1-alpha*.96)+ink*alpha*.96}
    }
    ctx.putImageData(out,0,0);
  }
  function ratio(id,side){const q=region(id,side).quad;return Math.hypot(q[1][0]-q[0][0],q[1][1]-q[0][1])/Math.hypot(q[3][0]-q[0][0],q[3][1]-q[0][1])}
  function imageBox(photo,r,t={scale:.7,x:.5,y:.35},overflow=false){if(!photo)return null;const aspect=photo.naturalWidth/photo.naturalHeight/r;let w=Math.min(1,aspect)*t.scale,h=w/aspect;return {x:overflow?t.x-w/2:Math.max(0,Math.min(1-w,t.x-w/2)),y:overflow?t.y-h/2:Math.max(0,Math.min(1-h,t.y-h/2)),w,h}}
  function imageCorners(photo,r,t){const b=imageBox(photo,r,t,true),a=(t.rotation||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),cx=b.x+b.w/2,cy=b.y+b.h/2;return [[b.x,b.y],[b.x+b.w,b.y],[b.x+b.w,b.y+b.h],[b.x,b.y+b.h]].map(([x,y])=>[cx+(x-cx)*c-(y-cy)*s/r,cy+(x-cx)*s*r+(y-cy)*c])}
  function imageHit(photo,r,t,x,y){const b=imageBox(photo,r,t,true),a=-(t.rotation||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),cx=b.x+b.w/2,cy=b.y+b.h/2,px=cx+(x-cx)*c-(y-cy)*s/r,py=cy+(x-cx)*s*r+(y-cy)*c;return px>=b.x&&px<=b.x+b.w&&py>=b.y&&py<=b.y+b.h}
  function map(id,u,v){const {quad:q,curve=0}=region(id);if(curve)u=(Math.sin((u-.5)*2*curve)/Math.sin(curve)+1)/2;return [q[0][0]*(1-u)*(1-v)+q[1][0]*u*(1-v)+q[2][0]*u*v+q[3][0]*(1-u)*v,q[0][1]*(1-u)*(1-v)+q[1][1]*u*(1-v)+q[2][1]*u*v+q[3][1]*(1-u)*v]}
  function inverse(id,x,y){const {quad:q,curve=0}=region(id);const ax=q[1][0]-q[0][0],ay=q[1][1]-q[0][1],bx=q[3][0]-q[0][0],by=q[3][1]-q[0][1],cx=q[0][0]-q[1][0]+q[2][0]-q[3][0],cy=q[0][1]-q[1][1]+q[2][1]-q[3][1];let u=.5,v=.5;for(let i=0;i<6;i++){const fx=q[0][0]+ax*u+bx*v+cx*u*v-x,fy=q[0][1]+ay*u+by*v+cy*u*v-y,ux=ax+cx*v,uy=ay+cy*v,vx=bx+cx*u,vy=by+cy*u,det=ux*vy-uy*vx;u-=(fx*vy-fy*vx)/det;v-=(fy*ux-fx*uy)/det}if(curve)u=.5+Math.asin(Math.max(-1,Math.min(1,(u*2-1)*Math.sin(curve))))/(2*curve);return [u,v]}
  function texture(id,config,photo,side){const d=design(config,photo,ratio(id,side),true),c=document.createElement('canvas');c.width=d.width;c.height=d.height;c.getContext('2d').putImageData(d,0,0);return c}
  return {composite,ratio,imageBox,imageCorners,imageHit,map,inverse,texture,regions};
})();

