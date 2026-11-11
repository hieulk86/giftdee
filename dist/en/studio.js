'use strict';
// Move existing controls, preserving their IDs, values and editor bindings.
window.GiftStudio=(()=>{
  const $=id=>document.getElementById(id),form=$('customForm'),preview=form.querySelector('.preview-side'),old=form.querySelector('.custom-details');
  const make=(tag,cls,parent)=>{const n=document.createElement(tag);n.className=cls;if(parent)parent.append(n);return n};
  const header=make('div','studio-header');header.append($('customTitle'));
  const workspace=make('div','studio-workspace'),tools=make('div','studio-tools');
  const enlarge=make('button','preview-enlarge',preview);enlarge.id='enlargePreview';enlarge.type='button';enlarge.textContent='⛶ Enlarge';enlarge.setAttribute('aria-expanded','false');
  function expand(on){form.classList.toggle('preview-expanded',on);enlarge.textContent=on?'↙ Continue designing':'⛶ Enlarge';enlarge.setAttribute('aria-expanded',String(on));}
  enlarge.addEventListener('click',()=>expand(!form.classList.contains('preview-expanded')));
  $('customDialog').addEventListener('cancel',e=>{if(form.classList.contains('preview-expanded')){e.preventDefault();expand(false);enlarge.focus()}});
  const tabs=make('div','studio-tabs',tools);tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Design tools');
  const panels=make('div','studio-panels',tools),map={};
  for(const [id,label] of [['text','Text'],['image','Image'],['product','Product'],['size','Size guide']]){
    const button=make('button','',tabs);button.type='button';button.id='studio-tab-'+id;button.textContent=label;button.setAttribute('role','tab');button.setAttribute('aria-controls','studio-panel-'+id);
    const panel=make('section','studio-panel',panels);panel.id='studio-panel-'+id;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',button.id);map[id]={button,panel};
    button.addEventListener('click',()=>select(id));
    button.addEventListener('keydown',e=>{const keys=Object.keys(map).filter(k=>!map[k].button.hidden),i=keys.indexOf(id);let next;if(e.key==='ArrowRight')next=keys[(i+1)%keys.length];if(e.key==='ArrowLeft')next=keys[(i+keys.length-1)%keys.length];if(e.key==='Home')next=keys[0];if(e.key==='End')next=keys[keys.length-1];if(next){e.preventDefault();select(next);map[next].button.focus()}});
  }
  const label=id=>$(id).closest('label');
  map.text.panel.append(label('customName'),form.querySelector('.text-palette'),label('customFont'),$('fontSample'),label('customMessage'));
  map.image.panel.append(label('customImage'),$('removeImage'),$('printModeControl'),label('imageScale'));
  const actions=make('div','edit-actions',map.image.panel);actions.append($('centerArtwork'),label('showPrintArea'));
  const wrap=$('wrapTools'),fold=make('details','studio-fold');const summary=make('summary','',fold);summary.textContent='Print strip and reference download';
  fold.append(wrap.querySelector('.wrap-heading'),$('downloadPrintSize'),$('wrapStrip'),wrap.querySelector('.wrap-labels'),$('wrapImageInfo'),wrap.querySelector('small'));
  wrap.append(fold);map.image.panel.append(wrap);
  map.product.panel.append(form.querySelector('.variant-controls'),$('customDesc'));
  const specs=$('tumblerSpecs'),specFold=make('details','studio-fold'),specSummary=make('summary','',specFold);specSummary.textContent='Specifications and material';while(specs.firstChild)specFold.append(specs.firstChild);specs.append(specFold);map.product.panel.append(specs);
  const note=preview.querySelector('p:not([id])');if(note)map.product.panel.append(note);
  const footer=make('div','studio-footer');footer.append(form.querySelector('.purchase-row'),form.querySelector('[type=submit]'),$('customError'));
  preview.querySelector('.mockup-controls').remove();preview.querySelector('.eyebrow').remove();
  // Reserve a bounded grid cell for the canvas; controls retain their own rows.
  const stage=make('div','studio-preview-stage');
  $('preview').before(stage);stage.append($('preview'));
  preview.append($('mockupStatus'));workspace.append(preview,tools);old.remove();form.append(header,workspace,footer);
  const feeDetails=make('details','studio-mobile-fees',map.product.panel),feeSummary=make('summary','',feeDetails);feeSummary.textContent='Price and fee details';const feeNote=make('small');feeNote.id='modalFeeNote';const mobileFees=matchMedia('(max-width:700px)'),placeFees=()=>{feeDetails.hidden=!mobileFees.matches;if(mobileFees.matches)feeDetails.append(feeNote);else footer.insertBefore(feeNote,$('customError'))};mobileFees.addEventListener('change',placeFees);placeFees();
  function select(id){for(const [key,{button,panel}] of Object.entries(map)){const active=key===id;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;panel.hidden=!active}panels.scrollTop=0;}
  form.addEventListener('invalid',e=>{const panel=e.target.closest('.studio-panel');if(panel)select(panel.id.replace('studio-panel-',''))},true);
  select('text');
  return {select,reset(product){map.size.button.hidden=product!=='shirt'&&!StockApparel.profiles[product];form.classList.toggle('has-size-guide',product==='shirt'||!!StockApparel.profiles[product]);expand(false);select(product==='tumbler'?'image':'text');panels.scrollTop=0;form.querySelectorAll('details').forEach(d=>d.open=false)}};
})();

// Cross-sell the current print artwork, never the photographed product/mockup.
(()=>{
 const form=document.getElementById('customForm'),footer=form.querySelector('.studio-footer');
 const hint=document.createElement('div');hint.className='studio-upsell';
 const button=document.createElement('button');button.type='button';button.id='previewOtherProducts';button.className='studio-upsell-link';const question=document.createElement('span');question.className='studio-upsell-question';question.textContent='Want to see your design on other products?';button.append(question);
 const arrow=document.createElement('span');arrow.textContent='Preview on other products →';button.append(arrow);
 const status=document.createElement('p');status.id='upsellStatus';status.setAttribute('role','status');hint.append(button,status);const mobileUpsell=matchMedia('(max-width:700px)'),placeUpsell=()=>{(mobileUpsell.matches?form.querySelector('.studio-panels'):footer).append(hint)};mobileUpsell.addEventListener('change',placeUpsell);placeUpsell();
 let transferring=false;
 window.addEventListener('beforeunload',e=>{if(transferring){e.preventDefault();e.returnValue=''}});
 button.addEventListener('click',async()=>{
  if(transferring)return;
  status.textContent='';
  if(filePending||document.getElementById('imageEditDialog')?.open){status.textContent='Finish uploading or editing before viewing other products.';return}
  transferring=true;button.disabled=true;form.inert=true;
  try{
   await document.fonts.ready;
   await DraftManager.save();if(DraftManager.dirty)throw Error('Your draft is not saved yet. Keep this page open and try again.');
   const snapshot=GiftEditor.snapshot(),design=GiftEditor.current,id=selected.id;
   if(!design.image&&!design.name.trim()&&!design.message.trim())throw Error('Add an image or text before previewing on other products.');
   const canvas=snapshot.printMode==='wrap'?GiftWrap.texture(GiftEditor.wrap):GiftMockup.texture(id,design,design.photo,snapshot.face);
   const data=canvas.toDataURL('image/png');
   if(data.length>=6000000)throw Error('The design is too large to transfer. Reduce the image file size and try again.');
   const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Could not create the design image. Please try again.')),'image/png'));
   const originalId=await DeviceStore.original(new File([blob],'thiet-ke-cua-ban.png',{type:'image/png'}));
   const products=['mug','tote','keychain','phone-case','tumbler','hk-oversize'].filter(p=>p!==id&&PRODUCTS.some(x=>x.id===p&&!x.retired)).slice(0,3);
   const state={products,data,originalId,source:'editor-upsell',sourceProductId:id,sourceFace:snapshot.printMode==='wrap'?'wrap':snapshot.face,sourceOriginalId:design.originalId||null,sourceEditorState:snapshot,sourceItemId:DraftManager.editingId,created:Date.now()};
   await DeviceStore.put('studio','multi-preview',state);
   // Source draft remains in its own store/key; moving to preview does not add to cart.
   transferring=false;button.disabled=false;form.inert=false;location.href='/en/multi-preview.html';
  }catch(e){status.textContent=e.message||'Could not transfer the design. Your current draft is preserved.';transferring=false;button.disabled=false;form.inert=false;}
 });
 window.addEventListener('DOMContentLoaded',async()=>{
  if(new URLSearchParams(location.search).get('resumeDesign')!=='1')return;
  try{const state=await DeviceStore.get('studio','multi-preview');if(state?.source!=='editor-upsell'||!PRODUCTS.some(p=>p.id===state.sourceProductId&&!p.retired))throw Error('The original design could not be found.');
   const item=state.sourceItemId?cart.find(i=>i.id===state.sourceItemId):null;if(state.sourceItemId&&!item)throw Error('The original gift is no longer in the basket. Device drafts are preserved.');
   await openCustom(state.sourceProductId,item);const u=new URL(location.href);u.searchParams.delete('resumeDesign');history.replaceState(null,'',u);
  }catch(e){toast(e.message)}
 });
})();

