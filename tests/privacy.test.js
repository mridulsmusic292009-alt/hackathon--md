import test from 'node:test';
import assert from 'node:assert/strict';
import { redactPII } from '../backend/src/privacy/redactor.js';

test('Redacts Aadhaar, Indian phone, PAN, IFSC, bank account, and OTP before external AI calls', () => {
  const sample =
    'Mera Aadhaar 2345 6789 0123 hai, phone 9876543210, PAN ABCDE1234F, IFSC SBIN0001234, account no 123456789012 aur OTP 482910 hai.';
  const { redactedText, hadPii, redactedTypes } = redactPII(sample);

  assert.equal(hadPii, true);
  assert.ok(!redactedText.includes('2345 6789 0123'));
  assert.ok(!redactedText.includes('9876543210'));
  assert.ok(!redactedText.includes('ABCDE1234F'));
  assert.ok(!redactedText.includes('SBIN0001234'));
  assert.ok(!redactedText.includes('123456789012'));
  assert.ok(!redactedText.includes('482910'));
  assert.ok(redactedTypes.includes('aadhaar'));
  assert.ok(redactedTypes.includes('phone'));
  assert.ok(redactedTypes.includes('pan'));
  assert.ok(redactedTypes.includes('ifsc'));
  assert.ok(redactedTypes.includes('otp'));
});

test('Leaves ordinary non-PII citizen problem text untouched', () => {
  const sample = 'My pension has stopped for 6 months in Lucknow and the office is not helping.';
  const { redactedText, hadPii } = redactPII(sample);

  assert.equal(hadPii, false);
  assert.equal(redactedText, sample);
});
