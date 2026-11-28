import { KNOWLEDGE_FILES } from './generated-knowledge.js';

function normalizePath(p) {
  const s = String(p || '').replace(/\\/g, '/');
  const idx = s.indexOf('legal-knowledge/');
  if (idx !== -1) return s.slice(idx);
  return s.replace(/^\/+/, '');
}

export function existsSync(p) {
  const key = normalizePath(p);
  if (key in KNOWLEDGE_FILES) return true;
  const prefix = key.endsWith('/') ? key : `${key}/`;
  return Object.keys(KNOWLEDGE_FILES).some((k) => k.startsWith(prefix));
}

export function readFileSync(p) {
  const key = normalizePath(p);
  if (key in KNOWLEDGE_FILES) return KNOWLEDGE_FILES[key];
  const err = new Error(`ENOENT: no such file or directory, open '${p}'`);
  err.code = 'ENOENT';
  throw err;
}

export function readdirSync(p) {
  const key = normalizePath(p);
  const prefix = key.endsWith('/') ? key : `${key}/`;
  const entries = new Set();
  for (const k of Object.keys(KNOWLEDGE_FILES)) {
    if (k.startsWith(prefix)) {
      const rest = k.slice(prefix.length);
      const first = rest.split('/')[0];
      if (first) entries.add(first);
    }
  }
  return Array.from(entries).sort();
}

export function statSync() {
  return { isFile: () => false, isDirectory: () => false, size: 0 };
}
export function mkdirSync() {}
export function writeFileSync() {}
export function renameSync() {}
export function createReadStream() {
  throw new Error('createReadStream not supported in Cloudflare Worker');
}
export function createWriteStream() {
  throw new Error('createWriteStream not supported in Cloudflare Worker');
}

export const promises = {
  readFile: async (p) => readFileSync(p),
  writeFile: async () => {},
  stat: async () => statSync(),
};

export default {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
  mkdirSync,
  writeFileSync,
  renameSync,
  createReadStream,
  createWriteStream,
  promises,
};
