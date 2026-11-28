import { getDirectory } from '../rag/store.js';

function mapInstitutionGroup(contact) {
  const cat = String(contact.category || '').toLowerCase();
  if (cat === 'legal_aid') return 'legal_aid_services';
  if (cat === 'consumer' || cat === 'financial_fraud') return 'consumer_and_financial_assistance';
  if (cat === 'grievance' || cat === 'rti' || cat === 'police' || cat === 'emergency' || cat === 'women_support' || cat === 'child_support' || cat === 'elder_support') {
    return 'grievance_and_protection_portals';
  }
  if (contact.jurisdiction_code === 'IN-UP-LKO') return 'district_and_local_authorities';
  return 'government_departments';
}

export function discoverVerifiedAuthorities({
  query = '',
  state = 'uttar_pradesh',
  category = null,
  domain = null,
  level = null,
  language = 'en',
} = {}) {
  const normState = String(state || 'uttar_pradesh').trim().toLowerCase();
  const isVerifiedState = ['uttar_pradesh', 'uttar pradesh', 'up', 'lucknow', 'central', 'all'].includes(normState);

  const jurisdictionCodes = isVerifiedState
    ? normState === 'central'
      ? ['IN-CENTRAL']
      : ['IN-CENTRAL', 'IN-UP', 'IN-UP-LKO']
    : ['IN-CENTRAL'];

  const contacts = getDirectory({
    query,
    jurisdictionCodes,
    categories: category ? [category] : null,
    domains: domain ? [domain] : null,
    level,
  });

  const enriched = contacts.map((c) => ({
    id: c.id,
    name: language === 'en' ? c.service_name_en : c.service_name_hi || c.service_name_en,
    description: language === 'en' ? c.description_en || '' : c.description_hi || c.description_en || '',
    category: c.category,
    institution_group: mapInstitutionGroup(c),
    level: c.level,
    jurisdiction_code: c.jurisdiction_code,
    service_scope: c.jurisdiction_code === 'IN-CENTRAL' ? 'All India (Central)' : c.jurisdiction_code === 'IN-UP' ? 'Uttar Pradesh State' : 'Lucknow District, UP',
    phone_number: c.phone_number,
    operating_hours: c.operating_hours,
    address_or_access: c.address_or_access,
    official_source_url: c.official_source_url,
    source_name: c.source_name,
    last_verified_at: c.last_verified_at,
    verification_status: c.verification_status,
  }));

  const isHi = language === 'hi' || language === 'hinglish';

  return {
    jurisdiction_verified: isVerifiedState,
    coverage_note: isVerifiedState
      ? isHi
        ? 'दिखाए गए संपर्क और पोर्टल केवल सत्यापित केंद्रीय और उत्तर प्रदेश (लखनऊ) स्रोतों से लिए गए हैं।'
        : 'Contacts listed use verified Central and Uttar Pradesh (Lucknow) directory records only; no contact numbers or addresses are inferred.'
      : isHi
        ? 'आपका चुना गया राज्य अभी हक़ की राज्य निर्देशिका में पूरी तरह सत्यापित नहीं है; नीचे केवल सत्यापित राष्ट्रीय/केंद्रीय संपर्क (जैसे DLSA 15100, CPGRAMS, 1915, 1930) दिखाए गए हैं।'
        : 'Selected state is not yet verified in the state directory; showing verified All-India / Central authorities (e.g., NALSA 15100, CPGRAMS, 1915, 1930) without fabricating state numbers.',
    total: enriched.length,
    authorities: enriched,
  };
}
