# HAQ 2.0 — Part 5A Authority & Human Assistance Directory

**Module:** `backend/src/actionCentre/authorityDiscovery.js` (`discoverVerifiedAuthorities`)  
**Endpoint:** `GET /api/v1/action-centre/authorities`

---

## 1. Verified Source Foundation

Wraps `getDirectory()` (`legal-knowledge/directory/contacts.json` — 29 verified contacts) without fabricating phone numbers, emails, or office addresses.

---

## 2. Classification & Jurisdiction Boundary

Groups verified entries across `government_departments`, `district_and_local_authorities`, `legal_aid_services`, `grievance_and_protection_portals`, and `consumer_and_financial_assistance`, exposing `jurisdiction_code`, `service_scope`, `official_source_url`, `last_verified_at`, and `verification_status`.

When queried for a state outside verified Uttar Pradesh (`IN-UP`, `IN-UP-LKO`) and Central (`IN-CENTRAL`) coverage, `jurisdiction_verified: false` is set and only verified national/Central entries (e.g., `NALSA 15100`, `CPGRAMS`, `1915`, `1930`) are returned alongside an explicit disclosure note.
