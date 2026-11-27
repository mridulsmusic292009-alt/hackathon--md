// Defense-in-depth PII redaction before text leaves the server for an external AI provider.
// Note: Pattern-based redaction reduces sensitive exposure (Aadhaar, PAN, IFSC, bank A/C, OTP, phone,
// email, PIN-coded addresses, self-introduced names) but cannot guarantee 100% detection of unstructured text.

const PATTERNS = [
  // Contextual secrets & bank accounts BEFORE generic 12-digit Aadhaar matching so 12-digit A/C numbers keep bank label
  {
    type: 'otp',
    regex: /\b(otp|pin|password|passcode|cvv)\s*(?:is|hai|:|-)?\s*\d{3,8}\b/gi,
    placeholder: '[REDACTED_OTP_OR_PIN]',
  },
  {
    type: 'bank_account',
    regex: /\b(?:a\/c|acct|account|khata)\s*(?:no\.?|number|num|#|:|-)?\s*\d{9,18}\b/gi,
    placeholder: '[REDACTED_BANK_ACCOUNT]',
  },
  {
    type: 'ifsc',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    placeholder: '[REDACTED_IFSC]',
  },
  {
    type: 'pan',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    placeholder: '[REDACTED_PAN]',
  },
  {
    type: 'aadhaar',
    regex: /\b[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    placeholder: '[REDACTED_AADHAAR]',
  },
  {
    type: 'email',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    placeholder: '[REDACTED_EMAIL]',
  },
  {
    type: 'phone',
    regex: /(?:\+91[\s-]?|0)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    placeholder: '[REDACTED_PHONE]',
  },
  {
    type: 'address',
    regex: /\b(?:house|flat|plot|h\.?\s*no\.?|ward|gali|sector|mohalla|village|gram|makan|address|पता)\b[^\n.;]{2,90}?\b[1-9]\d{5}\b/gi,
    placeholder: '[REDACTED_ADDRESS]',
  },
  {
    type: 'person_name',
    regex: /(?:^|(?<=[\s,.;:]))(my name is|i am|mera naam|meri naam|मेरा नाम)\s+((?!(?:hai|hu|hoon|है|हूँ|हैं)\b)[A-Z\u0900-\u097F][a-zA-Z\u0900-\u097F]*(?:\s+(?!(?:hai|hu|hoon|है|हूँ|हैं|aur|और|and)(?=[\s,.]|$))[A-Z\u0900-\u097F][a-zA-Z\u0900-\u097F]*){0,2})(?=\s|$|[,.])/gi,
    placeholder: '$1 [REDACTED_NAME]',
  },
];

export function redactPII(inputText) {
  if (!inputText || typeof inputText !== 'string') {
    return { redactedText: '', hadPii: false, redactedTypes: [] };
  }

  let redactedText = inputText;
  const foundTypes = new Set();

  for (const rule of PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(redactedText)) {
      foundTypes.add(rule.type);
      rule.regex.lastIndex = 0;
      redactedText = redactedText.replace(rule.regex, rule.placeholder);
    }
    rule.regex.lastIndex = 0;
  }

  return {
    redactedText,
    hadPii: foundTypes.size > 0,
    redactedTypes: Array.from(foundTypes),
  };
}
