import { useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { useConversations } from './hooks/useConversations';
import { HomePage } from './pages/HomePage';
import type { SupportedLanguage } from './types/conversation';

export function App() {
  const [selectedLanguage, setSelectedLanguage] = useState<SupportedLanguage>('EN');
  const [requestedDate, setRequestedDate] = useState<string | null>(null);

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
  } = useConversations(selectedLanguage, requestedDate);

  return (
    <AppShell
      conversations={conversations}
      activeConversationId={activeConversationId}
      samplesHidden={samplesHidden}
      selectedLanguage={selectedLanguage}
      onSelectLanguage={setSelectedLanguage}
      requestedDate={requestedDate}
      onChangeRequestedDate={setRequestedDate}
      onSelectConversation={selectConversation}
      onNewChat={startNewChat}
      onClearSamples={clearSamples}
      onRestoreSamples={restoreSamples}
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
