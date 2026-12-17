import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  apiChatResponseService,
  type ExtendedChatQueryRequest,
} from '../services/apiChatResponseService';
import type { ChatResponseService } from '../services/chatResponseService';
import { INITIAL_SAMPLE_CONVERSATIONS } from '../services/mockResponses.fixtures';
import type {
  Conversation,
  MessageFeedback,
  SupportedLanguage,
} from '../types/conversation';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatCurrentTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function useConversations(
  preferredLanguage: SupportedLanguage | 'AUTO' = 'AUTO',
  requestedDate: string | null = null,
  responseService: ChatResponseService & {
    generateResponse(
      request: ExtendedChatQueryRequest,
    ): ReturnType<ChatResponseService['generateResponse']>;
  } = apiChatResponseService,
) {
  const [conversations, setConversations] = useState<Conversation[]>(() => [
    ...INITIAL_SAMPLE_CONVERSATIONS,
  ]);
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(null);
  const [samplesHidden, setSamplesHidden] = useState<boolean>(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const visibleConversations = useMemo(
    () =>
      samplesHidden
        ? conversations.filter((conv) => !conv.isSample)
        : conversations,
    [conversations, samplesHidden],
  );

  const activeConversation = useMemo(
    () =>
      conversations.find((conv) => conv.id === activeConversationId) ?? null,
    [conversations, activeConversationId],
  );

  const isGenerating = useMemo(
    () =>
      conversations.some((conv) =>
        conv.messages.some((msg) => msg.status === 'loading'),
      ),
    [conversations],
  );

  const runAssistantRequest = useCallback(
    async (
      conversationId: string,
      assistantMessageId: string,
      query: string,
      attachmentNames?: string[],
    ) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const response = await responseService.generateResponse({
          query,
          conversationId,
          attachmentNames,
          preferredLanguage,
          requestedDate,
          signal: controller.signal,
        });

        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id !== conversationId) {
              return conv;
            }
            return {
              ...conv,
              messages: conv.messages.map((msg) =>
                msg.id === assistantMessageId
                  ? {
                      ...msg,
                      status: 'complete',
                      createdAt: formatCurrentTime(),
                      response,
                      errorMessage: undefined,
                    }
                  : msg,
              ),
            };
          }),
        );
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }

        const errorMessage =
          error instanceof Error
            ? error.message
            : 'Unable to generate a demonstration response. Please retry.';

        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id !== conversationId) {
              return conv;
            }
            return {
              ...conv,
              messages: conv.messages.map((msg) =>
                msg.id === assistantMessageId
                  ? {
                      ...msg,
                      status: 'error',
                      errorMessage,
                    }
                  : msg,
              ),
            };
          }),
        );
      }
    },
    [preferredLanguage, requestedDate, responseService],
  );

  const submitQuestion = useCallback(
    (rawQuery: string, attachmentNames: string[] = []) => {
      const trimmedQuery = rawQuery.trim();
      if (!trimmedQuery || isGenerating) {
        return;
      }

      const timestamp = formatCurrentTime();
      const userMessageId = createId('msg-u');
      const assistantMessageId = createId('msg-a');

      const userMessage = {
        id: userMessageId,
        role: 'user' as const,
        createdAt: timestamp,
        text: trimmedQuery,
        attachmentNames:
          attachmentNames.length > 0 ? attachmentNames : undefined,
        status: 'complete' as const,
      };

      const loadingAssistantMessage = {
        id: assistantMessageId,
        role: 'assistant' as const,
        createdAt: timestamp,
        status: 'loading' as const,
        feedback: null,
      };

      let targetConversationId = activeConversationId;

      if (!targetConversationId) {
        targetConversationId = createId('conv');
        const newConversation: Conversation = {
          id: targetConversationId,
          title: trimmedQuery,
          group: 'Today',
          timestamp,
          isSample: false,
          messages: [userMessage, loadingAssistantMessage],
        };

        setConversations((prev) => [newConversation, ...prev]);
        setActiveConversationId(targetConversationId);
      } else {
        setConversations((prev) =>
          prev.map((conv) =>
            conv.id === targetConversationId
              ? {
                  ...conv,
                  timestamp,
                  messages: [
                    ...conv.messages,
                    userMessage,
                    loadingAssistantMessage,
                  ],
                }
              : conv,
          ),
        );
      }

      void runAssistantRequest(
        targetConversationId,
        assistantMessageId,
        trimmedQuery,
        attachmentNames,
      );
    },
    [activeConversationId, isGenerating, runAssistantRequest],
  );

  const retryMessage = useCallback(
    (conversationId: string, assistantMessageId: string) => {
      if (isGenerating) {
        return;
      }

      const targetConv = conversations.find(
        (conv) => conv.id === conversationId,
      );
      if (!targetConv) {
        return;
      }

      const assistantIndex = targetConv.messages.findIndex(
        (msg) => msg.id === assistantMessageId,
      );
      if (assistantIndex <= 0) {
        return;
      }

      const precedingUserMsg = [...targetConv.messages]
        .slice(0, assistantIndex)
        .reverse()
        .find((msg) => msg.role === 'user');

      if (!precedingUserMsg?.text) {
        return;
      }

      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === conversationId
            ? {
                ...conv,
                messages: conv.messages.map((msg) =>
                  msg.id === assistantMessageId
                    ? {
                        ...msg,
                        status: 'loading',
                        errorMessage: undefined,
                      }
                    : msg,
                ),
              }
            : conv,
        ),
      );

      void runAssistantRequest(
        conversationId,
        assistantMessageId,
        precedingUserMsg.text,
        precedingUserMsg.attachmentNames,
      );
    },
    [conversations, isGenerating, runAssistantRequest],
  );

  const setMessageFeedback = useCallback(
    (
      conversationId: string,
      messageId: string,
      nextFeedback: Exclude<MessageFeedback, null>,
    ) => {
      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== conversationId) {
            return conv;
          }
          return {
            ...conv,
            messages: conv.messages.map((msg) =>
              msg.id === messageId
                ? {
                    ...msg,
                    feedback:
                      msg.feedback === nextFeedback ? null : nextFeedback,
                  }
                : msg,
            ),
          };
        }),
      );
    },
    [],
  );

  const selectConversation = useCallback((conversationId: string) => {
    setActiveConversationId(conversationId);
  }, []);

  const startNewChat = useCallback(() => {
    setActiveConversationId(null);
  }, []);

  const clearSamples = useCallback(() => {
    setSamplesHidden(true);
    setActiveConversationId((prevId) => {
      const current = conversations.find((conv) => conv.id === prevId);
      return current?.isSample ? null : prevId;
    });
  }, [conversations]);

  const restoreSamples = useCallback(() => {
    setSamplesHidden(false);
  }, []);

  return {
    conversations: visibleConversations,
    activeConversation,
    activeConversationId,
    samplesHidden,
    isGenerating,
    submitQuestion,
    retryMessage,
    setMessageFeedback,
    selectConversation,
    startNewChat,
    clearSamples,
    restoreSamples,
  };
}
