// Issue-specific Document & Evidence Checklist Builder.
// Clearly separates items specified by an official source/portal from commonly useful supporting records.
// Never invents mandatory requirements.

const CHECKLIST_TEMPLATES = {
  pension_stopped: [
    {
      id: 'chk-pension-reg',
      label_en: 'Pension Registration Number / PPO Number',
      label_hi: 'पेंशन पंजीकरण संख्या / PPO नंबर',
      why_en: 'Used to check file status on SSPY (sspy-up.gov.in) or CPGRAMS.',
      why_hi: 'SSPY पोर्टल या CPGRAMS पर आपकी फाइल की स्थिति जांचने के लिए उपयोगी।',
      requirement_level: 'commonly_useful',
      where_to_get_en: 'Sanction slip, CSC printout, or District Social Welfare / pension office',
      where_to_get_hi: 'स्वीकृति पर्ची, जन सेवा केंद्र (CSC) या जिला समाज कल्याण / पेंशन कार्यालय',
      source_ids: ['SRC-UP-SSPY-PENSION-01'],
    },
    {
      id: 'chk-passbook',
      label_en: 'Bank Passbook (pages showing last pension credit & NPCI/DBT account)',
      label_hi: 'बैंक पासबुक (अंतिम किस्त आने का पृष्ठ व खाता विवरण)',
      why_en: 'Helps verify whether pension failed due to bank IFSC change, KYC, or DBT mapping.',
      why_hi: 'यह जांचने में मदद मिलती है कि पैसा बैंक KYC, IFSC या DBT सीडिंग की वजह से तो नहीं रुका।',
      requirement_level: 'commonly_useful',
      where_to_get_en: 'Your pension-linked bank branch',
      where_to_get_hi: 'आपकी संबंधित बैंक शाखा',
      source_ids: ['SRC-UP-SSPY-PENSION-01'],
    },
    {
      id: 'chk-ekyc-receipt',
      label_en: 'Aadhaar e-KYC / Life Certificate Receipt (if done)',
      label_hi: 'आधार e-KYC या जीवन प्रमाण पत्र की रसीद (यदि करवाई हो)',
      why_en: 'Proves annual verification or e-KYC was completed.',
      why_hi: 'यह दिखाने के लिए कि वार्षिक सत्यापन या e-KYC पूरा हो चुका है।',
      requirement_level: 'commonly_useful',
      where_to_get_en: 'Jan Seva Kendra (CSC) or bank branch',
      where_to_get_hi: 'जन सेवा केंद्र (CSC) या बैंक शाखा',
      source_ids: ['SRC-UP-SSPY-PENSION-01'],
    },
  ],
  domestic_violence: [
    {
      id: 'chk-dv-safety-note',
      label_en: 'No document is mandatory to call 112, 181, or 1090 in danger',
      label_hi: 'खतरे में 112, 181 या 1090 पर कॉल करने के लिए कोई दस्तावेज़ अनिवार्य नहीं है',
      why_en: 'Emergency assistance, shelter referral, and One Stop Centre support prioritize immediate safety first.',
      why_hi: 'आपातकालीन मदद और सखी वन स्टॉप सेंटर में सुरक्षा सबसे पहले है, कागज़ बाद में देखे जा सकते हैं।',
      requirement_level: 'source_specified',
      where_to_get_en: 'Call 112 / 181 / 1090 directly',
      where_to_get_hi: 'सीधे 112 / 181 / 1090 पर कॉल करें',
      source_ids: ['SRC-CEN-WCD-OSC-181', 'SRC-CEN-ERSS-112'],
    },
    {
      id: 'chk-dv-medical',
      label_en: 'Medical Prescription / Injury Examination Record (MLC), if safe to keep',
      label_hi: 'चोट का मेडिकल पर्चा / सरकारी अस्पताल जांच (MLC), यदि सुरक्षित हो',
      why_en: 'Supports a Domestic Incident Report (DIR), PWDVA application, or police report.',
      why_hi: 'घरेलू हिंसा रिपोर्ट (DIR), मजिस्ट्रेट आवेदन या पुलिस सूचना में सहायक।',
      requirement_level: 'commonly_useful',
      where_to_get_en: 'Nearest Government Hospital / One Stop Centre referral',
      where_to_get_hi: 'नज़दीकी सरकारी अस्पताल या वन स्टॉप सेंटर के सहयोग से',
      source_ids: ['SRC-CEN-PWDVA-2005-PO'],
    },
  ],
  unpaid_salary: [
    {
      id: 'chk-salary-proof',
      label_en: 'Salary Slips or Bank Statement Showing Past Wage Credits',
      label_hi: 'सैलरी स्लिप या पिछला वेतन आने का बैंक स्टेटमेंट',
      why_en: 'Helps show your regular employment and agreed monthly salary before the Labour Commissioner.',
      why_hi: 'श्रम आयुक्त के सामने नियमित काम और तय वेतन साबित करने के लिए उपयोगी।',
      requirement_level: 'commonly_useful',
      where_to_get_en: 'Bank passbook / mobile banking / HR',
      where_to_get_hi: 'बैंक पासबुक / मोबाइल बैंकिंग ऐप / कंपनी HR',
      source_ids: ['SRC-CEN-SAMADHAN-LABOUR', 'SRC-UP-LABOUR-01'],
    },
    {
      id: 'chk-employment-proof',
      label_en: 'Offer Letter, ID Card, Attendance Log, or Work WhatsApp/Email Messages',
      label_hi: 'नियुक्ति पत्र, आईडी कार्ड, हाज़िरी या काम से जुड़े WhatsApp/ईमेल संदेश',
      why_en: 'Useful when an employer denies employment or threatens dismissal after unpaid wages are asked.',
      why_hi: 'जब नियोक्ता काम पर होने से इनकार करे या हटाने की धमकी दे तो यह मजबूत प्रमाण होता है।',
      requirement_level: 'commonly_useful',
      where_to_get_en: 'Your phone chats, emails, or workplace ID',
      where_to_get_hi: 'आपके फोन के संदेश, ईमेल या कंपनी आईडी',
      source_ids: ['SRC-CEN-SAMADHAN-LABOUR'],
    },
  ],
  wrongful_termination_threat: [
    {
      id: 'chk-termination-msg',
      label_en: 'Written Warning, Termination Letter, or Threatening Messages (Screenshots)',
      label_hi: 'नौकरी से निकालने की धमकी, नोटिस या गेट पर रोकने के संदेश (स्क्रीनशॉट)',
      why_en: 'Helps separate retaliatory termination from ordinary resignation before the Labour Office.',
      why_hi: 'यह दिखाने में मदद करता है कि आपने स्वेच्छा से इस्तीफा नहीं दिया बल्कि दबाव/धमकी दी गई।',
      requirement_level: 'commonly_useful',
      where_to_get_en: 'Save screenshots/emails in safe personal backup',
      where_to_get_hi: 'अपने निजी फोन/ईमेल में स्क्रीनशॉट सुरक्षित रखें',
      source_ids: ['SRC-CEN-SAMADHAN-LABOUR', 'SRC-UP-LABOUR-01'],
    },
  ],
  cyber_upi_fraud: [
    {
      id: 'chk-upi-utr',
      label_en: '12-digit UTR / Transaction Reference ID, Exact Amount, Date & Time',
      label_hi: '12-अंकीय UTR / लेनदेन ID, सटीक राशि, तारीख और समय',
      why_en: 'Required to log an urgent financial hold trace on 1930 and cybercrime.gov.in.',
      why_hi: '1930 और cybercrime.gov.in पर तुरंत लेनदेन ट्रेस व होल्ड लगाने के लिए आवश्यक जानकारी।',
      requirement_level: 'source_specified',
      where_to_get_en: 'UPI app transaction detail screen or bank SMS',
      where_to_get_hi: 'UPI ऐप की ट्रांजेक्शन डिटेल या बैंक SMS',
      source_ids: ['SRC-CEN-CYBERCRIME-1930'],
    },
    {
      id: 'chk-bank-ack',
      label_en: '1930 Complaint Number & Written Bank Dispute Ticket (keep after filing)',
      label_hi: '1930 शिकायत संख्या व बैंक शिकायत पावती नंबर (दर्ज करने के बाद संभालें)',
      why_en: 'Needed if you later escalate an unresolved bank dispute to RBI CMS after 30 days.',
      why_hi: 'यदि 30 दिन में बैंक हल न करे तो RBI लोकपाल (cms.rbi.org.in) पर जाने के लिए ज़रूरी।',
      requirement_level: 'commonly_useful',
      where_to_get_en: 'Helpline 1930 / cybercrime.gov.in & your bank branch/email',
      where_to_get_hi: 'हेल्पलाइन 1930 / cybercrime.gov.in और आपकी बैंक शाखा',
      source_ids: ['SRC-CEN-RBI-CMS-14448'],
    },
  ],
  consumer_product_service: [
    {
      id: 'chk-purchase-proof',
      label_en: 'Bill, Invoice, Warranty Card, or UPI/Bank Payment Screenshot',
      label_hi: 'बिल, रसीद, वारंटी कार्ड या UPI/बैंक पेमेंट का स्क्रीनशॉट',
      why_en: 'Establishes purchase date, seller identity, and price paid (even if a GST bill was not issued).',
      why_hi: 'खरीद की तारीख, दुकानदार और चुकाई गई कीमत साबित करने में मदद करता है।',
      requirement_level: 'commonly_useful',
      where_to_get_en: 'Paper bill, email invoice, or payment app history',
      where_to_get_hi: 'कागज़ी रसीद, ईमेल बिल या पेमेंट ऐप हिस्ट्री',
      source_ids: ['SRC-CEN-CPA-2019-NCH'],
    },
    {
      id: 'chk-defect-photo',
      label_en: 'Photos/Video of the Defect & Seller Refusal Messages',
      label_hi: 'खराबी की फोटो/वीडियो और दुकानदार द्वारा मना करने की बातचीत',
      why_en: 'Supports your complaint on NCH (1915) or District Consumer Commission (e-Jagriti).',
      why_hi: '1915 (NCH) या e-Jagriti आयोग में शिकायत के साथ लगाने के लिए उपयोगी।',
      requirement_level: 'commonly_useful',
      where_to_get_en: 'Phone camera & WhatsApp/SMS screenshots',
      where_to_get_hi: 'फोन कैमरा और WhatsApp/SMS स्क्रीनशॉट',
      source_ids: ['SRC-CEN-CPA-2019-NCH', 'SRC-CEN-EJAGRITI-COMMISSION'],
    },
  ],
  police_fir: [
    {
      id: 'chk-police-timeline',
      label_en: 'Written Factual Note (Date, Time, Location & Exact Sequence of Events)',
      label_hi: 'तथ्यात्मक लिखित नोट (तारीख, समय, स्थान व सही घटना क्रम)',
      why_en: 'Submitting two written copies lets you request a dated receiving stamp at the station.',
      why_hi: 'लिखित शिकायत की दो प्रतियां ले जाने से एक पर थाने की रिसीविंग मोहर लेना आसान होता है।',
      requirement_level: 'commonly_useful',
      where_to_get_en: 'Write clearly yourself or prepare a reviewable draft with Haq',
      where_to_get_hi: 'स्वयं साफ़ लिखें या हक़ से समीक्षा ड्राफ्ट तैयार करें',
      source_ids: ['SRC-CEN-BNSS-2023-S173'],
    },
  ],
  land_records_mutation: [
    {
      id: 'chk-khatauni',
      label_en: 'UP Bhulekh Khatauni Extract & Gata/Khasra Number',
      label_hi: 'यूपी भूलेख खतौनी की नकल और गाटा/खसरा संख्या',
      why_en: 'Identifies current recorded ownership and revenue village before Tehsil/RCCMS checks.',
      why_hi: 'तहसील या rccms.up.gov.in पर वर्तमान नाम और जमीन विवरण जांचने के लिए आवश्यक।',
      requirement_level: 'commonly_useful',
      where_to_get_en: 'upbhulekh.gov.in or Jan Seva Kendra (CSC)',
      where_to_get_hi: 'upbhulekh.gov.in या जन सेवा केंद्र (CSC)',
      source_ids: ['SRC-UP-BHULEKH-01'],
    },
    {
      id: 'chk-deed-or-death',
      label_en: 'Registered Sale Deed / Partition Deed (or Death Certificate for Varasat)',
      label_hi: 'रजिस्ट्री/बैनामा कॉपी (या वरासत के लिए मृत्यु प्रमाण पत्र)',
      why_en: 'Required basis for mutation (Dakhil-Kharij) applications in Tehsil/RCCMS.',
      why_hi: 'दाखिल-खारिज (Mutation) या वरासत आवेदन का मुख्य आधार।',
      requirement_level: 'commonly_useful',
      where_to_get_en: 'Sub-Registrar office copy or municipal/panchayat death certificate',
      where_to_get_hi: 'सब-रजिस्ट्रार कार्यालय कॉपी या जन्म-मृत्यु प्रमाण पत्र कार्यालय',
      source_ids: ['SRC-UP-RCCMS-VAAD-01'],
    },
  ],
};

const GENERAL_FALLBACK_ITEMS = [
  {
    id: 'chk-gen-id',
    label_en: 'Basic Identity & Address Proof (only if requested at the official counter)',
    label_hi: 'सामान्य पहचान व पता प्रमाण (केवल संबंधित सरकारी काउंटर पर मांगने पर)',
    why_en: 'Many government portals and CSC operators check applicant identity when registering a grievance.',
    why_hi: 'सरकारी पोर्टल या CSC पर आवेदन/शिकायत दर्ज करते समय पहचान सत्यापन में सहायक।',
    requirement_level: 'commonly_useful',
    where_to_get_en: 'Personal document folder',
    where_to_get_hi: 'आपका व्यक्तिगत दस्तावेज़',
    source_ids: ['SRC-UP-IGRS-JANSUNWAI-01'],
  },
  {
    id: 'chk-gen-ack',
    label_en: 'Any Prior Application Slip, Receipt, Notice, or Tracking Number',
    label_hi: 'पूर्व आवेदन रसीद, नोटिस, बिल या शिकायत संख्या (यदि कोई हो)',
    why_en: 'Proves when you first approached the office or seller and supports escalation/RTI.',
    why_hi: 'यह दिखाने के लिए कि आपने पहले कब आवेदन या शिकायत की थी।',
    requirement_level: 'commonly_useful',
    where_to_get_en: 'SMS, portal receipt, or stamped counter copy',
    where_to_get_hi: 'SMS, पोर्टल प्रिंट या कार्यालय की मोहर वाली कॉपी',
    source_ids: ['SRC-CEN-RTI-2005-S6'],
  },
];

export function buildDocumentChecklist({ domains = [], subIssues = [], language = 'hi' } = {}) {
  const isHi = language === 'hi' || language === 'hinglish';
  const items = [];
  const seen = new Set();

  const keysToLoad = [...subIssues];
  // Map domain-level defaults when no exact subIssue match
  if (keysToLoad.length === 0) {
    if (domains.includes('schemes_benefits') || domains.includes('pension')) keysToLoad.push('pension_stopped');
    if (domains.includes('family_safety') || domains.includes('women_safety')) keysToLoad.push('domestic_violence');
    if (domains.includes('employment_labour')) keysToLoad.push('unpaid_salary');
    if (domains.includes('consumer_finance') || domains.includes('consumer')) keysToLoad.push('consumer_product_service');
    if (domains.includes('police_criminal') || domains.includes('police')) keysToLoad.push('police_fir');
    if (domains.includes('land_property')) keysToLoad.push('land_records_mutation');
  }

  for (const key of keysToLoad) {
    for (const tpl of CHECKLIST_TEMPLATES[key] || []) {
      if (!seen.has(tpl.id)) {
        seen.add(tpl.id);
        items.push(tpl);
      }
    }
  }

  for (const gen of GENERAL_FALLBACK_ITEMS) {
    if (!seen.has(gen.id)) {
      seen.add(gen.id);
      items.push(gen);
    }
  }

  return items.map((item) => ({
    id: item.id,
    label: isHi ? item.label_hi : item.label_en,
    why_needed: isHi ? item.why_hi : item.why_en,
    requirement_level: item.requirement_level,
    where_to_get: isHi ? item.where_to_get_hi : item.where_to_get_en,
    source_ids: item.source_ids,
  }));
}
