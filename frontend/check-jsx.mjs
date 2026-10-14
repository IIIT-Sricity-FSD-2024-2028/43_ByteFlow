/**
 * Syntax/transform check for individual .jsx files without a full build.
 *
 *   node check-jsx.mjs src/pages/admin/SuperAdminUsers.jsx [more.jsx ...]
 *
 * Exits non-zero when a file fails to transform.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const files = process.argv.slice(2);

if (!files.length) {
  console.error('Usage: node check-jsx.mjs <file.jsx> [...]');
  process.exit(2);
}

const server = await createServer({
  root: dirname,
  configFile: path.join(dirname, 'vite.config.js'),
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});

let failed = 0;

for (const file of files) {
  const rel = '/' + path.relative(dirname, path.resolve(process.cwd(), file)).replace(/\\/g, '/');
  try {
    await server.transformRequest(rel, { ssr: false });
    console.log(`OK    ${rel}`);
  } catch (error) {
    failed++;
    console.error(`ERROR ${rel}\n      ${String(error.message || error).split('\n').slice(0, 8).join('\n      ')}`);
  }
}

await server.close();
process.exit(failed ? 1 : 0);
