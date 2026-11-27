# Haq (हक़) — Revised Product Requirements Document (v2)

## 1. Product Vision
Haq is a universal, voice-friendly Indian citizen assistance and legal-navigation platform. Any Indian citizen—especially rural residents, first-time smartphone users, and people with limited formal education—can explain **any everyday problem** in simple Hindi, Hinglish, or English without knowing legal terms, section numbers, schemes, or government departments.

Haq is **not an AI lawyer, advocate, police authority, or court**. It explains verified rights, public entitlements, official portals, and practical next steps without guaranteeing legal outcomes.

## 2. Core Capabilities (Expanded Scope)
1. **Universal Problem Understanding (Multi-Issue & Open-Ended)**
   - Understands Domains A–I:
     - **A. Family & Personal Safety:** Domestic violence (PWDVA 2005), marriage/maintenance (BNSS s.144), child protection (1098 / JJ Act), elderly-parent care (14567 / Maintenance & Welfare of Parents and Senior Citizens Act 2007), family/inheritance disputes.
     - **B. Police & Criminal Justice:** Police complaints & FIR/Zero FIR/e-FIR (BNSS 2023 s.173), lost documents, theft/fraud, cyber & UPI fraud (1930 / cybercrime.gov.in), threats, missing persons.
     - **C. Government Schemes & Benefits:** Old-age/widow/divyang pensions (UP SSPY), ration cards (UP FCS), Aadhaar services (UIDAI 1947), scholarships, farmer support (PM-KISAN), housing (PMAY), labour welfare.
     - **D. Employment & Labour:** Unpaid salary, termination threats/wrongful dismissal, minimum wages, SAMADHAN portal, EPFO (EPFiGMS), ESIC, workplace sexual harassment (POSH / SHe-Box), unorganised worker welfare (e-Shram).
     - **E. Land & Property:** Land ownership records (UP Bhulekh Khatauni), mutation/dakhil-kharij (UP RCCMS/Vaad), boundary/illegal occupation, rent disputes, property registration.
     - **F. Education:** School admissions (RTE Act 2009), scholarship delays (UP Scholarship / NSP), fee grievances, certificates, university complaints (UGC e-Samadhaan).
     - **G. Consumer & Financial:** Defective products/refunds (CPA 2019, NCH 1915, e-Jagriti), banking & unauthorised transactions (RBI CMS 14448), UPI fraud, insurance claims (IRDAI Bima Bharosa), telecom, loans.
     - **H. Public Services & Administration:** Office delays, bribery/vigilance (CVC / anti-corruption), RTI applications (UP RTI Online vs Central RTI Online), public grievances (UP Jan Sunwai 1076 / Central CPGRAMS), electricity (UPPCL 1912), water/municipal, birth/death/caste/income/domicile certificates (UP e-District).
     - **I. Health & Social Welfare:** Public healthcare entitlements, Ayushman Bharat PM-JAY (14555), hospital complaints, disability certificates & UDID (Swavlamban).
     - **J. Other Everyday Problems:** Open-ended analysis that explains what is verified vs uncertain and routes to general administrative/legal-aid support instead of refusing outright.
   - Identifies **multiple linked issues** inside one message (e.g., unpaid wages + job termination threat, or UPI fraud + bank refusal) and surfaces distinct options for each.

2. **Universal 10-Section Action Workflow Engine**
   Shows only relevant sections: Understanding your problem, Possible rights, Available options, Recommended numbered steps, Where to go, What to say, What to carry, What happens next, If this does not work, and Get human assistance.

3. **Multi-Turn Conversation & Follow-Up Support**
   - Supports clarifying missing details (one question at a time), explaining a specific step, simplifying explanations, summarizing the plan, correcting misunderstandings, and switching Hindi/English interface without losing context.

4. **Smart Document Generation (10 Templates)**
   - Generates reviewable drafts with explicit `[PLACEHOLDER]` markers and a **"Fields to Confirm"** checklist before use:
     UP pension grievance, Central CPGRAMS grievance, UP RTI, Central RTI, Consumer complaint (NCH), Police complaint draft, Labour unpaid wages complaint, Scholarship delay application, Departmental representation, and Bank/UPI fraud dispute.
   - Zero auto-submission; every document is explicitly marked draft-only.

5. **Extensible Knowledge Base & State Expansion**
   - Auto-discovers verified source JSON packs (`legal-knowledge/sources/*.json`) and registry files (`domains.json`, `states.json`) alongside PostgreSQL + `pgvector`.
   - Initial verified coverage: **Central Government** and **Uttar Pradesh (Lucknow priority)**. Unsupported states disclose uncertainty without fabricating state portals or addresses.

6. **Smart Public-Service Directory**
   - Independently maintained, searchable directory across national, state, and district levels with verified helplines, portals, descriptions, categories, source URLs, and verification dates.

7. **Safety, Privacy & Reliability Guardrails**
   - Pre-LLM multilingual safety router: immediate physical danger/DV (`112`, `181`, `1090`), child emergencies (`1098`, `112`), elderly distress (`14567`), and active financial/UPI fraud alerts (`1930`).
   - Pre-AI PII redaction (Aadhaar, PAN, IFSC, bank account, OTP, phone), `store: false` on Gemini Interactions API, zero persistent citizen chat tables, redacted HTTP logs, and independent post-generation citation/policy validation.
