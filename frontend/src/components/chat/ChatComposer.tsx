import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import {
  AlertTriangle,
  ArrowUp,
  FileText,
  Loader2,
  Mic,
  MicOff,
  Paperclip,
  X,
} from 'lucide-react';
import type { SupportedLanguage } from '../../types/conversation';
import './ChatComposer.css';

interface SelectedFileItem {
  id: string;
  file: File;
}

type VoiceStatus =
  | 'idle'
  | 'requesting'
  | 'recording'
  | 'unsupported'
  | 'denied';

export interface ChatComposerProps {
  isGenerating: boolean;
  selectedLanguage?: SupportedLanguage;
  onSubmitQuery: (query: string, attachmentNames: string[]) => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ChatComposer({
  isGenerating,
  selectedLanguage = 'EN',
  onSubmitQuery,
}: ChatComposerProps) {
  const [query, setQuery] = useState<string>('');
  const [attachments, setAttachments] = useState<SelectedFileItem[]>([]);
  const [validationNotice, setValidationNotice] = useState<string | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>('idle');
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const isEmpty = query.trim().length === 0;
  const canSubmit = !isEmpty && !isGenerating;

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) {
      return;
    }
    textarea.style.height = 'auto';
    const nextHeight = Math.min(Math.max(textarea.scrollHeight, 52), 180);
    textarea.style.height = `${nextHeight}px`;
  }, [query]);

  useEffect(() => {
    if (voiceStatus !== 'recording') {
      setRecordingSeconds(0);
      return;
    }

    const intervalId = window.setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [voiceStatus]);

  useEffect(() => {
    return () => {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const stopMediaStream = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if recognition already ended
      }
      recognitionRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) {
      return;
    }

    const nextItems: SelectedFileItem[] = Array.from(files).map(
      (file, index) => ({
        id: `${file.name}-${file.lastModified}-${index}`,
        file,
      }),
    );

    setAttachments((prev) => [...prev, ...nextItems]);
    event.target.value = '';
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((item) => item.id !== id));
  };

  const handleVoiceToggle = async () => {
    if (isGenerating) {
      return;
    }

    if (voiceStatus === 'recording' || voiceStatus === 'requesting') {
      stopMediaStream();
      setVoiceStatus('idle');
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setVoiceStatus('unsupported');
      return;
    }

    setVoiceStatus('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      setVoiceStatus('recording');

      const speechWindow = window as unknown as {
        SpeechRecognition?: new () => {
          lang: string;
          interimResults: boolean;
          onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
          onend: (() => void) | null;
          start: () => void;
          stop: () => void;
        };
        webkitSpeechRecognition?: new () => {
          lang: string;
          interimResults: boolean;
          onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
          onend: (() => void) | null;
          start: () => void;
          stop: () => void;
        };
      };
      const SpeechCtor =
        speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
      if (SpeechCtor) {
        const recognition = new SpeechCtor();
        recognition.lang = selectedLanguage === 'HI' ? 'hi-IN' : 'en-IN';
        recognition.interimResults = false;
        recognition.onresult = (event) => {
          const transcript = event.results?.[0]?.[0]?.transcript?.trim();
          if (transcript) {
            setQuery((prev) => (prev ? `${prev} ${transcript}` : transcript));
          }
        };
        recognition.onend = () => {
          stopMediaStream();
          setVoiceStatus('idle');
        };
        recognitionRef.current = recognition;
        recognition.start();
      }
    } catch {
      stopMediaStream();
      setVoiceStatus('denied');
    }
  };

  const handleSubmit = () => {
    if (isGenerating) {
      return;
    }

    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      setValidationNotice('Please enter a question before sending.');
      return;
    }

    if (voiceStatus === 'recording' || voiceStatus === 'requesting') {
      stopMediaStream();
      setVoiceStatus('idle');
    }

    const fileNames = attachments.map((item) => item.file.name);
    setValidationNotice(null);
    setQuery('');
    setAttachments([]);
    onSubmitQuery(trimmedQuery, fileNames);
    textareaRef.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      handleSubmit();
    }
  };

  return (
    <section
      className={`chat-composer${isGenerating ? ' chat-composer--disabled' : ''}`}
      aria-label="AU Compass conversational composer"
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg"
        className="chat-composer__file-input"
        aria-label="Select files to attach"
        onChange={handleFileChange}
        disabled={isGenerating}
      />

      {attachments.length > 0 ? (
        <div
          className="chat-composer__attachments"
          aria-label="Selected attachments"
        >
          {attachments.map((item) => (
            <div key={item.id} className="chat-composer__file-chip">
              <FileText
                size={13}
                strokeWidth={2}
                className="chat-composer__file-icon"
                aria-hidden="true"
              />
              <span className="chat-composer__file-name" title={item.file.name}>
                {item.file.name}
              </span>
              <span className="chat-composer__file-size">
                {formatFileSize(item.file.size)}
              </span>
              <button
                type="button"
                className="chat-composer__file-remove"
                aria-label={`Remove ${item.file.name}`}
                title={`Remove ${item.file.name}`}
                disabled={isGenerating}
                onClick={() => handleRemoveAttachment(item.id)}
              >
                <X size={13} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {validationNotice ? (
        <div
          className="chat-composer__banner chat-composer__banner--warning"
          role="status"
          aria-live="polite"
        >
          <span className="chat-composer__banner-info">
            <AlertTriangle size={14} strokeWidth={2} aria-hidden="true" />
            <span>{validationNotice}</span>
          </span>
          <button
            type="button"
            className="chat-composer__banner-action"
            onClick={() => setValidationNotice(null)}
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {voiceStatus === 'requesting' ? (
        <div
          className="chat-composer__banner chat-composer__banner--recording"
          role="status"
          aria-live="polite"
        >
          <span className="chat-composer__banner-info">
            <Loader2
              size={14}
              strokeWidth={2}
              className="chat-composer__spinner"
              aria-hidden="true"
            />
            <span>Requesting microphone permission...</span>
          </span>
          <button
            type="button"
            className="chat-composer__banner-action"
            onClick={() => {
              stopMediaStream();
              setVoiceStatus('idle');
            }}
          >
            Cancel
          </button>
        </div>
      ) : null}

      {voiceStatus === 'recording' ? (
        <div
          className="chat-composer__banner chat-composer__banner--recording"
          role="status"
          aria-live="polite"
        >
          <span className="chat-composer__banner-info">
            <span className="chat-composer__rec-dot" aria-hidden="true" />
            <span>
              Listening ({formatElapsed(recordingSeconds)}) &mdash; speak in
              English, Hindi, or Hinglish
            </span>
          </span>
          <button
            type="button"
            className="chat-composer__banner-action"
            onClick={() => {
              stopMediaStream();
              setVoiceStatus('idle');
            }}
          >
            Stop
          </button>
        </div>
      ) : null}

      {voiceStatus === 'unsupported' || voiceStatus === 'denied' ? (
        <div
          className="chat-composer__banner chat-composer__banner--warning"
          role="status"
          aria-live="polite"
        >
          <span className="chat-composer__banner-info">
            <AlertTriangle size={14} strokeWidth={2} aria-hidden="true" />
            <span>
              {voiceStatus === 'unsupported'
                ? 'Voice recording is unavailable in this browser. Please type your question.'
                : 'Microphone access was denied or unavailable. Please type your question.'}
            </span>
          </span>
          <button
            type="button"
            className="chat-composer__banner-action"
            aria-label="Dismiss voice notice"
            onClick={() => setVoiceStatus('idle')}
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <label htmlFor="au-compass-composer-input" className="sr-only">
        Ask AU Compass about banking products, services, charges and more
      </label>

      <textarea
        ref={textareaRef}
        id="au-compass-composer-input"
        className="chat-composer__textarea"
        rows={2}
        placeholder="Ask AU Compass about banking products, services, charges and more..."
        value={query}
        disabled={isGenerating}
        onChange={(event) => {
          setQuery(event.target.value);
          if (validationNotice && event.target.value.trim().length > 0) {
            setValidationNotice(null);
          }
        }}
        onKeyDown={handleKeyDown}
      />

      <div className="chat-composer__toolbar">
        <div className="chat-composer__group">
          <button
            type="button"
            className="chat-composer__action"
            aria-label="Attach document"
            title="Attach document (local preview)"
            disabled={isGenerating}
            onClick={() => fileInputRef.current?.click()}
          >
            <Paperclip size={16} strokeWidth={1.9} aria-hidden="true" />
            <span>Attach</span>
          </button>
        </div>

        <div className="chat-composer__group">
          <button
            type="button"
            className={`chat-composer__action${
              voiceStatus === 'recording' ? ' chat-composer__action--active' : ''
            }`}
            aria-label={
              voiceStatus === 'recording'
                ? 'Stop voice recording'
                : 'Voice input'
            }
            aria-pressed={voiceStatus === 'recording'}
            title={
              voiceStatus === 'recording'
                ? 'Stop microphone'
                : 'Start voice input'
            }
            disabled={isGenerating}
            onClick={handleVoiceToggle}
          >
            {voiceStatus === 'recording' ? (
              <MicOff size={16} strokeWidth={1.9} aria-hidden="true" />
            ) : (
              <Mic size={16} strokeWidth={1.9} aria-hidden="true" />
            )}
            <span>{voiceStatus === 'recording' ? 'Cancel' : 'Voice'}</span>
          </button>

          <button
            type="button"
            className="chat-composer__send"
            aria-label={isGenerating ? 'Generating response' : 'Send question'}
            title={
              isEmpty
                ? 'Enter a question to send'
                : 'Send question (Enter)'
            }
            disabled={!canSubmit}
            onClick={handleSubmit}
          >
            {isGenerating ? (
              <Loader2
                size={18}
                strokeWidth={2.2}
                className="chat-composer__spinner"
                aria-hidden="true"
              />
            ) : (
              <ArrowUp size={18} strokeWidth={2.2} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
