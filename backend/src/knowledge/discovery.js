import { hasLiveGeminiKey } from '../config.js';
import { redactPII } from '../privacy/redactor.js';
import { isApprovedOfficialUrl } from './ingestion.js';
import { getAllIndiaJurisdictions, getJurisdictionMeta } from './registry.js';

function buildCuratedOfficialDiscoveryFallback({ query, jurisdiction, language = 'en' }) {
  const isHi = language === 'hi' || language === 'hinglish';
  const results = [];
  const indiaData = getAllIndiaJurisdictions();
  const stateName = jurisdiction?.state;

  // Match official State/UT portal when a specific Indian State or UT was detected
  if (stateName && stateName !== 'uttar_pradesh' && stateName !== 'Other State (Outside UP)') {
    const matchedJurisdiction = (indiaData.jurisdictions || []).find(
      (j) =>
        j.name_en.toLowerCase() === String(stateName).toLowerCase() ||
        j.slug === String(stateName).toLowerCase() ||
        j.code === stateName
    );
    if (matchedJurisdiction && isApprovedOfficialUrl(matchedJurisdiction.official_portal_url)) {
      results.push({
        title: isHi
          ? `${matchedJurisdiction.name_hi} आधिकारिक राज्य पोर्टल`
          : `${matchedJurisdiction.name_en} Official Government Portal`,
        official_url: matchedJurisdiction.official_portal_url,
        issuing_authority: `${matchedJurisdiction.name_en} Government`,
        jurisdiction_code: matchedJurisdiction.code,
        verification_status: 'discovered_unverified',
        is_newly_discovered: true,
        summary: isHi
          ? 'यह राज्य सरकार का आधिकारिक मुख्य पोर्टल है; संबंधित विभाग व स्थानीय प्रक्रिया की पुष्टि यहाँ से करें।'
          : 'Official state government gateway; confirm the exact state department, district portal, and current rules directly here.',
      });
    }
  }

  const q = String(query || '').toLowerCase();
  if (/\b(act|law|section|statute|rule|gazette|amendment)\b|कानून|धारा|अधिनियम/i.test(q)) {
    results.push({
      title: 'India Code — Official Central & State Acts Repository',
      official_url: 'https://www.indiacode.nic.in/',
      issuing_authority: 'Ministry of Law and Justice, Govt. of India',
      jurisdiction_code: 'IN-CENTRAL',
      verification_status: 'discovered_unverified',
      is_newly_discovered: true,
      summary: isHi
        ? 'केंद्रीय व राज्य कानूनों का आधिकारिक पाठ और संशोधन indiacode.nic.in पर जांचें।'
        : 'Search official Central and State Act texts and amendments on indiacode.nic.in.',
    });
  }
  if (/\b(scheme|yojana|subsidy|pension|scholarship|benefit|card)\b|योजना|पेंशन|छात्रवृत्ति/i.test(q)) {
    results.push({
      title: 'myScheme — National Government Schemes Portal',
      official_url: 'https://www.myscheme.gov.in/',
      issuing_authority: 'MeitY, Government of India',
      jurisdiction_code: 'IN-CENTRAL',
      verification_status: 'discovered_unverified',
      is_newly_discovered: true,
      summary: isHi
        ? 'केंद्र व राज्य योजनाओं की पात्रता और आवेदन लिंक myscheme.gov.in पर खोजें।'
        : 'Check scheme eligibility, documents, and official application portals on myscheme.gov.in.',
    });
  }
  if (/\b(court|case|tribunal|hearing|order|summons)\b|अदालत|कोर्ट|केस/i.test(q)) {
    results.push({
      title: 'eCourts Services — Official Case & Court Lookup',
      official_url: 'https://services.ecourts.gov.in/',
      issuing_authority: 'eCommittee, Supreme Court of India',
      jurisdiction_code: 'IN-CENTRAL',
      verification_status: 'discovered_unverified',
      is_newly_discovered: true,
      summary: isHi
        ? 'जिला व तालुका अदालतों की केस स्थिति और आदेश services.ecourts.gov.in पर देखें।'
        : 'Verify court orders, hearing dates, and CNR case status on services.ecourts.gov.in.',
    });
  }

  return results;
}

export async function discoverExternalOfficialSources({
  query,
  jurisdiction = null,
  language = 'en',
  missingInformation = [],
  aiProvider = null,
  searchAdapter = null,
} = {}) {
  const { redactedText } = redactPII(String(query || ''));
  const isHi = language === 'hi' || language === 'hinglish';

  const validatedDiscovered = [];
  let rejectedCount = 0;
  let usedLiveSearch = false;

  const pushIfOfficial = (item) => {
    if (!item?.official_url || !isApprovedOfficialUrl(item.official_url)) {
      if (item?.official_url) rejectedCount += 1;
      return;
    }
    if (validatedDiscovered.some((d) => d.official_url === item.official_url)) return;
    validatedDiscovered.push({
      source_id: `DISC-${validatedDiscovered.length + 1}`,
      title: String(item.title || 'Official Government Resource').slice(0, 180),
      official_url: item.official_url,
      issuing_authority: item.issuing_authority || 'Official Government Portal',
      jurisdiction_code: item.jurisdiction_code || 'IN-CENTRAL',
      verification_status: 'discovered_unverified',
      is_newly_discovered: true,
      summary: String(item.summary || '').slice(0, 400),
    });
  };

  if (typeof searchAdapter === 'function') {
    usedLiveSearch = true;
    const rawItems = await searchAdapter({ redactedQuery: redactedText, jurisdiction, language });
    for (const item of rawItems || []) pushIfOfficial(item);
  } else if (
    hasLiveGeminiKey() &&
    aiProvider &&
    typeof aiProvider.discoverOfficialSourcesWithSearch === 'function'
  ) {
    usedLiveSearch = true;
    try {
      const liveItems = await aiProvider.discoverOfficialSourcesWithSearch({
        redactedQuery: redactedText,
        jurisdiction,
        language,
      });
      for (const item of liveItems || []) pushIfOfficial(item);
    } catch {
      // Fall through cleanly to curated official discovery entrypoints
    }
  }

  if (validatedDiscovered.length === 0) {
    const fallbackEntries = buildCuratedOfficialDiscoveryFallback({
      query: redactedText,
      jurisdiction,
      language,
    });
    for (const item of fallbackEntries) pushIfOfficial(item);
  }

  if (validatedDiscovered.length === 0) {
    return {
      discovery_status: 'no_reliable_source_found',
      used_live_search: usedLiveSearch,
      rejected_non_official_count: rejectedCount,
      missing_information: missingInformation,
      discovered_sources: [],
      limitation_note: isHi
        ? 'इस विशेष प्रश्न के लिए हक़ को कोई सत्यापित या आधिकारिक सरकारी स्रोत ऑनलाइन/डेटाबेस में नहीं मिला। कृपया नज़दीकी DLSA (15100) या संबंधित जिला कार्यालय से पुष्टि करें।'
        : 'Haq could not locate a reliable official government source for this specific query. Please verify directly with the relevant district office or DLSA (15100).',
    };
  }

  return {
    discovery_status: usedLiveSearch ? 'discovered_external_official' : 'discovered_official_entrypoints',
    used_live_search: usedLiveSearch,
    rejected_non_official_count: rejectedCount,
    missing_information: missingInformation,
    discovered_sources: validatedDiscovered,
    limitation_note: isHi
      ? 'ऊपर दिखाए गए बाहरी लिंक आधिकारिक सरकारी डोमेन (.gov.in / .nic.in) से खोजे गए हैं, लेकिन अभी हक़ टीम द्वारा कानूनी रूप से सत्यापित नहीं हैं।'
      : 'External links above point to official Indian government domains (.gov.in / .nic.in) but are newly discovered and not yet legally verified by Haq.',
  };
}

export function getJurisdictionPortalHint(jurisdictionCode) {
  return getJurisdictionMeta(jurisdictionCode)?.official_portal_url || null;
}
