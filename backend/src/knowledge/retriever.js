import {
  getConflictsForSourceIds,
  getUniversalRegistryEntries,
  getUniversalSourceById,
  toLegacyCompatibleSource,
} from './registry.js';

const AUTHORITY_WEIGHTS = {
  primary_statute: 1.0,
  subordinate_legislation: 0.9,
  official_notification: 0.85,
  regulator_guideline: 0.85,
  official_portal: 0.8,
  framework_and_civil: 0.78,
  administrative_guidance: 0.72,
  historical_statute: 0.35,
  historical_portal: 0.35,
  external_discovered: 0.3,
};

// Bilingual Hindi/Hinglish/English concept expansions so queries in any script match official sources
const BILINGUAL_SYNONYMS = [
  { trigger: /\b(landlord|tenant|kirayedar|makan malik|deposit|security deposit)\b|किराया|मकान मालिक|डिपॉजिट/i, add: 'tenancy rent security deposit agreement' },
  { trigger: /\b(property document|sale deed|bainama|iqrarnama|gpa|power of attorney|registry|encumbrance)\b|बैनामा|रजिस्ट्री|संपत्ति/i, add: 'property sale deed registration mutation encumbrance' },
  { trigger: /\b(notice|show cause|show-cause|demand notice)\b|नोटिस/i, add: 'government notice din show cause reply deadline' },
  { trigger: /\b(income tax|itr|tds|26as|ais|143\(1\))\b|आयकर/i, add: 'income tax itr refund tds din e-nivaran' },
  { trigger: /\b(gst|cgst|sgst|gstin)\b/i, add: 'gst notice portal selfservice' },
  { trigger: /\b(passport|police verification|rpo)\b|पासपोर्ट/i, add: 'passport seva police verification rpo' },
  { trigger: /\b(driving licence|driving license|dl|rc|vahan|sarathi|challan|e-challan|traffic)\b|लाइसेंस|चालान/i, add: 'parivahan driving licence rc echallan traffic' },
  { trigger: /\b(voter|epic|election|blo)\b|वोटर|मतदाता/i, add: 'voter id epic eci 1950' },
  { trigger: /\b(rera|builder|flat|possession)\b|बिल्डर|फ्लैट/i, add: 'rera builder delay possession homebuyer' },
  { trigger: /\b(cheque|check bounce|dishonour|dishonor|138)\b|चेक बाउंस/i, add: 'cheque bounce dishonour section 138 ni act' },
  { trigger: /\b(court|case status|cnr|hearing|lok adalat)\b|अदालत|लोक अदालत|मुकदमा/i, add: 'ecourts case status cnr lok adalat' },
  { trigger: /\b(panchayat|gram sabha|pradhan|sarpanch|bdo|village)\b|पंचायत|ग्राम|सरपंच|गांव/i, add: 'gram panchayat egramswaraj bdo rural' },
  { trigger: /\b(municipal|nagar nigam|nagar palika|birth certificate|death certificate|garbage|drain)\b|नगर निगम|जन्म प्रमाण|मृत्यु प्रमाण/i, add: 'municipal corporation birth death certificate crsorgi' },
  { trigger: /\b(train|railway|irctc|tdr|pnr)\b|रेलवे|ट्रेन/i, add: 'railmadad 139 railway ticket refund' },
  { trigger: /\b(imei|stolen phone|lost phone|fake sim|spam call|scam call)\b|फर्जी सिम|मोबाइल चोरी/i, add: 'sanchar saathi ceir tafcop chakshu telecom' },
  { trigger: /\b(adulterat|expired food|fssai|food poisoning|unhygienic)\b|मिलावट/i, add: 'fssai food safety foscos adulteration' },
  { trigger: /\b(mental health|depression|suicide help|counselling|tele manas)\b|मानसिक/i, add: 'tele manas 14416 mental health disability rpwd' },
  { trigger: /\b(maternity|pregnant|pregnancy|pmmvy)\b|मातृत्व|गर्भवती/i, add: 'maternity benefit 26 weeks pmmvy' },
  { trigger: /\b(scheme|yojana|apply|eligibility|subsidy)\b|योजना|आवेदन/i, add: 'myscheme government schemes eligibility portal' },
  { trigger: /\b(ipc|420|379|498a|506|crpc|154|125|65b|evidence act|edaakhil|e-daakhil)\b/i, add: 'bns bnss bsa 2023 ejagriti superseded repealed' },
  { trigger: /\b(rti|right to information|pio)\b|आरटीआई|सूचना का अधिकार/i, add: 'rti 2005 section 6 pio rtionline' },
];

const STOP_WORDS = new Set([
  'the', 'is', 'in', 'at', 'of', 'and', 'or', 'to', 'for', 'my', 'me', 'i', 'a', 'an', 'on', 'by', 'with',
  'from', 'not', 'are', 'was', 'has', 'have', 'how', 'what', 'can', 'do', 'does', 'hai', 'hain', 'ka', 'ki',
  'ke', 'ko', 'se', 'mein', 'me', 'par', 'aur', 'nahi', 'kya', 'kaise', 'mera', 'meri', 'mere', 'mujhe',
]);

export function tokenizeForSearch(text) {
  const raw = String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  return Array.from(new Set(raw));
}

function expandQueryText(query) {
  let expanded = String(query || '');
  for (const syn of BILINGUAL_SYNONYMS) {
    if (syn.trigger.test(expanded)) {
      expanded += ` ${syn.add}`;
    }
  }
  return expanded;
}

function charTrigrams(text) {
  const clean = String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  const grams = new Map();
  if (clean.length < 3) return grams;
  for (let i = 0; i <= clean.length - 3; i += 1) {
    const g = clean.slice(i, i + 3);
    grams.set(g, (grams.get(g) || 0) + 1);
  }
  return grams;
}

function cosineMaps(mapA, mapB) {
  if (mapA.size === 0 || mapB.size === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [k, v] of mapA.entries()) {
    normA += v * v;
    if (mapB.has(k)) dot += v * mapB.get(k);
  }
  for (const v of mapB.values()) normB += v * v;
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

function cosineVectors(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  for (let i = 0; i < a.length; i += 1) dot += a[i] * b[i];
  return Math.max(0, dot);
}

function computeFreshnessScore(lastCheckedAt) {
  const ms = Date.parse(lastCheckedAt || '');
  if (!Number.isFinite(ms)) return 0.3;
  const days = Math.max(0, (Date.now() - ms) / (1000 * 60 * 60 * 24));
  if (days <= 90) return 1.0;
  if (days <= 180) return 0.75;
  return 0.35;
}

function computeJurisdictionScore(sourceCode, allowedCodes) {
  if (!allowedCodes || allowedCodes.length === 0) return 0.5;
  if (allowedCodes.includes(sourceCode)) {
    if (sourceCode !== 'IN-CENTRAL') return 1.0;
    return 0.85;
  }
  return 0;
}

function scoreBM25Like(queryTokens, docText, avgDocLen = 95) {
  if (queryTokens.length === 0) return 0;
  const docTokens = tokenizeForSearch(docText);
  if (docTokens.length === 0) return 0;
  const tfMap = new Map();
  for (const tok of docTokens) tfMap.set(tok, (tfMap.get(tok) || 0) + 1);

  const k1 = 1.4;
  const b = 0.65;
  let score = 0;
  let matchedCount = 0;
  for (const qt of queryTokens) {
    let tf = tfMap.get(qt) || 0;
    // Allow prefix match only for longer domain stems (>= 5 chars) to avoid short false positives like "call" -> "callsign"
    if (tf === 0 && qt.length >= 5) {
      for (const dt of docTokens) {
        if (dt.length >= 5 && (dt.startsWith(qt.slice(0, 5)) || qt.startsWith(dt.slice(0, 5)))) {
          tf += 0.5;
          break;
        }
      }
    }
    if (tf > 0) {
      matchedCount += tf >= 1 ? 1 : 0.5;
      const denom = tf + k1 * (1 - b + b * (docTokens.length / avgDocLen));
      score += (tf * (k1 + 1)) / denom;
    }
  }
  const coverageRatio = matchedCount / Math.max(1, queryTokens.length);
  return Math.min(1, (score / Math.max(3.2, queryTokens.length * 1.05)) * (0.45 + 0.55 * coverageRatio));
}

function selectBestPassage(source, queryTokens) {
  const passages = Array.isArray(source.passages) && source.passages.length > 0
    ? source.passages
    : [{
        passage_id: `${source.source_id}#P1`,
        section: source.section_ref || source.source_name,
        text_en: source.content_en,
        text_hi: source.content_hi_plain || '',
      }];

  let best = passages[0];
  let bestHits = -1;
  for (const p of passages) {
    const pHay = `${p.section} ${p.text_en} ${p.text_hi}`.toLowerCase();
    const hits = queryTokens.reduce((acc, tok) => (pHay.includes(tok) ? acc + 1 : acc), 0);
    if (hits > bestHits) {
      bestHits = hits;
      best = p;
    }
  }
  return best;
}

export function detectSupersededQueryReferences(query, { includeDetails = true } = {}) {
  const q = String(query || '');
  const notices = [];
  const boostActiveIds = new Set();

  const rules = [
    {
      regex: /\b(ipc|indian penal code|420|379|498a|506|302)\b/i,
      histId: 'SRC-HIST-IPC-1860',
      activeId: 'SRC-UNI-BNS-2023-CORE',
      noteEn: 'IPC 1860 was replaced by Bharatiya Nyaya Sanhita, 2023 (BNS) from 1 July 2024 (e.g., IPC 420 -> BNS 318, IPC 379 -> BNS 303, IPC 498A -> BNS 85, IPC 506 -> BNS 351). IPC still applies only to offences committed before 1 July 2024.',
      noteHi: 'IPC 1860 को 1 जुलाई 2024 से BNS 2023 ने प्रतिस्थापित किया है (जैसे IPC 420 -> BNS 318, IPC 379 -> BNS 303, IPC 498A -> BNS 85)। 1 जुलाई 2024 से पहले की घटनाओं पर पुरानी IPC लागू रहती है।',
    },
    {
      regex: /\b(crpc|154\s*crpc|crpc\s*154|125\s*crpc|crpc\s*125|156\(3\))\b/i,
      histId: 'SRC-HIST-CRPC-1973',
      activeId: 'SRC-CEN-BNSS-2023-S173',
      noteEn: 'CrPC 1973 was replaced by Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS) from 1 July 2024 (CrPC s.154 FIR -> BNSS s.173; CrPC s.125 Maintenance -> BNSS s.144).',
      noteHi: 'CrPC 1973 को 1 जुलाई 2024 से BNSS 2023 ने प्रतिस्थापित किया है (CrPC 154 FIR -> BNSS 173; CrPC 125 भरण-पोषण -> BNSS 144)।',
    },
    {
      regex: /\b(indian evidence act|evidence act|65b|65-b)\b/i,
      histId: 'SRC-HIST-IEA-1872',
      activeId: 'SRC-UNI-BSA-2023-S63',
      noteEn: 'Indian Evidence Act 1872 (including Section 65B electronic evidence) was replaced by Bharatiya Sakshya Adhiniyam, 2023 (BSA Section 63) from 1 July 2024.',
      noteHi: 'भारतीय साक्ष्य अधिनियम 1872 (धारा 65B सहित) को 1 जुलाई 2024 से BSA 2023 (धारा 63) ने प्रतिस्थापित किया है।',
    },
    {
      regex: /\b(e-?daakhil|edaakhil)\b/i,
      histId: 'SRC-HIST-EDAAKHIL-2020',
      activeId: 'SRC-CEN-EJAGRITI-COMMISSION',
      noteEn: 'Legacy e-Daakhil consumer filing has been unified into the e-Jagriti portal (e-jagriti.gov.in).',
      noteHi: 'पुराने e-Daakhil पोर्टल को अब आधिकारिक e-Jagriti पोर्टल (e-jagriti.gov.in) में समाहित कर दिया गया है।',
    },
  ];

  for (const r of rules) {
    if (r.regex.test(q)) {
      boostActiveIds.add(r.activeId);
      if (r.histId === 'SRC-HIST-CRPC-1973' && /\b125\b|maintenance/i.test(q)) {
        boostActiveIds.add('SRC-CEN-BNSS-2023-S144');
      }
      if (includeDetails) {
        const histRec = getUniversalSourceById(r.histId);
        notices.push({
          historical_source_id: r.histId,
          historical_title: histRec?.source_name || r.histId,
          superseded_by_id: r.activeId,
          status: histRec?.active_status || 'superseded',
          effective_transition_date: '2024-07-01',
          explanation_en: r.noteEn,
          explanation_hi: r.noteHi,
        });
      }
    }
  }

  return { notices, boostActiveIds: Array.from(boostActiveIds) };
}

export function retrieveUniversalKnowledge({
  query,
  jurisdictionCodes = ['IN-CENTRAL'],
  governmentLevel = null,
  docType = null,
  subjects = [],
  limit = 8,
  includeHistorical = false,
  includeUnverified = false,
  queryEmbedding = null,
} = {}) {
  const expanded = expandQueryText(query);
  const queryTokens = tokenizeForSearch(expanded);
  const queryGrams = charTrigrams(expanded);
  const allowedJurisdictions = new Set(jurisdictionCodes);
  const subjectSet = new Set((subjects || []).filter(Boolean));

  const { notices: supersededNotices, boostActiveIds } = detectSupersededQueryReferences(query);
  const boostSet = new Set(boostActiveIds);

  const candidates = getUniversalRegistryEntries({
    includeHistorical,
    includeUnverified,
    governmentLevel,
    docType,
  }).filter((rec) => allowedJurisdictions.has(rec.jurisdiction_code));

  const scored = candidates
    .map((rec) => {
      const hay = `${rec.source_name} ${rec.section_ref} ${rec.issuing_authority} ${rec.subjects.join(' ')} ${rec.content_en} ${rec.content_hi_plain} ${rec.colloquial_keywords}`;
      const lexicalScore = scoreBM25Like(queryTokens, hay);
      const semanticLocal = cosineMaps(queryGrams, charTrigrams(`${rec.source_name} ${rec.subjects.join(' ')} ${rec.content_en}`));
      const embeddingScore =
        Array.isArray(queryEmbedding) && Array.isArray(rec.embedding)
          ? cosineVectors(queryEmbedding, rec.embedding)
          : semanticLocal;

      const authorityScore = AUTHORITY_WEIGHTS[rec.authority_level] ?? 0.6;
      const jurisScore = computeJurisdictionScore(rec.jurisdiction_code, jurisdictionCodes);
      const freshnessScore = computeFreshnessScore(rec.last_checked_at);

      let subjectBoost = 0;
      if (subjectSet.size > 0 && rec.subjects.some((s) => subjectSet.has(s))) {
        subjectBoost = 0.12;
      }
      const supersededBoost = boostSet.has(rec.source_id) ? 0.35 : 0;

      // Require actual lexical or semantic relevance unless explicitly boosted by a historical->active transition
      const relevanceGate = lexicalScore * 0.65 + embeddingScore * 0.35;
      const metadataScale = Math.min(1, relevanceGate * 2.5);
      const totalScore =
        relevanceGate < 0.14 && !boostSet.has(rec.source_id)
          ? 0
          : lexicalScore * 0.45 +
            embeddingScore * 0.25 +
            (authorityScore * 0.15 + jurisScore * 0.1 + freshnessScore * 0.05) * metadataScale +
            subjectBoost +
            supersededBoost;

      const bestPassage = selectBestPassage(rec, queryTokens);

      return {
        record: rec,
        score: Number(totalScore.toFixed(4)),
        lexicalScore: Number(lexicalScore.toFixed(4)),
        semanticScore: Number(embeddingScore.toFixed(4)),
        bestPassage,
      };
    })
    .filter((item) => item.score > 0.18)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  const conflictWarnings = getConflictsForSourceIds(scored.map((x) => x.record.source_id));

  return {
    query_tokens: queryTokens,
    results: scored.map((item) => ({
      ...toLegacyCompatibleSource(item.record),
      retrieval_score: item.score,
      lexical_score: item.lexicalScore,
      semantic_score: item.semanticScore,
      matched_passage: item.bestPassage,
    })),
    retrieved_passages: scored.map((item) => ({
      source_id: item.record.source_id,
      source_name: item.record.source_name,
      official_url: item.record.official_url,
      authority_level: item.record.authority_level,
      verification_status: item.record.verification_status,
      passage_id: item.bestPassage.passage_id,
      section: item.bestPassage.section,
      excerpt_en: item.bestPassage.text_en,
      excerpt_hi: item.bestPassage.text_hi,
      score: item.score,
    })),
    superseded_notices: supersededNotices,
    conflict_warnings: conflictWarnings,
    top_score: scored[0]?.score || 0,
  };
}
