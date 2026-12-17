// Builds data/glyphs.json: compact SVG path outlines for every character used in config.json.
// GitHub renders README SVGs inside <img>, which blocks external web fonts; outlining glyphs
// guarantees identical typography across macOS, Windows, Linux and mobile.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const root = new URL('..', import.meta.url);
const NOTO = 'https://raw.githubusercontent.com/notofonts/noto-cjk/Sans2.004/Sans/SubsetOTF/SC';
const JBM = 'https://raw.githubusercontent.com/JetBrains/JetBrainsMono/v2.304/fonts/ttf';

export const FONTS = {
  light: {
    file: 'NotoSansSC-Light.otf',
    url: `${NOTO}/NotoSansSC-Light.otf`,
    fallback: 'C:/Windows/Fonts/Dengl.ttf',
  },
  sans: {
    file: 'NotoSansSC-Regular.otf',
    url: `${NOTO}/NotoSansSC-Regular.otf`,
    fallback: 'C:/Windows/Fonts/NotoSansSC-VF.ttf',
  },
  medium: {
    file: 'NotoSansSC-Medium.otf',
    url: `${NOTO}/NotoSansSC-Medium.otf`,
    fallback: 'C:/Windows/Fonts/Dengb.ttf',
  },
  mono: {
    file: 'JetBrainsMono-Regular.ttf',
    url: `${JBM}/JetBrainsMono-Regular.ttf`,
    fallback: 'C:/Windows/Fonts/consola.ttf',
  },
};

const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
const PUNCTUATION = '·—–…‘’“”©→↗×★●';
const CHINESE_PUNCTUATION = '，。；：、！？（）《》「」～';
const EXTRA_ZH = '次贡献最忙的一周最长连续天代表作这一年正在构建';

const configText = await readFile(new URL('data/config.json', root), 'utf8');
const fromConfig = [...new Set([...configText, ...EXTRA_ZH].filter((ch) => ch.codePointAt(0) > 0x7f))].join('');
const cjk = ASCII + PUNCTUATION + CHINESE_PUNCTUATION + fromConfig;

const wanted = {
  light: cjk,
  sans: cjk,
  medium: cjk,
  mono: ASCII + PUNCTUATION,
};

const cachePath = new URL('data/glyphs.json', root);
const cache = existsSync(cachePath) ? JSON.parse(await readFile(cachePath, 'utf8')) : {};

const missing = Object.fromEntries(
  Object.entries(wanted).map(([name, chars]) => {
    const font = cache[name]?.source === FONTS[name].url ? cache[name] : null;
    const uniq = [...new Set(chars)];
    return [name, uniq.filter((ch) => !(font && (ch in font.glyphs || font.absent.includes(ch))))];
  }),
);

if (Object.values(missing).every((list) => list.length === 0)) {
  console.log('glyphs: up to date');
  process.exit(0);
}

const { default: opentype } = await import('opentype.js');
const fontDir = new URL('.cache/fonts/', root);
await mkdir(fontDir, { recursive: true });

for (const [name, { file, url, fallback }] of Object.entries(FONTS)) {
  if (!missing[name].length) continue;
  const localPath = new URL(file, fontDir);
  let fontSource = url;
  if (!existsSync(localPath)) {
    console.log(`glyphs: downloading ${file}`);
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(45000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      await writeFile(localPath, Buffer.from(await r.arrayBuffer()));
    } catch (err) {
      try {
        execFileSync('curl', ['-fsSL', '--max-time', '45', '-o', localPath.pathname.replace(/^\/([A-Za-z]:)/, '$1'), url], { stdio: 'ignore' });
      } catch {
        if (fallback && existsSync(fallback)) {
          console.warn(`glyphs: download failed (${err.message}), falling back to ${fallback}`);
          fontSource = fallback;
        } else {
          throw err;
        }
      }
    }
  }
  const data = await readFile(existsSync(localPath) ? localPath : fallback);
  const font = opentype.parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
  if (cache[name]?.source !== fontSource) {
    cache[name] = {
      source: fontSource,
      upm: font.unitsPerEm,
      ascent: font.ascender,
      descent: font.descender,
      absent: [],
      glyphs: {},
    };
  }
  let added = 0;
  for (const ch of missing[name]) {
    const glyph = font.charToGlyph(ch);
    if (!glyph || glyph.index === 0) {
      if (!cache[name].absent.includes(ch)) cache[name].absent.push(ch);
      continue;
    }
    const n = (v) => Math.round(v);
    const d = glyph.getPath(0, 0, font.unitsPerEm).commands.map((c) => {
      if (c.type === 'M' || c.type === 'L') return `${c.type}${n(c.x)} ${n(c.y)}`;
      if (c.type === 'Q') return `Q${n(c.x1)} ${n(c.y1)} ${n(c.x)} ${n(c.y)}`;
      if (c.type === 'C') return `C${n(c.x1)} ${n(c.y1)} ${n(c.x2)} ${n(c.y2)} ${n(c.x)} ${n(c.y)}`;
      return 'Z';
    }).join('').replace(/ -/g, '-');
    cache[name].glyphs[ch] = [Math.round(glyph.advanceWidth), d];
    added += 1;
  }
  console.log(`glyphs: ${name} +${added}`);
}

await writeFile(cachePath, `${JSON.stringify(cache)}\n`);
