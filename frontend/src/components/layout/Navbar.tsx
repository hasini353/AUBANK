import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  Languages,
  PanelLeftOpen,
  ShieldCheck,
  User,
} from 'lucide-react';
import compassEmblem from '../../assets/compass-emblem.svg';
import type { SupportedLanguage } from '../../types/conversation';
import './Navbar.css';

interface LanguageOption {
  code: SupportedLanguage;
  label: string;
  glyph: string;
}

const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { code: 'EN', label: 'English', glyph: 'Aa' },
  { code: 'HI', label: 'हिन्दी', glyph: 'अ' },
  { code: 'Hinglish', label: 'Hinglish', glyph: 'A·अ' },
];

export interface NavbarProps {
  selectedLanguage: SupportedLanguage;
  onSelectLanguage: (lang: SupportedLanguage) => void;
  requestedDate: string | null;
  onChangeRequestedDate: (date: string | null) => void;
  onOpenSourcesAndOps: () => void;
  onOpenMobileSidebar: () => void;
}

export function Navbar({
  selectedLanguage,
  onSelectLanguage,
  requestedDate,
  onChangeRequestedDate,
  onOpenSourcesAndOps,
  onOpenMobileSidebar,
}: NavbarProps) {
  const [langOpen, setLangOpen] = useState<boolean>(false);
  const utilitiesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!langOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (
        utilitiesRef.current &&
        !utilitiesRef.current.contains(event.target as Node)
      ) {
        setLangOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLangOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [langOpen]);

  return (
    <header className="navbar" aria-label="AU Compass header">
      <div className="navbar__left">
        <button
          type="button"
          className="navbar__sidebar-toggle"
          aria-label="Open chat history"
          title="Open chat history"
          onClick={onOpenMobileSidebar}
        >
          <PanelLeftOpen size={18} strokeWidth={1.9} aria-hidden="true" />
        </button>

        <div className="navbar__brand">
          <img
            src={compassEmblem}
            alt="AU Compass logo"
            className="navbar__logo"
            width={28}
            height={28}
          />
          <div className="navbar__brand-text">
            <span className="navbar__title">AU Compass</span>
            <span className="navbar__bank-tag">AU BANK</span>
          </div>
        </div>
      </div>

      <div className="navbar__utilities" ref={utilitiesRef}>
        <div className="navbar__popover-wrap">
          <button
            type="button"
            className={`lang-switcher__trigger${
              langOpen ? ' lang-switcher__trigger--open' : ''
            }`}
            aria-haspopup="listbox"
            aria-expanded={langOpen}
            aria-label={`Select language (current: ${selectedLanguage})`}
            title="Switch language"
            onClick={() => setLangOpen((prev) => !prev)}
          >
            <Languages
              size={16}
              strokeWidth={2}
              className="lang-switcher__icon"
              aria-hidden="true"
            />
            <span className="lang-switcher__code">{selectedLanguage}</span>
            <ChevronDown
              size={14}
              strokeWidth={2}
              className="lang-switcher__chevron"
              aria-hidden="true"
            />
          </button>

          <div
            className={`navbar__popover lang-switcher__menu${
              langOpen ? ' navbar__popover--open' : ''
            }`}
            role="listbox"
            aria-label="Language options"
          >
            {LANGUAGE_OPTIONS.map((option) => {
              const isActive = option.code === selectedLanguage;
              return (
                <button
                  key={option.code}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  className={`lang-switcher__option${
                    isActive ? ' lang-switcher__option--active' : ''
                  }`}
                  onClick={() => {
                    onSelectLanguage(option.code);
                    setLangOpen(false);
                  }}
                >
                  <span className="lang-switcher__option-main">
                    <span className="lang-switcher__glyph">{option.glyph}</span>
                    <span className="lang-switcher__label">{option.label}</span>
                  </span>
                  {isActive ? (
                    <Check
                      size={14}
                      strokeWidth={2.4}
                      className="lang-switcher__check"
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          className={`lang-switcher__trigger${
            requestedDate ? ' lang-switcher__trigger--open' : ''
          }`}
          aria-pressed={Boolean(requestedDate)}
          aria-label="Toggle effective schedule date"
          title="Switch between Current 2026 Schedule (v2) and Historical 2025-06-01 Schedule (v1 SUPERSEDED)"
          onClick={() =>
            onChangeRequestedDate(requestedDate ? null : '2025-06-01')
          }
        >
          <Calendar size={15} strokeWidth={2} aria-hidden="true" />
          <span className="lang-switcher__code">
            {requestedDate ? '2025 (v1)' : 'Current (v2)'}
          </span>
        </button>

        <button
          type="button"
          className="lang-switcher__trigger"
          aria-label="Trusted Sources and System Control"
          title="Trusted AU Bank Sources, Crawl Status & Embed Snippet"
          onClick={onOpenSourcesAndOps}
        >
          <ShieldCheck size={16} strokeWidth={2} aria-hidden="true" />
          <span className="lang-switcher__code">Sources &amp; Ops</span>
        </button>

        <button
          type="button"
          className="navbar__profile"
          aria-label="Customer profile"
          title="AU Compass Public Assistant"
        >
          <User size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
