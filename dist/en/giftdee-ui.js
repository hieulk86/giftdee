'use strict';
(()=>{
 // These bindings reuse the existing catalogue, chooser and persistence controls.
 const search=document.getElementById('search');
 const headerSearch=document.getElementById('headerSearch');
 headerSearch?.addEventListener('input',()=>{search.value=headerSearch.value;search.dispatchEvent(new Event('input',{bubbles:true}))});
 headerSearch?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();search.scrollIntoView({block:'center',behavior:'smooth'});search.focus({preventScroll:true})}});
 search?.addEventListener('input',()=>{if(headerSearch)headerSearch.value=search.value});
 document.getElementById('focusSearch')?.addEventListener('click',()=>{search?.scrollIntoView({block:'center',behavior:'smooth'});search?.focus({preventScroll:true})});
 const chooser=document.querySelector('.gift-chooser'),slot=document.getElementById('recipientChooser');if(chooser&&slot)slot.append(chooser);
 const recipient=document.getElementById('giftRecipient');
 const sync=()=>document.querySelectorAll('[data-recipient]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.recipient===recipient?.value)));
 for(const button of document.querySelectorAll('[data-recipient]'))button.addEventListener('click',()=>{if(!recipient)return;recipient.value=button.dataset.recipient;recipient.dispatchEvent(new Event('change',{bubbles:true}));sync();chooser?.scrollIntoView({block:'center',behavior:'smooth'})});
 recipient?.addEventListener('change',sync);
 for(const link of document.querySelectorAll('.mobile-menu a'))link.addEventListener('click',()=>{link.closest('details').open=false});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')for(const menu of document.querySelectorAll('.mobile-menu[open]')){menu.open=false;menu.querySelector('summary').focus()}});
 document.querySelector('#supportCopy')?.closest('section')?.setAttribute('id','support');
})();

for(const menu of document.querySelectorAll('.mobile-menu')){const trigger=menu.querySelector('summary');menu.addEventListener('toggle',()=>trigger.setAttribute('aria-expanded',String(menu.open)))}

window.addEventListener('scroll',()=>document.querySelector('body>.giftdee-header')?.classList.toggle('is-scrolled',scrollY>40),{passive:true});

for(const input of document.querySelectorAll('input[name=color]')){const name=textColorName(input.value);input.setAttribute('aria-label',name);input.closest('label')?.setAttribute('title',name)}

window.addEventListener('load',()=>{const id=new URLSearchParams(location.search).get('design');if(id&&PRODUCTS.some(p=>p.id===id&&!p.retired))openCustom(id).catch(e=>toast(e.message))},{once:true});
