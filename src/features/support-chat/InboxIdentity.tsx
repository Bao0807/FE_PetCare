import { CircleCheck, Clock3, Headset } from 'lucide-react';
import { cn } from '@common/utils';
import type { ChatConversation } from './supportChatApi';

export function CustomerAvatar({ name }: { name: string }) {
  const parts = name.trim().split(/\s+/);
  const initials = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0][0];
  return (
    <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-blue-100 text-sm font-semibold uppercase text-blue-800">
      {initials || '?'}
    </span>
  );
}

export function ConversationStatus({ thread, owner }: { thread: ChatConversation; owner?: string }) {
  const done = thread.status === 'RESOLVED';
  const waiting = thread.status === 'WAITING';
  const Icon = done ? CircleCheck : waiting ? Clock3 : Headset;
  const label = done ? 'Đã hoàn thành' : waiting ? 'Chờ tiếp nhận'
    : thread.assignedToMe ? 'Bạn đang phụ trách' : 'Phụ trách · ' + (owner || thread.assigneeName);
  return (
    <span className={cn('inline-flex min-w-0 max-w-full items-center gap-1 text-xs font-medium',
      done ? 'text-emerald-700' : waiting ? 'text-amber-700' : 'text-blue-700')}>
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">{label}</span>
    </span>
  );
}
