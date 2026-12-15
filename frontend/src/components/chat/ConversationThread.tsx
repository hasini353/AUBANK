import { useEffect, useRef } from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';
import compassEmblem from '../../assets/compass-emblem.svg';
import type { ChatMessage, MessageFeedback } from '../../types/conversation';
import { AssistantResponseView } from './AssistantResponseView';
import './ConversationThread.css';

export interface ConversationThreadProps {
  conversationId: string;
  messages: ChatMessage[];
  isGenerating: boolean;
  onSelectFollowUp: (question: string) => void;
  onRetry: (conversationId: string, assistantMessageId: string) => void;
  onFeedback: (
    conversationId: string,
    messageId: string,
    value: Exclude<MessageFeedback, null>,
  ) => void;
}

export function ConversationThread({
  conversationId,
  messages,
  isGenerating,
  onSelectFollowUp,
  onRetry,
  onFeedback,
}: ConversationThreadProps) {
  const bottomAnchorRef = useRef<HTMLDivElement>(null);

  const lastMessage = messages[messages.length - 1];
  const scrollTriggerKey = `${conversationId}-${messages.length}-${lastMessage?.status ?? ''}`;

  useEffect(() => {
    bottomAnchorRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'end',
    });
  }, [scrollTriggerKey]);

  return (
    <div
      className="thread"
      role="log"
      aria-label="Conversation messages"
      aria-live="polite"
    >
      {messages.map((message) => {
        if (message.role === 'user') {
          return (
            <div key={message.id} className="thread__row thread__row--user">
              <div className="user-bubble">
                <div className="user-bubble__card">{message.text}</div>
                {message.attachmentNames &&
                message.attachmentNames.length > 0 ? (
                  <div className="user-bubble__files">
                    {message.attachmentNames.map((fileName) => (
                      <span key={fileName} className="user-bubble__file-pill">
                        {fileName}
                      </span>
                    ))}
                  </div>
                ) : null}
                <span className="user-bubble__time">{message.createdAt}</span>
              </div>
            </div>
          );
        }

        if (message.status === 'loading') {
          return (
            <div
              key={message.id}
              className="thread__row thread__row--assistant"
            >
              <div
                className="assistant-loading"
                role="status"
                aria-label="Generating demonstration response"
              >
                <div className="assistant-loading__left">
                  <img
                    src={compassEmblem}
                    alt=""
                    className="assistant-loading__emblem"
                    width={24}
                    height={24}
                  />
                  <span className="assistant-loading__text">
                    Preparing AU Compass demonstration response...
                  </span>
                </div>
                <div className="assistant-loading__dots" aria-hidden="true">
                  <span className="assistant-loading__dot" />
                  <span className="assistant-loading__dot" />
                  <span className="assistant-loading__dot" />
                </div>
              </div>
            </div>
          );
        }

        if (message.status === 'error') {
          return (
            <div
              key={message.id}
              className="thread__row thread__row--assistant"
            >
              <div className="assistant-error" role="alert">
                <div className="assistant-error__info">
                  <AlertCircle
                    size={17}
                    strokeWidth={2}
                    className="assistant-error__icon"
                    aria-hidden="true"
                  />
                  <span>
                    {message.errorMessage ??
                      'Unable to generate a demonstration response.'}
                  </span>
                </div>

                <button
                  type="button"
                  className="assistant-error__retry"
                  disabled={isGenerating}
                  onClick={() => onRetry(conversationId, message.id)}
                >
                  <RotateCcw size={13} strokeWidth={2.2} aria-hidden="true" />
                  <span>Retry</span>
                </button>
              </div>
            </div>
          );
        }

        if (!message.response) {
          return null;
        }

        return (
          <div key={message.id} className="thread__row thread__row--assistant">
            <AssistantResponseView
              createdAt={message.createdAt}
              response={message.response}
              feedback={message.feedback}
              isGenerating={isGenerating}
              onSelectFollowUp={onSelectFollowUp}
              onFeedback={(value) =>
                onFeedback(conversationId, message.id, value)
              }
            />
          </div>
        );
      })}

      <div ref={bottomAnchorRef} aria-hidden="true" />
    </div>
  );
}
