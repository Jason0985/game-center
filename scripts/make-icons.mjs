// Erzeugt alle Logo-Dateien der App aus einer Quelle: das Logo „Fächer“ in Magenta (drei
// Karten, vorne der Stern). Aufruf: node scripts/make-icons.mjs
// Braucht Playwright mit Chromium zum Rendern (npx playwright install chromium), nur für dieses
// Skript; die erzeugten Dateien liegen im Repo.
//
// public/favicon.svg, public/icons/app-icon.svg   Kachel mit runden Ecken (Header, Tab, Manifest)
// public/favicon.ico                               16, 32 und 48 px
// public/icons/favicon-16|32.png                   Browser-Tab
// public/icons/apple-touch-icon.png                iPhone/iPad (randlos, iOS rundet selbst)
// public/icons/icon-192|512.png                    Android/Desktop (randlos)
// public/icons/icon-maskable-192|512.png           Android (Logo in der sicheren Mitte)
// public/icons/badge-96.png                        Push-Silhouette (Android nutzt nur Weiß + Transparenz)
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const TILE = ['#f4508c', '#9b2a8e'];
const STAR =
  '32.00,22.50 33.59,26.82 38.18,26.99 34.57,29.83 35.82,34.26 32.00,31.70 28.18,34.26 29.43,29.83 25.82,26.99 30.41,26.82';

// Die drei Karten auf dem 64er-Raster; scale/x/y legen das Logo in die Kachel
const fan = (x, y, size) => `
  <svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 64 64">
    <rect x="21" y="14" width="22" height="32" rx="4" fill="#f5c451" stroke="#741f6b" stroke-width="2.5" transform="rotate(-20 32 54)"/>
    <rect x="21" y="14" width="22" height="32" rx="4" fill="#6450f0" stroke="#741f6b" stroke-width="2.5" transform="rotate(20 32 54)"/>
    <rect x="21" y="13" width="22" height="32" rx="4" fill="#ffffff" stroke="#741f6b" stroke-width="2.5"/>
    <polygon points="${STAR}" fill="#9b2a8e"/>
  </svg>`;

// rounded: Kachel mit runden Ecken (SVG-Varianten), sonst randlos (PNG-Icons)
const tile = ({ rounded, markSize, markY }) => {
  const x = (64 - markSize) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${TILE[0]}"/><stop offset="1" stop-color="${TILE[1]}"/></linearGradient></defs>
  <rect width="64" height="64" ${rounded ? 'rx="14"' : ''} fill="url(#bg)"/>${fan(x, markY ?? x + 1, markSize)}
</svg>`;
};

// Silhouette: Karten weiß, die Fugen zwischen den Karten und der Stern durchsichtig
const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs><mask id="m">
    <rect x="21" y="14" width="22" height="32" rx="4" fill="#fff" transform="rotate(-20 32 54)"/>
    <rect x="21" y="14" width="22" height="32" rx="4" fill="#fff" stroke="#000" stroke-width="3" transform="rotate(20 32 54)"/>
    <rect x="21" y="13" width="22" height="32" rx="4" fill="#fff" stroke="#000" stroke-width="3"/>
    <polygon points="${STAR}" fill="#000"/>
  </mask></defs>
  <g transform="translate(-6.4 -4.6) scale(1.2)"><rect width="64" height="64" fill="#fff" mask="url(#m)"/></g>
</svg>`;

const svgs = {
  // Header (30 px) und Manifest: Logo groß in der Kachel
  'public/icons/app-icon.svg': tile({ rounded: true, markSize: 46 }),
  // Tab (16 px): Logo noch etwas größer, damit der Stern erkennbar bleibt
  'public/favicon.svg': tile({ rounded: true, markSize: 54 }),
};
for (const [path, svg] of Object.entries(svgs)) writeFileSync(path, svg + '\n');

const pngs = [
  ['public/icons/favicon-16.png', 16, svgs['public/favicon.svg'], true],
  ['public/icons/favicon-32.png', 32, svgs['public/favicon.svg'], true],
  ['public/icons/apple-touch-icon.png', 180, tile({ rounded: false, markSize: 44 }), false],
  ['public/icons/icon-192.png', 192, tile({ rounded: false, markSize: 44 }), false],
  ['public/icons/icon-512.png', 512, tile({ rounded: false, markSize: 44 }), false],
  // Maskable: Android schneidet bis zu einem Kreis zu, das Logo bleibt in den mittleren 80 %
  ['public/icons/icon-maskable-192.png', 192, tile({ rounded: false, markSize: 36 }), false],
  ['public/icons/icon-maskable-512.png', 512, tile({ rounded: false, markSize: 36 }), false],
  ['public/icons/badge-96.png', 96, badge, true],
];

const browser = await chromium.launch();
const page = await browser.newPage();
const render = async (svg, size, transparent) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
  );
  return page.screenshot({
    omitBackground: transparent,
    clip: { x: 0, y: 0, width: size, height: size },
  });
};

for (const [path, size, svg, transparent] of pngs) {
  writeFileSync(path, await render(svg, size, transparent));
  console.log(path);
}

// favicon.ico mit PNG-Einträgen (16, 32, 48): 6 Byte Kopf, je Bild 16 Byte Verzeichnis
const icoImages = [];
for (const size of [16, 32, 48])
  icoImages.push([size, await render(svgs['public/favicon.svg'], size, true)]);
const header = Buffer.alloc(6 + icoImages.length * 16);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(icoImages.length, 4);
let offset = header.length;
icoImages.forEach(([size, png], i) => {
  const entry = 6 + i * 16;
  header.writeUInt8(size, entry);
  header.writeUInt8(size, entry + 1);
  header.writeUInt16LE(1, entry + 4);
  header.writeUInt16LE(32, entry + 6);
  header.writeUInt32LE(png.length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += png.length;
});
writeFileSync('public/favicon.ico', Buffer.concat([header, ...icoImages.map(([, png]) => png)]));
console.log('public/favicon.ico');

await browser.close();
