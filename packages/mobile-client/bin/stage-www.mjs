// Stages the mobile web build (`vite build --mode=mobile`) into `www/` for
// Capacitor to copy into the app. Left out because the phone never reads them:
// source maps, the bundle stats report, and the icon font formats other than
// woff2 (the only one the Android WebView picks).
import { cpSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const webBuildDir = path.join(
  path.dirname(require.resolve('@myfinances/mobile-ui/package.json')),
  'build-mobile',
);
const wwwDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'www',
);

rmSync(wwwDir, { recursive: true, force: true });
cpSync(webBuildDir, wwwDir, {
  recursive: true,
  filter: src => !/(\.map|stats\.json|\.eot|uicons[^\\/]*\.woff)$/.test(src),
});
