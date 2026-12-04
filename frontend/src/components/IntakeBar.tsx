import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  ListChecks,
  MapPin,
  Mic,
  MicOff,
  Send,
  Shield,
} from 'lucide-react';
import { webSpeechAdapter } from '../speech/adapter';
import type { GuidedIntakeContext, JurisdictionRegistryItem, UILanguage } from '../types';
import {
  AlertBanner,
  Button,
  Card,
  FormField,
  Input,
  Select,
  StatusBadge,
  Textarea,
  Tooltip,
} from './ui';

interface Props {
  lang: UILanguage;
  loading: boolean;
  locationChoice: string;
  onChangeLocation: (value: string) => void;
  districtChoice?: string;
  onChangeDistrict?: (value: string) => void;
  localAuthorityTier?: string;
  onChangeLocalTier?: (value: string) => void;
  jurisdictions?: JurisdictionRegistryItem[];
  onSubmitProblem: (text: string, intakeContext?: GuidedIntakeContext) => void;
  resetKey?: number;
}

// Optional example prompts only pre-fill the open text box; any problem works without picking a topic.
const OPTIONAL_EXAMPLES: Array<{
  id: string;
  hi: string;
  en: string;
  promptHi: string;
  promptEn: string;
}> = [
  {
    id: 'tenancy',
    hi: 'किराया / डिपॉजिट',
    en: 'Landlord Deposit',
    promptHi: 'मेरे मकान मालिक ने घर खाली करने के बाद भी मेरा सिक्योरिटी डिपॉजिट वापस नहीं किया है।',
    promptEn: 'My landlord is refusing to return my security deposit even after I vacated the house.',
  },
  {
    id: 'multi',
    hi: 'रुका वेतन + नौकरी धमकी',
    en: 'Unpaid Salary + Threat',
    promptHi: 'मेरे मालिक ने 3 महीने से वेतन नहीं दिया है और मांगने पर नौकरी से निकालने की धमकी दे रहा है।',
    promptEn: 'My employer has not paid me for 3 months and threatened to fire me when I asked.',
  },
  {
    id: 'hinglish',
    hi: 'Hinglish उदाहरण',
    en: 'Hinglish Example',
    promptHi: 'Mera makan malik security deposit wapas nahi kar raha aur bina notice ghar khali karne ko bol raha hai',
    promptEn: 'Mera makan malik security deposit wapas nahi kar raha aur bina notice ghar khali karne ko bol raha hai',
  },
  {
    id: 'notice',
    hi: 'सरकारी नोटिस / देरी',
    en: 'Govt Notice / Delay',
    promptHi: 'मुझे विभाग से एक नोटिस मिला है और मेरी अर्ज़ी कई महीनों से बिना जवाब लंबित है।',
    promptEn: 'I received a government department notice and my application has been pending for months.',
  },
];


function mapSpeechError(reason: string, isHi: boolean): string {
  switch (reason) {
    case 'not-allowed':
    case 'service-not-allowed':
      return isHi
        ? 'माइक की अनुमति नहीं मिली। कृपया नीचे टाइप करके अपनी समस्या लिखें।'
        : 'Microphone permission was blocked. Please type your problem below.';
    case 'start_failed':
    case 'audio-capture':
      return isHi
        ? 'माइक शुरू नहीं हो सका या माइक्रोफ़ोन नहीं मिला। कृपया डिवाइस जांचें या नीचे लिखें।'
        : 'Could not start the microphone or no microphone was detected. Please check your device or type below.';
    case 'network':
      return isHi
        ? 'वॉइस पहचान में नेटवर्क त्रुटि आई। इंटरनेट जांचें या नीचे टाइप करें।'
        : 'Voice recognition hit a network error. Please check your connection or type below.';
    case 'not_supported':
      return isHi
        ? 'इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है — कृपया नीचे अपनी समस्या लिखें।'
        : 'Voice input is not available in this browser — please type your problem below.';
    case 'no-speech':
    default:
      return isHi
        ? 'आवाज़ स्पष्ट नहीं सुनी गई। दोबारा बोलें या नीचे टाइप करें।'
        : 'Could not hear clearly. Please try speaking again or type below.';
  }
}

export function IntakeBar({
  lang,
  loading,
  locationChoice,
  onChangeLocation,
  districtChoice = '',
  onChangeDistrict,
  localAuthorityTier = '',
  onChangeLocalTier,
  jurisdictions = [],
  onSubmitProblem,
  resetKey = 0,
}: Props) {
  const isHi = lang === 'hi';
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [needsSpeechConfirm, setNeedsSpeechConfirm] = useState(false);
  const [showGuidedHelper, setShowGuidedHelper] = useState(false);
  const [startedWhen, setStartedWhen] = useState('');
  const [departmentOrParty, setDepartmentOrParty] = useState('');
  const [alreadyApplied, setAlreadyApplied] = useState('');
  const [writtenResponse, setWrittenResponse] = useState('');
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [starterFilledNotice, setStarterFilledNotice] = useState<string | null>(null);

  const stopListenRef = useRef<(() => void) | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const speechSupported = webSpeechAdapter.isRecognitionSupported();

  // Clean up speech recognition on unmount
  useEffect(() => {
    return () => {
      stopListenRef.current?.();
      stopListenRef.current = null;
    };
  }, []);

  // Reset local intake fields whenever parent clears session
  useEffect(() => {
    if (resetKey === 0) return;
    stopListenRef.current?.();
    stopListenRef.current = null;
    setListening(false);
    setText('');
    setSpeechError(null);
    setNeedsSpeechConfirm(false);
    setStartedWhen('');
    setDepartmentOrParty('');
    setAlreadyApplied('');
    setWrittenResponse('');
    setAttemptedSubmit(false);
    setStarterFilledNotice(null);
  }, [resetKey]);

  function handleMicToggle() {
    setSpeechError(null);
    setStarterFilledNotice(null);
    if (listening) {
      stopListenRef.current?.();
      stopListenRef.current = null;
      setListening(false);
      return;
    }

    setListening(true);
    setNeedsSpeechConfirm(false);
    let heard = '';
    let hadError = false;

    stopListenRef.current = webSpeechAdapter.startListening({
      lang: isHi ? 'hi-IN' : 'en-IN',
      onResult(transcript) {
        const clamped = transcript.slice(0, 3000);
        heard = clamped;
        setText(clamped);
      },
      onError(reason) {
        hadError = true;
        setListening(false);
        setNeedsSpeechConfirm(false);
        setSpeechError(mapSpeechError(reason, isHi));
      },
      onEnd() {
        setListening(false);
        stopListenRef.current = null;
        if (!hadError && heard.trim().length > 0) {
          setNeedsSpeechConfirm(true);
        }
      },
    });
  }

  function buildIntakeContext(): GuidedIntakeContext | undefined {
    const ctx: GuidedIntakeContext = {};
    if (startedWhen.trim()) ctx.started_when = startedWhen.trim();
    if (departmentOrParty.trim()) ctx.department_or_party = departmentOrParty.trim();
    if (alreadyApplied) ctx.already_applied = alreadyApplied;
    if (writtenResponse) ctx.written_response = writtenResponse;
    return Object.keys(ctx).length > 0 ? ctx : undefined;
  }

  function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    const cleaned = text.trim();
    if (loading) return;
    if (cleaned.length < 2) {
      setAttemptedSubmit(true);
      textareaRef.current?.focus();
      return;
    }
    setAttemptedSubmit(false);
    setNeedsSpeechConfirm(false);
    setStarterFilledNotice(null);
    onSubmitProblem(cleaned, buildIntakeContext());
  }

  const activeHelperCount = [
    startedWhen.trim(),
    departmentOrParty.trim(),
    alreadyApplied,
    writtenResponse,
  ].filter(Boolean).length;

  const shortError =
    (attemptedSubmit || text.length > 0) && text.trim().length < 2
      ? isHi
        ? 'कृपया कम से कम 2 अक्षर लिखें ताकि हक़ आपकी समस्या समझ सके।'
        : 'Please enter at least 2 characters so Haq can understand your issue.'
      : undefined;

  function fillStarterPrompt(label: string, prompt: string) {
    setText(prompt);
    setAttemptedSubmit(false);
    setNeedsSpeechConfirm(false);
    setStarterFilledNotice(label);
    textareaRef.current?.scrollIntoView({ block: 'center' });
    textareaRef.current?.focus();
  }

  const otherStatesList = jurisdictions.filter(
    (j) => j.code !== 'IN-CENTRAL' && j.code !== 'IN-UP'
  );
  const isRegionalScriptTyped =
    /[\u0980-\u09FF\u0A00-\u0A7F\u0A80-\u0AFF\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0933]/.test(
      text
    ) ||
    /(?:^|\s)(माझ्या|माझे|माझा|अर्जाची|तपासायची|आहे|नाही|मला|कसे|करायचे)(?=\s|$|[।?!,.])/.test(
      text
    );
  const selectedJurMeta = jurisdictions.find(
    (j) => j.name_en === locationChoice || j.code === locationChoice
  );
  const isStateVerifiedChoice =
    locationChoice === 'uttar_pradesh' ||
    locationChoice === 'central' ||
    Boolean(selectedJurMeta?.state_verified);

  return (
    <Card as="section" padding="md" className="space-y-3.5">
      <form onSubmit={handleSend} className="space-y-3.5">
        <FormField
          id="haq-problem-input"
          label={isHi ? 'अपनी समस्या लिखें' : 'Type your problem'}
          required
          requiredText={isHi ? 'आवश्यक' : 'Required'}
          hint={
            isHi
              ? 'हिन्दी, English या Hinglish में कोई भी समस्या या एक साथ जुड़ी कई समस्याएं लिखें। आधार, OTP, पैन या बैंक पासवर्ड न लिखें।'
              : 'Describe any single or connected problem in English, Hindi, or Hinglish — no category needed. Do not enter Aadhaar, OTP, PAN, or bank passwords.'
          }
          error={shortError}
        >
          {(a11yProps) => (
            <Textarea
              ref={textareaRef}
              {...a11yProps}
              rows={3}
              maxLength={3000}
              currentLength={text.length}
              hasError={Boolean(shortError)}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (starterFilledNotice) setStarterFilledNotice(null);
              }}
              placeholder={
                isHi
                  ? 'उदाहरण: मेरी पेंशन रुकी है, या मकान मालिक डिपॉजिट वापस नहीं कर रहा...'
                  : 'Example: My landlord is holding my deposit, or my salary is unpaid...'
              }
            />
          )}
        </FormField>

          {starterFilledNotice && (
            <p
              role="status"
              aria-live="polite"
              className="rounded-[var(--haq-radius-md)] border border-[var(--haq-info-border)] bg-[var(--haq-info-surface)] px-3 py-2 text-xs font-semibold text-[var(--haq-info-surface-ink)]"
            >
              {isHi
                ? `उदाहरण "${starterFilledNotice}" ऊपर भरा गया है। इसे अपनी बात से बदलें और "अगला कदम समझें" दबाएं।`
                : `Example "${starterFilledNotice}" filled above. Change it to your own words, then press "Get Action Plan".`}
            </p>
          )}

          {isRegionalScriptTyped && (
            <AlertBanner tone="info" urgent={false}>
              {isHi
                ? 'आपकी क्षेत्रीय भाषा पहचान ली गई है — हक़ खोज में सहायता करेगा और मूल सत्यापित हिन्दी/अंग्रेज़ी स्रोतों के शीर्षक ज्यों के त्यों दिखाएगा।'
                : 'Regional Indian script detected — Haq uses cross-lingual query assistance while keeping verified English/Hindi source titles intact (interface labels stay in English/Hindi).'}
            </AlertBanner>
          )}

          <div className="grid gap-2.5 sm:grid-cols-2">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={loading}
              disabled={loading || text.trim().length < 2}
              leftIcon={<Send className="h-5 w-5" strokeWidth={1.85} />}
            >
              {loading
                ? isHi
                  ? 'समझ रहे हैं...'
                  : 'Understanding your problem...'
                : isHi
                  ? 'अगला कदम समझें'
                  : 'Get Action Plan'}
            </Button>

            <Button
              variant={listening ? 'danger' : 'secondary'}
              size="lg"
              fullWidth
              disabled={!speechSupported || loading}
              aria-pressed={listening}
              onClick={handleMicToggle}
              leftIcon={
                listening ? (
                  <MicOff className="h-5 w-5" strokeWidth={1.85} />
                ) : (
                  <Mic className="h-5 w-5" strokeWidth={1.85} />
                )
              }
            >
              {listening
                ? isHi
                  ? 'सुन रहे हैं... रोकने के लिए दबाएं'
                  : 'Listening... tap to stop'
                : isHi
                  ? 'बोलकर बताएं (हिन्दी / English)'
                  : 'Tap to Speak (Hindi / English)'}
            </Button>
          </div>

          {!speechSupported && (
            <AlertBanner tone="info" urgent={false}>
              {isHi
                ? 'इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है — कृपया ऊपर अपनी समस्या लिखें।'
                : 'Voice input is not available in this browser — please type your problem above.'}
            </AlertBanner>
          )}

          {speechError && (
            <AlertBanner
              tone="warn"
              urgent={false}
              onDismiss={() => setSpeechError(null)}
              dismissLabel={isHi ? 'सूचना बंद करें' : 'Dismiss voice notice'}
            >
              {speechError}
            </AlertBanner>
          )}

          {speechSupported && (
            <p className="text-center text-xs text-[var(--haq-ink-muted)]">
              {isHi
                ? 'आवाज़ की रिकॉर्डिंग हक़ के सर्वर पर सहेजी नहीं जाती — आप कभी भी ऊपर टाइप कर सकते हैं।'
                : 'Voice audio is never stored on Haq servers — you can switch to typing above anytime.'}
            </p>
          )}

          {listening && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  stopListenRef.current?.();
                  stopListenRef.current = null;
                  setListening(false);
                  textareaRef.current?.focus();
                }}
                className="min-h-[44px]"
              >
                {isHi ? 'लिखने पर वापस जाएं' : 'Switch to typing'}
              </Button>
            </div>
          )}

          {needsSpeechConfirm && (
            <Card tone="accent" padding="sm" role="status" aria-live="polite" className="space-y-2.5">
              <p className="text-sm font-bold text-[var(--haq-accent-surface-ink)]">
                {isHi
                  ? 'कृपया जांचें कि क्या हक़ ने सही सुना है (आप ऊपर सुधार सकते हैं):'
                  : 'Please confirm Haq heard you accurately (you can edit above):'}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="safe"
                  size="md"
                  disabled={loading || text.trim().length < 2}
                  leftIcon={<Check className="h-4 w-4" strokeWidth={1.85} />}
                  onClick={() => handleSend()}
                >
                  {isHi ? 'सही है, आगे बढ़ें' : 'Looks right, continue'}
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  leftIcon={<Edit3 className="h-4 w-4" strokeWidth={1.85} />}
                  onClick={() => {
                    setNeedsSpeechConfirm(false);
                    textareaRef.current?.focus();
                  }}
                >
                  {isHi ? 'सुधारें / लिखें' : 'Switch to typing'}
                </Button>
              </div>
            </Card>
          )}

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={isHi ? 'वैकल्पिक उदाहरण' : 'Optional example prompts'}>
            <span className="text-xs font-semibold text-[var(--haq-ink-muted)]">
              {isHi ? 'उदाहरण भरें (वैकल्पिक):' : 'Try an example (optional):'}
            </span>
            {OPTIONAL_EXAMPLES.map((ex) => (
              <button
                key={ex.id}
                type="button"
                disabled={loading}
                onClick={() => fillStarterPrompt(isHi ? ex.hi : ex.en, isHi ? ex.promptHi : ex.promptEn)}
                className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center rounded-full border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--haq-ink)] transition-colors hover:border-[var(--haq-primary)] hover:bg-[var(--haq-surface)] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {isHi ? ex.hi : ex.en}
              </button>
            ))}
          </div>

          <div className="space-y-3 border-t border-[var(--haq-border)] pt-3">
            <FormField
              id="haq-location-select"
              label={isHi ? 'आपका राज्य / क्षेत्र' : 'Your State / Area'}
              hint={
                isHi
                  ? 'अखिल भारतीय केंद्रीय कानून सभी राज्यों के लिए उपलब्ध हैं; राज्य-विशेष पोर्टल अभी उत्तर प्रदेश (लखनऊ) के लिए सत्यापित हैं।'
                  : 'Central/All-India laws apply nationwide; state-specific portals are currently verified for Uttar Pradesh (Lucknow).'
              }
            >
              {(a11yProps) => (
                <div className="relative flex items-center">
                  <MapPin
                    className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--haq-info)]"
                    strokeWidth={1.85}
                    aria-hidden="true"
                  />
                  <Select
                    {...a11yProps}
                    value={locationChoice}
                    disabled={loading}
                    onChange={(e) => onChangeLocation(e.target.value)}
                    className="pl-9"
                  >
                    <option value="uttar_pradesh">
                      {isHi ? 'उत्तर प्रदेश — लखनऊ (सत्यापित)' : 'Uttar Pradesh — Lucknow (Verified)'}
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
                    {otherStatesList.length > 0 && (
                      <optgroup
                        label={
                          isHi
                            ? 'सभी भारतीय राज्य और केंद्र शासित प्रदेश'
                            : 'All Indian States & Union Territories'
                        }
                      >
                        {otherStatesList.map((j) => (
                          <option key={j.code} value={j.name_en}>
                            {isHi
                              ? `${j.name_hi} (${j.state_verified ? 'सत्यापित' : 'केंद्रीय कानून लागू'})`
                              : `${j.name_en} (${j.state_verified ? 'Verified' : 'Central laws apply'})`}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </Select>
                </div>
              )}
            </FormField>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <StatusBadge
                size="sm"
                tone={isStateVerifiedChoice ? 'safe' : 'warn'}
                label={
                  locationChoice === 'auto'
                    ? isHi
                      ? 'संदेश से पहचानें (स्थान अनुमति आवश्यक नहीं)'
                      : 'Auto-detect (no GPS permission needed)'
                    : isStateVerifiedChoice
                      ? isHi
                        ? 'सत्यापित कवरेज (निर्धारित विषय)'
                        : 'Verified coverage (specified subjects)'
                      : isHi
                        ? 'केंद्रीय नियम लागू · राज्य पोर्टल असत्यापित'
                        : 'Central rules apply · State portals unverified'
                }
              />
              {locationChoice !== 'uttar_pradesh' && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeLocation('uttar_pradesh');
                    onChangeDistrict?.('');
                    onChangeLocalTier?.('');
                  }}
                  className="min-h-[44px] cursor-pointer px-2 text-xs font-bold text-[var(--haq-info)] underline-offset-2 hover:underline"
                >
                  {isHi ? 'स्थान रीसेट करें' : 'Reset location'}
                </button>
              )}
            </div>

            {(onChangeDistrict || onChangeLocalTier) && (
              <div className="grid gap-3 sm:grid-cols-2">
                {onChangeDistrict && (
                  <FormField
                    id="haq-district-input"
                    label={isHi ? 'जिला / शहर (वैकल्पिक)' : 'District / City (optional)'}
                  >
                    {(a11yProps) => (
                      <Input
                        {...a11yProps}
                        type="text"
                        maxLength={80}
                        value={districtChoice}
                        disabled={loading}
                        onChange={(e) => onChangeDistrict(e.target.value)}
                        placeholder={isHi ? 'जैसे: लखनऊ, पटना, पुणे' : 'e.g., Lucknow, Patna, Pune'}
                      />
                    )}
                  </FormField>
                )}
                {onChangeLocalTier && (
                  <FormField
                    id="haq-local-tier-select"
                    label={isHi ? 'स्थानीय स्तर / निकाय (वैकल्पिक)' : 'Local Authority (optional)'}
                  >
                    {(a11yProps) => (
                      <Select
                        {...a11yProps}
                        value={localAuthorityTier}
                        disabled={loading}
                        onChange={(e) => onChangeLocalTier(e.target.value)}
                      >
                        <option value="">{isHi ? 'सुनिश्चित नहीं / सभी' : 'Any / Not specified'}</option>
                        <option value="district">{isHi ? 'जिला प्रशासन / कलेक्टर' : 'District Administration'}</option>
                        <option value="municipal">{isHi ? 'नगर निगम / नगरपालिका' : 'Municipal Body'}</option>
                        <option value="panchayat">{isHi ? 'ग्राम पंचायत / ब्लॉक' : 'Gram Panchayat / Block'}</option>
                        <option value="state_department">{isHi ? 'राज्य सरकारी विभाग' : 'State Department'}</option>
                        <option value="public_authority">{isHi ? 'सार्वजनिक प्राधिकरण / PSU' : 'Public Authority'}</option>
                        <option value="court_tribunal">{isHi ? 'न्यायालय / अधिकरण' : 'Court / Tribunal'}</option>
                      </Select>
                    )}
                  </FormField>
                )}
              </div>
            )}

        {/* Optional Guided Intake Toggle (Non-blocking, >= 44px tap target) */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowGuidedHelper((v) => !v)}
              aria-expanded={showGuidedHelper}
              aria-controls="haq-guided-helper"
              className="flex min-h-[44px] min-w-0 flex-1 flex-wrap items-center justify-between gap-2 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] px-3.5 py-2 text-left text-sm font-bold text-[var(--haq-ink)] transition-colors hover:border-[var(--haq-border-strong)]"
            >
              <span className="inline-flex items-center gap-2">
                {showGuidedHelper ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-[var(--haq-accent)]" strokeWidth={1.85} aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-[var(--haq-accent)]" strokeWidth={1.85} aria-hidden="true" />
                )}
                <span>
                  {isHi
                    ? 'अतिरिक्त जानकारी जोड़ें (वैकल्पिक — सटीक मार्गदर्शन के लिए)'
                    : 'Guided Helper: Add optional details (never required)'}
                </span>
              </span>
              <StatusBadge
                tone={activeHelperCount > 0 ? 'accent' : 'neutral'}
                size="sm"
                icon={<ListChecks className="h-3.5 w-3.5" strokeWidth={1.85} />}
                label={
                  activeHelperCount > 0
                    ? isHi
                      ? `${activeHelperCount} जोड़े गए`
                      : `${activeHelperCount} added`
                    : isHi
                      ? 'वैकल्पिक'
                      : 'Optional'
                }
              />
            </button>
            <Tooltip
              triggerLabel={
                isHi
                  ? 'वैकल्पिक विवरण कैसे मदद करते हैं'
                  : 'How optional Guided Helper details improve accuracy'
              }
              content={
                isHi
                  ? 'कब समस्या शुरू हुई, संबंधित विभाग और पुरानी शिकायत की स्थिति बताने से हक़ सही कार्यालय और अगला कदम बेहतर चुन पाता है। आप इन्हें खाली भी छोड़ सकते हैं।'
                  : 'Sharing start time, department, and prior complaint status helps Haq pick the right escalation step. Every field is completely optional.'
              }
            />
          </div>

          {showGuidedHelper && (
            <Card id="haq-guided-helper" surface="muted" padding="sm" className="grid gap-3 sm:grid-cols-2">
              <FormField
                id="intake-started"
                label={isHi ? 'समस्या कब शुरू हुई?' : 'When did this start?'}
                optionalText={isHi ? 'वैकल्पिक' : 'Optional'}
              >
                {(a11yProps) => (
                  <Input
                    {...a11yProps}
                    type="text"
                    maxLength={120}
                    value={startedWhen}
                    onChange={(e) => setStartedWhen(e.target.value)}
                    placeholder={isHi ? 'जैसे: 3 महीने पहले / जनवरी 2026' : 'e.g., 3 months ago / Jan 2026'}
                  />
                )}
              </FormField>

              <FormField
                id="intake-party"
                label={isHi ? 'विभाग / कंपनी / बैंक / व्यक्ति' : 'Department / Company / Bank'}
                optionalText={isHi ? 'वैकल्पिक' : 'Optional'}
              >
                {(a11yProps) => (
                  <Input
                    {...a11yProps}
                    type="text"
                    maxLength={160}
                    value={departmentOrParty}
                    onChange={(e) => setDepartmentOrParty(e.target.value)}
                    placeholder={isHi ? 'जैसे: समाज कल्याण / कंपनी नाम' : 'e.g., Pension Office / Employer'}
                  />
                )}
              </FormField>

              <FormField
                id="intake-applied"
                label={
                  isHi
                    ? 'क्या पहले कहीं आवेदन/शिकायत की है?'
                    : 'Applied or complained anywhere yet?'
                }
                optionalText={isHi ? 'वैकल्पिक' : 'Optional'}
              >
                {(a11yProps) => (
                  <Select
                    {...a11yProps}
                    value={alreadyApplied}
                    onChange={(e) => setAlreadyApplied(e.target.value)}
                  >
                    <option value="">{isHi ? 'चुनें (वैकल्पिक)' : 'Select (optional)'}</option>
                    <option value="no">{isHi ? 'अभी नहीं' : 'Not yet'}</option>
                    <option value="yes_pending">{isHi ? 'हाँ, जवाब लंबित है' : 'Yes, still waiting'}</option>
                    <option value="yes_rejected">{isHi ? 'हाँ, मना या बंद कर दिया गया' : 'Yes, rejected / closed'}</option>
                  </Select>
                )}
              </FormField>

              <FormField
                id="intake-written"
                label={
                  isHi
                    ? 'क्या कोई लिखित जवाब या रसीद है?'
                    : 'Do you have a written reply / slip?'
                }
                optionalText={isHi ? 'वैकल्पिक' : 'Optional'}
              >
                {(a11yProps) => (
                  <Select
                    {...a11yProps}
                    value={writtenResponse}
                    onChange={(e) => setWrittenResponse(e.target.value)}
                  >
                    <option value="">{isHi ? 'चुनें (वैकल्पिक)' : 'Select (optional)'}</option>
                    <option value="yes">{isHi ? 'हाँ, रसीद/SMS/पत्र है' : 'Yes, slip / SMS / letter'}</option>
                    <option value="no">{isHi ? 'नहीं, केवल मौखिक बात हुई' : 'No written record'}</option>
                  </Select>
                )}
              </FormField>
            </Card>
          )}
        </div>

          </div>
          <p className="flex items-start justify-center gap-1.5 text-center text-xs leading-relaxed text-[var(--haq-ink-muted)]">
            <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--haq-safe)]" strokeWidth={1.9} aria-hidden="true" />
            <span>
              {isHi
                ? 'गोपनीयता: हक़ आपकी चैट सर्वर पर सेव नहीं करता, AI से पहले निजी नंबर हटाता है, और आपकी ओर से कोई आवेदन या शिकायत अपने आप दर्ज नहीं करता।'
                : 'Privacy: Haq never stores your chat on any server, redacts sensitive numbers before AI calls, and never files any complaint on your behalf.'}
            </span>
          </p>
        </form>
      </Card>
  );
}
