'use client';

import { ChatTranscript } from './ChatTranscript';
import { CUSTOMER_CHAT } from './supportChatApi';
import { SeoHead } from '@common/components';
import { useAuthStore } from '@stores/auth.store';

export default function CustomerChatPage() {
  const user = useAuthStore(state => state.user);
  const token = useAuthStore(state => state.accessToken);
  if (!user || !token || user.role !== 'CUSTOMER') {
    return <p className="rounded-xl border border-surface-border p-4 text-sm">Hãy đăng nhập bằng tài khoản khách hàng để dùng chat.</p>;
  }
  return (
    <section className="flex h-[min(42rem,78dvh)] min-h-[24rem] flex-col overflow-hidden rounded-2xl border border-surface-border bg-white">
      <SeoHead title="Tin nhắn hỗ trợ PetCare" description="Xem hội thoại hỗ trợ của bạn." noIndex />
      <header className="border-b border-surface-border px-4 py-3">
        <h1 className="font-serif text-xl font-semibold text-ink">Tin nhắn hỗ trợ</h1>
      </header>
      <ChatTranscript key={user.id} path={CUSTOMER_CHAT} accountId={user.id} role={user.role} />
    </section>
  );
}
