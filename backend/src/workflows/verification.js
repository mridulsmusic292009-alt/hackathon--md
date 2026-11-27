// Rule-based verification & epistemic transparency summary.
// NEVER outputs arbitrary AI confidence percentages — every badge comes from real source & jurisdiction checks.

export function computeVerificationSummary({
  status,
  jurisdiction,
  sources = [],
  humanReferral = { recommended: false },
  missingInfo = [],
  supersededNotices = [],
  discoveredSources = [],
  conflictWarnings = [],
  language = 'hi',
}) {
  const isHi = language === 'hi' || language === 'hinglish';
  const badges = [];

  if (sources.length > 0 && status === 'guidance_ready') {
    badges.push({
      code: 'official_source_identified',
      label: isHi ? 'आधिकारिक स्रोत पहचाने गए' : 'Official source identified',
      tone: 'verified',
    });
  }

  if (!jurisdiction?.verified || jurisdiction?.level === 'unknown' || status === 'unverified_jurisdiction' || Boolean(jurisdiction?.note)) {
    badges.push({
      code: 'local_verification_required',
      label: isHi ? 'स्थानीय/राज्य स्तर की पुष्टि आवश्यक' : 'Procedure requires local verification',
      tone: 'warning',
    });
  }

  if (status === 'insufficient_sources' || (Array.isArray(missingInfo) && missingInfo.length > 0)) {
    badges.push({
      code: 'additional_info_needed',
      label: isHi ? 'अतिरिक्त जानकारी या जांच उपयोगी' : 'Additional information needed',
      tone: 'info',
    });
  }

  if (humanReferral?.recommended) {
    badges.push({
      code: 'human_assistance_recommended',
      label: isHi ? 'मानव / कानूनी सहायता अनुशंसित' : 'Human assistance recommended',
      tone: 'attention',
    });
  }

  const nowMs = Date.now();
  const staleCount = sources.filter((s) => {
    const ms = Date.parse(s.last_verified_at || '');
    return !Number.isFinite(ms) || (nowMs - ms) / (1000 * 60 * 60 * 24) > 180;
  }).length;

  if (staleCount > 0) {
    badges.push({
      code: 'source_recheck_advised',
      label: isHi ? 'स्रोत पोर्टल पर ताज़ा नियम जांचें' : 'Check official portal for latest updates',
      tone: 'warning',
    });
  }

  if (Array.isArray(supersededNotices) && supersededNotices.length > 0) {
    badges.push({
      code: 'historical_law_updated',
      label: isHi ? 'पुराना कानून (IPC/CrPC/IEA) अब BNS/BNSS/BSA 2023 से बदला गया' : 'Historical statute updated to BNS / BNSS / BSA 2023',
      tone: 'warning',
    });
  }

  if (Array.isArray(discoveredSources) && discoveredSources.length > 0) {
    badges.push({
      code: 'newly_discovered_unverified',
      label: isHi ? 'नए खोजे गए आधिकारिक लिंक (असत्यापित)' : 'Newly discovered official portals (unverified)',
      tone: 'info',
    });
  }

  if (Array.isArray(conflictWarnings) && conflictWarnings.length > 0) {
    badges.push({
      code: 'conflicting_source_flagged',
      label: isHi ? 'स्रोत में संभावित विरोधाभास समीक्षा हेतु चिह्नित' : 'Conflicting source detail flagged for review',
      tone: 'attention',
    });
  }

  return {
    badges,
    source_count: sources.length,
    epistemic_breakdown: {
      known:
        sources.length > 0
          ? isHi
            ? `इस उत्तर के कानूनी अधिकार और पोर्टल ${sources.length} सत्यापित सरकारी स्रोतों से लिए गए हैं।`
            : `Applicable rights and official portals above are grounded in ${sources.length} verified official record(s).`
          : isHi
            ? 'आपके विशिष्ट क्षेत्र/विषय के लिए कोई विशिष्ट राज्य-स्तरीय पैक नहीं मिला।'
            : 'No verified state-specific statute pack matched this exact scenario.',
      depends_on_facts: isHi
        ? 'अंतिम पात्रता, समय सीमा और दस्तावेज़ आपकी वास्तविक स्थिति, तारीखों और प्रमाणों पर निर्भर करते हैं।'
        : 'Actual eligibility, exact timelines, and relief depend on your specific facts, dates, and supporting records.',
      needs_verification:
        !jurisdiction?.verified || jurisdiction?.level === 'unknown' || status !== 'guidance_ready'
          ? isHi
            ? 'स्थानीय कार्यालय का सटीक पता, वर्तमान शुल्क और राज्य-विशेष नियम संबंधित पोर्टल या DLSA से सत्यापित करें।'
            : 'Verify local office address, current filing fees, and state-specific rules on the official portal or via DLSA (15100).'
          : isHi
            ? 'कोई भी अर्ज़ी जमा करने से पहले आधिकारिक वेबसाइट पर वर्तमान शुल्क व कार्यालय का समय अवश्य जांच लें।'
            : 'Confirm current fees and local office timings on the official portal before submitting.',
    },
  };
}
