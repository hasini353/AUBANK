import { useState, type ReactNode } from 'react';
import type { Conversation, SupportedLanguage } from '../../types/conversation';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';
import { SourcesAndOpsModal } from './SourcesAndOpsModal';

export interface AppShellProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  samplesHidden: boolean;
  selectedLanguage: SupportedLanguage;
  onSelectLanguage: (lang: SupportedLanguage) => void;
  requestedDate: string | null;
  onChangeRequestedDate: (date: string | null) => void;
  onSelectConversation: (conversationId: string) => void;
  onNewChat: () => void;
  onClearSamples: () => void;
  onRestoreSamples: () => void;
  children: ReactNode;
}

export function AppShell({
  conversations,
  activeConversationId,
  samplesHidden,
  selectedLanguage,
  onSelectLanguage,
  requestedDate,
  onChangeRequestedDate,
  onSelectConversation,
  onNewChat,
  onClearSamples,
  onRestoreSamples,
  children,
}: AppShellProps) {
  const [desktopCollapsed, setDesktopCollapsed] = useState<boolean>(false);
  const [mobileOpen, setMobileOpen] = useState<boolean>(false);
  const [opsModalOpen, setOpsModalOpen] = useState<boolean>(false);

  return (
    <div className="app-shell">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        samplesHidden={samplesHidden}
        desktopCollapsed={desktopCollapsed}
        mobileOpen={mobileOpen}
        onToggleDesktop={() => setDesktopCollapsed((prev) => !prev)}
        onCloseMobile={() => setMobileOpen(false)}
        onSelectConversation={onSelectConversation}
        onNewChat={onNewChat}
        onClearSamples={onClearSamples}
        onRestoreSamples={onRestoreSamples}
      />

      <div className="app-shell__workspace">
        <div className="app-shell__inner">
          <div className="app-shell__top">
            <Navbar
              selectedLanguage={selectedLanguage}
              onSelectLanguage={onSelectLanguage}
              requestedDate={requestedDate}
              onChangeRequestedDate={onChangeRequestedDate}
              onOpenSourcesAndOps={() => setOpsModalOpen(true)}
              onOpenMobileSidebar={() => setMobileOpen(true)}
            />
          </div>

          <main className="app-shell__main" aria-label="AU Compass workspace">
            {children}
          </main>
        </div>
      </div>

      <SourcesAndOpsModal
        open={opsModalOpen}
        onClose={() => setOpsModalOpen(false)}
      />
    </div>
  );
}
