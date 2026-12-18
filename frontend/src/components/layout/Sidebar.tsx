import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  ChevronDown,
  ChevronRight,
  History,
  MessageSquare,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Pin,
  PinOff,
  SquarePen,
  Trash2,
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
  onRenameConversation: (conversationId: string, newTitle: string) => void;
  onDeleteConversation: (conversationId: string) => void;
  onTogglePinConversation: (conversationId: string) => void;
  onToggleArchiveConversation: (conversationId: string) => void;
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
  onRenameConversation,
  onDeleteConversation,
  onTogglePinConversation,
  onToggleArchiveConversation,
}: SidebarProps) {
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 1024 : false,
  );
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState<string>('');
  const [showArchived, setShowArchived] = useState<boolean>(false);
  const renameInputRef = useRef<HTMLInputElement>(null);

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

  useEffect(() => {
    if (!openMenuId) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest('.sidebar__item-menu-wrap')) {
        setOpenMenuId(null);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [openMenuId]);

  useEffect(() => {
    if (editingId) {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    }
  }, [editingId]);

  const startRename = (chat: Conversation) => {
    setOpenMenuId(null);
    setEditingId(chat.id);
    setEditingTitle(chat.title);
  };

  const commitRename = (chatId: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      onRenameConversation(chatId, trimmed);
    }
    setEditingId(null);
    setEditingTitle('');
  };

  const cancelRename = () => {
    setEditingId(null);
    setEditingTitle('');
  };

  const isCollapsedView = desktopCollapsed && !isMobileViewport;
  const hasAnySamplesVisible = conversations.some((conv) => conv.isSample);
  const pinnedConversations = conversations.filter(
    (conv) => conv.isPinned && !conv.isArchived,
  );
  const unpinnedActiveConversations = conversations.filter(
    (conv) => !conv.isPinned && !conv.isArchived,
  );
  const archivedConversations = conversations.filter((conv) => conv.isArchived);

  const renderChatItem = (chat: Conversation) => {
    const isActive = chat.id === activeConversationId;
    const isMenuOpen = openMenuId === chat.id;
    const isEditing = editingId === chat.id;

    return (
      <li
        key={chat.id}
        className={`sidebar__item-row${isActive ? ' sidebar__item-row--active' : ''}${
          isMenuOpen ? ' sidebar__item-row--menu-open' : ''
        }`}
      >
        {isEditing ? (
          <div className="sidebar__rename-box">
            <input
              ref={renameInputRef}
              type="text"
              className="sidebar__rename-input"
              aria-label="Rename chat title"
              value={editingTitle}
              onChange={(e) => setEditingTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitRename(chat.id);
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  cancelRename();
                }
              }}
            />
            <button
              type="button"
              className="sidebar__rename-action"
              aria-label="Save chat title"
              title="Save"
              onClick={() => commitRename(chat.id)}
            >
              <Check size={14} strokeWidth={2.2} />
            </button>
            <button
              type="button"
              className="sidebar__rename-action"
              aria-label="Cancel rename"
              title="Cancel"
              onClick={cancelRename}
            >
              <X size={14} strokeWidth={2.2} />
            </button>
          </div>
        ) : (
          <>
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
              {chat.isPinned ? (
                <Pin
                  size={14}
                  strokeWidth={2}
                  className="sidebar__item-icon sidebar__item-icon--pin"
                  aria-hidden="true"
                />
              ) : (
                <MessageSquare
                  size={15}
                  strokeWidth={1.85}
                  className="sidebar__item-icon"
                  aria-hidden="true"
                />
              )}
              <span className="sidebar__item-text">
                <span className="sidebar__item-title">{chat.title}</span>
                <span className="sidebar__item-meta">{chat.timestamp}</span>
              </span>
            </button>

            <div className="sidebar__item-menu-wrap">
              <button
                type="button"
                className="sidebar__dots-btn"
                aria-label={`Options for ${chat.title}`}
                aria-haspopup="menu"
                aria-expanded={isMenuOpen}
                title="Chat options"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenMenuId((prev) => (prev === chat.id ? null : chat.id));
                }}
              >
                <MoreHorizontal size={16} strokeWidth={2} aria-hidden="true" />
              </button>

              {isMenuOpen ? (
                <div
                  className="sidebar__menu"
                  role="menu"
                  aria-label="Conversation actions"
                >
                  <button
                    type="button"
                    role="menuitem"
                    className="sidebar__menu-item"
                    onClick={() => startRename(chat)}
                  >
                    <Pencil size={14} strokeWidth={2} aria-hidden="true" />
                    <span>Rename</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    className="sidebar__menu-item"
                    onClick={() => {
                      setOpenMenuId(null);
                      onTogglePinConversation(chat.id);
                    }}
                  >
                    {chat.isPinned ? (
                      <>
                        <PinOff size={14} strokeWidth={2} aria-hidden="true" />
                        <span>Unpin</span>
                      </>
                    ) : (
                      <>
                        <Pin size={14} strokeWidth={2} aria-hidden="true" />
                        <span>Pin</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    className="sidebar__menu-item"
                    onClick={() => {
                      setOpenMenuId(null);
                      onToggleArchiveConversation(chat.id);
                    }}
                  >
                    {chat.isArchived ? (
                      <>
                        <ArchiveRestore
                          size={14}
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                        <span>Unarchive</span>
                      </>
                    ) : (
                      <>
                        <Archive size={14} strokeWidth={2} aria-hidden="true" />
                        <span>Archive</span>
                      </>
                    )}
                  </button>

                  <div className="sidebar__menu-divider" role="separator" />

                  <button
                    type="button"
                    role="menuitem"
                    className="sidebar__menu-item sidebar__menu-item--danger"
                    onClick={() => {
                      setOpenMenuId(null);
                      onDeleteConversation(chat.id);
                    }}
                  >
                    <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              ) : null}
            </div>
          </>
        )}
      </li>
    );
  };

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
                {pinnedConversations.length > 0 ? (
                  <div className="sidebar__group">
                    <span className="sidebar__group-label">Pinned</span>
                    <ul className="sidebar__list">
                      {pinnedConversations.map(renderChatItem)}
                    </ul>
                  </div>
                ) : null}

                {CONVERSATION_GROUPS.map((groupName) => {
                  const groupItems = unpinnedActiveConversations.filter(
                    (item) => item.group === groupName,
                  );
                  if (groupItems.length === 0) {
                    return null;
                  }

                  return (
                    <div key={groupName} className="sidebar__group">
                      <span className="sidebar__group-label">{groupName}</span>
                      <ul className="sidebar__list">
                        {groupItems.map(renderChatItem)}
                      </ul>
                    </div>
                  );
                })}

                {archivedConversations.length > 0 ? (
                  <div className="sidebar__group">
                    <button
                      type="button"
                      className="sidebar__archive-toggle"
                      aria-expanded={showArchived}
                      onClick={() => setShowArchived((prev) => !prev)}
                    >
                      {showArchived ? (
                        <ChevronDown size={13} aria-hidden="true" />
                      ) : (
                        <ChevronRight size={13} aria-hidden="true" />
                      )}
                      <span>Archived ({archivedConversations.length})</span>
                    </button>
                    {showArchived ? (
                      <ul className="sidebar__list">
                        {archivedConversations.map(renderChatItem)}
                      </ul>
                    ) : null}
                  </div>
                ) : null}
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
