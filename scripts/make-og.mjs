// Generates the share preview image for the homepage (1200x630).
// Run from repo root after make-brand.mjs: node scripts/make-og.mjs
import sharp from 'sharp';
import { readFileSync } from 'node:fs';

const W = 1200;
const H = 630;
const BG = '#070810';

const shots = [
  ['public/games/mergefc/feature.png', 'right'],
  ['public/games/tdgame-screen.png', 'top'],
  ['public/games/bastion-screen.jpg', 'centre'],
  ['public/games/pinchpoint-screen.png', 'bottom'],
];
const TW = 258;
const TH = 300;
const GAP = 16;
const top = 262;
const left = (W - (shots.length * TW + (shots.length - 1) * GAP)) / 2;

const radius = 18;
const roundMask = Buffer.from(
  `<svg width="${TW}" height="${TH}"><rect width="${TW}" height="${TH}" rx="${radius}" fill="#fff"/></svg>`,
);

const tiles = await Promise.all(
  shots.map(async ([file, position], i) => {
    const img = await sharp(file)
      .resize(TW, TH, { fit: 'cover', position })
      .composite([{ input: roundMask, blend: 'dest-in' }])
      .png()
      .toBuffer();
    return { input: img, left: Math.round(left + i * (TW + GAP)), top };
  }),
);

const logo = await sharp(readFileSync('public/brand/frodostudios-logo-horizontal-color.svg'), { density: 600 })
  .resize({ height: 92 })
  .png()
  .toBuffer();
const { width: logoW } = await sharp(logo).metadata();

const text = Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <text x="${W / 2}" y="214" text-anchor="middle" font-family="Helvetica Neue, Helvetica, Arial, sans-serif"
    font-size="34" fill="#C4B5FD">Games to play on your phone and in the browser</text>
</svg>`);

await sharp({ create: { width: W, height: H, channels: 4, background: BG } })
  .composite([
    { input: logo, left: Math.round((W - logoW) / 2), top: 70 },
    { input: text, left: 0, top: 0 },
    ...tiles,
  ])
  .png({ compressionLevel: 9 })
  .toFile('public/og-image.png');

console.log('Wrote public/og-image.png');
