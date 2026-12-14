# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** PetCare O2O
**Updated:** 2026-12-14
**Category:** E-Commerce & O2O Pet Care
**Style:** Minimalism & Swiss Style (`ui-ux-pro-max`)

---

## Global Rules

### Color Palette (90% Monochrome Neutral + 10% Single Accent)

| Role | Hex | CSS Variable | Tailwind Token |
|------|-----|--------------|----------------|
| Background / Canvas | `#FFFFFF` | `--color-background` | `surface` / `white` |
| Subtle Neutral Surface | `#F7F7F8` | `--color-surface-subtle` | `surface-subtle` |
| Hairline Border | `#E5E7EB` | `--color-border` | `surface-border` |
| Strong Border | `#D4D4D8` | `--color-border-strong` | `surface-strong` |
| Primary Ink & Main Button | `#111111` | `--color-ink` | `ink` |
| Body Text | `#27272A` | `--color-text-body` | `ink-body` |
| Muted Text | `#52525B` | `--color-text-muted` | `ink-muted` |
| Single Accent / CTA | `#1A73E8` | `--color-primary` / `--color-cta` | `primary` / `cta` |
| Accent Hover | `#1557B0` | `--color-primary-hover` / `--color-cta-hover` | `primary-hover` / `cta-hover` |

**Color Discipline (Semantic Color Contract — Option B Google Minimalist):**
- Default surfaces stay pure white `#FFFFFF` with `1px solid #E5E7EB` borders.
- **No pastel washes** (`#F0FDFA`, `bg-teal-50`, `bg-primary-soft`, `bg-emerald-100`).
- Where color is used, apply **solid high-contrast fills or crisp text** (`>= 4.5:1`) strictly mapped to meaning:
  - **Ink `#111111` (`ink`):** Headings, product/service prices, receipts, `-%` discount badges (`dark`), selected dates/tabs/slots, default Snackbar.
  - **Google Blue `#1A73E8` (`primary` / `cta`):** Primary CTAs (`Đặt lịch`, `Thêm vào giỏ hàng`, `Thanh toán VNPay`), interactive links, cart badge, checkout total, and in-progress statuses (`PROCESSING`, `IN_SERVICE`, `CONFIRMED`).
  - **Red `#DC2626` (`red-600`, or `red-400` on dark `#111111`):** Urgency, scarcity, Flash Sale signals, and errors (`Còn 1/4 chỗ`, `Tạm hết hàng`, `Flash Sale` badge & `Zap` icon, countdown seconds, form validation errors, `FAILED`, destructive delete).
  - **Emerald `#047857` (`emerald-700`):** Success, savings, earnings, and optimal picks (`PAID`, `COMPLETED`, `CHECKED_IN`, `-10%` cross-sell & vouchers, Combo savings badges, Affiliate commission, `Gần nhất`, `Đã mua tại PetCare`).
  - **Amber `#D97706` (`amber-600` / `amber-500`):** Pending states, mild warnings, and star ratings (`PENDING_PAYMENT`, low stock `<= 5`, filtered spam clicks, `RatingStars`).
  - **Neutral (`white` + `#E5E7EB`):** Inactive/void statuses (`CANCELLED` unified across orders & bookings), secondary metadata tags.

### Typography

- **Heading & Body Font:** `Be Vietnam Pro` (bundled locally via `@fontsource/be-vietnam-pro` weights `400`, `500`, `600`, `700`, `800` for zero font flicker and crisp Vietnamese diacritics).
- **Heading Tracking:** `-0.02em` (`tracking-tight`) on `h1`–`h3`.

---

## Component Specs

- **Header Navigation:** White background with hairline bottom border (`#E5E7EB`). Plain text links (`#52525B`, hover `#111111`), active state uses `#111111` font-semibold + solid `2px` bottom bar — **never** a tinted pill box.
- **Buttons (`rounded-full`):**
  - `primary`: `bg-ink text-white hover:bg-zinc-800`
  - `cta`: `bg-primary text-white hover:bg-primary-hover`
  - `secondary`: `bg-white text-ink border border-surface-strong hover:border-ink hover:bg-surface-subtle`
  - `ghost`: `bg-transparent text-ink-muted hover:text-ink hover:bg-surface-subtle`
- **Badges (`rounded-md`):** Solid high-contrast (`primary`/`cta` `#1A73E8`, `dark` `#111111`, `success` `#047857`, `warning` `#D97706`, `danger` `#DC2626`) or crisp outlined white (`neutral`).
- **Cards:** Flat white `rounded-2xl border border-surface-border bg-white` — no colored shadows.

---

## Pre-Delivery Checklist

- [x] No emojis used as UI icons (consistent Lucide SVG icons)
- [x] Zero pastel background washes or hardcoded `teal-*` classes
- [x] `cursor-pointer` on all interactive elements
- [x] Smooth transitions (`150-300ms`) with `prefers-reduced-motion` support
- [x] WCAG AA+ contrast (`>= 4.5:1`) across light surfaces and solid fills
- [x] Visible keyboard `:focus-visible` outline (`#1A73E8`)
- [x] Responsive across `375px`, `768px`, `1024px`, `1440px`
