import type {
  CaseChecklistStateItem,
  GuidanceResponse,
  GuidedIntakeContext,
  SavedCitizenDraft,
  UILanguage,
} from '../types';

const PENDING_SAVE_KEY = 'haq:pending_google_save:v1';
const PENDING_TTL_MS = 10 * 60 * 1000;

export type PendingSavePayload =
  | {
      type: 'guidance_case';
      guidance: GuidanceResponse;
      intakeContext?: GuidedIntakeContext;
      lang: UILanguage;
      completedSteps: number[];
    }
  | {
      type: 'blank_case';
      title: string;
      summary: string;
      lang: UILanguage;
    }
  | {
      type: 'draft';
      draft: Omit<SavedCitizenDraft, 'id' | 'updated_at'> & { id?: string };
    }
  | {
      type: 'custom_checklist';
      caseId: string | null;
      item: CaseChecklistStateItem;
    }
  | {
      type: 'open_create_case_form';
    };

interface StoredPendingAction {
  createdAt: number;
  payload: PendingSavePayload;
}

export function savePendingAction(payload: PendingSavePayload): void {
  try {
    const wrapped: StoredPendingAction = {
      createdAt: Date.now(),
      payload,
    };
    window.sessionStorage.setItem(PENDING_SAVE_KEY, JSON.stringify(wrapped));
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}

export function clearPendingAction(): void {
  try {
    window.sessionStorage.removeItem(PENDING_SAVE_KEY);
  } catch {
    // Ignore restrictions
  }
}

export function consumePendingAction(): PendingSavePayload | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_SAVE_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(PENDING_SAVE_KEY);
    const parsed = JSON.parse(raw) as StoredPendingAction;
    if (!parsed || typeof parsed.createdAt !== 'number' || !parsed.payload) {
      return null;
    }
    if (Date.now() - parsed.createdAt > PENDING_TTL_MS) {
      return null;
    }
    return parsed.payload;
  } catch {
    clearPendingAction();
    return null;
  }
}
