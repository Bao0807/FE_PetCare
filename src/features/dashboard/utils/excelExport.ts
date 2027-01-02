import { Workbook, type Cell, type Worksheet } from 'exceljs';
import type { AdminAnalyticsOverview, AdminOrderRecord } from '@common/types';
import { orderLabel, paymentLabel, paymentNames } from '@common/constants';
import { UNASSIGNED_BRANCH } from './drilldown';
import { toVnClockParts } from './timeAnalytics';
import { downloadFile } from './csvExport';

const navy = 'FF162E48';
const teal = 'FF08796F';
const mint = 'FFE6F6F1';
const muted = 'FF455F74';
const white = 'FFFFFFFF';
const pale = 'FFF2F6FA';
const divider = 'FFDDE6ED';
const amount = '#,##0" ₫";[Red](#,##0" ₫");0" ₫"';
const percent = '0.0%;[Red]-0.0%;0.0%';
const count = '#,##0';
type Value = string | number | Date | undefined | null;
type Column = [label: string, width: number, format?: string];

function style(cell: Cell, bg: string, color: string, size = 11, bold = false) {
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
  cell.font = { name: 'Calibri', color: { argb: color }, size, bold };
  cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };
}

function band(sheet: Worksheet, row: number, text: string, height: number, bg: string, color: string, size: number) {
  sheet.mergeCells(row, 1, row, sheet.columns.length);
  const cell = sheet.getCell(row, 1);
  cell.value = text;
  style(cell, bg, color, size, size > 10);
  sheet.getRow(row).height = height;
}

function page(book: Workbook, title: string, widths: number[], subtitle: string, freeze = 4) {
  const sheet = book.addWorksheet(title, {
    views: [freeze
      ? { state: 'frozen', xSplit: 1, ySplit: freeze, showGridLines: false }
      : { state: 'normal', showGridLines: false }],
    properties: { tabColor: { argb: freeze ? teal : navy } },
    pageSetup: {
      paperSize: 9, orientation: widths.reduce((sum, width) => sum + width, 0) > 107 ? 'landscape' : 'portrait',
      fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: freeze ? '1:4' : undefined,
      horizontalDpi: 300, verticalDpi: 300,
      margins: { left: 0.35, right: 0.35, top: 0.45, bottom: 0.55, header: 0.2, footer: 0.25 },
    },
    headerFooter: { oddFooter: '&LBeokie PetCare&C&A&RTrang &P / &N' },
  });
  sheet.columns = widths.map(width => ({ width }));
  sheet.mergeCells(1, 1, 1, 2);
  sheet.mergeCells(1, 3, 1, widths.length);
  const brand = sheet.getCell('A1');
  const category = sheet.getCell('C1');
  brand.value = 'BEOKIE   /   PETCARE';
  category.value = 'BÁO CÁO KINH DOANH';
  style(brand, teal, white, 11, true);
  style(category, teal, white, 10);
  category.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };
  sheet.getRow(1).height = 27;
  band(sheet, 2, title, 39, navy, white, 19);
  band(sheet, 3, subtitle, 34, pale, muted, 10);
  return sheet;
}

function put(cell: Cell, value: Value, format: string | undefined) {
  cell.value = value == null ? null : format === percent && typeof value === 'number' ? value / 100 : value;
  if (format) cell.numFmt = format;
  if (typeof value === 'number') cell.alignment = { vertical: 'middle', horizontal: 'right', indent: 2 };
}

function dataSheet(book: Workbook, title: string, subtitle: string, columns: Column[], rows: Value[][]) {
  const sheet = page(book, title, columns.map(col => col[1]), subtitle);
  sheet.getRow(4).height = 34;
  columns.forEach(([label, , format], index) => {
    const cell = sheet.getCell(4, index + 1);
    cell.value = label;
    style(cell, navy, white, 10, true);
    if (format === amount || format === percent || format === count) {
      cell.alignment = { ...cell.alignment, horizontal: 'right', indent: 2 };
    }
  });
  if (!rows.length) {
    band(sheet, 5, 'Chưa có dữ liệu trong kỳ này.', 30, pale, muted, 10);
    return;
  }
  rows.forEach((row, i) => {
    let lines = 1;
    columns.forEach(([, width, format], j) => {
      const cell = sheet.getCell(i + 5, j + 1);
      const value = row[j];
      style(cell, i % 2 ? pale : white, j === 0 ? navy : muted, 11, j === 0);
      put(cell, value, format);
      if (j > 0) cell.border = { left: { style: 'thin', color: { argb: divider } } };
      if (typeof value === 'string') lines = Math.max(lines, Math.ceil(value.length / (width - 4)));
    });
    sheet.getRow(i + 5).height = Math.min(405, 12 + lines * 17);
  });
  sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + rows.length, column: columns.length } };
}

function overviewSheet(book: Workbook, data: AdminAnalyticsOverview, period: string, filters: string) {
  const { kpis: k, safety, funnel } = data;
  const sheet = page(book, 'Tổng quan', [23, 23, 24, 30], period, 0);
  band(sheet, 4, filters, 40, white, muted, 10);
  const highlights: [string, Value, string][] = [
    ['Doanh thu ghi nhận', k.totalRevenue, amount], ['Tăng trưởng', k.revenueGrowthPct, percent],
    ['Tổng đơn hàng', k.totalOrders, count], ['Đơn hoàn tất', k.completedOrders, count],
  ];
  highlights.forEach(([title, value, format], index) => {
    const caption = sheet.getCell(5, index + 1);
    style(caption, mint, teal, 10, true);
    caption.value = title;
    if (index) caption.border = { left: { style: 'medium', color: { argb: white } } };
    const cell = sheet.getCell(6, index + 1);
    style(cell, mint, navy, value == null ? 11 : 14, true);
    put(cell, value ?? 'Chưa có kỳ trước', format);
    cell.alignment = { ...caption.alignment, wrapText: false, shrinkToFit: true };
    cell.border = caption.border;
  });
  sheet.getRow(5).height = 22;
  sheet.getRow(6).height = 34;

  let row = 7;
  function section(title: string, items: [string, Value, string, string?][]) {
    band(sheet, row++, title, 25, navy, white, 11);
    items.forEach(([label, value, format, note], i) => {
      const bg = i % 2 ? pale : white;
      sheet.mergeCells(row, 1, row, 2);
      sheet.getRow(row).height = note && note.length > 30 ? 36 : 27;
      const name = sheet.getCell(row, 1);
      style(name, bg, navy);
      name.value = label;
      const cell = sheet.getCell(row, 3);
      style(cell, bg, teal, 11, true);
      put(cell, value ?? '—', format);
      cell.alignment = { vertical: 'middle', horizontal: 'right', indent: 2 };
      const suffix = sheet.getCell(row++, 4);
      style(suffix, bg, muted, 9);
      suffix.value = note ?? '';
      suffix.border = { left: { style: 'thin', color: { argb: divider } } };
    });
  }
  section('Doanh thu và khách hàng', [
    ['Doanh thu kỳ trước', k.previousRevenue, amount, k.revenueGrowthLabel],
    ['Giá trị đơn đang xử lý, chưa thu', k.processingOrderValue, amount],
    ['Chi tiêu bình quân trong kỳ', k.avgPeriodSpend, amount],
    ['Giá trị vòng đời bình quân (CLV)', k.avgClv, amount],
    ['Tỷ lệ lấp đầy lịch dịch vụ', k.slotCapacity ? k.avgUtilizationPct : null, percent, 'Theo ngày phục vụ'],
    ['Khách dịch vụ mua thêm phụ kiện', k.bookingCustomers ? k.crossSellRatePct : null, percent,
      k.bookingCustomers ? `${k.accessoryCustomers ?? 0} / ${k.bookingCustomers} khách` : ''],
    ['Khách dịch vụ mua kèm sản phẩm', k.mixedCustomers, count, 'Khách hàng'],
    ['Tỷ trọng đơn hỗn hợp', k.mixedOrderSharePct, percent],
  ]);
  section('Chuyển đổi', [
    ['Số phiên có mua hàng', funnel?.convertedSessions, count, 'Gồm mua nhanh'],
    ['Tỷ lệ phiên có mua hàng', funnel?.purchaseRatePct, percent],
    ['Tỷ lệ đi đủ các bước của phễu', funnel?.overallConversionPct, percent],
  ]);
  section('An toàn vận hành', [
    ['Tỷ lệ thanh toán lỗi', safety.paymentFailRatePct, percent],
    ['Tỷ lệ hủy đơn', safety.abnormalCancelRatePct, percent],
    ['Lượt nhấp nghi vấn', safety.blockedClicks, count],
    ['Cảnh báo xác thực', safety.authAnomalies, count, 'Toàn hệ thống'],
  ]);
}

async function save(book: Workbook, filename: string) {
  book.creator = 'Beokie PetCare';
  const buffer = await book.xlsx.writeBuffer();
  downloadFile(filename + '.xlsx', new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  }));
}

export async function exportOverview(data: AdminAnalyticsOverview, period: string, filters: string, filename: string) {
  const book = new Workbook();
  overviewSheet(book, data, period, filters);
  const revenue: Column = ['Doanh thu', 20, amount];
  const share: Column = ['Tỷ trọng', 16, percent];
  const orders: Column = ['Số đơn', 14, count];
  dataSheet(book, 'Doanh thu', period,
    [['Thời gian', 28], orders, revenue, ['Sản phẩm', 17, amount], ['Dịch vụ', 17, amount],
      ['Giá trị TB mỗi đơn', 19, amount], ['VNPAY', 17, amount], ['Tại quầy', 17, amount], ['COD', 17, amount]],
    (data.revenueSeries ?? []).map(p => [p.fullLabel || p.label, p.orders, p.revenue, p.productRevenue,
      p.serviceRevenue, p.avgOrderValue, p.vnpayRevenue, p.storeRevenue, p.codRevenue]));
  dataSheet(book, 'Kênh tiếp thị', period + '   •   So sánh tất cả kênh theo các bộ lọc còn lại',
    [['Kênh UTM', 28], ['Số phiên', 15, count], ['Phiên mua', 16, count], ['Chuyển đổi', 17, percent], orders, revenue],
    data.utmAttribution.map(u => [u.label, u.visits, u.convertedSessions, u.visits ? u.conversionRate : null, u.orders, u.revenue]));
  const steps = { visit: 'Truy cập', view: 'Xem chi tiết', intent: 'Thêm vào giỏ hoặc đặt lịch', checkout: 'Đến bước thanh toán', purchase: 'Mua hàng' };
  dataSheet(book, 'Phễu chuyển đổi', period + '   •   Chỉ tính các phiên đi theo trình tự',
    [['Giai đoạn', 37], ['Số phiên', 17, count], ['Chuyển đổi', 19, percent], ['Rời bỏ', 18, percent]],
    (data.funnel?.stages ?? []).map(s => [steps[s.key] ?? s.key, s.sessions, s.conversionPct, s.dropOffPct]));
  dataSheet(book, 'Chi nhánh', period + '   •   So sánh tất cả chi nhánh theo các bộ lọc còn lại',
    [['Chi nhánh', 36], ['Thành phố', 21], ['Đơn đã thu', 16, count], revenue, share, ['Công suất', 17, percent]],
    (data.branchDistribution ?? []).map(b => [b.name, b.city, b.orders, b.revenue, b.sharePct, b.branchId === UNASSIGNED_BRANCH ? null : b.avgUtilizationPct]));
  dataSheet(book, 'Danh mục', period + '   •   So sánh tất cả danh mục theo các bộ lọc còn lại',
    [['Danh mục', 37], ['Số lượng', 15, count], revenue, share],
    (data.categoryMix ?? []).map(c => [c.label, c.units, c.revenue, c.sharePct]));
  dataSheet(book, 'Sản phẩm và dịch vụ', period,
    [['Nhóm', 23], ['Tên sản phẩm hoặc dịch vụ', 50], ['Số lượng', 16, count], revenue, share, ['Tồn kho', 15, count]],
    ([
      ['Sản phẩm bán chạy', data.topProducts], ['Sản phẩm bán chậm', data.slowProducts],
      ['Dịch vụ nổi bật', data.topServices], ['Dịch vụ ít đặt', data.slowServices],
    ] as const).flatMap(([group, list]) => (list ?? []).map(p => [group, p.name, p.units, p.revenue, p.sharePct, p.stock])));
  dataSheet(book, 'Bán chéo', period + '   •   So sánh tất cả loại đơn theo các bộ lọc còn lại',
    [['Loại đơn', 34], ['Đơn đã thu', 16, count], revenue, ['Tỷ trọng đơn', 19, percent], ['Giá trị TB mỗi đơn', 22, amount]],
    data.crossSell.map(c => [c.label, c.orders, c.revenue, c.sharePct, c.avgOrderValue]));
  dataSheet(book, 'Khách hàng', period,
    [['Thời gian', 26], ['Khách hàng', 17, count], ['Khách mới', 17, count], ['Quay lại', 15, count], ['Tỷ lệ quay lại', 19, percent]],
    (data.customerRetention ?? []).map(c => [c.label, c.uniqueCustomers, c.newCustomers, c.returningCustomers, c.repeatRatePct]));
  dataSheet(book, 'Phân khúc CLV', period,
    [['Phân khúc', 26], ['Khách hàng', 17, count], revenue, share, ['CLV bình quân', 22, amount]],
    data.clvSegments.map(c => [c.tier, c.customers, c.totalRevenue, c.revenueSharePct, c.avgClv]));
  dataSheet(book, 'Xử lý đơn', period,
    [['Thời gian', 25], orders, ['Hoàn tất', 15, count], ['Đang chờ', 15, count], ['Đã hủy', 15, count], ['Tỷ lệ đạt', 16, percent]],
    (data.fulfillmentSla ?? []).map(f => [f.label, f.total, f.completedCount, f.pendingCount, f.cancelledCount, f.slaPct]));
  await save(book, filename);
}

export async function exportOrders(orders: AdminOrderRecord[], date: string) {
  const book = new Workbook();
  dataSheet(book, 'Danh sách đơn hàng', `${orders.length} đơn theo bộ lọc   •   Xuất ngày ${date.split('-').reverse().join('/')}   •   Giờ Việt Nam`,
    [['Mã đơn', 16], ['Thời gian tạo', 21, 'dd/mm/yyyy hh:mm'], ['Khách hàng', 23], ['Điện thoại', 16, '@'],
      ['Email', 29], ['Chi nhánh', 23], ['Phương thức', 18], ['Thanh toán', 19], ['Nguồn UTM', 15],
      ['Tổng tiền', 19, amount], ['Trạng thái đơn', 21]],
    orders.map(o => [o.orderCode, new Date(toVnClockParts(o.createdAt).dateTimeKey + 'Z'), o.customerName,
      o.customerPhone, o.customerEmail, o.branchName, paymentNames[o.paymentMethod ?? 'VNPAY'], paymentLabel(o),
      o.utmSource ?? 'direct', o.totalAmount, orderLabel(o)]));
  await save(book, 'beokie-orders-' + date);
}
