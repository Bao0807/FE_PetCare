import type { ChatAlert, ChatMessage, SenderRole } from './supportChatApi';

export function mergeMessages(previous: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byNumber = new Map(previous.map(message => [message.number, message]));
  for (const message of incoming) byNumber.set(message.number, message);
  return [...byNumber.values()].sort((a, b) => a.number - b.number);
}

export function chatRoleLabel(role: SenderRole) {
  if (role === 'STAFF') return 'Nhân viên';
  if (role === 'ADMIN') return 'Admin';
  return 'Khách hàng';
}

// Alert numbers are local to one conversation. Track them independently across polling cycles.
export function newChatAlerts(alerts: ChatAlert[], seen: Map<string, number>) {
  const fresh = alerts.filter(item => {
    const key = item.conversationId;
    const handoffKey = key + '/handoff';
    const message = item.number > (seen.get(key) ?? 0);
    const transfer = (item.handoffVersion ?? 0) > (seen.get(handoffKey) ?? 0);
    if (message) seen.set(key, item.number);
    if (transfer && item.handoffVersion) seen.set(handoffKey, item.handoffVersion);
    return message || transfer;
  });
  return fresh;
}
