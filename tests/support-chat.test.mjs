import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chatRoleLabel, mergeMessages, newChatAlerts } from '../src/features/support-chat/chatMessages.ts';

test('history, polling and send results merge by message number', () => {
  const messages = mergeMessages([
    { number: 3, senderName: 'Minh Anh', senderRole: 'STAFF' },
    { number: 5, senderName: 'Khách', senderRole: 'CUSTOMER' },
  ], [
    { number: 4, senderName: 'Bảo', senderRole: 'ADMIN' },
    { number: 5, senderName: 'Khách', senderRole: 'CUSTOMER' },
    { number: 2, senderName: 'Khách', senderRole: 'CUSTOMER' },
  ]);
  assert.deepEqual(messages.map(message => message.number), [2, 3, 4, 5]);
  assert.equal(messages[1].senderName, 'Minh Anh');
  assert.equal(messages[2].senderName, 'Bảo');
  assert.equal(chatRoleLabel(messages[1].senderRole), 'Nhân viên');
  assert.equal(chatRoleLabel(messages[2].senderRole), 'Admin');
});

test('new alerts are emitted only once per thread and message, even when the list changes', () => {
  const seen = new Map();
  const first = { conversationId: 'one', number: 3 };
  const second = { conversationId: 'two', number: 3 };
  const next = { conversationId: 'two', number: 4 };
  assert.deepEqual(newChatAlerts([first, second], seen), [first, second]);
  assert.deepEqual(newChatAlerts([second], seen), []);
  assert.deepEqual(newChatAlerts([first, next], seen), [next]);
  assert.deepEqual(newChatAlerts([second], seen), []);
  const transfer = { ...next, handoffVersion: 2 };
  assert.deepEqual(newChatAlerts([transfer], seen), [transfer]);
  assert.deepEqual(newChatAlerts([transfer], seen), []);
});
