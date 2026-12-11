# PetCare O2O — Frontend (SV2: UI/UX, Technical SEO, Event Tracking & Digital Marketing)

Ứng dụng Frontend cho nền tảng TMĐT **Đặt lịch Chăm sóc Thú cưng & Bán phụ kiện (O2O Pet Care)**, xây dựng bằng **React 18 + Vite + TypeScript + Tailwind CSS**.

## 1. Chạy nhanh dự án (5 phút)

```bash
npm install
cp .env.example .env
npm run dev
```

* Mở `http://localhost:5173`.
* Mặc định `.env` đặt `VITE_USE_MOCK=true` để chạy đầy đủ 54 sản phẩm/dịch vụ, 4 chi nhánh, đặt lịch khung giờ trống, giỏ hàng hợp nhất, thanh toán VNPay mô phỏng, mã QR check-in và Event Tracking Inspector mà **không cần bật Backend**.
* Khi SV1 hoàn thiện Spring Boot API, chỉ cần đổi `VITE_USE_MOCK=false` và cập nhật `VITE_API_BASE_URL`.

## 2. Cấu trúc thư mục & Quy tắc code (Chống God File)

```text
PetCare/
├── design-system/petcare/   # Design System từ skill ui-ux-pro-max (MASTER.md + pages/)
├── docs/TEAM_CONTRACTS.md   # Giao ước API, Event Schema & Email bàn giao SV1 & SV3
├── scripts/                 # generate-sitemap.mjs (tự sinh dist/sitemap.xml khi build)
└── src/
    ├── common/              # LÕI DÙNG CHUNG DUY NHẤT (@common/*)
    │   ├── components/      # ui/, layout/, shared/, seo/
    │   ├── constants/       # routes, apiEndpoints, eventNames, orderStatus, storageKeys
    │   ├── hooks/           # useDebounce, useCountdown, useGeolocation, useUtmCapture, useTrackEvent
    │   ├── utils/           # cn, formatCurrency, formatDate, haversine, discount, slugify
    │   ├── types/           # DTO chia 1-1 theo domain (catalog, booking, order, tracking, auth)
    │   └── styles/          # tokens.css ánh xạ trực tiếp từ design-system/petcare/MASTER.md
    ├── stores/              # Global Zustand stores (auth.store.ts, cart.store.ts)
    ├── app/                 # router.tsx, Providers.tsx, AppLayout.tsx
    ├── features/            # Các tính năng độc lập (home, catalog, booking, branches, cart-checkout, ...)
    ├── lib/                 # apiClient.ts, tracker.ts (Event Tracking SDK)
    ├── services/            # Lớp gọi API theo domain (tự chuyển đổi Mock <-> Spring Boot)
    ├── mocks/               # Dữ liệu mẫu chuẩn hóa theo domain
    └── email-templates/     # 3 mẫu Email HTML Responsive bàn giao SV1 (Spring Mail)
```

### 3 Quy tắc bàn giao cho thành viên mới
1. **Đặt file ở đâu?** Dùng từ **2 tính năng trở lên** → đặt vào `src/common/`; chỉ dùng riêng 1 tính năng → đặt trong `src/features/<tên-tính-năng>/`. Không import chéo giữa các `features/` (dùng `src/stores/` cho state toàn cục).
2. **Giữ file gọn:** Mỗi component UI giữ khoảng **80–180 dòng**, file `*Page.tsx` chỉ làm khung lắp ghép; nếu phức tạp thì tách `components/` và `hooks/` bên trong feature (xem mẫu tại `src/features/booking/`).
3. **Tuân thủ Design System:** Luôn tham chiếu `design-system/petcare/MASTER.md` (Primary `#0D9488`, CTA `#F97316`, Background `#F0FDFA`, Text `#134E4A`, Font `Nunito / Nunito Sans`, dùng icon SVG từ `lucide-react`).

## 3. Các lệnh kiểm tra & Build Production

```bash
npm run typecheck   # Kiểm tra chặt chẽ kiểu TypeScript
npm run build       # Biên dịch production + tự động tạo dist/sitemap.xml
npm run preview     # Chạy thử bản build để test Google Lighthouse
```
