# 🐾 PetCare O2O — Nền tảng TMĐT Chăm sóc Thú cưng & Đặt lịch Dịch vụ

<p align="center">
  <img src="https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.7" />
  <img src="https://img.shields.io/badge/Vite-6.0-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 3" />
  <img src="https://img.shields.io/badge/TanStack_Query-5.62-FF4154?style=flat-square&logo=reactquery&logoColor=white" alt="TanStack Query" />
  <img src="https://img.shields.io/badge/Zustand-5.0-443E38?style=flat-square" alt="Zustand" />
  <img src="https://img.shields.io/badge/Deploy-Vercel-000000?style=flat-square&logo=vercel&logoColor=white" alt="Vercel" />
</p>

> **PetCare O2O** là ứng dụng Frontend thương mại điện tử kết hợp mô hình **Online-to-Offline (O2O)** cho hệ thống chăm sóc thú cưng: cho phép khách hàng đặt lịch Spa/Khám thú y theo khung giờ trống thực tế, mua sắm thức ăn & phụ kiện chính hãng trong cùng một giỏ hàng hợp nhất, thanh toán VNPay và check-in tại chi nhánh bằng mã QR.

---

## Mục lục

- [1. Tính năng nổi bật](#1-tính-năng-nổi-bật)
- [2. Công nghệ sử dụng](#2-công-nghệ-sử-dụng)
- [3. Danh sách trang (Routes)](#3-danh-sách-trang-routes)
- [4. Cài đặt & Chạy cục bộ](#4-cài-đặt--chạy-cục-bộ)
- [5. Chế độ Mock & Dữ liệu dùng thử](#5-chế-độ-mock--dữ-liệu-dùng-thử)
- [6. Biến môi trường](#6-biến-môi-trường)
- [7. Các lệnh Script](#7-các-lệnh-script)
- [8. Cấu trúc thư mục & Quy tắc kiến trúc](#8-cấu-trúc-thư-mục--quy-tắc-kiến-trúc)
- [9. Tích hợp hệ thống & Tài liệu nhóm](#9-tích-hợp-hệ-thống--tài-liệu-nhóm)
- [10. Triển khai lên Vercel](#10-triển-khai-lên-vercel)

---

## 1. Tính năng nổi bật

### Mua sắm & Đặt lịch O2O (Storefront)
- **Danh mục sản phẩm & dịch vụ:** Hỗ trợ tìm kiếm (debounce), lọc theo danh mục/loại thú cưng, sắp xếp giá & đánh giá, phân trang cho **44 sản phẩm**, **10 dịch vụ Spa/Thú y** và **4 gói Combo tiết kiệm**.
- **Đặt lịch theo khung giờ trống thực tế:** Chọn chi nhánh, dịch vụ, ngày hẹn, khung giờ còn chỗ (`TimeSlotGrid`) và điền thông tin thú cưng.
- **Giỏ hàng hợp nhất (Unified Cart) & Cross-sell tự động:** Thanh toán đồng thời sản phẩm vật lý và lịch hẹn dịch vụ trong một đơn hàng; **tự động giảm 10%** cho sản phẩm khi mua kèm lịch hẹn dịch vụ, hỗ trợ nhận tại chi nhánh (*Click & Collect*) hoặc giao tận nơi (miễn phí giao hàng đơn sản phẩm từ `499.000₫`).
- **Voucher & Thanh toán VNPay:** Kiểm tra điều kiện mã giảm giá theo thời gian thực, tạo giao dịch thanh toán VNPay và xử lý trang kết quả trả về (`/payment/vnpay-return`).
- **Tài khoản & Vé QR Check-in:** Lưu lịch sử đơn hàng và hiển thị mã QR cho từng lịch hẹn đã xác nhận để xuất trình tại quầy.

### Định vị Chi nhánh & Local SEO
- **Store Locator thông minh:** Xác định vị trí người dùng qua trình duyệt, tính khoảng cách bằng công thức **Haversine** và hiển thị bản đồ **Google Maps** (`@vis.gl/react-google-maps`).
- **Trang chi nhánh độc lập (`/chi-nhanh/:slug`):** Hiển thị địa chỉ, giờ mở cửa, dịch vụ nổi bật và nút đặt lịch nhanh tại chi nhánh.

### Vận hành & Quản trị
- **Cổng Check-in QR cho nhân viên (`/staff/check-in`):** Xác thực chuỗi mã QR (`PETCARE-QR|...`) và cập nhật trạng thái lịch hẹn sang `CHECKED_IN`.
- **Cổng Quản trị & Phân tích (`/admin`):** Nhúng Analytics Dashboard (qua `VITE_DASHBOARD_URL`), công cụ tạo nhanh liên kết chiến dịch UTM theo kênh và **Event Tracking Inspector** theo dõi hành vi người dùng trực tiếp.

### Technical SEO, Event Tracking & Digital Marketing
- **SEO kỹ thuật:** Quản lý Dynamic Title, Meta Description, Canonical URL, Open Graph (`SeoHead`) và dữ liệu có cấu trúc Schema.org (`JsonLd`) bằng `react-helmet-async`; tự động sinh `dist/sitemap.xml` khi build.
- **Event Tracking & UTM Attribution:** SDK tự xây (`src/lib/tracker.ts`) gom nhóm sự kiện gửi về `POST /api/events/batch` (hỗ trợ chạy song song Google Analytics 4), tự động bắt và gắn `utm_source`, `utm_medium`, `utm_campaign`, `ref` vào đơn hàng.
- **Chiến dịch & Affiliate:** Trang Landing Page chiến dịch Combo có đồng hồ đếm ngược (`/chien-dich/combo-spa-tiet-kiem`), chương trình giới thiệu nhận hoa hồng (`/affiliate`) và **3 mẫu Email HTML Responsive** (`src/email-templates/`) bàn giao cho Backend Spring Mail.

---

## 2. Công nghệ sử dụng

| Nhóm | Công nghệ | Phiên bản | Vai trò |
| :--- | :--- | :--- | :--- |
| **Core** | React + TypeScript | `18.3` / `5.7` | Giao diện người dùng & kiểm tra kiểu tĩnh nghiêm ngặt |
| **Build Tool** | Vite | `6.0` | Dev server nhanh, code splitting theo route & manual chunks |
| **Styling** | Tailwind CSS + PostCSS | `3.4` | Utility-first CSS tích hợp Design Tokens (`tokens.css`) |
| **Routing** | React Router DOM | `6.28` | SPA routing kèm `React.lazy` & `Suspense` |
| **State & Data** | TanStack Query + Zustand | `5.62` / `5.0` | Quản lý server state (cache/fetch) & client state (giỏ hàng, auth) |
| **Form & Validation** | React Hook Form + Zod | `7.54` / `3.24` | Xử lý biểu mẫu hiệu năng cao & validate schema |
| **Maps, QR & SEO** | `@vis.gl/react-google-maps`, `qrcode.react`, `react-helmet-async` | `1.4` / `4.2` / `2.0` | Bản đồ chi nhánh, sinh mã QR check-in, meta tags & JSON-LD |
| **UI Feedback** | `lucide-react`, `sonner` | `0.468` / `1.7` | Bộ biểu tượng SVG & thông báo toast |

---

## 3. Danh sách trang (Routes)

| Đường dẫn | Màn hình | Mô tả chính |
| :--- | :--- | :--- |
| `/` | Trang chủ | Hero O2O, danh mục nhanh, sản phẩm/dịch vụ nổi bật, gói Combo |
| `/san-pham` | Danh sách sản phẩm | Tìm kiếm, bộ lọc đa tiêu chí, sắp xếp & phân trang |
| `/san-pham/:slug` | Chi tiết sản phẩm | Thông số, đánh giá, gợi ý mua kèm dịch vụ, JSON-LD `Product` |
| `/dich-vu` | Danh sách dịch vụ | Các gói Spa, cắt tỉa, tiêm phòng, khám thú y |
| `/dich-vu/:slug` | Chi tiết dịch vụ | Quy trình chăm sóc, bảng giá & nút đặt lịch ngay |
| `/dat-lich` | Đặt lịch dịch vụ | Chọn chi nhánh, dịch vụ, ngày & khung giờ trống, thông tin thú cưng |
| `/chi-nhanh` | Tìm chi nhánh | Bản đồ Google Maps & sắp xếp theo khoảng cách gần nhất |
| `/chi-nhanh/:slug` | Chi tiết chi nhánh | Thông tin cửa hàng, chỉ đường, đặt lịch trực tiếp |
| `/gio-hang` | Giỏ hàng hợp nhất | Sản phẩm + lịch hẹn, ưu đãi Cross-sell 10% & áp mã Voucher |
| `/thanh-toan` | Thanh toán | Thông tin giao nhận, tổng hợp chi phí & chuyển cổng VNPay |
| `/payment/vnpay-return` | Kết quả thanh toán | Xác nhận giao dịch VNPay & hiển thị mã QR check-in |
| `/dang-nhap`, `/dang-ky` | Xác thực tài khoản | Đăng nhập / Đăng ký khách hàng, nhân viên & quản trị |
| `/tai-khoan/don-hang` | Đơn hàng & Vé QR | Lịch sử mua hàng, trạng thái lịch hẹn & mã QR check-in |
| `/chien-dich/combo-spa-tiet-kiem` | Landing Page chiến dịch | Ưu đãi Combo có đồng hồ đếm ngược, gắn tracking UTM |
| `/affiliate` | Cộng tác viên (Affiliate) | Lấy link giới thiệu `?ref=`, theo dõi lượt click & hoa hồng |
| `/staff/check-in` | Check-in nhân viên | Xác thực mã QR lịch hẹn của khách tại chi nhánh |
| `/admin` | Quản trị & Phân tích | Nhúng Analytics Dashboard, tạo link UTM & xem log Event Tracking |

---

## 4. Cài đặt & Chạy cục bộ

### Yêu cầu môi trường
- **Node.js** `>= 18.x` (khuyến nghị `20 LTS`)
- **npm** `>= 9.x`

### Các bước chạy nhanh

```bash
# 1. Clone repository
git clone https://github.com/<username>/<ten-repo>.git
cd <ten-repo>

# 2. Cài đặt thư viện
npm install

# 3. Tạo file biến môi trường từ mẫu
cp .env.example .env
# (Trên Windows PowerShell: Copy-Item .env.example .env)

# 4. Chạy server phát triển
npm run dev
```

Mở trình duyệt tại **`http://localhost:5173`**.

---

## 5. Chế độ Mock & Dữ liệu dùng thử

Frontend mặc định gọi API Spring Boot, kể cả khi thiếu biến `VITE_USE_MOCK`. Để thử nghiệm cục bộ, đặt `VITE_USE_MOCK=true` trong `.env` rồi khởi động lại Vite. Dashboard không tự tạo đơn hàng hoặc nhật ký mẫu.

### Tài khoản đăng nhập nhanh (Chế độ Mock)
Mật khẩu bất kỳ từ 6 ký tự trở lên (ví dụ `password123`):

| Vai trò | Email mẫu | Quyền thử nghiệm |
| :--- | :--- | :--- |
| **Khách hàng (`CUSTOMER`)** | `minhanh@petcare.vn` *(mặc định sẵn trên form)* | Mua sắm, đặt lịch, thanh toán, xem vé QR & Affiliate |
| **Nhân viên (`STAFF`)** | `staff@petcare.vn` *(email chứa từ `staff`)* | Check-in mã QR lịch hẹn tại `/staff/check-in` |
| **Quản trị (`ADMIN`)** | `admin@petcare.vn` *(email chứa từ `admin`)* | Truy cập cổng quản trị & tracking tại `/admin` |

### Mã giảm giá dùng thử (Chế độ Mock)

| Mã Voucher | Ưu đãi | Điều kiện đơn tối thiểu |
| :--- | :--- | :--- |
| `NEWPET30K` | Giảm trực tiếp `30.000₫` | `200.000₫` |
| `PETCARE15` | Giảm `15%` (tối đa `100.000₫`) | `300.000₫` |
| `COMBO50K` | Giảm trực tiếp `50.000₫` | `450.000₫` |

### Kết nối với Backend Spring Boot thật
Khi Backend đã sẵn sàng, cập nhật file `.env`:
```env
VITE_USE_MOCK=false
VITE_API_BASE_URL=https://<backend-domain>/api
```

---

## 6. Biến môi trường

Xem mẫu đầy đủ tại [`.env.example`](./.env.example):

| Biến | Bắt buộc | Mặc định | Mô tả |
| :--- | :---: | :--- | :--- |
| `VITE_USE_MOCK` | Không | `false` | `true`: chạy dữ liệu giả lập cục bộ; `false`: gọi REST API thật |
| `VITE_API_BASE_URL` | Khi `USE_MOCK=false` | `http://localhost:8080/api` | Base URL của Backend Spring Boot |
| `VITE_SITE_URL` | Khuyến nghị | `https://fe-pet-care.vercel.app` | Domain production dùng cho Canonical URL, Open Graph và `sitemap.xml` |
| `VITE_GOOGLE_MAPS_API_KEY` | Tùy chọn | *(trống)* | Google Maps JS API Key (nên giới hạn HTTP Referrer trên Google Cloud) |
| `VITE_DASHBOARD_URL` | Tùy chọn | *(trống)* | URL Analytics Dashboard nhúng trong trang `/admin` |
| `VITE_GA4_MEASUREMENT_ID` | Tùy chọn | `G-22329BKNBM` trong `.env.production` | Mã đo lường công khai GA4. Để trống khi build nếu muốn tắt. |

GA4 chỉ chạy khi bản production dùng API thật và tên miền khớp `VITE_SITE_URL`. Giữ bật **Lượt xem trang → Thay đổi trang dựa trên sự kiện trong nhật ký trình duyệt** trong tính năng đo lường nâng cao của luồng web. Google tự ghi nhận lượt xem khi React Router chuyển trang. Dashboard PetCare tiếp tục dùng dữ liệu từ API nội bộ.

Thẻ GA4 bỏ qua khu vực quản trị, nhân viên, tài khoản, đăng nhập, đăng ký, kết quả thanh toán và các URL có tham số ngoài danh sách cho phép. Nếu thẻ đã tải, lần chuyển trang đầu tiên từ các URL này cũng được bỏ qua để tránh gửi URL trước đó qua `page_referrer`. Số lượt xem trên GA4 có thể thấp hơn thống kê nội bộ. Các giao dịch và sự kiện lịch sử trong cơ sở dữ liệu vẫn thuộc Dashboard PetCare.

Sau khi triển khai, mở trang chủ rồi chuyển sang danh sách sản phẩm và xem **Báo cáo → Theo thời gian thực** trong GA4. Nếu không có dữ liệu, kiểm tra biến môi trường Production trên Vercel vì giá trị đặt ở đó sẽ ghi đè tệp `.env.production`. Cần build lại sau khi đổi biến.

---

## 7. Các lệnh Script

| Lệnh | Chức năng |
| :--- | :--- |
| `npm run dev` | Khởi chạy Vite Dev Server tại cổng `5173` |
| `npm run typecheck` | Kiểm tra kiểu TypeScript toàn dự án (`tsc --noEmit`) |
| `npm run build` | Kiểm tra kiểu (`tsc -b`), biên dịch production (`vite build`) và tự sinh `dist/sitemap.xml` |
| `npm run generate:sitemap` | Chạy riêng script sinh `dist/sitemap.xml` từ danh sách route tĩnh & động |
| `npm run preview` | Chạy thử bản build production ở local (phục vụ kiểm tra Google Lighthouse) |

---

## 8. Cấu trúc thư mục & Quy tắc kiến trúc

```text
PetCare/
├── design-system/petcare/     # Tài liệu Design System (MASTER.md & spec từng trang)
├── docs/
│   └── TEAM_CONTRACTS.md      # Giao ước API, Event Tracking Schema & Email Templates
├── public/                    # Tài nguyên tĩnh (favicon.svg, og-default.svg, robots.txt, images/)
├── scripts/
│   └── generate-sitemap.mjs   # Script tự động sinh dist/sitemap.xml sau khi build
├── src/
│   ├── app/                   # router.tsx (lazy routes), Providers.tsx, AppLayout.tsx
│   ├── common/                # Lõi dùng chung (@common/*)
│   │   ├── components/        # ui/, layout/, shared/, seo/ (SeoHead, JsonLd)
│   │   ├── constants/         # routes, apiEndpoints, eventNames, orderStatus, storageKeys
│   │   ├── hooks/             # useDebounce, useCountdown, useGeolocation, useUtmCapture, useTrackEvent
│   │   ├── styles/            # tokens.css ánh xạ từ Design System
│   │   ├── types/             # TypeScript DTO chia theo domain (auth, catalog, booking, order, tracking)
│   │   └── utils/             # cn, formatCurrency, formatDate, haversine, discount, slugify
│   ├── email-templates/       # 3 mẫu Email HTML Responsive bàn giao Backend (Spring Mail)
│   ├── features/              # Các module nghiệp vụ độc lập (@features/*)
│   │   ├── account/           # Đăng nhập, đăng ký, lịch sử đơn hàng & vé QR
│   │   ├── admin-portal/      # Dashboard nhúng, UTM builder & Event Inspector
│   │   ├── affiliate/         # Quản lý link giới thiệu & hoa hồng
│   │   ├── booking/           # Luồng đặt lịch theo khung giờ (kèm components/, hooks/)
│   │   ├── branches/          # Bản đồ Store Locator & trang chi nhánh
│   │   ├── campaigns/         # Landing page chiến dịch Flash Sale / Combo
│   │   ├── cart-checkout/     # Giỏ hàng hợp nhất, thanh toán & VNPay return
│   │   ├── catalog/           # Danh sách & chi tiết sản phẩm / dịch vụ
│   │   ├── home/              # Trang chủ O2O
│   │   └── staff-checkin/     # Cổng quét/nhập mã QR cho nhân viên
│   ├── lib/                   # apiClient.ts (HTTP wrapper), tracker.ts (Event Tracking SDK)
│   ├── mocks/                 # Dữ liệu mẫu chuẩn hóa (products, services, branches, combos, vouchers)
│   ├── services/              # Lớp service theo domain (tự chuyển đổi Mock <-> REST API)
│   └── stores/                # Global Zustand stores (auth.store.ts, cart.store.ts)
├── .env.example               # Mẫu cấu hình biến môi trường
├── vercel.json                # Cấu hình SPA rewrites & Cache-Control cho Vercel
└── vite.config.ts             # Path aliases & Rollup manual chunks
```

### Quy ước phát triển
1. **Phân tách rõ tầng code:** Dùng từ 2 tính năng trở lên đặt tại `src/common/`; logic riêng từng nghiệp vụ đặt trong `src/features/<feature>/`. Không import chéo giữa các thư mục `features/` (dùng `src/stores/` cho state toàn cục).
2. **Design System nhất quán:** Tham chiếu [`design-system/petcare/MASTER.md`](./design-system/petcare/MASTER.md) — phong cách tối giản hiện đại (Nền trắng `#FFFFFF`, chữ & nút chính đen `#111111`, viền mảnh `#E5E7EB`, điểm nhấn Xanh Google `#1A73E8`, phông chữ `Be Vietnam Pro`).
3. **Path Aliases:** Sử dụng alias gọn (`@common/*`, `@features/*`, `@services/*`, `@stores/*`, `@lib/*`, `@mocks/*`) đã cấu hình đồng bộ giữa `tsconfig.app.json` và `vite.config.ts`.

---

## 9. Tích hợp hệ thống & Tài liệu nhóm

Dự án thuộc hệ thống **PetCare O2O** phối hợp giữa 3 phân hệ:
- **Backend (SV1):** Spring Boot + PostgreSQL (Neon), VNPay Payment/IPN, Spring Mail.
- **Frontend (SV2 — Repo này):** React 18 + Vite + TypeScript, Technical SEO, Event Tracking & Digital Marketing.
- **Data & Analytics (SV3):** Interactive Analytics Dashboard theo dõi chuyển đổi, Cross-sell, UTM & chống click ảo Affiliate.

Chi tiết đặc tả REST API, JSON schema của Event Tracking và danh sách biến của 3 mẫu Email HTML xem tại:
- [`docs/TEAM_CONTRACTS.md`](./docs/TEAM_CONTRACTS.md)
- [`design-system/petcare/MASTER.md`](./design-system/petcare/MASTER.md)

---

## 10. Triển khai lên Vercel

Dự án đã cấu hình sẵn [`vercel.json`](./vercel.json) (hỗ trợ SPA client-side routing và `Cache-Control: immutable` cho `/assets/*`).

1. Import repository GitHub vào **Vercel** (Framework Preset: **Vite**).
2. Thiết lập **Build Command**: `npm run build` · **Output Directory**: `dist`.
3. Khai báo các biến môi trường trong *Project Settings → Environment Variables* (`VITE_SITE_URL`, `VITE_API_BASE_URL`, `VITE_GOOGLE_MAPS_API_KEY`, `VITE_DASHBOARD_URL`).
4. Nhấn **Deploy** và cấu hình CORS + `vnp_ReturnUrl` phía Backend trỏ về domain Vercel vừa cấp.
