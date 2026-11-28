# Haq (हक़) 2.0 — Part 3B Research Experience & Citizen UX

**Last Updated:** 2026-11-28  
**Scope:** Citizen-facing research feedback, adaptive answer structure, multi-source explanation linking, `"How we found this information"` transparency, and voice/bilingual UX (`GuidanceView.tsx`, `ResearchDetailsPanel.tsx`, `App.tsx`).

---

## 1. Honest Research Progress Feedback

Because `POST /api/v1/guide` completes as a single synchronous request/response without SSE streaming events, Haq deliberately avoids simulated fake step timers that pretend live background steps are executing.

- **In-Flight Loading (`App.tsx`):** Shows a single truthful accessible `LoadingSkeleton` message in the user's chosen language (*"आपकी समस्या समझकर आधिकारिक स्रोत और प्रासंगिक दस्तावेज़ जांचे जा रहे हैं..."* / *"Understanding your problem and checking official sources..."*).
- **Completed Research Summary (`ResearchDetailsPanel.tsx`):** Once the backend returns, completed stages actually performed (`Understood your question & facts`, `Identified jurisdiction`, `Checked official sources & documents`, `Compared multiple relevant documents`, `Prepared plain-language explanation`) appear inside a collapsed-by-default `"How we found this information"` (`"हमने यह जानकारी कैसे खोज़ी"`) expandable `<InfoPanel>`.

---

## 2. Adaptive Answer Presentation

1. **Simple Questions:** Lead directly with **Understanding Your Problem**, **What This May Mean**, **What To Do First**, grounded options/steps, and concise source cards without exposing technical retrieval internals.
2. **Complex & Multi-Issue Questions:** Automatically render **Connected Issues Identified** cards alongside numbered `Recommended Next Steps`, copyable citizen scripts (`What to say`), and `What to carry (as available)` checklists.
3. **Multi-Source Claim Linking:** When multiple sources support an answer (`data.sources.length > 1`), `GuidanceView.tsx` renders clickable source pills directly below `What This May Mean` (*"Supported by N official sources (jump to evidence below)"*) jumping straight to `#haq-source-<id>`, and attaches page hints (`(p. N)` / `(पृष्ठ N)`) to inline citation tags on issues, options, and steps.
4. **Voice Read-Aloud Integration:** `GuidanceView.tsx` speaks `safety_strip`, `safety_alert`, any active `contradiction_report` caution, `problem_summary`, `what_this_means`, `what_to_do_first`, and numbered steps cleanly in Hindi or English.
