'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@lib/apiClient';
import { mergeMessages } from './chatMessages';
import { changeAssignment, getConversation, getMessages, markRead, sendMessage, type ChatMessage, type SendChatMessage } from './supportChatApi';

const POLL_MS = 5_000;
export const CHAT_QUERY_ROOT = 'support-chat';

function isTerminalChatError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 403 || error.status === 404);
}

interface Transcript {
  messages: ChatMessage[];
  hasOlder: boolean;
  // Advance only after reading a range from the server, never from a send response.
  // An agent may have added another message before our send finishes.
  fetchedThrough: number;
}

export function useChatTranscript(path: string, accountId: string, role: string) {
  const queryClient = useQueryClient();
  const prefix = [CHAT_QUERY_ROOT, accountId, role] as const;
  const key = [...prefix, 'messages', path] as const;
  const contextKey = [...prefix, 'conversation', path] as const;

  const conversation = useQuery({
    queryKey: contextKey,
    queryFn: ({ signal }) => getConversation(path, signal),
    refetchInterval: (query) => (isTerminalChatError(query.state.error) ? false : POLL_MS),
    retry: (count, error) => !isTerminalChatError(error) && count < 1,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  const transcript = useQuery({
    queryKey: key,
    queryFn: async ({ signal }): Promise<Transcript> => {
      const previous = queryClient.getQueryData<Transcript>(key);
      const response = await getMessages(path, { after: previous?.fetchedThrough }, signal);
      const current = queryClient.getQueryData<Transcript>(key);
      const fetchedThrough = response.messages[response.messages.length - 1]?.number ?? previous?.fetchedThrough ?? 0;
      return {
        messages: mergeMessages(current?.messages ?? [], response.messages),
        hasOlder: current?.hasOlder ?? response.hasMore,
        fetchedThrough,
      };
    },
    refetchInterval: (query) => (isTerminalChatError(query.state.error) ? false : POLL_MS),
    retry: (count, error) => !isTerminalChatError(error) && count < 1,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  function refreshStatus() {
    for (const queryKey of [contextKey, [...prefix, 'inbox'], [...prefix, 'alerts']]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  }

  const assignment = useMutation({
    mutationFn: (request: Parameters<typeof changeAssignment>[1]) => changeAssignment(path, request),
    onSuccess: updated => queryClient.setQueryData(contextKey, updated),
    onSettled: refreshStatus,
  });

  const send = useMutation({
    onError: refreshStatus,
    mutationFn: (input: SendChatMessage) => sendMessage(path, input),
    onSuccess: (message) => {
      queryClient.setQueryData<Transcript>(key, current =>
        current ? { ...current, messages: mergeMessages(current.messages, [message]) } : current
      );
      void queryClient.invalidateQueries({ queryKey: key });
      refreshStatus();
    },
  });

  const loadOlder = useMutation({
    mutationFn: (before: number) => getMessages(path, { before }),
    onSuccess: (page) => queryClient.setQueryData<Transcript>(key, current =>
      current ? { ...current, messages: mergeMessages(current.messages, page.messages), hasOlder: page.hasMore } : current
    ),
  });

  const read = useMutation({
    mutationFn: ({ through, version }: { through: number; version?: number }) => markRead(path, through, version),
    onSuccess: refreshStatus,
  });

  return { conversation, transcript, send, loadOlder, read, assignment };
}
