'use strict';
// New figurine requests use person reference photos, not a print on a toy's shirt.
(()=>{const previous=openCustom;openCustom=async function(id,item){if(id!=='figurine-3d'||item)return previous(id,item);await DraftManager.save();if(DraftManager.dirty){toast('Your draft is not saved yet. Keep this page open and try again.');return}location.href='/en/figurine.html'};})();
