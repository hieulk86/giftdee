'use strict';
window.ProductViewer=class {
  constructor(host){
    const T=THREE;this.host=host;this.renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));this.renderer.setSize(720,720,false);this.renderer.outputColorSpace=T.SRGBColorSpace;this.canvas=this.renderer.domElement;this.canvas.tabIndex=0;this.canvas.setAttribute('aria-label','Mô hình sản phẩm 3D. Kéo hoặc dùng phím mũi tên để xoay.');host.replaceChildren(this.canvas);
    this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(35,1,.1,100);this.camera.position.set(0,0,7.8);this.group=new T.Group();this.scene.add(this.group);this.scene.add(new T.HemisphereLight(0xffffff,0x7483a3,2.1));const key=new T.DirectionalLight(0xffffff,3);key.position.set(-3,5,5);this.scene.add(key);const fill=new T.DirectionalLight(0xbecfff,1);fill.position.set(4,0,-3);this.scene.add(fill);
    this.textures=[];this.materials=[];this.drag=null;
    this.canvas.addEventListener('pointerdown',e=>{if(window.TextControls?.begin3D(this,e))return;this.drag={x:e.clientX,y:e.clientY};this.canvas.setPointerCapture(e.pointerId)});
    this.canvas.addEventListener('pointermove',e=>{if(window.TextControls?.move3D(this,e))return;if(!this.drag)return;this.group.rotation.y+=(e.clientX-this.drag.x)*.012;this.group.rotation.x=Math.max(-1.1,Math.min(1.1,this.group.rotation.x+(e.clientY-this.drag.y)*.008));this.drag={x:e.clientX,y:e.clientY};this.render()});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])this.canvas.addEventListener(event,()=>{this.drag=null;window.TextControls?.end()});
    this.canvas.addEventListener('wheel',e=>{e.preventDefault();this.camera.position.z=Math.max(5,Math.min(12,this.camera.position.z+e.deltaY*.008));this.render()},{passive:false});
    this.canvas.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')this.group.rotation.y-=.15;else if(e.key==='ArrowRight')this.group.rotation.y+=.15;else if(e.key==='ArrowUp')this.group.rotation.x-=.1;else if(e.key==='ArrowDown')this.group.rotation.x+=.1;else return;e.preventDefault();this.render()});
  }
  material(options){const m=new THREE.MeshStandardMaterial(options);this.materials.push(m);return m}
  mesh(geometry,material,x=0,y=0,z=0){const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);this.group.add(m);return m}
  clear(){this.group.traverse(o=>o.geometry?.dispose());this.group.clear();this.textures.forEach(t=>t.dispose());this.materials.forEach(m=>m.dispose());this.textures=[];this.materials=[]}
  static designSignature(id,faces,color,wrap){
    return JSON.stringify([id,color,GiftFonts.ready,wrap?{image:wrap.image,name:wrap.name,message:wrap.message,color:wrap.color,font:wrap.font,textTransform:wrap.textTransform,wrap:wrap.wrap,transform:wrap.transform}:null,...Object.values(faces).map(f=>[f.name,f.message,f.color,f.font,f.textTransform,f.image,f.transform])]);
  }
  update(id,faces,color,wrap=null){
    const signature=ProductViewer.designSignature(id,faces,color,wrap);if(signature===this.signature&&this.wrapPhoto===(wrap?.photo||null))return;this.clear();this.signature=signature;this.wrapPhoto=wrap?.photo||null;const T=THREE;
    const body=this.material({color:color==='original'?0xf2f0e9:color,roughness:.3,metalness:.04}),wood=this.material({color:0xad8053,roughness:.8}),metal=this.material({color:0xbfc7d0,metalness:.85,roughness:.24}),lid=this.material({color:0x3c689c,roughness:.45});
    const art=(side)=>{const c=GiftMockup.texture(id,faces[side],faces[side].photo,side),t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;this.textures.push(t);const material=this.material({map:t,transparent:true,roughness:.55,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});material.userData.textSide=side;return material};
    if(id==='tumbler'){buildReferenceTumbler(this,faces,color,wrap,art);}
    else if(id==='mug'){
      const h=2.2,r=.94,innerR=.86,baseThickness=.16;
      const shell=this.mesh(new T.CylinderGeometry(r,r,h,96,1,true),body);shell.name='mug-shell';
      const base=this.mesh(new T.CylinderGeometry(r,r,baseThickness,96),body,0,-h/2+baseThickness/2);base.name='mug-base';
      const inner=this.material({color:color==='original'?0xf2f0e9:color,side:T.BackSide,roughness:.3});
      const innerWall=this.mesh(new T.CylinderGeometry(innerR,innerR,h-baseThickness,96,1,true),inner,0,baseThickness/2);innerWall.name='mug-inner-wall';
      const rim=this.mesh(new T.TorusGeometry((r+innerR)/2,(r-innerR)/2,16,96),body,0,h/2);rim.rotation.x=Math.PI/2;rim.name='mug-rim';
      // One continuous tube replaces the separately scaled arc and detached joints.
      // Horizontal end tangents bury both openings in the wall, outside the cavity.
      const handlePath=new T.CubicBezierCurve3(
        new T.Vector3(r-.03,.70,0),new T.Vector3(1.96,.70,0),
        new T.Vector3(1.96,-.70,0),new T.Vector3(r-.03,-.70,0));
      const handle=this.mesh(new T.TubeGeometry(handlePath,96,.10,24,false),body);handle.name='mug-handle';
      for(const [side,angle] of [['front',0],['back',Math.PI]])this.mesh(new T.CylinderGeometry(r+.006,r+.006,1.42,64,1,true,angle-.84,1.68),art(side),0,-.04);
    }else{
      const frame=id==='frame',w=frame?2.1:1.45,h=frame?2.7:2.1,depth=frame?.16:.10;
      this.mesh(new T.BoxGeometry(w,h,depth),frame?wood:body);
      for(const [side,z,rotation] of [['front',depth/2+.008,0],['back',-depth/2-.008,Math.PI]]){
        const paper=this.material({color:side==='back'&&frame?0xb99870:0xfffdf8,roughness:.8});const bg=this.mesh(new T.PlaneGeometry(w*.86,h*.87),paper,0,0,z);bg.rotation.y=rotation;
        const printW=w*.78,printH=Math.min(h*.79,printW/GiftMockup.ratio(id,side));const p=this.mesh(new T.PlaneGeometry(printW,printH),art(side),0,frame&&side==='back'?.68:0,z+(side==='front'?.004:-.004));p.rotation.y=rotation;
      }
      if(frame){const stand=this.mesh(new T.BoxGeometry(.6,1.55,.10),wood,0,-.4,-.45);stand.rotation.x=-.4}else{const ring=this.mesh(new T.TorusGeometry(.36,.045,12,64),metal,0,h/2+.4);this.mesh(new T.TorusGeometry(.12,.028,10,32),metal,0,h/2+.02,.03)}
    }
    this.render();
  }
  pose(which){this.group.rotation.set(which==='top'?1.12:-1.12,0,0);this.camera.position.z=7.8;this.render()}
  snapshot(ctx,face){const rotation=this.group.rotation.clone(),camera=this.camera;this.group.rotation.set(0,face==='back'?Math.PI:0,0);const ortho=new THREE.OrthographicCamera(-2.65,2.65,2.65,-2.65,.1,100);ortho.position.set(0,0,10);this.renderer.render(this.scene,ortho);const gradient=ctx.createLinearGradient(0,0,720,720);gradient.addColorStop(0,'#f3f0e8');gradient.addColorStop(1,'#e1e6ef');ctx.fillStyle=gradient;ctx.fillRect(0,0,720,720);ctx.drawImage(this.canvas,0,0,720,720);this.group.rotation.copy(rotation);this.renderer.render(this.scene,camera)}
  render(){this.renderer.render(this.scene,this.camera);this.canvas.dataset.rotation=this.group.rotation.y.toFixed(3);this.canvas.dataset.ready='true'}
  reset(face='front'){this.group.rotation.set(.24,(face==='back'?Math.PI:0)-.25,0);this.camera.position.z=7.8;this.render()}
  dispose(){this.clear();this.renderer.dispose();this.renderer.forceContextLoss();this.canvas.remove()}
};

