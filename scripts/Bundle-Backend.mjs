/**
 * Bundles server.ts into a standalone production backend/server.mjs
 * for the Native WinUI 3 C# Desktop Application (BackendProcessService).
 */
import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'backend');

fs.mkdirSync(outDir, { recursive: true });

await esbuild.build({
  entryPoints: [path.join(rootDir, 'server.ts')],
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  outfile: path.join(outDir, 'server.mjs'),
  external: ['vite', '@vitejs/plugin-react', '@tailwindcss/vite'],
  banner: {
    js: `import { createRequire as __createBundledRequire } from 'module'; const require = __createBundledRequire(import.meta.url);`,
  },
  logLevel: 'info',
});

console.log('[Bundle-Backend] Successfully bundled server.ts -> backend/server.mjs');
