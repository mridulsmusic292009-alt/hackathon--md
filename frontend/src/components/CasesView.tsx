import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  FileText,
  FolderOpen,
  Lock,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  StickyNote,
  Trash2,
} from 'lucide-react';
import {
  fetchServerCases,
  syncCreateServerCase,
  syncCreateServerReminder,
  syncDeleteServerCase,
  syncGuestCasesToServer,
  syncUpdateServerCase,
} from '../api/client';
import { useAuth } from '../auth/AuthContext';
import type {
  CaseReminder,
  CaseStatus,
  CitizenCase,
  ReminderKind,
  TimelineEntry,
  TimelineProvenance,
  UILanguage,
} from '../types';
import {
  addReminder,
  addTimelineStep,
  attachServerCaseId,
  createBlankCase,
  deleteCase,
  deleteReminder,
  deleteTimelineStep,
  getDueRemindersSummary,
  getOrCreateCitizenToken,
  listSavedDrafts,
  markCasesSyncedFromResults,
  mergeServerCases,
  todayIsoDate,
  updateCaseDetails,
  updateCaseNotes,
  updateCaseStatus,
  updateReminder,
  updateTimelineStep,
} from '../storage/casesStore';
import { isPersistentStorageAvailable } from '../storage/localStore';
import {
  AlertBanner,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  FormField,
  IconButton,
  InfoPanel,
  Input,
  PageHeader,
  Select,
  StatusBadge,
  SuccessBanner,
  Tabs,
  Textarea,
  TimelineItem,
  Tooltip,
  type TabOption,
} from './ui';

interface Props {
  lang: UILanguage;
  cases: CitizenCase[];
  onCasesChange: (next: CitizenCase[]) => void;
  onDeleteAllLocalData: () => void;
  initialShowNewForm?: boolean;
  onConsumeInitialShowNewForm?: () => void;
  onOpenChecklistForCase: (caseId: string) => void;
  onOpenDraftWorkspaceForCase?: (caseId: string) => void;
  onResumeOnHome: (c: CitizenCase) => void;
}

const STATUS_META: Record<CaseStatus, { hi: string; en: string }> = {
  new: { hi: 'नया मामला', en: 'New' },
  understanding: { hi: 'समझा जा रहा है', en: 'Understanding' },
  action_required: { hi: 'कार्रवाई बाकी', en: 'Action required' },
  waiting_response: { hi: 'विभाग के जवाब की प्रतीक्षा', en: 'Waiting for department' },
  follow_up_required: { hi: 'फॉलो-अप ज़रूरी', en: 'Follow-up required' },
  resolved: { hi: 'सुलझ गया', en: 'Resolved' },
  archived: { hi: 'संग्रहीत', en: 'Archived' },
};

const CASE_STATUS_ORDER: CaseStatus[] = [
  'new',
  'understanding',
  'action_required',
  'waiting_response',
  'follow_up_required',
  'resolved',
  'archived',
];

const PROVENANCE_LABEL: Record<TimelineProvenance, { hi: string; en: string }> = {
  official_source_verified: { hi: 'आधिकारिक स्रोत आधारित', en: 'Official source verified' },
  haq_guidance: { hi: 'हक़ मार्गदर्शन से', en: 'Haq guidance' },
  citizen_entry: { hi: 'आपकी प्रविष्टि', en: 'Citizen entry' },
};

type PendingConfirm =
  | { type: 'case'; caseId: string; title: string }
  | { type: 'close_case'; caseId: string; title: string }
  | { type: 'step'; caseId: string; entryId: string; title: string }
  | { type: 'reminder'; caseId: string; reminderId: string; title: string }
  | { type: 'wipe' }
  | null;

export function CasesView({
  lang,
  cases,
  onCasesChange,
  onDeleteAllLocalData,
  initialShowNewForm,
  onConsumeInitialShowNewForm,
  onOpenChecklistForCase,
  onOpenDraftWorkspaceForCase,
  onResumeOnHome,
}: Props) {
  const isHi = lang === 'hi';
  const { cfAuth, isAuthenticated, requireGoogleAuth, openSignInPage } = useAuth();
  const [selectedId, setSelectedId] = useState<string | null>(cases[0]?.id || null);
  const [filterMode, setFilterMode] = useState<'active' | 'archived' | 'all'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CaseStatus>('all');

  // New blank case form
  const [showNewForm, setShowNewForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newFormErrors, setNewFormErrors] = useState<{ title?: string; summary?: string }>({});

  // Edit case details form
  const [editingDetails, setEditingDetails] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editDetailsErrors, setEditDetailsErrors] = useState<{ title?: string; summary?: string }>({});

  // Add / edit timeline entry state
  const [stepTitle, setStepTitle] = useState('');
  const [stepDate, setStepDate] = useState(todayIsoDate());
  const [stepRef, setStepRef] = useState('');
  const [stepDept, setStepDept] = useState('');
  const [stepResponse, setStepResponse] = useState('');
  const [stepNextDate, setStepNextDate] = useState('');
  const [stepNotes, setStepNotes] = useState('');
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [stepTitleError, setStepTitleError] = useState<string | undefined>(undefined);

  // Add / edit reminder state
  const [remTitle, setRemTitle] = useState('');
  const [remDate, setRemDate] = useState(todayIsoDate());
  const [remNote, setRemNote] = useState('');
  const [remType, setRemType] = useState<ReminderKind>('citizen_follow_up');
  const [remSourceId, setRemSourceId] = useState('');
  const [editingReminderId, setEditingReminderId] = useState<string | null>(null);
  const [remErrors, setRemErrors] = useState<{ title?: string; date?: string; source?: string }>({});

  // Personal notes state
  const [newNoteText, setNewNoteText] = useState('');

  // Feedback & confirmation dialog state
  const [notifStatus, setNotifStatus] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);

  // Guest-case explicit cloud sync & restore state
  const [migrationDismissed, setMigrationDismissed] = useState(false);
  const [migrationBusy, setMigrationBusy] = useState(false);
  const [migrationError, setMigrationError] = useState<string | null>(null);
  const [restoreBusy, setRestoreBusy] = useState(false);

  const persistent = isPersistentStorageAvailable();
  const reminderSummary = getDueRemindersSummary(cases);
  const unsyncedGuestCases = useMemo(() => cases.filter((c) => !c.server_case_id), [cases]);

  useEffect(() => {
    if (initialShowNewForm) {
      setNewFormErrors({});
      setShowNewForm(true);
      onConsumeInitialShowNewForm?.();
    }
  }, [initialShowNewForm, onConsumeInitialShowNewForm]);

  useEffect(() => {
    if (!isAuthenticated) {
      setMigrationDismissed(false);
      setMigrationError(null);
      setMigrationBusy(false);
    }
  }, [isAuthenticated]);

  async function handleSyncGuestCases() {
    if (unsyncedGuestCases.length === 0 || migrationBusy) return;
    setMigrationBusy(true);
    setMigrationError(null);
    try {
      const synced = await syncGuestCasesToServer(unsyncedGuestCases);
      let nextCases = markCasesSyncedFromResults(synced.results);
      if (Array.isArray(synced.cases) && synced.cases.length > 0) {
        nextCases = mergeServerCases(synced.cases);
      }
      onCasesChange(nextCases);
      setMigrationDismissed(false);
      setFeedbackMessage(
        isHi
          ? `${synced.synced_count} स्थानीय मामले Cloudflare D1 पर सुरक्षित रूप से सिंक हो गए।`
          : `Synced ${synced.synced_count} local case(s) to Cloudflare D1.`
      );
    } catch {
      setMigrationError(
        isHi
          ? 'क्लाउड सिंक अभी पूरा नहीं हो सका। आपके सभी स्थानीय मामले सुरक्षित हैं — कृपया पुनः प्रयास करें।'
          : 'Cloud sync failed. All local cases remain preserved on this device — please retry.'
      );
    } finally {
      setMigrationBusy(false);
    }
  }

  async function handleRestoreFromCloud() {
    if (restoreBusy) return;
    setRestoreBusy(true);
    setMigrationError(null);
    try {
      const serverCases = await fetchServerCases();
      const next = serverCases.length > 0 ? mergeServerCases(serverCases) : cases;
      onCasesChange(next);
      setFeedbackMessage(
        isHi
          ? `क्लाउड (Cloudflare D1) से ${serverCases.length} मामले पुनर्स्थापित किए गए।`
          : `Restored ${serverCases.length} case(s) from Cloudflare D1.`
      );
    } catch {
      setMigrationError(
        isHi
          ? 'क्लाउड से मामले लोड नहीं हो सके। कृपया अपने Google सत्र की जांच करें।'
          : 'Could not load cloud cases. Please verify your Google session and retry.'
      );
    } finally {
      setRestoreBusy(false);
    }
  }

  function getCaseTitle(c: CitizenCase): string {
    return c.title?.trim() || (isHi ? 'नागरिक मार्गदर्शन मामला' : 'Citizen Guidance Case');
  }

  function resetTimelineForm() {
    setEditingEntryId(null);
    setStepTitle('');
    setStepDate(todayIsoDate());
    setStepRef('');
    setStepDept('');
    setStepResponse('');
    setStepNextDate('');
    setStepNotes('');
    setStepTitleError(undefined);
  }

  const activeCount = useMemo(
    () => cases.filter((c) => c.status !== 'archived').length,
    [cases]
  );
  const archivedCount = useMemo(
    () => cases.filter((c) => c.status === 'archived').length,
    [cases]
  );

  const filteredCases = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return cases.filter((c) => {
      if (filterMode === 'active' && c.status === 'archived') return false;
      if (filterMode === 'archived' && c.status !== 'archived') return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!query) return true;
      const haystack = [
        c.title,
        c.summary,
        c.recommended_route_label || '',
        ...c.timeline.flatMap((t) => [t.title, t.reference_number || '', t.department || '']),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [cases, filterMode, searchQuery, statusFilter]);

  // Strict selection sync with active filtered list
  const activeCase = filteredCases.find((c) => c.id === selectedId) || filteredCases[0] || null;
  const activeCaseId = activeCase?.id || null;

  useEffect(() => {
    setEditingDetails(false);
    setEditDetailsErrors({});
    setRemErrors({});
    resetTimelineForm();
  }, [activeCaseId]);

  const tabItems: Array<TabOption<'active' | 'archived' | 'all'>> = [
    { id: 'active', label: isHi ? 'सक्रिय' : 'Active', badge: activeCount },
    { id: 'archived', label: isHi ? 'संग्रहीत' : 'Archived', badge: archivedCount },
    { id: 'all', label: isHi ? 'सभी मामले' : 'All Cases', badge: cases.length },
  ];

  function handleCreateBlankCase(e: React.FormEvent) {
    e.preventDefault();
    const trimmedTitle = newTitle.trim();
    const trimmedSummary = newSummary.trim();
    const nextErrors: { title?: string; summary?: string } = {};
    if (!trimmedTitle) {
      nextErrors.title = isHi ? 'कृपया मामले का शीर्षक लिखें।' : 'Please enter a case title.';
    }
    if (!trimmedSummary) {
      nextErrors.summary = isHi ? 'कृपया संक्षिप्त विवरण लिखें।' : 'Please enter a brief summary.';
    }
    if (nextErrors.title || nextErrors.summary) {
      setNewFormErrors(nextErrors);
      return;
    }

    requireGoogleAuth({
      lang,
      scenario: 'create_case',
      reasonEn: 'Sign in with Google to add and save a new case to storage.',
      reasonHi: 'नया मामला जोड़ने और स्टोरेज में सहेजने के लिए Google से लॉग इन करें।',
      pendingRedirectSave: {
        type: 'blank_case',
        title: trimmedTitle,
        summary: trimmedSummary,
        lang,
      },
      onAuthorized: () => {
        const created = createBlankCase({
          title: trimmedTitle,
          summary: trimmedSummary,
          language: lang,
        });
        const updated = [created, ...cases];
        onCasesChange(updated);
        setSelectedId(created.id);
        setFilterMode('active');
        setStatusFilter('all');
        setSearchQuery('');
        setNewTitle('');
        setNewSummary('');
        setNewFormErrors({});
        setShowNewForm(false);
        setFeedbackMessage(
          isHi
            ? `नया मामला "${trimmedTitle}" सहेजा गया।`
            : `Saved new case "${trimmedTitle}".`
        );

        const token = getOrCreateCitizenToken();
        syncCreateServerCase(
          { title: trimmedTitle, problem_summary: trimmedSummary, client_case_id: created.id },
          token
        ).then((serverCaseId) => {
          if (serverCaseId) {
            onCasesChange(attachServerCaseId(created.id, serverCaseId));
          }
        });
      },
    });
  }

  function startEditCaseDetails(c: CitizenCase) {
    setEditTitle(getCaseTitle(c));
    setEditSummary(c.summary);
    setEditDetailsErrors({});
    setEditingDetails(true);
  }

  function handleSaveCaseDetails(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCase) return;
    const trimmedTitle = editTitle.trim();
    const trimmedSummary = editSummary.trim();
    const nextErrors: { title?: string; summary?: string } = {};
    if (!trimmedTitle) {
      nextErrors.title = isHi ? 'मामले का शीर्षक खाली नहीं हो सकता।' : 'Case title cannot be empty.';
    }
    if (!trimmedSummary) {
      nextErrors.summary = isHi ? 'संक्षिप्त विवरण खाली नहीं हो सकता।' : 'Brief summary cannot be empty.';
    }
    if (nextErrors.title || nextErrors.summary) {
      setEditDetailsErrors(nextErrors);
      return;
    }

    requireGoogleAuth({
      lang,
      reasonEn: 'Sign in with Google to save updated case details.',
      reasonHi: 'मामले के विवरण में बदलाव सहेजने के लिए Google से लॉग इन करें।',
      onAuthorized: () => {
        const next = updateCaseDetails(activeCase.id, {
          title: trimmedTitle,
          summary: trimmedSummary,
        });
        onCasesChange(next);
        setEditingDetails(false);
        setEditDetailsErrors({});
        setFeedbackMessage(
          isHi ? 'मामले का विवरण अपडेट हो गया।' : 'Case details updated.'
        );
      },
    });
  }

  function handleSaveTimelineStep(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCase) return;
    const trimmedTitle = stepTitle.trim();
    if (!trimmedTitle) {
      setStepTitleError(
        isHi ? 'कृपया की गई कार्रवाई का विवरण लिखें।' : 'Please enter the action taken.'
      );
      return;
    }

    requireGoogleAuth({
      lang,
      reasonEn: 'Sign in with Google to save timeline steps for your case.',
      reasonHi: 'मामले की टाइमलाइन सहेजने के लिए Google से लॉग इन करें।',
      onAuthorized: () => {
        let next: CitizenCase[];
        const wasEditing = Boolean(editingEntryId);
        if (editingEntryId) {
          next = updateTimelineStep(activeCase.id, editingEntryId, {
            title: trimmedTitle,
            date: stepDate || todayIsoDate(),
            reference_number: stepRef.trim() || undefined,
            department: stepDept.trim() || undefined,
            response_summary: stepResponse.trim() || undefined,
            next_follow_up_date: stepNextDate || undefined,
            notes: stepNotes.trim() || undefined,
          });
        } else {
          next = addTimelineStep(activeCase.id, {
            title: trimmedTitle,
            date: stepDate || todayIsoDate(),
            reference_number: stepRef.trim() || undefined,
            department: stepDept.trim() || undefined,
            response_summary: stepResponse.trim() || undefined,
            next_follow_up_date: stepNextDate || undefined,
            notes: stepNotes.trim() || undefined,
            completed: false,
            provenance: 'citizen_entry',
          });
        }
        onCasesChange(next);
        resetTimelineForm();
        setFeedbackMessage(
          wasEditing
            ? isHi
              ? 'टाइमलाइन चरण अपडेट किया गया।'
              : 'Timeline step updated.'
            : isHi
              ? 'नया चरण टाइमलाइन में जोड़ा गया।'
              : 'Added new step to timeline.'
        );
      },
    });
  }

  function startEditStep(entry: TimelineEntry) {
    setEditingEntryId(entry.id);
    setStepTitle(entry.title);
    setStepDate(entry.date);
    setStepRef(entry.reference_number || '');
    setStepDept(entry.department || '');
    setStepResponse(entry.response_summary || '');
    setStepNextDate(entry.next_follow_up_date || '');
    setStepNotes(entry.notes || '');
    setStepTitleError(undefined);
  }

  function resetReminderForm() {
    setEditingReminderId(null);
    setRemTitle('');
    setRemDate(todayIsoDate());
    setRemNote('');
    setRemType('citizen_follow_up');
    setRemSourceId('');
    setRemErrors({});
  }

  function startEditReminder(r: CaseReminder) {
    setEditingReminderId(r.id);
    setRemTitle(r.title);
    setRemDate(r.due_date);
    setRemNote(r.note || '');
    setRemType(r.reminder_type || 'citizen_follow_up');
    setRemSourceId(r.source_id || '');
    setRemErrors({});
  }

  function handleAddReminder(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCase) return;
    const trimmedTitle = remTitle.trim();
    const isOfficial = remType === 'verified_official_deadline';
    const nextErrors: { title?: string; date?: string; source?: string } = {};
    if (!trimmedTitle) {
      nextErrors.title = isHi ? 'कृपया रिमाइंडर शीर्षक लिखें।' : 'Please enter a reminder title.';
    }
    if (!remDate) {
      nextErrors.date = isHi ? 'कृपया तारीख चुनें।' : 'Please select a due date.';
    }
    if (isOfficial && !remSourceId.trim()) {
      nextErrors.source = isHi
        ? 'आधिकारिक समय-सीमा के लिए सत्यापित स्रोत ID लिखें।'
        : 'Official deadlines require a verified Source ID.';
    }
    if (nextErrors.title || nextErrors.date || nextErrors.source) {
      setRemErrors(nextErrors);
      return;
    }

    requireGoogleAuth({
      lang,
      reasonEn: 'Sign in with Google to save case reminders.',
      reasonHi: 'मामले के रिमाइंडर सहेजने के लिए Google से लॉग इन करें।',
      onAuthorized: () => {
        if (editingReminderId) {
          const next = updateReminder(activeCase.id, editingReminderId, {
            title: trimmedTitle,
            due_date: remDate,
            note: remNote.trim() || undefined,
            reminder_type: remType,
            is_official_deadline: isOfficial,
            source_id: isOfficial ? remSourceId.trim() : null,
          });
          onCasesChange(next);
          resetReminderForm();
          setFeedbackMessage(
            isHi ? 'रिमाइंडर अपडेट किया गया।' : 'Reminder updated.'
          );
          return;
        }

        const next = addReminder(activeCase.id, {
          title: trimmedTitle,
          due_date: remDate,
          note: remNote.trim() || undefined,
          completed: false,
          reminder_type: remType,
          is_official_deadline: isOfficial,
          source_id: isOfficial ? remSourceId.trim() : null,
        });
        onCasesChange(next);
        if (activeCase.server_case_id) {
          syncCreateServerReminder(
            activeCase.server_case_id,
            {
              title: trimmedTitle,
              due_date: remDate,
              reminder_type: remType,
              source_id: isOfficial ? remSourceId.trim() : null,
              notes: remNote.trim(),
            },
            getOrCreateCitizenToken()
          );
        }
        resetReminderForm();
        setFeedbackMessage(
          isHi ? 'फॉलो-अप रिमाइंडर जोड़ा गया।' : 'Follow-up reminder added.'
        );
      },
    });
  }

  async function handleCheckBrowserNotifications() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifStatus(
        isHi
          ? 'इस ब्राउज़र में डेस्कटॉप/ब्राउज़र अलर्ट उपलब्ध नहीं हैं। पेज पर ही रिमाइंडर दिखते रहेंगे।'
          : 'Browser notifications are unavailable here. Due reminders are still highlighted in this view.'
      );
      return;
    }
    try {
      const perm = await window.Notification.requestPermission();
      if (perm === 'granted') {
        const dueCount = reminderSummary.activeCount;
        new window.Notification(isHi ? 'हक़ मामला रिमाइंडर' : 'Haq Case Reminder', {
          body:
            dueCount > 0
              ? isHi
                ? `आपके ${dueCount} फॉलो-अप आज या पहले से बाकी हैं।`
                : `You have ${dueCount} due or overdue follow-up reminder(s).`
              : isHi
                ? 'इस सत्र में रिमाइंडर अलर्ट चालू है (ब्राउज़र बंद होने पर बैकग्राउंड पुश नहीं आता)।'
                : 'In-session notification permission active (no background push when browser is closed).',
        });
        setNotifStatus(
          isHi
            ? 'ब्राउज़र नोटिफिकेशन की अनुमति सक्रिय है (केवल खुले ब्राउज़र के लिए; बैकग्राउंड सर्वर पुश नहीं)।'
            : 'Notification permission granted for open-session checks (no server background push when closed).'
        );
      } else {
        setNotifStatus(
          isHi
            ? 'नोटिफिकेशन अनुमति नहीं दी गई — रिमाइंडर कार्ड के अंदर ही दिखेंगे।'
            : 'Notification permission declined — reminders remain visible inside My Cases.'
        );
      }
    } catch {
      setNotifStatus(
        isHi ? 'नोटिफिकेशन जांच असफल रही।' : 'Could not check notification permission.'
      );
    }
  }

  function handleConfirmPendingAction() {
    if (!pendingConfirm) return;
    if (pendingConfirm.type === 'wipe') {
      onDeleteAllLocalData();
      setSelectedId(null);
      setSearchQuery('');
      setStatusFilter('all');
      setFilterMode('active');
      setShowNewForm(false);
      setEditingDetails(false);
      resetTimelineForm();
      setPendingConfirm(null);
      setFeedbackMessage(
        isHi
          ? 'इस डिवाइस से सभी मामले, चेकलिस्ट और रिमाइंडर हटा दिए गए हैं।'
          : 'All locally saved cases, checklists, and reminders have been deleted from this device.'
      );
      return;
    }
    if (pendingConfirm.type === 'close_case') {
      const target = cases.find((c) => c.id === pendingConfirm.caseId);
      const next = updateCaseStatus(pendingConfirm.caseId, 'resolved');
      onCasesChange(next);
      if (target?.server_case_id) {
        syncUpdateServerCase(target.server_case_id, { status: 'closed_by_citizen' }, getOrCreateCitizenToken());
      }
      setPendingConfirm(null);
      setFeedbackMessage(
        isHi
          ? `मामला "${pendingConfirm.title}" बंद कर दिया गया। आप आवश्यकता पड़ने पर इसे फिर से खोल सकते हैं।`
          : `Closed case "${pendingConfirm.title}". You can reopen it anytime.`
      );
      return;
    }
    if (pendingConfirm.type === 'case') {
      const target = cases.find((c) => c.id === pendingConfirm.caseId);
      if (target?.server_case_id) {
        syncDeleteServerCase(target.server_case_id, getOrCreateCitizenToken());
      }
      const next = deleteCase(pendingConfirm.caseId);
      onCasesChange(next);
      setSelectedId(next[0]?.id || null);
      setPendingConfirm(null);
      setFeedbackMessage(
        isHi
          ? `मामला "${pendingConfirm.title}" हटाया गया।`
          : `Deleted case "${pendingConfirm.title}".`
      );
      return;
    }
    if (pendingConfirm.type === 'step') {
      const next = deleteTimelineStep(pendingConfirm.caseId, pendingConfirm.entryId);
      onCasesChange(next);
      if (editingEntryId === pendingConfirm.entryId) {
        resetTimelineForm();
      }
      setPendingConfirm(null);
      setFeedbackMessage(
        isHi ? 'टाइमलाइन चरण हटाया गया।' : 'Timeline step deleted.'
      );
      return;
    }
    if (pendingConfirm.type === 'reminder') {
      const next = deleteReminder(pendingConfirm.caseId, pendingConfirm.reminderId);
      onCasesChange(next);
      setPendingConfirm(null);
      setFeedbackMessage(
        isHi ? 'रिमाइंडर हटाया गया।' : 'Reminder deleted.'
      );
    }
  }

  function resetFilters() {
    setSearchQuery('');
    setStatusFilter('all');
    setFilterMode('active');
  }

  const nextActionStep = activeCase
    ? activeCase.timeline.find((t) => !t.completed) || null
    : null;
  const completedActionsCount = activeCase
    ? activeCase.timeline.filter((t) => t.completed).length
    : 0;
  const pendingActionsCount = activeCase
    ? activeCase.timeline.length - completedActionsCount
    : 0;
  const relatedDrafts = activeCase
    ? listSavedDrafts().filter((d) => d.case_id === activeCase.id)
    : [];
  const caseSources = activeCase?.guidance_snapshot?.sources ?? [];
  const upcomingReminders = activeCase
    ? (activeCase.reminders || [])
        .filter((r) => !r.completed)
        .slice()
        .sort((a, b) => a.due_date.localeCompare(b.due_date))
    : [];
  const nextReminder = upcomingReminders[0] || null;

  const confirmDialogConfig = (() => {
    if (!pendingConfirm) return null;
    if (pendingConfirm.type === 'wipe') {
      return {
        title: isHi ? 'सभी लोकल डेटा मिटाएं?' : 'Delete All Local Data?',
        description: isHi
          ? 'यह आपके इस ब्राउज़र से सभी मामले, टाइमलाइन प्रविष्टियाँ, चेकलिस्ट और रिमाइंडर स्थायी रूप से हटा देगा। इसे वापस नहीं लाया जा सकता।'
          : 'This will permanently erase all saved cases, timeline steps, checklists, and reminders from this browser. This cannot be undone.',
        confirmLabel: isHi ? 'हाँ, सब हटाएं' : 'Confirm Delete',
      };
    }
    if (pendingConfirm.type === 'close_case') {
      return {
        title: isHi ? 'यह मामला बंद करें?' : 'Close This Case?',
        description: isHi
          ? `क्या आप "${pendingConfirm.title}" को सुलझा/बंद चिह्नित करना चाहते हैं? आप बाद में कभी भी इसे फिर से खोल सकते हैं।`
          : `Mark "${pendingConfirm.title}" as closed/resolved? You can reopen it anytime later.`,
        confirmLabel: isHi ? 'मामला बंद करें' : 'Close Case',
      };
    }
    if (pendingConfirm.type === 'case') {
      return {
        title: isHi ? 'यह मामला हटाएं?' : 'Delete This Case?',
        description: isHi
          ? `मामला "${pendingConfirm.title}" और उसकी पूरी टाइमलाइन, दस्तावेज़ सूची व रिमाइंडर इस ब्राउज़र से स्थायी रूप से हट जाएंगे।`
          : `Case "${pendingConfirm.title}" along with its saved timeline, checklist, and reminders will be permanently deleted from this browser.`,
        confirmLabel: isHi ? 'मामला हटाएं' : 'Delete Case',
      };
    }
    if (pendingConfirm.type === 'step') {
      return {
        title: isHi ? 'टाइमलाइन चरण हटाएं?' : 'Delete Timeline Step?',
        description: isHi
          ? `क्या आप "${pendingConfirm.title}" चरण को टाइमलाइन से हटाना चाहते हैं?`
          : `Remove timeline step "${pendingConfirm.title}" from this case?`,
        confirmLabel: isHi ? 'चरण हटाएं' : 'Delete Step',
      };
    }
    return {
      title: isHi ? 'रिमाइंडर हटाएं?' : 'Delete Reminder?',
      description: isHi
        ? `क्या आप रिमाइंडर "${pendingConfirm.title}" को हटाना चाहते हैं?`
        : `Remove follow-up reminder "${pendingConfirm.title}"?`,
      confirmLabel: isHi ? 'रिमाइंडर हटाएं' : 'Delete Reminder',
    };
  })();

  const hasDueOrUpcoming =
    reminderSummary.overdue > 0 ||
    reminderSummary.dueToday > 0 ||
    reminderSummary.upcoming > 0;

  return (
    <div className="space-y-4">
      <PageHeader
        title={isHi ? 'मेरे मामले और केस टाइमलाइन' : 'My Cases & Action Tracker'}
        subtitle={
          isHi
            ? 'अपने मामलों की स्थिति, अगला कदम, दस्तावेज़ तैयारी और फॉलो-अप रिमाइंडर केवल इसी डिवाइस पर संभालें।'
            : 'Track case status, next actions, document readiness, and follow-up reminders locally on this device.'
        }
        actions={
          <>
            <Button
              variant="accent"
              className="min-w-[44px]"
              leftIcon={<Plus className="h-4 w-4" strokeWidth={1.85} />}
              onClick={() => {
                requireGoogleAuth({
                  lang,
                  scenario: 'create_case',
                  pendingRedirectSave: { type: 'open_create_case_form' },
                  onAuthorized: () => {
                    setNewFormErrors({});
                    setShowNewForm((prev) => !prev);
                  },
                });
              }}
            >
              {isHi ? 'नया मामला जोड़ें' : 'New Case'}
            </Button>
            {isAuthenticated ? (
              <Button
                variant="secondary"
                className="min-w-[44px]"
                disabled={restoreBusy}
                leftIcon={<RotateCcw className="h-4 w-4" strokeWidth={1.85} />}
                onClick={handleRestoreFromCloud}
              >
                {restoreBusy
                  ? isHi
                    ? 'पुनर्स्थापित हो रहा है...'
                    : 'Restoring...'
                  : isHi
                    ? 'क्लाउड से पुनर्स्थापित करें'
                    : 'Restore from Cloud'}
              </Button>
            ) : null}
            {cases.length > 0 ? (
              <Button
                variant="danger"
                className="min-w-[44px]"
                leftIcon={<Trash2 className="h-4 w-4" strokeWidth={1.85} />}
                onClick={() => setPendingConfirm({ type: 'wipe' })}
              >
                {isHi ? 'सभी लोकल डेटा मिटाएं' : 'Delete All Local Data'}
              </Button>
            ) : null}
          </>
        }
      />

      <InfoPanel
        tone="neutral"
        headingLevel="h2"
        title={isHi ? 'ब्राउज़र-लोकल गोपनीयता जानकारी' : 'Browser-Local Storage Notice'}
        icon={<ShieldAlert className="h-5 w-5 text-[var(--haq-ink)]" strokeWidth={1.85} />}
      >
        <p className="text-sm leading-relaxed text-[var(--haq-ink-muted)]">
          {!persistent
            ? isHi
              ? 'ब्राउज़र ने लोकल स्टोरेज सीमित किया है — अस्थायी मेमोरी मोड सक्रिय है (पेज रिफ्रेश करने पर डेटा हट जाएगा)।'
              : 'Browser persistent storage is restricted — running in temporary in-memory fallback (data clears on reload).'
            : cfAuth?.authenticated && cfAuth.user
              ? isHi
                ? `आप ${cfAuth.user.email || cfAuth.user.name || 'Google खाता'} से साइन इन हैं — आपके मामले Cloudflare D1 पर आपके निजी खाते से सुरक्षित रूप से सिंक होते हैं (चैट इतिहास सर्वर पर नहीं सहेजा जाता)।`
                : `Signed in as ${cfAuth.user.email || cfAuth.user.name || 'Google Citizen'} — your cases sync privately to Cloudflare D1 (chat histories stay local and never sync to servers).`
              : isHi
                ? 'यह डेटा केवल आपके इसी ब्राउज़र (localStorage) में सहेजा जाता है, हक़ के सर्वर पर नहीं। यह हार्डवेयर-एन्क्रिप्टेड नहीं है, इसलिए साझा कंप्यूटर या फोन पर उपयोग के बाद डेटा मिटा दें।'
                : 'Cases are stored only in this browser (never on Haq servers). Browser storage is not hardware-encrypted — avoid shared public devices or delete local data when finished.'}
        </p>
      </InfoPanel>

      {!isAuthenticated ? (
        <AlertBanner
          tone="info"
          urgent={false}
          icon={<Lock className="h-5 w-5" strokeWidth={1.85} />}
          title={
            isHi
              ? 'क्लाउड केस स्टोरेज के लिए Google से साइन इन करें'
              : 'Sign in with Google for Cloud Case Storage'
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                className="min-w-[44px]"
                onClick={() =>
                  requireGoogleAuth({
                    lang,
                    scenario: 'access_cases',
                  })
                }
              >
                {isHi ? 'Google से साइन इन करें' : 'Sign in with Google'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="min-w-[44px]"
                onClick={() =>
                  requireGoogleAuth({
                    lang,
                    scenario: 'restore_cases',
                    onAuthorized: () => {
                      handleRestoreFromCloud();
                    },
                  })
                }
              >
                {isHi ? 'क्लाउड मामले पुनर्स्थापित करें' : 'Restore Cloud Cases'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="min-w-[44px]"
                onClick={() => openSignInPage()}
              >
                {isHi ? 'साइन-इन पेज' : 'Sign-In Page'}
              </Button>
            </div>
          }
        >
          <p className="text-sm leading-relaxed">
            {isHi
              ? 'व्यक्तिगत मामले Cloudflare D1 में सुरक्षित रूप से सहेजने व पुनर्स्थापित करने के लिए Google लॉग इन आवश्यक है। इस डिवाइस के मौजूदा स्थानीय मामले सुरक्षित रहते हैं।'
              : 'Private cloud storage and cross-device case restore require Google sign-in. Any existing local guest cases remain on this device.'}
          </p>
        </AlertBanner>
      ) : null}

      {isAuthenticated && migrationError ? (
        <AlertBanner
          tone="danger"
          urgent={false}
          icon={<AlertTriangle className="h-5 w-5" strokeWidth={1.85} />}
          title={isHi ? 'स्थानीय मामलों का क्लाउड सिंक विफल' : 'Guest Case Sync Failed'}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                className="min-w-[44px]"
                disabled={migrationBusy}
                onClick={handleSyncGuestCases}
              >
                {migrationBusy
                  ? isHi
                    ? 'पुनः प्रयास जारी...'
                    : 'Retrying...'
                  : isHi
                    ? 'पुनः सिंक करें'
                    : 'Retry Sync'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="min-w-[44px]"
                onClick={() => {
                  setMigrationError(null);
                  setMigrationDismissed(true);
                }}
              >
                {isHi ? 'केवल स्थानीय रखें' : 'Keep Local Only'}
              </Button>
            </div>
          }
        >
          {migrationError}
        </AlertBanner>
      ) : isAuthenticated && unsyncedGuestCases.length > 0 && !migrationDismissed ? (
        <AlertBanner
          tone="warn"
          urgent={false}
          icon={<Lock className="h-5 w-5" strokeWidth={1.85} />}
          title={
            isHi
              ? `${unsyncedGuestCases.length} स्थानीय अतिथि मामले क्लाउड से जोड़ें?`
              : `Sync ${unsyncedGuestCases.length} Local Guest Case(s) to Your Google Account?`
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                className="min-w-[44px]"
                disabled={migrationBusy}
                onClick={handleSyncGuestCases}
              >
                {migrationBusy
                  ? isHi
                    ? 'सिंक हो रहा है...'
                    : 'Syncing...'
                  : isHi
                    ? 'स्थानीय मामले क्लाउड पर सिंक करें'
                    : 'Sync Local Cases to Cloud'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="min-w-[44px]"
                disabled={migrationBusy}
                onClick={() => setMigrationDismissed(true)}
              >
                {isHi ? 'केवल स्थानीय रखें' : 'Keep Local Only'}
              </Button>
            </div>
          }
        >
          <p className="text-sm leading-relaxed">
            {isHi
              ? 'आपकी अनुमति के बिना स्थानीय मामले स्वचालित रूप से अपलोड नहीं किए जाते। इन्हें बिना डुप्लिकेट बनाए आपके Google खाते (Cloudflare D1) में सहेजने के लिए सिंक चुनें।'
              : 'Local guest cases are never uploaded automatically without your consent. Approve sync to merge them into your Cloudflare D1 account without duplicates.'}
          </p>
        </AlertBanner>
      ) : null}

      {feedbackMessage ? (
        <SuccessBanner
          message={feedbackMessage}
          dismissLabel={isHi ? 'बंद करें' : 'Dismiss'}
          onDismiss={() => setFeedbackMessage(null)}
        />
      ) : null}

      {hasDueOrUpcoming ? (
        <AlertBanner
          tone={reminderSummary.overdue > 0 ? 'danger' : 'warn'}
          urgent={reminderSummary.overdue > 0}
          icon={<Bell className="h-5 w-5" strokeWidth={1.85} />}
          title={
            isHi ? 'फॉलो-अप रिमाइंडर सारांश' : 'Follow-Up Reminders Summary'
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                className="min-w-[44px]"
                onClick={handleCheckBrowserNotifications}
              >
                {isHi ? 'ब्राउज़र अलर्ट जांचें' : 'Check browser alerts'}
              </Button>
              <Tooltip
                triggerLabel={
                  isHi
                    ? 'ब्राउज़र अलर्ट कैसे काम करते हैं'
                    : 'How browser alerts work'
                }
                content={
                  isHi
                    ? 'यह अलर्ट केवल तब दिखता है जब यह ब्राउज़र सत्र खुला हो। कोई बैकग्राउंड सर्वर पुश नहीं भेजा जाता।'
                    : 'Alerts appear only while this browser session is open. No background server push notifications are sent.'
                }
              />
            </div>
          }
        >
          <p className="tabular-nums font-semibold">
            {isHi
              ? `${reminderSummary.overdue} देरी से बाकी · ${reminderSummary.dueToday} आज बाकी · ${reminderSummary.upcoming} आगामी`
              : `${reminderSummary.overdue} overdue · ${reminderSummary.dueToday} due today · ${reminderSummary.upcoming} upcoming`}
          </p>
        </AlertBanner>
      ) : null}

      {notifStatus ? (
        <AlertBanner
          tone="info"
          urgent={false}
          dismissLabel={isHi ? 'बंद करें' : 'Dismiss'}
          onDismiss={() => setNotifStatus(null)}
        >
          {notifStatus}
        </AlertBanner>
      ) : null}

      {/* Create Blank Case Form */}
      {showNewForm ? (
        <Card as="section" tone="accent" padding="md" className="space-y-4">
          <h2 className="text-lg font-bold text-[var(--haq-ink)]">
            {isHi
              ? 'नया मामला दर्ज करें (केवल इस डिवाइस पर)'
              : 'Create Case Manually (Local Device Only)'}
          </h2>
          <form onSubmit={handleCreateBlankCase} noValidate className="space-y-3">
            <FormField
              id="haq-new-case-title"
              label={isHi ? 'मामले का शीर्षक' : 'Case title'}
              required
              requiredText={isHi ? 'आवश्यक' : 'Required'}
              error={newFormErrors.title}
            >
              {(a11yProps) => (
                <Input
                  {...a11yProps}
                  type="text"
                  value={newTitle}
                  hasError={Boolean(newFormErrors.title)}
                  onChange={(e) => {
                    setNewTitle(e.target.value);
                    if (newFormErrors.title) {
                      setNewFormErrors((prev) => ({ ...prev, title: undefined }));
                    }
                  }}
                  placeholder={
                    isHi
                      ? 'जैसे: वृद्धावस्था पेंशन आवेदन'
                      : 'e.g., UP Old Age Pension Delay'
                  }
                />
              )}
            </FormField>

            <FormField
              id="haq-new-case-summary"
              label={isHi ? 'संक्षिप्त विवरण' : 'Brief summary'}
              required
              requiredText={isHi ? 'आवश्यक' : 'Required'}
              hint={
                isHi
                  ? 'निजी आधार नंबर, बैंक खाता या OTP दर्ज न करें।'
                  : 'Avoid entering Aadhaar numbers, bank accounts, or OTPs.'
              }
              error={newFormErrors.summary}
            >
              {(a11yProps) => (
                <Textarea
                  {...a11yProps}
                  rows={3}
                  value={newSummary}
                  hasError={Boolean(newFormErrors.summary)}
                  onChange={(e) => {
                    setNewSummary(e.target.value);
                    if (newFormErrors.summary) {
                      setNewFormErrors((prev) => ({ ...prev, summary: undefined }));
                    }
                  }}
                  placeholder={
                    isHi
                      ? 'समस्या और मुख्य तारीखों का संक्षिप्त विवरण लिखें'
                      : 'Write a short summary of the issue and key dates'
                  }
                />
              )}
            </FormField>

            <div className="flex flex-wrap gap-2 pt-1">
              <Button type="submit" variant="primary" className="min-w-[44px]">
                {isHi ? 'सहेजें' : 'Save Case'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="min-w-[44px]"
                onClick={() => {
                  setShowNewForm(false);
                  setNewTitle('');
                  setNewSummary('');
                  setNewFormErrors({});
                }}
              >
                {isHi ? 'रद्द करें' : 'Cancel'}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {/* Search, Stage Filter & Archive Tabs */}
      <Card as="section" padding="md" className="space-y-3">
        <h2 className="text-base font-bold text-[var(--haq-ink)]">
          {isHi ? 'मामले खोजें और फ़िल्टर करें' : 'Search & Filter Cases'}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField
            id="haq-cases-search"
            label={isHi ? 'मामला खोजें' : 'Search cases'}
          >
            {(a11yProps) => (
              <Input
                {...a11yProps}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isHi
                    ? 'शीर्षक, विवरण या संदर्भ संख्या से खोजें...'
                    : 'Search by title, summary, or docket...'
                }
              />
            )}
          </FormField>

          <FormField
            id="haq-cases-stage-filter"
            label={isHi ? 'चरण फ़िल्टर' : 'Filter by stage'}
          >
            {(a11yProps) => (
              <Select
                {...a11yProps}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | CaseStatus)}
              >
                <option value="all">{isHi ? 'सभी चरण' : 'All stages'}</option>
                {CASE_STATUS_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {isHi ? STATUS_META[st].hi : STATUS_META[st].en}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
        </div>

        <Tabs
          ariaLabel={isHi ? 'मामलों की श्रेणी' : 'Case archive filter'}
          items={tabItems}
          value={filterMode}
          onChange={setFilterMode}
          size="md"
        />
      </Card>

      {/* Empty States or Master-Detail Workspace */}
      {cases.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="h-6 w-6" strokeWidth={1.85} />}
          title={isHi ? 'अभी कोई मामला सहेजा नहीं गया है' : 'No saved cases yet'}
          description={
            isHi
              ? 'होम टैब पर किसी समस्या का मार्गदर्शन पाकर "मेरे मामलों में सहेजें" चुनें, या यहीं नया मामला दर्ज करें।'
              : 'Get guidance on Home and choose "Save to My Cases", or create a new blank case here.'
          }
          action={
            <Button
              variant="accent"
              className="min-w-[44px]"
              leftIcon={<Plus className="h-4 w-4" strokeWidth={1.85} />}
              onClick={() =>
                requireGoogleAuth({
                  lang,
                  scenario: 'create_case',
                  pendingRedirectSave: { type: 'open_create_case_form' },
                  onAuthorized: () => setShowNewForm(true),
                })
              }
            >
              {isHi ? 'नया मामला जोड़ें' : 'New Case'}
            </Button>
          }
        />
      ) : filteredCases.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" strokeWidth={1.85} />}
          title={
            isHi
              ? 'फ़िल्टर से कोई मामला नहीं मिला'
              : 'No matching cases found'
          }
          description={
            isHi
              ? 'खोज शब्द बदलें या सक्रिय/संग्रहीत फ़िल्टर रीसेट करके सभी मामले देखें।'
              : 'Try a different search term or reset filters to view your saved cases.'
          }
          action={
            <Button
              variant="secondary"
              className="min-w-[44px]"
              leftIcon={<RotateCcw className="h-4 w-4" strokeWidth={1.85} />}
              onClick={resetFilters}
            >
              {isHi ? 'फ़िल्टर रीसेट करें' : 'Reset Filters'}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {/* Case Selector Column */}
          <section className="min-w-0 space-y-2.5" aria-label={isHi ? 'सहेजे गए मामले' : 'Saved Cases'}>
            <h2 className="text-base font-bold text-[var(--haq-ink)]">
              {isHi ? 'सहेजे गए मामले' : 'Saved Cases'}
            </h2>
            <div className="space-y-2">
              {filteredCases.map((c) => {
                const selected = activeCase?.id === c.id;
                const openReminders = (c.reminders || []).filter((r) => !r.completed);
                const overdueForCase = openReminders.filter(
                  (r) => r.due_date < todayIsoDate()
                ).length;
                const nextStep = c.timeline.find((t) => !t.completed);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-current={selected ? 'true' : undefined}
                    onClick={() => setSelectedId(c.id)}
                    className={[
                      'min-h-[44px] w-full rounded-[var(--haq-radius-lg)] border p-3.5 text-left transition-colors',
                      selected
                        ? 'border-2 border-[var(--haq-accent-border)] bg-[var(--haq-accent-surface)]'
                        : 'border-[var(--haq-border)] bg-[var(--haq-surface)] hover:bg-[var(--haq-surface-muted)]',
                    ].join(' ')}
                  >
                    <p className="break-words text-sm font-bold leading-snug text-[var(--haq-ink)]">
                      {getCaseTitle(c)}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <StatusBadge caseStatus={c.status} lang={lang} />
                      <StatusBadge
                        size="sm"
                        tone={c.server_case_id ? 'safe' : 'neutral'}
                        label={
                          c.server_case_id
                            ? isHi
                              ? 'क्लाउड पर सिंक (D1)'
                              : 'Synced to Cloud (D1)'
                            : isHi
                              ? 'केवल स्थानीय'
                              : 'Local Only'
                        }
                      />
                      {overdueForCase > 0 ? (
                        <StatusBadge
                          tone="danger"
                          icon={<AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.85} />}
                          label={
                            isHi
                              ? `${overdueForCase} देरी से`
                              : `${overdueForCase} overdue`
                          }
                        />
                      ) : openReminders.length > 0 ? (
                        <StatusBadge
                          tone="warn"
                          icon={<Clock className="h-3.5 w-3.5" strokeWidth={1.85} />}
                          label={
                            isHi
                              ? `${openReminders.length} रिमाइंडर`
                              : `${openReminders.length} due`
                          }
                        />
                      ) : null}
                    </div>
                    {nextStep ? (
                      <p className="mt-2 break-words text-xs leading-relaxed text-[var(--haq-ink-muted)]">
                        <span className="font-semibold">
                          {isHi ? 'अगला कदम: ' : 'Next: '}
                        </span>
                        {nextStep.title}
                      </p>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Case Workspace Column */}
          {activeCase ? (
            <div className="min-w-0 space-y-4 md:col-span-2">
              {/* Case Overview Card */}
              <Card as="article" padding="md" className="space-y-4">
                {editingDetails ? (
                  <form onSubmit={handleSaveCaseDetails} noValidate className="space-y-3">
                    <h2 className="text-lg font-bold text-[var(--haq-ink)]">
                      {isHi ? 'मामले का विवरण संपादित करें' : 'Edit Case Details'}
                    </h2>
                    <FormField
                      id="haq-edit-case-title"
                      label={isHi ? 'मामले का शीर्षक' : 'Case title'}
                      required
                      requiredText={isHi ? 'आवश्यक' : 'Required'}
                      error={editDetailsErrors.title}
                    >
                      {(a11yProps) => (
                        <Input
                          {...a11yProps}
                          type="text"
                          value={editTitle}
                          hasError={Boolean(editDetailsErrors.title)}
                          onChange={(e) => {
                            setEditTitle(e.target.value);
                            if (editDetailsErrors.title) {
                              setEditDetailsErrors((prev) => ({ ...prev, title: undefined }));
                            }
                          }}
                        />
                      )}
                    </FormField>

                    <FormField
                      id="haq-edit-case-summary"
                      label={isHi ? 'संक्षिप्त विवरण' : 'Brief summary'}
                      required
                      requiredText={isHi ? 'आवश्यक' : 'Required'}
                      error={editDetailsErrors.summary}
                    >
                      {(a11yProps) => (
                        <Textarea
                          {...a11yProps}
                          rows={3}
                          value={editSummary}
                          hasError={Boolean(editDetailsErrors.summary)}
                          onChange={(e) => {
                            setEditSummary(e.target.value);
                            if (editDetailsErrors.summary) {
                              setEditDetailsErrors((prev) => ({ ...prev, summary: undefined }));
                            }
                          }}
                        />
                      )}
                    </FormField>

                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" variant="primary" className="min-w-[44px]">
                        {isHi ? 'बदलाव सहेजें' : 'Save Changes'}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        className="min-w-[44px]"
                        onClick={() => {
                          setEditingDetails(false);
                          setEditDetailsErrors({});
                        }}
                      >
                        {isHi ? 'रद्द करें' : 'Cancel'}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 space-y-1.5 sm:flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge caseStatus={activeCase.status} lang={lang} />
                          <StatusBadge
                            size="sm"
                            tone={activeCase.server_case_id ? 'safe' : 'neutral'}
                            label={
                              activeCase.server_case_id
                                ? isHi
                                  ? 'क्लाउड पर सिंक (D1)'
                                  : 'Synced to Cloud (D1)'
                                : isHi
                                  ? 'केवल स्थानीय'
                                  : 'Local Only'
                            }
                          />
                          {activeCase.recommended_route_label ? (
                            <span className="inline-block max-w-full break-words rounded-[var(--haq-radius-md)] border border-[var(--haq-info-border)] bg-[var(--haq-info-surface)] px-2.5 py-1 text-xs font-semibold leading-snug text-[var(--haq-info-surface-ink)]">
                              {activeCase.recommended_route_label}
                            </span>
                          ) : null}
                        </div>
                        <h2 className="break-words text-lg font-bold leading-snug text-[var(--haq-ink)]">
                          {getCaseTitle(activeCase)}
                        </h2>
                        <p className="break-words text-sm leading-relaxed text-[var(--haq-ink-muted)]">
                          {activeCase.summary}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          className="min-w-[44px]"
                          rightIcon={<ArrowRight className="h-4 w-4" strokeWidth={1.85} />}
                          onClick={() => onResumeOnHome(activeCase)}
                        >
                          {isHi ? 'होम पर खोलें' : 'View Guidance'}
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          className="min-w-[44px]"
                          onClick={() => onOpenChecklistForCase(activeCase.id)}
                        >
                          {isHi
                            ? `दस्तावेज़ (${activeCase.checklist.length})`
                            : `Docs (${activeCase.checklist.length})`}
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          className="min-w-[44px]"
                          leftIcon={<Edit3 className="h-4 w-4" strokeWidth={1.85} />}
                          onClick={() => startEditCaseDetails(activeCase)}
                        >
                          {isHi ? 'मामला संपादित करें' : 'Edit Case'}
                        </Button>
                      </div>
                    </div>

                    {/* Next Action, Progress & Upcoming Follow-Up Strip */}
                    <dl className="grid gap-2.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] p-3 sm:grid-cols-3">
                      <div className="min-w-0 space-y-0.5">
                        <dt className="text-xs font-bold text-[var(--haq-ink-subtle)]">
                          {isHi ? 'अगला कदम' : 'Next Action'}
                        </dt>
                        <dd className="break-words text-sm font-semibold text-[var(--haq-ink)]">
                          {nextActionStep
                            ? nextActionStep.title
                            : isHi
                              ? 'सभी दर्ज चरण पूरे — नया चरण जोड़ें या स्थिति अपडेट करें।'
                              : 'All recorded steps completed — add a next step or update status.'}
                        </dd>
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <dt className="text-xs font-bold text-[var(--haq-ink-subtle)]">
                          {isHi ? 'आपकी वास्तविक प्रगति' : 'Action Progress'}
                        </dt>
                        <dd className="break-words text-sm font-semibold tabular-nums text-[var(--haq-ink)]">
                          {isHi
                            ? `${completedActionsCount} पूर्ण · ${pendingActionsCount} बाकी (आपके द्वारा चिह्नित)`
                            : `${completedActionsCount} completed · ${pendingActionsCount} pending`}
                        </dd>
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <dt className="text-xs font-bold text-[var(--haq-ink-subtle)]">
                          {isHi ? 'आगामी फॉलो-अप' : 'Upcoming Follow-up'}
                        </dt>
                        <dd className="break-words text-sm font-semibold tabular-nums text-[var(--haq-ink)]">
                          {nextReminder
                            ? `${nextReminder.title} (${nextReminder.due_date})`
                            : isHi
                              ? 'कोई सक्रिय रिमाइंडर नहीं।'
                              : 'No active follow-up reminder.'}
                        </dd>
                      </div>
                    </dl>
                  </>
                )}

                {/* Status Control + Close/Reopen + Archive / Delete */}
                <div className="flex flex-wrap items-end justify-between gap-3 border-t border-[var(--haq-border)] pt-3">
                  <div className="min-w-[200px] flex-1 sm:max-w-xs">
                    <FormField
                      id="haq-case-status-select"
                      label={isHi ? 'स्थिति' : 'Status'}
                    >
                      {(a11yProps) => (
                        <Select
                          {...a11yProps}
                          value={activeCase.status}
                          onChange={(e) => {
                            const nextStatus = e.target.value as CaseStatus;
                            requireGoogleAuth({
                              lang,
                              reasonEn: 'Sign in with Google to save case status updates.',
                              reasonHi: 'मामले की स्थिति सहेजने के लिए Google से लॉग इन करें।',
                              onAuthorized: () =>
                                onCasesChange(updateCaseStatus(activeCase.id, nextStatus)),
                            });
                          }}
                        >
                          {CASE_STATUS_ORDER.map((st) => (
                            <option key={st} value={st}>
                              {isHi ? STATUS_META[st].hi : STATUS_META[st].en}
                            </option>
                          ))}
                        </Select>
                      )}
                    </FormField>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {activeCase.status === 'resolved' || activeCase.status === 'archived' ? (
                      <Button
                        variant="safe"
                        size="sm"
                        className="min-w-[44px]"
                        leftIcon={<RotateCcw className="h-4 w-4" strokeWidth={1.85} />}
                        onClick={() => {
                          requireGoogleAuth({
                            lang,
                            reasonEn: 'Sign in with Google to reopen and save this case.',
                            reasonHi: 'मामला फिर से सक्रिय करने के लिए Google से लॉग इन करें।',
                            onAuthorized: () => {
                              onCasesChange(updateCaseStatus(activeCase.id, 'action_required'));
                              setFeedbackMessage(
                                isHi ? 'मामला फिर से सक्रिय किया गया।' : 'Case reopened for follow-up.'
                              );
                            },
                          });
                        }}
                      >
                        {isHi ? 'मामला फिर से खोलें' : 'Reopen Case'}
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="min-w-[44px]"
                        leftIcon={<Lock className="h-4 w-4" strokeWidth={1.85} />}
                        onClick={() =>
                          requireGoogleAuth({
                            lang,
                            reasonEn: 'Sign in with Google to update case status.',
                            reasonHi: 'मामले की स्थिति अपडेट करने के लिए Google से लॉग इन करें।',
                            onAuthorized: () =>
                              setPendingConfirm({
                                type: 'close_case',
                                caseId: activeCase.id,
                                title: getCaseTitle(activeCase),
                              }),
                          })
                        }
                      >
                        {isHi ? 'मामला बंद करें' : 'Close Case'}
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      className="min-w-[44px]"
                      leftIcon={<Archive className="h-4 w-4" strokeWidth={1.85} />}
                      onClick={() =>
                        requireGoogleAuth({
                          lang,
                          reasonEn: 'Sign in with Google to archive or restore this case.',
                          reasonHi: 'मामला संग्रहीत करने या वापस लाने के लिए Google से लॉग इन करें।',
                          onAuthorized: () =>
                            onCasesChange(
                              updateCaseStatus(
                                activeCase.id,
                                activeCase.status === 'archived' ? 'action_required' : 'archived'
                              )
                            ),
                        })
                      }
                    >
                      {activeCase.status === 'archived'
                        ? isHi
                          ? 'वापस लाएं'
                          : 'Unarchive'
                        : isHi
                          ? 'संग्रहीत करें'
                          : 'Archive'}
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      className="min-w-[44px]"
                      leftIcon={<Trash2 className="h-4 w-4" strokeWidth={1.85} />}
                      onClick={() =>
                        setPendingConfirm({
                          type: 'case',
                          caseId: activeCase.id,
                          title: getCaseTitle(activeCase),
                        })
                      }
                    >
                      {isHi ? 'हटाएं' : 'Delete'}
                    </Button>
                  </div>
                </div>

                {/* User Notes, Related Drafts & Official Sources */}
                <div className="grid gap-3 border-t border-[var(--haq-border)] pt-3 sm:grid-cols-2">
                  {/* Personal Case Notes */}
                  <div className="space-y-2 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] p-3">
                    <h3 className="flex items-center gap-1.5 text-sm font-bold text-[var(--haq-ink)]">
                      <StickyNote className="h-4 w-4 shrink-0 text-[var(--haq-accent)]" aria-hidden="true" />
                      <span>{isHi ? 'व्यक्तिगत मामला नोट्स' : 'Your Case Notes'}</span>
                    </h3>
                    {(activeCase.user_notes ?? []).length === 0 ? (
                      <p className="text-xs text-[var(--haq-ink-muted)]">
                        {isHi ? 'अभी कोई नोट नहीं जोड़ा गया।' : 'No personal notes recorded yet.'}
                      </p>
                    ) : (
                      <ul className="space-y-1.5 text-xs text-[var(--haq-ink)]">
                        {(activeCase.user_notes ?? []).map((note, idx) => (
                          <li key={idx} className="flex items-start justify-between gap-2 rounded bg-[var(--haq-surface)] px-2 py-1.5">
                            <span className="break-words">{note}</span>
                            <button
                              type="button"
                              aria-label={isHi ? 'नोट हटाएं' : 'Remove note'}
                              onClick={() => {
                                requireGoogleAuth({
                                  lang,
                                  reasonEn: 'Sign in with Google to save changes to case notes.',
                                  reasonHi: 'मामले के नोट्स बदलने के लिए Google से लॉग इन करें।',
                                  onAuthorized: () => {
                                    const nextNotes = (activeCase.user_notes ?? []).filter((_, i) => i !== idx);
                                    onCasesChange(updateCaseNotes(activeCase.id, nextNotes));
                                  },
                                });
                              }}
                              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded text-base font-bold text-[var(--haq-danger)] hover:bg-[var(--haq-danger-surface)]"
                            >
                              ×
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="flex gap-1.5">
                      <Input
                        type="text"
                        maxLength={400}
                        aria-label={isHi ? 'नया मामला नोट लिखें' : 'Add personal case note'}
                        value={newNoteText}
                        onChange={(e) => setNewNoteText(e.target.value)}
                        placeholder={isHi ? 'नोट जोड़ें (आधार/PIN न लिखें)' : 'Add note (no Aadhaar/OTP)'}
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          const t = newNoteText.trim();
                          if (!t) return;
                          requireGoogleAuth({
                            lang,
                            reasonEn: 'Sign in with Google to save personal case notes.',
                            reasonHi: 'मामले में नोट्स सहेजने के लिए Google से लॉग इन करें।',
                            onAuthorized: () => {
                              onCasesChange(updateCaseNotes(activeCase.id, [...(activeCase.user_notes ?? []), t]));
                              setNewNoteText('');
                            },
                          });
                        }}
                        className="min-h-[44px] shrink-0"
                      >
                        {isHi ? 'जोड़ें' : 'Add'}
                      </Button>
                    </div>
                  </div>

                  {/* Related Drafts & Official Sources */}
                  <div className="space-y-2 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-sm font-bold text-[var(--haq-ink)]">
                        <FileText className="h-4 w-4 shrink-0 text-[var(--haq-accent)]" aria-hidden="true" />
                        <span>
                          {isHi ? `जुड़े ड्राफ्ट (${relatedDrafts.length})` : `Related Drafts (${relatedDrafts.length})`}
                        </span>
                      </h3>
                      {onOpenDraftWorkspaceForCase && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => onOpenDraftWorkspaceForCase(activeCase.id)}
                          className="min-h-[44px]"
                        >
                          {isHi ? 'ड्राफ्ट कार्यक्षेत्र खोलें' : 'Open Draft Workspace'}
                        </Button>
                      )}
                    </div>
                    {relatedDrafts.length === 0 ? (
                      <p className="text-xs text-[var(--haq-ink-muted)]">
                        {isHi
                          ? 'ड्राफ्ट तैयार करके सहेजने पर वे यहाँ दिखेंगे।'
                          : 'Saved drafts linked to this case appear here.'}
                      </p>
                    ) : (
                      <ul className="space-y-1 text-xs">
                        {relatedDrafts.map((d) => (
                          <li key={d.id} className="font-semibold text-[var(--haq-ink)]">
                            {d.title} ({d.updated_at.slice(0, 10)})
                          </li>
                        ))}
                      </ul>
                    )}

                    {caseSources.length > 0 && (
                      <div className="border-t border-[var(--haq-border)] pt-2">
                        <p className="mb-1 text-xs font-bold text-[var(--haq-ink-muted)]">
                          {isHi ? 'संबंधित आधिकारिक स्रोत' : 'Relevant Official Sources'}
                        </p>
                        <ul className="space-y-1 text-xs">
                          {caseSources.slice(0, 4).map((s) => (
                            <li key={s.id}>
                              {/^https?:\/\//i.test(s.official_url || '') ? (
                                <a
                                  href={s.official_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-semibold text-[var(--haq-info)] hover:underline"
                                >
                                  <span>{s.title}</span>
                                  <ExternalLink className="h-3 w-3 shrink-0" />
                                </a>
                              ) : (
                                <span>{s.title}</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </Card>

              {/* Visual Case Action Timeline */}
              <Card as="section" padding="md" className="space-y-4">
                <h2 className="text-lg font-bold text-[var(--haq-ink)]">
                  {isHi ? 'कार्रवाई ट्रैकर और टाइमलाइन' : 'Action Tracker & Case Timeline'}
                </h2>

                {activeCase.timeline.length === 0 ? (
                  <p className="text-sm text-[var(--haq-ink-muted)]">
                    {isHi
                      ? 'अभी तक कोई टाइमलाइन चरण दर्ज नहीं है। नीचे अपना पहला कदम जोड़ें।'
                      : 'No timeline steps recorded yet. Add your first action below.'}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {activeCase.timeline.map((step, idx) => (
                      <TimelineItem
                        key={step.id}
                        id={step.id}
                        stepNumber={idx + 1}
                        title={step.title}
                        date={step.date}
                        completed={step.completed}
                        toggleAriaLabel={
                          step.completed
                            ? isHi
                              ? 'चरण अपूर्ण चिह्नित करें'
                              : 'Mark step incomplete'
                            : isHi
                              ? 'चरण पूरा चिह्नित करें'
                              : 'Mark step complete'
                        }
                        onToggleComplete={() =>
                          requireGoogleAuth({
                            lang,
                            reasonEn: 'Sign in with Google to save timeline step progress.',
                            reasonHi: 'कार्रवाई प्रगति सहेजने के लिए Google से लॉग इन करें।',
                            onAuthorized: () =>
                              onCasesChange(
                                updateTimelineStep(activeCase.id, step.id, {
                                  completed: !step.completed,
                                })
                              ),
                          })
                        }
                        provenance={step.provenance}
                        provenanceLabel={
                          isHi
                            ? PROVENANCE_LABEL[step.provenance].hi
                            : PROVENANCE_LABEL[step.provenance].en
                        }
                        referenceNumber={step.reference_number}
                        department={step.department}
                        responseSummary={step.response_summary}
                        nextFollowUpDate={step.next_follow_up_date}
                        notes={step.notes}
                        sourceIds={step.source_ids}
                        actions={
                          <>
                            <IconButton
                              variant="secondary"
                              ariaLabel={isHi ? 'चरण संपादित करें' : 'Edit step'}
                              icon={<Edit3 className="h-4 w-4" strokeWidth={1.85} />}
                              onClick={() => startEditStep(step)}
                            />
                            <IconButton
                              variant="secondary"
                              className="text-[var(--haq-danger)]"
                              ariaLabel={isHi ? 'चरण हटाएं' : 'Delete step'}
                              icon={<Trash2 className="h-4 w-4" strokeWidth={1.85} />}
                              onClick={() =>
                                setPendingConfirm({
                                  type: 'step',
                                  caseId: activeCase.id,
                                  entryId: step.id,
                                  title: step.title,
                                })
                              }
                            />
                          </>
                        }
                      />
                    ))}
                  </div>
                )}

                {/* Add / Edit Timeline Entry Form */}
                <form
                  onSubmit={handleSaveTimelineStep}
                  noValidate
                  className="grid gap-3 border-t border-[var(--haq-border)] pt-4 sm:grid-cols-2"
                >
                  <div className="sm:col-span-2">
                    <FormField
                      id="haq-timeline-action"
                      label={isHi ? 'कार्रवाई' : 'Action taken'}
                      required
                      requiredText={isHi ? 'आवश्यक' : 'Required'}
                      error={stepTitleError}
                    >
                      {(a11yProps) => (
                        <Input
                          {...a11yProps}
                          type="text"
                          value={stepTitle}
                          hasError={Boolean(stepTitleError)}
                          onChange={(e) => {
                            setStepTitle(e.target.value);
                            if (stepTitleError) setStepTitleError(undefined);
                          }}
                          placeholder={
                            isHi
                              ? 'जैसे: जनसुनवाई पर शिकायत दर्ज की'
                              : 'e.g., Submitted Jan Sunwai complaint'
                          }
                        />
                      )}
                    </FormField>
                  </div>

                  <FormField id="haq-timeline-date" label={isHi ? 'तारीख' : 'Date'}>
                    {(a11yProps) => (
                      <Input
                        {...a11yProps}
                        type="date"
                        value={stepDate}
                        onChange={(e) => setStepDate(e.target.value)}
                      />
                    )}
                  </FormField>

                  <div className="flex items-end gap-2">
                    <div className="min-w-0 flex-1">
                      <FormField
                        id="haq-timeline-ref"
                        label={isHi ? 'रसीद / संदर्भ संख्या' : 'Reference / Docket No.'}
                        optionalText={isHi ? 'वैकल्पिक' : 'Optional'}
                      >
                        {(a11yProps) => (
                          <Input
                            {...a11yProps}
                            type="text"
                            value={stepRef}
                            onChange={(e) => setStepRef(e.target.value)}
                            placeholder={isHi ? 'जैसे: IGRS-2026-1042' : 'e.g., IGRS-2026-1042'}
                          />
                        )}
                      </FormField>
                    </div>
                    <Tooltip
                      triggerLabel={
                        isHi
                          ? 'रसीद या संदर्भ संख्या क्या है?'
                          : 'What is a reference or docket number?'
                      }
                      content={
                        isHi
                          ? 'शिकायत, RTI या पोर्टल आवेदन जमा करने पर मिली रसीद संख्या यहाँ लिखें ताकि आगे ट्रैक करना आसान हो।'
                          : 'Record the receipt, diary, or acknowledgement number given by the office or portal for future follow-ups.'
                      }
                    />
                  </div>

                  <FormField
                    id="haq-timeline-dept"
                    label={isHi ? 'विभाग / अधिकारी / पोर्टल' : 'Department / Office / Portal'}
                    optionalText={isHi ? 'वैकल्पिक' : 'Optional'}
                  >
                    {(a11yProps) => (
                      <Input
                        {...a11yProps}
                        type="text"
                        value={stepDept}
                        onChange={(e) => setStepDept(e.target.value)}
                        placeholder={
                          isHi ? 'जैसे: जिला समाज कल्याण कार्यालय' : 'e.g., District Social Welfare Office'
                        }
                      />
                    )}
                  </FormField>

                  <FormField
                    id="haq-timeline-next-date"
                    label={isHi ? 'अगले फॉलो-अप की तारीख' : 'Next follow-up date'}
                    optionalText={isHi ? 'वैकल्पिक' : 'Optional'}
                  >
                    {(a11yProps) => (
                      <Input
                        {...a11yProps}
                        type="date"
                        value={stepNextDate}
                        onChange={(e) => setStepNextDate(e.target.value)}
                      />
                    )}
                  </FormField>

                  <div className="sm:col-span-2">
                    <FormField
                      id="haq-timeline-response"
                      label={isHi ? 'मिला हुआ जवाब' : 'Response received'}
                      optionalText={isHi ? 'वैकल्पिक' : 'Optional'}
                    >
                      {(a11yProps) => (
                        <Input
                          {...a11yProps}
                          type="text"
                          value={stepResponse}
                          onChange={(e) => setStepResponse(e.target.value)}
                          placeholder={
                            isHi
                              ? 'अधिकारी या पोर्टल से मिला जवाब लिखें'
                              : 'Summary of response from officer or portal'
                          }
                        />
                      )}
                    </FormField>
                  </div>

                  <div className="sm:col-span-2">
                    <FormField
                      id="haq-timeline-notes"
                      label={isHi ? 'नोट्स' : 'Notes'}
                      optionalText={isHi ? 'वैकल्पिक' : 'Optional'}
                    >
                      {(a11yProps) => (
                        <Input
                          {...a11yProps}
                          type="text"
                          value={stepNotes}
                          onChange={(e) => setStepNotes(e.target.value)}
                          placeholder={
                            isHi ? 'कोई अतिरिक्त विवरण या अगली तैयारी' : 'Additional context or preparation notes'
                          }
                        />
                      )}
                    </FormField>
                  </div>

                  <div className="flex flex-wrap gap-2 sm:col-span-2">
                    <Button type="submit" variant="primary" className="min-w-[44px]">
                      {editingEntryId
                        ? isHi
                          ? 'अपडेट करें'
                          : 'Update Entry'
                        : isHi
                          ? 'टाइमलाइन में जोड़ें'
                          : 'Add Timeline Step'}
                    </Button>
                    {editingEntryId ? (
                      <Button
                        type="button"
                        variant="secondary"
                        className="min-w-[44px]"
                        onClick={resetTimelineForm}
                      >
                        {isHi ? 'रद्द करें' : 'Cancel'}
                      </Button>
                    ) : null}
                  </div>
                </form>
              </Card>

              {/* Smart Follow-Up Reminders */}
              <Card as="section" padding="md" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--haq-ink)]">
                    <Calendar
                      className="h-5 w-5 shrink-0 text-[var(--haq-accent)]"
                      strokeWidth={1.85}
                      aria-hidden="true"
                    />
                    <span>{isHi ? 'स्मार्ट फॉलो-अप रिमाइंडर' : 'Smart Follow-Up Reminders'}</span>
                  </h2>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="min-w-[44px]"
                    onClick={handleCheckBrowserNotifications}
                  >
                    {isHi ? 'ब्राउज़र अलर्ट अनुमति' : 'Browser alert check'}
                  </Button>
                </div>

                <p className="text-xs leading-relaxed text-[var(--haq-ink-muted)]">
                  {isHi
                    ? 'ये केवल इन-ऐप ब्राउज़र रिमाइंडर हैं — हक़ बंद ब्राउज़र पर SMS, ईमेल या पुश संदेश नहीं भेजता।'
                    : 'In-app browser reminders only — Haq does not claim SMS, email, or background delivery when the browser is closed.'}
                </p>

                {(activeCase.reminders || []).length === 0 ? (
                  <p className="text-sm text-[var(--haq-ink-muted)]">
                    {isHi
                      ? 'इस मामले के लिए अभी कोई रिमाइंडर तय नहीं है।'
                      : 'No follow-up reminders scheduled for this case yet.'}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {(activeCase.reminders || []).map((r: CaseReminder) => {
                      const today = todayIsoDate();
                      const isOverdue = !r.completed && r.due_date < today;
                      const isToday = !r.completed && r.due_date === today;

                      const badgeProps = r.completed
                        ? {
                            tone: 'safe' as const,
                            label: isHi ? 'पूर्ण' : 'Done',
                            icon: <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.85} />,
                          }
                        : isOverdue
                          ? {
                              tone: 'danger' as const,
                              label: isHi ? 'देरी से बाकी' : 'Overdue',
                              icon: <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.85} />,
                            }
                          : isToday
                            ? {
                                tone: 'warn' as const,
                                label: isHi ? 'आज' : 'Due Today',
                                icon: <Bell className="h-3.5 w-3.5" strokeWidth={1.85} />,
                              }
                            : {
                                tone: 'info' as const,
                                label: isHi ? 'आगामी' : 'Upcoming',
                                icon: <Clock className="h-3.5 w-3.5" strokeWidth={1.85} />,
                              };

                      return (
                        <div
                          key={r.id}
                          className={[
                            'flex items-center justify-between gap-2 rounded-[var(--haq-radius-md)] border p-2.5',
                            isOverdue
                              ? 'border-2 border-[var(--haq-danger-border)] bg-[var(--haq-danger-surface)]'
                              : 'border-[var(--haq-border)] bg-[var(--haq-surface-muted)]',
                          ].join(' ')}
                        >
                          <button
                            type="button"
                            aria-pressed={r.completed}
                            onClick={() =>
                              requireGoogleAuth({
                                lang,
                                reasonEn: 'Sign in with Google to save reminder progress.',
                                reasonHi: 'रिमाइंडर स्थिति सहेजने के लिए Google से लॉग इन करें।',
                                onAuthorized: () =>
                                  onCasesChange(
                                    updateReminder(activeCase.id, r.id, { completed: !r.completed })
                                  ),
                              })
                            }
                            className="flex min-h-[44px] min-w-0 flex-1 items-start gap-2.5 rounded-[var(--haq-radius-sm)] px-1.5 py-1 text-left"
                          >
                            <span className="mt-0.5 shrink-0" aria-hidden="true">
                              {r.completed ? (
                                <CheckCircle2
                                  className="h-5 w-5 text-[var(--haq-safe)]"
                                  strokeWidth={1.85}
                                />
                              ) : isOverdue ? (
                                <AlertTriangle
                                  className="h-5 w-5 text-[var(--haq-danger)]"
                                  strokeWidth={1.85}
                                />
                              ) : (
                                <Clock
                                  className="h-5 w-5 text-[var(--haq-accent)]"
                                  strokeWidth={1.85}
                                />
                              )}
                            </span>
                            <span className="min-w-0 flex-1 space-y-1">
                              <span className="flex flex-wrap items-center gap-2">
                                <span
                                  className={[
                                    'break-words text-sm font-bold text-[var(--haq-ink)]',
                                    r.completed ? 'line-through opacity-75' : '',
                                  ].join(' ')}
                                >
                                  {r.title}
                                </span>
                                <StatusBadge
                                  tone={badgeProps.tone}
                                  icon={badgeProps.icon}
                                  label={badgeProps.label}
                                />
                                <StatusBadge
                                  size="sm"
                                  tone={r.is_official_deadline ? 'warn' : 'neutral'}
                                  label={
                                    r.is_official_deadline
                                      ? isHi
                                        ? 'आधिकारिक समय-सीमा'
                                        : 'Official deadline'
                                      : isHi
                                        ? 'नागरिक द्वारा चयनित'
                                        : 'User-selected'
                                  }
                                />
                              </span>
                              <span className="block text-xs font-medium tabular-nums text-[var(--haq-ink-muted)]">
                                {r.due_date}
                                {r.source_id ? ` · ${r.source_id}` : ''}
                                {r.note ? ` · ${r.note}` : ''}
                              </span>
                            </span>
                          </button>

                          <div className="flex shrink-0 items-center gap-1">
                            <IconButton
                              variant="secondary"
                              ariaLabel={isHi ? 'रिमाइंडर संपादित करें' : 'Edit reminder'}
                              icon={<Edit3 className="h-4 w-4" strokeWidth={1.85} />}
                              onClick={() => startEditReminder(r)}
                            />
                            <IconButton
                              variant="secondary"
                              className="text-[var(--haq-danger)]"
                              ariaLabel={isHi ? 'रिमाइंडर हटाएं' : 'Delete reminder'}
                              icon={<Trash2 className="h-4 w-4" strokeWidth={1.85} />}
                              onClick={() =>
                                setPendingConfirm({
                                  type: 'reminder',
                                  caseId: activeCase.id,
                                  reminderId: r.id,
                                  title: r.title,
                                })
                              }
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <form
                  onSubmit={handleAddReminder}
                  noValidate
                  className="grid gap-3 border-t border-[var(--haq-border)] pt-4 sm:grid-cols-3"
                >
                  <FormField
                    id="haq-reminder-type"
                    label={isHi ? 'रिमाइंडर प्रकार' : 'Reminder type'}
                  >
                    {(a11yProps) => (
                      <Select
                        {...a11yProps}
                        value={remType}
                        onChange={(e) => setRemType(e.target.value as ReminderKind)}
                      >
                        <option value="citizen_follow_up">
                          {isHi ? 'व्यक्तिगत फॉलो-अप (User-selected)' : 'User-selected follow-up'}
                        </option>
                        <option value="document_preparation">
                          {isHi ? 'दस्तावेज़ तैयारी' : 'Document preparation'}
                        </option>
                        <option value="pending_action">
                          {isHi ? 'लंबित कार्रवाई' : 'Pending action'}
                        </option>
                        <option value="authority_follow_up">
                          {isHi ? 'कार्यालय / पोर्टल जांच' : 'Authority follow-up'}
                        </option>
                        <option value="verified_official_deadline">
                          {isHi ? 'सत्यापित आधिकारिक समय-सीमा' : 'Verified official deadline'}
                        </option>
                      </Select>
                    )}
                  </FormField>

                  <div className="sm:col-span-2">
                    <FormField
                      id="haq-reminder-title"
                      label={isHi ? 'रिमाइंडर शीर्षक' : 'Reminder title'}
                      required
                      requiredText={isHi ? 'आवश्यक' : 'Required'}
                      error={remErrors.title}
                    >
                      {(a11yProps) => (
                        <Input
                          {...a11yProps}
                          type="text"
                          value={remTitle}
                          hasError={Boolean(remErrors.title)}
                          onChange={(e) => {
                            setRemTitle(e.target.value);
                            if (remErrors.title) {
                              setRemErrors((prev) => ({ ...prev, title: undefined }));
                            }
                          }}
                          placeholder={
                            isHi
                              ? 'जैसे: RTI जवाब 30 दिन में जांचें'
                              : 'e.g., Check RTI reply after 30 days'
                          }
                        />
                      )}
                    </FormField>
                  </div>

                  <FormField
                    id="haq-reminder-date"
                    label={isHi ? 'नियत तारीख' : 'Due date'}
                    required
                    requiredText={isHi ? 'आवश्यक' : 'Required'}
                    error={remErrors.date}
                  >
                    {(a11yProps) => (
                      <Input
                        {...a11yProps}
                        type="date"
                        value={remDate}
                        hasError={Boolean(remErrors.date)}
                        onChange={(e) => {
                          setRemDate(e.target.value);
                          if (remErrors.date) {
                            setRemErrors((prev) => ({ ...prev, date: undefined }));
                          }
                        }}
                      />
                    )}
                  </FormField>

                  {remType === 'verified_official_deadline' && (
                    <FormField
                      id="haq-reminder-source-id"
                      label={isHi ? 'आधिकारिक स्रोत ID' : 'Verified Source ID'}
                      required
                      requiredText={isHi ? 'आवश्यक' : 'Required'}
                      error={remErrors.source}
                    >
                      {(a11yProps) => (
                        <Input
                          {...a11yProps}
                          type="text"
                          value={remSourceId}
                          hasError={Boolean(remErrors.source)}
                          onChange={(e) => {
                            setRemSourceId(e.target.value);
                            if (remErrors.source) {
                              setRemErrors((prev) => ({ ...prev, source: undefined }));
                            }
                          }}
                          placeholder="e.g., SRC-CENTRAL-RTI-2005"
                        />
                      )}
                    </FormField>
                  )}

                  <div className={remType === 'verified_official_deadline' ? '' : 'sm:col-span-2'}>
                    <FormField
                      id="haq-reminder-note"
                      label={isHi ? 'नोट' : 'Note'}
                      optionalText={isHi ? 'वैकल्पिक' : 'Optional'}
                    >
                      {(a11yProps) => (
                        <Input
                          {...a11yProps}
                          type="text"
                          value={remNote}
                          onChange={(e) => setRemNote(e.target.value)}
                          placeholder={isHi ? 'रिमाइंडर नोट (वैकल्पिक)' : 'Optional follow-up note'}
                        />
                      )}
                    </FormField>
                  </div>

                  <div className="flex items-end gap-2 sm:col-span-3">
                    <Button type="submit" variant="primary" className="min-w-[44px]">
                      {editingReminderId
                        ? isHi
                          ? 'रिमाइंडर अपडेट करें'
                          : 'Update Reminder'
                        : isHi
                          ? 'रिमाइंडर जोड़ें'
                          : 'Add Reminder'}
                    </Button>
                    {editingReminderId && (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={resetReminderForm}
                        className="min-w-[44px]"
                      >
                        {isHi ? 'रद्द करें' : 'Cancel'}
                      </Button>
                    )}
                  </div>
                </form>
              </Card>
            </div>
          ) : null}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDialogConfig)}
        onClose={() => setPendingConfirm(null)}
        onConfirm={handleConfirmPendingAction}
        title={confirmDialogConfig?.title || ''}
        description={confirmDialogConfig?.description || ''}
        confirmLabel={confirmDialogConfig?.confirmLabel || (isHi ? 'हाँ, हटाएं' : 'Confirm Delete')}
        cancelLabel={isHi ? 'रद्द करें' : 'Cancel'}
        tone="danger"
      />
    </div>
  );
}
