// Loads a browser script from public/ in a sandbox and returns what it attaches to `self`.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// Function results are cloned into this realm, so deepStrictEqual compares them like local objects.
export function loadBrowserScript(rel) {
  const self = {};
  runInNewContext(readFileSync(join(ROOT, rel), 'utf8'), { self });
  const out = {};
  for (const [name, lib] of Object.entries(self)) {
    out[name] = {};
    for (const [k, v] of Object.entries(lib)) out[name][k] = typeof v === 'function' ? (...a) => structuredClone(v(...a)) : v;
  }
  return out;
}
