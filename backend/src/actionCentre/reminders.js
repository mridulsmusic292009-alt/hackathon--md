import crypto from 'node:crypto';

export const REMINDER_TYPES = [
  'citizen_follow_up',
  'verified_official_deadline',
  'document_preparation',
  'pending_action',
  'authority_follow_up',
];

export function isStrictIsoDate(val) {
  const s = String(val || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  if (y < 2000 || y > 2100) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function createNotificationAdapter({ externalSender = null } = {}) {
  return {
    id: 'haq_pluggable_notification_adapter',
    async deliver({ reminder, externalOptIn = false }) {
      // Respect privacy and notification preferences: external delivery only if explicitly opted-in & configured
      if (!externalOptIn) {
        return {
          delivered_externally: false,
          channel: 'in_app',
          reason: 'In-app reminder recorded; external notification requires explicit opt-in.',
        };
      }
      if (typeof externalSender !== 'function') {
        return {
          delivered_externally: false,
          channel: 'in_app',
          reason: 'External notification channel not configured; kept as in-app reminder safely.',
        };
      }
      await externalSender(reminder);
      return { delivered_externally: true, channel: 'external_opted_in' };
    },
  };
}

export function validateAndCreateReminder(ownerKey, caseId, payload = {}, store = null) {
  const reminderType = String(payload.reminder_type || 'citizen_follow_up').trim();
  if (!REMINDER_TYPES.includes(reminderType)) {
    const err = new Error(`Invalid reminder_type "${reminderType}"`);
    err.statusCode = 400;
    throw err;
  }

  const title = String(payload.title || '').trim();
  if (title.length < 2 || title.length > 200) {
    const err = new Error('Reminder title must be between 2 and 200 characters');
    err.statusCode = 400;
    throw err;
  }

  const dueDate = String(payload.due_date || '').trim();
  if (!isStrictIsoDate(dueDate)) {
    const err = new Error(`Invalid due_date "${dueDate}". Must be a valid calendar date in YYYY-MM-DD format.`);
    err.statusCode = 400;
    throw err;
  }

  const isOfficialDeadline = reminderType === 'verified_official_deadline';
  const sourceId = payload.source_id ? String(payload.source_id).trim() : null;
  if (isOfficialDeadline && !sourceId) {
    const err = new Error(
      'Official deadlines require a verified source_id. Use citizen_follow_up for citizen-selected reminder dates.'
    );
    err.statusCode = 400;
    throw err;
  }

  const reminder = {
    reminder_id: `REM-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    case_id: caseId,
    reminder_type: reminderType,
    title,
    due_date: dueDate,
    is_official_deadline: isOfficialDeadline,
    source_id: sourceId,
    notes: String(payload.notes || '').slice(0, 500),
    authority_responded: false,
    external_opt_in: Boolean(payload.external_opt_in),
    delivery_channel: 'in_app',
    created_at: new Date().toISOString(),
  };

  if (store) {
    const saved = store.addReminder(ownerKey, caseId, reminder);
    if (!saved) return null;
    return saved;
  }

  return reminder;
}
