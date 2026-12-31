# Changelog — FE_PetCare

Tệp này ghi nhận toàn bộ các thay đổi được chỉnh sửa trên **Frontend (`FE_PetCare`)** để đồng bộ với Backend (`BE_PetCare`), giữ đúng các quy tắc nghiệp vụ của hệ thống và phục vụ theo dõi cho các bản cập nhật về sau.

Quy ước ghi log theo chuẩn [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Khi có thay đổi mới trong tương lai, thêm mục mới ngay dưới phần **[Unreleased]** theo nhóm: `Added`, `Changed`, `Fixed`, `Removed`, `Dependencies`.

---

## [Unreleased]

### Added
- *(Ghi các tính năng / component / route mới thêm vào FE)*

### Changed
- *(Ghi các thay đổi hành vi, giao diện, API contract hoặc store)*

### Fixed
- *(Ghi các lỗi đã sửa ở FE hoặc đồng bộ dữ liệu BE <-> FE)*

---

## [2026-12-31] Nâng cấp Chat kiểu Messenger, đính kèm đơn hàng 7 ngày và ảnh/video 10MB cho Chat & Đánh giá

### Added
- **`src/common/components/shared/MediaAttachmentGrid.tsx`** (export tại `src/common/components/shared/index.ts`):
  - Component hiển thị lưới ảnh và video đính kèm (hỗ trợ phát video inline `<video controls>` và mở lightbox phóng to ảnh/video) dùng chung cho cả tin nhắn chat và đánh giá sản phẩm/dịch vụ.
- **`src/features/support-chat/ChatOrderCard.tsx` & `RecentOrderPicker.tsx`**:
  - Cho phép khách hàng chọn và gửi kèm đơn hàng đã mua trong vòng **7 ngày gần nhất** vào tin nhắn hỗ trợ (`GET /api/support-chat/customer/recent-orders`); hiển thị thẻ đơn hàng trực quan có thể nhấp để tra cứu nhanh ở cả giao diện khách hàng và nhân viên/admin.
- **Upload ảnh/video 10MB qua Cloudflare R2** (`src/common/constants/apiEndpoints.ts`, `src/services/media.service.ts`, `src/common/utils/imageUrl.ts`):
  - Thêm `API_ENDPOINTS.MEDIA`, `mediaService.uploadUserMediaToR2` và `validateUserMediaFile` hỗ trợ tải trực tiếp ảnh (`JPG, PNG, WEBP, GIF, AVIF`) và video (`MP4, WEBM, MOV`) tối đa **10MB** cho thư mục `chat` và `reviews`, kèm thanh tiến trình tải lên.

### Changed
- **Giao diện chat kiểu Messenger 2 phía so le** (`src/features/support-chat/ChatTranscript.tsx`, `supportChatApi.ts`, `FloatingSupportChat.tsx`):
  - Hiển thị tin nhắn so le 2 bên (phía mình bên phải màu xanh dương `#1A73E8` chữ trắng, phía đối diện bên trái màu xám nhạt `#F0F2F5` kèm avatar và nhãn người gửi), hỗ trợ gửi tin nhắn chỉ có ảnh/video hoặc thẻ đơn hàng, nhấn `Enter` để gửi nhanh và tự đóng khung chat nổi khi chuyển trang sang đơn hàng.
- **Đánh giá sản phẩm & dịch vụ kèm ảnh/video** (`src/common/types/catalog.types.ts`, `src/services/catalog.service.ts`, `src/features/account/components/OrderItemReviewModal.tsx`, `src/features/catalog/components/ReviewsSection.tsx`, `src/features/account/pages/AccountOrdersPage.tsx`):
  - Bổ sung chọn/tải tối đa 5 ảnh hoặc video (tối đa **10MB/tệp**) khi tạo mới hoặc chỉnh sửa đánh giá trong `OrderItemReviewModal`, đồng thời hiển thị ảnh/video đánh giá trên trang chi tiết sản phẩm/dịch vụ (`ReviewsSection`).
  - Hỗ trợ đọc tham số `?q=` trong `AccountOrdersPage` để lọc thẳng tới đơn hàng vừa bấm từ khung chat.
- **Thiết kế lại Đơn hàng của tôi & nút quay lại trang trước** (`src/common/types/order.types.ts`, `src/features/account/pages/AccountOrdersPage.tsx`, `src/features/support-chat/SupportInboxPage.tsx`, `src/features/dashboard/orders/OrdersPage.tsx`):
  - Cải tiến giao diện thẻ đơn hàng trên `AccountOrdersPage` rõ ràng, hiện đại hơn: hiển thị ảnh thumbnail sản phẩm & dịch vụ, trạng thái thanh toán/giao hàng, thông tin thú cưng/chi nhánh/khung giờ, tóm tắt giảm giá/phí ship và cho phép tìm theo cả mã đơn lẫn tên sản phẩm/dịch vụ.
  - Bấm trực tiếp vào ảnh hoặc tên sản phẩm/dịch vụ trong đơn sẽ chuyển thẳng sang trang chi tiết (`/san-pham/:slug` hoặc `/dich-vu/:slug`).
  - Đổi liên kết `Về cổng Check-in` trong `SupportInboxPage` và `Check-in QR` trong `OrdersPage` (chế độ đơn tại quầy) thành nút `Quay lại trang trước` (`navigate(-1)` có fallback về `/tai-khoan`).

---

## [2026-12-31] Tinh gọn giao diện Nhân viên & Admin và bật chế độ chỉ xem cửa hàng

### Added
- **`src/common/utils/roleAccess.ts`** (export tại `src/common/utils/index.ts`):
  - Thêm các helper phân quyền nội bộ (`isInternalRole`, `canAccessStaffCheckin`, `canAccessAdminDashboard`, `getInternalRoleLabel`) áp dụng nhất quán cho `STAFF`, `ADMIN` và `ANALYTICS_VIEWER`.

### Changed
- **Điều hướng & Tài khoản nội bộ** (`Header.tsx`, `Footer.tsx`, `AccountLayout.tsx`, `AccountProfilePage.tsx`, `auth.store.ts`, `LoginPage.tsx`):
  - Ẩn hoàn toàn nút **Giỏ hàng** và mục **Đặt lịch** khỏi `Header`/`Footer` đối với tài khoản nội bộ; không nạp giỏ hàng khi đăng nhập `STAFF`/`ADMIN`/`ANALYTICS_VIEWER`.
  - Ẩn 2 dòng **Cổng Check-in QR (Nhân viên)** và **Quản trị & Thống kê** dưới `Footer` đối với khách truy cập & tài khoản khách hàng (chỉ hiển thị đúng cho `STAFF`/`ADMIN`/`ANALYTICS_VIEWER`), đồng thời đổi Hotline thành liên kết gọi trực tiếp `tel:0931204503`.
  - Tinh gọn menu tài khoản và sidebar `AccountLayout`: **Nhân viên (`STAFF`)** chỉ hiển thị **Hồ sơ & Bảo mật**, **Cổng Check-in QR Quầy**, **Quản lý đơn tại quầy**, **Chat hỗ trợ & Chăm sóc khách hàng** và **Đăng xuất**; **Quản trị viên (`ADMIN`)** có thêm **Bảng điều khiển Admin**; bỏ 2 nút phụ trong thẻ `StaffCheckinPage` để gom gọn toàn bộ vào điều hướng bên ngoài; tự động chuyển về `/tai-khoan` nếu truy cập trực tiếp các tab khách hàng (`/tai-khoan/don-hang`, `/lich-hen`, `/thu-cung`, `/thong-bao`, `/tin-nhan`, `/affiliate`).
  - Ẩn thẻ tùy chọn email nhắc lịch tiêm phòng/ưu đãi dành cho khách hàng trên `AccountProfilePage` khi là tài khoản nội bộ.
- **Chặn đặt mua & đặt lịch, giữ chế độ chỉ xem** (`RequireCustomerAuth.tsx`, `BookingPage.tsx`, `ProductCard.tsx`, `ProductDetailPage.tsx`, `ServiceCard.tsx`, `ServiceDetailPage.tsx`, `StoreLocatorPage.tsx`, `BranchDetailPage.tsx`, `CampaignLandingPage.tsx`, `CuratedCommerceSection.tsx`, `EditorialHero.tsx`, `BrandManifesto.tsx`, `FinalEditorialCta.tsx`, `NotFoundPage.tsx`):
  - Chặn truy cập trực tiếp `/gio-hang`, `/thanh-toan` và `/dat-lich` cho tài khoản nội bộ kèm thẻ điều hướng nhanh về khu vực nghiệp vụ.
  - Vô hiệu hóa (`disabled`) toàn bộ nút **Thêm vào giỏ**, chọn số lượng, **Đặt lịch** và **Đặt Combo** trên toàn bộ trang sản phẩm, dịch vụ, chi nhánh và trang chủ để Nhân viên/Admin chỉ xem thông tin.

---

## [2026-12-27] Rà soát và tối ưu toàn diện giao diện Mobile (Storefront, Tài khoản, Check-in QR & Admin)

### Changed
- **Nền tảng UI & Điều hướng** (`src/index.css`, `Input.tsx`, `Card.tsx`, `Modal.tsx`, `Header.tsx`, `Footer.tsx`):
  - Đặt cỡ chữ `text-base sm:text-sm` cho toàn bộ `<input>` và `<select>` trên mobile để ngăn Safari iOS tự động zoom khi chạm nhập liệu; thêm `-webkit-tap-highlight-color: transparent` và `overscroll-behavior-x: none`.
  - Tinh gọn padding `Card` (`p-4 sm:p-6`), nâng cấp `Modal` theo dạng bottom-sheet gọn trên mobile kèm thanh tiêu đề dính (`sticky`) khi cuộn biểu mẫu dài.
  - Gắn chấm đỏ báo thông báo chưa đọc trên nút menu hamburger mobile và bổ sung lối tắt trực tiếp (Thông báo, Đơn hàng, Lịch hẹn & Vé QR, Thú cưng) trong drawer di động của `Header`; căn dọc form đăng ký bản tin ở `Footer` trên màn nhỏ.
- **Luồng khách hàng & Đặt lịch / Thanh toán** (`AccountLayout.tsx`, `CartPage.tsx`, `CheckoutPage.tsx`, `BookingPage.tsx`, `ProductDetailPage.tsx`, `ServiceDetailPage.tsx`, `ProductListPage.tsx`, `StoreLocatorPage.tsx`, `BranchDetailPage.tsx`, `AccountOrdersPage.tsx`, `AccountBookingsPage.tsx`, `AccountNotificationsPage.tsx`, `AffiliatePage.tsx`):
  - Thay sidebar dọc chiếm màn hình bằng **thanh tab cuộn ngang gọn + thẻ hồ sơ ngắn** trên mobile trong `AccountLayout` (giữ nguyên sidebar dọc trên desktop).
  - Xếp gọn dòng sản phẩm/lịch hẹn trên `CartPage` để tên không bị cắt cụt, đồng thời bổ sung **thanh thanh toán dính đáy màn hình** (`safe-area-inset-bottom`) cho cả `CartPage`, `CheckoutPage` và `BookingPage`.
  - Chuyển các dải chip lọc danh mục/trạng thái dài sang vuốt ngang (`overflow-x-auto no-scrollbar`) trên mobile, chuẩn hóa lưới sản phẩm 2 cột trên `ServiceDetailPage`, tối ưu chiều cao bản đồ chi nhánh và cụm nút CTA chi tiết sản phẩm.
- **Cổng Check-in QR & Trang quản trị Admin** (`StaffCheckinPage.tsx`, `QrCameraScanner.tsx`, `AdminOverviewPage.tsx`, `AdminOrdersPage.tsx`, `AdminProductsPage.tsx`, `AdminServicesPage.tsx`, `AdminVouchersPage.tsx`, `AdminMarketingPage.tsx`):
  - Xếp icon phía trên nhãn ở 3 tab chế độ Check-in QR để không bị cắt chữ trên màn `360px` và dùng khung camera vuông `aspect-square` cho tư thế cầm dọc điện thoại.
  - Khắc phục lỗi viền chia `divide-y` trong lưới 2x2 KPI của `AdminOverviewPage` bằng `gap-px`, thu gọn các khối chỉ số sang lưới 2 cột trên mobile, cho các bộ lọc Admin cuộn ngang và tránh tràn URL ở `AdminMarketingPage`.

---

## [2026-12-26] Nâng cấp Cổng Check-in QR Nhân viên (Quét Camera & Tải ảnh QR)

### Added
- **`src/features/staff-checkin/utils/qrDecoder.ts`**:
  - Tiện ích giải mã QR cho cả khung hình video camera trực tiếp và tệp ảnh (`PNG`, `JPG`, `WebP`, `SVG`), ưu tiên `BarcodeDetector` gốc của trình duyệt và tự động fallback sang `jsqr` kèm viền trắng quiet-zone + quét đa tỷ lệ/cắt vùng cho ảnh chụp màn hình.
- **`src/features/staff-checkin/components/QrCameraScanner.tsx`**:
  - Component quét mã QR trực tiếp bằng camera (`getUserMedia`, ưu tiên camera sau trên di động, hỗ trợ đổi camera khi có nhiều thiết bị, khung ngắm trực quan, tự tạm dừng sau khi bắt mã để tránh quét lặp và tự tắt stream khi rời tab).
- **`src/features/staff-checkin/components/QrImageUploader.tsx`**:
  - Component tải ảnh mã QR (chọn file, kéo thả ảnh, hoặc dán nhanh bằng `Ctrl + V`), xem trước ảnh đã chọn và thông báo lỗi rõ ràng nếu ảnh không chứa mã QR hợp lệ.

### Changed
- **`src/features/staff-checkin/StaffCheckinPage.tsx`**, **`src/services/order.service.ts`**:
  - Nâng cấp cổng check-in với 3 chế độ (**Quét Camera** | **Tải ảnh QR** | **Nhập mã tay**), tự động gọi API xác thực ngay sau khi quét/giải mã, hiển thị chi tiết lịch hẹn (mã đơn, thú cưng, dịch vụ, chi nhánh, khung giờ) và lưu lịch sử quét gần nhất trong phiên làm việc.

### Dependencies
- Thêm `jsqr` (`^1.4.0`) vào `FE_PetCare/package.json`.

---

## [2026-12-26] Sửa lỗi mất focus trong Modal đổi mật khẩu & Hỗ trợ nhập số lượng bằng bàn phím

### Added
- **`src/common/components/shared/QuantityInput.tsx`** (xuất qua `src/common/components/shared/index.ts`):
  - Component bộ chọn số lượng tái sử dụng hỗ trợ vừa bấm nút `-`/`+` vừa gõ trực tiếp số từ bàn phím (`inputMode="numeric"`), chọn nhanh toàn bộ số khi focus, hỗ trợ `Enter` / `Escape` / `ArrowUp` / `ArrowDown`, tự chuẩn hóa khi xóa trống và tự giới hạn theo tồn kho / suất Flash Sale khả dụng kèm toast cảnh báo.

### Changed
- **`src/features/catalog/ProductDetailPage.tsx`**:
  - Thay bộ đếm số lượng chỉ đọc bằng `QuantityInput`; tự đồng bộ lại `quantity` nếu tồn kho khả dụng giảm sau khi thêm vào giỏ hàng.
- **`src/features/cart-checkout/CartPage.tsx`**:
  - Thay bộ đếm số lượng chỉ đọc bằng `QuantityInput` (giữ hành vi nút `-` ở mức 1 sẽ xóa khỏi giỏ, nhưng gõ/xóa trống trên bàn phím sẽ khôi phục về số hợp lệ để tránh xóa nhầm) và tính giới hạn theo `getPurchasableStock` (tính cả giới hạn suất Flash Sale và các dòng cùng sản phẩm trong giỏ).

### Fixed
- **`src/common/components/ui/Modal.tsx`**:
  - Lưu `onClose` qua `useRef` và rút gọn dependency của `useEffect` về `[open]` (kèm kiểm tra `!panelRef.current.contains(document.activeElement)` trước khi focus vào panel). Khắc phục triệt để lỗi con trỏ bị văng khỏi ô **Mật khẩu mới** / **Xác nhận mật khẩu mới** sau mỗi ký tự gõ trong modal đổi mật khẩu (và mọi `Modal` khác có state re-render khi nhập liệu).

---

## [2026-12-24] Luồng đánh giá xác thực mua hàng từ Đơn hàng (Đánh giá / Xem / Sửa / Xóa)

### Added
- **`src/features/account/components/OrderItemReviewModal.tsx`**:
  - Modal cho phép khách hàng gửi đánh giá mới (`POST /api/reviews`), xem lại đánh giá đã gửi, chỉnh sửa (`PUT /api/reviews/{id}`) và xóa (`DELETE /api/reviews/{id}`) trực tiếp từ từng sản phẩm/dịch vụ trong đơn hàng đã thanh toán/hoàn tất.

### Changed
- **`src/features/catalog/components/ReviewsSection.tsx`**:
  - Vô hiệu hóa ô nhập đánh giá trực tiếp trên trang chi tiết sản phẩm & dịch vụ; hiển thị thông báo hướng dẫn khách đã mua hàng vào trang **Đơn hàng của tôi** để đánh giá và quản lý nhận xét.
- **`src/features/account/pages/AccountOrdersPage.tsx`**:
  - Tải danh sách đánh giá của người dùng (`GET /api/reviews/me`); gắn nút **Đánh giá** cạnh từng sản phẩm & lịch hẹn trong đơn `PAID`/`COMPLETED`, tự chuyển thành **Xem đánh giá** (kèm Sửa/Xóa) sau khi đã đánh giá.
- **`src/common/constants/apiEndpoints.ts`**, **`src/common/types/catalog.types.ts`**, **`src/services/catalog.service.ts`**, **`src/common/constants/storageKeys.ts`**:
  - Bổ sung API `GET /reviews/me`, `PUT /reviews/{id}`, `DELETE /reviews/{id}` và truyền `orderId` khi tạo đánh giá.

---

## [2026-12-24] Khắc phục toàn bộ 9 lỗi từ Báo cáo kiểm thử (PC-01 → PC-09)

### Added
- **`src/common/utils/vietnameseSearch.ts`**:
  - Tiện ích tìm kiếm tiếng Việt không dấu (`normalizeVietnameseText`, `matchesVietnameseQuery`, hỗ trợ `đ/Đ → d`) dùng cho bộ lọc sản phẩm ở chế độ mock và trang quản trị kho.

### Changed
- **`src/common/utils/formatDate.ts`**, **`src/common/constants/storageKeys.ts`**, **`src/common/types/booking.types.ts`**:
  - Thêm helper định dạng thời lượng dịch vụ (`formatServiceDuration`, `isOvernightService`, `parseBranchClosingTime`, `addMinutesToTime`, `slotFitsBeforeClosing`), mốc kết thúc Flash Sale cố định theo khung 6 giờ giờ VN (`getNextFlashSaleDeadlineIso`), và key `STORAGE_KEYS.BOOKING_DRAFT`.
- **`src/features/booking/hooks/useBookingFlow.ts`**, **`src/features/booking/BookingPage.tsx`**, **`src/features/booking/components/TimeSlotGrid.tsx`**:
  - **PC-01:** Phân tách rõ **khung giờ tiếp nhận (check-in)** với **thời lượng dịch vụ dự kiến** (hiển thị `24 giờ / đêm (1 ngày)` cho Khách sạn và giờ dự kiến hoàn tất cho dịch vụ Spa/Thú y); tự khóa các khung giờ không đủ thời lượng trước giờ đóng cửa chi nhánh.
  - **PC-02:** Lưu bản nháp đặt lịch vào `sessionStorage` để tự khôi phục ngày, khung giờ, dịch vụ, tên thú cưng và ghi chú khi quay lại từ màn hình đăng nhập; hiển thị thông báo rõ cho phiên khách.
  - **PC-03:** Tự đồng bộ loài thú cưng (`CAT`/`DOG`) theo dịch vụ chuyên biệt khi người dùng chưa chỉnh tay hoặc chưa chọn hồ sơ thú cưng.
  - **PC-04:** Hiển thị toast cảnh báo + banner nêu rõ việc đổi dịch vụ đã bỏ ưu đãi Combo (chuyển sang giảm 10% mua kèm) kèm tạm tính mới và nút **Khôi phục gói Combo**.
  - **PC-09:** Bổ sung `aria-pressed`, `role="group"` và `aria-label` mô tả đầy đủ cho nút chọn ngày, khung giờ và thú cưng đã lưu.
- **`src/features/home/HomePage.tsx`**:
  - **PC-05:** Đếm ngược Flash Sale theo mốc cố định khung 6 giờ giờ VN (`getNextFlashSaleDeadlineIso`) thay vì reset về `05:59:59` sau mỗi lần tải lại trang.
- **`src/features/catalog/components/ReviewsSection.tsx`**:
  - **PC-07:** Ghi rõ sự khác biệt giữa điểm & lượt đánh giá tổng hợp tại hệ thống chi nhánh với số bình luận công khai trực tuyến để tránh mâu thuẫn khi chưa có bình luận online.
- **`src/common/constants/journal.ts`**:
  - **PC-08:** Thay liên kết 404 bằng bài viết dinh dưỡng đang hoạt động của Royal Canin Việt Nam (`https://www.royalcanin.com/vn/tailored-nutrition`).
- **`src/common/components/shared/ServiceCard.tsx`**, **`src/features/catalog/ServiceDetailPage.tsx`**, **`src/features/home/components/FeaturedServicesTrack.tsx`**:
  - Hiển thị đồng nhất thời lượng dịch vụ lưu trú `24 giờ / đêm` thay vì `1440 phút`.

---

## [2026-12-23] Upload ảnh trực tiếp lên Cloudflare R2 bằng Presigned PUT URL & R2 Public Domain

### Added
- **`src/common/utils/imageUrl.ts`**:
  - Thêm `resolveImageUrl`, `resolveAbsoluteImageUrl`, `isR2ObjectKey` ghép `VITE_R2_PUBLIC_URL` với R2 Object Key trả về từ Backend (`products/...`, `services/...`), đồng thời giữ tương thích ngược 100% với ảnh `/images/*.webp` và URL tuyệt đối.
- **`src/services/media.service.ts`**:
  - Gọi `POST /api/admin/media/presign` gửi metadata file (`fileName`, `contentType`, `fileSize`, `folder`), nhận `presignedUrl` + `objectKey`, sau đó upload nhị phân trực tiếp lên Cloudflare R2 qua `XMLHttpRequest` (`PUT`) kèm thanh tiến trình 0%–100%.
- **`src/features/admin-portal/components/R2ImageUploader.tsx`**:
  - Component kéo thả / chọn ảnh từ máy tính upload trực tiếp lên Cloudflare R2, xem trước ảnh tức thì, hiển thị badge `R2 Object Key` và giữ lựa chọn ảnh studio có sẵn làm fallback.

### Changed
- **`.env.example`**, **`.env`**, **`src/vite-env.d.ts`**:
  - Bổ sung biến môi trường `VITE_R2_PUBLIC_URL` cho Public Domain của Cloudflare R2.
- **`src/common/constants/apiEndpoints.ts`**, **`src/common/types/catalog.types.ts`**, **`src/common/types/admin.types.ts`**:
  - Bổ sung `ADMIN.MEDIA_PRESIGN`, `ADMIN.MEDIA_CONFIG` và trường `imageObjectKey` trong `Product`, `PetService`, `ProductUpsertPayload`, `ServiceUpsertPayload`.
- **`src/features/admin-portal/pages/AdminProductsPage.tsx`**, **`src/features/admin-portal/pages/AdminServicesPage.tsx`**:
  - Tích hợp `R2ImageUploader`, gửi `imageObjectKey` về Backend để xác minh (`HeadObject`) và lưu Object Key vào database.
- **Toàn bộ storefront & SEO (`ProductCard`, `ServiceCard`, `ProductDetailPage`, `ServiceDetailPage`, `CartPage`, `BookingPage`, `BranchDetailPage`, `CampaignLandingPage`, `CuratedCommerceSection`, `FeaturedServicesTrack`, `SeoHead`, `JsonLd`)**:
  - Áp dụng `resolveImageUrl` / `resolveAbsoluteImageUrl` để ghép `VITE_R2_PUBLIC_URL` + Object Key thành Public Image URL khi hiển thị ảnh và xuất thẻ `og:image` / Schema.org JSON-LD.

---

## [2026-12-21] Đồng bộ giá Combo, API Đánh giá/Bản tin, Hồ sơ/Thông báo/Giỏ hàng, Bản đồ & Dọn dẹp

### Added
- **`src/features/catalog/components/ReviewsSection.tsx`**:
  - Component xem và gửi đánh giá thực tế (`GET/POST /api/reviews`) dùng chung cho cả trang chi tiết Sản phẩm và Dịch vụ (`ServiceDetailPage`), chỉ hiển thị đánh giá thật khi `USE_MOCK=false` (loại bỏ hoàn toàn đánh giá mẫu `SAMPLE_REVIEWS` ở chế độ API thật).
- **`src/common/utils/authStorage.ts`**:
  - Gom helper đọc thông tin người dùng từ `localStorage` (`getStoredAuthUser`) dùng chung cho `tracker.ts`, `auth.service.ts`, `notification.service.ts`, `order.service.ts`.

### Changed
- **`src/common/constants/apiEndpoints.ts`**, **`src/services/catalog.service.ts`**, **`src/services/notification.service.ts`**, **`src/common/components/layout/Footer.tsx`**:
  - Bổ sung endpoint `ADMIN.EVENTS` (`/admin/events`), `CATALOG.REVIEWS` (`/reviews`), `NEWSLETTER.SUBSCRIBE` (`/newsletter/subscribe`).
  - Kết nối form đăng ký nhận tin ở Footer với `POST /api/newsletter/subscribe` thay vì chỉ hiện toast giả cục bộ.
- **`src/features/admin-portal/pages/AdminMarketingPage.tsx`** & **`src/services/admin.service.ts`**:
  - Loại bỏ việc đọc/xóa trực tiếp `localStorage` mock (`STORAGE_KEYS.MOCK_EVENTS`); chuyển sang gọi `GET/DELETE /admin/events` qua React Query.
- **`src/app/Providers.tsx`**, **`src/services/auth.service.ts`**, **`src/features/account/pages/AccountProfilePage.tsx`**:
  - Đồng bộ hồ sơ người dùng mới nhất từ `GET /api/auth/me` khi khởi chạy ứng dụng; bổ sung 2 công tắc tùy chọn nhận email (`notifyVaccineEmail`, `notifyPromoEmail`) trong trang Hồ sơ.
- **`src/common/components/layout/Header.tsx`** & **`src/features/account/pages/AccountNotificationsPage.tsx`**:
  - Tự động làm mới danh sách thông báo (`staleTime: 15s`, `refetchInterval: 60s`).
- **`src/stores/cart.store.ts`** & **`src/features/cart-checkout/CartPage.tsx`**:
  - Bỏ mặc định cứng `pickupBranchId: 'br_q1'`; mở rộng `syncCartWithCatalog` đồng bộ cả giá & thông tin dịch vụ bên cạnh sản phẩm.
- **`scripts/generate-sitemap.mjs`**, **`src/common/utils/haversine.ts`**, **`src/features/branches/StoreLocatorPage.tsx`**, **`src/features/branches/BranchDetailPage.tsx`**:
  - `generate-sitemap.mjs` tự đọc `.env`, ưu tiên lấy slug thật từ Backend API (fallback về mocks nếu BE chưa chạy) và đồng bộ `Sitemap:` trong `dist/robots.txt`.
  - Chuẩn hóa URL nhúng Google Maps bằng tọa độ `lat,lng`, bỏ hardcode `selectedId = 'br_q1'` ở `StoreLocatorPage`, và nhúng bản đồ trực tiếp trên `BranchDetailPage`.
- **`src/common/utils/sessionCleanup.ts`**:
  - Xóa thêm cache `['admin-tracking-events']` khi đăng xuất.

### Fixed
- **`src/common/utils/discount.ts`**, **`src/features/cart-checkout/CartPage.tsx`**, **`src/features/cart-checkout/CheckoutPage.tsx`**:
  - Gỡ fallback mặc định sang `MOCK_COMBOS` trong `calculateCartTotals`, fetch danh sách Combo thật từ `catalogService.getCombos()` tại cả `CartPage` và `CheckoutPage`.
  - Bổ sung helper `getPurchasableStock(product)` giới hạn số lượng thêm vào giỏ theo `min(stock, flashSaleLimit - flashSaleSold)` tại `ProductCard`, `ProductDetailPage`, `CartPage`, `useBookingFlow`, `AccountOrdersPage` và `cart.store.ts`.
- **`src/features/admin-portal/pages/AdminProductsPage.tsx`**, **`src/features/admin-portal/pages/AdminServicesPage.tsx`**, **`src/features/admin-portal/pages/AdminVouchersPage.tsx`**:
  - Bổ sung trường `flashSaleLimit` khi sửa sản phẩm Flash Sale và `reminderCycleDays` khi sửa dịch vụ (tránh xóa nhầm chu kỳ nhắc lịch); bổ sung `onError` toast khi xóa/bật-tắt voucher gặp `409 Conflict`.
- **`src/features/booking/hooks/useBookingFlow.ts`** & **`src/features/booking/components/TimeSlotGrid.tsx`**:
  - Khắc phục race condition tự tick sản phẩm Combo khi `crossSellProducts` tải chậm hơn `branches`/`combos`; hiển thị chính xác nhãn `"Đã qua giờ"` từ cờ `isPast`.
- **`src/app/Providers.tsx`**, **`src/features/account/pages/AccountOrdersPage.tsx`**, **`src/features/account/pages/AccountBookingsPage.tsx`**, **`src/lib/apiClient.ts`**:
  - Gắn `user?.id` vào query key `['my-orders', user?.id]` và tự xóa cache React Query khi đổi tài khoản trực tiếp không qua Đăng xuất.
  - Sửa `apiClient.ts` không bắn nhầm toast `"Phiên đăng nhập đã hết hạn"` khi gõ sai mật khẩu (`401`) ở `/auth/login`.
- **Dọn dẹp (`src/mocks/combos.mock.ts`, `src/services/affiliate.service.ts`, `src/vite-env.d.ts`, `.env.example`)**:
  - Loại bỏ interface trùng `MockVoucherRule`, nhánh điều kiện dư trong `affiliate.service.ts` và biến env không sử dụng `VITE_GA4_MEASUREMENT_ID`.

---

## [2026-12-19] Lưu giỏ hàng riêng theo từng tài khoản khi đăng xuất / đăng nhập lại

### Changed
- **`src/stores/cart.store.ts`**:
  - Bổ sung lưu trữ tách biệt theo từng người dùng (`activeUserId`, `cartsByUser: Record<string, UserCartSnapshot>`) cùng 2 action `loadUserCart(userId)` và `detachUserCart()`.
  - `clearCart()` chỉ xóa giỏ hàng của người dùng hiện tại (dùng khi hoàn tất thanh toán), tránh làm mất giỏ khi đăng xuất.
- **`src/stores/auth.store.ts`**:
  - Tự động gọi `loadUserCart(user.id)` trong `setAuth` và `detachUserCart()` trong `logout`.
- **`src/common/utils/sessionCleanup.ts`**:
  - Chuyển `performLogoutCleanup` từ `clearCart()` sang `detachUserCart()`: khi đăng xuất giỏ hàng hiển thị về `0` (cách ly hoàn toàn giữa khách vãng lai & các tài khoản khác nhau), nhưng khi đăng nhập lại đúng tài khoản cũ giỏ hàng sẽ được khôi phục nguyên vẹn.
- **`src/app/Providers.tsx`**:
  - Đồng bộ trạng thái giỏ hàng theo `userId`/`accessToken` khi tải lại trang (`F5`), đảm bảo khách vãng lai luôn có giỏ trống và người dùng đăng nhập luôn gắn đúng giỏ của mình.

---

## [2026-12-16 — Test & Fix Pass] Sửa lỗi phát hiện trong quá trình kiểm thử tự động E2E

### Changed
- **`src/common/constants/apiEndpoints.ts`**:
  - Bổ sung `NOTIFICATIONS.CLEAR_READ` (`/notifications/read`) để đồng bộ thao tác xóa thông báo đã đọc xuống Backend.
- **`src/common/constants/orderStatus.ts`**:
  - Bổ sung trạng thái `'PENDING_PAYMENT'` vào `BookingStatus`, `ALLOWED_BOOKING_TRANSITIONS` và `BOOKING_STATUS_META` (`"Chờ thanh toán"`).

### Fixed
- **`src/features/cart-checkout/CartPage.tsx`**:
  - Đồng bộ `pickupBranchId` mặc định (`'br_q1'`) sang UUID `br.id` thực tế từ Backend khi danh sách chi nhánh tải xong, tránh lệch hiển thị `<select id="cart-pickup-branch">`.
- **`src/features/account/pages/AccountBookingsPage.tsx`**:
  - Xử lý an toàn lịch hẹn ở trạng thái `'PENDING_PAYMENT'` (không crash giao diện `BOOKING_STATUS_META[bk.status]`, vẫn hiển thị trong tab `Sắp tới`, ẩn nút vé QR cho đến khi đơn được xác nhận).
- **`src/features/account/pages/AccountOrdersPage.tsx`**:
  - Loại trừ thêm trạng thái booking `'CHECKED_IN'` khỏi điều kiện `canCancel` (khớp với rule Backend chặn tự hủy đơn đã check-in với `409 Conflict`).
- **`src/services/auth.service.ts`**:
  - Gỡ bỏ `try/catch` nuốt lỗi cục bộ ở `updateProfile`, `getMyPets`, `upsertPet`, `deletePet` khi `VITE_USE_MOCK=false`, giúp FE hiển thị đúng thông báo lỗi từ Backend (ví dụ chặn xóa thú cưng đã có lịch hẹn `409`).
- **`src/services/notification.service.ts`**:
  - Gỡ fallback nuốt lỗi khi `VITE_USE_MOCK=false` ở `getMyNotifications`, `markAsRead`, `markAllAsRead` và nối `clearReadNotifications()` gọi `DELETE /api/notifications/read` để lưu thay đổi bền vững trên Database.
- **`src/features/admin-portal/pages/AdminVouchersPage.tsx`**:
  - Chuẩn hóa `expiresAt` về định dạng `YYYY-MM-DD` (`v.expiresAt.slice(0, 10)`) khi mở modal chỉnh sửa voucher để khớp `<input type="date">`.

---

## [2026-12-16] Đồng bộ hóa với `BE_PetCare` & Khôi phục quy tắc bắt buộc đăng nhập

- **Base commit**: `bd8c244` (nhánh `feat/admin-dashboard`)
- **Mục tiêu**: Khôi phục luồng bắt buộc đăng nhập cho khách vãng lai khi thêm giỏ hàng / đặt lịch / vào trang giỏ hàng & thanh toán, sửa lookup ID/Code khi kết nối dữ liệu UUID từ Spring Boot Backend, và đồng bộ hiển thị đánh giá đã mua hàng.

### Added
- **`src/features/account/components/RequireCustomerAuth.tsx`** *(file mới)*:
  - Tạo route guard kiểm tra `accessToken` và `user` trong `useAuthStore`.
  - Nếu chưa đăng nhập, tự động điều hướng về `/dang-nhap?redirect=<pathname + search>` kèm `replace` để giữ nguyên trang đích sau khi đăng nhập.

### Changed
- **`src/app/router.tsx`**:
  - Bọc `ROUTES.CART` (`/gio-hang`) và `ROUTES.CHECKOUT` (`/thanh-toan`) bằng `<RequireCustomerAuth>` để khách vãng lai không thể truy cập trực tiếp giỏ hàng hoặc trang thanh toán khi chưa đăng nhập.
- **`src/common/types/catalog.types.ts`**:
  - Bổ sung trường tùy chọn `verifiedPurchase?: boolean` vào interface `ReviewItem` để khớp với JSON trả về từ Backend (`CatalogDtos.ReviewItemDto`).

### Fixed
- **`src/common/components/shared/ProductCard.tsx`**:
  - Kiểm tra `accessToken` và `user` từ `useAuthStore.getState()` trong `handleAdd`. Nếu là khách vãng lai bấm *"Thêm vào giỏ"*, hiển thị toast nhắc đăng nhập và chuyển ngay sang `/dang-nhap?redirect=...`, không cho thêm vào giỏ hàng cục bộ.
- **`src/features/catalog/ProductDetailPage.tsx`**:
  - Kiểm tra trạng thái đăng nhập trong `handleAdd` trước khi thêm sản phẩm ở trang chi tiết; tự chuyển hướng sang `/dang-nhap?redirect=...` nếu chưa đăng nhập.
- **`src/features/booking/hooks/useBookingFlow.ts`**:
  - Sửa logic đối chiếu chi nhánh & dịch vụ mặc định (hoặc tham số URL) từ `b.id === branchId` sang khớp **cả `id` (UUID từ Backend) lẫn `code` (`br_q1`, `srv_spa_basic`, ...)** — khắc phục lỗi fallback sai về chi nhánh đầu tiên theo bảng chữ cái (`PetCare Cầu Giấy`) khi mở `/dat-lich`.
  - Bổ sung kiểm tra đăng nhập trong `handleConfirmBooking`: khách vãng lai bấm xác nhận đặt lịch sẽ nhận thông báo và chuyển ngay sang `/dang-nhap?redirect=...`.
- **`src/features/catalog/components/ProductExtraSections.tsx`**:
  - Thay nhãn tĩnh `'Khách hàng PetCare'` thành kiểm tra theo dữ liệu thật từ Backend: `r.verifiedPurchase ? 'Đã mua tại PetCare' : 'Khách hàng PetCare'`.

### Dependencies
- Cài đặt các gói được thêm từ nhánh `feat/admin-dashboard` (`npm install`): đồng bộ `gsap`, `lenis`, `recharts` vào `node_modules`.

### Verification (tại thời điểm 2026-12-16)
- `npm run build` (`tsc -b && vite build && npm run generate:sitemap`): **PASS** (exit code `0`, sinh 65 URLs tại `dist/sitemap.xml`).
- `BE_PetCare` đồng bộ tương ứng qua Flyway `V3__sync_webp_and_portal_features.sql` (chuyển ảnh `.jpg` sang `.webp`, thêm Account Portal CRUD, `GET /api/vouchers`, `PAY_AT_STORE`, `PATCH /api/orders/{id}/cancel`, `?sig=` cho `invoice.pdf`, Notifications và Admin BI/CRUD): `mvn clean test` **18/18 PASS**.
