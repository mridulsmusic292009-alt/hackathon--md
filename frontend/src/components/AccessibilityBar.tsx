import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ClipboardList,
  Contrast,
  FolderOpen,
  Globe,
  Home,
  Landmark,
  PersonStanding,
  PhoneCall,
  RotateCcw,
  Scale,
  Settings,
  ShieldCheck,
  Type,
  X,
} from 'lucide-react';
import type { NavTab, TextScale, UILanguage } from '../types';
import { Button, IconButton, NavItem } from './ui';

interface Props {
  lang: UILanguage;
  onToggleLang: () => void;
  highContrast: boolean;
  onToggleContrast: () => void;
  textScale: TextScale;
  onCycleTextScale: () => void;
  onSelectTextScale?: (scale: TextScale) => void;
  onResetSession: () => void;
  hasActiveSession: boolean;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  dueReminderCount?: number;
  casesCount?: number;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  hi: string;
  en: string;
  shortHi: string;
  shortEn: string;
  Icon: typeof Home;
}> = [
  { id: 'home', hi: 'होम', en: 'Home', shortHi: 'होम', shortEn: 'Home', Icon: Home },
  { id: 'cases', hi: 'मेरे मामले', en: 'My Cases', shortHi: 'मामले', shortEn: 'Cases', Icon: FolderOpen },
  { id: 'documents', hi: 'दस्तावेज़', en: 'Documents', shortHi: 'दस्तावेज़', shortEn: 'Docs', Icon: ClipboardList },
  { id: 'directory', hi: 'सेवाएं', en: 'Services', shortHi: 'सेवाएं', shortEn: 'Services', Icon: Landmark },
  { id: 'sources', hi: 'सहायता और स्रोत', en: 'Help & Sources', shortHi: 'सहायता', shortEn: 'Help', Icon: BookOpen },
  { id: 'settings', hi: 'सेटिंग्स', en: 'Settings', shortHi: 'सेटिंग', shortEn: 'Settings', Icon: Settings },
];

/** Prominent original Indian civic crest: deep navy shield, saffron border, balanced scales & green base (not Ashoka Chakra) */
function HaqCivicEmblem() {
  return (
    <svg
      viewBox="0 0 52 52"
      className="h-11 w-11 shrink-0 md:h-[54px] md:w-[54px]"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M26 3L8 9.5V25C8 36.4 15.6 45.2 26 48.5C36.4 45.2 44 36.4 44 25V9.5L26 3Z"
        fill="var(--haq-navbar-bg)"
      />
      <path
        d="M26 6.5L11.5 11.8V24.8C11.5 34.2 17.6 41.6 26 44.5C34.4 41.6 40.5 34.2 40.5 24.8V11.8L26 6.5Z"
        fill="none"
        stroke="#FF9933"
        strokeWidth="1.8"
      />
      <line x1="26" y1="14" x2="26" y2="34" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
      <line x1="16" y1="19.5" x2="36" y2="19.5" stroke="#FF9933" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="26" cy="14" r="2.5" fill="#FF9933" />
      <path d="M16 19.5L13.3 26.8H18.7L16 19.5Z" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M36 19.5L33.3 26.8H38.7L36 19.5Z" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M12.7 26.8C13.2 29 18.8 29 19.3 26.8Z" fill="#FFFFFF" />
      <path d="M32.7 26.8C33.2 29 38.8 29 39.3 26.8Z" fill="#FFFFFF" />
      <path d="M20 35.8H32" stroke="#22C55E" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

function TricolourRibbonIcon() {
  return (
    <svg
      viewBox="0 0 20 14"
      className="h-3.5 w-5 shrink-0 rounded-[2px] ring-1 ring-black/15"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="20" height="4.67" y="0" fill="#FF9933" />
      <rect width="20" height="4.67" y="4.67" fill="#FFFFFF" />
      <rect width="20" height="4.67" y="9.33" fill="#138808" />
    </svg>
  );
}

export function AccessibilityBar({
  lang,
  onToggleLang,
  highContrast,
  onToggleContrast,
  textScale,
  onCycleTextScale,
  onSelectTextScale,
  onResetSession,
  hasActiveSession,
  activeTab,
  onSelectTab,
  dueReminderCount = 0,
  casesCount = 0,
}: Props) {
  const [panelOpen, setPanelOpen] = useState(false);
  const panelButtonRef = useRef<HTMLButtonElement | null>(null);
  const isHi = lang === 'hi';
  const scaleLabel = textScale === 'normal' ? 'A' : textScale === 'large' ? 'A+' : 'A++';
  const showClear = hasActiveSession && activeTab === 'home';

  useEffect(() => {
    if (!panelOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setPanelOpen(false);
        panelButtonRef.current?.focus();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [panelOpen]);

  function handleIncreaseScale() {
    if (!onSelectTextScale) {
      onCycleTextScale();
      return;
    }
    if (textScale === 'normal') onSelectTextScale('large');
    else if (textScale === 'large') onSelectTextScale('xlarge');
  }

  function handleResetScale() {
    if (onSelectTextScale) onSelectTextScale('normal');
    else onCycleTextScale();
  }

  function handleDecreaseScale() {
    if (!onSelectTextScale) {
      onCycleTextScale();
      return;
    }
    if (textScale === 'xlarge') onSelectTextScale('large');
    else if (textScale === 'large') onSelectTextScale('normal');
  }

  function navBadge(id: NavTab) {
    const count = id === 'cases' ? (dueReminderCount > 0 ? dueReminderCount : casesCount) : 0;
    const label =
      count > 0
        ? dueReminderCount > 0
          ? isHi
            ? `${count} देय रिमाइंडर`
            : `${count} due reminders`
          : isHi
            ? `${count} सक्रिय मामले`
            : `${count} active cases`
        : undefined;
    return {
      count: count > 0 ? count : undefined,
      tone: dueReminderCount > 0 ? ('danger' as const) : ('accent' as const),
      label,
    };
  }

  return (
    <>
      <header className="no-print sticky top-0 z-30 bg-[var(--haq-surface)] shadow-[0_3px_10px_rgba(15,47,95,0.12)]">
        {/* 5px Vibrant Indian Tricolour Top Edge */}
        <div className="flex h-[5px] w-full" aria-hidden="true">
          <span className="flex-1 bg-[#FF9933]" />
          <span className="flex-1 bg-[#FFFFFF]" />
          <span className="flex-1 bg-[#138808]" />
        </div>

        {/* Band 1 (Desktop): Warm Saffron-Ivory GIGW Utility Strip (PM-KISAN light top-bar pattern) */}
        <div className="hidden border-b border-[var(--haq-border)] bg-[var(--haq-surface-muted)] text-[var(--haq-ink)] md:block">
          <div className="mx-auto flex min-h-[34px] max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-6 py-1 text-xs">
            <p className="inline-flex items-center gap-2 font-semibold">
              <TricolourRibbonIcon />
              <span>
                {isHi
                  ? 'भारत नागरिक सहायता मंच  |  स्वतंत्र नागरिक पहल (सरकारी विभाग नहीं)'
                  : 'Citizen Assistance Platform for India  |  Independent Initiative (Not a Government Authority)'}
              </span>
            </p>

            <div
              role="group"
              aria-label={isHi ? 'सुगम्यता और भाषा उपकरण' : 'Accessibility and language tools'}
              className="flex shrink-0 items-center gap-2 font-semibold"
            >
              <a
                href="#main-content"
                className="whitespace-nowrap px-1 py-0.5 text-[var(--haq-info)] underline-offset-2 hover:underline"
              >
                {isHi ? 'मुख्य सामग्री पर जाएं' : 'Skip to main content'}
              </a>

              <span aria-hidden="true" className="opacity-35">|</span>

              <div className="inline-flex items-center gap-0.5" role="group" aria-label={isHi ? 'अक्षर आकार' : 'Text size'}>
                <button
                  type="button"
                  onClick={handleIncreaseScale}
                  title={isHi ? 'अक्षर बड़े करें' : 'Increase text size'}
                  aria-label={isHi ? 'अक्षर का आकार बदलें' : 'Change text size'}
                  className={[
                    'cursor-pointer rounded px-1.5 py-0.5 text-xs font-bold transition-colors',
                    textScale === 'xlarge'
                      ? 'bg-[var(--haq-info)] text-[var(--haq-info-ink)]'
                      : 'text-[var(--haq-ink)] hover:bg-[var(--haq-border)]/50',
                  ].join(' ')}
                >
                  A+
                </button>
                <button
                  type="button"
                  onClick={handleResetScale}
                  title={isHi ? 'सामान्य अक्षर आकार' : 'Standard text size'}
                  aria-label={isHi ? 'सामान्य अक्षर आकार (A)' : 'Reset text size to standard'}
                  className={[
                    'cursor-pointer rounded px-1.5 py-0.5 text-xs font-bold transition-colors',
                    textScale === 'normal'
                      ? 'bg-[var(--haq-info)] text-[var(--haq-info-ink)]'
                      : 'text-[var(--haq-ink)] hover:bg-[var(--haq-border)]/50',
                  ].join(' ')}
                >
                  A
                </button>
                <button
                  type="button"
                  onClick={handleDecreaseScale}
                  title={isHi ? 'अक्षर छोटे करें' : 'Decrease text size'}
                  aria-label={isHi ? 'अक्षर छोटे करें (A-)' : 'Decrease text size'}
                  className="cursor-pointer rounded px-1.5 py-0.5 text-xs font-bold text-[var(--haq-ink)] transition-colors hover:bg-[var(--haq-border)]/50"
                >
                  A-
                </button>
              </div>

              <span aria-hidden="true" className="opacity-35">|</span>

              <button
                type="button"
                aria-pressed={highContrast}
                onClick={onToggleContrast}
                title={isHi ? 'हाई कंट्रास्ट' : 'High contrast mode'}
                aria-label={isHi ? 'हाई कंट्रास्ट बदलें' : 'Toggle high contrast mode'}
                className={[
                  'inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-xs font-bold transition-colors',
                  highContrast
                    ? 'bg-[var(--haq-primary)] text-[var(--haq-primary-ink)]'
                    : 'text-[var(--haq-ink)] hover:bg-[var(--haq-border)]/50',
                ].join(' ')}
              >
                <Contrast className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden="true" />
                <span>{isHi ? 'कंट्रास्ट' : 'Contrast'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Band 2: Rich White Institutional Masthead (CPGRAMS-inspired emblem + saffron kicker + navy title + right badges) */}
        <div className="bg-[var(--haq-surface)]">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-3 py-2.5 md:px-6 md:py-3">
            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className="inline-flex min-h-[44px] min-w-0 shrink-0 cursor-pointer items-center gap-3 rounded-[var(--haq-radius-md)] text-left"
              aria-label={isHi ? 'हक़ होम पर जाएं' : 'Go to Haq Home'}
            >
              <HaqCivicEmblem />
              <span className="hidden h-11 w-px shrink-0 bg-[var(--haq-border)] sm:block" aria-hidden="true" />
              <span className="min-w-0">
                <span className="hidden text-[11px] font-extrabold uppercase tracking-wider text-[var(--haq-primary)] md:block">
                  {isHi
                    ? 'नागरिक अधिकार एवं जन-सेवा सहायता'
                    : 'CITIZEN RIGHTS & PUBLIC SERVICE ASSISTANCE'}
                </span>
                <span className="flex items-baseline gap-2 leading-tight">
                  <span className="text-xl font-extrabold tracking-tight text-[var(--haq-info)] md:text-[1.65rem]">
                    {isHi ? 'हक़' : 'Haq'}
                  </span>
                  <span className="hidden text-lg font-extrabold text-[var(--haq-primary)] min-[400px]:inline md:text-xl">
                    {isHi ? '(Haq)' : '(हक़)'}
                  </span>
                </span>
                <span className="hidden text-xs font-semibold text-[var(--haq-ink-muted)] md:block">
                  {isHi
                    ? 'सरकारी योजनाएं, जन-सुनवाई और अधिकार मार्गदर्शन पोर्टल'
                    : 'Public Schemes, Citizen Help & Rights Guidance Portal'}
                </span>
              </span>
            </button>

            <div
              role="group"
              aria-label={isHi ? 'आपातकाल और सहायता संपर्क' : 'Emergency and assistance links'}
              className="flex shrink-0 items-center gap-2.5"
            >
              {/* Verified Public Sources Trust Pill (Desktop) */}
              <div className="hidden items-center gap-2 rounded-[var(--haq-radius-md)] border border-[var(--haq-safe-border)] bg-[var(--haq-safe-surface)] px-3 py-1.5 text-xs font-bold text-[var(--haq-safe-surface-ink)] lg:inline-flex">
                <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>{isHi ? '41 सत्यापित स्रोत · निःशुल्क' : '41 Verified Sources · Free'}</span>
              </div>

              {showClear ? (
                <div className="hidden md:block">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onResetSession()}
                    aria-label={isHi ? 'नई शुरुआत करें और स्क्रीन साफ करें' : 'Start fresh and clear screen'}
                    leftIcon={<RotateCcw className="h-4 w-4" strokeWidth={1.85} />}
                  >
                    {isHi ? 'साफ करें' : 'Clear'}
                  </Button>
                </div>
              ) : null}

              <a
                href="tel:112"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--haq-radius-md)] border border-[var(--haq-danger)] bg-[var(--haq-danger)] px-3.5 py-1.5 text-sm font-extrabold text-[var(--haq-danger-ink)] shadow-xs transition-colors hover:bg-[var(--haq-danger-hover)] md:px-4"
                aria-label={isHi ? 'आपातकाल 112 पर कॉल करें' : 'Call Emergency 112'}
              >
                <PhoneCall className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span className="tabular-nums">
                  <span className="md:hidden">112</span>
                  <span className="hidden md:inline">{isHi ? 'आपातकाल 112' : 'Emergency 112'}</span>
                </span>
              </a>

              {/* Mobile-only language + accessibility toggle */}
              <div className="flex items-center gap-1.5 md:hidden">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={onToggleLang}
                  aria-label={isHi ? 'Switch interface to English' : 'इंटरफ़ेस हिन्दी में बदलें'}
                  leftIcon={<Globe className="hidden h-4 w-4 min-[400px]:inline" strokeWidth={1.85} />}
                >
                  {isHi ? 'English' : 'हिन्दी'}
                </Button>
                <IconButton
                  ref={panelButtonRef}
                  variant={panelOpen ? 'primary' : 'secondary'}
                  expanded={panelOpen}
                  aria-controls="haq-a11y-panel"
                  ariaLabel={isHi ? 'सुगम्यता विकल्प' : 'Accessibility options'}
                  icon={
                    panelOpen ? (
                      <X className="h-5 w-5" strokeWidth={1.85} />
                    ) : (
                      <PersonStanding className="h-5 w-5" strokeWidth={1.85} />
                    )
                  }
                  onClick={() => setPanelOpen((prev) => !prev)}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Band 3 (Desktop): BOLD SOLID NAVY PRIMARY NAVBAR with Vibrant Saffron Bottom Rail (PM-KISAN / CPGRAMS pattern) */}
        <div className="hidden border-b-[3px] border-b-[var(--haq-navbar-rail)] bg-[var(--haq-navbar-bg)] text-[var(--haq-navbar-ink)] md:block">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 lg:px-6">
            <nav
              aria-label={isHi ? 'मुख्य नेविगेशन' : 'Main Navigation'}
              className="flex flex-wrap items-center"
            >
              {NAV_ITEMS.map(({ id, hi, en, Icon }) => {
                const badge = navBadge(id);
                return (
                  <NavItem
                    key={id}
                    variant="bar"
                    id={id}
                    label={isHi ? hi : en}
                    icon={<Icon className="h-4 w-4" strokeWidth={1.9} />}
                    active={activeTab === id}
                    onClick={() => onSelectTab(id)}
                    badgeCount={badge.count}
                    badgeTone={badge.tone}
                    badgeAriaLabel={badge.label}
                  />
                );
              })}
            </nav>

            {/* Right-side bar actions: Free Legal Aid 15100 (India Green) + Prominent Language Switch */}
            <div className="flex items-center gap-2 py-1">
              <a
                href="tel:15100"
                className="hidden items-center gap-1.5 rounded-[var(--haq-radius-sm)] bg-[var(--haq-safe)] px-2.5 py-1.5 text-xs font-extrabold text-[var(--haq-safe-ink)] whitespace-nowrap transition-colors hover:bg-[var(--haq-safe-hover)] xl:inline-flex"
                aria-label={isHi ? 'निःशुल्क कानूनी सहायता 15100 पर कॉल करें' : 'Call Free Legal Aid 15100'}
              >
                <Scale className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span className="tabular-nums">{isHi ? 'कानूनी मदद 15100' : 'Legal Aid 15100'}</span>
              </a>
              <button
                type="button"
                onClick={onToggleLang}
                aria-label={isHi ? 'Switch interface to English' : 'इंटरफ़ेस हिन्दी में बदलें'}
                className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[var(--haq-radius-sm)] border border-white/40 bg-white/15 px-3 py-1 text-xs font-extrabold whitespace-nowrap text-[var(--haq-navbar-ink)] transition-colors hover:bg-white/25"
              >
                <Globe className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>{isHi ? 'English' : 'हिन्दी'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Mobile accessibility panel */}
        {panelOpen ? (
          <div
            id="haq-a11y-panel"
            role="group"
            aria-label={isHi ? 'सुगम्यता विकल्प' : 'Accessibility options'}
            className="border-t border-[var(--haq-border)] bg-[var(--haq-surface-muted)] px-3 py-3 md:hidden"
          >
            <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={onCycleTextScale}
                aria-label={isHi ? 'अक्षर का आकार बदलें' : 'Change text size'}
                leftIcon={<Type className="h-4 w-4" strokeWidth={1.85} />}
                className="tabular-nums"
              >
                {scaleLabel}
              </Button>
              <IconButton
                variant={highContrast ? 'primary' : 'secondary'}
                pressed={highContrast}
                onClick={onToggleContrast}
                tooltip={isHi ? 'हाई कंट्रास्ट' : 'High contrast mode'}
                ariaLabel={isHi ? 'हाई कंट्रास्ट बदलें' : 'Toggle high contrast mode'}
                icon={<Contrast className="h-4 w-4" strokeWidth={1.85} />}
              />
              {showClear ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    onResetSession();
                    setPanelOpen(false);
                  }}
                  aria-label={isHi ? 'नई शुरुआत करें और स्क्रीन साफ करें' : 'Start fresh and clear screen'}
                  leftIcon={<RotateCcw className="h-4 w-4" strokeWidth={1.85} />}
                >
                  {isHi ? 'साफ करें' : 'Clear'}
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </header>

      {/* Mobile bottom navigation bar */}
      <nav
        aria-label={isHi ? 'मोबाइल नेविगेशन' : 'Mobile Navigation'}
        className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-[var(--haq-border)] bg-[var(--haq-surface)] pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="mx-auto flex max-w-xl items-stretch gap-0.5 px-1 py-1">
          {NAV_ITEMS.map(({ id, hi, en, shortHi, shortEn, Icon }) => {
            const badge = navBadge(id);
            return (
              <NavItem
                key={id}
                variant="bottom"
                id={id}
                label={isHi ? hi : en}
                shortLabel={isHi ? shortHi : shortEn}
                icon={<Icon className="h-5 w-5" strokeWidth={1.85} />}
                active={activeTab === id}
                onClick={() => onSelectTab(id)}
                badgeCount={badge.count}
                badgeTone={badge.tone}
                badgeAriaLabel={badge.label}
              />
            );
          })}
        </div>
      </nav>
    </>
  );
}
