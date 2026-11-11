(()=>{'use strict';
 if(document.getElementById('giftdeeZaloChat'))return;
 const style=document.createElement('style');style.textContent=`
 .giftdee-zalo-chat{position:fixed;right:20px;bottom:calc(20px + env(safe-area-inset-bottom,0px));z-index:40;display:inline-flex;align-items:center;justify-content:center;gap:8px;box-sizing:border-box;min-height:44px;padding:10px 16px;border:1px solid #fff;border-radius:999px;background:#0068ff;color:#fff!important;font:600 14px/1.4 Arial,sans-serif;text-decoration:none!important;box-shadow:0 4px 16px #00387029;max-width:calc(100vw - 32px);touch-action:manipulation}
 .giftdee-zalo-chat svg{display:block;width:24px;height:24px;flex:none}
 .giftdee-zalo-chat:hover{background:#0055d4}
 .giftdee-zalo-chat:focus-visible{outline:3px solid #ff650a;outline-offset:3px}
 body:has(dialog[open]) .giftdee-zalo-chat{display:none}
 @media(max-width:700px){.giftdee-zalo-chat{right:12px;bottom:calc(16px + env(safe-area-inset-bottom,0px));padding:9px 13px;font-size:13px}body:has(.mobile-create) .giftdee-zalo-chat{bottom:calc(84px + env(safe-area-inset-bottom,0px))}}
 @media print{.giftdee-zalo-chat{display:none!important}}
 `;document.head.append(style);
 const link=document.createElement('a');link.id='giftdeeZaloChat';link.className='giftdee-zalo-chat';link.href='https://zalo.me/0935237932';link.target='_blank';link.rel='noopener noreferrer';link.setAttribute('aria-label','Chat with Giftdee on Zalo (opens a new tab)');link.title='Zalo Giftdee: 0935237932';
 link.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 11c0 4.4-3.6 8-8 8-1.3 0-2.5-.3-3.6-.8L4 20l1.5-4.1A7.9 7.9 0 0 1 4 11a8 8 0 0 1 16 0Z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9 8h6l-6 6h6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Chat Zalo</span>';
 document.body.append(link);
})();
