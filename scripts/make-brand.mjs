// Generates the FrodoStudios brand kit (Portal logo) into public/brand/.
// Run from repo root: node scripts/make-brand.mjs
// Writes SVG logos, PNG renders, splash images, intro videos (if ffmpeg exists) and a zip.
import sharp from 'sharp';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const OUT = 'public/brand';
mkdirSync(OUT, { recursive: true });

export const COLORS = {
  violet: '#8B5CF6',
  cyan: '#22D3EE',
  white: '#F1F0FF',
  space: '#070810',
  ink: '#0A0B14',
};

// ---------- Mark: hexagon portal with a negative-space F, plus a spark ----------
// Mark geometry lives in a 100x100 box.
const HEX = 'M50 6 L88.1 28 L88.1 72 L50 94 L11.9 72 L11.9 28 Z';
const F_HOLE = 'M36 27 H66 V39 H49 V45 H61 V56 H49 V73 H36 Z';
const star = (cx, cy, r, k = 0.26) =>
  `M${cx} ${cy - r} L${cx + r * k} ${cy - r * k} L${cx + r} ${cy} L${cx + r * k} ${cy + r * k} ` +
  `L${cx} ${cy + r} L${cx - r * k} ${cy + r * k} L${cx - r} ${cy} L${cx - r * k} ${cy - r * k} Z`;
const SPARK = star(87, 12, 10);

function markGroup(hexColor, sparkColor, { sparkScale = 1, sparkOpacity = 1 } = {}) {
  const spark = sparkScale === 1 ? SPARK : star(87, 12, 10 * sparkScale);
  return `<g id="mark">
    <path d="${HEX}" fill="none" stroke="${hexColor}" stroke-width="4" stroke-linejoin="round"/>
    <path d="${HEX} ${F_HOLE}" fill="${hexColor}" fill-rule="evenodd"/>
    <path d="${spark}" fill="${sparkColor}" opacity="${sparkOpacity}"/>
  </g>`;
}

// ---------- Wordmark: custom geometric glyphs drawn as strokes ----------
// Each glyph sits in a box 40 units tall. Strokes are 8 wide, centred 4 in from the edges.
const GLYPHS = {
  F: { w: 26, d: 'M4 40 V4 H26 M4 21 H21' },
  R: { w: 28, d: 'M4 40 V4 H18 Q24 4 24 10 V15 Q24 21 18 21 H4 M15 21 L26 40' },
  O: { w: 28, d: 'M11 4 H17 Q24 4 24 11 V29 Q24 36 17 36 H11 Q4 36 4 29 V11 Q4 4 11 4 Z' },
  D: { w: 28, d: 'M4 4 H15 Q24 4 24 13 V27 Q24 36 15 36 H4 Z' },
  S: { w: 28, d: 'M26 4 H10 Q4 4 4 10 V14 Q4 20 10 20 H18 Q24 20 24 26 V30 Q24 36 18 36 H2' },
  T: { w: 28, d: 'M0 4 H28 M14 4 V40' },
  U: { w: 28, d: 'M4 0 V29 Q4 36 11 36 H17 Q24 36 24 29 V0' },
  I: { w: 8, d: 'M4 0 V40' },
};
// O and D bodies run 0..40 because their strokes are centred on 4 and 36.

function word(text, { x, y, scale, gap, color, strokeWidth = 8, id }) {
  let cursor = 0;
  const parts = [];
  for (const ch of text) {
    const g = GLYPHS[ch];
    parts.push(`<path transform="translate(${cursor} 0)" d="${g.d}"/>`);
    cursor += g.w + gap;
  }
  const width = (cursor - gap) * scale;
  const svg = `<g id="${id}" transform="translate(${x} ${y}) scale(${scale})" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linejoin="miter" stroke-linecap="butt">${parts.join('')}</g>`;
  return { svg, width, height: 40 * scale };
}
function wordWidth(text, gap) {
  let w = 0;
  for (const ch of text) w += GLYPHS[ch].w + gap;
  return w - gap;
}

// Justify STUDIOS to the width of FRODO.
function wordmark({ x, y, frodoScale, frodoColor, studiosColor }) {
  const frodoGap = 9;
  const frodoW = wordWidth('FRODO', frodoGap) * frodoScale;
  const studiosScale = frodoScale * 0.4;
  const raw = wordWidth('STUDIOS', 0) * studiosScale;
  const studiosGap = (frodoW - raw) / 6 / studiosScale;
  const frodo = word('FRODO', { x, y, scale: frodoScale, gap: frodoGap, color: frodoColor, id: 'frodo' });
  const studiosY = y + frodo.height + frodoScale * 11;
  const studios = word('STUDIOS', {
    x, y: studiosY, scale: studiosScale, gap: studiosGap, color: studiosColor, strokeWidth: 9, id: 'studios',
  });
  return { svg: frodo.svg + studios.svg, width: frodoW, height: studiosY + studios.height - y };
}

const svgDoc = (w, h, body, label = 'FrodoStudios logo', bg) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${round(w)} ${round(h)}" role="img" aria-label="${label}">
  <title>${label}</title>
  ${bg ? `<rect width="${round(w)}" height="${round(h)}" fill="${bg}"/>` : ''}
  ${body}
</svg>\n`;
const round = (n) => Math.round(n * 100) / 100;

// Schemes
const SCHEMES = {
  color: { hex: COLORS.violet, spark: COLORS.cyan, frodo: COLORS.white, studios: COLORS.violet },
  'light-bg': { hex: COLORS.violet, spark: '#0891B2', frodo: COLORS.ink, studios: '#6D28D9' },
  white: { hex: COLORS.white, spark: COLORS.white, frodo: COLORS.white, studios: COLORS.white },
  black: { hex: COLORS.ink, spark: COLORS.ink, frodo: COLORS.ink, studios: COLORS.ink },
};

function markSvg(s) {
  return svgDoc(100, 100, markGroup(s.hex, s.spark), 'FrodoStudios mark');
}
function horizontalSvg(s) {
  const wm = wordmark({ x: 124, y: 0, frodoScale: 1.3, frodoColor: s.frodo, studiosColor: s.studios });
  const h = 100;
  const wmTop = (h - wm.height) / 2;
  const wm2 = wordmark({ x: 124, y: wmTop, frodoScale: 1.3, frodoColor: s.frodo, studiosColor: s.studios });
  return svgDoc(124 + wm2.width + 4, h, markGroup(s.hex, s.spark) + wm2.svg);
}
function stackedSvg(s) {
  const frodoScale = 1.3;
  const wm0 = wordmark({ x: 0, y: 0, frodoScale, frodoColor: s.frodo, studiosColor: s.studios });
  const W = Math.max(wm0.width, 100) + 8;
  const wm = wordmark({ x: (W - wm0.width) / 2, y: 122, frodoScale, frodoColor: s.frodo, studiosColor: s.studios });
  const mark = `<g transform="translate(${round((W - 100) / 2)} 0)">${markGroup(s.hex, s.spark)}</g>`;
  return svgDoc(W, 122 + wm.height + 2, mark + wm.svg);
}

const files = {};
for (const [name, s] of Object.entries(SCHEMES)) {
  files[`frodostudios-mark-${name}.svg`] = markSvg(s);
  files[`frodostudios-logo-horizontal-${name}.svg`] = horizontalSvg(s);
  files[`frodostudios-logo-stacked-${name}.svg`] = stackedSvg(s);
}
for (const [f, c] of Object.entries(files)) writeFileSync(join(OUT, f), c);

// ---------- PNG renders ----------
const png = (svg, width, out) =>
  sharp(Buffer.from(svg), { density: 600 }).resize({ width }).png({ compressionLevel: 9 }).toFile(join(OUT, out));

await png(files['frodostudios-mark-color.svg'], 512, 'frodostudios-mark-color-512.png');
await png(files['frodostudios-mark-white.svg'], 512, 'frodostudios-mark-white-512.png');
await png(files['frodostudios-logo-stacked-color.svg'], 2048, 'frodostudios-logo-stacked-color-2048.png');
await png(files['frodostudios-logo-stacked-white.svg'], 2048, 'frodostudios-logo-stacked-white-2048.png');
await png(files['frodostudios-logo-horizontal-color.svg'], 2048, 'frodostudios-logo-horizontal-color-2048.png');

// App icon: full-bleed square (stores apply their own mask).
const appIcon = (size) =>
  svgDoc(size, size, `<g transform="translate(${size * 0.19} ${size * 0.2}) scale(${size * 0.0062})">${markGroup(COLORS.violet, COLORS.cyan)}</g>`, 'FrodoStudios app icon', COLORS.ink);
await sharp(Buffer.from(appIcon(1024))).png().toFile(join(OUT, 'frodostudios-app-icon-1024.png'));
await sharp(Buffer.from(appIcon(1024))).resize(32).png().toFile(join(OUT, 'frodostudios-favicon-32.png'));

// ---------- Splash screens ----------
function splashSvg(W, H, { sparkScale = 1, sparkOpacity = 1, opacity = 1, scale = 1 } = {}) {
  const s = SCHEMES.color;
  const wm0 = wordmark({ x: 0, y: 0, frodoScale: 1.3, frodoColor: s.frodo, studiosColor: s.studios });
  const logoW = Math.max(wm0.width, 100) + 8;
  const logoH = 122 + wm0.height + 2;
  const target = Math.min(W, H) * 0.42 * scale;
  const k = target / logoW;
  const x = (W - logoW * k) / 2;
  const y = (H - logoH * k) / 2;
  const wm = wordmark({ x: (logoW - wm0.width) / 2, y: 122, frodoScale: 1.3, frodoColor: s.frodo, studiosColor: s.studios });
  const mark = `<g transform="translate(${round((logoW - 100) / 2)} 0)">${markGroup(s.hex, s.spark, { sparkScale, sparkOpacity })}</g>`;
  return svgDoc(W, H, `<g opacity="${opacity}" transform="translate(${round(x)} ${round(y)}) scale(${round(k * 1000) / 1000})">${mark}${wm.svg}</g>`, 'FrodoStudios splash', COLORS.space);
}
const SPLASHES = [
  ['frodostudios-splash-portrait-1080x1920.png', 1080, 1920],
  ['frodostudios-splash-landscape-1920x1080.png', 1920, 1080],
  ['frodostudios-splash-square-1080.png', 1080, 1080],
];
for (const [f, w, h] of SPLASHES) await sharp(Buffer.from(splashSvg(w, h))).png().toFile(join(OUT, f));

// ---------- Intro videos: 1.5 s at 30 fps ----------
// 0-0.3 s fade and scale in, 0.3-0.6 s spark pops, hold, 1.2-1.5 s fade out.
function hasFfmpeg() {
  try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; }
}
const ease = (t) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);
if (hasFfmpeg()) {
  for (const [name, W, H] of [['landscape-1920x1080', 1920, 1080], ['portrait-1080x1920', 1080, 1920]]) {
    const dir = join(tmpdir(), `fs-intro-${name}`);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir);
    const frames = 45;
    for (let i = 0; i < frames; i++) {
      const t = i / 30;
      const fadeIn = ease(t / 0.3);
      const fadeOut = t > 1.2 ? 1 - ease((t - 1.2) / 0.3) : 1;
      const pop = t < 0.3 ? 0 : t < 0.45 ? ease((t - 0.3) / 0.15) * 1.35 : 1.35 - 0.35 * ease((t - 0.45) / 0.15);
      const svg = splashSvg(W, H, {
        opacity: round(fadeIn * fadeOut),
        scale: 0.94 + 0.06 * fadeIn,
        sparkScale: Math.max(pop, 0.001),
        sparkOpacity: pop > 0 ? 1 : 0,
      });
      await sharp(Buffer.from(svg)).png().toFile(join(dir, `f${String(i).padStart(3, '0')}.png`));
    }
    const input = ['-y', '-loglevel', 'error', '-framerate', '30', '-i', join(dir, 'f%03d.png')];
    execFileSync('ffmpeg', [...input, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', join(OUT, `frodostudios-intro-${name}.mp4`)]);
    try {
      execFileSync('ffmpeg', [...input, '-c:v', 'libtheora', '-q:v', '8', join(OUT, `frodostudios-intro-${name}.ogv`)]);
    } catch {
      console.warn('libtheora missing: skipped .ogv for', name);
    }
    rmSync(dir, { recursive: true, force: true });
  }
} else {
  console.warn('ffmpeg not found: skipped intro videos');
}

// ---------- Zip everything ----------
const zipPath = join(OUT, 'frodostudios-brand-kit.zip');
if (existsSync(zipPath)) rmSync(zipPath);
execFileSync('zip', ['-q', '-r', 'frodostudios-brand-kit.zip', '.', '-x', 'frodostudios-brand-kit.zip'], { cwd: OUT });
console.log('Brand kit written to', OUT);
