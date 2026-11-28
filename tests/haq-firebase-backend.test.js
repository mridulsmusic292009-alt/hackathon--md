import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createApp } from '../backend/server.js';
import { runFirestoreMigration } from '../backend/scripts/migrate-to-firestore.js';
import {
  getFirebaseStatus,
  initFirebaseAdmin,
  resetFirebaseStateForTests,
} from '../backend/src/firebase/app.js';
import {
  requireAdminOrSchedulerAuth,
  requireCitizenIdentity,
  requireFirebaseAuth,
  verifyFirebaseIdToken,
} from '../backend/src/firebase/authMiddleware.js';
import { FirestoreActionCentreRepository } from '../backend/src/firebase/firestoreRepository.js';
import {
  getScheduledJobHistory,
  resetSchedulerMemoryForTests,
  runIdempotentScheduledJob,
} from '../backend/src/firebase/schedulerJobs.js';
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  FirebaseDocumentStorageService,
  MAX_UPLOAD_BYTES,
  sanitizeFileName,
  validateUploadRequest,
} from '../backend/src/firebase/storageService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

function createMockReq({ headers = {}, body = {}, params = {}, query = {} } = {}) {
  const normalized = Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]),
  );
  return {
    headers: normalized,
    body,
    params,
    query,
    get(name) {
      return normalized[String(name).toLowerCase()];
    },
  };
}

function createMockRes() {
  return {
    statusCode: 200,
    payload: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.payload = data;
      return this;
    },
  };
}

function startTestServer() {
  const app = createApp();
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

test('Firebase Admin initialization falls back safely offline when unconfigured', () => {
  resetFirebaseStateForTests();
  const state = initFirebaseAdmin({ env: {}, forceReinit: true });
  assert.equal(state.initialized, false);
  assert.equal(state.mode, 'offline-fallback');
  assert.equal(state.projectId, null);

  const status = getFirebaseStatus();
  assert.equal(status.mode, 'offline-fallback');
  resetFirebaseStateForTests();
});

test('Firebase Auth token verification and middleware enforce strict identity boundaries', async () => {
  const validClient = {
    async verifyIdToken(token) {
      if (token === 'valid-citizen-jwt') {
        return { uid: 'uid_citizen_1', email: 'citizen@example.in', name: 'Asha', email_verified: true };
      }
      if (token === 'valid-admin-jwt') {
        return { uid: 'uid_admin_1', email: 'admin@haq.in', admin: true };
      }
      throw new Error('Token signature mismatch');
    },
  };

  const missing = await verifyFirebaseIdToken('', { authClient: validClient });
  assert.equal(missing.valid, false);
  assert.equal(missing.error, 'MISSING_TOKEN');

  const invalid = await verifyFirebaseIdToken('bad-token', { authClient: validClient });
  assert.equal(invalid.valid, false);
  assert.equal(invalid.error, 'INVALID_FIREBASE_TOKEN');

  const ok = await verifyFirebaseIdToken('valid-citizen-jwt', { authClient: validClient });
  assert.equal(ok.valid, true);
  assert.equal(ok.uid, 'uid_citizen_1');

  // Strict Firebase Auth middleware rejects missing Bearer token
  const mwStrict = requireFirebaseAuth({ authClient: validClient });
  const resMissing = createMockRes();
  let nextCalled = false;
  await mwStrict(createMockReq(), resMissing, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(resMissing.statusCode, 401);

  const resValid = createMockRes();
  const reqValid = createMockReq({ headers: { authorization: 'Bearer valid-citizen-jwt' } });
  await mwStrict(reqValid, resValid, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
  assert.equal(reqValid.firebaseUser.uid, 'uid_citizen_1');

  // Citizen identity middleware allows Firebase JWT and backward-compatible x-citizen-token
  const mwCompat = requireCitizenIdentity({ authClient: validClient, authRequired: false });
  const reqCitizen = createMockReq({ headers: { 'x-citizen-token': 'citizen_legacy_token_123456' } });
  const resCitizen = createMockRes();
  let compatNext = false;
  await mwCompat(reqCitizen, resCitizen, () => {
    compatNext = true;
  });
  assert.equal(compatNext, true);
  assert.equal(reqCitizen.citizenOwner.mode, 'citizen-token');

  // When authRequired is true, x-citizen-token is rejected
  const mwStrictCitizen = requireCitizenIdentity({ authClient: validClient, authRequired: true });
  const resRejectedLegacy = createMockRes();
  let strictLegacyNext = false;
  await mwStrictCitizen(
    createMockReq({ headers: { 'x-citizen-token': 'citizen_legacy_token_123456' } }),
    resRejectedLegacy,
    () => {
      strictLegacyNext = true;
    },
  );
  assert.equal(strictLegacyNext, false);
  assert.equal(resRejectedLegacy.statusCode, 401);
  assert.equal(resRejectedLegacy.payload.error, 'FIREBASE_AUTH_REQUIRED');

  // Admin / Scheduler auth checks custom claims and scheduler secret
  const mwAdmin = requireAdminOrSchedulerAuth({
    authClient: validClient,
    adminApiToken: 'admin-secret-xyz',
    schedulerSecret: 'sched-secret-xyz',
  });

  const nonAdminRes = createMockRes();
  await mwAdmin(
    createMockReq({ headers: { authorization: 'Bearer valid-citizen-jwt' } }),
    nonAdminRes,
    () => {},
  );
  assert.equal(nonAdminRes.statusCode, 403);

  let schedulerPassed = false;
  await mwAdmin(
    createMockReq({ headers: { 'x-scheduler-secret': 'sched-secret-xyz' } }),
    createMockRes(),
    () => {
      schedulerPassed = true;
    },
  );
  assert.equal(schedulerPassed, true);
});

test('Firestore repository handles CRUD, pagination, owner isolation, zero chat storage, and cascade deletion', async () => {
  const repo = new FirestoreActionCentreRepository({ db: null });
  assert.equal(repo.mode, 'memory-fallback');

  const profile = await repo.upsertUserProfile('uid_a', {
    email: 'citizen@example.in',
    displayName: 'Citizen A',
    preferredLanguage: 'hi',
    stateCode: 'IN-UP',
  });
  assert.equal(profile.uid, 'uid_a');
  const prefs = await repo.upsertUserPreferences('uid_a', {
    preferredLanguage: 'hi',
    jurisdictionCode: 'IN-UP',
    notificationsEnabled: true,
  });
  assert.equal(prefs.jurisdictionCode, 'IN-UP');

  // Conversation storage must be rejected explicitly
  await assert.rejects(
    () =>
      repo.createCase('uid_a', {
        title: 'Invalid Case',
        messages: [{ role: 'user', text: 'raw chat' }],
      }),
    (err) => err.statusCode === 400 && /Privacy policy violation/i.test(err.message),
  );

  // Create 3 cases for pagination + attach documents and reminders
  const c1 = await repo.createCase('uid_a', { title: 'RTI Delay', category: 'rti' });
  const c2 = await repo.createCase('uid_a', { title: 'Ration Card Issue', category: 'welfare' });
  const c3 = await repo.createCase('uid_a', { title: 'Wage Arrears', category: 'labour' });
  await repo.createCase('uid_b', { title: 'User B Case' });

  const page1 = await repo.listCases('uid_a', { limit: 2 });
  assert.equal(page1.items.length, 2);
  assert.ok(page1.nextCursor);
  const page2 = await repo.listCases('uid_a', { limit: 2, cursor: page1.nextCursor });
  assert.equal(page2.items.length, 1);
  assert.equal(page2.nextCursor, null);

  // Cross-user isolation
  await assert.rejects(
    () => repo.getCase('uid_b', c1.caseId),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN_OWNER_MISMATCH',
  );
  await assert.rejects(
    () => repo.deleteCase('uid_b', c2.caseId),
    (err) => err.statusCode === 403,
  );

  const doc = await repo.addCaseDocument('uid_a', c1.caseId, {
    fileName: 'notice.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 2048,
    storagePath: `cases/uid_a/${c1.caseId}/notice.pdf`,
  });
  assert.equal(doc.ownerUid, 'uid_a');

  const rem = await repo.addCaseReminder('uid_a', c1.caseId, {
    title: 'Check PIO response',
    dueAt: '2026-12-15T09:00:00Z',
  });
  assert.equal(rem.status, 'pending');

  const deleted = await repo.deleteAccountCascade('uid_a');
  assert.equal(deleted.deletedUsers, 1);
  assert.equal(deleted.deletedPreferences, 1);
  assert.equal(deleted.deletedCases, 3);
  assert.equal(deleted.deletedDocuments, 1);
  assert.equal(deleted.deletedReminders, 1);

  // User B data remains untouched
  const userBCases = await repo.listCases('uid_b');
  assert.equal(userBCases.items.length, 1);
  assert.equal(c3.ownerUid, 'uid_a');
});

test('Firebase Storage validation blocks traversal, invalid MIME types, oversize payloads, and public access', async () => {
  assert.equal(sanitizeFileName('aadhaar_copy.pdf'), 'aadhaar_copy.pdf');
  assert.throws(() => sanitizeFileName('../../etc/passwd'), /forbidden/i);
  assert.throws(() => sanitizeFileName('nested/file.pdf'), /forbidden/i);

  assert.throws(
    () =>
      validateUploadRequest({
        ownerUid: 'uid_1',
        caseId: 'case_1',
        fileName: 'payload.exe',
        mimeType: 'application/x-msdownload',
        sizeBytes: 1024,
      }),
    (err) => err.code === 'UNSUPPORTED_MIME_TYPE',
  );

  assert.throws(
    () =>
      validateUploadRequest({
        ownerUid: 'uid_1',
        caseId: 'case_1',
        fileName: 'scan.pdf',
        mimeType: ALLOWED_UPLOAD_MIME_TYPES[0],
        sizeBytes: MAX_UPLOAD_BYTES + 1,
      }),
    (err) => err.code === 'FILE_TOO_LARGE',
  );

  const storageSvc = new FirebaseDocumentStorageService({ storage: null });
  const uploadPlan = await storageSvc.prepareUpload({
    ownerUid: 'uid_1',
    caseId: 'case_1',
    fileName: 'grievance.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 4096,
  });
  assert.equal(uploadPlan.public, false);
  assert.equal(uploadPlan.storagePath, 'cases/uid_1/case_1/grievance.pdf');

  await assert.rejects(
    () =>
      storageSvc.getSignedDownloadUrl({
        requesterUid: 'uid_2',
        ownerUid: 'uid_1',
        storagePath: 'cases/uid_1/case_1/grievance.pdf',
      }),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN_STORAGE_ACCESS',
  );
});

test('Cloud Scheduler jobs execute idempotently and non-destructive migration supports dry-run and rollback', async () => {
  resetSchedulerMemoryForTests();
  let runs = 0;
  const handlers = {
    source_monitoring: async () => {
      runs += 1;
      return { checkedSources: 12 };
    },
  };

  const first = await runIdempotentScheduledJob({
    jobType: 'source_monitoring',
    idempotencyKey: 'daily-2026-11-28',
    handlers,
  });
  const second = await runIdempotentScheduledJob({
    jobType: 'source_monitoring',
    idempotencyKey: 'daily-2026-11-28',
    handlers,
  });

  assert.equal(first.deduplicated, false);
  assert.equal(second.deduplicated, true);
  assert.equal(runs, 1);

  const history = await getScheduledJobHistory({ jobType: 'source_monitoring' });
  assert.equal(history.length, 1);

  // Migration dry-run, apply, duplicate skip, and batch rollback
  const repo = new FirestoreActionCentreRepository({ db: null });
  const sampleRecords = [
    { case_id: 'LEG-1', ownerUid: 'uid_mig', title: 'Pension Delay', status: 'open' },
    { case_id: 'LEG-2', ownerUid: 'uid_mig', title: 'Land Record Copy', status: 'in_progress' },
  ];

  const dry = await runFirestoreMigration({ records: sampleRecords, dryRun: true, repository: repo });
  assert.equal(dry.mode, 'dry-run');
  assert.equal(dry.migratedCount, 2);
  assert.equal((await repo.listCases('uid_mig')).items.length, 0);

  const applied = await runFirestoreMigration({
    records: sampleRecords,
    dryRun: false,
    batchId: 'batch_01',
    repository: repo,
  });
  assert.equal(applied.mode, 'apply');
  assert.equal(applied.migratedCount, 2);
  assert.equal(applied.countVerified, true);

  const secondPass = await runFirestoreMigration({
    records: sampleRecords,
    dryRun: false,
    batchId: 'batch_02',
    repository: repo,
  });
  assert.equal(secondPass.migratedCount, 0);
  assert.equal(secondPass.skippedDuplicates, 2);
  assert.equal(secondPass.countVerified, true);

  const rollback = await runFirestoreMigration({
    rollbackBatchId: 'batch_01',
    repository: repo,
  });
  assert.equal(rollback.rolledBackCount, 2);
  assert.equal((await repo.listCases('uid_mig')).items.length, 0);
});

test('Firebase configuration artifacts, security rules, Dockerfile, and HTTP status endpoint are valid', async () => {
  const firebaseJson = JSON.parse(fs.readFileSync(path.join(repoRoot, 'firebase.json'), 'utf8'));
  assert.equal(firebaseJson.firestore.rules, 'firestore.rules');
  assert.equal(firebaseJson.storage.rules, 'storage.rules');
  assert.ok(firebaseJson.hosting.rewrites.some((r) => (r.source === '/api/**' && r.run?.serviceId === 'haq-backend') || (r.source === '**' && r.destination === '/index.html')));

  const indexesJson = JSON.parse(fs.readFileSync(path.join(repoRoot, 'firestore.indexes.json'), 'utf8'));
  assert.ok(indexesJson.indexes.length >= 4);

  const firestoreRules = fs.readFileSync(path.join(repoRoot, 'firestore.rules'), 'utf8');
  assert.match(firestoreRules, /rules_version = '2'/);
  assert.match(firestoreRules, /allow read, write: if false;/);
  assert.match(firestoreRules, /request\.auth\.token\.admin == true/);

  const storageRules = fs.readFileSync(path.join(repoRoot, 'storage.rules'), 'utf8');
  assert.match(storageRules, /cases\/\{uid\}\/\{caseId\}\/\{fileName\}/);
  assert.match(storageRules, /allow read, write: if false;/);

  const dockerfile = fs.readFileSync(path.join(repoRoot, 'backend', 'Dockerfile'), 'utf8');
  assert.match(dockerfile, /USER node/);
  assert.match(dockerfile, /CMD \["node", "server\.js"\]/);

  const { server, baseUrl } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/v1/firebase/status`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.conversationStorageEnabled, false);
    assert.equal(data.storagePolicy, 'private-signed-urls-only');
    assert.ok(['firestore', 'memory-fallback'].includes(data.repositoryMode));

    const unauthMe = await fetch(`${baseUrl}/api/v1/firebase/auth/me`);
    assert.equal(unauthMe.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
