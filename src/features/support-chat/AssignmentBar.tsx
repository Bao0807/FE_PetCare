'use client';

import { useState } from 'react';
import { ArrowRightLeft, CircleCheck, Headset, Undo2, UserRoundPlus, X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@common/components';
import { chatRoleLabel } from './chatMessages';
import { ConversationStatus, CustomerAvatar } from './InboxIdentity';
import { getAgents, type ChatAction, type ChatConversation } from './supportChatApi';
import { CHAT_QUERY_ROOT } from './useChatTranscript';

interface Props {
  thread: ChatConversation;
  accountId: string;
  role: string;
  busy: boolean;
  change: (action: ChatAction, targetId?: string) => void;
}

export function AssignmentBar({ thread, accountId, role, busy, change }: Props) {
  const [transfer, setTransfer] = useState(false);
  const [target, setTarget] = useState('');
  const customer = role === 'CUSTOMER';
  const admin = role === 'ADMIN';
  const mine = thread.assignedToMe;
  const waiting = thread.status === 'WAITING';
  const done = thread.status === 'RESOLVED';
  const canManage = !done && (mine || admin);
  const agents = useQuery({
    queryKey: [CHAT_QUERY_ROOT, accountId, role, 'agents'],
    queryFn: ({ signal }) => getAgents(signal),
    enabled: transfer && canManage,
    staleTime: 0,
  });
  const owner = thread.assigneeName && thread.assigneeRole
    ? thread.assigneeName + ' · ' + chatRoleLabel(thread.assigneeRole) : '';
  const needsReply = mine && thread.awaitingFirstReply && thread.assignedAt && Date.now() - Date.parse(thread.assignedAt) >= 180000;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 break-words" role="status">
          {customer ? (done ? 'Đã hoàn thành hỗ trợ. Gửi tin mới để tiếp tục.' : waiting
            ? 'Đã nhận tin nhắn · Đang chờ nhân viên' : <><strong className="text-ink">{owner}</strong> đang hỗ trợ bạn</>)
            : <div className="flex items-center gap-3">
                <CustomerAvatar name={thread.customerName} />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <strong className="text-sm text-ink">{thread.customerName}</strong>
                  <ConversationStatus thread={thread} owner={owner} />
                </div>
              </div>}
        </div>
        {!customer && !done && (
          <div className="flex flex-wrap gap-1.5">
            {waiting && <Button size="sm" variant="cta" disabled={busy} onClick={() => change('CLAIM')}>
              <Headset className="size-4" aria-hidden="true" /> Tiếp nhận hội thoại
            </Button>}
            {admin && !waiting && !mine && (
              <Button size="sm" variant="cta" disabled={busy} onClick={() => change('TAKEOVER')}>
                <Headset className="size-4" aria-hidden="true" /> Tiếp quản
              </Button>
            )}
            {canManage && (
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => setTransfer(!transfer)}>
                {transfer ? <X className="size-4" aria-hidden="true" /> : mine
                  ? <ArrowRightLeft className="size-4" aria-hidden="true" />
                  : <UserRoundPlus className="size-4" aria-hidden="true" />}
                {transfer ? 'Đóng' : mine ? 'Chuyển giao' : 'Phân công'}
              </Button>
            )}
            {canManage && !waiting && (
              <>
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => change('RELEASE')}>
                  <Undo2 className="size-4" aria-hidden="true" /> Trả lại
                </Button>
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => change('RESOLVE')}>
                  <CircleCheck className="size-4 text-emerald-700" aria-hidden="true" /> Hoàn thành
                </Button>
              </>
            )}
          </div>
        )}
      </div>
      {needsReply && <p className="text-amber-700">Khách đang chờ. Sau 5 phút chưa phản hồi, hội thoại sẽ về hàng chờ.</p>}
      {transfer && canManage && (
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Chọn người phụ trách" className="min-w-0 max-w-full flex-1 rounded-lg border border-surface-border bg-white p-2 text-sm text-ink"
            value={target} onChange={e => setTarget(e.target.value)}>
            <option value="">{agents.isError ? 'Không tải được danh sách' : 'Chọn người phụ trách'}</option>
            {agents.data?.filter(agent => agent.id !== accountId).map(agent => (
              <option key={agent.id} value={agent.id}>{agent.name} · {chatRoleLabel(agent.role)}</option>
            ))}
          </select>
          <Button size="sm" disabled={busy || !target} onClick={() => change('TRANSFER', target)}>Xác nhận</Button>
        </div>
      )}
    </div>
  );
}
