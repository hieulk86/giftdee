'use strict';
window.TumblerSpec=Object.freeze({
  revision:'supplier-2026-10-10',heightMm:200,mouthDiameterMm:84,baseDiameterMm:69,
  printWidthMm:264,printHeightMm:156,printBottomMm:10,
  core:'Inox 316',lining:'Tráng sứ',finish:'Sơn tĩnh điện',lid:'Nhựa chịu nhiệt',heatRetention:'4–6 giờ',
  // Only these dimensions are estimated from the supplied reference photographs.
  estimated:{bodyHeightMm:166,lidOuterDiameterMm:88,strapWidthMm:19},
  get ratio(){return this.printWidthMm/this.printHeightMm},
  get printTopMm(){return this.printBottomMm+this.printHeightMm},
  radiusAt(y){return this.baseDiameterMm/2+(this.mouthDiameterMm-this.baseDiameterMm)/2*y/this.estimated.bodyHeightMm},
  metadata(){return {revision:this.revision,heightMm:this.heightMm,mouthDiameterMm:this.mouthDiameterMm,baseDiameterMm:this.baseDiameterMm,print:{widthMm:this.printWidthMm,heightMm:this.printHeightMm,bottomMm:this.printBottomMm,topMm:this.printTopMm},estimated:{...this.estimated},status:'Measured envelope and print area; lid details and body profile reconstructed from photos'}}
});
// Procedural reconstruction: 1 scene unit = 50 mm; all vertical positions measured from the base.
window.buildReferenceTumbler=(viewer,faces,color,wrap,art)=>{
  const T=THREE,S=TumblerSpec,unit=.02,at=y=>(y-100)*unit;
  const cream=viewer.material({color:0xd4d0bf,roughness:.72}),gold=viewer.material({color:color==='original'?0x9e8059:color,roughness:.62,metalness:.22}),rubber=viewer.material({color:0x434749,roughness:.95}),dark=viewer.material({color:0x76776d,roughness:.75}),fabric=viewer.material({color:0xd8d6c6,roughness:1,side:T.DoubleSide});
  function cylinder(name,rt,rb,h,y,material){const mesh=viewer.mesh(new T.CylinderGeometry(rt*unit,rb*unit,h*unit,128),material,0,at(y));mesh.name=name;return mesh}
  function box(name,w,h,d,x,y,z,material){const mesh=viewer.mesh(new T.BoxGeometry(w*unit,h*unit,d*unit),material,x*unit,at(y),z*unit);mesh.name=name;return mesh}
  function roundedPlate(name,w,d,thickness,x,y,z,material){const shape=new T.Shape(),r=Math.min(w,d)*.22;shape.moveTo(-w/2+r,-d/2);shape.lineTo(w/2-r,-d/2);shape.quadraticCurveTo(w/2,-d/2,w/2,-d/2+r);shape.lineTo(w/2,d/2-r);shape.quadraticCurveTo(w/2,d/2,w/2-r,d/2);shape.lineTo(-w/2+r,d/2);shape.quadraticCurveTo(-w/2,d/2,-w/2,d/2-r);shape.lineTo(-w/2,-d/2+r);shape.quadraticCurveTo(-w/2,-d/2,-w/2+r,-d/2);const geo=new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.45,bevelThickness:.45});geo.scale(unit,unit,unit);const mesh=viewer.mesh(geo,material,x*unit,at(y),z*unit);mesh.rotation.x=-Math.PI/2;mesh.name=name;return mesh}
  const profile=[[33.5,0],[34.5,1.5],[S.radiusAt(4),4],[S.radiusAt(10),10],[S.radiusAt(164),164],[42,166]].map(([r,y])=>new T.Vector2(r*unit,at(y)));
  const shell=viewer.mesh(new T.LatheGeometry(profile,128),gold);shell.name='measured-body';shell.userData={heightMm:174,mouthDiameterMm:84,baseDiameterMm:69};
  cylinder('bottom-pad',29.5,29.5,.8,.4,rubber);
  const footRing=viewer.mesh(new T.TorusGeometry(31.5*unit,.45*unit,8,96),gold,0,at(.5));footRing.rotation.x=Math.PI/2;
  cylinder('lid-gasket',41.4,41.4,1.5,165.2,dark);
  cylinder('lid-flange',44,44,12,172,cream);
  cylinder('lid-upper',39.7,40.5,16,186,cream);
  cylinder('lid-recess',35.6,35.6,1,194.8,cream);
  const rim=viewer.mesh(new T.TorusGeometry(38.3*unit,1.4*unit,12,96),cream,0,at(195));rim.rotation.x=Math.PI/2;rim.name='lid-rim';
  roundedPlate('lid-lock-bridge',22,76,1.4,0,196.3,0,cream);
  roundedPlate('drinking-recess',19,33,.35,0,197.9,20,dark);
  roundedPlate('flip-latch',17,31,1.05,0,198.3,20,cream);
  roundedPlate('vent-hole',6,3.5,.25,0,198,-27,dark);
  box('hinge-left',2.3,3.5,19,-12,197,7,cream);box('hinge-right',2.3,3.5,19,12,197,7,cream);
  // Photograph shows a short wrist loop attached on the left side of the lid.
  const anchor=viewer.mesh(new T.TorusGeometry(3.1*unit,1.25*unit,12,32),cream,-42.3*unit,at(188));anchor.rotation.y=Math.PI/2;anchor.name='strap-anchor';
  const cordCurve=new T.CatmullRomCurve3([[-43,190,0],[-47,181,0],[-47,155,0],[-42,152,0],[-43,178,0]].map(([x,y,z])=>new T.Vector3(x*unit,at(y),z*unit)));
  const cord=viewer.mesh(new T.TubeGeometry(cordCurve,48,1.1*unit,8,true),fabric);cord.name='wrist-cord';
  const strap=box('wrist-strap',S.estimated.strapWidthMm,64,2,-43,119,0,fabric);strap.rotation.y=Math.PI/2;
  const tab=box('strap-stitch-tab',S.estimated.strapWidthMm,18,2.6,-43,151,0,cream);tab.rotation.y=Math.PI/2;
  const printH=S.printHeightMm,center=S.printBottomMm+printH/2,rt=S.radiusAt(S.printTopMm)*unit+.002,rb=S.radiusAt(S.printBottomMm)*unit+.002;
  if(wrap){const texture=new T.CanvasTexture(GiftWrap.texture(wrap));texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;viewer.textures.push(texture);const material=viewer.material({map:texture,transparent:true,roughness:.6,depthWrite:false});const print=viewer.mesh(new T.CylinderGeometry(rt,rb,printH*unit,128,1,true,-Math.PI,2*Math.PI),material,0,at(center));print.name='full-wrap-360';print.userData={bottomMm:10,heightMm:156,fileWidthMm:264};}
  else for(const [side,angle] of [['front',0],['back',Math.PI]]){const print=viewer.mesh(new T.CylinderGeometry(rt,rb,printH*unit,96,1,true,angle-.84,1.68),art(side),0,at(center));print.name='print-'+side;}
  viewer.group.userData.spec=S.metadata();
};
