'use client';

import { useQuery as useMediaQuery } from '@tanstack/react-query';

import {
  Film,
  Headset,
  ImagePlus,
  Info,
  LoaderCircle,
  MessageCircle,
  Send,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { toast } from 'sonner';
import { Button, MediaAttachmentGrid } from '@common/components';
import type { MediaAttachmentPayload } from '@common/types';
import { cn, formatCurrency, formatDateTimeVi } from '@common/utils';
import { ApiError } from '@lib/apiClient';
import {
  mediaService,
  USER_MEDIA_ACCEPT_ATTR,
  validateUserMediaFile,
} from '@services/media.service';
import { AssignmentBar } from './AssignmentBar';
import { chatRoleLabel } from './chatMessages';
import { ChatOrderCard } from './ChatOrderCard';
import { RecentOrderPicker } from './RecentOrderPicker';
import type { ChatAttachedOrder, SendChatMessage, SenderRole } from './supportChatApi';
import { useChatTranscript } from './useChatTranscript';

const MAX_CHAT_MEDIA_FILES = 5;

interface PendingChatMedia {
  localId: string;
  fileName: string;
  mediaType: 'IMAGE' | 'VIDEO';
  contentType: string;
  fileSize: number;
  previewUrl: string;
  progress: number;
  status: 'uploading' | 'ready' | 'error';
  errorMessage?: string;
  objectKey?: string;
  url?: string;
}

interface ChatTranscriptProps {
  path: string;
  accountId: string;
  role: string;
}

function accessDenied(error: unknown) {
  return error instanceof ApiError && [401, 403, 404].includes(error.status);
}

function CounterpartyAvatar({ name, role }: { name: string; role: SenderRole }) {
  if (role === 'STAFF' || role === 'ADMIN') {
    return (
      <span
        aria-hidden="true"
        className="grid size-7 shrink-0 place-items-center rounded-full bg-blue-100 text-primary border border-blue-200"
      >
        <Headset className="size-3.5" />
      </span>
    );
  }
  const parts = name.trim().split(/\s+/);
  const initials =
    parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0]?.[0] ?? '?');
  return (
    <span
      aria-hidden="true"
      className="grid size-7 shrink-0 place-items-center rounded-full bg-emerald-100 text-[11px] font-bold uppercase text-emerald-800 border border-emerald-200"
    >
      {initials}
    </span>
  );
}

export function ChatTranscript({ path, accountId, role }: ChatTranscriptProps) {
  const { conversation, transcript, send, loadOlder, read, assignment } = useChatTranscript(
    path,
    accountId,
    role
  );
  const inputId = useId();
  const { data: uploadsEnabled } = useMediaQuery({
    queryKey: ['user-media-config'], queryFn: mediaService.userMediaAvailable, enabled: true, retry: false,
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<ChatAttachedOrder | null>(null);
  const [orderPickerOpen, setOrderPickerOpen] = useState(false);
  const [pendingMedia, setPendingMedia] = useState<PendingChatMedia[]>([]);
  const [atBottom, setAtBottom] = useState(true);
  const scrollArea = useRef<HTMLDivElement>(null);
  const preserveScroll = useRef<{ height: number; top: number } | null>(null);
  const attemptedSend = useRef<{ fingerprint: string; request: SendChatMessage } | null>(null);
  const requestedRead = useRef('');
  const previewUrlsRef = useRef<Set<string>>(new Set());

  const messages = transcript.data?.messages;
  const firstNumber = messages?.[0]?.number;
  const lastNumber = messages?.[messages.length - 1]?.number;
  const fetchedThrough = transcript.data?.fetchedThrough ?? 0;
  const thread = conversation.data;
  const isCustomer = role === 'CUSTOMER';
  const canSend =
    isCustomer || Boolean(thread?.assignedToMe && !conversation.isError && !assignment.isPending);
  const denied = accessDenied(conversation.error) || accessDenied(transcript.error);
  const submitRead = read.mutate;
  const ownerVersion = thread?.assignedToMe ? thread.assignmentVersion : undefined;

  const isUploadingMedia = pendingMedia.some((m) => m.status === 'uploading');
  const readyMedia = pendingMedia.filter((m) => m.status === 'ready' && m.objectKey);
  const hasDraftContent =
    Boolean(draft.trim()) || Boolean(selectedOrder) || readyMedia.length > 0;

  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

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
      if (
        denied ||
        !atBottom ||
        !fetchedThrough ||
        marker === requestedRead.current ||
        document.visibilityState !== 'visible'
      ) {
        return;
      }
      requestedRead.current = marker;
      submitRead(
        { through: fetchedThrough, version: ownerVersion },
        {
          onError: () => {
            if (requestedRead.current === marker) requestedRead.current = '';
          },
        }
      );
    }
    readVisibleMessages();
    document.addEventListener('visibilitychange', readVisibleMessages);
    return () => document.removeEventListener('visibilitychange', readVisibleMessages);
  }, [atBottom, denied, fetchedThrough, ownerVersion, submitRead, transcript.dataUpdatedAt]);

  async function handleFilesSelected(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (picked.length === 0) return;

    const remainingSlots = MAX_CHAT_MEDIA_FILES - pendingMedia.length;
    if (remainingSlots <= 0) {
      toast.error(`Mỗi tin nhắn chỉ đính kèm tối đa ${MAX_CHAT_MEDIA_FILES} ảnh/video.`);
      return;
    }

    const batch = picked.slice(0, remainingSlots);
    if (picked.length > remainingSlots) {
      toast.warning(`Chỉ thêm được tối đa ${MAX_CHAT_MEDIA_FILES} tệp mỗi tin nhắn.`);
    }

    for (const file of batch) {
      let validated: { contentType: string; mediaType: 'IMAGE' | 'VIDEO' };
      try {
        validated = validateUserMediaFile(file);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Tệp không hợp lệ.');
        continue;
      }

      const localId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `chat_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      const previewUrl = URL.createObjectURL(file);
      previewUrlsRef.current.add(previewUrl);

      setPendingMedia((prev) => [
        ...prev,
        {
          localId,
          fileName: file.name,
          mediaType: validated.mediaType,
          contentType: validated.contentType,
          fileSize: file.size,
          previewUrl,
          progress: 5,
          status: 'uploading',
        },
      ]);

      try {
        const uploaded = await mediaService.uploadUserMediaToR2(file, 'chat', (pct) => {
          setPendingMedia((prev) =>
            prev.map((item) => (item.localId === localId ? { ...item, progress: pct } : item))
          );
        });
        if (uploaded.localPreviewUrl && uploaded.localPreviewUrl !== uploaded.url) {
          URL.revokeObjectURL(uploaded.localPreviewUrl);
        }
        setPendingMedia((prev) =>
          prev.map((item) =>
            item.localId === localId
              ? {
                ...item,
                status: 'ready',
                progress: 100,
                objectKey: uploaded.objectKey,
                url: uploaded.url,
              }
              : item
          )
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không thể tải ảnh/video lên máy chủ.';
        toast.error(message);
        setPendingMedia((prev) =>
          prev.map((item) =>
            item.localId === localId ? { ...item, status: 'error', errorMessage: message } : item
          )
        );
      }
    }
  }

  function removePendingMedia(localId: string) {
    setPendingMedia((prev) => {
      const target = prev.find((m) => m.localId === localId);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        previewUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((m) => m.localId !== localId);
    });
  }

  function sendCurrentDraft() {
    const body = draft.trim();
    if (!hasDraftContent || isUploadingMedia || send.isPending || denied || !canSend) return;
    if (pendingMedia.some((m) => m.status === 'error')) {
      toast.error('Có tệp đính kèm tải lên bị lỗi. Vui lòng xóa tệp lỗi trước khi gửi.');
      return;
    }

    const attachments: MediaAttachmentPayload[] = readyMedia.map((m) => ({
      objectKey: m.objectKey!,
      url: m.url,
      contentType: m.contentType,
      fileName: m.fileName,
      fileSize: m.fileSize,
    }));

    const attachedOrderId = isCustomer && selectedOrder ? selectedOrder.orderId : undefined;
    const fingerprint = JSON.stringify({
      body,
      attachedOrderId: attachedOrderId ?? null,
      keys: attachments.map((a) => a.objectKey),
    });

    const existing = attemptedSend.current;
    const request: SendChatMessage =
      existing?.fingerprint === fingerprint
        ? existing.request
        : {
          clientMessageId:
            typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
              ? crypto.randomUUID()
              : `msg_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
          body,
          ...(attachedOrderId ? { attachedOrderId } : {}),
          ...(attachments.length > 0 ? { attachments } : {}),
        };

    attemptedSend.current = { fingerprint, request };
    send.mutate(request, {
      onSuccess: () => {
        setDraft('');
        setSelectedOrder(null);
        setOrderPickerOpen(false);
        pendingMedia.forEach((m) => {
          URL.revokeObjectURL(m.previewUrl);
          previewUrlsRef.current.delete(m.previewUrl);
        });
        setPendingMedia([]);
        attemptedSend.current = null;
        scrollToLatest();
      },
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    sendCurrentDraft();
  }

  function handleTextareaKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      sendCurrentDraft();
    }
  }

  if (denied) {
    return (
      <p role="alert" className="p-5 text-sm text-red-700">
        Bạn không có quyền truy cập hội thoại này.
      </p>
    );
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="border-b border-surface-border bg-white px-4 py-2.5 text-xs text-ink-muted">
        {thread ? (
          <AssignmentBar
            key={thread.assignmentVersion}
            thread={thread}
            accountId={accountId}
            role={role}
            busy={assignment.isPending || send.isPending || conversation.isError}
            change={(action, targetId) => {
              send.reset();
              assignment.mutate({
                action,
                version: thread.assignmentVersion,
                through: fetchedThrough,
                targetId,
              });
            }}
          />
        ) : conversation.isError ? (
          'Đang kết nối lại…'
        ) : (
          'Hỗ trợ PetCare'
        )}
        {assignment.isError && (
          <p role="alert" className="mt-2 text-red-700">
            {assignment.error instanceof ApiError
              ? assignment.error.message
              : 'Không thể cập nhật hội thoại. Hãy thử lại.'}
          </p>
        )}
      </div>

      {/* Messenger-style alternating 2-sided chat log */}
      <div
        ref={scrollArea}
        role="log"
        aria-label="Lịch sử tin nhắn"
        aria-live="polite"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white px-3 py-4 sm:px-4"
        onScroll={(event) => {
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
          <div className="mx-auto mt-4 max-w-xs rounded-2xl border border-surface-border bg-surface-subtle/60 p-5 text-center">
            <MessageCircle className="mx-auto size-6 text-primary" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-ink">PetCare có thể giúp gì cho bạn?</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              Gửi câu hỏi, đính kèm ảnh/video (tối đa 10MB) hoặc chọn đơn hàng trong 7 ngày gần nhất để được hỗ trợ nhanh.
            </p>
          </div>
        ) : null}

        {transcript.data?.hasOlder && firstNumber !== undefined ? (
          <div className="mb-4 text-center">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={loadOlder.isPending}
              onClick={() => {
                loadOlder.mutate(firstNumber, {
                  onSuccess: () => {
                    const area = scrollArea.current;
                    if (area) preserveScroll.current = { height: area.scrollHeight, top: area.scrollTop };
                  },
                });
              }}
            >
              {loadOlder.isPending
                ? 'Đang tải tin cũ…'
                : loadOlder.isError
                  ? 'Thử tải tin cũ lại'
                  : 'Xem tin cũ hơn'}
            </Button>
          </div>
        ) : null}

        <ol className="space-y-3.5">
          {messages?.map((message) => {
            const isOwnSide = isCustomer
              ? message.senderRole === 'CUSTOMER'
              : message.senderRole !== 'CUSTOMER';
            const isTeammateSupport = !isCustomer && isOwnSide && !message.mine;
            const hasAttachments = Boolean(message.attachments && message.attachments.length > 0);
            const hasOrder = Boolean(message.attachedOrder);
            const hasText = Boolean(message.body && message.body.trim().length > 0);

            return (
              <li
                key={message.number}
                className={cn(
                  'flex items-end gap-2',
                  isOwnSide ? 'justify-end pl-10 sm:pl-16' : 'justify-start pr-10 sm:pr-16'
                )}
              >
                {!isOwnSide && (
                  <div className="mb-5 shrink-0">
                    <CounterpartyAvatar name={message.senderName} role={message.senderRole} />
                  </div>
                )}

                <div
                  className={cn(
                    'flex min-w-0 max-w-[85%] flex-col sm:max-w-[76%]',
                    isOwnSide ? 'items-end' : 'items-start'
                  )}
                >
                  <span
                    className={cn(
                      'mb-1 px-1 text-[11px] font-medium text-ink-muted',
                      isOwnSide ? 'text-right' : 'text-left'
                    )}
                  >
                    {isOwnSide
                      ? message.mine
                        ? 'Bạn'
                        : `${message.senderName} · ${chatRoleLabel(message.senderRole)}`
                      : `${message.senderName} · ${chatRoleLabel(message.senderRole)}`}
                  </span>

                  <article
                    className={cn(
                      'min-w-0 max-w-full space-y-2 rounded-2xl px-3.5 py-2.5 text-sm shadow-sm',
                      isOwnSide
                        ? isTeammateSupport
                          ? 'rounded-br-sm bg-[#1557B0] text-white'
                          : 'rounded-br-sm bg-[#1A73E8] text-white'
                        : 'rounded-bl-sm border border-zinc-200/80 bg-[#F0F2F5] text-ink'
                    )}
                  >
                    {hasOrder && message.attachedOrder && (
                      <ChatOrderCard order={message.attachedOrder} viewerRole={role} />
                    )}

                    {hasAttachments && (
                      <MediaAttachmentGrid items={message.attachments} variant="chat" />
                    )}

                    {hasText && (
                      <p className="whitespace-pre-wrap break-words leading-relaxed [overflow-wrap:anywhere]">
                        {message.body}
                      </p>
                    )}
                  </article>

                  <time
                    className={cn(
                      'mt-1 px-1 text-[10px] text-ink-muted',
                      isOwnSide ? 'text-right' : 'text-left'
                    )}
                    dateTime={message.createdAt}
                  >
                    {formatDateTimeVi(message.createdAt)}
                  </time>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      {!atBottom && messages?.length ? (
        <button
          type="button"
          className="z-10 -mt-10 self-center rounded-full border border-surface-border bg-white px-3 py-1 text-xs font-semibold text-primary shadow-sm cursor-pointer"
          onClick={scrollToLatest}
        >
          Đến tin mới nhất
        </button>
      ) : null}

      <form className="border-t border-surface-border bg-white p-3" onSubmit={submit}>
        {send.isError ? (
          <p role="alert" className="mb-2 text-xs text-red-700">
            {send.error instanceof ApiError
              ? send.error.message
              : 'Chưa nhận được xác nhận gửi tin. Bạn có thể thử gửi lại.'}
          </p>
        ) : transcript.isRefetchError ? (
          <p role="status" className="mb-2 text-xs text-ink-muted">
            Kết nối gián đoạn. Chat sẽ tự tải lại tin mới.
          </p>
        ) : null}

        {!canSend && (
          <p
            className="flex items-center justify-center gap-1.5 py-1 text-center text-xs text-ink-muted"
            role="status"
          >
            <Info className="size-3.5 shrink-0" aria-hidden="true" />
            {conversation.isError
              ? 'Đang kết nối lại…'
              : !thread
                ? 'Đang tải hội thoại…'
                : thread.status === 'WAITING'
                  ? 'Tiếp nhận hội thoại để trả lời khách hàng.'
                  : thread.status === 'RESOLVED'
                    ? 'Hội thoại sẽ mở lại khi khách nhắn tin.'
                    : thread.assignedToMe
                      ? 'Đang cập nhật…'
                      : 'Chỉ xem · ' + thread.assigneeName + ' đang hỗ trợ khách hàng này.'}
            {(draft || selectedOrder || pendingMedia.length > 0) && ' Bản nháp vẫn được giữ.'}
          </p>
        )}

        {isCustomer && canSend && (
          <RecentOrderPicker
            open={orderPickerOpen}
            accountId={accountId}
            selectedOrderId={selectedOrder?.orderId}
            onSelect={(order) => setSelectedOrder(order)}
            onClose={() => setOrderPickerOpen(false)}
          />
        )}

        {/* Pending order & media preview chips */}
        {(selectedOrder || pendingMedia.length > 0) && (
          <div className="mb-2.5 space-y-2 rounded-xl border border-surface-border bg-surface-subtle/70 p-2.5">
            {selectedOrder && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-white px-2.5 py-1.5 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <ShoppingBag className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span className="font-mono font-bold text-ink shrink-0">
                    #{selectedOrder.orderCode}
                  </span>
                  <span className="truncate text-ink-muted">{selectedOrder.summaryText}</span>
                  <span className="font-semibold text-primary shrink-0">
                    {formatCurrency(selectedOrder.totalAmount)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  aria-label="Gỡ đơn hàng đính kèm"
                  className="grid size-6 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-zinc-100 hover:text-ink cursor-pointer"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {pendingMedia.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {pendingMedia.map((item) => (
                  <div
                    key={item.localId}
                    className={cn(
                      'relative size-16 overflow-hidden rounded-xl border bg-white',
                      item.status === 'error' ? 'border-red-400' : 'border-surface-border'
                    )}
                    title={item.errorMessage || item.fileName}
                  >
                    {item.mediaType === 'VIDEO' ? (
                      <div className="relative flex size-full flex-col items-center justify-center bg-zinc-900 text-white">
                        <video
                          src={item.previewUrl}
                          muted
                          playsInline
                          className="size-full object-cover opacity-70"
                        />
                        <Film className="absolute size-5 text-white drop-shadow" aria-hidden="true" />
                      </div>
                    ) : (
                      <img
                        src={item.previewUrl}
                        alt={item.fileName}
                        className="size-full object-cover"
                      />
                    )}

                    {item.status === 'uploading' && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 text-[10px] font-bold text-white">
                        <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                        <span>{item.progress}%</span>
                      </div>
                    )}

                    {item.status === 'error' && (
                      <div className="absolute inset-0 flex items-center justify-center bg-red-600/80 px-1 text-center text-[10px] font-bold text-white">
                        Lỗi
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => removePendingMedia(item.localId)}
                      aria-label={`Gỡ ${item.fileName}`}
                      className="absolute right-0.5 top-0.5 grid size-5 place-items-center rounded-full bg-black/70 text-white hover:bg-black cursor-pointer"
                    >
                      <X className="size-3" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {(canSend || hasDraftContent) && (
          <div className="space-y-2">
            {canSend && (
              <div className="flex flex-wrap items-center gap-1.5">
                {uploadsEnabled && <>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={USER_MEDIA_ACCEPT_ATTR}
                  onChange={(e) => void handleFilesSelected(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={send.isPending || pendingMedia.length >= MAX_CHAT_MEDIA_FILES}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-surface-border bg-surface-subtle px-2.5 py-1 text-xs font-medium text-ink-body transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary disabled:opacity-50 cursor-pointer"
                  title="Tải ảnh hoặc video (tối đa 10MB/tệp)"
                >
                  <ImagePlus className="size-3.5 text-primary" aria-hidden="true" />
                  <span>Ảnh / Video</span>
                  <span className="text-[10px] text-ink-muted">(≤10MB)</span>
                </button>
                </>}

                {isCustomer && (
                  <button
                    type="button"
                    disabled={send.isPending}
                    onClick={() => setOrderPickerOpen((prev) => !prev)}
                    aria-expanded={orderPickerOpen}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50',
                      orderPickerOpen || selectedOrder
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-surface-border bg-surface-subtle text-ink-body hover:border-primary hover:bg-primary/5 hover:text-primary'
                    )}
                    title="Chọn đơn hàng đã mua trong 7 ngày gần nhất"
                  >
                    <ShoppingBag className="size-3.5" aria-hidden="true" />
                    <span>{selectedOrder ? `Đơn #${selectedOrder.orderCode}` : 'Đính kèm đơn hàng'}</span>
                  </button>
                )}
              </div>
            )}

            <div className="flex items-end gap-2">
              <label htmlFor={inputId} className="sr-only">
                Nội dung tin nhắn
              </label>
              <textarea
                id={inputId}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={handleTextareaKeyDown}
                maxLength={2000}
                rows={2}
                disabled={send.isPending || !canSend}
                placeholder="Nhập tin nhắn… (Enter để gửi, Shift+Enter xuống dòng)"
                className="min-h-11 min-w-0 flex-1 resize-y rounded-xl border border-surface-border px-3 py-2 text-base text-ink outline-none focus:border-primary disabled:bg-surface-subtle sm:text-sm"
              />
              <Button
                type="submit"
                variant="primary"
                size="md"
                className="min-h-11 shrink-0"
                disabled={!hasDraftContent || isUploadingMedia || send.isPending || !canSend}
              >
                {send.isPending || isUploadingMedia ? (
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="size-4" aria-hidden="true" />
                )}
                {isUploadingMedia
                  ? 'Đang tải…'
                  : send.isPending
                    ? 'Đang gửi'
                    : send.isError
                      ? 'Gửi lại'
                      : 'Gửi'}
              </Button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
