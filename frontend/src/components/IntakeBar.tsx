import { useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  GraduationCap,
  HeartPulse,
  Landmark,
  ListChecks,
  MapPin,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Trees,
  Users,
  Wallet,
} from 'lucide-react';
import { webSpeechAdapter } from '../speech/adapter';
import type { GuidedIntakeContext, UILanguage } from '../types';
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
  onSubmitProblem: (text: string, intakeContext?: GuidedIntakeContext) => void;
  resetKey?: number;
  showCategories?: boolean;
}

// Category tiles are optional shortcuts: they only pre-fill the text box; the citizen can still describe any problem.
const CATEGORIES: Array<{
  id: string;
  Icon: typeof Users;
  hi: string;
  en: string;
  promptHi: string;
  promptEn: string;
}> = [
  {
    id: 'family',
    Icon: Users,
    hi: 'परिवार और सुरक्षा',
    en: 'Family & Safety',
    promptHi: 'मेरा पति दारू पीकर मुझे मारता है। समझ नहीं आ रहा क्या करूँ।',
    promptEn: 'My husband beats me after drinking. I do not know what I should do.',
  },
  {
    id: 'schemes',
    Icon: Landmark,
    hi: 'सरकारी योजनाएं',
    en: 'Government Schemes',
    promptHi: 'मैंने तीन महीने पहले पेंशन के लिए आवेदन किया था, लेकिन अभी तक कोई जानकारी नहीं मिली है।',
    promptEn: 'I applied for a government pension three months ago, but I have not received any update.',
  },
  {
    id: 'job',
    Icon: Briefcase,
    hi: 'नौकरी और वेतन',
    en: 'Job & Salary',
    promptHi: 'मेरे मालिक ने 3 महीने से वेतन नहीं दिया है और मांगने पर नौकरी से निकालने की धमकी दे रहा है।',
    promptEn: 'My employer has not paid me for three months, and when I asked him, he threatened to remove me from the job.',
  },
  {
    id: 'police_cyber',
    Icon: ShieldCheck,
    hi: 'पुलिस और साइबर शिकायत',
    en: 'Police & Cyber Complaint',
    promptHi: 'मेरे खाते से UPI ठगी द्वारा 5000 रुपये कट गए और बैंक मदद नहीं कर रहा।',
    promptEn: 'Money was deducted through a UPI fraud and my bank is not helping me resolve it.',
  },
  {
    id: 'land',
    Icon: Trees,
    hi: 'जमीन और संपत्ति',
    en: 'Land & Property',
    promptHi: 'लखनऊ तहसील में मेरी जमीन का दाखिल-खारिज कई महीनों से अटका है।',
    promptEn: 'My land mutation at the Lucknow tehsil has been delayed for several months.',
  },
  {
    id: 'education',
    Icon: GraduationCap,
    hi: 'शिक्षा और छात्रवृत्ति',
    en: 'Education & Scholarship',
    promptHi: 'मेरे बच्चे की छात्रवृत्ति का पैसा कई महीनों से नहीं आया है।',
    promptEn: "My child's scholarship money has not arrived for several months.",
  },
  {
    id: 'bank_consumer',
    Icon: Wallet,
    hi: 'बैंक और उपभोक्ता समस्याएं',
    en: 'Bank & Consumer Issues',
    promptHi: 'दुकानदार ने मुझे खराब फोन बेच दिया और अब बदलने या पैसे वापस करने से मना कर रहा है।',
    promptEn: 'The shopkeeper sold me a defective phone and refuses to replace it or refund my money.',
  },
  {
    id: 'health',
    Icon: HeartPulse,
    hi: 'स्वास्थ्य और पेंशन',
    en: 'Health & Pension',
    promptHi: 'मुझे दिव्यांग पेंशन और आयुष्मान भारत कार्ड बनवाने में मदद चाहिए।',
    promptEn: 'I need help getting a disability pension and an Ayushman Bharat card.',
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
  onSubmitProblem,
  resetKey = 0,
  showCategories = true,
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

  function fillFromCategory(label: string, prompt: string) {
    setText(prompt);
    setAttemptedSubmit(false);
    setNeedsSpeechConfirm(false);
    setStarterFilledNotice(label);
    textareaRef.current?.scrollIntoView({ block: 'center' });
    textareaRef.current?.focus();
  }

  return (
    <>
      <Card as="section" padding="md" className="space-y-3.5">
        <form onSubmit={handleSend} className="space-y-3.5">
          <FormField
            id="haq-problem-input"
            label={isHi ? 'अपनी समस्या लिखें' : 'Type your problem'}
            required
            requiredText={isHi ? 'आवश्यक' : 'Required'}
            hint={
              isHi
                ? 'आप हिन्दी, English या Hinglish में लिख सकते हैं। आधार नंबर, OTP, पैन या बैंक पासवर्ड न लिखें।'
                : 'Write in Hindi, English or Hinglish. Do not enter Aadhaar, OTP, PAN, or bank passwords.'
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
                    ? 'उदाहरण: मैंने तीन महीने पहले पेंशन के लिए आवेदन किया था, लेकिन अभी तक कोई जानकारी नहीं मिली है।'
                    : 'Example: I applied for a government pension three months ago, but I have not received any update.'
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
                  {isHi ? 'सुधारें' : 'Edit text'}
                </Button>
              </div>
            </Card>
          )}

          <div className="space-y-3 border-t border-[var(--haq-border)] pt-3">
            <FormField
              id="haq-location-select"
              label={isHi ? 'आपका राज्य / क्षेत्र' : 'Your State / Area'}
              hint={
                isHi
                  ? 'सत्यापित जानकारी अभी केंद्र सरकार और उत्तर प्रदेश (लखनऊ) के लिए है।'
                  : 'Verified info currently covers Central Government and Uttar Pradesh (Lucknow).'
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
                  </Select>
                </div>
              )}
            </FormField>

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
          <p className="text-center text-xs leading-relaxed text-[var(--haq-ink-muted)]">
            {isHi
              ? 'हक़ आपकी ओर से कोई आवेदन या शिकायत अपने आप दर्ज नहीं करता।'
              : 'Haq never files any application or complaint on your behalf.'}
          </p>
        </form>
      </Card>

      {showCategories && (
        <section aria-labelledby="haq-categories-title" className="space-y-3">
          <div className="space-y-0.5">
            <h2 id="haq-categories-title" className="text-lg font-bold text-[var(--haq-ink)]">
              {isHi ? 'आम समस्याएं' : 'Common problems'}
            </h2>
            <p className="text-sm text-[var(--haq-ink-muted)]">
              {isHi
                ? 'अपनी समस्या से मिलता विषय दबाएं — ऊपर एक उदाहरण भर जाएगा। आप कोई भी और समस्या लिख सकते हैं।'
                : 'Tap a topic close to your problem — an example fills in above. You can still describe any other problem.'}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            {CATEGORIES.map(({ id, Icon, hi, en, promptHi, promptEn }, idx) => (
              <button
                key={id}
                type="button"
                disabled={loading}
                onClick={() => fillFromCategory(isHi ? hi : en, isHi ? promptHi : promptEn)}
                className="flex min-h-[72px] cursor-pointer items-center gap-2.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface)] p-3 text-left text-sm font-semibold leading-snug text-[var(--haq-ink)] shadow-[var(--haq-shadow-sm)] transition-colors hover:border-[var(--haq-primary)] hover:bg-[var(--haq-surface-muted)] disabled:cursor-not-allowed disabled:opacity-55"
              >
                <span
                  className={[
                    'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--haq-radius-md)]',
                    idx % 2 === 0
                      ? 'bg-[var(--haq-surface-muted)] text-[var(--haq-primary)]'
                      : 'bg-[var(--haq-accent-surface)] text-[var(--haq-accent)]',
                  ].join(' ')}
                  aria-hidden="true"
                >
                  <Icon className="h-5 w-5" strokeWidth={1.85} />
                </span>
                <span className="min-w-0 break-words">{isHi ? hi : en}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
