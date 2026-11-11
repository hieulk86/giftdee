# Gói Ghém — website quà tặng custom

## Bổ sung ốp điện thoại — Giftdee local 12/10/2026

Đã thêm `phone-case` vào nhóm Phụ kiện, ảnh đại diện có họa tiết demo và mockup trống cho thiết kế ảnh/chữ trên mặt ngoài. Giá mẫu 350.000đ theo mặc định Sếp đã yêu cầu; dòng máy, phôi, kích thước và vùng in thực tế chờ shop xác nhận. Có lựa chọn ốp trong studio AI hiện có; AI vẫn chưa kết nối.

Máy chủ thử thêm đúng SKU mới khi khởi động, giữ giá và dữ liệu đã lưu. Backend từ chối thiết kế phía không hỗ trợ và dòng máy ngoài danh mục. Không thay đổi website production/VPS. Bản local: http://127.0.0.1:4190/#shop.

Đã kiểm tra: `npm run check`, `node verify-phone-case.cjs`; migration dữ liệu thử giữ mọi giá cũ; giá mẫu/nhãn đúng, không tính phí hai mặt; không tạo đơn. Kiểm tra UI desktop và mobile 360/390 px không tràn ngang, tìm kiếm có/không dấu, bản nháp sau tải lại, thêm/sửa giỏ không trùng. Món QA đã xóa, giữ nguyên ba món có sẵn. Chưa kiểm thử in vật lý hoặc đặt đơn trả tiền thật. Ảnh QA: `qa-phone-case-desktop.png`, `qa-phone-case-360.png`, `qa-phone-case-390.png`, `qa-phone-case-catalog.png`.

Bản frontend tiếng Việt với danh mục 6 sản phẩm, tìm kiếm/lọc, chọn size theo sản phẩm, màu sản phẩm và số lượng; xem trước màu mô phỏng, tên/lời nhắn/ảnh, giỏ lưu trên thiết bị và tải phiếu yêu cầu JSON có ảnh đính kèm. Giao diện responsive.

## Chạy trên Windows

Mở PowerShell:

```powershell
cd 'D:\Noi dung da nen tang\gift-shop'
npm start
```

Mở http://127.0.0.1:4187. Dừng bằng Ctrl+C trong cửa sổ chạy server. Kiểm tra cú pháp bằng `npm run check`.

## Kiểm thử tự động

```powershell
npm install
npm test
```

`npm test` (`test/run.cjs`) tự bật server staging với dữ liệu tạm trên các cổng 4187, 4190 và 4198, chạy toàn bộ `verify-*.cjs` rồi tắt server. Không đụng vào dữ liệu `.staging/` thật, không tạo đơn hay thanh toán thật. Chạy một nhóm: `npm test -- shirt` (lọc theo tên file).

- Cần Playwright: dùng bản cài sẵn (`npm i -g playwright`) hoặc đặt `PLAYWRIGHT_MODULE` tới thư mục playwright. Mặc định chạy Chromium; dùng Edge: `$env:GIFTDEE_BROWSER_CHANNEL='msedge'`.
- Ảnh chụp QA ghi vào `output/` (đã gitignore).
- Hai bài gọi API OpenAI thật (`verify-openai-access.cjs`, `verify-openai-live.cjs`) không nằm trong `npm test`; chạy tay khi đã cấu hình khóa.
- Helper dùng chung ở `test/ui.cjs`: mở sản phẩm qua phân trang, mở tab studio chứa ô cần thao tác, đọc giỏ trong IndexedDB, nhập giá trong trang admin.

## Nội dung cần thay bằng dữ liệu thật

- Thương hiệu Gói Ghém là tên tạm. Danh mục, giá và ảnh là mẫu minh họa.
- Sửa sản phẩm trong `dist/app.js` (PRODUCTS), nội dung trong `dist/index.html`, giao diện trong `dist/style.css`.
- Ảnh tạo bằng công cụ imagegen tích hợp, prompt: bộ ly sứ, túi canvas, hộp quà và bộ ảnh catalog 6 ô đồng bộ xanh dương, ảnh studio, không thương hiệu; chi tiết tại `asset-prompts.md`.

## Giới hạn và bước đưa vào bán hàng

Chưa có backend nhận đơn, tài khoản, quản trị, tồn kho, tính phí vận chuyển hoặc thanh toán. Không có đơn thực nào được gửi. Phiếu JSON chỉ được tải về để trao đổi với cửa hàng. Giỏ dùng localStorage và có giới hạn dung lượng; ảnh cá nhân không tự tải lên máy chủ. Preview là bố cục minh họa, chưa phải mô phỏng kỹ thuật sản xuất. Màu phôi được mô phỏng từ ảnh catalog, size hiển thị trong cấu hình; chưa thể hiện tỷ lệ vật lý. Size, màu và giá theo size cần xác nhận bằng danh mục thật. Giỏ cũ được bổ sung size đầu tiên và màu gốc để tiếp tục sử dụng.

Để vận hành thật cần danh mục/giá/chất liệu xác nhận, thông tin liên hệ và chính sách, backend lưu đơn và ảnh có quyền truy cập, quản trị, xác thực, rồi tích hợp thanh toán qua tài khoản merchant của cửa hàng. Không đưa khóa bí mật vào frontend.

Có tool WebMCP nếu trình duyệt hỗ trợ: `stage_custom_gift_in_local_cart`, chỉ tạo cấu hình trong giỏ cục bộ. Việc đăng ký thực tế cần kiểm tra trên trình duyệt hỗ trợ API.

## Product print mockups
The preview composites customer artwork into six calibrated print surfaces on a blank product atlas. It preserves transparency, fits artwork without cropping, wraps text, transfers surface shading, and applies cylindrical mapping on mugs and tumblers. Customers can remove uploads, download a 720px PNG, and retain a 240px mockup thumbnail in their local cart and draft JSON. This is a 2D print simulation; physical print size and production color require approval.
Validation: `node verify-mockup.cjs` and `node verify-variants.cjs` (Edge, preview server at port 4187).

## Two-sided editor and 3D
Each side keeps its own image, text and normalized image transform (scale/x/y). Pointer drag, corner resize, keyboard arrows and a slider constrain the image to its calibrated print region. Rear photos include a separate mug position and a small frame backing print area clear of its stand. Uploads are optimized to WebP at 1200px for local cart capacity. Cart and request JSON include both faces and transforms; PNG export excludes editor guides.
Vendored Three.js r160 (MIT, dist/vendor/THREE-LICENSE.txt) renders actual cylindrical or box meshes for mug, tumbler, keychain and frame, with live front/back design textures. Drag/touch/arrow keys orbit the model, wheel zooms, reset restores the view. These are procedural shape approximations, not factory CAD models. Clothing and tote use two photographic sides. No server upload or order submission.
QA: node verify-editor.cjs covers scale, handle resize, bounded drag, face isolation, four 3D models, touch drag/rotation, persistence and mobile layout.

## Full-wrap tumbler
Tumbler defaults to a single 360-degree body print. Separate-face mode remains available and preserves independent drafts when switching. The wrap accepts PNG/JPEG/WebP up to 20MiB, center-crops without stretching to the demo 1.6:1 strip, and exposes crop focus and angular offset. A single 2048x1280 texture covers the entire tapered 3D cylinder, excluding the lid/base; both photographic sides sample the same texture by angle. The unrolled strip labels the back seam and front center and exports to PNG. These dimensions are for preview, not a manufacturing dieline.
Uploads optimize to at most 3072px then reduce further if needed to keep encoded images below 1.8M characters for browser storage. Cart/JSON retain printMode, wrapDesign, normalized crop focus and angular offset, without duplicating the image. Original upload files are not retained in the draft; a production workflow must collect the original separately.
Validation: node verify-wrap.cjs uses a real decodable PNG over 4MiB, checks mode isolation, wrap persistence, strip export, and front/back/3D/mobile views.

## Supplier reference, 10 October 2026
Measured inputs supplied by owner: total height 200mm, mouth diameter 84mm, base diameter 69mm; rectangular print 264mm wide by 156mm high. Owner confirmed lower edge 10mm above base; upper edge therefore 166mm. 264mm is interpreted as horizontal, consistent with the mouth circumference. Inox 316, ceramic lining, powder-coated exterior, heat-resistant plastic lid, stated 4–6h heat retention.
A shared measured procedural model now drives front/back snapshots, 3D and catalogue thumbnail. Cream latch lid, bronze body/foot, dark bottom pad and side wrist strap follow the supplied photographs. Body-to-lid junction at 166mm, outer lid 88mm and strap/latch details are estimates from photos, not verified CAD. The print shell is 156mm high and begins at 10mm. UV wrap is a visualization and does not solve physical conical die-line compensation.
Preview raster is 2112x1248px (exact 264:156 ratio). SVG export explicitly defines 264mm x156mm but embeds the preview raster; it is a reference, not a production-approved original. 300ppi guidance is approximately 3118x1843px. Spec revision and confirmed/estimated dimensions accompany new tumbler cart/JSON items. Legacy cart dimensions are preserved; unconfirmed volume choices no longer appear for new orders.
Validation: node verify-reference.cjs checks snapshots, strip aspect ratio, SVG mm dimensions and saved print specifications.

## Bản thử an toàn 11/10/2026 (chưa triển khai)

Chạy `npm run staging` để thử luồng nhận yêu cầu trên 127.0.0.1:4190. Đọc [báo cáo QA và hướng dẫn](QA-2026-10-11.md) trước khi thử; chỉ dùng dữ liệu giả. Website production vẫn ở bản 17.

### Phone model picker — 2026-10-12
- 339 reference models (54 Apple iPhone, 285 Samsung), generated by build-phone-models.cjs from official source snapshots in output/phone-model-sources.
- Brand and normalized model search preserve the selected variant. Stock/blank-case compatibility is unconfirmed; mockup remains generic. Regional/carrier variants may require shop confirmation.
- Existing price values are preserved; new variant overrides remain null. Local backend validates the selected model against the same catalog.
- Verified desktop and 360/390 px without horizontal overflow; selection, close/reopen, reload, cart add/edit and removal of QA item. No real orders or deployment.
- Related checks: npm run check; node verify-phone-case.cjs. Screenshots: qa-phone-models-desktop.png, qa-phone-models-360.png, qa-phone-models-390.png.


### Uploaded image rotation — 2026-10-12
- Shared image tab for all products: -180..180 degree slider, +/-90 buttons, reset. Rotation is separate from text and wrap seam offset; each face keeps its own value.
- 2D composite and 3D textures use the same rotation; wrap mode rotates the source image before cover cropping. Rotated outlines/hit testing and print-edge warnings follow image corners.
- Legacy designs default to zero. Draft/cart/order serialization retains rotation; server validates finite angles within range. Original uploads remain unchanged.
- Verified phone-case desktop, 360/390 px, reload and cart edit; wrap preview on tumbler. Other products share the same controls/render path, not each independently manually exercised.
- Tests: npm run check; node verify-image-rotation.cjs (fake order in isolated QA database); node verify-phone-print.cjs; node verify-phone-case.cjs. No production deployment or real order/payment.


### Local figurine preview with Blender — 2026-10-12
- Local-only TripoSR -> Blender pipeline at /figurine.html. Uses the existing 3d-tools Python/model and Blender 4.5.9, no paid API or outbound image upload. HF offline mode enabled.
- Image generation accepts only validated PNG/JPEG/WebP and requires image-use confirmation; 1 active job, idempotent request key, persistent SQLite job record, private owner-scoped preview files. Interrupted jobs become retryable errors after restart.
- Outputs: coloured mesh preview, Blender-rendered PNG, GLB and private .blend file. Preview uses a sample height of 100mm. --preview-only prevents STL export; production STL/payment/approval flow is still unconnected.
- Style/body/framing/notes are reference requirements only, not model conditioning. TripoSR is single-image reconstruction and may lose likeness/backside detail. Blender does not repair inaccurate AI anatomy automatically.
- Verified real sample end-to-end: 43034 vertices/86064 triangles. Also ran the existing Dog photo on the page; generated but likeness/geometry still require review. No print approval implied.
- Tests: node verify-figurine-blender.cjs (isolated fake environment: invalid images, consent, busy, duplicate, private access, actual pipeline, no STL); npm run check. Desktop/360/390 UI, keyboard rotation, reload restore. Screenshots qa-figurine-blender-*.png.


### Ready-made design Shop — 2026-10-12
- /shop.html adds 17 ready design/product combinations across clothing, accessories, drinkware, engraved gifts and keepsakes. Existing custom catalogue remains available through /#shop, including figurines.
- Generated artwork and simulation covers live in assets/ready-shop; build-ready-shop.cjs rebuilds the page and manifest from current shared storefront markup.
- Ready draft keys use ready:template-id; custom product drafts and cart drafts keep their original keys. Original artwork is stored with the same DeviceStore asset flow for checkout. Existing variants/prices/cart/checkout are reused; no stock availability is asserted.
- Verified accent-insensitive search, category filters, size selection, artwork preview, cart add/edit, and custom-vs-ready draft separation (old purple flower remains in custom draft; orange Shop flower persists independently). Removed only the added test item.
- Desktop and 360/390 px verified without horizontal overflow. node verify-ready-shop.cjs checks all 17 source mappings/assets/quotes with unchanged prices in an isolated test server; npm run check passes. No real orders or deployment.


### Fixed-design Shop purchase flow — 2026-10-12
- shop.html now loads ready-purchase.js: dedicated product description/preview/variant/quantity dialog; no file upload, text entry, font, crop, scaling or rotation tools. Card CTA is Thêm vào giỏ quà. Studio remains separate.
- 24 demo products/templates, with flowers, sun/waves, hearts, coffee, paws, cat, mountain, moon, stripes and star motifs. Artwork is versioned (v2) in ready-catalog.json with original PNG and simulated product covers.
- Fixed designs enter the existing cart/checkout with original artwork, both preview faces, template identity/version and variant selections. Ready cart editing changes variants/quantity only, including when opened from the custom studio (redirects to Shop). Existing custom cart edits redirect to studio.
- Server validates template/product/version, original artwork checksum and fixed image position; modified artwork, unknown template or changed rotation are rejected. A QA fake order confirms template/version and exact original survive save.
- Checks: verify-ready-shop.cjs (all 24 plus tamper tests/fake isolated order), verify-phone-print.cjs, verify-image-rotation.cjs, npm run check. Desktop and 360/390 mobile; no visible file/text editing fields; add/reload/edit updates same cart item. Removed only QA item; existing cart retained. No deployment or real payments.


### Catalog pagination — 2026-10-12
- Homepage and ready Shop use shared CatalogPager: 8 items per desktop page, 4 at widths <=700px. Numbered pages, Previous/Next disabled at boundaries, current-page ARIA and visible item-range summary.
- Search/category changes reset to page 1; price refresh preserves page. Changing breakpoint keeps the first visible item group in view. No results hides pagination.
- UI verified all 18 home products and all 24 Shop templates exactly once across desktop pages; category/search resets, zero results, 360/390 layouts, keyboard controls and custom editor image rotation. No cart/order changes.
- During implementation an accidental index write was recovered from the deployment archive, with later phone/image/Shop/pet script and navigation changes reapplied and UI verified. Current verified copy stored in .staging/index-pagination-verified.html. No production deploy.

