import type {
  CustomerNotification,
  NotificationCategory,
  NotificationTone,
} from '../../../common/types/notification.types';

export interface NotificationDisplay {
  title: string;
  description: string;
  tone: NotificationTone;
  categoryLabel: string;
  orderCode: string | null;
  showOrderTag: boolean;
}

const CATEGORY_LABEL: Record<NotificationCategory, string> = {
  BOOKING: 'Lịch hẹn Spa',
  ORDER: 'Đơn hàng',
  VACCINE: 'Tiêm phòng',
};

interface StatusTemplate {
  title: (orderPrefix: string, orderCode: string | null, completed: boolean) => string;
  description: (completed: boolean) => string;
  tone: NotificationTone;
}

const ORDER_STATUS_TEMPLATES: Record<string, StatusTemplate> = {
  'Đang chuẩn bị hàng': {
    title: (prefix) => `${prefix} đang được đóng gói`,
    description: () => 'Cửa hàng đang kiểm tra và chuẩn bị sản phẩm cho đơn hàng của bạn.',
    tone: 'info',
  },
  'Đơn đang được giao': {
    title: (prefix) => `${prefix} đang trên đường giao`,
    description: () =>
      'Đơn hàng đã bàn giao cho đơn vị vận chuyển. Vui lòng chú ý điện thoại để nhận hàng.',
    tone: 'info',
  },
  'Hàng đã sẵn sàng, mời bạn đến nhận tại chi nhánh': {
    title: (prefix) => `${prefix} đã sẵn sàng tại chi nhánh`,
    description: () =>
      'Sản phẩm của bạn đã được chuẩn bị xong, mời bạn ghé quầy tại chi nhánh để nhận hàng.',
    tone: 'success',
  },
  'Đã giao hàng và thu đủ tiền COD': {
    title: (prefix, _code, completed) =>
      completed ? `${prefix} đã giao & hoàn tất` : `${prefix} đã giao & thu COD`,
    description: () =>
      'Đã giao hàng thành công và xác nhận thu đủ tiền COD. Cảm ơn bạn đã tin chọn Beokie PetCare.',
    tone: 'success',
  },
  'Đã giao hàng': {
    title: (prefix, _code, completed) =>
      completed ? `${prefix} đã giao & hoàn tất` : `${prefix} đã giao thành công`,
    description: () =>
      'Đơn hàng đã được giao đến địa chỉ của bạn. Cảm ơn bạn đã mua sắm tại Beokie PetCare.',
    tone: 'success',
  },
  'Đã nhận hàng tại chi nhánh': {
    title: (prefix, _code, completed) =>
      completed ? `${prefix} đã nhận & hoàn tất` : `${prefix} đã nhận tại chi nhánh`,
    description: () =>
      'Cảm ơn bạn đã nhận hàng tại chi nhánh. Bạn có thể đánh giá sản phẩm ngay trong đơn hàng.',
    tone: 'success',
  },
  'Đang giao lại': {
    title: (prefix) => `${prefix} đang được giao lại`,
    description: () =>
      'Đơn vị vận chuyển đang sắp xếp giao lại đơn hàng trong thời gian sớm nhất.',
    tone: 'warning',
  },
  'Giao hàng thất bại': {
    title: (prefix) => `${prefix} giao chưa thành công`,
    description: () =>
      'Đơn vị vận chuyển chưa thể liên hệ giao hàng. Cửa hàng sẽ hỗ trợ xử lý lại cho bạn.',
    tone: 'danger',
  },
  'Đã thu đủ tiền tại quầy': {
    title: (prefix, code, completed) =>
      completed
        ? `${prefix} đã thanh toán & hoàn tất`
        : code
          ? `Đã thanh toán tại quầy · #${code}`
          : 'Đã xác nhận thanh toán tại quầy',
    description: (completed) =>
      completed
        ? 'Cửa hàng đã xác nhận thu đủ tiền tại quầy và hoàn tất đơn hàng.'
        : 'Khoản thanh toán tại quầy cho đơn hàng của bạn đã được xác nhận thành công.',
    tone: 'success',
  },
  'Đã hoàn tất đơn': {
    title: (prefix) => `${prefix} đã hoàn tất`,
    description: () =>
      'Toàn bộ đơn hàng đã hoàn thành. Bạn có thể xem hóa đơn hoặc để lại đánh giá trải nghiệm.',
    tone: 'success',
  },
  'Đã nhận lại hàng và hủy đơn': {
    title: (prefix) => `${prefix} đã hoàn hàng & hủy`,
    description: () => 'Cửa hàng đã xác nhận nhận lại hàng và đóng đơn hàng.',
    tone: 'warning',
  },
  'Đã nhận lại hàng và hủy đơn · Chờ hoàn tiền': {
    title: (prefix) => `${prefix} đã hoàn hàng · Chờ hoàn tiền`,
    description: () =>
      'Cửa hàng đã nhận lại hàng và đang xử lý hoàn tiền về tài khoản thanh toán của bạn.',
    tone: 'warning',
  },
  'Đã hủy đơn': {
    title: (prefix) => `${prefix} đã được hủy`,
    description: () => 'Đơn hàng đã được hủy và hoàn trả tồn kho / khung giờ.',
    tone: 'danger',
  },
  'Đã hủy đơn · Chờ hoàn tiền': {
    title: (prefix) => `${prefix} đã hủy · Chờ xác nhận hoàn tiền`,
    description: () =>
      'Đơn hàng đã hủy và hoàn trả tồn kho / khung giờ. Giao dịch chuyển sang Chờ xác nhận hoàn tiền.',
    tone: 'warning',
  },
  'Đã hủy đơn · Chờ xác nhận hoàn tiền': {
    title: (prefix) => `${prefix} đã hủy · Chờ xác nhận hoàn tiền`,
    description: () =>
      'Đơn hàng đã hủy và hoàn trả tồn kho / khung giờ. Bạn có thể xác nhận hoàn tiền mô phỏng trên trang Đơn hàng của tôi.',
    tone: 'warning',
  },
  'Đã xác nhận hoàn đủ tiền': {
    title: (prefix) => `${prefix} đã hoàn tiền thành công`,
    description: () => 'Khoản hoàn tiền cho đơn hàng của bạn đã được xác nhận.',
    tone: 'success',
  },
};

function extractOrderCode(item: Pick<CustomerNotification, 'orderCode' | 'title' | 'message'>): string | null {
  if (item.orderCode?.trim()) {
    return item.orderCode.trim().replace(/^#/, '');
  }
  const combined = `${item.title} ${item.message}`;
  const match = combined.match(/#([A-Z]{2}\d{4,}|\d{5,})/i);
  return match ? match[1].toUpperCase() : null;
}

function normalizeComparisonText(value: string): string {
  return value
    .trim()
    .replace(/[.!?…]+$/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function stripRedundantOrderPrefix(message: string, orderCode: string | null): string {
  let cleaned = message.trim();
  if (orderCode) {
    const escaped = orderCode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    cleaned = cleaned.replace(new RegExp(`^Đơn\\s+#?${escaped}\\s*[·:\\-–]\\s*`, 'i'), '');
  } else {
    cleaned = cleaned.replace(/^Đơn\s+#?[A-Z0-9-]+\s*[·:\\-–]\s*/i, '');
  }
  return cleaned.trim();
}

export function formatNotificationDisplay(item: CustomerNotification): NotificationDisplay {
  const orderCode = extractOrderCode(item);
  const orderPrefix = orderCode ? `Đơn #${orderCode}` : 'Đơn hàng';
  const categoryLabel = CATEGORY_LABEL[item.category] ?? 'Thông báo';

  const rawTitle = (item.title || '').trim();
  const rawMessage = (item.message || '').trim();
  const completedSuffix = /\.\s*Đơn đã hoàn tất\.?$/i.test(rawTitle);
  const baseTitle = rawTitle.replace(/\.\s*Đơn đã hoàn tất\.?$/i, '').trim();

  const template = ORDER_STATUS_TEMPLATES[baseTitle];
  if (template) {
    const title = template.title(orderPrefix, orderCode, completedSuffix);
    return {
      title,
      description: template.description(completedSuffix),
      tone: item.tone === 'info' ? template.tone : item.tone,
      categoryLabel,
      orderCode,
      showOrderTag: Boolean(orderCode) && !title.includes(`#${orderCode}`),
    };
  }

  const expiredMatch = rawTitle.match(/^Đơn\s+#?([A-Z0-9-]+)\s+đã tự hủy do quá hạn 5 phút$/i);
  if (expiredMatch) {
    const expiredCode = expiredMatch[1];
    const title = `Đơn #${expiredCode} đã hủy do quá hạn thanh toán`;
    return {
      title,
      description: 'Giao dịch VNPay chưa hoàn tất trong 5 phút nên hệ thống đã tự động hủy đơn.',
      tone: item.tone === 'info' ? 'warning' : item.tone,
      categoryLabel,
      orderCode: expiredCode,
      showOrderTag: false,
    };
  }

  const visitMatch = baseTitle.match(
    /^Bé\s+(.+?)\s+(đang được phục vụ|đã làm xong dịch vụ\. Mời bạn đến đón bé|đã được bàn giao)$/i
  );
  if (visitMatch) {
    const [, petName, visitPhase] = visitMatch;
    const phaseLower = visitPhase.toLowerCase();
    let title = rawTitle;
    let description = '';
    let tone: NotificationTone = item.tone;

    if (phaseLower.startsWith('đang được phục vụ')) {
      title = `Bé ${petName} đang được chăm sóc`;
      description = 'Kỹ thuật viên đang thực hiện dịch vụ cho bé tại chi nhánh.';
      tone = item.tone === 'info' ? 'info' : item.tone;
    } else if (phaseLower.startsWith('đã làm xong')) {
      title = `Bé ${petName} đã hoàn tất dịch vụ`;
      description = 'Mời bạn ghé quầy lễ tân chi nhánh để đón bé về nhé.';
      tone = 'success';
    } else {
      title = completedSuffix
        ? `Bé ${petName} đã bàn giao & hoàn tất lịch hẹn`
        : `Bé ${petName} đã được bàn giao`;
      description = 'Cảm ơn bạn đã tin tưởng sử dụng dịch vụ tại Beokie PetCare.';
      tone = 'success';
    }

    return {
      title,
      description,
      tone,
      categoryLabel,
      orderCode,
      showOrderTag: Boolean(orderCode) && !title.includes(`#${orderCode}`),
    };
  }

  const strippedMessage = stripRedundantOrderPrefix(rawMessage, orderCode)
    .replace(/\bPetCare đã nhận thanh toán/g, 'Beokie PetCare đã nhận thanh toán')
    .replace(/\btại PetCare\b/g, 'tại Beokie PetCare');

  const titleNorm = normalizeComparisonText(rawTitle);
  const baseNorm = normalizeComparisonText(baseTitle);
  const msgNorm = normalizeComparisonText(strippedMessage);

  const isDuplicateMessage =
    !msgNorm || msgNorm === titleNorm || (Boolean(baseNorm) && msgNorm === baseNorm);

  const cleanTitle = rawTitle.replace(/\btại PetCare\b/g, 'tại Beokie PetCare');

  return {
    title: cleanTitle,
    description: isDuplicateMessage ? '' : strippedMessage,
    tone: item.tone,
    categoryLabel,
    orderCode,
    showOrderTag: Boolean(orderCode) && !cleanTitle.includes(`#${orderCode}`),
  };
}
