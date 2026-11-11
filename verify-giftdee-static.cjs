const fs = require('fs'),
  sharp = require('sharp');
(async () => {
  const ref = 'C:/Users/Admin/Desktop/Mr shin/K2/Giftdee/Giftdee_ Gửi trao tâm ý-1.png',
    mobile = 'C:/Users/Admin/Desktop/Mr shin/K2/Giftdee/Giftdee_ Quà tặng cá nhân hóa-2.png';
  let a = await sharp(ref).extract({ left: 0, top: 0, width: 829, height: 541 }).resize(720, 470).png().toBuffer();
  let b = await sharp('qa-giftdee-final-desktop.jpg')
    .extract({ left: 0, top: 0, width: 1425, height: 810 })
    .resize(720, 405)
    .extend({ bottom: 65, background: '#fffbf4' })
    .png()
    .toBuffer();
  await sharp({ create: { width: 1440, height: 470, channels: 3, background: '#fffbf4' } })
    .composite([
      { input: a, left: 0, top: 0 },
      { input: b, left: 720, top: 0 },
    ])
    .png()
    .toFile('qa-giftdee-compare-desktop.png');
  a = await sharp(mobile).extract({ left: 74, top: 0, width: 670, height: 825 }).resize(390, 480).png().toBuffer();
  b = await sharp('qa-giftdee-final-390.jpg').extract({ left: 0, top: 0, width: 375, height: 520 }).resize(390, 520).png().toBuffer();
  await sharp({ create: { width: 780, height: 520, channels: 3, background: '#fffbf4' } })
    .composite([
      { input: a, left: 0, top: 0 },
      { input: b, left: 390, top: 0 },
    ])
    .png()
    .toFile('qa-giftdee-compare-mobile.png');
  const old = fs.readFileSync('.staging/ui-backup-2026-10-12/app.js', 'utf8'),
    now = fs.readFileSync('dist/app.js', 'utf8');
  const strip = (s) => s.replace(/^function renderProducts\(\).*$/m, '');
  if (strip(old) !== strip(now)) throw Error('Unexpected changes outside product rendering');
  for (const p of ['dist/ai.html', 'dist/orders.html', 'dist/admin.html', 'dist/payment.html', 'dist/index.html']) {
    const s = fs.readFileSync(p, 'utf8');
    if (!s.includes('giftdee.css') || !s.includes('Giftdee')) throw Error('Missing themed page ' + p);
  }
  console.log('PASS only renderProducts changed in app.js; 5 themed pages, retained storage key and product data.');
})();
