import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatNotificationDisplay } from '../src/features/account/utils/notificationDisplay.ts';

function makeNotif(overrides) {
  return {
    id: 'ntf_1',
    category: 'ORDER',
    tone: 'info',
    title: '',
    message: '',
    createdAt: '2027-01-02T07:00:00Z',
    isRead: false,
    orderCode: 'PC736648',
    ...overrides,
  };
}

test('rewrites redundant OrderOperations status echoes into concise professional copy', () => {
  const preparing = formatNotificationDisplay(
    makeNotif({
      title: 'Đang chuẩn bị hàng',
      message: 'Đơn #PC736648 · Đang chuẩn bị hàng',
    })
  );
  assert.equal(preparing.title, 'Đơn #PC736648 đang được đóng gói');
  assert.equal(
    preparing.description,
    'Cửa hàng đang kiểm tra và chuẩn bị sản phẩm cho đơn hàng của bạn.'
  );
  assert.equal(preparing.showOrderTag, false);

  const codDone = formatNotificationDisplay(
    makeNotif({
      title: 'Đã giao hàng và thu đủ tiền COD. Đơn đã hoàn tất',
      message: 'Đơn #PC736648 · Đã giao hàng và thu đủ tiền COD. Đơn đã hoàn tất',
    })
  );
  assert.equal(codDone.title, 'Đơn #PC736648 đã giao & hoàn tất');
  assert.equal(codDone.tone, 'success');
  assert.match(codDone.description, /thu đủ tiền COD/);
  assert.equal(codDone.showOrderTag, false);
});

test('formats expired 5m notification accurately without booking-only phrasing', () => {
  const expired = formatNotificationDisplay(
    makeNotif({
      tone: 'warning',
      title: 'Đơn #PC936375 đã tự hủy do quá hạn 5 phút',
      message: 'Đơn chờ thanh toán VNPay quá 5 phút đã tự động hủy và nhả chỗ để khách hàng khác đặt lịch.',
      orderCode: 'PC936375',
    })
  );
  assert.equal(expired.title, 'Đơn #PC936375 đã hủy do quá hạn thanh toán');
  assert.doesNotMatch(expired.description, /đặt lịch/);
  assert.equal(expired.showOrderTag, false);
});

test('strips generic duplicate middle text when message echoes title', () => {
  const unknown = formatNotificationDisplay(
    makeNotif({
      title: 'Cập nhật mới cho lịch hẹn',
      message: 'Đơn #PC736648 · Cập nhật mới cho lịch hẹn.',
      category: 'BOOKING',
    })
  );
  assert.equal(unknown.title, 'Cập nhật mới cho lịch hẹn');
  assert.equal(unknown.description, '');
  assert.equal(unknown.showOrderTag, true);
});

test('formats admin/vnpay cancel-refund notifications consistently without 1-3 day promise', () => {
  const refundPending = formatNotificationDisplay(
    makeNotif({
      title: 'Đã hủy đơn · Chờ xác nhận hoàn tiền',
      message: 'Đơn #PC736648 · Đã hủy đơn · Chờ xác nhận hoàn tiền',
    })
  );
  assert.equal(refundPending.title, 'Đơn #PC736648 đã hủy · Chờ xác nhận hoàn tiền');
  assert.equal(refundPending.tone, 'warning');
  assert.doesNotMatch(refundPending.description, /1–3 ngày|1-3 ngày/);
});
