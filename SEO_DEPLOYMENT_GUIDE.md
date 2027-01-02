# Hướng dẫn Deploy & Triển khai SEO — Beokie PetCare (Next.js)

Dự án `FE_PetCare_Nextjs` đã chuyển sang **Next.js 15 App Router** với thương hiệu **`Beokie PetCare`**, hỗ trợ:
- **SSR + ISR (`revalidate`)** cho toàn bộ trang công khai (`/`, `/san-pham`, `/san-pham/[slug]`, `/dich-vu`, `/dich-vu/[slug]`, `/chi-nhanh`, `/chi-nhanh/[slug]`, `/tap-chi`, `/tap-chi/[slug]`, `/chien-dich/combo-spa-tiet-kiem`).
- **Dynamic Metadata (`generateMetadata`)** trả về `<title>`, `<meta description>`, `<link rel="canonical">`, Open Graph (`og:*`) và Twitter Card đúng từng sản phẩm/dịch vụ/bài viết ngay trong HTML gốc.
- **Structured Data JSON-LD** từ Server (`VeterinaryCare`, `WebSite`, `Product`, `Service`, `Article`, `BreadcrumbList`).
- **Dynamic `/robots.txt` và `/sitemap.xml`** (`src/app/robots.ts`, `src/app/sitemap.ts`).
- **Tạp chí nội bộ `/tap-chi/[slug]`** (5 bài viết chuẩn SEO kèm Internal Link về sản phẩm/dịch vụ/đặt lịch).
- **GA4 (`gtag.js, chỉ cho phép trang cửa hàng`)** + **Google Search Console verification** + **UTM capture**.

---

## 1. Chạy thử & kiểm tra ở Local

```bash
cd PetCare
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`.

### Kiểm tra nhanh SSR HTML ở Local
```bash
npm run build
npm run start
```
Mở `http://localhost:3000/san-pham`, `http://localhost:3000/tap-chi`, `http://localhost:3000/robots.txt`, `http://localhost:3000/sitemap.xml`, rồi nhấn **Ctrl+U (View Page Source)** — bạn sẽ thấy đầy đủ thẻ `<title>`, `<meta name="description">`, `<meta property="og:image">`, `<script type="application/ld+json">` và nội dung `<h1>` ngay trong HTML server trả về.

---

## 2. Biến môi trường cần cấu hình khi Deploy lên Vercel

Tạo project mới trên Vercel trỏ vào repo `FE_PetCare_Nextjs` (Framework Preset: **Next.js**) và khai báo các biến sau trong **Settings → Environment Variables**:

| Biến môi trường | Giá trị gợi ý | Ghi chú |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SITE_URL` | `https://<domain-vercel-cua-ban>.vercel.app` | Dùng cho Canonical, OG tags, JSON-LD, Sitemap & Robots |
| `NEXT_PUBLIC_API_BASE_URL` | `https://petcarebackend-x5hh.onrender.com/api` | URL Backend Spring Boot |
| `NEXT_PUBLIC_R2_PUBLIC_URL` | `https://pub-c433bce76edf4c699d6842fbb5ccf971.r2.dev` | Public domain Cloudflare R2 chứa ảnh/video |
| `NEXT_PUBLIC_USE_MOCK` | `false` | Tắt mock trên production |
| `NEXT_PUBLIC_GA4_MEASUREMENT_ID` | `G-XXXXXXXXXX` | Lấy từ Google Analytics 4 (tự bật ở production) |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | `<chuoi-ma-xac-minh>` | Chỉ điền giá trị trong thuộc tính `content="..."` của GSC |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | *(tùy chọn)* | API Key Google Maps đã giới hạn HTTP Referrer |

---

## 3. Đồng bộ lại biến môi trường trên Backend (Render)

Sau khi có URL Vercel mới (ví dụ `https://fe-pet-care.vercel.app`), cập nhật trên **Render → Environment**:
1. **`CORS_ALLOWED_ORIGINS`**: Thêm URL Vercel mới (giữ nguyên các URL cũ nếu cần), ví dụ:
   `https://fe-pet-care.vercel.app`
2. **`FE_PUBLIC_BASE_URL`**: Đổi sang `https://<domain-vercel-cua-ban>.vercel.app`
3. **`VNPAY_RETURN_URL`**: Đổi sang `https://<domain-vercel-cua-ban>.vercel.app/payment/vnpay-return`
4. Duy trì **UptimeRobot** ping định kỳ Backend Render để Googlebot crawl và Next.js ISR không bị chậm do *cold start*.

---

## 4. Quy trình kích hoạt Google Search Console & GA4 sau khi Deploy

1. **Google Analytics 4 (`https://analytics.google.com`):**
   - Tạo Property → Web Data Stream trỏ tới domain Vercel → lấy Measurement ID (`G-XXXXXXXXXX`) điền vào `NEXT_PUBLIC_GA4_MEASUREMENT_ID` trên Vercel → Redeploy.
   - Frontend gửi page_view thủ công. Trong phần Đo lường nâng cao của luồng web, tắt mục thay đổi trang dựa trên lịch sử trình duyệt để tránh đếm hai lần. [Hướng dẫn GA4](https://developers.google.com/analytics/devguides/collection/ga4/views#disable_page_changes_based_on_browser_history_events).
   - Trên backend, đặt GA4_MEASUREMENT_ID giống mã của frontend và cấp GA4_API_SECRET riêng cho Measurement Protocol qua biến môi trường của máy chủ. Không dùng tiền tố NEXT_PUBLIC cho khóa bí mật. Nếu thiếu cấu hình hoặc khách chặn thẻ, Dashboard vẫn ghi nhận giao dịch nội bộ.
   - Sau khi thu tiền, kiểm tra transaction_id của một đơn thử. Giá trị GA4 trừ phí giao hàng, phí được gửi ở trường shipping. Dashboard PetCare tính trên tổng đã thu theo ngày tạo đơn.
2. **Google Search Console (`https://search.google.com/search-console`):**
   - Chọn **URL prefix** → nhập `https://<domain-vercel-cua-ban>.vercel.app`.
   - Chọn xác minh bằng **HTML tag** → copy phần giá trị `content="..."` → điền vào `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` trên Vercel → Redeploy → bấm **Verify**.
   - Vào mục **Sitemaps** → nộp `https://<domain-vercel-cua-ban>.vercel.app/sitemap.xml`.
   - Vào **URL Inspection** → gửi **Request Indexing** cho:
     - `/`
     - `/san-pham`
     - `/dich-vu`
     - `/chi-nhanh`
     - `/tap-chi`
     - `/chien-dich/combo-spa-tiet-kiem`
3. **Kéo Traffic đa kênh có gắn UTM (để đo trên cả GA4 và Admin BI Dashboard):**
   - Facebook/Zalo: `https://<domain>/chien-dich/combo-spa-tiet-kiem?utm_source=facebook&utm_medium=social&utm_campaign=beokie_launch`
   - Bài viết Tạp chí: `https://<domain>/tap-chi/cham-soc-da-long-va-tam-meo-khong-stress?utm_source=zalo&utm_medium=social&utm_campaign=beokie_journal`
   - GitHub README / Blog giới thiệu đồ án: gắn từ khóa **Beokie PetCare** trỏ link trực tiếp về trang chủ.
