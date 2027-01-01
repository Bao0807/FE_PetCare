'use client';

import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@lib/router-compat';
import { toast } from 'sonner';
import { ROUTES } from '@common/constants';
import { useAuthStore } from '@stores/auth.store';
import { CUSTOMER_CHAT, getChatAlerts, supportConversationPath } from './supportChatApi';
import { newChatAlerts } from './chatMessages';
import { CHAT_QUERY_ROOT } from './useChatTranscript';

function useAlerts(poll: boolean) {
  const user = useAuthStore(s => s.user);
  const token = useAuthStore(s => s.accessToken);
  const allowed = Boolean(token && user && ['ADMIN', 'STAFF', 'CUSTOMER'].includes(user.role));
  const alerts = useQuery({
    queryKey: [CHAT_QUERY_ROOT, user?.id, user?.role, 'alerts'],
    queryFn: ({ signal }) => getChatAlerts(signal),
    enabled: poll && allowed,
    refetchInterval: poll ? 5000 : false,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });
  return allowed && !alerts.isError ? alerts.data : undefined;
}

// Only the layout polls. The sidebar, account tabs and floating button observe the same cache.
export function ChatDot() {
  const alerts = useAlerts(false);
  if (!alerts?.length) return null;
  return (
    <span className="inline-flex size-2.5 shrink-0 rounded-full bg-red-600 ring-2 ring-white" title="Có tin nhắn chưa đọc">
      <span className="sr-only">Có tin nhắn chưa đọc</span>
    </span>
  );
}

export function ChatNotifications() {
  const alerts = useAlerts(true);
  const user = useAuthStore(s => s.user);
  const client = useQueryClient();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user || !alerts?.length) {
      toast.dismiss('support-chat-notification');
      return;
    }
    const prefix = [CHAT_QUERY_ROOT, user.id, user.role];
    const seenKey = [...prefix, 'notified'];
    const seen = new Map(client.getQueryData<Map<string, number>>(seenKey));
    const fresh = newChatAlerts(alerts, seen);
    if (!fresh.length) return;
    client.setQueryData(seenKey, seen);
    const customer = user.role === 'CUSTOMER';
    const unseen = fresh.filter(item => {
      const path = customer ? CUSTOMER_CHAT : supportConversationPath(item.conversationId);
      return !client.getQueryCache().find({ queryKey: [...prefix, 'messages', path] })?.isActive();
    });
    if (!unseen.length) return;
    const latest = unseen[0];
    const inbox = user.role === 'ADMIN' ? ROUTES.ADMIN_MESSAGES : ROUTES.STAFF_MESSAGES;
    const destination = customer ? ROUTES.ACCOUNT_MESSAGES : inbox + '?thread=' + encodeURIComponent(latest.conversationId);
    const title = customer ? latest.senderName + ' đã trả lời bạn'
      : latest.handoffVersion ? 'Bạn vừa được giao hỗ trợ ' + latest.senderName
      : unseen.length === 1 ? 'Tin nhắn mới từ ' + latest.senderName : 'Nhiều khách hàng vừa nhắn tin';
    toast.info(title, {
      id: 'support-chat-notification',
      duration: 6500,
      action: { label: 'Xem tin', onClick: () => navigate(destination) },
    });
  }, [alerts, client, navigate, user]);

  useEffect(() => () => { toast.dismiss('support-chat-notification'); }, [user?.id]);
  return null;
}
