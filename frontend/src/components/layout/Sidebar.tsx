import { useEffect, useState } from 'react';
import {
  History,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  SquarePen,
  X,
} from 'lucide-react';
import type { Conversation, ConversationGroup } from '../../types/conversation';
import './Sidebar.css';

const CONVERSATION_GROUPS: readonly ConversationGroup[] = [
  'Today',
  'Yesterday',
  'Previous 7 days',
  'Older',
];

export interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  samplesHidden: boolean;
  desktopCollapsed: boolean;
  mobileOpen: boolean;
  onToggleDesktop: () => void;
  onCloseMobile: () => void;
  onSelectConversation: (conversationId: string) => void;
  onNewChat: () => void;
  onClearSamples: () => void;
  onRestoreSamples: () => void;
}

export function Sidebar({
  conversations,
  activeConversationId,
  samplesHidden,
  desktopCollapsed,
  mobileOpen,
  onToggleDesktop,
  onCloseMobile,
  onSelectConversation,
  onNewChat,
  onClearSamples,
  onRestoreSamples,
}: SidebarProps) {
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 1024 : false,
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 1024px)');
    const updateMatch = () => setIsMobileViewport(mediaQuery.matches);
    updateMatch();
    mediaQuery.addEventListener('change', updateMatch);
    return () => mediaQuery.removeEventListener('change', updateMatch);
  }, []);

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const isCollapsedView = desktopCollapsed && !isMobileViewport;
  const hasAnySamplesVisible = conversations.some((conv) => conv.isSample);

  const sidebarClasses = [
    'sidebar',
    isCollapsedView ? 'sidebar--desktop-collapsed' : '',
    mobileOpen ? 'sidebar--mobile-open' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      <div
        className={`sidebar-backdrop${
          mobileOpen ? ' sidebar-backdrop--visible' : ''
        }`}
        aria-hidden="true"
        onClick={onCloseMobile}
      />

      <aside className={sidebarClasses} aria-label="Chat history sidebar">
        <div className="sidebar__header">
          {!isCollapsedView ? (
            <span className="sidebar__heading">
              <History
                size={15}
                strokeWidth={2}
                className="sidebar__heading-icon"
                aria-hidden="true"
              />
              <span>Chat History</span>
            </span>
          ) : null}

          {isMobileViewport ? (
            <button
              type="button"
              className="sidebar__icon-btn"
              aria-label="Close chat history drawer"
              title="Close sidebar"
              onClick={onCloseMobile}
            >
              <X size={18} strokeWidth={1.9} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              className="sidebar__icon-btn"
              aria-label={
                isCollapsedView ? 'Expand sidebar' : 'Collapse sidebar'
              }
              aria-expanded={!isCollapsedView}
              title={isCollapsedView ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={onToggleDesktop}
            >
              {isCollapsedView ? (
                <PanelLeftOpen size={18} strokeWidth={1.9} aria-hidden="true" />
              ) : (
                <PanelLeftClose size={18} strokeWidth={1.9} aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        <button
          type="button"
          className="sidebar__new-chat"
          aria-label="Start a new chat"
          title="New chat"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
        >
          <SquarePen
            size={17}
            strokeWidth={2}
            className="sidebar__new-chat-icon"
            aria-hidden="true"
          />
          {!isCollapsedView ? <span>New chat</span> : null}
        </button>

        {!isCollapsedView ? (
          <div className="sidebar__section">
            <div className="sidebar__section-top">
              <span className="sidebar__sample-tag">
                {samplesHidden ? 'Session Chats' : 'Conversations'}
              </span>
              {hasAnySamplesVisible ? (
                <button
                  type="button"
                  className="sidebar__clear-btn"
                  title="Hide sample entries"
                  onClick={onClearSamples}
                >
                  Clear samples
                </button>
              ) : samplesHidden ? (
                <button
                  type="button"
                  className="sidebar__clear-btn"
                  title="Restore sample entries"
                  onClick={onRestoreSamples}
                >
                  Restore samples
                </button>
              ) : null}
            </div>

            {conversations.length > 0 ? (
              <div
                className="sidebar__scroll"
                tabIndex={0}
                role="region"
                aria-label="Conversation history list"
              >
                {CONVERSATION_GROUPS.map((groupName) => {
                  const groupItems = conversations.filter(
                    (item) => item.group === groupName,
                  );
                  if (groupItems.length === 0) {
                    return null;
                  }

                  return (
                    <div key={groupName} className="sidebar__group">
                      <span className="sidebar__group-label">{groupName}</span>
                      <ul className="sidebar__list">
                        {groupItems.map((chat) => {
                          const isActive = chat.id === activeConversationId;
                          return (
                            <li key={chat.id}>
                              <button
                                type="button"
                                className={`sidebar__item${
                                  isActive ? ' sidebar__item--active' : ''
                                }`}
                                aria-current={isActive ? 'true' : undefined}
                                title={chat.title}
                                onClick={() => {
                                  onSelectConversation(chat.id);
                                  onCloseMobile();
                                }}
                              >
                                <MessageSquare
                                  size={15}
                                  strokeWidth={1.85}
                                  className="sidebar__item-icon"
                                  aria-hidden="true"
                                />
                                <span className="sidebar__item-text">
                                  <span className="sidebar__item-title">
                                    {chat.title}
                                  </span>
                                  <span className="sidebar__item-meta">
                                    {chat.timestamp}
                                  </span>
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="sidebar__empty" role="status">
                <span className="sidebar__empty-title">
                  No saved conversations
                </span>
                <p className="sidebar__empty-copy">
                  Ask a question below to start a session conversation, or
                  restore the development samples.
                </p>
                <button
                  type="button"
                  className="sidebar__restore-btn"
                  onClick={onRestoreSamples}
                >
                  Show sample entries
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="sidebar__collapsed-rail">
            <button
              type="button"
              className="sidebar__icon-btn"
              aria-label="Expand chat history list"
              title="View recent chats"
              onClick={onToggleDesktop}
            >
              <History size={18} strokeWidth={1.9} aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="sidebar__footer" title="AU Small Finance Bank">
          <span className="sidebar__status-dot" aria-hidden="true" />
          {!isCollapsedView ? <span>AU Small Finance Bank</span> : null}
        </div>
      </aside>
    </>
  );
}
