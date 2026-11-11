'use strict';
window.GiftEditor=(()=>{
  const el=id=>document.getElementById(id),blank=()=>({name:'',message:'',color:'#283ed4',font:'Be Vietnam Pro',textTransform:GiftText.defaults(),image:'',photo:null,transform:{scale:.7,x:.5,y:.35,rotation:0}});
  let id=null,face='front',mode='2d',faces={front:blank(),back:blank()},hooks,drag=null,viewer=null,printMode='faces',wrapDesign=null;
  const current=()=>printMode==='wrap'?wrapDesign:faces[face];
  function reset(product){id=product;printMode=id==='tumbler'?'wrap':'faces';wrapDesign={...blank(),wrap:{focusX:.5,focusY:.5,offset:0}};face='front';mode='2d';faces={front:blank(),back:blank()};if(id==='shirt'){faces.front.color=faces.back.color='#ffffff'}if(viewer){viewer.dispose();viewer=null}ui()}
  function sync(){if(hooks&&id)Object.assign(current(),hooks.read());return current()}
  function ui(){
    const wrap=printMode==='wrap';el('printModeControl').hidden=id!=='tumbler';el('tumblerSpecs').hidden=id!=='tumbler';el('printMode').value=printMode;el('wrapTools').hidden=!wrap;
    el('imageScale').closest('label').hidden=false;el('centerArtwork').hidden=wrap;el('showPrintArea').closest('label').hidden=wrap;
    el('uploadLimit').textContent=wrap?'(PNG, JPG, WebP · up to 20 MB)':'(optional, up to 4 MB)';el('uploadTitle').textContent=wrap?'Full-wrap tumbler image':'Your image';
    if(wrap){el('wrapFocusX').value=wrapDesign.wrap.focusX*100;el('wrapFocusY').value=wrapDesign.wrap.focusY*100;el('wrapOffset').value=wrapDesign.wrap.offset;el('wrapOffsetValue').textContent=wrapDesign.wrap.offset+'°';const photo=wrapDesign.photo,a=(wrapDesign.transform.rotation||0)*Math.PI/180,ratio=photo?(Math.abs(photo.naturalWidth*Math.cos(a))+Math.abs(photo.naturalHeight*Math.sin(a)))/(Math.abs(photo.naturalWidth*Math.sin(a))+Math.abs(photo.naturalHeight*Math.cos(a))):TumblerSpec.ratio;el('wrapFocusX').disabled=!photo||(wrapDesign.transform.scale<=1&&ratio<=TumblerSpec.ratio);el('wrapFocusY').disabled=!photo||(wrapDesign.transform.scale<=1&&ratio>=TumblerSpec.ratio);el('wrapOffset').disabled=!photo;}

    document.querySelectorAll('[data-face]').forEach(b=>{b.hidden=['phone-case','bandana'].includes(id)&&b.dataset.face==='back';b.textContent=b.dataset.face==='front'?(id==='phone-case'?'Case exterior':id==='bandana'?'Print side':'Front'):'Back';b.setAttribute('aria-pressed',String(mode==='2d'&&b.dataset.face===face))});
    el('view3d').hidden=!['mug','tumbler','keychain','frame'].includes(id);el('view3d').setAttribute('aria-pressed',String(mode==='3d'));
    el('threeView').hidden=mode!=='3d';el('editCanvas').hidden=mode==='3d';el('resetView').hidden=mode!=='3d';el('viewTop').hidden=id!=='tumbler'||mode!=='3d';el('viewBottom').hidden=id!=='tumbler'||mode!=='3d';
    el('editHint').textContent=mode==='3d'?'Drag to rotate 360° · Scroll to zoom · Arrow keys rotate. Choose a side to edit.':'Drag to position · Drag the corner handle to resize. Dashed lines mark the print area.';
    if(wrap&&mode==='2d')el('editHint').textContent='One image wraps the tumbler body. Choose Rotate 3D to inspect all sides; adjust the crop below.';
    el('imageScale').disabled=!current().photo;el('centerArtwork').disabled=mode==='3d'||!current().photo;
    window.TextControls?.refresh();
    window.ImageControls?.refresh();
    el('imageScale').min=wrap?100:20;el('imageScale').max=300;if(!wrap)el('editHint').textContent='Drag the image or corner handle · Zoom up to 300%. The preview clips artwork outside the dashed area; your original is preserved.';
    el('imageScale').value=Math.round((wrap?Math.max(1,current().transform.scale):current().transform.scale)*100);el('scaleValue').textContent=el('imageScale').value+'%';
  }
  function clamp(){if(printMode==='wrap')return;const f=current();if(!f.photo)return;f.transform.x=Math.max(0,Math.min(1,f.transform.x));f.transform.y=Math.max(0,Math.min(1,f.transform.y))}
  function outline(){
    if(!id)return;const c=el('editCanvas'),ctx=c.getContext('2d');ctx.clearRect(0,0,720,720);ui();if(mode!=='2d'||printMode==='wrap'||!el('showPrintArea').checked)return;
    const trace=(x,y,w,h)=>{ctx.beginPath();[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]].forEach(([u,v],i)=>{const p=GiftMockup.map(id,u,v);i?ctx.lineTo(p[0]*720,p[1]*720):ctx.moveTo(p[0]*720,p[1]*720)})};
    ctx.strokeStyle='#2d46eeaa';ctx.lineWidth=2;ctx.setLineDash([9,7]);trace(0,0,1,1);ctx.stroke();ctx.setLineDash([]);
    const f=current();if(f.photo){const corners=GiftMockup.imageCorners(f.photo,GiftMockup.ratio(id),f.transform);ctx.strokeStyle='#2d46ee';ctx.beginPath();[...corners,corners[0]].forEach(([u,v],i)=>{const p=GiftMockup.map(id,u,v);i?ctx.lineTo(p[0]*720,p[1]*720):ctx.moveTo(p[0]*720,p[1]*720)});ctx.stroke();const p=GiftMockup.map(id,Math.max(0,Math.min(1,corners[2][0])),Math.max(0,Math.min(1,corners[2][1])));ctx.fillStyle='white';ctx.beginPath();ctx.arc(p[0]*720,p[1]*720,10,0,Math.PI*2);ctx.fill();ctx.stroke()}
  }
  function updated(){sync();outline();queueMicrotask(()=>window.dispatchEvent(new Event('designchange')));if(printMode==='wrap')GiftWrap.preview(wrapDesign);if(mode==='3d'){ensureViewer();viewer?.update(id,faces,hooks.productColor(),printMode==='wrap'?wrapDesign:null)}}
  let loading3d=false;function ensureViewer(){if(viewer)return;if(!window.THREE){if(!loading3d){loading3d=true;const product=id;el('threeView').textContent='Loading 3D viewer…';GiftThree.load().then(()=>{loading3d=false;if(id!==product)return;ensureViewer();hooks.render()}).catch(e=>{loading3d=false;el('threeView').textContent=e.message;el('mockupStatus').textContent=e.message})}return}try{viewer=new ProductViewer(el('threeView'));viewer.update(id,faces,hooks.productColor(),printMode==='wrap'?wrapDesign:null);viewer.reset(face)}catch{el('threeView').textContent='3D is not supported here. You can still edit the front and back views.'}}
  function switchFace(next){if(['phone-case','bandana'].includes(id)&&next==='back')return;sync();face=next;mode='2d';hooks.write(current());ui();hooks.render()}
  function bind(api){hooks=api;
    el('printMode').addEventListener('change',()=>{sync();printMode=el('printMode').value;face='front';mode='2d';hooks.write(current());ui();hooks.render()});
    for(const [control,key,factor] of [['wrapFocusX','focusX',.01],['wrapFocusY','focusY',.01],['wrapOffset','offset',1]])el(control).addEventListener('input',()=>{wrapDesign.wrap[key]=Number(el(control).value)*factor;hooks.render()});
    const strip=el('wrapStrip');strip.tabIndex=0;strip.style.touchAction='none';strip.setAttribute('aria-label','Tumbler wrap; drag the image or use arrow keys to choose the visible area');let wrapDrag=null;
    strip.addEventListener('pointerdown',e=>{if(!wrapDesign.photo)return;wrapDrag={id:e.pointerId,x:e.clientX,y:e.clientY,focusX:wrapDesign.wrap.focusX,focusY:wrapDesign.wrap.focusY};strip.setPointerCapture(e.pointerId);e.preventDefault()});
    strip.addEventListener('pointermove',e=>{if(!wrapDrag||e.pointerId!==wrapDrag.id)return;const r=strip.getBoundingClientRect();wrapDesign.wrap.focusX=Math.max(0,Math.min(1,wrapDrag.focusX-(e.clientX-wrapDrag.x)/r.width));wrapDesign.wrap.focusY=Math.max(0,Math.min(1,wrapDrag.focusY-(e.clientY-wrapDrag.y)/r.height));hooks.render()});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])strip.addEventListener(event,()=>wrapDrag=null);
    strip.addEventListener('keydown',e=>{const keys={ArrowLeft:['focusX',.02],ArrowRight:['focusX',-.02],ArrowUp:['focusY',.02],ArrowDown:['focusY',-.02]};if(!wrapDesign.photo||!keys[e.key])return;const [key,step]=keys[e.key];wrapDesign.wrap[key]=Math.max(0,Math.min(1,wrapDesign.wrap[key]+step));e.preventDefault();hooks.render()});

    el('downloadStrip').addEventListener('click',()=>{sync();const a=document.createElement('a');a.download='goi-ghem-binh-264x156mm-preview.png';a.href=GiftWrap.texture(wrapDesign).toDataURL('image/png');a.click()});

    el('downloadPrintSize').addEventListener('click',()=>{sync();const data=GiftWrap.texture(wrapDesign).toDataURL('image/png'),svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="264mm" height="156mm" viewBox="0 0 264 156"><image width="264" height="156" preserveAspectRatio="none" xlink:href="'+data+'"/></svg>',url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'})),a=document.createElement('a');a.href=url;a.download='binh-264x156mm.svg';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)});
    // Activate view controls on touch release even after a captured canvas gesture.
    for(const button of document.querySelectorAll('[data-face],#view3d,#resetView,#viewTop,#viewBottom')){
      let start=null,lastTouch=-Infinity;
      button.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')start={x:e.clientX,y:e.clientY}});
      button.addEventListener('pointercancel',()=>start=null);
      button.addEventListener('pointerup',e=>{if(e.pointerType!=='touch'||!start)return;const tap=Math.hypot(e.clientX-start.x,e.clientY-start.y)<12;start=null;if(tap){e.preventDefault();lastTouch=performance.now();button.click()}});
      button.addEventListener('click',e=>{if(e.isTrusted&&performance.now()-lastTouch<600){e.preventDefault();e.stopImmediatePropagation()}},true);
    }
    document.querySelectorAll('[data-face]').forEach(b=>b.addEventListener('click',()=>switchFace(b.dataset.face)));
    el('view3d').addEventListener('click',()=>{sync();mode='3d';ui();ensureViewer();viewer?.update(id,faces,hooks.productColor(),printMode==='wrap'?wrapDesign:null);viewer?.reset(face)});
    el('resetView').addEventListener('click',()=>viewer?.reset(face));el('viewTop').addEventListener('click',()=>viewer?.pose('top'));el('viewBottom').addEventListener('click',()=>viewer?.pose('bottom'));
    el('showPrintArea').addEventListener('change',outline);
    el('imageScale').addEventListener('input',()=>{current().transform.scale=Number(el('imageScale').value)/100;clamp();hooks.render()});
    el('centerArtwork').addEventListener('click',()=>{current().transform.x=.5;current().transform.y=.5;clamp();hooks.render()});
    const c=el('editCanvas'),point=e=>{const r=c.getBoundingClientRect();return GiftMockup.inverse(id,(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)};
    c.addEventListener('pointerdown',e=>{const f=current();if(!f.photo||mode!=='2d'||printMode==='wrap')return;const p=point(e),corner=GiftMockup.imageCorners(f.photo,GiftMockup.ratio(id),f.transform)[2],handle=GiftMockup.map(id,Math.max(0,Math.min(1,corner[0])),Math.max(0,Math.min(1,corner[1]))),r=c.getBoundingClientRect(),near=Math.hypot((e.clientX-r.left)/r.width-handle[0],(e.clientY-r.top)/r.height-handle[1])<.045;
      if(!near&&!GiftMockup.imageHit(f.photo,GiftMockup.ratio(id),f.transform,p[0],p[1]))return;
      drag={p,start:{...f.transform},resize:near,pointer:e.pointerId};c.setPointerCapture(e.pointerId);e.preventDefault();
    });
    c.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.pointer)return;const p=point(e),t=current().transform;
      if(drag.resize){const startDistance=Math.hypot(drag.p[0]-drag.start.x,drag.p[1]-drag.start.y);t.scale=Math.max(.2,Math.min(3,drag.start.scale*Math.hypot(p[0]-drag.start.x,p[1]-drag.start.y)/Math.max(.01,startDistance)))}else{t.x=drag.start.x+p[0]-drag.p[0];t.y=drag.start.y+p[1]-drag.p[1]}
      clamp();hooks.render();
    });
    const end=()=>{drag=null};c.addEventListener('pointerup',end);c.addEventListener('pointercancel',end);c.addEventListener('lostpointercapture',end);
    c.addEventListener('keydown',e=>{const step=e.shiftKey ? .05 : .01,t=current().transform;if(!current().photo||printMode==='wrap')return;if(e.key==='ArrowLeft')t.x-=step;else if(e.key==='ArrowRight')t.x+=step;else if(e.key==='ArrowUp')t.y-=step;else if(e.key==='ArrowDown')t.y+=step;else return;e.preventDefault();clamp();hooks.render()});
  }
  function serialize(){sync();return Object.fromEntries(Object.entries(faces).map(([key,{photo,...f}])=>[key,JSON.parse(JSON.stringify(id==='bandana'&&key==='back'?{...f,name:'',message:'',image:'',originalId:null}:f))]))}
  async function restore(state){
 const decode=async f=>{const d={...blank(),...f,transform:{scale:.7,x:.5,y:.35,rotation:0,...f.transform},textTransform:GiftText.normalize(f.textTransform)};if(d.image){d.photo=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Could not read the draft image'));im.src=d.image})}else d.photo=null;return d};
 const front=await decode(state.faces.front),back=id==='bandana'?blank():await decode(state.faces.back),wrap=await decode(state.wrapDesign||{...blank(),wrap:{focusX:.5,focusY:.5,offset:0}});
 faces={front,back};wrapDesign=wrap;printMode=id==='tumbler'&&state.printMode==='wrap'?'wrap':'faces';face=!['phone-case','bandana'].includes(id)&&state.face==='back'?'back':'front';mode='2d';hooks.write(current());ui();hooks.render();
 }
 function snapshot(){sync();const {photo,...w}=wrapDesign;return {faces:serialize(),wrapDesign:JSON.parse(JSON.stringify(w)),printMode,face}}
 function previews(){sync();const previous=face,previousMode=mode,result={};try{for(const side of ['front','back']){face=side;mode='2d';hooks.write(current());hooks.render();if(el('previewCanvas').hidden)throw Error('The preview is not ready. Wait for the image to load before saving.');const c=document.createElement('canvas');c.width=c.height=360;c.getContext('2d').drawImage(el('previewCanvas'),0,0,360,360);result[side]=c.toDataURL('image/jpeg',.85)}return result}finally{face=previous;mode=previousMode;hooks.write(current());ui();hooks.render()}}
 function captureCart(){sync();hooks.render();const images=previews();return {faces:printMode==='wrap'?null:serialize(),wrapDesign:printMode==='wrap'?serializeWrapSnapshot():null,editorState:snapshot(),previews:images,mockup:images.front}}
 function serializeWrapSnapshot(){const {photo,...data}=wrapDesign;return JSON.parse(JSON.stringify(data))}

 return {captureCart,changeImageRotation(value){if(!current().photo||!Number.isFinite(value))return;current().transform.rotation=Math.max(-180,Math.min(180,value));hooks.render()},restore,snapshot,previews,bind,reset,updated,serialize,editText(side){sync();if(side&&!(id==='bandana'&&side==='back')&&printMode!=='wrap'&&side!==face){face=side;hooks.write(current())}current().textTransform=GiftText.normalize(current().textTransform);return current().textTransform},moveText(x,y){const t=current().textTransform=GiftText.normalize(current().textTransform);t.x=Math.max(0,Math.min(1,x));t.y=Math.max(0,Math.min(1,y));hooks.render()},changeText(key,value){current().textTransform=GiftText.normalize({...current().textTransform,[key]:value});hooks.render()},activateText(){sync();if(['mug','tumbler','keychain','frame'].includes(id)){mode='3d';ui();ensureViewer();viewer?.update(id,faces,hooks.productColor(),printMode==='wrap'?wrapDesign:null);viewer?.reset(face)}},renderReference(ctx){sync();ensureViewer();if(!viewer)return false;viewer.update(id,faces,hooks.productColor(),printMode==='wrap'?wrapDesign:null);viewer.snapshot(ctx,face);return true},get printMode(){return printMode},get wrap(){sync();return printMode==='wrap'?wrapDesign:null},serializeWrap(){sync();if(printMode!=='wrap')return null;const {photo,...data}=wrapDesign;return JSON.parse(JSON.stringify(data))},showWrap(){if(printMode==='wrap'){sync();mode='3d';ui();ensureViewer();viewer?.update(id,faces,hooks.productColor(),wrapDesign);viewer?.reset('front');el('preview').scrollIntoView({block:'start',behavior:'smooth'})}},get face(){return face},get mode(){return mode},get current(){return current()},get transform(){return current().transform},downloadCanvas(fallback){return mode==='3d'&&viewer?viewer.canvas:fallback}};
})();



