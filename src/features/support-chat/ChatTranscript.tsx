import { Info, LoaderCircle, MessageCircle, Send } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '@common/components';
import { cn, formatDateTimeVi } from '@common/utils';
import { ApiError } from '@lib/apiClient';
import { chatRoleLabel } from './chatMessages';
import type { SendChatMessage } from './supportChatApi';
import { AssignmentBar } from './AssignmentBar';
import { useChatTranscript } from './useChatTranscript';

interface ChatTranscriptProps {
  path: string;
  accountId: string;
  role: string;
}

function accessDenied(error: unknown) {
  return error instanceof ApiError && [401, 403, 404].includes(error.status);
}

export function ChatTranscript({ path, accountId, role }: ChatTranscriptProps) {
  const { conversation, transcript, send, loadOlder, read, assignment } = useChatTranscript(path, accountId, role);
  const inputId = useId();
  const [draft, setDraft] = useState('');
  const [atBottom, setAtBottom] = useState(true);
  const scrollArea = useRef<HTMLDivElement>(null);
  const preserveScroll = useRef<{ height: number; top: number } | null>(null);
  const attemptedSend = useRef<SendChatMessage | null>(null);
  const requestedRead = useRef('');
  const messages = transcript.data?.messages;
  const firstNumber = messages?.[0]?.number;
  const lastNumber = messages?.[messages.length - 1]?.number;
  const fetchedThrough = transcript.data?.fetchedThrough ?? 0;
  const thread = conversation.data;
  const canSend = role === 'CUSTOMER' || Boolean(thread?.assignedToMe && !conversation.isError && !assignment.isPending);
  const denied = accessDenied(conversation.error) || accessDenied(transcript.error);
  const submitRead = read.mutate;
  const ownerVersion = thread?.assignedToMe ? thread.assignmentVersion : undefined;

  function scrollToLatest() {
    const area = scrollArea.current;
    if (area) area.scrollTop = area.scrollHeight;
    setAtBottom(true);
  }

  useLayoutEffect(() => {
    const area = scrollArea.current;
    if (!area) return;
    if (preserveScroll.current) {
      const { height, top } = preserveScroll.current;
      area.scrollTop = top + area.scrollHeight - height;
      preserveScroll.current = null;
    } else if (atBottom) {
      area.scrollTop = area.scrollHeight;
    }
  }, [firstNumber, lastNumber, atBottom]);

  useEffect(() => {
    function readVisibleMessages() {
      const marker = fetchedThrough + '/' + (ownerVersion ?? '');
      if (denied || !atBottom || !fetchedThrough || marker === requestedRead.current || document.visibilityState !== 'visible') return;
      requestedRead.current = marker;
      submitRead({ through: fetchedThrough, version: ownerVersion }, { onError: () => {
        if (requestedRead.current === marker) requestedRead.current = '';
      } });
    }
    readVisibleMessages();
    document.addEventListener('visibilitychange', readVisibleMessages);
    return () => document.removeEventListener('visibilitychange', readVisibleMessages);
  }, [atBottom, denied, fetchedThrough, ownerVersion, submitRead, transcript.dataUpdatedAt]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || send.isPending || denied || !canSend) return;
    const existing = attemptedSend.current;
    const request = existing?.body === body ? existing : { clientMessageId: crypto.randomUUID(), body };
    attemptedSend.current = request;
    send.mutate(request, { onSuccess: () => {
      setDraft('');
      attemptedSend.current = null;
      scrollToLatest();
    } });
  }

  if (denied) {
    return <p role="alert" className="p-5 text-sm text-red-700">Bạn không có quyền truy cập hội thoại này.</p>;
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="border-b border-surface-border px-4 py-2.5 text-xs text-ink-muted">
        {thread ? (
          <AssignmentBar key={thread.assignmentVersion} thread={thread} accountId={accountId} role={role}
            busy={assignment.isPending || send.isPending || conversation.isError}
            change={(action, targetId) => {
              send.reset();
              assignment.mutate({ action, version: thread.assignmentVersion, through: fetchedThrough, targetId });
            }} />
        ) : conversation.isError ? 'Đang kết nối lại…' : 'Hỗ trợ PetCare'}
        {assignment.isError && <p role="alert" className="mt-2 text-red-700">
          {assignment.error instanceof ApiError ? assignment.error.message : 'Không thể cập nhật hội thoại. Hãy thử lại.'}
        </p>}
      </div>
      <div
        ref={scrollArea}
        role="log"
        aria-label="Lịch sử tin nhắn"
        aria-live="polite"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-surface-subtle/55 px-3 py-4 sm:px-4"
        onScroll={event => {
          const area = event.currentTarget;
          setAtBottom(area.scrollHeight - area.clientHeight - area.scrollTop < 48);
        }}
      >
        {transcript.isPending && !transcript.isError ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-ink-muted" role="status">
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Đang tải tin nhắn
          </div>
        ) : null}
        {transcript.isError && !messages?.length ? (
          <div className="space-y-3 py-5 text-center text-sm" role="status">
            <p>Không tải được tin nhắn.</p>
            <Button type="button" variant="secondary" size="sm" onClick={() => void transcript.refetch()}>
              Thử lại
            </Button>
          </div>
        ) : null}
        {!transcript.isPending && !transcript.isError && !messages?.length ? (
          <div className="mx-auto mt-4 max-w-xs rounded-2xl border border-surface-border bg-white p-5 text-center">
            <MessageCircle className="mx-auto size-6 text-primary" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-ink">PetCare có thể giúp gì cho bạn?</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">Gửi câu hỏi về sản phẩm, đơn hàng hoặc lịch hẹn.</p>
          </div>
        ) : null}
        {transcript.data?.hasOlder && firstNumber !== undefined ? (
          <div className="mb-4 text-center">
            <Button type="button" variant="secondary" size="sm" disabled={loadOlder.isPending} onClick={() => {
              loadOlder.mutate(firstNumber, {
                onSuccess: () => {
                  const area = scrollArea.current;
                  if (area) preserveScroll.current = { height: area.scrollHeight, top: area.scrollTop };
                },
              });
            }}>
              {loadOlder.isPending ? 'Đang tải tin cũ…' : loadOlder.isError ? 'Thử tải tin cũ lại' : 'Xem tin cũ hơn'}
            </Button>
          </div>
        ) : null}
        <ol className="space-y-3">
          {messages?.map(message => (
            <li key={message.number} className={cn('flex', message.mine ? 'justify-end' : 'justify-start')}>
              <article className={cn('min-w-0 max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm sm:max-w-[82%]',
                message.mine ? 'bg-primary text-white' : 'border border-surface-border bg-white text-ink-body')}>
                <p className={cn('mb-0.5 break-words text-[11px] font-semibold', message.mine ? 'text-white' : 'text-ink')}>
                  {message.senderName} · {chatRoleLabel(message.senderRole)}
                </p>
                <p className="whitespace-pre-wrap break-words leading-relaxed [overflow-wrap:anywhere]">{message.body}</p>
                <time className={cn('mt-1 block text-right text-[10px]', message.mine ? 'text-white/90' : 'text-ink-muted')} dateTime={message.createdAt}>
                  {formatDateTimeVi(message.createdAt)}
                </time>
              </article>
            </li>
          ))}
        </ol>
      </div>
      {!atBottom && messages?.length ? (
        <button type="button" className="self-center -mt-10 z-10 rounded-full border border-surface-border bg-white px-3 py-1 text-xs font-semibold text-primary shadow-sm"
          onClick={scrollToLatest}>Đến tin mới nhất</button>
      ) : null}
      <form className="border-t border-surface-border bg-white p-3" onSubmit={submit}>
        {send.isError ? (
          <p role="alert" className="mb-2 text-xs text-red-700">
            {send.error instanceof ApiError && send.error.status === 409 ? send.error.message
              : send.error instanceof ApiError && send.error.status === 403
              ? 'Tài khoản hiện không có quyền gửi tin.'
              : 'Chưa nhận được xác nhận gửi tin. Bạn có thể thử gửi lại.'}
          </p>
        ) : transcript.isRefetchError ? (
          <p role="status" className="mb-2 text-xs text-ink-muted">Kết nối gián đoạn. Chat sẽ tự tải lại tin mới.</p>
        ) : null}
        {!canSend && (
          <p className="flex items-center justify-center gap-1.5 py-1 text-center text-xs text-ink-muted" role="status">
            <Info className="size-3.5 shrink-0" aria-hidden="true" />
            {conversation.isError ? 'Đang kết nối lại…' : !thread ? 'Đang tải hội thoại…'
              : thread.status === 'WAITING' ? 'Tiếp nhận hội thoại để trả lời khách hàng.'
              : thread.status === 'RESOLVED' ? 'Hội thoại sẽ mở lại khi khách nhắn tin.'
              : thread.assignedToMe ? 'Đang cập nhật…' : 'Chỉ xem · ' + thread.assigneeName + ' đang hỗ trợ khách hàng này.'}
            {draft && ' Bản nháp vẫn được giữ.'}
          </p>
        )}
        {(canSend || draft) && <div className="flex items-end gap-2">
          <label htmlFor={inputId} className="sr-only">Nội dung tin nhắn</label>
          <textarea
            id={inputId}
            value={draft}
            onChange={event => setDraft(event.target.value)}
            maxLength={2000}
            rows={2}
            disabled={send.isPending || !canSend}
            placeholder="Nhập tin nhắn…"
            className="min-h-11 min-w-0 flex-1 resize-y rounded-xl border border-surface-border px-3 py-2 text-base text-ink outline-none focus:border-primary disabled:bg-surface-subtle sm:text-sm"
          />
          <Button type="submit" variant="primary" size="md" className="min-h-11 shrink-0" disabled={!draft.trim() || send.isPending || !canSend}>
            {send.isPending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
            {send.isPending ? 'Đang gửi' : send.isError ? 'Gửi lại' : 'Gửi'}
          </Button>
        </div>}
      </form>
    </div>
  );
}
