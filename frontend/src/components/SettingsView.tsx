import { useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  Contrast,
  Globe,
  Languages,
  Mic,
  Shield,
  Trash2,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { fetchExpansionLanguages, fetchVoiceCapabilities } from '../api/client';
import { webSpeechAdapter } from '../speech/adapter';
import { isPersistentStorageAvailable } from '../storage/localStore';
import { AccountAuthCard } from './AccountAuthCard';
import type {
  HealthResponse,
  JurisdictionRegistryItem,
  MultilingualSupportReport,
  ResponseMode,
  TextScale,
  UILanguage,
  VoiceCapabilitiesReport,
} from '../types';
import {
  AlertBanner,
  Button,
  Card,
  ConfirmDialog,
  FormField,
  InfoPanel,
  PageHeader,
  Select,
  StatusBadge,
  SuccessBanner,
} from './ui';

interface Props {
  lang: UILanguage;
  onToggleLang: () => void;
  highContrast: boolean;
  onToggleContrast: () => void;
  textScale: TextScale;
  onCycleTextScale: () => void;
  locationChoice: string;
  onChangeLocation: (v: string) => void;
  jurisdictions?: JurisdictionRegistryItem[];
  responseMode: ResponseMode;
  onChangeResponseMode: (m: ResponseMode) => void;
  health: HealthResponse | null;
  onDeleteAllLocalData: () => void;
}

const SCALE_ORDER: TextScale[] = ['normal', 'large', 'xlarge'];

const SCALE_OPTIONS: Array<{ id: TextScale; label: string; ariaEn: string; ariaHi: string }> = [
  { id: 'normal', label: 'A', ariaEn: 'Standard text size (A)', ariaHi: 'सामान्य अक्षर आकार (A)' },
  { id: 'large', label: 'A+', ariaEn: 'Large text size (A+)', ariaHi: 'बड़ा अक्षर आकार (A+)' },
  { id: 'xlarge', label: 'A++', ariaEn: 'Extra large text size (A++)', ariaHi: 'अतिरिक्त बड़ा अक्षर आकार (A++)' },
];

export function SettingsView({
  lang,
  onToggleLang,
  highContrast,
  onToggleContrast,
  textScale,
  onCycleTextScale,
  locationChoice,
  onChangeLocation,
  jurisdictions = [],
  responseMode,
  onChangeResponseMode,
  health,
  onDeleteAllLocalData,
}: Props) {
  const isHi = lang === 'hi';
  const [testingVoice, setTestingVoice] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [wipedDone, setWipedDone] = useState(false);
  const [notifInfo, setNotifInfo] = useState<string | null>(null);
  const [langReport, setLangReport] = useState<MultilingualSupportReport | null>(null);
  const [voiceReport, setVoiceReport] = useState<VoiceCapabilitiesReport | null>(null);
  const speechSupported =
    webSpeechAdapter.isSynthesisSupported() &&
    typeof window !== 'undefined' &&
    Boolean((window as Window & { speechSynthesis?: unknown }).speechSynthesis);
  const persistentStorage = isPersistentStorageAvailable();

  useEffect(() => {
    const controller = new AbortController();
    fetchExpansionLanguages({ signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) setLangReport(res);
      })
      .catch(() => {});
    fetchVoiceCapabilities({ signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) setVoiceReport(res);
      })
      .catch(() => {});
    return () => {
      controller.abort();
      webSpeechAdapter.stopSpeaking();
    };
  }, []);

  function handleSelectLanguage(target: UILanguage) {
    if (target !== lang) {
      onToggleLang();
    }
  }

  function handleSelectTextScale(target: TextScale) {
    const currentIdx = SCALE_ORDER.indexOf(textScale);
    const targetIdx = SCALE_ORDER.indexOf(target);
    if (currentIdx === -1 || targetIdx === -1 || currentIdx === targetIdx) return;
    const steps = (targetIdx - currentIdx + 3) % 3;
    for (let i = 0; i < steps; i += 1) {
      onCycleTextScale();
    }
  }

  function handleSelectContrast(targetHighContrast: boolean) {
    if (targetHighContrast !== highContrast) {
      onToggleContrast();
    }
  }

  function handleVoiceTest() {
    if (testingVoice) {
      webSpeechAdapter.stopSpeaking();
      setTestingVoice(false);
      return;
    }
    setTestingVoice(true);
    webSpeechAdapter.speak(
      isHi
        ? 'नमस्ते, हक़ आपकी समस्या समझने में मदद करने के लिए तैयार है।'
        : 'Hello, Haq is ready to help you understand your rights and next steps.',
      isHi ? 'hi-IN' : 'en-IN',
      () => setTestingVoice(false)
    );
  }

  async function handleNotificationTest() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifInfo(
        isHi
          ? 'इस ब्राउज़र में नोटिफिकेशन समर्थित नहीं है।'
          : 'Browser notifications are not supported in this browser.'
      );
      return;
    }
    try {
      const perm = await window.Notification.requestPermission();
      setNotifInfo(
        perm === 'granted'
          ? isHi
            ? 'अनुमति मिली (केवल खुले ब्राउज़र सत्र के लिए; बंद होने पर बैकग्राउंड पुश नहीं)।'
            : 'Granted for open-session checks (no background push when browser is closed).'
          : isHi
            ? 'नोटिफिकेशन अनुमति अस्वीकृत या रोकी गई है।'
            : 'Notification permission is not granted.'
      );
    } catch {
      setNotifInfo(
        isHi
          ? 'नोटिफिकेशन अनुमति की जांच नहीं हो सकी (ब्राउज़र सेटिंग देखें)।'
          : 'Could not check browser notification permission in this context.'
      );
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={isHi ? 'भाषा, सुलभता और सेटिंग्स' : 'Language, Accessibility & Preferences'}
        subtitle={
          isHi
            ? 'भाषा, अक्षर आकार, हाई कंट्रास्ट, डिफ़ॉल्ट स्थान और स्थानीय डेटा नियंत्रण यहाँ से प्रबंधित करें।'
            : 'Manage interface language, text scale, contrast mode, default jurisdiction, and local browser data.'
        }
      />

      {/* Language, Accessibility & Default Preferences */}
      <Card as="section" padding="md" className="space-y-5">
        <h2 className="text-base font-bold leading-snug text-[var(--haq-ink)] sm:text-lg">
          {isHi ? 'प्रदर्शन और सुलभता विकल्प' : 'Display & Accessibility Controls'}
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* Language Segmented Control */}
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-sm font-bold text-[var(--haq-ink)]">
              <Languages className="h-4 w-4 shrink-0 text-[var(--haq-ink-muted)]" strokeWidth={1.85} aria-hidden="true" />
              <span>{isHi ? 'इंटरफ़ेस भाषा' : 'Interface Language'}</span>
            </p>
            <div
              role="group"
              aria-label={isHi ? 'इंटरफ़ेस भाषा चुनें' : 'Select interface language'}
              className="flex flex-wrap gap-2"
            >
              <Button
                variant={lang === 'hi' ? 'primary' : 'secondary'}
                size="md"
                aria-pressed={lang === 'hi'}
                className="min-h-[44px] min-w-[44px]"
                onClick={() => handleSelectLanguage('hi')}
              >
                हिन्दी
              </Button>
              <Button
                variant={lang === 'en' ? 'primary' : 'secondary'}
                size="md"
                aria-pressed={lang === 'en'}
                className="min-h-[44px] min-w-[44px]"
                onClick={() => handleSelectLanguage('en')}
              >
                English
              </Button>
            </div>
          </div>

          {/* Font Scale Segmented Control */}
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-sm font-bold text-[var(--haq-ink)]">
              <Type className="h-4 w-4 shrink-0 text-[var(--haq-ink-muted)]" strokeWidth={1.85} aria-hidden="true" />
              <span>{isHi ? 'अक्षर का आकार' : 'Text Size'}</span>
            </p>
            <div
              role="group"
              aria-label={isHi ? 'अक्षर का आकार चुनें' : 'Select text size'}
              className="flex flex-wrap gap-2"
            >
              {SCALE_OPTIONS.map((opt) => {
                const active = textScale === opt.id;
                return (
                  <Button
                    key={opt.id}
                    variant={active ? 'primary' : 'secondary'}
                    size="md"
                    aria-pressed={active}
                    aria-label={isHi ? opt.ariaHi : opt.ariaEn}
                    className="min-h-[44px] min-w-[44px]"
                    onClick={() => handleSelectTextScale(opt.id)}
                  >
                    {opt.label}
                  </Button>
                );
              })}
            </div>
          </div>

          {/* High Contrast Segmented Control */}
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-sm font-bold text-[var(--haq-ink)]">
              <Contrast className="h-4 w-4 shrink-0 text-[var(--haq-ink-muted)]" strokeWidth={1.85} aria-hidden="true" />
              <span>{isHi ? 'कंट्रास्ट मोड' : 'Contrast Mode'}</span>
            </p>
            <div
              role="group"
              aria-label={isHi ? 'कंट्रास्ट मोड चुनें' : 'Select contrast mode'}
              className="flex flex-wrap gap-2"
            >
              <Button
                variant={!highContrast ? 'primary' : 'secondary'}
                size="md"
                aria-pressed={!highContrast}
                className="min-h-[44px] min-w-[44px]"
                onClick={() => handleSelectContrast(false)}
              >
                {isHi ? 'सामान्य' : 'Standard'}
              </Button>
              <Button
                variant={highContrast ? 'primary' : 'secondary'}
                size="md"
                aria-pressed={highContrast}
                className="min-h-[44px] min-w-[44px]"
                onClick={() => handleSelectContrast(true)}
              >
                {isHi ? 'उच्च कंट्रास्ट' : 'High Contrast'}
              </Button>
            </div>
          </div>

          {/* Speech Playback Test */}
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-sm font-bold text-[var(--haq-ink)]">
              <Volume2 className="h-4 w-4 shrink-0 text-[var(--haq-ink-muted)]" strokeWidth={1.85} aria-hidden="true" />
              <span>{isHi ? 'आवाज़ प्लेबैक (TTS)' : 'Voice Playback (TTS)'}</span>
            </p>
            {speechSupported ? (
              <Button
                variant="secondary"
                size="md"
                aria-pressed={testingVoice}
                className="min-h-[44px]"
                leftIcon={
                  testingVoice ? (
                    <VolumeX className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                  )
                }
                onClick={handleVoiceTest}
              >
                {testingVoice
                  ? isHi
                    ? 'आवाज़ रोकें'
                    : 'Stop Voice Test'
                  : isHi
                    ? 'आवाज़ प्लेबैक जांचें'
                    : 'Test Voice Playback'}
              </Button>
            ) : (
              <AlertBanner
                tone="warn"
                urgent={false}
                title={isHi ? 'आवाज़ प्लेबैक उपलब्ध नहीं' : 'Voice playback unavailable'}
              >
                {isHi
                  ? 'यह ब्राउज़र या डिवाइस Web Speech आवाज़ प्लेबैक का समर्थन नहीं करता।'
                  : 'This browser does not support Web Speech synthesis playback.'}
              </AlertBanner>
            )}
          </div>
        </div>

        {/* Default Jurisdiction & Response Style */}
        <div className="grid gap-4 border-t border-[var(--haq-border)] pt-4 sm:grid-cols-2">
          <FormField
            id="settings-location"
            label={isHi ? 'डिफ़ॉल्ट स्थान / राज्य' : 'Default Jurisdiction'}
          >
            {(a11yProps) => (
              <Select
                {...a11yProps}
                value={locationChoice}
                onChange={(e) => onChangeLocation(e.target.value)}
              >
                <option value="uttar_pradesh">
                  {isHi
                    ? 'उत्तर प्रदेश — लखनऊ (सत्यापित)'
                    : 'Uttar Pradesh — Lucknow (Verified)'}
                </option>
                <option value="central">
                  {isHi ? 'केंद्र सरकार / अखिल भारतीय' : 'Central Govt / All India'}
                </option>
                <option value="auto">
                  {isHi ? 'अपने आप पहचानें' : 'Auto-detect from message'}
                </option>
                <option value="other_state">
                  {isHi ? 'अन्य राज्य (यूपी से बाहर)' : 'Another State (Outside UP)'}
                </option>
                {jurisdictions.filter((j) => j.code !== 'IN-CENTRAL' && j.code !== 'IN-UP').length > 0 && (
                  <optgroup
                    label={
                      isHi
                        ? 'सभी भारतीय राज्य और केंद्र शासित प्रदेश'
                        : 'All Indian States & Union Territories'
                    }
                  >
                    {jurisdictions
                      .filter((j) => j.code !== 'IN-CENTRAL' && j.code !== 'IN-UP')
                      .map((j) => (
                        <option key={j.code} value={j.name_en}>
                          {isHi
                            ? `${j.name_hi} (${j.state_verified ? 'सत्यापित' : 'केंद्रीय कानून लागू'})`
                            : `${j.name_en} (${j.state_verified ? 'Verified' : 'Central laws apply'})`}
                        </option>
                      ))}
                  </optgroup>
                )}
              </Select>
            )}
          </FormField>

          <FormField
            id="settings-response-mode"
            label={isHi ? 'डिफ़ॉल्ट उत्तर विस्तार' : 'Default Response Style'}
          >
            {(a11yProps) => (
              <Select
                {...a11yProps}
                value={responseMode}
                onChange={(e) => onChangeResponseMode(e.target.value as ResponseMode)}
              >
                <option value="simple">
                  {isHi ? 'सरल भाषा (Simple)' : 'Simple Explanation'}
                </option>
                <option value="detailed">
                  {isHi ? 'विस्तृत (Detailed)' : 'Detailed Guidance'}
                </option>
                <option value="quick_action">
                  {isHi ? 'त्वरित कदम (Quick Action)' : 'Quick Action Plan'}
                </option>
              </Select>
            )}
          </FormField>
        </div>

        {/* Browser Notification Permission */}
        <div className="space-y-3 border-t border-[var(--haq-border)] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="secondary"
              size="md"
              className="min-h-[44px]"
              leftIcon={<Bell className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />}
              onClick={handleNotificationTest}
            >
              {isHi
                ? 'ब्राउज़र रिमाइंडर अनुमति जांचें'
                : 'Check Browser Notification Permission'}
            </Button>
          </div>

          {notifInfo && (
            <AlertBanner tone="info" urgent={false}>
              {notifInfo}
            </AlertBanner>
          )}
        </div>
      </Card>

      {/* Part 6B Honest Multilingual & Voice Capabilities Card */}
      <Card as="section" padding="md" className="space-y-4">
        <h2 className="flex items-center gap-2 text-base font-bold leading-snug text-[var(--haq-ink)] sm:text-lg">
          <Globe className="h-5 w-5 shrink-0 text-[var(--haq-accent)]" strokeWidth={1.85} aria-hidden="true" />
          <span>{isHi ? 'समर्थित भाषाएं और आवाज़ क्षमताएं' : 'Supported Languages & Voice Capabilities'}</span>
        </h2>

        {langReport ? (
          <div className="space-y-2">
            <p className="text-xs leading-relaxed text-[var(--haq-ink-muted)]">
              {langReport.honest_note}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {langReport.languages.map((l) => (
                <StatusBadge
                  key={l.code}
                  size="sm"
                  tone={l.support_tier === 'full_verified' ? 'safe' : 'info'}
                  label={`${l.name} (${l.support_tier === 'full_verified' ? (isHi ? 'पूर्ण' : 'Full UI') : (isHi ? 'खोज-सहायता' : 'Query-assisted')})`}
                />
              ))}
            </div>
          </div>
        ) : (
          <p className="text-xs text-[var(--haq-ink-muted)]">
            {isHi
              ? 'हिन्दी, English और Hinglish में पूर्ण इंटरफ़ेस उपलब्ध है; अन्य भारतीय भाषाओं में क्रॉस-भाषा खोज सहायता।'
              : 'English, Hindi, and Hinglish provide full verified UI support; additional Indian languages support cross-lingual retrieval assistance.'}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--haq-border)] pt-3 text-xs">
          <Mic className="h-4 w-4 shrink-0 text-[var(--haq-safe)]" aria-hidden="true" />
          <span className="font-semibold text-[var(--haq-ink)]">
            {isHi ? 'वॉइस व टाइपिंग विकल्प:' : 'Voice & Typing Adapters:'}
          </span>
          <StatusBadge
            size="sm"
            tone="safe"
            label={isHi ? 'टाइपिंग हमेशा उपलब्ध' : 'Typed input always available'}
          />
          <StatusBadge
            size="sm"
            tone={webSpeechAdapter.isRecognitionSupported() ? 'safe' : 'neutral'}
            label={
              webSpeechAdapter.isRecognitionSupported()
                ? isHi
                  ? 'ब्राउज़र माइक समर्थित'
                  : 'Browser STT ready'
                : isHi
                  ? 'ब्राउज़र STT अनुपलब्ध (टाइपिंग सक्रिय)'
                  : 'Browser STT unavailable (typing active)'
            }
          />
          {voiceReport && (
            <StatusBadge
              size="sm"
              tone={voiceReport.adapters.bhashini_ulca.configured ? 'info' : 'neutral'}
              label={
                voiceReport.adapters.bhashini_ulca.configured
                  ? 'BHASHINI ULCA configured'
                  : isHi
                    ? 'ऑडियो रिकॉर्डिंग सेव नहीं होती'
                    : 'No voice recordings stored'
              }
            />
          )}
        </div>
      </Card>

      {/* Citizen Google Authentication & Private Cloud Sync */}
      <AccountAuthCard lang={lang} onAccountDeleted={onDeleteAllLocalData} />

      {/* Honest Privacy & Local Storage Disclosures */}
      <InfoPanel
        tone="neutral"
        headingLevel="h2"
        icon={<Shield className="h-5 w-5 text-[var(--haq-safe)]" strokeWidth={1.85} aria-hidden="true" />}
        title={isHi ? 'गोपनीयता, डेटा संग्रहण और स्वतंत्र मंच सूचना' : 'Privacy, Local Storage & Platform Notice'}
      >
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--haq-ink)]">
          <li>
            {isHi
              ? 'हक़ एक स्वतंत्र नागरिक-सहायता मंच है — यह कोई सरकारी विभाग, न्यायालय, पुलिस या लॉ फ़र्म नहीं है।'
              : 'Haq is an independent citizen-assistance platform, not a government authority, court, police department, or law firm.'}
          </li>
          <li>
            {isHi
              ? 'हक़ का सर्वर आपकी बातचीत डेटाबेस में सेव नहीं करता (स्टेटलेस प्रोसेसिंग; live AI पर store: false लागू है)।'
              : 'Haq server is stateless and does not store citizen conversations in any permanent database (store: false on Gemini Live).'}
          </li>
          <li>
            {isHi
              ? 'आधार, फोन, OTP, पैन, बैंक खाता, ईमेल व पिन कोड वाले पते बाहरी Gemini AI कॉल से पहले हटाए (redact) जाते हैं।'
              : 'Sensitive identifiers (Aadhaar, phone, OTP, PAN, bank account, email, PIN-code address) are redacted before external AI calls.'}
          </li>
          <li>
            {isHi
              ? `"मेरे मामले", टाइमलाइन, चेकलिस्ट, रिमाइंडर और प्राथमिकताएं केवल इसी डिवाइस के ब्राउज़र में सहेजी जाती हैं (${persistentStorage ? 'localStorage सक्रिय' : 'अस्थायी मेमोरी मोड'})। ब्राउज़र स्टोरेज एन्क्रिप्टेड नहीं है।`
              : `Saved cases, timelines, checklists, reminders, and UI preferences stay locally in this browser (${persistentStorage ? 'localStorage active' : 'in-memory fallback'}). Browser storage is not encrypted.`}
          </li>
        </ul>
      </InfoPanel>

      {/* Live System Status & Confirmed Local Wipe */}
      <Card as="section" padding="md" className="space-y-4">
        <h2 className="flex items-center gap-2 text-base font-bold leading-snug text-[var(--haq-ink)] sm:text-lg">
          <Activity className="h-5 w-5 shrink-0 text-[var(--haq-info)]" strokeWidth={1.85} aria-hidden="true" />
          <span>{isHi ? 'सिस्टम स्थिति और डिवाइस डेटा हटाना' : 'System Status & Local Device Data'}</span>
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          {health === null ? (
            <StatusBadge
              tone="warn"
              size="md"
              label={
                isHi
                  ? 'ऑफ़लाइन / सर्वर उपलब्ध नहीं'
                  : 'Offline / Server unavailable'
              }
            />
          ) : (
            <StatusBadge
              tone={health.ai_mode === 'gemini_live' ? 'safe' : 'info'}
              size="md"
              label={
                health.ai_mode === 'gemini_live'
                  ? isHi
                    ? 'AI मोड: Gemini Live (सक्रिय)'
                    : 'AI Mode: Gemini Live'
                  : isHi
                    ? 'AI मोड: स्थानीय ज्ञान-कोष'
                    : 'AI Mode: Local Fallback'
              }
            />
          )}

          <span className="text-xs font-semibold text-[var(--haq-ink-muted)] tabular-nums">
            {isHi
              ? `सत्यापित स्रोत: ${health?.sources_count ?? '-'} · सेवा डायरेक्टरी: ${health?.directory_count ?? '-'}`
              : `Verified Sources: ${health?.sources_count ?? '-'} · Service Directory: ${health?.directory_count ?? '-'}`}
          </span>
        </div>

        <div className="border-t border-[var(--haq-border)] pt-4">
          <Button
            variant="danger"
            size="md"
            className="min-h-[44px]"
            leftIcon={<Trash2 className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />}
            onClick={() => {
              setConfirmWipe(true);
              setWipedDone(false);
            }}
          >
            {isHi ? 'सभी लोकल डिवाइस डेटा मिटाएं' : 'Delete All Local Device Data'}
          </Button>
        </div>

        {wipedDone && (
          <SuccessBanner
            message={
              isHi
                ? 'सभी लोकल डेटा सफलतापूर्वक मिटा दिया गया है।'
                : 'All local Haq data has been deleted from this device.'
            }
            onDismiss={() => setWipedDone(false)}
            dismissLabel={isHi ? 'बंद करें' : 'Dismiss'}
          />
        )}
      </Card>

      <ConfirmDialog
        open={confirmWipe}
        onClose={() => setConfirmWipe(false)}
        onConfirm={() => {
          onDeleteAllLocalData();
          setConfirmWipe(false);
          setWipedDone(true);
        }}
        tone="danger"
        title={isHi ? 'सभी लोकल डिवाइस डेटा मिटाएं?' : 'Delete All Local Device Data?'}
        description={
          isHi
            ? 'यह क्रिया आपके ब्राउज़र में सहेजे गए सभी मामले, टाइमलाइन, दस्तावेज़ चेकलिस्ट, रिमाइंडर और सेटिंग्स स्थायी रूप से हटा देगी।'
            : 'This will permanently remove all saved cases, timelines, document checklists, reminders, and preferences stored in this browser.'
        }
        cancelLabel={isHi ? 'रद्द करें' : 'Cancel'}
        confirmLabel={isHi ? 'हाँ, मिटाएं' : 'Confirm Delete'}
      />
    </div>
  );
}
