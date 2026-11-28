import {
  Briefcase,
  FileText,
  GraduationCap,
  HeartPulse,
  Landmark,
  Lightbulb,
  PhoneCall,
  Search,
  Shield,
  ShieldCheck,
  Trees,
  Users,
  Wallet,
} from 'lucide-react';
import type { HealthResponse, UILanguage } from '../types';
import { Card, InfoPanel } from './ui';

interface Props {
  lang: UILanguage;
  health: HealthResponse | null;
  onQuickTopic?: (prompt: string) => void;
}

const TOPICS: Array<{
  id: string;
  Icon: typeof Users;
  tint: string;
  hi: string;
  en: string;
  subHi: string;
  subEn: string;
  promptHi: string;
  promptEn: string;
}> = [
  {
    id: 'family',
    Icon: Users,
    tint: 'bg-[#FFF3E6] text-[#C2410C]',
    hi: 'परिवार और सुरक्षा',
    en: 'Family & Safety',
    subHi: 'घरेलू हिंसा, भरण-पोषण, बाल व वरिष्ठ सुरक्षा',
    subEn: 'Domestic violence, maintenance, child & elder safety',
    promptHi: 'मेरा पति दारू पीकर मुझे मारता है। समझ नहीं आ रहा क्या करूँ।',
    promptEn: 'My husband beats me after drinking. I do not know what I should do.',
  },
  {
    id: 'schemes',
    Icon: Landmark,
    tint: 'bg-[#ECFDF3] text-[#137333]',
    hi: 'सरकारी योजनाएं व पेंशन',
    en: 'Schemes & Pension',
    subHi: 'वृद्धावस्था/विधवा पेंशन, राशन कार्ड, आधार',
    subEn: 'Old-age/widow pension, ration card, Aadhaar',
    promptHi: 'मेरी बुढ़ापा पेंशन 6 महीने से नहीं आ रही है, लखनऊ दफ्तर वाले मदद नहीं कर रहे।',
    promptEn: 'My old age pension has not arrived for 6 months in Lucknow and the office is not helping me.',
  },
  {
    id: 'job',
    Icon: Briefcase,
    tint: 'bg-[#EFF6FF] text-[#1A365D]',
    hi: 'नौकरी और वेतन',
    en: 'Job & Salary',
    subHi: 'रुका वेतन, EPFO/PF, कार्यस्थल शिकायत',
    subEn: 'Unpaid wages, EPFO/PF, workplace issues',
    promptHi: 'मेरे मालिक ने 3 महीने से वेतन नहीं दिया है और मांगने पर नौकरी से निकालने की धमकी दे रहा है।',
    promptEn: 'My employer has not paid me for three months, and when I asked him, he threatened to remove me from the job.',
  },
  {
    id: 'police_cyber',
    Icon: ShieldCheck,
    tint: 'bg-[#FEF2F2] text-[#B42318]',
    hi: 'पुलिस और साइबर ठगी',
    en: 'Police & Cyber Fraud',
    subHi: 'FIR / Zero FIR, UPI ठगी (1930), गुम दस्तावेज़',
    subEn: 'FIR / Zero FIR, UPI fraud (1930), lost documents',
    promptHi: 'मेरे खाते से UPI ठगी द्वारा 5000 रुपये कट गए और बैंक मदद नहीं कर रहा।',
    promptEn: 'Money was deducted through a UPI fraud and my bank is not helping me resolve it.',
  },
  {
    id: 'land',
    Icon: Trees,
    tint: 'bg-[#ECFDF3] text-[#137333]',
    hi: 'जमीन, खतौनी व संपत्ति',
    en: 'Land & Property',
    subHi: 'भूलेख खतौनी, दाखिल-खारिज, किराया विवाद',
    subEn: 'Bhulekh records, land mutation, rent disputes',
    promptHi: 'लखनऊ तहसील में मेरी जमीन का दाखिल-खारिज कई महीनों से अटका है।',
    promptEn: 'My land mutation at the Lucknow tehsil has been delayed for several months.',
  },
  {
    id: 'education',
    Icon: GraduationCap,
    tint: 'bg-[#FFF3E6] text-[#C2410C]',
    hi: 'शिक्षा और छात्रवृत्ति',
    en: 'Education & Scholarship',
    subHi: 'RTE प्रवेश, यूपी व NSP छात्रवृत्ति, कॉलेज शिकायत',
    subEn: 'RTE admission, UP & NSP scholarship, UGC grievance',
    promptHi: 'मेरे बच्चे की छात्रवृत्ति का पैसा कई महीनों से नहीं आया है।',
    promptEn: "My child's scholarship money has not arrived for several months.",
  },
  {
    id: 'bank_consumer',
    Icon: Wallet,
    tint: 'bg-[#EFF6FF] text-[#1A365D]',
    hi: 'बैंक व उपभोक्ता अधिकार',
    en: 'Bank & Consumer',
    subHi: 'खराब सामान/रिफंड, RBI बैंकिंग, बीमा शिकायत',
    subEn: 'Defective product/refund, RBI banking, insurance',
    promptHi: 'दुकानदार ने मुझे खराब फोन बेच दिया और अब बदलने या पैसे वापस करने से मना कर रहा है।',
    promptEn: 'The shopkeeper sold me a defective phone and refuses to replace it or refund my money.',
  },
  {
    id: 'health',
    Icon: HeartPulse,
    tint: 'bg-[#ECFDF3] text-[#137333]',
    hi: 'स्वास्थ्य व प्रमाण पत्र',
    en: 'Health & Certificates',
    subHi: 'आयुष्मान कार्ड (14555), UDID, आय/जाति प्रमाण पत्र',
    subEn: 'Ayushman Bharat (14555), UDID, e-District certificates',
    promptHi: 'मुझे दिव्यांग पेंशन और आयुष्मान भारत कार्ड बनवाने में मदद चाहिए।',
    promptEn: 'I need help getting a disability pension and an Ayushman Bharat card.',
  },
];

const STEPS = [
  {
    Icon: FileText,
    hi: 'अपनी समस्या बताएं',
    en: 'Tell us your problem',
    descHi: 'बोलकर या लिखकर, अपनी सरल भाषा में।',
    descEn: 'Speak or write in your own simple words.',
  },
  {
    Icon: Lightbulb,
    hi: 'अधिकार और विकल्प जानें',
    en: 'Understand your rights & options',
    descHi: 'सार्वजनिक कानूनों व योजनाओं के आधार पर सरल व्याख्या।',
    descEn: 'Plain explanation based on verified public laws & schemes.',
  },
  {
    Icon: Search,
    hi: 'अगले कदम व स्रोत पाएं',
    en: 'Get next steps & official sources',
    descHi: 'सही दफ्तर, हेल्पलाइन, कागज़ों की सूची और आवेदन ड्राफ्ट।',
    descEn: 'Right office, helpline, document checklist & reviewable draft.',
  },
];

export function HomeInfo({ lang, health, onQuickTopic }: Props) {
  const isHi = lang === 'hi';
  const live = health?.ai_mode === 'gemini_live';

  return (
    <>
      {/* myScheme-style open white category grid (airy icons, no heavy SaaS card walls) */}
      <section
        aria-labelledby="haq-categories-title"
        className="rounded-[var(--haq-radius-lg)] border border-[var(--haq-border)] bg-[var(--haq-surface)] px-5 py-7 lg:px-8"
      >
        <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="haq-categories-title" className="text-xl font-extrabold text-[var(--haq-info)] sm:text-2xl">
              {isHi
                ? 'वैकल्पिक लोकप्रिय उदाहरण — या ऊपर कोई भी समस्या लिखें'
                : 'Optional Popular Shortcuts — Or Describe Any Problem Above'}
            </h2>
            <p className="text-sm text-[var(--haq-ink-muted)]">
              {isHi
                ? 'ये केवल त्वरित उदाहरण हैं। आप ऊपर बॉक्स में किसी भी विषय (किराया, पासपोर्ट, चालान, नोटिस, टैक्स या एक साथ कई समस्याएं) पर अपनी बात लिख सकते हैं।'
                : 'These are purely optional shortcuts. You can describe any everyday, civic, legal, tax, property, or multi-part issue in the box above without choosing a category.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-7 md:grid-cols-4">
          {TOPICS.map(({ id, Icon, tint, hi, en, subHi, subEn, promptHi, promptEn }) => (
            <button
              key={id}
              type="button"
              onClick={() => onQuickTopic?.(isHi ? promptHi : promptEn)}
              className="group flex min-h-[112px] cursor-pointer flex-col items-center rounded-[var(--haq-radius-md)] p-3 text-center transition-colors hover:bg-[var(--haq-surface-muted)]"
            >
              <span
                className={[
                  'mb-3 inline-flex h-14 w-14 items-center justify-center rounded-full transition-transform group-hover:scale-105',
                  tint,
                ].join(' ')}
                aria-hidden="true"
              >
                <Icon className="h-7 w-7" strokeWidth={1.75} />
              </span>
              <span className="text-sm font-bold leading-snug text-[var(--haq-ink)] group-hover:text-[var(--haq-primary)]">
                {isHi ? hi : en}
              </span>
              <span className="mt-1 hidden text-xs leading-relaxed text-[var(--haq-ink-muted)] sm:block">
                {isHi ? subHi : subEn}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Horizontal 3-step How Haq Works band */}
      <section
        aria-labelledby="haq-how-title"
        className="rounded-[var(--haq-radius-lg)] border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] px-5 py-6 lg:px-8"
      >
        <h2 id="haq-how-title" className="mb-4 text-lg font-extrabold text-[var(--haq-info)] sm:text-xl">
          {isHi ? 'हक़ कैसे काम करता है?' : 'How Haq works'}
        </h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {STEPS.map(({ Icon, hi, en, descHi, descEn }, idx) => (
            <li key={en}>
              <Card padding="md" className="flex h-full items-start gap-3">
                <span
                  className={[
                    'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold',
                    idx === 0
                      ? 'bg-[var(--haq-primary)] text-[var(--haq-primary-ink)]'
                      : idx === 1
                        ? 'bg-[var(--haq-info)] text-[var(--haq-info-ink)]'
                        : 'bg-[var(--haq-safe)] text-[var(--haq-safe-ink)]',
                  ].join(' ')}
                  aria-hidden="true"
                >
                  {idx + 1}
                </span>
                <div className="min-w-0 space-y-1">
                  <p className="flex items-center gap-1.5 text-sm font-bold leading-snug text-[var(--haq-ink)]">
                    <Icon className="h-4 w-4 shrink-0 text-[var(--haq-info)]" strokeWidth={1.85} aria-hidden="true" />
                    <span>{isHi ? hi : en}</span>
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--haq-ink-muted)]">{isHi ? descHi : descEn}</p>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {/* Emergency + Independent Platform & Privacy 2-column row on desktop */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="haq-emergency-title">
          <Card tone="danger" padding="md" className="flex h-full flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <h2 id="haq-emergency-title" className="text-base font-bold text-[var(--haq-danger-surface-ink)]">
                {isHi ? 'तुरंत आपातकालीन मदद चाहिए?' : 'Need immediate emergency help?'}
              </h2>
              <p className="text-sm text-[var(--haq-danger-surface-ink)]">
                {isHi
                  ? 'खतरे में हों तो हक़ में लिखने से पहले सीधे कॉल करें।'
                  : 'If you are in danger, call first — do not wait to type here.'}
              </p>
              <p className="text-xs text-[var(--haq-danger-surface-ink)]">
                <a href="tel:181" className="font-semibold underline">
                  {isHi ? 'महिला हेल्पलाइन 181' : 'Women Helpline 181'}
                </a>
                {' · '}
                <a href="tel:1098" className="font-semibold underline">
                  {isHi ? 'चाइल्डलाइन 1098' : 'Childline 1098'}
                </a>
                {' · '}
                <a href="tel:1930" className="font-semibold underline">
                  {isHi ? 'साइबर ठगी 1930' : 'Cyber Fraud 1930'}
                </a>
              </p>
            </div>
            <a
              href="tel:112"
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-[var(--haq-radius-md)] bg-[var(--haq-danger)] px-5 py-2.5 text-base font-extrabold text-[var(--haq-danger-ink)] transition-colors hover:bg-[var(--haq-danger-hover)]"
            >
              <PhoneCall className="h-5 w-5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
              <span>{isHi ? '112 पर कॉल करें' : 'Call 112'}</span>
            </a>
          </Card>
        </section>

        <section aria-labelledby="haq-trust-title" className="no-print space-y-2.5">
          <Card padding="md" className="space-y-2">
            <h2 id="haq-trust-title" className="flex items-center gap-2 text-base font-bold text-[var(--haq-ink)]">
              <Shield className="h-5 w-5 shrink-0 text-[var(--haq-safe)]" strokeWidth={1.85} aria-hidden="true" />
              <span>{isHi ? 'स्वतंत्र मंच और आपकी गोपनीयता' : 'Independent platform & your privacy'}</span>
            </h2>
            <p className="text-sm leading-relaxed text-[var(--haq-ink)]">
              {isHi
                ? 'हक़ एक स्वतंत्र नागरिक-सहायता मंच है। यह कोई सरकारी विभाग, न्यायालय, पुलिस या वकील नहीं है, और यहां की जानकारी कानूनी सलाह नहीं है।'
                : 'Haq is an independent citizen-assistance platform. It is not a government authority, court, police or law firm, and its guidance is not legal advice.'}
            </p>
            <InfoPanel
              tone="neutral"
              headingLevel="h3"
              collapsible
              defaultOpen={false}
              title={isHi ? 'आपकी जानकारी और स्रोतों के बारे में और जानें' : 'More about your information and sources'}
            >
              <ul className="list-disc space-y-1.5 pl-5 text-sm text-[var(--haq-ink)]">
                <li>
                  {isHi
                    ? 'मार्गदर्शन पहचाने गए सार्वजनिक स्रोतों पर आधारित है; हर स्रोत खोलकर खुद जांचा जा सकता है।'
                    : 'Guidance is based on identified public sources, and you can open each source to check it.'}
                </li>
                <li>
                  {isHi
                    ? 'हक़ आपकी ओर से कोई आवेदन या शिकायत अपने आप दर्ज नहीं करता।'
                    : 'Haq never files an application or complaint on your behalf.'}
                </li>
                <li>
                  {live
                    ? isHi
                      ? 'आपकी समस्या अस्थायी रूप से संसाधित होती है; सर्वर पर कोई चैट सेव नहीं की जाती और AI सेवा से पहले आधार, फोन, पैन और बैंक विवरण हटाए जाते हैं।'
                      : 'Your problem is processed temporarily; no chat is saved on the server, and Aadhaar, phone, PAN and bank details are redacted before AI processing.'
                    : isHi
                      ? 'आपकी समस्या अस्थायी रूप से संसाधित होती है और किसी सर्वर डेटाबेस में सेव नहीं होती।'
                      : 'Your problem is processed temporarily and is not saved in any server database.'}
                </li>
              </ul>
            </InfoPanel>
          </Card>
        </section>
      </div>
    </>
  );
}
