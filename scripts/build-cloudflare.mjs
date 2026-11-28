import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const knowledgeRoot = path.join(repoRoot, 'legal-knowledge');
const cloudflareDir = path.join(repoRoot, 'cloudflare');
const outFile = path.join(cloudflareDir, 'dist', 'worker.js');

function collectJsonFiles(dir, prefix = 'legal-knowledge', acc = {}) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    const relPath = `${prefix}/${entry.name}`;
    if (entry.isDirectory()) {
      collectJsonFiles(fullPath, relPath, acc);
    } else if (entry.name.endsWith('.json')) {
      acc[relPath] = fs.readFileSync(fullPath, 'utf8');
    }
  }
  return acc;
}

const filesMap = collectJsonFiles(knowledgeRoot);
fs.writeFileSync(
  path.join(cloudflareDir, 'generated-knowledge.js'),
  `export const KNOWLEDGE_FILES = ${JSON.stringify(filesMap)};\n`
);

const emptyShimPath = path.join(cloudflareDir, 'empty-shim.js');
const fsShimPath = path.join(cloudflareDir, 'fs-shim.js');

const cloudflareShimsPlugin = {
  name: 'cloudflare-shims',
  setup(build) {
    build.onResolve({ filter: /^@google\/genai$/ }, () => ({
      path: path.join(repoRoot, 'backend', 'node_modules', '@google', 'genai', 'dist', 'web', 'index.mjs'),
    }));
    build.onResolve({ filter: /^(node:)?fs$/ }, () => ({ path: fsShimPath }));
    build.onResolve(
      { filter: /^((node:)?fs\/promises|pg|dotenv|firebase-admin(\/.*)?)$/ },
      () => ({ path: emptyShimPath })
    );
  },
};

await esbuild.build({
  entryPoints: [path.join(cloudflareDir, 'worker.js')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'es2022',
  minify: true,
  outfile: outFile,
  nodePaths: [path.join(repoRoot, 'backend', 'node_modules')],
  plugins: [cloudflareShimsPlugin],
  define: {
    'import.meta.url': '"file:///worker.js"',
    'process.env.NODE_ENV': '"production"',
  },
});

const stat = fs.statSync(outFile);
console.log(
  `Built Cloudflare Worker bundle: ${path.relative(repoRoot, outFile)} (${(stat.size / 1024).toFixed(1)} KB, ${Object.keys(filesMap).length} knowledge files embedded)`
);
