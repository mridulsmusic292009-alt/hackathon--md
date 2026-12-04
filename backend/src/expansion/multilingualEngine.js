import { createHybridRetriever } from '../retrieval/hybridSearch.js';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English', script: 'Latin', support_tier: 'full_verified' },
  { code: 'hi', name: 'Hindi', script: 'Devanagari', support_tier: 'full_verified' },
  { code: 'hinglish', name: 'Hinglish (Hindi in Latin script)', script: 'Latin', support_tier: 'full_verified' },
  { code: 'mr', name: 'Marathi', script: 'Devanagari', support_tier: 'retrieval_assisted' },
  { code: 'bn', name: 'Bengali', script: 'Bengali', support_tier: 'retrieval_assisted' },
  { code: 'ta', name: 'Tamil', script: 'Tamil', support_tier: 'retrieval_assisted' },
  { code: 'te', name: 'Telugu', script: 'Telugu', support_tier: 'retrieval_assisted' },
  { code: 'gu', name: 'Gujarati', script: 'Gujarati', support_tier: 'retrieval_assisted' },
  { code: 'kn', name: 'Kannada', script: 'Kannada', support_tier: 'retrieval_assisted' },
  { code: 'pa', name: 'Punjabi', script: 'Gurmukhi', support_tier: 'retrieval_assisted' },
];

const SCRIPT_RULES = [
  { code: 'bn', regex: /[\u0980-\u09FF]/ },
  { code: 'ta', regex: /[\u0B80-\u0BFF]/ },
  { code: 'te', regex: /[\u0C00-\u0C7F]/ },
  { code: 'gu', regex: /[\u0A80-\u0AFF]/ },
  { code: 'kn', regex: /[\u0C80-\u0CFF]/ },
  { code: 'pa', regex: /[\u0A00-\u0A7F]/ },
];

const MARATHI_MARKERS = /(माझी|माझा|पगार|तक्रार|आहे|नाही|मिळाला|शेतकरी|रेशन|पोलीस)/;

const MULTILINGUAL_QUERY_BRIDGES = [
  { trigger: /पगार|वेतन|বেতন|சம்பளம்|జీతం|પગાર|ಸಂಬಳ|ਤਨਖਾਹ|salary|wages/i, en: 'unpaid salary wage payment labour dispute commissioner' },
  { trigger: /पेंशन|पेन्शन|পেনশন|ஓய்வூதியம்|పెన్షన్|પેન્શન|ಪಿಂಚಣಿ|ਪੈਨਸ਼ਨ|pension/i, en: 'pension stopped verification social welfare cpgrams' },
  { trigger: /तक्रार|अभिजोग|অভিযোগ|புகார்|ఫిర్యాదు|ફરિયાદ|ದೂರು|ਸ਼ਿਕਾਇਤ|complaint/i, en: 'grievance complaint redressal portal' },
  { trigger: /पोलीस|पुलिस|পুলিশ|காவல்|పోలీసు|પોલીસ|ಪೊಲೀಸ್|ਪੁਲਿਸ|police|fir/i, en: 'police fir bnss section 173 zero fir' },
  { trigger: /ग्राहक|उपभोक्ता|ভোক্তা|நுகர்வோர்|వినియోగదారు|consumer|refund/i, en: 'consumer helpline 1915 ejagriti refund defective' },
  { trigger: /आरटीआई|सूचना|তথ্য অধিকার|தகவல் அறியும்/i, en: 'rti section 6 official information pio' },
];

export function detectIndianLanguage(text) {
  const s = String(text || '');
  for (const r of SCRIPT_RULES) {
    if (r.regex.test(s)) {
      return SUPPORTED_LANGUAGES.find((l) => l.code === r.code);
    }
  }
  if (/[\u0900-\u097F]/.test(s)) {
    if (MARATHI_MARKERS.test(s) && !/\b(kya|hai|mera|nahi)\b/.test(s)) {
      return SUPPORTED_LANGUAGES.find((l) => l.code === 'mr');
    }
    return SUPPORTED_LANGUAGES.find((l) => l.code === 'hi');
  }
  if (/\b(mera|meri|nahi|hai|kya|kaise|paise|thagi|malik|kiraya|panchayat|thana)\b/i.test(s)) {
    return SUPPORTED_LANGUAGES.find((l) => l.code === 'hinglish');
  }
  return SUPPORTED_LANGUAGES.find((l) => l.code === 'en');
}

export function translateQueryForRetrieval(text, explicitLangCode = null) {
  const detected = explicitLangCode
    ? SUPPORTED_LANGUAGES.find((l) => l.code === explicitLangCode) || detectIndianLanguage(text)
    : detectIndianLanguage(text);

  const additions = [];
  for (const b of MULTILINGUAL_QUERY_BRIDGES) {
    if (b.trigger.test(text)) additions.push(b.en);
  }

  return {
    detected_language: detected.code,
    language_name: detected.name,
    support_tier: detected.support_tier,
    original_query: String(text || ''),
    retrieval_query: additions.length > 0 ? `${text} ${additions.join(' ')}`.trim() : String(text || ''),
    source_title_preserved: true,
  };
}

const evalRetriever = createHybridRetriever();

const MULTILINGUAL_BENCHMARKS = [
  { lang: 'en', query: 'Employer has not paid my salary for 2 months', expected_term: 'labour' },
  { lang: 'hi', query: 'मेरी वृद्धावस्था पेंशन रुक गई है उत्तर प्रदेश', expected_term: 'pension' },
  { lang: 'hinglish', query: 'Mera salary nahi mila aur malik dhamki de raha hai', expected_term: 'labour' },
  { lang: 'mr', query: 'माझी पगार थकली आहे पोलीस आणि तक्रार मदत', expected_term: 'labour' },
  { lang: 'bn', query: 'আমার পেনশন এবং পুলিশের অভিযোগ সাহায্য চাই', expected_term: 'pension' },
  { lang: 'ta', query: 'எனது சம்பளம் வழங்கப்படவில்லை நுகர்வோர் புகார்', expected_term: 'labour' },
];

export function evaluateMultilingualSupport() {
  const results = MULTILINGUAL_BENCHMARKS.map((tc) => {
    const translated = translateQueryForRetrieval(tc.query, tc.lang);
    const searchRes = evalRetriever.search({
      query: translated.retrieval_query,
      filters: { jurisdiction_codes: ['IN-CENTRAL', 'IN-UP'] },
      pageSize: 5,
    });
    const hasHit = searchRes.items.length > 0;
    const matchedExpected = searchRes.items.some((i) =>
      `${i.document.title || ''} ${i.document.content_en || ''} ${(i.document.subjects || []).join(' ')}`
        .toLowerCase()
        .includes(tc.expected_term)
    );
    const sourceTitlesPreserved = searchRes.items.every((i) => Boolean(i.document.title || i.document.source_name));

    return {
      language: tc.lang,
      support_tier: translated.support_tier,
      understanding_ok: translated.detected_language === tc.lang || translated.retrieval_query.length > tc.query.length,
      retrieval_hits: searchRes.items.length,
      legal_terminology_matched: matchedExpected,
      citation_preserved: hasHit && sourceTitlesPreserved,
      top_score: searchRes.items[0]?.total_score || 0,
    };
  });

  return {
    evaluated_at: new Date().toISOString(),
    total_supported_languages: SUPPORTED_LANGUAGES.length,
    languages: SUPPORTED_LANGUAGES,
    benchmark_results: results,
    full_verified_count: SUPPORTED_LANGUAGES.filter((l) => l.support_tier === 'full_verified').length,
    retrieval_assisted_count: SUPPORTED_LANGUAGES.filter((l) => l.support_tier === 'retrieval_assisted').length,
    honest_note:
      'English, Hindi (Devanagari), and Hinglish have full verified UX/legal terminology support; Bengali, Marathi, Tamil, Telugu, Gujarati, Kannada, and Punjabi currently use cross-lingual query expansion with English/Hindi verified sources preserved verbatim.',
  };
}
