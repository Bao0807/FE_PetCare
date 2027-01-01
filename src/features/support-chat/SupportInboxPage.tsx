'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CircleCheck, Clock3, Headset, Inbox as InboxIcon, MessagesSquare, UserRound, type LucideIcon } from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from '@lib/router-compat';
import { Button, SeoHead } from '@common/components';
import { ROUTES } from '@common/constants';
import { cn, formatDateTimeVi } from '@common/utils';
import { useAuthStore } from '@stores/auth.store';
import { ChatTranscript } from './ChatTranscript';
import { ConversationStatus, CustomerAvatar } from './InboxIdentity';
import { getInbox, supportConversationPath, type InboxFilter } from './supportChatApi';
import { CHAT_QUERY_ROOT } from './useChatTranscript';

const filters: [InboxFilter, string, LucideIcon][] = [
  ['ALL', 'Tất cả', InboxIcon], ['WAITING', 'Chờ nhận', Clock3], ['MINE', 'Của tôi', UserRound],
  ['IN_PROGRESS', 'Đang hỗ trợ', Headset], ['RESOLVED', 'Đã xong', CircleCheck],
];

export default function SupportInboxPage() {
  const user = useAuthStore(state => state.user);
  const token = useAuthStore(state => state.accessToken);
  if (!token || !user || (user.role !== 'STAFF' && user.role !== 'ADMIN')) {
    return <p role="alert" className="p-4 text-sm">Hộp thư chỉ dành cho nhân viên và admin.</p>;
  }
  return <Inbox key={user.id + ':' + user.role} accountId={user.id} role={user.role} />;
}

function Inbox({ accountId, role }: { accountId: string; role: 'STAFF' | 'ADMIN' }) {
  const navigate = useNavigate();
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState<InboxFilter>('ALL');
  const [params, setParams] = useSearchParams();
  const active = params.get('thread');
  function select(id?: string) {
    setParams(id ? { thread: id } : {}, { replace: true });
  }
  const { pathname } = useLocation();
  const staffPortal = pathname === ROUTES.STAFF_MESSAGES;
  const handleGoBack = () => {
    const fallback = role === 'STAFF' ? ROUTES.STAFF_CHECKIN : ROUTES.ADMIN_DASHBOARD;
    if (typeof window !== 'undefined' && document.referrer) {
      try {
        const refOrigin = new URL(document.referrer).origin;
        if (refOrigin === window.location.origin && window.history.length > 1) {
          navigate(-1);
          return;
        }
      } catch {
        // Invalid referrer — navigate deterministically
      }
    }
    navigate(fallback);
  };
  const inbox = useQuery({
    queryKey: [CHAT_QUERY_ROOT, accountId, role, 'inbox', filter, page],
    queryFn: ({ signal }) => getInbox(page, filter, signal),
    staleTime: 0,
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  return (
    <div className={cn('space-y-4', staffPortal && 'mx-auto w-full max-w-6xl px-4 py-5 sm:px-6')}>
      <SeoHead
        title="Chat hỗ trợ & Chăm sóc khách hàng"
        description="Đọc và phản hồi yêu cầu hỗ trợ, chăm sóc khách hàng Beokie PetCare."
        noIndex
      />
      {staffPortal ? (
        <button
          type="button"
          onClick={handleGoBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline cursor-pointer"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Quay lại trang trước
        </button>
      ) : null}
      <header className="flex items-center gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
          <MessagesSquare className="size-6" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          {staffPortal ? (
            <h1 className="font-serif text-2xl font-semibold text-ink sm:text-3xl">
              Chat hỗ trợ &amp; Chăm sóc khách hàng
            </h1>
          ) : (
            <h2 className="font-serif text-2xl font-semibold text-ink sm:text-3xl">
              Chat hỗ trợ &amp; Chăm sóc khách hàng
            </h2>
          )}
          <p className="text-sm text-ink-muted">Hội thoại khách hàng từ mọi chi nhánh</p>
        </div>
      </header>
      <div className="grid min-h-[26rem] overflow-hidden rounded-2xl border border-surface-border bg-white md:h-[min(43rem,76dvh)] md:grid-cols-[minmax(14rem,20rem)_minmax(0,1fr)]">
        <section aria-label="Danh sách hội thoại" className={cn('min-h-0 min-w-0 flex-col md:flex md:border-r md:border-surface-border', active ? 'hidden' : 'flex')}>
          <div className="flex flex-wrap gap-1 border-b border-surface-border p-3" aria-label="Lọc hội thoại">
            {filters.map(([value, label, Icon]) => (
              <button key={value} type="button" aria-pressed={filter === value}
                onClick={() => { setFilter(value); setPage(0); select(); }}
                className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors',
                  filter === value ? 'bg-primary text-white' : 'bg-surface-subtle text-ink-muted hover:text-ink')}>
                <Icon className="size-3.5" aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {inbox.isPending ? <p role="status" className="px-4 py-6 text-sm text-ink-muted">Đang tải hội thoại…</p> : null}
            {inbox.isError ? (
              <div role="status" className="space-y-2 px-4 py-6 text-sm text-ink-muted">
                <p>Không tải được hộp thư.</p>
                <Button variant="secondary" size="sm" onClick={() => void inbox.refetch()}>Thử lại</Button>
              </div>
            ) : null}
            {inbox.data?.conversations.length === 0 ? <p className="px-4 py-6 text-sm text-ink-muted">Không có hội thoại trong mục này.</p> : null}
            <ul className="divide-y divide-surface-border">
              {inbox.data?.conversations.map(item => (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-pressed={active === item.id}
                    className={cn('flex w-full min-w-0 items-start gap-2.5 border-l-4 px-3 py-3.5 text-left focus-visible:outline-primary',
                      active === item.id ? 'border-primary bg-primary/5' : 'border-transparent hover:bg-surface-subtle')}
                    onClick={() => select(item.id)}
                  >
                    <CustomerAvatar name={item.customerName} />
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-ink">{item.customerName}</span>
                        <time className="shrink-0 text-[10px] text-ink-muted" dateTime={item.updatedAt}>{formatDateTimeVi(item.updatedAt)}</time>
                      </span>
                      <span className="truncate text-xs text-ink-muted">{item.lastMessageBody}</span>
                      <span className="mt-1 flex items-center justify-between gap-2">
                        <ConversationStatus thread={item} />
                        {item.unread && <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">Tin mới</span>}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {page > 0 || inbox.data?.hasMore ? (
            <nav aria-label="Trang hội thoại" className="flex justify-between gap-2 border-t border-surface-border p-3">
              <Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage(value => value - 1)}>Trang trước</Button>
              <Button size="sm" variant="secondary" disabled={!inbox.data?.hasMore} onClick={() => setPage(value => value + 1)}>Trang sau</Button>
            </nav>
          ) : null}
        </section>
        {active ? (
          <section aria-label="Hội thoại" className="flex h-[min(40rem,76dvh)] min-h-[26rem] min-w-0 flex-col md:h-full md:min-h-0">
            <div className="flex items-center gap-2 border-b border-surface-border px-4 py-2.5 md:sr-only">
              <Button type="button" variant="ghost" size="sm" onClick={() => select()} className="md:hidden" aria-label="Về danh sách hội thoại">
                <ArrowLeft className="size-4" aria-hidden="true" />
              </Button>
              <h2 className="min-w-0 truncate font-serif text-lg font-semibold text-ink">Trao đổi với khách hàng</h2>
            </div>
            <ChatTranscript key={active} path={supportConversationPath(active)} accountId={accountId} role={role} />
          </section>
        ) : (
          <div className="hidden min-w-0 place-content-center gap-3 text-center text-sm text-ink-muted md:grid">
            <MessagesSquare className="mx-auto size-14 rounded-2xl bg-primary/10 p-3.5 text-primary" aria-hidden="true" />
            Chọn một hội thoại để phản hồi.
          </div>
        )}
      </div>
    </div>
  );
}
