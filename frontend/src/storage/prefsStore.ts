import type { ResponseMode, TextScale, UILanguage, UIPrefs } from '../types';
import { readLocalJson, writeLocalJson } from './localStore';

const PREFS_KEY = 'prefs:v1';

export const DEFAULT_UI_PREFS: UIPrefs = {
  lang: 'hi',
  highContrast: false,
  textScale: 'normal',
  locationChoice: 'uttar_pradesh',
  districtChoice: '',
  localAuthorityTier: '',
  responseMode: 'detailed',
};

const VALID_LANGS = new Set<UILanguage>(['hi', 'en']);
const VALID_SCALES = new Set<TextScale>(['normal', 'large', 'xlarge']);
const VALID_MODES = new Set<ResponseMode>(['simple', 'detailed', 'quick_action']);

function isValidLocationChoice(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  return trimmed.length > 0 && trimmed.length <= 80 && /^[a-zA-Z0-9_\s().&-]+$/.test(trimmed);
}

export function loadUIPrefs(): UIPrefs {
  const raw = readLocalJson<unknown>(PREFS_KEY, null);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_UI_PREFS };
  }

  const record = raw as Partial<UIPrefs>;

  return {
    lang:
      typeof record.lang === 'string' && VALID_LANGS.has(record.lang as UILanguage)
        ? (record.lang as UILanguage)
        : DEFAULT_UI_PREFS.lang,
    highContrast:
      typeof record.highContrast === 'boolean'
        ? record.highContrast
        : DEFAULT_UI_PREFS.highContrast,
    textScale:
      typeof record.textScale === 'string' && VALID_SCALES.has(record.textScale as TextScale)
        ? (record.textScale as TextScale)
        : DEFAULT_UI_PREFS.textScale,
    locationChoice: isValidLocationChoice(record.locationChoice)
      ? record.locationChoice.trim()
      : DEFAULT_UI_PREFS.locationChoice,
    districtChoice:
      typeof record.districtChoice === 'string' && record.districtChoice.trim().length <= 80
        ? record.districtChoice.trim()
        : '',
    localAuthorityTier:
      typeof record.localAuthorityTier === 'string' && record.localAuthorityTier.trim().length <= 40
        ? record.localAuthorityTier.trim()
        : '',
    responseMode:
      typeof record.responseMode === 'string' &&
      VALID_MODES.has(record.responseMode as ResponseMode)
        ? (record.responseMode as ResponseMode)
        : DEFAULT_UI_PREFS.responseMode,
  };
}

export function saveUIPrefs(prefs: UIPrefs): boolean {
  return writeLocalJson(PREFS_KEY, prefs);
}
