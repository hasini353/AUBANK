import { useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import type { AuthUserProfile } from './components/layout/AuthModal';
import { loadActiveUser } from './components/layout/Navbar';
import { useConversations } from './hooks/useConversations';
import { HomePage } from './pages/HomePage';
import type { SupportedLanguage } from './types/conversation';

export function App() {
  const [selectedLanguage, setSelectedLanguage] = useState<SupportedLanguage>('EN');
  const [currentUser, setCurrentUser] = useState<AuthUserProfile | null>(
    loadActiveUser,
  );

  const {
    conversations,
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
    renameConversation,
    deleteConversation,
    togglePinConversation,
    toggleArchiveConversation,
  } = useConversations(
    selectedLanguage,
    null,
    currentUser?.email ?? 'guest',
  );

  return (
    <AppShell
      conversations={conversations}
      activeConversationId={activeConversationId}
      samplesHidden={samplesHidden}
      selectedLanguage={selectedLanguage}
      currentUser={currentUser}
      onUserChange={setCurrentUser}
      onSelectLanguage={setSelectedLanguage}
      onSelectConversation={selectConversation}
      onNewChat={startNewChat}
      onClearSamples={clearSamples}
      onRestoreSamples={restoreSamples}
      onRenameConversation={renameConversation}
      onDeleteConversation={deleteConversation}
      onTogglePinConversation={togglePinConversation}
      onToggleArchiveConversation={toggleArchiveConversation}
    >
      <HomePage
        activeConversation={activeConversation}
        isGenerating={isGenerating}
        selectedLanguage={selectedLanguage}
        onSubmitQuery={submitQuestion}
        onRetryMessage={retryMessage}
        onFeedback={setMessageFeedback}
      />
    </AppShell>
  );
}

export default App;
