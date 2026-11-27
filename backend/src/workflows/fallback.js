// Universal, source-grounded local workflow composer covering Domains A-J and multi-issue queries.
// Every legal claim cites verified IDs from legal-knowledge/sources/*.json.

const SUB_ISSUE_PLAYBOOKS = {
  domestic_violence: {
    domain: 'family_safety',
    title_hi: 'घरेलू हिंसा व महिला सुरक्षा',
    title_en: 'Domestic Violence & Women’s Safety',
    route_hi: '181 / 1090 / वन स्टॉप सेंटर (सखी) + PWDVA 2005 + मुफ्त DLSA',
    route_en: '181 / 1090 / One Stop Centre + PWDVA 2005 + Free DLSA Legal Aid',
    source_ids_up: ['SRC-CEN-PWDVA-2005-S3-S12', 'SRC-CEN-WCD-OSC-181', 'SRC-UP-WOMEN-1090-OSC', 'SRC-CEN-BNSS-2023-S173', 'SRC-UP-SLSA-DLSA-LKO'],
    source_ids_cen: ['SRC-CEN-PWDVA-2005-S3-S12', 'SRC-CEN-WCD-OSC-181', 'SRC-CEN-BNSS-2023-S173', 'SRC-CEN-NALSA-TELELAW'],
    right_hi: 'PWDVA 2005 के तहत शारीरिक, मानसिक व आर्थिक हिंसा के विरुद्ध सुरक्षा आदेश, निवास अधिकार व भरण-पोषण मांगा जा सकता है।',
    right_en: 'PWDVA 2005 covers physical, emotional, and economic abuse with civil protection, residence, and monetary reliefs.',
    step_hi: {
      title: '181 / वन स्टॉप सेंटर (सखी) और प्रोटेक्शन ऑफिसर से जुड़ें',
      action: 'गोपनीय काउंसलिंग, शेल्टर, मेडिकल मदद और DIR के लिए 181 (या यूपी में 1090) पर कॉल करें। तुरंत खतरे में 112 बुलाएं।',
      where: 'फोन 181 / 1090 / 112 या वन स्टॉप सेंटर, लखनऊ',
      what_to_say: '“मुझे घरेलू हिंसा से सुरक्षित सहायता, सखी केंद्र और प्रोटेक्शन ऑफिसर से मार्गदर्शन चाहिए।”',
      docs: ['अभी कोई कागज़ अनिवार्य नहीं; सुरक्षित हो तो मेडिकल पर्ची/तारीखें संभालें'],
      next: 'काउंसलर बिना दबाव डाले सुरक्षित विकल्प व कानूनी सहायता (DLSA) समझाते हैं।',
      esc: 'सीधे जिला न्यायालय स्थित DLSA (15100) या पुलिस थाने के महिला हेल्प डेस्क जाएं।',
    },
    step_en: {
      title: 'Connect with Women Helpline 181 / One Stop Centre / Protection Officer',
      action: 'Call 181 (or 1090 in UP) for confidential counselling, shelter, medical aid, and DIR help. Call 112 in active danger.',
      where: 'Phone 181 / 1090 / 112 or One Stop Centre (Sakhi), Lucknow',
      what_to_say: '"I need safe support, One Stop Centre guidance, and contact with a Protection Officer."',
      docs: ['No document is mandatory for urgent help; keep medical notes if safe'],
      next: 'Counsellors explain options calmly without forcing confrontation.',
      esc: 'Visit DLSA (15100) or the Women Help Desk at a police station.',
    },
    drafts: [],
    recommendHuman: true,
  },
  family_maintenance: {
    domain: 'family_safety',
    title_hi: 'भरण-पोषण / गुजारा भत्ता (BNSS धारा 144)',
    title_en: 'Maintenance & Financial Support (BNSS s.144)',
    route_hi: 'BNSS धारा 144 भरण-पोषण आवेदन + DLSA मुफ्त वकील',
    route_en: 'BNSS Section 144 Maintenance Application + Free DLSA Legal Aid',
    source_ids_up: ['SRC-CEN-BNSS-2023-S144', 'SRC-UP-SLSA-DLSA-LKO', 'SRC-CEN-NALSA-TELELAW'],
    source_ids_cen: ['SRC-CEN-BNSS-2023-S144', 'SRC-CEN-NALSA-TELELAW'],
    right_hi: 'BNSS 2023 की धारा 144 (पुरानी CrPC 125) के तहत पत्नी, बच्चे और माता-पिता पर्याप्त साधन वाले परिजन से मासिक भरण-पोषण मांग सकते हैं।',
    right_en: 'Under BNSS 2023 Section 144 (replaced CrPC 125), a wife, child, or parent unable to maintain themselves may seek monthly maintenance.',
    step_hi: {
      title: 'मुफ्त कानूनी सहायता (DLSA / 15100) से भरण-पोषण आवेदन तैयार करें',
      action: 'परिवार न्यायालय / प्रथम श्रेणी मजिस्ट्रेट के समक्ष BNSS धारा 144 के तहत अंतरिम व मासिक भरण-पोषण हेतु अर्ज़ी की सलाह लें।',
      where: 'DLSA कार्यालय (लखनऊ जिला न्यायालय परिसर) या हेल्पलाइन 15100 / Tele-Law (CSC)',
      what_to_say: '“मुझे BNSS धारा 144 के तहत परिवार भरण-पोषण आवेदन के लिए मुफ्त कानूनी सहायता चाहिए।”',
      docs: ['विवाह/संबंध प्रमाण या बच्चे का जन्म प्रमाण (यदि हो)', 'अपनी व विपक्षी की आय/खर्च का विवरण (आय हलफनामा नियम लागू)'],
      next: 'कोर्ट दोनों पक्षों के आय विवरण देखकर अंतरिम व अंतिम भरण-पोषण तय करता है।',
      esc: 'आर्थिक या घरेलू प्रताड़ना होने पर 181 पर भी परामर्श लें।',
    },
    step_en: {
      title: 'Seek Free Legal Aid (DLSA / 15100) for a Maintenance Petition',
      action: 'Consult a free DLSA panel advocate on filing under BNSS Section 144 (and interim maintenance) before the Family Court / Magistrate.',
      where: 'DLSA (Lucknow District Court premises), Helpline 15100, or Tele-Law (CSC)',
      what_to_say: '"I need free legal aid to understand filing a maintenance petition under BNSS Section 144."',
      docs: ['Marriage/relationship proof if available', 'Basic details of household income, expenses, and dependents'],
      next: 'The court evaluates financial disclosures from both sides before passing orders.',
      esc: 'Call 181 if economic deprivation is accompanied by domestic abuse.',
    },
    drafts: [],
    recommendHuman: true,
  },
  child_safety: {
    domain: 'family_safety',
    title_hi: 'बाल संरक्षण व सुरक्षा (1098)',
    title_en: 'Child Protection & Welfare (1098)',
    route_hi: 'चाइल्ड हेल्पलाइन 1098 + 112 + जिला बाल कल्याण समिति (CWC)',
    route_en: 'Child Helpline 1098 + 112 + District Child Welfare Committee (CWC)',
    source_ids_up: ['SRC-CEN-CHILDLINE-1098', 'SRC-CEN-ERSS-112'],
    source_ids_cen: ['SRC-CEN-CHILDLINE-1098', 'SRC-CEN-ERSS-112'],
    right_hi: 'बच्चों के शोषण, बाल श्रम, बाल विवाह या गुमशुदगी में 24x7 चाइल्ड हेल्पलाइन 1098 और बाल कल्याण समिति (CWC) संरक्षण देते हैं।',
    right_en: 'Child Helpline 1098 and District CWCs provide 24x7 protection against abuse, missing child crises, child labour, and child marriage.',
    step_hi: {
      title: 'तुरंत 1098 (चाइल्ड हेल्पलाइन) या 112 पर सूचना दें',
      action: 'बच्चे की सुरक्षा स्थिति, स्थान और पहचान की जानकारी 1098 पर साझा करें।',
      where: 'फोन 1098 / 112 / नजदीकी पुलिस थाना / जिला बाल कल्याण समिति (CWC)',
      what_to_say: '“एक बच्चे की सुरक्षा को खतरा है / बच्चा संकट में है। कृपया तुरंत बाल संरक्षण टीम भेजें।”',
      docs: ['कोई कागज़ अनिवार्य नहीं; स्थान व घटना का विवरण दें'],
      next: 'रेस्क्यू टीम, पुलिस और CWC बच्चे की सुरक्षा व देखभाल की व्यवस्था करते हैं।',
      esc: 'सीधे पुलिस अधीक्षक / जिला बाल संरक्षण इकाई (DCPU) को सूचित करें।',
    },
    step_en: {
      title: 'Call 1098 (Child Helpline) or 112 Immediately',
      action: 'Share the child’s location and safety concern with 1098 or 112 right away.',
      where: 'Phone 1098 / 112 / nearest Police Station / District CWC',
      what_to_say: '"A child is in distress / unsafe. Please send child protection assistance."',
      docs: ['No document is mandatory; share exact location and facts'],
      next: 'Outreach staff, police, and CWC coordinate rescue and care.',
      esc: 'Contact District Child Protection Unit (DCPU) or SP office.',
    },
    drafts: ['police_complaint_draft'],
    recommendHuman: true,
  },
  elderly_care: {
    domain: 'family_safety',
    title_hi: 'वरिष्ठ नागरिक देखभाल व भरण-पोषण (14567)',
    title_en: 'Senior Citizen Care & Maintenance (14567)',
    route_hi: 'एल्डर लाइन 14567 + SDM भरण-पोषण अधिकरण (Senior Citizens Act 2007)',
    route_en: 'Elder Line 14567 + SDM Maintenance Tribunal (Senior Citizens Act 2007)',
    source_ids_up: ['SRC-CEN-ELDERLINE-14567', 'SRC-UP-SLSA-DLSA-LKO'],
    source_ids_cen: ['SRC-CEN-ELDERLINE-14567', 'SRC-CEN-NALSA-TELELAW'],
    right_hi: 'माता-पिता व वरिष्ठ नागरिक भरण-पोषण अधिनियम 2007 के तहत बुजुर्ग SDM अधिकरण से भरण-पोषण और धारा 23 के तहत शर्त तोड़ने पर संपत्ति वापसी मांग सकते हैं।',
    right_en: 'Under the Senior Citizens Act 2007, elderly parents may apply to the SDM Maintenance Tribunal for maintenance or Section 23 relief.',
    step_hi: {
      title: 'एल्डर लाइन 14567 पर कॉल करें और SDM अधिकरण विकल्प समझें',
      action: '14567 (सुबह 8 से रात 8) पर परामर्श व मध्यस्थता सहायता लें; आवश्यकता पर SDM कोर्ट में आवेदन दें।',
      where: 'फोन 14567, तहसील/SDM भरण-पोषण अधिकरण, या DLSA (15100)',
      what_to_say: '“मैं वरिष्ठ नागरिक हूँ, मुझे भरण-पोषण/उपेक्षा की समस्या है और SDM अधिकरण प्रक्रिया की मदद चाहिए।”',
      docs: ['आयु/पहचान प्रमाण, संपत्ति/गिफ्ट डीड कागज़ (यदि धारा 23 लागू हो)'],
      next: 'अधिकरण मध्यस्थता व सुनवाई के बाद नियमानुसार आदेश दे सकता है।',
      esc: 'तुरंत शारीरिक खतरे में 112 पर कॉल करें और DLSA (15100) से मुफ्त वकील लें।',
    },
    step_en: {
      title: 'Call Elder Line 14567 & Consult SDM Maintenance Tribunal / DLSA',
      action: 'Speak with Elder Line (14567, 8 AM–8 PM) for mediation/guidance or apply to the SDM Maintenance Tribunal.',
      where: 'Phone 14567, SDM Tribunal, or DLSA (15100)',
      what_to_say: '"I am a senior citizen seeking maintenance / protection under the Senior Citizens Act, 2007."',
      docs: ['Age/ID proof, transfer/gift deed if claiming Section 23 relief'],
      next: 'The Tribunal considers conciliation and evidence before issuing orders.',
      esc: 'Call 112 for immediate threats or 15100 (NALSA) for free legal aid.',
    },
    drafts: ['departmental_representation'],
    recommendHuman: true,
  },
  cyber_upi_fraud: {
    domain: 'police_criminal',
    title_hi: 'UPI / साइबर धोखाधड़ी शिकायत (1930)',
    title_en: 'Cyber / UPI Fraud Reporting (1930)',
    route_hi: 'तुरंत 1930 कॉल + cybercrime.gov.in + बैंक विवाद सूचना',
    route_en: 'Immediate 1930 Call + cybercrime.gov.in + Written Bank Dispute',
    source_ids_up: ['SRC-CEN-CYBERCRIME-1930', 'SRC-CEN-RBI-CMS-14448'],
    source_ids_cen: ['SRC-CEN-CYBERCRIME-1930', 'SRC-CEN-RBI-CMS-14448'],
    right_hi: 'तुरंत 1930 पर रिपोर्ट करने से बैंकों को संदिग्ध लेनदेन पर होल्ड लगाने में मदद मिलती है; नया OTP कभी साझा न करें।',
    right_en: 'Immediate reporting on 1930 alerts I4C/banks to attempt holding fraudulent funds. Never share OTPs or remote-access apps.',
    step_hi: {
      title: 'तुरंत 1930 पर कॉल करें और cybercrime.gov.in पर रिपोर्ट दर्ज करें',
      action: 'लेनदेन संख्या (UTR), समय, राशि और ठग का नंबर/UPI ID बताकर 1930 टिकट नंबर लें।',
      where: 'हेल्पलाइन 1930 और cybercrime.gov.in',
      what_to_say: '“मेरे खाते से तुरंत UPI/ऑनलाइन ठगी हुई है, कृपया ट्रांजेक्शन होल्ड कराने के लिए 1930 रिपोर्ट दर्ज करें।”',
      docs: ['UTR / ट्रांजेक्शन ID, बैंक SMS/स्क्रीनशॉट, तारीख और समय'],
      next: 'रिपोर्ट बैंकों के नोडल डेस्क तक जाती है; राशि वापसी फंड बचे होने और जांच पर निर्भर करती है।',
      esc: 'बैंक को भी तुरंत लिखित शिकायत दें (बैंक ड्राफ्ट तैयार कर सकते हैं) और 30 दिन बाद RBI CMS देखें।',
    },
    step_en: {
      title: 'Call 1930 Immediately & Log on cybercrime.gov.in',
      action: 'Provide UTR/transaction ID, amount, timestamp, and fraudster UPI/phone to obtain a 1930 acknowledgment number.',
      where: 'Helpline 1930 & cybercrime.gov.in',
      what_to_say: '"Unauthorised UPI/online fraud just occurred on my account. Please log an urgent 1930 report."',
      docs: ['UTR / transaction reference, SMS/app screenshot, exact timestamp'],
      next: 'Alerts route to linked banks/payment apps; recovery depends on fund availability and cannot be guaranteed.',
      esc: 'Notify your bank in writing immediately and escalate unresolved claims to RBI CMS after 30 days.',
    },
    drafts: ['bank_upi_fraud_dispute', 'police_complaint_draft'],
    recommendHuman: false,
  },
  lost_documents: {
    domain: 'police_criminal',
    title_hi: 'खोए दस्तावेज़ / गुमशुदगी रिपोर्ट',
    title_en: 'Lost Document / Missing Article Report',
    route_hi: 'UP Police नागरिक सेवा (UPCOP) गुमशुदगी रिपोर्ट',
    route_en: 'UP Police Citizen Service (Lost Article Report)',
    source_ids_up: ['SRC-UP-POLICE-UPCOP-01', 'SRC-CEN-BNSS-2023-S173'],
    source_ids_cen: ['SRC-CEN-BNSS-2023-S173'],
    right_hi: 'कागज़ात या मोबाइल गुम होने पर ऑनलाइन या थाने की गुमशुदगी रिपोर्ट से डुप्लीकेट दस्तावेज़ बनवाने में मदद मिलती है।',
    right_en: 'A Lost Article Report helps apply for duplicate official documents or SIM/phone replacement.',
    step_hi: {
      title: 'खोए दस्तावेज़ की ऑनलाइन या थाना रिपोर्ट दर्ज करें',
      action: 'यूपी में uppolice.gov.in (UPCOP) या नजदीकी जन सेवा केंद्र से Lost Article Report दर्ज करें; चोरी होने पर थाना रिपोर्ट (BNSS s.173) दें।',
      where: 'uppolice.gov.in / CSC / नज़दीकी पुलिस थाना',
      what_to_say: '“मेरा दस्तावेज़/सामान खो गया है, मुझे डुप्लीकेट बनवाने के लिए गुमशुदगी रिपोर्ट (पावती) चाहिए।”',
      docs: ['खोए कागज़ का नाम/नंबर (यदि याद हो), पहचान पत्र'],
      next: 'डिजिटल रिपोर्ट मिलने के बाद संबंधित विभाग से डुप्लीकेट कॉपी के लिए आवेदन करें।',
      esc: 'थाना सहायता न करे तो पुलिस हेल्पलाइन या SP कार्यालय में लिखित सूचना दें।',
    },
    step_en: {
      title: 'File a Lost Article Report (or Police Complaint if Stolen)',
      action: 'In UP, log a Lost Article Report via uppolice.gov.in (UPCOP) or a CSC; if stolen, report at a police station under BNSS s.173.',
      where: 'uppolice.gov.in / CSC / Nearest Police Station',
      what_to_say: '"I lost my document/item and need an official Lost Article acknowledgment to apply for a duplicate."',
      docs: ['Document details/number if known, valid ID'],
      next: 'Use the signed/digital report to request duplicate issuance from the issuing authority.',
      esc: 'Follow BNSS s.173(4) escalation if a cognizable theft report is refused.',
    },
    drafts: ['police_complaint_draft'],
    recommendHuman: false,
  },
  police_fir: {
    domain: 'police_criminal',
    title_hi: 'पुलिस शिकायत व FIR प्रक्रिया (BNSS 2023 धारा 173)',
    title_en: 'Police Complaint & FIR Procedure (BNSS 2023 s.173)',
    route_hi: 'थाना लिखित सूचना (Zero FIR / e-FIR) + मुफ्त FIR कॉपी + SP/मजिस्ट्रेट उपाय',
    route_en: 'Police Station Written Report (Zero FIR / e-FIR) + Free Copy + SP/Magistrate Remedy',
    source_ids_up: ['SRC-CEN-BNSS-2023-S173', 'SRC-UP-POLICE-UPCOP-01', 'SRC-UP-SLSA-DLSA-LKO'],
    source_ids_cen: ['SRC-CEN-BNSS-2023-S173', 'SRC-CEN-NALSA-TELELAW'],
    right_hi: 'BNSS 2023 धारा 173 के तहत किसी भी थाने में Zero FIR हो सकती है, e-FIR पर 3 दिन में हस्ताक्षर ज़रूरी हैं, और FIR की मुफ्त कॉपी तुरंत मिलनी चाहिए।',
    right_en: 'BNSS 2023 s.173 guarantees Zero FIR across jurisdictions, 3-day signing for e-FIR, free FIR copy, and SP/Magistrate escalation on refusal.',
    step_hi: {
      title: 'थाने में तथ्यात्मक लिखित सूचना दें व रिसीविंग लें',
      action: 'सत्य घटना का समय, स्थान और विवरण लिखकर दो कॉपी में थाने दें; एक कॉपी पर मोहर व तारीख लें।',
      where: 'नज़दीकी पुलिस थाना (Zero FIR लागू) या UP 112',
      what_to_say: '“मेरी लिखित शिकायत दर्ज कर पावती दें और FIR होने पर BNSS धारा 173(2) के तहत मुफ्त प्रति दें।”',
      docs: ['घटना विवरण, उपलब्ध सबूत या मेडिकल रिपोर्ट (MLC)'],
      next: 'पुलिस कानून के अनुसार जांच या FIR पर निर्णय लेती है।',
      esc: 'मना करने पर BNSS धारा 173(4) के तहत डाक से SP को भेजें और DLSA (15100) से सलाह लें।',
    },
    step_en: {
      title: 'Submit Factual Written Complaint at Nearest Station & Take Receipt',
      action: 'Take two copies of factual dates/location/events; obtain a dated receiving stamp and free FIR copy if registered.',
      where: 'Nearest Police Station (Zero FIR applies) or 112',
      what_to_say: '"Please record this complaint, give a receiving acknowledgment, and provide a free FIR copy under BNSS s.173(2)."',
      docs: ['Written facts, available evidence, or medical report if injured'],
      next: 'Police determine cognizable offence and investigation steps under BNSS.',
      esc: 'On refusal, send written substance by post to SP under BNSS s.173(4) and consult DLSA (15100).',
    },
    drafts: ['police_complaint_draft'],
    recommendHuman: true,
  },
  pension_stopped: {
    domain: 'schemes_benefits',
    title_hi: 'रुकी हुई सरकारी पेंशन (ग्रेवांस बनाम RTI)',
    title_en: 'Stopped Government Pension (Grievance vs RTI)',
    route_hi: 'यूपी जनसुनवाई 1076 / SSPY (या केंद्रीय CPGRAMS) पहले; RTI केवल रिकॉर्ड के लिए',
    route_en: 'UP Jan Sunwai 1076 / SSPY (or Central CPGRAMS) First; RTI for Records',
    source_ids_up: ['SRC-UP-SSPY-PENSION-01', 'SRC-UP-IGRS-JANSUNWAI-01', 'SRC-UP-RTI-ONLINE-01'],
    source_ids_cen: ['SRC-CEN-CPGRAMS-GRIEVANCE', 'SRC-CEN-RTI-2005-S6'],
    right_hi: 'पेंशन चालू कराने के लिए शिकायत (Grievance) करें; फाइल कहां अटकी है यह लिखित जानने के लिए अलग से RTI लगाई जाती है।',
    right_en: 'File a Grievance to resolve/restore pension; use RTI separately only to request official file reasons.',
    step_hi: {
      title: 'पोर्टल स्थिति जांचकर जनसुनवाई (1076) या CPGRAMS पर शिकायत दें',
      action: 'यूपी पेंशन में sspy-up.gov.in पर e-KYC/DBT जांचें व jansunwai.up.nic.in / 1076 पर शिकायत दर्ज करें। केंद्रीय पेंशन में pgportal.gov.in देखें।',
      where: 'sspy-up.gov.in / jansunwai.up.nic.in / CSC / pgportal.gov.in',
      what_to_say: '“मेरी पेंशन कई माह से रुकी है; कृपया e-KYC/DBT जांचकर भुगतान चालू कराएं और ट्रैकिंग नंबर दें।”',
      docs: ['पेंशन रजिस्ट्रेशन / PPO नंबर, बैंक पासबुक'],
      next: 'संबंधित अधिकारी पोर्टल पर जांच रिपोर्ट दर्ज करता है।',
      esc: 'लिखित कारण न मिले तो UP RTI (rtionline.up.gov.in) या Central RTI (rtionline.gov.in) लगाएं।',
    },
    step_en: {
      title: 'Check Pension e-KYC/DBT & Lodge Grievance (Jan Sunwai / CPGRAMS)',
      action: 'For UP pension check sspy-up.gov.in and file on jansunwai.up.nic.in / 1076; for Central pension file on pgportal.gov.in.',
      where: 'sspy-up.gov.in / jansunwai.up.nic.in / CSC / pgportal.gov.in',
      what_to_say: '"My pension has stopped; please verify e-KYC/DBT records and give me a grievance tracking number."',
      docs: ['Pension Reg / PPO number, bank passbook'],
      next: 'The assigned officer uploads a disposal report on the portal.',
      esc: 'File RTI on rtionline.up.gov.in (UP) or rtionline.gov.in (Central) for written file notes.',
    },
    drafts: ['up_pension_grievance', 'up_rti_status'],
    recommendHuman: false,
  },
  ration_card: {
    domain: 'schemes_benefits',
    title_hi: 'राशन कार्ड व कोटेदार शिकायत (UP FCS)',
    title_en: 'Ration Card & Fair Price Shop Grievance (UP FCS)',
    route_hi: 'fcs.up.gov.in सूची जांच + DSO कार्यालय + जनसुनवाई 1076',
    route_en: 'fcs.up.gov.in Check + District Supply Officer (DSO) + Jan Sunwai 1076',
    source_ids_up: ['SRC-UP-FCS-RATION-01', 'SRC-UP-IGRS-JANSUNWAI-01'],
    source_ids_cen: ['SRC-CEN-CPGRAMS-GRIEVANCE'],
    right_hi: 'NFSA के तहत पात्र परिवारों को राशन व शिकायत निवारण का अधिकार है; नाम जुड़वाने/सुधार या कोटेदार विवाद पर जिला पूर्ति अधिकारी (DSO) कार्यवाही करते हैं।',
    right_en: 'Eligible NFSA families can check ration units on fcs.up.gov.in and complain against ration denials to the DSO / 1076.',
    step_hi: {
      title: 'fcs.up.gov.in पर यूनिट जांचें और DSO / जनसुनवाई 1076 पर शिकायत दें',
      action: 'CSC से राशन कार्ड पात्रता/यूनिट अपडेट की रसीद लें और राशन न मिलने पर 1076 या DSO को शिकायत करें।',
      where: 'fcs.up.gov.in / जन सेवा केंद्र (CSC) / जिला पूर्ति अधिकारी (DSO)',
      what_to_say: '“मेरा राशन कार्ड/यूनिट लंबित है या कोटेदार पूरा राशन नहीं दे रहा, कृपया मेरी शिकायत दर्ज करें।”',
      docs: ['राशन कार्ड संख्या, आवेदन रसीद, परिवार के सदस्यों के आधार संदर्भ'],
      next: 'खाद्य एवं रसद विभाग जांच कर यूनिट या कोटेदार पर निर्णय लेता है।',
      esc: 'जनसुनवाई (jansunwai.up.nic.in) पर असंतुष्ट फीडबैक देकर उच्च अधिकारी को भेजें।',
    },
    step_en: {
      title: 'Check Ration Status on fcs.up.gov.in & Escalate to DSO / 1076',
      action: 'Check unit/e-KYC status via CSC or fcs.up.gov.in and report refusals to DSO or UP CM Helpline 1076.',
      where: 'fcs.up.gov.in / CSC / District Supply Officer (DSO)',
      what_to_say: '"My ration card/unit update is pending or full ration is denied; please register my grievance."',
      docs: ['Ration card number, CSC acknowledgment slip'],
      next: 'Supply Inspector / DSO verifies eligibility and shop stock records.',
      esc: 'Escalate closed grievances via Unsatisfied feedback on Jan Sunwai.',
    },
    drafts: ['departmental_representation'],
    recommendHuman: false,
  },
  aadhaar_service: {
    domain: 'schemes_benefits',
    title_hi: 'आधार सुधार व सेवा शिकायत (UIDAI 1947)',
    title_en: 'Aadhaar Update & UIDAI Grievance (1947)',
    route_hi: 'UIDAI हेल्पलाइन 1947 + myaadhaar.uidai.gov.in',
    route_en: 'UIDAI Helpline 1947 + myaadhaar.uidai.gov.in',
    source_ids_up: ['SRC-CEN-UIDAI-1947'],
    source_ids_cen: ['SRC-CEN-UIDAI-1947'],
    right_hi: '28-अंकीय नामांकन/SRN पर्ची से आप 1947 पर कॉल करके आधार अपडेट अटकने या केंद्र द्वारा अधिक शुल्क मांगने की शिकायत कर सकते हैं।',
    right_en: 'Using your 28-digit Enrolment/SRN slip, call 1947 or file online for stuck Aadhaar updates or overcharging.',
    step_hi: {
      title: '1947 पर कॉल करें या uidai.gov.in पर SRN शिकायत दर्ज करें',
      action: 'अपनी अपडेट रसीद (SRN) के साथ 1947 पर स्थिति पूछें और देरी होने पर शिकायत संख्या लें।',
      where: 'फोन 1947 / uidai.gov.in / अधिकृत आधार सेवा केंद्र',
      what_to_say: '“मेरा आधार अपडेट (SRN ___) अटका हुआ है; कृपया इसका कारण व समाधान शिकायत दर्ज करें।”',
      docs: ['आधार अपडेट रसीद (SRN/EID), सहायक पहचान/पता दस्तावेज़'],
      next: 'UIDAI बैकएंड जांच कर अपडेट स्वीकार या सुधार का कारण बताता है।',
      esc: 'केंद्रीय पोर्टल CPGRAMS (pgportal.gov.in) पर UIDAI के अंतर्गत शिकायत दर्ज करें।',
    },
    step_en: {
      title: 'Call 1947 or Log Grievance at uidai.gov.in with SRN',
      action: 'Check your 28-digit SRN/EID status via 1947 and request a complaint ticket for delays or centre issues.',
      where: 'Phone 1947 / uidai.gov.in / Authorised Aadhaar Seva Kendra',
      what_to_say: '"My Aadhaar update (SRN ___) is stuck; please check the hold reason and log a complaint."',
      docs: ['Enrolment/Update receipt (SRN), valid supporting PoI/PoA document'],
      next: 'UIDAI reviews verification logs and updates portal status.',
      esc: 'Escalate unresolved cases under UIDAI on CPGRAMS (pgportal.gov.in).',
    },
    drafts: ['departmental_representation'],
    recommendHuman: false,
  },
  farmer_housing_scheme: {
    domain: 'schemes_benefits',
    title_hi: 'पीएम-किसान / आवास योजना (PMAY) लाभ देरी',
    title_en: 'PM-KISAN / Housing Scheme (PMAY) Delay',
    route_hi: 'योजना स्टेटस (pmkisan.gov.in / ब्लॉक) + जनसुनवाई 1076 / CPGRAMS',
    route_en: 'Scheme Status Check + Jan Sunwai 1076 / CPGRAMS',
    source_ids_up: ['SRC-CEN-PMKISAN-PMAY', 'SRC-UP-IGRS-JANSUNWAI-01', 'SRC-CEN-CPGRAMS-GRIEVANCE'],
    source_ids_cen: ['SRC-CEN-PMKISAN-PMAY', 'SRC-CEN-CPGRAMS-GRIEVANCE'],
    right_hi: 'PM-KISAN किस्त अक्सर लैंड सीडिंग, e-KYC या बैंक NPCI मैपिंग के कारण रुकती है; इसकी जांच के बाद शिकायत दर्ज की जा सकती है।',
    right_en: 'PM-KISAN instalments often pause due to land seeding, e-KYC, or NPCI bank seeding; once checked, grievances can be filed.',
    step_hi: {
      title: 'CSC / कृषि व ब्लॉक कार्यालय में लैंड सीडिंग और DBT स्थिति जांचें',
      action: 'pmkisan.gov.in पर Beneficiary Status देखें और कमी ठीक कराकर 1076 या CPGRAMS पर शिकायत दें।',
      where: 'pmkisan.gov.in / CSC / तहसील कृषि कार्यालय / ब्लॉक (PMAY हेतु)',
      what_to_say: '“मेरी पीएम-किसान / आवास योजना किस्त रुकी है; कृपया लैंड सीडिंग और बैंक DBT स्थिति चेक करें।”',
      docs: ['पंजीकरण संख्या, खतौनी की नकल, बैंक पासबुक'],
      next: 'सत्यापन पूरा होने के बाद अगली पात्र किस्त प्रक्रिया में आती है।',
      esc: 'यूपी में जनसुनवाई (1076) या केंद्र में pgportal.gov.in पर शिकायत दर्ज करें।',
    },
    step_en: {
      title: 'Verify Land Seeding & DBT Status, Then Escalate via 1076 / CPGRAMS',
      action: 'Check status at pmkisan.gov.in or block office (for PMAY), fix KYC/land seeding, and log a grievance.',
      where: 'pmkisan.gov.in / CSC / Tehsil Agriculture or Block Office',
      what_to_say: '"My PM-KISAN / PMAY instalment has paused; please check land seeding and bank DBT status."',
      docs: ['Beneficiary registration ID, Khatauni extract, bank passbook'],
      next: 'Department updates verification status for subsequent release cycles.',
      esc: 'Escalate on jansunwai.up.nic.in (1076) or pgportal.gov.in.',
    },
    drafts: ['departmental_representation'],
    recommendHuman: false,
  },
  unpaid_salary: {
    domain: 'employment_labour',
    title_hi: 'बकाया वेतन / मजदूरी वसूली',
    title_en: 'Unpaid Salary / Withheld Wages',
    route_hi: 'यूपी श्रम विभाग (uplabour.gov.in) / सहायक श्रम आयुक्त / केंद्रीय SAMADHAN',
    route_en: 'UP Labour Dept / Assistant Labour Commissioner / Central SAMADHAN',
    source_ids_up: ['SRC-CEN-SAMADHAN-LABOUR', 'SRC-UP-LABOUR-01', 'SRC-UP-IGRS-JANSUNWAI-01'],
    source_ids_cen: ['SRC-CEN-SAMADHAN-LABOUR'],
    right_hi: 'काम किए गए दिनों का वेतन रोकना वेतन भुगतान/न्यूनतम मजदूरी कानूनों के विरुद्ध हो सकता है; श्रम आयुक्त के समक्ष समझौता (conciliation) व क्लेम दायर किया जा सकता है।',
    right_en: 'Withholding earned salary or paying below minimum wage can be challenged before the Labour Commissioner via conciliation/wage claims.',
    step_hi: {
      title: 'वेतन मांग का लिखित प्रमाण भेजें और श्रम आयुक्त में शिकायत दर्ज करें',
      action: 'काम करने के सबूत (सैलरी स्लिप, बैंक एंट्री, WhatsApp/ईमेल) संभालें; नियोक्ता को शांत लिखित रिमाइंडर भेजकर सहायक श्रम आयुक्त (यूपी में uplabour.gov.in, केंद्रीय में samadhan.labour.gov.in) में शिकायत दें।',
      where: 'क्षेत्रीय सहायक श्रम आयुक्त कार्यालय (लखनऊ) / uplabour.gov.in / samadhan.labour.gov.in',
      what_to_say: '“मैंने [संस्थान] में कार्य किया है और मेरा ___ महीने का वेतन बकाया है। कृपया श्रम कानून के तहत समझौता व भुगतान कार्यवाही करें।”',
      docs: ['नियुक्ति पत्र या ID कार्ड, पिछले वेतन का बैंक स्टेटमेंट, हाज़िरी/चैट प्रमाण'],
      next: 'श्रम अधिकारी नियोक्ता को नोटिस भेजकर समझौता बैठक (conciliation) बुलाते हैं।',
      esc: 'फैक्ट्री/दुकान अधिनियम के तहत दावा न सुलझने पर श्रम न्यायालय और DLSA (15100) से मदद लें।',
    },
    step_en: {
      title: 'Preserve Work Proofs & File a Wage Claim Before the Labour Commissioner',
      action: 'Collect salary slips/bank transfers/work chats, send a polite written demand, and file with the Assistant Labour Commissioner (uplabour.gov.in for UP private jobs, samadhan.labour.gov.in for Central sphere).',
      where: 'Regional Assistant Labour Commissioner Office (Lucknow) / uplabour.gov.in / samadhan.labour.gov.in',
      what_to_say: '"I worked for [Employer] and my salary for ___ months is unpaid. Please initiate conciliation and wage recovery."',
      docs: ['Offer/ID card (if any), bank statements of past pay, attendance or work messages'],
      next: 'The Labour Officer issues notice to the employer for conciliation.',
      esc: 'Escalate via Jan Sunwai (1076) or consult DLSA (15100) for Labour Court filing.',
    },
    drafts: ['labour_unpaid_wages_complaint'],
    recommendHuman: false,
  },
  wrongful_termination_threat: {
    domain: 'employment_labour',
    title_hi: 'वेतन मांगने पर नौकरी से निकालने की धमकी / अनुचित बर्खास्तगी',
    title_en: 'Job Termination Threat / Retaliatory Dismissal',
    route_hi: 'बदले की कार्रवाई व बर्खास्तगी सुरक्षा शिकायत (श्रम आयुक्त / UP Labour)',
    route_en: 'Employment Security & Retaliatory Dismissal Claim (Labour Commissioner)',
    source_ids_up: ['SRC-CEN-SAMADHAN-LABOUR', 'SRC-UP-LABOUR-01', 'SRC-UP-SLSA-DLSA-LKO'],
    source_ids_cen: ['SRC-CEN-SAMADHAN-LABOUR', 'SRC-CEN-NALSA-TELELAW'],
    right_hi: 'बकाया वेतन मांगने पर बिना उचित कारण या नोटिस के नौकरी से हटाने या धमकी देने के विरुद्ध भी श्रम विभाग (औद्योगिक विवाद / UP दुकान व वाणिज्य अधिनियम) में विवाद उठाया जा सकता है।',
    right_en: 'Threatening dismissal or firing an employee for demanding earned wages can be raised separately before the Labour Commissioner alongside wage recovery.',
    step_hi: {
      title: 'धमकी या हटाने के संदेश सुरक्षित करें और अलग विवाद बिंदु के रूप में दर्ज करें',
      action: 'किसी लिखित धमकी, ईमेल, गेट पर रोके जाने या बर्खास्तगी संदेश को सेव करें और इस्तीफा दबाव में न लिखें; श्रम विभाग के आवेदन में वेतन और नौकरी सुरक्षा दोनों मुद्दे स्पष्ट लिखें।',
      where: 'सहायक श्रम आयुक्त कार्यालय (लखनऊ) / uplabour.gov.in / samadhan.labour.gov.in / DLSA (15100)',
      what_to_say: '“वेतन मांगने पर मुझे नौकरी से निकालने की धमकी दी गई है / बिना नोटिस हटाया गया है। कृपया इसे अनुचित सेवा समाप्ति विवाद के रूप में दर्ज करें।”',
      docs: ['नियुक्ति शर्तें/कॉल रिकॉर्डिंग या संदेश, किसी भी टर्मिनेशन नोटिस की कॉपी'],
      next: 'श्रम अधिकारी वेतन और सेवा शर्तों दोनों पर नियोक्ता से जवाब तलब करते हैं (परिणाम सबूतों व कर्मचारी श्रेणी पर निर्भर होता है)।',
      esc: 'कॉन्ट्रैक्ट और श्रेणी की जांच के लिए DLSA (15100) या Tele-Law वकील से परामर्श लें।',
    },
    step_en: {
      title: 'Document Termination Threats Separately & Do Not Sign Forced Resignation',
      action: 'Save threat messages/emails or gate-entry denials, avoid signing forced resignation letters, and raise retaliatory termination alongside unpaid wages before the Labour Commissioner.',
      where: 'Assistant Labour Commissioner / uplabour.gov.in / samadhan.labour.gov.in / DLSA (15100)',
      what_to_say: '"My employer threatened to remove me when I asked for unpaid pay. Please record both unpaid wages and job-security dispute."',
      docs: ['Employment contract/terms, saved threat messages, termination notice if any'],
      next: 'Conciliation examines both unpaid dues and termination legality depending on worker classification.',
      esc: 'Consult DLSA (15100) or Tele-Law to review contract terms and Labour Court remedies.',
    },
    drafts: ['labour_unpaid_wages_complaint'],
    recommendHuman: true,
  },
  workplace_harassment_posh: {
    domain: 'employment_labour',
    title_hi: 'कार्यस्थल पर लैंगिक उत्पीड़न (POSH / SHe-Box)',
    title_en: 'Workplace Sexual Harassment (POSH / SHe-Box)',
    route_hi: 'आंतरिक समिति (IC) / जिला स्थानीय समिति (LC) + SHe-Box (shebox.wcd.gov.in)',
    route_en: 'Internal Committee (IC) / Local Committee (LC) + SHe-Box Portal',
    source_ids_up: ['SRC-CEN-POSH-SHEBOX', 'SRC-UP-WOMEN-1090-OSC'],
    source_ids_cen: ['SRC-CEN-POSH-SHEBOX', 'SRC-CEN-WCD-OSC-181'],
    right_hi: 'POSH अधिनियम 2013 के तहत 10+ कर्मचारियों वाले दफ्तर में आंतरिक समिति (IC) अनिवार्य है; छोटे कार्यस्थलों या मालिक के खिलाफ जिला स्थानीय समिति (LC) व SHe-Box पर शिकायत की जा सकती है।',
    right_en: 'Under the POSH Act 2013, workplaces with 10+ staff must have an Internal Committee; smaller offices or complaints against employers go to the District Local Committee & SHe-Box.',
    step_hi: {
      title: 'SHe-Box (shebox.wcd.gov.in) और IC/जिला स्थानीय समिति में शिकायत करें',
      action: 'घटनाओं की तारीख व सबूत संभालें और shebox.wcd.gov.in या जिला प्रोबेशन अधिकारी (स्थानीय समिति) को लिखित शिकायत दें।',
      where: 'shebox.wcd.gov.in / कार्यस्थल IC / जिला स्थानीय समिति (लखनऊ)',
      what_to_say: '“मैं POSH अधिनियम 2013 के तहत कार्यस्थल उत्पीड़न की गोपनीय शिकायत दर्ज कराना चाहती हूँ।”',
      docs: ['तारीखवार घटना विवरण, ईमेल/संदेश या गवाहों के नाम (यदि हों)'],
      next: 'समिति गोपनीय जांच कर नियोक्ता/जिले को रिपोर्ट सौंपती है।',
      esc: 'आपात सहायता के लिए 181 या यूपी 1090 पर कॉल करें, या आपराधिक मामले में पुलिस (BNSS) से संपर्क करें।',
    },
    step_en: {
      title: 'File on SHe-Box & Before the Internal / District Local Committee',
      action: 'Note incident dates/messages and file confidentially on shebox.wcd.gov.in and with your IC (or District Local Committee).',
      where: 'shebox.wcd.gov.in / Workplace IC / District Local Committee',
      what_to_say: '"I wish to submit a formal confidential complaint under the POSH Act, 2013."',
      docs: ['Timeline of incidents, saved messages/emails if available'],
      next: 'The committee conducts an inquiry under statutory timelines.',
      esc: 'Call 181 / 1090 or contact police if criminal intimidation or assault occurred.',
    },
    drafts: ['departmental_representation'],
    recommendHuman: true,
  },
  epfo_esic_eshram: {
    domain: 'employment_labour',
    title_hi: 'EPFO पीएफ / ESIC / ई-श्रम विवाद',
    title_en: 'EPFO PF / ESIC / e-Shram Issues',
    route_hi: 'EPFiGMS (epfigms.gov.in) / ESIC / e-Shram (eshram.gov.in)',
    route_en: 'EPFiGMS (epfigms.gov.in) / ESIC / e-Shram Portal',
    source_ids_up: ['SRC-CEN-EPFO-EPFIGMS', 'SRC-CEN-ESHRAM', 'SRC-CEN-CPGRAMS-GRIEVANCE'],
    source_ids_cen: ['SRC-CEN-EPFO-EPFIGMS', 'SRC-CEN-ESHRAM', 'SRC-CEN-CPGRAMS-GRIEVANCE'],
    right_hi: 'PF निकासी अटकने या कंपनी द्वारा PF जमा न करने पर UAN के ज़रिए epfigms.gov.in पर सीधे शिकायत की जा सकती है; असंगठित कामगार eshram.gov.in पर जुड़ सकते हैं।',
    right_en: 'PF delays, KYC holds, or employer PF non-deposit can be raised on epfigms.gov.in with your UAN; unorganised workers can register at eshram.gov.in.',
    step_hi: {
      title: 'UAN नंबर से EPFiGMS (epfigms.gov.in) पर शिकायत दर्ज करें',
      action: 'यदि नियोक्ता PF न जमा करे या क्लेम रुका हो, तो UAN के साथ epfigms.gov.in पर ऑनलाइन शिकायत करें।',
      where: 'epfigms.gov.in / क्षेत्रीय EPFO कार्यालय (लखनऊ) / eshram.gov.in',
      what_to_say: '“मेरा UAN ___ है और मेरे PF जमा/निकासी क्लेम में देरी हो रही है, कृपया जांच करें।”',
      docs: ['UAN नंबर, सैलरी स्लिप (जिसमें PF कटौती दिखे), पासबुक स्क्रीनशॉट'],
      next: 'क्षेत्रीय PF कार्यालय नियोक्ता व KYC रिकॉर्ड की जांच कर अपडेट देता है।',
      esc: 'समाधान न होने पर CPGRAMS (pgportal.gov.in) पर श्रम एवं रोजगार मंत्रालय के तहत शिकायत करें।',
    },
    step_en: {
      title: 'Lodge PF Grievance on EPFiGMS (epfigms.gov.in) with UAN',
      action: 'Register your PF claim delay or employer non-deposit complaint at epfigms.gov.in (or register on eshram.gov.in if unorganised).',
      where: 'epfigms.gov.in / Regional EPFO Office / eshram.gov.in',
      what_to_say: '"Under UAN ___, my PF withdrawal / deposit is pending; please verify employer remittances."',
      docs: ['UAN, salary slips showing PF deduction, EPF passbook'],
      next: 'EPFO regional desk investigates employer records and KYC status.',
      esc: 'Escalate via CPGRAMS (pgportal.gov.in) under Ministry of Labour.',
    },
    drafts: ['central_cpgrams_grievance'],
    recommendHuman: false,
  },
  land_records_mutation: {
    domain: 'land_property',
    title_hi: 'जमीन की खतौनी, दाखिल-खारिज और संपत्ति विवाद',
    title_en: 'Land Records (Khatauni), Mutation & Property Dispute',
    route_hi: 'UP Bhulekh (upbhulekh.gov.in) + RCCMS/Vaad (rccms.up.gov.in) + तहसील/DLSA',
    route_en: 'UP Bhulekh (upbhulekh.gov.in) + RCCMS/Vaad (rccms.up.gov.in) + Tehsil/DLSA',
    source_ids_up: ['SRC-UP-BHULEKH-01', 'SRC-UP-RCCMS-VAAD-01', 'SRC-UP-IGRS-JANSUNWAI-01', 'SRC-UP-SLSA-DLSA-LKO'],
    source_ids_cen: ['SRC-CEN-NALSA-TELELAW'],
    right_hi: 'उत्तर प्रदेश में खतौनी upbhulekh.gov.in पर और दाखिल-खारिज/वरासत व राजस्व केस की स्थिति rccms.up.gov.in पर देखी जा सकती है।',
    right_en: 'In UP, Khatauni extracts are viewable on upbhulekh.gov.in and mutation/revenue court status on rccms.up.gov.in.',
    step_hi: {
      title: 'खतौनी व दाखिल-खारिज की ऑनलाइन स्थिति जांचें',
      action: 'upbhulekh.gov.in पर गाटा संख्या से खतौनी और rccms.up.gov.in पर राजस्व केस की तारीख/आदेश देखें, फिर तहसील (लेखपाल/तहसीलदार/SDM) में आवेदन दें।',
      where: 'upbhulekh.gov.in / rccms.up.gov.in / संबंधित तहसील या SDM कार्यालय',
      what_to_say: '“कृपया गाटा संख्या ___ की खतौनी/दाखिल-खारिज स्थिति की जांच कर लंबित कार्यवाही पूरी करें।”',
      docs: ['रजिस्ट्री/बैनामा कॉपी, खतौनी नकल, मृत्यु प्रमाण पत्र (वरासत हेतु)'],
      next: 'तहसीलदार/राजस्व न्यायालय नोटिस व सुनवाई के बाद आदेश पारित करता है।',
      esc: 'अकारण देरी पर जनसुनवाई (1076) पर शिकायत करें और कब्ज़ा/स्वामित्व विवाद में DLSA (15100) से सलाह लें।',
    },
    step_en: {
      title: 'Check Online Khatauni & Revenue Court Status (UP Bhulekh / RCCMS)',
      action: 'Verify Khatauni on upbhulekh.gov.in and mutation/case dates on rccms.up.gov.in before approaching Tehsil / SDM.',
      where: 'upbhulekh.gov.in / rccms.up.gov.in / Tehsil / SDM Office',
      what_to_say: '"Please check my pending mutation / demarcation file for Gata No. ___."',
      docs: ['Sale deed / title paper, Khatauni copy, death certificate (for inheritance Varasat)'],
      next: 'Revenue court conducts notice/hearing under UP Revenue Code, 2006.',
      esc: 'Report administrative delays on 1076; consult DLSA (15100) for civil title/encroachment disputes.',
    },
    drafts: ['departmental_representation', 'up_rti_status'],
    recommendHuman: true,
  },
  rent_dispute: {
    domain: 'land_property',
    title_hi: 'किरायेदारी / मकान मालिक विवाद',
    title_en: 'Tenancy / Rent Dispute',
    route_hi: 'किरायानामा सबूत + DLSA मुफ्त कानूनी सलाह / किराया प्राधिकरण',
    route_en: 'Rent Agreement Proofs + DLSA Legal Aid / Rent Authority',
    source_ids_up: ['SRC-UNI-TENANCY-SECURITY-DEPOSIT', 'SRC-UP-SLSA-DLSA-LKO', 'SRC-CEN-NALSA-TELELAW', 'SRC-CEN-BNSS-2023-S173'],
    source_ids_cen: ['SRC-UNI-TENANCY-SECURITY-DEPOSIT', 'SRC-CEN-NALSA-TELELAW', 'SRC-CEN-BNSS-2023-S173'],
    right_hi: 'किराया, सिक्योरिटी डिपॉजिट या बिना कानूनी प्रक्रिया के जबरन खाली कराने के विवाद में लिखित किरायानामा व भुगतान रसीदें महत्वपूर्ण होती हैं।',
    right_en: 'Rent, security deposit, and unlawful eviction disputes are civil matters best guided by Rent Authority rules and DLSA advice; threats/force can be reported to police.',
    step_hi: {
      title: 'भुगतान व एग्रीमेंट सबूत सुरक्षित करें और DLSA / Tele-Law से सलाह लें',
      action: 'किराया रसीद, UPI पेमेंट व एग्रीमेंट की कॉपी संभालें; बिजली-पानी काटने या धमकी होने पर 112 / थाने को सूचित करें और दीवानी विकल्प के लिए 15100 पर सलाह लें।',
      where: 'DLSA (15100) / Tele-Law (CSC) / जिला किराया प्राधिकरण',
      what_to_say: '“मेरे किरायेदारी विवाद (रसीद/एग्रीमेंट सहित) में सही किराया प्राधिकरण और कानूनी प्रक्रिया बताएं।”',
      docs: ['रेंट एग्रीमेंट, UPI/रेंट रसीद, नोटिस या चैट'],
      next: 'वकील/अधिकरण दीवानी या किराया अधिनियम के तहत सही अर्ज़ी का रास्ता बताते हैं।',
      esc: 'जबरदस्ती ताला तोड़ने या मारपीट की धमकी पर पुलिस (112 / BNSS) की सहायता लें।',
    },
    step_en: {
      title: 'Preserve Rent/Agreement Proof & Consult DLSA / Rent Authority',
      action: 'Save your agreement and UPI/rent receipts; seek free advice via 15100 / Tele-Law for Rent Authority notices (call 112 if unlawful force or threats occur).',
      where: 'DLSA (15100) / Tele-Law (CSC) / District Rent Authority',
      what_to_say: '"I need legal guidance on a tenancy / deposit / eviction dispute."',
      docs: ['Rent agreement, payment receipts, written notices/messages'],
      next: 'Legal aid explains state tenancy authority rules without unverified guesswork.',
      esc: 'Report physical threats or forcible lockouts to police under BNSS.',
    },
    drafts: ['departmental_representation'],
    recommendHuman: true,
  },
  scholarship_delay: {
    domain: 'education',
    title_hi: 'छात्रवृत्ति व शुल्क प्रतिपूर्ति देरी',
    title_en: 'Scholarship & Fee Reimbursement Delay',
    route_hi: 'scholarship.up.gov.in (या NSP) जांच + जनसुनवाई 1076 / समाज कल्याण कार्यालय',
    route_en: 'scholarship.up.gov.in (or NSP) Status Check + Jan Sunwai 1076',
    source_ids_up: ['SRC-UP-SCHOLARSHIP-01', 'SRC-UP-IGRS-JANSUNWAI-01', 'SRC-CEN-UGC-SAMADHAAN'],
    source_ids_cen: ['SRC-CEN-UGC-SAMADHAAN', 'SRC-CEN-CPGRAMS-GRIEVANCE'],
    right_hi: 'कॉलेज द्वारा फॉर्म फॉरवर्ड होने के बाद भी छात्रवृत्ति रुकने पर बैंक Aadhaar-NPCI सीडिंग जांचकर जनसुनवाई (1076) पर शिकायत दर्ज की जा सकती है।',
    right_en: 'Students can track institute verification and bank NPCI seeding on scholarship.up.gov.in / scholarships.gov.in and escalate via 1076 / CPGRAMS.',
    step_hi: {
      title: 'पोर्टल स्टेटस व बैंक NPCI सीडिंग जांचकर जनसुनवाई (1076) पर आवेदन दें',
      action: 'scholarship.up.gov.in पर वर्तमान स्टेटस का प्रिंट/स्क्रीनशॉट लें; बैंक में DBT सक्रिय है इसकी पुष्टि कर 1076 या जिला कल्याण अधिकारी कार्यालय में दें।',
      where: 'scholarship.up.gov.in / बैंक शाखा / जिला समाज कल्याण कार्यालय / 1076',
      what_to_say: '“मेरा छात्रवृत्ति आवेदन कॉलेज से सत्यापित है लेकिन भुगतान लंबित है; कृपया स्टेटस जांचकर निस्तारण करें।”',
      docs: ['छात्रवृत्ति आवेदन संख्या व करंट स्टेटस प्रिंट, बैंक पासबुक, फीस रसीद'],
      next: 'विभाग फंड उपलब्धता व पात्रता सत्यापन के अनुसार पोर्टल पर कारण अपडेट करता है।',
      esc: 'केंद्रीय छात्रवृत्ति (NSP) के लिए scholarships.gov.in और CPGRAMS का उपयोग करें।',
    },
    step_en: {
      title: 'Verify Portal & Bank NPCI Status, Then File Grievance on 1076 / CPGRAMS',
      action: 'Print current status from scholarship.up.gov.in (or scholarships.gov.in), confirm bank NPCI mapping, and submit a representation.',
      where: 'scholarship.up.gov.in / District Welfare Office / 1076',
      what_to_say: '"My scholarship form was forwarded by my institution but payment is pending; please verify the hold reason."',
      docs: ['Registration slip, current status screenshot, bank passbook, fee receipt'],
      next: 'The welfare office updates status/budget allocation remarks.',
      esc: 'Use UP RTI (rtionline.up.gov.in) if no written reason is given.',
    },
    drafts: ['scholarship_delay_application'],
    recommendHuman: false,
  },
  school_university_grievance: {
    domain: 'education',
    title_hi: 'स्कूल दाखिला (RTE) व कॉलेज/विश्वविद्यालय शिकायत',
    title_en: 'School Admission (RTE) & University Grievance',
    route_hi: 'जिला BSA/DEO (स्कूल) या UGC e-Samadhaan (samadhaan.ugc.ac.in)',
    route_en: 'District BSA/DEO (School/RTE) or UGC e-Samadhaan (College/University)',
    source_ids_up: ['SRC-CEN-RTE-2009', 'SRC-CEN-UGC-SAMADHAAN', 'SRC-UP-IGRS-JANSUNWAI-01'],
    source_ids_cen: ['SRC-CEN-RTE-2009', 'SRC-CEN-UGC-SAMADHAAN'],
    right_hi: 'RTE 2009 के तहत 6–14 वर्ष के बच्चों से कैपिटेशन फीस/स्क्रीनिंग मना है; कॉलेज द्वारा मार्कशीट रोकने या फीस विवाद पर UGC e-Samadhaan पर शिकायत हो सकती है।',
    right_en: 'RTE 2009 prohibits capitation fees/screening for ages 6–14; university fee/marksheet issues go to UGC e-Samadhaan (samadhaan.ugc.ac.in).',
    step_hi: {
      title: 'स्कूल हेतु जिला BSA/DEO और कॉलेज हेतु UGC e-Samadhaan पर शिकायत करें',
      action: 'पहले प्रधानाचार्य/कॉलेज शिकायत समिति को लिखित आवेदन की रिसीविंग लें; हल न होने पर स्कूल हेतु BSA/1076 और कॉलेज हेतु samadhaan.ugc.ac.in पर दर्ज करें।',
      where: 'जिला बेसिक शिक्षा अधिकारी (BSA/DEO) / samadhaan.ugc.ac.in / जनसुनवाई 1076',
      what_to_say: '“मेरा मूल प्रमाण पत्र / प्रवेश / फीस विवाद संस्थान ने हल नहीं किया है; कृपया नियमानुसार जांच करें।”',
      docs: ['फीस रसीद, प्रवेश पत्र/आवेदन, संस्थान को दिए लिखित पत्र की कॉपी'],
      next: 'शिक्षा विभाग या UGC शिकायत समिति संस्थान से जवाब मांगती है।',
      esc: 'जनसुनवाई (1076) या बाल अधिकार आयोग (RTE मामलों में) से संपर्क करें।',
    },
    step_en: {
      title: 'Escalate School Issues to BSA/DEO & College Issues to UGC e-Samadhaan',
      action: 'Give a written request to the school/college first with receipt; escalate school/RTE cases to BSA/1076 and higher-ed issues to samadhaan.ugc.ac.in.',
      where: 'District BSA/DEO Office / samadhaan.ugc.ac.in / Jan Sunwai 1076',
      what_to_say: '"My marksheet / fee refund / RTE admission issue remains unresolved by the institution."',
      docs: ['Fee receipts, admission/exam records, copy of written complaint to institution'],
      next: 'Education officers or UGC SGRC seek a formal response from the institution.',
      esc: 'Use Jan Sunwai (1076) / CPGRAMS or State Child Rights Commission for RTE matters.',
    },
    drafts: ['departmental_representation'],
    recommendHuman: false,
  },
  bank_loan_dispute: {
    domain: 'consumer_finance',
    title_hi: 'बैंक / लोन वसूली / अनधिकृत कटौती विवाद (RBI लोकपाल)',
    title_en: 'Banking / Loan / Unresolved Transaction Dispute (RBI)',
    route_hi: 'लिखित बैंक शिकायत (पावती लें) → 30 दिन बाद RBI CMS (cms.rbi.org.in / 14448)',
    route_en: 'Written Bank Complaint → RBI Integrated Ombudsman (cms.rbi.org.in / 14448)',
    source_ids_up: ['SRC-CEN-RBI-CMS-14448', 'SRC-CEN-CYBERCRIME-1930'],
    source_ids_cen: ['SRC-CEN-RBI-CMS-14448', 'SRC-CEN-CYBERCRIME-1930'],
    right_hi: 'बैंक/NBFC द्वारा 30 दिन में शिकायत न सुलझाने या लोन रिकवरी एजेंट की धमकी पर आप मुफ्त में RBI CMS पोर्टल (cms.rbi.org.in / 14448) पर जा सकते हैं।',
    right_en: 'If a bank/NBFC fails to resolve a dispute within 30 days, you can escalate free to the RBI Integrated Ombudsman via cms.rbi.org.in or call 14448.',
    step_hi: {
      title: 'बैंक के नोडल/GRO अधिकारी को लिखित शिकायत देकर टिकट नंबर लें, फिर RBI CMS देखें',
      action: 'बैंक को ईमेल या शाखा में लिखित शिकायत देकर पावती लें; यदि 30 दिन में समाधान न मिले या जवाब असंतोषजनक हो, तो cms.rbi.org.in (14448) पर शिकायत करें।',
      where: 'संबंधित बैंक शाखा / नोडल डेस्क और cms.rbi.org.in (हेल्पलाइन 14448)',
      what_to_say: '“कृपया मेरे खाते/लोन विवाद पर लिखित शिकायत संख्या दें ताकि मैं RBI दिशानिर्देशों के तहत आगे बढ़ सकूं।”',
      docs: ['बैंक खाता पासबुक/स्टेटमेंट, लेनदेन ID, बैंक को दी गई पहली शिकायत की कॉपी'],
      next: 'RBI लोकपाल बैंक से जवाब मांगकर मध्यस्थता या आदेश करता है।',
      esc: 'लोन रिकवरी में गाली-गलौज या धमकी हो तो पुलिस (112 / BNSS) और साइबर/1930 (यदि ऐप ब्लैकमेल हो) पर रिपोर्ट करें।',
    },
    step_en: {
      title: 'Log Written Complaint with Bank First, Then Escalate to RBI CMS (14448)',
      action: 'Get a written complaint ticket from your bank/NBFC; if unresolved in 30 days, lodge free on cms.rbi.org.in (help: 14448).',
      where: 'Bank Branch / GRO Email & cms.rbi.org.in (14448)',
      what_to_say: '"Please log this dispute and issue a written complaint reference number."',
      docs: ['Statement/passbook, transaction ID, copy of initial complaint to bank'],
      next: 'RBI Ombudsman reviews bank compliance and mediates/passes award.',
      esc: 'Report abusive loan-recovery threats or illegal app harassment to 1930 / police.',
    },
    drafts: ['bank_upi_fraud_dispute'],
    recommendHuman: false,
  },
  insurance_claim: {
    domain: 'consumer_finance',
    title_hi: 'बीमा क्लेम विवाद (IRDAI बीमा भरोसा)',
    title_en: 'Insurance Claim Grievance (IRDAI Bima Bharosa)',
    route_hi: 'बीमा कंपनी GRO शिकायत → IRDAI Bima Bharosa (bimabharosa.irdai.gov.in)',
    route_en: 'Insurer GRO Complaint → IRDAI Bima Bharosa (bimabharosa.irdai.gov.in)',
    source_ids_up: ['SRC-CEN-IRDAI-BIMA', 'SRC-CEN-CPA-2019-NCH'],
    source_ids_cen: ['SRC-CEN-IRDAI-BIMA', 'SRC-CEN-CPA-2019-NCH'],
    right_hi: 'स्वास्थ्य, जीवन या वाहन बीमा क्लेम खारिज/लंबित होने पर कंपनी के GRO के बाद IRDAI के बीमा भरोसा पोर्टल और बीमा लोकपाल का रास्ता उपलब्ध है।',
    right_en: 'Policyholders can escalate rejected or delayed claims to the insurer GRO, then IRDAI Bima Bharosa, and the Insurance Ombudsman.',
    step_hi: {
      title: 'कंपनी GRO को लिखें, फिर bimabharosa.irdai.gov.in पर दर्ज करें',
      action: 'अस्वीकृति पत्र व अस्पताल/नुकसान कागज़ों के साथ कंपनी GRO से लिखित समीक्षा मांगें और बीमा भरोसा पोर्टल पर शिकायत अपलोड करें।',
      where: 'बीमा कंपनी GRO व bimabharosa.irdai.gov.in',
      what_to_say: '“मेरा बीमा क्लेम (पॉलिसी ___) गलत कारण से अटका/खारिज है; कृपया समीक्षा कर लिखित कारण दें।”',
      docs: ['पॉलिसी कॉपी, क्लेम नंबर, अस्पताल बिल/डिस्चार्ज या सर्वे रिपोर्ट, रिजेक्शन लेटर'],
      next: 'IRDAI पोर्टल के माध्यम से कंपनी को समयबद्ध उत्तर देना होता है।',
      esc: 'समाधान न होने पर बीमा लोकपाल या उपभोक्ता आयोग (e-Jagriti) का विकल्प उपलब्ध है।',
    },
    step_en: {
      title: 'Write to Insurer GRO, Then Escalate on bimabharosa.irdai.gov.in',
      action: 'Challenge the claim rejection with supporting medical/survey proofs before the insurer GRO and log on Bima Bharosa.',
      where: 'Insurer GRO & bimabharosa.irdai.gov.in',
      what_to_say: '"Please review my claim (Policy ___) with enclosed documents and provide a reasoned decision."',
      docs: ['Policy copy, claim ID, hospital/repair bills, rejection letter'],
      next: 'IRDAI tracks the insurer response; unresolved claims can go to the Insurance Ombudsman.',
      esc: 'Consider Insurance Ombudsman or District Consumer Commission via e-Jagriti.',
    },
    drafts: ['departmental_representation'],
    recommendHuman: false,
  },
  consumer_product_service: {
    domain: 'consumer_finance',
    title_hi: 'खराब सामान / रिफंड विवाद (NCH 1915)',
    title_en: 'Defective Product / Refund Dispute (NCH 1915)',
    route_hi: 'लिखित मांग → NCH (1915) → e-Jagriti जिला उपभोक्ता आयोग',
    route_en: 'Written Demand → National Consumer Helpline (1915) → e-Jagriti',
    source_ids_up: ['SRC-CEN-CPA-2019-NCH', 'SRC-CEN-EJAGRITI-COMMISSION', 'SRC-UP-DCDRC-LKO'],
    source_ids_cen: ['SRC-CEN-CPA-2019-NCH', 'SRC-CEN-EJAGRITI-COMMISSION'],
    right_hi: 'उपभोक्ता संरक्षण अधिनियम 2019 के तहत खराब सामान या सेवा पर 1915 (NCH) और e-Jagriti जिला आयोग में शिकायत का अधिकार है।',
    right_en: 'Under CPA 2019, consumers can seek redressal via NCH 1915 and District Consumer Commission on e-Jagriti.',
    step_hi: {
      title: '1915 (consumerhelpline.gov.in) पर शिकायत करें; न सुलझने पर e-Jagriti देखें',
      action: 'बिल/UPI पेमेंट व खराबी की फोटो के साथ दुकानदार को लिखित सूचना भेजें, फिर 1915 पर कॉल कर डॉकेट नंबर लें।',
      where: 'फोन 1915 / consumerhelpline.gov.in / e-jagriti.gov.in (लखनऊ आयोग)',
      what_to_say: '“दुकानदार ने खराब सामान बेचा है और रिफंड/बदलने से मना कर रहा है; मुझे उपभोक्ता शिकायत दर्ज करानी है।”',
      docs: ['बिल या UPI पेमेंट स्क्रीनशॉट, वारंटी कार्ड, खराबी की फोटो/वीडियो'],
      next: 'NCH विक्रेता/कंपनी को नोटिस भेजता है (रिफंड की गारंटी नहीं होती)।',
      esc: 'समाधान न होने पर e-jagriti.gov.in पर जिला उपभोक्ता आयोग में औपचारिक शिकायत दर्ज करें।',
    },
    step_en: {
      title: 'Send Written Notice, Call 1915 (NCH), Escalate to e-Jagriti if Needed',
      action: 'Save receipt/UPI proof and defect photos, send a written notice to the seller, then register at 1915 / consumerhelpline.gov.in.',
      where: 'Phone 1915 / consumerhelpline.gov.in / e-jagriti.gov.in',
      what_to_say: '"The seller sold a defective product and refuses replacement/refund; I want to lodge a consumer complaint."',
      docs: ['Invoice or UPI screenshot, warranty card, defect photos'],
      next: 'NCH seeks seller/brand response; refunds depend on facts and cannot be guaranteed.',
      esc: 'File formally before the District Consumer Commission on e-jagriti.gov.in.',
    },
    drafts: ['consumer_complaint_nch'],
    recommendHuman: false,
  },
  bribery_vigilance: {
    domain: 'public_services',
    title_hi: 'सरकारी काम में रिश्वत मांगने की शिकायत',
    title_en: 'Bribery / Corruption Reporting',
    route_hi: 'रिश्वत न दें — राज्य सतर्कता / जनसुनवाई 1076 (या केंद्रीय CVC)',
    route_en: 'Do Not Pay Bribe — State Anti-Corruption / 1076 (or Central CVC)',
    source_ids_up: ['SRC-CEN-CVC-BRIBERY', 'SRC-UP-IGRS-JANSUNWAI-01'],
    source_ids_cen: ['SRC-CEN-CVC-BRIBERY', 'SRC-CEN-CPGRAMS-GRIEVANCE'],
    right_hi: 'सरकारी कर्मचारी द्वारा काम के बदले रिश्वत मांगना भ्रष्टाचार निवारण अधिनियम 1988 के तहत अपराध है; बिना घूस दिए उच्च अधिकारी या सतर्कता में रिपोर्ट कर सकते हैं।',
    right_en: 'Demanding a bribe by a public official is punishable under the Prevention of Corruption Act 1988; report to State Vigilance/1076 or CVC (Central).',
    step_hi: {
      title: 'आवेदन रसीद संभालें और एंटी-करप्शन / जनसुनवाई 1076 या CVC को रिपोर्ट करें',
      action: 'अपनी लंबित अर्ज़ी की रसीद सुरक्षित रखें; घूस देने से बचें और संबंधित अधिकारी के नाम/पद व तारीख सहित यूपी सतर्कता / 1076 (या केंद्रीय मामले में cvc.gov.in) पर शिकायत करें।',
      where: 'यूपी जनसुनवाई 1076 / राज्य सतर्कता विभाग / cvc.gov.in (केंद्रीय हेतु)',
      what_to_say: '“मेरा वैध आवेदन (संख्या ___) लंबित है और कर्मचारी द्वारा अनधिकृत पैसे मांगे गए हैं; कृपया कार्यवाही करें।”',
      docs: ['लंबित आवेदन रसीद, अधिकारी का नाम/कार्यालय व घटना की तारीख'],
      next: 'सतर्कता/उच्च विभाग आरोप की जांच और जाल/विभागीय कार्यवाही पर निर्णय लेता है।',
      esc: 'निष्पक्ष विधिक मार्गदर्शन के लिए DLSA (15100) या लोकायुक्त कार्यालय के नियम देखें।',
    },
    step_en: {
      title: 'Preserve Application Receipt & Report to Vigilance / 1076 / CVC',
      action: 'Avoid paying a bribe; note the official’s office/date and report with your pending application receipt to UP Vigilance / 1076 (or cvc.gov.in for Central officials).',
      where: 'UP Jan Sunwai 1076 / State Vigilance / cvc.gov.in (Central)',
      what_to_say: '"My legitimate application (Ref ___) is held and an illegal bribe was demanded; please investigate."',
      docs: ['Pending application receipt, office/designation details, exact date'],
      next: 'Vigilance/senior authority reviews verification or trap action under anti-corruption rules.',
      esc: 'Consult DLSA (15100) if you need guidance on Lokayukta or formal complaints.',
    },
    drafts: ['departmental_representation', 'up_rti_status'],
    recommendHuman: true,
  },
  certificates_edistrict: {
    domain: 'public_services',
    title_hi: 'जाति / आय / निवास / जन्म-मृत्यु प्रमाण पत्र देरी',
    title_en: 'Caste / Income / Domicile / Birth-Death Certificate Delay',
    route_hi: 'UP e-District (edistrict.up.gov.in) ट्रैकिंग + जनसुनवाई 1076',
    route_en: 'UP e-District (edistrict.up.gov.in) Tracking + Jan Sunwai 1076',
    source_ids_up: ['SRC-UP-EDISTRICT-01', 'SRC-UP-IGRS-JANSUNWAI-01', 'SRC-UP-RTI-ONLINE-01'],
    source_ids_cen: ['SRC-CEN-CPGRAMS-GRIEVANCE'],
    right_hi: 'यूपी जनहित गारंटी अधिनियम के तहत अधिसूचित प्रमाण पत्रों की समय सीमा तय है; edistrict.up.gov.in पर स्टेटस देखकर अकारण देरी की शिकायत 1076 पर हो सकती है।',
    right_en: 'Under UP Janhit Guarantee Act, notified certificates on edistrict.up.gov.in have timelines; track application ID and escalate delays via 1076.',
    step_hi: {
      title: 'edistrict.up.gov.in पर आवेदन संख्या ट्रैक कर 1076 पर शिकायत करें',
      action: 'CSC से ली गई आवेदन संख्या से देखें कि अर्ज़ी लेखपाल/तहसीलदार/नगर निकाय किस स्तर पर रुकी है, फिर 1076 पर संदर्भ संख्या डालकर शिकायत करें।',
      where: 'edistrict.up.gov.in / जन सेवा केंद्र (CSC) / तहसील / जनसुनवाई 1076',
      what_to_say: '“मेरा प्रमाण पत्र आवेदन (संख्या ___) तय समय के बाद भी लंबित है, कृपया निस्तारण कराएं।”',
      docs: ['e-District आवेदन रसीद संख्या, निवास/पहचान कागज़'],
      next: 'अधिकारी को लंबित रिपोर्ट पोर्टल पर निस्तारित करनी होती है।',
      esc: 'आपत्ति या लंबित कारण जानने के लिए rtionline.up.gov.in पर UP RTI लगा सकते हैं।',
    },
    step_en: {
      title: 'Track Application on edistrict.up.gov.in & Escalate Delay via 1076',
      action: 'Use your e-District application number via CSC or portal to locate the pending desk (Lekhpal/Tehsildar/Municipal), then escalate on 1076.',
      where: 'edistrict.up.gov.in / CSC / Tehsil / Jan Sunwai 1076',
      what_to_say: '"My certificate application (Ref ___) is pending past timeline; please confirm pending verification."',
      docs: ['e-District acknowledgment slip, supporting ID/address proofs'],
      next: 'Concerned verifying officer records approval or exact objection reason.',
      esc: 'Use rtionline.up.gov.in for written records if delayed without explanation.',
    },
    drafts: ['departmental_representation', 'up_rti_status'],
    recommendHuman: false,
  },
  electricity_municipal: {
    domain: 'public_services',
    title_hi: 'बिजली (UPPCL 1912) / नगर निगम व जलकल शिकायत',
    title_en: 'Electricity (UPPCL 1912) / Municipal & Water Grievance',
    route_hi: 'बिजली हेतु 1912 / uppcl.org; नगर निगम/जलकल हेतु जनसुनवाई 1076',
    route_en: 'Call 1912 / uppcl.org (Electricity); Jan Sunwai 1076 (Municipal/Water)',
    source_ids_up: ['SRC-UP-UPPCL-1912', 'SRC-UP-IGRS-JANSUNWAI-01'],
    source_ids_cen: ['SRC-CEN-CPGRAMS-GRIEVANCE'],
    right_hi: 'उत्तर प्रदेश में बिजली फॉल्ट या गलत बिल के लिए 24x7 हेल्पलाइन 1912 और न सुलझने पर CGRF फोरम उपलब्ध है; नगर समस्याएं 1076 पर जाती हैं।',
    right_en: 'In UP, report outages/wrong electricity bills 24x7 on 1912 (and CGRF if unresolved); municipal/water complaints go to 1076 / Nagar Nigam.',
    step_hi: {
      title: '1912 (बिजली) या 1076 (नगर निगम/जलकल) पर शिकायत संख्या लें',
      action: 'अपना बिजली खाता संख्या/मीटर फोटो रखकर 1912 पर कॉल करें; नगर निगम सफाई/पानी समस्या के लिए 1076 या जनसुनवाई पर दर्ज करें।',
      where: 'फोन 1912 / uppcl.org / जनसुनवाई 1076 / स्थानीय बिजली उपकेंद्र',
      what_to_say: '“मेरा बिजली खाता संख्या ___ है और बिल/लाइन की समस्या है; कृपया शिकायत दर्ज कर डॉकेट नंबर दें।”',
      docs: ['बिजली बिल / खाता संख्या, मीटर रीडिंग फोटो'],
      next: 'विभागीय टीम को शिकायत निस्तारण रिपोर्ट अपलोड करनी होती है।',
      esc: 'बिल विवाद हल न हो तो DISCOM के उपभोक्ता व्यथा निवारण फोरम (CGRF) में अपील करें।',
    },
    step_en: {
      title: 'Log Ticket on 1912 (Electricity) or 1076 (Municipal / Water)',
      action: 'Call 1912 with your electricity account ID and meter photo; log municipal/water grievances on 1076 / Jan Sunwai.',
      where: 'Phone 1912 / uppcl.org / Jan Sunwai 1076 / Sub-station',
      what_to_say: '"For electricity account ___, please log a complaint for wrong bill / outage and share the docket number."',
      docs: ['Electricity bill / account number, clear photo of current meter reading'],
      next: 'DISCOM or municipal wing inspects and updates ticket disposal.',
      esc: 'Escalate unresolved billing disputes to the electricity CGRF (Consumer Grievance Redressal Forum).',
    },
    drafts: ['departmental_representation'],
    recommendHuman: false,
  },
  rti_or_office_delay: {
    domain: 'public_services',
    title_hi: 'सरकारी कार्यालय देरी (शिकायत बनाम RTI)',
    title_en: 'Government Office Delay (Grievance vs RTI)',
    route_hi: 'काम कराने हेतु Jan Sunwai 1076 / CPGRAMS; लिखित जानकारी हेतु RTI',
    route_en: 'Jan Sunwai 1076 / CPGRAMS for Action; RTI for Written Records',
    source_ids_up: ['SRC-UP-IGRS-JANSUNWAI-01', 'SRC-UP-RTI-ONLINE-01', 'SRC-CEN-RTI-2005-S6'],
    source_ids_cen: ['SRC-CEN-CPGRAMS-GRIEVANCE', 'SRC-CEN-RTI-2005-S6'],
    right_hi: 'RTI अधिनियम 2005 के तहत PIO से 30 दिनों में मौजूद फाइल रिकॉर्ड मांगा जा सकता है; काम में तेजी के लिए जनसुनवाई (1076) या CPGRAMS इस्तेमाल करें।',
    right_en: 'RTI Act 2005 requires a reply on existing records ordinarily within 30 days; use Jan Sunwai 1076 (UP) or CPGRAMS (Central) to seek service resolution.',
    step_hi: {
      title: 'पहले जनसुनवाई/CPGRAMS पर शिकायत और रिकॉर्ड हेतु संबंधित RTI लगाएं',
      action: 'UP राज्य कार्यालय के लिए jansunwai.up.nic.in व rtionline.up.gov.in का, तथा केंद्रीय कार्यालय के लिए pgportal.gov.in व rtionline.gov.in का उपयोग करें।',
      where: 'jansunwai.up.nic.in / rtionline.up.gov.in (UP) या pgportal.gov.in / rtionline.gov.in (Central)',
      what_to_say: '“मेरा आवेदन (संख्या ___) लंबित है; कृपया कार्रवाई स्थिति व लिखित कारण बताएं।”',
      docs: ['मूल आवेदन की पावती संख्या व तारीख'],
      next: 'ग्रेवांस पर विभाग कार्रवाई रिपोर्ट देता है और RTI में PIO 30 दिन में लिखित जवाब देता है।',
      esc: 'RTI का जवाब न मिले तो धारा 19(1) के तहत 30 दिन में प्रथम अपील करें।',
    },
    step_en: {
      title: 'Lodge Grievance (1076 / CPGRAMS) & Request Written File Status via RTI',
      action: 'Use jansunwai.up.nic.in & rtionline.up.gov.in for UP State offices, or pgportal.gov.in & rtionline.gov.in for Central authorities.',
      where: 'UP Jan Sunwai / UP RTI Online (State) or CPGRAMS / Central RTI Online (Central)',
      what_to_say: '"My file (Ref ___) has been pending; please provide recorded action-taken status."',
      docs: ['Original application receipt number and submission date'],
      next: 'Grievance prompts departmental resolution; RTI PIO responds within 30 days ordinarily.',
      esc: 'File a First Appeal under Section 19(1) RTI Act within 30 days if no reply is received.',
    },
    drafts: ['up_rti_status', 'departmental_representation'],
    recommendHuman: false,
  },
  ayushman_health: {
    domain: 'health_welfare',
    title_hi: 'आयुष्मान भारत (14555) व सरकारी अस्पताल सेवा',
    title_en: 'Ayushman Bharat (14555) & Public Hospital Care',
    route_hi: 'PM-JAY हेल्पलाइन 14555 + आयुष्मान मित्र + जिला CMO / 1076',
    route_en: 'PM-JAY Helpline 14555 + Ayushman Mitra + District CMO / 1076',
    source_ids_up: ['SRC-CEN-PMJAY-14555', 'SRC-UP-IGRS-JANSUNWAI-01'],
    source_ids_cen: ['SRC-CEN-PMJAY-14555', 'SRC-CEN-CPGRAMS-GRIEVANCE'],
    right_hi: 'सूचीबद्ध अस्पताल आयुष्मान कार्ड पर कैशलेस इलाज से मना करे या अतिरिक्त पैसे मांगे, तो 14555 पर तुरंत शिकायत की जा सकती है।',
    right_en: 'If an empanelled hospital refuses cashless PM-JAY treatment or demands extra cash, call toll-free 14555 immediately.',
    step_hi: {
      title: 'तुरंत 14555 पर कॉल करें और अस्पताल के आयुष्मान मित्र / CMO से मिलें',
      action: 'अस्पताल का नाम व कार्ड नंबर बताकर 14555 पर शिकायत नंबर लें; सरकारी अस्पताल की लापरवाही पर जिला CMO व 1076 को सूचित करें।',
      where: 'फोन 14555 / pmjay.gov.in / जिला मुख्य चिकित्सा अधिकारी (CMO) / 1076',
      what_to_say: '“मेरा आयुष्मान कार्ड वैध है लेकिन सूचीबद्ध अस्पताल इलाज/पैकेज से मना कर रहा है या अतिरिक्त पैसे मांग रहा है।”',
      docs: ['आयुष्मान कार्ड / PM-JAY ID, अस्पताल पर्ची व मांगे गए बिल की रसीद'],
      next: 'राज्य स्वास्थ्य एजेंसी (SHA) व जिला टीम अस्पताल से स्पष्टीकरण मांगती है।',
      esc: 'अतिरिक्त वसूली या लापरवाही पर जनसुनवाई (1076) व स्वास्थ्य विभाग में लिखित शिकायत दें।',
    },
    step_en: {
      title: 'Call 14555 Immediately & Escalate to District CMO / 1076',
      action: 'Report cashless denial or overcharging to 14555 and approach the hospital Ayushman Mitra or District CMO.',
      where: 'Phone 14555 / pmjay.gov.in / District CMO / Jan Sunwai 1076',
      what_to_say: '"My PM-JAY card is valid, yet this empanelled hospital is refusing treatment / demanding extra payment."',
      docs: ['Ayushman card, hospital slip, written estimate/bill if asked to pay cash'],
      next: 'State Health Agency reviews empanelled hospital compliance.',
      esc: 'Lodge written grievance with CMO and Jan Sunwai (1076) / CPGRAMS.',
    },
    drafts: ['departmental_representation'],
    recommendHuman: false,
  },
  disability_udid: {
    domain: 'health_welfare',
    title_hi: 'दिव्यांग प्रमाण पत्र व UDID कार्ड (स्वावलंबन)',
    title_en: 'Disability Certificate & UDID Card (Swavlamban)',
    route_hi: 'swavlambancard.gov.in + जिला CMO मेडिकल बोर्ड + SSPY दिव्यांग पेंशन',
    route_en: 'swavlambancard.gov.in + District CMO Medical Board + Divyang Pension',
    source_ids_up: ['SRC-CEN-UDID-RPWD', 'SRC-UP-SSPY-PENSION-01', 'SRC-UP-IGRS-JANSUNWAI-01'],
    source_ids_cen: ['SRC-CEN-UDID-RPWD'],
    right_hi: 'RPwD अधिनियम 2016 के तहत पात्र दिव्यांग नागरिक ऑनलाइन UDID कार्ड और जिला मेडिकल बोर्ड से प्रमाण पत्र प्राप्त कर सकते हैं।',
    right_en: 'Under the RPwD Act 2016, citizens with benchmark disabilities can apply for a UDID card via swavlambancard.gov.in.',
    step_hi: {
      title: 'swavlambancard.gov.in (या CSC) से UDID आवेदन कर CMO मेडिकल बोर्ड जांच कराएं',
      action: 'ऑनलाइन आवेदन के बाद मेडिकल जांच की तारीख पर जिला अस्पताल/CMO बोर्ड जाएं; कार्ड बनने के बाद यूपी दिव्यांग पेंशन (sspy-up.gov.in) के लिए उपयोग करें।',
      where: 'swavlambancard.gov.in / जन सेवा केंद्र (CSC) / जिला CMO कार्यालय',
      what_to_say: '“मेरा UDID आवेदन संख्या ___ है; कृपया मेडिकल बोर्ड सत्यापन की अगली तारीख बताएं।”',
      docs: ['पहचान/पता प्रमाण, पासपोर्ट फोटो, पुराने मेडिकल/इलाज कागज़'],
      next: 'मेडिकल बोर्ड मूल्यांकन के बाद डिजिटल UDID कार्ड व प्रमाण पत्र जारी होता है।',
      esc: 'अनावश्यक देरी पर जनसुनवाई (1076) या जिला दिव्यांगजन सशक्तिकरण कार्यालय से संपर्क करें।',
    },
    step_en: {
      title: 'Apply on swavlambancard.gov.in & Complete District CMO Assessment',
      action: 'Submit UDID application online (or via CSC) and attend the scheduled District Medical Board assessment.',
      where: 'swavlambancard.gov.in / CSC / District CMO Office',
      what_to_say: '"My UDID application number is ___; please share my Medical Board assessment schedule."',
      docs: ['ID/address proof, photograph, prior medical records'],
      next: 'After board assessment, digital UDID card and disability certificate issue on the portal.',
      esc: 'Escalate prolonged delays via Jan Sunwai (1076) or District Empowerment Office.',
    },
    drafts: ['departmental_representation'],
    recommendHuman: false,
  },
};

function buildSafetyAlertObj({ isHindi, alertType, emergencyContacts, allContacts }) {
  if (alertType === 'financial_fraud') {
    const fraudContacts = allContacts.filter((c) => ['1930', '14448'].includes(c.phone_number));
    return {
      alert_type: 'financial_fraud',
      message: isHindi
        ? 'तुरंत चेतावनी: किसी को नया OTP न बताएं, कोई रिमोट ऐप डाउनलोड न करें, अभी 1930 पर कॉल कर UPI/कार्ड ब्लॉक कराएं।'
        : 'URGENT FRAUD WARNING: Never share any OTP or install screen-sharing apps. Call 1930 and block your bank card/UPI immediately.',
      contacts: fraudContacts.length > 0 ? fraudContacts : emergencyContacts,
    };
  }
  if (alertType === 'elderly_support') {
    const elderContacts = allContacts.filter((c) => ['14567', '112'].includes(c.phone_number));
    return {
      alert_type: 'elderly_support',
      message: isHindi
        ? 'वरिष्ठ नागरिक सहायता: आप टोल-फ्री एल्डर लाइन 14567 (सुबह 8–रात 8) और आपातकाल में 112 पर कॉल कर सकते हैं।'
        : 'SENIOR CITIZEN SUPPORT: Call toll-free Elder Line 14567 (8 AM–8 PM) or 112 in immediate danger.',
      contacts: elderContacts.length > 0 ? elderContacts : emergencyContacts,
    };
  }
  return null;
}

function applyFollowUpStyle(response, followUpIntent, isHindi, responseMode = 'detailed') {
  const copy = structuredClone(response);
  copy.response_mode = responseMode || 'detailed';
  if (followUpIntent && followUpIntent !== 'new') {
    copy.follow_up_mode = followUpIntent;
  }

  // Response modes share the exact same retrieved source facts, formatting depth cleanly
  if (responseMode === 'simple' || followUpIntent === 'simpler') {
    if (!copy.what_this_means.startsWith('सरल शब्दों में:') && !copy.what_this_means.startsWith('In simple words:')) {
      copy.what_this_means = isHindi
        ? `सरल शब्दों में: ${copy.what_this_means}`
        : `In simple words: ${copy.what_this_means}`;
    }
    copy.workflow_steps = copy.workflow_steps.slice(0, 3);
  } else if (responseMode === 'quick_action' || followUpIntent === 'summarize') {
    copy.what_this_means = copy.what_to_do_first;
    copy.workflow_steps = copy.workflow_steps.slice(0, 3);
    copy.rights_and_options = copy.rights_and_options.slice(0, 2);
  }
  return copy;
}

function buildBaseLocalGuidance({
  domain,
  analysis = null,
  followUpIntent = 'new',
  language,
  jurisdiction,
  piiRedacted,
  contacts,
  emergencyContacts,
  isUrgentSafety,
  safetyAlertType = null,
  universalRetrieval = null,
  discoveryResult = null,
}) {
  const isHindi = language === 'hi' || language === 'hinglish';
  const issues = analysis?.issues || [];
  const safetyAlert = buildSafetyAlertObj({
    isHindi,
    alertType: safetyAlertType,
    emergencyContacts,
    allContacts: contacts,
  });

  // 1. Unverified State (only when local state procedure is unverified AND not an All-India central domain)
  if (!jurisdiction.verified) {
    const stateLabel = jurisdiction.state || (isHindi ? 'आपके राज्य' : 'your state');
    return {
      status: 'unverified_jurisdiction',
      mode: 'local_fallback',
      language,
      follow_up_mode: followUpIntent,
      pii_redacted: piiRedacted,
      problem_summary: isHindi
        ? `आपने ${stateLabel} से जुड़ी समस्या बताई है। अभी हक़ में केवल केंद्र सरकार और उत्तर प्रदेश (लखनऊ) की राज्य प्रक्रियाएं सत्यापित हैं।`
        : `You described a matter involving ${stateLabel}. Haq currently has verified state-level procedures only for Central Government portals and Uttar Pradesh (Lucknow).`,
      detected_issues: issues.map((i) => ({
        domain: i.domain,
        sub_issue: i.sub_issue,
        title: isHindi ? i.title_hi : i.title_en,
        summary: isHindi ? i.summary_hi : i.summary_en,
        recommended_route: isHindi ? 'केंद्रीय विकल्प व राज्य सत्यापन' : 'Central Options & Local Verification',
        source_ids: [],
      })),
      urgency: isUrgentSafety ? 'urgent' : 'normal',
      safety_strip: isUrgentSafety
        ? {
            message: isHindi
              ? 'यदि अभी खतरा है तो तुरंत 112 (पुलिस) या 181 (महिला हेल्पलाइन) पर कॉल करें।'
              : 'If you are in danger right now, call 112 (Police) or 181 (Women Helpline) immediately.',
            contacts: emergencyContacts.filter((c) => c.jurisdiction_code === 'IN-CENTRAL'),
          }
        : null,
      safety_alert: safetyAlert,
      jurisdiction,
      what_this_means: isHindi
        ? `हम ${stateLabel} के राज्य-स्तरीय पोर्टल, फीस या कार्यालय पते का अनुमान नहीं लगा सकते। नीचे केवल पूरे भारत में लागू होने वाले सत्यापित केंद्रीय विकल्प और मुफ्त कानूनी सहायता के रास्ते दिए गए हैं।`
        : `Haq will not invent or guess state-specific portals, fees, or office procedures for ${stateLabel}. Below are verified All-India / Central options and human legal-aid routes you can safely use.`,
      rights_and_options: [
        {
          title: isHindi ? 'केंद्रीय पोर्टल व राष्ट्रीय हेल्पलाइन (संपूर्ण भारत)' : 'All-India Official Helplines & Central Legal Aid',
          plain_explanation: isHindi
            ? 'आपातकाल में 112, महिला सहायता के लिए 181, बाल सुरक्षा 1098, साइबर ठगी 1930, उपभोक्ता शिकायत 1915, केंद्रीय विभाग शिकायत CPGRAMS (pgportal.gov.in), और मुफ्त कानूनी सलाह के लिए NALSA (15100) उपलब्ध है।'
            : 'Across India you can use 112 (emergency), 181 (women), 1098 (childline), 1930 (cyber fraud), 1915 (consumer), CPGRAMS (pgportal.gov.in), and NALSA (15100) / Tele-Law at a CSC.',
          source_ids: ['SRC-CEN-NALSA-TELELAW', 'SRC-CEN-CPGRAMS-GRIEVANCE'],
        },
      ],
      recommended_route: {
        route_type: 'human_legal_aid_and_central_only',
        label: isHindi ? 'असत्यापित राज्य — केंद्रीय विकल्प और DLSA सहायता' : 'Unverified State — Central Options & Local DLSA',
        distinction_note: isHindi
          ? 'राज्य के विभाग की सही प्रक्रिया अपने जिले के जन सेवा केंद्र (CSC) या जिला विधिक सेवा प्राधिकरण (DLSA) से सत्यापित करें।'
          : 'Confirm exact state-department portals through your local Common Service Centre (CSC) or District Legal Services Authority (DLSA).',
      },
      what_to_do_first: isHindi
        ? 'अपने जिले के DLSA (हेल्पलाइन 15100) या नज़दीकी जन सेवा केंद्र (CSC) से अपने राज्य के आधिकारिक पोर्टल की पुष्टि करें।'
        : 'Call NALSA helpline 15100 or visit your local District Legal Services Authority (DLSA) / CSC to confirm your state portal.',
      workflow_steps: [
        {
          step: 1,
          title: isHindi ? 'तय करें विभाग केंद्र का है या राज्य का' : 'Confirm whether the office is Central or State',
          action: isHindi
            ? 'अपने कागज़ या पासबुक पर देखें कि योजना केंद्र सरकार की है या राज्य सरकार की।'
            : 'Check your papers or passbook to confirm if the scheme or office belongs to the Central Government or your State Government.',
          where: isHindi ? 'घर पर / नज़दीकी जन सेवा केंद्र (CSC)' : 'At home / nearest Common Service Centre (CSC)',
          what_to_say: isHindi
            ? 'कृपया बताएं कि यह योजना राज्य सरकार की है या केंद्र सरकार की, और इसका आधिकारिक शिकायत पोर्टल कौन-सा है?'
            : 'Please tell me whether this scheme is under the State or Central Government, and which official grievance portal applies.',
          documents_or_info: [
            isHindi ? 'संबंधित आवेदन संख्या / रसीद / पासबुक (यदि हो)' : 'Relevant application number / receipt / passbook (if available)',
          ],
          what_happens_next: isHindi
            ? 'सही स्तर पता चलने पर आप आधिकारिक पोर्टल या सही जिला कार्यालय में आवेदन दे पाएंगे।'
            : 'Once the correct authority level is confirmed, you can approach the verified portal or district office.',
          if_it_does_not_work: isHindi
            ? 'मुफ्त कानूनी मार्गदर्शन के लिए 15100 (NALSA) पर कॉल करें या Tele-Law का उपयोग करें।'
            : 'Call 15100 (NALSA) or use Tele-Law at a CSC for free legal guidance.',
          source_ids: ['SRC-CEN-NALSA-TELELAW'],
        },
      ],
      contacts: contacts.filter((c) => c.jurisdiction_code === 'IN-CENTRAL'),
      draft_capability: { available: false, draft_types: [] },
      human_referral: {
        recommended: true,
        reason: isHindi
          ? `${stateLabel} की राज्य प्रक्रिया अभी हक़ में सत्यापित नहीं है।`
          : `State-specific procedures for ${stateLabel} are not yet verified in Haq.`,
      },
      uncertainty_notes: [
        isHindi
          ? `${stateLabel} की राज्य-विशेष योजनाएं, फीस या पोर्टल अभी सत्यापित नहीं हैं।`
          : `State-level portals, fees, and offices for ${stateLabel} are not yet verified in Haq.`,
      ],
      sources: [],
      limitations: [
        isHindi
          ? `अस्वीकरण: ${stateLabel} के राज्य-स्तरीय नियम और पोर्टल अभी हक़ के डेटाबेस में सत्यापित नहीं हैं।`
          : `Disclosure: State-specific procedures and portals for ${stateLabel} have not yet been verified in Haq.`,
      ],
    };
  }

  // 2. Classic Single-Issue Prompt 1 Flows (preserved verbatim for 100% compatibility when single issue)
  const singleSub = issues.length === 1 ? issues[0].sub_issue : null;

  if (domain === 'women_safety' && issues.length <= 1) {
    const isUP = jurisdiction.state === 'uttar_pradesh';
    return applyFollowUpStyle({
      status: 'guidance_ready',
      mode: 'local_fallback',
      language,
      pii_redacted: piiRedacted,
      problem_summary: isHindi
        ? 'आपने घरेलू हिंसा या महिला सुरक्षा से जुड़ी समस्या बताई है। आप अकेली नहीं हैं — आपके लिए सुरक्षित सरकारी सहायता और कानूनी विकल्प उपलब्ध हैं।'
        : 'You described a domestic violence or personal safety concern. Verified government support, shelter, counselling, and legal options are available.',
      detected_issues: issues.map((i) => ({
        domain: i.domain,
        sub_issue: i.sub_issue,
        title: isHindi ? i.title_hi : i.title_en,
        summary: isHindi ? i.summary_hi : i.summary_en,
        recommended_route: isHindi ? '181 / सखी केंद्र + PWDVA 2005 + मुफ्त DLSA' : '181 / One Stop Centre + PWDVA 2005 + DLSA',
        source_ids: ['SRC-CEN-PWDVA-2005-S3-S12', 'SRC-CEN-BNSS-2023-S173'],
      })),
      urgency: 'urgent',
      safety_strip: {
        message: isHindi
          ? 'यदि आपको अभी खतरा महसूस हो रहा है, तो तुरंत 112 (पुलिस), 181 (महिला हेल्पलाइन) या यूपी में 1090 पर कॉल करें।'
          : 'If you feel unsafe right now, call 112 (Police), 181 (Women Helpline), or 1090 (UP Women Power Line) immediately.',
        contacts: emergencyContacts.filter((c) => ['112', '181', '1090'].includes(c.phone_number)),
      },
      safety_alert: safetyAlert,
      jurisdiction,
      what_this_means: isHindi
        ? 'घरेलू हिंसा से महिला संरक्षण अधिनियम, 2005 (PWDVA) के तहत मारपीट, गाली-गलौज, मानसिक प्रताड़ना और आर्थिक शोषण के खिलाफ दीवानी सुरक्षा आदेश (Protection Order), घर में रहने का अधिकार और आर्थिक सहायता मांगी जा सकती है। इसके अलावा वन स्टॉप सेंटर (सखी) और मुफ्त कानूनी सहायता (DLSA) उपलब्ध हैं। पुलिस शिकायत का विकल्प भी BNSS, 2023 की धारा 173 के तहत मौजूद है। आपको किसी से झगड़ा या टकराव करने की ज़रूरत नहीं है — पहले सुरक्षित सहायता लें।'
        : 'Under the Protection of Women from Domestic Violence Act, 2005 (PWDVA), physical, verbal, emotional, and economic abuse are covered, and you can seek civil reliefs such as Protection Orders, Residence Orders, and maintenance through a Magistrate or Protection Officer. Free One Stop Centre (Sakhi) support, free legal aid (DLSA), and police-reporting options under BNSS, 2023 Section 173 also exist. Do not confront the abuser in a way that increases your danger.',
      rights_and_options: [
        {
          title: isHindi ? 'तुरंत सुरक्षित सहायता और वन स्टॉप सेंटर (सखी / 181)' : 'Immediate Support & One Stop Centre (Sakhi / 181)',
          plain_explanation: isHindi
            ? '181 पर कॉल करने से काउंसलिंग, मेडिकल सहायता, पुलिस मदद, कानूनी सहायता और ज़रूरत होने पर अस्थायी सुरक्षित आश्रय (Shelter) मिल सकता है।'
            : 'Calling 181 connects you to a One Stop Centre (Sakhi) for counselling, medical aid, police assistance, legal aid referral, and temporary emergency shelter.',
          source_ids: isUP ? ['SRC-CEN-WCD-OSC-181', 'SRC-UP-WOMEN-1090-OSC'] : ['SRC-CEN-WCD-OSC-181'],
        },
        {
          title: isHindi ? 'घरेलू हिंसा कानून (PWDVA 2005) और प्रोटेक्शन ऑफिसर' : 'Domestic Violence Act (PWDVA 2005) & Protection Officer',
          plain_explanation: isHindi
            ? 'जिले के प्रोटेक्शन ऑफिसर घरेलू हिंसा रिपोर्ट (DIR) दर्ज करने और मजिस्ट्रेट के सामने सुरक्षा, आवास व भरण-पोषण की अर्ज़ी लगाने में मदद करते हैं।'
            : 'A district Protection Officer can record a Domestic Incident Report (DIR) and help file for protection, residence, or monetary relief before a Magistrate.',
          source_ids: ['SRC-CEN-PWDVA-2005-S3-S12', 'SRC-CEN-PWDVA-2005-PO'],
        },
        {
          title: isHindi ? 'पुलिस रिपोर्टिंग जानकारी (BNSS 2023 धारा 173)' : 'Police Reporting Information (BNSS 2023 Section 173)',
          plain_explanation: isHindi
            ? 'संज्ञेय अपराध की सूचना किसी भी पुलिस थाने में (Zero FIR) दी जा सकती है और FIR की मुफ्त कॉपी पाने का अधिकार है। महिलाओं से जुड़े कुछ गंभीर मामलों में बयान महिला पुलिस अधिकारी दर्ज करती है।'
            : 'Under BNSS 2023 Section 173, information on a cognizable offence can be reported at any police station (Zero FIR), with a right to a free copy of the FIR and woman-officer safeguards for specified offences.',
          source_ids: ['SRC-CEN-BNSS-2023-S173'],
        },
        {
          title: isHindi ? 'सभी महिलाओं के लिए मुफ्त कानूनी सहायता (DLSA / 15100)' : 'Free Legal Aid for All Women (NALSA / DLSA / 15100)',
          plain_explanation: isHindi
            ? 'कानून (Section 12, Legal Services Authorities Act) के तहत सभी महिलाएं मुफ्त कानूनी सलाह और वकील की सहायता की पात्र हैं।'
            : 'Under Section 12 of the Legal Services Authorities Act, all women are eligible for free legal advice and representation through DLSA (Lucknow District Court) or helpline 15100.',
          source_ids: isUP ? ['SRC-CEN-NALSA-TELELAW', 'SRC-UP-SLSA-DLSA-LKO'] : ['SRC-CEN-NALSA-TELELAW'],
        },
      ],
      recommended_route: {
        route_type: 'women_safety_and_legal_aid',
        label: isHindi ? 'सुरक्षा हेल्पलाइन (181/112/1090) + वन स्टॉप सेंटर + मुफ्त कानूनी सहायता' : 'Safety Helplines (181/112/1090) + One Stop Centre + Free Legal Aid',
        distinction_note: isHindi
          ? 'PWDVA दीवानी सुरक्षा/आवास/खर्च के आदेश के लिए है; आपराधिक पुलिस शिकायत (BNSS 2023) एक अलग प्रक्रिया है। आप किसी मानव काउंसलर या DLSA वकील के साथ मिलकर अपना सुरक्षित कदम चुन सकती हैं।'
          : 'PWDVA provides civil protection/residence/monetary reliefs, whereas police reporting under BNSS 2023 is a separate criminal procedure. A human counsellor or DLSA lawyer can help you choose safely.',
      },
      what_to_do_first: isHindi
        ? 'पहले अपनी सुरक्षा सुनिश्चित करें। किसी सुरक्षित समय पर 181 (महिला हेल्पलाइन) या यूपी में 1090 पर कॉल करके वन स्टॉप सेंटर (लखनऊ) या प्रोटेक्शन ऑफिसर से बात करें। तुरंत खतरे में 112 पर कॉल करें।'
        : 'Prioritise your safety first. When safe, call 181 (Women Helpline) or 1090 (in UP) to speak with a trained counsellor at the One Stop Centre or a Protection Officer. Call 112 in immediate danger.',
      workflow_steps: [
        {
          step: 1,
          title: isHindi ? 'सुरक्षित स्थान और मानव सहायता से जुड़ें (181 / 112 / 1090)' : 'Connect with Safe Human Support (181 / 112 / 1090)',
          action: isHindi
            ? 'गोपनीय सलाह, काउंसलिंग, मेडिकल या अस्थायी शेल्टर के लिए 181 पर कॉल करें। तुरंत हिंसा हो तो 112 बुलाएं।'
            : 'Call 181 for confidential counselling, medical support, or temporary shelter referral. Call 112 immediately if violence is happening.',
          where: isHindi
            ? isUP ? 'फोन से 181 / 1090 / 112 या वन स्टॉप सेंटर (सखी केंद्र), लखनऊ' : 'फोन से 181 या 112 (नज़दीकी वन स्टॉप सेंटर)'
            : isUP ? 'Phone 181 / 1090 / 112 or One Stop Centre (Sakhi), Lucknow' : 'Phone 181 or 112 (nearest One Stop Centre)',
          what_to_say: isHindi
            ? '“मेरे साथ घर में मारपीट/घरेलू हिंसा हो रही है। मुझे सुरक्षित सलाह, वन स्टॉप सेंटर (सखी) और प्रोटेक्शन ऑफिसर से मदद चाहिए।”'
            : '"I am facing domestic violence at home. I need safe guidance, One Stop Centre (Sakhi) support, and help contacting a Protection Officer."',
          documents_or_info: [
            isHindi ? 'कोई भी दस्तावेज़ अभी होना अनिवार्य नहीं है — पहले सुरक्षा ज़रूरी है।' : 'No document is mandatory to call for help — safety comes first.',
            isHindi ? 'यदि सुरक्षित हो: पहचान पत्र, मेडिकल पर्ची, चोट की तारीख/विवरण या संदेश संभाल कर रखें।' : 'Only if safe to keep: ID copy, medical prescriptions, dates of incidents, or threat messages.',
          ],
          what_happens_next: isHindi
            ? 'काउंसलर आपकी स्थिति सुनकर सुरक्षित विकल्प (मेडिकल, शेल्टर, DIR या पुलिस सहायता) समझाते हैं।'
            : 'A trained counsellor listens without forcing you and explains options such as medical aid, shelter, DIR, or police assistance.',
          if_it_does_not_work: isHindi
            ? 'यदि 181 व्यस्त हो तो 112 या यूपी में 1090 पर कॉल करें, या किसी पुलिस थाने के महिला हेल्प डेस्क जाएं।'
            : 'If 181 is busy, call 112 or 1090 (in UP), or visit the Women Help Desk at a police station.',
          source_ids: isUP ? ['SRC-CEN-WCD-OSC-181', 'SRC-UP-WOMEN-1090-OSC', 'SRC-CEN-ERSS-112'] : ['SRC-CEN-WCD-OSC-181', 'SRC-CEN-ERSS-112'],
        },
        {
          step: 2,
          title: isHindi ? 'मुफ्त कानूनी सलाह लें (DLSA / 15100 / Tele-Law)' : 'Get Free Legal Advice (DLSA / 15100 / Tele-Law)',
          action: isHindi
            ? 'प्रोटेक्शन ऑफिसर या DLSA के मुफ्त वकील से PWDVA 2005 के तहत सुरक्षा आदेश (Protection Order), आवास अधिकार और भरण-पोषण के विकल्प समझें।'
            : 'Speak with a Protection Officer or free DLSA advocate about civil reliefs under PWDVA 2005 (protection order, right to reside, maintenance).',
          where: isHindi
            ? isUP ? 'जिला विधिक सेवा प्राधिकरण (DLSA), लखनऊ जिला न्यायालय परिसर या हेल्पलाइन 15100' : 'जिला विधिक सेवा प्राधिकरण (DLSA) या हेल्पलाइन 15100'
            : isUP ? 'District Legal Services Authority (DLSA), Lucknow District Court premises or Helpline 15100' : 'District Legal Services Authority (DLSA) or Helpline 15100',
          what_to_say: isHindi
            ? '“मैं घरेलू हिंसा के मामले में मुफ्त कानूनी सहायता (Free Legal Aid) और प्रोटेक्शन ऑफिसर से DIR दर्ज कराने की जानकारी चाहती हूं।”'
            : '"I need free legal aid for a domestic violence matter and guidance on filing a Domestic Incident Report (DIR) with a Protection Officer."',
          documents_or_info: [
            isHindi ? 'चोट या इलाज का मेडिकल रिकॉर्ड (यदि हो)' : 'Medical records if treated for injuries (if available)',
            isHindi ? 'घटनाओं का संक्षिप्त विवरण (कब और क्या हुआ)' : 'Brief notes on dates and incidents (if safe to write)',
          ],
          what_happens_next: isHindi
            ? 'पैनल वकील आपकी स्थिति के अनुसार कोर्ट या प्रोटेक्शन ऑफिसर के पास आवेदन तैयार करने में मदद कर सकते हैं।'
            : 'A panel lawyer can help prepare an appropriate application based on your exact facts.',
          if_it_does_not_work: isHindi
            ? 'नज़दीकी जन सेवा केंद्र (CSC) पर Tele-Law के ज़रिए भी मुफ्त प्रारंभिक कानूनी सलाह ली जा सकती है।'
            : 'You can also access pre-litigation advice via Tele-Law at a nearby Common Service Centre (CSC).',
          source_ids: isUP
            ? ['SRC-CEN-PWDVA-2005-S3-S12', 'SRC-CEN-PWDVA-2005-PO', 'SRC-UP-SLSA-DLSA-LKO']
            : ['SRC-CEN-PWDVA-2005-S3-S12', 'SRC-CEN-PWDVA-2005-PO', 'SRC-CEN-NALSA-TELELAW'],
        },
        {
          step: 3,
          title: isHindi ? 'पुलिस में शिकायत दर्ज करने की जानकारी (यदि आप चाहें)' : 'Police Reporting Procedure (If You Choose to Report)',
          action: isHindi
            ? 'यदि आप पुलिस में शिकायत करना चाहती हैं, तो किसी भी थाने के महिला हेल्प डेस्क पर जा सकती हैं (BNSS 2023 धारा 173 के तहत Zero FIR)। लिखित या मौखिक शिकायत पढ़कर सुनाए जाने के बाद ही हस्ताक्षर करें और FIR की मुफ्त कॉपी मांगें।'
            : 'If you choose to report a cognizable offence to police, you may approach any police station Women Help Desk (Zero FIR under BNSS 2023 Section 173). Sign only after the statement is read over to you, and ask for a free copy of the FIR.',
          where: isHindi ? 'नज़दीकी पुलिस थाना (महिला हेल्प डेस्क) या यूपी में UP 112 / महिला थाना' : 'Nearest Police Station (Women Help Desk) or Mahila Thana',
          what_to_say: isHindi
            ? '“मैं अपनी शिकायत दर्ज कराना चाहती हूं। कृपया इसे लिखित में दर्ज करें, पढ़कर सुनाएं, और BNSS धारा 173 के तहत मुझे इसकी मुफ्त प्रति दें।”'
            : '"I want to report an incident. Please record my statement in writing, read it back to me, and provide a free copy of the FIR under BNSS Section 173."',
          documents_or_info: [
            isHindi ? 'कोई भी पहचान पत्र (अनिवार्य नहीं, उपलब्ध हो तो साथ रखें)' : 'Any ID proof if available (not mandatory for emergency reporting)',
            isHindi ? 'मेडिकल जांच (MLC) की मांग करें यदि चोट लगी हो' : 'Request a medical examination (MLC) if you have injuries',
          ],
          what_happens_next: isHindi
            ? 'पुलिस तथ्यों और कानून के अनुसार कार्रवाई तय करती है। हर विवाद स्वतः FIR में दर्ज हो यह कोई ऐप गारंटी नहीं दे सकता।'
            : 'Police assess whether a cognizable offence is disclosed under applicable law. Haq cannot guarantee FIR registration or case outcomes.',
          if_it_does_not_work: isHindi
            ? 'यदि थाना शिकायत लेने से मना करे, तो BNSS धारा 173(4) के तहत लिखित शिकायत डाक द्वारा पुलिस अधीक्षक (SP / DCP) को भेज सकती हैं और DLSA वकील से मजिस्ट्रेट के पास जाने की सलाह ले सकती हैं।'
            : 'If a station refuses to record a cognizable complaint, BNSS Section 173(4) allows sending the written substance by post to the Superintendent of Police (SP / DCP), and approaching a Magistrate with legal aid.',
          source_ids: ['SRC-CEN-BNSS-2023-S173'],
        },
      ],
      contacts,
      draft_capability: { available: false, draft_types: [] },
      human_referral: {
        recommended: true,
        reason: isHindi
          ? 'घरेलू हिंसा एक संवेदनशील सुरक्षा मामला है — कृपया 181, वन स्टॉप सेंटर (सखी) या DLSA के प्रशिक्षित विशेषज्ञ से सीधा मार्गदर्शन लें।'
          : 'Domestic violence involves personal safety — please speak with a trained counsellor at 181 / One Stop Centre or a free DLSA lawyer.',
      },
      uncertainty_notes: [],
      sources: [],
      limitations: [],
    }, followUpIntent, isHindi);
  }

  if (domain === 'pension' && issues.length <= 1) {
    const isUP = jurisdiction.state === 'uttar_pradesh' && jurisdiction.level !== 'central';
    if (isUP) {
      return applyFollowUpStyle({
        status: 'guidance_ready',
        mode: 'local_fallback',
        language,
        pii_redacted: piiRedacted,
        problem_summary: isHindi
          ? 'आपकी उत्तर प्रदेश की सरकारी पेंशन रुक गई है और दफ्तर से मदद नहीं मिल रही।'
          : 'Your Uttar Pradesh government pension has stopped and the local office is not helping.',
        detected_issues: issues.map((i) => ({
          domain: i.domain,
          sub_issue: i.sub_issue,
          title: isHindi ? i.title_hi : i.title_en,
          summary: isHindi ? i.summary_hi : i.summary_en,
          recommended_route: isHindi ? 'यूपी जनसुनवाई (1076) व SSPY' : 'UP Jan Sunwai (1076) & SSPY',
          source_ids: ['SRC-UP-SSPY-PENSION-01', 'SRC-UP-IGRS-JANSUNWAI-01', 'SRC-UP-RTI-ONLINE-01'],
        })),
        urgency: 'normal',
        safety_strip: null,
        safety_alert: safetyAlert,
        jurisdiction,
        what_this_means: isHindi
          ? 'उत्तर प्रदेश की वृद्धावस्था, विधवा या दिव्यांग पेंशन (SSPY) अक्सर आधार e-KYC, बैंक DBT/NPCI सीडिंग या वार्षिक सत्यापन के कारण रुकती है। पेंशन दोबारा चालू कराने के लिए सही रास्ता “शिकायत (Grievance)” — यानी जनसुनवाई (IGRS / 1076) है। यदि आपको केवल यह लिखित जानकारी चाहिए कि फाइल कहां अटकी है, तब यूपी RTI (rtionline.up.gov.in) अलग से लगाया जाता है।'
          : 'Uttar Pradesh social pensions (Old Age, Widow, Divyang under SSPY) commonly pause due to pending Aadhaar e-KYC, bank NPCI/DBT seeding, or annual verification. To get the pension resolved/released, file a service Grievance on UP Jan Sunwai (IGRS / 1076). Use UP RTI (rtionline.up.gov.in) only if you need written official records of why the file is on hold.',
        rights_and_options: [
          {
            title: isHindi ? '1. पेंशन स्थिति जांच (SSPY पोर्टल / CSC)' : '1. Check Pension & e-KYC Status (UP SSPY / CSC)',
            plain_explanation: isHindi
              ? 'sspy-up.gov.in पर या नज़दीकी जन सेवा केंद्र (CSC) से पता करें कि पेंशन e-KYC, बैंक खाता या सत्यापन के कारण रुकी है।'
              : 'Check on sspy-up.gov.in or at a Jan Seva Kendra (CSC) whether the hold is due to e-KYC, bank seeding, or verification.',
            source_ids: ['SRC-UP-SSPY-PENSION-01'],
          },
          {
            title: isHindi ? '2. शिकायत दर्ज करें — यूपी जनसुनवाई (IGRS) व हेल्पलाइन 1076' : '2. File a Service Grievance — UP Jan Sunwai (IGRS) & 1076',
            plain_explanation: isHindi
              ? 'यह पेंशन चालू करवाने और अधिकारी की जवाबदेही तय करने का सही आधिकारिक रास्ता है। इससे आपको एक ट्रैकिंग नंबर मिलता है।'
              : 'Jan Sunwai (jansunwai.up.nic.in) and CM Helpline 1076 are the official Uttar Pradesh grievance routes that generate a trackable complaint number.',
            source_ids: ['SRC-UP-IGRS-JANSUNWAI-01'],
          },
          {
            title: isHindi ? '3. फाइल का कारण जानने के लिए अलग विकल्प — यूपी RTI (rtionline.up.gov.in)' : '3. Separate Option for File Records — UP RTI Online',
            plain_explanation: isHindi
              ? 'RTI से सीधे पेंशन नहीं आती, लेकिन विभाग को लिखित में बताना पड़ता है कि आपकी पेंशन किस कारण और कब से रुकी है। यूपी विभागों के लिए rtionline.up.gov.in इस्तेमाल करें (केंद्र का rtionline.gov.in नहीं)।'
              : 'An RTI does not order pension payment by itself, but requires the UP Public Information Officer to provide written records of your file status. Use rtionline.up.gov.in for UP State departments (not Central rtionline.gov.in).',
            source_ids: ['SRC-UP-RTI-ONLINE-01', 'SRC-CEN-RTI-2005-S6'],
          },
        ],
        recommended_route: {
          route_type: 'up_pension_grievance',
          label: isHindi ? 'यूपी जनसुनवाई (IGRS / 1076) शिकायत — पहले; यूपी RTI केवल रिकॉर्ड के लिए' : 'UP Jan Sunwai (IGRS / 1076) Grievance First; UP RTI Only for Records',
          distinction_note: isHindi
            ? 'अंतर समझें: शिकायत (Grievance) = समस्या सुलझाने और पेंशन चालू करवाने के लिए। RTI = केवल लिखित फाइल स्थिति/कारण मांगने के लिए।'
            : 'Key distinction: Grievance asks the department to fix and release your pension. RTI only requests existing official records/reasons.',
        },
        what_to_do_first: isHindi
          ? 'सबसे पहले अपनी बैंक पासबुक और पेंशन रजिस्ट्रेशन नंबर लेकर नज़दीकी जन सेवा केंद्र (CSC) पर SSPY स्थिति जांचें और वहीं से या 1076 पर कॉल करके जनसुनवाई शिकायत दर्ज कराएं।'
          : 'First, check your UP SSPY pension status at a nearby Jan Seva Kendra (CSC) with your passbook and registration number, and lodge a grievance on UP Jan Sunwai (jansunwai.up.nic.in) or by calling 1076.',
        workflow_steps: [
          {
            step: 1,
            title: isHindi ? 'SSPY स्थिति और बैंक DBT जांचें' : 'Check SSPY Status & Bank DBT/e-KYC',
            action: isHindi
              ? 'sspy-up.gov.in पर या जन सेवा केंद्र (CSC) से पेंशनर सूची में अपना नाम और e-KYC/खाता स्थिति चेक करवाएं।'
              : 'Verify your pensioner status, e-KYC, and bank NPCI/DBT seeding on sspy-up.gov.in or at a Jan Seva Kendra (CSC).',
            where: isHindi ? 'sspy-up.gov.in या नज़दीकी जन सेवा केंद्र (CSC) / बैंक शाखा' : 'sspy-up.gov.in, nearest Jan Seva Kendra (CSC), or bank branch',
            what_to_say: isHindi
              ? '“मेरी यूपी पेंशन पिछले कुछ महीनों से नहीं आ रही है। कृपया SSPY पोर्टल पर मेरा स्टेटस और बैंक खाते में NPCI/DBT सीडिंग चेक कर दें।”'
              : '"My UP pension has not arrived for several months. Please check my SSPY status and whether my bank account has NPCI/DBT seeding and e-KYC completed."',
            documents_or_info: [
              isHindi ? 'पेंशन रजिस्ट्रेशन नंबर (यदि पता हो)' : 'Pension registration number (if available)',
              isHindi ? 'बैंक पासबुक की कॉपी' : 'Bank passbook copy',
            ],
            what_happens_next: isHindi
              ? 'यदि e-KYC या बैंक सीडिंग बाकी निकली, तो उसे अपडेट कराने से भुगतान की रुकावट दूर हो सकती है।'
              : 'If e-KYC or bank seeding is pending, completing it may clear the technical hold.',
            if_it_does_not_work: isHindi
              ? 'यदि कागज़ सही हैं फिर भी पैसा नहीं आ रहा या दफ्तर मदद नहीं कर रहा, तो तुरंत कदम 2 पर जाएं।'
              : 'If records look fine or the office is unresponsive, move immediately to Step 2.',
            source_ids: ['SRC-UP-SSPY-PENSION-01'],
          },
          {
            step: 2,
            title: isHindi ? 'यूपी जनसुनवाई (IGRS) या 1076 पर शिकायत दर्ज करें' : 'Lodge Official Grievance on UP Jan Sunwai (IGRS) or Call 1076',
            action: isHindi
              ? 'jansunwai.up.nic.in पर (या 1076 पर फोन करके / CSC से) जिला समाज कल्याण विभाग के नाम शिकायत दर्ज करें और संदर्भ संख्या (Reference Number) ज़रूर लिख लें।'
              : 'Register a grievance on jansunwai.up.nic.in (or call 1076 / use a CSC) addressed to the District Social Welfare Office, and save the tracking number.',
            where: isHindi ? 'jansunwai.up.nic.in, फोन 1076, या लखनऊ में विकास भवन / तहसील दिवस' : 'jansunwai.up.nic.in, Phone 1076, or Vikas Bhawan / Tehsil Diwas (Lucknow)',
            what_to_say: isHindi
              ? '“मेरी यूपी पेंशन (रजिस्ट्रेशन नंबर ___) ___ महीने से रुकी है। कृपया मेरे खाते और फाइल की जांच कर रुकी हुई पेंशन चालू करवाएं और मुझे शिकायत संख्या दें।”'
              : '"My UP pension (Reg No. ___) has not been credited since ___. Please check my file and resolve the pending payments, and provide a grievance tracking number."',
            documents_or_info: [
              isHindi ? 'शिकायत पत्र (नीचे "ड्राफ्ट बनाएं" बटन से तैयार कर सकते हैं)' : 'Written grievance draft (you can generate a reviewable draft below)',
              isHindi ? 'बैंक पासबुक के अंतिम लेन-देन के पन्ने की फोटो/कॉपी' : 'Copy of bank passbook showing no recent pension credit',
            ],
            what_happens_next: isHindi
              ? 'शिकायत संबंधित जिले के अधिकारी को भेजी जाती है और वे पोर्टल पर रिपोर्ट अपलोड करते हैं।'
              : 'The grievance is assigned to the district officer who uploads a disposal report on IGRS.',
            if_it_does_not_work: isHindi
              ? 'यदि बिना समाधान के शिकायत बंद कर दी जाए, तो जनसुनवाई पोर्टल पर "असंतुष्ट (Unsatisfied)" फीडबैक देकर आगे एस्केलेट करें।'
              : 'If closed without resolution, submit "Unsatisfied" feedback on Jan Sunwai / 1076 to escalate to a senior officer.',
            source_ids: ['SRC-UP-IGRS-JANSUNWAI-01'],
          },
          {
            step: 3,
            title: isHindi ? 'लिखित कारण न मिले तो यूपी RTI लगाएं (वैकल्पिक)' : 'File a UP RTI Application for Written File Status (Optional)',
            action: isHindi
              ? 'यदि दफ्तर साफ कारण नहीं बता रहा, तो rtionline.up.gov.in या डाक से जिला समाज कल्याण कार्यालय के जन सूचना अधिकारी (PIO) से लिखित फाइल स्थिति मांगें।'
              : 'If the office refuses to explain why the pension is held, file an RTI at rtionline.up.gov.in (or by post to the District Social Welfare PIO) asking for exact file notes and hold reason.',
            where: isHindi ? 'rtionline.up.gov.in (केवल यूपी राज्य विभागों के लिए) या डाक द्वारा PIO कार्यालय' : 'rtionline.up.gov.in (UP State departments only) or by post to the PIO',
            what_to_say: isHindi
              ? '“कृपया सूचना के अधिकार अधिनियम, 2005 के तहत मेरी पेंशन फाइल (संख्या ___) के रुकने का लिखित कारण और वर्तमान स्थिति बताएं।”'
              : '"Under the RTI Act, 2005, please provide the recorded reason why pension file ___ was paused and its current status."',
            documents_or_info: [
              isHindi ? 'पेंशन रजिस्ट्रेशन नंबर व जनसुनवाई शिकायत संख्या' : 'Pension registration number and prior Jan Sunwai tracking number',
            ],
            what_happens_next: isHindi
              ? 'कानून (धारा 7) के अनुसार सामान्यतः 30 दिनों के भीतर PIO को जवाब देना होता है। जवाब न मिलने पर धारा 19 के तहत प्रथम अपील की जा सकती है।'
              : 'Under Section 7 of the RTI Act, the PIO ordinarily responds within 30 days. If no reply is received, a First Appeal can be filed under Section 19.',
            if_it_does_not_work: isHindi
              ? 'मुफ्त मदद के लिए लखनऊ में DLSA (15100) या Tele-Law (CSC) से संपर्क करें।'
              : 'Contact DLSA Lucknow (15100) or Tele-Law at a CSC for free assistance.',
            source_ids: ['SRC-UP-RTI-ONLINE-01', 'SRC-CEN-RTI-2005-S6'],
          },
        ],
        contacts,
        draft_capability: { available: true, draft_types: ['up_pension_grievance', 'up_rti_status'] },
        human_referral: {
          recommended: false,
          reason: isHindi
            ? 'यदि ऑनलाइन फॉर्म भरने में कठिनाई हो, तो नज़दीकी जन सेवा केंद्र (CSC) या लखनऊ में विकास भवन / DLSA (15100) से सहायता लें।'
            : 'If you need help submitting online, visit a nearby Jan Seva Kendra (CSC) or DLSA Lucknow (15100).',
        },
        uncertainty_notes: [],
        sources: [],
        limitations: [],
      }, followUpIntent, isHindi);
    }

    return applyFollowUpStyle({
      status: 'guidance_ready',
      mode: 'local_fallback',
      language,
      pii_redacted: piiRedacted,
      problem_summary: isHindi
        ? 'आपकी केंद्र सरकार / केंद्रीय पेंशन (या EPFO) से जुड़ी किस्त रुक गई है।'
        : 'Your Central Government / Central agency pension payment has stopped.',
      detected_issues: issues.map((i) => ({
        domain: i.domain,
        sub_issue: i.sub_issue,
        title: isHindi ? i.title_hi : i.title_en,
        summary: isHindi ? i.summary_hi : i.summary_en,
        recommended_route: 'CPGRAMS (pgportal.gov.in)',
        source_ids: ['SRC-CEN-CPGRAMS-GRIEVANCE', 'SRC-CEN-RTI-2005-S6'],
      })),
      urgency: 'normal',
      safety_strip: null,
      safety_alert: safetyAlert,
      jurisdiction,
      what_this_means: isHindi
        ? 'केंद्र सरकार के विभागों या केंद्रीय पेंशन से जुड़ी समस्या के समाधान के लिए आधिकारिक रास्ता CPGRAMS (pgportal.gov.in) है। यदि आपको केवल फाइल का लिखित कारण चाहिए, तो केंद्रीय RTI पोर्टल (rtionline.gov.in) अलग विकल्प है।'
        : 'For Central Government ministries, departments, or Central pensions, the official grievance route to resolve stopped payments is CPGRAMS (pgportal.gov.in). Use Central RTI Online (rtionline.gov.in) separately if you need official written file records.',
      rights_and_options: [
        {
          title: isHindi ? '1. CPGRAMS (pgportal.gov.in) पर केंद्रीय शिकायत' : '1. Central Public Grievance on CPGRAMS (pgportal.gov.in)',
          plain_explanation: isHindi
            ? 'केंद्र सरकार के मंत्रालय/विभाग के विरुद्ध सेवा शिकायत दर्ज करें और ट्रैकिंग नंबर से प्रगति देखें।'
            : 'Lodge a formal service-delivery grievance against the relevant Central Ministry/Department and track disposal online.',
          source_ids: ['SRC-CEN-CPGRAMS-GRIEVANCE'],
        },
        {
          title: isHindi ? '2. फाइल रिकॉर्ड के लिए केंद्रीय RTI (rtionline.gov.in)' : '2. Central RTI Online (rtionline.gov.in) for File Records',
          plain_explanation: isHindi
            ? 'RTI अधिनियम, 2005 की धारा 6 के तहत लिखित कारण/स्थिति मांगें (सामान्य जवाब समय सीमा 30 दिन)। RTI शिकायत का विकल्प नहीं है।'
            : 'Request written reasons/records under Section 6 of the RTI Act, 2005 (ordinary 30-day response limit). RTI seeks information and does not directly order disbursement.',
          source_ids: ['SRC-CEN-RTI-2005-S6'],
        },
      ],
      recommended_route: {
        route_type: 'central_cpgrams_grievance',
        label: isHindi ? 'CPGRAMS (pgportal.gov.in) शिकायत पहले; केंद्रीय RTI केवल रिकॉर्ड के लिए' : 'CPGRAMS (pgportal.gov.in) Grievance First; Central RTI Only for Records',
        distinction_note: isHindi
          ? 'CPGRAMS पेंशन/सेवा ठीक कराने के लिए है; rtionline.gov.in केवल केंद्रीय विभागों से लिखित जानकारी लेने के लिए है।'
          : 'CPGRAMS seeks action/resolution; rtionline.gov.in is only for obtaining official records from Central public authorities.',
      },
      what_to_do_first: isHindi
        ? 'अपना PPO नंबर / पेंशन विवरण और बैंक पासबुक तैयार रखें और pgportal.gov.in (CPGRAMS) पर संबंधित मंत्रालय/विभाग के तहत शिकायत दर्ज करें।'
        : 'Keep your PPO / pension ID and bank passbook ready, and lodge a grievance on pgportal.gov.in (CPGRAMS) under the concerned Central department.',
      workflow_steps: [
        {
          step: 1,
          title: isHindi ? 'बैंक और जीवन प्रमाण (Life Certificate) जांचें' : 'Verify Bank Account & Life Certificate Status',
          action: isHindi
            ? 'अपनी पेंशन बैंक शाखा से पुष्टि करें कि खाता सक्रिय है और वार्षिक जीवन प्रमाण (Life Certificate) अपडेट है।'
            : 'Confirm with your pension-disbursing bank branch that the account is active and annual Life Certificate / KYC is updated.',
          where: isHindi ? 'आपकी पेंशन बैंक शाखा' : 'Your pension-disbursing bank branch',
          what_to_say: isHindi
            ? '“मेरी केंद्रीय पेंशन कई महीनों से नहीं आ रही। कृपया चेक करें कि मेरा Life Certificate और KYC अपडेट है या नहीं।”'
            : '"My Central pension has not arrived for months. Please check whether my Life Certificate and KYC are up to date."',
          documents_or_info: [
            isHindi ? 'PPO नंबर (यदि हो) और बैंक पासबुक' : 'PPO number (if available) and bank passbook',
          ],
          what_happens_next: isHindi
            ? 'बैंक स्तर की कमी होने पर वहीं अपडेट हो सकती है; विभाग स्तर की समस्या होने पर कदम 2 करें।'
            : 'If the hold is at the bank, updating it may resolve the issue; otherwise proceed to Step 2.',
          if_it_does_not_work: isHindi
            ? 'CPGRAMS (pgportal.gov.in) पर ऑनलाइन शिकायत दर्ज करें।'
            : 'File a grievance on CPGRAMS (pgportal.gov.in).',
          source_ids: ['SRC-CEN-CPGRAMS-GRIEVANCE'],
        },
        {
          step: 2,
          title: isHindi ? 'CPGRAMS (pgportal.gov.in) पर शिकायत दर्ज करें' : 'Lodge Grievance on CPGRAMS (pgportal.gov.in)',
          action: isHindi
            ? 'pgportal.gov.in पर (या जन सेवा केंद्र CSC के माध्यम से) संबंधित केंद्रीय विभाग चुनकर शिकायत दर्ज करें और रजिस्ट्रेशन नंबर संभालें।'
            : 'Submit a grievance on pgportal.gov.in (or via a CSC) under the concerned Central Ministry/Department and save your registration number.',
          where: isHindi ? 'pgportal.gov.in या नज़दीकी CSC' : 'pgportal.gov.in or nearest CSC',
          what_to_say: isHindi
            ? '“मेरी पेंशन (PPO/खाता संख्या ___) ___ से बंद है। कृपया जांच कर भुगतान बहाल करने की कार्यवाही करें।”'
            : '"My pension (PPO/Ref ___) has stopped since ___. Please review my records and restore eligible payments."',
          documents_or_info: [
            isHindi ? 'शिकायत ड्राफ्ट, PPO कॉपी, पासबुक की अंतिम प्रविष्टि' : 'Grievance draft, PPO copy, recent passbook pages',
          ],
          what_happens_next: isHindi
            ? 'संबंधित केंद्रीय विभाग ऑनलाइन उत्तर देता है। असंतुष्ट होने पर CPGRAMS पर ही अपील की सुविधा उपलब्ध है।'
            : 'The concerned Central department reviews and responds online. If dissatisfied with disposal, CPGRAMS provides an appeal option.',
          if_it_does_not_work: isHindi
            ? 'लिखित फाइल स्थिति जानने के लिए rtionline.gov.in पर RTI आवेदन दें या 15100 (NALSA) पर कानूनी सलाह लें।'
            : 'Use rtionline.gov.in for written file records or call 15100 (NALSA) for legal guidance.',
          source_ids: ['SRC-CEN-CPGRAMS-GRIEVANCE', 'SRC-CEN-RTI-2005-S6'],
        },
      ],
      contacts,
      draft_capability: { available: true, draft_types: ['central_cpgrams_grievance', 'central_rti_status'] },
      human_referral: {
        recommended: false,
        reason: isHindi
          ? 'ऑनलाइन आवेदन में सहायता के लिए जन सेवा केंद्र (CSC) या NALSA (15100) से मदद ले सकते हैं।'
          : 'Visit a CSC for filing assistance or call 15100 (NALSA) if legal help is needed.',
      },
      uncertainty_notes: [],
      sources: [],
      limitations: [],
    }, followUpIntent, isHindi);
  }

  // 3. Universal Multi-Issue & Domain A-I Composer (handles single OR multiple linked issues!)
  const matchedPlaybooks = issues
    .map((iss) => ({ issue: iss, pb: SUB_ISSUE_PLAYBOOKS[iss.sub_issue] }))
    .filter((x) => Boolean(x.pb));

  if (matchedPlaybooks.length > 0) {
    const isUP = jurisdiction.state === 'uttar_pradesh' || jurisdiction.jurisdictionCodes?.includes('IN-UP');
    const detectedIssueCards = matchedPlaybooks.map(({ issue, pb }) => ({
      domain: pb.domain,
      sub_issue: issue.sub_issue,
      title: isHindi ? pb.title_hi : pb.title_en,
      summary: isHindi ? issue.summary_hi : issue.summary_en,
      recommended_route: isHindi ? pb.route_hi : pb.route_en,
      source_ids: isUP ? pb.source_ids_up : pb.source_ids_cen,
    }));

    const rightsAndOptions = matchedPlaybooks.map(({ pb }) => ({
      title: isHindi ? pb.title_hi : pb.title_en,
      plain_explanation: isHindi ? pb.right_hi : pb.right_en,
      source_ids: isUP ? pb.source_ids_up : pb.source_ids_cen,
    }));

    const workflowSteps = matchedPlaybooks.map(({ pb }, index) => {
      const s = isHindi ? pb.step_hi : pb.step_en;
      return {
        step: index + 1,
        title: s.title,
        action: s.action,
        where: s.where,
        what_to_say: s.what_to_say,
        documents_or_info: s.docs,
        what_happens_next: s.next,
        if_it_does_not_work: s.esc,
        source_ids: isUP ? pb.source_ids_up : pb.source_ids_cen,
      };
    });

    // Enrich legacy playbook matches with high-confidence universal sources (e.g. NI s.138 cheque bounce, property documents, BNS/BSA)
    const citedInPlaybook = new Set(detectedIssueCards.flatMap((c) => c.source_ids || []));
    const extraUniversal = (universalRetrieval?.results || [])
      .filter((s) => s.id.startsWith('SRC-UNI-') && s.verification_status === 'verified' && s.retrieval_score >= 0.45 && !citedInPlaybook.has(s.id))
      .slice(0, 2);

    for (const u of extraUniversal) {
      rightsAndOptions.push({
        title: u.title,
        plain_explanation: isHindi ? u.content_hi_plain : u.content_en,
        source_ids: [u.id],
      });
      workflowSteps.push({
        step: workflowSteps.length + 1,
        title: u.title,
        action: (isHindi ? u.content_hi_plain : u.content_en).slice(0, 400),
        where: `${u.issuing_authority} (${u.official_url})`,
        what_to_say: isHindi
          ? `“कृपया ${u.title} के तहत मेरी समस्या की प्रक्रिया और संबंधित रिकॉर्ड बताएं।”`
          : `"Please guide me on the official process under ${u.title}."`,
        documents_or_info: [isHindi ? 'संबंधित लिखित दस्तावेज़ व संदर्भ संख्या' : 'Relevant written documents and reference numbers'],
        what_happens_next: isHindi ? 'लागू नियमों व प्रमाणों के आधार पर कार्यवाही होती है।' : 'Proceeds under applicable rules and documentary evidence.',
        if_it_does_not_work: isHindi ? '15100 (NALSA / DLSA) से मुफ्त कानूनी सहायता लें।' : 'Consult DLSA / NALSA (15100) for free legal aid.',
        source_ids: [u.id],
      });
    }

    const draftTypes = Array.from(new Set(matchedPlaybooks.flatMap(({ pb }) => pb.drafts || [])));
    const recommendHuman = matchedPlaybooks.some(({ pb }) => pb.recommendHuman);
    const hasPartialStateCaveat = Boolean(jurisdiction.note);

    const summaryTitles = detectedIssueCards.map((c) => c.title).join(isHindi ? ' और ' : ' & ');
    const problemSummary =
      matchedPlaybooks.length > 1
        ? isHindi
          ? `हक़ ने आपकी बात में ${matchedPlaybooks.length} जुड़े हुए मुद्दे पहचाने हैं: ${summaryTitles}। दोनों के लिए अलग-अलग रास्ते नीचे दिए गए हैं।`
          : `Haq identified ${matchedPlaybooks.length} distinct issues in your problem: ${summaryTitles}. Separate options and steps for each are organized below.`
        : isHindi
          ? `आपकी समस्या "${summaryTitles}" से जुड़ी है। नीचे इसके अधिकार, संबंधित विभाग और आसान कदम दिए गए हैं।`
          : `Your problem relates to ${summaryTitles}. Below are your relevant rights, authorities, and practical steps.`;

    const whatThisMeans =
      matchedPlaybooks.length > 1
        ? isHindi
          ? `एक ही समस्या में एक से अधिक कानूनी या सरकारी पहलू जुड़े हैं (${summaryTitles})। इन्हें एक में मिलाने के बजाय हर हिस्से के सही विभाग और रिकॉर्ड पर काम करना ज़रूरी है।`
          : `Your situation involves multiple connected concerns (${summaryTitles}). Rather than treating this as one generic complaint, each issue has its own official channel and supporting records explained below.`
        : isHindi
          ? `${matchedPlaybooks[0].pb.right_hi}`
          : `${matchedPlaybooks[0].pb.right_en}`;

    const firstAction = isHindi
      ? `${workflowSteps[0].title}: ${workflowSteps[0].action}`
      : `${workflowSteps[0].title}: ${workflowSteps[0].action}`;

    const extraUncertainty = hasPartialStateCaveat ? [jurisdiction.note] : [];

    return applyFollowUpStyle({
      status: 'guidance_ready',
      mode: 'local_fallback',
      language,
      pii_redacted: piiRedacted,
      problem_summary: problemSummary,
      detected_issues: detectedIssueCards,
      urgency: isUrgentSafety || safetyAlert ? 'urgent' : 'normal',
      safety_strip: isUrgentSafety
        ? {
            message: isHindi
              ? 'यदि अभी खतरा है तो तुरंत 112 या 181 पर कॉल करें।'
              : 'If you are in immediate danger, call 112 or 181 right away.',
            contacts: emergencyContacts,
          }
        : null,
      safety_alert: safetyAlert,
      jurisdiction,
      what_this_means: whatThisMeans,
      rights_and_options: rightsAndOptions,
      recommended_route: {
        route_type: matchedPlaybooks.map((m) => m.issue.sub_issue).join('+'),
        label: detectedIssueCards.map((c) => c.recommended_route).join(' | '),
      },
      what_to_do_first: firstAction,
      workflow_steps: workflowSteps,
      contacts,
      draft_capability: { available: draftTypes.length > 0, draft_types: draftTypes },
      human_referral: {
        recommended: recommendHuman,
        reason: recommendHuman
          ? isHindi
            ? 'इस मामले के तथ्यों की सही जांच और आवेदन के लिए DLSA (15100) या Tele-Law (CSC) से सलाह लेना उपयोगी रहेगा।'
            : 'Consult free legal aid via DLSA (15100) or Tele-Law at a CSC to verify facts and next steps.'
          : isHindi
            ? 'ऑनलाइन आवेदन में सहायता के लिए नज़दीकी जन सेवा केंद्र (CSC) या NALSA 15100 से मदद ले सकते हैं।'
            : 'Visit a nearby CSC for filing help or call 15100 (NALSA) if legal guidance is needed.',
      },
      uncertainty_notes: extraUncertainty,
      sources: [],
      limitations: [],
    }, followUpIntent, isHindi);
  }

  // 4. Universal Dynamic Open-Ended Retrieval Composer (replaces rigid Domain J topic-pack refusal)
  const isUP = jurisdiction.state === 'uttar_pradesh' || jurisdiction.jurisdictionCodes?.includes('IN-UP');
  const universalMatches = (universalRetrieval?.results || []).filter(
    (s) => s.verification_status === 'verified' && s.retrieval_score >= 0.45
  );
  const supersededNotices = universalRetrieval?.superseded_notices || [];
  const discoveredSources = discoveryResult?.discovered_sources || [];

  if (universalMatches.length > 0) {
    const topMatches = universalMatches.slice(0, 4);
    const primary = topMatches[0];
    const detectedIssueCards = topMatches.map((src, idx) => ({
      domain: src.category_domain || src.domain_tag || 'public_services',
      sub_issue: src.subjects?.[0] || `universal_${idx + 1}`,
      title: src.title,
      summary: (isHindi ? src.content_hi_plain : src.content_en).slice(0, 220),
      recommended_route: `${src.issuing_authority} (${src.official_url})`,
      source_ids: [src.id],
    }));

    const rightsAndOptions = topMatches.map((src) => ({
      title: src.title,
      plain_explanation: isHindi ? src.content_hi_plain : src.content_en,
      source_ids: [src.id],
    }));

    const workflowSteps = topMatches.map((src, idx) => {
      const passage = src.matched_passage;
      const excerpt = passage ? (isHindi && passage.text_hi ? passage.text_hi : passage.text_en) : '';
      return {
        step: idx + 1,
        title: isHindi ? `${src.title} — आधिकारिक प्रक्रिया` : `${src.title} — Official Action`,
        action: excerpt || (isHindi ? src.content_hi_plain : src.content_en),
        where: `${src.issuing_authority} (${src.official_url})`,
        what_to_say: isHindi
          ? `“कृपया ${src.title} से संबंधित मेरी समस्या की जांच कर आधिकारिक मार्गदर्शन / संदर्भ संख्या उपलब्ध कराएं।”`
          : `"Please review my issue under ${src.title} and provide an official acknowledgment or tracking number."`,
        documents_or_info: [
          isHindi ? 'पहचान प्रमाण, संबंधित रसीद/नोटिस/समझौता व तारीखवार विवरण' : 'Basic ID, relevant notices/receipts/agreements, and factual date timeline',
        ],
        what_happens_next: isHindi
          ? 'संबंधित प्राधिकरण या पोर्टल नियमों और प्रस्तुत प्रमाणों के आधार पर कार्रवाई करता है।'
          : 'The concerned authority or portal reviews your submission under applicable rules and supporting records.',
        if_it_does_not_work: isHindi
          ? 'यदि समाधान न हो तो 15100 (NALSA / DLSA), Tele-Law (CSC) या जनसुनवाई/CPGRAMS पर एस्केलेट करें।'
          : 'If unresolved, escalate via CPGRAMS/Jan Sunwai or consult NALSA (15100) / DLSA / Tele-Law.',
        source_ids: [src.id],
      };
    });

    const transitionNote =
      supersededNotices.length > 0
        ? supersededNotices
            .map((n) => (isHindi ? n.explanation_hi : n.explanation_en))
            .join(' ')
        : '';

    const draftTypes = ['departmental_representation', isUP ? 'up_rti_status' : 'central_rti_status'];
    if (topMatches.some((m) => m.subjects?.includes('grievance') || m.jurisdiction_code === 'IN-CENTRAL')) {
      draftTypes.push('central_cpgrams_grievance');
    }

    const extraUncertainty = [];
    if (jurisdiction.note) extraUncertainty.push(jurisdiction.note);
    if (transitionNote) extraUncertainty.push(transitionNote);
    if (discoveredSources.length > 0 && discoveryResult?.limitation_note) {
      extraUncertainty.push(discoveryResult.limitation_note);
    }

    return applyFollowUpStyle({
      status: 'guidance_ready',
      mode: 'local_fallback',
      language,
      pii_redacted: piiRedacted,
      problem_summary: isHindi
        ? `हक़ ने आपकी समस्या से जुड़े ${topMatches.length} आधिकारिक स्रोत पहचाने हैं (प्रमुख: ${primary.title})।`
        : `Haq retrieved ${topMatches.length} official source(s) matching your query, led by ${primary.title}.`,
      detected_issues: detectedIssueCards,
      urgency: isUrgentSafety || safetyAlert ? 'urgent' : 'normal',
      safety_strip: isUrgentSafety
        ? {
            message: isHindi
              ? 'यदि अभी खतरा है तो तुरंत 112 या 181 पर कॉल करें।'
              : 'If you are in immediate danger, call 112 or 181 right away.',
            contacts: emergencyContacts,
          }
        : null,
      safety_alert: safetyAlert,
      jurisdiction,
      what_this_means: transitionNote
        ? `${isHindi ? primary.content_hi_plain : primary.content_en} ${transitionNote}`
        : isHindi
          ? primary.content_hi_plain
          : primary.content_en,
      rights_and_options: rightsAndOptions,
      recommended_route: {
        route_type: 'universal_dynamic_retrieval',
        label: topMatches.map((m) => m.title).slice(0, 2).join(' | '),
        distinction_note: transitionNote || undefined,
      },
      what_to_do_first: isHindi
        ? `${primary.title} (${primary.official_url}) के अंतर्गत अपने सभी दस्तावेज़ तैयार करें और नीचे दिए चरणों का पालन करें।`
        : `Start by reviewing ${primary.title} (${primary.official_url}) and gathering your written records per Step 1 below.`,
      workflow_steps: workflowSteps,
      contacts: contacts.length > 0 ? contacts : emergencyContacts,
      draft_capability: { available: true, draft_types: Array.from(new Set(draftTypes)) },
      human_referral: {
        recommended: topMatches.some((m) => m.authority_level === 'primary_statute' || m.authority_level === 'framework_and_civil'),
        reason: isHindi
          ? 'तथ्यों और स्थानीय प्रक्रिया की पुष्टि के लिए DLSA (15100) या Tele-Law (CSC) से मार्गदर्शन लिया जा सकता है।'
          : 'You can verify case-specific facts and local forum procedures via NALSA/DLSA (15100) or Tele-Law at a CSC.',
      },
      uncertainty_notes: extraUncertainty,
      sources: [],
      limitations: [],
    }, followUpIntent, isHindi);
  }

  return applyFollowUpStyle({
    status: 'insufficient_sources',
    mode: 'local_fallback',
    language,
    pii_redacted: piiRedacted,
    problem_summary: isHindi
      ? 'आपकी समस्या के लिए हक़ के जांचे हुए डेटाबेस में सटीक स्थानीय नियम नहीं मिले, लेकिन नीचे व्यावहारिक शुरुआती कदम, खोजे गए आधिकारिक पोर्टल और मानव सहायता रास्ते दिए गए हैं।'
      : 'Haq’s indexed knowledge base does not contain verified local rules for this specific scenario, so Haq will not guess — below are verified grievance, RTI, legal-aid routes, and any unverified official portals discovered.',
    detected_issues: [
      {
        domain: 'general_other',
        sub_issue: 'open_ended_citizen_problem',
        title: isHindi ? 'अन्य दैनिक समस्या — सत्यापित सामान्य प्रशासनिक व कानूनी सहायता रास्ता' : 'Open-Ended Everyday Issue — Verified Grievance, RTI & Legal-Aid Path',
        summary: isHindi
          ? 'सरकारी विभाग हेतु जनसुनवाई (1076)/CPGRAMS, रिकॉर्ड हेतु RTI और कानूनी परामर्श हेतु DLSA (15100)।'
          : 'Use Jan Sunwai (1076) / CPGRAMS for civic/govt delays, RTI for written records, and DLSA (15100) for legal guidance.',
        recommended_route: isHindi ? 'DLSA (15100) / जनसुनवाई 1076 / Tele-Law' : 'DLSA (15100) / Jan Sunwai 1076 / Tele-Law',
        source_ids: isUP ? ['SRC-UP-IGRS-JANSUNWAI-01', 'SRC-CEN-NALSA-TELELAW', 'SRC-CEN-RTI-2005-S6'] : ['SRC-CEN-NALSA-TELELAW', 'SRC-CEN-CPGRAMS-GRIEVANCE'],
      },
    ],
    urgency: 'normal',
    safety_strip: null,
    safety_alert: safetyAlert,
    jurisdiction,
    what_this_means: isHindi
      ? 'हक़ गलत या अनुमानित कानून नहीं बताता। आपकी समस्या स्थानीय प्रशासन (नगर निकाय/तहसील), किसी विभाग या आपसी दीवानी विवाद से जुड़ी हो सकती है। सबसे सुरक्षित कदम यह है कि सरकारी कार्यालय से जुड़ी समस्या जनसुनवाई (1076)/CPGRAMS पर और कानूनी अधिकार DLSA/Tele-Law से स्पष्ट कराएं।'
      : 'Haq does not fabricate legal rules when specific provisions are not verified in its knowledge base. Depending on whether your issue involves a local civic/government department or a private dispute, the verified starting routes below connect you safely to human support or official portals.',
    rights_and_options: [
      {
        title: isHindi ? 'मुफ्त कानूनी सलाह — NALSA (15100) व Tele-Law (CSC)' : 'Free Legal Advice — NALSA (15100) & Tele-Law (CSC)',
        plain_explanation: isHindi
          ? 'पात्र नागरिक DLSA या नज़दीकी जन सेवा केंद्र (CSC) पर Tele-Law के माध्यम से वकील से सीधी बात कर सकते हैं।'
          : 'Eligible citizens can speak directly with a panel lawyer via DLSA (15100) or Tele-Law at a nearby CSC.',
        source_ids: ['SRC-CEN-NALSA-TELELAW'],
      },
      {
        title: isHindi ? 'सरकारी सेवा शिकायत व लिखित रिकॉर्ड (जनसुनवाई / CPGRAMS / RTI)' : 'Public Grievance & Official Records (Jan Sunwai / CPGRAMS / RTI)',
        plain_explanation: isHindi
          ? 'यदि मामला किसी सरकारी विभाग या स्थानीय निकाय से जुड़ा है, तो यूपी में 1076 (jansunwai.up.nic.in) या केंद्र में CPGRAMS (pgportal.gov.in) पर शिकायत और RTI से लिखित जवाब लिया जा सकता है।'
          : 'If a government or municipal body is involved, use Jan Sunwai 1076 (UP) / CPGRAMS (Central) for action, and RTI Act 2005 for written records.',
        source_ids: isUP ? ['SRC-UP-IGRS-JANSUNWAI-01', 'SRC-CEN-RTI-2005-S6'] : ['SRC-CEN-CPGRAMS-GRIEVANCE', 'SRC-CEN-RTI-2005-S6'],
      },
    ],
    recommended_route: {
      route_type: 'human_legal_aid_and_general_grievance',
      label: isHindi ? 'मानव कानूनी सहायता (DLSA / 15100) + जनसुनवाई 1076 / CPGRAMS' : 'Human Legal Aid (DLSA / 15100) + Jan Sunwai 1076 / CPGRAMS',
    },
    what_to_do_first: isHindi
      ? 'यदि बात सरकारी विभाग/नगर निकाय की है तो 1076 (या pgportal.gov.in) पर शिकायत नंबर लें; यदि कानूनी सलाह चाहिए तो 15100 (NALSA) पर कॉल करें। आपातकाल में 112 पर कॉल करें।'
      : 'If a government/municipal authority is involved, log a grievance on 1076 (UP) or pgportal.gov.in (Central); for legal classification, call 15100 (NALSA). Call 112 in an emergency.',
    workflow_steps: [
      {
        step: 1,
        title: isHindi ? 'समस्या के तथ्य और उपलब्ध कागज़ एकत्र कर मानव विशेषज्ञ से जांचें' : 'Gather Facts/Documents & Verify Exact Forum via Free Legal Aid',
        action: isHindi
          ? 'तारीखवार विवरण और संबंधित फोटो/रसीद लेकर DLSA कार्यालय या CSC Tele-Law में पैनल वकील से सही विभाग और कानूनी विकल्प पूछें।'
          : 'Take your timeline, photos, and any receipts/notices to DLSA (15100) or a CSC Tele-Law kiosk to confirm the exact department or court.',
        where: isHindi ? 'DLSA लखनऊ / 15100 / जन सेवा केंद्र (Tele-Law) / 1076' : 'DLSA Lucknow / 15100 / CSC Tele-Law / Jan Sunwai 1076',
        what_to_say: isHindi
          ? '“मेरी समस्या इस प्रकार है। कृपया बताएं कि इसके लिए कौन-सा सरकारी विभाग, पोर्टल या कानूनी रास्ता लागू होता है और क्या मैं मुफ्त कानूनी सहायता का पात्र हूँ?”'
          : '"Here are the facts of my problem. Please advise which government office, portal, or legal forum applies, and whether I qualify for free legal aid."',
        documents_or_info: [
          isHindi ? 'घटना की फोटो, रसीद, नोटिस या आवेदन संख्या (यदि हो)' : 'Photos, receipts, notices, or prior application numbers (if any)',
        ],
        what_happens_next: isHindi
          ? 'वकील या जन सेवा अधिकारी सही विभाग/प्रक्रिया स्पष्ट करेंगे।'
          : 'A panel lawyer or grievance officer identifies the exact applicable local authority.',
        if_it_does_not_work: isHindi
          ? 'सरकारी विभाग के लिखित जवाब के लिए RTI अधिनियम 2005 (rtionline.up.gov.in / rtionline.gov.in) का उपयोग करें।'
          : 'Request written official records under the RTI Act 2005 (rtionline.up.gov.in / rtionline.gov.in).',
        source_ids: isUP ? ['SRC-CEN-NALSA-TELELAW', 'SRC-UP-IGRS-JANSUNWAI-01'] : ['SRC-CEN-NALSA-TELELAW', 'SRC-CEN-CPGRAMS-GRIEVANCE'],
      },
    ],
    contacts: contacts.filter((c) => c.category === 'legal_aid' || c.category === 'grievance' || c.is_emergency),
    draft_capability: { available: true, draft_types: ['departmental_representation', isUP ? 'up_rti_status' : 'central_rti_status'] },
    human_referral: {
      recommended: true,
      reason: isHindi
        ? 'इस विशेष विषय के लिए विशिष्ट स्थानीय नियम सत्यापित नहीं हैं — कृपया DLSA (15100) या Tele-Law से पुष्टि करें।'
        : 'Specific local rules for this topic are outside Haq’s verified dataset — please confirm with DLSA (15100) or Tele-Law.',
    },
    uncertainty_notes: [
      isHindi
        ? 'यह समस्या विशिष्ट पूर्व-सत्यापित पैक से बाहर है; सटीक स्थानीय नियम व शुल्क संबंधित विभाग या वकील से पुष्टि करें।'
        : 'This specific scenario goes beyond pre-verified statute packs; confirm local municipal/civil rules with DLSA or the concerned department.',
      ...(discoveryResult?.limitation_note ? [discoveryResult.limitation_note] : []),
    ],
    sources: [],
    limitations: [],
  }, followUpIntent, isHindi);
}

export function buildLocalFallbackGuidance(opts) {
  const isHindi = opts.language === 'hi' || opts.language === 'hinglish';
  const base = buildBaseLocalGuidance(opts);
  return applyFollowUpStyle(base, opts.followUpIntent || 'new', isHindi, opts.responseMode || 'detailed');
}
