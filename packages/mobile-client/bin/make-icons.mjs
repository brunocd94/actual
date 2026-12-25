// Draws every icon and splash image of the app from the files in assets/.
// Run with `yarn icons` from the repository root; see assets/README.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

const client = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const assets = join(client, 'assets');
const res = join(client, 'android/app/src/main/res');
const web = resolve(client, '../mobile-ui/public');
const colorFile = join(res, 'values/ic_launcher_background.xml');

// `--out <folder>` writes a preview there and leaves the app untouched.
const outFlag = process.argv.indexOf('--out');
const out = outFlag === -1 ? null : resolve(process.argv[outFlag + 1]);

function readImage(name) {
  for (const [extension, type] of [
    ['svg', 'image/svg+xml'],
    ['png', 'image/png'],
  ]) {
    const file = join(assets, `${name}.${extension}`);
    if (existsSync(file)) {
      return `data:${type};base64,${readFileSync(file).toString('base64')}`;
    }
  }
  return null;
}

const icon = readImage('icon');
if (!icon) {
  console.error(
    'Expected: assets/icon.svg or assets/icon.png (square, at least 1024px).\n' +
      `Found: neither file in ${assets}. Nothing was changed.`,
  );
  process.exit(1);
}
const foreground = readImage('icon-foreground');
const configFile = join(assets, 'icon.json');
const config = existsSync(configFile)
  ? JSON.parse(readFileSync(configFile, 'utf8'))
  : {};
const background =
  config.background ??
  readFileSync(colorFile, 'utf8').match(/#[0-9a-fA-F]{6}/)[0];

const browser = await chromium.launch();
const page = await browser.newPage();

// One square or rectangular image: an optional fill with the art centred on it.
async function draw({ width, height = width, art, scale = 1, fill, circle }) {
  await page.setViewportSize({ width, height });
  const size = Math.round(Math.min(width, height) * scale);
  await page.setContent(
    `<body style="margin:0;width:${width}px;height:${height}px;display:flex;` +
      `align-items:center;justify-content:center;overflow:hidden;` +
      `${fill ? `background:${fill};` : ''}${circle ? 'clip-path:circle(50%);' : ''}">` +
      `<img src="${art}" style="width:${size}px;height:${size}px;object-fit:contain"></body>`,
  );
  await page.locator('img').evaluate(image => image.decode());
  return page.screenshot({ omitBackground: true });
}

const written = [];
function save(file, data) {
  const target = out
    ? join(out, file.slice(resolve(client, '..').length))
    : file;
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, data);
  written.push(target);
}

// Android launcher: the legacy icons and the foreground of the adaptive one.
for (const [density, factor] of Object.entries({
  mdpi: 1,
  hdpi: 1.5,
  xhdpi: 2,
  xxhdpi: 3,
  xxxhdpi: 4,
})) {
  const folder = join(res, `mipmap-${density}`);
  const size = 48 * factor;
  save(join(folder, 'ic_launcher.png'), await draw({ width: size, art: icon }));
  save(
    join(folder, 'ic_launcher_round.png'),
    await draw({ width: size, art: icon, circle: true }),
  );
  // Android only guarantees the middle 66 of the 108 units to be visible.
  save(
    join(folder, 'ic_launcher_foreground.png'),
    await draw({
      width: 108 * factor,
      art: foreground ?? icon,
      scale: foreground ? 1 : (config.foregroundScale ?? 66 / 108),
    }),
  );
}
save(
  colorFile,
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${background}</color>\n</resources>\n`,
);

// Splash screens keep the sizes they already have.
for (const folder of [
  'drawable',
  ...['port', 'land'].flatMap(way =>
    ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'].map(
      density => `drawable-${way}-${density}`,
    ),
  ),
]) {
  const file = join(res, folder, 'splash.png');
  const header = readFileSync(file).subarray(16, 24);
  save(
    file,
    await draw({
      width: header.readUInt32BE(0),
      height: header.readUInt32BE(4),
      art: foreground ?? icon,
      scale: foreground ? 0.5 : 0.3,
      fill: background,
    }),
  );
}

// Browser build: favicons and the web manifest icons.
for (const [name, size] of [
  ['favicon-16x16.png', 16],
  ['favicon-32x32.png', 32],
  ['apple-touch-icon.png', 180],
  ['android-chrome-192x192.png', 192],
  ['android-chrome-512x512.png', 512],
]) {
  save(join(web, name), await draw({ width: size, art: icon }));
}
for (const size of [192, 512]) {
  save(
    join(web, `maskable-${size}x${size}.png`),
    await draw({ width: size, art: icon, scale: 0.8, fill: background }),
  );
}

// An .ico file is a small header followed by the PNG itself.
const png = await draw({ width: 32, art: icon });
const header = Buffer.alloc(22);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);
header.writeUInt8(32, 6);
header.writeUInt8(32, 7);
header.writeUInt16LE(1, 10);
header.writeUInt16LE(32, 12);
header.writeUInt32LE(png.length, 14);
header.writeUInt32LE(header.length, 18);
save(join(web, 'favicon.ico'), Buffer.concat([header, png]));

await browser.close();
console.log(`${written.length} files written${out ? ` to ${out}` : ''}.`);
