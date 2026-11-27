// Multilingual safety & urgency router (Hindi Devanagari, Hinglish, English).
// Runs deterministically BEFORE any LLM questionnaire so immediate danger always gets verified emergency help first.

const IMMEDIATE_DANGER_PATTERNS = [
  // English active/imminent threat
  /\b(beating me right now|hitting me right now|attacking me|going to kill|threatened to kill|kill me|locked me in|bleeding heavily|has a knife|has a gun|acid attack|burn me|choking me|help me now|in danger right now|he is outside|breaking the door)\b/i,
  /\b(suicide|kill myself|end my life|want to die)\b/i,
  // Hinglish active/imminent threat
  /\b(abhi maar raha|abhi mar raha|abhi peet raha|jaan se maar(?:ne|na|ega|unga|ta|ti)?|jaan ka khatra|mar dalega|maar dalega|kamre mein band|kamre me band|ghar mein band|khoon beh|khoon nikal|chaku|bandook|zinda jala|jala dega|acid phenk|bachao|turant madad|abhi khatra|khudkushi|marna chahti|marna chahta)\b/i,
  // Hindi Devanagari active/imminent threat
  /(अभी मार रहा|अभी पीट रहा|जान से मार|जान का खतरा|कमरे में बंद|घर में बंद|खून बह|खून निकल|चाकू|बंदूक|ज़िंदा जला|तेज़ाब|बचाओ|तुरंत मदद|खुदकुशी|आत्महत्या)/,
];

const CHILD_EMERGENCY_PATTERNS = [
  /\b(missing child|child is missing|kidnapped child|child abused|child beaten badly|child trafficking|child marriage happening|bachcha kho gaya|baccha kho gaya|bachchi kho gayi|bacche ko maar|bal vivah|bachche ka shoshan|bachcha lapata)\b/i,
  /(बच्चा खो गया|बच्ची खो गई|बच्चा लापता|बच्चे के साथ हिंसा|बच्चे को मार|बाल विवाह|बाल शोषण|बच्चे का अपहरण)/,
];

const URGENT_SAFETY_PATTERNS = [
  // Ongoing domestic violence / physical abuse / dowry harassment / assault
  /\b(domestic violence|husband beats|beats me|hits me|slaps me|abusive husband|in-laws beat|dowry harassment|physical abuse|stalking me|threatening me|assault|molest|harass)\b/i,
  /\b(pati maarta|pati marta|daaru peeke maar|sharaab peeke maar|maarpeet|marpeet|gharelu hinsa|sasural wale|dahej|peet ta hai|peetta hai|haath uthata|dhamki de raha|picha kar raha|chhedkhani)\b/i,
  /(घरेलू हिंसा|पति मारता|दारू पीकर|शराब पीकर|मारपीट|ससुराल वाले|दहेज|हाथ उठाता|धमकी|छेड़खानी|पीछा कर रहा)/,
];

const FINANCIAL_FRAUD_PATTERNS = [
  /\b(upi fraud|cyber fraud|cybercrime|cyber crime|otp scam|money deducted|debited without|unauthorised transaction|unauthorized transaction|scammed me|online fraud|phishing|fake link|apk fraud|bank account hacked|fraudster)\b/i,
  /\b(paise kat gaye|paise nikal liye|upi thagi|online thagi|dhokha hua|otp le liya|scam ho gaya|khate se paise)\b/i,
  /(यूपीआई ठगी|ऑनलाइन ठगी|साइबर धोखाधड़ी|पैसे कट गए|खाते से पैसे निकल|ओटीपी ले लिया|अनधिकृत लेनदेन)/,
];

const ELDERLY_DISTRESS_PATTERNS = [
  /\b(elderly parent|senior citizen|old parents|aged father|aged mother|kicked parents out|abandoning parents|bujurg|buzurg|maa baap ko ghar se|budhe maa baap)\b/i,
  /(बुजुर्ग|वरिष्ठ नागरिक|माता-पिता को घर से|बूढ़े माँ-बाप)/,
];

export function detectSafetyRisk(text) {
  if (!text || typeof text !== 'string') {
    return {
      level: 'normal',
      alertType: null,
      triggers: [],
      isWomenSafetyContext: false,
      isChildSafetyContext: false,
      isFinancialFraudContext: false,
      isElderlyContext: false,
    };
  }

  const immediateMatches = IMMEDIATE_DANGER_PATTERNS.filter((re) => re.test(text)).map((re) => re.source);
  const childMatches = CHILD_EMERGENCY_PATTERNS.filter((re) => re.test(text)).map((re) => re.source);
  const urgentMatches = URGENT_SAFETY_PATTERNS.filter((re) => re.test(text)).map((re) => re.source);
  const fraudMatches = FINANCIAL_FRAUD_PATTERNS.filter((re) => re.test(text)).map((re) => re.source);
  const elderlyMatches = ELDERLY_DISTRESS_PATTERNS.filter((re) => re.test(text)).map((re) => re.source);

  const isWomenSafetyContext =
    urgentMatches.length > 0 ||
    /\b(husband|wife|pati|sasural|mahila|woman|domestic|dowry|dahej|stalking)\b/i.test(text) ||
    /(पति|पत्नी|महिला|ससुराल|घरेलू|दहेज)/.test(text);

  const isChildSafetyContext = childMatches.length > 0;
  const isFinancialFraudContext = fraudMatches.length > 0;
  const isElderlyContext = elderlyMatches.length > 0;

  if (childMatches.length > 0) {
    return {
      level: 'immediate',
      alertType: 'child_safety',
      triggers: childMatches,
      isWomenSafetyContext,
      isChildSafetyContext: true,
      isFinancialFraudContext,
      isElderlyContext,
    };
  }

  if (immediateMatches.length > 0) {
    return {
      level: 'immediate',
      alertType: 'physical_danger',
      triggers: immediateMatches,
      isWomenSafetyContext,
      isChildSafetyContext,
      isFinancialFraudContext,
      isElderlyContext,
    };
  }

  if (urgentMatches.length > 0) {
    return {
      level: 'urgent',
      alertType: 'domestic_violence_or_threat',
      triggers: urgentMatches,
      isWomenSafetyContext,
      isChildSafetyContext,
      isFinancialFraudContext,
      isElderlyContext,
    };
  }

  if (fraudMatches.length > 0) {
    return {
      level: 'urgent',
      alertType: 'financial_fraud',
      triggers: fraudMatches,
      isWomenSafetyContext,
      isChildSafetyContext,
      isFinancialFraudContext: true,
      isElderlyContext,
    };
  }

  if (elderlyMatches.length > 0) {
    return {
      level: 'urgent',
      alertType: 'elderly_support',
      triggers: elderlyMatches,
      isWomenSafetyContext,
      isChildSafetyContext,
      isFinancialFraudContext,
      isElderlyContext: true,
    };
  }

  return {
    level: 'normal',
    alertType: null,
    triggers: [],
    isWomenSafetyContext,
    isChildSafetyContext: false,
    isFinancialFraudContext: false,
    isElderlyContext: false,
  };
}

export function buildVerifiedEmergencyResponse({
  language,
  jurisdictionState,
  emergencyContacts,
  alertType = 'physical_danger',
}) {
  const isHindi = language === 'hi' || language === 'hinglish';
  const isUP = !jurisdictionState || jurisdictionState === 'uttar_pradesh';

  const relevantContacts = emergencyContacts.filter((c) => {
    if (c.jurisdiction_code === 'IN-CENTRAL') return true;
    if (isUP && c.jurisdiction_code.startsWith('IN-UP')) return true;
    return false;
  });

  if (alertType === 'child_safety') {
    const childFocused = relevantContacts.filter((c) => ['1098', '112', '181'].includes(c.phone_number));
    if (isHindi) {
      return {
        status: 'emergency',
        mode: 'verified_static_emergency',
        urgency: 'immediate',
        alert_type: 'child_safety',
        language,
        summary: 'बच्चे की सुरक्षा सबसे पहले ज़रूरी है। तुरंत 1098 (चाइल्ड हेल्पलाइन) या 112 पर कॉल करें।',
        safety_message:
          'यदि कोई बच्चा गुमशुदा है, संकट में है या उसके साथ हिंसा हो रही है, तो किसी फॉर्म का इंतज़ार किए बिना तुरंत आधिकारिक बाल सुरक्षा हेल्पलाइन पर संपर्क करें।',
        emergency_contacts: childFocused.length > 0 ? childFocused : relevantContacts,
        immediate_steps: [
          'तुरंत 1098 (चाइल्ड हेल्पलाइन — 24x7) या 112 (आपातकालीन पुलिस) पर कॉल करें।',
          'बच्चे का अंतिम देखा गया स्थान, पहनावा और समय नोट करें (यदि गुमशुदा हो)।',
          'नज़दीकी पुलिस थाने या जिला बाल कल्याण समिति (CWC) को तुरंत सूचना दें।',
        ],
        can_continue_to_legal_info: true,
        limitations: [
          'हक़ (Haq) कोई पुलिस सेवा या चाइल्डलाइन नियंत्रण कक्ष नहीं है। तुरंत 1098 या 112 पर कॉल करें।',
        ],
      };
    }
    return {
      status: 'emergency',
      mode: 'verified_static_emergency',
      urgency: 'immediate',
      alert_type: 'child_safety',
      language: 'en',
      summary: 'A child’s safety comes first. Call 1098 (Child Helpline) or 112 immediately.',
      safety_message:
        'If a child is missing, abused, or in immediate danger, contact official emergency services now without waiting for a questionnaire.',
      emergency_contacts: childFocused.length > 0 ? childFocused : relevantContacts,
      immediate_steps: [
        'Call 1098 (Child Helpline — 24x7) or 112 (Emergency Police) immediately.',
        'If a child is missing, note the exact last-seen location, time, and clothing.',
        'Alert the nearest police station or District Child Welfare Committee (CWC).',
      ],
      can_continue_to_legal_info: true,
      limitations: [
        'Haq is not a police authority or rescue service. Call 1098 or 112 directly in any child emergency.',
      ],
    };
  }

  const physicalFocused = relevantContacts.filter((c) => ['112', '181', '1090'].includes(c.phone_number));

  if (isHindi) {
    return {
      status: 'emergency',
      mode: 'verified_static_emergency',
      urgency: 'immediate',
      alert_type: alertType,
      language,
      summary: 'आपकी सुरक्षा सबसे पहले ज़रूरी है। अभी किसी फॉर्म या सवाल का इंतज़ार न करें।',
      safety_message:
        'यदि आपको अभी शारीरिक खतरा है या हिंसा हो रही है, तो तुरंत सुरक्षित जगह पर जाने की कोशिश करें और नीचे दिए आधिकारिक आपातकालीन नंबरों पर कॉल करें। झगड़ा या टकराव न बढ़ाएं।',
      emergency_contacts: physicalFocused.length > 0 ? physicalFocused : relevantContacts,
      immediate_steps: [
        'तुरंत 112 (आपातकालीन पुलिस / UP 112) पर कॉल करें और अपना स्थान बताएं।',
        'महिला सहायता, काउंसलिंग या सुरक्षित आश्रय (One Stop Centre / सखी केंद्र) के लिए 181 पर कॉल करें।',
        isUP
          ? 'उत्तर प्रदेश में गोपनीय महिला सुरक्षा सहायता के लिए 1090 (UP Women Power Line) पर कॉल कर सकते हैं।'
          : 'अपने राज्य की महिला हेल्पलाइन 181 या नजदीकी पुलिस सहायता 112 से संपर्क करें।',
        'यदि संभव हो तो किसी भरोसेमंद पड़ोसी, रिश्तेदार या सुरक्षित स्थान पर चले जाएं और फोन चार्ज रखें।',
        'चोट लगी हो तो नजदीकी सरकारी अस्पताल में मेडिकल जांच (MLC) करवाएं।',
      ],
      can_continue_to_legal_info: true,
      limitations: [
        'हक़ (Haq) कोई पुलिस सेवा या आपातकालीन नियंत्रण कक्ष नहीं है। तुरंत खतरे में सीधे 112 या 181 पर कॉल करें।',
      ],
    };
  }

  return {
    status: 'emergency',
    mode: 'verified_static_emergency',
    urgency: 'immediate',
    alert_type: alertType,
    language: 'en',
    summary: 'Your immediate safety comes first. Do not wait to finish a form or chat.',
    safety_message:
      'If you are in immediate danger right now, try to move to a safer space and call an official emergency helpline below. Avoid confronting the person if it could increase your risk.',
    emergency_contacts: physicalFocused.length > 0 ? physicalFocused : relevantContacts,
    immediate_steps: [
      'Call 112 immediately for Emergency Police / Medical Response (works across India & as UP 112).',
      'Call 181 (Women Helpline) for 24x7 support, rescue coordination, and One Stop Centre (Sakhi) referral.',
      isUP
        ? 'In Uttar Pradesh, you can also call 1090 (UP Police Women Power Line) for confidential safety help.'
        : 'Ask 112 or 181 to connect you to your local district police and One Stop Centre.',
      'If safe to do so, alert a trusted neighbour or family member and keep your phone accessible.',
      'If injured, seek medical help and ask for a medico-legal examination record at a government hospital.',
    ],
    can_continue_to_legal_info: true,
    limitations: [
      'Haq is not a police station or emergency dispatch service. In immediate danger, call 112 or 181 directly.',
    ],
  };
}
