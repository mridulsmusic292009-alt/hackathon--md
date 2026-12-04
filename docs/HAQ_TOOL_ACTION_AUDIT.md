# Haq — Tool, Action & Integration Inventory Audit

This inventory documents every tool, action, AI capability, scheduled job, and external integration verified in source code, its permission boundary, validation controls, and working status.

---

## 1. AI / LLM Capabilities (`backend/src/ai/gemini.js`)

| Tool / Capability | Registered / Callable | Invoked By | Auth Required | Mutates Data | External Access | Validation & Guardrails | Working Status |
|---|---|---|---|---|---|---|---|
| `geminiAdapter.understandProblem` | Server-only (`@google/genai` `interactions.create`) | `orchestrator.js` (`processCitizenGuidance`) | No (via public `/guide`, `/decision/analyze`; rate-limited `25/min`) | No | Gemini API (`store: false`) | Pre-AI `redactPII()`, strict `UNDERSTANDING_JSON_SCHEMA`, timeout (`15s`), deterministic fallback on failure. | **Working** |
| `geminiAdapter.generateGroundedGuidance` | Server-only (`interactions.create`) | `orchestrator.js` (`processCitizenGuidance`) | No (via `/guide`, `/decision/analyze`; rate-limited `25/min`) | No | Gemini API (`store: false`) | Pre-AI `redactPII()`, `<UNTRUSTED_RETRIEVED_EVIDENCE>` delimiter, `GUIDANCE_JSON_SCHEMA`, post-LLM `validateAndGroundGuidance()` & `enforceSafetyAndRoleGuard()`. | **Working** |
| `geminiAdapter.checkCalibratedSafetyRisk` (`gemini-decision-1`) | Server-only (`v1beta` `decisions.create`) | `orchestrator.js` (when `GEMINI_USE_DECISIONS_SAFETY=true`) | No (triggered inside `/guide`) | No | Gemini API (`v1beta`) | Runs only on `redactedText`; deterministic regex `detectSafetyRisk()` always runs first and cannot be downgraded. | **Working** (gated by env flag) |
| `geminiAdapter.discoverOfficialSourcesWithSearch` (`tools: [{ type: 'google_search' }]`) | Server-only (`interactions.create` with `google_search`) | `knowledge/discovery.js` (`discoverExternalOfficialSources`) & `retrieval/externalResearch.js` | `/knowledge/discover` public (`25/min` AI limit); `/retrieval/research` public (`25/min` AI limit) | No | Gemini API + Google Search grounding | Query redacted via `redactPII()`; every returned URL filtered by `isApprovedOfficialUrl()` (`.gov.in`, `.nic.in`, etc.) and marked `discovered_unverified`. | **Working** |
| `geminiAdapter.embedText` (`gemini-embedding-001`) | Server-only (`models.embedContent`) | Embedding scripts / vector store when DB active | CLI / internal only | No | Gemini Embeddings API | Normalized L2 vector; not exposed directly to browser. | **Working** |

**Key AI Boundary Verification:** Gemini has **no** shell execution, filesystem write, database write, or arbitrary HTTP fetch tools. All consequential actions remain in explicit server REST handlers.

---

## 2. Server-Side Actions, Workflows & Integrations

| Tool / Action / Endpoint | Location | Auth & Ownership Boundary | Mutates Data | External Access | Input & Output Validation | Working Status |
|---|---|---|---|---|---|---|
| **Citizen Guidance & Decision Engine** (`POST /api/v1/guide`, `POST /api/v1/decision/analyze`) | `api.js`, `worker.js`, `orchestrator.js` | Public (`25/min` AI limit, `64KB` cap) | **No** (no conversation storage) | Gemini API (redacted) | `GuideRequestSchema` (Zod), `redactPII`, `detectSafetyRisk`, `validateAndGroundGuidance`. | **Working** |
| **Document Drafter** (`POST /api/v1/draft`, `POST /api/v1/action-centre/drafts/prepare`) | `drafter.js`, `draftEngine.js` | Public (`prepare` checks optional token + `ownerKey` if `case_id` attached) | No (draft-only; never auto-submits) | None | `DraftRequestSchema` / template allowlist, placeholders for missing PII, `draft_only` flags. | **Working** |
| **Document Checklist & Scheme/Authority Discovery** (`/checklist`, `/action-centre/schemes/assist`, `/action-centre/authorities`) | `checklist.js`, `schemeAssistance.js`, `authorityDiscovery.js` | Public read/compute | No | None | `ChecklistRequestSchema`, bounded limits, verified static datasets. | **Working** |
| **Citizen Case CRUD & Action Plans** (`/api/v1/action-centre/cases/*`) | `actionCentre.js`, `caseManager.js`, `worker.js` | **Required**: `requireCitizenIdentity()` (Firebase JWT or 16+ char `x-citizen-token`) or Worker `haq_session` cookie; strict `owner_key` isolation | Yes (in-memory or D1 `citizen_cases`) | None | `CaseCreateSchema` (Zod), status enum validation, `sanitizeCaseForResponse` strips `owner_key`. | **Working** |
| **Case Reminders & Notification Adapter** (`POST/GET/DELETE /api/v1/action-centre/cases/:caseId/reminders`) | `reminders.js`, `actionCentre.js`, `worker.js` | **Required**: Citizen auth + `ownerKey` check | Yes (attaches reminder to owner's case) | External sender disabled by default (`external_opt_in` + `externalSender` required) | `REMINDER_TYPES` enum, strict ISO calendar date check, `source_id` required for official deadlines. | **Working** *(Worker arg-order bug fixed in `FIX-05`)* |
| **Firebase Profile, Preferences & Account Deletion** (`GET/PUT /api/v1/firebase/profile`, `DELETE /api/v1/firebase/account`) | `firebase.js`, `firestoreRepository.js` | **Required**: `requireFirebaseAuth` (`Bearer <idToken>`); `DELETE /account` enforces `checkRevoked: true` | Yes (Firestore `users`, `user_preferences`, cascade delete of `cases`, `documents`, `reminders`) | Firebase Admin / Firestore | `FORBIDDEN_CONVERSATION_KEYS` blocks chat persistence; uid forced from verified JWT, never body. | **Working** |
| **Private Document Upload Gateway** (`POST /api/v1/firebase/storage/upload-check`) | `firebase.js`, `storageService.js`, `storage.rules` | **Required**: `requireFirebaseAuth`; `ownerUid` from verified token | Issues metadata / short-lived v4 write signed URL (`60–900s`) | Google Cloud Storage (when configured) | `sanitizeFileName` blocks `..`, `/`, `\`, `\0`; MIME allowlist (`pdf`, `png`, `jpeg`, `webp`, `txt`); `10 MiB` cap. | **Working** |
| **Admin Source Collection & Ingestion** (`/api/v1/admin/collection/*`, `/api/v1/knowledge/sources` POST, `/api/v1/knowledge/ingest/*`) | `adminCollection.js`, `api.js`, `worker.js`, `pipeline.js` | **Required**: `requireAdminAuth` (constant-time `HAQ_ADMIN_TOKEN` or Firebase `admin: true` claim; `503` if unset) | Yes (collection registry, documents, versions, jobs, D1 `admin_state`) | **Yes** (`safeFetchResource` to `.gov.in` / `.nic.in` only) | `CollectionSourceSchema`, `validateSafeSourceUrl` (HTTPS, private IP/DNS SSRF block, 3-hop redirect re-validation, `5 MiB` cap, dangerous MIME block, `robots.txt`). | **Working** *(Knowledge routes hardened in `FIX-02`)* |
| **Cloud Scheduler Idempotent Jobs** (`POST /api/v1/firebase/jobs/run/:jobType`, `GET /history`) | `firebase.js`, `schedulerJobs.js` | **Required**: `requireAdminOrSchedulerAuth` (`HAQ_ADMIN_TOKEN`, `FIREBASE_SCHEDULER_SECRET`, or Firebase `admin: true`) | Yes (`scheduled_jobs` ledger) | None (unless custom handler supplied) | `SUPPORTED_SCHEDULED_JOBS` allowlist, sanitized idempotency key deduplication. | **Working** |
| **Expansion State Registration & Review** (`POST /api/v1/expansion/states`, `GET /maintenance`, `POST /maintenance/review/:id`) | `expansion.js` | **Required**: `requireAdminAuth` | Yes (in-memory expansion registry / review audit) | None | Schema validation in `indiaJurisdictions.js` & `knowledgeMaintenance.js`; new states default to unverified (`non-auto-verification`). | **Working** |
| **Speech Orchestrator** (`GET /expansion/voice/capabilities`, `POST /expansion/voice/transcribe`) | `voiceAndBandwidth.js` | Public (`64KB` cap on Worker) | **No** (`stores_voice_recordings: false`) | BHASHINI ULCA (if credentials configured; currently unconfigured/fallback) | Returns typed-input fallback cleanly when no audio or adapter is configured. | **Working (Fallback Active)** |

---

## 3. Unmounted / CLI-Only Scripts (Not Exposed via HTTP)
- `backend/scripts/ingest.js`, `backend/scripts/sync-knowledge.js`, `backend/scripts/migrate-to-firestore.js` — CLI operational scripts only; not reachable from frontend or public API routes.
