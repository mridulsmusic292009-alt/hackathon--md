// Intelligent multi-issue problem understanding engine (Domains A-J).
// Combines multilingual deterministic issue extraction with Gemini structured analysis (when available).

import { getDomainsRegistry } from '../rag/store.js';
import { getAllIndiaJurisdictions } from '../knowledge/registry.js';
import { buildUniversalQueryUnderstanding } from './universalQueryUnderstanding.js';

export { buildUniversalQueryUnderstanding };

const ALL_INDIA_JURISDICTIONS = (getAllIndiaJurisdictions().jurisdictions || []).filter(
  (j) => j.code !== 'IN-CENTRAL' && j.code !== 'IN-UP'
);

const STATE_SCHEME_KEYWORDS =
  /\b(state pension|budhapa|vriddhavastha|vidhwa|divyang pension|ration card|kotedar|khatauni|khasra|bhulekh|mutation|dakhil|edistrict|e-district|caste certificate|income certificate|domicile|state scholarship)\b|राज्य पेंशन|राशन कार्ड|खतौनी|जाति प्रमाण|निवास प्रमाण/i;

const OPEN_ENDED_CENTRAL_KEYWORDS =
  /\b(passport|income tax|itr|tds|gst|parivahan|driving licence|driving license|e-?challan|voter id|epic|cheque bounce|138|ecourts|lok adalat|railmadad|139|sanchar saathi|imei|tafcop|fssai|tele-?manas|14416|maternity benefit|bns|bnss|bsa|ipc|crpc|evidence act|65b|rti|right to information|sale deed|power of attorney|property document|tenancy|security deposit|landlord|rera|government notice|show-cause|show cause|myscheme|india code|egazette)\b|पासपोर्ट|आयकर|जीएसटी|चालान|वोटर|चेक बाउंस|अदालत|रेलवे|मिलावट|मातृत्व|आरटीआई|बैनामा|किराया|मकान मालिक|डिपॉजिट|नोटिस/i;

// Central-law frameworks valid across all Indian states even when state-specific portals aren't yet loaded
const CENTRAL_FRAMEWORK_DOMAINS = new Set([
  'consumer_finance',
  'police_criminal',
  'employment_labour',
  'health_welfare',
]);

export function detectScriptAndLanguage(text) {
  const t = String(text || '');
  if (/[\u0900-\u097F]/.test(t)) return 'hi';
  if (/[\u0980-\u09FF]/.test(t)) return 'bn';
  if (/[\u0B80-\u0BFF]/.test(t)) return 'ta';
  if (/[\u0C00-\u0C7F]/.test(t)) return 'te';
  if (/[\u0A80-\u0AFF]/.test(t)) return 'gu';
  if (/[\u0A00-\u0A7F]/.test(t)) return 'pa';
  if (/[\u0C80-\u0CFF]/.test(t)) return 'kn';
  if (/[\u0D00-\u0D7F]/.test(t)) return 'ml';
  if (/[\u0B00-\u0B7F]/.test(t)) return 'or';
  if (
    /\b(meri|mera|nahi|nhi|aayi|hai|hain|karun|karu|pati|maarta|marta|daaru|dukandar|kharab|paise|wapas|ruk|gayi|madad|thana|shikayat|sarkar|kya|kaise|mujhe|batao|naukri|vetan|tankhah|zameen|bijli)\b/i.test(
      t
    )
  ) {
    return 'hinglish';
  }
  return 'en';
}

export function extractOpenEndedQueryProfile(text) {
  const raw = String(text || '');
  const detectedScript = detectScriptAndLanguage(raw);

  const entities = [];
  const dates = raw.match(/\b(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d+\s*(?:days?|weeks?|months?|years?|दिन|महीने|साल)|1\s*july\s*2024|july\s*2024)\b/gi) || [];
  const sections = raw.match(/\b(?:section|sec\.?|s\.|धारा)\s*\d+[A-Za-z]?(?:\(\d+\))?\b/gi) || [];
  const portals = raw.match(/\b(?:cpgrams|jansunwai|igrs|sspy|bhulekh|rccms|edistrict|parivahan|ecourts|myscheme|sanchar\s*saathi|railmadad|incometax|gst|e-?jagriti|samadhan|epfigms|she-?box|rera)\b/gi) || [];

  for (const s of sections) entities.push(s.trim());
  for (const p of portals) entities.push(p.trim());

  const locations = [];
  for (const j of ALL_INDIA_JURISDICTIONS) {
    if ((j.aliases || []).some((a) => new RegExp(`\\b${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(raw) || (/[\\u0900-\\u097F]/.test(a) && raw.includes(a)))) {
      locations.push({ code: j.code, name: j.name_en, level: j.level });
    }
  }
  if (/\b(?:uttar pradesh|lucknow|kanpur|varanasi|prayagraj|agra|gorakhpur|noida)\b|उत्तर प्रदेश|लखनऊ/i.test(raw)) {
    locations.push({ code: 'IN-UP', name: 'Uttar Pradesh', level: 'state' });
  }

  const subjects = [];
  const subjectRules = [
    ['tenancy_deposit', /\b(landlord|tenant|security deposit|rent agreement|makan malik|kirayedar)\b|मकान मालिक|किराया/i],
    ['property_documents', /\b(property document|sale deed|bainama|power of attorney|gpa|encumbrance|registry)\b|बैनामा|रजिस्ट्री/i],
    ['government_notice', /\b(notice|show cause|show-cause|demand notice|din)\b|नोटिस/i],
    ['taxation_it_gst', /\b(income tax|itr|tds|26as|ais|gst|gstin)\b|आयकर/i],
    ['passport', /\b(passport|police verification|rpo)\b|पासपोर्ट/i],
    ['transport_parivahan', /\b(driving licence|driving license|rc|vahan|sarathi|challan|e-?challan|rto)\b|लाइसेंस|चालान/i],
    ['voter_id', /\b(voter|epic|form 6|form 8|1950)\b|वोटर/i],
    ['rera_homebuyer', /\b(rera|builder|flat possession)\b|बिल्डर|फ्लैट/i],
    ['cheque_bounce', /\b(cheque bounce|dishonour|138)\b|चेक बाउंस/i],
    ['courts_lok_adalat', /\b(ecourts|cnr|lok adalat|hearing date|court order)\b|लोक अदालत|अदालत/i],
    ['panchayat_rural', /\b(gram panchayat|panchayat|sarpanch|pradhan|bdo|village drain|egramswaraj)\b|ग्राम पंचायत|सरपंच/i],
    ['municipal_urban', /\b(municipal|nagar nigam|nagar palika|birth certificate|death certificate|crsorgi)\b|नगर निगम|जन्म प्रमाण/i],
    ['railways', /\b(railway|train|irctc|tdr|railmadad|139)\b|रेलवे/i],
    ['telecom_sanchar', /\b(imei|ceir|tafcop|chakshu|sanchar saathi|fake sim)\b/i],
    ['food_safety', /\b(fssai|foscos|adulterat|expired food)\b|मिलावट/i],
    ['mental_health_disability', /\b(tele-?manas|14416|mental health|rpwd|disability)\b|मानसिक/i],
    ['maternity_benefit', /\b(maternity|pregnant|pmmvy)\b|मातृत्व/i],
    ['bns_bnss_bsa_criminal', /\b(bns|bnss|bsa|ipc|crpc|evidence act|65b|420|379|498a)\b/i],
    ['government_schemes', /\b(scheme|yojana|myscheme|subsidy)\b|योजना/i],
    ['rti', /\b(rti|right to information|pio)\b|आरटीआई/i],
  ];
  for (const [tag, re] of subjectRules) {
    if (re.test(raw)) subjects.push(tag);
  }

  const localGovernanceTier = /\b(gram panchayat|panchayat|pradhan|sarpanch|bdo)\b|ग्राम पंचायत/i.test(raw)
    ? 'panchayat'
    : /\b(municipal|nagar nigam|nagar palika|ward office)\b|नगर निगम/i.test(raw)
      ? 'municipal'
      : /\b(district|tehsil|sdm|collector|dm)\b|तहसील|जिला/i.test(raw)
        ? 'district'
        : null;

  return {
    script_language: detectedScript,
    subjects,
    entities: Array.from(new Set(entities)),
    dates: Array.from(new Set(dates)),
    locations,
    local_governance_tier: localGovernanceTier,
    requires_state_specific_portal: STATE_SCHEME_KEYWORDS.test(raw),
    has_central_open_ended_cue: OPEN_ENDED_CENTRAL_KEYWORDS.test(raw),
  };
}

// Multi-issue rule descriptors across Domains A-I (non-exclusive: multiple can fire in the same message)
const ISSUE_DETECTORS = [
  // Domain A: Family & personal safety
  {
    sub_issue: 'domestic_violence',
    domain: 'family_safety',
    regex: /\b(domestic violence|husband beats|beats me|hits me|abusive husband|in-laws beat|dowry harassment|pati maarta|pati marta|daaru peeke maar|maarpeet|gharelu hinsa|sasural|dahej)\b|घरेलू हिंसा|पति मारता|दारू पीकर|मारपीट|ससुराल|दहेज/i,
    title_en: 'Domestic Violence & Personal Safety',
    title_hi: 'घरेलू हिंसा और व्यक्तिगत सुरक्षा',
    summary_en: 'Protections under PWDVA 2005, One Stop Centre (181), Protection Officer & free legal aid.',
    summary_hi: 'घरेलू हिंसा कानून (PWDVA 2005), वन स्टॉप सेंटर (181), प्रोटेक्शन ऑफिसर और मुफ्त कानूनी मदद।',
    drafts: [],
  },
  {
    sub_issue: 'family_maintenance',
    domain: 'family_safety',
    regex: /\b(maintenance|alimony|not paying expenses|refusing support|kharcha nahi|gujara bhatta|divorce support|child custody)\b|भरण-पोषण|गुजारा भत्ता|खर्च नहीं दे/i,
    title_en: 'Family Maintenance & Financial Support',
    title_hi: 'भरण-पोषण और आर्थिक सहायता',
    summary_en: 'Maintenance claim options for wife, children, or parents under BNSS 2023 Section 144.',
    summary_hi: 'BNSS 2023 की धारा 144 के तहत पत्नी, बच्चों या माता-पिता के भरण-पोषण का विकल्प।',
    drafts: [],
  },
  {
    sub_issue: 'child_safety',
    domain: 'family_safety',
    regex: /\b(child abuse|missing child|child labour|child marriage|bachcha kho|bacche ko maar|bal vivah|bal shram)\b|बच्चा खो|बच्चे के साथ हिंसा|बाल श्रम|बाल विवाह/i,
    title_en: 'Child Protection & Emergency Help (1098)',
    title_hi: 'बाल संरक्षण और सहायता (1098)',
    summary_en: 'Immediate child protection via Child Helpline 1098, 112, and District Child Welfare Committee.',
    summary_hi: 'चाइल्ड हेल्पलाइन 1098, 112 और जिला बाल कल्याण समिति (CWC) के माध्यम से सुरक्षा।',
    drafts: [],
  },
  {
    sub_issue: 'elderly_care',
    domain: 'family_safety',
    regex: /\b(elderly|senior citizen|old parents|aged father|aged mother|kicked parents|bujurg|buzurg|maa baap)\b|बुजुर्ग|वरिष्ठ नागरिक|माता-पिता को घर से/i,
    title_en: 'Elderly Parent Care & Maintenance (14567)',
    title_hi: 'वरिष्ठ नागरिक देखभाल और भरण-पोषण (14567)',
    summary_en: 'Elder Line 14567 and Maintenance Tribunal remedies under the Senior Citizens Act, 2007.',
    summary_hi: 'एल्डर लाइन 14567 और वरिष्ठ नागरिक अधिनियम 2007 के तहत भरण-पोषण अधिकरण (SDM) का रास्ता।',
    drafts: [],
  },

  // Domain B: Police & criminal justice
  {
    sub_issue: 'cyber_upi_fraud',
    domain: 'police_criminal',
    regex: /\b(upi fraud|cyber fraud|cybercrime|cyber crime|otp scam|money deducted|unauthorised transaction|unauthorized transaction|online scam|online fraud|paise kat gaye|upi thagi|online thagi|otp le liya|blackmail online)\b|यूपीआई ठगी|ऑनलाइन ठगी|साइबर|पैसे कट गए/i,
    title_en: 'Cyber / UPI Fraud Reporting (1930)',
    title_hi: 'साइबर / UPI ठगी की तुरंत रिपोर्ट (1930)',
    summary_en: 'Immediate reporting via Helpline 1930 and cybercrime.gov.in to attempt fund hold.',
    summary_hi: 'लेनदेन रोकने की कोशिश के लिए तुरंत 1930 पर कॉल और cybercrime.gov.in पर रिपोर्ट।',
    drafts: ['bank_upi_fraud_dispute', 'police_complaint_draft'],
  },
  {
    sub_issue: 'lost_documents',
    domain: 'police_criminal',
    regex: /\b(lost document|lost my|lost passport|lost marksheet|lost pan|lost phone|missing certificate|kho gaya|kho gayi|gum ho gaya|gumshuda)\b|खो गया|खो गई|गुम हो गया/i,
    title_en: 'Lost Document / Missing Article Report',
    title_hi: 'खोए दस्तावेज़ / गुमशुदगी रिपोर्ट',
    summary_en: 'Online Lost Article Report via UP Police / UPCOP for duplicate issuance.',
    summary_hi: 'डुप्लीकेट कागज़ बनवाने के लिए UP Police नागरिक सेवा पर गुमशुदगी रिपोर्ट।',
    drafts: ['police_complaint_draft'],
  },
  {
    sub_issue: 'police_fir',
    domain: 'police_criminal',
    regex: /\b(fir|zero fir|e-fir|efir|police complaint|thana|cognizable|bnss|police refused|theft|stolen|chori|assault|missing person|threatened|dhamki)\b|पुलिस|थाना|एफआईआर|चोरी|धमकी|लापता/i,
    title_en: 'Police Complaint & FIR Procedure (BNSS 2023)',
    title_hi: 'पुलिस शिकायत और FIR प्रक्रिया (BNSS 2023)',
    summary_en: 'Zero FIR, e-FIR, free FIR copy & refusal remedy before SP/Magistrate under BNSS Section 173.',
    summary_hi: 'BNSS धारा 173 के तहत Zero FIR, e-FIR, मुफ्त कॉपी और थाना मना करने पर SP को शिकायत।',
    drafts: ['police_complaint_draft'],
  },

  // Domain C: Government schemes & benefits
  {
    sub_issue: 'pension_stopped',
    domain: 'schemes_benefits',
    regex: /\b(pension|budhapa|vriddhavastha|vidhwa|widow pension|divyang pension|sspy|old age benefit)\b|पेंशन|बुढ़ापा|वृद्धावस्था|विधवा पेंशन|दिव्यांग पेंशन/i,
    title_en: 'Stopped or Delayed Government Pension',
    title_hi: 'रुकी हुई सरकारी पेंशन',
    summary_en: 'Check e-KYC/DBT status, file UP Jan Sunwai (1076) or CPGRAMS grievance, separate from RTI.',
    summary_hi: 'e-KYC/DBT जांच, जनसुनवाई (1076) या CPGRAMS शिकायत (RTI से अलग)।',
    drafts: ['up_pension_grievance', 'up_rti_status'],
  },
  {
    sub_issue: 'ration_card',
    domain: 'schemes_benefits',
    regex: /\b(ration card|ration|kotedar|fair price shop|nfsa|fcs|anna|rashan)\b|राशन कार्ड|राशन|कोटेदार|अनाज/i,
    title_en: 'Ration Card & Public Distribution (UP FCS)',
    title_hi: 'राशन कार्ड और खाद्यान्न वितरण (UP FCS)',
    summary_en: 'Verify ration card list/unit status on fcs.up.gov.in and lodge Fair Price Shop grievances.',
    summary_hi: 'fcs.up.gov.in पर सूची जांच, यूनिट जोड़ने व कोटेदार शिकायत का रास्ता।',
    drafts: ['departmental_representation'],
  },
  {
    sub_issue: 'aadhaar_service',
    domain: 'schemes_benefits',
    regex: /\b(aadhaar|aadhar|uidai|1947|biometric update|aadhaar correction|aadhaar stuck)\b|आधार कार्ड|आधार सुधार|आधार अपडेट/i,
    title_en: 'Aadhaar Update & UIDAI Grievance (1947)',
    title_hi: 'आधार सुधार और UIDAI सहायता (1947)',
    summary_en: 'Check SRN status and raise complaints via UIDAI Helpline 1947 / uidai.gov.in.',
    summary_hi: 'UIDAI हेल्पलाइन 1947 और uidai.gov.in पर अपडेट/शिकायत प्रक्रिया।',
    drafts: ['departmental_representation'],
  },
  {
    sub_issue: 'farmer_housing_scheme',
    domain: 'schemes_benefits',
    regex: /\b(pm kisan|pm-kisan|kisan|farmer|kist|awas|pmay|housing scheme|kisan samman)\b|पीएम किसान|किसान सम्मान|आवास योजना|किस्त/i,
    title_en: 'Farmer / Housing Welfare Scheme (PM-KISAN / PMAY)',
    title_hi: 'किसान / आवास योजना लाभ (PM-KISAN / PMAY)',
    summary_en: 'Verify land/DBT seeding and escalate delayed instalments through scheme portal or Jan Sunwai/CPGRAMS.',
    summary_hi: 'लैंड/DBT सीडिंग जांच और योजना पोर्टल, जनसुनवाई या CPGRAMS पर शिकायत।',
    drafts: ['departmental_representation'],
  },

  // Domain D: Employment & labour
  {
    sub_issue: 'unpaid_salary',
    domain: 'employment_labour',
    regex: /\b(unpaid salary|not paid|salary|wages|minimum wage|pay withheld|tankhah|vetan|pagar|mazdoori|majdoori|dues)\b|वेतन|तनख्वाह|पगार|मजदूरी|सैलरी/i,
    title_en: 'Unpaid Salary / Wage Withholding',
    title_hi: 'रुका हुआ वेतन / मजदूरी भुगतान',
    summary_en: 'Wage recovery & conciliation route before Labour Commissioner / UP Labour Dept / SAMADHAN.',
    summary_hi: 'श्रम आयुक्त / यूपी श्रम विभाग / SAMADHAN के माध्यम से बकाया वेतन शिकायत।',
    drafts: ['labour_unpaid_wages_complaint'],
  },
  {
    sub_issue: 'wrongful_termination_threat',
    domain: 'employment_labour',
    regex: /\b(remove me from the job|fire me|fired|termination|terminated|dismiss|dismissed|threatened to remove|naukri se nikal|job threat|hata diya|kaam se nikal)\b|नौकरी से निकाल|काम से हटा/i,
    title_en: 'Job Termination Threat / Wrongful Dismissal',
    title_hi: 'नौकरी से निकालने की धमकी / अनुचित बर्खास्तगी',
    summary_en: 'Document threats/termination notice and raise industrial/shop-act dispute alongside wage claims.',
    summary_hi: 'धमकी या हटाने के सबूत सुरक्षित कर श्रम विभाग में नौकरी सुरक्षा विवाद दर्ज करना।',
    drafts: ['labour_unpaid_wages_complaint'],
  },
  {
    sub_issue: 'workplace_harassment_posh',
    domain: 'employment_labour',
    regex: /\b(workplace harassment|sexual harassment at work|boss harassing|posh|she-box|shebox|office harassment)\b|कार्यस्थल.*उत्पीड़न|दफ्तर में छेड़छाड़/i,
    title_en: 'Workplace Sexual Harassment (POSH / SHe-Box)',
    title_hi: 'कार्यस्थल पर उत्पीड़न (POSH / SHe-Box)',
    summary_en: 'File complaint with Internal/Local Committee under POSH Act 2013 and SHe-Box portal.',
    summary_hi: 'POSH अधिनियम 2013 के तहत आंतरिक/स्थानीय समिति और SHe-Box पोर्टल पर शिकायत।',
    drafts: ['departmental_representation'],
  },
  {
    sub_issue: 'epfo_esic_eshram',
    domain: 'employment_labour',
    regex: /\b(epfo|epf|provident fund|pf withdrawal|uan|esic|eshram|e-shram|unorganised worker)\b|पीएफ|ईपीएफओ|ईएसआईसी|ई-श्रम/i,
    title_en: 'EPFO / ESIC / e-Shram Worker Benefits',
    title_hi: 'EPFO / ESIC / ई-श्रम कामगार लाभ',
    summary_en: 'Lodge PF grievances on EPFiGMS (epfigms.gov.in) or register unorganised benefits on eshram.gov.in.',
    summary_hi: 'epfigms.gov.in पर PF शिकायत या eshram.gov.in पर असंगठित कामगार पंजीकरण।',
    drafts: ['central_cpgrams_grievance'],
  },

  // Domain E: Land & property
  {
    sub_issue: 'land_records_mutation',
    domain: 'land_property',
    regex: /\b(khatauni|khasra|bhulekh|mutation|dakhil|varasat|land record|land dispute|illegal occupation|kabza|encroachment|zameen|jamin|property dispute|inheritance|paimaish|demarcation)\b|खतौनी|खसरा|दाखिल-खारिज|वरासत|ज़मीन|जमीन|कब्ज़ा|संपत्ति|विरासत/i,
    title_en: 'Land Records, Mutation & Property Dispute',
    title_hi: 'भूमि रिकॉर्ड (खतौनी), दाखिल-खारिज और संपत्ति विवाद',
    summary_en: 'Check UP Bhulekh (upbhulekh.gov.in), track mutation/revenue cases on RCCMS (rccms.up.gov.in), or seek DLSA advice.',
    summary_hi: 'upbhulekh.gov.in पर खतौनी, rccms.up.gov.in पर दाखिल-खारिज और तहसील/DLSA सहायता।',
    drafts: ['departmental_representation', 'up_rti_status'],
  },
  {
    sub_issue: 'rent_dispute',
    domain: 'land_property',
    regex: /\b(rent|tenant|landlord|evict|eviction|kiraya|kirayedar|makan malik|security deposit)\b|किराया|किरायेदार|मकान मालिक/i,
    title_en: 'Tenancy / Rent Dispute',
    title_hi: 'किरायेदारी / मकान मालिक विवाद',
    summary_en: 'Preserve rent agreement/receipts and seek Rent Authority or DLSA legal-aid consultation.',
    summary_hi: 'किरायानामा व रसीदें संभालकर किराया प्राधिकरण या DLSA (15100) से सलाह।',
    drafts: ['departmental_representation'],
  },

  // Domain F: Education
  {
    sub_issue: 'scholarship_delay',
    domain: 'education',
    regex: /\b(scholarship|chhatravritti|fee reimbursement|nsp)\b|छात्रवृत्ति|शुल्क प्रतिपूर्ति/i,
    title_en: 'Scholarship / Fee Reimbursement Delay',
    title_hi: 'छात्रवृत्ति / शुल्क प्रतिपूर्ति देरी',
    summary_en: 'Verify institute forwarding & NPCI mapping on scholarship.up.gov.in / scholarships.gov.in and escalate.',
    summary_hi: 'scholarship.up.gov.in / NSP पर स्टेटस व बैंक सीडिंग जांचकर जनसुनवाई (1076) पर शिकायत।',
    drafts: ['scholarship_delay_application'],
  },
  {
    sub_issue: 'school_university_grievance',
    domain: 'education',
    regex: /\b(school admission|rte|capitation fee|school fee|tc|marksheet|degree|university|college complaint|exam|ugc|samadhaan)\b|स्कूल एडमिशन|फीस|मार्कशीट|डिग्री|विश्वविद्यालय|कॉलेज|परीक्षा/i,
    title_en: 'School Admission / University Grievance',
    title_hi: 'स्कूल दाखिला / विश्वविद्यालय शिकायत',
    summary_en: 'RTE 2009 school protections via BSA/DEO or higher-education complaints via UGC e-Samadhaan.',
    summary_hi: 'RTE 2009 के तहत BSA/DEO को शिकायत या कॉलेज/विश्वविद्यालय के लिए UGC e-Samadhaan।',
    drafts: ['departmental_representation'],
  },

  // Domain G: Consumer & financial
  {
    sub_issue: 'bank_loan_dispute',
    domain: 'consumer_finance',
    regex: /\b(bank|banking|nbfc|loan|recovery agent|emi|account freeze|bank refused|rbi|14448|atm failed|upi reversal)\b|बैंक|लोन|रिकवरी एजेंट|आरबीआई|खाता/i,
    title_en: 'Banking / Loan / Unresolved Reversal Dispute (RBI)',
    title_hi: 'बैंक / लोन / असफल रिफंड विवाद (RBI लोकपाल)',
    summary_en: 'Written bank complaint first, then free RBI Integrated Ombudsman (cms.rbi.org.in / 14448) after 30 days.',
    summary_hi: 'पहले बैंक को लिखित शिकायत, 30 दिन में हल न होने पर RBI CMS (cms.rbi.org.in / 14448)।',
    drafts: ['bank_upi_fraud_dispute'],
  },
  {
    sub_issue: 'insurance_claim',
    domain: 'consumer_finance',
    regex: /\b(insurance|policy|claim rejected|bima|irdai|bima bharosa)\b|बीमा|इंश्योरेंस|क्लेम/i,
    title_en: 'Insurance Claim Grievance (IRDAI Bima Bharosa)',
    title_hi: 'बीमा क्लेम शिकायत (IRDAI बीमा भरोसा)',
    summary_en: 'Escalate to insurer GRO and IRDAI Bima Bharosa portal (bimabharosa.irdai.gov.in).',
    summary_hi: 'बीमा कंपनी GRO के बाद IRDAI बीमा भरोसा (bimabharosa.irdai.gov.in) पर शिकायत।',
    drafts: ['departmental_representation'],
  },
  {
    sub_issue: 'consumer_product_service',
    domain: 'consumer_finance',
    regex: /\b(consumer|defective|refund|replacement|shopkeeper|shop|seller|phone|mobile|warranty|bill|telecom|misleading ad|dukandar|kharab|paise wapas|saman)\b|दुकानदार|खराब|रिफंड|पैसे वापस|उपभोक्ता|वारंटी|सामान/i,
    title_en: 'Defective Product / Refund / Service Dispute',
    title_hi: 'खराब सामान / रिफंड / सेवा विवाद',
    summary_en: 'CPA 2019 remedies via seller notice, National Consumer Helpline (1915), and e-Jagriti.',
    summary_hi: 'राष्ट्रीय उपभोक्ता हेल्पलाइन (1915) और समाधान न होने पर e-Jagriti आयोग में शिकायत।',
    drafts: ['consumer_complaint_nch'],
  },

  // Domain H: Public services & administration
  {
    sub_issue: 'bribery_vigilance',
    domain: 'public_services',
    regex: /\b(bribe|bribery|corrupt|asking for money|demanding money|rishwat|ghoos|ghus)\b|रिश्वत|घूस|भ्रष्टाचार/i,
    title_en: 'Bribery / Corruption Complaint',
    title_hi: 'रिश्वत मांगने / भ्रष्टाचार की शिकायत',
    summary_en: 'Prevention of Corruption Act protections via CVC (Central) or State Vigilance / 1076 (UP).',
    summary_hi: 'केंद्रीय विभाग के लिए CVC और राज्य विभाग के लिए सतर्कता / एंटी-करप्शन व 1076 पर शिकायत।',
    drafts: ['departmental_representation'],
  },
  {
    sub_issue: 'certificates_edistrict',
    domain: 'public_services',
    regex: /\b(caste certificate|income certificate|domicile|birth certificate|death certificate|edistrict|e-district|esathi|jati|aay|niwas|praman patra)\b|जाति प्रमाण|आय प्रमाण|निवास प्रमाण|जन्म प्रमाण|मृत्यु प्रमाण/i,
    title_en: 'Caste / Income / Domicile / Birth-Death Certificate Delay',
    title_hi: 'जाति / आय / निवास / जन्म-मृत्यु प्रमाण पत्र देरी',
    summary_en: 'Track on UP e-District (edistrict.up.gov.in) and escalate delays under Janhit Guarantee / 1076.',
    summary_hi: 'edistrict.up.gov.in पर आवेदन ट्रैक करें और देरी पर जनसुनवाई (1076) में शिकायत दें।',
    drafts: ['departmental_representation', 'up_rti_status'],
  },
  {
    sub_issue: 'electricity_municipal',
    domain: 'public_services',
    regex: /\b(electricity|power cut|electricity bill|meter|uppcl|1912|bijli|water supply|municipal|nagar nigam|drain|garbage|pani)\b|बिजली|बिल|मीटर|नगर निगम|पानी|सफाई/i,
    title_en: 'Electricity (1912) / Municipal / Civic Service Complaint',
    title_hi: 'बिजली (1912) / नगर निगम / जलकल शिकायत',
    summary_en: 'Report UP electricity faults/billing on 1912 / uppcl.org and municipal/water issues via Jan Sunwai 1076.',
    summary_hi: 'बिजली शिकायत के लिए 1912 (UPPCL) और नगर निगम/जलकल के लिए जनसुनवाई (1076)।',
    drafts: ['departmental_representation'],
  },
  {
    sub_issue: 'rti_or_office_delay',
    domain: 'public_services',
    regex: /\b(rti|right to information|pio|file stuck|office not helping|government office delay|sunwai nahi|sun nahi rahe|jansunwai|cpgrams)\b|आरटीआई|सूचना का अधिकार|दफ्तर|सरकारी कार्यालय|सुनवाई नहीं/i,
    title_en: 'Government Office Delay / Grievance vs RTI',
    title_hi: 'सरकारी दफ्तर देरी / जन शिकायत बनाम RTI',
    summary_en: 'Use Jan Sunwai (1076) or CPGRAMS to get work done; use RTI to obtain written file status.',
    summary_hi: 'काम कराने के लिए जनसुनवाई/CPGRAMS शिकायत और लिखित रिकॉर्ड जानने के लिए RTI।',
    drafts: ['up_rti_status', 'departmental_representation'],
  },

  // Domain I: Health & social welfare
  {
    sub_issue: 'ayushman_health',
    domain: 'health_welfare',
    regex: /\b(ayushman|pmjay|pm-jay|14555|government hospital|hospital refused|medical negligence|doctor refused|ilaj|aspatal|swasthya)\b|आयुष्मान|अस्पताल|इलाज|स्वास्थ्य/i,
    title_en: 'Ayushman Bharat (14555) & Public Healthcare Access',
    title_hi: 'आयुष्मान भारत (14555) और सरकारी स्वास्थ्य सेवा',
    summary_en: 'Call PM-JAY 14555 for cashless refusals or escalate hospital complaints to District CMO / 1076.',
    summary_hi: 'इलाज मना करने पर 14555 (PM-JAY) पर कॉल करें और अस्पताल शिकायत CMO / 1076 को दें।',
    drafts: ['departmental_representation'],
  },
  {
    sub_issue: 'disability_udid',
    domain: 'health_welfare',
    regex: /\b(disability|disabled|udid|swavlamban|divyang|viklang|handicapped|disability certificate)\b|दिव्यांग|विकलांग|यूडीआईडी/i,
    title_en: 'Disability Certificate & UDID Support',
    title_hi: 'दिव्यांग प्रमाण पत्र और UDID सहायता',
    summary_en: 'Apply/track UDID via swavlambancard.gov.in through District CMO / Medical Board.',
    summary_hi: 'swavlambancard.gov.in और जिला CMO मेडिकल बोर्ड के माध्यम से UDID आवेदन।',
    drafts: ['departmental_representation'],
  },
];

export function detectLanguage(text, preferredLanguage, _forcePreferred = false) {
  if (preferredLanguage === 'hi' || preferredLanguage === 'hinglish' || preferredLanguage === 'en') {
    return preferredLanguage;
  }
  if (/[\u0900-\u097F]/.test(text || '')) return 'hi';
  if (
    /\b(meri|mera|nahi|nhi|aayi|hai|hain|karun|karu|pati|maarta|marta|daaru|dukandar|kharab|paise|wapas|ruk|gayi|madad|thana|shikayat|sarkar|kya|kaise|mujhe|batao|naukri|vetan|tankhah|zameen|bijli)\b/i.test(
      text || ''
    )
  ) {
    return 'hinglish';
  }
  return 'en';
}

export function detectFollowUpIntent(text, explicitIntent) {
  if (explicitIntent && explicitIntent !== 'new') return explicitIntent;
  const t = String(text || '').toLowerCase();
  if (/\b(simpler|simple words|easy language|asan bhasha|aasaan|samajh nahi aaya)\b|आसान भाषा|सरल शब्दों/i.test(t)) {
    return 'simpler';
  }
  if (/\b(summary|summarize|short version|in short|sankshipt|mukhya)\b|संक्षेप|सारांश/i.test(t)) {
    return 'summarize';
  }
  if (/\b(step\s*\d+|what does step|explain step|kadam\s*\d+|is kadam)\b|कदम\s*\d+|इस कदम/i.test(t)) {
    return 'explain_step';
  }
  if (/\b(actually|wrong|correction|not what i meant|galat samjha|sudhar|nahi mera matlab)\b|गलत समझा|सुधार/i.test(t)) {
    return 'correct';
  }
  return 'new';
}

export function extractIssuesDeterministic(fullText, safetyRisk = {}) {
  const text = String(fullText || '');
  const detected = [];
  const seenSubIssues = new Set();

  for (const detector of ISSUE_DETECTORS) {
    if (detector.regex.test(text) && !seenSubIssues.has(detector.sub_issue)) {
      seenSubIssues.add(detector.sub_issue);
      detected.push({
        domain: detector.domain,
        sub_issue: detector.sub_issue,
        title_en: detector.title_en,
        title_hi: detector.title_hi,
        summary_en: detector.summary_en,
        summary_hi: detector.summary_hi,
        drafts: detector.drafts,
      });
    }
  }

  // Ensure safety flags always surface even if phrased atypically
  if (safetyRisk.isWomenSafetyContext && !seenSubIssues.has('domestic_violence') && safetyRisk.level !== 'normal') {
    detected.unshift({
      domain: 'family_safety',
      sub_issue: 'domestic_violence',
      title_en: 'Personal Safety & Domestic Violence Support',
      title_hi: 'व्यक्तिगत सुरक्षा और घरेलू हिंसा सहायता',
      summary_en: 'Immediate safety helplines (112/181/1090), PWDVA 2005, and free DLSA legal aid.',
      summary_hi: 'आपातकालीन हेल्पलाइन (112/181/1090), घरेलू हिंसा कानून और मुफ्त DLSA कानूनी सहायता।',
      drafts: [],
    });
  }

  return detected;
}

const EN_OUTSIDE_UP_REGEX =
  /(?:(?<!(?:\bnot|n['’]t)\s+)\boutside|(?:\b(?:not|never)|(?<=\w)n['’]t)\s+(?:(?:live|lived|living|reside|resided|residing|stay|stayed|staying|located)\s+)?(?:in|from))\s+(?:uttar\s+pradesh\b|u\.p\.(?!\w)|up\b)/i;

export function resolveJurisdiction(fullText, hint = {}, detectedDomains = []) {
  const rawText = String(fullText || '');
  const positiveUpText = rawText
    .replace(
      /(?:उत्तर प्रदेश|उ\.प्र\.|उप्र|यूपी)\s*(?:(?:से\s*बाहर|के\s*बाहर)(?!\s*नहीं)|(?:में|से)\s*नहीं(?!\s*बाहर))/g,
      ' '
    )
    .replace(new RegExp(EN_OUTSIDE_UP_REGEX.source, 'gi'), ' ')
    .replace(
      /\b(?:uttar\s+pradesh|u\.p\.?|up)\s+(?:(?:se\s+bahar|ke\s+bahar)(?!\s*nahi)|(?:mein|me|se)\s+nahi(?!\s*bahar))\b/gi,
      ' '
    );

  const hintState = (hint?.state || '').toLowerCase().trim();
  const hintDistrict = (hint?.district || '').trim() || null;
  const primaryDomain = Array.isArray(detectedDomains) ? detectedDomains[0] : detectedDomains;
  const isStateSchemeQuery = STATE_SCHEME_KEYWORDS.test(rawText);
  const isOpenEndedCentralQuery = OPEN_ENDED_CENTRAL_KEYWORDS.test(rawText) && !isStateSchemeQuery;

  const mentionsUP =
    hintState === 'uttar_pradesh' ||
    hintState === 'up' ||
    /\b(?:uttar pradesh|lucknow|kanpur|varanasi|prayagraj|agra|gorakhpur|sspy|jansunwai|jan sunwai|igrs|1076|1090|up sarkar|up govt|bhulekh|uppcl|lesa)\b/i.test(
      positiveUpText
    ) ||
    /\bu\.p\.(?!\w)/i.test(positiveUpText) ||
    /\bUP\b/.test(positiveUpText) ||
    /\b(?:in|from|at|not\s+outside)\s+up\b(?!\s+to\b)/i.test(positiveUpText) ||
    /\bup\s+(?:se|ke|mein|me|ka|ki)\b/i.test(positiveUpText) ||
    /(उत्तर प्रदेश|लखनऊ|यूपी|जनसुनवाई|समाज कल्याण|भूलेख)/.test(positiveUpText);

  const mentionsLucknow =
    (hintDistrict && /lucknow/i.test(hintDistrict)) || /\blucknow\b|लखनऊ/i.test(positiveUpText);

  const mentionsCentral =
    hintState === 'central' ||
    /\b(central govt|central government|kendriya|kendra sarkar|epfo|esic|railway|army|defence|central pension|cpgrams|pgportal|postal|rbi|irdai|ugc|uidai|ayushman|samadhan|income tax|passport|incometax|parivahan|sanchar saathi|railmadad)\b/i.test(
      rawText
    ) ||
    /(केंद्र सरकार|केंद्रीय|रेलवे|ईपीएफओ|आरबीआई|आयकर|पासपोर्ट)/.test(rawText);

  // Explicit non-UP state selected in UI hint
  if (hintState && hintState !== 'uttar_pradesh' && hintState !== 'up' && hintState !== 'central') {
    const isCentralApplicable = CENTRAL_FRAMEWORK_DOMAINS.has(primaryDomain) || isOpenEndedCentralQuery;
    return {
      level: isCentralApplicable ? 'central' : 'state',
      state: hint.state,
      district: hintDistrict,
      verified: isCentralApplicable,
      jurisdictionCodes: ['IN-CENTRAL'],
      note: isCentralApplicable
        ? `Central All-India framework applies; local district/state office details for ${hint.state} should be confirmed locally.`
        : `State-specific routes for ${hint.state} are not yet verified in Haq.`,
    };
  }

  // Generic "Another state (outside UP)" selection or clarification reply
  const mentionsOutsideUP =
    /\b(?:another|other)\s+state\b/i.test(rawText) ||
    EN_OUTSIDE_UP_REGEX.test(rawText) ||
    /(?:अन्य राज्य|(?:यूपी|उत्तर प्रदेश|उ\.प्र\.|उप्र)\s*(?:(?:से\s*बाहर|के\s*बाहर)(?!\s*नहीं)|(?:में|से)\s*नहीं(?!\s*बाहर)))/.test(
      rawText
    ) ||
    /\b(?:up|u\.p\.?|uttar\s+pradesh)\s+(?:(?:se|ke)\s+bahar(?!\s*nahi)|(?:mein|me|se)\s+nahi(?!\s*bahar))\b/i.test(
      rawText
    );

  if (!mentionsUP && mentionsOutsideUP) {
    const isCentralApplicable = CENTRAL_FRAMEWORK_DOMAINS.has(primaryDomain) || isOpenEndedCentralQuery;
    return {
      level: isCentralApplicable ? 'central' : 'state',
      state: 'Other State (Outside UP)',
      district: hintDistrict,
      verified: isCentralApplicable,
      jurisdictionCodes: ['IN-CENTRAL'],
      note: isCentralApplicable
        ? 'Central All-India framework applies; confirm your exact state/district office locally.'
        : 'State-specific routes outside Uttar Pradesh are not yet verified in Haq.',
    };
  }

  // Named Indian state or Union Territory inside text (all 28 States + 8 UTs tracked)
  for (const j of ALL_INDIA_JURISDICTIONS) {
    const matched = (j.aliases || []).some((alias) => {
      if (/[\u0900-\u097F]/.test(alias)) return rawText.includes(alias);
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`\\b${escaped}\\b`, 'i').test(rawText);
    });
    if (matched && !mentionsUP) {
      const isCentralApplicable = CENTRAL_FRAMEWORK_DOMAINS.has(primaryDomain) || isOpenEndedCentralQuery;
      return {
        level: isCentralApplicable ? 'central' : j.level === 'ut' ? 'state' : 'state',
        state: j.name_en,
        state_code: j.code,
        district: hintDistrict,
        verified: isCentralApplicable,
        jurisdictionCodes: ['IN-CENTRAL', j.code],
        note: isCentralApplicable
          ? `Central All-India framework applies; state/district office details for ${j.name_en} should be confirmed locally.`
          : `State-specific routes for ${j.name_en} are not yet verified in Haq.`,
      };
    }
  }

  if (mentionsCentral && !mentionsUP) {
    return {
      level: 'central',
      state: null,
      district: hintDistrict,
      verified: true,
      jurisdictionCodes: ['IN-CENTRAL'],
    };
  }

  if (mentionsUP) {
    return {
      level: primaryDomain === 'consumer_finance' || primaryDomain === 'employment_labour' ? 'both' : 'state',
      state: 'uttar_pradesh',
      district: mentionsLucknow ? 'Lucknow' : hintDistrict || 'Lucknow',
      verified: true,
      jurisdictionCodes: ['IN-CENTRAL', 'IN-UP', 'IN-UP-LKO'],
    };
  }

  // When location wasn't given yet
  return {
    level: primaryDomain === 'consumer_finance' || primaryDomain === 'police_criminal' ? 'both' : 'unknown',
    state: primaryDomain === 'consumer_finance' || primaryDomain === 'police_criminal' ? 'uttar_pradesh' : null,
    district: primaryDomain === 'consumer_finance' || primaryDomain === 'police_criminal' ? 'Lucknow' : null,
    verified: true,
    jurisdictionCodes: ['IN-CENTRAL', 'IN-UP', 'IN-UP-LKO'],
  };
}

export async function analyzeProblem({
  redactedText,
  originalText,
  sessionContext,
  actionIntent,
  language,
  jurisdictionHint,
  safetyRisk,
  aiProvider,
}) {
  const combinedText = [
    ...(sessionContext || []).map((t) => t.text || ''),
    originalText || '',
  ].join('\n');
  const userJurisdictionText = [
    ...(sessionContext || []).filter((t) => t.role !== 'assistant').map((t) => t.text || ''),
    originalText || '',
  ].join('\n');

  const followUpIntent = detectFollowUpIntent(originalText, actionIntent);
  const deterministicIssues = extractIssuesDeterministic(combinedText, safetyRisk);

  let llmAnalysis = null;
  if (aiProvider && aiProvider.isAvailable() && typeof aiProvider.understandProblem === 'function') {
    const domainsRegistry = getDomainsRegistry();
    try {
      llmAnalysis = await aiProvider.understandProblem({
        redactedInput: redactedText,
        sessionContext: (sessionContext || []).slice(-4),
        language,
        availableDomains: (domainsRegistry.domains || []).map((d) => ({
          code: d.code,
          name: d.name_en,
          description: d.description_en,
        })),
      });
    } catch {
      llmAnalysis = null;
    }
  }

  // Merge deterministic issues and any extra nuanced issues detected by Gemini
  const mergedIssues = [...deterministicIssues];
  const existingPairs = new Set(mergedIssues.map((i) => `${i.domain}:${i.sub_issue}`));

  if (llmAnalysis && Array.isArray(llmAnalysis.issues)) {
    for (const llmIssue of llmAnalysis.issues) {
      const key = `${llmIssue.domain}:${llmIssue.sub_issue}`;
      const alreadyHasDomain = mergedIssues.some((m) => m.domain === llmIssue.domain);
      if (!existingPairs.has(key) && (!alreadyHasDomain || mergedIssues.length === 0)) {
        existingPairs.add(key);
        mergedIssues.push({
          domain: llmIssue.domain,
          sub_issue: llmIssue.sub_issue,
          title_en: llmIssue.title_en,
          title_hi: llmIssue.title_hi,
          summary_en: llmIssue.summary_en,
          summary_hi: llmIssue.summary_hi,
          drafts: [],
        });
      }
    }
  }

  const detectedDomains = Array.from(new Set(mergedIssues.map((i) => i.domain)));
  if (detectedDomains.length === 0) {
    detectedDomains.push('general_other');
  }

  const jurisdiction = resolveJurisdiction(userJurisdictionText, jurisdictionHint, detectedDomains);
  const queryProfile = extractOpenEndedQueryProfile(combinedText);
  const resolvedFollowUpIntent =
    followUpIntent !== 'new'
      ? followUpIntent
      : llmAnalysis?.follow_up_intent || 'new';

  const understanding = buildUniversalQueryUnderstanding({
    redactedText,
    originalText: combinedText,
    language,
    followUpIntent: resolvedFollowUpIntent,
    mergedIssues,
    jurisdiction,
    queryProfile,
    safetyRisk,
    llmAnalysis,
  });

  const draftTypes = Array.from(
    new Set(mergedIssues.flatMap((i) => i.drafts || []))
  );

  // Map legacy domain label for backwards-compatible orchestration hints
  const primarySub = mergedIssues[0]?.sub_issue || '';
  let legacyPrimaryDomain = 'general';
  if (primarySub === 'domestic_violence') legacyPrimaryDomain = 'women_safety';
  else if (primarySub === 'pension_stopped') legacyPrimaryDomain = 'pension';
  else if (primarySub === 'consumer_product_service') legacyPrimaryDomain = 'consumer';
  else if (primarySub === 'police_fir' || primarySub === 'lost_documents') legacyPrimaryDomain = 'police';

  return {
    language,
    followUpIntent: resolvedFollowUpIntent,
    issues: mergedIssues,
    detectedDomains,
    legacyPrimaryDomain,
    jurisdiction,
    queryProfile,
    understanding,
    draftTypes,
    extractedFacts: llmAnalysis?.extracted_facts || [],
    missingInfo: llmAnalysis?.missing_info || [],
  };
}
