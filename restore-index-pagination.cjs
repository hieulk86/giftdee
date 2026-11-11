const fs=require('node:fs'),{execFileSync}=require('node:child_process');
let html=execFileSync('tar',['-xOzf','deploy/giftdee-2026-10-12.tar.gz','dist/index.html'],{encoding:'utf8'});
for(const [anchor,insertion] of [
 ['<script src="new-products.js" defer></script>','<script src="phone-models.js" defer></script>'],
 ['<script src="app.js" defer></script>','<script src="catalog-pagination.js" defer></script>'],
 ['<script src="checkout.js" defer></script>','<script src="phone-model-picker.js" defer></script>']])html=html.replace(anchor,insertion+anchor);
html=html.replace('<script src="text-controls.js" defer></script>','<script src="text-controls.js" defer></script><script src="image-controls.js" defer></script>');
html=html.replace('<script src="ai-handoff.js" defer></script>','<script src="ai-handoff.js" defer></script><script src="figurine-entry.js" defer></script><script src="ready-cart-lock.js" defer></script>');
html=html.replaceAll('<a href="/#shop">Quà tặng</a>','<a href="/shop.html">Shop mẫu có sẵn</a><a href="/#shop">Tự thiết kế</a>');
html=html.replace('</div><div id="recipientChooser">','<button type="button" class="recipient-card" data-recipient="pet" aria-pressed="false"><img src="assets/giftdee/pets.png" alt="" loading="lazy" width="190" height="150"><span>Thú cưng</span><img class="recipient-arrow" src="assets/giftdee/arrow.png" alt="" width="18" height="18"></button></div><div id="recipientChooser">');
html=html.replace('<p class="catalog-note">Giá mẫu','<p class="catalog-note">Ảnh sản phẩm có họa tiết là mockup demo AI, giúp bạn hình dung cách cá nhân hóa; không phải ảnh thành phẩm thực tế. Giá mẫu');
if(!html.includes('id="customForm"')||!html.includes('data-recipient="pet"'))throw Error('Restore validation failed');
fs.writeFileSync('dist/index.html',html);
console.log('Restored Giftdee layout with phone models, image rotation, ready Shop/cart lock, pet recipient and pagination scripts.');
