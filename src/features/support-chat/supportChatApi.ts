import type { OrderStatus } from '@common/constants';
import type { MediaAttachmentItem, MediaAttachmentPayload } from '@common/types';
import { apiRequest } from '@lib/apiClient';

export type SenderRole = 'CUSTOMER' | 'STAFF' | 'ADMIN';

export interface ChatAttachedOrder {
  orderId: string;
  orderCode: string;
  status: OrderStatus;
  fulfillmentStatus?: string | null;
  refundStatus?: string | null;
  paymentStatus?: string | null;
  paymentMethod?: string | null;
  orderType?: string | null;
  totalAmount: number;
  createdAt: string;
  itemCount: number;
  summaryText: string;
  thumbnailUrl?: string | null;
}

export interface ChatMessage {
  number: number;
  senderName: string;
  senderRole: SenderRole;
  body: string;
  createdAt: string;
  mine: boolean;
  attachments?: MediaAttachmentItem[];
  attachedOrder?: ChatAttachedOrder | null;
}

export interface ChatConversation {
  id: string;
  customerName: string;
  updatedAt: string;
  lastMessageNumber: number;
  lastMessageBody: string;
  lastResponderName: string | null;
  lastResponderRole: SenderRole | null;
  status: 'WAITING' | 'IN_PROGRESS' | 'RESOLVED';
  assignmentVersion: number;
  assigneeName: string | null;
  assigneeRole: SenderRole | null;
  assignedToMe: boolean;
  assignedAt: string | null;
  awaitingFirstReply: boolean;
  unread: boolean;
}

interface MessagePage {
  messages: ChatMessage[];
  hasMore: boolean;
}

interface InboxPage {
  conversations: ChatConversation[];
  hasMore: boolean;
}

export interface SendChatMessage {
  clientMessageId: string;
  body: string;
  attachedOrderId?: string | null;
  attachments?: MediaAttachmentPayload[];
}

const CHAT_ROOT = '/support-chat';
export const CUSTOMER_CHAT = CHAT_ROOT + '/customer';
export const SUPPORT_INBOX = CHAT_ROOT + '/inbox';

export function supportConversationPath(id: string) {
  return SUPPORT_INBOX + '/' + encodeURIComponent(id);
}

export function getMessages(path: string, cursor: { before?: number; after?: number }, signal?: AbortSignal) {
  const query = new URLSearchParams();
  if (cursor.before !== undefined) query.set('before', String(cursor.before));
  if (cursor.after !== undefined) query.set('after', String(cursor.after));
  const search = query.toString();
  return apiRequest<MessagePage>(path + '/messages' + (search ? '?' + search : ''), { signal });
}

export function getRecentCustomerOrders(signal?: AbortSignal) {
  return apiRequest<ChatAttachedOrder[]>(CUSTOMER_CHAT + '/recent-orders', { signal });
}

export type InboxFilter = 'ALL' | 'MINE' | ChatConversation['status'];
export type ChatAction = 'CLAIM' | 'TAKEOVER' | 'TRANSFER' | 'RESOLVE' | 'RELEASE';

export interface ChatAlert {
  conversationId: string;
  number: number;
  senderName: string;
  sentAt: string;
  handoffVersion: number | null;
}

export function getChatAlerts(signal?: AbortSignal) {
  return apiRequest<ChatAlert[]>(CHAT_ROOT + '/alerts', { signal });
}

export function getAgents(signal?: AbortSignal) {
  return apiRequest<{ id: string; name: string; role: SenderRole }[]>(CHAT_ROOT + '/agents', { signal });
}

export function changeAssignment(path: string, request: {
  action: ChatAction;
  version: number;
  through: number;
  targetId?: string;
}) {
  return apiRequest<ChatConversation>(path + '/assignment', { method: 'POST', body: JSON.stringify(request) });
}

export function getInbox(page: number, filter: InboxFilter, signal?: AbortSignal) {
  return apiRequest<InboxPage>(SUPPORT_INBOX + '?page=' + page + '&filter=' + filter, { signal });
}

export async function getConversation(path: string, signal?: AbortSignal) {
  if (path === CUSTOMER_CHAT) {
    const result = await apiRequest<{ conversation: ChatConversation | null }>(path, { signal });
    return result.conversation;
  }
  return apiRequest<ChatConversation>(path, { signal });
}

export function sendMessage(path: string, request: SendChatMessage) {
  return apiRequest<ChatMessage>(path + '/messages', { method: 'POST', body: JSON.stringify(request) });
}

export function markRead(path: string, through: number, assignmentVersion?: number) {
  return apiRequest<void>(path + '/read', { method: 'PUT', body: JSON.stringify({ through, assignmentVersion }) });
}
