'use strict';
// Shared presentation only. Amounts always come from /api/config or the same server settings.
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.GiftPriceCore=factory()})(typeof globalThis==='object'?globalThis:this,()=>({
 money(n){return n==null?'Quote required':GiftLocale.money(n)},
 feeNote(config){return !config?'Loading personalisation fee…':config.fees.custom==null?'Personalisation fee: to be confirmed':'+ '+this.money(config.fees.custom)+' personalisation fee / item'}
}));
