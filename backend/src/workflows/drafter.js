// Generates strictly reviewable, placeholder-marked citizen drafts across 10 administrative & legal templates.
// Never invents personal information, dates, amounts, reference numbers, or allegations.

function cleanField(val, placeholder) {
  const trimmed = String(val || '').trim();
  return trimmed.length > 0 ? trimmed : placeholder;
}

export const SUPPORTED_DRAFT_TYPES = [
  'up_pension_grievance',
  'central_cpgrams_grievance',
  'up_rti_status',
  'central_rti_status',
  'consumer_complaint_nch',
  'police_complaint_draft',
  'labour_unpaid_wages_complaint',
  'scholarship_delay_application',
  'departmental_representation',
  'bank_upi_fraud_dispute',
];

export function generateDocumentDraft({ draftType, language = 'hi', details = {} }) {
  const isHindi = language === 'hi' || language === 'hinglish';
  const today = new Date().toISOString().slice(0, 10);

  const applicantName = cleanField(details.applicantName, isHindi ? '[आपका पूरा नाम]' : '[YOUR FULL NAME]');
  const address = cleanField(details.address, isHindi ? '[आपका पता, ग्राम/मोहल्ला, जिला]' : '[YOUR ADDRESS, VILLAGE/CITY, DISTRICT]');
  const phone = cleanField(details.phone, isHindi ? '[आपका मोबाइल नंबर]' : '[YOUR MOBILE NUMBER]');
  const refNo = cleanField(details.referenceNumber, isHindi ? '[पेंशन/आवेदन/बिल/लेनदेन संख्या]' : '[PENSION / APPLICATION / BILL NO.]');
  const duration = cleanField(details.durationOrDate, isHindi ? '[अवधि / घटना की तारीख लिखें]' : '[ENTER DURATION / INCIDENT DATE]');
  const summary = cleanField(details.problemDetails, isHindi ? '[यहाँ केवल सच्चा तथ्यात्मक विवरण लिखें]' : '[WRITE BRIEF FACTUAL DETAILS HERE]');
  const sellerOrEmployer = cleanField(
    details.sellerName || details.employerName || details.departmentName,
    isHindi ? '[संबंधित दुकान / कंपनी / विभाग / कार्यालय का नाम व पता]' : '[CONCERNED SHOP / EMPLOYER / DEPARTMENT NAME & ADDRESS]'
  );
  const amount = cleanField(details.amount, isHindi ? '[राशि ₹___]' : '[AMOUNT Rs. ___]');

  const commonConfirmFields = isHindi
    ? ['आपका पूरा नाम व वर्तमान पता', 'मोबाइल नंबर (यदि लिखना चाहें)', 'संबंधित तारीख / अवधि व असली घटना विवरण', 'कोई भी आवेदन, बिल या लेनदेन संदर्भ संख्या (अनुमान न लगाएं)']
    : ['Your full name and current address', 'Contact phone number (if you wish to include it)', 'Exact incident date / pending duration and factual summary', 'Application, invoice, or transaction reference number (never guess)'];

  if (draftType === 'up_pension_grievance') {
    return {
      draft_type: draftType,
      is_draft_only: true,
      title: isHindi ? 'उत्तर प्रदेश पेंशन शिकायत आवेदन (जनसुनवाई / समाज कल्याण)' : 'Uttar Pradesh Pension Grievance Application (Jan Sunwai / Social Welfare)',
      fields_to_confirm: [...commonConfirmFields, isHindi ? 'पेंशन योजना का प्रकार (वृद्धावस्था / विधवा / दिव्यांग)' : 'Pension scheme type (Old Age / Widow / Divyang)'],
      submission_instructions: isHindi
        ? 'इस ड्राफ्ट की जांच करें, [कोष्ठक] में सही जानकारी भरें, और jansunwai.up.nic.in या 1076 / CSC / जिला समाज कल्याण अधिकारी कार्यालय में स्वयं जमा करें।'
        : 'Review carefully, replace every [PLACEHOLDER] with verified facts, and submit yourself on jansunwai.up.nic.in, via 1076, a CSC, or the District Social Welfare Office.',
      official_portal_url: 'https://jansunwai.up.nic.in/',
      source_ids: ['SRC-UP-SSPY-PENSION-01', 'SRC-UP-IGRS-JANSUNWAI-01'],
      content: isHindi
        ? `सेवा में,
जिला समाज कल्याण अधिकारी / जनसुनवाई पोर्टल (IGRS),
[जिला का नाम, जैसे: लखनऊ], उत्तर प्रदेश।

दिनांक: ${today}

विषय: रुकी हुई उत्तर प्रदेश सामाजिक पेंशन ([वृद्धावस्था / विधवा / दिव्यांग]) को पुनः प्रारंभ कराने के संबंध में शिकायत।

महोदय/महोदया,

निवेदन है कि मैं ${applicantName}, निवासी ${address}, उत्तर प्रदेश सरकार की सामाजिक पेंशन योजना (SSPY) का/की लाभार्थी हूँ। मेरा पेंशन पंजीकरण संख्या ${refNo} है।

मेरी पेंशन पिछले ${duration} से मेरे बैंक खाते में प्राप्त नहीं हुई है। समस्या का विवरण: ${summary}

अतः आपसे निवेदन है कि कृपया मेरी पेंशन फाइल, e-KYC एवं बैंक DBT स्थिति की जांच कराकर पात्रता अनुसार मेरी रुकी हुई पेंशन को पुनः चालू कराने की कृपा करें तथा शिकायत संख्या उपलब्ध कराएं।

संलग्नक (उपलब्धता अनुसार): बैंक पासबुक की प्रति, पेंशन पंजीकरण पर्ची।

भवदीय / भवदीया,
नाम: ${applicantName}
पता: ${address}
मोबाइल: ${phone}`
        : `To,
The District Social Welfare Officer / UP Jan Sunwai (IGRS),
[District Name, e.g., Lucknow], Uttar Pradesh.

Date: ${today}

Subject: Grievance regarding stopped Uttar Pradesh Social Pension ([Old Age / Widow / Divyang]).

Respected Sir/Madam,

I, ${applicantName}, residing at ${address}, am a beneficiary under the Uttar Pradesh Social Pension Scheme (SSPY) with Registration Number ${refNo}.

My pension has not been credited to my bank account for ${duration}. Brief details: ${summary}

I kindly request you to verify my pension record, e-KYC, and bank DBT/NPCI seeding status, and resolve the stopped payments under applicable scheme rules. Please provide a grievance tracking number.

Yours sincerely,
Name: ${applicantName}
Address: ${address}
Phone: ${phone}`,
    };
  }

  if (draftType === 'up_rti_status' || draftType === 'central_rti_status') {
    const isUP = draftType === 'up_rti_status';
    const portalUrl = isUP ? 'https://rtionline.up.gov.in/' : 'https://rtionline.gov.in/';
    return {
      draft_type: draftType,
      is_draft_only: true,
      title: isHindi
        ? isUP ? 'उत्तर प्रदेश RTI आवेदन (फाइल स्थिति जानने हेतु)' : 'केंद्रीय RTI आवेदन (फाइल स्थिति जानने हेतु)'
        : isUP ? 'Uttar Pradesh RTI Application (Request for File Status/Records)' : 'Central RTI Application (Request for File Status/Records)',
      fields_to_confirm: [...commonConfirmFields, isHindi ? 'संबंधित सरकारी विभाग का सही नाम और यदि BPL छूट लागू हो तो प्रमाण' : 'Exact department/PIO name and RTI fee or BPL exemption status'],
      submission_instructions: isHindi
        ? `यह RTI केवल लिखित फाइल स्थिति मांगने के लिए है। [कोष्ठक] भरें और ${portalUrl} पर या संबंधित जन सूचना अधिकारी (PIO) को स्वयं भेजें।`
        : `Note: An RTI requests official records (not a grievance). Fill all [PLACEHOLDERS] and submit yourself on ${portalUrl} or by post to the PIO.`,
      official_portal_url: portalUrl,
      source_ids: isUP ? ['SRC-UP-RTI-ONLINE-01', 'SRC-CEN-RTI-2005-S6'] : ['SRC-CEN-RTI-2005-S6'],
      content: isHindi
        ? `सेवा में,
जन सूचना अधिकारी (PIO),
${sellerOrEmployer}।

दिनांक: ${today}

विषय: सूचना का अधिकार अधिनियम, 2005 की धारा 6(1) के अंतर्गत जानकारी हेतु आवेदन।

महोदय/महोदया,

मैं ${applicantName}, निवासी ${address}, सूचना का अधिकार अधिनियम, 2005 के तहत निम्नलिखित लिखित जानकारी/रिकॉर्ड की प्रति चाहता/चाहती हूँ:

संदर्भ / आवेदन संख्या: ${refNo}
संबंधित विवरण: ${summary}

1. उपरोक्त आवेदन/फाइल की वर्तमान आधिकारिक स्थिति (Current Status) क्या है?
2. आधिकारिक रिकॉर्ड के अनुसार पिछले ${duration} से कार्यवाही लंबित/रुके रहने का कारण क्या है?
3. इस मामले में मेरे पूर्व आवेदन (यदि कोई हो) पर की गई कार्यवाही (Action Taken Report) की प्रति।

आवेदक: ${applicantName} | पता: ${address} | मोबाइल: ${phone}`
        : `To,
The Public Information Officer (PIO),
${sellerOrEmployer}.

Date: ${today}

Subject: Application for information under Section 6(1) of the Right to Information Act, 2005.

Sir/Madam,

I, ${applicantName}, an Indian citizen residing at ${address}, request the following existing official information under the RTI Act, 2005:

Reference / Application No.: ${refNo}
Context: ${summary}

1. Current recorded status of the above file/application.
2. Recorded official reason why action has been pending/stopped for ${duration}.
3. Copy of action-taken notes on my previous representation (if any).

Applicable RTI fee details: [PAY ONLINE / ATTACH FEE OR BPL EXEMPTION CERTIFICATE AS PER CURRENT RULES].

Applicant: ${applicantName} | Address: ${address} | Phone: ${phone}`,
    };
  }

  if (draftType === 'central_cpgrams_grievance') {
    return {
      draft_type: draftType,
      is_draft_only: true,
      title: isHindi ? 'CPGRAMS केंद्रीय जन शिकायत ड्राफ्ट' : 'CPGRAMS Central Public Grievance Draft',
      fields_to_confirm: commonConfirmFields,
      submission_instructions: isHindi
        ? '[कोष्ठक] की जानकारी भरें और स्वयं pgportal.gov.in (या नज़दीकी CSC) पर जमा करें।'
        : 'Fill every [PLACEHOLDER] and submit yourself on pgportal.gov.in (or via a CSC). Haq does NOT auto-submit.',
      official_portal_url: 'https://pgportal.gov.in/',
      source_ids: ['SRC-CEN-CPGRAMS-GRIEVANCE'],
      content: isHindi
        ? `सेवा में,
संबंधित केंद्रीय मंत्रालय / विभाग (CPGRAMS — pgportal.gov.in),
दिनांक: ${today}

विषय: लंबित सेवा/लाभ (संदर्भ संख्या: ${refNo}) के समाधान हेतु शिकायत।

महोदय/महोदया,
मैं ${applicantName}, निवासी ${address}, निवेदन करता/करती हूँ कि मेरी संबंधित समस्या पिछले ${duration} से लंबित है। तथ्यात्मक विवरण: ${summary}

कृपया संबंधित रिकॉर्ड की जांच कर नियमानुसार समाधान कराने की कृपा करें।

नाम: ${applicantName} | पता: ${address} | मोबाइल: ${phone}`
        : `To,
Concerned Central Ministry / Department (via CPGRAMS — pgportal.gov.in),
Date: ${today}

Subject: Public Grievance regarding pending service/benefit (Ref: ${refNo}).

Respected Sir/Madam,
I, ${applicantName}, residing at ${address}, submit that this matter has been pending for ${duration}. Factual details: ${summary}

Kindly verify the records and take appropriate steps to resolve the grievance under applicable rules.

Name: ${applicantName} | Address: ${address} | Phone: ${phone}`,
    };
  }

  if (draftType === 'police_complaint_draft') {
    return {
      draft_type: draftType,
      is_draft_only: true,
      title: isHindi ? 'पुलिस सूचना / शिकायत ड्राफ्ट (BNSS धारा 173 समीक्षा हेतु)' : 'Police Information / Complaint Draft (For Review under BNSS s.173)',
      fields_to_confirm: [
        ...commonConfirmFields,
        isHindi ? 'घटना का सही समय, स्थान और ज्ञात व्यक्तियों/सबूतों का केवल सत्य विवरण' : 'Exact time, place of incident, and strictly truthful facts (never exaggerate)',
      ],
      submission_instructions: isHindi
        ? 'केवल सत्य और जांचे हुए तथ्य लिखें। इस ड्राफ्ट की दो कॉपी बनाकर नजदीकी पुलिस थाने (या खोए कागज़ के लिए UP Police नागरिक पोर्टल) में स्वयं दें और रिसीविंग लें।'
        : 'Include only truthful, verified facts. Review carefully, print or handwrite two copies, and submit yourself at the nearest police station (asking for a dated receiving copy). Haq does NOT auto-file.',
      official_portal_url: 'https://www.uppolice.gov.in/',
      source_ids: ['SRC-CEN-BNSS-2023-S173', 'SRC-UP-POLICE-UPCOP-01'],
      content: isHindi
        ? `सेवा में,
थाना प्रभारी (SHO),
[नज़दीकी पुलिस थाना का नाम व जिला]।

दिनांक: ${today}

विषय: [घटना / चोरी / धमकी / गुमशुदगी] की सूचना दर्ज करने के संबंध में।

महोदय/महोदया,

मैं ${applicantName}, निवासी ${address} (मोबाइल: ${phone}), आपको निम्नलिखित घटना की सूचना दे रहा/रही हूँ:

1. घटना की तारीख व समय: ${duration}
2. घटना का स्थान: [सटीक स्थान लिखें]
3. तथ्यात्मक विवरण: ${summary}
4. उपलब्ध संदर्भ / संलग्नक (यदि कोई हो): ${refNo}

कृपया मेरी इस सूचना पर नियमानुसार कार्यवाही करें, मुझे इसकी पावती (Receiving) दें, और यदि संज्ञेय अपराध के अंतर्गत FIR दर्ज हो तो BNSS, 2023 की धारा 173(2) के तहत मुझे इसकी मुफ्त प्रति उपलब्ध कराएं।

भवदीय / भवदीया,
हस्ताक्षर: _______________
नाम: ${applicantName}`
        : `To,
The Station House Officer (SHO),
[Nearest Police Station Name & District].

Date: ${today}

Subject: Information regarding [Incident / Theft / Threat / Lost Article].

Sir/Madam,

I, ${applicantName}, residing at ${address} (Phone: ${phone}), submit the following factual information:

1. Date and approximate time: ${duration}
2. Place of incident: [ENTER EXACT LOCATION]
3. Factual details: ${summary}
4. Available reference/enclosures (if any): ${refNo}

Kindly record this information, provide a dated receiving acknowledgment, and if an FIR is registered for a cognizable offence, provide a free copy under Section 173(2) of BNSS, 2023.

Yours sincerely,
Signature: _______________
Name: ${applicantName}`,
    };
  }

  if (draftType === 'labour_unpaid_wages_complaint') {
    return {
      draft_type: draftType,
      is_draft_only: true,
      title: isHindi ? 'बकाया वेतन व नौकरी सुरक्षा शिकायत ड्राफ्ट (श्रम आयुक्त)' : 'Unpaid Wages & Employment Security Complaint Draft (Labour Commissioner)',
      fields_to_confirm: [
        ...commonConfirmFields,
        isHindi ? 'नियोक्ता/कंपनी का पूरा नाम व पता, मासिक वेतन, और कितने महीने का वेतन बाकी है' : 'Employer/company name & address, agreed salary/wage, and exact unpaid months/amount',
      ],
      submission_instructions: isHindi
        ? '[कोष्ठक] भरें। यूपी के निजी संस्थानों के लिए सहायक श्रम आयुक्त कार्यालय (uplabour.gov.in) व जनसुनवाई (1076) पर, और केंद्रीय क्षेत्र के लिए samadhan.labour.gov.in पर स्वयं जमा करें।'
        : 'Fill all [PLACEHOLDERS]. Submit yourself to the UP Regional Assistant Labour Commissioner (uplabour.gov.in) / Jan Sunwai (1076) for private UP jobs, or samadhan.labour.gov.in for Central-sphere establishments.',
      official_portal_url: 'https://uplabour.gov.in/',
      source_ids: ['SRC-CEN-SAMADHAN-LABOUR', 'SRC-UP-LABOUR-01'],
      content: isHindi
        ? `सेवा में,
सहायक श्रम आयुक्त (Assistant Labour Commissioner),
[जिला का नाम, जैसे: लखनऊ]।

दिनांक: ${today}

विषय: बकाया वेतन (${amount}) के भुगतान एवं वेतन मांगने पर नौकरी से निकालने की धमकी/हटाने के संबंध में शिकायत।

महोदय/महोदया,

मैं ${applicantName}, निवासी ${address} (मोबाइल: ${phone}), ${sellerOrEmployer} में [पद/कार्य का नाम] के रूप में [नियुक्ति तिथि] से कार्यरत हूँ / था।

1. मेरे पिछले ${duration} का कुल बकाया वेतन/मजदूरी लगभग ${amount} नियोक्ता द्वारा नहीं दिया गया है।
2. जब मैंने अपना बकाया वेतन मांगा, तो मुझे नौकरी से निकालने की धमकी दी गई / कार्य से हटाया जा रहा है।
3. तथ्यात्मक विवरण: ${summary}
4. कार्य का प्रमाण (जो उपलब्ध हो): [नियुक्ति पत्र / आईडी कार्ड / बैंक पासबुक / हाज़िरी / WhatsApp संदेश] (संदर्भ: ${refNo})।

अतः निवेदन है कि श्रम कानूनों के तहत समझौता/निस्तारण (Conciliation) कार्यवाही कर मेरा बकाया वेतन दिलाने एवं अनुचित दबाव/बर्खास्तगी से सुरक्षा प्रदान करने की कृपा करें।

प्रार्थी: ${applicantName}`
        : `To,
The Assistant Labour Commissioner,
[District Name, e.g., Lucknow].

Date: ${today}

Subject: Complaint regarding unpaid salary/wages (${amount}) and threat of termination / wrongful removal.

Sir/Madam,

I, ${applicantName}, residing at ${address} (Phone: ${phone}), have been working at ${sellerOrEmployer} as [JOB ROLE] since [JOINING DATE].

1. My earned salary/wages for ${duration} amounting to approximately ${amount} have been withheld.
2. Upon requesting my unpaid salary, the employer threatened to remove me from employment / terminate my service.
3. Factual details: ${summary}
4. Supporting records available: [APPOINTMENT LETTER / BANK CREDIT HISTORY / ATTENDANCE / MESSAGES] (Ref: ${refNo}).

I respectfully request conciliation and necessary action under applicable labour laws for recovery of my unpaid wages and protection against retaliatory termination.

Yours faithfully,
Name: ${applicantName}`,
    };
  }

  if (draftType === 'scholarship_delay_application') {
    return {
      draft_type: draftType,
      is_draft_only: true,
      title: isHindi ? 'छात्रवृत्ति / शुल्क प्रतिपूर्ति देरी निवेदन ड्राफ्ट' : 'Scholarship / Fee Reimbursement Delay Representation Draft',
      fields_to_confirm: [
        ...commonConfirmFields,
        isHindi ? 'छात्रवृत्ति पंजीकरण संख्या, स्कूल/कॉलेज का नाम, और बैंक NPCI/आधार सीडिंग स्थिति' : 'Scholarship registration ID, school/college name, and Aadhaar/NPCI seeding status',
      ],
      submission_instructions: isHindi
        ? 'पहले scholarship.up.gov.in (या NSP) पर अपना स्टेटस व बैंक सीडिंग जांचें, फिर [कोष्ठक] भरकर जनसुनवाई (1076) या जिला समाज कल्याण/कल्याण कार्यालय में स्वयं दें।'
        : 'Check scholarship.up.gov.in (or NSP) status & NPCI mapping first, fill [PLACEHOLDERS], and submit yourself via Jan Sunwai (1076) or District Welfare Office.',
      official_portal_url: 'https://scholarship.up.gov.in/',
      source_ids: ['SRC-UP-SCHOLARSHIP-01', 'SRC-UP-IGRS-JANSUNWAI-01'],
      content: isHindi
        ? `सेवा में,
जिला समाज कल्याण अधिकारी / संबंधित छात्रवृत्ति कल्याण अधिकारी,
[जिला का नाम, जैसे: लखनऊ], उत्तर प्रदेश।

दिनांक: ${today}

विषय: छात्रवृत्ति एवं शुल्क प्रतिपूर्ति (रजिस्ट्रेशन संख्या: ${refNo}) के लंबित भुगतान के संबंध में।

महोदय/महोदया,

मैं ${applicantName}, निवासी ${address}, ${sellerOrEmployer} में [कक्षा / पाठ्यक्रम व सत्र] का/की विद्यार्थी हूँ। मेरी छात्रवृत्ति आवेदन संख्या ${refNo} है जिसे संस्थान द्वारा सत्यापित/फॉरवर्ड किया जा चुका है।

अवधि/स्थिति: ${duration}। विवरण: ${summary}

मेरा बैंक खाता आधार/NPCI से लिंक है। कृपया मेरे आवेदन की स्थिति की जांच कर पात्रता अनुसार छात्रवृत्ति/शुल्क प्रतिपूर्ति निस्तारित कराने की कृपा करें।

प्रार्थी छात्र/छात्रा: ${applicantName} | मोबाइल: ${phone}`
        : `To,
The District Social Welfare / Scholarship Welfare Officer,
[District Name, e.g., Lucknow].

Date: ${today}

Subject: Representation regarding delayed Scholarship / Fee Reimbursement (Registration No.: ${refNo}).

Sir/Madam,

I, ${applicantName}, residing at ${address}, am a student at ${sellerOrEmployer} in [CLASS / COURSE & ACADEMIC YEAR]. My application (Ref: ${refNo}) was verified/forwarded by my institution.

Duration/Status: ${duration}. Details: ${summary}

Kindly verify my scholarship record and Aadhaar/NPCI status and take necessary action under scheme rules.

Applicant: ${applicantName} | Phone: ${phone}`,
    };
  }

  if (draftType === 'bank_upi_fraud_dispute') {
    return {
      draft_type: draftType,
      is_draft_only: true,
      title: isHindi ? 'बैंक / UPI अनधिकृत लेनदेन विवाद पत्र ड्राफ्ट (बैंक व RBI CMS हेतु)' : 'Bank / UPI Fraud & Unauthorised Transaction Dispute Draft (For Bank & RBI CMS)',
      fields_to_confirm: [
        ...commonConfirmFields,
        isHindi ? '1930 साइबर क्राइम शिकायत संख्या (यदि दर्ज की हो), बैंक शाखा का नाम, और सटीक कटौती राशि (कभी नया OTP/PIN न लिखें)' : '1930 Cybercrime reference ID (if filed), bank branch name, and disputed amount (NEVER include PIN/OTP)',
      ],
      submission_instructions: isHindi
        ? 'पहले तुरंत 1930 पर कॉल करें और कार्ड/UPI ब्लॉक कराएं। फिर यह पत्र अपनी बैंक शाखा/बैंक के शिकायत पोर्टल पर दें व पावती लें; 30 दिन में समाधान न हो तो cms.rbi.org.in पर जाएं।'
        : 'First call 1930 and block compromised cards/UPI. Submit this draft to your bank branch/grievance email and save the ticket number; if unresolved after 30 days, escalate on cms.rbi.org.in.',
      official_portal_url: 'https://cms.rbi.org.in/',
      source_ids: ['SRC-CEN-CYBERCRIME-1930', 'SRC-CEN-RBI-CMS-14448'],
      content: isHindi
        ? `सेवा में,
शाखा प्रबंधक / शिकायत निवारण अधिकारी (GRO),
${sellerOrEmployer}।

दिनांक: ${today}

विषय: अनधिकृत लेनदेन / UPI धोखाधड़ी (राशि: ${amount}, संदर्भ/UTR: ${refNo}) की तुरंत जांच व रिवर्सल हेतु शिकायत।

महोदय/महोदया,

मैं ${applicantName} (पता: ${address}, मोबाइल: ${phone}), आपके बैंक का/की खाताधारक हूँ। दिनांक ${duration} को मेरे खाते से मेरी सहमति के बिना / धोखाधड़ी से ${amount} कट गए हैं।

विवरण: ${summary}
1930 साइबर क्राइम शिकायत संख्या (यदि दर्ज हो): [1930 शिकायत संख्या लिखें]

मेरा अनुरोध है कि कृपया इस संदिग्ध लेनदेन पर तुरंत जांच करें, खाता/कार्ड सुरक्षित करें, और RBI के दिशा-निर्देशों व मेरी शिकायत संख्या के अनुसार कार्यवाही कर मुझे लिखित पावती दें।

हस्ताक्षर: _______________ | नाम: ${applicantName}`
        : `To,
The Branch Manager / Grievance Redressal Officer (GRO),
${sellerOrEmployer}.

Date: ${today}

Subject: Urgent Dispute regarding Unauthorised Transaction / UPI Fraud (Amount: ${amount}, Txn/UTR Ref: ${refNo}).

Sir/Madam,

I, ${applicantName} (Address: ${address}, Phone: ${phone}), hold an account with your bank. On ${duration}, an unauthorised/fraudulent transaction of ${amount} occurred.

Factual details: ${summary}
Cybercrime 1930 Reference (if logged): [ENTER 1930 ACK NO.]

I request immediate logging of this dispute, security freeze on fraudulent destination funds where possible, a written acknowledgment/ticket number, and resolution as per RBI customer protection guidelines.

Signature: _______________ | Name: ${applicantName}`,
    };
  }

  if (draftType === 'departmental_representation') {
    return {
      draft_type: draftType,
      is_draft_only: true,
      title: isHindi ? 'सरकारी विभाग निवेदन / सेवा देरी शिकायत ड्राफ्ट' : 'Departmental Representation / Service Delay Grievance Draft',
      fields_to_confirm: commonConfirmFields,
      submission_instructions: isHindi
        ? '[कोष्ठक] की जानकारी भरें और संबंधित कार्यालय (या यूपी में jansunwai.up.nic.in / 1076, केंद्र में pgportal.gov.in) पर स्वयं जमा करें।'
        : 'Fill every [PLACEHOLDER] and submit yourself to the concerned office or on jansunwai.up.nic.in (UP) / pgportal.gov.in (Central). Haq never submits automatically.',
      official_portal_url: 'https://jansunwai.up.nic.in/',
      source_ids: ['SRC-UP-IGRS-JANSUNWAI-01', 'SRC-UP-EDISTRICT-01'],
      content: isHindi
        ? `सेवा में,
संबंधित अधिकारी,
${sellerOrEmployer}।

दिनांक: ${today}

विषय: लंबित आवेदन / सेवा समस्या (संदर्भ संख्या: ${refNo}) के शीघ्र निस्तारण हेतु निवेदन।

महोदय/महोदया,

निवेदन है कि मैं ${applicantName}, निवासी ${address} (मोबाइल: ${phone}), ने अपनी समस्या / आवेदन (संदर्भ संख्या: ${refNo}) दिनांक ${duration} से संबंधित कार्यालय में प्रस्तुत किया था।

समस्या का तथ्यात्मक विवरण: ${summary}

अतः आपसे अनुरोध है कि कृपया मेरे प्रकरण की जांच कर नियमानुसार शीघ्र समाधान कराने की कृपा करें तथा मुझे आवेदन/शिकायत की पावती संख्या उपलब्ध कराएं।

भवदीय / भवदीया,
नाम: ${applicantName}
पता: ${address}
मोबाइल: ${phone}`
        : `To,
The Concerned Authority,
${sellerOrEmployer}.

Date: ${today}

Subject: Representation regarding pending application / public service issue (Reference No.: ${refNo}).

Respected Sir/Madam,

I, ${applicantName}, residing at ${address} (Phone: ${phone}), submit this representation regarding my matter pending since ${duration} (Reference: ${refNo}).

Factual details: ${summary}

I kindly request you to review the matter under applicable rules, resolve the pending service/grievance, and provide an official acknowledgment or tracking number.

Yours sincerely,
Name: ${applicantName}
Address: ${address}
Phone: ${phone}`,
    };
  }

  // Default: Consumer Complaint / Seller Notice (NCH 1915)
  return {
    draft_type: 'consumer_complaint_nch',
    is_draft_only: true,
    title: isHindi ? 'उपभोक्ता शिकायत / विक्रेता सूचना ड्राफ्ट (NCH 1915)' : 'Consumer Complaint & Seller Request Draft (NCH 1915)',
    fields_to_confirm: [
      ...commonConfirmFields,
      isHindi ? 'दुकान/ब्रांड का पूरा नाम व खरीदी गई राशि (₹)' : 'Shop/brand name and purchase amount paid',
    ],
    submission_instructions: isHindi
      ? '[कोष्ठक] में सही जानकारी भरें। पहले दुकानदार/कंपनी को भेजें; समाधान न होने पर 1915 पर कॉल करें या consumerhelpline.gov.in पर स्वयं दर्ज करें।'
      : 'Fill all [PLACEHOLDERS]. Send to the seller/brand first; if unresolved, call 1915 or submit yourself at consumerhelpline.gov.in.',
    official_portal_url: 'https://consumerhelpline.gov.in/',
    source_ids: ['SRC-CEN-CPA-2019-NCH', 'SRC-CEN-EJAGRITI-COMMISSION'],
    content: isHindi
      ? `दिनांक: ${today}

प्रति,
${sellerOrEmployer}
(एवं राष्ट्रीय उपभोक्ता हेल्पलाइन — consumerhelpline.gov.in संदर्भ हेतु)

विषय: खराब उत्पाद (बिल/रसीद संख्या: ${refNo}) को बदलने या रिफंड के संबंध में शिकायत।

महोदय/महोदया,

मैंने दिनांक ${duration} को आपसे ${amount} में उत्पाद/सेवा खरीदी थी। विवरण: ${summary}

खरीद के बाद से ही उत्पाद में खराबी है और निवेदन करने के बावजूद इसे बदला या पैसा वापस नहीं किया गया है।

अतः उपभोक्ता संरक्षण अधिनियम, 2019 के तहत मेरा अनुरोध है कि कृपया 7 दिनों के भीतर इसे बदलें या मेरी राशि वापस करें। समाधान न होने पर मैं राष्ट्रीय उपभोक्ता हेल्पलाइन (1915) एवं e-Jagriti के माध्यम से जिला उपभोक्ता आयोग में शिकायत दर्ज करूंगा/करूंगी।

संलग्न सबूत (उपलब्धता अनुसार): बिल/रसीद, UPI पेमेंट स्क्रीनशॉट, वारंटी कार्ड, खराबी की फोटो।

उपभोक्ता का नाम: ${applicantName} | पता: ${address} | मोबाइल: ${phone}`
      : `Date: ${today}

To,
${sellerOrEmployer}
(For Seller Notice / National Consumer Helpline — consumerhelpline.gov.in)

Subject: Request for replacement or refund for defective product/service (Invoice/Ref: ${refNo}).

Sir/Madam,

On ${duration}, I purchased a product/service from you for ${amount}. Issue details: ${summary}

The product/service is defective and despite my request, replacement or refund has been refused.

Under the Consumer Protection Act, 2019, I request you to provide a replacement or refund within 7 days. If unresolved, I will register a grievance on the National Consumer Helpline (1915 / consumerhelpline.gov.in) and consider approaching the District Consumer Commission via e-Jagriti.

Supporting records (as available): Bill/receipt, UPI payment screenshot, warranty card, defect photos.

Consumer Name: ${applicantName} | Address: ${address} | Phone: ${phone}`,
  };
}
