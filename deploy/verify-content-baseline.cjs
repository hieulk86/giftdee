const fs=require('node:fs'),assert=require('node:assert/strict');
const names=['app.js','ready-purchase.js','checkout.js','orders.html','index.html','shop.html','multi-preview.html'];
const tidy=s=>s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).join('\n');
for(const n of names){let local=fs.readFileSync('dist/'+n,'utf8'),live=fs.readFileSync('deploy/before-content-live/'+n,'utf8');
local=local.replace("window.GiftProductContent?.render(p.id,'customDesc');",'').replace("window.GiftProductContent?.render(t.id,'readyBuyDescription');",'');
live=live.replace(" const banner=document.createElement('div');banner.className='test-banner';banner.textContent='MÔI TRƯỜNG THỬ · Chỉ nhập dữ liệu giả · Không thu tiền, không gửi tin nhắn khách';document.body.prepend(banner);",'').replace('<div class="test-banner">MÔI TRƯỜNG THỬ · Dữ liệu giả · Không thu tiền hoặc gửi tin nhắn</div>','');
local=local.replace('<link rel="stylesheet" href="/content-pages.css"><script src="/product-content.js" defer></script>','').replace('<nav class="legal-links" aria-label="Cẩm nang và sản phẩm"><a href="/cam-nang.html">Cẩm nang chọn quà</a><a href="/san-pham.html">Tìm hiểu sản phẩm</a></nav>','');
assert.equal(tidy(local),tidy(live),'Unexpected differences in '+n);console.log('EXPECTED_DIFF_ONLY',n);
}
