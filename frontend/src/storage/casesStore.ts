import type {
  CaseChecklistStateItem,
  CaseReminder,
  CaseStatus,
  ChecklistItem,
  CitizenCase,
  GuidanceResponse,
  GuidedIntakeContext,
  SavedCitizenDraft,
  TimelineEntry,
  UILanguage,
} from '../types';
import { readLocalJson, writeLocalJson } from './localStore';

const CASES_KEY = 'cases:v1';
const STANDALONE_CHECKLIST_KEY = 'checklist:standalone:v1';
const RECENT_DIR_KEY = 'directory:recent:v1';
const DRAFTS_KEY = 'drafts:v1';
const CITIZEN_TOKEN_KEY = 'citizen_token:v1';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function listCases(): CitizenCase[] {
  const items = readLocalJson<CitizenCase[]>(CASES_KEY, []);
  return Array.isArray(items) ? items : [];
}

function saveCases(cases: CitizenCase[]): CitizenCase[] {
  writeLocalJson(CASES_KEY, cases);
  return cases;
}

export function toCaseChecklistItems(items: ChecklistItem[] = []): CaseChecklistStateItem[] {
  return items.map((item) => ({
    id: item.id,
    label: item.label,
    why_needed: item.why_needed,
    requirement_level: item.requirement_level,
    where_to_get: item.where_to_get,
    source_ids: item.source_ids || [],
    status: 'unavailable',
    obtained_from: '',
  }));
}

export function createCaseFromGuidance(
  guidance: GuidanceResponse,
  opts?: {
    title?: string;
    intake_context?: GuidedIntakeContext;
    language?: UILanguage;
    completed_steps?: number[];
  }
): CitizenCase {
  const now = new Date().toISOString();
  const today = todayIsoDate();
  const completedSet = new Set(opts?.completed_steps ?? []);
  const domains = Array.from(
    new Set([
      ...(guidance.detected_issues || []).map((i) => i.domain).filter(Boolean),
      ...(guidance.query_understanding?.connected_issues || [])
        .map((c) => c.domain_hint || c.subject)
        .filter((v): v is string => Boolean(v)),
    ])
  );
  const subIssues = Array.from(
    new Set([
      ...(guidance.detected_issues || []).map((i) => i.sub_issue || '').filter(Boolean),
      ...(guidance.query_understanding?.connected_issues || [])
        .map((c) => c.sub_issue || c.subject)
        .filter((v): v is string => Boolean(v)),
    ])
  );

  const initialTimeline: TimelineEntry[] = (guidance.workflow_steps || []).map((step) => ({
    id: makeId('step'),
    title: `${step.step}. ${step.title}`,
    date: today,
    department: step.where,
    notes: step.action,
    completed: completedSet.has(step.step),
    provenance: guidance.sources && guidance.sources.length > 0 ? 'official_source_verified' : 'haq_guidance',
    source_ids: step.source_ids || [],
  }));

  const newCase: CitizenCase = {
    id: makeId('case'),
    title: opts?.title?.trim() || guidance.problem_summary.slice(0, 90) || 'Citizen Guidance Case',
    summary: guidance.problem_summary,
    domains,
    sub_issues: subIssues,
    jurisdiction_state: guidance.jurisdiction?.state || null,
    jurisdiction_district: guidance.jurisdiction?.district || null,
    jurisdiction_verified: Boolean(guidance.jurisdiction?.verified),
    language: opts?.language || (guidance.language === 'en' ? 'en' : 'hi'),
    status: guidance.workflow_steps?.length ? 'action_required' : 'understanding',
    recommended_route_label: guidance.recommended_route?.label,
    created_at: now,
    updated_at: now,
    intake_context: opts?.intake_context,
    guidance_snapshot: guidance,
    timeline: initialTimeline,
    checklist: toCaseChecklistItems(guidance.document_checklist || []),
    reminders: [],
  };

  const next = [newCase, ...listCases()];
  saveCases(next);
  return newCase;
}

export function createBlankCase(params: {
  title: string;
  summary: string;
  language: UILanguage;
  state?: string | null;
  district?: string | null;
}): CitizenCase {
  const now = new Date().toISOString();
  const newCase: CitizenCase = {
    id: makeId('case'),
    title: params.title.trim(),
    summary: params.summary.trim(),
    domains: [],
    sub_issues: [],
    jurisdiction_state: params.state || null,
    jurisdiction_district: params.district || null,
    jurisdiction_verified: false,
    language: params.language,
    status: 'new',
    created_at: now,
    updated_at: now,
    timeline: [
      {
        id: makeId('step'),
        title: params.language === 'hi' ? 'मामला बनाया गया' : 'Case created',
        date: todayIsoDate(),
        notes: params.summary.trim(),
        completed: true,
        provenance: 'citizen_entry',
      },
    ],
    checklist: [],
    reminders: [],
  };
  saveCases([newCase, ...listCases()]);
  return newCase;
}

function mapCase(caseId: string, updater: (c: CitizenCase) => CitizenCase): CitizenCase[] {
  const now = new Date().toISOString();
  const next = listCases().map((c) => (c.id === caseId ? { ...updater(c), updated_at: now } : c));
  return saveCases(next);
}

export function updateCaseStatus(caseId: string, status: CaseStatus): CitizenCase[] {
  return mapCase(caseId, (c) => ({ ...c, status }));
}

export function updateCaseDetails(
  caseId: string,
  patch: Partial<Pick<CitizenCase, 'title' | 'summary' | 'status' | 'jurisdiction_state' | 'jurisdiction_district'>>
): CitizenCase[] {
  return mapCase(caseId, (c) => ({ ...c, ...patch }));
}

export function deleteCase(caseId: string): CitizenCase[] {
  const next = listCases().filter((c) => c.id !== caseId);
  return saveCases(next);
}

export function addTimelineStep(caseId: string, entry: Omit<TimelineEntry, 'id'>): CitizenCase[] {
  return mapCase(caseId, (c) => ({
    ...c,
    timeline: [...c.timeline, { ...entry, id: makeId('tl') }],
  }));
}

export function updateTimelineStep(
  caseId: string,
  entryId: string,
  patch: Partial<TimelineEntry>
): CitizenCase[] {
  return mapCase(caseId, (c) => ({
    ...c,
    timeline: c.timeline.map((t) => (t.id === entryId ? { ...t, ...patch } : t)),
  }));
}

export function deleteTimelineStep(caseId: string, entryId: string): CitizenCase[] {
  return mapCase(caseId, (c) => ({
    ...c,
    timeline: c.timeline.filter((t) => t.id !== entryId),
  }));
}

export function upsertChecklistItem(caseId: string, item: CaseChecklistStateItem): CitizenCase[] {
  return mapCase(caseId, (c) => {
    const exists = c.checklist.some((x) => x.id === item.id);
    const checklist = exists
      ? c.checklist.map((x) => (x.id === item.id ? item : x))
      : [...c.checklist, item];
    return { ...c, checklist };
  });
}

export function updateChecklistItem(
  caseId: string,
  itemId: string,
  patch: Partial<CaseChecklistStateItem>
): CitizenCase[] {
  return mapCase(caseId, (c) => ({
    ...c,
    checklist: c.checklist.map((x) => (x.id === itemId ? { ...x, ...patch } : x)),
  }));
}

export function removeChecklistItem(caseId: string, itemId: string): CitizenCase[] {
  return mapCase(caseId, (c) => ({
    ...c,
    checklist: c.checklist.filter((x) => x.id !== itemId),
  }));
}

export function addReminder(caseId: string, reminder: Omit<CaseReminder, 'id' | 'case_id'>): CitizenCase[] {
  return mapCase(caseId, (c) => ({
    ...c,
    reminders: [...c.reminders, { ...reminder, id: makeId('rem'), case_id: caseId }],
  }));
}

export function updateReminder(
  caseId: string,
  reminderId: string,
  patch: Partial<CaseReminder>
): CitizenCase[] {
  return mapCase(caseId, (c) => ({
    ...c,
    reminders: c.reminders.map((r) => (r.id === reminderId ? { ...r, ...patch } : r)),
  }));
}

export function deleteReminder(caseId: string, reminderId: string): CitizenCase[] {
  return mapCase(caseId, (c) => ({
    ...c,
    reminders: c.reminders.filter((r) => r.id !== reminderId),
  }));
}

export function getDueRemindersSummary(cases: CitizenCase[], todayIso = todayIsoDate()) {
  const items: Array<
    CaseReminder & {
      case_title: string;
      is_overdue: boolean;
      is_today: boolean;
    }
  > = [];
  let dueToday = 0;
  let overdue = 0;
  let upcoming = 0;

  for (const c of cases) {
    if (c.status === 'archived') continue;
    for (const r of c.reminders || []) {
      if (r.completed) continue;
      const isOverdue = Boolean(r.due_date && r.due_date < todayIso);
      const isToday = Boolean(r.due_date && r.due_date === todayIso);
      if (isOverdue) overdue += 1;
      else if (isToday) dueToday += 1;
      else upcoming += 1;
      items.push({
        ...r,
        case_title: c.title,
        is_overdue: isOverdue,
        is_today: isToday,
      });
    }
  }

  items.sort((a, b) => a.due_date.localeCompare(b.due_date));
  return { dueToday, overdue, upcoming, activeCount: overdue + dueToday, items };
}

export function loadStandaloneChecklist(): CaseChecklistStateItem[] {
  const items = readLocalJson<CaseChecklistStateItem[]>(STANDALONE_CHECKLIST_KEY, []);
  return Array.isArray(items) ? items : [];
}

export function saveStandaloneChecklist(items: CaseChecklistStateItem[]): void {
  writeLocalJson(STANDALONE_CHECKLIST_KEY, items);
}

export function getRecentDirectoryIds(): string[] {
  const ids = readLocalJson<string[]>(RECENT_DIR_KEY, []);
  return Array.isArray(ids) ? ids : [];
}

export function recordRecentDirectoryId(id: string): string[] {
  const existing = getRecentDirectoryIds().filter((x) => x !== id);
  const next = [id, ...existing].slice(0, 6);
  writeLocalJson(RECENT_DIR_KEY, next);
  return next;
}

export function updateCaseNotes(caseId: string, notes: string[]): CitizenCase[] {
  return mapCase(caseId, (c) => ({
    ...c,
    user_notes: notes.map((n) => n.trim()).filter(Boolean).slice(0, 30),
  }));
}

export function attachServerCaseId(caseId: string, serverCaseId: string): CitizenCase[] {
  return mapCase(caseId, (c) => ({ ...c, server_case_id: serverCaseId }));
}

export function getOrCreateCitizenToken(): string {
  const existing = readLocalJson<string>(CITIZEN_TOKEN_KEY, '');
  if (typeof existing === 'string' && existing.length >= 16) {
    return existing;
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  writeLocalJson(CITIZEN_TOKEN_KEY, token);
  return token;
}

export function listSavedDrafts(): SavedCitizenDraft[] {
  const items = readLocalJson<SavedCitizenDraft[]>(DRAFTS_KEY, []);
  return Array.isArray(items) ? items : [];
}

export function saveDraftLocally(
  draft: Omit<SavedCitizenDraft, 'id' | 'updated_at'> & { id?: string }
): { drafts: SavedCitizenDraft[]; saved: SavedCitizenDraft } {
  const existing = listSavedDrafts();
  const id = draft.id || makeId('draft');
  const saved: SavedCitizenDraft = {
    ...draft,
    id,
    updated_at: new Date().toISOString(),
  };
  const next = [saved, ...existing.filter((d) => d.id !== id)].slice(0, 25);
  writeLocalJson(DRAFTS_KEY, next);
  return { drafts: next, saved };
}

export function deleteSavedDraft(draftId: string): SavedCitizenDraft[] {
  const next = listSavedDrafts().filter((d) => d.id !== draftId);
  writeLocalJson(DRAFTS_KEY, next);
  return next;
}

export function markCasesSyncedFromResults(
  results: Array<{ client_case_id?: string; case_id?: string }>
): CitizenCase[] {
  if (!Array.isArray(results) || results.length === 0) return listCases();
  const byClientId = new Map<string, string>();
  for (const r of results) {
    if (r?.client_case_id && r?.case_id) {
      byClientId.set(r.client_case_id, r.case_id);
    }
  }
  if (byClientId.size === 0) return listCases();
  const existing = listCases();
  let changed = false;
  const next = existing.map((c) => {
    const matchedServerId = byClientId.get(c.id);
    if (matchedServerId && c.server_case_id !== matchedServerId) {
      changed = true;
      return { ...c, server_case_id: matchedServerId };
    }
    return c;
  });
  return changed ? saveCases(next) : existing;
}

export function mergeServerCases(serverRecords: Array<Record<string, unknown>>): CitizenCase[] {
  if (!Array.isArray(serverRecords) || serverRecords.length === 0) return listCases();
  const existing = listCases();
  const byServerId = new Map<string, CitizenCase>();
  const byLocalId = new Map<string, number>();
  existing.forEach((c, idx) => {
    if (c.server_case_id) byServerId.set(c.server_case_id, c);
    byLocalId.set(c.id, idx);
  });
  let changed = false;
  const merged = [...existing];
  for (const raw of serverRecords) {
    const serverId = typeof raw.case_id === 'string' ? raw.case_id : '';
    if (!serverId || byServerId.has(serverId)) continue;
    const clientId = typeof raw.client_case_id === 'string' ? raw.client_case_id : '';
    const existingIdx = clientId ? byLocalId.get(clientId) : undefined;
    if (existingIdx !== undefined) {
      const updatedLocal = { ...merged[existingIdx], server_case_id: serverId };
      merged[existingIdx] = updatedLocal;
      byServerId.set(serverId, updatedLocal);
      changed = true;
      continue;
    }
    const now = new Date().toISOString();
    const mapped: CitizenCase = {
      id: clientId || makeId('case'),
      server_case_id: serverId,
      title: typeof raw.title === 'string' && raw.title.trim() ? raw.title : 'Saved Case',
      summary: typeof raw.problem_summary === 'string' ? raw.problem_summary : '',
      status: 'new',
      jurisdiction_state: typeof raw.jurisdiction_code === 'string' ? raw.jurisdiction_code : null,
      jurisdiction_district: null,
      jurisdiction_verified: true,
      language: 'en',
      domains: Array.isArray(raw.domains) ? raw.domains.map(String) : ['general'],
      sub_issues: Array.isArray(raw.sub_issues) ? raw.sub_issues.map(String) : [],
      created_at: typeof raw.created_at === 'string' ? raw.created_at : now,
      updated_at: typeof raw.updated_at === 'string' ? raw.updated_at : now,
      timeline: [],
      checklist: [],
      reminders: [],
      user_notes: Array.isArray(raw.user_notes) ? raw.user_notes.map(String) : [],
    };
    merged.unshift(mapped);
    byServerId.set(serverId, mapped);
    changed = true;
  }
  return changed ? saveCases(merged) : existing;
}
