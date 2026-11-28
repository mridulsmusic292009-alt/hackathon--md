// Lightweight no-op shim for Node/server-only modules not used in Cloudflare Workers.
const noop = () => ({});
export const config = noop;
export default { config: noop };
export const Pool = class {
  on() {}
  query() {
    return Promise.reject(new Error('Postgres disabled in Cloudflare Worker'));
  }
};
export const writeFile = async () => {};
export const readFile = async () => '';
export const applicationDefault = noop;
export const cert = noop;
export const getApps = () => [];
export const initializeApp = noop;
export const getAuth = noop;
export const getFirestore = noop;
export const getStorage = noop;
