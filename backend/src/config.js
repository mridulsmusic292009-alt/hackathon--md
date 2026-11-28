import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..');

dotenv.config({ path: path.join(repoRoot, '.env') });

export const config = Object.freeze({
  repoRoot,
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  aiProvider: (process.env.AI_PROVIDER || 'gemini').toLowerCase(),
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-4-hydrogen').trim(),
  geminiFallbackModel: (process.env.GEMINI_FALLBACK_MODEL || process.env.GEMINI_FAST_MODEL || 'gemini-3.5-flash-lite').trim(),
  geminiFastModel: (process.env.GEMINI_FALLBACK_MODEL || process.env.GEMINI_FAST_MODEL || 'gemini-3.5-flash-lite').trim(),
  geminiEmbeddingModel: (process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001').trim(),
  geminiUseDecisionsSafety: process.env.GEMINI_USE_DECISIONS_SAFETY === 'true',
  geminiTimeoutMs: Number(process.env.GEMINI_TIMEOUT_MS || 15000),
  geminiMaxRetries: Number(process.env.GEMINI_MAX_RETRIES || 1),
  adminApiToken: (process.env.HAQ_ADMIN_TOKEN || '').trim(),
  collectionMaxBytes: Number(process.env.HAQ_COLLECTION_MAX_BYTES || 5 * 1024 * 1024),
  collectionFetchTimeoutMs: Number(process.env.HAQ_COLLECTION_FETCH_TIMEOUT_MS || 10000),
  bhashiniApiKey: (process.env.BHASHINI_API_KEY || '').trim(),
  bhashiniUserId: (process.env.BHASHINI_USER_ID || '').trim(),
  bhashiniEndpoint: (process.env.BHASHINI_ENDPOINT || 'https://dhruva-api.bhashini.gov.in/services/inference/pipeline').trim(),
  databaseUrl: (process.env.DATABASE_URL || '').trim(),
  firebaseProjectId: (process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || '').trim(),
  firebaseStorageBucket: (process.env.FIREBASE_STORAGE_BUCKET || '').trim(),
  firebaseAuthRequired: process.env.FIREBASE_AUTH_REQUIRED === 'true',
  schedulerSecret: (process.env.FIREBASE_SCHEDULER_SECRET || '').trim(),
  appCheckEnforced: process.env.FIREBASE_APP_CHECK_ENFORCED === 'true',
  documentRetentionDays: Number(process.env.HAQ_DOCUMENT_RETENTION_DAYS || 365),
});

export function getGeminiApiKey() {
  return (process.env.GEMINI_API_KEY || config.geminiApiKey || '').trim();
}

export function hasLiveGeminiKey() {
  if (process.env.HAQ_DISABLE_LIVE_AI === 'true') return false;
  const key = getGeminiApiKey();
  return Boolean(key && key.length > 10);
}
